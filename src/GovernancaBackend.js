/**
 * GovernancaBackend.js
 * Sincronização bidirecional com a planilha oficial vinculada (configuracao_().id),
 * abas analíticas abertas (BaseBox5Analitica, BaseBox6Analitica, ConciliacaoIndicadores),
 * versionamento com Rollback, controle de Triggers/Alertas A3 e Ponte de Snapshot para IA.
 */

const GOV_SCHEMA_VERSION_ = '2';

const GOV_PROPS_ = Object.freeze({
  LAST_HASH: 'A3_GOV_LAST_VERSIONED_HASH',
  LAST_SYNC_AT: 'A3_GOV_LAST_SYNC_AT',
  LAST_VERSION_ID: 'A3_GOV_LAST_VERSION_ID',
  SCHEMA_VER: 'A3_GOV_SCHEMA_VER',
  MIGRATED_V2_LOGGED: 'A3_GOV_MIGRATED_V2_LOGGED'
});

const GOV_ABAS_ = Object.freeze({
  VARIAVEIS: 'GovVariaveisBase',
  FORMULAS: 'GovFormulasIndicadores',
  PARAMETROS: 'GovParametrosGerais',
  METADADOS_B6: 'GovMetadadosBox6',
  TRIGGERS: 'GovTriggersAlertas',
  CARTEIRAS: 'GovCarteirasProjetos',
  CONTROLE_PRAZOS: 'GovControlePrazos',
  VERSOES: 'GovHistoricoVersoes',
  BASE_B5: 'BaseBox5Analitica',
  BASE_B6: 'BaseBox6Analitica',
  CONCILIACAO: 'ConciliacaoIndicadores'
});

const GOV_COLUNAS_ = Object.freeze({
  GovVariaveisBase: ['codigo', 'nome', 'fonte', 'agregacao', 'coluna_soma', 'filtros', 'aplicar_competencia', 'ativo', 'descricao', 'status_validacao', 'atualizado_em', 'atualizado_por'],
  GovFormulasIndicadores: ['codigo', 'nome', 'categoria', 'unidade', 'casas_decimais', 'direcao', 'formula', 'ativo', 'descricao', 'formula_sheets_gerada', 'status_validacao', 'atualizado_em', 'atualizado_por'],
  GovParametrosGerais: ['chave', 'valor', 'tipo', 'grupo', 'unidade', 'min', 'max', 'descricao', 'status_validacao', 'atualizado_em', 'atualizado_por'],
  GovMetadadosBox6: ['projeto_id', 'projeto_codigo', 'indicador_id', 'tipo', 'indicador_nome', 'meta_atual', 'natureza_auto', 'natureza_override', 'incluir_consolidado', 'sentido_meta', 'tolerancia_relativa_pct', 'tolerancia_zero_abs', 'observacao', 'atualizado_em', 'atualizado_por'],
  GovTriggersAlertas: ['chave', 'valor', 'grupo', 'descricao', 'atualizado_em', 'atualizado_por'],
  GovCarteirasProjetos: ['projeto_id', 'projeto_codigo', 'projeto_nome', 'lider_nome', 'lider_email', 'gestor_responsavel_nome', 'gestor_responsavel_email', 'alertas_mudancas_ativo', 'alertas_vencimento_ativo', 'atualizado_em', 'atualizado_por'],
  GovControlePrazos: ['email', 'nome', 'perfil', 'controle_prazos', 'observacao', 'atualizado_em', 'atualizado_por'],
  GovHistoricoVersoes: ['versao_id', 'data_hora', 'autor_email', 'autor_nome', 'origem', 'comentario', 'hash_config', 'resumo_alteracoes', 'snapshot_json']
});

const GOV_SNAP_CELL_SAFE_LIMIT_ = 45000;
const GOV_SNAP_GZ_PREFIX_ = 'GZ1:';

const GOV_TRIGGERS_DEFAULTS_ = Object.freeze([
  { chave: 'MUDANCAS_ATIVO', valor: 'NAO', grupo: 'MUDANCAS', descricao: 'Ativa/pausa o disparo de e-mails de alterações de ações e Box 6 aos gestores' },
  { chave: 'MUDANCAS_PERIODICIDADE_TIPO', valor: 'MINUTOS', grupo: 'MUDANCAS', descricao: 'Unidade da periodicidade do gatilho de alterações: MINUTOS ou HORAS' },
  { chave: 'MUDANCAS_PERIODICIDADE_VALOR', valor: '1', grupo: 'MUDANCAS', descricao: 'Intervalo do gatilho de alterações (1, 5, 10, 15, 30 min ou 1, 2, 4, 6, 8, 12, 24 horas)' },
  { chave: 'MUDANCAS_TIPOS_EVENTOS', valor: 'ACAO_ADICIONADA,ACAO_ATUALIZADA,ACAO_REMOVIDA,ACAO_RESTAURADA,PROJETO_ATUALIZADO,BOX6_CELL,BOX6_ROW,BOX6_HEADER,BOX6_ADD_ROW,BOX6_PERIOD,BOX6_IMPORTACAO', grupo: 'MUDANCAS', descricao: 'Tipos de eventos de histórico que geram alerta por e-mail' },
  { chave: 'VENCIMENTO_ATIVO', valor: 'SIM', grupo: 'VENCIMENTO', descricao: 'Ativa/pausa os alertas preventivos diários de vencimento de ações aos líderes e gestores' },
  { chave: 'VENCIMENTO_HORA_DIARIA', valor: '8', grupo: 'VENCIMENTO', descricao: 'Hora diária (0 a 23, fuso Brasília) a partir da qual o ciclo preventivo de vencimentos dispara' },
  { chave: 'VENCIMENTO_MARCOS_DIAS', valor: '30,21,14,7,5,3,1', grupo: 'VENCIMENTO', descricao: 'Marcos de antecedência em dias corridos antes do vencimento que disparam aviso ao líder' },
  { chave: 'SYNC_ON_EDIT_ATIVO', valor: 'SIM', grupo: 'GOVERNANCA', descricao: 'Mantém gatilho instalável ao editar abas Gov* na planilha para sincronia bidirecional imediata' },
  { chave: 'GOV_ATIVA_DIARIO_ATIVO', valor: 'NAO', grupo: 'GOVERNANCA_ATIVA', descricao: 'Ativa/pausa a rotina automática da Governança Ativa (Friday + Google Chat + Gemini)' },
  { chave: 'GOV_ATIVA_HORA_DIARIA', valor: '8', grupo: 'GOVERNANCA_ATIVA', descricao: 'Hora inicial (0 a 23, fuso Brasília) para execução da Governança Ativa A3' },
  { chave: 'GOV_ATIVA_FREQUENCIA_HORAS', valor: '2', grupo: 'GOVERNANCA_ATIVA', descricao: 'Frequência da Governança Ativa em dias úteis (1, 2, 4, 6 horas entre hora inicial e 18h, ou 24 para 1x/dia)' }
]);

let CACHE_GOV_EXEC_ = null;
let GOV_CARREGANDO_EXEC_ = false;

function govInvalidarCacheExec_(preservarConciliacaoOpt) {
  CACHE_GOV_EXEC_ = null;
  try {
    const baseId = ctxGetProp_('SPREADSHEET_ID') || '';
    if (baseId) {
      const keys = ['A3_GOV_FAST_V2_' + baseId, 'A3_GOV_FAST_V3_' + baseId];
      if (typeof pulsoChaveCacheAtual_ === 'function') {
        const pulsoKey = pulsoChaveCacheAtual_(baseId);
        if (pulsoKey) keys.push(pulsoKey);
      }
      if (!preservarConciliacaoOpt) {
        keys.push('A3_GOV_CONC_RES_' + baseId);
        keys.push('A3_GOV_CONC_RES_V2_' + baseId);
      }
      CacheService.getScriptCache().removeAll(keys);
    }
  } catch (_) {}
}

function govAutenticarGestao_() {
  const tabelas = lerTabelas_(['Usuarios']);
  const usuario = autenticar_(tabelas.Usuarios);
  if (usuario.perfil !== 'GESTAO') {
    falhar_('ACESSO_NEGADO', 'A governança de indicadores, triggers e conciliação é exclusiva do perfil GESTAO.');
  }
  return usuario;
}

function govPlanilhaMeta_(spreadsheetId) {
  const meta = Sheets.Spreadsheets.get(spreadsheetId, {
    fields: 'properties(title,locale,timeZone),sheets(properties(sheetId,title,hidden,gridProperties))'
  });
  const locale = String((meta.properties && meta.properties.locale) || 'pt_BR');
  const sep = /^(?:pt|es|fr|de|it|nl|ru|pl|tr|da|sv|fi|nb|cs|hu|ro|sk|sl|uk|vi|id)/i.test(locale) ? ';' : ',';
  const sheetsByTitle = Object.create(null);
  let maxSheetId = 0;
  (meta.sheets || []).forEach(s => {
    const p = s.properties || {};
    sheetsByTitle[p.title] = p;
    if (Number(p.sheetId) > maxSheetId) maxSheetId = Number(p.sheetId);
  });
  return {
    spreadsheetId: spreadsheetId,
    title: (meta.properties && meta.properties.title) || 'Base A3',
    locale: locale,
    sep: sep,
    sheetsByTitle: sheetsByTitle,
    maxSheetId: maxSheetId
  };
}

function govUrlPlanilha_(spreadsheetId, sheetIdOpt) {
  const base = 'https://docs.google.com/spreadsheets/d/' + spreadsheetId + '/edit';
  return sheetIdOpt != null ? (base + '#gid=' + sheetIdOpt) : base;
}

function govGestorPadraoProjeto_(projetoId) {
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_() && typeof demoGestorPadraoProjeto_ === 'function') {
    return demoGestorPadraoProjeto_(projetoId);
  }
  const fernandaIds = ['A3-01', 'A3-02'];
  const eduardoIds = ['A3-03', 'A3-04'];
  if (fernandaIds.includes(projetoId)) return { nome: 'Fernanda Castro', email: 'fernanda.castro@verticeooh.com.br' };
  if (eduardoIds.includes(projetoId)) return { nome: 'Eduardo Lima', email: 'eduardo.lima@verticeooh.com.br' };
  return { nome: 'Patrícia Nogueira', email: 'patricia.nogueira@verticeooh.com.br' };
}

function govHashObjeto_(obj) {
  const json = JSON.stringify(obj);
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, json, Utilities.Charset.UTF_8);
  return digest.map(b => ('0' + ((b < 0 ? b + 256 : b) & 0xff).toString(16)).slice(-2)).join('').slice(0, 16);
}

function govFormatarBooleanoSheet_(v) {
  if (typeof v === 'boolean') return v ? 'SIM' : 'NAO';
  return /^(?:true|1|sim|yes)$/i.test(String(v == null ? '' : v).trim()) ? 'SIM' : 'NAO';
}

function govParseBooleanoSheet_(v, fallback) {
  if (v === '' || v === null || v === undefined) return fallback;
  if (typeof v === 'boolean') return v;
  return /^(?:true|1|sim|yes|ativo|liberado)$/i.test(String(v).trim());
}

/**
 * Garante dinamicamente (por título, nunca por gid fixo) todas as abas de Governança e Analíticas
 * na planilha oficial configurada, sem jamais alterar as abas operacionais originais.
 */
function govSerializarSeguro_(obj) {
  return JSON.parse(JSON.stringify(obj === undefined ? null : obj));
}

function govMontarSnapshotCore_(variaveis, formulas, parametros, triggersMap, carteirasList, metadadosBox6Map) {
  return {
    variaveis: (variaveis || []).map(v => ({ codigo: v.codigo, nome: v.nome, fonte: v.fonte, agregacao: v.agregacao, coluna_soma: v.coluna_soma, filtros: v.filtros, aplicar_competencia: v.aplicar_competencia, ativo: v.ativo, descricao: v.descricao })),
    formulas: (formulas || []).map(f => ({ codigo: f.codigo, nome: f.nome, categoria: f.categoria, unidade: f.unidade, casas_decimais: f.casas_decimais, direcao: f.direcao, formula: f.formula, ativo: f.ativo, descricao: f.descricao })),
    parametros: (parametros || []).map(p => ({ chave: p.chave, valor: p.valor, tipo: p.tipo, grupo: p.grupo, unidade: p.unidade, min: p.min, max: p.max, descricao: p.descricao })),
    triggers: triggersMap || {},
    carteiras: Array.isArray(carteirasList) ? carteirasList : Object.values(carteirasList || {}),
    metadadosBox6Overrides: Object.values(metadadosBox6Map || {}).filter(govMetaBox6TemOverride_)
  };
}

function govCodificarSnapshotCelulas_(snapshotObj) {
  const rawJson = JSON.stringify(snapshotObj || {});
  let payload = rawJson;
  if (rawJson.length > GOV_SNAP_CELL_SAFE_LIMIT_ && typeof Utilities !== 'undefined' && Utilities && typeof Utilities.gzip === 'function') {
    try {
      const gzBlob = Utilities.gzip(Utilities.newBlob(rawJson, 'application/json', 'snapshot.json'));
      const encoded = GOV_SNAP_GZ_PREFIX_ + Utilities.base64Encode(gzBlob.getBytes());
      if (encoded.length < payload.length) {
        payload = encoded;
      }
    } catch (_) {}
  }
  if (payload.length <= GOV_SNAP_CELL_SAFE_LIMIT_) {
    return [payload];
  }
  const chunks = [];
  for (let i = 0; i < payload.length; i += GOV_SNAP_CELL_SAFE_LIMIT_) {
    chunks.push(payload.slice(i, i + GOV_SNAP_CELL_SAFE_LIMIT_));
  }
  return chunks;
}

function govDecodificarSnapshot_(rawValue) {
  if (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) return rawValue;
  const str = String(rawValue == null ? '' : rawValue).trim();
  if (!str) return null;
  try {
    let jsonText = str;
    if (str.startsWith(GOV_SNAP_GZ_PREFIX_)) {
      if (typeof Utilities === 'undefined' || !Utilities || typeof Utilities.ungzip !== 'function') return null;
      const bytes = Utilities.base64Decode(str.slice(GOV_SNAP_GZ_PREFIX_.length));
      jsonText = Utilities.ungzip(Utilities.newBlob(bytes, 'application/x-gzip', 'snapshot.json.gz')).getDataAsString('UTF-8');
    }
    const parsed = JSON.parse(jsonText);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_) {
    return null;
  }
}

function govMapearLinhasVersoes_(values) {
  if (!Array.isArray(values) || values.length < 2) return [];
  const cols = GOV_COLUNAS_.GovHistoricoVersoes;
  const header = values[0].map(h => String(h == null ? '' : h).trim());
  const snapIdx = header.indexOf('snapshot_json') >= 0 ? header.indexOf('snapshot_json') : (cols.length - 1);
  return values.slice(1).map((r, i) => {
    const o = { _linha: i + 2 };
    cols.forEach((c, cIdx) => {
      const pos = header.indexOf(c) >= 0 ? header.indexOf(c) : cIdx;
      o[c] = r[pos] == null ? '' : r[pos];
    });
    if (r.length > snapIdx + 1) {
      let extraSnap = String(o.snapshot_json == null ? '' : o.snapshot_json);
      for (let extra = snapIdx + 1; extra < r.length; extra++) {
        if (header[extra] && !/^snapshot_json/i.test(header[extra])) continue;
        if (r[extra] != null && r[extra] !== '') {
          extraSnap += String(r[extra]);
        }
      }
      o.snapshot_json = extraSnap;
    }
    return o;
  }).filter(o => cols.some(c => String(o[c] == null ? '' : o[c]).trim() !== ''));
}

function govMetaBox6TemOverride_(m) {
  if (!m) return false;
  const natAuto = String(m.natureza_auto || 'OPERACIONAL').trim().toUpperCase();
  const inc = m.incluir_consolidado;
  const incDiverge = inc !== null && inc !== undefined && (
    (natAuto === 'FINANCEIRO' && inc === true) ||
    (natAuto !== 'FINANCEIRO' && inc === false)
  );
  const obs = String(m.observacao || '').trim();
  const obsAuto = obs.startsWith('Unidade monetária') || obs.startsWith('Bloqueado automaticamente') || obs.startsWith('Indicador sem unidade monetária') || obs.startsWith('Texto menciona termo');
  return Boolean(
    m.natureza_override ||
    incDiverge ||
    m.sentido_meta ||
    m.tolerancia_relativa_pct !== null ||
    m.tolerancia_zero_abs !== null ||
    (obs && !obsAuto)
  );
}

function govFormulaLegadaV1PrecisaUpgrade_(codigo, formulaTexto) {
  const f = String(formulaTexto || '').replace(/\s+/g, '');
  if (!f) return true;
  if (codigo === 'avanco_medio') return /Soma_Percentuais_Mensurados\/Acoes_Mensuradas/i.test(f);
  if (codigo === 'taxa_vencidas') return /Acoes_Vencidas\/Acoes_Validas/i.test(f);
  if (codigo === 'atingimento_kpi') return /KPIs_Na_Meta\/KPIs_Avaliados/i.test(f);
  if (codigo === 'indice_efetividade') return /KPIs_Na_Meta\/KPIs_Avaliados/i.test(f);
  if (codigo === 'indice_saude') return !/Peso_KPIs_Elegiveis_Meta/i.test(f) || !/HS_TETO_SEM_BOX6/i.test(f);
  if (codigo === 'score_criticidade') return !/CRIT_PESO_OMISSAO_KPI/i.test(f);
  return false;
}

function govMigrarGovernancaV2_(baseId, autorOpt) {
  const agora = agora_();
  const autor = autorOpt || 'sistema@verticeooh.com.br';
  const res = Sheets.Spreadsheets.Values.batchGet(baseId, {
    ranges: [
      "'" + GOV_ABAS_.VARIAVEIS + "'",
      "'" + GOV_ABAS_.FORMULAS + "'",
      "'" + GOV_ABAS_.PARAMETROS + "'"
    ],
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'FORMATTED_STRING'
  });

  const varVals = (((res.valueRanges || [])[0] || {}).values) || [];
  const formVals = (((res.valueRanges || [])[1] || {}).values) || [];
  const paramVals = (((res.valueRanges || [])[2] || {}).values) || [];

  const updates = [];
  let houveMudanca = false;

  // 1. Acrescenta variáveis oficiais novas da Camada 1 sem sobrescrever customizações existentes
  if (varVals.length >= 1) {
    const varCodes = new Set(varVals.slice(1).map(r => String((r && r[0]) || '').trim()).filter(Boolean));
    const novasVars = [];
    A3MotorGovernanca.DEFAULT_VARIABLES.forEach(v => {
      if (!varCodes.has(v.codigo)) {
        novasVars.push([v.codigo, v.nome, v.fonte, v.agregacao, v.coluna_soma, v.filtros, v.aplicar_competencia ? 'SIM' : 'NAO', 'SIM', v.descricao, 'OK', agora, autor]);
      }
    });
    if (novasVars.length) {
      const nextRow = varVals.length + 1;
      updates.push({ range: "'" + GOV_ABAS_.VARIAVEIS + "'!A" + nextRow, values: novasVars });
      houveMudanca = true;
    }
  }

  // 2. Acrescenta parâmetros estruturais novos sem alterar FIN_LIBERAR_CAIXAS ou limites já editados
  if (paramVals.length >= 1) {
    const paramKeys = new Set(paramVals.slice(1).map(r => String((r && r[0]) || '').trim()).filter(Boolean));
    const novosParams = [];
    A3MotorGovernanca.DEFAULT_PARAMS.forEach(p => {
      if (!paramKeys.has(p.chave)) {
        const valStr = p.tipo === 'BOOLEAN' ? (p.valor ? 'SIM' : 'NAO') : p.valor;
        novosParams.push([p.chave, valStr, p.tipo, p.grupo, p.unidade, p.min, p.max, p.descricao, 'OK', agora, autor]);
      }
    });
    if (novosParams.length) {
      const nextRow = paramVals.length + 1;
      updates.push({ range: "'" + GOV_ABAS_.PARAMETROS + "'!A" + nextRow, values: novosParams });
      houveMudanca = true;
    }
  }

  // 3. Atualiza fórmulas oficiais que ainda estavam no padrão v1 (@138/@151) para o padrão v2 e acrescenta faltantes
  if (formVals.length >= 1) {
    const defaultPreview = A3MotorGovernanca.simulateGovernance({ hoje: hoje_(), box5Rows: [], box6Rows: [], projetos: [] }, {}, {}, 'TODOS', hoje_());
    const previewByCode = Object.create(null);
    ((defaultPreview.sheetsPreview && defaultPreview.sheetsPreview.indicadores) || []).forEach(it => {
      previewByCode[it.codigo] = it.formulaSheetsProjeto;
    });
    const defaultFormByCode = Object.create(null);
    A3MotorGovernanca.DEFAULT_FORMULAS.forEach(f => { defaultFormByCode[f.codigo] = f; });

    const seenCodes = new Set();
    let formulasAlteradas = false;
    const novasLinhasFormulas = [GOV_COLUNAS_.GovFormulasIndicadores];

    formVals.slice(1).forEach(r => {
      if (!r || !r.some(c => String(c == null ? '' : c).trim() !== '')) return;
      const code = String(r[0] || '').trim();
      seenCodes.add(code);
      const def = defaultFormByCode[code];
      if (def && govFormulaLegadaV1PrecisaUpgrade_(code, r[6])) {
        formulasAlteradas = true;
        novasLinhasFormulas.push([
          def.codigo,
          def.nome,
          def.categoria,
          def.unidade,
          def.casas_decimais,
          def.direcao,
          def.formula,
          r[7] === '' || r[7] === undefined ? 'SIM' : r[7],
          def.descricao,
          previewByCode[def.codigo] || '',
          'OK',
          agora,
          autor
        ]);
      } else {
        const copia = GOV_COLUNAS_.GovFormulasIndicadores.map((_, idx) => (r[idx] === undefined || r[idx] === null ? '' : r[idx]));
        if (previewByCode[code] && !copia[9]) copia[9] = previewByCode[code];
        novasLinhasFormulas.push(copia);
      }
    });

    A3MotorGovernanca.DEFAULT_FORMULAS.forEach(def => {
      if (!seenCodes.has(def.codigo)) {
        formulasAlteradas = true;
        novasLinhasFormulas.push([
          def.codigo,
          def.nome,
          def.categoria,
          def.unidade,
          def.casas_decimais,
          def.direcao,
          def.formula,
          'SIM',
          def.descricao,
          previewByCode[def.codigo] || '',
          'OK',
          agora,
          autor
        ]);
      }
    });

    if (formulasAlteradas) {
      Sheets.Spreadsheets.Values.batchClear({ ranges: ["'" + GOV_ABAS_.FORMULAS + "'"] }, baseId);
      updates.push({ range: "'" + GOV_ABAS_.FORMULAS + "'!A1", values: novasLinhasFormulas });
      houveMudanca = true;
    }
  }

  if (updates.length) {
    Sheets.Spreadsheets.Values.batchUpdate({
      valueInputOption: 'RAW',
      data: updates
    }, baseId);
  }

  try {
    const toSet = { A3_GOV_SCHEMA_VER: GOV_SCHEMA_VERSION_ };
    if (houveMudanca) {
      toSet.A3_GOV_CONC_DIRTY = '1';
      toSet.A3_GOV_MIGRATED_V2_PENDING_LOG = '1';
    }
    ctxSetProps_(toSet);
  } catch (_) {}

  return houveMudanca;
}

function govGarantirEstruturaPlanilha_(autorEmailOpt, opcoesOpt) {
  const opcoes = opcoesOpt || {};
  const baseId = configuracao_().id;
  let meta = govPlanilhaMeta_(baseId);
  const agora = agora_();
  const autor = autorEmailOpt || 'sistema@verticeooh.com.br';

  const abasNecessarias = [
    { title: GOV_ABAS_.VARIAVEIS, cols: Math.max(20, GOV_COLUNAS_.GovVariaveisBase.length + 4), rows: 400 },
    { title: GOV_ABAS_.FORMULAS, cols: Math.max(20, GOV_COLUNAS_.GovFormulasIndicadores.length + 4), rows: 400 },
    { title: GOV_ABAS_.PARAMETROS, cols: Math.max(20, GOV_COLUNAS_.GovParametrosGerais.length + 4), rows: 200 },
    { title: GOV_ABAS_.METADADOS_B6, cols: Math.max(22, GOV_COLUNAS_.GovMetadadosBox6.length + 4), rows: 1000 },
    { title: GOV_ABAS_.TRIGGERS, cols: Math.max(16, GOV_COLUNAS_.GovTriggersAlertas.length + 4), rows: 200 },
    { title: GOV_ABAS_.CARTEIRAS, cols: Math.max(18, GOV_COLUNAS_.GovCarteirasProjetos.length + 4), rows: 250 },
    { title: GOV_ABAS_.CONTROLE_PRAZOS, cols: Math.max(12, GOV_COLUNAS_.GovControlePrazos.length + 4), rows: 200 },
    { title: GOV_ABAS_.VERSOES, cols: Math.max(16, GOV_COLUNAS_.GovHistoricoVersoes.length + 4), rows: 1500 },
    { title: GOV_ABAS_.BASE_B5, cols: Math.max(24, A3MotorGovernanca.BOX5_COLUMNS.length + 4), rows: 4000 },
    { title: GOV_ABAS_.BASE_B6, cols: Math.max(26, A3MotorGovernanca.BOX6_COLUMNS.length + 4), rows: 8000 },
    { title: GOV_ABAS_.CONCILIACAO, cols: 145, rows: 180 }
  ];

  const structRequests = [];
  let nextId = meta.maxSheetId + 1;
  abasNecessarias.forEach(spec => {
    const existingProp = meta.sheetsByTitle[spec.title];
    if (!existingProp) {
      structRequests.push({
        addSheet: {
          properties: {
            sheetId: nextId++,
            title: spec.title,
            hidden: false,
            gridProperties: {
              rowCount: spec.rows,
              columnCount: spec.cols,
              frozenRowCount: spec.title === GOV_ABAS_.CONCILIACAO ? 4 : 1
            }
          }
        }
      });
    } else {
      const gp = existingProp.gridProperties || {};
      const curCols = Number(gp.columnCount || 0);
      const curRows = Number(gp.rowCount || 0);
      if (curCols > 0 && (curCols < spec.cols || curRows < spec.rows)) {
        structRequests.push({
          updateSheetProperties: {
            properties: {
              sheetId: existingProp.sheetId,
              gridProperties: {
                rowCount: Math.max(curRows, spec.rows),
                columnCount: Math.max(curCols, spec.cols),
                frozenRowCount: spec.title === GOV_ABAS_.CONCILIACAO ? 4 : 1
              }
            },
            fields: 'gridProperties(rowCount,columnCount,frozenRowCount)'
          }
        });
      }
    }
  });

  if (structRequests.length) {
    Sheets.Spreadsheets.batchUpdate({ requests: structRequests }, baseId);
    meta = govPlanilhaMeta_(baseId);
  }

  // Lê as 5 primeiras linhas de cada aba Gov* usando notação de linhas (!1:5), imune ao limite de colunas da aba
  const govTitles = Object.keys(GOV_COLUNAS_);
  const checkRes = Sheets.Spreadsheets.Values.batchGet(baseId, {
    ranges: govTitles.map(t => "'" + t + "'!1:5"),
    valueRenderOption: 'UNFORMATTED_VALUE'
  });

  const valueUpdates = [];
  const defaultPreview = A3MotorGovernanca.simulateGovernance({ hoje: hoje_(), box5Rows: [], box6Rows: [], projetos: [] }, {}, {}, 'TODOS', hoje_());
  const previewFormulaByCode = Object.create(null);
  ((defaultPreview.sheetsPreview && defaultPreview.sheetsPreview.indicadores) || []).forEach(it => {
    previewFormulaByCode[it.codigo] = it.formulaSheetsProjeto;
  });

  govTitles.forEach((title, idx) => {
    const existing = ((checkRes.valueRanges || [])[idx] || {}).values || [];
    const cols = GOV_COLUNAS_[title];
    const hasHeader = existing.length > 0 && existing[0] && existing[0][0] === cols[0];
    const hasData = existing.length > 1 && existing.slice(1).some(r => r && r.some(c => String(c == null ? '' : c).trim() !== ''));

    if (!hasHeader || (!hasData && title !== GOV_ABAS_.METADADOS_B6 && title !== GOV_ABAS_.VERSOES)) {
      let rowsToWrite = [cols];
      if (title === GOV_ABAS_.VARIAVEIS) {
        A3MotorGovernanca.DEFAULT_VARIABLES.forEach(v => {
          rowsToWrite.push([v.codigo, v.nome, v.fonte, v.agregacao, v.coluna_soma, v.filtros, v.aplicar_competencia ? 'SIM' : 'NAO', 'SIM', v.descricao, 'OK', agora, autor]);
        });
      } else if (title === GOV_ABAS_.FORMULAS) {
        A3MotorGovernanca.DEFAULT_FORMULAS.forEach(f => {
          rowsToWrite.push([f.codigo, f.nome, f.categoria, f.unidade, f.casas_decimais, f.direcao, f.formula, 'SIM', f.descricao, previewFormulaByCode[f.codigo] || '', 'OK', agora, autor]);
        });
      } else if (title === GOV_ABAS_.PARAMETROS) {
        A3MotorGovernanca.DEFAULT_PARAMS.forEach(p => {
          const valStr = p.tipo === 'BOOLEAN' ? (p.valor ? 'SIM' : 'NAO') : p.valor;
          rowsToWrite.push([p.chave, valStr, p.tipo, p.grupo, p.unidade, p.min, p.max, p.descricao, 'OK', agora, autor]);
        });
      } else if (title === GOV_ABAS_.TRIGGERS) {
        const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
        const cfgAlertas = (!emDemo && typeof alertasA3Config_ === 'function') ? alertasA3Config_() : null;
        GOV_TRIGGERS_DEFAULTS_.forEach(t => {
          let v = t.valor;
          if (t.chave === 'MUDANCAS_ATIVO' && cfgAlertas) v = cfgAlertas.ativo ? 'SIM' : 'NAO';
          if (t.chave === 'VENCIMENTO_ATIVO' && cfgAlertas) v = cfgAlertas.ativo ? 'SIM' : 'NAO';
          rowsToWrite.push([t.chave, v, t.grupo, t.descricao, agora, autor]);
        });
      } else if (title === GOV_ABAS_.CARTEIRAS) {
        const projetos = lerTabelas_(['Projetos']).Projetos;
        projetos.slice().sort((a, b) => Number(a.numero || 9999) - Number(b.numero || 9999)).forEach(p => {
          const gestor = govGestorPadraoProjeto_(p.projeto_id);
          rowsToWrite.push([
            p.projeto_id,
            p.fonte_codigo || p.projeto_id,
            gerSeguro_(p.nome),
            gerSeguro_(p.lider_nome || ''),
            String(p.lider_email || '').trim().toLowerCase(),
            gestor.nome,
            gestor.email,
            'SIM',
            'SIM',
            agora,
            autor
          ]);
        });
      } else if (title === GOV_ABAS_.CONTROLE_PRAZOS) {
        const usuarios = lerTabelas_(['Usuarios']).Usuarios || [];
        usuarios
          .filter(u => u && ativo_(u.ativo))
          .sort((a, b) => {
            const pa = String(a.perfil || '').trim().toUpperCase() === 'GESTAO' ? 0 : 1;
            const pb = String(b.perfil || '').trim().toUpperCase() === 'GESTAO' ? 0 : 1;
            if (pa !== pb) return pa - pb;
            return String(a.nome || a.email || '').localeCompare(String(b.nome || b.email || ''), 'pt-BR');
          })
          .forEach(u => {
            const perfilU = String(u.perfil || '').trim().toUpperCase();
            rowsToWrite.push([
              String(u.email || '').trim().toLowerCase(),
              String(u.nome || '').trim(),
              perfilU,
              perfilU === 'GESTAO' ? 'SIM' : 'NAO',
              'Padrão inicial (' + perfilU + ')',
              agora,
              autor
            ]);
          });
      }
      valueUpdates.push({
        range: "'" + title + "'!A1",
        values: rowsToWrite
      });
    } else if (!hasHeader) {
      valueUpdates.push({ range: "'" + title + "'!A1", values: [cols] });
    }
  });

  if (valueUpdates.length) {
    Sheets.Spreadsheets.Values.batchUpdate({
      valueInputOption: 'RAW',
      data: valueUpdates
    }, baseId);
  }

  try {
    if (ctxGetProp_(GOV_PROPS_.SCHEMA_VER) !== GOV_SCHEMA_VERSION_) {
      govMigrarGovernancaV2_(baseId, autor);
    }
  } catch (eMig) {
    console.warn('Aviso na migração Gov v2: ' + (eMig && eMig.message ? eMig.message : String(eMig)));
  }

  // Sincroniza catálogo GovMetadadosBox6 sob demanda sem travar o carregamento rápido
  if (!opcoes.pularCatalogoBox6) {
    try { govSincronizarCatalogoMetadadosBox6_(baseId, autor); } catch (_) {}
  }

  try {
    ctxSetProps_({
      A3_GOV_READY_BASE: baseId,
      A3_GOV_SCHEMA_VER: GOV_SCHEMA_VERSION_,
      A3_GOV_CONC_GID: String((meta.sheetsByTitle[GOV_ABAS_.CONCILIACAO] && meta.sheetsByTitle[GOV_ABAS_.CONCILIACAO].sheetId) || ''),
      A3_GOV_FORM_GID: String((meta.sheetsByTitle[GOV_ABAS_.FORMULAS] && meta.sheetsByTitle[GOV_ABAS_.FORMULAS].sheetId) || ''),
      A3_GOV_VERS_GID: String((meta.sheetsByTitle[GOV_ABAS_.VERSOES] && meta.sheetsByTitle[GOV_ABAS_.VERSOES].sheetId) || ''),
      A3_GOV_TITLE: String(meta.title || ''),
      A3_GOV_LOCALE: String(meta.locale || 'pt_BR')
    });
  } catch (_) {}

  return meta;
}

function govLerTabelaAba_(baseId, title, cols) {
  const res = Sheets.Spreadsheets.Values.batchGet(baseId, {
    ranges: ["'" + title + "'"],
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'FORMATTED_STRING'
  });
  const values = (((res.valueRanges || [])[0] || {}).values) || [];
  if (!values.length) return [];
  const header = values[0].map(h => String(h == null ? '' : h).trim());
  return values.slice(1).map((row, idx) => {
    const obj = { _linha: idx + 2 };
    cols.forEach((col, cIdx) => {
      const pos = header.indexOf(col) >= 0 ? header.indexOf(col) : cIdx;
      obj[col] = row[pos] == null ? '' : row[pos];
    });
    return obj;
  }).filter(r => cols.some(c => String(r[c] == null ? '' : r[c]).trim() !== ''));
}

function govSincronizarCatalogoMetadadosBox6_(baseId, autorOpt) {
  const pronto = typeof b6Ler_ === 'function' && typeof b6Dto_ === 'function' && ctxGetProp_('B6_SCHEMA_VERSION') === '1';
  if (!pronto) return [];

  const cols = GOV_COLUNAS_.GovMetadadosBox6;
  const existentes = govLerTabelaAba_(baseId, GOV_ABAS_.METADADOS_B6, cols);
  const mapaExistente = Object.create(null);
  existentes.forEach(r => {
    mapaExistente[String(r.projeto_id) + '||' + String(r.indicador_id)] = r;
  });

  const projetos = lerTabelas_(['Projetos']).Projetos;
  const projCodeMap = Object.create(null);
  projetos.forEach(p => { projCodeMap[p.projeto_id] = p.fonte_codigo || p.projeto_id; });

  const quadros = b6Ler_(['Box6Quadros']).Box6Quadros || [];
  const novasLinhas = [];
  const agora = agora_();
  const autor = autorOpt || 'sistema@verticeooh.com.br';

  quadros.forEach(reg => {
    let dto;
    try { dto = b6Dto_(reg); } catch (_) { return; }
    (dto.groups || []).forEach(g => {
      if (['KPI', 'PREDITIVA'].indexOf(g.kind) < 0) return;
      (g.rows || []).forEach(linha => {
        if (linha.archived) return;
        const key = String(reg.projeto_id) + '||' + String(linha.id);
        if (mapaExistente[key]) return;
        const emptyGov = { paramMap: {}, metadadosBox6Map: {} };
        const autoClass = gerClassificarLinhaBox6_(Object.assign({}, linha, { natureza: undefined, incluirConsolidado: undefined }), reg.projeto_id, emptyGov);
        const ruleEff = typeof b6FarolEffectiveRule_ === 'function' ? b6FarolEffectiveRule_(reg.projeto_id, linha, emptyGov) : {};
        novasLinhas.push([
          reg.projeto_id,
          projCodeMap[reg.projeto_id] || reg.projeto_id,
          linha.id,
          g.kind,
          gerSeguro_(linha.name),
          gerSeguro_(linha.goal),
          autoClass.natureza,
          '',
          '',
          ruleEff.direction || '',
          '',
          ruleEff.zeroTolerance !== undefined ? ruleEff.zeroTolerance : '',
          autoClass.motivoRevisao || autoClass.motivoExclusao || '',
          agora,
          autor
        ]);
      });
    });
  });

  if (!existentes.length) {
    Sheets.Spreadsheets.Values.update(
      { values: [cols].concat(novasLinhas) },
      baseId,
      "'" + GOV_ABAS_.METADADOS_B6 + "'!A1",
      { valueInputOption: 'RAW' }
    );
  } else if (novasLinhas.length) {
    const startRow = existentes[existentes.length - 1]._linha + 1;
    Sheets.Spreadsheets.Values.update(
      { values: novasLinhas },
      baseId,
      "'" + GOV_ABAS_.METADADOS_B6 + "'!A" + startRow,
      { valueInputOption: 'RAW' }
    );
  }

  return novasLinhas.length ? govLerTabelaAba_(baseId, GOV_ABAS_.METADADOS_B6, cols) : existentes;
}

function govEnriquecerMetadadosBox6_(govCfg) {
  const map = (govCfg && govCfg.metadadosBox6Map) || {};
  const list = Object.values(map);
  if (!list.length) return [];

  const linhasPorChave = Object.create(null);
  try {
    const pronto = typeof b6Ler_ === 'function' && typeof b6Dto_ === 'function' && ctxGetProp_('B6_SCHEMA_VERSION') === '1';
    if (pronto) {
      (b6Ler_(['Box6Quadros']).Box6Quadros || []).forEach(reg => {
        try {
          const dto = b6Dto_(reg);
          (dto.groups || []).forEach(g => {
            if (['KPI', 'PREDITIVA'].indexOf(g.kind) < 0) return;
            (g.rows || []).forEach(l => {
              if (!l.archived) linhasPorChave[String(reg.projeto_id) + '||' + String(l.id)] = l;
            });
          });
        } catch (_) {}
      });
    }
  } catch (_) {}

  const emptyGov = { paramMap: (govCfg && govCfg.paramMap) || {}, metadadosBox6Map: {} };
  return list.map(m => {
    const key = String(m.projeto_id || '') + '||' + String(m.indicador_id || '');
    const linhaBruta = linhasPorChave[key] || { id: m.indicador_id, name: m.indicador_nome, goal: m.meta_atual, values: {} };
    const linhaSemMeta = Object.assign({}, linhaBruta, { natureza: undefined, incluirConsolidado: undefined });
    const autoClass = gerClassificarLinhaBox6_(linhaSemMeta, m.projeto_id, emptyGov);
    const effClass = gerClassificarLinhaBox6_(linhaBruta, m.projeto_id, govCfg);
    const ajustadoManual = govMetaBox6TemOverride_(m);
    const barradoPalavra = autoClass.motivoBloqueio === 'TERMO_FINANCEIRO';
    return Object.assign({}, m, {
      unidade: effClass.unidade || autoClass.unidade || 'NUMERO',
      natureza_efetiva: effClass.natureza,
      efetivamente_incluido: !!effClass.incluirConsolidado,
      motivo_bloqueio_auto: autoClass.motivoBloqueio || '',
      motivo_bloqueio: effClass.motivoBloqueio || '',
      termo_detectado: effClass.termoDetectado || autoClass.termoDetectado || '',
      barrado_palavra_financeira: barradoPalavra,
      revisao_sugerida: !ajustadoManual && !!autoClass.revisaoSugerida,
      motivo_revisao: autoClass.motivoRevisao || autoClass.motivoExclusao || '',
      ajustado_manual: ajustadoManual
    });
  });
}

/**
 * Carrega a configuração ativa de governança diretamente da planilha vinculada.
 * Se houver erro de sintaxe manual em alguma linha da planilha, preserva o sistema estável
 * sinalizando os avisos e aplicando fallback seguro por item inválido.
 */
function govCarregarConfigAtiva_(forcarReleitura, opcoes) {
  if (!forcarReleitura && CACHE_GOV_EXEC_ && (!opcoes || opcoes.leve || CACHE_GOV_EXEC_._completo)) {
    return CACHE_GOV_EXEC_;
  }
  if (GOV_CARREGANDO_EXEC_) return CACHE_GOV_EXEC_;
  GOV_CARREGANDO_EXEC_ = true;
  try {
    return govCarregarConfigAtivaInterno_(!!forcarReleitura, opcoes || {});
  } finally {
    GOV_CARREGANDO_EXEC_ = false;
  }
}

function govCarregarConfigAtivaInterno_(forcarReleitura, opcoes) {
  const baseId = configuracao_().id;
  const leve = !!(opcoes && opcoes.leve) && !forcarReleitura;

  if (leve) {
    try {
      const cachedJson = CacheService.getScriptCache().get('A3_GOV_FAST_V3_' + baseId);
      if (cachedJson && ctxGetProp_(GOV_PROPS_.SCHEMA_VER) === GOV_SCHEMA_VERSION_) {
        const parsed = JSON.parse(cachedJson);
        const val = A3MotorGovernanca.validateGovernanceConfig({
          variaveis: parsed.effectiveVariaveis || parsed.rawVariaveis,
          formulas: parsed.effectiveFormulas || parsed.rawFormulas,
          parametros: parsed.effectiveParametros || parsed.rawParametros
        });
        parsed.validacao = val;
        parsed.paramMap = val.paramMap;
        parsed._completo = false;
        CACHE_GOV_EXEC_ = parsed;
        return parsed;
      }
    } catch (_) {}
  }

  let meta = null;
  let batch = null;
  const readyBase = ctxGetProp_('A3_GOV_READY_BASE') === baseId
    && ctxGetProp_(GOV_PROPS_.SCHEMA_VER) === GOV_SCHEMA_VERSION_
    && !(opcoes && opcoes.garantirEstrutura);

  if (readyBase) {
    try {
      const fastRanges = [
        "'" + GOV_ABAS_.VARIAVEIS + "'",
        "'" + GOV_ABAS_.FORMULAS + "'",
        "'" + GOV_ABAS_.PARAMETROS + "'",
        "'" + GOV_ABAS_.METADADOS_B6 + "'",
        "'" + GOV_ABAS_.TRIGGERS + "'",
        "'" + GOV_ABAS_.CARTEIRAS + "'"
      ];
      if (!leve) fastRanges.push("'" + GOV_ABAS_.VERSOES + "'");
      batch = Sheets.Spreadsheets.Values.batchGet(baseId, {
        ranges: fastRanges,
        valueRenderOption: 'UNFORMATTED_VALUE',
        dateTimeRenderOption: 'FORMATTED_STRING'
      });
      const v0 = (((batch.valueRanges || [])[0] || {}).values) || [];
      if (v0.length < 2) {
        batch = null;
      } else {
        const localeSaved = ctxGetProp_('A3_GOV_LOCALE') || 'pt_BR';
        const concGid = ctxGetProp_('A3_GOV_CONC_GID');
        const formGid = ctxGetProp_('A3_GOV_FORM_GID');
        const versGid = ctxGetProp_('A3_GOV_VERS_GID');
        meta = {
          title: ctxGetProp_('A3_GOV_TITLE') || '',
          locale: localeSaved,
          sep: /^(?:pt|es|fr|de|it|nl|ru|pl|tr|da|sv|fi|nb|cs|hu|ro|sk|sl|uk|vi|id)/i.test(localeSaved) ? ';' : ',',
          sheetsByTitle: {
            ConciliacaoIndicadores: concGid ? { sheetId: Number(concGid) } : null,
            GovFormulasIndicadores: formGid ? { sheetId: Number(formGid) } : null,
            GovHistoricoVersoes: versGid ? { sheetId: Number(versGid) } : null
          }
        };
      }
    } catch (_) {
      batch = null;
    }
  }

  if (!batch) {
    meta = govGarantirEstruturaPlanilha_(null, { pularCatalogoBox6: true });
    const ranges = [
      "'" + GOV_ABAS_.VARIAVEIS + "'",
      "'" + GOV_ABAS_.FORMULAS + "'",
      "'" + GOV_ABAS_.PARAMETROS + "'",
      "'" + GOV_ABAS_.METADADOS_B6 + "'",
      "'" + GOV_ABAS_.TRIGGERS + "'",
      "'" + GOV_ABAS_.CARTEIRAS + "'"
    ];
    if (!leve) ranges.push("'" + GOV_ABAS_.VERSOES + "'");
    batch = Sheets.Spreadsheets.Values.batchGet(baseId, {
      ranges: ranges,
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING'
    });
  }

  function mapRows(idx, cols) {
    const values = (((batch.valueRanges || [])[idx] || {}).values) || [];
    if (values.length < 2) return [];
    const header = values[0].map(h => String(h == null ? '' : h).trim());
    return values.slice(1).map((r, i) => {
      const o = { _linha: i + 2 };
      cols.forEach((c, cIdx) => {
        const pos = header.indexOf(c) >= 0 ? header.indexOf(c) : cIdx;
        o[c] = r[pos] == null ? '' : r[pos];
      });
      return o;
    }).filter(o => cols.some(c => String(o[c] == null ? '' : o[c]).trim() !== ''));
  }

  const rawVariaveis = mapRows(0, GOV_COLUNAS_.GovVariaveisBase).map(r => ({
    _linha: r._linha,
    codigo: String(r.codigo || '').trim(),
    nome: String(r.nome || r.codigo || '').trim(),
    fonte: String(r.fonte || 'BOX5').trim().toUpperCase(),
    agregacao: String(r.agregacao || 'CONTAGEM').trim().toUpperCase(),
    coluna_soma: String(r.coluna_soma || '').trim(),
    filtros: String(r.filtros || '').trim(),
    aplicar_competencia: govParseBooleanoSheet_(r.aplicar_competencia, String(r.fonte || '').toUpperCase() === 'BOX6'),
    ativo: govParseBooleanoSheet_(r.ativo, true),
    descricao: String(r.descricao || '').trim(),
    atualizado_em: String(r.atualizado_em || ''),
    atualizado_por: String(r.atualizado_por || '')
  }));

  const rawFormulas = mapRows(1, GOV_COLUNAS_.GovFormulasIndicadores).map(r => ({
    _linha: r._linha,
    codigo: String(r.codigo || '').trim(),
    nome: String(r.nome || r.codigo || '').trim(),
    categoria: String(r.categoria || 'EXTRA').trim().toUpperCase(),
    unidade: String(r.unidade == null ? '%' : r.unidade).trim(),
    casas_decimais: r.casas_decimais === '' ? 1 : Number(r.casas_decimais),
    direcao: String(r.direcao || 'MAIOR_MELHOR').trim().toUpperCase(),
    formula: String(r.formula || '').trim(),
    ativo: govParseBooleanoSheet_(r.ativo, true),
    descricao: String(r.descricao || '').trim(),
    formula_sheets_gerada: String(r.formula_sheets_gerada || ''),
    atualizado_em: String(r.atualizado_em || ''),
    atualizado_por: String(r.atualizado_por || '')
  }));

  const rawParametrosLidos = mapRows(2, GOV_COLUNAS_.GovParametrosGerais).map(r => ({
    _linha: r._linha,
    chave: String(r.chave || '').trim(),
    valor: r.valor,
    tipo: String(r.tipo || 'NUMBER').trim().toUpperCase(),
    grupo: String(r.grupo || '').trim(),
    unidade: String(r.unidade || '').trim(),
    min: r.min === '' ? 0 : Number(r.min),
    max: r.max === '' ? 100 : Number(r.max),
    descricao: String(r.descricao || '').trim(),
    atualizado_em: String(r.atualizado_em || ''),
    atualizado_por: String(r.atualizado_por || '')
  }));
  const paramKeysSet = new Set(rawParametrosLidos.map(p => p.chave).filter(Boolean));
  const rawParametros = rawParametrosLidos.slice();
  A3MotorGovernanca.DEFAULT_PARAMS.forEach(p => {
    if (!paramKeysSet.has(p.chave)) {
      rawParametros.push({
        _linha: null,
        chave: p.chave,
        valor: p.tipo === 'BOOLEAN' ? (p.valor ? 'SIM' : 'NAO') : p.valor,
        tipo: p.tipo,
        grupo: p.grupo,
        unidade: p.unidade,
        min: p.min,
        max: p.max,
        descricao: p.descricao,
        atualizado_em: '',
        atualizado_por: ''
      });
    }
  });

  const metadadosBox6 = mapRows(3, GOV_COLUNAS_.GovMetadadosBox6);
  const metadadosBox6Map = Object.create(null);
  metadadosBox6.forEach(m => {
    const key = String(m.projeto_id || '').trim() + '||' + String(m.indicador_id || '').trim();
    const overrideNat = String(m.natureza_override || '').trim().toUpperCase();
    const incRaw = String(m.incluir_consolidado == null ? '' : m.incluir_consolidado).trim();
    const tolRel = m.tolerancia_relativa_pct === '' || m.tolerancia_relativa_pct === null ? null : Number(String(m.tolerancia_relativa_pct).replace(',', '.'));
    const tolZero = m.tolerancia_zero_abs === '' || m.tolerancia_zero_abs === null ? null : Number(String(m.tolerancia_zero_abs).replace(',', '.'));
    metadadosBox6Map[key] = {
      projeto_id: String(m.projeto_id || '').trim(),
      projeto_codigo: String(m.projeto_codigo || '').trim(),
      indicador_id: String(m.indicador_id || '').trim(),
      tipo: String(m.tipo || '').trim(),
      indicador_nome: String(m.indicador_nome || '').trim(),
      meta_atual: String(m.meta_atual || '').trim(),
      natureza_auto: String(m.natureza_auto || 'OPERACIONAL').trim().toUpperCase(),
      natureza_override: (overrideNat === 'OPERACIONAL' || overrideNat === 'FINANCEIRO') ? overrideNat : '',
      incluir_consolidado: incRaw === '' ? null : govParseBooleanoSheet_(incRaw, true),
      sentido_meta: ['gte', 'lte'].includes(String(m.sentido_meta || '').trim().toLowerCase()) ? String(m.sentido_meta).trim().toLowerCase() : '',
      tolerancia_relativa_pct: Number.isFinite(tolRel) && tolRel >= 0 ? tolRel : null,
      tolerancia_zero_abs: Number.isFinite(tolZero) && tolZero >= 0 ? tolZero : null,
      observacao: String(m.observacao || '').trim()
    };
  });

  const triggersRows = mapRows(4, GOV_COLUNAS_.GovTriggersAlertas);
  const triggersMap = Object.create(null);
  GOV_TRIGGERS_DEFAULTS_.forEach(d => { triggersMap[d.chave] = d.valor; });
  triggersRows.forEach(r => { if (r.chave) triggersMap[String(r.chave).trim()] = String(r.valor == null ? '' : r.valor).trim(); });

  const carteirasRows = mapRows(5, GOV_COLUNAS_.GovCarteirasProjetos);
  const carteirasMap = Object.create(null);
  carteirasRows.forEach(r => {
    const pid = String(r.projeto_id || '').trim();
    if (!pid) return;
    carteirasMap[pid] = {
      projeto_id: pid,
      projeto_codigo: String(r.projeto_codigo || pid).trim(),
      projeto_nome: String(r.projeto_nome || '').trim(),
      lider_nome: String(r.lider_nome || '').trim(),
      lider_email: String(r.lider_email || '').trim().toLowerCase(),
      gestor_responsavel_nome: String(r.gestor_responsavel_nome || '').trim(),
      gestor_responsavel_email: String(r.gestor_responsavel_email || '').trim().toLowerCase(),
      alertas_mudancas_ativo: govParseBooleanoSheet_(r.alertas_mudancas_ativo, true),
      alertas_vencimento_ativo: govParseBooleanoSheet_(r.alertas_vencimento_ativo, true)
    };
  });

  const versoesRows = (batch.valueRanges && batch.valueRanges.length >= 7)
    ? govMapearLinhasVersoes_((((batch.valueRanges || [])[6] || {}).values) || [])
    : [];

  let validacao = A3MotorGovernanca.validateGovernanceConfig({
    variaveis: rawVariaveis,
    formulas: rawFormulas,
    parametros: rawParametros
  });

  const errosPlanilha = validacao.ok ? [] : validacao.errors.slice();
  let effectiveVariaveis = rawVariaveis;
  let effectiveFormulas = rawFormulas;
  let effectiveParametros = rawParametros;

  // Se houver erro manual na planilha, repara apenas os itens quebrados usando a última versão válida ou padrão @138
  if (!validacao.ok) {
    let fallbackSnap = null;
    for (let i = versoesRows.length - 1; i >= 0; i--) {
      try {
        const parsedSnap = govDecodificarSnapshot_(versoesRows[i].snapshot_json) || {};
        const checkSnap = A3MotorGovernanca.validateGovernanceConfig(parsedSnap);
        if (checkSnap.ok) { fallbackSnap = parsedSnap; break; }
      } catch (_) {}
    }
    effectiveVariaveis = (fallbackSnap && fallbackSnap.variaveis) || A3MotorGovernanca.DEFAULT_VARIABLES;
    effectiveFormulas = (fallbackSnap && fallbackSnap.formulas) || A3MotorGovernanca.DEFAULT_FORMULAS;
    effectiveParametros = (fallbackSnap && fallbackSnap.parametros) || A3MotorGovernanca.DEFAULT_PARAMS;
    validacao = A3MotorGovernanca.validateGovernanceConfig({
      variaveis: effectiveVariaveis,
      formulas: effectiveFormulas,
      parametros: effectiveParametros
    });
  }

  const snapshotCore = govMontarSnapshotCore_(
    rawVariaveis,
    rawFormulas,
    rawParametros,
    triggersMap,
    Object.values(carteirasMap),
    metadadosBox6Map
  );
  const hashAtual = govHashObjeto_(snapshotCore);

  // Garante versão inicial V0001 caso GovHistoricoVersoes ainda esteja vazia (apenas na leitura completa)
  const leituraCompleta = !!(batch.valueRanges && batch.valueRanges.length >= 7);
  const pularAutoVersao = !!(opcoes && opcoes.pularAutoRegistroVersao);
  const emDemoGov = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
  if (!pularAutoVersao && leituraCompleta && !versoesRows.length && errosPlanilha.length === 0) {
    govRegistrarVersao_(baseId, meta, {
      autor_email: emDemoGov ? 'gestao.demo@demo.verticeooh.com.br' : 'arquitetura.dados@verticeooh.com.br',
      autor_nome: emDemoGov ? 'Gestão Portfólio (Baseline Demo)' : 'Governança A3 (Baseline v2)',
      origem: 'SISTEMA_BASELINE',
      comentario: 'Versão inicial oficial sincronizada com a Reforma de Governança v2.',
      hash_config: hashAtual,
      resumo_alteracoes: 'Inicialização das 32 variáveis da Camada 1, 11 fórmulas oficiais da Camada 2 e 21 parâmetros estruturais.',
      snapshot: snapshotCore
    });
    try { ctxDeleteProp_('A3_GOV_MIGRATED_V2_PENDING_LOG'); } catch (_) {}
  } else if (!pularAutoVersao && leituraCompleta && errosPlanilha.length === 0) {
    const lastHash = ctxGetProp_(GOV_PROPS_.LAST_HASH) || (versoesRows.length ? versoesRows[versoesRows.length - 1].hash_config : '');
    if (lastHash && lastHash !== hashAtual) {
      const foiMigracaoV2 = ctxGetProp_('A3_GOV_MIGRATED_V2_PENDING_LOG') === '1';
      govRegistrarVersao_(baseId, meta, {
        autor_email: foiMigracaoV2 ? 'sistema@verticeooh.com.br' : 'planilha.vinculada@verticeooh.com.br',
        autor_nome: foiMigracaoV2 ? 'Reforma Governança A3 v2.0' : 'Edição direta no Google Sheets',
        origem: foiMigracaoV2 ? 'MIGRACAO_A3_V2' : 'PLANILHA_SHEETS',
        comentario: foiMigracaoV2
          ? 'Atualização automática Onda 1 + Onda 2 (32 variáveis Camada 1, 21 parâmetros e blindagem dos 11 indicadores oficiais).'
          : 'Alteração detectada diretamente nas abas Gov* da planilha vinculada.',
        hash_config: hashAtual,
        resumo_alteracoes: foiMigracaoV2
          ? 'Migração idempotente do esquema de Governança v2 preservando overrides existentes.'
          : 'Sincronização automática de edição manual realizada no Google Sheets.',
        snapshot: snapshotCore
      });
      if (foiMigracaoV2) {
        try { ctxDeleteProp_('A3_GOV_MIGRATED_V2_PENDING_LOG'); } catch (_) {}
      }
    }
  }

  const resultado = {
    _completo: leituraCompleta,
    spreadsheetId: baseId,
    spreadsheetTitle: meta.title,
    spreadsheetUrl: govUrlPlanilha_(baseId),
    conciliacaoUrl: govUrlPlanilha_(baseId, meta.sheetsByTitle[GOV_ABAS_.CONCILIACAO] && meta.sheetsByTitle[GOV_ABAS_.CONCILIACAO].sheetId),
    formulasSheetUrl: govUrlPlanilha_(baseId, meta.sheetsByTitle[GOV_ABAS_.FORMULAS] && meta.sheetsByTitle[GOV_ABAS_.FORMULAS].sheetId),
    locale: meta.locale,
    sep: meta.sep,
    sheetsByTitle: meta.sheetsByTitle,
    hashAtual: hashAtual,
    ultimaSincronizacao: ctxGetProp_(GOV_PROPS_.LAST_SYNC_AT) || '',
    versaoAtivaId: ctxGetProp_(GOV_PROPS_.LAST_VERSION_ID) || (versoesRows.length ? versoesRows[versoesRows.length - 1].versao_id : 'V0001'),
    errosPlanilha: errosPlanilha,
    rawVariaveis: rawVariaveis,
    rawFormulas: rawFormulas,
    rawParametros: rawParametros,
    effectiveVariaveis: effectiveVariaveis,
    effectiveFormulas: effectiveFormulas,
    effectiveParametros: effectiveParametros,
    validacao: validacao,
    paramMap: validacao.paramMap,
    metadadosBox6: metadadosBox6,
    metadadosBox6Map: metadadosBox6Map,
    triggersMap: triggersMap,
    carteirasList: Object.values(carteirasMap),
    carteirasMap: carteirasMap,
    versoes: versoesRows.slice().reverse().slice(0, 80).map(v => ({
      versao_id: v.versao_id,
      data_hora: v.data_hora,
      autor_email: v.autor_email,
      autor_nome: v.autor_nome,
      origem: v.origem,
      comentario: v.comentario,
      hash_config: v.hash_config,
      resumo_alteracoes: v.resumo_alteracoes
    })),
    versoesRaw: versoesRows
  };

  try {
    const cacheable = Object.assign({}, resultado, { validacao: undefined, versoes: [], versoesRaw: [], sheetsByTitle: {} });
    const serialized = JSON.stringify(cacheable);
    if (serialized.length < 95000) {
      CacheService.getScriptCache().put('A3_GOV_FAST_V3_' + baseId, serialized, 120);
    }
  } catch (_) {}

  CACHE_GOV_EXEC_ = resultado;
  return resultado;
}

function govRegistrarVersao_(baseId, metaOpt, info) {
  const meta = metaOpt || govPlanilhaMeta_(baseId);
  const sheetProp = meta.sheetsByTitle[GOV_ABAS_.VERSOES];
  if (!sheetProp) return null;

  const colARes = Sheets.Spreadsheets.Values.batchGet(baseId, {
    ranges: ["'" + GOV_ABAS_.VERSOES + "'!A:A"],
    valueRenderOption: 'UNFORMATTED_VALUE'
  });
  const colAVals = (((colARes.valueRanges || [])[0] || {}).values) || [];
  let countRows = 0;
  let maxNum = 0;
  for (let i = 1; i < colAVals.length; i++) {
    const cell = String((colAVals[i] && colAVals[i][0]) || '').trim();
    if (!cell) continue;
    countRows++;
    const m = /^V(\d+)$/i.exec(cell);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  const nextNum = Math.max(countRows, maxNum) + 1;
  const versaoId = 'V' + String(nextNum).padStart(4, '0');

  const snapChunks = govCodificarSnapshotCelulas_(info.snapshot || {});
  const registro = {
    versao_id: versaoId,
    data_hora: agora_(),
    autor_email: info.autor_email || '',
    autor_nome: info.autor_nome || '',
    origem: info.origem || 'PAINEL_GOVERNANCA',
    comentario: String(info.comentario || '').slice(0, 4000),
    hash_config: info.hash_config || '',
    resumo_alteracoes: String(info.resumo_alteracoes || '').slice(0, 4000),
    snapshot_json: snapChunks[0] || '{}'
  };

  const rowObj = linha_(GOV_COLUNAS_.GovHistoricoVersoes, registro);
  for (let i = 1; i < snapChunks.length; i++) {
    rowObj.values.push(celula_(snapChunks[i]));
  }

  const requests = [];
  if (snapChunks.length > 1) {
    const neededCols = GOV_COLUNAS_.GovHistoricoVersoes.length + snapChunks.length - 1;
    let fullSheetProp = sheetProp;
    if (!fullSheetProp.gridProperties) {
      const fullMeta = govPlanilhaMeta_(baseId);
      fullSheetProp = fullMeta.sheetsByTitle[GOV_ABAS_.VERSOES] || sheetProp;
    }
    const gp = fullSheetProp.gridProperties || {};
    if (Number(gp.columnCount || 0) < neededCols) {
      requests.push({
        updateSheetProperties: {
          properties: {
            sheetId: sheetProp.sheetId,
            gridProperties: {
              rowCount: Math.max(Number(gp.rowCount || 1500), 1500),
              columnCount: neededCols,
              frozenRowCount: gp.frozenRowCount !== undefined ? gp.frozenRowCount : 1
            }
          },
          fields: 'gridProperties(rowCount,columnCount,frozenRowCount)'
        }
      });
    }
  }

  requests.push({
    appendCells: {
      sheetId: sheetProp.sheetId,
      rows: [rowObj],
      fields: 'userEnteredValue'
    }
  });

  Sheets.Spreadsheets.batchUpdate({ requests: requests }, baseId);

  ctxSetProp_(GOV_PROPS_.LAST_HASH, registro.hash_config);
  ctxSetProp_(GOV_PROPS_.LAST_VERSION_ID, versaoId);
  return versaoId;
}

/**
 * Constrói o dataset analítico completo (BaseBox5Analitica + BaseBox6Analitica) a partir
 * das tabelas operacionais vigentes, aplicando os parâmetros, metadados de governança e
 * reconstrução histórica do Box 5 quando uma competência encerrada é selecionada.
 */
function govConstruirDatasetAnalitico_(govCfgOpt, competenciaOpt) {
  const govCfg = govCfgOpt || govCarregarConfigAtiva_(false);
  const paramMap = govCfg.paramMap;
  const lim1 = Number(paramMap.AGING_LIMITE_1 ?? 30);
  const lim2 = Number(paramMap.AGING_LIMITE_2 ?? 60);
  const liberarFin = !!paramMap.FIN_LIBERAR_CAIXAS;

  const tabelas = lerTabelas_(['Projetos', 'Acoes', 'Historico']);
  const hoje = hoje_();
  const mesAtual = hoje.slice(0, 7);
  const comp = competenciaOpt == null || competenciaOpt === '' ? 'TODOS' : gerMes_(competenciaOpt);
  const modoSnapshotBox5 = comp !== 'TODOS' && comp < mesAtual;
  const dataRefBox5 = modoSnapshotBox5 ? (prazoLimite_('MES', comp) || hoje) : hoje;
  const conclusoes = modoSnapshotBox5
    ? gerDatasConclusao_(tabelas.Historico, hoje, dataRefBox5)
    : gerDatasConclusao_(tabelas.Historico, hoje);

  const histPorProj = Object.create(null);
  tabelas.Historico.forEach(ev => {
    if (ev && ev.projeto_id) {
      (histPorProj[ev.projeto_id] || (histPorProj[ev.projeto_id] = [])).push(ev);
    }
  });

  const prontoB6 = typeof b6Ler_ === 'function' && typeof b6Dto_ === 'function' && ctxGetProp_('B6_SCHEMA_VERSION') === '1';
  const quadrosMap = Object.create(null);
  if (prontoB6) {
    (b6Ler_(['Box6Quadros']).Box6Quadros || []).forEach(q => { quadrosMap[q.projeto_id] = q; });
  }

  const acoesPorProj = Object.create(null);
  tabelas.Acoes.forEach(a => {
    (acoesPorProj[a.projeto_id] || (acoesPorProj[a.projeto_id] = [])).push(a);
  });

  const box5Rows = [];
  const box6Rows = [];
  const projetosMeta = [];
  let totaisIncompletosGlobal = false;

  const projetosOrdenados = tabelas.Projetos.slice().sort((a, b) => Number(a.numero || 9999) - Number(b.numero || 9999) || String(a.nome || '').localeCompare(String(a.nome || ''), 'pt-BR'));

  projetosOrdenados.forEach(p => {
    const pid = p.projeto_id;
    if (typeof ehProjetoTreino_ === 'function' && ehProjetoTreino_(pid)) return;
    const pCodigo = gerSeguro_(p.fonte_codigo || pid);
    const todasProj = acoesPorProj[pid] || [];
    const ativasProj = (modoSnapshotBox5 && typeof gerReconstruirAcoesNaData_ === 'function')
      ? gerReconstruirAcoesNaData_(todasProj, histPorProj[pid] || [], conclusoes, dataRefBox5, hoje)
      : todasProj.filter(acaoAtiva_);
    const lote = acoesPublicasComIsolamento_(ativasProj, dataRefBox5);
    const invalidIds = new Set((lote.invalidas || []).map(x => String(x.acao_id || x.id || '').trim()).filter(Boolean));
    const aderencia = gerAderenciaPrazoOriginal_(lote.validas, conclusoes, dataRefBox5);
    const aderenciaPorId = Object.create(null);
    (aderencia.itens || []).forEach(it => { aderenciaPorId[it.id] = it; });

    const b5Proj = gerProjetarBox5Analitico_(pid, pCodigo, ativasProj, invalidIds, aderenciaPorId, dataRefBox5, lim1, lim2);
    for (let i = 0; i < b5Proj.length; i++) box5Rows.push(b5Proj[i]);

    let box6Erro = false;
    let box6Disponivel = false;
    let incluiMesEmCurso = false;
    let periodoAtivo = false;

    if (quadrosMap[pid]) {
      try {
        let quadro = b6Dto_(quadrosMap[pid]);
        quadro = b6FarolProject_(quadro, govCfg);
        box6Disponivel = true;
        const meses = b6MonthRange_(quadro.measurement.start, quadro.measurement.end);
        periodoAtivo = meses.length > 0;
        incluiMesEmCurso = meses.includes(mesAtual);
        const b6Proj = gerProjetarBox6Analitico_(pid, pCodigo, quadro, govCfg, mesAtual, liberarFin);
        for (let i = 0; i < b6Proj.length; i++) box6Rows.push(b6Proj[i]);
      } catch (_) {
        box6Erro = true;
      }
    }

    const inconsistencia = !!(lote.invalidas.length || box6Erro);
    if (inconsistencia) totaisIncompletosGlobal = true;
    projetosMeta.push({
      id: pid,
      codigo: pCodigo,
      numero: p.numero,
      nome: gerSeguro_(p.nome || ''),
      inconsistencia: inconsistencia,
      box6Erro: box6Erro,
      box6Disponivel: box6Disponivel,
      periodoAtivo: periodoAtivo,
      incluiMesEmCurso: incluiMesEmCurso
    });
  });

  return {
    hoje: hoje,
    competencia: comp,
    modoSnapshotBox5: modoSnapshotBox5,
    dataReferenciaBox5: dataRefBox5,
    totaisIncompletos: totaisIncompletosGlobal,
    box5Rows: box5Rows,
    box6Rows: box6Rows,
    projetos: projetosMeta
  };
}

/**
 * Grava BaseBox5Analitica, BaseBox6Analitica e ConciliacaoIndicadores (com fórmulas nativas
 * COUNTIFS / SUMIFS / IFERROR do Google Sheets) e lê de volta os resultados calculados pelo
 * próprio Google Sheets para certificar Delta = 0 por projeto e portfólio!
 */
function govSincronizarPlanilhaAnalitica_(competenciaOpt, govCfgOpt) {
  const govCfg = govCfgOpt || govCarregarConfigAtiva_(true);
  const baseId = govCfg.spreadsheetId;
  const sep = govCfg.sep;
  const comp = competenciaOpt == null || competenciaOpt === '' ? 'TODOS' : gerMes_(competenciaOpt);
  const dataset = govConstruirDatasetAnalitico_(govCfg, comp);
  const validacao = govCfg.validacao;

  const b5Header = A3MotorGovernanca.BOX5_COLUMNS.map(c => c.header);
  const b5Values = [b5Header].concat(dataset.box5Rows.map(r => A3MotorGovernanca.BOX5_COLUMNS.map(c => r[c.key])));
  const b6Header = A3MotorGovernanca.BOX6_COLUMNS.map(c => c.header);
  const b6Values = [b6Header].concat(dataset.box6Rows.map(r => A3MotorGovernanca.BOX6_COLUMNS.map(c => r[c.key])));

  const box5LastRow = Math.max(2, b5Values.length);
  const box6LastRow = Math.max(2, b6Values.length);

  // Avalia os valores no Motor JS para gravar lado a lado e verificar Delta = 0
  const b5ByProj = Object.create(null);
  const b6ByProj = Object.create(null);
  dataset.box5Rows.forEach(r => { (b5ByProj[r.projeto_id] || (b5ByProj[r.projeto_id] = [])).push(r); });
  dataset.box6Rows.forEach(r => { (b6ByProj[r.projeto_id] || (b6ByProj[r.projeto_id] = [])).push(r); });

  const scopes = [
    {
      id: 'PORTFOLIO',
      nome: 'PORTFÓLIO CONSOLIDADO A3 (' + dataset.projetos.length + ' projetos)',
      tipo: 'PORTFOLIO',
      isPortfolio: true,
      b5: dataset.box5Rows,
      b6: dataset.box6Rows
    }
  ].concat(dataset.projetos.map(p => ({
    id: p.id,
    nome: p.codigo + ' — ' + p.nome,
    tipo: 'PROJETO',
    isPortfolio: false,
    b5: b5ByProj[p.id] || [],
    b6: b6ByProj[p.id] || []
  })));

  // Mapeia colunas dinâmicas em ConciliacaoIndicadores (Linha 4 = cabeçalho, Linha 5 = Portfólio, Linhas 6.. = Projetos)
  const symbolColMap = Object.create(null);
  const concHeader = ['escopo_id', 'escopo_nome', 'tipo_escopo'];
  let colCursor = 3;

  const varColMeta = validacao.variables.map(v => {
    const letter = A3MotorGovernanca.colIndexToLetter(colCursor++);
    symbolColMap[v.codigo] = letter;
    concHeader.push(v.codigo);
    return { v: v, colIndex: colCursor - 1, letter: letter };
  });

  const indColMeta = validacao.orderedFormulas.map(f => {
    const letter = A3MotorGovernanca.colIndexToLetter(colCursor++);
    symbolColMap[f.codigo] = letter;
    concHeader.push(f.codigo);
    return { f: f, colIndex: colCursor - 1, letter: letter };
  });

  const auditColMeta = validacao.orderedFormulas.map(f => {
    const sysIdx = colCursor++;
    const sysLetter = A3MotorGovernanca.colIndexToLetter(sysIdx);
    concHeader.push('[Sistema] ' + f.codigo);
    const deltaIdx = colCursor++;
    const deltaLetter = A3MotorGovernanca.colIndexToLetter(deltaIdx);
    concHeader.push('[Delta] ' + f.codigo);
    return { f: f, sheetsLetter: symbolColMap[f.codigo], sysIdx: sysIdx, sysLetter: sysLetter, deltaIdx: deltaIdx, deltaLetter: deltaLetter };
  });

  const firstDeltaCol = auditColMeta.length ? auditColMeta[0].deltaLetter : 'D';
  const lastDeltaCol = auditColMeta.length ? auditColMeta[auditColMeta.length - 1].deltaLetter : 'D';
  const lastDataRow = 4 + scopes.length;
  const maxDeltaFormula = '=IF(MAX(' + firstDeltaCol + '5:' + lastDeltaCol + lastDataRow + ')<=0' + (sep === ';' ? ',001' : '.001') + sep + '"CONCILIADO (Delta = 0)"' + sep + '"DIVERGÊNCIA DETECTADA")';

  const syncedAt = agora_();
  const concRows = [
    ['CENTRAL DE CONCILIAÇÃO E FÓRMULAS ABERTAS — PLATAFORMA A3', '', '', ' As colunas de Variáveis e Indicadores abaixo usam fórmulas nativas do Google Sheets sobre BaseBox5Analitica e BaseBox6Analitica.'],
    ['Competência ativa:', comp, 'Sincronizado em:', syncedAt, 'Versão ativa:', govCfg.versaoAtivaId, 'Status global:', maxDeltaFormula],
    ['Dica para analistas:', 'Altere B2 para TODOS ou AAAA-MM (ex.: 2026-10) para recalcular todas as fórmulas da planilha instantaneamente.', '', 'Edite fórmulas em GovFormulasIndicadores ou pelo Painel de Governança.'],
    concHeader
  ];

  const jsEvalByScope = Object.create(null);

  scopes.forEach((sc, idx) => {
    const rowNumber = 5 + idx;
    const varsVal = A3MotorGovernanca.evaluateVariablesForScope(sc.b5, sc.b6, validacao.variables, comp, dataset.hoje, { paramMap: validacao.paramMap });
    const indsVal = A3MotorGovernanca.evaluateIndicatorsForScope(varsVal, validacao.orderedFormulas, validacao.paramMap, { competencia: comp, hoje: dataset.hoje });
    jsEvalByScope[sc.id] = { variaveis: varsVal, indicadores: indsVal };

    const row = [sc.id, sc.nome, sc.tipo];
    varColMeta.forEach(vc => {
      row.push(A3MotorGovernanca.compileVariableSheetsFormula(vc.v, {
        sep: sep,
        rowNumber: rowNumber,
        isPortfolio: sc.isPortfolio,
        compCell: '$B$2',
        projIdCol: '$A',
        box5LastRow: box5LastRow,
        box6LastRow: box6LastRow
      }));
    });
    indColMeta.forEach(ic => {
      row.push(A3MotorGovernanca.compileIndicatorSheetsFormula(ic.f, {
        sep: sep,
        rowNumber: rowNumber,
        symbolColMap: symbolColMap,
        paramMap: validacao.paramMap
      }));
    });
    auditColMeta.forEach(ac => {
      const jsVal = indsVal[ac.f.codigo];
      row.push(jsVal === null || jsVal === undefined ? '' : jsVal);
      const sRef = ac.sheetsLetter + rowNumber;
      const jRef = ac.sysLetter + rowNumber;
      row.push('=IF(AND(' + sRef + '=""' + sep + jRef + '="")' + sep + '0' + sep + 'IF(OR(' + sRef + '=""' + sep + jRef + '="")' + sep + '9999' + sep + 'ROUND(ABS(' + sRef + '-' + jRef + ')' + sep + '4)))');
    });
    concRows.push(row);
  });

  // Limpa sobras antigas nas 3 abas analíticas (notação por nome de aba, imune a limites de grade) e grava tudo
  Sheets.Spreadsheets.Values.batchClear({
    ranges: [
      "'" + GOV_ABAS_.BASE_B5 + "'",
      "'" + GOV_ABAS_.BASE_B6 + "'",
      "'" + GOV_ABAS_.CONCILIACAO + "'"
    ]
  }, baseId);

  // BaseBox5 e BaseBox6 são gravadas como RAW (texto/números literais, sem interpretar códigos como datas)
  Sheets.Spreadsheets.Values.batchUpdate({
    valueInputOption: 'RAW',
    data: [
      { range: "'" + GOV_ABAS_.BASE_B5 + "'!A1", values: b5Values },
      { range: "'" + GOV_ABAS_.BASE_B6 + "'!A1", values: b6Values }
    ]
  }, baseId);

  // ConciliacaoIndicadores é gravada como USER_ENTERED para ativar todas as fórmulas nativas do Google Sheets
  Sheets.Spreadsheets.Values.update(
    { values: concRows },
    baseId,
    "'" + GOV_ABAS_.CONCILIACAO + "'!A1",
    { valueInputOption: 'USER_ENTERED' }
  );

  // Lê de volta os resultados calculados pelo motor nativo do Google Sheets
  const readBack = Sheets.Spreadsheets.Values.batchGet(baseId, {
    ranges: ["'" + GOV_ABAS_.CONCILIACAO + "'"],
    valueRenderOption: 'UNFORMATTED_VALUE'
  });
  const calcValues = (((readBack.valueRanges || [])[0] || {}).values) || [];

  let divergenciasCount = 0;
  const relatorioEscopos = scopes.map((sc, idx) => {
    const sheetRow = calcValues[4 + idx] || [];
    const jsScope = jsEvalByScope[sc.id];
    const comparacoes = Object.create(null);
    let escopoOk = true;

    indColMeta.forEach((ic, fIdx) => {
      const code = ic.f.codigo;
      const valSistema = jsScope.indicadores[code];
      const rawSheet = sheetRow[ic.colIndex];
      const valSheets = (rawSheet === '' || rawSheet === null || rawSheet === undefined) ? null : Number(rawSheet);
      let delta = 0;
      if (valSistema === null && valSheets === null) {
        delta = 0;
      } else if (valSistema === null || valSheets === null || !Number.isFinite(valSheets)) {
        delta = null;
        escopoOk = false;
        divergenciasCount++;
      } else {
        delta = A3MotorGovernanca.roundHalfAwayFromZero(Math.abs(valSistema - valSheets), 4);
        if (delta > 0.001) {
          escopoOk = false;
          divergenciasCount++;
        }
      }
      comparacoes[code] = {
        sistema: valSistema,
        planilha: valSheets,
        delta: delta,
        ok: delta !== null && delta <= 0.001
      };
    });

    return {
      id: sc.id,
      nome: sc.nome,
      tipo: sc.tipo,
      ok: escopoOk,
      indicadores: comparacoes
    };
  });

  const mesesSet = new Set(['TODOS']);
  dataset.box6Rows.forEach(r => { if (r.competencia) mesesSet.add(r.competencia); });
  const mesesLista = Array.from(mesesSet).sort((a, b) => (a === 'TODOS' ? -1 : b === 'TODOS' ? 1 : a.localeCompare(b)));

  const resultadoConc = {
    ok: divergenciasCount === 0,
    competencia: comp,
    sincronizadoEm: syncedAt,
    versaoAtivaId: govCfg.versaoAtivaId,
    spreadsheetUrl: govCfg.spreadsheetUrl,
    conciliacaoUrl: govCfg.conciliacaoUrl,
    totalLinhasBox5: dataset.box5Rows.length,
    totalLinhasBox6: dataset.box6Rows.length,
    divergencias: divergenciasCount,
    mesesDisponiveis: mesesLista,
    indicadoresMeta: validacao.orderedFormulas.map(f => ({
      codigo: f.codigo,
      nome: f.nome,
      categoria: f.categoria,
      unidade: f.unidade,
      casas_decimais: f.casas_decimais
    })),
    escopos: relatorioEscopos
  };

  govInvalidarCacheExec_();
  try {
    ctxSetProps_({
      A3_GOV_LAST_SYNC_AT: syncedAt,
      A3_GOV_LAST_CONC_SIG: comp + '::' + govCfg.hashAtual,
      A3_GOV_CONC_DIRTY: '0'
    });
    const ser = JSON.stringify(resultadoConc);
    if (ser.length < 95000) {
      CacheService.getScriptCache().put('A3_GOV_CONC_RES_V2_' + baseId, ser, 300);
    }
  } catch (_) {}

  return resultadoConc;
}

/**
 * Marca a projeção analítica para ressincronização rápida e invalida caches sem bloquear salvamentos operacionais.
 */
function govSincronizarAposMutacaoOperacional_() {
  try {
    ctxSetProp_('A3_GOV_CONC_DIRTY', '1');
    govInvalidarCacheExec_();
  } catch (err) {
    console.warn('Aviso: falha não bloqueante ao marcar atualização analítica: ' + (err && err.message ? err.message : String(err)));
  }
}

// ============================================================================
// PARTE 2: TRIGGERS, ALERTAS A3, ROLLBACK, ONEDIT BIDIRECIONAL E RPCs PÚBLICAS
// ============================================================================

const GOV_HANDLERS_OFICIAIS_ = Object.freeze([
  'alertasA3Processar',
  'alertasVencimentoA3ProcessarDiario',
  'govAoEditarPlanilha',
  'govAtivaProcessarDiario'
]);

const GOV_ABAS_FILAS_ALERTAS_ = Object.freeze([
  'AlertasA3Fila',
  'AlertasA3Controle',
  'AlertasVencimentoLog',
  'AlertasVencimentoFila',
  'AlertasVencimentoGestores'
]);

/**
 * Retorna a configuração operacional de alertas e roteamento de carteiras por projeto,
 * com fallback 100% compatível com @138 caso ainda não haja customização.
 */
function govObterConfigAlertas_(govCfgOpt) {
  let govCfg = govCfgOpt;
  if (!govCfg) {
    try { govCfg = govCarregarConfigAtiva_(false); } catch (_) { govCfg = null; }
  }
  const tMap = (govCfg && govCfg.triggersMap) || {};
  const mudancasAtivo = govParseBooleanoSheet_(tMap.MUDANCAS_ATIVO, false);
  const perTipo = String(tMap.MUDANCAS_PERIODICIDADE_TIPO || 'MINUTOS').toUpperCase() === 'HORAS' ? 'HORAS' : 'MINUTOS';
  let perValor = Math.trunc(Number(tMap.MUDANCAS_PERIODICIDADE_VALOR || 1));
  if (perTipo === 'MINUTOS' && ![1, 5, 10, 15, 30].includes(perValor)) perValor = 1;
  if (perTipo === 'HORAS' && ![1, 2, 4, 6, 8, 12, 24].includes(perValor)) perValor = 1;

  const tiposRaw = String(tMap.MUDANCAS_TIPOS_EVENTOS || ALERTAS_A3_.tipos.join(',')).split(',').map(s => s.trim()).filter(Boolean);
  const tiposEventosAtivos = tiposRaw.length ? tiposRaw : ALERTAS_A3_.tipos.slice();

  const vencimentoAtivo = govParseBooleanoSheet_(tMap.VENCIMENTO_ATIVO, true);
  let horaDiaria = Math.trunc(Number(tMap.VENCIMENTO_HORA_DIARIA !== undefined && tMap.VENCIMENTO_HORA_DIARIA !== '' ? tMap.VENCIMENTO_HORA_DIARIA : 8));
  if (!Number.isFinite(horaDiaria) || horaDiaria < 0 || horaDiaria > 23) horaDiaria = 8;

  const marcosDias = String(tMap.VENCIMENTO_MARCOS_DIAS || '30,21,14,7,5,3,1')
    .split(',')
    .map(s => Math.trunc(Number(s.trim())))
    .filter(n => Number.isFinite(n) && n >= 1 && n <= 365);
  const marcosDiasAtivos = marcosDias.length ? Array.from(new Set(marcosDias)).sort((a, b) => b - a) : [30, 21, 14, 7, 5, 3, 1];

  const syncOnEditAtivo = govParseBooleanoSheet_(tMap.SYNC_ON_EDIT_ATIVO, true);
  const govAtivaDiarioAtivo = govParseBooleanoSheet_(tMap.GOV_ATIVA_DIARIO_ATIVO, false);
  let govAtivaHoraDiaria = Math.trunc(Number(tMap.GOV_ATIVA_HORA_DIARIA !== undefined && tMap.GOV_ATIVA_HORA_DIARIA !== '' ? tMap.GOV_ATIVA_HORA_DIARIA : 8));
  if (!Number.isFinite(govAtivaHoraDiaria) || govAtivaHoraDiaria < 0 || govAtivaHoraDiaria > 23) govAtivaHoraDiaria = 8;
  let govAtivaFrequenciaHoras = Math.trunc(Number(tMap.GOV_ATIVA_FREQUENCIA_HORAS !== undefined && tMap.GOV_ATIVA_FREQUENCIA_HORAS !== '' ? tMap.GOV_ATIVA_FREQUENCIA_HORAS : 2));
  if ([1, 2, 4, 6, 24].indexOf(govAtivaFrequenciaHoras) < 0) govAtivaFrequenciaHoras = 2;
  const carteirasMap = (govCfg && govCfg.carteirasMap) || {};

  const emDemoAlertas = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
  const destinatariosSet = new Set(emDemoAlertas ? [] : Object.values(ALERTAS_A3_.destinatarios).map(e => String(e).toLowerCase()));
  Object.values(carteirasMap).forEach(c => {
    if (c && c.gestor_responsavel_email) destinatariosSet.add(String(c.gestor_responsavel_email).toLowerCase());
  });
  try {
    lerTabelas_(['Usuarios']).Usuarios.forEach(u => {
      if (ativo_(u.ativo) && String(u.perfil).toUpperCase() === 'GESTAO' && u.email) {
        destinatariosSet.add(String(u.email).trim().toLowerCase());
      }
    });
  } catch (_) {}

  return {
    mudancasAtivo: mudancasAtivo,
    periodicidadeTipo: perTipo,
    periodicidadeValor: perValor,
    tiposEventosAtivos: tiposEventosAtivos,
    vencimentoAtivo: vencimentoAtivo,
    horaDiaria: horaDiaria,
    marcosDiasAtivos: marcosDiasAtivos,
    syncOnEditAtivo: syncOnEditAtivo,
    govAtivaDiarioAtivo: govAtivaDiarioAtivo,
    govAtivaHoraDiaria: govAtivaHoraDiaria,
    govAtivaFrequenciaHoras: govAtivaFrequenciaHoras,
    carteirasMap: carteirasMap,
    destinatariosAutorizados: Array.from(destinatariosSet)
  };
}

function govResolverGestorProjeto_(projetoId, govAlertasOpt) {
  const cfg = govAlertasOpt || govObterConfigAlertas_();
  const c = cfg.carteirasMap && cfg.carteirasMap[projetoId];
  if (c && c.gestor_responsavel_email) {
    return {
      email: String(c.gestor_responsavel_email).trim().toLowerCase(),
      nome: c.gestor_responsavel_nome || c.gestor_responsavel_email.split('@')[0],
      mudancasAtivo: c.alertas_mudancas_ativo !== false,
      vencimentoAtivo: c.alertas_vencimento_ativo !== false
    };
  }
  const padrao = govGestorPadraoProjeto_(projetoId);
  return {
    email: padrao.email,
    nome: padrao.nome,
    mudancasAtivo: true,
    vencimentoAtivo: true
  };
}

function govUsuarioGestaoEquivalente_(usuariosPorEmail, emailAlvo) {
  if (!usuariosPorEmail || !emailAlvo) return null;
  const norm = String(emailAlvo).trim().toLowerCase();
  if (usuariosPorEmail[norm]) return usuariosPorEmail[norm];
  const localPart = norm.split('@')[0];
  const altCom = localPart + '@verticeooh.com';
  const altComBr = localPart + '@verticeooh.com.br';
  return usuariosPorEmail[altCom] || usuariosPorEmail[altComBr] || null;
}

function govDiagnosticarTriggersEAlertas_(govCfgOpt) {
  const govCfg = govCfgOpt || govCarregarConfigAtiva_(false);
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_() && typeof demoDiagnosticarTriggers_ === 'function') {
    return demoDiagnosticarTriggers_(govCfg);
  }
  const baseId = govCfg.spreadsheetId;
  const meta = govPlanilhaMeta_(baseId);
  const cfgAlertas = govObterConfigAlertas_(govCfg);
  const propMudancas = typeof alertasA3Config_ === 'function' ? alertasA3Config_() : null;
  const propVencimento = typeof av2Estado_ === 'function' ? av2Estado_() : null;

  let cotaDiariaEmail = null;
  try { cotaDiariaEmail = MailApp.getRemainingDailyQuota(); } catch (_) { cotaDiariaEmail = null; }

  let triggersInstalados = [];
  let erroTriggers = '';
  try {
    triggersInstalados = ScriptApp.getProjectTriggers().map(t => {
      const fn = t.getHandlerFunction();
      const oficial = GOV_HANDLERS_OFICIAIS_.includes(fn);
      return {
        id: String(t.getUniqueId()),
        handler: fn,
        eventType: String(t.getEventType()),
        triggerSource: String(t.getTriggerSource()),
        status: oficial ? 'OFICIAL' : 'ORFAO'
      };
    });
  } catch (err) {
    erroTriggers = err && err.message ? err.message : String(err);
  }

  // Inspeciona visibilidade e contagens das filas de alertas existentes na planilha
  const abasFilasExistentes = GOV_ABAS_FILAS_ALERTAS_.filter(nome => !!meta.sheetsByTitle[nome]);
  const filasResumo = Object.create(null);
  const itensCriticos = [];

  if (abasFilasExistentes.length) {
    const res = Sheets.Spreadsheets.Values.batchGet(baseId, {
      ranges: abasFilasExistentes.map(n => "'" + n + "'"),
      valueRenderOption: 'UNFORMATTED_VALUE'
    });
    abasFilasExistentes.forEach((nome, idx) => {
      const vals = (((res.valueRanges || [])[idx] || {}).values) || [];
      const header = (vals[0] || []).map(x => String(x || '').trim());
      const posEstado = header.indexOf('estado');
      const estados = Object.create(null);
      const dataRows = vals.slice(1).filter(r => r && r.some(c => String(c == null ? '' : c).trim() !== ''));
      dataRows.forEach((r, rIdx) => {
        const est = posEstado >= 0 ? String(r[posEstado] || 'SEM_ESTADO') : 'REGISTRO';
        estados[est] = (estados[est] || 0) + 1;
        if (['INCERTO', 'BLOQUEADO', 'FALHA', 'ERRO_DADOS'].includes(est) && itensCriticos.length < 40) {
          const idKey = String(r[0] || '');
          const posProj = header.indexOf('projeto_id');
          const posDest = header.indexOf('destinatario') >= 0 ? header.indexOf('destinatario') : header.indexOf('gestor_email');
          const posErro = header.indexOf('ultimo_erro');
          itensCriticos.push({
            fila: nome,
            chave: idKey,
            linha: rIdx + 2,
            projeto_id: posProj >= 0 ? String(r[posProj] || '') : '',
            destinatario: posDest >= 0 ? String(r[posDest] || '') : '',
            estado: est,
            erro: posErro >= 0 ? String(r[posErro] || '') : ''
          });
        }
      });
      const sProp = meta.sheetsByTitle[nome];
      filasResumo[nome] = {
        existe: true,
        visivel: !sProp.hidden,
        sheetUrl: govUrlPlanilha_(baseId, sProp.sheetId),
        total: dataRows.length,
        estados: estados
      };
    });
  }

  GOV_ABAS_FILAS_ALERTAS_.forEach(nome => {
    if (!filasResumo[nome]) {
      filasResumo[nome] = { existe: false, visivel: false, sheetUrl: '', total: 0, estados: {} };
    }
  });

  // Lista gestores ativos na aba Usuarios para seleção fácil no painel
  let gestoresDisponiveis = [];
  try {
    gestoresDisponiveis = lerTabelas_(['Usuarios']).Usuarios
      .filter(u => ativo_(u.ativo) && String(u.perfil).toUpperCase() === 'GESTAO')
      .map(u => ({ nome: u.nome, email: String(u.email).trim().toLowerCase() }));
  } catch (_) {}

  return {
    config: cfgAlertas,
    cotaDiariaEmail: cotaDiariaEmail,
    remetenteContaExecutora: (propMudancas && propMudancas.proprietario) || String(Session.getEffectiveUser().getEmail() || '').toLowerCase(),
    estadoMudancas: {
      preparado: !!propMudancas,
      ativoPropriedade: !!(propMudancas && propMudancas.ativo),
      triggerAtivo: triggersInstalados.some(t => t.handler === 'alertasA3Processar'),
      inicio: propMudancas ? propMudancas.inicio : ''
    },
    estadoVencimento: {
      preparado: !!propVencimento,
      triggerAtivo: triggersInstalados.some(t => t.handler === 'alertasVencimentoA3ProcessarDiario'),
      ultimaColeta: propVencimento ? propVencimento.ultimaColeta : '',
      ultimoSucesso: propVencimento ? propVencimento.ultimoSucesso : '',
      ultimoErro: propVencimento ? propVencimento.ultimoErro : ''
    },
    syncOnEditInstalado: triggersInstalados.some(t => t.handler === 'govAoEditarPlanilha'),
    triggersInstalados: triggersInstalados,
    triggersOrfaos: triggersInstalados.filter(t => t.status === 'ORFAO'),
    erroTriggers: erroTriggers,
    filas: filasResumo,
    itensCriticos: itensCriticos,
    gestoresDisponiveis: gestoresDisponiveis,
    todosTiposEventos: ALERTAS_A3_.tipos.slice(),
    todosMarcosPadrao: MARCOS_VENCIMENTO_A3_.map(m => ({ codigo: m.codigo, dias: m.dias, rotulo: m.rotulo }))
  };
}

/**
 * Prepara as abas de fila de alertas (se ainda não existirem) e aplica exatamente os
 * gatilhos configurados no ScriptApp, limpando duplicatas e órfãos com segurança.
 */
function govSincronizarGatilhosScriptApp_(govCfgOpt, opcoesOpt) {
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    return { ok: true, removidosOrfaos: 0, simuladoDemo: true };
  }
  const opcoes = opcoesOpt || {};
  const govCfg = govCfgOpt || govCarregarConfigAtiva_(true);
  const baseId = govCfg.spreadsheetId;
  const cfgAlertas = govObterConfigAlertas_(govCfg);

  return alertasA3Lock_(() => {
    let meta = govPlanilhaMeta_(baseId);
    const executorEmail = String(Session.getEffectiveUser().getEmail() || configuracao_().tecnico || 'arquitetura.dados@verticeooh.com.br').toLowerCase();

    // 1. Garante estrutura de AlertasA3Fila e AlertasA3Controle se Mudanças ou Vencimento estiverem ativos
    let propAlertas = alertasA3Config_();
    if ((cfgAlertas.mudancasAtivo || cfgAlertas.vencimentoAtivo) && !propAlertas) {
      const history = alertasA3Ler_(baseId, ALERTAS_A3_.origem, COLUNAS_.Historico);
      const last = history.length ? history[history.length - 1] : null;
      let filaProp = meta.sheetsByTitle[ALERTAS_A3_.fila];
      let ctrlProp = meta.sheetsByTitle[ALERTAS_A3_.controle];
      const requests = [];
      let nextId = meta.maxSheetId + 1;

      if (!filaProp) {
        const fid = nextId++;
        requests.push({ addSheet: { properties: { sheetId: fid, title: ALERTAS_A3_.fila, hidden: true, gridProperties: { rowCount: 2000, columnCount: 12, frozenRowCount: 1 } } } });
        requests.push(alertasA3Append_(fid, ALERTAS_A3_.colunasFila, alertasA3Cabecalho_(ALERTAS_A3_.colunasFila)));
        filaProp = { sheetId: fid };
      }
      if (!ctrlProp) {
        const cid = nextId++;
        const cursor = last ? { origem: 'Historico', ultima_linha: last._linha, ultimo_evento: last.evento_id } : { origem: 'Historico', ultima_linha: 1, ultimo_evento: '' };
        requests.push({ addSheet: { properties: { sheetId: cid, title: ALERTAS_A3_.controle, hidden: true, gridProperties: { rowCount: 100, columnCount: 3, frozenRowCount: 1 } } } });
        requests.push(alertasA3Append_(cid, ALERTAS_A3_.colunasControle, alertasA3Cabecalho_(ALERTAS_A3_.colunasControle)));
        requests.push(alertasA3Append_(cid, ALERTAS_A3_.colunasControle, cursor));
        ctrlProp = { sheetId: cid };
      }
      if (requests.length) {
        Sheets.Spreadsheets.batchUpdate({ requests: requests }, baseId);
        meta = govPlanilhaMeta_(baseId);
      }
      propAlertas = {
        ativo: cfgAlertas.mudancasAtivo,
        base: baseId,
        filaId: filaProp.sheetId,
        controleId: ctrlProp.sheetId,
        proprietario: executorEmail,
        inicio: agora_(),
        versao: ALERTAS_A3_.versao
      };
      PropertiesService.getScriptProperties().setProperty(ALERTAS_A3_.propriedade, JSON.stringify(propAlertas));
    }

    // 2. Garante estrutura da fila v2 de vencimentos se Vencimento estiver ativo
    if (cfgAlertas.vencimentoAtivo) {
      let sVenc = av2Estado_();
      let logProp = meta.sheetsByTitle[ALERTAS_VENCIMENTO_A3_.abaLog];
      let filaVencProp = meta.sheetsByTitle[AV2_.aba];
      let gestProp = meta.sheetsByTitle[AG2_.aba];
      const reqVenc = [];
      let nextId = meta.maxSheetId + 1;

      if (!logProp) {
        const lid = nextId++;
        reqVenc.push({ addSheet: { properties: { sheetId: lid, title: ALERTAS_VENCIMENTO_A3_.abaLog, hidden: true, gridProperties: { rowCount: 2000, columnCount: ALERTAS_VENCIMENTO_A3_.colunasLog.length, frozenRowCount: 1 } } } });
        reqVenc.push(alertasA3Append_(lid, ALERTAS_VENCIMENTO_A3_.colunasLog, alertasA3Cabecalho_(ALERTAS_VENCIMENTO_A3_.colunasLog)));
        logProp = { sheetId: lid };
      }
      if (!filaVencProp) {
        const vid = nextId++;
        reqVenc.push({ addSheet: { properties: { sheetId: vid, title: AV2_.aba, hidden: true, gridProperties: { rowCount: 5000, columnCount: AV2_.cols.length, frozenRowCount: 1 } } } });
        reqVenc.push(alertasA3Append_(vid, AV2_.cols, alertasA3Cabecalho_(AV2_.cols)));
        filaVencProp = { sheetId: vid };
      }
      if (!gestProp) {
        const gid = nextId++;
        reqVenc.push({ addSheet: { properties: { sheetId: gid, title: AG2_.aba, hidden: true, gridProperties: { rowCount: 2000, columnCount: AG2_.cols.length, frozenRowCount: 1 } } } });
        reqVenc.push(alertasA3Append_(gid, AG2_.cols, alertasA3Cabecalho_(AG2_.cols)));
        gestProp = { sheetId: gid };
      }
      if (reqVenc.length) {
        Sheets.Spreadsheets.batchUpdate({ requests: reqVenc }, baseId);
      }
      if (!sVenc || sVenc.base !== baseId) {
        sVenc = { versao: 2, base: baseId, inicio: hoje_(), ultimaColeta: '', ultimoSucesso: '', ultimoErro: '' };
      }
      sVenc.filaId = filaVencProp.sheetId;
      sVenc.logId = logProp.sheetId;
      sVenc.gestoresId = gestProp.sheetId;
      av2Salvar_(sVenc);
    }

    // 3. Reconcilia triggers do ScriptApp
    const todosTriggers = ScriptApp.getProjectTriggers();
    let removidosOrfaos = 0;

    todosTriggers.forEach(t => {
      const fn = t.getHandlerFunction();
      if (!GOV_HANDLERS_OFICIAIS_.includes(fn)) {
        if (opcoes.limparOrfaos !== false) {
          ScriptApp.deleteTrigger(t);
          removidosOrfaos++;
        }
        return;
      }
      // Recriaremos de forma limpa os gatilhos de tempo caso a periodicidade/estado tenha mudado
      if (fn === 'alertasA3Processar' || fn === 'alertasVencimentoA3ProcessarDiario' || fn === 'govAtivaProcessarDiario') {
        ScriptApp.deleteTrigger(t);
      }
      if (fn === 'govAoEditarPlanilha' && !cfgAlertas.syncOnEditAtivo) {
        ScriptApp.deleteTrigger(t);
      }
    });

    // Trigger 1: Alertas de Alterações (alertasA3Processar)
    if (cfgAlertas.mudancasAtivo) {
      const builder = ScriptApp.newTrigger('alertasA3Processar').timeBased();
      const novoTrig = cfgAlertas.periodicidadeTipo === 'HORAS'
        ? builder.everyHours(cfgAlertas.periodicidadeValor).create()
        : builder.everyMinutes(cfgAlertas.periodicidadeValor).create();
      propAlertas = propAlertas || {};
      propAlertas.ativo = true;
      propAlertas.base = baseId;
      propAlertas.proprietario = propAlertas.proprietario || executorEmail;
      propAlertas.triggerId = novoTrig.getUniqueId();
      propAlertas.periodicidade = cfgAlertas.periodicidadeValor + ' ' + cfgAlertas.periodicidadeTipo.toLowerCase();
      PropertiesService.getScriptProperties().setProperty(ALERTAS_A3_.propriedade, JSON.stringify(propAlertas));
    } else if (propAlertas) {
      propAlertas.ativo = false;
      PropertiesService.getScriptProperties().setProperty(ALERTAS_A3_.propriedade, JSON.stringify(propAlertas));
    }

    // Trigger 2: Alertas Diários de Vencimento (alertasVencimentoA3ProcessarDiario)
    if (cfgAlertas.vencimentoAtivo) {
      ScriptApp.newTrigger('alertasVencimentoA3ProcessarDiario')
        .timeBased()
        .everyDays(1)
        .atHour(cfgAlertas.horaDiaria)
        .inTimezone(ALERTAS_A3_.fuso)
        .create();
    }

    // Trigger 3: Sincronia Bidirecional ao editar a Planilha (govAoEditarPlanilha)
    const temOnEdit = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'govAoEditarPlanilha');
    if (cfgAlertas.syncOnEditAtivo && !temOnEdit) {
      ScriptApp.newTrigger('govAoEditarPlanilha')
        .forSpreadsheet(baseId)
        .onEdit()
        .create();
    }

    // Trigger 4: Governança Ativa (govAtivaProcessarDiario — múltiplas execuções por dia útil ou 1x/dia)
    if (cfgAlertas.govAtivaDiarioAtivo) {
      if (cfgAlertas.govAtivaFrequenciaHoras && cfgAlertas.govAtivaFrequenciaHoras < 24) {
        ScriptApp.newTrigger('govAtivaProcessarDiario')
          .timeBased()
          .everyHours(cfgAlertas.govAtivaFrequenciaHoras)
          .create();
      } else {
        ScriptApp.newTrigger('govAtivaProcessarDiario')
          .timeBased()
          .everyDays(1)
          .atHour(cfgAlertas.govAtivaHoraDiaria)
          .inTimezone(ALERTAS_A3_.fuso)
          .create();
      }
    }

    return {
      ok: true,
      removidosOrfaos: removidosOrfaos
    };
  });
}

/**
 * Handler instalável de onEdit na planilha oficial vinculada:
 * sincroniza edições manuais feitas diretamente nas abas Gov* ou troca de competência em ConciliacaoIndicadores!B2.
 */
function govAoEditarPlanilha(e) {
  try {
    if (!e || !e.range) return;
    const sheet = e.range.getSheet();
    const sheetName = sheet ? sheet.getName() : '';
    if (!sheetName) return;

    const abasGov = [
      GOV_ABAS_.VARIAVEIS,
      GOV_ABAS_.FORMULAS,
      GOV_ABAS_.PARAMETROS,
      GOV_ABAS_.METADADOS_B6,
      GOV_ABAS_.TRIGGERS,
      GOV_ABAS_.CARTEIRAS
    ];

    if (sheetName === GOV_ABAS_.CONCILIACAO) {
      if (e.range.getRow() === 2 && e.range.getColumn() === 2) {
        const novaComp = String(e.range.getValue() || 'TODOS').trim();
        if (novaComp === 'TODOS' || /^(?:20\d{2}|2100)-(?:0[1-9]|1[0-2])$/.test(novaComp)) {
          govSincronizarPlanilhaAnalitica_(novaComp);
        }
      }
      return;
    }

    if (sheetName === GOV_ABAS_.CONTROLE_PRAZOS || sheetName === 'Usuarios') {
      if (typeof prazosInvalidarCachePermissoes_ === 'function') {
        prazosInvalidarCachePermissoes_();
      }
      return;
    }

    if (!abasGov.includes(sheetName)) return;

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return;
    try {
      govInvalidarCacheExec_();
      const govCfg = govCarregarConfigAtiva_(true);
      const baseId = govCfg.spreadsheetId;

      // Atualiza colunas status_validacao e formula_sheets_gerada na própria planilha para feedback visual imediato ao analista
      govAtualizarFeedbackValidacaoNaPlanilha_(govCfg);

      if (govCfg.errosPlanilha.length === 0) {
        if (sheetName === GOV_ABAS_.TRIGGERS) {
          try { govSincronizarGatilhosScriptApp_(govCfg, { limparOrfaos: false }); } catch (_) {}
        }
        govSincronizarPlanilhaAnalitica_('TODOS', govCfg);
      }
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.warn('Erro em govAoEditarPlanilha: ' + (err && err.message ? err.message : String(err)));
  }
}

function govAtualizarFeedbackValidacaoNaPlanilha_(govCfg) {
  const baseId = govCfg.spreadsheetId;
  const sep = govCfg.sep;
  const preview = A3MotorGovernanca.simulateGovernance(
    { hoje: hoje_(), box5Rows: [], box6Rows: [], projetos: [] },
    {},
    { variaveis: govCfg.rawVariaveis, formulas: govCfg.rawFormulas, parametros: govCfg.rawParametros },
    'TODOS',
    hoje_()
  );
  const previewByCode = Object.create(null);
  if (preview && preview.sheetsPreview && preview.sheetsPreview.indicadores) {
    preview.sheetsPreview.indicadores.forEach(i => { previewByCode[i.codigo] = i.formulaSheetsProjeto; });
  }

  const updates = [];
  govCfg.rawVariaveis.forEach(v => {
    const pf = A3MotorGovernanca.parseFilterSpec(v.filtros, v.fonte);
    const st = pf.ok ? 'OK' : ('ERRO: ' + pf.error);
    updates.push({ range: "'" + GOV_ABAS_.VARIAVEIS + "'!J" + v._linha, values: [[st]] });
  });
  govCfg.rawFormulas.forEach(f => {
    const pf = A3MotorGovernanca.parseFormula(f.formula);
    const errMatch = (govCfg.errosPlanilha || []).find(msg => msg.includes('"' + f.codigo + '"'));
    const st = !pf.ok ? ('ERRO: ' + pf.error) : errMatch ? ('ERRO: ' + errMatch) : 'OK';
    const shFormula = previewByCode[f.codigo] || '';
    updates.push({ range: "'" + GOV_ABAS_.FORMULAS + "'!J" + f._linha + ":K" + f._linha, values: [[shFormula, st]] });
  });

  if (updates.length) {
    Sheets.Spreadsheets.Values.batchUpdate({
      valueInputOption: 'RAW',
      data: updates
    }, baseId);
  }
}

function govGravarConfigNaPlanilha_(baseId, candidato, usuario, origem, comentario) {
  const validacao = A3MotorGovernanca.validateGovernanceConfig({
    variaveis: candidato.variaveis,
    formulas: candidato.formulas,
    parametros: candidato.parametros
  });
  if (!validacao.ok) {
    falhar_('DADOS_INVALIDOS', validacao.errors.join(' | '));
  }

  const meta = govGarantirEstruturaPlanilha_(usuario.email);
  const agora = agora_();
  const autor = usuario.email;

  const preview = A3MotorGovernanca.simulateGovernance(
    { hoje: hoje_(), box5Rows: [], box6Rows: [], projetos: [] },
    {},
    { variaveis: candidato.variaveis, formulas: candidato.formulas, parametros: candidato.parametros },
    'TODOS',
    hoje_()
  );
  const previewFormulaMap = Object.create(null);
  ((preview.sheetsPreview && preview.sheetsPreview.indicadores) || []).forEach(it => {
    previewFormulaMap[it.codigo] = it.formulaSheetsProjeto;
  });

  const dataUpdates = [];
  const clearRanges = [];

  if (Array.isArray(candidato.variaveis)) {
    const rows = [GOV_COLUNAS_.GovVariaveisBase].concat(candidato.variaveis.map(v => [
      String(v.codigo || '').trim(),
      String(v.nome || v.codigo || '').trim(),
      String(v.fonte || 'BOX5').toUpperCase(),
      String(v.agregacao || 'CONTAGEM').toUpperCase(),
      String(v.coluna_soma || '').trim(),
      String(v.filtros || '').trim(),
      govFormatarBooleanoSheet_(v.aplicar_competencia),
      govFormatarBooleanoSheet_(v.ativo !== false),
      String(v.descricao || '').trim(),
      'OK',
      agora,
      autor
    ]));
    clearRanges.push("'" + GOV_ABAS_.VARIAVEIS + "'");
    dataUpdates.push({ range: "'" + GOV_ABAS_.VARIAVEIS + "'!A1", values: rows });
  }

  if (Array.isArray(candidato.formulas)) {
    const rows = [GOV_COLUNAS_.GovFormulasIndicadores].concat(candidato.formulas.map(f => {
      const code = String(f.codigo || '').trim();
      return [
        code,
        String(f.nome || code).trim(),
        A3MotorGovernanca.OFFICIAL_CODES.includes(code) ? 'OFICIAL' : String(f.categoria || 'EXTRA').toUpperCase(),
        String(f.unidade == null ? '%' : f.unidade).trim(),
        Number.isFinite(Number(f.casas_decimais)) ? Math.trunc(Number(f.casas_decimais)) : 1,
        String(f.direcao || 'MAIOR_MELHOR').toUpperCase(),
        String(f.formula || '').trim(),
        govFormatarBooleanoSheet_(f.ativo !== false),
        String(f.descricao || '').trim(),
        previewFormulaMap[code] || '',
        'OK',
        agora,
        autor
      ];
    }));
    clearRanges.push("'" + GOV_ABAS_.FORMULAS + "'");
    dataUpdates.push({ range: "'" + GOV_ABAS_.FORMULAS + "'!A1", values: rows });
  }

  if (Array.isArray(candidato.parametros)) {
    const rows = [GOV_COLUNAS_.GovParametrosGerais].concat(candidato.parametros.map(p => {
      const spec = A3MotorGovernanca.DEFAULT_PARAMS.find(d => d.chave === p.chave) || p;
      const tipo = String(p.tipo || spec.tipo || 'NUMBER').toUpperCase();
      const valOut = tipo === 'BOOLEAN'
        ? govFormatarBooleanoSheet_(p.valor)
        : Number(String(p.valor == null ? spec.valor : p.valor).replace(',', '.'));
      return [
        String(p.chave || '').trim(),
        valOut,
        tipo,
        String(p.grupo || spec.grupo || '').trim(),
        String(p.unidade || spec.unidade || '').trim(),
        spec.min !== undefined ? spec.min : 0,
        spec.max !== undefined ? spec.max : 100,
        String(p.descricao || spec.descricao || '').trim(),
        'OK',
        agora,
        autor
      ];
    }));
    clearRanges.push("'" + GOV_ABAS_.PARAMETROS + "'");
    dataUpdates.push({ range: "'" + GOV_ABAS_.PARAMETROS + "'!A1", values: rows });
  }

  if (Array.isArray(candidato.metadadosBox6)) {
    const rows = [GOV_COLUNAS_.GovMetadadosBox6].concat(candidato.metadadosBox6.map(m => [
      String(m.projeto_id || '').trim(),
      String(m.projeto_codigo || '').trim(),
      String(m.indicador_id || '').trim(),
      String(m.tipo || '').trim(),
      String(m.indicador_nome || '').trim(),
      String(m.meta_atual || '').trim(),
      String(m.natureza_auto || 'OPERACIONAL').toUpperCase(),
      String(m.natureza_override || '').toUpperCase(),
      m.incluir_consolidado === null || m.incluir_consolidado === '' || m.incluir_consolidado === undefined
        ? ''
        : govFormatarBooleanoSheet_(m.incluir_consolidado),
      String(m.sentido_meta || '').toLowerCase(),
      m.tolerancia_relativa_pct === null || m.tolerancia_relativa_pct === undefined ? '' : m.tolerancia_relativa_pct,
      m.tolerancia_zero_abs === null || m.tolerancia_zero_abs === undefined ? '' : m.tolerancia_zero_abs,
      String(m.observacao || '').trim(),
      agora,
      autor
    ]));
    clearRanges.push("'" + GOV_ABAS_.METADADOS_B6 + "'");
    dataUpdates.push({ range: "'" + GOV_ABAS_.METADADOS_B6 + "'!A1", values: rows });
  }

  if (candidato.triggers && typeof candidato.triggers === 'object') {
    const rows = [GOV_COLUNAS_.GovTriggersAlertas];
    GOV_TRIGGERS_DEFAULTS_.forEach(d => {
      const novoVal = Object.prototype.hasOwnProperty.call(candidato.triggers, d.chave)
        ? String(candidato.triggers[d.chave] == null ? '' : candidato.triggers[d.chave]).trim()
        : d.valor;
      rows.push([d.chave, novoVal, d.grupo, d.descricao, agora, autor]);
    });
    clearRanges.push("'" + GOV_ABAS_.TRIGGERS + "'");
    dataUpdates.push({ range: "'" + GOV_ABAS_.TRIGGERS + "'!A1", values: rows });
  }

  if (Array.isArray(candidato.carteiras)) {
    const rows = [GOV_COLUNAS_.GovCarteirasProjetos].concat(candidato.carteiras.map(c => [
      String(c.projeto_id || '').trim(),
      String(c.projeto_codigo || c.projeto_id || '').trim(),
      String(c.projeto_nome || '').trim(),
      String(c.lider_nome || '').trim(),
      String(c.lider_email || '').trim().toLowerCase(),
      String(c.gestor_responsavel_nome || '').trim(),
      String(c.gestor_responsavel_email || '').trim().toLowerCase(),
      govFormatarBooleanoSheet_(c.alertas_mudancas_ativo !== false),
      govFormatarBooleanoSheet_(c.alertas_vencimento_ativo !== false),
      agora,
      autor
    ]));
    clearRanges.push("'" + GOV_ABAS_.CARTEIRAS + "'");
    dataUpdates.push({ range: "'" + GOV_ABAS_.CARTEIRAS + "'!A1", values: rows });
  }

  if (clearRanges.length) {
    Sheets.Spreadsheets.Values.batchClear({ ranges: clearRanges }, baseId);
    Sheets.Spreadsheets.Values.batchUpdate({
      valueInputOption: 'RAW',
      data: dataUpdates
    }, baseId);
  }

  govInvalidarCacheExec_();
  const atualizado = govCarregarConfigAtiva_(true, { pularAutoRegistroVersao: true });

  const snapshot = govMontarSnapshotCore_(
    atualizado.rawVariaveis,
    atualizado.rawFormulas,
    atualizado.rawParametros,
    atualizado.triggersMap,
    atualizado.carteirasList,
    atualizado.metadadosBox6Map
  );

  const versaoId = govRegistrarVersao_(baseId, meta, {
    autor_email: usuario.email,
    autor_nome: usuario.nome,
    origem: origem || 'PAINEL_GOVERNANCA',
    comentario: comentario || 'Atualização aplicada pelo Painel de Governança.',
    hash_config: atualizado.hashAtual,
    resumo_alteracoes: comentario || 'Atualização de governança',
    snapshot: snapshot
  });

  govInvalidarCacheExec_();
  return { versaoId: versaoId, govCfg: govCarregarConfigAtiva_(true) };
}

// ============================================================================
// RPCs PÚBLICAS EXPOSTAS AO FRONTEND (PERFIL GESTAO)
// ============================================================================

function getGovernancaCompleta(competencia) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    const comp = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);
    const govCfg = govCarregarConfigAtiva_(true);

    // Leitura instantânea: nunca bloqueia a abertura do painel aguardando escrita pesada de COUNTIFS/SUMIFS
    let conciliacao = null;
    let ultimaSync = govCfg.ultimaSincronizacao || '';
    try {
      ultimaSync = ctxGetProp_('A3_GOV_LAST_SYNC_AT') || ultimaSync;
      const dirty = ctxGetProp_('A3_GOV_CONC_DIRTY') === '1';
      const sigOk = ctxGetProp_('A3_GOV_LAST_CONC_SIG') === (comp + '::' + govCfg.hashAtual);
      if (!dirty && sigOk) {
        const rawCache = CacheService.getScriptCache().get('A3_GOV_CONC_RES_V2_' + govCfg.spreadsheetId);
        if (rawCache) conciliacao = JSON.parse(rawCache);
      }
    } catch (_) { conciliacao = null; }

    const mesesLista = (conciliacao && Array.isArray(conciliacao.mesesDisponiveis) && conciliacao.mesesDisponiveis.length)
      ? conciliacao.mesesDisponiveis
      : ['TODOS'];

    const metadadosList = govEnriquecerMetadadosBox6_(govCfg);

    return govSerializarSeguro_({
      usuario: usuario,
      spreadsheetId: govCfg.spreadsheetId,
      spreadsheetTitle: govCfg.spreadsheetTitle,
      spreadsheetUrl: govCfg.spreadsheetUrl,
      conciliacaoUrl: govCfg.conciliacaoUrl,
      formulasSheetUrl: govCfg.formulasSheetUrl,
      locale: govCfg.locale,
      versaoAtivaId: govCfg.versaoAtivaId,
      hashAtual: govCfg.hashAtual,
      ultimaSincronizacao: (conciliacao && conciliacao.sincronizadoEm) || ultimaSync,
      errosPlanilha: govCfg.errosPlanilha,
      competencia: comp,
      meses: mesesLista,
      conciliacaoPendente: !conciliacao,
      catalogoBox6Pendente: metadadosList.length === 0,
      esquemaColunas: {
        box5: A3MotorGovernanca.BOX5_COLUMNS,
        box6: A3MotorGovernanca.BOX6_COLUMNS
      },
      config: {
        variaveis: govCfg.rawVariaveis,
        formulas: govCfg.rawFormulas,
        parametros: govCfg.rawParametros,
        metadadosBox6: metadadosList,
        triggers: govCfg.triggersMap,
        carteiras: govCfg.carteirasList
      },
      defaultsOficiais: {
        variaveis: A3MotorGovernanca.DEFAULT_VARIABLES,
        formulas: A3MotorGovernanca.DEFAULT_FORMULAS,
        parametros: A3MotorGovernanca.DEFAULT_PARAMS
      },
      conciliacao: conciliacao,
      alertasTriggers: null,
      versoes: govCfg.versoes
    });
  });
}

function getDiagnosticoTriggers() {
  return resposta_(() => {
    govAutenticarGestao_();
    const govCfg = govCarregarConfigAtiva_(false);
    return govSerializarSeguro_(govDiagnosticarTriggersEAlertas_(govCfg));
  });
}

function sincronizarCatalogoBox6() {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    const baseId = configuracao_().id;
    govSincronizarCatalogoMetadadosBox6_(baseId, usuario.email);
    govInvalidarCacheExec_(true);
    const govCfg = govCarregarConfigAtiva_(true);
    return govSerializarSeguro_(govEnriquecerMetadadosBox6_(govCfg));
  });
}

function simularGovernanca(payload, competencia) {
  return resposta_(() => {
    govAutenticarGestao_();
    if (!payload || typeof payload !== 'object') falhar_('DADOS_INVALIDOS', 'Payload de simulação inválido.');
    const comp = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);
    const atual = govCarregarConfigAtiva_(false);

    const tempCfg = Object.assign({}, atual);
    if (Array.isArray(payload.parametros)) {
      tempCfg.paramMap = A3MotorGovernanca.paramsToMap(payload.parametros);
    }
    if (Array.isArray(payload.metadadosBox6)) {
      const mMap = Object.create(null);
      payload.metadadosBox6.forEach(m => {
        const overrideNat = String(m.natureza_override || '').trim().toUpperCase();
        const incRaw = m.incluir_consolidado;
        const incVal = (incRaw === '' || incRaw === null || incRaw === undefined)
          ? null
          : govParseBooleanoSheet_(incRaw, true);
        const tolRel = m.tolerancia_relativa_pct === '' || m.tolerancia_relativa_pct === null || m.tolerancia_relativa_pct === undefined
          ? null
          : Number(String(m.tolerancia_relativa_pct).replace(',', '.'));
        const tolZero = m.tolerancia_zero_abs === '' || m.tolerancia_zero_abs === null || m.tolerancia_zero_abs === undefined
          ? null
          : Number(String(m.tolerancia_zero_abs).replace(',', '.'));
        mMap[String(m.projeto_id) + '||' + String(m.indicador_id)] = Object.assign({}, m, {
          natureza_auto: String(m.natureza_auto || 'OPERACIONAL').trim().toUpperCase(),
          natureza_override: (overrideNat === 'OPERACIONAL' || overrideNat === 'FINANCEIRO') ? overrideNat : '',
          incluir_consolidado: incVal,
          sentido_meta: ['gte', 'lte'].includes(String(m.sentido_meta || '').trim().toLowerCase()) ? String(m.sentido_meta).trim().toLowerCase() : '',
          tolerancia_relativa_pct: Number.isFinite(tolRel) && tolRel >= 0 ? tolRel : null,
          tolerancia_zero_abs: Number.isFinite(tolZero) && tolZero >= 0 ? tolZero : null,
          observacao: String(m.observacao || '').trim()
        });
      });
      tempCfg.metadadosBox6Map = mMap;
    }

    const dataset = govConstruirDatasetAnalitico_(tempCfg, comp);
    return govSerializarSeguro_(A3MotorGovernanca.simulateGovernance(
      dataset,
      { variaveis: atual.rawVariaveis, formulas: atual.rawFormulas, parametros: atual.rawParametros },
      {
        variaveis: payload.variaveis || atual.rawVariaveis,
        formulas: payload.formulas || atual.rawFormulas,
        parametros: payload.parametros || atual.rawParametros
      },
      comp,
      dataset.hoje
    ));
  });
}

function aplicarGovernanca(payload, comentario, competencia) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    if (!payload || typeof payload !== 'object') falhar_('DADOS_INVALIDOS', 'Dados de governança inválidos.');
    const comp = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) falhar_('OCUPADO', 'Outra atualização de governança está em andamento. Tente novamente em instantes.');
    let gravado;
    try {
      const atual = govCarregarConfigAtiva_(true);
      const candidato = {
        variaveis: payload.variaveis || atual.rawVariaveis,
        formulas: payload.formulas || atual.rawFormulas,
        parametros: payload.parametros || atual.rawParametros,
        metadadosBox6: payload.metadadosBox6 || undefined,
        triggers: payload.triggers || undefined,
        carteiras: payload.carteiras || undefined
      };
      gravado = govGravarConfigNaPlanilha_(
        atual.spreadsheetId,
        candidato,
        usuario,
        'PAINEL_GOVERNANCA',
        texto_(String(comentario || 'Alteração salva no Painel de Governança'), 500, false) || 'Alteração salva no Painel de Governança'
      );
    } finally {
      lock.releaseLock();
    }
    if (payload.triggers) {
      govSincronizarGatilhosScriptApp_(gravado.govCfg, { limparOrfaos: true });
    }
    const conciliacao = govSincronizarPlanilhaAnalitica_(comp, gravado.govCfg);
    return govSerializarSeguro_({
      versaoId: gravado.versaoId,
      conciliacao: conciliacao,
      versoes: gravado.govCfg.versoes
    });
  });
}

function sincronizarConciliacaoSheets(competencia) {
  return resposta_(() => {
    govAutenticarGestao_();
    const comp = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);
    const govCfg = govCarregarConfigAtiva_(true);
    try { govAtualizarFeedbackValidacaoNaPlanilha_(govCfg); } catch (_) {}
    return govSerializarSeguro_(govSincronizarPlanilhaAnalitica_(comp, govCfg));
  });
}

function gerenciarTriggersAlertas(acao, payload) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    const atual = govCarregarConfigAtiva_(true);
    const p = payload || {};
    const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();

    if (acao === 'LIMPAR_ORFAOS') {
      if (emDemo) {
        return govSerializarSeguro_({
          removidos: 0,
          alertasTriggers: govDiagnosticarTriggersEAlertas_(atual)
        });
      }
      let removidos = 0;
      ScriptApp.getProjectTriggers().forEach(t => {
        if (!GOV_HANDLERS_OFICIAIS_.includes(t.getHandlerFunction())) {
          ScriptApp.deleteTrigger(t);
          removidos++;
        }
      });
      return govSerializarSeguro_({
        removidos: removidos,
        alertasTriggers: govDiagnosticarTriggersEAlertas_(atual)
      });
    }

    if (acao === 'SALVAR_E_APLICAR') {
      const novoTriggers = Object.assign({}, atual.triggersMap, p.triggers || {});
      const novasCarteiras = Array.isArray(p.carteiras) ? p.carteiras : atual.carteirasList;
      const gravado = govGravarConfigNaPlanilha_(
        atual.spreadsheetId,
        {
          variaveis: atual.rawVariaveis,
          formulas: atual.rawFormulas,
          parametros: atual.rawParametros,
          triggers: novoTriggers,
          carteiras: novasCarteiras
        },
        usuario,
        'CENTRAL_TRIGGERS',
        texto_(String(p.comentario || 'Atualização de periodicidade/roteamento de Triggers e Alertas A3'), 500, false)
      );
      const syncTrig = govSincronizarGatilhosScriptApp_(gravado.govCfg, { limparOrfaos: true });
      return govSerializarSeguro_({
        versaoId: gravado.versaoId,
        removidosOrfaos: syncTrig.removidosOrfaos,
        alertasTriggers: govDiagnosticarTriggersEAlertas_(gravado.govCfg),
        versoes: gravado.govCfg.versoes
      });
    }

    if (acao === 'EXECUTAR_AGORA_MUDANCAS') {
      if (emDemo) {
        return govSerializarSeguro_({
          resultado: { simuladoDemo: true, mensagem: 'Execução simulada no modo demonstração (nenhum e-mail disparado).' },
          alertasTriggers: govDiagnosticarTriggersEAlertas_(atual)
        });
      }
      const res = alertasA3Processar({ triggerUid: (alertasA3Config_() || {}).triggerId || 'MANUAL_GESTAO', manualGestao: true });
      return govSerializarSeguro_({ resultado: res, alertasTriggers: govDiagnosticarTriggersEAlertas_(atual) });
    }

    if (acao === 'SIMULAR_VENCIMENTO_HOJE') {
      if (emDemo) {
        const hoje = hoje_();
        const tDemo = lerTabelas_(['Acoes']);
        const vencendo = (tDemo.Acoes || []).filter(a => acaoAtiva_(a) && ['Concluída', 'Descartada', 'Pausada'].indexOf(a.status) < 0 && a.prazo_atual_valor && String(a.prazo_atual_valor) <= hoje).length;
        return govSerializarSeguro_({
          simulacao: {
            data: hoje,
            novosAvisosPrevistos: vencendo,
            problemasDados: 0
          },
          alertasTriggers: govDiagnosticarTriggersEAlertas_(atual)
        });
      }
      const s = av2Estado_();
      const ctx = av2Contexto_();
      const hoje = alertasVencimentoHojeData_();
      const keys = alertasVencimentoLerChavesLog_(atual.spreadsheetId);
      const fila = s ? av2Ler_(atual.spreadsheetId, AV2_.aba, AV2_.cols) : [];
      const plano = av2Plano_(ctx, hoje, s ? s.inicio : hoje.iso, s ? s.ultimaColeta : '', keys, fila);
      return govSerializarSeguro_({
        simulacao: {
          data: hoje.iso,
          novosAvisosPrevistos: plano.novos.length,
          problemasDados: plano.problemas.length
        },
        alertasTriggers: govDiagnosticarTriggersEAlertas_(atual)
      });
    }

    falhar_('DADOS_INVALIDOS', 'Ação de gerenciamento de triggers desconhecida: ' + String(acao));
  });
}

function alternarVisibilidadeFilasAlertas(visivel) {
  return resposta_(() => {
    govAutenticarGestao_();
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      return govSerializarSeguro_(govDiagnosticarTriggersEAlertas_(govCarregarConfigAtiva_(true)));
    }
    const baseId = configuracao_().id;
    const meta = govPlanilhaMeta_(baseId);
    const ocultar = !visivel;
    const requests = [];
    GOV_ABAS_FILAS_ALERTAS_.forEach(nome => {
      const prop = meta.sheetsByTitle[nome];
      if (prop) {
        requests.push({
          updateSheetProperties: {
            properties: { sheetId: prop.sheetId, hidden: ocultar },
            fields: 'hidden'
          }
        });
      }
    });
    if (requests.length) {
      Sheets.Spreadsheets.batchUpdate({ requests: requests }, baseId);
    }
    return govSerializarSeguro_(govDiagnosticarTriggersEAlertas_(govCarregarConfigAtiva_(true)));
  });
}

function reprocessarItemAlerta(filaNome, chaveId) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      falhar_('ACESSO_NEGADO', 'Reprocessamento de filas de e-mail fica desativado no modo demonstração.');
    }
    const baseId = configuracao_().id;
    const meta = govPlanilhaMeta_(baseId);
    const prop = meta.sheetsByTitle[filaNome];
    if (!prop || !GOV_ABAS_FILAS_ALERTAS_.includes(filaNome)) {
      falhar_('DADOS_INVALIDOS', 'Fila de alertas inválida.');
    }
    const chave = String(chaveId || '').trim();
    if (!chave) falhar_('DADOS_INVALIDOS', 'Informe o identificador do item para reprocessar.');

    return govSerializarSeguro_(alertasA3Lock_(() => {
      const cols = filaNome === 'AlertasA3Fila'
        ? ALERTAS_A3_.colunasFila
        : filaNome === 'AlertasVencimentoFila'
          ? AV2_.cols
          : filaNome === 'AlertasVencimentoGestores'
            ? AG2_.cols
            : null;
      if (!cols) falhar_('DADOS_INVALIDOS', 'Esta aba é apenas de controle/log e não possui itens reprocessáveis.');

      const rows = av2Ler_(baseId, filaNome, cols);
      const alvo = rows.find(r => String(r[cols[0]]) === chave);
      if (!alvo) falhar_('NAO_ENCONTRADO', 'Item "' + chave + '" não encontrado em ' + filaNome + '.');
      if (!['INCERTO', 'BLOQUEADO', 'FALHA', 'ERRO_DADOS'].includes(String(alvo.estado))) {
        falhar_('DADOS_INVALIDOS', 'Somente itens em estado INCERTO, BLOQUEADO, FALHA ou ERRO_DADOS podem ser reenfileirados.');
      }

      const atualizado = Object.assign({}, alvo, {
        estado: 'PENDENTE',
        reservado_em: '',
        ultimo_erro: 'Reenfileirado manualmente por ' + usuario.email + ' em ' + agora_()
      });
      if (Object.prototype.hasOwnProperty.call(atualizado, 'proxima_tentativa')) atualizado.proxima_tentativa = '';
      if (Object.prototype.hasOwnProperty.call(atualizado, 'atualizado_em')) atualizado.atualizado_em = agora_();

      Sheets.Spreadsheets.batchUpdate({
        requests: [alertasA3Update_(prop.sheetId, alvo._linha, cols, atualizado)]
      }, baseId);

      return govDiagnosticarTriggersEAlertas_(govCarregarConfigAtiva_(true));
    }));
  });
}

function restaurarVersaoGovernanca(versaoId, comentario, competencia) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    const idAlvo = String(versaoId || '').trim();
    if (!idAlvo) falhar_('DADOS_INVALIDOS', 'Informe a versão que deseja restaurar.');
    const comp = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);

    const atual = govCarregarConfigAtiva_(true);
    const registro = (atual.versoesRaw || []).find(v => String(v.versao_id) === idAlvo);
    if (!registro || !registro.snapshot_json) {
      falhar_('NAO_ENCONTRADO', 'Versão "' + idAlvo + '" não encontrada em GovHistoricoVersoes.');
    }

    const snap = govDecodificarSnapshot_(registro.snapshot_json);
    if (!snap) {
      falhar_('DADOS_INVALIDOS', 'Snapshot da versão "' + idAlvo + '" está corrompido.');
    }

    let metadadosRestaurados = undefined;
    if (Array.isArray(snap.metadadosBox6Overrides)) {
      const ovMap = Object.create(null);
      snap.metadadosBox6Overrides.forEach(ov => {
        ovMap[String(ov.projeto_id || '') + '||' + String(ov.indicador_id || '')] = ov;
      });
      const baseList = Object.values(atual.metadadosBox6Map || {});
      const seenKeys = new Set();
      metadadosRestaurados = baseList.map(m => {
        const key = String(m.projeto_id || '') + '||' + String(m.indicador_id || '');
        seenKeys.add(key);
        const ov = ovMap[key];
        if (ov) {
          return Object.assign({}, m, {
            natureza_override: ov.natureza_override || '',
            incluir_consolidado: ov.incluir_consolidado !== undefined ? ov.incluir_consolidado : null,
            sentido_meta: ov.sentido_meta || '',
            tolerancia_relativa_pct: ov.tolerancia_relativa_pct !== undefined ? ov.tolerancia_relativa_pct : null,
            tolerancia_zero_abs: ov.tolerancia_zero_abs !== undefined ? ov.tolerancia_zero_abs : null,
            observacao: ov.observacao !== undefined ? ov.observacao : ''
          });
        }
        return Object.assign({}, m, {
          natureza_override: '',
          incluir_consolidado: null,
          sentido_meta: '',
          tolerancia_relativa_pct: null,
          tolerancia_zero_abs: null,
          observacao: ''
        });
      });
      snap.metadadosBox6Overrides.forEach(ov => {
        const key = String(ov.projeto_id || '') + '||' + String(ov.indicador_id || '');
        if (!seenKeys.has(key)) metadadosRestaurados.push(ov);
      });
    }

    const gravado = govGravarConfigNaPlanilha_(
      atual.spreadsheetId,
      {
        variaveis: snap.variaveis || A3MotorGovernanca.DEFAULT_VARIABLES,
        formulas: snap.formulas || A3MotorGovernanca.DEFAULT_FORMULAS,
        parametros: snap.parametros || A3MotorGovernanca.DEFAULT_PARAMS,
        metadadosBox6: metadadosRestaurados,
        triggers: snap.triggers || atual.triggersMap,
        carteiras: snap.carteiras || atual.carteirasList
      },
      usuario,
      'ROLLBACK',
      texto_(String(comentario || ('Rollback para ' + idAlvo)), 500, false) || ('Rollback para ' + idAlvo)
    );

    if (snap.triggers) {
      try { govSincronizarGatilhosScriptApp_(gravado.govCfg, { limparOrfaos: true }); } catch (_) {}
    }
    const conciliacao = govSincronizarPlanilhaAnalitica_(comp, gravado.govCfg);
    return govSerializarSeguro_({
      novaVersaoId: gravado.versaoId,
      restauradaDe: idAlvo,
      conciliacao: conciliacao,
      versoes: gravado.govCfg.versoes
    });
  });
}

/**
 * Exporta o Pacote Completo de Governança e Conciliação
 * com dicionário de colunas, todas as variáveis Camada 1, todas as fórmulas Camada 2 + tradução Sheets,
 * parâmetros, triggers, carteiras e amostra conciliada do portfólio e dos 30 projetos.
 */
function exportarSnapshotIA(competencia) {
  return resposta_(() => {
    const usuario = govAutenticarGestao_();
    const comp = competencia == null || competencia === '' ? 'TODOS' : gerMes_(competencia);
    const govCfg = govCarregarConfigAtiva_(true);
    const conciliacao = govSincronizarPlanilhaAnalitica_(comp, govCfg);
    const diagTriggers = govDiagnosticarTriggersEAlertas_(govCfg);

    return govSerializarSeguro_({
      meta: {
        sistema: APP_.nome,
        versaoApp: APP_.versao,
        versaoMotorGovernanca: A3MotorGovernanca.VERSAO,
        versaoGovernancaAtiva: govCfg.versaoAtivaId,
        hashConfig: govCfg.hashAtual,
        exportadoEm: agora_(),
        exportadoPor: usuario.email,
        competenciaAnalisada: comp,
        planilhaVinculada: {
          spreadsheetId: govCfg.spreadsheetId,
          titulo: govCfg.spreadsheetTitle,
          url: govCfg.spreadsheetUrl,
          abaConciliacaoUrl: govCfg.conciliacaoUrl,
          locale: govCfg.locale
        },
        instrucoesParaIA: [
          'Este JSON descreve 100% da governança viva do Dashboard Gerencial A3 e da planilha Google Sheets vinculada.',
          'Camada 1 (GovVariaveisBase): filtros sobre BaseBox5Analitica e BaseBox6Analitica compilados automaticamente para COUNTIFS/SUMIFS.',
          'Camada 2 (GovFormulasIndicadores): expressões algébricas legíveis (suportando + - * / () SE E OU NAO MIN MAX ABS ARRED SEERRO EVAZIO NULO) que alimentam tanto o Dashboard quanto a aba ConciliacaoIndicadores com Delta = 0.',
          'Para propor alterações, mantenha os códigos dos 11 indicadores OFICIAIS ou adicione novos indicadores com categoria="EXTRA".'
        ]
      },
      dicionarioDadosAnaliticos: {
        BaseBox5Analitica: A3MotorGovernanca.BOX5_COLUMNS,
        BaseBox6Analitica: A3MotorGovernanca.BOX6_COLUMNS
      },
      camada1_GovVariaveisBase: govCfg.rawVariaveis,
      camada2_GovFormulasIndicadores: govCfg.rawFormulas,
      parametrosEstruturais_GovParametrosGerais: govCfg.rawParametros,
      metadadosBox6Overrides: Object.values(govCfg.metadadosBox6Map).filter(govMetaBox6TemOverride_),
      triggersEAlertas: {
        configuracao: diagTriggers.config,
        gatilhosScriptApp: diagTriggers.triggersInstalados,
        cotaDiariaEmailRestante: diagTriggers.cotaDiariaEmail,
        estadoFilas: diagTriggers.filas,
        roteamentoCarteirasPorProjeto: govCfg.carteirasList
      },
      conciliacaoDeltaZero: {
        statusGlobalConciliado: conciliacao.ok,
        divergenciasEncontradas: conciliacao.divergencias,
        totalLinhasBox5: conciliacao.totalLinhasBox5,
        totalLinhasBox6: conciliacao.totalLinhasBox6,
        resultadosPorEscopo: conciliacao.escopos
      },
      historicoVersoesRecentes: govCfg.versoes.slice(0, 20)
    });
  });
}
