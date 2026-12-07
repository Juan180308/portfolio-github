/** Índice separado da saúde geral: execução sem resultado, quanto maior pior. */
const GER_EFETIVIDADE_CRITERIOS_ = Object.freeze({
  execucaoMinima: 80,
  atingimentoMinimo: 80,
  coberturaMinima: 80,
  baixaTracaoExecucaoMaxima: 30
});

function gerEfetTemPropriedade_(obj, chave) {
  return obj != null && Object.prototype.hasOwnProperty.call(obj, chave);
}

function gerEfetParseNumero_(rawVal) {
  if (rawVal === null || rawVal === undefined || typeof rawVal === 'boolean' || typeof rawVal === 'object') {
    return { valid: false, value: NaN };
  }
  if (typeof rawVal === 'number') {
    return Number.isFinite(rawVal) ? { valid: true, value: rawVal } : { valid: false, value: NaN };
  }
  const str = String(rawVal).trim().replace(',', '.');
  if (!str || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(str)) {
    return { valid: false, value: NaN };
  }
  const num = Number(str);
  return Number.isFinite(num) ? { valid: true, value: num } : { valid: false, value: NaN };
}

function gerEfetArred1_(valor) {
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && typeof A3MotorGovernanca.roundHalfAwayFromZero === 'function') {
    return A3MotorGovernanca.roundHalfAwayFromZero(valor, 1);
  }
  const abs = Math.floor(Math.abs(valor) * 10 + 0.5 + 1e-12) / 10;
  return valor < 0 ? -abs : abs;
}

function gerEfetTaxa_(numerador, denominador) {
  const den = Number(denominador || 0);
  if (!den) return null;
  return gerEfetArred1_((Number(numerador || 0) / den) * 100);
}

function gerEfetPesoCompetencia_(competenciaStr, passoOpt) {
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && typeof A3MotorGovernanca.computeBox6CompetenciaWeight === 'function') {
    return A3MotorGovernanca.computeBox6CompetenciaWeight(competenciaStr, 'SIM', passoOpt);
  }
  const pn = gerEfetParseNumero_(passoOpt);
  const passo = pn.valid ? Math.max(0, pn.value) : 1;
  const m = String(competenciaStr || '').trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return 1;
  const mesesDesdeInicio = Math.max(0, (Number(m[1]) - 2026) * 12 + (Number(m[2]) - 6));
  return 1 + mesesDesdeInicio * passo;
}

function gerEfetResolverPassoProgressivo_(opcoes, projeto) {
  const opts = opcoes || {};
  if (opts.passoPesoProgressivo !== undefined) {
    const pOpt = gerEfetParseNumero_(opts.passoPesoProgressivo);
    if (pOpt.valid) return Math.max(0, pOpt.value);
  }
  if (opts.paramMap && gerEfetTemPropriedade_(opts.paramMap, 'B6_PESO_PROGRESSIVO_PASSO')) {
    const pMapVal = gerEfetParseNumero_(opts.paramMap.B6_PESO_PROGRESSIVO_PASSO);
    if (pMapVal.valid) return Math.max(0, pMapVal.value);
  }
  const pGov = projeto && projeto.parametrosGovernanca;
  if (pGov && gerEfetTemPropriedade_(pGov, 'B6_PESO_PROGRESSIVO_PASSO')) {
    const pGovVal = gerEfetParseNumero_(pGov.B6_PESO_PROGRESSIVO_PASSO);
    if (pGovVal.valid) return Math.max(0, pGovVal.value);
  }
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && Array.isArray(A3MotorGovernanca.DEFAULT_PARAMS)) {
    const def = A3MotorGovernanca.DEFAULT_PARAMS.find(p => p && p.chave === 'B6_PESO_PROGRESSIVO_PASSO');
    if (def) {
      const pDef = gerEfetParseNumero_(def.valor);
      if (pDef.valid) return Math.max(0, pDef.value);
    }
  }
  return 1;
}

function gerEfetividadeProjeto_(projeto, competencia, hoje, criterios, opcoes) {
  const regras = Object.assign({}, GER_EFETIVIDADE_CRITERIOS_);
  if (criterios && typeof criterios === 'object') {
    Object.keys(GER_EFETIVIDADE_CRITERIOS_).forEach(k => {
      if (gerEfetTemPropriedade_(criterios, k) && criterios[k] !== undefined) {
        regras[k] = criterios[k];
      }
    });
  }
  Object.keys(GER_EFETIVIDADE_CRITERIOS_).forEach(k => {
    const pn = gerEfetParseNumero_(regras[k]);
    if (!pn.valid || pn.value < 0 || pn.value > 100) {
      if (typeof falhar_ === 'function') falhar_('CONFIGURACAO', 'Limiar de efetividade inválido.');
      throw new Error('CONFIGURACAO: Limiar de efetividade inválido.');
    }
    regras[k] = pn.value;
  });

  const proj = projeto || {};
  const opts = opcoes || {};
  const comp = String(competencia || 'TODOS');
  const mesAtual = String(hoje || '').slice(0, 7);
  const isFuture = comp !== 'TODOS' && Boolean(mesAtual && comp > mesAtual);
  const isSingleClosedMonth = comp !== 'TODOS' && Boolean(mesAtual && comp < mesAtual);

  const varsGov = proj.variaveisGovernanca || null;
  const indsGov = proj.indicadoresGovernanca || null;
  const a = proj.acoes || {};
  const hasBox6Obj = Boolean(proj.box6 && typeof proj.box6 === 'object');
  const b6 = hasBox6Obj ? proj.box6 : {};
  const k = b6.kpi || {};

  const validas = Number((gerEfetTemPropriedade_(a, 'validas') && a.validas !== undefined ? a.validas : (gerEfetTemPropriedade_(varsGov, 'Acoes_Validas') ? varsGov.Acoes_Validas : 0)) || 0);
  const concluidas = Number((gerEfetTemPropriedade_(a, 'concluidas') && a.concluidas !== undefined ? a.concluidas : (gerEfetTemPropriedade_(varsGov, 'Acoes_Concluidas') ? varsGov.Acoes_Concluidas : 0)) || 0);
  const previstos = Number((gerEfetTemPropriedade_(k, 'previstos') && k.previstos !== undefined ? k.previstos : (gerEfetTemPropriedade_(varsGov, 'KPIs_Previstos') ? varsGov.KPIs_Previstos : 0)) || 0);
  const avaliados = Number((gerEfetTemPropriedade_(k, 'avaliados') && k.avaliados !== undefined ? k.avaliados : (gerEfetTemPropriedade_(varsGov, 'KPIs_Avaliados') ? varsGov.KPIs_Avaliados : 0)) || 0);
  const good = Number((gerEfetTemPropriedade_(k, 'good') && k.good !== undefined ? k.good : (gerEfetTemPropriedade_(varsGov, 'KPIs_Na_Meta') ? varsGov.KPIs_Na_Meta : 0)) || 0);

  const incluiMesEmCurso = opts.incluiMesEmCurso !== undefined ? !!opts.incluiMesEmCurso : !!b6.incluiMesEmCurso;
  const hasExplicitPeriodoEncerrado = typeof opts.periodoEncerrado === 'boolean';

  const histObj = (b6.historico && typeof b6.historico === 'object') ? b6.historico : null;
  const hasClosedHistoryFromHist = (comp === 'TODOS' && histObj)
    ? Object.keys(histObj).some(m => gerEfetTemPropriedade_(histObj, m) && /^\d{4}-\d{2}$/.test(m) && Boolean(mesAtual && m < mesAtual) && Number((histObj[m]?.kpi ?? histObj[m])?.previstos || 0) > 0)
    : false;
  const semResEnc = gerEfetTemPropriedade_(varsGov, 'KPIs_Sem_Resultado_Encerrado') ? Number(varsGov.KPIs_Sem_Resultado_Encerrado || 0) : 0;
  const hasClosedHistory = Boolean(opts.hasClosedHistory) || semResEnc > 0 || hasClosedHistoryFromHist;

  const periodoEncerrado = hasExplicitPeriodoEncerrado
    ? opts.periodoEncerrado
    : (comp === 'TODOS' ? (!incluiMesEmCurso && previstos > 0) : isSingleClosedMonth);

  const usePrevistos = hasExplicitPeriodoEncerrado
    ? opts.periodoEncerrado
    : (isSingleClosedMonth || (comp === 'TODOS' && (!incluiMesEmCurso || (!avaliados && hasClosedHistory))));

  const hasGovWeights = Boolean(
    gerEfetTemPropriedade_(varsGov, 'Peso_KPIs_Elegiveis_Meta') && varsGov.Peso_KPIs_Elegiveis_Meta !== undefined &&
    gerEfetTemPropriedade_(varsGov, 'Peso_KPIs_Na_Meta') && varsGov.Peso_KPIs_Na_Meta !== undefined
  );
  const hasGovAting = Boolean(gerEfetTemPropriedade_(indsGov, 'atingimento_kpi') && indsGov.atingimento_kpi !== undefined);
  const hasKpiAtingEfetivo = gerEfetTemPropriedade_(k, 'atingimentoEfetivo') && k.atingimentoEfetivo !== undefined;
  let pesoElegiveis = 0;
  let pesoNaMeta = 0;

  if (isFuture) {
    pesoElegiveis = 0;
    pesoNaMeta = 0;
  } else if (hasGovWeights) {
    pesoElegiveis = Number(varsGov.Peso_KPIs_Elegiveis_Meta || 0);
    pesoNaMeta = Number(varsGov.Peso_KPIs_Na_Meta || 0);
  } else {
    let usedHistorico = false;
    if (comp === 'TODOS' && histObj && !hasKpiAtingEfetivo && !hasGovAting) {
      const passo = gerEfetResolverPassoProgressivo_(opts, proj);
      const histMonths = Object.keys(histObj).filter(m => gerEfetTemPropriedade_(histObj, m) && /^\d{4}-\d{2}$/.test(m)).sort();
      for (let i = 0; i < histMonths.length; i++) {
        const m = histMonths[i];
        if (mesAtual && m > mesAtual) continue;
        const hEntry = histObj[m];
        const hm = (hEntry && typeof hEntry === 'object')
          ? ((hEntry.kpi && typeof hEntry.kpi === 'object') ? hEntry.kpi : hEntry)
          : null;
        if (!hm) continue;
        usedHistorico = true;
        const w = gerEfetPesoCompetencia_(m, passo);
        const hmPrevistos = Number(hm.previstos || 0);
        const hmAvaliados = Number(hm.avaliados || 0);
        const hmGood = Number(hm.good || 0);
        const mesEnc = mesAtual
          ? (m < mesAtual || opts.periodoEncerrado === true)
          : (hasExplicitPeriodoEncerrado ? opts.periodoEncerrado : !incluiMesEmCurso);
        pesoElegiveis += (mesEnc ? hmPrevistos : hmAvaliados) * w;
        pesoNaMeta += hmGood * w;
      }
    }
    if (!usedHistorico) {
      pesoElegiveis = usePrevistos ? previstos : avaliados;
      pesoNaMeta = good;
    }
  }

  const exactExec = gerEfetTaxa_(concluidas, validas);
  const exactAting = isFuture ? null : gerEfetTaxa_(pesoNaMeta, pesoElegiveis);

  const execucao = (gerEfetTemPropriedade_(indsGov, 'conclusao_plano') && indsGov.conclusao_plano !== undefined)
    ? indsGov.conclusao_plano
    : exactExec;
  let atingimento;
  if (isFuture) {
    atingimento = null;
  } else if (hasKpiAtingEfetivo) {
    atingimento = k.atingimentoEfetivo;
  } else if (hasGovAting) {
    atingimento = indsGov.atingimento_kpi;
  } else {
    atingimento = exactAting;
  }

  const cobertura = (gerEfetTemPropriedade_(indsGov, 'cobertura_avaliacao_kpi') && indsGov.cobertura_avaliacao_kpi !== undefined)
    ? indsGov.cobertura_avaliacao_kpi
    : gerEfetTaxa_(avaliados, previstos);

  const box6Erro = opts.box6Erro !== undefined ? !!opts.box6Erro : !!b6.erro;
  const box6Disponivel = (opts.box6Disponivel !== undefined && opts.box6Disponivel !== null)
    ? Boolean(opts.box6Disponivel)
    : ((b6.disponivel !== undefined && b6.disponivel !== null) ? Boolean(b6.disponivel) : hasBox6Obj);
  const periodoAtivo = opts.periodoAtivo !== undefined ? !!opts.periodoAtivo : !!b6.periodoAtivo;
  const inconsistent = opts.inconsistent !== undefined ? !!opts.inconsistent : Boolean(proj.inconsistencia || a.totaisIncompletos);

  const result = {
    indice: null,
    execucao: execucao,
    atingimento: atingimento,
    coberturaAvaliacao: cobertura,
    concluidas: concluidas,
    acoesValidas: validas,
    kpisNaMeta: good,
    kpisAvaliados: avaliados,
    kpisPrevistos: previstos,
    parcial: false,
    prioritario: false,
    sinalProvisorio: false,
    baixaTracao: false,
    classificavel: false,
    classificacao: 'neutral',
    diagnostico: '',
    motivos: [],
    criterios: regras
  };

  if (isFuture) {
    result.diagnostico = 'Competência futura';
    return result;
  }
  if (box6Erro) {
    result.diagnostico = 'Box 6 indisponível';
    return result;
  }
  if (!validas) {
    if (atingimento !== null && atingimento >= regras.atingimentoMinimo) {
      result.diagnostico = 'Sem ações válidas';
      return result;
    }
    result.baixaTracao = true;
    result.motivos.push('Plano de ação sem ações válidas.');
    result.parcial = true;
    result.diagnostico = 'Baixa tração / sem resultado';
    result.classificacao = (atingimento === 0 && periodoEncerrado) ? 'bad' : 'warn';
    return result;
  }
  if (box6Disponivel === false) {
    result.diagnostico = 'Box 6 sem quadro';
    return result;
  }
  if (!previstos) {
    result.diagnostico = periodoAtivo ? 'Sem KPI operacional previsto' : 'Fora da janela de medição';
    return result;
  }
  if (!avaliados && (atingimento === null || atingimento === undefined)) {
    result.diagnostico = 'Efetividade não mensurada';
    return result;
  }

  if (gerEfetTemPropriedade_(indsGov, 'indice_efetividade') && indsGov.indice_efetividade !== undefined) {
    result.indice = indsGov.indice_efetividade;
  } else if (validas > 0 && pesoElegiveis > 0 && execucao === exactExec && atingimento === exactAting) {
    result.indice = gerEfetArred1_((concluidas / validas) * (1 - (pesoNaMeta / pesoElegiveis)) * 100);
  } else if (execucao !== null && atingimento !== null) {
    result.indice = gerEfetArred1_((execucao / 100) * (1 - atingimento / 100) * 100);
  } else {
    result.indice = null;
  }

  if (result.indice === null || result.indice === undefined) {
    result.diagnostico = 'Efetividade não mensurada';
    return result;
  }

  if ((avaliados / previstos) * 100 < regras.coberturaMinima) {
    result.motivos.push('Avaliação de ' + avaliados + '/' + previstos + ' KPIs; mínimo de cobertura: ' + regras.coberturaMinima + '%.');
  }
  if (inconsistent) {
    result.motivos.push('Há registros inconsistentes fora dos totais.');
  }
  if (opts.periodoEncerrado !== true && (comp === mesAtual || (comp === 'TODOS' && incluiMesEmCurso))) {
    result.motivos.push(comp === 'TODOS' ? 'Consolidado inclui competência ainda em curso.' : 'Competência ainda em curso.');
  }
  result.parcial = result.motivos.length > 0;

  const altaExecucao = (execucao ?? 0) >= regras.execucaoMinima;
  const metaSuficiente = (atingimento ?? 0) >= regras.atingimentoMinimo;
  const sinal = altaExecucao && !metaSuficiente;
  const isBaixaTracao = execucao !== null && execucao < regras.baixaTracaoExecucaoMaxima && atingimento !== null && atingimento < regras.atingimentoMinimo && (periodoEncerrado || avaliados > 0 || pesoElegiveis > 0);

  if (isBaixaTracao) {
    result.baixaTracao = true;
    result.classificavel = !result.parcial;
    result.diagnostico = 'Baixa tração / sem resultado';
    result.classificacao = (execucao === 0 && atingimento === 0 && periodoEncerrado) ? 'bad' : 'warn';
    return result;
  }
  if (result.parcial) {
    result.sinalProvisorio = sinal;
    result.diagnostico = sinal ? 'Sinal provisório · alta execução, resultado insuficiente' : 'Parcial · completar avaliação';
    result.classificacao = 'warn';
    return result;
  }
  result.classificavel = true;
  if (altaExecucao && !metaSuficiente) {
    result.prioritario = true;
    result.classificacao = (atingimento ?? 0) < 50 ? 'bad' : 'warn';
    result.diagnostico = 'Alta execução, resultado insuficiente';
  } else if (altaExecucao && metaSuficiente) {
    result.classificacao = 'good';
    result.diagnostico = 'Execução com resultado';
  } else {
    result.diagnostico = 'Acompanhar evolução da execução';
  }
  return result;
}
