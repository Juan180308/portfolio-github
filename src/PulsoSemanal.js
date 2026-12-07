/**
 * PulsoSemanal.js
 * Motor backend da Newsletter Executiva "Pulso Semanal" (exclusivo para perfil GESTAO).
 * Consolida alterações líquidas semanais (Ações, KPIs, Medidas Preditivas),
 * calcula silêncio operacional dia a dia e garante desligamento dos e-mails individuais de alteração.
 */

const PULSO_PROP_VISTO_ = 'A3_PULSO_VISTO_V1';
const PULSO_PROP_EMAIL_OFF_ = 'A3_PULSO_EMAIL_MUDANCAS_OFF_V1';
const PULSO_CACHE_TTL_ = 300;
const PULSO_CACHE_TTL_FECHADA_ = 21600;

function pulsoChaveCacheAtual_(baseIdOpt) {
  try {
    const baseId = baseIdOpt || ctxGetProp_('SPREADSHEET_ID') || '';
    if (!baseId) return '';
    const hoje = hoje_();
    const semKey = pulsoSemanaKeyDeDia_(hoje);
    return 'A3_PULSO_V1_' + baseId + '_' + semKey + '_' + hoje;
  } catch (_) {
    return '';
  }
}

function pulsoChaveCacheSemana_(baseId, semanaKey, fimReferenciaDia) {
  return 'A3_PULSO_V1_' + baseId + '_' + semanaKey + '_' + fimReferenciaDia;
}

function pulsoNorm_(v) {
  return String(v == null ? '' : v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function pulsoSanitizarTexto_(v, max) {
  if (typeof alertasA3Texto_ === 'function') {
    return alertasA3Texto_(v, max);
  }
  let s = v == null || v === '' ? 'Não informado' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
  s = s.replace(/friday_live_[A-Za-z0-9_-]+/gi, '[chave ocultada]').replace(/(api_token=)[^\s&"<>]+/gi, '$1[ocultado]');
  const lim = max || 2500;
  return s.length > lim ? s.slice(0, lim) + '…' : s;
}

function pulsoParseJson_(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    const v = JSON.parse(String(raw));
    return v && typeof v === 'object' ? v : {};
  } catch (_) {
    return {};
  }
}

function pulsoDiaLocal_(valor) {
  if (!valor) return '';
  if (valor instanceof Date) {
    const msD = valor.getTime();
    return Number.isFinite(msD) ? new Date(msD - 10800000).toISOString().slice(0, 10) : '';
  }
  const s = String(valor).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // ISO já no fuso -03:00 (America/Sao_Paulo): evita bridge lento do Utilities.formatDate
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?-03:00$/.test(s)) {
    return s.slice(0, 10);
  }
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms - 10800000).toISOString().slice(0, 10);
}

function pulsoSemanaKeyDeDia_(diaStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaStr || '').trim());
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  const dow = dt.getUTCDay(); // 0=Dom, 1=Seg ... 6=Sab
  const offset = dow === 0 ? -6 : (1 - dow);
  dt.setUTCDate(dt.getUTCDate() + offset);
  return dt.toISOString().slice(0, 10);
}

function pulsoSomarDias_(diaStr, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaStr || '').trim());
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(delta || 0), 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function pulsoDiferencaDias_(diaFim, diaInicio) {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaFim || '').trim());
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaInicio || '').trim());
  if (!m1 || !m2) return 0;
  const t1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const t2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  return Math.round((t1 - t2) / 86400000);
}

function pulsoFmtDiaMes_(diaStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaStr || '').trim());
  return m ? (m[3] + '/' + m[2]) : String(diaStr || '');
}

function pulsoFmtDiaMesAno_(diaStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(diaStr || '').trim());
  return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(diaStr || '');
}

function pulsoRotuloProjeto_(projetoId, nome) {
  if (typeof alertasA3Rotulo_ === 'function') {
    return alertasA3Rotulo_(projetoId, nome);
  }
  const codigo = String(projetoId || '');
  const limpo = String(nome || '').replace(/^A3\s*[-–—]?\s*\d+\s*[-–—:]\s*/i, '').trim();
  return { codigo: codigo, titulo: limpo || codigo, completo: limpo ? (codigo + ' — ' + limpo) : codigo };
}

function pulsoLerEstadoVisto_() {
  try {
    const propKey = typeof ctxPropKey_ === 'function' ? ctxPropKey_(PULSO_PROP_VISTO_) : PULSO_PROP_VISTO_;
    const raw = PropertiesService.getUserProperties().getProperty(propKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

function pulsoResolverJanelaSemana_(semanaRefOpt, vistoOpt) {
  const hoje = hoje_();
  const mHoje = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hoje);
  const dowHoje = mHoje ? new Date(Date.UTC(Number(mHoje[1]), Number(mHoje[2]) - 1, Number(mHoje[3]), 12, 0, 0)).getUTCDay() : 1;
  const ehSextaFeira = dowHoje === 5;
  const ehFimDeSemanaOuSexta = dowHoje === 5 || dowHoje === 6 || dowHoje === 0;

  const semanaAtualKey = pulsoSemanaKeyDeDia_(hoje);
  const ultimaFechadaKey = pulsoSomarDias_(semanaAtualKey, -7);
  const visto = vistoOpt || pulsoLerEstadoVisto_();
  const ultimaFechadaVista = Boolean(visto.ultimaFechadaKeyVisto && visto.ultimaFechadaKeyVisto >= ultimaFechadaKey);

  const ref = String(semanaRefOpt || 'AUTO').trim().toUpperCase();
  let semanaKey = semanaAtualKey;

  if (ref === 'ATUAL') {
    semanaKey = semanaAtualKey;
  } else if (ref === 'ULTIMA_FECHADA') {
    semanaKey = ultimaFechadaKey;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(ref)) {
    const cand = pulsoSemanaKeyDeDia_(ref);
    semanaKey = cand && cand <= semanaAtualKey ? cand : semanaAtualKey;
  } else {
    // AUTO
    if (ehFimDeSemanaOuSexta) {
      semanaKey = semanaAtualKey;
    } else {
      semanaKey = ultimaFechadaVista ? semanaAtualKey : ultimaFechadaKey;
    }
  }

  const modo = semanaKey === semanaAtualKey ? 'ATUAL' : 'FECHADA';
  const inicioDia = semanaKey;
  const fimDia = pulsoSomarDias_(semanaKey, 6);
  const fimReferenciaDia = modo === 'ATUAL' ? hoje : fimDia;
  const semanaAnteriorKey = pulsoSomarDias_(semanaKey, -7);
  const proximaSemanaKey = semanaKey >= semanaAtualKey ? null : pulsoSomarDias_(semanaKey, 7);

  const rotuloPeriodo = pulsoFmtDiaMes_(inicioDia) + ' a ' + pulsoFmtDiaMes_(fimDia);
  const rotuloCurto = pulsoFmtDiaMes_(inicioDia) + ' a ' + pulsoFmtDiaMesAno_(fimDia);
  const rotuloEdicao = modo === 'FECHADA'
    ? ('Edição Semanal Consolidada · ' + rotuloPeriodo)
    : (ehSextaFeira
      ? ('Fechamento Semanal · Sexta-feira · ' + rotuloPeriodo)
      : ('Semana Atual (ao vivo) · ' + rotuloPeriodo));

  return {
    hoje: hoje,
    ehSextaFeira: ehSextaFeira,
    ultimaFechadaVista: ultimaFechadaVista,
    ultimoEventoVistoSemanaAtual: visto.semanaAtualKeyVisto === semanaAtualKey ? String(visto.ultimoEventoVistoSemanaAtual || '') : '',
    janela: {
      semanaKey: semanaKey,
      modo: modo,
      inicioDia: inicioDia,
      fimDia: fimDia,
      fimReferenciaDia: fimReferenciaDia,
      rotuloCurto: rotuloCurto,
      rotuloEdicao: rotuloEdicao,
      semanaAnteriorKey: semanaAnteriorKey,
      proximaSemanaKey: proximaSemanaKey,
      semanaAtualKey: semanaAtualKey,
      ultimaFechadaKey: ultimaFechadaKey
    }
  };
}

/**
 * Executa uma única vez a desativação dos e-mails individuais de alteração,
 * preservando integralmente os alertas preventivos diários de vencimento.
 */
function pulsoGarantirEmailsAlteracaoDesligados_() {
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    return;
  }
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(PULSO_PROP_EMAIL_OFF_) === '1') {
    return;
  }
  try {
    const baseId = configuracao_().id;
    // 1. Atualiza GovTriggersAlertas na planilha se existir e estiver SIM
    try {
      const meta = Sheets.Spreadsheets.get(baseId, { fields: 'sheets(properties(title))' });
      const temAba = (meta.sheets || []).some(s => s.properties && s.properties.title === 'GovTriggersAlertas');
      if (temAba) {
        const res = Sheets.Spreadsheets.Values.get(baseId, "'GovTriggersAlertas'!A1:F30");
        const rows = res.values || [];
        if (rows.length > 1) {
          const header = rows[0].map(c => String(c || '').trim());
          const idxChave = header.indexOf('chave');
          const idxValor = header.indexOf('valor');
          const idxAtualizadoEm = header.indexOf('atualizado_em');
          const idxAtualizadoPor = header.indexOf('atualizado_por');
          if (idxChave >= 0 && idxValor >= 0) {
            for (let i = 1; i < rows.length; i++) {
              if (String(rows[i][idxChave] || '').trim() === 'MUDANCAS_ATIVO') {
                const valAtual = String(rows[i][idxValor] || '').trim().toUpperCase();
                if (valAtual !== 'NAO' && valAtual !== 'FALSE' && valAtual !== '0') {
                  const colValorLetra = String.fromCharCode(65 + idxValor);
                  Sheets.Spreadsheets.Values.update(
                    { values: [['NAO']] },
                    baseId,
                    "'GovTriggersAlertas'!" + colValorLetra + (i + 1),
                    { valueInputOption: 'RAW' }
                  );
                  if (idxAtualizadoEm >= 0) {
                    const colEm = String.fromCharCode(65 + idxAtualizadoEm);
                    Sheets.Spreadsheets.Values.update({ values: [[agora_()]] }, baseId, "'GovTriggersAlertas'!" + colEm + (i + 1), { valueInputOption: 'RAW' });
                  }
                  if (idxAtualizadoPor >= 0) {
                    const colPor = String.fromCharCode(65 + idxAtualizadoPor);
                    Sheets.Spreadsheets.Values.update({ values: [['pulso-semanal-auto']] }, baseId, "'GovTriggersAlertas'!" + colPor + (i + 1), { valueInputOption: 'RAW' });
                  }
                  if (typeof govInvalidarCacheExec_ === 'function') govInvalidarCacheExec_();
                }
                break;
              }
            }
          }
        }
      }
    } catch (errSheet) {
      console.warn('PulsoSemanal: aviso ao atualizar GovTriggersAlertas: ' + errSheet.message);
    }

    // 2. Desativa propriedade A3_ALERTAS_V1
    try {
      const propKey = (typeof ALERTAS_A3_ !== 'undefined' && ALERTAS_A3_.propriedade) ? ALERTAS_A3_.propriedade : 'A3_ALERTAS_V1';
      const rawAlertas = props.getProperty(propKey);
      if (rawAlertas) {
        const cfgAlertas = JSON.parse(rawAlertas);
        if (cfgAlertas && cfgAlertas.ativo !== false) {
          cfgAlertas.ativo = false;
          props.setProperty(propKey, JSON.stringify(cfgAlertas));
        }
      }
    } catch (_) {}

    // 3. Remove apenas gatilhos de alertasA3Processar, mantendo vencimento e onEdit intactos
    try {
      ScriptApp.getProjectTriggers().forEach(t => {
        if (t.getHandlerFunction() === 'alertasA3Processar') {
          ScriptApp.deleteTrigger(t);
        }
      });
    } catch (errTrig) {
      console.warn('PulsoSemanal: aviso ao remover trigger alertasA3Processar: ' + errTrig.message);
    }

    props.setProperty(PULSO_PROP_EMAIL_OFF_, '1');
  } catch (err) {
    console.warn('PulsoSemanal: falha não bloqueante ao desligar e-mails de alteração: ' + err.message);
  }
}

function pulsoIndexarBox6Quadros_(quadrosRows) {
  const idx = Object.create(null);
  (quadrosRows || []).forEach(rec => {
    const pid = rec.projeto_id;
    if (!pid) return;
    const byId = Object.create(null);
    const byName = Object.create(null);
    try {
      const parsed = JSON.parse(rec.grupos_json || '{}');
      const groups = Array.isArray(parsed) ? parsed : (parsed && parsed.groups) || [];
      groups.forEach(g => {
        const kind = g && g.kind === 'PREDITIVA' ? 'PREDITIVA' : 'KPI';
        (g && Array.isArray(g.rows) ? g.rows : []).forEach(r => {
          if (!r) return;
          const fin = typeof gerLinhaFinanceira_ === 'function' ? Boolean(gerLinhaFinanceira_(r)) : false;
          const meta = { id: r.id || '', kind: kind, name: String(r.name || ''), financeiro: fin };
          if (r.id) byId[r.id] = meta;
          const nKey = pulsoNorm_(r.name);
          if (nKey && !byName[nKey]) byName[nKey] = meta;
        });
      });
    } catch (_) {}
    idx[pid] = { byId: byId, byName: byName, atualizado_em: rec.atualizado_em || '' };
  });
  return idx;
}

function pulsoFormatarValorCampoAcao_(campo, val, precisaoOpt) {
  if (val == null || val === '') return 'Não informado';
  if (campo === 'percentual') {
    const n = Number(val);
    return Number.isFinite(n) ? (n + '%') : String(val);
  }
  if (campo === 'prazo_atual_valor' || campo === 'data_conclusao') {
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return pulsoFmtDiaMesAno_(s);
    if (/^\d{4}-\d{2}$/.test(s)) return s.slice(5, 7) + '/' + s.slice(0, 4);
    return s;
  }
  if (campo === 'ativo') {
    return (val === true || String(val).toUpperCase() === 'TRUE') ? 'Sim' : 'Não';
  }
  return pulsoSanitizarTexto_(val, 400);
}

function pulsoConsolidarAcoesProjeto_(eventosProjeto, acoesById) {
  const porAcao = Object.create(null);
  const ordemAcoes = [];
  let mudancaProjeto = null;

  eventosProjeto.forEach(e => {
    if (e.tipo === 'PROJETO_ATUALIZADO') {
      const b = pulsoParseJson_(e.valores_antes);
      const a = pulsoParseJson_(e.valores_depois);
      mudancaProjeto = {
        antes: b.situacao_ciclo || 'Não informado',
        depois: a.situacao_ciclo || 'Não informado',
        autor: pulsoSanitizarTexto_(e.autor_nome || e.autor_email, 120),
        dataHora: String(e.data_hora || ''),
        comentario: e.comentario ? pulsoSanitizarTexto_(e.comentario, 1200) : ''
      };
      return;
    }
    if (!['ACAO_ADICIONADA', 'ACAO_ATUALIZADA', 'ACAO_REMOVIDA', 'ACAO_RESTAURADA', 'PRAZO_APROVADO'].includes(e.tipo)) return;
    const aid = String(e.acao_id || e.evento_id);
    if (!porAcao[aid]) {
      porAcao[aid] = [];
      ordemAcoes.push(aid);
    }
    porAcao[aid].push(e);
  });

  const camposDiff = [
    { key: 'status', label: 'Status' },
    { key: 'percentual', label: 'Avanço (%)' },
    { key: 'prazo_atual_valor', label: 'Prazo' },
    { key: 'data_conclusao', label: 'Data de conclusão' },
    { key: 'evidencia_url', label: 'Evidência' },
    { key: 'responsaveis_texto', label: 'Responsáveis' },
    { key: 'titulo', label: 'Título' }
  ];

  const acoesConsolidadas = [];
  ordemAcoes.forEach(aid => {
    const evs = porAcao[aid];
    const first = evs[0];
    const last = evs[evs.length - 1];
    const before = first.tipo === 'ACAO_ADICIONADA' ? {} : pulsoParseJson_(first.valores_antes);
    const after = pulsoParseJson_(last.valores_depois);
    const acaoReg = acoesById[aid] || {};

    let operacao = 'ATUALIZADA';
    if (last.tipo === 'ACAO_REMOVIDA') operacao = 'REMOVIDA';
    else if (first.tipo === 'ACAO_ADICIONADA') operacao = 'ADICIONADA';
    else if (last.tipo === 'ACAO_RESTAURADA') operacao = 'RESTAURADA';
    else if (after.status === 'Concluída' && before.status !== 'Concluída') operacao = 'CONCLUIDA';
    else if (evs.length === 1 && last.tipo === 'PRAZO_APROVADO') operacao = 'PRAZO_APROVADO';

    const deltas = [];
    if (operacao === 'ADICIONADA') {
      if (after.status) deltas.push({ campo: 'Status', antes: 'Nova ação', depois: pulsoFormatarValorCampoAcao_('status', after.status) });
      if (after.prazo_atual_valor) deltas.push({ campo: 'Prazo', antes: '—', depois: pulsoFormatarValorCampoAcao_('prazo_atual_valor', after.prazo_atual_valor) });
    } else if (operacao !== 'REMOVIDA') {
      camposDiff.forEach(f => {
        const va = before[f.key];
        const vb = after[f.key];
        const na = va == null ? '' : String(va);
        const nb = vb == null ? '' : String(vb);
        if (na !== nb) {
          deltas.push({
            campo: f.label,
            antes: pulsoFormatarValorCampoAcao_(f.key, va),
            depois: pulsoFormatarValorCampoAcao_(f.key, vb)
          });
        }
      });
    }

    const observacoes = [];
    for (let i = evs.length - 1; i >= 0; i--) {
      const cmt = String(evs[i].comentario || '').trim();
      if (cmt) {
        observacoes.push({
          autor: pulsoSanitizarTexto_(evs[i].autor_nome || evs[i].autor_email, 120),
          dataHora: String(evs[i].data_hora || ''),
          texto: pulsoSanitizarTexto_(cmt, 1200)
        });
      }
    }

    const titulo = pulsoSanitizarTexto_(after.titulo || before.titulo || acaoReg.titulo || aid, 300);
    const evidenciaUrl = String(after.evidencia_url || acaoReg.evidencia_url || '').trim();

    acoesConsolidadas.push({
      acaoId: aid,
      codigoOriginal: String(acaoReg.codigo_original || ''),
      titulo: titulo,
      operacaoLiquida: operacao,
      qtdEdicoesSemana: evs.length,
      deltas: deltas,
      evidenciaUrl: /^https?:\/\//i.test(evidenciaUrl) ? evidenciaUrl : '',
      observacoes: observacoes
    });
  });

  // Ordenar: Concluídas e Adicionadas primeiro, depois por última edição
  const pesoOp = { CONCLUIDA: 4, ADICIONADA: 3, PRAZO_APROVADO: 2, RESTAURADA: 2, ATUALIZADA: 1, REMOVIDA: 0 };
  acoesConsolidadas.sort((a, b) => (pesoOp[b.operacaoLiquida] || 0) - (pesoOp[a.operacaoLiquida] || 0));

  return { mudancaProjeto: mudancaProjeto, acoes: acoesConsolidadas };
}

function pulsoExtrairBox6Projeto_(eventosProjeto, box6IdxProjeto, box6HistProjeto) {
  const kpis = [];
  const preditivas = [];

  eventosProjeto.forEach(e => {
    if (!String(e.tipo || '').startsWith('BOX6_')) return;
    const before = pulsoParseJson_(e.valores_antes);
    const after = pulsoParseJson_(e.valores_depois);
    if (JSON.stringify(before) === JSON.stringify(after)) return;

    let alvo = String((after && after.alvo) || (before && before.alvo) || '');
    if (!alvo && box6HistProjeto && box6HistProjeto.length) {
      const tipoSemPrefixo = String(e.tipo).replace(/^BOX6_/, '');
      const match = box6HistProjeto.find(bh => bh.tipo === tipoSemPrefixo && bh.data_hora === e.data_hora && bh.autor_email === e.autor_email);
      if (match && match.alvo) alvo = String(match.alvo);
    }

    let indicadorNome = alvo;
    let competenciaRotulo = '';
    const sepIdx = alvo.lastIndexOf(' · ');
    if (sepIdx > 0) {
      indicadorNome = alvo.slice(0, sepIdx).trim();
      competenciaRotulo = alvo.slice(sepIdx + 3).trim();
    }

    const rowId = String((after && after.id) || (before && before.id) || '');
    const meta = (box6IdxProjeto && ((rowId && box6IdxProjeto.byId[rowId]) || box6IdxProjeto.byName[pulsoNorm_(indicadorNome)])) || null;
    const kind = meta ? meta.kind : 'KPI';

    let operacao = 'META_REGRA';
    if (e.tipo === 'BOX6_CELL') operacao = 'MEDICAO';
    else if (e.tipo === 'BOX6_ADD_ROW') operacao = 'NOVO';
    else if (e.tipo === 'BOX6_ARCHIVE_ROW') operacao = 'ARQUIVADO';
    else if (e.tipo === 'BOX6_RESTORE_ROW') operacao = 'RESTAURADO';
    else if (e.tipo === 'BOX6_HEADER' || e.tipo === 'BOX6_PERIOD' || e.tipo === 'BOX6_IMPORTACAO') operacao = 'ESTRUTURA';

    let valorAntes = '';
    let valorDepois = '';
    let corAntes = 'neutral';
    let corDepois = 'neutral';

    if (operacao === 'MEDICAO') {
      valorAntes = before && before.value !== undefined && before.value !== '' ? String(before.value) : '—';
      valorDepois = after && after.value !== undefined && after.value !== '' ? String(after.value) : '—';
      corAntes = (before && before.color) || 'neutral';
      corDepois = (after && after.color) || 'neutral';
    } else if (operacao === 'NOVO') {
      indicadorNome = String((after && after.name) || indicadorNome || 'Novo indicador');
      valorAntes = '—';
      valorDepois = (after && after.goal) ? ('Meta: ' + after.goal) : 'Criado';
    } else if (operacao === 'META_REGRA') {
      valorAntes = (before && before.goal) ? String(before.goal) : ((before && before.name) || '—');
      valorDepois = (after && after.goal) ? String(after.goal) : ((after && after.name) || '—');
    } else {
      valorAntes = operacao === 'ARQUIVADO' ? 'Ativo' : 'Arquivado';
      valorDepois = operacao === 'ARQUIVADO' ? 'Arquivado' : 'Ativo';
    }

    const observacoes = [];
    const cmt = String(e.comentario || '').trim();
    const note = String((after && after.note) || '').trim();
    const textoObs = note && note !== cmt ? (cmt && cmt !== 'Atualização de medição' ? cmt + ' — ' + note : note) : cmt;
    if (textoObs && textoObs !== 'Atualização de medição') {
      observacoes.push({
        autor: pulsoSanitizarTexto_(e.autor_nome || e.autor_email, 120),
        dataHora: String(e.data_hora || ''),
        texto: pulsoSanitizarTexto_(textoObs, 1200)
      });
    }

    const item = {
      rowId: rowId || indicadorNome,
      indicador: pulsoSanitizarTexto_(indicadorNome || 'Indicador Box 6', 300),
      competenciaRotulo: competenciaRotulo,
      operacao: operacao,
      valorAntes: pulsoSanitizarTexto_(valorAntes, 200),
      valorDepois: pulsoSanitizarTexto_(valorDepois, 200),
      corAntes: corAntes,
      corDepois: corDepois,
      metaMantida: Boolean(after && after.sustained),
      financeiro: meta ? meta.financeiro : false,
      observacoes: observacoes
    };

    if (kind === 'PREDITIVA') preditivas.push(item);
    else kpis.push(item);
  });

  return { kpis: kpis, preditivas: preditivas };
}

function pulsoCalcularSilencioProjetos_(projetosAtivos, movimentadosSet, historico, box6Hist, acoesPorProj, box6Idx, fimReferenciaDia, govAlertas) {
  const ultimoPorProj = Object.create(null);

  const registrar = (pid, dataHora, autorNome, semHistorico) => {
    const dia = pulsoDiaLocal_(dataHora);
    if (!dia || dia > fimReferenciaDia) return;
    const prev = ultimoPorProj[pid];
    if (!prev || dia > prev.dia || (dia === prev.dia && String(dataHora) > prev.dataHora)) {
      ultimoPorProj[pid] = {
        dia: dia,
        dataHora: String(dataHora),
        autor: autorNome || '',
        semHistorico: Boolean(semHistorico)
      };
    }
  };

  (historico || []).forEach(e => {
    if (e && e.projeto_id) registrar(e.projeto_id, e.data_hora, e.autor_nome || e.autor_email, false);
  });
  (box6Hist || []).forEach(e => {
    if (e && e.projeto_id) registrar(e.projeto_id, e.data_hora, e.autor_nome || e.autor_email, false);
  });

  const semMovimento = [];
  projetosAtivos.forEach(p => {
    const pid = p.projeto_id;
    if (movimentadosSet.has(pid)) return;

    let ult = ultimoPorProj[pid] || null;
    if (!ult) {
      // Fallback para carga inicial / atualizado_em
      (acoesPorProj[pid] || []).forEach(a => registrar(pid, a.atualizado_em, a.atualizado_por, true));
      if (box6Idx[pid] && box6Idx[pid].atualizado_em) registrar(pid, box6Idx[pid].atualizado_em, '', true);
      if (p.atualizado_em) registrar(pid, p.atualizado_em, p.atualizado_por, true);
      if (p.data_inicio) registrar(pid, p.data_inicio, '', true);
      ult = ultimoPorProj[pid] || { dia: fimReferenciaDia, dataHora: fimReferenciaDia, autor: '', semHistorico: true };
    }

    const dias = Math.max(0, pulsoDiferencaDias_(fimReferenciaDia, ult.dia));
    const semanas = Math.floor(dias / 7);
    const nivel = dias >= 21 ? 'CRITICO' : (dias >= 14 ? 'PERSISTENTE' : 'SEMANA_ATUAL');
    const rotulo = pulsoRotuloProjeto_(pid, p.nome);
    const gestor = typeof govResolverGestorProjeto_ === 'function' ? govResolverGestorProjeto_(pid, govAlertas) : { email: '', nome: '' };

    semMovimento.push({
      projetoId: pid,
      codigo: rotulo.codigo,
      nome: rotulo.titulo,
      situacaoCiclo: p.situacao_ciclo || '',
      liderNome: p.lider_nome || '',
      liderEmail: p.lider_email || '',
      gestorEmail: gestor.email || '',
      gestorNome: gestor.nome || '',
      ultimaAlteracaoEm: ult.dataHora,
      ultimaAlteracaoDia: ult.dia,
      ultimaAlteracaoAutor: ult.autor ? pulsoSanitizarTexto_(ult.autor, 120) : '',
      semHistoricoRegistrado: ult.semHistorico,
      diasSemAlteracao: dias,
      semanasCompletasParado: semanas,
      nivelSilencio: nivel
    });
  });

  semMovimento.sort((a, b) => {
    if (b.diasSemAlteracao !== a.diasSemAlteracao) return b.diasSemAlteracao - a.diasSemAlteracao;
    return String(a.codigo).localeCompare(String(b.codigo));
  });

  return semMovimento;
}

function pulsoCarregarTabelasBase_() {
  const t = lerTabelas_(['Projetos', 'Acoes', 'Historico']);
  let b6Quadros = [];
  let b6Historico = [];
  try {
    if (ctxGetProp_('B6_SCHEMA_VERSION') === '1' && typeof b6Ler_ === 'function') {
      const b6 = b6Ler_(['Box6Quadros', 'Box6Historico']);
      b6Quadros = b6.Box6Quadros || [];
      b6Historico = b6.Box6Historico || [];
    }
  } catch (_) {}
  const govAlertas = typeof govObterConfigAlertas_ === 'function' ? govObterConfigAlertas_() : null;
  return {
    t: t,
    b6Quadros: b6Quadros,
    b6Historico: b6Historico,
    govAlertas: govAlertas
  };
}

function pulsoMontarAgregacaoBruta_(janelaInfo, tabelasOpt) {
  const janela = janelaInfo.janela;
  const base = tabelasOpt || pulsoCarregarTabelasBase_();
  const t = base.t;
  const b6Quadros = base.b6Quadros;
  const b6Historico = base.b6Historico;
  const govAlertas = base.govAlertas;
  const box6Idx = pulsoIndexarBox6Quadros_(b6Quadros);

  const acoesPorProj = Object.create(null);
  const acoesById = Object.create(null);
  (t.Acoes || []).forEach(a => {
    if (!a.projeto_id) return;
    if (!acoesPorProj[a.projeto_id]) acoesPorProj[a.projeto_id] = [];
    acoesPorProj[a.projeto_id].push(a);
    if (a.acao_id) acoesById[a.acao_id] = a;
  });

  const projById = Object.create(null);
  const projetosAtivos = [];
  (t.Projetos || []).forEach(p => {
    if (typeof ehProjetoTreino_ === 'function' && ehProjetoTreino_(p.projeto_id)) return;
    projById[p.projeto_id] = p;
    const sit = pulsoNorm_(p.situacao_ciclo);
    if (sit !== 'concluido' && sit !== 'suspenso') {
      projetosAtivos.push(p);
    }
  });

  // Filtrar eventos da janela [inicioDia, fimReferenciaDia]
  const eventosJanelaPorProj = Object.create(null);
  const eventosJanelaLista = [];
  (t.Historico || []).forEach(e => {
    if (!e || !e.projeto_id) return;
    if (String(e.projeto_id || '').trim().toUpperCase() === 'TREINO-01') return;
    const dia = pulsoDiaLocal_(e.data_hora);
    if (!dia || dia < janela.inicioDia || dia > janela.fimReferenciaDia) return;
    if (!eventosJanelaPorProj[e.projeto_id]) eventosJanelaPorProj[e.projeto_id] = [];
    eventosJanelaPorProj[e.projeto_id].push(e);
    eventosJanelaLista.push(e);
  });

  const b6HistJanelaPorProj = Object.create(null);
  b6Historico.forEach(bh => {
    if (!bh || !bh.projeto_id) return;
    const dia = pulsoDiaLocal_(bh.data_hora);
    if (!dia || dia < janela.inicioDia || dia > janela.fimReferenciaDia) return;
    if (!b6HistJanelaPorProj[bh.projeto_id]) b6HistJanelaPorProj[bh.projeto_id] = [];
    b6HistJanelaPorProj[bh.projeto_id].push(bh);
  });

  const projetosMovimentados = [];
  const movimentadosSet = new Set();
  let totalEventos = 0;
  let acoesTocadas = 0;
  let acoesConcluidas = 0;
  let acoesAdicionadas = 0;
  let acoesRemovidas = 0;
  let kpisAlterados = 0;
  let preditivasAlteradas = 0;

  Object.keys(eventosJanelaPorProj).forEach(pid => {
    const p = projById[pid];
    if (!p) return;
    const evs = eventosJanelaPorProj[pid].slice().sort((a, b) => {
      if (a.data_hora < b.data_hora) return -1;
      if (a.data_hora > b.data_hora) return 1;
      return (a._linha || 0) - (b._linha || 0);
    });

    const acoesRes = pulsoConsolidarAcoesProjeto_(evs, acoesById);
    const box6Res = pulsoExtrairBox6Projeto_(evs, box6Idx[pid], b6HistJanelaPorProj[pid]);

    if (!acoesRes.mudancaProjeto && !acoesRes.acoes.length && !box6Res.kpis.length && !box6Res.preditivas.length) {
      return;
    }

    movimentadosSet.add(pid);
    const ultEv = evs[evs.length - 1];
    const rotulo = pulsoRotuloProjeto_(pid, p.nome);
    const gestor = typeof govResolverGestorProjeto_ === 'function' ? govResolverGestorProjeto_(pid, govAlertas) : { email: '', nome: '' };

    const concluidasProj = acoesRes.acoes.filter(a => a.operacaoLiquida === 'CONCLUIDA').length;
    const adicionadasProj = acoesRes.acoes.filter(a => a.operacaoLiquida === 'ADICIONADA').length;
    const removidasProj = acoesRes.acoes.filter(a => a.operacaoLiquida === 'REMOVIDA').length;

    totalEventos += evs.length;
    acoesTocadas += acoesRes.acoes.length;
    acoesConcluidas += concluidasProj;
    acoesAdicionadas += adicionadasProj;
    acoesRemovidas += removidasProj;
    kpisAlterados += box6Res.kpis.length;
    preditivasAlteradas += box6Res.preditivas.length;

    projetosMovimentados.push({
      projetoId: pid,
      codigo: rotulo.codigo,
      nome: rotulo.titulo,
      situacaoCiclo: p.situacao_ciclo || '',
      liderNome: p.lider_nome || '',
      liderEmail: p.lider_email || '',
      gestorEmail: gestor.email || '',
      gestorNome: gestor.nome || '',
      ultimaAlteracaoEm: String(ultEv.data_hora || ''),
      ultimaAlteracaoAutor: pulsoSanitizarTexto_(ultEv.autor_nome || ultEv.autor_email, 120),
      contadores: {
        eventos: evs.length,
        acoes: acoesRes.acoes.length,
        acoesConcluidas: concluidasProj,
        kpis: box6Res.kpis.length,
        preditivas: box6Res.preditivas.length
      },
      mudancaProjeto: acoesRes.mudancaProjeto,
      acoes: acoesRes.acoes,
      kpis: box6Res.kpis,
      preditivas: box6Res.preditivas
    });
  });

  // Ordenar por relevância: mais eventos / mais recente primeiro
  projetosMovimentados.sort((a, b) => {
    if (b.contadores.eventos !== a.contadores.eventos) return b.contadores.eventos - a.contadores.eventos;
    return String(b.ultimaAlteracaoEm).localeCompare(String(a.ultimaAlteracaoEm));
  });

  const projetosSemMovimento = pulsoCalcularSilencioProjetos_(
    projetosAtivos,
    movimentadosSet,
    t.Historico,
    b6Historico,
    acoesPorProj,
    box6Idx,
    janela.fimReferenciaDia,
    govAlertas
  );

  const persistentes = projetosSemMovimento.filter(x => x.diasSemAlteracao >= 14).length;
  const ultimoEventoId = eventosJanelaLista.length
    ? String(eventosJanelaLista.slice().sort((a, b) => String(a.data_hora).localeCompare(String(b.data_hora))).pop().evento_id || '')
    : '';

  return {
    emailsAlteracaoPausados: govAlertas ? !govAlertas.mudancasAtivo : true,
    ultimoEventoId: ultimoEventoId,
    resumoGeral: {
      totalProjetosAtivos: projetosAtivos.length,
      projetosComAlteracao: projetosMovimentados.length,
      projetosSemAlteracao: projetosSemMovimento.length,
      projetosPersistentesSemAlteracao: persistentes,
      totalEventos: totalEventos,
      acoesTocadas: acoesTocadas,
      acoesConcluidas: acoesConcluidas,
      acoesAdicionadas: acoesAdicionadas,
      acoesRemovidas: acoesRemovidas,
      kpisAlterados: kpisAlterados,
      preditivasAlteradas: preditivasAlteradas
    },
    projetosMovimentados: projetosMovimentados,
    projetosSemMovimento: projetosSemMovimento
  };
}

function pulsoCacheGet_(cache, key) {
  if (!cache || !key) return null;
  try {
    const raw = cache.get(key);
    if (!raw) return null;
    if (raw.indexOf('GZ:') === 0) {
      const bytes = Utilities.base64Decode(raw.slice(3));
      const jsonStr = Utilities.ungzip(Utilities.newBlob(bytes, 'application/x-gzip')).getDataAsString('UTF-8');
      return JSON.parse(jsonStr);
    }
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function pulsoCachePut_(cache, key, obj, ttl) {
  if (!cache || !key || !obj) return;
  try {
    const serialized = JSON.stringify(obj);
    let payload = serialized;
    if (serialized.length > 4000) {
      const gzBytes = Utilities.gzip(Utilities.newBlob(serialized, 'application/json')).getBytes();
      const b64 = 'GZ:' + Utilities.base64Encode(gzBytes);
      if (b64.length < serialized.length) payload = b64;
    }
    if (payload.length < 98000) {
      cache.put(key, payload, ttl || PULSO_CACHE_TTL_);
    }
  } catch (_) {}
}

function pulsoObterDadosSemana_(janelaInfo, forcarRefresh) {
  const baseId = configuracao_().id;
  const cacheKey = pulsoChaveCacheSemana_(baseId, janelaInfo.janela.semanaKey, janelaInfo.janela.fimReferenciaDia);
  let cache = null;
  try {
    cache = CacheService.getScriptCache();
    if (!forcarRefresh && cacheKey) {
      const cached = pulsoCacheGet_(cache, cacheKey);
      if (cached) return cached;
    }
  } catch (_) {}

  const tabelas = pulsoCarregarTabelasBase_();
  const bruta = pulsoMontarAgregacaoBruta_(janelaInfo, tabelas);
  const ttl = janelaInfo.janela.modo === 'FECHADA' ? PULSO_CACHE_TTL_FECHADA_ : PULSO_CACHE_TTL_;
  pulsoCachePut_(cache, cacheKey, bruta, ttl);

  // Pré-aquece a semana complementar (ATUAL <-> ULTIMA_FECHADA) reaproveitando as mesmas tabelas em memória
  try {
    const compRef = janelaInfo.janela.modo === 'ATUAL' ? 'ULTIMA_FECHADA' : 'ATUAL';
    const compInfo = pulsoResolverJanelaSemana_(compRef);
    const compKey = pulsoChaveCacheSemana_(baseId, compInfo.janela.semanaKey, compInfo.janela.fimReferenciaDia);
    if (compKey && compKey !== cacheKey && (forcarRefresh || !cache || !cache.get(compKey))) {
      const compBruta = pulsoMontarAgregacaoBruta_(compInfo, tabelas);
      const compTtl = compInfo.janela.modo === 'FECHADA' ? PULSO_CACHE_TTL_FECHADA_ : PULSO_CACHE_TTL_;
      pulsoCachePut_(cache, compKey, compBruta, compTtl);
    }
  } catch (_) {}

  return bruta;
}

function pulsoMontarLeitura_(janelaInfo, bruta) {
  const novosEventosNaoVistos = (janelaInfo.janela.modo === 'ATUAL' && bruta.ultimoEventoId && bruta.ultimoEventoId !== janelaInfo.ultimoEventoVistoSemanaAtual)
    ? bruta.resumoGeral.totalEventos
    : (!janelaInfo.ultimaFechadaVista && janelaInfo.janela.modo === 'FECHADA' ? bruta.resumoGeral.totalEventos : 0);

  let motivoToast = null;
  let exibirToastCanto = false;
  if (janelaInfo.ehSextaFeira && janelaInfo.janela.modo === 'ATUAL' && bruta.ultimoEventoId && bruta.ultimoEventoId !== janelaInfo.ultimoEventoVistoSemanaAtual) {
    exibirToastCanto = true;
    motivoToast = 'FECHAMENTO_SEXTA';
  } else if (!janelaInfo.ultimaFechadaVista) {
    exibirToastCanto = true;
    motivoToast = 'ULTIMA_SEMANA_FECHADA';
  }

  return {
    ultimaFechadaVista: janelaInfo.ultimaFechadaVista,
    ultimoEventoVistoSemanaAtual: janelaInfo.ultimoEventoVistoSemanaAtual,
    novosEventosNaoVistos: novosEventosNaoVistos,
    exibirToastCanto: exibirToastCanto,
    motivoToast: motivoToast
  };
}

/**
 * RPC Pública: Retorna o panorama completo do Pulso Semanal (exclusiva GESTAO).
 */
function getPulsoSemanalGestao(opcoesOpt) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    pulsoGarantirEmailsAlteracaoDesligados_();

    const op = opcoesOpt && typeof opcoesOpt === 'object' ? opcoesOpt : {};
    const janelaInfo = pulsoResolverJanelaSemana_(op.semanaRef || 'AUTO');
    const bruta = pulsoObterDadosSemana_(janelaInfo, Boolean(op.forcarRefresh));
    const leitura = pulsoMontarLeitura_(janelaInfo, bruta);

    const chaveCanonica = typeof gerChaveEmailCanonica_ === 'function'
      ? gerChaveEmailCanonica_(usuario.email)
      : String(usuario.email || '').trim().toLowerCase();

    return {
      geradoEm: agora_(),
      hoje: janelaInfo.hoje,
      ehSextaFeira: janelaInfo.ehSextaFeira,
      emailsAlteracaoPausados: bruta.emailsAlteracaoPausados,
      usuario: {
        email: usuario.email,
        nome: usuario.nome,
        chaveCanonica: chaveCanonica
      },
      janela: janelaInfo.janela,
      leitura: leitura,
      ultimoEventoId: bruta.ultimoEventoId,
      resumoGeral: bruta.resumoGeral,
      projetosMovimentados: bruta.projetosMovimentados,
      projetosSemMovimento: bruta.projetosSemMovimento
    };
  });
}

/**
 * RPC Pública: Retorna resumo leve para hidratar o badge do Topbar e o Toast de canto.
 */
function getPulsoSemanalBadge() {
  return resposta_(() => {
    govAutenticarGestao_();
    pulsoGarantirEmailsAlteracaoDesligados_();

    const janelaInfo = pulsoResolverJanelaSemana_('AUTO');
    const bruta = pulsoObterDadosSemana_(janelaInfo, false);
    const leitura = pulsoMontarLeitura_(janelaInfo, bruta);

    return {
      hoje: janelaInfo.hoje,
      ehSextaFeira: janelaInfo.ehSextaFeira,
      emailsAlteracaoPausados: bruta.emailsAlteracaoPausados,
      janela: janelaInfo.janela,
      leitura: leitura,
      resumoGeral: bruta.resumoGeral
    };
  });
}

/**
 * RPC Pública: Registra que o gestor visualizou a edição/fechamento.
 */
function marcarPulsoSemanalVisto(payload) {
  return resposta_(() => {
    govAutenticarGestao_();
    const p = payload && typeof payload === 'object' ? payload : {};
    const janelaInfo = pulsoResolverJanelaSemana_('AUTO');
    const visto = pulsoLerEstadoVisto_();

    if (p.modo === 'FECHADA' || p.semanaKey === janelaInfo.janela.ultimaFechadaKey) {
      visto.ultimaFechadaKeyVisto = janelaInfo.janela.ultimaFechadaKey;
    }
    if (p.modo === 'ATUAL' || p.semanaKey === janelaInfo.janela.semanaAtualKey) {
      visto.semanaAtualKeyVisto = janelaInfo.janela.semanaAtualKey;
      if (p.ultimoEventoId) {
        visto.ultimoEventoVistoSemanaAtual = String(p.ultimoEventoId);
      }
    }
    visto.atualizadoEm = agora_();
    const propKey = typeof ctxPropKey_ === 'function' ? ctxPropKey_(PULSO_PROP_VISTO_) : PULSO_PROP_VISTO_;
    PropertiesService.getUserProperties().setProperty(propKey, JSON.stringify(visto));
    return { ok: true, visto: visto };
  });
}
