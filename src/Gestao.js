/** Dashboard gerencial A3. Consulta operacional: não prepara módulos nem grava dados. */
const GER_VERSAO_ = '2.4.0';
const GER_FINANCEIRO_ = /\b(custos?|custeio|despesas?|multas?|receitas?|faturamento|orcamento|investimentos?|capex|opex|saving|savings|financeir[oa]s?|monetari[oa]s?|lucr[oa]s?|rentabilidade|roi|ebitda|vpl|tir|reais|brl|usd|eur)\b|r\s*\$|us\s*\$|[$€£]/i;

function gerNormalizar_(valor) {
  return String(valor == null ? '' : valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function gerSeguro_(valor) {
  return String(valor == null ? '' : valor).replace(/(?:R\s*\$|US\s*\$|[$€£])\s*[\d.,]+(?:\s*(?:mil|milhoes|milhões|bilhoes|bilhões))?/gi, '[valor omitido]');
}
function gerPreenchido_(valor) {
  if (valor === null || valor === undefined) return false;
  const limpo = String(valor).trim();
  if (!limpo || /^[-–—?]+$/.test(limpo)) return false;
  const norm = gerNormalizar_(limpo).replace(/\s+/g, ' ').trim();
  if (/^(?:a confirmar|n\s*\/\s*d|n\s*\/\s*a|nd|na|pendentes?|sem dados?|sem informacao|aguardando|em apuracao|tbd)$/.test(norm)) return false;
  return true;
}
function gerMes_(valor) {
  const texto = String(valor == null ? '' : valor);
  if (texto === 'TODOS') return texto;
  if (!/^(?:20\d{2}|2100)-(?:0[1-9]|1[0-2])$/.test(texto)) falhar_('DADOS_INVALIDOS', 'Informe uma competência válida entre 2000 e 2100.');
  return texto;
}
function gerMesAnterior_(hoje) {
  const partes = hoje.slice(0, 7).split('-').map(Number);
  return (partes[1] === 1 ? partes[0] - 1 : partes[0]) + '-' + String(partes[1] === 1 ? 12 : partes[1] - 1).padStart(2, '0');
}
function gerArred_(valor, casas) {
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && typeof A3MotorGovernanca.roundHalfAwayFromZero === 'function') {
    return A3MotorGovernanca.roundHalfAwayFromZero(valor, casas);
  }
  const f = Math.pow(10, casas || 0);
  return Math.round((valor + Number.EPSILON) * f) / f;
}
function gerTaxa_(numerador, denominador) {
  return denominador ? gerArred_((numerador / denominador) * 100, 1) : null;
}
function gerPrazo_(acao) {
  return prazoLimite_(acao.precisao_prazo_atual, acao.prazo_atual_valor);
}
function gerResumoAcoes_(acoes, referencia, paramMapOpt) {
  const limDescPct = Number((paramMapOpt && paramMapOpt.B5_DESCARTADAS_ALERTA_PCT) ?? 20);
  const m = {
    cadastradas: acoes.length,
    descartadas: 0,
    validas: 0,
    concluidas: 0,
    abertas: 0,
    emAndamento: 0,
    pausadas: 0,
    naoIniciadas: 0,
    aConfirmar: 0,
    mensuradas: 0,
    somaPercentuais: 0,
    vencidas: 0,
    vencidasDia: 0,
    vencidasMes: 0,
    comPrazo: 0,
    semPrazo: 0,
    semPrazoAbertas: 0,
    descartadasPct: 0,
    planoVazio: false,
    excessoDescartadas: false
  };
  const lista = [];
  acoes.forEach(a => {
    if (a.status === 'Descartada') { m.descartadas++; return; }
    m.validas++;
    const concluida = a.status === 'Concluída';
    const pausada = a.status === 'Pausada';
    const prazo = gerPrazo_(a);
    const vencida = acaoAtrasada_(a, referencia);
    if (concluida) m.concluidas++; else m.abertas++;
    if (a.status === 'Em andamento') m.emAndamento++;
    if (pausada) m.pausadas++;
    if (a.status === 'Não iniciada') m.naoIniciadas++;
    if (a.status === 'A confirmar') m.aConfirmar++;
    const percentualMedido = gerPercentualFisico_(a);
    const mensurada = a.status !== 'A confirmar' && percentualMedido !== null;
    if (mensurada) { m.mensuradas++; m.somaPercentuais += percentualMedido; }
    if (prazo) {
      m.comPrazo++;
    } else {
      m.semPrazo++;
      if (!concluida) m.semPrazoAbertas++;
    }
    if (vencida) {
      m.vencidas++;
      if (a.precisao_prazo_atual === 'MES') m.vencidasMes++; else m.vencidasDia++;
    }
    lista.push({
      id: a.acao_id,
      codigo: gerSeguro_(a.codigo_original),
      titulo: gerSeguro_(a.titulo),
      responsaveis: gerSeguro_(a.responsaveis_texto),
      status: a.status,
      percentual: percentualMedido,
      mensurada: mensurada,
      prazo: prazo,
      precisao: a.precisao_prazo_atual,
      vencida: vencida
    });
  });
  const baseEscopo = m.validas + m.descartadas;
  m.descartadasPct = baseEscopo > 0 ? gerTaxa_(m.descartadas, baseEscopo) : 0;
  m.planoVazio = m.validas === 0;
  m.excessoDescartadas = m.descartadas > 0 && m.descartadasPct > limDescPct;
  m.conclusao = gerTaxa_(m.concluidas, m.validas);
  m.taxaVencidas = gerTaxa_(m.vencidas, m.comPrazo);
  m.avancoMedio = m.validas > 0 ? gerArred_(m.somaPercentuais / m.validas, 1) : null;
  lista.sort((a, b) => Number(b.vencida) - Number(a.vencida) || Number(a.status === 'Concluída') - Number(b.status === 'Concluída') || (a.prazo || '9999').localeCompare(b.prazo || '9999') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return { resumo: m, lista: lista };
}

function gerClassificarLinhaBox6_(linha, projetoIdOpt, govCfgOpt) {
  const nomeNorm = gerNormalizar_(linha && linha.name).replace(/\s+/g, ' ').trim();
  const metaNorm = gerNormalizar_(linha && (linha.goal !== undefined ? linha.goal : linha.meta_atual)).replace(/\s+/g, ' ').trim();
  const baseNorm = gerNormalizar_(linha && linha.base).replace(/\s+/g, ' ').trim();
  const definicao = [nomeNorm, metaNorm, baseNorm].join(' ');
  const nomeSemLimiar = nomeNorm.replace(/(?:[><=≥≤]+|\bacima de\b|\babaixo de\b|\bate\b|\bentre\b)\s*(?:r\s*\$|us\s*\$|[$€£])\s*[\d.,]+\s*[kmb]?\b/gi, ' ');
  const moedaRe = /r\s*\$|us\s*\$|[$€£]|\b(brl|usd|eur|reais)\b/i;
  const temMoedaMetaBase = moedaRe.test(metaNorm) || moedaRe.test(baseNorm);
  const temMoedaValores = [linha && linha.values, linha && linha.sourceValues].some(mapa => mapa && Object.keys(mapa).some(k => {
    const c = mapa[k];
    const v = String(c && typeof c === 'object' ? c.value : c || '').trim();
    return v.length > 0 && v.length <= 60 && moedaRe.test(gerNormalizar_(v));
  }));
  const temPctMetaBase = /%/.test(metaNorm) || /%/.test(baseNorm);
  const temPctValores = [linha && linha.values, linha && linha.sourceValues].some(mapa => mapa && Object.keys(mapa).some(k => {
    const c = mapa[k];
    const v = String(c && typeof c === 'object' ? c.value : c || '').trim();
    return v.length > 0 && v.length <= 40 && /%/.test(v);
  }));
  const comecaComPct = /^%\s|^percentual\b/.test(nomeNorm);
  const procOperacional = comecaComPct || /\b(rotina de gestao|cronograma fisico|capacidade de liberacao|tempo efetivo|projetos encerrados com|servicos que a companhia contrata)\b/.test(nomeNorm);
  const unidadeExplicita = linha && linha.unidade ? String(linha.unidade).toUpperCase() : '';
  const unidade = unidadeExplicita || ((temMoedaMetaBase || temMoedaValores || /\(\s*r\s*\$\s*\)/.test(nomeSemLimiar)) ? 'MOEDA' : (comecaComPct || temPctMetaBase || temPctValores || /%/.test(nomeSemLimiar)) ? 'PERCENTUAL' : 'OPERACIONAL');
  const matchTermo = definicao.match(GER_FINANCEIRO_);
  const termoDetectado = matchTermo ? String(matchTermo[0]).trim() : '';

  const metaGov = govCfgOpt && govCfgOpt.metadadosBox6Map && projetoIdOpt && linha && linha.id
    ? govCfgOpt.metadadosBox6Map[String(projetoIdOpt) + '||' + String(linha.id)]
    : null;
  const natAutoMeta = String((metaGov && metaGov.natureza_auto) || '').toUpperCase();
  const incMeta = metaGov ? metaGov.incluir_consolidado : null;
  const temOverrideInclusao = Boolean(metaGov && (
    metaGov.natureza_override ||
    (incMeta !== null && incMeta !== undefined && (
      (natAutoMeta === 'FINANCEIRO' && incMeta === true) ||
      (natAutoMeta !== 'FINANCEIRO' && incMeta === false)
    ))
  ));
  if (temOverrideInclusao) {
    const natOv = metaGov.natureza_override || (incMeta === false ? 'FINANCEIRO' : (natAutoMeta || 'OPERACIONAL'));
    const incOv = incMeta !== null && incMeta !== undefined ? !!incMeta : natOv !== 'FINANCEIRO';
    return {
      natureza: natOv,
      unidade: unidade,
      incluirConsolidado: incOv,
      financeiro: !incOv,
      motivoBloqueio: incOv ? '' : 'OVERRIDE_GESTAO',
      termoDetectado: termoDetectado,
      motivoExclusao: incOv ? '' : (metaGov.observacao || 'Classificação definida na Governança (GovMetadadosBox6)'),
      revisaoSugerida: false,
      motivoRevisao: ''
    };
  }

  if (linha && (linha.incluirConsolidado !== undefined || linha.natureza)) {
    const nat = String(linha.natureza || (linha.incluirConsolidado === false ? 'FINANCEIRO' : 'OPERACIONAL')).toUpperCase();
    const inc = linha.incluirConsolidado !== undefined ? !!linha.incluirConsolidado : nat !== 'FINANCEIRO';
    return {
      natureza: nat,
      unidade: unidade,
      incluirConsolidado: inc,
      financeiro: !inc,
      motivoBloqueio: inc ? '' : (unidade === 'MOEDA' ? 'UNIDADE_MONETARIA' : 'OVERRIDE_GESTAO'),
      termoDetectado: termoDetectado,
      motivoExclusao: inc ? '' : (linha.motivoExclusao || 'Metadado explícito de classificação financeira'),
      revisaoSugerida: false,
      motivoRevisao: ''
    };
  }

  const finPorUnidade = unidade === 'MOEDA';
  const finPorTitulo = !procOperacional && (
    /^(?:despesas?|custos?|custeio|receitas?|faturamento|orcamento|investimentos?|capex|opex|saving|savings|lucr[oa]s?|rentabilidade|roi|ebitda|vpl|tir|otimizacao de capex|reducao d[eo]s? custos?|reducao de multas)\b/.test(nomeSemLimiar) ||
    (/\b(economia|retorno|beneficio)\b/.test(nomeSemLimiar) && /\b(economic[oa]|financeir[oa]|monetari[oa])\b/.test(nomeSemLimiar))
  );
  const financeiro = finPorUnidade || finPorTitulo;
  return {
    natureza: financeiro ? 'FINANCEIRO' : 'OPERACIONAL',
    unidade: unidade,
    incluirConsolidado: true,
    financeiro: financeiro,
    motivoBloqueio: '',
    termoDetectado: termoDetectado,
    motivoExclusao: '',
    revisaoSugerida: false,
    motivoRevisao: ''
  };
}
function gerLinhaFinanceira_(linha) {
  return !gerClassificarLinhaBox6_(linha).incluirConsolidado;
}
function gerContagemVazia_() {
  return { previstos: 0, registrados: 0, avaliados: 0, good: 0, warn: 0, bad: 0, neutral: 0, semResultado: 0, avaliacaoSemValor: 0 };
}
function gerContarCelula_(contagem, celula) {
  contagem.previstos++;
  const preenchido = gerPreenchido_(celula.value), cor = ['good', 'warn', 'bad'].indexOf(celula.color) >= 0 ? celula.color : 'neutral';
  if (preenchido) contagem.registrados++; else contagem.semResultado++;
  if (preenchido && cor !== 'neutral') { contagem.avaliados++; contagem[cor]++; }
  else { contagem.neutral++; if (!preenchido && cor !== 'neutral') contagem.avaliacaoSemValor++; }
}
function gerFinalizarContagem_(contagem, opcoesOpt) {
  const op = opcoesOpt || {};
  contagem.semAvaliacao = contagem.previstos - contagem.avaliados;
  contagem.cobertura = gerTaxa_(contagem.registrados, contagem.previstos);
  contagem.atingimentoAvaliados = gerTaxa_(contagem.good, contagem.avaliados);
  if (op.tipo === 'kpi' && op.modo === 'ENCERRADO') {
    contagem.denominadorModo = 'PREVISTOS_ENCERRADO';
    contagem.atingimento = gerTaxa_(contagem.good, contagem.previstos);
    contagem.atingimentoEfetivo = contagem.atingimento;
  } else if (op.tipo === 'kpi' && op.modo === 'FUTURO') {
    contagem.denominadorModo = 'FUTURO';
    contagem.atingimento = null;
    contagem.atingimentoEfetivo = null;
  } else {
    contagem.denominadorModo = op.tipo === 'kpi' ? 'AVALIADOS_EM_CURSO' : 'AVALIADOS';
    contagem.atingimento = contagem.atingimentoAvaliados;
    contagem.atingimentoEfetivo = contagem.atingimento;
  }
  return contagem;
}
function gerPesoCompetenciaBox6_(mes, ateMesAtual, passoOpt) {
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && typeof A3MotorGovernanca.computeBox6CompetenciaWeight === 'function') {
    return A3MotorGovernanca.computeBox6CompetenciaWeight(mes, ateMesAtual, passoOpt);
  }
  if (String(ateMesAtual) !== 'SIM') return 1;
  const passo = Number.isFinite(Number(passoOpt)) ? Math.max(0, Number(passoOpt)) : 1;
  const m = String(mes || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return 1;
  return 1 + Math.max(0, (Number(m[1]) - 2026) * 12 + (Number(m[2]) - 6)) * passo;
}
function gerResumoBox6_(quadro, competencia, projetoIdOpt, govCfgOpt, jaAvaliado, hojeOpt) {
  const referencia = hojeOpt || hoje_();
  const mesAtual = referencia.slice(0, 7);
  const passoPeso = Number((govCfgOpt && govCfgOpt.paramMap && govCfgOpt.paramMap.B6_PESO_PROGRESSIVO_PASSO) ?? 1);
  if (quadro && !jaAvaliado) quadro = b6FarolProject_(quadro, govCfgOpt);
  const modoComp = competencia === 'TODOS' ? 'TODOS' : (competencia < mesAtual ? 'ENCERRADO' : (competencia === mesAtual ? 'EM_CURSO' : 'FUTURO'));
  const resultado = {
    disponivel: !!quadro,
    erro: '',
    periodoAtivo: false,
    inicio: null,
    fim: null,
    foraDaJanela: 0,
    periodosForaDaJanela: [],
    kpi: gerContagemVazia_(),
    preditiva: gerContagemVazia_(),
    linhas: [],
    linhasExcluidas: [],
    revisaoSugerida: [],
    historico: {},
    excluidos: 0
  };
  if (!quadro) {
    gerFinalizarContagem_(resultado.kpi, { tipo: 'kpi', modo: modoComp === 'TODOS' ? 'EM_CURSO' : modoComp });
    gerFinalizarContagem_(resultado.preditiva, { tipo: 'preditiva' });
    if (competencia === 'TODOS') resultado.kpi.denominadorModo = 'PONDERADO_TODOS';
    return resultado;
  }
  resultado.inicio = quadro.measurement.start;
  resultado.fim = quadro.measurement.end;
  resultado.foraDaJanela = Number(quadro.outOfWindowCount || 0);
  resultado.periodosForaDaJanela = Array.isArray(quadro.outOfWindowPeriods) ? quadro.outOfWindowPeriods.slice() : [];
  const meses = b6MonthRange_(resultado.inicio, resultado.fim);
  resultado.periodoAtivo = meses.indexOf(competencia) >= 0;
  meses.forEach(mes => { resultado.historico[mes] = { kpi: gerContagemVazia_(), preditiva: gerContagemVazia_() }; });
  quadro.groups.forEach(grupo => {
    if (['KPI', 'PREDITIVA'].indexOf(grupo.kind) < 0) return;
    grupo.rows.forEach(linha => {
      if (linha.archived) return;
      const classif = gerClassificarLinhaBox6_(linha, projetoIdOpt || quadro.id, govCfgOpt);
      if (!classif.incluirConsolidado) {
        resultado.excluidos++;
        resultado.linhasExcluidas.push({
          id: linha.id,
          tipo: grupo.kind,
          nome: gerSeguro_(linha.name),
          natureza: classif.natureza,
          unidade: classif.unidade,
          motivoBloqueio: classif.motivoBloqueio || '',
          termoDetectado: classif.termoDetectado || '',
          revisaoSugerida: !!classif.revisaoSugerida,
          criterio: classif.motivoExclusao
        });
        if (classif.revisaoSugerida) {
          resultado.revisaoSugerida.push({
            id: linha.id,
            tipo: grupo.kind,
            nome: gerSeguro_(linha.name),
            unidade: classif.unidade,
            bloqueado: true,
            motivo: classif.motivoRevisao
          });
        }
        return;
      }
      if (classif.revisaoSugerida) {
        resultado.revisaoSugerida.push({
          id: linha.id,
          tipo: grupo.kind,
          nome: gerSeguro_(linha.name),
          unidade: classif.unidade,
          bloqueado: false,
          motivo: classif.motivoRevisao
        });
      }
      const tipo = grupo.kind === 'KPI' ? 'kpi' : 'preditiva', valores = {};
      meses.forEach(mes => {
        const original = (linha.values || {})[mes] || {}, preenchido = gerPreenchido_(original.value);
        const celula = { value: preenchido ? String(original.value) : '', color: preenchido && ['good', 'warn', 'bad'].indexOf(original.color) >= 0 ? original.color : 'neutral' };
        const execucao = original.execution;
        if (grupo.kind === 'PREDITIVA' && (gerExecucaoPreditivaValida_(execucao, mes, referencia) || (execucao && execucao.done === false && String(execucao.note || '').trim()))) celula.execution = { done: execucao.done, date: execucao.date || '', note: 'Execução registrada' };
        if (original.evaluation) celula.evaluation = original.evaluation;
        if (original.manualColor) celula.manualColor = original.manualColor;
        if (original.sustained === true) celula.sustained = true;
        if (original.sustainedInherited) {
          celula.sustainedInherited = true;
          if (original.sustainedFrom) celula.sustainedFrom = original.sustainedFrom;
        }
        valores[mes] = celula;
        gerContarCelula_(resultado.historico[mes][tipo], original);
        if (mes === competencia) gerContarCelula_(resultado[tipo], original);
      });
      resultado.linhas.push({
        id: linha.id,
        tipo: grupo.kind,
        nome: gerSeguro_(linha.name),
        objetivo: gerSeguro_(linha.goal),
        baseline: gerSeguro_(linha.base),
        status: gerSeguro_(linha.status),
        natureza: classif.natureza,
        unidade: classif.unidade,
        incluirConsolidado: true,
        revisaoSugerida: classif.revisaoSugerida,
        motivoRevisao: classif.motivoRevisao,
        valores: valores
      });
    });
  });
  Object.keys(resultado.historico).forEach(mes => {
    const modoMes = mes < mesAtual ? 'ENCERRADO' : (mes === mesAtual ? 'EM_CURSO' : 'FUTURO');
    gerFinalizarContagem_(resultado.historico[mes].kpi, { tipo: 'kpi', modo: modoMes });
    gerFinalizarContagem_(resultado.historico[mes].preditiva, { tipo: 'preditiva' });
  });
  gerFinalizarContagem_(resultado.kpi, { tipo: 'kpi', modo: modoComp === 'TODOS' ? 'EM_CURSO' : modoComp });
  gerFinalizarContagem_(resultado.preditiva, { tipo: 'preditiva' });
  return competencia === 'TODOS' ? gerConsolidarBox6_(resultado, referencia, passoPeso) : resultado;
}

/** Projetor compartilhado de linhas analíticas (garante paridade exata Delta = 0 com GovernancaBackend.js). */
function gerProjetarBox5Analitico_(projetoId, projetoCodigo, acoesAtivas, invalidIdSet, aderenciaMap, dataRef, lim1, lim2) {
  const seenIds = new Set();
  return (acoesAtivas || []).map(a => {
    const aid = String(a && a.acao_id != null ? a.acao_id : '').trim();
    const dup = Boolean(aid && seenIds.has(aid));
    if (aid) seenIds.add(aid);
    let st = String((a && a.status) || '');
    let stOk = true;
    try { st = statusNormalizado_(a && a.status); } catch (_) { stOk = false; }
    const isDesc = st === 'Descartada';
    const isInv = dup || !stOk || (invalidIdSet.has(aid) && (isDesc || !aderenciaMap[aid]));
    const elegExec = !isInv && !isDesc;
    const aNorm = (a && st !== String(a.status || '')) ? Object.assign({}, a, { status: st }) : a;
    const pctMed = elegExec ? gerPercentualFisico_(aNorm) : null;
    const elegAv = elegExec && st !== 'A confirmar' && pctMed !== null;
    const venc = elegExec ? acaoAtrasada_(aNorm, dataRef) : false;
    const pAt = prazoLimite_(a.precisao_prazo_atual, a.prazo_atual_valor) || '';
    const pOr = prazoLimite_(a.precisao_prazo_original, a.prazo_original_valor) || '';
    const dAtr = venc && pAt ? Math.max(0, gerDiasCalendario_(pAt, dataRef)) : 0;
    const fAg = (venc && dAtr >= 1)
      ? (dAtr <= lim1 ? ('0-' + lim1) : dAtr <= lim2 ? ((lim1 + 1) + '-' + lim2) : ((lim2 + 1) + '+'))
      : '';
    const adIt = aderenciaMap[a.acao_id];
    const clAd = isInv ? 'INVALIDA' : isDesc ? 'DESCARTADA' : (adIt ? adIt.classificacao : 'SEM_PRAZO_ORIGINAL');
    const avOr = elegExec && ['NO_PRAZO', 'CONCLUIDA_FORA', 'ABERTA_VENCIDA'].includes(clAd);
    const temPrazo = elegExec && Boolean(pAt);
    return {
      projeto_id: projetoId,
      projeto_codigo: projetoCodigo,
      acao_id: a.acao_id,
      codigo_original: gerSeguro_(a.codigo_original || ''),
      titulo: gerSeguro_(a.titulo || ''),
      status: st,
      ativo: 'SIM',
      invalida: isInv ? 'SIM' : 'NAO',
      elegivel_execucao: elegExec ? 'SIM' : 'NAO',
      elegivel_avanco: elegAv ? 'SIM' : 'NAO',
      percentual_efetivo: elegAv ? pctMed : '',
      vencida_atual: venc ? 'SIM' : 'NAO',
      dias_atraso: dAtr,
      faixa_aging: fAg,
      prazo_original: pOr,
      prazo_atual: pAt,
      data_conclusao: adIt && adIt.conclusao ? adIt.conclusao : '',
      classificacao_aderencia: clAd,
      avaliavel_prazo_original: avOr ? 'SIM' : 'NAO',
      tem_prazo_atual: temPrazo ? 'SIM' : 'NAO'
    };
  });
}

function gerProjetarBox6Analitico_(projetoId, projetoCodigo, quadroAvaliado, govCfg, mesAtual, liberarFin) {
  const rows = [];
  if (!quadroAvaliado) return rows;
  const passoPeso = Number((govCfg && govCfg.paramMap && govCfg.paramMap.B6_PESO_PROGRESSIVO_PASSO) ?? 1);
  const mesesQ = b6MonthRange_(quadroAvaliado.measurement.start, quadroAvaliado.measurement.end);
  (quadroAvaliado.groups || []).forEach(g => {
    if (['KPI', 'PREDITIVA'].indexOf(g.kind) < 0) return;
    (g.rows || []).forEach(linha => {
      if (linha.archived) return;
      const cl = gerClassificarLinhaBox6_(linha, projetoId, govCfg);
      const elegCons = cl.incluirConsolidado ? 'SIM' : 'NAO';
      mesesQ.forEach(mes => {
        const cell = (linha.values || {})[mes] || {};
        const pr = gerPreenchido_(cell.value);
        const cor = pr && ['good', 'warn', 'bad'].includes(cell.color) ? cell.color : 'neutral';
        const av = pr && cor !== 'neutral';
        const evalSrc = (cell.evaluation && cell.evaluation.source) || '';
        const modoAval = !av ? 'NEUTRO' : evalSrc.startsWith('MANUAL') ? 'MANUAL' : 'AUTO';
        const valorExib = !pr ? '' : (liberarFin ? String(cell.value) : gerSeguro_(cell.value));
        const ateMesAtual = mes <= mesAtual ? 'SIM' : 'NAO';
        const mesEncerrado = mes < mesAtual ? 'SIM' : 'NAO';
        const elegivelMeta = (elegCons === 'SIM' && ateMesAtual === 'SIM' && (mesEncerrado === 'SIM' || av)) ? 'SIM' : 'NAO';
        const pesoComp = gerPesoCompetenciaBox6_(mes, ateMesAtual, passoPeso);
        const pesoElegMeta = elegivelMeta === 'SIM' ? pesoComp : 0;
        const pesoNaMeta = (elegCons === 'SIM' && ateMesAtual === 'SIM' && av && cor === 'good') ? pesoComp : 0;
        const pesoAtencao = (elegCons === 'SIM' && ateMesAtual === 'SIM' && av && cor === 'warn') ? pesoComp : 0;
        rows.push({
          projeto_id: projetoId,
          projeto_codigo: projetoCodigo,
          indicador_id: linha.id,
          tipo: g.kind,
          indicador_nome: gerSeguro_(linha.name || ''),
          natureza: cl.natureza,
          unidade: cl.unidade,
          elegivel_consolidado: elegCons,
          competencia: mes,
          ate_mes_atual: ateMesAtual,
          previsto: 'SIM',
          registrado: pr ? 'SIM' : 'NAO',
          avaliado: av ? 'SIM' : 'NAO',
          farol: cor,
          modo_avaliacao: modoAval,
          valor_exibicao: valorExib,
          mes_encerrado: mesEncerrado,
          elegivel_meta: elegivelMeta,
          peso_competencia: pesoComp,
          peso_elegivel_meta: pesoElegMeta,
          peso_na_meta: pesoNaMeta,
          peso_atencao: pesoAtencao
        });
      });
    });
  });
  return rows;
}

function gerAlertas_(projeto, periodoEncerrado, paramMapOpt) {
  const lista = [], a = projeto.acoes, b = projeto.box6;
  const limDesc = Number((paramMapOpt && paramMapOpt.B5_DESCARTADAS_ALERTA_PCT) ?? 20);
  if (a.invalidas) lista.push({ tipo: 'QUALIDADE', nivel: 'bad', texto: a.invalidas + ' ação(ões) com dados inválidos (totais incompletos)' });
  if (a.planoVazio) {
    lista.push({
      tipo: 'PLANO_VAZIO',
      nivel: 'bad',
      trava: true,
      texto: a.descartadas > 0
        ? ('Plano sem ações válidas (' + a.descartadas + ' ação(ões) descartada(s) — escopo 100% inativo)')
        : 'Plano de ação vazio (0 ações válidas cadastradas no Box 5)'
    });
  } else if (a.excessoDescartadas) {
    lista.push({
      tipo: 'EXCESSO_DESCARTADAS',
      nivel: 'warn',
      texto: 'Excesso de ações descartadas: ' + a.descartadas + ' de ' + (a.validas + a.descartadas) + ' (' + a.descartadasPct + '% > ' + limDesc + '%)'
    });
  }
  if (a.vencidas) lista.push({ tipo: 'ATRASO', nivel: 'bad', texto: a.vencidas + ' ação(ões) vencida(s)' });
  if (b.kpi.bad) lista.push({ tipo: 'RESULTADO', nivel: 'bad', texto: b.kpi.bad + ' KPI(s) fora da meta' });
  if (b.kpi.warn) lista.push({ tipo: 'RESULTADO', nivel: 'warn', texto: b.kpi.warn + ' KPI(s) próximos da meta' });
  if (b.preditiva.bad) lista.push({ tipo: 'PREDITIVA', nivel: 'bad', texto: b.preditiva.bad + ' medida(s) preditiva(s) fora da meta' });
  if (b.preditiva.warn) lista.push({ tipo: 'PREDITIVA', nivel: 'warn', texto: b.preditiva.warn + ' medida(s) preditiva(s) próximas da meta' });
  if (b.erro) lista.push({ tipo: 'QUALIDADE', nivel: 'warn', texto: 'Quadro do Box 6 indisponível para consolidação' });
  else if (!b.disponivel) lista.push({ tipo: 'QUALIDADE', nivel: 'neutral', texto: 'Box 6 ainda sem quadro' });
  else if (periodoEncerrado && b.periodoAtivo && b.kpi.semResultado) lista.push({ tipo: 'MEDICAO', nivel: 'bad', texto: b.kpi.semResultado + ' resultado(s) de KPI pendente(s) em período encerrado' });
  if (periodoEncerrado && b.periodoAtivo && b.kpi.registrados > b.kpi.avaliados) lista.push({ tipo: 'AVALIACAO', nivel: 'neutral', texto: (b.kpi.registrados - b.kpi.avaliados) + ' KPI(s) registrado(s) sem avaliação' });
  if (a.aConfirmar) lista.push({ tipo: 'OMISSAO_STATUS', nivel: 'warn', texto: a.aConfirmar + ' ação(ões) em "A confirmar" (computadas como 0% no avanço)' });
  if (a.semPrazo) lista.push({ tipo: 'PRAZO', nivel: a.semPrazoAbertas ? 'warn' : 'neutral', texto: a.semPrazo + ' ação(ões) fora da equação de vencidas sem prazo definido' });
  return lista;
}

function gerCalcularMediaPorProjeto_(projetos) {
  const soma = { conclusao: 0, avancoMedio: 0, taxaVencidas: 0, aderenciaOriginal: 0, atingimentoKpi: 0, indiceSaude: 0 };
  const cont = { conclusao: 0, avancoMedio: 0, taxaVencidas: 0, aderenciaOriginal: 0, atingimentoKpi: 0, indiceSaude: 0 };
  (projetos || []).forEach(p => {
    const ind = p.indicadoresGovernanca || {};
    const c = ind.conclusao_plano !== undefined ? ind.conclusao_plano : (p.acoes && p.acoes.conclusao);
    const av = ind.avanco_medio !== undefined ? ind.avanco_medio : (p.acoes && p.acoes.avancoMedio);
    const tv = ind.taxa_vencidas !== undefined ? ind.taxa_vencidas : (p.acoes && p.acoes.taxaVencidas);
    const ad = ind.aderencia_prazo_original !== undefined ? ind.aderencia_prazo_original : (p.aderenciaOriginal && p.aderenciaOriginal.percentual);
    const ak = ind.atingimento_kpi !== undefined ? ind.atingimento_kpi : (p.box6 && p.box6.kpi && p.box6.kpi.atingimento);
    const hs = ind.indice_saude !== undefined ? ind.indice_saude : null;
    if (c !== null && c !== undefined && Number.isFinite(Number(c))) { soma.conclusao += Number(c); cont.conclusao++; }
    if (av !== null && av !== undefined && Number.isFinite(Number(av))) { soma.avancoMedio += Number(av); cont.avancoMedio++; }
    if (tv !== null && tv !== undefined && Number.isFinite(Number(tv))) { soma.taxaVencidas += Number(tv); cont.taxaVencidas++; }
    if (ad !== null && ad !== undefined && Number.isFinite(Number(ad))) { soma.aderenciaOriginal += Number(ad); cont.aderenciaOriginal++; }
    if (ak !== null && ak !== undefined && Number.isFinite(Number(ak))) { soma.atingimentoKpi += Number(ak); cont.atingimentoKpi++; }
    if (hs !== null && hs !== undefined && Number.isFinite(Number(hs))) { soma.indiceSaude += Number(hs); cont.indiceSaude++; }
  });
  return {
    conclusao: cont.conclusao ? gerArred_(soma.conclusao / cont.conclusao, 1) : null,
    avancoMedio: cont.avancoMedio ? gerArred_(soma.avancoMedio / cont.avancoMedio, 1) : null,
    taxaVencidas: cont.taxaVencidas ? gerArred_(soma.taxaVencidas / cont.taxaVencidas, 1) : null,
    aderenciaOriginal: cont.aderenciaOriginal ? gerArred_(soma.aderenciaOriginal / cont.aderenciaOriginal, 1) : null,
    atingimentoKpi: cont.atingimentoKpi ? gerArred_(soma.atingimentoKpi / cont.atingimentoKpi, 1) : null,
    indiceSaude: cont.indiceSaude ? gerArred_(soma.indiceSaude / cont.indiceSaude, 0) : null,
    projetosTotal: (projetos || []).length,
    projetosComPlano: cont.conclusao,
    projetosComPrazo: cont.taxaVencidas,
    projetosComAderencia: cont.aderenciaOriginal,
    projetosComKpi: cont.atingimentoKpi,
    projetosComSaude: cont.indiceSaude
  };
}

function getDashboardGerencial(competencia) {
  return resposta_(() => {
    const tabelas = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes', 'Historico']);
    const usuario = autenticar_(tabelas.Usuarios);
    if (usuario.perfil !== 'GESTAO') falhar_('ACESSO_NEGADO', 'O dashboard gerencial está disponível apenas para a gestão.');
    const hoje = hoje_(), mesAtual = hoje.slice(0, 7);
    let govCfg = null;
    if (typeof govCarregarConfigAtiva_ === 'function') {
      try { govCfg = govCarregarConfigAtiva_(false, { leve: true }); } catch (eGov) { console.warn('Fallback governança em getDashboardGerencial: ' + eGov.message); }
    }
    const validGov = govCfg ? govCfg.validacao : A3MotorGovernanca.validateGovernanceConfig({});
    const paramMap = validGov.paramMap;
    const limAging1 = Number(paramMap.AGING_LIMITE_1 ?? 30);
    const limAging2 = Number(paramMap.AGING_LIMITE_2 ?? 60);
    const liberarFin = !!paramMap.FIN_LIBERAR_CAIXAS;

    competencia = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);
    const periodoEncerrado = competencia === 'TODOS' || competencia < mesAtual;
    const modoSnapshotBox5 = competencia !== 'TODOS' && competencia < mesAtual;
    const dataRefBox5 = modoSnapshotBox5 ? (prazoLimite_('MES', competencia) || hoje) : hoje;

    const historicoAcoes = tabelas.Historico;
    const conclusoes = modoSnapshotBox5
      ? gerDatasConclusao_(historicoAcoes, hoje, dataRefBox5)
      : gerDatasConclusao_(historicoAcoes, hoje);
    const avancoHistorico = gerIndiceAvanco_(historicoAcoes, hoje);

    const pronto = typeof b6Ler_ === 'function' && typeof b6Dto_ === 'function' && ctxGetProp_('B6_SCHEMA_VERSION') === '1';
    const dadosBox6 = pronto ? b6Ler_(['Box6Quadros', 'Box6Historico']) : { Box6Quadros: [], Box6Historico: [] };
    const quadros = Object.create(null), ultimaMedicao = Object.create(null), ids = Object.create(null), meses = new Set(competencia === 'TODOS' ? [] : [competencia]);
    dadosBox6.Box6Quadros.forEach(registro => {
      if (quadros[registro.projeto_id]) falhar_('BASE_INVALIDA', 'Há quadros duplicados do Box 6.');
      quadros[registro.projeto_id] = registro;
    });
    const b6HistPorProjeto = Object.create(null);
    dadosBox6.Box6Historico.forEach(evento => {
      if (evento.projeto_id) {
        (b6HistPorProjeto[evento.projeto_id] || (b6HistPorProjeto[evento.projeto_id] = [])).push(evento);
      }
      if (evento.tipo === 'CELL' && (!ultimaMedicao[evento.projeto_id] || String(evento.data_hora) > ultimaMedicao[evento.projeto_id])) {
        ultimaMedicao[evento.projeto_id] = String(evento.data_hora);
      }
    });

    const histPorProjeto = Object.create(null);
    historicoAcoes.forEach(ev => {
      if (ev && ev.projeto_id) {
        (histPorProjeto[ev.projeto_id] || (histPorProjeto[ev.projeto_id] = [])).push(ev);
      }
    });

    const todasAcoesPorProjeto = Object.create(null);
    tabelas.Acoes.forEach(a => {
      (todasAcoesPorProjeto[a.projeto_id] || (todasAcoesPorProjeto[a.projeto_id] = [])).push(a);
    });

    const avisosIntegridade = [];
    const projetos = tabelas.Projetos.filter(p => !(typeof ehProjetoTreino_ === 'function' && ehProjetoTreino_(p.projeto_id)) && permissao_(usuario, p.projeto_id, tabelas.Acessos)).map(p => {
      if (ids[p.projeto_id]) falhar_('BASE_INVALIDA', 'Há projetos duplicados na base.');
      ids[p.projeto_id] = true;
      const todasProj = todasAcoesPorProjeto[p.projeto_id] || [];
      const ativasProj = (modoSnapshotBox5 && typeof gerReconstruirAcoesNaData_ === 'function')
        ? gerReconstruirAcoesNaData_(todasProj, histPorProjeto[p.projeto_id] || [], conclusoes, dataRefBox5, hoje)
        : todasProj.filter(acaoAtiva_);

      const idsAtivasSnapshot = new Set(ativasProj.map(a => a.acao_id));
      const exclusoesProj = [];
      todasProj.forEach(a => {
        if (!idsAtivasSnapshot.has(a.acao_id)) {
          exclusoesProj.push({
            id: a.acao_id,
            titulo: gerSeguro_(a.titulo),
            motivo: modoSnapshotBox5
              ? ('Inativa ou ainda não criada no fechamento de ' + competencia)
              : 'Removida do plano; histórico preservado'
          });
        }
      });
      ativasProj.forEach(a => {
        if (a.status === 'Descartada') {
          exclusoesProj.push({
            id: a.acao_id,
            titulo: gerSeguro_(a.titulo),
            motivo: 'Descartada; fora dos denominadores de execução'
          });
        }
      });

      const loteAcoes = acoesPublicasComIsolamento_(ativasProj, dataRefBox5);
      const resumo = gerResumoAcoes_(loteAcoes.validas, dataRefBox5, paramMap);
      const aderencia = gerAderenciaPrazoOriginal_(loteAcoes.validas, conclusoes, dataRefBox5);
      resumo.resumo.invalidas = loteAcoes.invalidas.length;
      resumo.resumo.totaisIncompletos = loteAcoes.invalidas.length > 0;
      let box6, qAval = null;
      try {
        const quadroDto = quadros[p.projeto_id] ? b6Dto_(quadros[p.projeto_id]) : null;
        qAval = quadroDto ? b6FarolProject_(quadroDto, govCfg) : null;
        box6 = gerResumoBox6_(qAval, competencia, p.projeto_id, govCfg, true, hoje);
      }
      catch (_) {
        qAval = null;
        box6 = gerResumoBox6_(null, competencia, p.projeto_id, govCfg, true, hoje);
        box6.erro = 'Quadro inválido ou calendário indisponível.';
      }
      Object.keys(box6.historico).forEach(mes => meses.add(mes));
      const inconsistencia = !!(loteAcoes.invalidas.length || box6.erro);
      if (inconsistencia) {
        avisosIntegridade.push({
          projeto_id: p.projeto_id,
          codigo: gerSeguro_(p.fonte_codigo || p.projeto_id),
          acoesInvalidas: loteAcoes.invalidas.length,
          box6Erro: box6.erro || ''
        });
      }

      const invalidIdSet = new Set((loteAcoes.invalidas || []).map(x => String(x.acao_id || x.id || '').trim()).filter(Boolean));
      const aderenciaMap = Object.create(null);
      (aderencia.itens || []).forEach(it => { aderenciaMap[it.id] = it; });
      const pCodigo = gerSeguro_(p.fonte_codigo || p.projeto_id);
      const b5LinhasProj = gerProjetarBox5Analitico_(p.projeto_id, pCodigo, ativasProj, invalidIdSet, aderenciaMap, dataRefBox5, limAging1, limAging2);
      const b6LinhasProj = (!box6.erro && qAval) ? gerProjetarBox6Analitico_(p.projeto_id, pCodigo, qAval, govCfg, mesAtual, liberarFin) : [];

      const varsGov = A3MotorGovernanca.evaluateVariablesForScope(b5LinhasProj, b6LinhasProj, validGov.variables, competencia, hoje, { paramMap: paramMap });
      const indsGov = A3MotorGovernanca.evaluateIndicatorsForScope(varsGov, validGov.orderedFormulas, paramMap, { competencia: competencia, hoje: hoje });

      resumo.resumo.conclusao = indsGov.conclusao_plano !== undefined ? indsGov.conclusao_plano : resumo.resumo.conclusao;
      resumo.resumo.avancoMedio = indsGov.avanco_medio !== undefined ? indsGov.avanco_medio : resumo.resumo.avancoMedio;
      resumo.resumo.taxaVencidas = indsGov.taxa_vencidas !== undefined ? indsGov.taxa_vencidas : resumo.resumo.taxaVencidas;
      aderencia.percentual = indsGov.aderencia_prazo_original !== undefined ? indsGov.aderencia_prazo_original : aderencia.percentual;
      if (aderencia.resumo) aderencia.resumo.percentual = aderencia.percentual;
      box6.kpi.atingimento = indsGov.atingimento_kpi !== undefined ? indsGov.atingimento_kpi : box6.kpi.atingimento;
      box6.kpi.atingimentoEfetivo = box6.kpi.atingimento;
      box6.kpi.cobertura = indsGov.cobertura_box6 !== undefined ? indsGov.cobertura_box6 : box6.kpi.cobertura;
      box6.preditiva.atingimento = indsGov.atingimento_preditiva !== undefined ? indsGov.atingimento_preditiva : box6.preditiva.atingimento;

      let liderEmail = '';
      try { liderEmail = emailNormalizado_(String(p.lider_email || '')); } catch (_) {}

      const projeto = {
        id: p.projeto_id,
        codigo: pCodigo,
        numero: p.numero,
        nome: gerSeguro_(p.nome),
        lider: gerSeguro_(p.lider_nome || 'Líder não informado'),
        liderEmail: liderEmail,
        situacao: p.situacao_ciclo || 'A confirmar',
        liderVinculado: !!p.lider_email,
        modoSnapshotBox5: modoSnapshotBox5,
        dataReferenciaBox5: dataRefBox5,
        acoes: resumo.resumo,
        listaAcoes: resumo.lista,
        acoesInvalidas: loteAcoes.invalidas,
        inconsistencia: inconsistencia,
        totaisIncompletos: inconsistencia,
        box6: box6,
        ultimaMedicao: ultimaMedicao[p.projeto_id] || null,
        variaveisGovernanca: varsGov,
        indicadoresGovernanca: indsGov
      };
      projeto.alertas = gerAlertas_(projeto, periodoEncerrado, paramMap);
      projeto.exclusoesAcoes = exclusoesProj;
      projeto.aderenciaOriginal = aderencia;
      projeto.aging = gerAgingAcoes_(loteAcoes.validas, dataRefBox5, { limite1: limAging1, limite2: limAging2 });
      projeto.curvaAcoes = gerCurvaSAcoes_(aderencia.itens, dataRefBox5);
      projeto.curvaAvanco = gerCurvaAvancoAcoes_(loteAcoes.validas, avancoHistorico, dataRefBox5);
      projeto.tendenciaBox5 = gerTendenciaBox5_(loteAcoes.validas, avancoHistorico, dataRefBox5);
      projeto.rankingLider = gerRankingProjeto_(projeto, competencia, hoje, {
        historico: histPorProjeto[p.projeto_id] || [],
        box6Historico: b6HistPorProjeto[p.projeto_id] || [],
        usuarios: tabelas.Usuarios
      });
      projeto.efetividade = A3MotorGovernanca.evaluateEfetividadeClassification(varsGov, indsGov, paramMap, {
        competencia: competencia,
        hoje: hoje,
        inconsistent: inconsistencia,
        box6Erro: !!box6.erro,
        box6Disponivel: box6.disponivel,
        periodoAtivo: box6.periodoAtivo,
        incluiMesEmCurso: !!box6.incluiMesEmCurso,
        historico: box6.historico
      });
      if (projeto.efetividade.prioritario) {
        projeto.alertas.push({ tipo: 'EFETIVIDADE', nivel: projeto.efetividade.classificacao, texto: 'Alta execução (' + projeto.efetividade.execucao + '%) com ' + projeto.efetividade.atingimento + '% dos KPIs na meta.' });
      }
      if (projeto.efetividade.sinalProvisorio) {
        projeto.alertas.push({ tipo: 'EFETIVIDADE_PARCIAL', nivel: 'warn', texto: 'Sinal provisório de alta execução com resultado insuficiente; conferir cobertura e competência.' });
      }
      if (projeto.efetividade.baixaTracao) {
        projeto.alertas.push({ tipo: 'BAIXA_TRACAO', nivel: 'bad', texto: 'Baixa tração / sem resultado: execução em ' + (projeto.efetividade.execucao ?? 0) + '% e resultado em ' + (projeto.efetividade.atingimento ?? 0) + '%.' });
      }
      return projeto;
    });
    projetos.sort((a, b) => Number(a.numero || 9999) - Number(b.numero || 9999) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const mediaPorProjeto = gerCalcularMediaPorProjeto_(projetos);
    const governancaResumo = govCfg ? {
      versaoAtivaId: govCfg.versaoAtivaId,
      hashAtual: govCfg.hashAtual,
      ultimaSincronizacao: govCfg.ultimaSincronizacao,
      spreadsheetId: govCfg.spreadsheetId,
      spreadsheetUrl: govCfg.spreadsheetUrl,
      conciliacaoUrl: govCfg.conciliacaoUrl,
      formulasSheetUrl: govCfg.formulasSheetUrl,
      errosPlanilha: govCfg.errosPlanilha,
      config: {
        variaveis: validGov.variables.map(v => ({ codigo: v.codigo, nome: v.nome, fonte: v.fonte, agregacao: v.agregacao, coluna_soma: v.coluna_soma, filtros: v.filtros, aplicar_competencia: v.aplicar_competencia, ativo: v.ativo, descricao: v.descricao })),
        formulas: validGov.orderedFormulas.map(f => ({ codigo: f.codigo, nome: f.nome, categoria: f.categoria, unidade: f.unidade, casas_decimais: f.casas_decimais, direcao: f.direcao, formula: f.formula, ativo: f.ativo, descricao: f.descricao })),
        parametros: govCfg.rawParametros
      }
    } : null;
    return {
      versao: GER_VERSAO_,
      criteriosConfianca: {
        coberturaMinima: Number(paramMap.HS_COBERTURA_MIN ?? GER_EFETIVIDADE_CRITERIOS_.coberturaMinima),
        saudeSaudavel: Number(paramMap.HS_SAUDAVEL ?? 75),
        saudeAtencao: Number(paramMap.HS_ATENCAO ?? 52),
        tetoSemBox6: Number(paramMap.HS_TETO_SEM_BOX6 ?? 60),
        pesoAmareloSaude: Number(paramMap.B6_PESO_AMARELO_SAUDE ?? 0.5),
        baixaTracaoExecMax: Number(paramMap.EFET_BAIXA_TRACAO_EXEC_MAX ?? 30),
        descartadasAlertaPct: Number(paramMap.B5_DESCARTADAS_ALERTA_PCT ?? 20),
        agingLimite1: limAging1,
        agingLimite2: limAging2
      },
      governanca: governancaResumo,
      usuario: usuario,
      hoje: hoje,
      geradoEm: agora_(),
      competencia: competencia,
      periodo: competencia === 'TODOS' ? 'CONSOLIDADO' : periodoEncerrado ? 'ENCERRADO' : competencia === mesAtual ? 'EM_CURSO' : 'FUTURO',
      modoSnapshotBox5: modoSnapshotBox5,
      dataReferenciaBox5: dataRefBox5,
      mediaPorProjeto: mediaPorProjeto,
      box6Pronto: pronto,
      meses: Array.from(meses).sort(),
      totaisIncompletos: avisosIntegridade.length > 0,
      avisosIntegridade: avisosIntegridade,
      projetos: projetos,
      financeiro: gerFinanceiroPendente_(govCfg)
    };
  });
}

function gerCorTendenciaRecenteBox6_(linha, meses, mesAtual, passoPeso) {
  const avaliados = meses.filter(m => ['good', 'warn', 'bad'].indexOf((linha.valores[m] || {}).color) >= 0);
  if (!avaliados.length) return 'neutral';
  const ultimoMes = avaliados[avaliados.length - 1];
  const ultimaCor = (linha.valores[ultimoMes] || {}).color || 'neutral';
  let somaPeso = 0;
  let somaNota = 0;
  avaliados.forEach(m => {
    const w = gerPesoCompetenciaBox6_(m, 'SIM', passoPeso);
    const c = (linha.valores[m] || {}).color;
    const nota = c === 'good' ? 1 : (c === 'warn' ? 0.5 : 0);
    somaPeso += w;
    somaNota += w * nota;
  });
  const mediaPonderada = somaPeso > 0 ? (somaNota / somaPeso) : 0;
  if (ultimaCor === 'bad') return 'bad';
  if (ultimaCor === 'warn') return mediaPonderada < 0.4 ? 'bad' : 'warn';
  return mediaPonderada >= 0.65 ? 'good' : 'warn';
}

/** Consolida observações indicador-mês até hoje com pesos progressivos e farol de tendência recente. */
function gerConsolidarBox6_(resultado, hoje, passoOpt) {
  const mesAtual = hoje.slice(0, 7);
  const passoPeso = Number.isFinite(Number(passoOpt)) ? Math.max(0, Number(passoOpt)) : 1;
  const meses = Object.keys(resultado.historico).filter(m => m <= mesAtual).sort();
  resultado.competencias = meses;
  resultado.consolidado = true;
  resultado.incluiMesEmCurso = meses.includes(mesAtual);
  resultado.periodoAtivo = meses.length > 0;
  ['kpi', 'preditiva'].forEach(tipo => {
    const total = gerContagemVazia_();
    let pesoElegivel = 0;
    let pesoGood = 0;
    let pesoWarn = 0;
    meses.forEach(mes => {
      const hm = resultado.historico[mes][tipo];
      Object.keys(total).forEach(k => { total[k] += Number(hm[k] || 0); });
      if (tipo === 'kpi') {
        const w = gerPesoCompetenciaBox6_(mes, 'SIM', passoPeso);
        const denomMes = mes < mesAtual ? Number(hm.previstos || 0) : Number(hm.avaliados || 0);
        pesoElegivel += denomMes * w;
        pesoGood += Number(hm.good || 0) * w;
        pesoWarn += Number(hm.warn || 0) * w;
      }
    });
    gerFinalizarContagem_(total, { tipo: tipo });
    if (tipo === 'kpi') {
      total.denominadorModo = 'PONDERADO_TODOS';
      total.pesoElegivel = pesoElegivel;
      total.pesoNaMeta = pesoGood;
      total.pesoAtencao = pesoWarn;
      total.atingimento = pesoElegivel > 0 ? gerArred_((pesoGood / pesoElegivel) * 100, 1) : null;
      total.atingimentoEfetivo = total.atingimento;
    }
    resultado[tipo] = total;
  });
  resultado.linhas.forEach(linha => {
    const total = gerContagemVazia_();
    meses.forEach(mes => gerContarCelula_(total, linha.valores[mes] || {}));
    gerFinalizarContagem_(total, { tipo: linha.tipo === 'KPI' ? 'kpi' : 'preditiva' });
    const cor = gerCorTendenciaRecenteBox6_(linha, meses, mesAtual, passoPeso);
    const ultimoAval = meses.filter(m => ['good', 'warn', 'bad'].indexOf((linha.valores[m] || {}).color) >= 0).pop() || '';
    linha.valores.TODOS = {
      value: total.previstos
        ? (total.registrados + '/' + total.previstos + ' períodos com resultado · ' + total.good + '/' + total.avaliados + ' avaliados na meta' + (ultimoAval ? ' · tendência ' + ultimoAval : ''))
        : '',
      color: cor,
      consolidado: true,
      ultimoPeriodoAvaliado: ultimoAval,
      resumo: total
    };
  });
  return resultado;
}
