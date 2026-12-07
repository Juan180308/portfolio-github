/** Contagens mensais por projeto; consolidação por líder mantém evidências. */
function gerExecucaoPreditivaValida_(execution, competencia, hoje) {
  if (!execution || execution.done !== true || typeof execution.date !== 'string' || !String(execution.note || '').trim()) return false;
  if (execution.date.slice(0, 7) !== competencia || execution.date > hoje) return false;
  try { validarPrazo_('DIA', execution.date); } catch (_) { return false; }
  return true;
}

function gerEmailLiderSeguro_(valor) {
  if (typeof valor !== 'string' || !valor.trim()) return '';
  try { return emailNormalizado_(valor); } catch (_) { return ''; }
}

function gerTextoSeguroPessoas_(valor) {
  const txt = String(valor == null ? '' : valor).trim();
  return typeof gerSeguro_ === 'function' ? gerSeguro_(txt) : txt;
}

function gerNormTextoPessoas_(valor) {
  if (typeof gerNormalizar_ === 'function') return gerNormalizar_(valor).replace(/\s+/g, ' ').trim();
  return String(valor == null ? '' : valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function gerTaxaPessoas_(numerador, denominador) {
  if (!(denominador > 0)) return null;
  if (typeof gerTaxa_ === 'function') return gerTaxa_(numerador, denominador);
  return Math.floor((((numerador / denominador) * 100) * 10) + 0.5 + 1e-12) / 10;
}

function gerDataEventoPessoas_(valor) {
  if (valor instanceof Date) {
    if (!Number.isFinite(valor.getTime())) return '';
    const fuso = (typeof APP_ !== 'undefined' && APP_ && APP_.fuso) ? APP_.fuso : 'America/Sao_Paulo';
    if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function') {
      return Utilities.formatDate(valor, fuso, 'yyyy-MM-dd');
    }
    return valor.toISOString().slice(0, 10);
  }
  const texto = String(valor == null ? '' : valor).trim();
  if (!texto) return '';
  if (/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(texto)) {
    try { validarPrazo_('DIA', texto); return texto; } catch (_) { return ''; }
  }
  const d = new Date(texto);
  if (!Number.isFinite(d.getTime())) return '';
  const fuso = (typeof APP_ !== 'undefined' && APP_ && APP_.fuso) ? APP_.fuso : 'America/Sao_Paulo';
  if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function') {
    return Utilities.formatDate(d, fuso, 'yyyy-MM-dd');
  }
  return d.toISOString().slice(0, 10);
}

function gerParseJsonPessoas_(valor) {
  if (valor && typeof valor === 'object' && !Array.isArray(valor)) return valor;
  if (typeof valor !== 'string' || !valor.trim()) return null;
  try {
    const parsed = JSON.parse(valor);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_) {
    return null;
  }
}

function gerChaveEmailCanonica_(email) {
  if (!email) return '';
  const em = String(email).trim().toLowerCase();
  if (/^[^@]+@verticeooh\.com(?:\.br)?$/.test(em)) {
    return em.split('@')[0] + '@verticeooh.com.br';
  }
  return em;
}

function gerConstruirMapaUsuariosPessoas_(usuariosOpt) {
  if (!usuariosOpt) return Object.create(null);
  if (!Array.isArray(usuariosOpt) && typeof usuariosOpt === 'object') {
    if (usuariosOpt.__isMapaPessoas__) return usuariosOpt;
    const copia = Object.create(null);
    Object.keys(usuariosOpt).forEach(k => {
      const u = usuariosOpt[k];
      const em = gerEmailLiderSeguro_((u && u.email) || k);
      if (!em) return;
      const reg = { email: em, nome: gerTextoSeguroPessoas_((u && u.nome) || ''), perfil: (u && u.perfil) || '', ativo: u ? u.ativo : true };
      copia[em] = reg;
      const can = gerChaveEmailCanonica_(em);
      if (can && !copia[can]) copia[can] = reg;
    });
    Object.defineProperty(copia, '__isMapaPessoas__', { value: true, enumerable: false });
    return copia;
  }
  const mapa = Object.create(null);
  (usuariosOpt || []).forEach(u => {
    const em = gerEmailLiderSeguro_(u && u.email);
    if (!em) return;
    const reg = { email: em, nome: gerTextoSeguroPessoas_(u.nome || ''), perfil: u.perfil || '', ativo: u.ativo };
    mapa[em] = reg;
    const can = gerChaveEmailCanonica_(em);
    if (can && !mapa[can]) mapa[can] = reg;
  });
  Object.defineProperty(mapa, '__isMapaPessoas__', { value: true, enumerable: false });
  return mapa;
}

function gerResolverIdentidadeLider_(rawEmail, rawNome, mapaUsuariosOpt, projetoIdOpt, emailPreferidoOpt) {
  const mapa = gerConstruirMapaUsuariosPessoas_(mapaUsuariosOpt);
  let email = gerEmailLiderSeguro_(rawEmail);
  let usuario = email ? (mapa[email] || null) : null;
  if (email && !usuario && /^[^@]+@verticeooh\.com(?:\.br)?$/.test(email)) {
    const local = email.split('@')[0];
    usuario = mapa[local + '@verticeooh.com.br'] || mapa[local + '@verticeooh.com'] || null;
  }
  if (usuario && usuario.email) {
    email = gerEmailLiderSeguro_(usuario.email) || email;
  } else if (email && emailPreferidoOpt) {
    const pref = gerEmailLiderSeguro_(emailPreferidoOpt);
    if (pref && gerChaveEmailCanonica_(pref) === gerChaveEmailCanonica_(email)) {
      email = pref;
    }
  }
  const nome = gerTextoSeguroPessoas_((usuario && usuario.nome) || rawNome || (email ? email.split('@')[0] : '') || 'Líder não informado');
  const vinculado = Boolean(email);
  const pid = String(projetoIdOpt || 'projeto').trim();
  const chaveLider = vinculado ? gerChaveEmailCanonica_(email) : ('sem-vinculo:' + pid + ':' + (gerNormTextoPessoas_(nome) || 'sem-nome'));
  return {
    liderEmail: email,
    liderNome: nome,
    liderVinculado: vinculado,
    chaveLider: chaveLider,
    email: email,
    nome: nome,
    vinculado: vinculado
  };
}

function gerExtrairCamposLiderObj_(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const temEmail = Object.prototype.hasOwnProperty.call(obj, 'lider_email') || Object.prototype.hasOwnProperty.call(obj, 'liderEmail');
  const temNome = Object.prototype.hasOwnProperty.call(obj, 'lider_nome') || Object.prototype.hasOwnProperty.call(obj, 'liderNome');
  if (!temEmail && !temNome) return null;
  const rawEmail = Object.prototype.hasOwnProperty.call(obj, 'lider_email') ? obj.lider_email : obj.liderEmail;
  const rawNome = Object.prototype.hasOwnProperty.call(obj, 'lider_nome') ? obj.lider_nome : obj.liderNome;
  return {
    email: String(rawEmail == null ? '' : rawEmail).trim(),
    nome: String(rawNome == null ? '' : rawNome).trim(),
    temValor: Boolean(String(rawEmail == null ? '' : rawEmail).trim() || String(rawNome == null ? '' : rawNome).trim())
  };
}

function gerConstruirLinhaTempoLideres_(projetos, historicoRows, versoesGovernancaOpt, usuariosRowsOpt) {
  const mapaUsuarios = gerConstruirMapaUsuariosPessoas_(usuariosRowsOpt);
  const projetosPorId = Object.create(null);

  (projetos || []).forEach(p => {
    if (!p) return;
    const pid = String(p.projeto_id || p.id || '').trim();
    if (!pid) return;
    projetosPorId[pid] = p;
  });

  const histLista = Array.isArray(historicoRows) ? historicoRows : [];
  const versLista = Array.isArray(versoesGovernancaOpt) ? versoesGovernancaOpt : [];

  histLista.forEach(e => {
    const pid = String((e && e.projeto_id) || '').trim();
    if (pid && !projetosPorId[pid]) projetosPorId[pid] = { projeto_id: pid };
  });

  const versOrdenadas = versLista.map((v, idx) => {
    const rawTs = v && (v.data_hora || v.atualizado_em || '');
    const data = gerDataEventoPessoas_(rawTs);
    let snap = null;
    if (v && Array.isArray(v.carteiras)) snap = { carteiras: v.carteiras };
    else if (v && v.snapshot && Array.isArray(v.snapshot.carteiras)) snap = v.snapshot;
    else if (v && v.snapshot_json) snap = (typeof govDecodificarSnapshot_ === 'function' ? govDecodificarSnapshot_(v.snapshot_json) : null) || gerParseJsonPessoas_(v.snapshot_json);
    const flatCarteira = (v && !snap && v.projeto_id) ? v : null;
    if (snap && Array.isArray(snap.carteiras)) {
      snap.carteiras.forEach(c => {
        const pid = String((c && c.projeto_id) || '').trim();
        if (pid && !projetosPorId[pid]) projetosPorId[pid] = { projeto_id: pid };
      });
    } else if (flatCarteira) {
      const pid = String(flatCarteira.projeto_id || '').trim();
      if (pid && !projetosPorId[pid]) projetosPorId[pid] = { projeto_id: pid };
    }
    return { v: v, data: data, instante: String(rawTs || ''), ordem: Number(v && v._linha) || (idx + 1), snap: snap, flatCarteira: flatCarteira };
  }).filter(x => x.data).sort((a, b) =>
    a.data.localeCompare(b.data) || a.instante.localeCompare(b.instante) || (a.ordem - b.ordem)
  );

  const transicoesPorProj = Object.create(null);
  Object.keys(projetosPorId).forEach(pid => { transicoesPorProj[pid] = []; });

  // 1. Extract Historico project leader events
  const tiposProjeto = ['PROJETO_ATUALIZADO', 'PROJETO_CRIADO', 'LIDER_ATUALIZADO', 'CARTEIRA_ATUALIZADA', 'GOVERNANCA_CARTEIRA', 'CATALOGO_IMPORTADO'];
  const histOrdenado = histLista.map((e, idx) => ({
    e: e,
    data: gerDataEventoPessoas_(e && e.data_hora),
    instante: String((e && e.data_hora) || ''),
    ordem: Number(e && e._linha) || (idx + 1)
  })).filter(x => x.e && x.data).sort((a, b) =>
    a.data.localeCompare(b.data) || a.instante.localeCompare(b.instante) || (a.ordem - b.ordem)
  );

  const catalogoJaVisto = Object.create(null);

  histOrdenado.forEach(item => {
    const e = item.e;
    const pid = String(e.projeto_id || '').trim();
    if (!pid) return;
    const tipo = String(e.tipo || '').trim();
    const semAcao = !String(e.acao_id || '').trim();
    if (!semAcao && tiposProjeto.indexOf(tipo) < 0) return;

    const antesObj = gerParseJsonPessoas_(e.valores_antes);
    const depoisObj = gerParseJsonPessoas_(e.valores_depois);
    const camposDepois = gerExtrairCamposLiderObj_(depoisObj);
    if (!camposDepois) return;

    const projRef = projetosPorId[pid] || {};
    const emailPref = projRef.liderEmail || projRef.lider_email || '';

    if (tipo === 'CATALOGO_IMPORTADO') {
      if (catalogoJaVisto[pid]) return;
      catalogoJaVisto[pid] = true;
      if (!camposDepois.temValor) return;
      const idCat = gerResolverIdentidadeLider_(camposDepois.email, camposDepois.nome, mapaUsuarios, pid, emailPref);
      (transicoesPorProj[pid] || (transicoesPorProj[pid] = [])).push(Object.assign({}, idCat, {
        data: item.data,
        instante: item.instante,
        antes: null,
        origem: 'CATALOGO_INICIAL',
        prioridade: 1,
        ordem: item.ordem
      }));
      return;
    }

    const camposAntes = gerExtrairCamposLiderObj_(antesObj);
    const antesIdent = (camposAntes && camposAntes.temValor)
      ? gerResolverIdentidadeLider_(camposAntes.email, camposAntes.nome, mapaUsuarios, pid, emailPref)
      : null;
    const depoisIdent = gerResolverIdentidadeLider_(camposDepois.email, camposDepois.nome, mapaUsuarios, pid, emailPref);
    const ehInicial = tipo === 'PROJETO_CRIADO';
    (transicoesPorProj[pid] || (transicoesPorProj[pid] = [])).push(Object.assign({}, depoisIdent, {
      data: item.data,
      instante: item.instante,
      antes: antesIdent,
      origem: ehInicial ? 'PROJETO_CRIADO' : ('HISTORICO_' + (tipo || 'PROJETO')),
      prioridade: ehInicial ? 1 : 2,
      ordem: item.ordem
    }));
  });

  // 2. Extract GovHistoricoVersoes / GovCarteirasProjetos leader transitions (change-deduplicated)
  const prevGovKeyPorProj = Object.create(null);
  const prevGovIdentPorProj = Object.create(null);

  versOrdenadas.forEach((item, vIdx) => {
    const carteiras = item.snap && Array.isArray(item.snap.carteiras)
      ? item.snap.carteiras
      : (item.flatCarteira ? [item.flatCarteira] : []);
    const ehSnapshotVersao = Boolean(item.snap && Array.isArray(item.snap.carteiras));

    carteiras.forEach(c => {
      if (!c) return;
      const pid = String(c.projeto_id || c.id || '').trim();
      if (!pid) return;
      const campos = gerExtrairCamposLiderObj_(c);
      if (!campos) return;
      const projRef = projetosPorId[pid] || {};
      const emailPref = projRef.liderEmail || projRef.lider_email || '';
      const ident = gerResolverIdentidadeLider_(campos.email, campos.nome, mapaUsuarios, pid, emailPref);

      if (!ehSnapshotVersao) {
        if (!campos.temValor) return;
        (transicoesPorProj[pid] || (transicoesPorProj[pid] = [])).push(Object.assign({}, ident, {
          data: item.data,
          instante: item.instante,
          antes: prevGovIdentPorProj[pid] || null,
          origem: 'GOV_CARTEIRA_LINHA',
          prioridade: 2,
          ordem: 100000 + vIdx
        }));
        prevGovKeyPorProj[pid] = ident.chaveLider;
        prevGovIdentPorProj[pid] = ident;
        return;
      }

      const ehFallbackAtual = Boolean(item.snap && item.snap.somenteFallbackAtual);
      if (!Object.prototype.hasOwnProperty.call(prevGovKeyPorProj, pid)) {
        if (campos.temValor && (!ehFallbackAtual || !(transicoesPorProj[pid] && transicoesPorProj[pid].length))) {
          (transicoesPorProj[pid] || (transicoesPorProj[pid] = [])).push(Object.assign({}, ident, {
            data: item.data,
            instante: item.instante,
            antes: null,
            origem: ehFallbackAtual ? 'GOV_PADRAO_ATIVO' : 'GOV_VERSAO_INICIAL',
            prioridade: ehFallbackAtual ? 3 : 1,
            ordem: 100000 + vIdx
          }));
          prevGovKeyPorProj[pid] = ident.chaveLider;
          prevGovIdentPorProj[pid] = ident;
        }
      } else if (ident.chaveLider !== prevGovKeyPorProj[pid] && campos.temValor) {
        (transicoesPorProj[pid] || (transicoesPorProj[pid] = [])).push(Object.assign({}, ident, {
          data: item.data,
          instante: item.instante,
          antes: prevGovIdentPorProj[pid] || null,
          origem: 'GOV_CARTEIRA',
          prioridade: 2,
          ordem: 100000 + vIdx
        }));
        prevGovKeyPorProj[pid] = ident.chaveLider;
        prevGovIdentPorProj[pid] = ident;
      }
    });
  });

  // 3. Finalize per-project timeline
  const resultado = Object.create(null);
  Object.keys(projetosPorId).forEach(pid => {
    const p = projetosPorId[pid] || {};
    const emailPref = p.liderEmail || p.lider_email || '';
    const atual = gerResolverIdentidadeLider_(
      p.liderEmail !== undefined ? p.liderEmail : p.lider_email,
      p.lider !== undefined ? p.lider : p.lider_nome,
      mapaUsuarios,
      pid,
      emailPref
    );
    const lista = (transicoesPorProj[pid] || []).slice().sort((a, b) =>
      a.data.localeCompare(b.data) ||
      (a.prioridade - b.prioridade) ||
      a.instante.localeCompare(b.instante) ||
      (a.ordem - b.ordem)
    );

    const diaAtualProj = gerDataEventoPessoas_(p.atualizado_em);
    const temLiderAtualExplicito = Boolean(atual.liderVinculado || (p.lider || p.lider_nome));
    if (lista.length > 0 && temLiderAtualExplicito) {
      const ultimo = lista[lista.length - 1];
      if (atual.chaveLider !== ultimo.chaveLider && diaAtualProj && diaAtualProj >= ultimo.data) {
        lista.push(Object.assign({}, atual, {
          data: diaAtualProj,
          instante: String(p.atualizado_em || ''),
          antes: ultimo,
          origem: 'PROJETO_ATUAL',
          prioridade: 3,
          ordem: 999999
        }));
      }
    }

    let inicialAntes = null;
    const baseDataIni = lista.length ? lista[0].data : '';
    for (let i = 0; i < lista.length; i++) {
      if (lista[i].data > baseDataIni) break;
      if (lista[i].antes) { inicialAntes = lista[i].antes; break; }
      if (lista[i].prioridade === 1) break;
    }

    resultado[pid] = {
      projetoId: pid,
      atual: atual,
      inicialAntes: inicialAntes,
      transicoes: lista,
      mapaUsuarios: mapaUsuarios
    };
  });

  Object.defineProperty(resultado, 'porProjeto', { value: resultado, enumerable: false });
  Object.defineProperty(resultado, '__mapaUsuarios__', { value: mapaUsuarios, enumerable: false });
  return resultado;
}

function gerMesclarMapasUsuariosPessoas_(baseOpt, extraOpt) {
  const mBase = gerConstruirMapaUsuariosPessoas_(baseOpt);
  const mExtra = gerConstruirMapaUsuariosPessoas_(extraOpt);
  if (!Object.keys(mBase).length) return mExtra;
  if (!Object.keys(mExtra).length) return mBase;
  const unido = Object.assign(Object.create(null), mBase, mExtra);
  Object.defineProperty(unido, '__isMapaPessoas__', { value: true, enumerable: false });
  return unido;
}

function gerPareceListaUsuariosPessoas_(lista) {
  if (!Array.isArray(lista) || !lista.length) return false;
  return lista.every(u => u && typeof u === 'object' && !Array.isArray(u) &&
    !Array.isArray(u.carteiras) && !u.snapshot && !u.snapshot_json && !u.versao_id && !u.projeto_id &&
    (Object.prototype.hasOwnProperty.call(u, 'email') || Object.prototype.hasOwnProperty.call(u, 'perfil')));
}

function gerResolverLiderNaData_(projeto, dataRef, arg3, arg4, arg5) {
  const pid = String((projeto && (projeto.id || projeto.projeto_id)) || '').trim();
  const emailPref = (projeto && (projeto.liderEmail || projeto.lider_email)) || '';
  let entry = null;
  let mapa = null;

  const arg3EhTimelineObj = Boolean(arg3 && typeof arg3 === 'object' && !Array.isArray(arg3));
  const usarEventosBrutos = !arg3EhTimelineObj && (
    Array.isArray(arg3) ||
    (Array.isArray(arg4) && (arg5 !== undefined || (arg4.length > 0 && !gerPareceListaUsuariosPessoas_(arg4))))
  );

  if (usarEventosBrutos) {
    mapa = gerConstruirMapaUsuariosPessoas_(arg5);
    const tl = gerConstruirLinhaTempoLideres_(projeto ? [projeto] : [], arg3 || [], arg4 || [], mapa);
    entry = pid ? tl[pid] : null;
  } else if (arg3EhTimelineObj && Array.isArray(arg3.transicoes)) {
    entry = arg3;
    mapa = gerMesclarMapasUsuariosPessoas_(arg3.mapaUsuarios, arg4);
  } else if (arg3EhTimelineObj) {
    entry = pid ? ((arg3.porProjeto && arg3.porProjeto[pid]) || arg3[pid] || null) : null;
    mapa = gerMesclarMapasUsuariosPessoas_((entry && entry.mapaUsuarios) || arg3.__mapaUsuarios__ || arg3.mapaUsuarios, arg4);
  } else {
    mapa = gerConstruirMapaUsuariosPessoas_(arg4);
  }

  const rawEmailProj = projeto && (projeto.liderEmail !== undefined ? projeto.liderEmail : projeto.lider_email);
  const rawNomeProj = projeto && (projeto.lider !== undefined ? projeto.lider : projeto.lider_nome);
  const temLiderNoProjeto = Boolean((rawEmailProj != null && String(rawEmailProj).trim()) || (rawNomeProj != null && String(rawNomeProj).trim()));
  const atual = temLiderNoProjeto
    ? gerResolverIdentidadeLider_(rawEmailProj, rawNomeProj, mapa, pid, emailPref)
    : (entry && entry.atual
      ? gerResolverIdentidadeLider_(entry.atual.liderEmail, entry.atual.liderNome, mapa, pid, emailPref || entry.atual.liderEmail)
      : gerResolverIdentidadeLider_(rawEmailProj, rawNomeProj, mapa, pid, emailPref));

  const diaRef = gerDataEventoPessoas_(dataRef);
  if (!entry || !Array.isArray(entry.transicoes) || !entry.transicoes.length || !diaRef) {
    return atual;
  }

  let escolhida = null;
  for (let i = 0; i < entry.transicoes.length; i++) {
    const t = entry.transicoes[i];
    if (t.data <= diaRef) escolhida = t;
  }
  if (escolhida) {
    return gerResolverIdentidadeLider_(escolhida.liderEmail, escolhida.liderNome, mapa, pid, emailPref);
  }

  if (entry.inicialAntes) {
    return gerResolverIdentidadeLider_(entry.inicialAntes.liderEmail, entry.inicialAntes.liderNome, mapa, pid, emailPref);
  }
  const baseData = entry.transicoes[0].data;
  for (let i = 0; i < entry.transicoes.length; i++) {
    const t = entry.transicoes[i];
    if (t.data > baseData) break;
    if (t.antes) {
      return gerResolverIdentidadeLider_(t.antes.liderEmail, t.antes.liderNome, mapa, pid, emailPref);
    }
    if (t.prioridade === 1 || t.origem === 'CATALOGO_INICIAL' || t.origem === 'GOV_VERSAO_INICIAL' || t.origem === 'PROJETO_CRIADO') {
      break;
    }
  }
  const primeira = entry.transicoes[0];
  if (primeira && (primeira.prioridade === 1 || primeira.origem === 'CATALOGO_INICIAL' || primeira.origem === 'GOV_VERSAO_INICIAL' || primeira.origem === 'PROJETO_CRIADO')) {
    return gerResolverIdentidadeLider_(primeira.liderEmail, primeira.liderNome, mapa, pid, emailPref);
  }
  return atual;
}

function gerNormalizarOpcoesPessoas_(projeto, opcoesOpt) {
  if (!opcoesOpt || typeof opcoesOpt !== 'object') {
    return { entry: null, mapa: Object.create(null), historico: [], box6Historico: [] };
  }
  if (Array.isArray(opcoesOpt.transicoes)) {
    return {
      entry: opcoesOpt,
      mapa: gerConstruirMapaUsuariosPessoas_(opcoesOpt.mapaUsuarios),
      historico: [],
      box6Historico: []
    };
  }
  const pid = String((projeto && (projeto.id || projeto.projeto_id)) || '').trim();
  const mapaInput = gerConstruirMapaUsuariosPessoas_(opcoesOpt.mapaUsuarios || opcoesOpt.usuarios);
  const historico = Array.isArray(opcoesOpt.historico) ? opcoesOpt.historico : (Array.isArray(opcoesOpt.eventosProjeto) ? opcoesOpt.eventosProjeto : []);
  const box6Historico = Array.isArray(opcoesOpt.box6Historico) ? opcoesOpt.box6Historico : [];
  const versoes = Array.isArray(opcoesOpt.versoesGovernanca) ? opcoesOpt.versoesGovernanca : (Array.isArray(opcoesOpt.snapshotsCarteiras) ? opcoesOpt.snapshotsCarteiras : []);

  let entry = null;
  let mapaBase = null;
  if (opcoesOpt.linhaTempoProjeto && Array.isArray(opcoesOpt.linhaTempoProjeto.transicoes)) {
    entry = opcoesOpt.linhaTempoProjeto;
    mapaBase = entry.mapaUsuarios;
  } else if (opcoesOpt.linhaTempoLideres && typeof opcoesOpt.linhaTempoLideres === 'object') {
    const lt = opcoesOpt.linhaTempoLideres;
    entry = pid ? ((lt.porProjeto && lt.porProjeto[pid]) || lt[pid] || null) : null;
    mapaBase = (entry && entry.mapaUsuarios) || lt.__mapaUsuarios__ || lt.mapaUsuarios;
  } else if (opcoesOpt.__mapaUsuarios__ || opcoesOpt.porProjeto) {
    entry = pid ? ((opcoesOpt.porProjeto && opcoesOpt.porProjeto[pid]) || opcoesOpt[pid] || null) : null;
    mapaBase = (entry && entry.mapaUsuarios) || opcoesOpt.__mapaUsuarios__ || opcoesOpt.mapaUsuarios;
  } else if (historico.length || versoes.length) {
    const construido = gerConstruirLinhaTempoLideres_(projeto ? [projeto] : [], historico, versoes, mapaInput);
    entry = pid ? construido[pid] : null;
    mapaBase = construido.__mapaUsuarios__;
  }
  return { entry: entry, mapa: gerMesclarMapasUsuariosPessoas_(mapaBase, mapaInput), historico: historico, box6Historico: box6Historico };
}

function gerResolverDataEventoMeta_(projetoId, linha, cell, mes, hoje, ctxOpcoes) {
  const fimMes = prazoLimite_('MES', mes);
  const padrao = (fimMes && (!hoje || fimMes <= hoje)) ? fimMes : hoje;
  if (cell && cell.sustainedInherited === true) {
    return { dataAtribuicao: padrao, dataExibicao: mes };
  }
  if (cell && typeof (cell.dataEvento || cell.date) === 'string') {
    const dExpl = gerDataEventoPessoas_(cell.dataEvento || cell.date);
    if (dExpl && dExpl.slice(0, 7) === mes && (!hoje || dExpl <= hoje)) {
      return { dataAtribuicao: dExpl, dataExibicao: dExpl };
    }
  }
  const resolverFallbackExecucao = () => {
    if (cell && cell.execution && typeof cell.execution.date === 'string') {
      const dExec = gerDataEventoPessoas_(cell.execution.date);
      if (dExec && dExec.slice(0, 7) === mes && (!hoje || dExec <= hoje)) {
        return { dataAtribuicao: dExec, dataExibicao: dExec };
      }
    }
    return { dataAtribuicao: padrao, dataExibicao: mes };
  };
  const b6Hist = (ctxOpcoes && ctxOpcoes.box6Historico) || [];
  const hist = (ctxOpcoes && ctxOpcoes.historico) || [];
  if (!b6Hist.length && !hist.length) {
    return resolverFallbackExecucao();
  }

  const pid = String(projetoId || '').trim();
  const lid = String((linha && linha.id) || '').trim();
  const rotuloMes = typeof b6MonthLabel_ === 'function' ? b6MonthLabel_(mes) : mes;
  const alvoEsperado = gerNormTextoPessoas_(gerTextoSeguroPessoas_((linha && linha.nome) || '') + ' · ' + rotuloMes);
  const valorCelulaNorm = gerNormTextoPessoas_(cell && cell.value);
  let melhor = null;

  const classificarNivelEvento = (antEfetivo, dep) => {
    if (!dep || typeof dep !== 'object') return 0;
    const depColor = String(dep.color || '').trim().toLowerCase();
    const antColor = String((antEfetivo && antEfetivo.color) || '').trim().toLowerCase();
    const depTemValor = Object.prototype.hasOwnProperty.call(dep, 'value');
    const antTemValor = Boolean(antEfetivo && Object.prototype.hasOwnProperty.call(antEfetivo, 'value'));
    const depValNorm = gerNormTextoPessoas_(dep.value);
    const antValNorm = gerNormTextoPessoas_(antEfetivo && antEfetivo.value);

    if (antColor === 'good' && depColor === 'good' && antValNorm === depValNorm) return 0;
    if (!depColor && antTemValor && depTemValor && antValNorm === depValNorm) return 0;

    if (depColor === 'good') {
      return antColor !== 'good' ? 3 : 2;
    }
    if (!depColor) {
      const preenchido = typeof gerPreenchido_ === 'function' ? gerPreenchido_(dep.value) : Boolean(depValNorm);
      return preenchido ? 1 : 0;
    }
    if (depColor !== 'neutral' && valorCelulaNorm && depValNorm === valorCelulaNorm && (!antTemValor || antValNorm !== depValNorm)) {
      return 1;
    }
    return 0;
  };

  const processarListaCandidatos = lista => {
    if (!lista.length) return;
    lista.sort((a, b) =>
      a.dia.localeCompare(b.dia) ||
      a.instante.localeCompare(b.instante) ||
      (a.ordem - b.ordem)
    );
    let prevDep = null;
    lista.forEach(item => {
      const antTemEstado = Boolean(item.ant && (Object.prototype.hasOwnProperty.call(item.ant, 'color') || Object.prototype.hasOwnProperty.call(item.ant, 'value')));
      const antEfetivo = antTemEstado ? item.ant : prevDep;
      const nivel = classificarNivelEvento(antEfetivo, item.dep);
      if (item.dep && (Object.prototype.hasOwnProperty.call(item.dep, 'color') || Object.prototype.hasOwnProperty.call(item.dep, 'value'))) {
        prevDep = item.dep;
      }
      if (!(nivel > 0)) return;
      if (!melhor ||
          nivel > melhor.nivel ||
          (nivel === melhor.nivel && (
            item.dia.localeCompare(melhor.dia) > 0 ||
            (item.dia === melhor.dia && item.instante.localeCompare(melhor.instante) > 0) ||
            (item.dia === melhor.dia && item.instante === melhor.instante && item.ordem >= melhor.ordem)
          ))) {
        melhor = { nivel: nivel, dia: item.dia, instante: item.instante, ordem: item.ordem };
      }
    });
  };

  const candB6 = [];
  b6Hist.forEach((e, idx) => {
    if (!e || (pid && String(e.projeto_id || '').trim() !== pid) || String(e.tipo || '') !== 'CELL') return;
    const dia = gerDataEventoPessoas_(e.data_hora);
    if (!dia || dia.slice(0, 7) !== mes || (hoje && dia > hoje)) return;
    const dep = gerParseJsonPessoas_(e.depois_json);
    const matchId = dep && lid && String(dep.indicador_id || dep.row || dep.id || '') === lid &&
      (!(dep.competencia || dep.period) || String(dep.competencia || dep.period) === mes);
    const matchAlvo = alvoEsperado && gerNormTextoPessoas_(gerTextoSeguroPessoas_(e.alvo || (dep && dep.alvo) || '')) === alvoEsperado;
    if (matchId || matchAlvo) {
      candB6.push({
        dia: dia,
        instante: String(e.data_hora || ''),
        ordem: Number(e._linha) || (idx + 1),
        ant: gerParseJsonPessoas_(e.antes_json),
        dep: dep
      });
    }
  });
  processarListaCandidatos(candB6);

  const candHist = [];
  hist.forEach((e, idx) => {
    const tipo = String((e && e.tipo) || '');
    if (!e || (pid && String(e.projeto_id || '').trim() !== pid) || !/^BOX6_/.test(tipo)) return;
    if (/^BOX6_(?:ROW|ARCHIVE_ROW|RESTORE_ROW|HEADER|ADD_ROW|EXECUTION)$/.test(tipo)) return;
    const dia = gerDataEventoPessoas_(e.data_hora);
    if (!dia || dia.slice(0, 7) !== mes || (hoje && dia > hoje)) return;
    const dep = gerParseJsonPessoas_(e.valores_depois);
    const matchId = dep && lid && String(dep.indicador_id || dep.row || dep.id || '') === lid &&
      (!(dep.competencia || dep.period) || String(dep.competencia || dep.period) === mes);
    const matchAlvo = alvoEsperado && gerNormTextoPessoas_(gerTextoSeguroPessoas_(e.alvo || (dep && dep.alvo) || '')) === alvoEsperado;
    if (matchId || matchAlvo) {
      candHist.push({
        dia: dia,
        instante: String(e.data_hora || ''),
        ordem: Number(e._linha) || (idx + 1),
        ant: gerParseJsonPessoas_(e.valores_antes),
        dep: dep
      });
    }
  });
  processarListaCandidatos(candHist);

  if (melhor) return { dataAtribuicao: melhor.dia, dataExibicao: melhor.dia };
  return resolverFallbackExecucao();
}

function gerCriarBucketLiderPessoas_(ident) {
  return {
    chaveLider: ident.chaveLider,
    liderEmail: ident.liderEmail,
    liderNome: ident.liderNome,
    liderVinculado: ident.liderVinculado,
    acoes: { quantidade: 0, universo: 0, taxa: null, itens: [] },
    metas: { quantidade: 0, universo: 0, taxa: null, itens: [] },
    preditivas: { quantidade: 0, universo: 0, registradas: 0, taxa: null, itens: [] }
  };
}

function gerOrdenarPorLider_(lista, chaveRefAtivo) {
  return lista.slice().sort((a, b) => {
    if (a.liderVinculado !== b.liderVinculado) return a.liderVinculado ? -1 : 1;
    const tA = a.acoes.taxa !== null ? a.acoes.taxa : -1;
    const tB = b.acoes.taxa !== null ? b.acoes.taxa : -1;
    if (tB !== tA) return tB - tA;
    const mA = a.metas.taxa !== null ? a.metas.taxa : -1;
    const mB = b.metas.taxa !== null ? b.metas.taxa : -1;
    if (mB !== mA) return mB - mA;
    const qA = a.acoes.quantidade + a.metas.quantidade + a.preditivas.quantidade;
    const qB = b.acoes.quantidade + b.metas.quantidade + b.preditivas.quantidade;
    if (qB !== qA) return qB - qA;
    if (chaveRefAtivo && (a.chaveLider === chaveRefAtivo) !== (b.chaveLider === chaveRefAtivo)) {
      return a.chaveLider === chaveRefAtivo ? -1 : 1;
    }
    return String(a.liderNome || '').localeCompare(String(b.liderNome || ''), 'pt-BR');
  });
}

function gerUniversosBox6Mes_(projeto, competencia) {
  const b6 = (projeto && projeto.box6) || {};
  if (b6.historico && Object.prototype.hasOwnProperty.call(b6.historico, competencia) && b6.historico[competencia]) {
    const hm = b6.historico[competencia];
    return {
      metas: Number((hm.kpi && hm.kpi.previstos) || 0),
      preditivas: Number((hm.preditiva && hm.preditiva.previstos) || 0)
    };
  }
  if (b6.consolidado && Array.isArray(b6.linhas)) {
    const vistos = new Set();
    let nKpi = 0, nPred = 0;
    b6.linhas.forEach(l => {
      if (!l || !l.id || vistos.has(l.id)) return;
      if (!l.valores || !Object.prototype.hasOwnProperty.call(l.valores, competencia)) return;
      vistos.add(l.id);
      if (l.tipo === 'KPI') nKpi++;
      else if (l.tipo === 'PREDITIVA') nPred++;
    });
    return { metas: nKpi, preditivas: nPred };
  }
  return {
    metas: Number((b6.kpi && b6.kpi.previstos) || 0),
    preditivas: Number((b6.preditiva && b6.preditiva.previstos) || 0)
  };
}

function gerResolverLiderAtualProjeto_(projeto, mapaOpt) {
  const pid = String((projeto && (projeto.id || projeto.projeto_id)) || '').trim();
  const emailPref = (projeto && (projeto.liderEmail || projeto.lider_email)) || '';
  const rawEmailProj = projeto && (projeto.liderEmail !== undefined ? projeto.liderEmail : projeto.lider_email);
  const rawNomeProj = projeto && (projeto.lider !== undefined ? projeto.lider : projeto.lider_nome);
  const mapa = gerConstruirMapaUsuariosPessoas_(mapaOpt);
  return gerResolverIdentidadeLider_(rawEmailProj, rawNomeProj, mapa, pid, emailPref);
}

function gerRankingProjeto_(projeto, competencia, hoje, opcoesHistoricoOpt) {
  if (competencia === 'TODOS') return gerRankingPeriodo_(projeto, hoje, opcoesHistoricoOpt);
  const pid = String((projeto && (projeto.id || projeto.projeto_id)) || '').trim();
  const ctx = gerNormalizarOpcoesPessoas_(projeto, opcoesHistoricoOpt);
  const items = ((projeto && projeto.aderenciaOriginal) || {}).itens || [];
  const acoesFiltradas = items.filter(a => a.status === 'Concluída' && a.conclusao && a.conclusao <= hoje && a.conclusao.slice(0, 7) === competencia);

  const univAcoes = items.filter(a => {
    const conclMes = a.status === 'Concluída' && a.conclusao && a.conclusao <= hoje && a.conclusao.slice(0, 7) === competencia;
    const prazoMes = String(a.prazoAtual || a.prazoOriginal || '').slice(0, 7) === competencia;
    return conclMes || prazoMes;
  }).length;
  const univB6 = gerUniversosBox6Mes_(projeto, competencia);
  const mesAteHoje = competencia <= hoje.slice(0, 7);
  const liderAtual = gerResolverLiderAtualProjeto_(projeto, ctx.mapa);

  const porLiderMap = Object.create(null);
  const obterBucket = ident => porLiderMap[ident.chaveLider] || (porLiderMap[ident.chaveLider] = gerCriarBucketLiderPessoas_(ident));
  const bucketAtual = obterBucket(liderAtual);

  const acoesItens = acoesFiltradas.map(a => {
    const item = {
      id: a.id,
      titulo: a.titulo,
      data: a.conclusao,
      valor: a.codigo,
      liderEmail: liderAtual.liderEmail,
      liderNome: liderAtual.liderNome,
      liderVinculado: liderAtual.liderVinculado
    };
    bucketAtual.acoes.quantidade++;
    bucketAtual.acoes.itens.push(item);
    return item;
  });

  const metas = [], preditivas = [];
  let apontamentosPreditivos = 0;
  const vistos = new Set();
  (((projeto && projeto.box6) || {}).linhas || []).forEach(linha => {
    const cell = (linha.valores || {})[competencia];
    if (!cell || !mesAteHoje || !linha.id || vistos.has(linha.id)) return;
    vistos.add(linha.id);
    if (linha.tipo === 'KPI' && gerPreenchido_(cell.value) && cell.color === 'good') {
      const infoData = gerResolverDataEventoMeta_(pid, linha, cell, competencia, hoje, ctx);
      const itemMeta = {
        id: linha.id,
        titulo: linha.nome,
        data: infoData.dataExibicao,
        valor: cell.value,
        liderEmail: liderAtual.liderEmail,
        liderNome: liderAtual.liderNome,
        liderVinculado: liderAtual.liderVinculado
      };
      metas.push(itemMeta);
      bucketAtual.metas.quantidade++;
      bucketAtual.metas.itens.push(itemMeta);
    }
    if (linha.tipo === 'PREDITIVA') {
      const preenchidoPred = gerPreenchido_(cell.value);
      const infoDataPred = preenchidoPred
        ? gerResolverDataEventoMeta_(pid, linha, cell, competencia, hoje, ctx)
        : null;
      if (preenchidoPred) {
        apontamentosPreditivos++;
        bucketAtual.preditivas.registradas++;
      }
      if (preenchidoPred && cell.color === 'good') {
        const itemPred = {
          id: linha.id,
          titulo: linha.nome,
          data: infoDataPred.dataExibicao,
          valor: cell.value,
          liderEmail: liderAtual.liderEmail,
          liderNome: liderAtual.liderNome,
          liderVinculado: liderAtual.liderVinculado
        };
        preditivas.push(itemPred);
        bucketAtual.preditivas.quantidade++;
        bucketAtual.preditivas.itens.push(itemPred);
      }
    }
  });

  if (mesAteHoje) {
    bucketAtual.ehLiderAtual = true;
    bucketAtual.acoes.universo = Math.max(bucketAtual.acoes.quantidade, univAcoes);
    bucketAtual.metas.universo = Math.max(univB6.metas, bucketAtual.metas.quantidade);
    bucketAtual.preditivas.universo = Math.max(univB6.preditivas, bucketAtual.preditivas.quantidade);
    bucketAtual.acoes.taxa = gerTaxaPessoas_(bucketAtual.acoes.quantidade, bucketAtual.acoes.universo);
    bucketAtual.metas.taxa = gerTaxaPessoas_(bucketAtual.metas.quantidade, bucketAtual.metas.universo);
    bucketAtual.preditivas.taxa = gerTaxaPessoas_(bucketAtual.preditivas.quantidade, bucketAtual.preditivas.universo);
  }

  const porLider = gerOrdenarPorLider_(Object.keys(porLiderMap).map(k => porLiderMap[k]), liderAtual.chaveLider);
  const univMetasFinal = mesAteHoje ? univB6.metas : Number((projeto && projeto.box6 && projeto.box6.kpi && projeto.box6.kpi.previstos) || 0);
  const univPredFinal = mesAteHoje ? univB6.preditivas : Number((projeto && projeto.box6 && projeto.box6.preditiva && projeto.box6.preditiva.previstos) || 0);

  return {
    competencia: competencia,
    acoes: {
      quantidade: acoesItens.length,
      universo: univAcoes,
      taxa: gerTaxaPessoas_(acoesItens.length, univAcoes),
      itens: acoesItens
    },
    metas: {
      quantidade: metas.length,
      universo: univMetasFinal,
      taxa: gerTaxaPessoas_(metas.length, univMetasFinal),
      itens: metas
    },
    preditivas: {
      quantidade: preditivas.length,
      universo: univPredFinal,
      registradas: apontamentosPreditivos,
      taxa: gerTaxaPessoas_(preditivas.length, univPredFinal),
      itens: preditivas
    },
    porLider: porLider,
    conclusoesSemData: items.filter(a => a.status === 'Concluída' && !a.conclusao).length
  };
}

/** Ações únicas; KPIs e preditivas são ocorrências distintas em cada mês. */
function gerRankingPeriodo_(projeto, hoje, opcoesHistoricoOpt) {
  const ctx = gerNormalizarOpcoesPessoas_(projeto, opcoesHistoricoOpt);
  const b6 = (projeto && projeto.box6) || {};
  const meses = (b6.competencias || Object.keys(b6.historico || {})).filter(m => m <= hoje.slice(0, 7)).sort();
  const itens = ((projeto && projeto.aderenciaOriginal) || {}).itens || [];
  const acoesFiltradas = itens.filter(a => a.status === 'Concluída' && a.conclusao && a.conclusao <= hoje);
  const univAcoes = Number((projeto && projeto.acoes && projeto.acoes.validas) || 0);

  const liderAtual = gerResolverLiderAtualProjeto_(projeto, ctx.mapa);
  const porLiderMap = Object.create(null);
  const obterBucket = ident => porLiderMap[ident.chaveLider] || (porLiderMap[ident.chaveLider] = gerCriarBucketLiderPessoas_(ident));
  const bucketAtual = obterBucket(liderAtual);

  const acoesItens = acoesFiltradas.map(a => {
    const item = {
      id: a.id,
      titulo: a.titulo,
      data: a.conclusao,
      valor: a.codigo,
      liderEmail: liderAtual.liderEmail,
      liderNome: liderAtual.liderNome,
      liderVinculado: liderAtual.liderVinculado
    };
    bucketAtual.acoes.quantidade++;
    bucketAtual.acoes.itens.push(item);
    return item;
  });

  let somaUnivMetas = 0;
  let somaUnivPred = 0;
  const temHistoricoCompleto = Boolean(meses.length && b6.historico && meses.every(m => Object.prototype.hasOwnProperty.call(b6.historico, m)));

  const total = {
    competencia: 'TODOS',
    acoes: {
      quantidade: acoesItens.length,
      universo: univAcoes,
      taxa: gerTaxaPessoas_(acoesItens.length, univAcoes),
      itens: acoesItens
    },
    metas: { quantidade: 0, universo: Number((b6.kpi && b6.kpi.previstos) || 0), taxa: null, itens: [] },
    preditivas: { quantidade: 0, universo: Number((b6.preditiva && b6.preditiva.previstos) || 0), registradas: 0, taxa: null, itens: [] },
    porLider: [],
    conclusoesSemData: itens.filter(a => a.status === 'Concluída' && !a.conclusao).length
  };

  meses.forEach(mes => {
    const r = gerRankingProjeto_(projeto, mes, hoje, opcoesHistoricoOpt);
    somaUnivMetas += Number(r.metas.universo || 0);
    somaUnivPred += Number(r.preditivas.universo || 0);
    ['metas', 'preditivas'].forEach(k => {
      total[k].quantidade += r[k].quantidade;
      total[k].itens.push(...r[k].itens);
    });
    total.preditivas.registradas += r.preditivas.registradas;

    (r.porLider || []).forEach(bl => {
      const temParticipacaoMes = bl.acoes.universo > 0 || bl.acoes.quantidade > 0 ||
        bl.metas.universo > 0 || bl.preditivas.universo > 0 ||
        bl.metas.quantidade > 0 || bl.preditivas.quantidade > 0 || bl.preditivas.registradas > 0;
      if (!temParticipacaoMes) return;
      const dest = obterBucket(bl);
      dest.metas.quantidade += bl.metas.quantidade;
      dest.metas.universo += bl.metas.universo;
      dest.metas.itens.push(...bl.metas.itens);
      dest.preditivas.quantidade += bl.preditivas.quantidade;
      dest.preditivas.universo += bl.preditivas.universo;
      dest.preditivas.registradas += bl.preditivas.registradas;
      dest.preditivas.itens.push(...bl.preditivas.itens);
    });
  });

  if (temHistoricoCompleto && (!b6.consolidado || total.metas.universo === 0)) {
    total.metas.universo = somaUnivMetas;
  }
  if (temHistoricoCompleto && (!b6.consolidado || total.preditivas.universo === 0)) {
    total.preditivas.universo = somaUnivPred;
  }
  total.metas.taxa = gerTaxaPessoas_(total.metas.quantidade, total.metas.universo);
  total.preditivas.taxa = gerTaxaPessoas_(total.preditivas.quantidade, total.preditivas.universo);

  bucketAtual.ehLiderAtual = true;
  bucketAtual.acoes.universo = Math.max(bucketAtual.acoes.quantidade, univAcoes);
  bucketAtual.acoes.taxa = gerTaxaPessoas_(bucketAtual.acoes.quantidade, bucketAtual.acoes.universo);
  bucketAtual.metas.universo = Math.max(bucketAtual.metas.universo, bucketAtual.metas.quantidade);
  bucketAtual.metas.taxa = gerTaxaPessoas_(bucketAtual.metas.quantidade, bucketAtual.metas.universo);
  bucketAtual.preditivas.universo = Math.max(bucketAtual.preditivas.universo, bucketAtual.preditivas.quantidade);
  bucketAtual.preditivas.taxa = gerTaxaPessoas_(bucketAtual.preditivas.quantidade, bucketAtual.preditivas.universo);

  total.porLider = gerOrdenarPorLider_(Object.keys(porLiderMap).map(k => porLiderMap[k]), liderAtual.chaveLider);
  return total;
}
