/** Curva S física, solicitada em 04/11/2026: 80% vale 0,8 ação equivalente.
 * Peso igual por ação da população ATUAL ativa, válida e com prazo original.
 * Planejado: 100% no prazo original (não há cronograma parcial para interpolar).
 * Realizado: posição do percentual em cada fechamento mensal, não soma de
 * percentuais nem apenas status Concluída. Correções/reaberturas podem reduzi-lo.
 * Não retroagir a medição atual: histórico sem evidência fica sem cobertura.
 * Não altera as regras de aderência, rankings, conclusão ou do financeiro.
 */
function gerPercentualFisico_(a) {
  if (!a || !acaoAtiva_(a) || a.status === 'Descartada') return null;
  // Conclusão é 100% mesmo nos snapshots antigos sem campo percentual.
  const ausente = a.percentual === '' || a.percentual == null;
  const valor = ausente && a.status === 'Concluída' ? 100 : ausente && a.status === 'Não iniciada' ? 0 : a.percentual;
  if (valor === '' || valor == null) return null;
  const n = Number(valor);
  try { validarStatusPercentual_(a.status, n); } catch (_) { return null; }
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
}

function gerExtrairDiaHistorico_(valor) {
  if (typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(valor.trim())) return valor.trim();
  const instante = new Date(valor);
  if (!Number.isFinite(instante.getTime())) return '';
  if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function' && typeof APP_ !== 'undefined' && APP_ && APP_.fuso) {
    return Utilities.formatDate(instante, APP_.fuso, 'yyyy-MM-dd');
  }
  return instante.toISOString().slice(0, 10);
}

function gerIndiceAvanco_(eventos, hoje) {
  const indice = Object.create(null);
  (eventos || []).map((e, i) => ({ e: e, ordem: Number(e._linha) || i + 1 }))
    .sort((a, b) => a.ordem - b.ordem).forEach(item => {
      const e = item.e;
      if (!e || !e.acao_id || !['ACAO_ATUALIZADA', 'ACAO_ADICIONADA', 'ACAO_REMOVIDA', 'ACAO_RESTAURADA', 'PRAZO_APROVADO'].includes(e.tipo)) return;
      const key = gerChaveAcaoPrazo_(e.projeto_id, e.acao_id), list = indice[key] || (indice[key] = []);
      try {
        const dia = gerExtrairDiaHistorico_(e.data_hora);
        if (!dia) throw new Error('Data inválida');
        if (hoje && dia > hoje) throw new Error('Evento futuro');
        const antes = JSON.parse(e.valores_antes || '{}'), depois = JSON.parse(e.valores_depois || '{}');
        if (!depois || !Number.isInteger(Number(depois.versao)) || Number(depois.versao) < 1) throw new Error('Snapshot inválido');
        list.push({ dia: dia, antes: antes, depois: depois, percentual: gerPercentualFisico_(depois) });
      } catch (_) { list.push({ dia: null, antes: null, depois: null, percentual: null }); }
    });
  return indice;
}

function gerMesIndiceAvanco_(mes) { const p = mes.split('-').map(Number); return p[0] * 12 + p[1] - 1; }
function gerMesChaveAvanco_(n) { return Math.floor(n / 12) + '-' + String(n % 12 + 1).padStart(2, '0'); }

function gerAvancoNaData_(acao, eventos, corte, hoje) {
  if (!corte || (hoje && corte >= hoje)) return gerPercentualFisico_(acao);
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i];
    if (!e.dia || e.dia > corte) continue;
    // A posição do dia é comprovada pelo próprio evento. Dias seguintes só são
    // cobertos se a próxima versão confirmar continuidade do estado completo.
    const proximo = eventos[i + 1], fim = proximo ? proximo.antes : acao;
    if (proximo && (!proximo.dia || proximo.dia < e.dia)) return null;
    const continuo = e.depois && fim && Number(e.depois.versao) === Number(fim.versao) &&
      e.depois.status === fim.status && gerPercentualFisico_(e.depois) === gerPercentualFisico_(fim) &&
      acaoAtiva_(e.depois) === acaoAtiva_(fim) && (!proximo || (proximo.dia && proximo.dia >= e.dia));
    return e.dia === corte || continuo ? e.percentual : null;
  }
  return null;
}

function gerCurvaAvancoAcoes_(acoes, indice, hoje) {
  const planejado = Object.create(null), itens = [], mesAtual = hoje.slice(0, 7);
  let semBaseline = 0, inicio = mesAtual;
  (acoes || []).forEach(a => {
    if (!acaoAtiva_(a) || a.status === 'Descartada') return;
    const prazo = prazoLimite_(a.precisao_prazo_original, a.prazo_original_valor);
    if (!prazo) { semBaseline++; return; }
    const mes = prazo.slice(0, 7), eventos = (indice || {})[gerChaveAcaoPrazo_(a.projeto_id, a.acao_id)] || [];
    planejado[mes] = (planejado[mes] || 0) + 1;
    if (mes < inicio) inicio = mes;
    eventos.forEach(e => { if (e.dia && e.dia.slice(0, 7) < inicio) inicio = e.dia.slice(0, 7); });
    itens.push({ acao: a, eventos: eventos, prazo: prazo });
  });
  const historicoLimitado = gerMesIndiceAvanco_(mesAtual) - gerMesIndiceAvanco_(inicio) > 119;
  if (historicoLimitado) inicio = gerMesChaveAvanco_(gerMesIndiceAvanco_(mesAtual) - 119);
  const meses = Object.create(null);
  Object.keys(planejado).forEach(m => { meses[m] = { mes: m, planejado: planejado[m], somaPercentuais: null, mensuradas: 0 }; });
  if (itens.length) for (let i = gerMesIndiceAvanco_(inicio); i <= gerMesIndiceAvanco_(mesAtual); i++) {
    const mes = gerMesChaveAvanco_(i), corte = mes === mesAtual ? hoje : prazoLimite_('MES', mes);
    const r = meses[mes] || (meses[mes] = { mes: mes, planejado: 0 });
    r.somaPercentuais = 0; r.mensuradas = 0;
    itens.forEach(item => { const n = gerAvancoNaData_(item.acao, item.eventos, corte, hoje); if (n !== null) { r.somaPercentuais += n; r.mensuradas++; } });
    if (!r.mensuradas) r.somaPercentuais = null;
  }
  const memoria = itens.map(item => ({ id: item.acao.acao_id, codigo: gerSeguro_(item.acao.codigo_original), titulo: gerSeguro_(item.acao.titulo), prazoOriginal: item.prazo, percentual: gerPercentualFisico_(item.acao), status: item.acao.status }));
  return { referencia: hoje, populacao: itens.length, semBaseline: semBaseline, inicioHistorico: inicio, historicoLimitado: historicoLimitado,
    meses: Object.keys(meses).sort().map(k => meses[k]), itens: memoria };
}

/** Tendências dos cards na população ATUAL válida, incluindo ações sem prazo.
 * Fechamentos históricos usam somente snapshots comprovados. Não retroage
 * percentual atual nem confunde 100% com status Concluída. */
function gerSnapshotBox5NaData_(acao, eventos, corte, hoje) {
  if (!corte || (hoje && corte >= hoje)) return acao;
  for (let i = eventos.length - 1; i >= 0; i--) {
    const e = eventos[i];
    if (!e.dia || e.dia > corte) continue;
    const proximo = eventos[i + 1], fim = proximo ? proximo.antes : acao;
    if (proximo && (!proximo.dia || proximo.dia < e.dia)) return null;
    const continuo = e.depois && fim && Number(e.depois.versao) === Number(fim.versao) &&
      e.depois.status === fim.status && gerPercentualFisico_(e.depois) === gerPercentualFisico_(fim) &&
      acaoAtiva_(e.depois) === acaoAtiva_(fim);
    return e.dia === corte || continuo ? e.depois : null;
  }
  return null;
}
function gerTendenciaBox5_(acoes, indice, hoje) {
  const itens=(acoes||[]).filter(a=>acaoAtiva_(a)&&a.status!=='Descartada'), atual=hoje.slice(0,7);
  let inicio=atual;
  itens.forEach(a=>((indice||{})[gerChaveAcaoPrazo_(a.projeto_id,a.acao_id)]||[]).forEach(e=>{if(e.dia&&e.dia.slice(0,7)<inicio)inicio=e.dia.slice(0,7);}));
  const limitado=gerMesIndiceAvanco_(atual)-gerMesIndiceAvanco_(inicio)>119;
  if(limitado)inicio=gerMesChaveAvanco_(gerMesIndiceAvanco_(atual)-119);
  const meses=[];
  for(let i=gerMesIndiceAvanco_(inicio);i<=gerMesIndiceAvanco_(atual);i++) {
    const mes=gerMesChaveAvanco_(i),corte=mes===atual?hoje:prazoLimite_('MES',mes);
    const r={mes:mes,conhecidas:0,validas:0,concluidas:0,mensuradas:0,somaPercentuais:0};
    itens.forEach(a=>{
      const snap=gerSnapshotBox5NaData_(a,(indice||{})[gerChaveAcaoPrazo_(a.projeto_id,a.acao_id)]||[],corte,hoje);
      if(!snap)return;
      r.conhecidas++;
      if(!acaoAtiva_(snap)||snap.status==='Descartada')return;
      r.validas++;if(snap.status==='Concluída')r.concluidas++;
      const percentual=gerPercentualFisico_(snap);
      if(snap.status!=='A confirmar'&&percentual!==null){r.mensuradas++;r.somaPercentuais+=percentual;}
    });
    meses.push(r);
  }
  return {populacao:itens.length,referencia:hoje,historicoLimitado:limitado,meses:meses};
}

function gerParseJsonHistorico_(valor) {
  if (valor && typeof valor === 'object' && !Array.isArray(valor)) return valor;
  if (typeof valor !== 'string' || !valor.trim()) return null;
  try {
    const parsed = JSON.parse(valor);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_) {
    return null;
  }
}

function gerDataConclusaoIndice_(acao, indiceConclusoes) {
  if (!acao) return null;
  const mapa = indiceConclusoes || {};
  const chave = gerChaveAcaoPrazo_(acao.projeto_id, acao.acao_id);
  const reg = Object.prototype.hasOwnProperty.call(mapa, chave) ? mapa[chave]
    : (Object.prototype.hasOwnProperty.call(mapa, acao.acao_id) ? mapa[acao.acao_id] : null);
  if (typeof reg === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(reg)) return reg;
  if (reg && typeof reg === 'object' && !reg.inconsistente && typeof reg.data === 'string' && reg.data) return reg.data;
  if (typeof acao.data_conclusao === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(acao.data_conclusao)) return acao.data_conclusao;
  return null;
}

function gerNormalizarPercentualReconstruido_(status, percentualCandidato) {
  if (status === 'Concluída') return 100;
  if (status === 'Não iniciada') return 0;
  if (percentualCandidato === '' || percentualCandidato == null) return null;
  const n = Number(percentualCandidato);
  if (!Number.isInteger(n) || n < 0 || n > 100) return null;
  if (status === 'Em andamento') return (n >= 1 && n <= 99) ? n : null;
  try {
    validarStatusPercentual_(status, n);
    return n;
  } catch (_) {
    return null;
  }
}

function gerEhDiaRealPrazo_(s) {
  if (typeof s !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function gerPrazoValidoReconstruido_(precisao, valor) {
  if (typeof validarPrazo_ === 'function') {
    try { validarPrazo_(precisao, valor); return true; } catch (_) { return false; }
  }
  if (precisao === 'TEXTO' && typeof valor === 'string' && valor.length <= 200) return true;
  if (precisao === 'MES' && typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor)) return true;
  if (precisao === 'DIA') return gerEhDiaRealPrazo_(valor);
  return false;
}

function gerReconciliarPrazoReconstruido_(precisao, valor, mesmaOrigem) {
  if (mesmaOrigem && gerPrazoValidoReconstruido_(precisao, valor)) {
    return { precisao: precisao, valor: valor };
  }
  const textoBruto = valor == null ? '' : String(valor);
  const limpo = textoBruto.trim();
  if (gerEhDiaRealPrazo_(limpo)) return { precisao: 'DIA', valor: limpo };
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(limpo)) return { precisao: 'MES', valor: limpo };
  return { precisao: 'TEXTO', valor: textoBruto.slice(0, 200) };
}

function gerReconstruirAcoesNaData_(acoesProjeto, eventosProjeto, indiceConclusoes, corte, hoje) {
  const refHoje = typeof hoje === 'string' && hoje ? hoje : (typeof hoje_ === 'function' ? hoje_() : '');
  const listaAcoes = Array.isArray(acoesProjeto) ? acoesProjeto : [];
  if (!corte || (refHoje && corte >= refHoje)) {
    return listaAcoes.filter(a => a && acaoAtiva_(a)).map(a => Object.assign({}, a));
  }

  const tiposValidos = ['ACAO_ATUALIZADA', 'ACAO_ADICIONADA', 'ACAO_REMOVIDA', 'ACAO_RESTAURADA', 'PRAZO_APROVADO', 'EDICAO_ACAO'];
  const eventosLista = Array.isArray(eventosProjeto) ? eventosProjeto : [];
  const porAcao = Object.create(null);

  eventosLista.forEach((e, idx) => {
    if (!e || !e.acao_id || tiposValidos.indexOf(e.tipo) < 0) return;
    const dia = gerExtrairDiaHistorico_(e.data_hora);
    if (!dia || (refHoje && dia > refHoje)) return;
    const temLinha = e._linha !== undefined && e._linha !== null && e._linha !== '' && Number.isFinite(Number(e._linha));
    const msRaw = new Date(e.data_hora).getTime();
    const temMs = Number.isFinite(msRaw);
    const item = {
      tipo: e.tipo,
      projeto_id: e.projeto_id,
      acao_id: String(e.acao_id),
      dia: dia,
      grupoLinha: temLinha ? 0 : 1,
      linha: temLinha ? Number(e._linha) : 0,
      grupoMs: temMs ? 0 : 1,
      ms: temMs ? msRaw : 0,
      idx: idx,
      antes: gerParseJsonHistorico_(e.valores_antes),
      depois: gerParseJsonHistorico_(e.valores_depois)
    };
    const kProj = gerChaveAcaoPrazo_(e.projeto_id, e.acao_id);
    (porAcao[kProj] || (porAcao[kProj] = [])).push(item);
    const kId = 'ID:' + String(e.acao_id);
    (porAcao[kId] || (porAcao[kId] = [])).push(item);
  });

  Object.keys(porAcao).forEach(k => {
    porAcao[k].sort((a, b) =>
      (a.dia < b.dia ? -1 : (a.dia > b.dia ? 1 : 0)) ||
      (a.grupoLinha - b.grupoLinha) ||
      (a.linha - b.linha) ||
      (a.grupoMs - b.grupoMs) ||
      (a.ms - b.ms) ||
      (a.idx - b.idx)
    );
  });

  const conclusoesAteCorte = typeof gerDatasConclusao_ === 'function' && eventosLista.length
    ? gerDatasConclusao_(eventosLista, refHoje || corte, corte)
    : Object.create(null);

  const camposMutaveis = ['status', 'percentual', 'evidencia_url', 'prazo_atual_valor', 'precisao_prazo_atual', 'titulo', 'responsaveis_texto', 'versao'];
  const resultado = [];

  listaAcoes.forEach(acao => {
    if (!acao || !acao.acao_id) return;
    const chaveProj = gerChaveAcaoPrazo_(acao.projeto_id, acao.acao_id);
    const evs = porAcao[chaveProj] || (!acao.projeto_id ? porAcao['ID:' + String(acao.acao_id)] : null) || [];

    // 1. Exclude actions created strictly after corte
    const evCriacao = evs.find(ev => ev.tipo === 'ACAO_ADICIONADA');
    if (evCriacao && evCriacao.dia > corte) return;

    const ateCorte = [];
    const aposCorte = [];
    evs.forEach(ev => {
      if (ev.dia <= corte) ateCorte.push(ev);
      else aposCorte.push(ev);
    });

    // 2. Reconstruct whether action was active (ativo) on corte
    let ativaNaData;
    for (let i = ateCorte.length - 1; i >= 0; i--) {
      const ev = ateCorte[i];
      if (ev.tipo === 'ACAO_REMOVIDA') { ativaNaData = false; break; }
      if (ev.tipo === 'ACAO_RESTAURADA' || ev.tipo === 'ACAO_ADICIONADA') { ativaNaData = true; break; }
      if (ev.depois && Object.prototype.hasOwnProperty.call(ev.depois, 'ativo') && ev.depois.ativo !== undefined) {
        ativaNaData = acaoAtiva_(ev.depois);
        break;
      }
    }
    if (ativaNaData === undefined) {
      for (let i = 0; i < aposCorte.length; i++) {
        const ev = aposCorte[i];
        if (ev.tipo === 'ACAO_REMOVIDA') { ativaNaData = true; break; }
        if (ev.tipo === 'ACAO_RESTAURADA') { ativaNaData = false; break; }
        if (ev.antes && Object.prototype.hasOwnProperty.call(ev.antes, 'ativo') && ev.antes.ativo !== undefined) {
          ativaNaData = acaoAtiva_(ev.antes);
          break;
        }
      }
    }
    if (ativaNaData === undefined) ativaNaData = acaoAtiva_(acao);
    if (!ativaNaData) return;

    // 3. Reconstruct mutable fields at corte
    const snap = Object.assign({}, acao, { ativo: true });
    const origemCampo = Object.create(null);
    let statusEstabelecidoPorEvento = false;
    let pctEstabelecidoPorEvento = false;

    camposMutaveis.forEach(k => {
      origemCampo[k] = 'acao';
      let encontrado = false;
      for (let i = ateCorte.length - 1; i >= 0; i--) {
        const dep = ateCorte[i].depois;
        if (dep && Object.prototype.hasOwnProperty.call(dep, k) && dep[k] !== undefined) {
          snap[k] = dep[k];
          origemCampo[k] = 'ate:' + i;
          encontrado = true;
          break;
        }
      }
      if (!encontrado) {
        for (let i = 0; i < aposCorte.length; i++) {
          const ant = aposCorte[i].antes;
          if (ant && Object.prototype.hasOwnProperty.call(ant, k) && ant[k] !== undefined) {
            snap[k] = ant[k];
            origemCampo[k] = 'apos:' + i;
            encontrado = true;
            break;
          }
        }
      }
      if (encontrado && k === 'status') statusEstabelecidoPorEvento = true;
      if (encontrado && k === 'percentual') pctEstabelecidoPorEvento = true;
    });

    let statusAtualAcao = 'Não iniciada';
    try { statusAtualAcao = statusNormalizado_(acao.status); } catch (_) {}
    try {
      snap.status = statusNormalizado_(snap.status);
    } catch (_) {
      statusEstabelecidoPorEvento = false;
      snap.status = statusAtualAcao;
    }

    // Safeguard: no valid historical event established status at <= corte, currently Concluída, but verified completion > corte
    if (!statusEstabelecidoPorEvento && snap.status === 'Concluída') {
      const dataConcHoje = gerDataConclusaoIndice_(acao, indiceConclusoes);
      if (dataConcHoje && dataConcHoje > corte) {
        snap.status = 'Em andamento';
        snap.percentual = null;
        snap.data_conclusao = null;
        pctEstabelecidoPorEvento = false;
      }
    }

    const alterouPctAposCorte = aposCorte.some(ev =>
      ev.depois && (
        ev.depois.status === 'Concluída' ||
        ev.depois.status === 'Não iniciada' ||
        (ev.depois.percentual !== undefined && ev.depois.status !== 'Pausada' && ev.depois.status !== 'Descartada')
      )
    );
    const podePreservarPctAtual = snap.status === statusAtualAcao || (
      !alterouPctAposCorte &&
      (statusAtualAcao === 'Pausada' || statusAtualAcao === 'Descartada')
    );
    snap.percentual = gerNormalizarPercentualReconstruido_(
      snap.status,
      pctEstabelecidoPorEvento || podePreservarPctAtual ? snap.percentual : null
    );

    const prazoOrigRec = gerReconciliarPrazoReconstruido_(snap.precisao_prazo_original, snap.prazo_original_valor, true);
    snap.precisao_prazo_original = prazoOrigRec.precisao;
    snap.prazo_original_valor = prazoOrigRec.valor;

    const mesmaOrigemPrazoAtual = origemCampo.precisao_prazo_atual === origemCampo.prazo_atual_valor;
    const prazoAtualRec = gerReconciliarPrazoReconstruido_(snap.precisao_prazo_atual, snap.prazo_atual_valor, mesmaOrigemPrazoAtual);
    snap.precisao_prazo_atual = prazoAtualRec.precisao;
    snap.prazo_atual_valor = prazoAtualRec.valor;

    if (typeof evidenciaValida_ === 'function') {
      try {
        snap.evidencia_url = evidenciaValida_(String(snap.evidencia_url == null ? '' : snap.evidencia_url));
      } catch (_) {
        snap.evidencia_url = '';
      }
    } else {
      snap.evidencia_url = snap.evidencia_url == null ? '' : String(snap.evidencia_url);
    }

    const vNum = Number(snap.versao);
    snap.versao = Number.isInteger(vNum) && vNum >= 1 ? vNum : (Number.isInteger(Number(acao.versao)) && Number(acao.versao) >= 1 ? Number(acao.versao) : 1);
    snap.prazo_limite = prazoLimite_(snap.precisao_prazo_atual, snap.prazo_atual_valor);
    snap.atrasada = acaoAtrasada_(snap, corte);

    // 4. Resolve data_conclusao as of corte
    if (snap.status !== 'Concluída') {
      snap.data_conclusao = null;
    } else {
      const regCorte = conclusoesAteCorte[chaveProj];
      let dataConc = null;
      if (regCorte && !regCorte.inconsistente && regCorte.status === 'Concluída' && regCorte.data && regCorte.data <= corte) {
        dataConc = regCorte.data;
      }
      if (!dataConc) {
        for (let i = ateCorte.length - 1; i >= 0; i--) {
          const dep = ateCorte[i].depois;
          if (dep && typeof dep.data_conclusao === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(dep.data_conclusao) && dep.data_conclusao <= corte) {
            dataConc = dep.data_conclusao;
            break;
          }
        }
      }
      if (!dataConc) {
        for (let i = 0; i < aposCorte.length; i++) {
          const ant = aposCorte[i].antes;
          if (ant && typeof ant.data_conclusao === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(ant.data_conclusao) && ant.data_conclusao <= corte) {
            dataConc = ant.data_conclusao;
            break;
          }
        }
      }
      if (!dataConc) {
        for (let i = ateCorte.length - 1; i >= 0; i--) {
          const ev = ateCorte[i];
          if (ev.depois && ev.depois.status === 'Concluída' && (!ev.antes || ev.antes.status !== 'Concluída')) {
            dataConc = ev.dia;
            break;
          }
        }
      }
      if (!dataConc) {
        const fallbackConc = gerDataConclusaoIndice_(acao, indiceConclusoes);
        if (fallbackConc && fallbackConc <= corte) dataConc = fallbackConc;
      }
      snap.data_conclusao = dataConc || null;
    }

    resultado.push(snap);
  });

  return resultado;
}
