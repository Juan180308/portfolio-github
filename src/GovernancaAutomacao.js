/**
 * GovernancaAutomacao.js
 * Motor da Governança Ativa A3 (v1.2):
 * 1. Classificação diária determinística (N0–N3) sobre Box 5, Box 6 (meses vigentes),
 *    estagnação como agravante, KPIs sem farol e Índice de Saúde — excluindo projeto de treino.
 * 2. Modo Simulação (Dry-Run) antes de qualquer disparo externo.
 * 3. Enriquecimento opcional com Gemini (custo R$ 0 / Free Tier) cruzando Histórico + Prazos.
 * 4. Sincronização idempotente com Quadro Central no PulseBoard (via FridayMcp.js, chave ID_ORIGEM).
 * 5. Notificações via Webhook no Espaço Google Chat da equipe de governança (sem e-mail frio ao líder).
 */

const GOV_ATIVA_PROPS_ = Object.freeze({
  FRIDAY_TOKEN: 'GOV_ATIVA_FRIDAY_TOKEN',
  FRIDAY_WORKSPACE_ID: 'GOV_ATIVA_FRIDAY_WORKSPACE_ID',
  FRIDAY_BOARD_ID: 'GOV_ATIVA_FRIDAY_BOARD_ID',
  FRIDAY_META_JSON: 'GOV_ATIVA_FRIDAY_META_JSON',
  GCHAT_WEBHOOK: 'GOV_ATIVA_GCHAT_WEBHOOK_URL',
  ULTIMO_EXEC_JSON: 'GOV_ATIVA_ULTIMO_EXEC_JSON',
  SNAP_PENDENCIAS_JSON: 'GOV_ATIVA_SNAP_PENDENCIAS_JSON',
  DESC_INDEX_JSON: 'GOV_ATIVA_DESC_INDEX_JSON',
  DESC_ITEM_PREFIX: 'GOV_ATIVA_DESC_ITEM_',
  ULTIMO_BRIEFING_DATA: 'GOV_ATIVA_ULTIMO_BRIEFING_DATA',
  ULTIMO_SLA_ALERTA_DATA: 'GOV_ATIVA_ULTIMO_SLA_ALERTA_DATA',
  CHAT_PENDENTE_JSON: 'GOV_ATIVA_CHAT_PENDENTE_JSON'
});

const GOV_ATIVA_GRUPOS_ = Object.freeze([
  { chave: 'entrada', nome: 'Entrada Automática', cor: '#FF4F00' },
  { chave: 'chat', nome: 'Contato no Google Chat', cor: '#38BDF8' },
  { chave: 'reuniao', nome: 'Reunião de Destravamento', cor: '#EF4444' },
  { chave: 'aguardando', nome: 'Aguardando Líder', cor: '#F59E0B' },
  { chave: 'resolvido', nome: 'Resolvido', cor: '#22C55E' }
]);

const GOV_ATIVA_STATUS_FLUXO_ = Object.freeze([
  { id: 'entrada', label: 'Entrada Automática', color: '#FF4F00' },
  { id: 'chat', label: 'Contato no Google Chat', color: '#38BDF8' },
  { id: 'reuniao', label: 'Reunião de Destravamento', color: '#EF4444' },
  { id: 'aguardando', label: 'Aguardando Líder', color: '#F59E0B' },
  { id: 'resolvido', label: 'Resolvido', color: '#22C55E' }
]);

const GOV_ATIVA_COLUNAS_ = Object.freeze([
  { chave: 'id_origem', nome: 'ID_ORIGEM', tipo: 'text' },
  { chave: 'projeto', nome: 'Projeto', tipo: 'text' },
  { chave: 'tipo', nome: 'Tipo', tipo: 'text' },
  {
    chave: 'criticidade',
    nome: 'Criticidade',
    tipo: 'status',
    settings: {
      options: [
        { id: 'n2_alerta', label: 'N2 · Alerta', color: '#FF4F00' },
        { id: 'n3_critico', label: 'N3 · Crítico', color: '#EF4444' },
        { id: 'resolvido', label: 'Resolvido', color: '#22C55E' }
      ]
    }
  },
  { chave: 'lider', nome: 'Líder', tipo: 'text' },
  { chave: 'carteira', nome: 'Carteira', tipo: 'text' },
  { chave: 'motivo', nome: 'Motivo', tipo: 'text' },
  { chave: 'pendencias_ativas', nome: 'Pendências Ativas', tipo: 'text' },
  {
    chave: 'status_descricao',
    nome: 'Descrição PulseBoard',
    tipo: 'status',
    settings: {
      options: [
        { id: 'em_dia', label: 'Em dia', color: '#22C55E' },
        { id: 'atualizar', label: 'Atualizar (ver A3)', color: '#F59E0B' }
      ]
    }
  },
  { chave: 'atraso_dias', nome: 'Atraso (dias)', tipo: 'number' },
  { chave: 'link_a3', nome: 'Link A3', tipo: 'link' }
]);

const GOV_ATIVA_NIVEL_ROTULOS_ = Object.freeze({
  0: 'N0 · Estável',
  1: 'N1 · Radar',
  2: 'N2 · Alerta',
  3: 'N3 · Crítico'
});

function govAtivaSanitizarErro_(msg, segredosOpt) {
  let out = String(msg || 'Erro desconhecido');
  (segredosOpt || []).forEach(sec => {
    const s = String(sec || '').trim();
    if (s) out = out.split(s).join('[OCULTO]');
  });
  return out
    .replace(/friday_live_[A-Za-z0-9_-]+/gi, '[TOKEN_OCULTO]')
    .replace(/api_token=[^\s&]+/gi, 'api_token=[OCULTO]')
    .replace(/key=[^\s&]+/gi, 'key=[OCULTO]')
    .replace(/token=[^\s&]+/gi, 'token=[OCULTO]')
    .slice(0, 360);
}

function govAtivaMascararSegredo_(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '••••';
  return s.slice(0, 6) + '••••' + s.slice(-4);
}

function govAtivaEhSim_(v) {
  return v === true || /^(?:SIM|TRUE|1|YES)$/i.test(String(v == null ? '' : v).trim());
}

function govAtivaMesAnterior_(ym, delta) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || '').trim());
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + Number(delta || 0), 15));
  return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0');
}

function govAtivaDiferencaDias_(diaFim, diaInicio) {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaFim || '').trim());
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaInicio || '').trim());
  if (!a || !b) return 0;
  const msA = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const msB = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.max(0, Math.round((msA - msB) / 86400000));
}

function govAtivaExtrairDia_(valor) {
  const s = String(valor || '').trim();
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return m ? m[1] : '';
}

function govAtivaAdicionarDiasUteis_(diaIso, diasUteis) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaIso || '').trim());
  const dt = m
    ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
    : new Date();
  let restantes = Math.max(0, Math.trunc(Number(diasUteis || 0)));
  while (restantes > 0) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    const dow = dt.getUTCDay();
    if (dow !== 0 && dow !== 6) restantes--;
  }
  return dt.toISOString().slice(0, 10);
}

function govAtivaContarDiasUteisNoMes_(diaIso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaIso || '').trim());
  if (!m) return 99;
  const ano = Number(m[1]);
  const mesIdx = Number(m[2]) - 1;
  const diaAlvo = Number(m[3]);
  if (diaAlvo < 1 || diaAlvo > 31) return 99;
  let uteis = 0;
  for (let d = 1; d <= diaAlvo; d++) {
    const dt = new Date(Date.UTC(ano, mesIdx, d));
    if (dt.getUTCMonth() !== mesIdx) break;
    const dow = dt.getUTCDay();
    if (dow !== 0 && dow !== 6) uteis++;
  }
  return uteis;
}

function govAtivaDiasUteisEntre_(diaInicioIso, diaFimIso) {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaInicioIso || '').trim());
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaFimIso || '').trim());
  if (!a || !b) return 0;
  const inicio = a[0];
  const fim = b[0];
  if (fim <= inicio) return 0;
  const dt = new Date(Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3])));
  const dtFimMs = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  let uteis = 0;
  let passos = 0;
  while (dt.getTime() < dtFimMs && passos < 400) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    passos++;
    const dow = dt.getUTCDay();
    if (dow !== 0 && dow !== 6) uteis++;
  }
  return uteis;
}

function govAtivaParamsEfetivos_(paramMapOpt) {
  const p = paramMapOpt || {};
  const num = (k, def) => {
    const n = Number(p[k]);
    return Number.isFinite(n) ? n : def;
  };
  const bool = (k, def) => (p[k] === undefined ? def : Boolean(p[k]));
  return {
    GOV_ESTAG_N1_DIAS: Math.max(1, Math.trunc(num('GOV_ESTAG_N1_DIAS', 14))),
    GOV_ESTAG_N2_DIAS: Math.max(2, Math.trunc(num('GOV_ESTAG_N2_DIAS', 21))),
    GOV_ATRASO_N1_MAX_DIAS: Math.max(1, Math.trunc(num('GOV_ATRASO_N1_MAX_DIAS', 15))),
    GOV_ATRASO_N2_MAX_DIAS: Math.max(2, Math.trunc(num('GOV_ATRASO_N2_MAX_DIAS', 30))),
    GOV_QTD_VENCIDAS_ATIVAS_N2: Math.max(1, Math.trunc(num('GOV_QTD_VENCIDAS_ATIVAS_N2', 3))),
    GOV_QTD_VENCIDAS_ATIVAS_N3: Math.max(2, Math.trunc(num('GOV_QTD_VENCIDAS_ATIVAS_N3', 4))),
    GOV_QTD_VENCIDAS_ESTAG_N2: Math.max(1, Math.trunc(num('GOV_QTD_VENCIDAS_ESTAG_N2', 2))),
    GOV_KPI_JANELA_MESES: Math.max(1, Math.trunc(num('GOV_KPI_JANELA_MESES', 2))),
    GOV_KPI_VERMELHO_MESES_N3: Math.max(1, Math.trunc(num('GOV_KPI_VERMELHO_MESES_N3', 2))),
    GOV_KPI_SEM_FAROL_MESES_N2: Math.max(1, Math.trunc(num('GOV_KPI_SEM_FAROL_MESES_N2', 2))),
    GOV_KPI_CARENCIA_DIAS_UTEIS: Math.max(0, Math.trunc(num('GOV_KPI_CARENCIA_DIAS_UTEIS', 5))),
    GOV_KPI_AMARELO_MESES_N2: Math.max(2, Math.trunc(num('GOV_KPI_AMARELO_MESES_N2', 3))),
    GOV_OMISSAO_KPI_NIVEL: Math.min(3, Math.max(1, Math.trunc(num('GOV_OMISSAO_KPI_NIVEL', 2)))),
    GOV_SAUDE_CRITICA_N3: Math.max(0, Math.trunc(num('GOV_SAUDE_CRITICA_N3', 52))),
    GOV_PROJETO_NOVO_CARENCIA_DIAS: Math.max(0, Math.trunc(num('GOV_PROJETO_NOVO_CARENCIA_DIAS', 15))),
    GOV_SLA_RETORNO_N2_DIAS: Math.max(1, Math.trunc(num('GOV_SLA_RETORNO_N2_DIAS', 3))),
    GOV_ENVIAR_FRIDAY_NIVEL_MIN: Math.min(3, Math.max(1, Math.trunc(num('GOV_ENVIAR_FRIDAY_NIVEL_MIN', 2)))),
    GOV_NOTIFICAR_GCHAT_ATIVO: bool('GOV_NOTIFICAR_GCHAT_ATIVO', true),
    GOV_IA_GEMINI_ATIVO: bool('GOV_IA_GEMINI_ATIVO', true),
    GOV_EXCLUIR_PROJETO_TREINO: bool('GOV_EXCLUIR_PROJETO_TREINO', true)
  };
}

/**
 * Classificação pura e determinística da carteira A3 (executável em GAS ou Node.js).
 * @param {Object} entrada { hoje, projetos, box5Rows, box6Rows, historico, saudePorProjeto, gestoresPorProjeto, appUrl }
 * @param {Object} paramMapOpt Mapa de parâmetros efetivos
 */
function govAtivaClassificarCarteira_(entrada, paramMapOpt) {
  const cfg = govAtivaParamsEfetivos_(paramMapOpt);
  const hoje = String((entrada && entrada.hoje) || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const mesAtual = hoje.slice(0, 7);
  const ultimoMesEncerrado = govAtivaMesAnterior_(mesAtual, -1);
  const mesesEncerradosJanela = [];
  for (let i = 1; i <= cfg.GOV_KPI_JANELA_MESES; i++) {
    mesesEncerradosJanela.push(govAtivaMesAnterior_(mesAtual, -i));
  }
  const janelaEncerradaSet = Object.create(null);
  mesesEncerradosJanela.forEach(m => { if (m) janelaEncerradaSet[m] = true; });
  const maxJanelaGeral = Math.max(cfg.GOV_KPI_JANELA_MESES, cfg.GOV_KPI_VERMELHO_MESES_N3, cfg.GOV_KPI_SEM_FAROL_MESES_N2, cfg.GOV_KPI_AMARELO_MESES_N2);
  const mesesConsecutivosLista = [];
  for (let i = 1; i <= maxJanelaGeral; i++) {
    mesesConsecutivosLista.push(govAtivaMesAnterior_(mesAtual, -i));
  }
  const diaUtilDoMes = govAtivaContarDiasUteisNoMes_(hoje);
  const dentroCarenciaKpiMes = cfg.GOV_KPI_CARENCIA_DIAS_UTEIS > 0 && diaUtilDoMes <= cfg.GOV_KPI_CARENCIA_DIAS_UTEIS;

  const ultimoDiaPorProj = Object.create(null);
  (entrada.historico || []).forEach(ev => {
    if (!ev || !ev.projeto_id) return;
    const dia = govAtivaExtrairDia_(ev.data_hora || ev.dia);
    if (!dia) return;
    if (!ultimoDiaPorProj[ev.projeto_id] || dia > ultimoDiaPorProj[ev.projeto_id]) {
      ultimoDiaPorProj[ev.projeto_id] = dia;
    }
  });

  const box5PorProj = Object.create(null);
  (entrada.box5Rows || []).forEach(r => {
    if (!r || !r.projeto_id) return;
    (box5PorProj[r.projeto_id] || (box5PorProj[r.projeto_id] = [])).push(r);
  });

  const box6PorProj = Object.create(null);
  (entrada.box6Rows || []).forEach(r => {
    if (!r || !r.projeto_id) return;
    (box6PorProj[r.projeto_id] || (box6PorProj[r.projeto_id] = [])).push(r);
  });

  const projetosResumo = [];
  const itens = [];
  const contagemNiveis = { 0: 0, 1: 0, 2: 0, 3: 0 };

  (entrada.projetos || []).forEach(p => {
    if (!p || !p.projeto_id) return;
    const pid = String(p.projeto_id).trim();
    const ehTreino = pid.toUpperCase() === 'TREINO-01' || (typeof ehProjetoTreino_ === 'function' && ehProjetoTreino_(pid));
    if (cfg.GOV_EXCLUIR_PROJETO_TREINO && ehTreino) return;
    if (p.ativo === false || String(p.ativo).toLowerCase() === 'false') return;

    const codigo = String(p.fonte_codigo || p.codigo || pid).trim();
    const nome = String(p.nome || codigo).trim();
    const liderNome = String(p.lider_nome || 'Líder não informado').trim();
    const liderEmail = String(p.lider_email || '').trim().toLowerCase();
    const gestor = (entrada.gestoresPorProjeto && entrada.gestoresPorProjeto[pid]) || { nome: 'Gestão', email: '' };
    const linkProjeto = entrada.appUrl ? (entrada.appUrl + '?projeto=' + encodeURIComponent(pid)) : '';

    const refUltDia = ultimoDiaPorProj[pid] || govAtivaExtrairDia_(p.atualizado_em) || govAtivaExtrairDia_(p.data_inicio) || hoje;
    const diasSemMov = govAtivaDiferencaDias_(hoje, refUltDia);
    const estagN1 = diasSemMov >= cfg.GOV_ESTAG_N1_DIAS && diasSemMov < cfg.GOV_ESTAG_N2_DIAS;
    const estagN2 = diasSemMov >= cfg.GOV_ESTAG_N2_DIAS;
    const estagnado = diasSemMov >= cfg.GOV_ESTAG_N1_DIAS;

    const situacaoCicloRaw = String(p.situacao_ciclo || '').trim();
    const situacaoNorm = situacaoCicloRaw.normalize
      ? situacaoCicloRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      : situacaoCicloRaw.toLowerCase();
    const dataInicioIso = govAtivaExtrairDia_(p.data_inicio);
    const diasDesdeInicio = dataInicioIso
      ? (dataInicioIso > hoje ? 0 : govAtivaDiferencaDias_(hoje, dataInicioIso))
      : null;
    const emCarenciaNovo = cfg.GOV_PROJETO_NOVO_CARENCIA_DIAS > 0 && (
      situacaoNorm === 'a confirmar' ||
      situacaoNorm === 'nao iniciado' ||
      (diasDesdeInicio !== null && diasDesdeInicio < cfg.GOV_PROJETO_NOVO_CARENCIA_DIAS)
    );

    const b5 = box5PorProj[pid] || [];
    const acoesElegiveis = b5.filter(r => govAtivaEhSim_(r.elegivel_execucao));
    const acoesVencidas = acoesElegiveis.filter(r => govAtivaEhSim_(r.vencida_atual));
    const acoesSemPrazo = acoesElegiveis.filter(r => !govAtivaEhSim_(r.tem_prazo_atual) && String(r.status || '') !== 'Concluída');
    const acoesAConfirmar = acoesElegiveis.filter(r => String(r.status || '').trim() === 'A confirmar');
    const planoVazio = acoesElegiveis.length === 0;
    const qtdVencidas = acoesVencidas.length;

    // Box 6: janela móvel de meses vigentes (apenas KPIs elegíveis ao consolidado operacional)
    const b6Kpis = (box6PorProj[pid] || []).filter(r =>
      String(r.tipo || '').toUpperCase() === 'KPI' && govAtivaEhSim_(r.elegivel_consolidado)
    );
    const b6PorInd = Object.create(null);
    b6Kpis.forEach(r => {
      const iid = String(r.indicador_id || r.indicador_nome || '').trim();
      if (!iid) return;
      if (!b6PorInd[iid]) b6PorInd[iid] = { id: iid, nome: String(r.indicador_nome || iid), porComp: Object.create(null) };
      if (r.competencia) b6PorInd[iid].porComp[String(r.competencia)] = r;
    });

    const saudeBruta = entrada.saudePorProjeto && Object.prototype.hasOwnProperty.call(entrada.saudePorProjeto, pid)
      ? entrada.saudePorProjeto[pid]
      : null;
    const indiceSaude = (saudeBruta !== null && saudeBruta !== undefined && Number.isFinite(Number(saudeBruta)))
      ? Number(saudeBruta)
      : null;

    const itensProjeto = [];

    // ---- 1. Avaliação de Ações (Box 5): Via A (sem estagnação) e Via B (estagnação agravante)
    acoesVencidas.forEach(a => {
      const atraso = Math.max(0, Math.round(Number(a.dias_atraso || 0)));
      let nivelAcao = 0;
      const razoes = [];

      // Via A: criticidade independente de estagnação
      if (qtdVencidas >= cfg.GOV_QTD_VENCIDAS_ATIVAS_N3 || atraso > cfg.GOV_ATRASO_N2_MAX_DIAS) {
        nivelAcao = 3;
      } else if (qtdVencidas >= cfg.GOV_QTD_VENCIDAS_ATIVAS_N2 || atraso > cfg.GOV_ATRASO_N1_MAX_DIAS) {
        nivelAcao = 2;
      } else if (atraso >= 1) {
        nivelAcao = 1;
      }

      // Via B: estagnação atua como agravante quando combinada a pendências
      if (estagN2 && qtdVencidas >= 1 && nivelAcao < 2) {
        nivelAcao = 2;
      } else if (estagN1 && qtdVencidas >= cfg.GOV_QTD_VENCIDAS_ESTAG_N2 && nivelAcao < 2) {
        nivelAcao = 2;
      } else if (estagN1 && qtdVencidas >= 1 && nivelAcao < 1) {
        nivelAcao = 1;
      }

      if (atraso > 0) razoes.push('vencida há ' + atraso + ' dia(s)');
      if (qtdVencidas >= cfg.GOV_QTD_VENCIDAS_ATIVAS_N2) razoes.push(qtdVencidas + ' ações vencidas no projeto');
      if (estagnado) razoes.push('projeto sem atualização há ' + diasSemMov + ' dia(s)');

      if (nivelAcao >= 1) {
        itensProjeto.push({
          idOrigem: 'ACAO::' + pid + '::' + a.acao_id,
          projetoId: pid,
          projetoCodigo: codigo,
          projetoNome: nome,
          tipo: 'AÇÃO (BOX 5)',
          itemId: String(a.acao_id),
          itemTitulo: String(a.titulo || a.acao_id),
          nivel: nivelAcao,
          nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[nivelAcao],
          atrasoDias: atraso,
          diasSemMov: diasSemMov,
          estagnado: estagnado,
          motivo: 'Ação ' + (a.codigo_original || a.acao_id) + ' ' + razoes.join(' + '),
          liderNome: liderNome,
          liderEmail: liderEmail,
          gestorNome: gestor.nome || '',
          gestorEmail: gestor.email || '',
          enviarFriday: nivelAcao >= cfg.GOV_ENVIAR_FRIDAY_NIVEL_MIN,
          linkProjeto: linkProjeto
        });
      }
    });

    // Lacuna leve de planejamento (N1) apenas quando não há atraso maior
    if (!itensProjeto.length && (acoesSemPrazo.length > 0 || acoesAConfirmar.length > 0) && estagnado) {
      itensProjeto.push({
        idOrigem: 'PLANEJAMENTO::' + pid,
        projetoId: pid,
        projetoCodigo: codigo,
        projetoNome: nome,
        tipo: 'AÇÃO (BOX 5)',
        itemId: 'PLANEJAMENTO',
        itemTitulo: acoesSemPrazo.length + ' sem prazo / ' + acoesAConfirmar.length + ' a confirmar',
        nivel: 1,
        nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[1],
        atrasoDias: 0,
        diasSemMov: diasSemMov,
        estagnado: estagnado,
        motivo: 'Pendências sem prazo ou a confirmar com projeto parado há ' + diasSemMov + ' dias',
        liderNome: liderNome,
        liderEmail: liderEmail,
        gestorNome: gestor.nome || '',
        gestorEmail: gestor.email || '',
        enviarFriday: 1 >= cfg.GOV_ENVIAR_FRIDAY_NIVEL_MIN,
        linkProjeto: linkProjeto
      });
    }

    // ---- 2. Avaliação de KPIs (Box 6) estritamente nos meses vigentes/recentes
    Object.keys(b6PorInd).forEach(iid => {
      const ind = b6PorInd[iid];
      let nivelKpi = 0;
      const razoes = [];

      // Omissão de preenchimento apenas em competências encerradas dentro da janela vigente (respeita carência do mês recém-encerrado M-1)
      const compOmitidas = mesesEncerradosJanela.filter(ym => {
        if (dentroCarenciaKpiMes && ym === ultimoMesEncerrado) return false;
        const obs = ind.porComp[ym];
        return obs && govAtivaEhSim_(obs.previsto) && govAtivaEhSim_(obs.mes_encerrado) && !govAtivaEhSim_(obs.registrado);
      });
      if (compOmitidas.length > 0) {
        nivelKpi = Math.max(nivelKpi, cfg.GOV_OMISSAO_KPI_NIVEL);
        razoes.push('sem medição em ' + compOmitidas.join(', '));
      }

      // Meses consecutivos recentes em vermelho (a partir do último mês encerrado, ou incluindo mês atual se já avaliado vermelho)
      const checkSeq = [];
      if (ind.porComp[mesAtual] && govAtivaEhSim_(ind.porComp[mesAtual].avaliado)) {
        checkSeq.push(ind.porComp[mesAtual]);
      }
      mesesConsecutivosLista.forEach(ym => {
        if (ind.porComp[ym]) checkSeq.push(ind.porComp[ym]);
      });

      let consecVermelho = 0;
      for (let i = 0; i < checkSeq.length; i++) {
        if (govAtivaEhSim_(checkSeq[i].avaliado) && checkSeq[i].farol === 'bad') consecVermelho++;
        else break;
      }

      if (consecVermelho >= cfg.GOV_KPI_VERMELHO_MESES_N3) {
        nivelKpi = Math.max(nivelKpi, 3);
        razoes.push('fora da meta (vermelho) há ' + consecVermelho + ' meses recentes consecutivos');
      } else if (consecVermelho === 1 && (estagnado || (ultimoMesEncerrado && ind.porComp[ultimoMesEncerrado] && ind.porComp[ultimoMesEncerrado].farol === 'bad'))) {
        if (estagnado) {
          nivelKpi = Math.max(nivelKpi, 2);
          razoes.push('KPI fora da meta no mês vigente com projeto parado há ' + diasSemMov + ' dias');
        }
      }

      // Mais de N meses consecutivos vigentes sem atribuir farol (registrado ou previsto em mês encerrado sem farol good/warn/bad)
      const seqEncerrada = mesesConsecutivosLista
        .filter(ym => !(dentroCarenciaKpiMes && ym === ultimoMesEncerrado && ind.porComp[ym] && !govAtivaEhSim_(ind.porComp[ym].registrado)))
        .map(ym => ind.porComp[ym])
        .filter(Boolean);
      let consecSemFarol = 0;
      for (let i = 0; i < seqEncerrada.length; i++) {
        const ob = seqEncerrada[i];
        const semFarol = !govAtivaEhSim_(ob.avaliado) || ob.farol === 'neutral' || !ob.farol;
        if (govAtivaEhSim_(ob.previsto) && semFarol) consecSemFarol++;
        else break;
      }
      if (consecSemFarol >= cfg.GOV_KPI_SEM_FAROL_MESES_N2) {
        nivelKpi = Math.max(nivelKpi, 2);
        razoes.push('sem farol atribuído há ' + consecSemFarol + ' meses recentes');
      } else if (consecSemFarol === 1 && nivelKpi < 1) {
        nivelKpi = 1;
        razoes.push('1 mês recente sem farol atribuído');
      }

      // Atenção (amarelo) crônica consecutiva → N2; recorrente na janela vigente → N1
      let consecAmarelo = 0;
      for (let i = 0; i < checkSeq.length; i++) {
        if (govAtivaEhSim_(checkSeq[i].avaliado) && checkSeq[i].farol === 'warn') consecAmarelo++;
        else break;
      }
      if (consecAmarelo >= cfg.GOV_KPI_AMARELO_MESES_N2) {
        nivelKpi = Math.max(nivelKpi, 2);
        razoes.push('em atenção (amarelo) há ' + consecAmarelo + ' meses recentes consecutivos');
      } else {
        const amarelosJanela = mesesEncerradosJanela.filter(ym => {
          const obs = ind.porComp[ym];
          return obs && govAtivaEhSim_(obs.avaliado) && obs.farol === 'warn';
        }).length;
        if (amarelosJanela >= 2 && nivelKpi < 1) {
          nivelKpi = 1;
          razoes.push('em atenção (amarelo) nos últimos ' + amarelosJanela + ' meses');
        }
      }

      if (nivelKpi >= 1) {
        itensProjeto.push({
          idOrigem: 'KPI::' + pid + '::' + ind.id,
          projetoId: pid,
          projetoCodigo: codigo,
          projetoNome: nome,
          tipo: 'KPI (BOX 6)',
          itemId: ind.id,
          itemTitulo: ind.nome,
          nivel: nivelKpi,
          nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[nivelKpi],
          atrasoDias: diasSemMov,
          diasSemMov: diasSemMov,
          estagnado: estagnado,
          motivo: 'KPI "' + ind.nome + '": ' + razoes.join('; '),
          liderNome: liderNome,
          liderEmail: liderEmail,
          gestorNome: gestor.nome || '',
          gestorEmail: gestor.email || '',
          enviarFriday: nivelKpi >= cfg.GOV_ENVIAR_FRIDAY_NIVEL_MIN,
          linkProjeto: linkProjeto
        });
      }
    });

    // ---- 3. Risco Estrutural (Plano Vazio ou Índice de Saúde < piso N3; respeita carência de projeto novo)
    if (!emCarenciaNovo) {
      if (planoVazio) {
        itensProjeto.push({
          idOrigem: 'SAUDE::' + pid,
          projetoId: pid,
          projetoCodigo: codigo,
          projetoNome: nome,
          tipo: 'SAÚDE / PLANO',
          itemId: 'PLANO_VAZIO',
          itemTitulo: 'Plano de ação sem ações válidas',
          nivel: 3,
          nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[3],
          atrasoDias: diasSemMov,
          diasSemMov: diasSemMov,
          estagnado: estagnado,
          motivo: 'Plano de ação (Box 5) vazio (0 ações válidas)',
          liderNome: liderNome,
          liderEmail: liderEmail,
          gestorNome: gestor.nome || '',
          gestorEmail: gestor.email || '',
          enviarFriday: 3 >= cfg.GOV_ENVIAR_FRIDAY_NIVEL_MIN,
          linkProjeto: linkProjeto
        });
      } else if (indiceSaude !== null && indiceSaude < cfg.GOV_SAUDE_CRITICA_N3) {
        itensProjeto.push({
          idOrigem: 'SAUDE::' + pid,
          projetoId: pid,
          projetoCodigo: codigo,
          projetoNome: nome,
          tipo: 'SAÚDE / PROJETO',
          itemId: 'INDICE_SAUDE',
          itemTitulo: 'Índice de Saúde em ' + Math.round(indiceSaude) + ' pts (< ' + cfg.GOV_SAUDE_CRITICA_N3 + ')',
          nivel: 3,
          nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[3],
          atrasoDias: diasSemMov,
          diasSemMov: diasSemMov,
          estagnado: estagnado,
          motivo: 'Índice de Saúde em ' + Math.round(indiceSaude) + ' pts (abaixo do piso crítico de ' + cfg.GOV_SAUDE_CRITICA_N3 + ' pts)',
          liderNome: liderNome,
          liderEmail: liderEmail,
          gestorNome: gestor.nome || '',
          gestorEmail: gestor.email || '',
          enviarFriday: 3 >= cfg.GOV_ENVIAR_FRIDAY_NIVEL_MIN,
          linkProjeto: linkProjeto
        });
      }
    }

    const nivelProjeto = itensProjeto.reduce((mx, it) => Math.max(mx, it.nivel), 0);
    contagemNiveis[nivelProjeto] = (contagemNiveis[nivelProjeto] || 0) + 1;

    projetosResumo.push({
      projetoId: pid,
      codigo: codigo,
      nome: nome,
      nivel: nivelProjeto,
      nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[nivelProjeto],
      diasSemMov: diasSemMov,
      estagnado: estagnado,
      emCarenciaNovo: emCarenciaNovo,
      qtdVencidas: qtdVencidas,
      indiceSaude: indiceSaude,
      liderNome: liderNome,
      gestorNome: gestor.nome || '',
      qtdItensAcionaveis: itensProjeto.length
    });

    itensProjeto.forEach(it => itens.push(it));
  });

  itens.sort((a, b) => (b.nivel - a.nivel) || (b.atrasoDias - a.atrasoDias) || String(a.projetoCodigo).localeCompare(String(b.projetoCodigo)));
  projetosResumo.sort((a, b) => (b.nivel - a.nivel) || (b.qtdVencidas - a.qtdVencidas) || String(a.codigo).localeCompare(String(b.codigo)));

  const relatorioParcial = {
    dataReferencia: hoje,
    mesAtual: mesAtual,
    parametrosEfetivos: cfg,
    totais: {
      projetosAvaliados: projetosResumo.length,
      n0: contagemNiveis[0] || 0,
      n1: contagemNiveis[1] || 0,
      n2: contagemNiveis[2] || 0,
      n3: contagemNiveis[3] || 0,
      totalItens: itens.length,
      elegiveisFriday: 0
    },
    projetos: projetosResumo,
    itens: itens
  };
  const cardsProjeto = govAtivaConsolidarCardsPorProjeto_(relatorioParcial);
  relatorioParcial.cardsProjeto = cardsProjeto;
  relatorioParcial.totais.elegiveisFriday = cardsProjeto.length;
  return relatorioParcial;
}

function govAtivaExplicarItemLucido_(it) {
  if (!it) return '';
  const tipo = String(it.tipo || '');
  const motivo = String(it.motivo || '').trim();
  if (tipo.includes('AÇÃO')) {
    const atraso = Number(it.atrasoDias || 0);
    return atraso > 0
      ? ('atrasada há ' + atraso + ' dia(s)')
      : 'pendência de planejamento';
  }
  if (tipo.includes('KPI')) {
    const semPrefixo = motivo.replace(/^KPI\s+"[^"]+":\s*/i, '').trim();
    return semPrefixo || 'desvio recorrente de meta';
  }
  return motivo || 'risco estrutural';
}

function govAtivaExplicarNivelProjeto_(card, paramsOpt) {
  const cfg = govAtivaParamsEfetivos_(paramsOpt);
  const lista = Array.isArray(card.itens) ? card.itens : [];
  const itensNoNivel = lista.filter(x => x.nivel === card.nivel);
  const gatilhos = [];

  const acoesNivel = itensNoNivel.filter(x => String(x.tipo || '').includes('AÇÃO'));
  if (acoesNivel.length) {
    const maxAtr = acoesNivel.reduce((m, x) => Math.max(m, Number(x.atrasoDias || 0)), 0);
    if (card.nivel === 3) {
      if (maxAtr > cfg.GOV_ATRASO_N2_MAX_DIAS) gatilhos.push('possui ação vencida há ' + maxAtr + ' dias (acima do limite de ' + cfg.GOV_ATRASO_N2_MAX_DIAS + 'd)');
      if ((card.qtdAcoes || 0) >= cfg.GOV_QTD_VENCIDAS_ATIVAS_N3) gatilhos.push('acumula ' + card.qtdAcoes + ' ações vencidas no projeto (limite N3: ' + cfg.GOV_QTD_VENCIDAS_ATIVAS_N3 + ')');
    } else if (card.nivel === 2) {
      if (maxAtr > cfg.GOV_ATRASO_N1_MAX_DIAS) gatilhos.push('possui ação vencida há ' + maxAtr + ' dias (acima de ' + cfg.GOV_ATRASO_N1_MAX_DIAS + 'd)');
      if ((card.qtdAcoes || 0) >= cfg.GOV_QTD_VENCIDAS_ATIVAS_N2) gatilhos.push('acumula ' + card.qtdAcoes + ' ações vencidas no projeto');
    }
  }

  const kpisNivel = itensNoNivel.filter(x => String(x.tipo || '').includes('KPI'));
  if (kpisNivel.length) {
    const motivosKpi = kpisNivel.map(k => String(k.motivo || ''));
    if (motivosKpi.some(m => /vermelho/i.test(m))) {
      gatilhos.push('tem KPI fora da meta (vermelho) em meses consecutivos');
    }
    if (motivosKpi.some(m => /sem medição/i.test(m))) {
      gatilhos.push('tem KPI sem medição registrada em mês encerrado');
    }
    if (motivosKpi.some(m => /sem farol/i.test(m))) {
      gatilhos.push('tem KPI sem farol atribuído');
    }
    if (motivosKpi.some(m => /amarelo/i.test(m))) {
      gatilhos.push('tem KPI em atenção (amarelo) há meses consecutivos');
    }
  }

  const saudeNivel = itensNoNivel.filter(x => String(x.tipo || '').includes('SAÚDE'));
  if (saudeNivel.length) {
    if (saudeNivel.some(s => s.itemId === 'PLANO_VAZIO')) {
      gatilhos.push('está com plano de ação vazio');
    } else if (card.indiceSaude != null) {
      gatilhos.push('está com Índice de Saúde em ' + Math.round(card.indiceSaude) + ' pts (abaixo do piso crítico de ' + cfg.GOV_SAUDE_CRITICA_N3 + ' pts)');
    }
  }

  if ((card.diasSemMov || 0) >= cfg.GOV_ESTAG_N1_DIAS) {
    gatilhos.push('está sem atualização há ' + card.diasSemMov + ' dias');
  }

  const unique = [...new Set(gatilhos)];
  return unique.length ? (unique.join('; ') + '.') : (card.motivo || 'Pendência crítica identificada no monitoramento A3.');
}

function govAtivaConsolidarCardsPorProjeto_(relatorio) {
  const itensElegiveis = (relatorio && Array.isArray(relatorio.itens) ? relatorio.itens : []).filter(it => it.enviarFriday);
  const projetosMap = Object.create(null);
  (relatorio && Array.isArray(relatorio.projetos) ? relatorio.projetos : []).forEach(p => {
    projetosMap[p.projetoId] = p;
  });

  const porProj = Object.create(null);
  itensElegiveis.forEach(it => {
    (porProj[it.projetoId] || (porProj[it.projetoId] = [])).push(it);
  });

  const cards = Object.keys(porProj).map(pid => {
    const lista = porProj[pid].slice().sort((a, b) => (b.nivel - a.nivel) || (b.atrasoDias - a.atrasoDias));
    const head = lista[0];
    const projInfo = projetosMap[pid] || {};
    const nivelMax = lista.reduce((mx, x) => Math.max(mx, x.nivel), 0);
    const atrasoMax = lista.reduce((mx, x) => Math.max(mx, x.atrasoDias || 0), 0);
    const qtdAcoes = lista.filter(x => String(x.tipo || '').includes('AÇÃO')).length;
    const qtdKpis = lista.filter(x => String(x.tipo || '').includes('KPI')).length;
    const qtdSaude = lista.filter(x => String(x.tipo || '').includes('SAÚDE')).length;

    const tiposPartes = [];
    if (qtdAcoes) tiposPartes.push(qtdAcoes + ' ação(ões)');
    if (qtdKpis) tiposPartes.push(qtdKpis + ' KPI(s)');
    if (qtdSaude) tiposPartes.push(qtdSaude + ' saúde/plano');

    const motivoPartes = [];
    if (qtdAcoes) motivoPartes.push(qtdAcoes + ' ação(ões) vencida(s)' + (atrasoMax > 0 ? ' (máx. ' + atrasoMax + 'd)' : ''));
    if (qtdKpis) motivoPartes.push(qtdKpis + ' KPI(s) crítico(s)');
    if (qtdSaude) motivoPartes.push('saúde/plano crítico');
    if (projInfo.diasSemMov > 0) motivoPartes.push(projInfo.diasSemMov + 'd sem atualiz.');

    const cardObj = {
      idOrigem: 'PROJ::' + pid,
      projetoId: pid,
      projetoCodigo: head.projetoCodigo,
      projetoNome: head.projetoNome,
      itemTitulo: head.projetoNome,
      tipo: tiposPartes.join(' · ') || head.tipo,
      nivel: nivelMax,
      nivelLabel: GOV_ATIVA_NIVEL_ROTULOS_[nivelMax] || head.nivelLabel,
      atrasoDias: atrasoMax,
      diasSemMov: projInfo.diasSemMov || head.diasSemMov || 0,
      indiceSaude: projInfo.indiceSaude != null ? projInfo.indiceSaude : null,
      qtdAcoes: qtdAcoes,
      qtdKpis: qtdKpis,
      qtdSaude: qtdSaude,
      totalPendencias: lista.length,
      motivo: motivoPartes.join(' · '),
      liderNome: head.liderNome,
      liderEmail: head.liderEmail,
      gestorNome: head.gestorNome,
      gestorEmail: head.gestorEmail,
      linkProjeto: head.linkProjeto,
      itens: lista,
      enviarFriday: true
    };
    cardObj.explicacaoNivel = govAtivaExplicarNivelProjeto_(cardObj, relatorio && relatorio.parametrosEfetivos);
    return cardObj;
  });

  cards.sort((a, b) => (b.nivel - a.nivel) || (b.atrasoDias - a.atrasoDias) || String(a.projetoCodigo).localeCompare(String(b.projetoCodigo)));
  return cards;
}

// ============================================================================
// CAMADA OPCIONAL GEMINI (CUSTO ZERO / FREE TIER COM FALLBACK SEGURO)
// ============================================================================

function govAtivaChamarGeminiJson_(promptTexto) {
  if (typeof chatbotGeminiConfig_ !== 'function' || typeof chatbotExecutarFetchGemini_ !== 'function') return null;
  const gCfg = chatbotGeminiConfig_();
  if (!gCfg || !gCfg.apiKey) return null;

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(gCfg.model || 'gemini-2.5-flash-lite') + ':generateContent';
  const body = {
    contents: [{ role: 'user', parts: [{ text: promptTexto }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 450,
      responseMimeType: 'application/json'
    }
  };
  try {
    const res = chatbotExecutarFetchGemini_(url, gCfg.apiKey, body);
    if (!res || res.code < 200 || res.code >= 300 || !res.parsed) return null;
    const cand = res.parsed.candidates && res.parsed.candidates[0];
    const txt = cand && cand.content && cand.content.parts && cand.content.parts[0] && cand.content.parts[0].text;
    if (!txt) return null;
    return JSON.parse(String(txt).trim());
  } catch (_) {
    return null;
  }
}

function govAtivaColetarContextoHistorico_(projetosIdsSet) {
  const histPorProj = Object.create(null);
  const prazosPorProj = Object.create(null);
  try {
    const t = lerTabelas_(['Historico']);
    (t.Historico || []).forEach(ev => {
      if (!ev || !ev.projeto_id || !projetosIdsSet.has(String(ev.projeto_id))) return;
      (histPorProj[ev.projeto_id] || (histPorProj[ev.projeto_id] = [])).push({
        data: govAtivaExtrairDia_(ev.data_hora),
        tipo: String(ev.tipo || ''),
        resumo: String(ev.resumo || ev.detalhe || '').slice(0, 180)
      });
    });
  } catch (_) {}
  try {
    if (typeof prazosLerTodos_ === 'function') {
      (prazosLerTodos_() || []).forEach(s => {
        if (!s || !s.projeto_id || !projetosIdsSet.has(String(s.projeto_id))) return;
        (prazosPorProj[s.projeto_id] || (prazosPorProj[s.projeto_id] = [])).push({
          acao: String(s.acao_codigo || s.acao_id || ''),
          status: String(s.status || ''),
          justificativa: String(s.justificativa || '').slice(0, 160)
        });
      });
    }
  } catch (_) {}
  return { histPorProj: histPorProj, prazosPorProj: prazosPorProj };
}

function govAtivaEnriquecerComGemini_(card, contexto, params) {
  if (!params.GOV_IA_GEMINI_ATIVO || card.nivel < 2) return null;
  const hist = (contexto.histPorProj[card.projetoId] || []).slice(-5);
  const prazos = (contexto.prazosPorProj[card.projetoId] || []).slice(-3);
  const topItens = (Array.isArray(card.itens) && card.itens.length ? card.itens : [card]).slice(0, 6)
    .map(it => '- [' + it.nivelLabel + '] ' + it.tipo + ': ' + it.itemTitulo + ' (' + it.motivo + ')');

  const prompt = [
    'Você apoia a equipe de Melhoria Contínua (A3) da Vértice OOH. Responda apenas em JSON válido em pt-BR, sem markdown.',
    'Projeto: ' + card.projetoCodigo + ' - ' + card.projetoNome + ' (' + card.nivelLabel + ')',
    'Motivo geral: ' + (card.explicacaoNivel || card.motivo),
    'Principais criticidades:\n' + topItens.join('\n'),
    'Últimos eventos operacionais: ' + JSON.stringify(hist),
    'Solicitações de prazo recentes: ' + JSON.stringify(prazos),
    'Retorne exatamente as chaves JSON:',
    '{"resumoHistorico":"máx 2 linhas objetivas cruzando histórico e travas","falsaMovimentacao":true_ou_false}'
  ].join('\n');

  const out = govAtivaChamarGeminiJson_(prompt);
  if (!out || typeof out !== 'object') return null;
  return {
    resumoHistorico: String(out.resumoHistorico || '').slice(0, 320),
    falsaMovimentacao: Boolean(out.falsaMovimentacao)
  };
}

function govAtivaGerarBriefingSemanalGemini_(relatorio) {
  const top = (relatorio.projetos || []).filter(p => p.nivel >= 2).slice(0, 10);
  if (!top.length) {
    return 'Carteira A3 sem projetos em N2/N3 nesta segunda-feira.\n\nTodos os projetos ativos operam em N0/N1.';
  }
  const prompt = [
    'Gere um briefing executivo curto (2 ou 3 parágrafos curtos separados por linha em branco, em texto simples pt-BR) para a dupla de governança A3 da Vértice OOH na segunda-feira.',
    'Totais: ' + JSON.stringify(relatorio.totais),
    'Projetos N2/N3: ' + JSON.stringify(top.map(p => ({ codigo: p.codigo, nivel: p.nivelLabel, vencidas: p.qtdVencidas, diasParado: p.diasSemMov, saude: p.indiceSaude, gestor: p.gestorNome }))),
    'Retorne JSON {"briefing":"texto aqui"}'
  ].join('\n');
  const out = govAtivaChamarGeminiJson_(prompt);
  if (out && out.briefing) return String(out.briefing).slice(0, 900);
  return 'Briefing Semanal A3\n\n' + relatorio.totais.n3 + ' projeto(s) em N3 Crítico e ' + relatorio.totais.n2 + ' em N2 Alerta (' + relatorio.totais.elegiveisFriday + ' card(s) consolidados no PulseBoard).';
}

// ============================================================================
// CREDENCIAIS E CONFIGURAÇÃO SEGURA (FRIDAY + GOOGLE CHAT)
// ============================================================================

function govAtivaConfigInterna_() {
  const props = PropertiesService.getScriptProperties();
  let meta = null;
  try {
    const rawMeta = props.getProperty(GOV_ATIVA_PROPS_.FRIDAY_META_JSON);
    if (rawMeta) meta = JSON.parse(rawMeta);
  } catch (_) { meta = null; }
  let ultimoExec = null;
  try {
    const rawExec = props.getProperty(GOV_ATIVA_PROPS_.ULTIMO_EXEC_JSON);
    if (rawExec) ultimoExec = JSON.parse(rawExec);
  } catch (_) { ultimoExec = null; }
  return {
    fridayToken: String(props.getProperty(GOV_ATIVA_PROPS_.FRIDAY_TOKEN) || '').trim(),
    workspaceId: String(props.getProperty(GOV_ATIVA_PROPS_.FRIDAY_WORKSPACE_ID) || '').trim(),
    boardId: String(props.getProperty(GOV_ATIVA_PROPS_.FRIDAY_BOARD_ID) || '').trim(),
    fridayMeta: meta,
    gchatWebhook: String(props.getProperty(GOV_ATIVA_PROPS_.GCHAT_WEBHOOK) || '').trim(),
    ultimoExec: ultimoExec
  };
}

function govAtivaCriarSessaoMcp_(token) {
  if (!token || /[\s?#&]/.test(token)) {
    falhar_('FRIDAY_TOKEN_INVALIDO', 'Token da API PulseBoard não configurado ou inválido.');
  }
  const ctx = { token: token, sequencia: 0, iniciadoEm: Date.now() };
  fridayA3Iniciar_(ctx);
  return ctx;
}

function govAtivaConfirmarId_(ctx, listTool, args, chave, nomeAlvo) {
  const res = fridayA3Ferramenta_(ctx, listTool, args);
  const lista = fridayA3Lista_(res, chave);
  const norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const alvo = norm(nomeAlvo);
  const achado = lista.find(el => norm(el.name || el.nome) === alvo);
  if (achado) return Number(achado.id || achado[chave.slice(0, -1) + '_id']);
  return null;
}

// ============================================================================
// INTEGRAÇÃO FRIDAY (QUADRO CENTRAL IDEMPOTENTE POR ID_ORIGEM)
// ============================================================================

function govAtivaProvisionarEstruturaFriday_(ctx, nomeWorkspaceOpt, nomeBoardOpt) {
  const wsNome = String(nomeWorkspaceOpt || 'Governança A3 · Operação').trim();
  const boardNome = String(nomeBoardOpt || 'Radar da Dupla — Governança A3').trim();

  // 1. Workspace
  const wsList = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_workspaces', {}), 'workspaces');
  let ws = wsList.find(w => String(w.name || '').trim().toLowerCase() === wsNome.toLowerCase());
  let workspaceId = ws ? Number(ws.id) : null;
  if (!workspaceId) {
    const wsRes = fridayA3Ferramenta_(ctx, 'create_workspace', {
      name: wsNome,
      description: 'Workspace interno da equipe de Governança A3 (excluindo projeto de treino).',
      color: '#FF4F00'
    });
    try { workspaceId = fridayA3IdCriado_(wsRes, 'workspace'); }
    catch (_) { workspaceId = govAtivaConfirmarId_(ctx, 'list_workspaces', {}, 'workspaces', wsNome); }
  }
  if (!workspaceId) falhar_('FRIDAY_WS', 'Não foi possível localizar ou criar o workspace no PulseBoard.');

  // 2. Board
  const bList = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_boards', { workspace_id: workspaceId }), 'boards');
  let board = bList.find(b => String(b.name || '').trim().toLowerCase() === boardNome.toLowerCase());
  let boardId = board ? Number(board.id) : null;
  if (!boardId) {
    const bRes = fridayA3Ferramenta_(ctx, 'create_board', {
      workspace_id: workspaceId,
      name: boardNome,
      description: 'Quadro Central Único de ações e KPIs críticos (N2/N3) da carteira A3.'
    });
    try { boardId = fridayA3IdCriado_(bRes, 'board'); }
    catch (_) { boardId = govAtivaConfirmarId_(ctx, 'list_boards', { workspace_id: workspaceId }, 'boards', boardNome); }
  }
  if (!boardId) falhar_('FRIDAY_BOARD', 'Não foi possível localizar ou criar o quadro no PulseBoard.');

  // 3. Grupos do Kanban (5 colunas operacionais)
  const gruposExistentes = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_groups', { board_id: boardId }), 'groups');
  const gruposMap = Object.create(null);
  GOV_ATIVA_GRUPOS_.forEach(gSpec => {
    const ach = gruposExistentes.find(g => String(g.name || '').trim().toLowerCase() === gSpec.nome.toLowerCase());
    if (ach) {
      gruposMap[gSpec.chave] = Number(ach.id);
    } else {
      const gRes = fridayA3Ferramenta_(ctx, 'create_group', { board_id: boardId, name: gSpec.nome, color: gSpec.cor });
      let gid = null;
      try { gid = fridayA3IdCriado_(gRes, 'group'); }
      catch (_) { gid = govAtivaConfirmarId_(ctx, 'list_groups', { board_id: boardId }, 'groups', gSpec.nome); }
      if (gid) gruposMap[gSpec.chave] = gid;
    }
  });

  // 4. Colunas estruturadas
  const colsExistentes = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_columns', { board_id: boardId }), 'columns');
  const colunasMap = Object.create(null);
  GOV_ATIVA_COLUNAS_.forEach(cSpec => {
    const ach = colsExistentes.find(c => String(c.name || '').trim().toLowerCase() === cSpec.nome.toLowerCase());
    if (ach) {
      colunasMap[cSpec.chave] = { id: Number(ach.id), settings: fridayParseColumnSettingsLocal_(ach) };
    } else {
      const args = { board_id: boardId, name: cSpec.nome, type: cSpec.tipo };
      if (cSpec.settings) args.settings = cSpec.settings;
      const cRes = fridayA3Ferramenta_(ctx, 'create_column', args);
      let cid = null;
      try { cid = fridayA3IdCriado_(cRes, 'column'); }
      catch (_) { cid = govAtivaConfirmarId_(ctx, 'list_columns', { board_id: boardId }, 'columns', cSpec.nome); }
      if (cid) colunasMap[cSpec.chave] = { id: cid, settings: cSpec.settings || {} };
    }
  });

  // 5. Alinhar coluna nativa Status ao fluxo do Kanban e mapear colunas nativas (Responsável, Prioridade, Prazo)
  govAtivaGarantirColunasNativas_(ctx, boardId, colunasMap, colsExistentes);

  const meta = {
    schemaVersion: 4,
    workspaceId: workspaceId,
    workspaceNome: wsNome,
    boardId: boardId,
    boardNome: boardNome,
    grupos: gruposMap,
    colunas: colunasMap,
    atualizadoEm: agora_()
  };
  const props = PropertiesService.getScriptProperties();
  props.setProperty(GOV_ATIVA_PROPS_.FRIDAY_WORKSPACE_ID, String(workspaceId));
  props.setProperty(GOV_ATIVA_PROPS_.FRIDAY_BOARD_ID, String(boardId));
  props.setProperty(GOV_ATIVA_PROPS_.FRIDAY_META_JSON, JSON.stringify(meta));
  return meta;
}

function govAtivaGarantirColunasEstruturadas_(ctx, boardId, colunasMap, colsExistentesOpt) {
  const cols = Array.isArray(colsExistentesOpt)
    ? colsExistentesOpt
    : fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_columns', { board_id: boardId }), 'columns');
  let alterou = false;
  GOV_ATIVA_COLUNAS_.forEach(cSpec => {
    if (colunasMap[cSpec.chave] && colunasMap[cSpec.chave].id) return;
    const ach = cols.find(c => String(c.name || '').trim().toLowerCase() === cSpec.nome.toLowerCase());
    if (ach) {
      colunasMap[cSpec.chave] = { id: Number(ach.id), settings: fridayParseColumnSettingsLocal_(ach) };
      alterou = true;
      return;
    }
    const args = { board_id: boardId, name: cSpec.nome, type: cSpec.tipo };
    if (cSpec.settings) args.settings = cSpec.settings;
    const cRes = fridayA3Ferramenta_(ctx, 'create_column', args);
    let cid = null;
    try { cid = fridayA3IdCriado_(cRes, 'column'); } catch (_) {}
    if (!cid) cid = govAtivaConfirmarId_(ctx, 'list_columns', { board_id: boardId }, 'columns', cSpec.nome);
    if (cid) {
      colunasMap[cSpec.chave] = { id: cid, settings: cSpec.settings || {} };
      alterou = true;
    }
  });
  return alterou;
}

function govAtivaFormatarPendenciasAtivas_(card) {
  const lista = (Array.isArray(card.itens) && card.itens.length) ? card.itens : [card];
  const partes = lista.slice(0, 10).map(it => {
    const lvl = String(it.nivelLabel || '').split(' ')[0] || ('N' + (it.nivel || 0));
    const tipoRotulo = String(it.tipo || '').includes('AÇÃO') ? 'Ação' : (String(it.tipo || '').includes('KPI') ? 'KPI' : 'Saúde');
    const tit = govAtivaFormatarTituloItem_(it.itemTitulo, 160);
    const exp = govAtivaExplicarItemLucido_(it);
    return '[' + lvl + '] ' + tipoRotulo + ' — ' + tit + (exp ? ' (' + exp + ')' : '');
  });
  if (lista.length > 10) {
    partes.push('(+' + (lista.length - 10) + ' pendência(s) no A3)');
  }
  return '(' + lista.length + ') ' + partes.join(' | ');
}

function govAtivaGarantirColunasNativas_(ctx, boardId, colunasMap, colsExistentesOpt) {
  const cols = Array.isArray(colsExistentesOpt)
    ? colsExistentesOpt
    : fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_columns', { board_id: boardId }), 'columns');

  const colTipo = c => String((c && (c.type || c.column_type)) || '').trim().toLowerCase();
  const colNome = c => String((c && c.name) || '').trim().toLowerCase();

  // Status nativo do Kanban (preferência pela coluna chamada "Status")
  const statusCol = cols.find(c => colTipo(c) === 'status' && colNome(c) === 'status')
    || cols.find(c => colTipo(c) === 'status' && colNome(c) !== 'criticidade');
  if (statusCol) {
    const settings = fridayParseColumnSettingsLocal_(statusCol);
    const existingOpts = Array.isArray(settings.options) ? settings.options : [];
    const flowIds = new Set(GOV_ATIVA_STATUS_FLUXO_.map(o => o.id));
    const extras = existingOpts.filter(o => o && o.id != null && !flowIds.has(String(o.id)) && !GOV_ATIVA_STATUS_FLUXO_.some(f => f.label.toLowerCase() === String(o.label || '').trim().toLowerCase()));
    const nextOptions = GOV_ATIVA_STATUS_FLUXO_.map(o => ({ id: o.id, label: o.label, color: o.color })).concat(extras);
    const nextSettings = Object.assign({}, settings, { options: nextOptions });
    if (JSON.stringify(existingOpts) !== JSON.stringify(nextOptions)) {
      try {
        fridayA3Ferramenta_(ctx, 'update_column', { column_id: Number(statusCol.id), settings: nextSettings });
      } catch (_) {}
    }
    colunasMap.status_fluxo = { id: Number(statusCol.id), settings: nextSettings };
  }

  const respCol = cols.find(c => colTipo(c) === 'people');
  if (respCol) colunasMap.responsavel = { id: Number(respCol.id), type: 'people' };

  const prioCol = cols.find(c => colTipo(c) === 'priority');
  if (prioCol) colunasMap.prioridade = { id: Number(prioCol.id), type: 'priority', settings: fridayParseColumnSettingsLocal_(prioCol) };

  const prazoCol = cols.find(c => colTipo(c) === 'date');
  if (prazoCol) colunasMap.prazo = { id: Number(prazoCol.id), type: 'date' };
}

function govAtivaResolverOptionIdPrioridade_(colInfo, nivel) {
  const opts = (colInfo && colInfo.settings && Array.isArray(colInfo.settings.options)) ? colInfo.settings.options : [];
  const alvos = nivel === 3
    ? ['high', 'alta', 'urgent', 'urgente', 'critical', 'critica']
    : (nivel === 2 ? ['medium', 'media', 'média', 'normal'] : ['low', 'baixa']);
  for (let i = 0; i < alvos.length; i++) {
    const hit = opts.find(o => String(o.id || '').toLowerCase() === alvos[i] || String(o.label || '').toLowerCase().includes(alvos[i]));
    if (hit) return String(hit.id);
  }
  return nivel === 3 ? 'high' : (nivel === 2 ? 'medium' : 'low');
}

function govAtivaFormatarRotuloProjeto_(codigo, nome, sepOpt) {
  const cod = String(codigo || '').trim();
  const nm = String(nome || '').trim();
  const sep = sepOpt || ' — ';
  if (!cod) return nm;
  if (!nm) return cod;
  const normCod = cod.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normNm = nm.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normCod && normNm.startsWith(normCod)) return nm;
  return cod + sep + nm;
}

function govAtivaFormatarTituloItem_(texto, maxLenOpt) {
  const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
  const maxLen = Number(maxLenOpt) || 240;
  if (!limpo || limpo.length <= maxLen) return limpo;
  const corte = limpo.slice(0, maxLen - 1);
  const ultimoEspaco = corte.lastIndexOf(' ');
  return (ultimoEspaco > Math.floor(maxLen * 0.6) ? corte.slice(0, ultimoEspaco) : corte).trim() + '…';
}

function govAtivaExtrairPendenciasDescricao_(descricao) {
  const mapa = Object.create(null);
  const linhas = String(descricao || '').split(/\r?\n/);
  linhas.forEach(linha => {
    const txt = String(linha || '').trim();
    const m = /^•\s*\[N[0-3]\]\s*(Ação|KPI|Saúde)\s*—\s*(.+):\s+(?:está em N[0-3]\b|atrasada há\b|pendência de planejamento\b|sem medição\b|sem farol\b|fora da meta\b|em atenção\b|desvio recorrente\b|Plano de ação\b|Índice de Saúde\b|risco estrutural\b)/i.exec(txt)
      || /^•\s*\[N[0-3]\]\s*(Ação|KPI|Saúde)\s*—\s*(.+):/i.exec(txt);
    if (!m) return;
    const tipo = m[1].trim();
    const titulo = m[2].replace(/\s+/g, ' ').trim();
    const chave = (tipo + '::' + titulo).toLowerCase();
    mapa[chave] = { tipo: tipo, titulo: titulo, rotulo: tipo + ' — ' + titulo };
  });
  return mapa;
}

function govAtivaExtrairPendenciasAtuaisCard_(card) {
  const listaAtual = (Array.isArray(card.itens) && card.itens.length) ? card.itens : [card];
  const out = [];
  const vistos = Object.create(null);
  listaAtual.slice(0, 10).forEach(it => {
    const tipo = String(it.tipo || '').includes('AÇÃO') ? 'Ação' : (String(it.tipo || '').includes('KPI') ? 'KPI' : 'Saúde');
    const titulo = govAtivaFormatarTituloItem_(it.itemTitulo, 240);
    if (!titulo) return;
    const chave = (tipo + '::' + titulo).toLowerCase();
    if (vistos[chave]) return;
    vistos[chave] = true;
    out.push({ tipo: tipo, titulo: titulo, rotulo: tipo + ' — ' + titulo });
  });
  return out;
}

function govAtivaTitulosEquivalentes_(antigo, atual) {
  const a = String(antigo || '').toLowerCase().trim();
  const b = String(atual || '').toLowerCase().trim();
  if (!a || !b) return false;
  if (a === b) return true;
  // Compatibilidade com cards antigos gravados com corte em 80 caracteres
  const aSemRetic = a.replace(/…$/, '').trim();
  if (a.length >= 70 && b.startsWith(aSemRetic)) return true;
  if (b.slice(0, 80).trim() === a) return true;
  return false;
}

function govAtivaCompararPendenciasCard_(descricaoAnterior, card, snapAnteriorOpt) {
  let anteriores = Object.create(null);
  if (Array.isArray(snapAnteriorOpt) && snapAnteriorOpt.length) {
    snapAnteriorOpt.forEach(p => {
      if (!p || !p.tipo || !p.titulo) return;
      const chave = (p.tipo + '::' + p.titulo).toLowerCase();
      anteriores[chave] = { tipo: p.tipo, titulo: p.titulo, rotulo: p.rotulo || (p.tipo + ' — ' + p.titulo) };
    });
  } else {
    anteriores = govAtivaExtrairPendenciasDescricao_(descricaoAnterior);
  }

  const atuaisLista = govAtivaExtrairPendenciasAtuaisCard_(card);
  const atuais = Object.create(null);
  atuaisLista.forEach(p => {
    atuais[(p.tipo + '::' + p.titulo).toLowerCase()] = p;
  });

  const chavesAnteriores = Object.keys(anteriores);
  const chavesAtuais = Object.keys(atuais);
  const casadosAtuais = Object.create(null);
  let precisaAtualizarDescricao = false;

  const resolvidas = [];
  chavesAnteriores.forEach(kAnt => {
    const ant = anteriores[kAnt];
    if (atuais[kAnt]) {
      casadosAtuais[kAnt] = true;
      return;
    }
    const kEquiv = chavesAtuais.find(kAt =>
      !casadosAtuais[kAt] &&
      atuais[kAt].tipo.toLowerCase() === ant.tipo.toLowerCase() &&
      govAtivaTitulosEquivalentes_(ant.titulo, atuais[kAt].titulo)
    );
    if (kEquiv) {
      casadosAtuais[kEquiv] = true;
      precisaAtualizarDescricao = true;
      return;
    }
    resolvidas.push(ant.rotulo);
  });

  const adicionadas = [];
  if (chavesAnteriores.length > 0) {
    chavesAtuais.forEach(kAt => {
      if (!casadosAtuais[kAt] && !anteriores[kAt]) {
        adicionadas.push(atuais[kAt].rotulo);
      }
    });
  }

  return {
    resolvidas: resolvidas,
    adicionadas: adicionadas,
    precisaAtualizarDescricao: precisaAtualizarDescricao,
    atuaisLista: atuaisLista
  };
}

function govAtivaNormalizarEntradaSnapshot_(rawEntry) {
  if (Array.isArray(rawEntry)) {
    return { itens: rawEntry, resolvidoEm: null, regularizadoEmTratativa: false };
  }
  if (rawEntry && typeof rawEntry === 'object') {
    return {
      itens: Array.isArray(rawEntry.itens) ? rawEntry.itens : [],
      resolvidoEm: rawEntry.resolvidoEm ? String(rawEntry.resolvidoEm) : null,
      regularizadoEmTratativa: Boolean(rawEntry.regularizadoEmTratativa)
    };
  }
  return null;
}

function govAtivaLimparSnapshotsAntigos_(snap, hojeIso, diasRetencaoOpt) {
  if (!snap || typeof snap !== 'object') return false;
  const dias = Math.max(1, Math.trunc(Number(diasRetencaoOpt || 7)));
  let alterou = false;
  Object.keys(snap).forEach(k => {
    const entry = govAtivaNormalizarEntradaSnapshot_(snap[k]);
    if (!entry) {
      delete snap[k];
      alterou = true;
      return;
    }
    if (entry.resolvidoEm && govAtivaDiferencaDias_(hojeIso, entry.resolvidoEm) > dias) {
      delete snap[k];
      alterou = true;
    }
  });
  return alterou;
}

function govAtivaCarregarSnapshotPendencias_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(GOV_ATIVA_PROPS_.SNAP_PENDENCIAS_JSON);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (_) {}
  return Object.create(null);
}

function govAtivaSalvarSnapshotPendencias_(snap) {
  try {
    PropertiesService.getScriptProperties().setProperty(GOV_ATIVA_PROPS_.SNAP_PENDENCIAS_JSON, JSON.stringify(snap || {}));
  } catch (_) {}
}

function govAtivaSalvarRascunhoDescricao_(projetoId, dados) {
  const pid = String(projetoId || '').trim();
  if (!pid || !dados) return false;
  try {
    const props = PropertiesService.getScriptProperties();
    let idx = [];
    try {
      const rawIdx = props.getProperty(GOV_ATIVA_PROPS_.DESC_INDEX_JSON);
      if (rawIdx) {
        const parsed = JSON.parse(rawIdx);
        if (Array.isArray(parsed)) idx = parsed;
      }
    } catch (_) {}

    const payload = {
      projetoId: pid,
      projetoCodigo: String(dados.projetoCodigo || pid),
      rotuloProjeto: String(dados.rotuloProjeto || dados.projetoCodigo || pid),
      liderNome: String(dados.liderNome || ''),
      nivel: Number(dados.nivel || 0),
      nivelLabel: String(dados.nivelLabel || ''),
      fridayItemId: dados.fridayItemId ? Number(dados.fridayItemId) : null,
      tituloSugerido: String(dados.tituloSugerido || '').slice(0, 180),
      descricaoSugerida: String(dados.descricaoSugerida || '').slice(0, 5500),
      motivoAlteracao: String(dados.motivoAlteracao || '').slice(0, 500),
      geradoEm: String(dados.geradoEm || agora_()),
      usouIa: Boolean(dados.usouIa)
    };
    props.setProperty(GOV_ATIVA_PROPS_.DESC_ITEM_PREFIX + pid, JSON.stringify(payload));
    idx = idx.filter(x => x && String(x.projetoId) !== pid);
    idx.unshift({ projetoId: pid, geradoEm: payload.geradoEm });
    props.setProperty(GOV_ATIVA_PROPS_.DESC_INDEX_JSON, JSON.stringify(idx.slice(0, 80)));
    return true;
  } catch (_) {
    return false;
  }
}

function govAtivaListarRascunhosDescricao_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const rawIdx = props.getProperty(GOV_ATIVA_PROPS_.DESC_INDEX_JSON);
    if (!rawIdx) return [];
    const idx = JSON.parse(rawIdx);
    if (!Array.isArray(idx) || !idx.length) return [];
    const out = [];
    idx.forEach(entry => {
      const pid = entry && String(entry.projetoId || '').trim();
      if (!pid) return;
      try {
        const raw = props.getProperty(GOV_ATIVA_PROPS_.DESC_ITEM_PREFIX + pid);
        if (!raw) return;
        const obj = JSON.parse(raw);
        if (obj && obj.projetoId) out.push(obj);
      } catch (_) {}
    });
    return out;
  } catch (_) {
    return [];
  }
}

function govAtivaObterRascunhoDescricao_(projetoId) {
  const pid = String(projetoId || '').trim();
  if (!pid) return null;
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(GOV_ATIVA_PROPS_.DESC_ITEM_PREFIX + pid);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function govAtivaRemoverRascunhoDescricao_(projetoId) {
  const pid = String(projetoId || '').trim();
  if (!pid) return false;
  try {
    const props = PropertiesService.getScriptProperties();
    props.deleteProperty(GOV_ATIVA_PROPS_.DESC_ITEM_PREFIX + pid);
    const rawIdx = props.getProperty(GOV_ATIVA_PROPS_.DESC_INDEX_JSON);
    if (rawIdx) {
      const idx = JSON.parse(rawIdx);
      if (Array.isArray(idx)) {
        const filtrado = idx.filter(x => x && String(x.projetoId) !== pid);
        props.setProperty(GOV_ATIVA_PROPS_.DESC_INDEX_JSON, JSON.stringify(filtrado));
      }
    }
    return true;
  } catch (_) {
    return false;
  }
}

function govAtivaResolverOptionIdStatusDesc_(colInfo, alvoId) {
  const opts = (colInfo && colInfo.settings && Array.isArray(colInfo.settings.options)) ? colInfo.settings.options : [];
  const hit = opts.find(o => String(o.id || '').toLowerCase() === String(alvoId || '').toLowerCase());
  if (hit) return String(hit.id);
  const labelAlvo = alvoId === 'atualizar' ? 'atualizar' : 'dia';
  const hitLbl = opts.find(o => String(o.label || '').toLowerCase().includes(labelAlvo));
  return hitLbl ? String(hitLbl.id) : String(alvoId || 'em_dia');
}

function govAtivaDescobrirFerramentaAtualizarItem_(ctx) {
  if (typeof fridayA3ListarFerramentas_ !== 'function') return null;
  try {
    const tools = fridayA3ListarFerramentas_(ctx);
    const nomes = tools.map(t => String(t && t.name || '')).filter(Boolean);
    const candidata = tools.find(t => /^(update|edit)_(item|task|card)$/i.test(String(t && t.name || '')))
      || tools.find(t => {
        const nm = String(t && t.name || '').toLowerCase();
        const props = (t && t.inputSchema && t.inputSchema.properties) || {};
        return (nm.includes('update') || nm.includes('edit')) && nm.includes('item') && !nm.includes('cell') && (props.description || props.name || props.title);
      });
    if (!candidata) {
      console.log('PulseBoard MCP: nenhuma ferramenta de edição de título/descrição encontrada. Ferramentas disponíveis: ' + nomes.join(', '));
      return null;
    }
    const props = (candidata.inputSchema && candidata.inputSchema.properties) || {};
    const keys = Object.keys(props);
    const idKey = props.item_id ? 'item_id' : (props.task_id ? 'task_id' : (props.id ? 'id' : 'item_id'));
    const nameKey = props.name ? 'name' : (props.title ? 'title' : '');
    const descKey = props.description ? 'description' : (props.content ? 'content' : (props.body ? 'body' : ''));
    console.log('PulseBoard MCP: ferramenta de atualização de item detectada -> ' + candidata.name + ' (params: ' + keys.join(', ') + ')');
    return { name: String(candidata.name), idKey: idKey, nameKey: nameKey, descKey: descKey };
  } catch (err) {
    console.log('PulseBoard MCP: não foi possível listar ferramentas (tools/list): ' + (err && err.message ? err.message : String(err)));
    return null;
  }
}

function govAtivaAtualizarItemFriday_(ctx, updateSpec, itemId, novoTitulo, novaDescricao) {
  if (!updateSpec || !updateSpec.name) return false;
  const args = {};
  args[updateSpec.idKey || 'item_id'] = itemId;
  if (updateSpec.nameKey) args[updateSpec.nameKey] = novoTitulo;
  if (updateSpec.descKey) args[updateSpec.descKey] = novaDescricao;
  fridayA3Ferramenta_(ctx, updateSpec.name, args);
  return true;
}

function govAtivaFormatarDescricaoCard_(card, ia) {
  const lista = (Array.isArray(card.itens) && card.itens.length) ? card.itens : [card];
  const tagNivel = String(card.nivelLabel || '').split(' ')[0] || ('N' + (card.nivel || 0));
  const explicacao = card.explicacaoNivel || govAtivaExplicarNivelProjeto_(card);
  const rotuloProjeto = govAtivaFormatarRotuloProjeto_(card.projetoCodigo, card.projetoNome, ' — ');
  const metaBits = ['Criticidade: ' + card.nivelLabel];
  if (card.indiceSaude != null) metaBits.push('Saúde: ' + Math.round(card.indiceSaude) + ' pts');
  if (card.diasSemMov > 0) metaBits.push('Sem atualização: ' + card.diasSemMov + 'd');

  const linhas = [
    rotuloProjeto + ' | Líder: ' + card.liderNome,
    metaBits.join(' | '),
    '',
    'Por que este projeto está em ' + tagNivel + ':',
    explicacao,
    '',
    'Criticidades identificadas (' + lista.length + '):'
  ];

  lista.slice(0, 10).forEach(it => {
    const lvl = String(it.nivelLabel || '').split(' ')[0];
    const tipoRotulo = String(it.tipo || '').includes('AÇÃO') ? 'Ação' : (String(it.tipo || '').includes('KPI') ? 'KPI' : 'Saúde');
    linhas.push('• [' + lvl + '] ' + tipoRotulo + ' — ' + govAtivaFormatarTituloItem_(it.itemTitulo, 240) + ': ' + govAtivaExplicarItemLucido_(it) + '.');
  });
  if (lista.length > 10) {
    linhas.push('• (+' + (lista.length - 10) + ' pendência(s) no A3)');
  }
  if (ia && ia.resumoHistorico) {
    linhas.push('', 'Diagnóstico IA:', ia.resumoHistorico);
  }
  if (ia && ia.falsaMovimentacao) {
    linhas.push('', 'Sinal de atenção: possível falsa movimentação recente.');
  }
  linhas.push('', 'Nota: a lista viva atualizada diariamente fica na coluna "Pendências Ativas" e o histórico de mudanças nos Comentários.');
  if (card.linkProjeto) {
    linhas.push('', 'Abrir no A3: ' + card.linkProjeto);
  }
  return linhas.join('\n');
}

function fridayParseColumnSettingsLocal_(col) {
  if (!col || col.settings == null) return {};
  if (typeof col.settings === 'string') {
    try { return JSON.parse(col.settings); } catch (_) { return {}; }
  }
  return typeof col.settings === 'object' ? col.settings : {};
}

function govAtivaResolverOptionIdStatus_(colInfo, nivel) {
  const opts = (colInfo && colInfo.settings && Array.isArray(colInfo.settings.options)) ? colInfo.settings.options : [];
  const alvoId = nivel === 3 ? 'n3_critico' : (nivel === 2 ? 'n2_alerta' : 'resolvido');
  const exact = opts.find(o => String(o.id) === alvoId);
  if (exact) return String(exact.id);
  const byLabel = opts.find(o => String(o.label || '').toLowerCase().includes(nivel === 3 ? 'n3' : (nivel === 2 ? 'n2' : 'resolv')));
  return byLabel ? String(byLabel.id) : alvoId;
}

function govAtivaSincronizarFriday_(cardsElegiveis, cfgInterna, params, contextoHist, opcoesExecOpt) {
  const opcoesExec = opcoesExecOpt || {};
  const tempoLimiteMs = Number(opcoesExec.tempoLimiteMs) || 185000;
  const maxGemini = Number.isFinite(Number(opcoesExec.maxGemini)) ? Number(opcoesExec.maxGemini) : 15;
  const meta = cfgInterna.fridayMeta;
  if (!cfgInterna.fridayToken || !meta || !meta.boardId || !meta.grupos || !meta.colunas) {
    return { executado: false, motivo: 'Quadro Central no PulseBoard ainda não provisionado.', criados: [], escalados: [], reabertos: [], slaEstourados: [], atualizados: 0, atualizadosDetalhes: [], resolvidos: 0, resolvidosDetalhes: [], pendentes: 0, totalElegiveis: cardsElegiveis.length, errosItens: [] };
  }

  const ctx = govAtivaCriarSessaoMcp_(cfgInterna.fridayToken);
  const boardId = Number(meta.boardId);

  // Atualiza quadros já provisionados para alinhar Status do Kanban + Responsável/Prioridade/Prazo + Pendências Ativas + Descrição PulseBoard
  if (!meta.colunas.status_fluxo || !meta.colunas.pendencias_ativas || !meta.colunas.status_descricao || Number(meta.schemaVersion || 0) < 4) {
    try {
      const colsBoard = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_columns', { board_id: boardId }), 'columns');
      govAtivaGarantirColunasEstruturadas_(ctx, boardId, meta.colunas, colsBoard);
      govAtivaGarantirColunasNativas_(ctx, boardId, meta.colunas, colsBoard);
      meta.schemaVersion = 4;
      meta.atualizadoEm = agora_();
      PropertiesService.getScriptProperties().setProperty(GOV_ATIVA_PROPS_.FRIDAY_META_JSON, JSON.stringify(meta));
    } catch (_) {}
  }

  const colIdOrigem = meta.colunas.id_origem && Number(meta.colunas.id_origem.id);
  const grupoEntrada = Number(meta.grupos.entrada);
  const grupoChat = Number(meta.grupos.chat || 0);
  const grupoReuniao = Number(meta.grupos.reuniao || 0);
  const grupoResolvido = Number(meta.grupos.resolvido);
  if (!grupoEntrada) {
    falhar_('FRIDAY_ESTRUTURA', 'Grupo "Entrada Automática" não encontrado nos metadados do PulseBoard. Clique em "Provisionar Quadro Central no PulseBoard" novamente.');
  }

  const segredos = [cfgInterna.fridayToken, cfgInterna.gchatWebhook];
  const errosItens = [];
  const registrarErroItem_ = msg => {
    if (errosItens.length < 10) errosItens.push(govAtivaSanitizarErro_(msg, segredos));
  };

  // Mapeia membros do workspace para preencher a coluna nativa Responsável (people)
  const membroPorEmail = Object.create(null);
  const membroPorNome = Object.create(null);
  if (meta.workspaceId && meta.colunas.responsavel) {
    try {
      const membros = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_workspace_members', { workspace_id: Number(meta.workspaceId) }), 'members');
      membros.forEach(m => {
        const uid = m.user_id !== undefined ? m.user_id : m.id;
        if (uid == null) return;
        const em = String(m.email || '').trim().toLowerCase();
        const nm = String(m.name || m.nome || '').trim().toLowerCase();
        if (em) membroPorEmail[em] = String(uid);
        if (nm) membroPorNome[nm] = String(uid);
      });
    } catch (_) {}
  }

  // Carrega todos os itens atuais do quadro para idempotência (chave ID_ORIGEM ou código do projeto no título)
  const codigoParaOrigem = Object.create(null);
  cardsElegiveis.forEach(c => {
    if (c && c.projetoCodigo) codigoParaOrigem[String(c.projetoCodigo).trim().toUpperCase()] = c.idOrigem;
  });

  const gruposBoard = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_groups', { board_id: boardId }), 'groups');
  const existentesPorOrigem = Object.create(null);

  gruposBoard.forEach(g => {
    const gid = Number(g.id);
    const items = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_items', { group_id: gid }), 'items');
    items.forEach(it => {
      const cols = Array.isArray(it.columns) ? it.columns : [];
      const valsByColId = Object.create(null);
      cols.forEach(c => { valsByColId[Number(c.column_id)] = c.value == null ? '' : String(c.value); });
      let idOrig = colIdOrigem ? String(valsByColId[colIdOrigem] || '').trim() : '';
      if (!idOrig && it.description) {
        const m = /ID_ORIGEM:\s*([^\s\n]+)/.exec(String(it.description));
        if (m) idOrig = m[1].trim();
      }
      if (!idOrig && it.name) {
        const mTit = /^\[N[1-3]\]\s+([A-Z0-9_-]+)/i.exec(String(it.name).trim());
        if (mTit) {
          const mapped = codigoParaOrigem[mTit[1].toUpperCase()];
          if (mapped) idOrig = mapped;
        }
      }
      if (idOrig) {
        existentesPorOrigem[idOrig] = { item: it, groupId: gid, valsByColId: valsByColId };
      }
    });
  });

  const atualizarCelulaSegura_ = (itemId, chave, valor, fallbackOpt) => {
    const cInfo = meta.colunas[chave];
    if (!cInfo || !cInfo.id) return false;
    const cid = Number(cInfo.id);
    const valStr = String(valor == null ? '' : valor);
    if (valStr === '') return false;
    try {
      fridayA3Ferramenta_(ctx, 'update_cell_value', { item_id: itemId, column_id: cid, value: valStr });
      return true;
    } catch (err) {
      const fallbackVal = chave === 'link_a3'
        ? JSON.stringify({ url: valStr, text: 'Abrir A3' })
        : (fallbackOpt || '');
      if (fallbackVal && fallbackVal !== valStr) {
        try {
          fridayA3Ferramenta_(ctx, 'update_cell_value', { item_id: itemId, column_id: cid, value: String(fallbackVal) });
          return true;
        } catch (err2) {
          registrarErroItem_('Coluna ' + chave + ' (item ' + itemId + '): ' + (err2 && err2.message ? err2.message : String(err2)));
          return false;
        }
      }
      registrarErroItem_('Coluna ' + chave + ' (item ' + itemId + '): ' + (err && err.message ? err.message : String(err)));
      return false;
    }
  };

  const ativosMap = Object.create(null);
  cardsElegiveis.forEach(card => { ativosMap[card.idOrigem] = card; });

  const statusAtivosSet = new Set(['entrada', 'chat', 'reuniao', 'aguardando']);
  const updateItemSpec = govAtivaDescobrirFerramentaAtualizarItem_(ctx);
  const snapPendencias = govAtivaCarregarSnapshotPendencias_();
  let snapAlterado = false;
  const hojeIso = hoje_();
  const criados = [];
  const escalados = [];
  const reabertos = [];
  const slaEstourados = [];
  const atualizadosDetalhes = [];
  const resolvidosDetalhes = [];
  let atualizados = 0;
  let resolvidos = 0;
  let pendentes = 0;
  let chamadasGemini = 0;

  cardsElegiveis.forEach(card => {
    if (Date.now() - ctx.iniciadoEm > tempoLimiteMs) {
      pendentes++;
      return;
    }

    const existente = existentesPorOrigem[card.idOrigem];
    const critOptionId = govAtivaResolverOptionIdStatus_(meta.colunas.criticidade, card.nivel);
    const prioridadeOpt = govAtivaResolverOptionIdPrioridade_(meta.colunas.prioridade, card.nivel);
    const prazoSla = govAtivaAdicionarDiasUteis_(hojeIso, card.nivel === 3 ? 1 : (params.GOV_SLA_RETORNO_N2_DIAS || 3));
    const gestorEmailLower = String(card.gestorEmail || '').trim().toLowerCase();
    const gestorNomeLower = String(card.gestorNome || '').trim().toLowerCase();
    const responsavelId = membroPorEmail[gestorEmailLower] || membroPorNome[gestorNomeLower] || '';
    const rotuloProjeto = govAtivaFormatarRotuloProjeto_(card.projetoCodigo, card.projetoNome, ' · ');

    const colValues = {
      id_origem: card.idOrigem,
      projeto: rotuloProjeto,
      tipo: card.tipo,
      criticidade: critOptionId,
      lider: card.liderNome,
      motivo: card.explicacaoNivel || card.motivo,
      pendencias_ativas: govAtivaFormatarPendenciasAtivas_(card),
      atraso_dias: String(card.atrasoDias || 0),
      link_a3: card.linkProjeto || ''
    };
    if (meta.colunas.prioridade) colValues.prioridade = prioridadeOpt;
    if (meta.colunas.responsavel && responsavelId) colValues.responsavel = responsavelId;

    if (!existente) {
      let ia = null;
      if (chamadasGemini < maxGemini) {
        chamadasGemini++;
        ia = govAtivaEnriquecerComGemini_(card, contextoHist, params);
      }
      card.ia = ia;

      const titulo = '[' + card.nivelLabel.split(' ')[0] + '] ' + govAtivaFormatarTituloItem_(rotuloProjeto, 105);
      const descricao = govAtivaFormatarDescricaoCard_(card, ia);
      try {
        const createRes = fridayA3Ferramenta_(ctx, 'create_item', {
          group_id: grupoEntrada,
          name: titulo,
          description: descricao
        });
        let newItemId = null;
        try { newItemId = fridayA3IdCriado_(createRes, 'item'); } catch (_) {
          newItemId = govAtivaConfirmarId_(ctx, 'list_items', { group_id: grupoEntrada }, 'items', titulo);
        }
        if (newItemId) {
          if (meta.colunas.status_fluxo) atualizarCelulaSegura_(newItemId, 'status_fluxo', 'entrada');
          if (meta.colunas.status_descricao) atualizarCelulaSegura_(newItemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'em_dia'));
          if (meta.colunas.prazo) atualizarCelulaSegura_(newItemId, 'prazo', prazoSla);
          Object.keys(colValues).forEach(k => {
            if (colValues[k] !== '') atualizarCelulaSegura_(newItemId, k, colValues[k], k === 'responsavel' ? card.gestorEmail : '');
          });
        }
        govAtivaRemoverRascunhoDescricao_(card.projetoId);
        snapPendencias[card.idOrigem] = {
          itens: govAtivaExtrairPendenciasAtuaisCard_(card),
          resolvidoEm: null,
          regularizadoEmTratativa: false
        };
        snapAlterado = true;
        criados.push({ item: card, fridayItemId: newItemId });
      } catch (errItem) {
        registrarErroItem_(card.projetoCodigo + ' (' + card.idOrigem + '): ' + (errItem && errItem.message ? errItem.message : String(errItem)));
      }
      return;
    }

    // Card já existe: atualiza campos objetivos, sincroniza descrição (quando suportado pelo MCP) e respeita o estágio do Kanban
    const itemId = Number(existente.item.id);
    const critAtual = meta.colunas.criticidade ? String(existente.valsByColId[Number(meta.colunas.criticidade.id)] || '') : '';
    const escalouN3 = card.nivel === 3 && critAtual !== 'n3_critico' && !/n3/i.test(critAtual);

    let mudouAlgo = false;
    const alteracoesCruciais = [];
    if (meta.colunas.prazo) {
      const prazoAtual = govAtivaExtrairDia_(existente.valsByColId[Number(meta.colunas.prazo.id)]);
      if ((!prazoAtual || (escalouN3 && prazoAtual > prazoSla)) && atualizarCelulaSegura_(itemId, 'prazo', prazoSla)) {
        mudouAlgo = true;
      }
    }
    Object.keys(colValues).forEach(k => {
      const cInfo = meta.colunas[k];
      if (!cInfo || !cInfo.id) return;
      const cid = Number(cInfo.id);
      const novo = String(colValues[k] || '');
      const atual = String(existente.valsByColId[cid] || '');
      if (novo !== '' && novo !== atual) {
        if (atualizarCelulaSegura_(itemId, k, novo, k === 'responsavel' ? card.gestorEmail : '')) {
          mudouAlgo = true;
          // Apenas alterações cruciais disparam comentário no card e lembrete no Google Chat (ignora ruído diário como +1 dia de atraso)
          if (k === 'criticidade') {
            alteracoesCruciais.push('Criticidade alterada para ' + (card.nivelLabel || novo));
          } else if (k === 'lider') {
            alteracoesCruciais.push('Líder alterado para ' + novo);
          } else if (k === 'responsavel') {
            alteracoesCruciais.push('Responsável atualizado no PulseBoard');
          } else if (k === 'motivo') {
            alteracoesCruciais.push('Motivo principal atualizado: ' + govAtivaFormatarTituloItem_(novo, 240));
          }
        }
      }
    });

    // Compara pendências com o último snapshot (ou descrição anterior na primeira vez): remove ações/KPIs solucionados e adiciona novos
    const snapEntryAnt = govAtivaNormalizarEntradaSnapshot_(snapPendencias[card.idOrigem]);
    const diffPendencias = govAtivaCompararPendenciasCard_(existente.item.description, card, snapEntryAnt ? snapEntryAnt.itens : null);
    const novoTitulo = '[' + card.nivelLabel.split(' ')[0] + '] ' + govAtivaFormatarTituloItem_(rotuloProjeto, 105);
    const tituloMudou = String(existente.item.name || '').trim() !== novoTitulo.trim();
    const descTemRedundanciaLegada = /\(o projeto acumula \d+ ações vencidas/i.test(String(existente.item.description || ''));
    let descricaoAtualizadaNoFriday = false;
    if (diffPendencias.resolvidas.length || diffPendencias.adicionadas.length || diffPendencias.precisaAtualizarDescricao || descTemRedundanciaLegada || tituloMudou || escalouN3) {
      const novaDescricao = govAtivaFormatarDescricaoCard_(card, null);
      if (updateItemSpec) {
        try {
          descricaoAtualizadaNoFriday = govAtivaAtualizarItemFriday_(ctx, updateItemSpec, itemId, novoTitulo, novaDescricao);
          if (descricaoAtualizadaNoFriday) mudouAlgo = true;
        } catch (errUpdDesc) {
          registrarErroItem_(card.projetoCodigo + ' (atualizar descrição): ' + (errUpdDesc && errUpdDesc.message ? errUpdDesc.message : String(errUpdDesc)));
        }
      }
      const temColPendencias = Boolean(meta.colunas.pendencias_ativas && meta.colunas.pendencias_ativas.id);
      diffPendencias.resolvidas.forEach(r => {
        const suf = descricaoAtualizadaNoFriday
          ? '✅ Pendência solucionada e removida do card: '
          : (temColPendencias ? '✅ Pendência solucionada (removida de Pendências Ativas): ' : '✅ Pendência solucionada no A3: ');
        alteracoesCruciais.push(suf + r);
      });
      diffPendencias.adicionadas.forEach(a => {
        const suf = descricaoAtualizadaNoFriday
          ? '➕ Nova pendência crítica adicionada ao card: '
          : (temColPendencias ? '➕ Nova pendência crítica (adicionada em Pendências Ativas): ' : '➕ Nova pendência crítica no A3: ');
        alteracoesCruciais.push(suf + a);
      });
    }
    if (diffPendencias.resolvidas.length || diffPendencias.adicionadas.length || !snapEntryAnt || snapEntryAnt.resolvidoEm || snapEntryAnt.regularizadoEmTratativa) {
      snapPendencias[card.idOrigem] = {
        itens: diffPendencias.atuaisLista,
        resolvidoEm: null,
        regularizadoEmTratativa: false
      };
      snapAlterado = true;
    }

    const statusAtual = meta.colunas.status_fluxo
      ? String(existente.valsByColId[Number(meta.colunas.status_fluxo.id)] || '').trim()
      : '';

    let foiReaberto = false;
    let reincidente = false;
    let diasDesdeResolucao = null;

    if (statusAtual === 'resolvido' || (grupoResolvido && existente.groupId === grupoResolvido)) {
      foiReaberto = true;
      if (snapEntryAnt && snapEntryAnt.resolvidoEm) {
        diasDesdeResolucao = govAtivaDiferencaDias_(hojeIso, snapEntryAnt.resolvidoEm);
        reincidente = diasDesdeResolucao <= 7;
      }
      try {
        if (meta.colunas.status_fluxo) atualizarCelulaSegura_(itemId, 'status_fluxo', 'entrada');
        if (meta.colunas.prazo) atualizarCelulaSegura_(itemId, 'prazo', prazoSla);
        if (grupoEntrada && existente.groupId !== grupoEntrada) {
          fridayA3Ferramenta_(ctx, 'move_item', { item_id: itemId, target_group_id: grupoEntrada });
        }
        const msgReabertura = reincidente
          ? ('🔁 Reaberto automaticamente pela Governança Ativa A3 (Reincidência após ' + diasDesdeResolucao + ' dia(s)).\n\nMotivo: ' + card.motivo)
          : ('Reaberto automaticamente pela Governança Ativa A3.\n\nMotivo: ' + card.motivo);
        fridayA3Ferramenta_(ctx, 'add_comment', {
          item_id: itemId,
          content: msgReabertura
        });
        mudouAlgo = true;
        alteracoesCruciais.push(reincidente
          ? ('🔁 Reincidência: card reaberto após ' + diasDesdeResolucao + ' dia(s) (movido para Entrada Automática)')
          : '🔄 Card reaberto automaticamente (movido para Entrada Automática)');
      } catch (errReopen) {
        registrarErroItem_(card.projetoCodigo + ' (reabrir): ' + (errReopen && errReopen.message ? errReopen.message : String(errReopen)));
      }
    } else if (meta.colunas.status_fluxo && (!statusAtual || (!statusAtivosSet.has(statusAtual) && statusAtual !== 'resolvido'))) {
      if (atualizarCelulaSegura_(itemId, 'status_fluxo', 'entrada')) {
        mudouAlgo = true;
      }
    } else if (statusAtivosSet.has(statusAtual) && meta.grupos[statusAtual]) {
      const targetGid = Number(meta.grupos[statusAtual]);
      if (targetGid && existente.groupId !== targetGid) {
        try {
          fridayA3Ferramenta_(ctx, 'move_item', { item_id: itemId, target_group_id: targetGid });
          mudouAlgo = true;
        } catch (errSyncGrp) {
          registrarErroItem_(card.projetoCodigo + ' (espelhar grupo): ' + (errSyncGrp && errSyncGrp.message ? errSyncGrp.message : String(errSyncGrp)));
        }
      }
    }

    if (!foiReaberto && meta.colunas.prazo) {
      const emEntrada = statusAtual === 'entrada' || (!statusAtual && existente.groupId === grupoEntrada);
      const prazoCardIso = govAtivaExtrairDia_(existente.valsByColId[Number(meta.colunas.prazo.id)]);
      if (emEntrada && prazoCardIso && prazoCardIso < hojeIso) {
        const diasUteisAtraso = govAtivaDiasUteisEntre_(prazoCardIso, hojeIso);
        if (diasUteisAtraso >= 1) {
          slaEstourados.push({
            item: card,
            fridayItemId: itemId,
            prazoSla: prazoCardIso,
            diasUteisAtraso: diasUteisAtraso
          });
        }
      }
    }

    if (escalouN3) {
      let ia = null;
      if (chamadasGemini < maxGemini) {
        chamadasGemini++;
        ia = govAtivaEnriquecerComGemini_(card, contextoHist, params);
      }
      card.ia = ia;
      let rascunhoGerado = false;
      if (!descricaoAtualizadaNoFriday) {
        const descComIa = govAtivaFormatarDescricaoCard_(card, ia);
        rascunhoGerado = govAtivaSalvarRascunhoDescricao_(card.projetoId, {
          projetoId: card.projetoId,
          projetoCodigo: card.projetoCodigo,
          rotuloProjeto: rotuloProjeto,
          liderNome: card.liderNome,
          nivel: card.nivel,
          nivelLabel: card.nivelLabel,
          fridayItemId: itemId,
          tituloSugerido: novoTitulo,
          descricaoSugerida: descComIa,
          motivoAlteracao: 'Escalonamento para ' + card.nivelLabel + (alteracoesCruciais.length ? ' · ' + alteracoesCruciais.slice(0, 3).join(' · ') : ''),
          geradoEm: agora_(),
          usouIa: Boolean(ia && ia.resumoHistorico)
        });
        if (meta.colunas.status_descricao) {
          atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'atualizar'));
        }
      } else {
        govAtivaRemoverRascunhoDescricao_(card.projetoId);
        if (meta.colunas.status_descricao) {
          atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'em_dia'));
        }
      }
      const partesCom = [
        '**Escalonamento automático para ' + card.nivelLabel + '**',
        'Motivo: ' + (card.explicacaoNivel || card.motivo)
      ];
      try {
        fridayA3Ferramenta_(ctx, 'add_comment', { item_id: itemId, content: partesCom.join('\n\n') });
      } catch (errCom) {
        registrarErroItem_(card.projetoCodigo + ' (comentário N3): ' + (errCom && errCom.message ? errCom.message : String(errCom)));
      }
      escalados.push({
        item: card,
        fridayItemId: itemId,
        rascunhoGerado: rascunhoGerado,
        tituloMudou: true,
        novoTitulo: novoTitulo,
        foiReaberto: foiReaberto,
        reincidente: reincidente,
        diasDesdeResolucao: diasDesdeResolucao
      });
    } else if (mudouAlgo || alteracoesCruciais.length > 0) {
      atualizados++;
      if (alteracoesCruciais.length > 0) {
        let rascunhoGerado = false;
        if (!descricaoAtualizadaNoFriday) {
          let ia = null;
          if (chamadasGemini < maxGemini) {
            chamadasGemini++;
            ia = govAtivaEnriquecerComGemini_(card, contextoHist, params);
          }
          card.ia = ia;
          const descComIa = govAtivaFormatarDescricaoCard_(card, ia);
          rascunhoGerado = govAtivaSalvarRascunhoDescricao_(card.projetoId, {
            projetoId: card.projetoId,
            projetoCodigo: card.projetoCodigo,
            rotuloProjeto: rotuloProjeto,
            liderNome: card.liderNome,
            nivel: card.nivel,
            nivelLabel: card.nivelLabel,
            fridayItemId: itemId,
            tituloSugerido: novoTitulo,
            descricaoSugerida: descComIa,
            motivoAlteracao: alteracoesCruciais.slice(0, 4).join(' · '),
            geradoEm: agora_(),
            usouIa: Boolean(ia && ia.resumoHistorico)
          });
          if (meta.colunas.status_descricao) {
            atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'atualizar'));
          }
        } else {
          govAtivaRemoverRascunhoDescricao_(card.projetoId);
          if (meta.colunas.status_descricao) {
            atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'em_dia'));
          }
        }
        try {
          fridayA3Ferramenta_(ctx, 'add_comment', {
            item_id: itemId,
            content: '**Atualização automática (' + hojeIso + ')**\n' + alteracoesCruciais.map(a => '• ' + a).join('\n')
          });
        } catch (errComUpd) {
          registrarErroItem_(card.projetoCodigo + ' (comentário atualização): ' + (errComUpd && errComUpd.message ? errComUpd.message : String(errComUpd)));
        }
        if (foiReaberto) {
          reabertos.push({
            item: card,
            fridayItemId: itemId,
            alteracoes: alteracoesCruciais,
            rascunhoGerado: rascunhoGerado,
            tituloMudou: tituloMudou,
            novoTitulo: novoTitulo,
            reincidente: reincidente,
            diasDesdeResolucao: diasDesdeResolucao
          });
        } else {
          atualizadosDetalhes.push({
            item: card,
            fridayItemId: itemId,
            alteracoes: alteracoesCruciais,
            rascunhoGerado: rascunhoGerado,
            tituloMudou: tituloMudou,
            novoTitulo: novoTitulo,
            resolvidasQtd: diffPendencias.resolvidas.length,
            adicionadasQtd: diffPendencias.adicionadas.length,
            critAnterior: critAtual
          });
        }
      }
    } else if (meta.colunas.status_descricao) {
      const stDescAtual = String(existente.valsByColId[Number(meta.colunas.status_descricao.id)] || '').trim();
      if (!stDescAtual) {
        const alvoStDesc = govAtivaObterRascunhoDescricao_(card.projetoId) ? 'atualizar' : 'em_dia';
        atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, alvoStDesc));
      }
    }
  });

  // Itens abertos no PulseBoard que voltaram para N0/N1 regularizados (ou cards legados por ação) → move para Resolvido (preservando Contato/Reunião)
  if (pendentes === 0 && Date.now() - ctx.iniciadoEm <= tempoLimiteMs + 10000) {
    Object.keys(existentesPorOrigem).forEach(idOrig => {
      if (ativosMap[idOrig]) return;
      if (Date.now() - ctx.iniciadoEm > tempoLimiteMs + 15000) return;
      const ex = existentesPorOrigem[idOrig];
      const stAtual = meta.colunas.status_fluxo ? String(ex.valsByColId[Number(meta.colunas.status_fluxo.id)] || '').trim() : '';
      const critAtualEx = meta.colunas.criticidade ? String(ex.valsByColId[Number(meta.colunas.criticidade.id)] || '').trim() : '';
      const pendAtualEx = meta.colunas.pendencias_ativas ? String(ex.valsByColId[Number(meta.colunas.pendencias_ativas.id)] || '').trim() : '';
      const projColEx = meta.colunas.projeto ? String(ex.valsByColId[Number(meta.colunas.projeto.id)] || '').trim() : '';
      const liderColEx = meta.colunas.lider ? String(ex.valsByColId[Number(meta.colunas.lider.id)] || '').trim() : '';
      const linkColEx = meta.colunas.link_a3 ? String(ex.valsByColId[Number(meta.colunas.link_a3.id)] || '').trim() : '';
      const rotuloResolvido = projColEx || String(ex.item.name || '').replace(/^\[N[0-3]\]\s*/i, '').trim() || idOrig;

      const ehReuniao = stAtual === 'reuniao' || (grupoReuniao && ex.groupId === grupoReuniao);
      const ehChat = stAtual === 'chat' || (grupoChat && ex.groupId === grupoChat);
      const snapEx = govAtivaNormalizarEntradaSnapshot_(snapPendencias[idOrig]);

      if (ehReuniao || ehChat) {
        const jaSinalizado = Boolean(snapEx && snapEx.regularizadoEmTratativa) || critAtualEx === 'resolvido' || /regularizado/i.test(pendAtualEx);
        if (!jaSinalizado) {
          const itemId = Number(ex.item.id);
          const nomeEtapa = ehReuniao ? 'Reunião de Destravamento' : 'Contato no Google Chat';
          try {
            if (meta.colunas.criticidade && meta.colunas.criticidade.id) {
              const resOpt = govAtivaResolverOptionIdStatus_(meta.colunas.criticidade, 0);
              atualizarCelulaSegura_(itemId, 'criticidade', resOpt);
            }
            if (meta.colunas.pendencias_ativas && meta.colunas.pendencias_ativas.id) {
              atualizarCelulaSegura_(itemId, 'pendencias_ativas', 'Regularizado no A3 (aguardando validação da dupla)');
            }
            if (meta.colunas.status_descricao && meta.colunas.status_descricao.id) {
              atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'em_dia'));
            }
            const pidEnc = /^PROJ::(.+)$/.exec(idOrig);
            if (pidEnc && pidEnc[1]) govAtivaRemoverRascunhoDescricao_(pidEnc[1]);
            fridayA3Ferramenta_(ctx, 'add_comment', {
              item_id: itemId,
              content: 'Pendências regularizadas na Plataforma A3. Card mantido em "' + nomeEtapa + '" para validação e encerramento pela dupla.'
            });
            if (/^PROJ::/.test(idOrig)) {
              snapPendencias[idOrig] = {
                itens: (snapEx && snapEx.itens) || [],
                resolvidoEm: hojeIso,
                regularizadoEmTratativa: true
              };
              snapAlterado = true;
              resolvidosDetalhes.push({
                idOrigem: idOrig,
                rotuloProjeto: rotuloResolvido,
                liderNome: liderColEx,
                linkProjeto: linkColEx,
                aguardandoValidacao: true,
                etapa: nomeEtapa
              });
            }
            resolvidos++;
          } catch (errResTrat) {
            registrarErroItem_('Sinalizar regularização ' + idOrig + ': ' + (errResTrat && errResTrat.message ? errResTrat.message : String(errResTrat)));
          }
        }
        return;
      }

      if ((grupoResolvido && ex.groupId !== grupoResolvido) || (meta.colunas.status_fluxo && stAtual !== 'resolvido')) {
        const itemId = Number(ex.item.id);
        try {
          if (grupoResolvido && ex.groupId !== grupoResolvido) {
            fridayA3Ferramenta_(ctx, 'move_item', { item_id: itemId, target_group_id: grupoResolvido });
          }
          if (meta.colunas.status_fluxo) atualizarCelulaSegura_(itemId, 'status_fluxo', 'resolvido');
          if (meta.colunas.criticidade && meta.colunas.criticidade.id) {
            const resOpt = govAtivaResolverOptionIdStatus_(meta.colunas.criticidade, 0);
            atualizarCelulaSegura_(itemId, 'criticidade', resOpt);
          }
          if (meta.colunas.pendencias_ativas && meta.colunas.pendencias_ativas.id) {
            atualizarCelulaSegura_(itemId, 'pendencias_ativas', 'Nenhuma pendência ativa (Regularizado)');
          }
          if (meta.colunas.status_descricao && meta.colunas.status_descricao.id) {
            atualizarCelulaSegura_(itemId, 'status_descricao', govAtivaResolverOptionIdStatusDesc_(meta.colunas.status_descricao, 'em_dia'));
          }
          const pidEnc = /^PROJ::(.+)$/.exec(idOrig);
          if (pidEnc && pidEnc[1]) govAtivaRemoverRascunhoDescricao_(pidEnc[1]);
          const msgEnc = /^PROJ::/.test(idOrig)
            ? 'Pendências regularizadas na Plataforma A3. Card encerrado automaticamente.'
            : 'Card legado consolidado no card único do projeto (Governança Ativa v2).';
          fridayA3Ferramenta_(ctx, 'add_comment', { item_id: itemId, content: msgEnc });
          if (/^PROJ::/.test(idOrig)) {
            snapPendencias[idOrig] = {
              itens: (snapEx && snapEx.itens) || [],
              resolvidoEm: hojeIso,
              regularizadoEmTratativa: false
            };
            snapAlterado = true;
            resolvidosDetalhes.push({
              idOrigem: idOrig,
              rotuloProjeto: rotuloResolvido,
              liderNome: liderColEx,
              linkProjeto: linkColEx,
              aguardandoValidacao: false,
              etapa: 'Resolvido'
            });
          } else if (snapPendencias[idOrig]) {
            delete snapPendencias[idOrig];
            snapAlterado = true;
          }
          resolvidos++;
        } catch (errRes) {
          registrarErroItem_('Encerrar ' + idOrig + ': ' + (errRes && errRes.message ? errRes.message : String(errRes)));
        }
      }
    });
  }

  if (govAtivaLimparSnapshotsAntigos_(snapPendencias, hojeIso, 7)) {
    snapAlterado = true;
  }

  if (snapAlterado) {
    govAtivaSalvarSnapshotPendencias_(snapPendencias);
  }

  return {
    executado: true,
    criados: criados,
    escalados: escalados,
    reabertos: reabertos,
    slaEstourados: slaEstourados,
    atualizados: atualizados,
    atualizadosDetalhes: atualizadosDetalhes,
    resolvidos: resolvidos,
    resolvidosDetalhes: resolvidosDetalhes,
    pendentes: pendentes,
    totalElegiveis: cardsElegiveis.length,
    errosItens: errosItens,
    updateItemSuportado: Boolean(updateItemSpec)
  };
}

// ============================================================================
// GOOGLE CHAT INCOMING WEBHOOK (ESPAÇO INTERNO DA DUPLA)
// ============================================================================

function govAtivaCarregarChatPendente_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(GOV_ATIVA_PROPS_.CHAT_PENDENTE_JSON);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : null;
  } catch (_) {
    return null;
  }
}

function govAtivaSalvarChatPendente_(payload) {
  try {
    const base = {
      novosN3: Array.isArray(payload && payload.novosN3) ? payload.novosN3.slice(0, 15) : [],
      novosN2: Array.isArray(payload && payload.novosN2) ? payload.novosN2.slice(0, 15) : [],
      agravamentos: Array.isArray(payload && payload.agravamentos) ? payload.agravamentos.slice(0, 10) : []
    };
    const enxugar = it => Object.assign({}, it, { motivoCurto: String(it.motivoCurto || '').slice(0, 100) });
    let json = JSON.stringify(base);
    if (json.length > 6000) {
      base.novosN3 = base.novosN3.slice(0, 8).map(enxugar);
      base.novosN2 = base.novosN2.slice(0, 8).map(enxugar);
      base.agravamentos = base.agravamentos.slice(0, 5).map(enxugar);
      json = JSON.stringify(base);
    }
    if (json.length > 6000) {
      base.novosN3 = base.novosN3.slice(0, 5);
      base.novosN2 = base.novosN2.slice(0, 5);
      base.agravamentos = base.agravamentos.slice(0, 3);
      json = JSON.stringify(base);
    }
    PropertiesService.getScriptProperties().setProperty(GOV_ATIVA_PROPS_.CHAT_PENDENTE_JSON, json);
    return true;
  } catch (_) {
    return false;
  }
}

function govAtivaLimparChatPendente_() {
  try {
    PropertiesService.getScriptProperties().deleteProperty(GOV_ATIVA_PROPS_.CHAT_PENDENTE_JSON);
    return true;
  } catch (_) {
    return false;
  }
}

function govAtivaFormatarDataBrCurta_(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '').trim());
  return m ? (m[3] + '/' + m[2]) : String(iso || '');
}

function govAtivaCompactarItemChat_(card, extrasOpt) {
  const c = card || {};
  const extra = extrasOpt || {};
  const rotuloProjeto = govAtivaFormatarRotuloProjeto_(c.projetoCodigo, c.projetoNome, ' — ');
  const motivoBruto = extra.motivoCurto || c.motivo || c.explicacaoNivel || '';
  return Object.assign({
    idOrigem: String(c.idOrigem || ('PROJ::' + (c.projetoId || c.projetoCodigo || ''))),
    projetoCodigo: String(c.projetoCodigo || c.projetoId || ''),
    rotuloProjeto: govAtivaFormatarTituloItem_(rotuloProjeto || c.projetoCodigo || '', 90),
    nivel: Number(c.nivel || 0),
    liderNome: String(c.liderNome || 'Líder não informado'),
    motivoCurto: govAtivaFormatarTituloItem_(motivoBruto, 160),
    linkProjeto: String(c.linkProjeto || '')
  }, extra);
}

function govAtivaFormatarResumoAvanco_(entry) {
  const card = (entry && entry.item) || {};
  const cod = String(card.projetoCodigo || card.projetoId || '');
  let detalhe = 'atualizado';
  if (entry && entry.critAnterior === 'n3_critico' && Number(card.nivel) === 2) {
    detalhe = 'N3→N2';
  } else if (entry && Number(entry.resolvidasQtd || 0) > 0) {
    const q = Number(entry.resolvidasQtd);
    detalhe = '-' + q + ' pendência' + (q > 1 ? 's' : '');
  }
  return cod ? (cod + ' (' + detalhe + ')') : detalhe;
}

function govAtivaMesclarItensPorOrigem_(atuais, antigos) {
  const out = [];
  const vistos = Object.create(null);
  (atuais || []).forEach(it => {
    if (!it || !it.idOrigem || vistos[it.idOrigem]) return;
    vistos[it.idOrigem] = true;
    out.push(it);
  });
  (antigos || []).forEach(it => {
    if (!it || !it.idOrigem || vistos[it.idOrigem]) return;
    vistos[it.idOrigem] = true;
    out.push(it);
  });
  return out;
}

function govAtivaMontarDadosResumoChat_(resFriday, slaEstouradosHoje, pendenteAnterior) {
  const rf = resFriday || {};
  const novosN3 = [];
  const novosN2 = [];
  const agravamentos = [];
  const avancos = [];
  let qtdRascunhos = 0;

  const contarRasc = entry => {
    if (entry && entry.rascunhoGerado) qtdRascunhos++;
  };

  (rf.criados || []).forEach(entry => {
    const card = entry && entry.item;
    if (!card) return;
    const item = govAtivaCompactarItemChat_(card, { subtipo: 'Novo' });
    if (Number(card.nivel) === 3) novosN3.push(item);
    else novosN2.push(item);
  });

  (rf.escalados || []).forEach(entry => {
    contarRasc(entry);
    const card = entry && entry.item;
    if (!card) return;
    novosN3.push(govAtivaCompactarItemChat_(card, {
      subtipo: entry.reincidente ? 'Reincidência + Escalado N3' : 'Escalado N3',
      reincidente: Boolean(entry.reincidente),
      diasDesdeResolucao: entry.diasDesdeResolucao != null ? entry.diasDesdeResolucao : null
    }));
  });

  (rf.reabertos || []).forEach(entry => {
    contarRasc(entry);
    const card = entry && entry.item;
    if (!card) return;
    const item = govAtivaCompactarItemChat_(card, {
      subtipo: entry.reincidente ? 'Reincidência' : 'Reaberto',
      reincidente: Boolean(entry.reincidente),
      diasDesdeResolucao: entry.diasDesdeResolucao != null ? entry.diasDesdeResolucao : null
    });
    if (Number(card.nivel) === 3) novosN3.push(item);
    else novosN2.push(item);
  });

  (rf.atualizadosDetalhes || []).forEach(entry => {
    contarRasc(entry);
    const card = entry && entry.item;
    if (!card) return;
    if (Number(entry.adicionadasQtd || 0) > 0) {
      const altsAdd = (entry.alteracoes || []).filter(a => /nova pendência/i.test(a));
      agravamentos.push(govAtivaCompactarItemChat_(card, {
        subtipo: 'Nova pendência',
        motivoCurto: govAtivaFormatarTituloItem_(altsAdd[0] || card.motivo || 'Nova pendência crítica adicionada', 160)
      }));
    } else {
      avancos.push({
        idOrigem: String(card.idOrigem || ''),
        texto: govAtivaFormatarResumoAvanco_(entry)
      });
    }
  });

  const pend = pendenteAnterior && typeof pendenteAnterior === 'object' ? pendenteAnterior : null;
  const pendN3 = pend && Array.isArray(pend.novosN3) ? pend.novosN3 : [];
  const pendN2 = pend && Array.isArray(pend.novosN2) ? pend.novosN2 : [];
  const pendAgr = pend && Array.isArray(pend.agravamentos) ? pend.agravamentos : [];
  const temReenvioPendente = pendN3.length > 0 || pendN2.length > 0 || pendAgr.length > 0;

  const n3Final = govAtivaMesclarItensPorOrigem_(novosN3, pendN3);
  const n2Final = govAtivaMesclarItensPorOrigem_(novosN2, pendN2);
  const agrFinal = govAtivaMesclarItensPorOrigem_(agravamentos, pendAgr);

  const slaLista = (slaEstouradosHoje || []).map(s => {
    const c = (s && s.item) || {};
    return {
      idOrigem: String(c.idOrigem || ''),
      projetoCodigo: String(c.projetoCodigo || c.projetoId || ''),
      rotuloProjeto: govAtivaFormatarTituloItem_(govAtivaFormatarRotuloProjeto_(c.projetoCodigo, c.projetoNome, ' — '), 80),
      nivel: Number(c.nivel || 0),
      diasUteisAtraso: Number(s.diasUteisAtraso || 1),
      prazoSla: String(s.prazoSla || ''),
      liderNome: String(c.liderNome || ''),
      linkProjeto: String(c.linkProjeto || '')
    };
  });

  const resolvidos = (rf.resolvidosDetalhes || []).map(r => {
    const codMatch = /^([A-Z0-9_-]+)/i.exec(String(r.rotuloProjeto || ''));
    const cod = codMatch ? codMatch[1] : String(r.rotuloProjeto || r.idOrigem || '');
    return {
      idOrigem: String(r.idOrigem || ''),
      texto: r.aguardandoValidacao ? (cod + ' (aguardando validação em ' + r.etapa + ')') : cod
    };
  });

  const temUrgencia = n3Final.length > 0 || n2Final.length > 0 || agrFinal.length > 0 || slaLista.length > 0;

  return {
    novosN3: n3Final,
    novosN2: n2Final,
    agravamentos: agrFinal,
    slaEstourados: slaLista,
    avancos: avancos,
    resolvidos: resolvidos,
    qtdRascunhos: qtdRascunhos,
    temReenvioPendente: temReenvioPendente,
    temUrgencia: temUrgencia
  };
}

function govAtivaFormatarLinhaUrgenteChat_(it) {
  const selos = [];
  if (it.reincidente) {
    selos.push('🔁 Reincidência' + (it.diasDesdeResolucao != null ? ' (' + it.diasDesdeResolucao + 'd)' : ''));
  } else if (it.subtipo && it.subtipo !== 'Novo') {
    selos.push(it.subtipo);
  }
  const prefixo = selos.length ? '[' + selos.join(' · ') + '] ' : '';
  const linkTxt = it.linkProjeto ? (' · <' + it.linkProjeto + '|A3>') : '';
  return ' • ' + prefixo + '*' + it.rotuloProjeto + '* — ' + (it.motivoCurto || 'Pendência crítica') + ' · Líder: ' + it.liderNome + linkTxt;
}

function govAtivaFormatarResumoRodadaChat_(dados, horaLabelOpt) {
  const d = dados || {};
  const horaLabel = String(horaLabelOpt || '08h00');
  const contadores = [];
  if (d.novosN3 && d.novosN3.length) contadores.push(d.novosN3.length + ' crítico(s) N3');
  if (d.novosN2 && d.novosN2.length) contadores.push(d.novosN2.length + ' alerta(s) N2');
  if (d.agravamentos && d.agravamentos.length) contadores.push(d.agravamentos.length + ' agravamento(s)');
  if (d.slaEstourados && d.slaEstourados.length) contadores.push(d.slaEstourados.length + ' SLA estourado(s)');
  if (d.avancos && d.avancos.length) contadores.push(d.avancos.length + ' avanço(s)');
  if (d.resolvidos && d.resolvidos.length) contadores.push(d.resolvidos.length + ' resolvido(s)');

  const blocos = [];
  let cabecalho = '🛰️ *Governança A3 · ' + horaLabel + '*' + (contadores.length ? (' — ' + contadores.join(' · ')) : '');
  if (d.temReenvioPendente) {
    cabecalho += '\n_(inclui pendências não enviadas da rodada anterior)_';
  }
  blocos.push(cabecalho);

  const adicionarLista = (titulo, lista, maxItens, fmtFn) => {
    if (!lista || !lista.length) return;
    const linhas = [titulo];
    lista.slice(0, maxItens).forEach(item => linhas.push(fmtFn(item)));
    if (lista.length > maxItens) {
      linhas.push(' • (+' + (lista.length - maxItens) + ' no PulseBoard)');
    }
    blocos.push(linhas.join('\n'));
  };

  adicionarLista('🔥 *NOVOS / ESCALADOS N3*', d.novosN3, 8, govAtivaFormatarLinhaUrgenteChat_);
  adicionarLista('⚠️ *NOVOS N2 / REABERTOS*', d.novosN2, 8, govAtivaFormatarLinhaUrgenteChat_);
  adicionarLista('➕ *NOVAS PENDÊNCIAS EM CARDS ABERTOS*', d.agravamentos, 6, govAtivaFormatarLinhaUrgenteChat_);
  adicionarLista('⏰ *SLA ESTOURADO (Entrada Automática)*', d.slaEstourados, 8, s => {
    const tag = 'N' + (s.nivel || 2);
    const linkTxt = s.linkProjeto ? (' · <' + s.linkProjeto + '|A3>') : '';
    return ' • *' + s.rotuloProjeto + '* [' + tag + '] — parado há ' + s.diasUteisAtraso + ' dia(s) útil(is) (SLA ' + govAtivaFormatarDataBrCurta_(s.prazoSla) + ')' + linkTxt;
  });

  if (d.avancos && d.avancos.length) {
    const itensAv = d.avancos.slice(0, 8).map(a => a.texto);
    if (d.avancos.length > 8) itensAv.push('+' + (d.avancos.length - 8));
    blocos.push('✅ *AVANÇOS:* ' + itensAv.join(', '));
  }

  if (d.resolvidos && d.resolvidos.length) {
    const itensRes = d.resolvidos.slice(0, 8).map(r => r.texto);
    if (d.resolvidos.length > 8) itensRes.push('+' + (d.resolvidos.length - 8));
    blocos.push('🟢 *RESOLVIDOS:* ' + itensRes.join(', '));
  }

  if (Number(d.qtdRascunhos || 0) > 0) {
    blocos.push('🛠️ _Há ' + d.qtdRascunhos + ' descrição(ões) pronta(s) para atualizar no Painel A3._');
  }

  let textoFinal = blocos.join('\n\n');
  if (textoFinal.length > 3800) {
    const corte = textoFinal.slice(0, 3765);
    const ultQuebra = corte.lastIndexOf('\n');
    textoFinal = (ultQuebra > 3000 ? corte.slice(0, ultQuebra) : corte) + '\n• (...ver lista completa no Painel A3)';
  }
  return textoFinal;
}

function govAtivaEnviarMensagemGoogleChat_(webhookUrl, texto) {
  if (!webhookUrl || !/^https:\/\/chat\.googleapis\.com\/v1\/spaces\//i.test(webhookUrl)) {
    falhar_('GCHAT_WEBHOOK_INVALIDO', 'URL de Webhook do Google Chat inválida ou não configurada.');
  }
  let resp;
  try {
    resp = UrlFetchApp.fetch(webhookUrl, {
      method: 'post',
      contentType: 'application/json; charset=UTF-8',
      payload: JSON.stringify({ text: String(texto || '').slice(0, 3800) }),
      muteHttpExceptions: true
    });
  } catch (err) {
    throw new Error('Falha de rede ao enviar alerta ao Google Chat.');
  }
  const code = resp.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('Google Chat respondeu HTTP ' + code + ' ao Webhook.');
  }
  return { ok: true, status: code };
}

function govAtivaFormatarOrientacaoGestaoChat_(entry) {
  if (!entry || !entry.rascunhoGerado) return '';
  const passo2 = entry.tituloMudou && entry.novoTitulo
    ? '2. Clique em *Copiar título* e *Copiar descrição* e cole no card do projeto no PulseBoard _(novo título: `' + entry.novoTitulo + '`)_'
    : '2. Clique em *Copiar descrição* e cole no card do projeto no PulseBoard';
  return [
    '🛠️ *Ação rápida da Gestão (atualizar texto do card no PulseBoard):*',
    'Como o Friday não permite editar título/descrição via robô, já deixamos o texto novo (com IA) pronto para você:',
    '1. Abra a *Plataforma A3 → Governança → Automação Ativa → Descrições prontas para atualizar no PulseBoard*',
    passo2,
    '3. Clique em *Marcar como atualizada no PulseBoard* (a coluna _Descrição PulseBoard_ volta automaticamente para _Em dia_)'
  ].join('\n');
}

function govAtivaFormatarMensagemLembreteAtualizacaoChat_(entry) {
  const card = entry.item;
  const tagNivel = String(card.nivelLabel || '').split(' ')[0] || ('N' + (card.nivel || 0));
  const rotuloProjeto = govAtivaFormatarRotuloProjeto_(card.projetoCodigo, card.projetoNome, ' — ');
  const alteracoes = Array.isArray(entry.alteracoes) && entry.alteracoes.length
    ? entry.alteracoes
    : ['Dados do card atualizados no PulseBoard.'];

  const blocos = [
    '🔔 *Lembrete de Atualização · [' + tagNivel + '] ' + rotuloProjeto + '* | *Líder:* ' + card.liderNome,
    '*O que mudou no card do PulseBoard:*\n' + alteracoes.slice(0, 6).map(a => '• ' + a).join('\n')
  ];
  const orientacao = govAtivaFormatarOrientacaoGestaoChat_(entry);
  if (orientacao) blocos.push(orientacao);
  if (card.linkProjeto) {
    blocos.push('Abrir projeto no A3: ' + card.linkProjeto);
  }
  return blocos.join('\n\n');
}

function govAtivaFormatarMensagemAlertaChat_(entry, tipoEvento) {
  if (tipoEvento === 'ATUALIZADO') {
    return govAtivaFormatarMensagemLembreteAtualizacaoChat_(entry);
  }
  const card = entry.item;
  const lista = (Array.isArray(card.itens) && card.itens.length) ? card.itens : [card];
  const tagNivel = String(card.nivelLabel || '').split(' ')[0] || ('N' + (card.nivel || 0));
  const rotuloProjeto = govAtivaFormatarRotuloProjeto_(card.projetoCodigo, card.projetoNome, ' — ');
  const explicacao = card.explicacaoNivel || govAtivaExplicarNivelProjeto_(card);
  const tag = tipoEvento === 'ESCALADO'
    ? '🔥 *ESCALADO PARA N3 · CRÍTICO*'
    : (card.nivel === 3 ? '🚨 *[N3 · Crítico]*' : '⚠️ *[N2 · Alerta]*');

  const blocos = [
    tag + ' *' + rotuloProjeto + '* | *Líder:* ' + card.liderNome,
    '*Por que está em ' + tagNivel + ':* ' + explicacao
  ];

  const bullets = lista.slice(0, 8).map(it => {
    const lvl = String(it.nivelLabel || '').split(' ')[0];
    const tipoRotulo = String(it.tipo || '').includes('AÇÃO') ? 'Ação' : (String(it.tipo || '').includes('KPI') ? 'KPI' : 'Saúde');
    return '• *[' + lvl + '] ' + tipoRotulo + ' — ' + govAtivaFormatarTituloItem_(it.itemTitulo, 240) + ':* ' + govAtivaExplicarItemLucido_(it) + '.';
  });
  if (lista.length > 8) {
    bullets.push('• (+' + (lista.length - 8) + ' pendência(s) no A3)');
  }
  blocos.push('*Criticidades:*\n' + bullets.join('\n'));

  if (card.ia && card.ia.resumoHistorico) {
    blocos.push('*Diagnóstico IA:*\n' + card.ia.resumoHistorico);
  }
  if (tipoEvento === 'ESCALADO') {
    const orientacao = govAtivaFormatarOrientacaoGestaoChat_(entry);
    if (orientacao) blocos.push(orientacao);
  }
  if (card.linkProjeto) {
    blocos.push('Abrir na Plataforma A3: ' + card.linkProjeto);
  }
  return blocos.join('\n\n');
}

// ============================================================================
// ORQUESTRAÇÃO, DRY-RUN E HANDLER DIÁRIO (08H00)
// ============================================================================

function govAtivaExecutarNucleo_(opcoesOpt) {
  const opcoes = opcoesOpt || {};
  const dryRun = Boolean(opcoes.dryRun);
  const govCfg = govCarregarConfigAtiva_(false);
  const dataset = govConstruirDatasetAnalitico_(govCfg, 'TODOS');

  // Calcula Índice de Saúde por projeto usando A3MotorGovernanca
  const sim = A3MotorGovernanca.simulateGovernance(
    { hoje: dataset.hoje, box5Rows: dataset.box5Rows, box6Rows: dataset.box6Rows, projetos: dataset.projetosMeta },
    {},
    { variaveis: govCfg.effectiveVariaveis, formulas: govCfg.effectiveFormulas, parametros: govCfg.effectiveParametros },
    'TODOS',
    dataset.hoje
  );
  const saudePorProjeto = Object.create(null);
  ((sim.depois && sim.depois.projetos) || []).forEach(pr => {
    saudePorProjeto[pr.id] = pr.indicadores ? pr.indicadores.indice_saude : null;
  });

  const tBase = lerTabelas_(['Projetos', 'Historico']);
  const cfgAlertas = govObterConfigAlertas_(govCfg);
  const gestoresPorProjeto = Object.create(null);
  (tBase.Projetos || []).forEach(p => {
    gestoresPorProjeto[p.projeto_id] = govResolverGestorProjeto_(p.projeto_id, cfgAlertas);
  });

  let appUrl = '';
  try { appUrl = ScriptApp.getService().getUrl() || ''; } catch (_) {}

  const relatorio = govAtivaClassificarCarteira_({
    hoje: dataset.hoje,
    projetos: tBase.Projetos || [],
    box5Rows: dataset.box5Rows || [],
    box6Rows: dataset.box6Rows || [],
    historico: tBase.Historico || [],
    saudePorProjeto: saudePorProjeto,
    gestoresPorProjeto: gestoresPorProjeto,
    appUrl: appUrl
  }, govCfg.paramMap);

  const elegiveisFriday = Array.isArray(relatorio.cardsProjeto)
    ? relatorio.cardsProjeto
    : govAtivaConsolidarCardsPorProjeto_(relatorio);
  const cfgInterna = govAtivaConfigInterna_();

  if (dryRun) {
    // Em modo Dry-Run, se o usuário pediu explicitamente preview Gemini e existir 1–3 itens, não dispara externo algum
    return {
      ok: true,
      dryRun: true,
      executadoEm: agora_(),
      relatorio: relatorio,
      fridayStatus: { configurado: Boolean(cfgInterna.fridayToken && cfgInterna.boardId), elegiveis: elegiveisFriday.length },
      gchatStatus: { configurado: Boolean(cfgInterna.gchatWebhook), ativoParam: relatorio.parametrosEfetivos.GOV_NOTIFICAR_GCHAT_ATIVO }
    };
  }

  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    falhar_('MODO_DEMO', 'No modo demonstração, disparos externos para Friday e Google Chat ficam bloqueados.');
  }

  const pidsCriticos = new Set(elegiveisFriday.map(it => it.projetoId));
  const contextoHist = govAtivaColetarContextoHistorico_(pidsCriticos);

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (_) {
    falhar_('LOCK_OCUPADO', 'Já existe uma sincronização da Governança Ativa em andamento. Aguarde alguns segundos e tente novamente.');
  }
  let resFriday;
  let mensagensChat = 0;
  let chatSilenciado = false;
  let erros = [];

  try {
    try {
      resFriday = govAtivaSincronizarFriday_(elegiveisFriday, cfgInterna, relatorio.parametrosEfetivos, contextoHist, {
        tempoLimiteMs: opcoes.tempoLimiteMs,
        maxGemini: opcoes.maxGemini
      });
    } catch (errFriday) {
      if (errFriday && errFriday.codigoA3) throw errFriday;
      falhar_('GOV_ATIVA_FRIDAY', govAtivaSanitizarErro_(errFriday && errFriday.message ? errFriday.message : String(errFriday), [cfgInterna.fridayToken, cfgInterna.gchatWebhook]));
    }

    if (resFriday && Array.isArray(resFriday.errosItens) && resFriday.errosItens.length) {
      resFriday.errosItens.slice(0, 10).forEach(msg => {
        if (erros.length < 10) erros.push(msg);
      });
    }

    const notificarChat = relatorio.parametrosEfetivos.GOV_NOTIFICAR_GCHAT_ATIVO && Boolean(cfgInterna.gchatWebhook);
    if (notificarChat && resFriday && resFriday.executado) {
      const fusoChat = (typeof ALERTAS_A3_ !== 'undefined' && ALERTAS_A3_.fuso) ? ALERTAS_A3_.fuso : 'America/Sao_Paulo';
      const agoraChat = new Date();
      let hojeDataChat = hoje_();
      let horaLabelChat = '08h00';
      try {
        if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function') {
          hojeDataChat = Utilities.formatDate(agoraChat, fusoChat, 'yyyy-MM-dd');
          horaLabelChat = Utilities.formatDate(agoraChat, fusoChat, "HH'h'mm");
        }
      } catch (_) {}

      const propsChat = PropertiesService.getScriptProperties();
      let ultimoSlaData = '';
      try { ultimoSlaData = String(propsChat.getProperty(GOV_ATIVA_PROPS_.ULTIMO_SLA_ALERTA_DATA) || ''); } catch (_) {}
      const slaHoje = (resFriday.slaEstourados || []).length > 0 && (ultimoSlaData !== hojeDataChat || Boolean(opcoes.forcarSla))
        ? resFriday.slaEstourados
        : [];
      const pendenteAnterior = govAtivaCarregarChatPendente_();
      const dadosResumo = govAtivaMontarDadosResumoChat_(resFriday, slaHoje, pendenteAnterior);

      if (!dadosResumo.temUrgencia) {
        chatSilenciado = true;
      } else {
        try {
          const msgResumo = govAtivaFormatarResumoRodadaChat_(dadosResumo, horaLabelChat);
          govAtivaEnviarMensagemGoogleChat_(cfgInterna.gchatWebhook, msgResumo);
          mensagensChat = 1;
          govAtivaLimparChatPendente_();
          if (slaHoje.length > 0) {
            try { propsChat.setProperty(GOV_ATIVA_PROPS_.ULTIMO_SLA_ALERTA_DATA, hojeDataChat); } catch (_) {}
          }
        } catch (err) {
          erros.push(govAtivaSanitizarErro_(err.message, [cfgInterna.gchatWebhook, cfgInterna.fridayToken]));
          govAtivaSalvarChatPendente_({
            novosN3: dadosResumo.novosN3,
            novosN2: dadosResumo.novosN2,
            agravamentos: dadosResumo.agravamentos
          });
        }
      }
    }
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }

  const resumoExec = {
    ok: erros.length === 0,
    dryRun: false,
    executadoEm: agora_(),
    totais: relatorio.totais,
    friday: resFriday,
    mensagensChat: mensagensChat,
    chatSilenciado: chatSilenciado,
    erros: erros
  };
  try {
    PropertiesService.getScriptProperties().setProperty(GOV_ATIVA_PROPS_.ULTIMO_EXEC_JSON, JSON.stringify({
      executadoEm: resumoExec.executadoEm,
      totais: resumoExec.totais,
      criados: resFriday ? resFriday.criados.length : 0,
      escalados: resFriday ? resFriday.escalados.length : 0,
      reabertos: resFriday && resFriday.reabertos ? resFriday.reabertos.length : 0,
      slaEstourados: resFriday && resFriday.slaEstourados ? resFriday.slaEstourados.length : 0,
      resolvidos: resFriday ? resFriday.resolvidos : 0,
      pendentes: resFriday ? (resFriday.pendentes || 0) : 0,
      mensagensChat: mensagensChat,
      chatSilenciado: chatSilenciado,
      erros: erros
    }));
  } catch (_) {}

  return resumoExec;
}

/** Handler do gatilho da Governança Ativa (dias úteis em horário comercial; segunda-feira envia 1 Briefing Semanal). */
function govAtivaProcessarDiario(e) {
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) return { ok: false, motivo: 'Modo demo' };
  const govAlertas = govObterConfigAlertas_();
  if (!govAlertas.govAtivaDiarioAtivo && !(e && e.manualGestao)) {
    return { ok: false, motivo: 'Rotina automática da Governança Ativa pausada.' };
  }

  const fuso = ALERTAS_A3_.fuso || 'America/Sao_Paulo';
  const agoraDt = new Date();
  const dow = Number(Utilities.formatDate(agoraDt, fuso, 'u')); // 1=Seg .. 7=Dom
  if ((dow === 6 || dow === 7) && !(e && e.manualGestao)) {
    return { ok: true, ignoradoFimDeSemana: true };
  }

  const freqHoras = Number(govAlertas.govAtivaFrequenciaHoras || 24);
  if (freqHoras < 24 && !(e && e.manualGestao)) {
    const horaAtual = Number(Utilities.formatDate(agoraDt, fuso, 'H'));
    const horaInicio = Math.min(Math.max(0, Number(govAlertas.govAtivaHoraDiaria != null ? govAlertas.govAtivaHoraDiaria : 8)), 18);
    if (horaAtual < horaInicio || horaAtual > 18) {
      return { ok: true, ignoradoForaHorarioComercial: true, horaAtual: horaAtual };
    }
  }

  const res = govAtivaExecutarNucleo_({ dryRun: false });

  // Na segunda-feira (dow === 1), envia 1 único Briefing Semanal consolidado no primeiro disparo do dia
  if (dow === 1) {
    try {
      const hojeData = Utilities.formatDate(agoraDt, fuso, 'yyyy-MM-dd');
      const props = PropertiesService.getScriptProperties();
      const ultimoBriefing = props.getProperty(GOV_ATIVA_PROPS_.ULTIMO_BRIEFING_DATA);
      if (ultimoBriefing !== hojeData) {
        const cfgInterna = govAtivaConfigInterna_();
        const govCfg = govCarregarConfigAtiva_(false);
        const params = govAtivaParamsEfetivos_(govCfg.paramMap);
        if (params.GOV_NOTIFICAR_GCHAT_ATIVO && cfgInterna.gchatWebhook) {
          const sim = govAtivaExecutarNucleo_({ dryRun: true });
          const briefing = govAtivaGerarBriefingSemanalGemini_(sim.relatorio);
          govAtivaEnviarMensagemGoogleChat_(cfgInterna.gchatWebhook, '📅 *Briefing Semanal — Governança A3*\n\n' + briefing);
          props.setProperty(GOV_ATIVA_PROPS_.ULTIMO_BRIEFING_DATA, hojeData);
        }
      }
    } catch (_) {}
  }
  return res;
}

// ============================================================================
// RPCs PÚBLICAS PARA O PAINEL DE GOVERNANÇA (PERFIL GESTAO)
// ============================================================================

function govAtivaObterStatusInterno_() {
  const cfgInterna = govAtivaConfigInterna_();
  const govCfg = govCarregarConfigAtiva_(false);
  const cfgAlertas = govObterConfigAlertas_(govCfg);
  const params = govAtivaParamsEfetivos_(govCfg.paramMap);

  let triggerAtivo = false;
  try {
    triggerAtivo = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'govAtivaProcessarDiario');
  } catch (_) {}

  const rascunhosDesc = govAtivaListarRascunhosDescricao_();

  return {
    fridayConfigurado: Boolean(cfgInterna.fridayToken),
    fridayTokenMask: govAtivaMascararSegredo_(cfgInterna.fridayToken),
    fridayMeta: cfgInterna.fridayMeta,
    workspaceId: cfgInterna.workspaceId,
    boardId: cfgInterna.boardId,
    gchatConfigurado: Boolean(cfgInterna.gchatWebhook),
    gchatMask: govAtivaMascararSegredo_(cfgInterna.gchatWebhook),
    diarioAtivo: cfgAlertas.govAtivaDiarioAtivo,
    horaDiaria: cfgAlertas.govAtivaHoraDiaria,
    frequenciaHoras: cfgAlertas.govAtivaFrequenciaHoras,
    triggerInstalado: triggerAtivo,
    geminiDisponivel: Boolean(typeof chatbotGeminiConfig_ === 'function' && chatbotGeminiConfig_().apiKey),
    paramsResumo: params,
    ultimoExec: cfgInterna.ultimoExec,
    rascunhosDescricao: rascunhosDesc,
    qtdRascunhosDescricao: rascunhosDesc.length
  };
}

function govAtivaObterStatus() {
  return resposta_(() => {
    govAutenticarGestao_();
    return govSerializarSeguro_(govAtivaObterStatusInterno_());
  });
}

function govAtivaSalvarConfiguracao(payload) {
  return resposta_(() => {
    govAutenticarGestao_();
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('MODO_DEMO', 'No modo demonstração, credenciais externas ficam bloqueadas.');
    }
    const p = payload || {};
    const props = PropertiesService.getScriptProperties();

    if (p.fridayToken !== undefined && String(p.fridayToken).trim() !== '') {
      const tk = String(p.fridayToken).trim();
      if (tk.length > 300 || /[\s?#&]/.test(tk)) falhar_('DADOS_INVALIDOS', 'Token Friday inválido. Informe apenas a chave da API.');
      props.setProperty(GOV_ATIVA_PROPS_.FRIDAY_TOKEN, tk);
    }
    if (p.limparFridayToken === true) {
      props.deleteProperty(GOV_ATIVA_PROPS_.FRIDAY_TOKEN);
    }
    if (p.gchatWebhook !== undefined && String(p.gchatWebhook).trim() !== '') {
      const wh = String(p.gchatWebhook).trim();
      if (!/^https:\/\/chat\.googleapis\.com\/v1\/spaces\//i.test(wh)) {
        falhar_('DADOS_INVALIDOS', 'Webhook inválido. Deve iniciar com https://chat.googleapis.com/v1/spaces/');
      }
      props.setProperty(GOV_ATIVA_PROPS_.GCHAT_WEBHOOK, wh);
    }
    if (p.limparGchatWebhook === true) {
      props.deleteProperty(GOV_ATIVA_PROPS_.GCHAT_WEBHOOK);
    }
    return govSerializarSeguro_(govAtivaObterStatusInterno_());
  });
}

function govAtivaProvisionarQuadroFriday(payload) {
  return resposta_(() => {
    govAutenticarGestao_();
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('MODO_DEMO', 'No modo demonstração, a criação de quadros no PulseBoard fica desativada.');
    }
    const cfgInterna = govAtivaConfigInterna_();
    if (!cfgInterna.fridayToken) falhar_('SEM_TOKEN', 'Salve o token da API PulseBoard antes de provisionar o quadro.');
    try {
      const ctx = govAtivaCriarSessaoMcp_(cfgInterna.fridayToken);
      const meta = govAtivaProvisionarEstruturaFriday_(ctx, payload && payload.workspaceNome, payload && payload.boardNome);
      return govSerializarSeguro_({ ok: true, fridayMeta: meta, status: govAtivaObterStatusInterno_() });
    } catch (err) {
      if (err && err.codigoA3) throw err;
      falhar_('GOV_ATIVA_FRIDAY', govAtivaSanitizarErro_(err && err.message ? err.message : String(err), [cfgInterna.fridayToken]));
    }
  });
}

function govAtivaTestarGoogleChat() {
  return resposta_(() => {
    govAutenticarGestao_();
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('MODO_DEMO', 'No modo demonstração, testes de Webhook externo ficam desativados.');
    }
    const cfgInterna = govAtivaConfigInterna_();
    if (!cfgInterna.gchatWebhook) falhar_('SEM_WEBHOOK', 'Salve a URL do Webhook do Google Chat antes de testar.');
    try {
      govAtivaEnviarMensagemGoogleChat_(
        cfgInterna.gchatWebhook,
        '✅ *Teste de conexão — Governança Ativa A3*\nEspaço da equipe conectado com sucesso à Plataforma A3.'
      );
      return govSerializarSeguro_({ ok: true });
    } catch (err) {
      if (err && err.codigoA3) throw err;
      falhar_('GOV_ATIVA_GCHAT', govAtivaSanitizarErro_(err && err.message ? err.message : String(err), [cfgInterna.gchatWebhook]));
    }
  });
}

function govAtivaSimular() {
  return resposta_(() => {
    govAutenticarGestao_();
    return govSerializarSeguro_(govAtivaExecutarNucleo_({ dryRun: true }));
  });
}

function govAtivaLimparQuadroFriday_(opcoesOpt) {
  const opcoes = opcoesOpt || {};
  const tempoLimiteMs = Number(opcoes.tempoLimiteMs) || 50000;
  const cfgInterna = govAtivaConfigInterna_();
  const meta = cfgInterna.fridayMeta;
  if (!cfgInterna.fridayToken || !meta || !meta.boardId) {
    return { ok: true, executado: false, motivo: 'Quadro Central no PulseBoard ainda não provisionado.', apagados: 0, pendentes: 0, erros: [] };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (_) {
    falhar_('LOCK_OCUPADO', 'Já existe uma operação da Governança Ativa em andamento. Aguarde alguns segundos.');
  }

  try {
    const ctx = govAtivaCriarSessaoMcp_(cfgInterna.fridayToken);
    const boardId = Number(meta.boardId);
    const grupos = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_groups', { board_id: boardId }), 'groups');
    const todosItens = [];
    grupos.forEach(g => {
      const gid = Number(g.id);
      const items = fridayA3Lista_(fridayA3Ferramenta_(ctx, 'list_items', { group_id: gid }), 'items');
      items.forEach(it => {
        if (it && it.id != null) todosItens.push(Number(it.id));
      });
    });

    let apagados = 0;
    let pendentes = 0;
    const erros = [];
    const segredos = [cfgInterna.fridayToken, cfgInterna.gchatWebhook];

    todosItens.forEach(itemId => {
      if (Date.now() - ctx.iniciadoEm > tempoLimiteMs) {
        pendentes++;
        return;
      }
      try {
        fridayA3Ferramenta_(ctx, 'delete_item', { item_id: itemId });
        apagados++;
      } catch (errDel) {
        if (erros.length < 10) erros.push(govAtivaSanitizarErro_(errDel && errDel.message ? errDel.message : String(errDel), segredos));
      }
    });

    return {
      ok: erros.length === 0,
      executado: true,
      apagados: apagados,
      pendentes: pendentes,
      erros: erros
    };
  } catch (err) {
    if (err && err.codigoA3) throw err;
    falhar_('GOV_ATIVA_FRIDAY', govAtivaSanitizarErro_(err && err.message ? err.message : String(err), [cfgInterna.fridayToken, cfgInterna.gchatWebhook]));
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function govAtivaLimparQuadroFriday() {
  return resposta_(() => {
    govAutenticarGestao_();
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('MODO_DEMO', 'No modo demonstração, a limpeza de quadros no PulseBoard fica desativada.');
    }
    return govSerializarSeguro_(govAtivaLimparQuadroFriday_({ tempoLimiteMs: 50000 }));
  });
}

function govAtivaListarFerramentasFriday() {
  const cfgInterna = govAtivaConfigInterna_();
  if (!cfgInterna.fridayToken) {
    console.log('Token do PulseBoard não configurado.');
    return { ok: false, motivo: 'Token do PulseBoard não configurado.' };
  }
  const ctx = govAtivaCriarSessaoMcp_(cfgInterna.fridayToken);
  const tools = fridayA3ListarFerramentas_(ctx);
  const resumo = tools.map(t => ({
    name: t.name,
    params: Object.keys((t.inputSchema && t.inputSchema.properties) || {})
  }));
  console.log('Ferramentas MCP Friday (' + resumo.length + '):\n' + resumo.map(r => '- ' + r.name + ' (' + r.params.join(', ') + ')').join('\n'));
  return { ok: true, total: resumo.length, ferramentas: resumo };
}

function govAtivaMarcarDescricaoAtualizada_(projetoId) {
  const pid = String(projetoId || '').trim();
  if (!pid) falhar_('DADOS_INVALIDOS', 'Projeto não informado.');
  const rasc = govAtivaObterRascunhoDescricao_(pid);
  govAtivaRemoverRascunhoDescricao_(pid);

  let fridayAtualizado = false;
  const cfgInterna = govAtivaConfigInterna_();
  const colDesc = cfgInterna.fridayMeta && cfgInterna.fridayMeta.colunas && cfgInterna.fridayMeta.colunas.status_descricao;
  const isDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
  if (!isDemo && cfgInterna.fridayToken && colDesc && colDesc.id && rasc && rasc.fridayItemId) {
    try {
      const ctx = govAtivaCriarSessaoMcp_(cfgInterna.fridayToken);
      const valOpt = govAtivaResolverOptionIdStatusDesc_(colDesc, 'em_dia');
      fridayA3Ferramenta_(ctx, 'update_cell_value', {
        item_id: Number(rasc.fridayItemId),
        column_id: Number(colDesc.id),
        value: valOpt
      });
      fridayAtualizado = true;
    } catch (_) {}
  }
  return { ok: true, projetoId: pid, fridayAtualizado: fridayAtualizado };
}

function govAtivaMarcarDescricaoAtualizada(projetoId) {
  return resposta_(() => {
    govAutenticarGestao_();
    const res = govAtivaMarcarDescricaoAtualizada_(projetoId);
    res.status = govAtivaObterStatusInterno_();
    return govSerializarSeguro_(res);
  });
}

function govAtivaRegerarRascunhoDescricao(projetoId) {
  return resposta_(() => {
    govAutenticarGestao_();
    const pid = String(projetoId || '').trim();
    if (!pid) falhar_('DADOS_INVALIDOS', 'Projeto não informado.');
    const sim = govAtivaExecutarNucleo_({ dryRun: true });
    const cards = (sim && sim.relatorio && Array.isArray(sim.relatorio.cardsProjeto)) ? sim.relatorio.cardsProjeto : [];
    const card = cards.find(c => String(c.projetoId) === pid || String(c.projetoCodigo) === pid);
    if (!card) {
      falhar_('NAO_ENCONTRADO', 'Este projeto não possui pendências críticas (N2/N3) ativas neste momento.');
    }
    const contextoHist = govAtivaColetarContextoHistorico_(new Set([card.projetoId]));
    const params = sim.relatorio.parametrosEfetivos || govAtivaParamsEfetivos_();
    const ia = govAtivaEnriquecerComGemini_(card, contextoHist, params);
    card.ia = ia;

    const rotuloProjeto = govAtivaFormatarRotuloProjeto_(card.projetoCodigo, card.projetoNome, ' · ');
    const novoTitulo = '[' + card.nivelLabel.split(' ')[0] + '] ' + govAtivaFormatarTituloItem_(rotuloProjeto, 105);
    const novaDescricao = govAtivaFormatarDescricaoCard_(card, ia);
    const rascExistente = govAtivaObterRascunhoDescricao_(card.projetoId);

    govAtivaSalvarRascunhoDescricao_(card.projetoId, {
      projetoId: card.projetoId,
      projetoCodigo: card.projetoCodigo,
      rotuloProjeto: rotuloProjeto,
      liderNome: card.liderNome,
      nivel: card.nivel,
      nivelLabel: card.nivelLabel,
      fridayItemId: rascExistente ? rascExistente.fridayItemId : null,
      tituloSugerido: novoTitulo,
      descricaoSugerida: novaDescricao,
      motivoAlteracao: (rascExistente && rascExistente.motivoAlteracao) || ('Gerado sob demanda — ' + (card.explicacaoNivel || card.motivo)),
      geradoEm: agora_(),
      usouIa: Boolean(ia && ia.resumoHistorico)
    });

    return govSerializarSeguro_({
      ok: true,
      rascunho: govAtivaObterRascunhoDescricao_(card.projetoId),
      status: govAtivaObterStatusInterno_()
    });
  });
}

function govAtivaExecutarCicloManual() {
  return resposta_(() => {
    govAutenticarGestao_();
    return govSerializarSeguro_(govAtivaExecutarNucleo_({ dryRun: false, tempoLimiteMs: 55000, maxGemini: 8 }));
  });
}

function govAtivaEnviarBriefingSemanal(opcoes) {
  return resposta_(() => {
    govAutenticarGestao_();
    const dryRun = Boolean(opcoes && opcoes.dryRun);
    const sim = govAtivaExecutarNucleo_({ dryRun: true });
    const texto = govAtivaGerarBriefingSemanalGemini_(sim.relatorio);
    if (dryRun) {
      return govSerializarSeguro_({ ok: true, dryRun: true, briefing: texto });
    }
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('MODO_DEMO', 'No modo demonstração, o envio externo ao Google Chat fica desativado.');
    }
    const cfgInterna = govAtivaConfigInterna_();
    if (!cfgInterna.gchatWebhook) falhar_('SEM_WEBHOOK', 'Webhook do Google Chat não configurado.');
    try {
      govAtivaEnviarMensagemGoogleChat_(cfgInterna.gchatWebhook, '📅 *Briefing Semanal — Governança A3*\n\n' + texto);
    } catch (err) {
      if (err && err.codigoA3) throw err;
      falhar_('GOV_ATIVA_GCHAT', govAtivaSanitizarErro_(err && err.message ? err.message : String(err), [cfgInterna.gchatWebhook]));
    }
    return govSerializarSeguro_({ ok: true, dryRun: false, briefing: texto });
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    GOV_ATIVA_PROPS_: GOV_ATIVA_PROPS_,
    govAtivaParamsEfetivos_: govAtivaParamsEfetivos_,
    govAtivaContarDiasUteisNoMes_: govAtivaContarDiasUteisNoMes_,
    govAtivaDiasUteisEntre_: govAtivaDiasUteisEntre_,
    govAtivaNormalizarEntradaSnapshot_: govAtivaNormalizarEntradaSnapshot_,
    govAtivaLimparSnapshotsAntigos_: govAtivaLimparSnapshotsAntigos_,
    govAtivaClassificarCarteira_: govAtivaClassificarCarteira_,
    govAtivaMontarDadosResumoChat_: govAtivaMontarDadosResumoChat_,
    govAtivaFormatarResumoRodadaChat_: govAtivaFormatarResumoRodadaChat_,
    govAtivaSincronizarFriday_: govAtivaSincronizarFriday_,
    govAtivaExecutarNucleo_: govAtivaExecutarNucleo_,
    govAtivaSanitizarErro_: govAtivaSanitizarErro_
  };
}
