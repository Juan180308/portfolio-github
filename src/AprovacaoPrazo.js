/**
 * AprovacaoPrazo.js
 * Fluxo de aprovação de alterações de prazo pelos gestores (via plataforma e e-mail).
 * Mantém a aba oculta "SolicitacoesPrazo" e integra-se atomicamente com Acoes e Historico.
 */
const PRAZOS_APROV_ = Object.freeze({
  aba: 'SolicitacoesPrazo',
  abaPermissoes: 'GovControlePrazos',
  propSheetId: 'PRAZOS_SHEET_ID',
  propPermSheetId: 'PRAZOS_PERM_SHEET_ID',
  propHmacSecret: 'PRAZOS_HMAC_SECRET',
  cachePermTtlSeg: 60,
  janelaFeedbackDias: 14,
  limiteHistoricoLista: 80,
  colunasPermissoes: Object.freeze([
    'email',
    'nome',
    'perfil',
    'controle_prazos',
    'observacao',
    'atualizado_em',
    'atualizado_por'
  ]),
  colunas: Object.freeze([
    'solicitacao_id',
    'projeto_id',
    'acao_id',
    'acao_codigo',
    'acao_titulo',
    'solicitante_email',
    'solicitante_nome',
    'gestor_carteira_email',
    'gestor_carteira_nome',
    'prazo_original_valor',
    'precisao_prazo_original',
    'prazo_anterior_valor',
    'precisao_prazo_anterior',
    'prazo_solicitado_valor',
    'precisao_prazo_solicitado',
    'justificativa',
    'status',
    'criado_em',
    'decidido_em',
    'decidido_por_email',
    'decidido_por_nome',
    'comentario_decisao',
    'acao_versao_base',
    'evento_criacao_id',
    'evento_decisao_id',
    'email_gestor_status',
    'email_lider_status'
  ])
});

let CACHE_PRAZOS_EXEC_ = null;
let CACHE_PRAZOS_PERM_EXEC_ = null;

function prazosInvalidarCachePermissoes_() {
  CACHE_PRAZOS_PERM_EXEC_ = null;
  try {
    if (typeof CacheService === 'undefined' || !CacheService) return;
    const baseId = typeof ctxGetProp_ === 'function' ? (ctxGetProp_('SPREADSHEET_ID') || '') : '';
    if (baseId) {
      CacheService.getScriptCache().remove('A3_PRAZOS_PERM_V1_' + baseId);
    }
  } catch (_) {}
}

function prazosInvalidarCache_() {
  CACHE_PRAZOS_EXEC_ = null;
  prazosInvalidarCachePermissoes_();
}

function prazosBoolSim_(valor) {
  if (typeof valor === 'boolean') return valor;
  return /^(SIM|S|TRUE|1|YES|ATIVO)$/i.test(String(valor == null ? '' : valor).trim());
}

function prazosInvalidarCachePulso_(baseId) {
  try {
    if (typeof CacheService === 'undefined' || !CacheService || typeof pulsoChaveCacheAtual_ !== 'function') return;
    const key = pulsoChaveCacheAtual_(baseId);
    if (key) CacheService.getScriptCache().remove(key);
  } catch (_) {}
}

function prazosEmailLocalKey_(email) {
  const s = String(email || '').trim().toLowerCase();
  if (!s) return '';
  return s.split('@')[0];
}

function prazosEmailsEquivalentes_(a, b) {
  const ka = prazosEmailLocalKey_(a);
  const kb = prazosEmailLocalKey_(b);
  return Boolean(ka && kb && ka === kb);
}

function prazosEscape_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function prazosFormatar_(valor, precisao) {
  const val = String(valor == null ? '' : valor).trim();
  const prec = String(precisao || '').trim().toUpperCase();
  if (!val) return 'A definir';
  if (prec === 'DIA' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return val.slice(8, 10) + '/' + val.slice(5, 7) + '/' + val.slice(0, 4);
  }
  if (prec === 'MES' && /^\d{4}-\d{2}$/.test(val)) {
    return val.slice(5, 7) + '/' + val.slice(0, 4);
  }
  return val;
}

function prazosCalcularDeltaDias_(precAntes, valAntes, precDepois, valDepois) {
  try {
    if (typeof prazoLimite_ !== 'function') return null;
    const limA = prazoLimite_(precAntes, valAntes);
    const limB = prazoLimite_(precDepois, valDepois);
    if (!limA || !limB) return null;
    if (typeof gerDiasCalendario_ === 'function') {
      return gerDiasCalendario_(limA, limB);
    }
    const a = limA.split('-').map(Number);
    const b = limB.split('-').map(Number);
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
  } catch (_) {
    return null;
  }
}

function prazosRotuloStatus_(status) {
  return ({
    PENDENTE: 'Pendente',
    APROVADA: 'Aprovada',
    REJEITADA: 'Recusada',
    CANCELADA: 'Cancelada'
  })[status] || String(status || '');
}

function prazosDto_(r) {
  if (!r) return null;
  const delta = prazosCalcularDeltaDias_(
    r.precisao_prazo_anterior,
    r.prazo_anterior_valor,
    r.precisao_prazo_solicitado,
    r.prazo_solicitado_valor
  );
  let direcao = 'DEFINICAO';
  if (delta != null) {
    direcao = delta > 0 ? 'POSTERGACAO' : (delta < 0 ? 'ANTECIPACAO' : 'AJUSTE');
  }
  return {
    solicitacao_id: String(r.solicitacao_id || ''),
    projeto_id: String(r.projeto_id || ''),
    acao_id: String(r.acao_id || ''),
    acao_codigo: String(r.acao_codigo || ''),
    acao_titulo: String(r.acao_titulo || ''),
    solicitante_email: String(r.solicitante_email || ''),
    solicitante_nome: String(r.solicitante_nome || ''),
    gestor_carteira_email: String(r.gestor_carteira_email || ''),
    gestor_carteira_nome: String(r.gestor_carteira_nome || ''),
    prazo_original_valor: String(r.prazo_original_valor || ''),
    precisao_prazo_original: String(r.precisao_prazo_original || ''),
    prazo_original_fmt: prazosFormatar_(r.prazo_original_valor, r.precisao_prazo_original),
    prazo_anterior_valor: String(r.prazo_anterior_valor || ''),
    precisao_prazo_anterior: String(r.precisao_prazo_anterior || ''),
    prazo_anterior_fmt: prazosFormatar_(r.prazo_anterior_valor, r.precisao_prazo_anterior),
    prazo_solicitado_valor: String(r.prazo_solicitado_valor || ''),
    precisao_prazo_solicitado: String(r.precisao_prazo_solicitado || ''),
    prazo_solicitado_fmt: prazosFormatar_(r.prazo_solicitado_valor, r.precisao_prazo_solicitado),
    delta_dias: delta,
    direcao: direcao,
    justificativa: String(r.justificativa || ''),
    status: String(r.status || 'PENDENTE'),
    status_rotulo: prazosRotuloStatus_(r.status),
    criado_em: String(r.criado_em || ''),
    decidido_em: String(r.decidido_em || ''),
    decidido_por_email: String(r.decidido_por_email || ''),
    decidido_por_nome: String(r.decidido_por_nome || ''),
    comentario_decisao: String(r.comentario_decisao || ''),
    acao_versao_base: Number(r.acao_versao_base) || null
  };
}

function prazosObterSheetIdSeExistir_(baseId) {
  const raw = ctxGetProp_(PRAZOS_APROV_.propSheetId);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.baseId === baseId && Number.isInteger(parsed.sheetId)) {
        return parsed.sheetId;
      }
    } catch (_) {}
  }
  const meta = Sheets.Spreadsheets.get(baseId, { fields: 'sheets(properties(sheetId,title))' });
  const found = (meta.sheets || []).find(s => s && s.properties && s.properties.title === PRAZOS_APROV_.aba);
  if (!found || !found.properties || !Number.isInteger(found.properties.sheetId)) {
    return null;
  }
  const sheetId = found.properties.sheetId;
  ctxSetProp_(PRAZOS_APROV_.propSheetId, JSON.stringify({ baseId: baseId, sheetId: sheetId }));
  return sheetId;
}

/** Deve ser chamada dentro de comBloqueio_(). */
function prazosGarantirAba_(baseId) {
  const meta = Sheets.Spreadsheets.get(baseId, { fields: 'sheets(properties(sheetId,title))' });
  const sheets = meta.sheets || [];
  const existente = sheets.find(s => s && s.properties && s.properties.title === PRAZOS_APROV_.aba);
  if (existente && existente.properties && Number.isInteger(existente.properties.sheetId)) {
    const sheetId = existente.properties.sheetId;
    ctxSetProp_(PRAZOS_APROV_.propSheetId, JSON.stringify({ baseId: baseId, sheetId: sheetId }));
    const res = Sheets.Spreadsheets.Values.batchGet(baseId, {
      ranges: ["'" + PRAZOS_APROV_.aba + "'!A1:AA1"],
      valueRenderOption: 'UNFORMATTED_VALUE'
    });
    const header = (((res.valueRanges || [])[0] || {}).values || [])[0] || [];
    if (!header.length) {
      Sheets.Spreadsheets.batchUpdate({
        requests: [{
          updateCells: {
            start: { sheetId: sheetId, rowIndex: 0, columnIndex: 0 },
            rows: [linha_(PRAZOS_APROV_.colunas, Object.fromEntries(PRAZOS_APROV_.colunas.map(c => [c, c])))],
            fields: 'userEnteredValue'
          }
        }]
      }, baseId);
    } else if (header.length !== PRAZOS_APROV_.colunas.length || PRAZOS_APROV_.colunas.some((c, idx) => header[idx] !== c)) {
      falhar_('BASE_INVALIDA', 'A estrutura da aba de solicitações de prazo foi alterada. Contate a equipe técnica.');
    }
    return sheetId;
  }

  const nextId = Math.max(0, ...sheets.map(s => (s && s.properties && Number(s.properties.sheetId)) || 0)) + 1;
  const cabecalho = Object.fromEntries(PRAZOS_APROV_.colunas.map(c => [c, c]));
  Sheets.Spreadsheets.batchUpdate({
    requests: [
      {
        addSheet: {
          properties: {
            sheetId: nextId,
            title: PRAZOS_APROV_.aba,
            hidden: true,
            gridProperties: {
              rowCount: 1000,
              columnCount: PRAZOS_APROV_.colunas.length,
              frozenRowCount: 1
            }
          }
        }
      },
      {
        appendCells: {
          sheetId: nextId,
          rows: [linha_(PRAZOS_APROV_.colunas, cabecalho)],
          fields: 'userEnteredValue'
        }
      }
    ]
  }, baseId);
  ctxSetProp_(PRAZOS_APROV_.propSheetId, JSON.stringify({ baseId: baseId, sheetId: nextId }));
  CACHE_PRAZOS_EXEC_ = [];
  return nextId;
}

function prazosObterSheetIdPermissoesSeExistir_(baseId) {
  const raw = ctxGetProp_(PRAZOS_APROV_.propPermSheetId);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.baseId === baseId && Number.isInteger(parsed.sheetId)) {
        return parsed.sheetId;
      }
    } catch (_) {}
  }
  const meta = Sheets.Spreadsheets.get(baseId, { fields: 'sheets(properties(sheetId,title))' });
  const found = (meta.sheets || []).find(s => s && s.properties && s.properties.title === PRAZOS_APROV_.abaPermissoes);
  if (!found || !found.properties || !Number.isInteger(found.properties.sheetId)) {
    return null;
  }
  const sheetId = found.properties.sheetId;
  ctxSetProp_(PRAZOS_APROV_.propPermSheetId, JSON.stringify({ baseId: baseId, sheetId: sheetId }));
  return sheetId;
}

function prazosLinhasSeedPermissoes_(usuarios, agoraOpt, autorOpt) {
  const agora = agoraOpt || agora_();
  const autor = autorOpt || 'sistema@verticeooh.com.br';
  const ativos = (usuarios || []).filter(u => u && ativo_(u.ativo));
  ativos.sort((a, b) => {
    const pa = String(a.perfil || '').trim().toUpperCase() === 'GESTAO' ? 0 : 1;
    const pb = String(b.perfil || '').trim().toUpperCase() === 'GESTAO' ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return String(a.nome || a.email || '').localeCompare(String(b.nome || b.email || ''), 'pt-BR');
  });
  const vistos = new Set();
  const rows = [];
  ativos.forEach(u => {
    const email = String(u.email || '').trim().toLowerCase();
    const key = prazosEmailLocalKey_(email);
    if (!email || !key || vistos.has(key)) return;
    vistos.add(key);
    const perfil = String(u.perfil || '').trim().toUpperCase();
    rows.push({
      email: email,
      nome: String(u.nome || '').trim(),
      perfil: perfil,
      controle_prazos: perfil === 'GESTAO' ? 'SIM' : 'NAO',
      observacao: 'Padrão inicial (' + perfil + ')',
      atualizado_em: agora,
      atualizado_por: autor
    });
  });
  return rows;
}

/** Deve ser chamada dentro de comBloqueio_(). */
function prazosGarantirAbaPermissoesInterno_(baseId, usuariosOpt) {
  const cols = PRAZOS_APROV_.colunasPermissoes;
  const meta = Sheets.Spreadsheets.get(baseId, { fields: 'sheets(properties(sheetId,title))' });
  const sheets = meta.sheets || [];
  const existente = sheets.find(s => s && s.properties && s.properties.title === PRAZOS_APROV_.abaPermissoes);
  const cabecalhoObj = Object.fromEntries(cols.map(c => [c, c]));
  const agora = agora_();
  let autor = 'sistema@verticeooh.com.br';
  try {
    const ativoEmail = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    if (ativoEmail) autor = ativoEmail;
  } catch (_) {}

  if (existente && existente.properties && Number.isInteger(existente.properties.sheetId)) {
    const sheetId = existente.properties.sheetId;
    ctxSetProp_(PRAZOS_APROV_.propPermSheetId, JSON.stringify({ baseId: baseId, sheetId: sheetId }));
    const res = Sheets.Spreadsheets.Values.batchGet(baseId, {
      ranges: ["'" + PRAZOS_APROV_.abaPermissoes + "'!1:5"],
      valueRenderOption: 'UNFORMATTED_VALUE'
    });
    const linhas = ((res.valueRanges || [])[0] || {}).values || [];
    const hasHeader = linhas.length > 0 && linhas[0] && String(linhas[0][0] || '').trim() === cols[0];
    const hasData = linhas.length > 1 && linhas.slice(1).some(r => r && r.some(c => String(c == null ? '' : c).trim() !== ''));
    if (!hasHeader || !hasData) {
      const usuarios = Array.isArray(usuariosOpt) ? usuariosOpt : (lerTabelas_(['Usuarios']).Usuarios || []);
      const seedRows = prazosLinhasSeedPermissoes_(usuarios, agora, autor);
      const allRows = [linha_(cols, cabecalhoObj)].concat(seedRows.map(r => linha_(cols, r)));
      Sheets.Spreadsheets.batchUpdate({
        requests: [{
          updateCells: {
            start: { sheetId: sheetId, rowIndex: 0, columnIndex: 0 },
            rows: allRows,
            fields: 'userEnteredValue'
          }
        }]
      }, baseId);
      prazosInvalidarCachePermissoes_();
    }
    return sheetId;
  }

  const nextId = Math.max(0, ...sheets.map(s => (s && s.properties && Number(s.properties.sheetId)) || 0)) + 1;
  const usuarios = Array.isArray(usuariosOpt) ? usuariosOpt : (lerTabelas_(['Usuarios']).Usuarios || []);
  const seedRows = prazosLinhasSeedPermissoes_(usuarios, agora, autor);
  const allRows = [linha_(cols, cabecalhoObj)].concat(seedRows.map(r => linha_(cols, r)));

  Sheets.Spreadsheets.batchUpdate({
    requests: [
      {
        addSheet: {
          properties: {
            sheetId: nextId,
            title: PRAZOS_APROV_.abaPermissoes,
            hidden: false,
            gridProperties: {
              rowCount: 200,
              columnCount: Math.max(12, cols.length + 4),
              frozenRowCount: 1
            }
          }
        }
      },
      {
        appendCells: {
          sheetId: nextId,
          rows: allRows,
          fields: 'userEnteredValue'
        }
      }
    ]
  }, baseId);
  ctxSetProp_(PRAZOS_APROV_.propPermSheetId, JSON.stringify({ baseId: baseId, sheetId: nextId }));
  prazosInvalidarCachePermissoes_();
  return nextId;
}

function prazosGarantirAbaPermissoes_(baseId, usuariosOpt) {
  const existente = prazosObterSheetIdPermissoesSeExistir_(baseId);
  if (Number.isInteger(existente)) return existente;
  return comBloqueio_(() => prazosGarantirAbaPermissoesInterno_(baseId, usuariosOpt));
}

function prazosSincronizarUsuariosPermissoes() {
  return comBloqueio_(() => {
    const cfg = configuracao_();
    const sheetId = prazosGarantirAbaPermissoesInterno_(cfg.id, null);
    const cols = PRAZOS_APROV_.colunasPermissoes;
    const perm = prazosLerPermissoes_(true);
    const chavesExistentes = new Set(
      (perm.registros || []).map(r => prazosEmailLocalKey_(r.email)).filter(Boolean)
    );
    const usuarios = lerTabelas_(['Usuarios']).Usuarios || [];
    const agora = agora_();
    let autor = 'sistema@verticeooh.com.br';
    try {
      const ativoEmail = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
      if (ativoEmail) autor = ativoEmail;
    } catch (_) {}

    const novos = [];
    prazosLinhasSeedPermissoes_(usuarios, agora, autor).forEach(r => {
      const key = prazosEmailLocalKey_(r.email);
      if (key && !chavesExistentes.has(key)) {
        chavesExistentes.add(key);
        novos.push(r);
      }
    });

    if (novos.length) {
      Sheets.Spreadsheets.batchUpdate({
        requests: [{
          appendCells: {
            sheetId: sheetId,
            rows: novos.map(r => linha_(cols, r)),
            fields: 'userEnteredValue'
          }
        }]
      }, cfg.id);
      prazosInvalidarCachePermissoes_();
    }
    return { adicionados: novos.length };
  });
}

function prazosLerPermissoes_(forcarLeitura) {
  const cfg = configuracao_();
  if (!forcarLeitura && CACHE_PRAZOS_PERM_EXEC_ && CACHE_PRAZOS_PERM_EXEC_.baseId === cfg.id) {
    return {
      existe: CACHE_PRAZOS_PERM_EXEC_.existe,
      registros: clonarLinhasTabela_(CACHE_PRAZOS_PERM_EXEC_.registros)
    };
  }

  const cacheKey = 'A3_PRAZOS_PERM_V1_' + cfg.id;
  if (!forcarLeitura) {
    try {
      if (typeof CacheService !== 'undefined' && CacheService) {
        const raw = CacheService.getScriptCache().get(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.registros)) {
            CACHE_PRAZOS_PERM_EXEC_ = {
              baseId: cfg.id,
              existe: Boolean(parsed.existe),
              registros: parsed.registros
            };
            return {
              existe: CACHE_PRAZOS_PERM_EXEC_.existe,
              registros: clonarLinhasTabela_(CACHE_PRAZOS_PERM_EXEC_.registros)
            };
          }
        }
      }
    } catch (_) {}
  }

  let sheetId = prazosObterSheetIdPermissoesSeExistir_(cfg.id);
  if (!Number.isInteger(sheetId)) {
    CACHE_PRAZOS_PERM_EXEC_ = { baseId: cfg.id, existe: false, registros: [] };
    return { existe: false, registros: [] };
  }

  let resp = null;
  try {
    resp = Sheets.Spreadsheets.Values.batchGet(cfg.id, {
      ranges: ["'" + PRAZOS_APROV_.abaPermissoes + "'!A:G"],
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING'
    });
  } catch (err) {
    ctxDeleteProp_(PRAZOS_APROV_.propPermSheetId);
    sheetId = prazosObterSheetIdPermissoesSeExistir_(cfg.id);
    if (!Number.isInteger(sheetId)) {
      CACHE_PRAZOS_PERM_EXEC_ = { baseId: cfg.id, existe: false, registros: [] };
      return { existe: false, registros: [] };
    }
    resp = Sheets.Spreadsheets.Values.batchGet(cfg.id, {
      ranges: ["'" + PRAZOS_APROV_.abaPermissoes + "'!A:G"],
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING'
    });
  }

  const linhas = ((resp.valueRanges || [])[0] || {}).values || [];
  if (!linhas.length) {
    CACHE_PRAZOS_PERM_EXEC_ = { baseId: cfg.id, existe: true, registros: [] };
    return { existe: true, registros: [] };
  }

  const header = (linhas[0] || []).map(h => String(h == null ? '' : h).trim().toLowerCase());
  const posEmail = header.indexOf('email') >= 0 ? header.indexOf('email') : 0;
  const posNome = header.indexOf('nome') >= 0 ? header.indexOf('nome') : 1;
  const posPerfil = header.indexOf('perfil') >= 0 ? header.indexOf('perfil') : 2;
  const posCtrl = header.indexOf('controle_prazos') >= 0 ? header.indexOf('controle_prazos') : 3;
  const posObs = header.indexOf('observacao') >= 0 ? header.indexOf('observacao') : 4;

  const registros = [];
  linhas.slice(1).forEach((row, idx) => {
    if (!row || !row.some(c => String(c == null ? '' : c).trim() !== '')) return;
    const email = String(row[posEmail] == null ? '' : row[posEmail]).trim().toLowerCase();
    if (!email) return;
    registros.push({
      _linha: idx + 1,
      email: email,
      nome: String(row[posNome] == null ? '' : row[posNome]).trim(),
      perfil: String(row[posPerfil] == null ? '' : row[posPerfil]).trim().toUpperCase(),
      controle_prazos: prazosBoolSim_(row[posCtrl]),
      observacao: String(row[posObs] == null ? '' : row[posObs]).trim()
    });
  });

  CACHE_PRAZOS_PERM_EXEC_ = { baseId: cfg.id, existe: true, registros: registros };
  try {
    if (typeof CacheService !== 'undefined' && CacheService) {
      CacheService.getScriptCache().put(
        cacheKey,
        JSON.stringify({ existe: true, registros: registros }),
        PRAZOS_APROV_.cachePermTtlSeg
      );
    }
  } catch (_) {}

  return { existe: true, registros: clonarLinhasTabela_(registros) };
}

function prazosUsuarioPodeControlar_(usuario, usuariosOpt) {
  if (!usuario || !usuario.email) return false;
  const perm = prazosLerPermissoes_(false);
  if (perm.existe && perm.registros.length > 0) {
    const encontrado = perm.registros.find(r => prazosEmailsEquivalentes_(r.email, usuario.email));
    return Boolean(encontrado && encontrado.controle_prazos);
  }
  return usuario.perfil === 'GESTAO';
}

function prazosListarAprovadoresAtivos_(usuarios) {
  const perm = prazosLerPermissoes_(false);
  const usarTabela = perm.existe && perm.registros.length > 0;
  const chavesHabilitadas = new Set();
  if (usarTabela) {
    perm.registros.forEach(r => {
      if (r && r.controle_prazos) {
        const key = prazosEmailLocalKey_(r.email);
        if (key) chavesHabilitadas.add(key);
      }
    });
  }

  const aprovadores = [];
  const vistas = new Set();
  (usuarios || []).forEach(u => {
    if (!u || !ativo_(u.ativo)) return;
    const email = String(u.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const key = prazosEmailLocalKey_(email);
    if (!key || vistas.has(key)) return;
    const autorizado = usarTabela
      ? chavesHabilitadas.has(key)
      : String(u.perfil || '').trim().toUpperCase() === 'GESTAO';
    if (!autorizado) return;
    vistas.add(key);
    aprovadores.push({ email: email, nome: String(u.nome || '').trim() || key });
  });
  return aprovadores;
}

/**
 * Leitura tolerante da aba SolicitacoesPrazo.
 * Se a aba ainda não existir na planilha, retorna [] sem criar nem falhar.
 * Convenção de _linha: 0-based (primeira linha de dados = 1), igual a lerTabelas_() em Código.js.
 */
function prazosLerRegistros_(forcar) {
  if (!forcar && Array.isArray(CACHE_PRAZOS_EXEC_)) {
    return clonarLinhasTabela_(CACHE_PRAZOS_EXEC_);
  }
  const cfg = configuracao_();
  const sheetId = prazosObterSheetIdSeExistir_(cfg.id);
  if (!Number.isInteger(sheetId)) {
    CACHE_PRAZOS_EXEC_ = [];
    return [];
  }
  const resp = Sheets.Spreadsheets.Values.batchGet(cfg.id, {
    ranges: ["'" + PRAZOS_APROV_.aba + "'!A:AA"],
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'FORMATTED_STRING'
  });
  const linhas = ((resp.valueRanges || [])[0] || {}).values || [];
  if (!linhas.length) {
    CACHE_PRAZOS_EXEC_ = [];
    return [];
  }
  const cols = PRAZOS_APROV_.colunas;
  if (linhas[0].length !== cols.length || cols.some((c, i) => linhas[0][i] !== c)) {
    falhar_('BASE_INVALIDA', 'A estrutura da base de solicitações de prazo foi alterada. Contate a equipe técnica.');
  }
  const registros = linhas.slice(1).map((valores, i) => {
    const obj = { _linha: i + 1 };
    cols.forEach((col, j) => {
      obj[col] = valores[j] == null ? '' : valores[j];
    });
    return obj;
  }).filter(r => cols.some(c => r[c] !== ''));
  CACHE_PRAZOS_EXEC_ = registros;
  return clonarLinhasTabela_(registros);
}

function prazosIndexarPorAcao_(registros, hojeOpt) {
  const pendentesPorAcao = Object.create(null);
  const ultimasDecisoesPorAcao = Object.create(null);
  const refHoje = hojeOpt || hoje_();
  const limiteMs = Date.parse(refHoje + 'T23:59:59Z') - (PRAZOS_APROV_.janelaFeedbackDias * 86400000);

  (registros || []).forEach(r => {
    const aid = String(r && r.acao_id ? r.acao_id : '');
    if (!aid) return;
    if (r.status === 'PENDENTE') {
      const atual = pendentesPorAcao[aid];
      if (!atual || String(r.criado_em || '') > String(atual.criado_em || '')) {
        pendentesPorAcao[aid] = prazosDto_(r);
      }
    } else if (r.status === 'APROVADA' || r.status === 'REJEITADA') {
      const dtMs = Date.parse(String(r.decidido_em || r.criado_em || ''));
      if (Number.isFinite(dtMs) && dtMs >= limiteMs) {
        const atualDec = ultimasDecisoesPorAcao[aid];
        if (!atualDec || String(r.decidido_em || '') > String(atualDec.decidido_em || '')) {
          ultimasDecisoesPorAcao[aid] = prazosDto_(r);
        }
      }
    }
  });
  return { pendentesPorAcao: pendentesPorAcao, ultimasDecisoesPorAcao: ultimasDecisoesPorAcao };
}

function prazosAnexarEmAcoes_(acoes) {
  if (!Array.isArray(acoes) || !acoes.length) return acoes;
  const registros = prazosLerRegistros_(false);
  if (!registros.length) {
    acoes.forEach(a => {
      a.solicitacao_prazo_pendente = null;
      a.ultima_decisao_prazo = null;
    });
    return acoes;
  }
  const idx = prazosIndexarPorAcao_(registros, hoje_());
  acoes.forEach(a => {
    a.solicitacao_prazo_pendente = idx.pendentesPorAcao[a.acao_id] || null;
    a.ultima_decisao_prazo = a.solicitacao_prazo_pendente ? null : (idx.ultimasDecisoesPorAcao[a.acao_id] || null);
  });
  return acoes;
}

function prazosGarantirSegredoHmacInterno_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty(PRAZOS_APROV_.propHmacSecret);
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty(PRAZOS_APROV_.propHmacSecret, secret);
  }
  return secret;
}

function prazosObterSegredoHmac_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty(PRAZOS_APROV_.propHmacSecret);
  if (secret) return secret;
  const lock = LockService.getScriptLock();
  if (lock.tryLock(5000)) {
    try {
      return prazosGarantirSegredoHmacInterno_();
    } finally {
      lock.releaseLock();
    }
  }
  return prazosGarantirSegredoHmacInterno_();
}

function prazosAssinarToken_(solicitacaoId) {
  const secret = prazosObterSegredoHmac_();
  const bytes = Utilities.computeHmacSha256Signature(String(solicitacaoId), secret, Utilities.Charset.UTF_8);
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

function prazosCompararConstante_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length || !sa.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function prazosValidarToken_(solicitacaoId, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) return false;
  return prazosCompararConstante_(prazosAssinarToken_(solicitacaoId).toLowerCase(), token.toLowerCase());
}

function prazosUrlWebApp_() {
  const propUrl = PropertiesService.getScriptProperties().getProperty('WEBAPP_URL');
  if (propUrl && /^https:\/\//i.test(propUrl)) return propUrl.trim();
  if (typeof ALERTAS_A3_ !== 'undefined' && ALERTAS_A3_ && ALERTAS_A3_.url && /^https:\/\//i.test(ALERTAS_A3_.url)) {
    return ALERTAS_A3_.url;
  }
  try {
    const svcUrl = ScriptApp.getService().getUrl();
    if (svcUrl && /^https:\/\//i.test(svcUrl)) return svcUrl;
  } catch (_) {}
  return '';
}

function prazosResolverDestinatariosGestores_(projetoId, usuarios) {
  if (typeof ehProjetoTreino_ === 'function' && ehProjetoTreino_(projetoId)) {
    const tecnico = (typeof INSTALACAO_ !== 'undefined' && INSTALACAO_ && INSTALACAO_.emailTecnico)
      ? String(INSTALACAO_.emailTecnico).trim().toLowerCase()
      : 'arquitetura.dados@verticeooh.com.br';
  return { to: tecnico, toNome: 'Governança A3', ccList: [] };
  }
  const lista = prazosListarAprovadoresAtivos_(usuarios);
  if (!lista.length) {
    return { to: '', toNome: 'Controle de Prazos', ccList: [] };
  }
  const primario = lista[0];
  const ccList = lista.slice(1).map(g => g.email);
  return { to: primario.email, toNome: primario.nome, ccList: ccList };
}

/**
 * Prepara criação de solicitação de prazo dentro de comBloqueio_().
 * Não executa envio de e-mail dentro do lock.
 */
function prazosPrepararCriacaoInterna_(t, usuario, projeto, registroAcao, prazoObj, justificativa, versaoBase) {
  if (!prazoObj || typeof prazoObj !== 'object' || Array.isArray(prazoObj)) {
    falhar_('DADOS_INVALIDOS', 'Informe o novo prazo desejado.');
  }
  semCamposExtras_(prazoObj, ['precisao', 'valor']);
  validarPrazo_(prazoObj.precisao, prazoObj.valor);
  if (prazoObj.precisao === 'TEXTO') {
    falhar_('DADOS_INVALIDOS', 'Informe uma data exata ou mês/ano para a solicitação de novo prazo.');
  }
  if (
    String(prazoObj.valor || '') === String(registroAcao.prazo_atual_valor || '') &&
    String(prazoObj.precisao || '') === String(registroAcao.precisao_prazo_atual || '')
  ) {
    falhar_('DADOS_INVALIDOS', 'O novo prazo solicitado é igual ao prazo atual da ação.');
  }

  const existentes = prazosLerRegistros_(true);
  const pendente = existentes.find(r => r.acao_id === registroAcao.acao_id && r.status === 'PENDENTE');
  if (pendente) {
    falhar_('CONFLITO', 'Já existe uma solicitação de alteração de prazo pendente para esta ação (' + prazosFormatar_(pendente.prazo_solicitado_valor, pendente.precisao_prazo_solicitado) + '). Cancele a solicitação atual antes de enviar outra.');
  }

  const cfg = configuracao_();
  const sheetId = prazosGarantirAba_(cfg.id);
  prazosGarantirSegredoHmacInterno_();

  const gestores = prazosResolverDestinatariosGestores_(projeto.projeto_id, t.Usuarios);
  const agora = agora_();
  const solicitacaoId = 'SP-' + Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
  const eventoId = Utilities.getUuid();

  const rowObj = {
    solicitacao_id: solicitacaoId,
    projeto_id: projeto.projeto_id,
    acao_id: registroAcao.acao_id,
    acao_codigo: String(registroAcao.codigo_original || ''),
    acao_titulo: String(registroAcao.titulo || ''),
    solicitante_email: usuario.email,
    solicitante_nome: usuario.nome,
    gestor_carteira_email: gestores.to,
    gestor_carteira_nome: gestores.toNome,
    prazo_original_valor: String(registroAcao.prazo_original_valor || ''),
    precisao_prazo_original: String(registroAcao.precisao_prazo_original || ''),
    prazo_anterior_valor: String(registroAcao.prazo_atual_valor || ''),
    precisao_prazo_anterior: String(registroAcao.precisao_prazo_atual || ''),
    prazo_solicitado_valor: String(prazoObj.valor || ''),
    precisao_prazo_solicitado: String(prazoObj.precisao || ''),
    justificativa: justificativa,
    status: 'PENDENTE',
    criado_em: agora,
    decidido_em: '',
    decidido_por_email: '',
    decidido_por_nome: '',
    comentario_decisao: '',
    acao_versao_base: Number(versaoBase) || Number(registroAcao.versao) || 1,
    evento_criacao_id: eventoId,
    evento_decisao_id: '',
    email_gestor_status: gestores.to ? 'PENDENTE' : 'SEM_DESTINATARIO',
    email_lider_status: ''
  };

  const historicoEvento = {
    evento_id: eventoId,
    projeto_id: projeto.projeto_id,
    acao_id: registroAcao.acao_id,
    autor_email: usuario.email,
    autor_nome: usuario.nome,
    data_hora: agora,
    tipo: 'PRAZO_SOLICITADO',
    valores_antes: JSON.stringify({
      prazo_atual_valor: registroAcao.prazo_atual_valor,
      precisao_prazo_atual: registroAcao.precisao_prazo_atual,
      versao: Number(versaoBase) || Number(registroAcao.versao) || 1
    }),
    valores_depois: JSON.stringify({
      solicitacao_id: solicitacaoId,
      prazo_solicitado_valor: prazoObj.valor,
      precisao_prazo_solicitado: prazoObj.precisao,
      status_solicitacao: 'PENDENTE',
      gestor_carteira_email: gestores.to
    }),
    comentario: justificativa
  };

  return {
    sheetId: sheetId,
    rowObj: rowObj,
    historicoEvento: historicoEvento,
    emailTarefa: {
      solicitacaoId: solicitacaoId,
      projetoId: projeto.projeto_id,
      projetoNome: String(projeto.nome || projeto.projeto_id),
      dto: prazosDto_(rowObj),
      to: gestores.to,
      toNome: gestores.toNome,
      ccList: gestores.ccList
    }
  };
}

function prazosAtualizarStatusEmail_(solicitacaoId, campo, valor) {
  try {
    comBloqueio_(() => {
      const cfg = configuracao_();
      const sheetId = prazosObterSheetIdSeExistir_(cfg.id);
      if (!Number.isInteger(sheetId)) return;
      const rows = prazosLerRegistros_(true);
      const row = rows.find(r => r.solicitacao_id === solicitacaoId);
      if (!row) return;
      const next = Object.assign({}, row);
      next[campo] = valor;
      Sheets.Spreadsheets.batchUpdate({
        requests: [{
          updateCells: {
            start: { sheetId: sheetId, rowIndex: row._linha, columnIndex: 0 },
            rows: [linha_(PRAZOS_APROV_.colunas, next)],
            fields: 'userEnteredValue'
          }
        }]
      }, cfg.id);
      prazosInvalidarCache_();
    });
  } catch (err) {
    console.error('Falha ao atualizar status de e-mail de prazo [' + solicitacaoId + ']: ' + err);
  }
}

function prazosRotuloDeltaTexto_(dto) {
  if (!dto || dto.delta_dias == null) return 'Replanejamento';
  if (dto.delta_dias > 0) return '+' + dto.delta_dias + ' dia' + (dto.delta_dias === 1 ? '' : 's') + ' (postergação)';
  if (dto.delta_dias < 0) return dto.delta_dias + ' dia' + (dto.delta_dias === -1 ? '' : 's') + ' (antecipação)';
  return 'Mesma data limite';
}

function prazosEnviarEmailSolicitacaoSeguro_(emailTarefa) {
  if (!emailTarefa || !emailTarefa.to) return;
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    prazosAtualizarStatusEmail_(emailTarefa.solicitacaoId, 'email_gestor_status', 'SIMULADO_DEMO');
    return;
  }
  try {
    const dto = emailTarefa.dto;
    const esc = prazosEscape_;
    const baseUrl = prazosUrlWebApp_();
    const token = prazosAssinarToken_(emailTarefa.solicitacaoId);
    const linkAprovar = baseUrl ? (baseUrl + '?acao=prazo&id=' + encodeURIComponent(emailTarefa.solicitacaoId) + '&token=' + encodeURIComponent(token) + '&intencao=aprovar') : '';
    const linkRecusar = baseUrl ? (baseUrl + '?acao=prazo&id=' + encodeURIComponent(emailTarefa.solicitacaoId) + '&token=' + encodeURIComponent(token) + '&intencao=recusar') : '';
    const codigoProj = typeof alertasA3Codigo_ === 'function' ? alertasA3Codigo_(emailTarefa.projetoId) : emailTarefa.projetoId;
    const deltaTxt = prazosRotuloDeltaTexto_(dto);
    const quando = Utilities.formatDate(new Date(dto.criado_em), APP_.fuso, 'dd/MM/yyyy HH:mm') + ' (Brasília)';
    const subject = ('[A3] ' + codigoProj + ' — Solicitação de novo prazo: ' + (dto.acao_codigo || dto.acao_id)).replace(/[\r\n]/g, ' ').slice(0, 220);

    const bodyLines = [
      'Olá, ' + (emailTarefa.toNome ? emailTarefa.toNome.split(/\s+/)[0] : 'responsável') + '.',
      '',
      'Um usuário solicitou alteração de prazo em uma ação do plano A3 e aguarda autorização do controle de prazos.',
      '',
      'Projeto: ' + emailTarefa.projetoNome,
      'Ação: ' + (dto.acao_codigo ? dto.acao_codigo + ' · ' : '') + dto.acao_titulo,
      'Solicitante: ' + dto.solicitante_nome + ' (' + dto.solicitante_email + ')',
      'Data do pedido: ' + quando,
      '',
      'Prazo original (baseline): ' + dto.prazo_original_fmt,
      'Prazo atual vigente: ' + dto.prazo_anterior_fmt,
      'Novo prazo solicitado: ' + dto.prazo_solicitado_fmt + ' (' + deltaTxt + ')',
      '',
      'Justificativa do líder:',
      dto.justificativa,
      ''
    ];
    if (linkAprovar) {
      bodyLines.push('Aprovar solicitação: ' + linkAprovar);
      bodyLines.push('Recusar solicitação: ' + linkRecusar);
    }
    if (baseUrl) {
      bodyLines.push('Abrir Plataforma A3: ' + baseUrl);
    }
    bodyLines.push('', 'Protocolo: ' + emailTarefa.solicitacaoId);

    const corDelta = dto.delta_dias != null && dto.delta_dias > 0 ? '#fa4b00' : '#0284c7';
    const botoesHtml = linkAprovar
      ? '<div style="margin:24px 0 18px">' +
          '<a href="' + esc(linkAprovar) + '" style="display:inline-block;padding:13px 22px;background:#12805c;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;margin:0 10px 10px 0">✓ Aprovar novo prazo</a>' +
          '<a href="' + esc(linkRecusar) + '" style="display:inline-block;padding:13px 20px;background:#ffffff;color:#c9372c;border:1px solid #e2a49f;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;margin:0 0 10px 0">✕ Recusar solicitação</a>' +
        '</div>'
      : '';

    const htmlBody =
      '<div style="background:#f3f4f6;padding:24px;font-family:Arial,sans-serif;color:#1e293b">' +
        '<div style="max-width:700px;margin:auto;background:#ffffff;border:1px solid #e2e5ea;border-radius:16px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.06)">' +
          '<div style="padding:26px 28px;background:#181b20;color:#ffffff;border-top:5px solid #fa4b00">' +
            '<div style="color:#ff8b54;font-size:11px;letter-spacing:2px;font-weight:700">verticeooh · PLATAFORMA A3 · AUTORIZAÇÃO DE PRAZO</div>' +
            '<h1 style="font-size:21px;margin:12px 0 4px;color:#ffffff;line-height:1.3">Solicitação de alteração de prazo</h1>' +
            '<div style="font-size:13px;color:#cbd5e1">' + esc(emailTarefa.projetoNome) + '</div>' +
          '</div>' +
          '<div style="padding:26px 28px">' +
            '<p style="margin:0 0 14px;font-size:14px;line-height:1.5">Olá, <b>' + esc(emailTarefa.toNome || 'Controle de Prazos') + '</b>. <b>' + esc(dto.solicitante_nome) + '</b> solicitou alteração de prazo para a ação abaixo. O prazo atual continua vigente até decisão de um responsável pelo controle de prazos.</p>' +
            '<div style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:18px">' +
              '<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.7px">Ação · ' + esc(dto.acao_codigo || dto.acao_id) + '</div>' +
              '<div style="font-size:15px;font-weight:700;color:#0f172a;margin-top:4px">' + esc(dto.acao_titulo) + '</div>' +
              '<div style="font-size:12px;color:#64748b;margin-top:6px">Pedido em ' + esc(quando) + '</div>' +
            '</div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">' +
              '<thead><tr style="background:#fff0e8;text-align:left"><th style="padding:10px 12px;color:#475569">Prazo original</th><th style="padding:10px 12px;color:#475569">Prazo atual</th><th style="padding:10px 12px;color:#475569">Novo prazo solicitado</th></tr></thead>' +
              '<tbody><tr>' +
                '<td style="padding:12px;color:#475569">' + esc(dto.prazo_original_fmt) + '</td>' +
                '<td style="padding:12px;font-weight:600;color:#0f172a">' + esc(dto.prazo_anterior_fmt) + '</td>' +
                '<td style="padding:12px;font-weight:700;color:' + corDelta + '">' + esc(dto.prazo_solicitado_fmt) + ' <span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#fff0e8;color:' + corDelta + ';font-size:11px">' + esc(deltaTxt) + '</span></td>' +
              '</tr></tbody>' +
            '</table>' +
            '<div style="padding:14px 16px;background:#f8fafc;border-left:3px solid #fa4b00;border-radius:6px;font-size:13px;color:#334155;margin-bottom:10px">' +
              '<div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px">Justificativa do líder</div>' +
              esc(dto.justificativa) +
            '</div>' +
            botoesHtml +
            (baseUrl ? '<p style="font-size:12px;color:#64748b;margin:0 0 8px">Você também pode analisar e autorizar direto pela plataforma: <a href="' + esc(baseUrl) + '" style="color:#fa4b00;font-weight:600;text-decoration:none">Abrir Plataforma A3 ↗</a></p>' : '') +
            '<p style="font-size:11px;color:#94a3b8;margin:0">Solicitação ' + esc(emailTarefa.solicitacaoId) + ' · Qualquer usuário habilitado no controle de prazos pode aprovar ou recusar.</p>' +
          '</div>' +
        '</div>' +
      '</div>';

    const msg = {
      to: emailTarefa.to,
      subject: subject,
      body: bodyLines.join('\n'),
      htmlBody: htmlBody,
      name: 'Vértice OOH · Plataforma A3'
    };
    if (Array.isArray(emailTarefa.ccList) && emailTarefa.ccList.length) {
      msg.cc = emailTarefa.ccList.join(',');
    }
    MailApp.sendEmail(msg);
    prazosAtualizarStatusEmail_(emailTarefa.solicitacaoId, 'email_gestor_status', 'ENVIADO');
  } catch (err) {
    console.error('Erro ao enviar e-mail de solicitação de prazo [' + emailTarefa.solicitacaoId + ']: ' + err);
    prazosAtualizarStatusEmail_(emailTarefa.solicitacaoId, 'email_gestor_status', 'ERRO');
  }
}

function prazosEnviarEmailRetornoLiderSeguro_(solAtualizada, projetoNome) {
  if (!solAtualizada || !solAtualizada.solicitante_email) return;
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    prazosAtualizarStatusEmail_(solAtualizada.solicitacao_id, 'email_lider_status', 'SIMULADO_DEMO');
    return;
  }
  try {
    const dto = prazosDto_(solAtualizada);
    const aprovada = dto.status === 'APROVADA';
    const esc = prazosEscape_;
    const baseUrl = prazosUrlWebApp_();
    const codigoProj = typeof alertasA3Codigo_ === 'function' ? alertasA3Codigo_(dto.projeto_id) : dto.projeto_id;
    const assuntoAcao = aprovada ? 'Alteração de prazo aprovada' : 'Alteração de prazo recusada';
    const subject = ('[A3] ' + codigoProj + ' — ' + assuntoAcao + ': ' + (dto.acao_codigo || dto.acao_id)).replace(/[\r\n]/g, ' ').slice(0, 220);
    const cor = aprovada ? '#12805c' : '#c9372c';
    const nomePrimeiro = (dto.solicitante_nome || 'Líder').split(/\s+/)[0];

    const bodyLines = [
      'Olá, ' + nomePrimeiro + '.',
      '',
      aprovada
        ? 'Sua solicitação de alteração de prazo foi APROVADA pela gestão.'
        : 'Sua solicitação de alteração de prazo foi RECUSADA pela gestão.',
      '',
      'Projeto: ' + (projetoNome || dto.projeto_id),
      'Ação: ' + (dto.acao_codigo ? dto.acao_codigo + ' · ' : '') + dto.acao_titulo,
      'Prazo anterior: ' + dto.prazo_anterior_fmt,
      'Prazo solicitado: ' + dto.prazo_solicitado_fmt,
      aprovada ? ('Novo prazo vigente: ' + dto.prazo_solicitado_fmt) : ('Prazo mantido: ' + dto.prazo_anterior_fmt),
      'Avaliado por: ' + (dto.decidido_por_nome || dto.decidido_por_email),
      dto.comentario_decisao ? ('Observação da gestão: ' + dto.comentario_decisao) : '',
      baseUrl ? ('Abrir Plataforma A3: ' + baseUrl) : '',
      'Protocolo: ' + dto.solicitacao_id
    ].filter(Boolean);

    const htmlBody =
      '<div style="background:#f3f4f6;padding:24px;font-family:Arial,sans-serif;color:#1e293b">' +
        '<div style="max-width:660px;margin:auto;background:#ffffff;border:1px solid #e2e5ea;border-radius:16px;overflow:hidden">' +
          '<div style="padding:24px 28px;background:#181b20;color:#ffffff;border-top:5px solid ' + cor + '">' +
            '<div style="color:#ff8b54;font-size:11px;letter-spacing:2px;font-weight:700">verticeooh · PLATAFORMA A3</div>' +
            '<h1 style="font-size:21px;margin:10px 0 4px;color:#ffffff">' + esc(assuntoAcao) + '</h1>' +
            '<div style="font-size:13px;color:#cbd5e1">' + esc(projetoNome || dto.projeto_id) + '</div>' +
          '</div>' +
          '<div style="padding:26px 28px">' +
            '<p style="margin:0 0 14px;font-size:14px">Olá, <b>' + esc(nomePrimeiro) + '</b>.</p>' +
            '<p style="margin:0 0 16px;font-size:14px;line-height:1.5">' +
              (aprovada
                ? 'Sua solicitação de alteração de prazo para a ação <b>' + esc((dto.acao_codigo ? dto.acao_codigo + ' · ' : '') + dto.acao_titulo) + '</b> foi <b style="color:#12805c">aprovada</b> e o novo prazo já está ativo na plataforma.'
                : 'Sua solicitação de alteração de prazo para a ação <b>' + esc((dto.acao_codigo ? dto.acao_codigo + ' · ' : '') + dto.acao_titulo) + '</b> foi <b style="color:#c9372c">recusada</b>. O prazo anterior foi mantido.') +
            '</p>' +
            '<div style="padding:14px 16px;background:#f8fafc;border-left:4px solid ' + cor + ';border-radius:8px;font-size:13px;line-height:1.7;margin-bottom:16px">' +
              '<div><b>Prazo anterior:</b> ' + esc(dto.prazo_anterior_fmt) + '</div>' +
              '<div><b>Prazo solicitado:</b> ' + esc(dto.prazo_solicitado_fmt) + '</div>' +
              '<div><b>' + (aprovada ? 'Novo prazo vigente:' : 'Prazo mantido:') + '</b> ' + esc(aprovada ? dto.prazo_solicitado_fmt : dto.prazo_anterior_fmt) + '</div>' +
              '<div><b>Decidido por:</b> ' + esc(dto.decidido_por_nome || dto.decidido_por_email) + '</div>' +
            '</div>' +
            (dto.comentario_decisao
              ? '<div style="padding:14px 16px;background:#fff7f3;border-left:3px solid #fa4b00;border-radius:6px;font-size:13px;color:#334155;margin-bottom:20px"><b>' + (aprovada ? 'Observação da gestão:' : 'Motivo da recusa:') + '</b><br>' + esc(dto.comentario_decisao) + '</div>'
              : '') +
            (baseUrl ? '<p style="margin:22px 0 10px"><a href="' + esc(baseUrl) + '" style="display:inline-block;padding:12px 20px;background:#fa4b00;color:#ffffff;text-decoration:none;border-radius:9px;font-weight:700;font-size:14px">Abrir Plataforma A3 →</a></p>' : '') +
            '<p style="font-size:11px;color:#94a3b8;margin:0">Protocolo ' + esc(dto.solicitacao_id) + '</p>' +
          '</div>' +
        '</div>' +
      '</div>';

    MailApp.sendEmail({
      to: dto.solicitante_email,
      subject: subject,
      body: bodyLines.join('\n'),
      htmlBody: htmlBody,
      name: 'Vértice OOH · Plataforma A3'
    });
    prazosAtualizarStatusEmail_(dto.solicitacao_id, 'email_lider_status', 'ENVIADO');
  } catch (err) {
    console.error('Erro ao enviar e-mail de retorno ao líder [' + solAtualizada.solicitacao_id + ']: ' + err);
    prazosAtualizarStatusEmail_(solAtualizada.solicitacao_id, 'email_lider_status', 'ERRO');
  }
}

function prazosContarPendencias_(usuario, usuariosOpt) {
  if (!prazosUsuarioPodeControlar_(usuario, usuariosOpt)) {
    return { totalPendentes: 0 };
  }
  const registros = prazosLerRegistros_(false);
  const pendentes = registros.filter(r => r.status === 'PENDENTE');
  return { totalPendentes: pendentes.length };
}

/** Endpoint RPC dedicado para solicitar alteração de prazo sem editar outros campos. */
function solicitarAlteracaoPrazo(acaoId, prazoObj, justificativa, versaoEsperada) {
  return resposta_(() => {
    idValido_(acaoId);
    const motivo = texto_(justificativa, 2000, true);
    let saida = null;
    const emailTarefa = comBloqueio_(() => {
      const cfg = configuracao_();
      const ids = JSON.parse(ctxGetProp_('SHEET_IDS') || '{}');
      if (!Number.isInteger(ids.Historico)) falhar_('CONFIGURACAO', 'Mapeamento da base indisponível.');
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const usuario = autenticar_(t.Usuarios);
      const registro = unico_(t.Acoes, 'acao_id', acaoId);
      if (!registro || !acaoAtiva_(registro)) falhar_('ACESSO_NEGADO', 'Você não tem permissão para esta operação.');
      const acesso = autorizarProjeto_(usuario, registro.projeto_id, t, true);
      conferirVersao_(registro, versaoEsperada);
      if (acesso.projeto.situacao_ciclo === 'Concluído') {
        falhar_('DADOS_INVALIDOS', 'A gestão precisa reabrir o projeto antes de solicitar alteração de prazo.');
      }
      const statusAtual = statusNormalizado_(registro.status);
      if (['Concluída', 'Descartada'].indexOf(statusAtual) >= 0) {
        falhar_('DADOS_INVALIDOS', 'Não é possível solicitar alteração de prazo para uma ação concluída ou descartada.');
      }
      const prep = prazosPrepararCriacaoInterna_(t, usuario, acesso.projeto, registro, prazoObj, motivo, Number(registro.versao));
      Sheets.Spreadsheets.batchUpdate({
        requests: [
          {
            appendCells: {
              sheetId: prep.sheetId,
              rows: [linha_(PRAZOS_APROV_.colunas, prep.rowObj)],
              fields: 'userEnteredValue'
            }
          },
          {
            appendCells: {
              sheetId: ids.Historico,
              rows: [linha_(COLUNAS_.Historico, prep.historicoEvento)],
              fields: 'userEnteredValue'
            }
          }
        ]
      }, cfg.id);
      invalidarCacheTabelas_();
      prazosInvalidarCache_();
      const detalheOut = detalheProjetoMemoria_(t, usuario, acesso.projeto, registro.projeto_id);
      saida = {
        solicitacao: prazosDto_(prep.rowObj),
        eventoId: prep.historicoEvento.evento_id,
        detail: detalheOut
      };
      return prep.emailTarefa;
    });
    prazosEnviarEmailSolicitacaoSeguro_(emailTarefa);
    return saida;
  });
}

function cancelarSolicitacaoPrazo(solicitacaoId) {
  return resposta_(() => {
    idValido_(solicitacaoId);
    return comBloqueio_(() => {
      const cfg = configuracao_();
      const ids = JSON.parse(ctxGetProp_('SHEET_IDS') || '{}');
      const sheetId = prazosObterSheetIdSeExistir_(cfg.id);
      if (!Number.isInteger(sheetId) || !Number.isInteger(ids.Historico)) {
        falhar_('NAO_ENCONTRADO', 'Solicitação de prazo não encontrada.');
      }
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const usuario = autenticar_(t.Usuarios);
      const registros = prazosLerRegistros_(true);
      const sol = registros.find(r => r.solicitacao_id === solicitacaoId);
      if (!sol) falhar_('NAO_ENCONTRADO', 'Solicitação de prazo não encontrada.');

      const podeControlar = prazosUsuarioPodeControlar_(usuario, t.Usuarios);
      if (!podeControlar) {
        autorizarProjeto_(usuario, sol.projeto_id, t, true);
        if (!prazosEmailsEquivalentes_(sol.solicitante_email, usuario.email)) {
          falhar_('ACESSO_NEGADO', 'Apenas o solicitante ou um responsável pelo controle de prazos pode cancelar esta solicitação.');
        }
      }

      if (sol.status !== 'PENDENTE') {
        return {
          jaDecidida: true,
          solicitacao: prazosDto_(sol),
          mensagem: 'Esta solicitação já foi ' + prazosRotuloStatus_(sol.status).toLowerCase() + '.'
        };
      }

      const agora = agora_();
      const eventoId = Utilities.getUuid();
      const solAtualizada = Object.assign({}, sol, {
        status: 'CANCELADA',
        decidido_em: agora,
        decidido_por_email: usuario.email,
        decidido_por_nome: usuario.nome,
        comentario_decisao: 'Solicitação cancelada pelo usuário.',
        evento_decisao_id: eventoId
      });
      const historicoEvento = {
        evento_id: eventoId,
        projeto_id: sol.projeto_id,
        acao_id: sol.acao_id,
        autor_email: usuario.email,
        autor_nome: usuario.nome,
        data_hora: agora,
        tipo: 'PRAZO_CANCELADO',
        valores_antes: JSON.stringify({
          solicitacao_id: sol.solicitacao_id,
          prazo_solicitado_valor: sol.prazo_solicitado_valor,
          precisao_prazo_solicitado: sol.precisao_prazo_solicitado,
          status_solicitacao: 'PENDENTE'
        }),
        valores_depois: JSON.stringify({
          solicitacao_id: sol.solicitacao_id,
          status_solicitacao: 'CANCELADA'
        }),
        comentario: 'Solicitação de alteração de prazo cancelada.'
      };

      Sheets.Spreadsheets.batchUpdate({
        requests: [
          {
            updateCells: {
              start: { sheetId: sheetId, rowIndex: sol._linha, columnIndex: 0 },
              rows: [linha_(PRAZOS_APROV_.colunas, solAtualizada)],
              fields: 'userEnteredValue'
            }
          },
          {
            appendCells: {
              sheetId: ids.Historico,
              rows: [linha_(COLUNAS_.Historico, historicoEvento)],
              fields: 'userEnteredValue'
            }
          }
        ]
      }, cfg.id);
      invalidarCacheTabelas_();
      prazosInvalidarCache_();

      const proj = unico_(t.Projetos, 'projeto_id', sol.projeto_id);
      const podeVerProj = Boolean(proj && permissao_(usuario, sol.projeto_id, t.Acessos));
      const detail = podeVerProj ? detalheProjetoMemoria_(t, usuario, proj, sol.projeto_id) : null;
      return {
        jaDecidida: false,
        solicitacao: prazosDto_(solAtualizada),
        detail: detail,
        resumo: prazosContarPendencias_(usuario, t.Usuarios)
      };
    });
  });
}

function getResumoPendenciasPrazo() {
  return resposta_(() => {
    const t = lerTabelas_(['Usuarios']);
    const usuario = autenticar_(t.Usuarios);
    return prazosContarPendencias_(usuario, t.Usuarios);
  });
}

function listarSolicitacoesPrazo(opcoes) {
  return resposta_(() => {
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
    const usuario = autenticar_(t.Usuarios);
    if (!prazosUsuarioPodeControlar_(usuario, t.Usuarios)) {
      falhar_('ACESSO_NEGADO', 'Você não tem permissão para visualizar a central de controle de prazos.');
    }
    const registros = prazosLerRegistros_(true);
    const projetosMap = Object.create(null);
    t.Projetos.forEach(p => { projetosMap[p.projeto_id] = p; });
    const acoesMap = Object.create(null);
    t.Acoes.forEach(a => { acoesMap[a.acao_id] = a; });

    const enriquecer = r => {
      const dto = prazosDto_(r);
      const proj = projetosMap[r.projeto_id];
      const acao = acoesMap[r.acao_id];
      dto.projeto_nome = proj ? String(proj.nome || proj.projeto_id) : dto.projeto_id;
      dto.projeto_codigo = typeof alertasA3Codigo_ === 'function' ? alertasA3Codigo_(dto.projeto_id) : dto.projeto_id;
      dto.projeto_situacao = proj ? String(proj.situacao_ciclo || '') : '';
      dto.acao_ativa_atual = Boolean(acao && acaoAtiva_(acao));
      dto.acao_status_atual = acao ? statusNormalizado_(acao.status) : '';
      dto.acao_prazo_atual_fmt = acao ? prazosFormatar_(acao.prazo_atual_valor, acao.precisao_prazo_atual) : dto.prazo_anterior_fmt;
      return dto;
    };

    const pendentes = registros
      .filter(r => r.status === 'PENDENTE')
      .map(enriquecer)
      .sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || '')));

    const historico = registros
      .filter(r => r.status !== 'PENDENTE')
      .map(enriquecer)
      .sort((a, b) => String(b.decidido_em || b.criado_em || '').localeCompare(String(a.decidido_em || a.criado_em || '')))
      .slice(0, PRAZOS_APROV_.limiteHistoricoLista);

    return {
      usuario: usuario,
      pendentes: pendentes,
      historico: historico,
      contadores: {
        totalPendentes: pendentes.length
      }
    };
  });
}

function decidirSolicitacaoPrazo(solicitacaoId, decisao, comentario, tokenOpt) {
  return resposta_(() => {
    idValido_(solicitacaoId);
    const dec = String(decisao || '').trim().toUpperCase();
    if (dec !== 'APROVAR' && dec !== 'RECUSAR') {
      falhar_('DADOS_INVALIDOS', 'Decisão inválida. Informe APROVAR ou RECUSAR.');
    }
    const motivo = dec === 'RECUSAR'
      ? texto_(comentario, 2000, true)
      : texto_(comentario == null ? '' : String(comentario), 2000, false);

    if (tokenOpt != null && tokenOpt !== '') {
      if (!prazosValidarToken_(solicitacaoId, String(tokenOpt))) {
        falhar_('ACESSO_NEGADO', 'Link de autorização inválido ou expirado.');
      }
    }

    let saida = null;
    let retornoEmail = null;

    comBloqueio_(() => {
      const cfg = configuracao_();
      const ids = JSON.parse(ctxGetProp_('SHEET_IDS') || '{}');
      const sheetId = prazosObterSheetIdSeExistir_(cfg.id);
      if (!Number.isInteger(sheetId) || !Number.isInteger(ids.Acoes) || !Number.isInteger(ids.Historico)) {
        falhar_('NAO_ENCONTRADO', 'Solicitação de prazo não encontrada.');
      }
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const usuario = autenticar_(t.Usuarios);
      if (!prazosUsuarioPodeControlar_(usuario, t.Usuarios)) {
        falhar_('ACESSO_NEGADO', 'Somente usuários autorizados no controle de prazos podem aprovar ou recusar alterações de prazo.');
      }

      const registros = prazosLerRegistros_(true);
      const sol = registros.find(r => r.solicitacao_id === solicitacaoId);
      if (!sol) {
        falhar_('NAO_ENCONTRADO', 'Solicitação de prazo não encontrada.');
      }

      const proj = unico_(t.Projetos, 'projeto_id', sol.projeto_id);
      const podeVerProj = Boolean(proj && permissao_(usuario, sol.projeto_id, t.Acessos));
      if (sol.status !== 'PENDENTE') {
        saida = {
          jaDecidida: true,
          solicitacao: prazosDto_(sol),
          detail: podeVerProj ? detalheProjetoMemoria_(t, usuario, proj, sol.projeto_id) : null,
          resumo: prazosContarPendencias_(usuario, t.Usuarios),
          mensagem: 'Esta solicitação já foi ' + prazosRotuloStatus_(sol.status).toLowerCase() + ' por ' + (sol.decidido_por_nome || sol.decidido_por_email || 'outro responsável') + '.'
        };
        return;
      }

      const registro = unico_(t.Acoes, 'acao_id', sol.acao_id);
      const agora = agora_();
      const eventoId = Utilities.getUuid();

      if (dec === 'APROVAR') {
        if (!proj) falhar_('NAO_ENCONTRADO', 'O projeto associado não foi encontrado.');
        if (proj.situacao_ciclo === 'Concluído') {
          falhar_('CONFLITO', 'O projeto foi concluído. Reabra o projeto antes de aprovar alteração de prazo.');
        }
        if (!registro || !acaoAtiva_(registro)) {
          falhar_('CONFLITO', 'Esta ação foi removida do plano. Recuse a solicitação.');
        }
        const statusAtual = statusNormalizado_(registro.status);
        if (['Concluída', 'Descartada'].indexOf(statusAtual) >= 0) {
          falhar_('CONFLITO', 'Esta ação já foi concluída ou descartada. Recuse a solicitação.');
        }
        const prazoAtualMudou =
          String(registro.prazo_atual_valor || '') !== String(sol.prazo_anterior_valor || '') ||
          String(registro.precisao_prazo_atual || '') !== String(sol.precisao_prazo_anterior || '');
        if (prazoAtualMudou) {
          falhar_(
            'CONFLITO',
            'O prazo desta ação já foi alterado manualmente para ' +
              prazosFormatar_(registro.prazo_atual_valor, registro.precisao_prazo_atual) +
              ' após o pedido. Recuse esta solicitação para encerrar a pendência.'
          );
        }

        const antes = acaoPublica_(registro, hoje_());
        const depois = Object.assign({}, registro, {
          prazo_atual_valor: sol.prazo_solicitado_valor,
          precisao_prazo_atual: sol.precisao_prazo_solicitado,
          versao: antes.versao + 1,
          atualizado_em: agora,
          atualizado_por: usuario.email
        });
        const solAtualizada = Object.assign({}, sol, {
          status: 'APROVADA',
          decidido_em: agora,
          decidido_por_email: usuario.email,
          decidido_por_nome: usuario.nome,
          comentario_decisao: motivo,
          evento_decisao_id: eventoId,
          email_lider_status: 'PENDENTE'
        });

        const comentarioHist = (
          'Alteração de prazo aprovada' +
          (sol.solicitante_nome ? ' (solicitada por ' + sol.solicitante_nome + ': ' + sol.justificativa + ')' : '') +
          (motivo ? ' · Obs. gestão: ' + motivo : '')
        ).slice(0, 2000);

        const evento = {
          evento_id: eventoId,
          projeto_id: sol.projeto_id,
          acao_id: sol.acao_id,
          autor_email: usuario.email,
          autor_nome: usuario.nome,
          data_hora: agora,
          tipo: 'PRAZO_APROVADO',
          valores_antes: JSON.stringify(resumoAcao_(antes)),
          valores_depois: JSON.stringify(Object.assign(resumoAcao_(depois), {
            solicitacao_id: sol.solicitacao_id,
            solicitante_email: sol.solicitante_email,
            solicitante_nome: sol.solicitante_nome
          })),
          comentario: comentarioHist
        };

        Sheets.Spreadsheets.batchUpdate({
          requests: [
            {
              updateCells: {
                start: { sheetId: ids.Acoes, rowIndex: registro._linha, columnIndex: 0 },
                rows: [linha_(COLUNAS_.Acoes, depois)],
                fields: 'userEnteredValue'
              }
            },
            {
              updateCells: {
                start: { sheetId: sheetId, rowIndex: sol._linha, columnIndex: 0 },
                rows: [linha_(PRAZOS_APROV_.colunas, solAtualizada)],
                fields: 'userEnteredValue'
              }
            },
            {
              appendCells: {
                sheetId: ids.Historico,
                rows: [linha_(COLUNAS_.Historico, evento)],
                fields: 'userEnteredValue'
              }
            }
          ]
        }, cfg.id);

        Object.assign(registro, depois);
        invalidarCacheTabelas_();
        prazosInvalidarCache_();
        prazosInvalidarCachePulso_(cfg.id);
        if (typeof govSincronizarAposMutacaoOperacional_ === 'function') {
          govSincronizarAposMutacaoOperacional_();
        }
        retornoEmail = { solAtualizada: solAtualizada, projetoNome: String(proj.nome || proj.projeto_id) };
        saida = {
          jaDecidida: false,
          solicitacao: prazosDto_(solAtualizada),
          acao: acaoPublica_(depois, hoje_()),
          detail: podeVerProj ? detalheProjetoMemoria_(t, usuario, proj, sol.projeto_id) : null,
          resumo: prazosContarPendencias_(usuario, t.Usuarios)
        };
      } else {
        const solAtualizada = Object.assign({}, sol, {
          status: 'REJEITADA',
          decidido_em: agora,
          decidido_por_email: usuario.email,
          decidido_por_nome: usuario.nome,
          comentario_decisao: motivo,
          evento_decisao_id: eventoId,
          email_lider_status: 'PENDENTE'
        });

        const evento = {
          evento_id: eventoId,
          projeto_id: sol.projeto_id,
          acao_id: sol.acao_id,
          autor_email: usuario.email,
          autor_nome: usuario.nome,
          data_hora: agora,
          tipo: 'PRAZO_REJEITADO',
          valores_antes: JSON.stringify({
            solicitacao_id: sol.solicitacao_id,
            prazo_atual_valor: sol.prazo_anterior_valor,
            precisao_prazo_atual: sol.precisao_prazo_anterior
          }),
          valores_depois: JSON.stringify({
            solicitacao_id: sol.solicitacao_id,
            prazo_solicitado_valor: sol.prazo_solicitado_valor,
            precisao_prazo_solicitado: sol.precisao_prazo_solicitado,
            status_solicitacao: 'REJEITADA',
            solicitante_nome: sol.solicitante_nome
          }),
          comentario: motivo
        };

        Sheets.Spreadsheets.batchUpdate({
          requests: [
            {
              updateCells: {
                start: { sheetId: sheetId, rowIndex: sol._linha, columnIndex: 0 },
                rows: [linha_(PRAZOS_APROV_.colunas, solAtualizada)],
                fields: 'userEnteredValue'
              }
            },
            {
              appendCells: {
                sheetId: ids.Historico,
                rows: [linha_(COLUNAS_.Historico, evento)],
                fields: 'userEnteredValue'
              }
            }
          ]
        }, cfg.id);

        invalidarCacheTabelas_();
        prazosInvalidarCache_();
        retornoEmail = { solAtualizada: solAtualizada, projetoNome: proj ? String(proj.nome || proj.projeto_id) : sol.projeto_id };
        saida = {
          jaDecidida: false,
          solicitacao: prazosDto_(solAtualizada),
          detail: podeVerProj ? detalheProjetoMemoria_(t, usuario, proj, sol.projeto_id) : null,
          resumo: prazosContarPendencias_(usuario, t.Usuarios)
        };
      }
    });

    if (retornoEmail) {
      prazosEnviarEmailRetornoLiderSeguro_(retornoEmail.solAtualizada, retornoEmail.projetoNome);
    }
    return saida;
  });
}

function prazosSerializarBootstrapHtml_(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Handler somente leitura para ?acao=prazo no doGet(e).
 * Nunca altera a base no GET (proteção contra scanners de e-mail); apenas autentica e renderiza a confirmação.
 */
function prazosRenderizarPaginaEmail_(e) {
  const webAppUrl = prazosUrlWebApp_();
  let payload = {
    estado: 'INVALIDO',
    mensagem: 'Link de aprovação inválido.',
    webAppUrl: webAppUrl,
    token: '',
    intencao: '',
    usuario: null,
    solicitacao: null
  };

  try {
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('ACESSO_NEGADO', 'Links de aprovação por e-mail ficam desativados no modo demonstração. Analise as solicitações diretamente na Plataforma A3.');
    }
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acoes']);
    const usuario = autenticar_(t.Usuarios);
    if (!prazosUsuarioPodeControlar_(usuario, t.Usuarios)) {
      payload.estado = 'ACESSO_NEGADO';
      payload.mensagem = 'Esta página é restrita aos usuários autorizados no controle de prazos da Plataforma A3.';
    } else {
      payload.usuario = usuario;
      const id = String((e && e.parameter && e.parameter.id) || '').trim();
      const token = String((e && e.parameter && e.parameter.token) || '').trim();
      const intRaw = String((e && e.parameter && e.parameter.intencao) || '').trim().toLowerCase();
      const intencao = intRaw === 'recusar' ? 'recusar' : (intRaw === 'aprovar' ? 'aprovar' : '');

      if (!id || !/^[A-Za-z0-9_-]{1,100}$/.test(id) || !prazosValidarToken_(id, token)) {
        payload.estado = 'INVALIDO';
        payload.mensagem = 'Link de autorização inválido ou corrompido. Acesse a Plataforma A3 para revisar pendências.';
      } else {
        const registros = prazosLerRegistros_(true);
        const sol = registros.find(r => r.solicitacao_id === id);
        if (!sol) {
          payload.estado = 'NAO_ENCONTRADO';
          payload.mensagem = 'Solicitação de alteração de prazo não encontrada.';
        } else {
          const dto = prazosDto_(sol);
          const proj = unico_(t.Projetos, 'projeto_id', sol.projeto_id);
          const acao = unico_(t.Acoes, 'acao_id', sol.acao_id);
          dto.projeto_nome = proj ? String(proj.nome || proj.projeto_id) : dto.projeto_id;
          dto.projeto_codigo = typeof alertasA3Codigo_ === 'function' ? alertasA3Codigo_(dto.projeto_id) : dto.projeto_id;
          dto.acao_ativa_atual = Boolean(acao && acaoAtiva_(acao));
          dto.acao_status_atual = acao ? statusNormalizado_(acao.status) : '';
          dto.acao_prazo_atual_fmt = acao ? prazosFormatar_(acao.prazo_atual_valor, acao.precisao_prazo_atual) : dto.prazo_anterior_fmt;
          payload.estado = 'OK';
          payload.mensagem = '';
          payload.token = token;
          payload.intencao = intencao;
          payload.solicitacao = dto;
        }
      }
    }
  } catch (err) {
    if (err && (err.codigoA3 === 'ACESSO_NEGADO' || err.codigoA3 === 'IDENTIDADE_INDISPONIVEL')) {
      payload.estado = 'ACESSO_NEGADO';
      payload.mensagem = err.message;
    } else {
      payload.estado = 'ERRO';
      payload.mensagem = (err && err.codigoA3 && err.message)
        ? err.message
        : 'Não foi possível carregar os dados desta solicitação. Abra a Plataforma A3 para continuar.';
    }
  }

  const tpl = HtmlService.createTemplateFromFile('AprovacaoPrazoEmail');
  tpl.bootstrapJson = prazosSerializarBootstrapHtml_(payload);
  return tpl.evaluate()
    .setTitle('Aprovação de Prazo | ' + APP_.nome)
    .setFaviconUrl('https://verticeooh.com.br/icons/favicon.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
