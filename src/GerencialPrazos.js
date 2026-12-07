/** Indicadores de prazo original. Leitura pura: não altera ações nem histórico. */
function gerChaveAcaoPrazo_(projetoId, acaoId) {
  return JSON.stringify([String(projetoId || ''), String(acaoId || '')]);
}

/** Data efetiva declarada, separada do instante do registro/auditoria.
 * Persiste no snapshot append-only do histórico, sem migrar as planilhas.
 * Pode corrigir ações importadas já concluídas; reabrir descarta a data antiga.
 */
function validarDataConclusao_(valor, hoje) {
  if (typeof valor !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(valor)) falhar_('DADOS_INVALIDOS', 'Informe uma data de conclusão válida.');
  validarPrazo_('DIA', valor);
  if (valor > hoje) falhar_('DADOS_INVALIDOS', 'A data de conclusão não pode estar no futuro.');
  return valor;
}

function gerDiaEventoPrazo_(valor) {
  if (typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(valor.trim())) return valor.trim();
  const instante = new Date(valor);
  if (!Number.isFinite(instante.getTime())) return '';
  if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function' && typeof APP_ !== 'undefined' && APP_ && APP_.fuso) {
    return Utilities.formatDate(instante, APP_.fuso, 'yyyy-MM-dd');
  }
  return instante.toISOString().slice(0, 10);
}

function gerDatasConclusao_(eventos, hoje, corteOpt) {
  const indice = Object.create(null);
  // O histórico é append-only. A posição física resolve empates de horário.
  const ordenados = (eventos || []).map((e, i) => ({ e: e, ordem: Number(e._linha) || i + 1 }))
    .sort((a, b) => a.ordem - b.ordem);
  ordenados.forEach(item => {
    const e = item.e;
    if (!e || !e.acao_id || !['ACAO_ATUALIZADA', 'ACAO_ADICIONADA', 'ACAO_REMOVIDA', 'ACAO_RESTAURADA', 'PRAZO_APROVADO'].includes(e.tipo)) return;
    const chave = gerChaveAcaoPrazo_(e.projeto_id, e.acao_id);
    const atual = indice[chave] || { data: null, status: '', versao: null, inconsistente: false };
    const data = gerDiaEventoPrazo_(e.data_hora);
    if (!data || (hoje && data > hoje)) {
      let statusErr = '', versaoErr = null;
      try {
        const depErr = JSON.parse(e.valores_depois || '{}');
        if (depErr && typeof depErr.status === 'string') statusErr = depErr.status;
        versaoErr = Number(depErr && depErr.versao) || null;
      } catch (_) {}
      indice[chave] = { data: null, status: statusErr, versao: versaoErr, inconsistente: true };
      return;
    }
    if (corteOpt && data > corteOpt) return;
    let antes, depois;
    try {
      antes = JSON.parse(e.valores_antes || '{}');
      depois = JSON.parse(e.valores_depois || '{}');
      if (!antes || !depois || typeof depois.status !== 'string') throw new Error('Evento incompleto');
    } catch (_) {
      indice[chave] = { data: null, status: '', versao: null, inconsistente: true };
      return;
    }
    const entrouEmConclusao = depois.status === 'Concluída' && antes.status && antes.status !== 'Concluída';
    const continuidade = atual.status === 'Concluída' && antes.status === 'Concluída' &&
      atual.versao !== null && Number(antes.versao) === atual.versao;
    const explicita = depois.status === 'Concluída' && Object.prototype.hasOwnProperty.call(depois, 'data_conclusao');
    let declarada = null, invalida = false;
    if (explicita && depois.data_conclusao) {
      try { declarada = validarDataConclusao_(depois.data_conclusao, data); } catch (_) { invalida = true; }
    }
    indice[chave] = {
      data: invalida ? null : explicita ? declarada : entrouEmConclusao ? data : depois.status === 'Concluída' && continuidade ? atual.data : null,
      status: depois.status,
      versao: Number(depois.versao) || null,
      inconsistente: invalida || (!declarada && !entrouEmConclusao && atual.inconsistente)
    };
  });
  return indice;
}

function gerDataUmDiaAntes_(dataStr) {
  if (!dataStr || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(dataStr)) return null;
  const dt = new Date(dataStr + 'T12:00:00Z');
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function gerResolverConclusaoAcao_(a, indiceConclusoes, referencia) {
  if (!a || a.status !== 'Concluída') return null;
  const mapa = indiceConclusoes || {};
  const chave = gerChaveAcaoPrazo_(a.projeto_id, a.acao_id);
  const registro = Object.prototype.hasOwnProperty.call(mapa, chave) ? mapa[chave]
    : (Object.prototype.hasOwnProperty.call(mapa, a.acao_id) ? mapa[a.acao_id] : undefined);
  let data = null;
  if (typeof registro === 'string') {
    data = registro;
  } else if (registro && typeof registro === 'object') {
    const versaoOk = registro.versao == null || a.versao == null || registro.versao === Number(a.versao);
    if (registro.status === 'Concluída' && versaoOk && !registro.inconsistente) {
      data = registro.data;
    } else if (!registro.inconsistente && registro.versao != null && a.versao != null && Number(registro.versao) > Number(a.versao) &&
        typeof a.data_conclusao === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(a.data_conclusao)) {
      data = a.data_conclusao;
    }
  } else if (registro === undefined && typeof a.data_conclusao === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(a.data_conclusao)) {
    data = a.data_conclusao;
  }
  if (!data) {
    const limite = prazoLimite_(a.precisao_prazo_original, a.prazo_original_valor) ||
      prazoLimite_(a.precisao_prazo_atual, a.prazo_atual_valor);
    const umDiaAntes = gerDataUmDiaAntes_(limite);
    if (umDiaAntes) {
      data = (referencia && umDiaAntes > referencia) ? referencia : umDiaAntes;
    }
  }
  return data && (!referencia || data <= referencia) ? data : null;
}

function gerClassificarPrazoOriginal_(acao, conclusao, referencia) {
  const original = prazoLimite_(acao.precisao_prazo_original, acao.prazo_original_valor);
  if (!original) return { prazoOriginal: null, classificacao: 'SEM_PRAZO_ORIGINAL', avaliavel: false };
  if (acao.status === 'Concluída' && !conclusao) return { prazoOriginal: original, classificacao: 'CONCLUSAO_SEM_DATA', avaliavel: false };
  if (original <= referencia) {
    if (acao.status === 'Concluída') {
      return { prazoOriginal: original, classificacao: conclusao <= original ? 'NO_PRAZO' : 'CONCLUIDA_FORA', avaliavel: true };
    }
    return { prazoOriginal: original, classificacao: 'ABERTA_VENCIDA', avaliavel: true };
  }
  if (acao.status === 'Concluída') return { prazoOriginal: original, classificacao: 'ANTECIPADA_FUTURA', avaliavel: false };
  return { prazoOriginal: original, classificacao: 'AINDA_NO_PRAZO', avaliavel: false };
}

function gerAderenciaPrazoOriginal_(acoes, indiceConclusoes, hoje) {
  const resumo = {
    referencia: hoje,
    noPrazo: 0,
    concluidasFora: 0,
    abertasVencidas: 0,
    avaliaveis: 0,
    antecipadasFuturas: 0,
    concluidasSemData: 0,
    semPrazoOriginal: 0,
    futuras: 0,
    descartadas: 0,
    validas: 0,
    percentual: null,
    cobertura: null
  };
  const itens = [];
  (acoes || []).forEach(a => {
    if (!a || a.status === 'Descartada') { if (a && a.status === 'Descartada') resumo.descartadas++; return; }
    resumo.validas++;
    const conclusao = gerResolverConclusaoAcao_(a, indiceConclusoes, hoje);
    const info = gerClassificarPrazoOriginal_(a, conclusao, hoje);
    const classificacao = info.classificacao;
    if (classificacao === 'SEM_PRAZO_ORIGINAL') resumo.semPrazoOriginal++;
    else if (classificacao === 'CONCLUSAO_SEM_DATA') resumo.concluidasSemData++;
    else if (classificacao === 'NO_PRAZO') resumo.noPrazo++;
    else if (classificacao === 'CONCLUIDA_FORA') resumo.concluidasFora++;
    else if (classificacao === 'ABERTA_VENCIDA') resumo.abertasVencidas++;
    else if (classificacao === 'ANTECIPADA_FUTURA') resumo.antecipadasFuturas++;
    else resumo.futuras++;
    itens.push({ id: a.acao_id, codigo: gerSeguro_(a.codigo_original), titulo: gerSeguro_(a.titulo),
      status: a.status, prazoOriginal: info.prazoOriginal, prazoAtual: gerPrazo_(a), vencidaAtual: acaoAtrasada_(a, hoje), conclusao: conclusao, classificacao: classificacao });
  });
  resumo.avaliaveis = resumo.noPrazo + resumo.concluidasFora + resumo.abertasVencidas;
  resumo.percentual = resumo.avaliaveis > 0 ? gerTaxa_(resumo.noPrazo, resumo.avaliaveis) : null;
  resumo.cobertura = gerTaxa_(resumo.avaliaveis, resumo.avaliaveis + resumo.concluidasSemData);
  return Object.assign({}, resumo, { resumo: resumo, itens: itens });
}

function gerDiasCalendario_(inicio, fim) {
  const a = String(inicio).split('-').map(Number), b = String(fim).split('-').map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
}

function gerAgingAcoes_(acoes, hoje, limitesOpt) {
  const lim1 = limitesOpt && Number.isFinite(Number(limitesOpt.limite1)) ? Math.max(1, Math.trunc(Number(limitesOpt.limite1))) : 30;
  const lim2 = limitesOpt && Number.isFinite(Number(limitesOpt.limite2)) ? Math.max(lim1 + 1, Math.trunc(Number(limitesOpt.limite2))) : 60;
  const faixas = [
    { id: '0-' + lim1, rotulo: '0–' + lim1 + ' dias', quantidade: 0, percentual: null },
    { id: (lim1 + 1) + '-' + lim2, rotulo: (lim1 + 1) + '–' + lim2 + ' dias', quantidade: 0, percentual: null },
    { id: (lim2 + 1) + '+', rotulo: (lim2 + 1) + ' dias ou mais', quantidade: 0, percentual: null }
  ];
  const itens = [];
  (acoes || []).forEach(a => {
    if (!acaoAtiva_(a) || !acaoAtrasada_(a, hoje)) return;
    const prazo = gerPrazo_(a), dias = gerDiasCalendario_(prazo, hoje);
    if (!Number.isFinite(dias) || dias < 1) return;
    const faixa = faixas[dias <= lim1 ? 0 : dias <= lim2 ? 1 : 2];
    faixa.quantidade++;
    itens.push({ id: a.acao_id, codigo: gerSeguro_(a.codigo_original), titulo: gerSeguro_(a.titulo),
      status: a.status, prazo: prazo, precisao: a.precisao_prazo_atual, dias: dias, faixa: faixa.id });
  });
  faixas.forEach(f => { f.percentual = gerTaxa_(f.quantidade, itens.length); });
  itens.sort((a, b) => b.dias - a.dias || a.id.localeCompare(b.id));
  return { referencia: hoje, total: itens.length, faixas: faixas, itens: itens };
}

function gerCurvaSAcoes_(itens, hoje) {
  if (arguments.length >= 3 && hoje && typeof hoje === 'object') {
    itens = gerAderenciaPrazoOriginal_(itens, hoje, arguments[2]).itens;
    hoje = arguments[2];
  }
  const meses = Object.create(null);
  const resumo = { referencia: hoje, populacao: 0, semBaseline: 0, conclusoesSemData: 0, concluidasComData: 0 };
  const mes = chave => meses[chave] || (meses[chave] = { mes: chave, planejado: 0, realizado: 0 });
  (itens || []).forEach(a => {
    if (!a.prazoOriginal) { resumo.semBaseline++; return; }
    resumo.populacao++;
    mes(a.prazoOriginal.slice(0, 7)).planejado++;
    if (a.status !== 'Concluída') return;
    if (!a.conclusao || a.conclusao > hoje) { resumo.conclusoesSemData++; return; }
    mes(a.conclusao.slice(0, 7)).realizado++;
    resumo.concluidasComData++;
  });
  return Object.assign(resumo, { meses: Object.keys(meses).sort().map(k => meses[k]) });
}
