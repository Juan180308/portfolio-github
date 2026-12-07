/**
 * DemoConcurso.js
 * Ambiente temporário de demonstração ("Vitrine Concurso IA") completamente isolado da produção.
 *
 * Arquitetura:
 * - Planilha Google Sheets exclusiva (DEMO_SPREADSHEET_ID), criada sob demanda com os escopos OAuth atuais.
 * - Roteamento automático por identidade no servidor:
 *     • E-mails ativos cadastrados na base oficial Usuarios -> PRODUÇÃO (zero alteração).
 *     • Demais e-mails @verticeooh.com.br (quando DEMO_CONCURSO_ATIVO === 'true') -> DEMO (perfil virtual GESTAO).
 *     • Conta técnica (INSTALACAO_.emailTecnico) pode alternar preview privado sem abrir para o domínio.
 * - Isolamento total de ScriptProperties (prefixo DEMO_), CacheService, catálogo financeiro (DEMO_F2_CATALOGO_),
 *   e bloqueio de efeitos colaterais externos (MailApp, ScriptApp triggers, Friday MCP externo).
 *
 * Funções administrativas (somente INSTALACAO_.emailTecnico):
 * - instalarDemoConcurso()          -> Cria/repopula a planilha sandbox e concilia Governança (mantém DEMO_CONCURSO_ATIVO = 'false').
 * - ativarDemoConcurso()            -> Liga a vitrine para e-mails corporativos não cadastrados.
 * - desativarDemoConcurso()         -> Kill switch imediato (e-mails não cadastrados voltam a receber ACESSO_NEGADO).
 * - resetarDemoConcurso()           -> Restaura todos os dados fictícios ao estado impecável mantendo o mesmo ID de planilha.
 * - desativarELimparDemoConcurso()  -> Desativa, limpa a planilha demo, remove todas as propriedades DEMO_* e retorna o link para exclusão.
 * - statusDemoConcurso()            -> Retorna diagnóstico do estado atual da vitrine.
 */

const DEMO_CONCURSO_ = Object.freeze({
  propAtivo: 'DEMO_CONCURSO_ATIVO',
  propPreviewUser: 'DEMO_CONCURSO_PREVIEW',
  propSpreadsheetId: 'DEMO_SPREADSHEET_ID',
  dominioDemo: 'verticeooh.com.br',
  cacheProdUsersPrefix: 'A3_PROD_USERS_SET_V1_',
  cacheProdUsersTtlSec: 60,
  tituloPlanilha: 'A3 Vértice OOH — Vitrine Demonstração (Dados Fictícios)',
  chatbotLimit6hDemo: 18,
  gestoresDemo: Object.freeze([
    { nome: 'Fernanda Castro', email: 'fernanda.castro@demo.verticeooh.com.br' },
    { nome: 'Eduardo Lima', email: 'eduardo.lima@demo.verticeooh.com.br' },
    { nome: 'Patrícia Nogueira', email: 'patricia.nogueira@demo.verticeooh.com.br' }
  ]),
  lideresDemo: Object.freeze([
    { projeto_id: 'DEMO-01', numero: 1, nome: 'Marina Duarte', email: 'marina.duarte@demo.verticeooh.com.br', gestorIdx: 0 },
    { projeto_id: 'DEMO-02', numero: 2, nome: 'Rafael Nogueira', email: 'rafael.nogueira@demo.verticeooh.com.br', gestorIdx: 0 },
    { projeto_id: 'DEMO-03', numero: 3, nome: 'Camila Peixoto', email: 'camila.peixoto@demo.verticeooh.com.br', gestorIdx: 1 },
    { projeto_id: 'DEMO-04', numero: 4, nome: 'Bruno Alencar', email: 'bruno.alencar@demo.verticeooh.com.br', gestorIdx: 1 },
    { projeto_id: 'DEMO-05', numero: 5, nome: 'Letícia Farias', email: 'leticia.farias@demo.verticeooh.com.br', gestorIdx: 2 },
    { projeto_id: 'DEMO-06', numero: 6, nome: 'Thiago Vasconcelos', email: 'thiago.vasconcelos@demo.verticeooh.com.br', gestorIdx: 2 },
    { projeto_id: 'DEMO-07', numero: 7, nome: 'Beatriz Lacerda', email: 'beatriz.lacerda@demo.verticeooh.com.br', gestorIdx: 0 }
  ])
});

let DEMO_CTX_EXEC_ = null;
let DEMO_FORCE_MODE_ = null;
let DEMO_CTX_DEPTH_ = 0;

// ============================================================================
// 1. CONTEXTO DE EXECUÇÃO E ROTEAMENTO POR IDENTIDADE
// ============================================================================

function demoResetarContextoExec_() {
  if (!DEMO_FORCE_MODE_) {
    DEMO_CTX_EXEC_ = null;
    DEMO_CTX_DEPTH_ = 0;
  }
}

function demoEntrarExecucao_() {
  DEMO_CTX_DEPTH_++;
  if (DEMO_CTX_DEPTH_ === 1 && !DEMO_FORCE_MODE_) {
    DEMO_CTX_EXEC_ = null;
  }
  return demoResolverContextoExec_();
}

function demoSairExecucao_() {
  if (DEMO_CTX_DEPTH_ > 0) DEMO_CTX_DEPTH_--;
  if (DEMO_CTX_DEPTH_ === 0 && !DEMO_FORCE_MODE_) {
    DEMO_CTX_EXEC_ = null;
  }
}

function demoModoAtivo_() {
  if (DEMO_FORCE_MODE_ === 'DEMO') return true;
  if (DEMO_FORCE_MODE_ === 'PROD') return false;
  return Boolean(DEMO_CTX_EXEC_ && DEMO_CTX_EXEC_.modo === 'DEMO');
}

function demoContextoAtual_() {
  return DEMO_CTX_EXEC_;
}

function demoEhPreviewTecnico_() {
  return Boolean(demoModoAtivo_() && DEMO_CTX_EXEC_ && DEMO_CTX_EXEC_.previewTecnico);
}

function demoTemBasePronta_() {
  try {
    const p = PropertiesService.getScriptProperties();
    return Boolean(p.getProperty(DEMO_CONCURSO_.propSpreadsheetId) && p.getProperty('DEMO_SHEET_IDS'));
  } catch (_) {
    return false;
  }
}

function demoEhContaTecnicaAtual_() {
  try {
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const tecnico = String((typeof INSTALACAO_ !== 'undefined' && INSTALACAO_ && INSTALACAO_.emailTecnico) || '').trim().toLowerCase();
    return Boolean(email && tecnico && email === tecnico);
  } catch (_) {
    return false;
  }
}

function demoDerivarNomeDoEmail_(email) {
  const local = String(email || '').trim().toLowerCase().split('@')[0] || 'Visitante';
  const partes = local.split(/[._-]+/).filter(Boolean);
  if (!partes.length) return 'Gestão (Demo)';
  return partes
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
    .slice(0, 80);
}

function demoInvalidarCacheUsuariosProducao_() {
  try {
    const prodId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '';
    if (prodId && typeof CacheService !== 'undefined' && CacheService.getScriptCache) {
      CacheService.getScriptCache().remove(DEMO_CONCURSO_.cacheProdUsersPrefix + prodId);
    }
  } catch (_) {}
}

function demoLerEmailsProducaoAtivos_(prodBaseId) {
  if (!prodBaseId) return null;
  const set = new Set();
  try {
    const resp = Sheets.Spreadsheets.Values.get(prodBaseId, "'Usuarios'!A:D", {
      valueRenderOption: 'UNFORMATTED_VALUE'
    });
    const rows = (resp && resp.values) || [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const em = String(r[0] || '').trim().toLowerCase();
      if (em && ativo_(r[3])) {
        set.add(em);
      }
    }
  } catch (err) {
    console.warn('DemoConcurso: falha ao ler Usuarios oficiais; aplicando fallback fail-closed: ' + (err && err.message ? err.message : err));
    return null;
  }

  if (typeof ACESSOS_ADICIONAIS_ !== 'undefined' && Array.isArray(ACESSOS_ADICIONAIS_)) {
    ACESSOS_ADICIONAIS_.forEach(ad => {
      if (ad && ad.email && ativo_(ad.ativo)) {
        set.add(String(ad.email).trim().toLowerCase());
      }
    });
  }

  return Array.from(set);
}

function demoResolverContextoExec_() {
  if (DEMO_FORCE_MODE_ === 'DEMO') {
    const tecnico = String((typeof INSTALACAO_ !== 'undefined' && INSTALACAO_ && INSTALACAO_.emailTecnico) || 'gestao.demo@demo.verticeooh.com.br').trim().toLowerCase();
    DEMO_CTX_EXEC_ = {
      modo: 'DEMO',
      previewTecnico: true,
      email: tecnico,
      nome: demoDerivarNomeDoEmail_(tecnico),
      perfil: 'GESTAO',
      demo: true
    };
    return DEMO_CTX_EXEC_;
  }
  if (DEMO_FORCE_MODE_ === 'PROD') {
    DEMO_CTX_EXEC_ = { modo: 'PROD', previewTecnico: false, demo: false };
    return DEMO_CTX_EXEC_;
  }
  if (DEMO_CTX_EXEC_) return DEMO_CTX_EXEC_;

  const props = PropertiesService.getScriptProperties();
  const demoBaseId = String(props.getProperty(DEMO_CONCURSO_.propSpreadsheetId) || '').trim();
  const prodBaseId = String(props.getProperty('SPREADSHEET_ID') || '').trim();
  const ativoGlobal = props.getProperty(DEMO_CONCURSO_.propAtivo) === 'true';

  let dominios = [];
  try { dominios = JSON.parse(props.getProperty('ALLOWED_DOMAINS') || '[]'); } catch (_) { dominios = []; }

  let email = '';
  try {
    const raw = Session.getActiveUser().getEmail();
    if (raw) email = emailNormalizado_(raw);
  } catch (_) {
    email = '';
  }

  const dominio = email ? email.split('@')[1] : '';
  const dominioDemoPermitido = Boolean(email && dominio === DEMO_CONCURSO_.dominioDemo && Array.isArray(dominios) && dominios.indexOf(dominio) >= 0);

  if (!demoBaseId || !prodBaseId || !dominioDemoPermitido) {
    DEMO_CTX_EXEC_ = { modo: 'PROD', previewTecnico: false, demo: false };
    return DEMO_CTX_EXEC_;
  }

  // Preview privado exclusivo para a conta técnica (permite validar antes mesmo de ativar para o domínio)
  const tecnicoEmail = String((typeof INSTALACAO_ !== 'undefined' && INSTALACAO_ && INSTALACAO_.emailTecnico) || '').trim().toLowerCase();
  if (tecnicoEmail && email === tecnicoEmail) {
    let previewOn = false;
    try {
      previewOn = PropertiesService.getUserProperties().getProperty(DEMO_CONCURSO_.propPreviewUser) === 'true';
    } catch (_) {}
    if (previewOn) {
      DEMO_CTX_EXEC_ = {
        modo: 'DEMO',
        previewTecnico: true,
        email: email,
        nome: demoDerivarNomeDoEmail_(email),
        perfil: 'GESTAO',
        demo: true
      };
      return DEMO_CTX_EXEC_;
    }
    // Se previewOn === false, segue o fluxo padrão abaixo:
    // se a conta técnica estiver ativa em Usuarios -> PROD; se foi removida de Usuarios e DEMO_CONCURSO_ATIVO=true -> DEMO.
  }

  if (!ativoGlobal) {
    DEMO_CTX_EXEC_ = { modo: 'PROD', previewTecnico: false, demo: false };
    return DEMO_CTX_EXEC_;
  }

  const ativosProd = demoLerEmailsProducaoAtivos_(prodBaseId);
  // Fail-closed: se não conseguiu consultar a base de usuários oficiais, não roteia para demo.
  if (!Array.isArray(ativosProd) || ativosProd.indexOf(email) >= 0) {
    DEMO_CTX_EXEC_ = { modo: 'PROD', previewTecnico: false, demo: false };
    return DEMO_CTX_EXEC_;
  }

  DEMO_CTX_EXEC_ = {
    modo: 'DEMO',
    previewTecnico: false,
    email: email,
    nome: demoDerivarNomeDoEmail_(email),
    perfil: 'GESTAO',
    demo: true
  };
  return DEMO_CTX_EXEC_;
}

function demoExecutarEmModo_(modo, fn) {
  const prevForce = DEMO_FORCE_MODE_;
  const prevCtx = DEMO_CTX_EXEC_;
  DEMO_FORCE_MODE_ = modo;
  DEMO_CTX_EXEC_ = null;
  invalidarCacheTabelas_();
  if (typeof CACHE_GOV_EXEC_ !== 'undefined') CACHE_GOV_EXEC_ = null;
  demoResolverContextoExec_();
  try {
    return fn();
  } finally {
    invalidarCacheTabelas_();
    if (typeof CACHE_GOV_EXEC_ !== 'undefined') CACHE_GOV_EXEC_ = null;
    DEMO_FORCE_MODE_ = prevForce;
    DEMO_CTX_EXEC_ = prevCtx;
  }
}

function demoUsuarioVirtual_() {
  const ctx = demoResolverContextoExec_();
  if (!ctx || ctx.modo !== 'DEMO') return null;
  return {
    email: ctx.email,
    nome: ctx.nome,
    perfil: 'GESTAO',
    demo: true,
    previewTecnico: Boolean(ctx.previewTecnico)
  };
}

function demoGestorPadraoProjeto_(projetoId) {
  const item = DEMO_CONCURSO_.lideresDemo.find(x => x.projeto_id === projetoId);
  const g = DEMO_CONCURSO_.gestoresDemo[item ? item.gestorIdx : 0] || DEMO_CONCURSO_.gestoresDemo[0];
  return { nome: g.nome, email: g.email };
}

function demoDiagnosticarTriggers_(govCfg) {
  const cfgAlertas = typeof govObterConfigAlertas_ === 'function' ? govObterConfigAlertas_(govCfg) : {};
  const filasResumo = {};
  if (typeof GOV_ABAS_FILAS_ALERTAS_ !== 'undefined' && Array.isArray(GOV_ABAS_FILAS_ALERTAS_)) {
    GOV_ABAS_FILAS_ALERTAS_.forEach(nome => {
      filasResumo[nome] = { existe: false, visivel: false, sheetUrl: '', total: 0, estados: {} };
    });
  }
  return {
    modoDemo: true,
    avisoSandbox: 'Ambiente de demonstração: triggers reais do Apps Script e envios de e-mail estão isolados e simulados.',
    config: cfgAlertas,
    cotaDiariaEmail: 1500,
    remetenteContaExecutora: 'alertas.sandbox@demo.verticeooh.com.br',
    estadoMudancas: {
      preparado: true,
      ativoPropriedade: false,
      triggerAtivo: false,
      inicio: hoje_() + 'T08:00:00.000Z'
    },
    estadoVencimento: {
      preparado: true,
      triggerAtivo: true,
      ultimaColeta: hoje_() + 'T11:00:00.000Z',
      ultimoSucesso: hoje_() + 'T11:00:12.000Z',
      ultimoErro: ''
    },
    syncOnEditInstalado: true,
    triggersInstalados: [
      { id: 'demo-trg-vencimento', handler: 'alertasVencimentoA3ProcessarDiario', eventType: 'CLOCK', triggerSource: 'CLOCK', status: 'OFICIAL' },
      { id: 'demo-trg-onedit', handler: 'govAoEditarPlanilha', eventType: 'ON_EDIT', triggerSource: 'SPREADSHEETS', status: 'OFICIAL' }
    ],
    triggersOrfaos: [],
    erroTriggers: '',
    filas: filasResumo,
    itensCriticos: [],
    gestoresDisponiveis: DEMO_CONCURSO_.gestoresDemo.map(g => ({ nome: g.nome, email: g.email })),
    todosTiposEventos: (typeof ALERTAS_A3_ !== 'undefined' && ALERTAS_A3_.tipos) ? ALERTAS_A3_.tipos.slice() : [],
    todosMarcosPadrao: (typeof MARCOS_VENCIMENTO_A3_ !== 'undefined' && Array.isArray(MARCOS_VENCIMENTO_A3_))
      ? MARCOS_VENCIMENTO_A3_.map(m => ({ codigo: m.codigo, dias: m.dias, rotulo: m.rotulo }))
      : []
  };
}

// ============================================================================
// 2. CATÁLOGO FINANCEIRO FICTÍCIO (100% DESACOPLADO DE F2_CATALOGO_)
// ============================================================================

const DEMO_F2_CATALOGO_ = Object.freeze([
  {
    id: 'FIN-DEMO-CAMPO',
    project: 'DEMO-01',
    name: 'Triagem automatizada: horas operacionais liberadas',
    type: 'HORAS_MES',
    nature: 'CAPACIDADE_LIBERADA',
    params: [
      { key: 'horas_liberadas_meta', label: 'Horas mensais liberadas previstas', value: 110, kind: 'number', unit: 'h/mês', required: true },
      { key: 'custo_hora', label: 'Custo-hora médio técnico', value: 62, kind: 'number', unit: 'R$/h', required: true }
    ],
    inputs: [
      { key: 'periodos', label: 'Meses equivalentes do período', value: null, kind: 'number', unit: 'mês', required: true },
      { key: 'horas_antes_medidas', label: 'Horas no modelo anterior no período comparável', value: null, kind: 'number', unit: 'h', required: true },
      { key: 'horas_medidas', label: 'Horas após automação no mesmo período', value: null, kind: 'number', unit: 'h', required: true }
    ],
    formula: '(Horas antes da automação − horas após a automação) × custo-hora médio − custos incrementais.',
    refs: [{
      arquivo: 'Simulacao_Concurso_IA_Demo.xlsx',
      aba: 'DEMO-01 Triagem',
      celulas: ['B4', 'C4', 'D4'],
      dados: [
        { celula: 'B4', ref: 'B4', value: '110', type: null, formula: null },
        { celula: 'C4', ref: 'C4', value: '62', type: null, formula: null },
        { celula: 'D4', ref: 'D4', value: '81840', type: null, formula: 'B4*C4*12' }
      ]
    }],
    issues: ['Modelo fictício criado exclusivamente para demonstração da plataforma no concurso de IA.'],
    period: 'ANUAL',
    reference: 81840,
    checks: [
      'Confirmar escopo fictício comparável entre períodos.',
      'Validar ausência de custos ocultos de implantação.',
      'Confirmar inexistência de dupla contagem entre projetos demo.'
    ],
    original: 'Simulacao_Concurso_IA_Demo.xlsx'
  },
  {
    id: 'FIN-DEMO-ENERGIA',
    project: 'DEMO-02',
    name: 'Telemetria preditiva: economia de energia em painéis',
    type: 'GASTO',
    nature: 'DESPESA_EVITADA',
    params: [
      { key: 'base_mensal', label: 'Gasto mensal de referência em energia', value: 48000, kind: 'number', unit: 'R$/mês', required: true },
      { key: 'reducao_meta', label: 'Redução-meta de consumo', value: 0.15, kind: 'rate', unit: 'proporção 0–1', required: true }
    ],
    inputs: [
      { key: 'periodos', label: 'Meses equivalentes do período', value: null, kind: 'number', unit: 'mês', required: true },
      { key: 'gasto_real', label: 'Gasto energético apurado no período', value: null, kind: 'number', unit: 'R$', required: true }
    ],
    formula: 'Gasto mensal de referência × meses equivalentes − gasto energético efetivo − custos incrementais.',
    refs: [{
      arquivo: 'Simulacao_Concurso_IA_Demo.xlsx',
      aba: 'DEMO-02 Energia',
      celulas: ['B6', 'C6', 'D6'],
      dados: [
        { celula: 'B6', ref: 'B6', value: '48000', type: null, formula: null },
        { celula: 'C6', ref: 'C6', value: '0.15', type: null, formula: null },
        { celula: 'D6', ref: 'D6', value: '86400', type: null, formula: 'B6*C6*12' }
      ]
    }],
    issues: ['Premissas fictícias validadas para demonstração interativa de apuração e aprovação.'],
    period: 'ANUAL',
    reference: 86400,
    checks: [
      'Conferir base tarifária comparável nos circuitos monitorados.',
      'Validar custos de sensores e conectividade no período.',
      'Confirmar exclusividade da atribuição ao projeto DEMO-02.'
    ],
    original: 'Simulacao_Concurso_IA_Demo.xlsx'
  },
  {
    id: 'FIN-DEMO-ESTOQUE',
    project: 'DEMO-03',
    name: 'Padronização de suprimentos: CAPEX evitado em reposição',
    type: 'CAPEX',
    nature: 'CAPEX_EVITADO',
    params: [
      { key: 'base_elegivel', label: 'Volume anual elegível de reposição técnica', value: 1400000, kind: 'number', unit: 'R$', required: true },
      { key: 'saving_meta', label: 'Percentual-meta de saving', value: 0.08, kind: 'rate', unit: 'proporção 0–1', required: true }
    ],
    inputs: [
      { key: 'base_comparavel', label: 'CAPEX de referência para o mesmo lote', value: null, kind: 'number', unit: 'R$', required: true },
      { key: 'gasto_real', label: 'CAPEX efetivamente incorrido no lote', value: null, kind: 'number', unit: 'R$', required: true }
    ],
    formula: 'CAPEX de referência comparável − CAPEX incorrido − custos adicionais.',
    refs: [{
      arquivo: 'Simulacao_Concurso_IA_Demo.xlsx',
      aba: 'DEMO-03 Suprimentos',
      celulas: ['B8', 'C8', 'D8'],
      dados: [
        { celula: 'B8', ref: 'B8', value: '1400000', type: null, formula: null },
        { celula: 'C8', ref: 'C8', value: '0.08', type: null, formula: null },
        { celula: 'D8', ref: 'D8', value: '112000', type: null, formula: 'B8*C8' }
      ]
    }],
    issues: ['Dados 100% simulados para demonstrar CAPEX evitado e validação gerencial.'],
    period: 'INVESTIMENTO',
    reference: 112000,
    checks: [
      'Validar equivalência técnica dos lotes comparados.',
      'Confirmar ausência de custos logísticos extraordinários.',
      'Conciliar pedidos para evitar dupla contagem.'
    ],
    original: 'Simulacao_Concurso_IA_Demo.xlsx'
  },
  {
    id: 'FIN-DEMO-QUALIDADE',
    project: 'DEMO-04',
    name: 'Checklist digital: redução de revisitas de instalação',
    type: 'DOCUMENTAL',
    nature: 'DESPESA_EVITADA',
    params: [
      { key: 'indicador', label: 'Indicador operacional', value: 'Taxa de revisitas corretivas em até 15 dias', kind: 'text', unit: '', required: true },
      { key: 'baseline', label: 'Baseline e unidade', value: '14,0% de revisitas em instalações novas', kind: 'text', unit: '', required: true },
      { key: 'meta', label: 'Meta e unidade', value: '≤ 4,0% de revisitas pós-checklist digital', kind: 'text', unit: '', required: true },
      { key: 'formula_documentada', label: 'Fórmula e memória de cálculo', value: 'Revisitas evitadas × custo médio de deslocamento técnico − custo de licenciamento', kind: 'text', unit: '', required: true },
      { key: 'periodicidade', label: 'Periodicidade / critério do período', value: 'Apuração mensal fechada com evidência de ordem de serviço', kind: 'text', unit: '', required: true }
    ],
    inputs: [
      { key: 'valor_bruto', label: 'Benefício bruto conforme memória de cálculo', value: null, kind: 'number', unit: 'R$', required: true, signed: true },
      { key: 'memoria_periodo', label: 'Memória detalhada da apuração do período', value: null, kind: 'text', unit: '', required: true }
    ],
    formula: 'Apuração documental validada pela gestão com dedução explícita de custos incrementais.',
    refs: [{
      arquivo: 'Simulacao_Concurso_IA_Demo.xlsx',
      aba: 'DEMO-04 Qualidade',
      celulas: ['B10', 'C10'],
      dados: [
        { celula: 'B10', ref: 'B10', value: '64500', type: null, formula: null },
        { celula: 'C10', ref: 'C10', value: 'Estimativa anual fictícia de revisitas evitadas', type: 's', formula: null }
      ]
    }],
    issues: ['Modelo deixado propositalmente em revisão de premissas para demonstrar o fluxo de conferência.'],
    period: 'ANUAL',
    reference: 64500,
    checks: [
      'Confirmar custo médio unitário de revisita técnica.',
      'Validar vigência da nova rotina em todas as equipes piloto.',
      'Anexar evidência consolidada da memória de cálculo.'
    ],
    original: 'Simulacao_Concurso_IA_Demo.xlsx'
  }
]);

function demoF2Def_(id) {
  const d = DEMO_F2_CATALOGO_.find(x => x.id === id);
  if (!d) falhar_('DADOS_INVALIDOS', 'Modelo financeiro de demonstração indisponível.');
  return d;
}

// ============================================================================
// 3. GERADOR TEMPORAL DINÂMICO DO DATASET FICTÍCIO (SEMPRE ATUAL EM QUALQUER DATA)
// ============================================================================

function demoSomarDias_(isoDia, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDia || ''));
  if (!m) return hoje_();
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(delta || 0), 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function demoSomarMeses_(ym, delta) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  if (!m) return hoje_().slice(0, 7);
  const idx = Number(m[1]) * 12 + (Number(m[2]) - 1) + Number(delta || 0);
  const ano = Math.floor(idx / 12);
  const mes = (idx % 12) + 1;
  return String(ano) + '-' + String(mes).padStart(2, '0');
}

function demoDiaNoMes_(ym, diaDesejado) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  if (!m) return hoje_();
  const maxDia = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  const d = Math.max(1, Math.min(maxDia, Number(diaDesejado || 10)));
  return ym + '-' + String(d).padStart(2, '0');
}

function demoIsoTs_(isoDia, hhmmss) {
  return String(isoDia || hoje_()) + 'T' + (hhmmss || '14:30:00') + '-03:00';
}

function demoFmtBr_(isoDia) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDia || ''));
  return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(isoDia || '');
}

function demoFmtMesBr_(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  return m ? (m[2] + '/' + m[1]) : String(ym || '');
}

function demoConstruirDatasetCompleto_() {
  const hoje = hoje_();
  const mesAtual = hoje.slice(0, 7);
  const m4 = demoSomarMeses_(mesAtual, -4);
  const m3 = demoSomarMeses_(mesAtual, -3);
  const m2 = demoSomarMeses_(mesAtual, -2);
  const m1 = demoSomarMeses_(mesAtual, -1);
  const m0 = mesAtual;
  const mp1 = demoSomarMeses_(mesAtual, 1);
  const mp2 = demoSomarMeses_(mesAtual, 2);
  const mp3 = demoSomarMeses_(mesAtual, 3);
  const periods = [m4, m3, m2, m1, m0, mp1, mp2, mp3];

  const semAtual = typeof pulsoSemanaKeyDeDia_ === 'function' ? pulsoSemanaKeyDeDia_(hoje) : demoSomarDias_(hoje, -2);
  const semFechada = demoSomarDias_(semAtual, -7);
  const diaSemAtualA = semAtual <= hoje ? semAtual : hoje;
  const diaSemAtualB = demoSomarDias_(semAtual, 1) <= hoje ? demoSomarDias_(semAtual, 1) : hoje;
  const diaSemAtualC = demoSomarDias_(semAtual, 2) <= hoje ? demoSomarDias_(semAtual, 2) : hoje;
  const diaSemFechA = demoSomarDias_(semFechada, 1);
  const diaSemFechB = demoSomarDias_(semFechada, 3);
  const diaSemFechC = demoSomarDias_(semFechada, 4);
  const dataInicioBase = demoDiaNoMes_(m4, 2);
  const tsInicio = demoIsoTs_(dataInicioBase, '09:00:00');
  const gestorBase = DEMO_CONCURSO_.gestoresDemo[0];

  // --- 1. USUARIOS ---
  const usuarios = [];
  DEMO_CONCURSO_.gestoresDemo.forEach(g => {
    usuarios.push({ email: g.email, nome: g.nome, perfil: 'GESTAO', ativo: true });
  });
  DEMO_CONCURSO_.lideresDemo.forEach(l => {
    usuarios.push({ email: l.email, nome: l.nome, perfil: 'LIDER', ativo: true });
  });

  // --- 2. PROJETOS ---
  const projetosSpec = [
    { id: 'DEMO-01', num: 1, titulo: 'Automação de Triagem e Despacho de Chamados em Campo', sit: 'Em andamento', obs: 'Projeto demonstrativo (perfil saudável · alta efetividade).' },
    { id: 'DEMO-02', num: 2, titulo: 'Eficiência Energética e Telemetria Preditiva de Painéis Digitais', sit: 'Em andamento', obs: 'Projeto demonstrativo (perfil saudável · apuração financeira ativa).' },
    { id: 'DEMO-03', num: 3, titulo: 'Padronização do Fluxo de Suprimentos e Giro de Estoque Técnico', sit: 'Em andamento', obs: 'Projeto demonstrativo (atenção · alta execução com KPI em conversão).' },
    { id: 'DEMO-04', num: 4, titulo: 'Redução de Retrabalho em Instalações e Checklist Digital de Qualidade', sit: 'Em andamento', obs: 'Projeto demonstrativo (saudável · medidas preditivas consolidadas).' },
    { id: 'DEMO-05', num: 5, titulo: 'Roteirização Inteligente de Manutenção Preventiva em Regionais', sit: 'Em andamento', obs: 'Projeto demonstrativo (atenção · prazo pendente e ação na lixeira).' },
    { id: 'DEMO-06', num: 6, titulo: 'Redução do Lead Time de Licenciamento e Implantação de Novos Pontos', sit: 'Em andamento', obs: 'Projeto demonstrativo (crítico · aging elevado e silêncio recente).' },
    { id: 'DEMO-07', num: 7, titulo: 'Digitalização do Onboarding Técnico e Auditoria de SLA de Parceiros', sit: 'Em andamento', obs: 'Projeto demonstrativo (crítico · baixa tração e omissão no Box 6).' }
  ];

  const liderMap = {};
  DEMO_CONCURSO_.lideresDemo.forEach(l => { liderMap[l.projeto_id] = l; });

  const projetos = projetosSpec.map(ps => {
    const l = liderMap[ps.id];
    const cod = 'A3 - ' + String(ps.num).padStart(2, '0');
    return {
      projeto_id: ps.id,
      nome: cod + ' — ' + ps.titulo,
      lider_email: l.email,
      lider_nome: l.nome,
      data_inicio: dataInicioBase,
      situacao_ciclo: ps.sit,
      versao: 1,
      atualizado_em: tsInicio,
      atualizado_por: gestorBase.email,
      numero: ps.num,
      fonte_codigo: cod,
      fonte_url: '',
      observacao_importacao: ps.obs
    };
  });

  // --- 3. ACESSOS ---
  const acessos = DEMO_CONCURSO_.lideresDemo.map(l => ({
    email: l.email,
    projeto_id: l.projeto_id,
    permissao: 'EDICAO',
    ativo: true
  }));

  // --- 4. AÇÕES + HISTÓRICO ---
  const acoes = [];
  const historico = [];

  projetos.forEach(p => {
    const l = liderMap[p.projeto_id];
    historico.push({
      evento_id: 'EV-INIT-' + p.projeto_id,
      projeto_id: p.projeto_id,
      acao_id: '',
      autor_email: gestorBase.email,
      autor_nome: gestorBase.nome,
      data_hora: tsInicio,
      tipo: 'CARGA_INICIAL',
      valores_antes: '{}',
      valores_depois: JSON.stringify({ projeto_id: p.projeto_id, nome: p.nome, lider_email: l.email }),
      comentario: 'Carga inicial do projeto demonstrativo no ambiente Vitrine Concurso IA.'
    });
  });

  function addAcao(pid, cod, cfg) {
    const l = liderMap[pid];
    const aid = pid + '-' + cod;
    const precOrig = cfg.precOrig || 'DIA';
    const prazoOrig = cfg.prazoOrig;
    const precAtual = cfg.precAtual || precOrig;
    const prazoAtual = cfg.prazoAtual !== undefined ? cfg.prazoAtual : prazoOrig;
    const prazoOrigTexto = precOrig === 'DIA' ? demoFmtBr_(prazoOrig) : (precOrig === 'MES' ? demoFmtMesBr_(prazoOrig) : String(prazoOrig || 'A definir'));
    const status = cfg.status;
    const pct = cfg.pct === undefined ? (status === 'Concluída' ? 100 : (status === 'Não iniciada' ? 0 : '')) : cfg.pct;
    const ativo = cfg.ativo !== false;
    const updatedDay = cfg.updatedDay || diaSemFechA;
    const updatedTs = demoIsoTs_(updatedDay, cfg.updatedHour || '15:10:00');
    const versao = cfg.versao || (cfg.eventos ? cfg.eventos.length + 1 : 2);

    const reg = {
      acao_id: aid,
      projeto_id: pid,
      codigo_original: cod,
      titulo: cfg.titulo,
      causa_potencial: cfg.causa || '',
      descricao: cfg.descricao || cfg.titulo,
      responsaveis_texto: cfg.resp || l.nome,
      prazo_original_texto: prazoOrigTexto,
      prazo_original_valor: prazoOrig,
      precisao_prazo_original: precOrig,
      prazo_atual_valor: prazoAtual,
      precisao_prazo_atual: precAtual,
      status: status,
      percentual: pct,
      evidencia_url: cfg.evidencia || '',
      atualizado_em: updatedTs,
      atualizado_por: cfg.autorEmail || l.email,
      versao: versao,
      status_original_texto: status,
      observacao_importacao: cfg.obs || '',
      fonte_url: '',
      ativo: ativo
    };
    acoes.push(reg);

    // Eventos de evolução histórica (alimentam Curva S, Aderência e Pulso Semanal)
    const evs = Array.isArray(cfg.eventos) ? cfg.eventos : [];
    evs.forEach((ev, idx) => {
      const evDay = ev.dia || updatedDay;
      const evTs = demoIsoTs_(evDay, ev.hora || ('1' + (idx % 7) + ':25:00'));
      historico.push({
        evento_id: 'EV-' + aid + '-' + (idx + 1),
        projeto_id: pid,
        acao_id: aid,
        autor_email: ev.autorEmail || l.email,
        autor_nome: ev.autorNome || l.nome,
        data_hora: evTs,
        tipo: ev.tipo || 'ACAO_ATUALIZADA',
        valores_antes: JSON.stringify(ev.antes || { status: 'Não iniciada', percentual: 0, prazo_atual_valor: prazoOrig, precisao_prazo_atual: precOrig, versao: idx + 1 }),
        valores_depois: JSON.stringify(ev.depois || {
          status: status,
          percentual: pct === '' ? null : pct,
          data_conclusao: ev.dataConclusao || null,
          prazo_atual_valor: prazoAtual,
          precisao_prazo_atual: precAtual,
          evidencia_url: cfg.evidencia || '',
          versao: idx + 2
        }),
        comentario: ev.comentario || 'Avanço atualizado na rotina semanal.'
      });
    });
  }

  // ===== DEMO-01 (SAUDÁVEL · ALTA EFETIVIDADE) =====
  addAcao('DEMO-01', 'A1', {
    titulo: 'Mapear taxonomia de chamados críticos e tempos de fila por regional',
    descricao: 'Consolidação de 12 meses de histórico para treinar regras de priorização automática.',
    resp: 'Marina Duarte e Operações',
    prazoOrig: demoDiaNoMes_(m3, 15), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-01-a1/view',
    updatedDay: demoDiaNoMes_(m3, 12),
    eventos: [
      { dia: demoDiaNoMes_(m4, 24), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 55 }, comentario: 'Extração das categorias de chamados concluída.' },
      { dia: demoDiaNoMes_(m3, 12), dataConclusao: demoDiaNoMes_(m3, 12), antes: { status: 'Em andamento', percentual: 55 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m3, 12) }, comentario: 'Taxonomia validada com supervisores antes do prazo.' }
    ]
  });
  addAcao('DEMO-01', 'A2', {
    titulo: 'Implantar classificador automático de severidade na abertura de tickets',
    descricao: 'Classificação automática em P1/P2/P3 com roteamento imediato para a equipe de campo.',
    resp: 'Marina Duarte e Dados/IA',
    prazoOrig: demoDiaNoMes_(m2, 20), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-01-a2/view',
    updatedDay: demoDiaNoMes_(m2, 18),
    eventos: [
      { dia: demoDiaNoMes_(m3, 25), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 60 }, comentario: 'Piloto em 2 regionais atingiu 94% de precisão.' },
      { dia: demoDiaNoMes_(m2, 18), dataConclusao: demoDiaNoMes_(m2, 18), antes: { status: 'Em andamento', percentual: 60 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m2, 18) }, comentario: 'Classificador promovido para 100% da operação.' }
    ]
  });
  addAcao('DEMO-01', 'A3', {
    titulo: 'Integrar despacho automático ao aplicativo móvel das duplas técnicas',
    descricao: 'Notificação em tempo real com rota otimizada e checklist de peças por ocorrência.',
    resp: 'Time Engenharia de Campo',
    prazoOrig: demoDiaNoMes_(m1, 18), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-01-a3/view',
    updatedDay: demoDiaNoMes_(m1, 16),
    eventos: [
      { dia: demoDiaNoMes_(m2, 24), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 50 }, comentario: 'Integração homologada em ambiente de testes.' },
      { dia: demoDiaNoMes_(m1, 16), dataConclusao: demoDiaNoMes_(m1, 16), antes: { status: 'Em andamento', percentual: 50 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m1, 16) }, comentario: 'Despacho ativo em todas as bases metropolitanas.' }
    ]
  });
  addAcao('DEMO-01', 'A4', {
    titulo: 'Publicar painel de SLA em tempo real para central de monitoramento',
    descricao: 'Visão horária de backlog, tempo de resposta e taxa de resolução na primeira visita.',
    resp: 'Marina Duarte',
    prazoOrig: demoSomarDias_(hoje, -4), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-01-a4/view',
    updatedDay: diaSemFechB,
    eventos: [
      { dia: demoDiaNoMes_(m1, 26), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 70 }, comentario: 'Layout validado pela coordenação operacional.' },
      { dia: diaSemFechB, dataConclusao: diaSemFechB, antes: { status: 'Em andamento', percentual: 70 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: diaSemFechB }, comentario: 'Painel publicado na central e adotado no ritual diário.' }
    ]
  });
  addAcao('DEMO-01', 'A5', {
    titulo: 'Treinar líderes de turno na auditoria semanal de exceções de despacho',
    descricao: 'Capacitação prática sobre tratamento de falsos positivos e calibração de regras.',
    resp: 'Marina Duarte e Operações',
    prazoOrig: demoSomarDias_(hoje, 18), status: 'Em andamento', pct: 80,
    evidencia: 'https://drive.google.com/file/d/demo-a3-01-a5/view',
    updatedDay: diaSemAtualA,
    eventos: [
      { dia: diaSemFechA, antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 45 }, comentario: 'Primeira turma concluída com 96% de presença.' },
      { dia: diaSemAtualA, antes: { status: 'Em andamento', percentual: 45 }, depois: { status: 'Em andamento', percentual: 80 }, comentario: '4 de 5 regionais treinadas; última turma agendada.' }
    ]
  });
  addAcao('DEMO-01', 'A6', {
    titulo: 'Consolidar playbook de sustentação e governança de modelo para 2027',
    descricao: 'Documentar gatilhos de retreinamento trimestral e responsáveis por manutenção.',
    resp: 'Marina Duarte',
    prazoOrig: demoSomarDias_(hoje, 35), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-01-a6/view',
    updatedDay: diaSemAtualB,
    eventos: [
      { dia: diaSemAtualB, dataConclusao: diaSemAtualB, antes: { status: 'Em andamento', percentual: 60 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: diaSemAtualB }, comentario: 'Entrega antecipada concluída e arquivada na biblioteca operacional.' }
    ]
  });

  // ===== DEMO-02 (SAUDÁVEL · TELEMETRIA E ECONOMIA DE ENERGIA) =====
  addAcao('DEMO-02', 'A1', {
    titulo: 'Instalar sensores de telemetria de corrente nos 120 painéis piloto',
    resp: 'Rafael Nogueira e Engenharia',
    prazoOrig: demoDiaNoMes_(m3, 20), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-02-a1/view',
    updatedDay: demoDiaNoMes_(m3, 18),
    eventos: [
      { dia: demoDiaNoMes_(m4, 22), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 50 }, comentario: '60 painéis instrumentados na primeira quinzena.' },
      { dia: demoDiaNoMes_(m3, 18), dataConclusao: demoDiaNoMes_(m3, 18), antes: { status: 'Em andamento', percentual: 50 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m3, 18) }, comentario: '120 sensores ativos enviando leituras a cada 5 min.' }
    ]
  });
  addAcao('DEMO-02', 'A2', {
    titulo: 'Configurar perfis dinâmicos de dimerização por luminosidade ambiente',
    resp: 'Rafael Nogueira',
    prazoOrig: demoDiaNoMes_(m2, 15), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-02-a2/view',
    updatedDay: demoDiaNoMes_(m2, 19),
    eventos: [
      { dia: demoDiaNoMes_(m2, 19), dataConclusao: demoDiaNoMes_(m2, 19), antes: { status: 'Em andamento', percentual: 75 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m2, 19) }, comentario: 'Perfis noturnos calibrados (4 dias após baseline para ajuste de brilho comercial).' }
    ]
  });
  addAcao('DEMO-02', 'A3', {
    titulo: 'Ativar alertas automáticos de consumo anômalo e superaquecimento',
    resp: 'Time IoT e Monitoramento',
    prazoOrig: demoDiaNoMes_(m1, 22), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-02-a3/view',
    updatedDay: demoDiaNoMes_(m1, 20),
    eventos: [
      { dia: demoDiaNoMes_(m1, 20), dataConclusao: demoDiaNoMes_(m1, 20), antes: { status: 'Em andamento', percentual: 65 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m1, 20) }, comentario: 'Alertas preventivos integrados ao plantão técnico.' }
    ]
  });
  addAcao('DEMO-02', 'A4', {
    titulo: 'Expandir regra de dimerização inteligente para 300 painéis da onda 2',
    resp: 'Rafael Nogueira e Regionais',
    prazoOrig: demoSomarDias_(hoje, 7), prazoAtual: demoSomarDias_(hoje, 14), status: 'Em andamento', pct: 85,
    evidencia: 'https://drive.google.com/file/d/demo-a3-02-a4/view',
    updatedDay: diaSemAtualB,
    eventos: [
      { dia: diaSemFechA, antes: { status: 'Em andamento', percentual: 40 }, depois: { status: 'Em andamento', percentual: 65 }, comentario: '195 painéis migrados sem impacto visual.' },
      { dia: diaSemAtualB, antes: { status: 'Em andamento', percentual: 65 }, depois: { status: 'Em andamento', percentual: 85 }, comentario: '255 de 300 painéis com curva de economia ativa.' }
    ]
  });
  addAcao('DEMO-02', 'A5', {
    titulo: 'Validar conciliação mensal de faturas de energia com controladoria',
    resp: 'Rafael Nogueira e Finanças',
    prazoOrig: demoDiaNoMes_(m1, 28), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-02-a5/view',
    updatedDay: demoDiaNoMes_(m1, 26),
    eventos: [
      { dia: demoDiaNoMes_(m1, 26), dataConclusao: demoDiaNoMes_(m1, 26), antes: { status: 'Em andamento', percentual: 80 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m1, 26) }, comentario: 'Ritual mensal aprovado com redução comprovada de 16% em kWh.' }
    ]
  });

  // ===== DEMO-03 (ATENÇÃO · ALTA EXECUÇÃO COM KPI EM CONVERSÃO — ILUSTRA INEFETIVIDADE) =====
  addAcao('DEMO-03', 'A1', {
    titulo: 'Inventariar itens críticos e classificar curva ABC dos almoxarifados',
    resp: 'Camila Peixoto e Supply',
    prazoOrig: demoDiaNoMes_(m3, 14), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-03-a1/view',
    updatedDay: demoDiaNoMes_(m3, 11),
    eventos: [
      { dia: demoDiaNoMes_(m3, 11), dataConclusao: demoDiaNoMes_(m3, 11), antes: { status: 'Em andamento', percentual: 60 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m3, 11) }, comentario: 'Curva ABC finalizada para 100% dos SKUs ativos.' }
    ]
  });
  addAcao('DEMO-03', 'A2', {
    titulo: 'Padronizar catálogo técnico e inativar códigos duplicados no ERP',
    resp: 'Camila Peixoto',
    prazoOrig: demoDiaNoMes_(m2, 16), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-03-a2/view',
    updatedDay: demoDiaNoMes_(m2, 15),
    eventos: [
      { dia: demoDiaNoMes_(m2, 15), dataConclusao: demoDiaNoMes_(m2, 15), antes: { status: 'Em andamento', percentual: 70 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m2, 15) }, comentario: '380 códigos duplicados saneados.' }
    ]
  });
  addAcao('DEMO-03', 'A3', {
    titulo: 'Implantar ponto de ressuprimento automático para módulos de LED',
    resp: 'Camila Peixoto e Compras',
    prazoOrig: demoDiaNoMes_(m1, 15), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-03-a3/view',
    updatedDay: demoDiaNoMes_(m1, 14),
    eventos: [
      { dia: demoDiaNoMes_(m1, 14), dataConclusao: demoDiaNoMes_(m1, 14), antes: { status: 'Em andamento', percentual: 65 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m1, 14) }, comentario: 'Gatilho de estoque mínimo parametrizado.' }
    ]
  });
  addAcao('DEMO-03', 'A4', {
    titulo: 'Homologar segunda fonte de fornecimento para fontes chaveadas',
    resp: 'Compras Técnicas',
    prazoOrig: demoDiaNoMes_(m1, 25), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-03-a4/view',
    updatedDay: diaSemFechA,
    eventos: [
      { dia: diaSemFechA, dataConclusao: diaSemFechA, antes: { status: 'Em andamento', percentual: 80 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: diaSemFechA }, comentario: 'Segundo fornecedor homologado com SLA 35% menor.' }
    ]
  });
  addAcao('DEMO-03', 'A5', {
    titulo: 'Auditar cumprimento de pedido programado nas filiais Sul e Nordeste',
    resp: 'Camila Peixoto',
    prazoOrig: demoSomarDias_(hoje, 12), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-03-a5/view',
    updatedDay: diaSemAtualA,
    eventos: [
      { dia: diaSemAtualA, dataConclusao: diaSemAtualA, antes: { status: 'Em andamento', percentual: 75 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: diaSemAtualA }, comentario: 'Auditoria concluída; plano pronto, aguardando maturação do estoque para refletir no KPI.' }
    ]
  });
  addAcao('DEMO-03', 'A6', {
    titulo: 'Renegociar lote trimestral de reposição com cláusula de estoque consignado',
    resp: 'Camila Peixoto e Jurídico',
    prazoOrig: demoSomarDias_(hoje, 25), status: 'Em andamento', pct: 60,
    updatedDay: diaSemAtualC,
    eventos: [
      { dia: diaSemAtualC, antes: { status: 'Em andamento', percentual: 30 }, depois: { status: 'Em andamento', percentual: 60 }, comentario: 'Minuta comercial em validação final.' }
    ]
  });

  // ===== DEMO-04 (SAUDÁVEL · QUALIDADE E CHECKLIST DIGITAL) =====
  addAcao('DEMO-04', 'A1', {
    titulo: 'Definir checklist fotográfico obrigatório de entrega de instalação',
    resp: 'Bruno Alencar e Qualidade',
    prazoOrig: demoDiaNoMes_(m3, 12), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-04-a1/view',
    updatedDay: demoDiaNoMes_(m3, 10),
    eventos: [
      { dia: demoDiaNoMes_(m3, 10), dataConclusao: demoDiaNoMes_(m3, 10), antes: { status: 'Em andamento', percentual: 70 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m3, 10) }, comentario: '18 pontos de conferência aprovados.' }
    ]
  });
  addAcao('DEMO-04', 'A2', {
    titulo: 'Publicar formulário móvel offline com validação automática de fotos',
    resp: 'Bruno Alencar e TI',
    prazoOrig: demoDiaNoMes_(m2, 18), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-04-a2/view',
    updatedDay: demoDiaNoMes_(m2, 16),
    eventos: [
      { dia: demoDiaNoMes_(m2, 16), dataConclusao: demoDiaNoMes_(m2, 16), antes: { status: 'Em andamento', percentual: 60 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m2, 16) }, comentario: 'Versão offline em produção nas equipes de instalação.' }
    ]
  });
  addAcao('DEMO-04', 'A3', {
    titulo: 'Implantar amostragem semanal de qualidade com feedback aos técnicos',
    resp: 'Bruno Alencar',
    prazoOrig: demoDiaNoMes_(m1, 20), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-04-a3/view',
    updatedDay: demoDiaNoMes_(m1, 18),
    eventos: [
      { dia: demoDiaNoMes_(m1, 18), dataConclusao: demoDiaNoMes_(m1, 18), antes: { status: 'Em andamento', percentual: 55 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m1, 18) }, comentario: 'Rotina semanal rodando com redução expressiva de retrabalho.' }
    ]
  });
  addAcao('DEMO-04', 'A4', {
    titulo: 'Estender checklist digital para equipes terceirizadas homologadas',
    resp: 'Bruno Alencar e Parceiros',
    prazoOrig: demoSomarDias_(hoje, 20), status: 'Em andamento', pct: 75,
    updatedDay: diaSemFechC,
    eventos: [
      { dia: diaSemFechC, antes: { status: 'Em andamento', percentual: 40 }, depois: { status: 'Em andamento', percentual: 75 }, comentario: '3 de 4 parceiros já operando com checklist digital.' }
    ]
  });

  // ===== DEMO-05 (ATENÇÃO · ROTEIRIZAÇÃO, PRAZO PENDENTE, PAUSADA, DESCARTADA E REMOVIDA) =====
  addAcao('DEMO-05', 'A1', {
    titulo: 'Georreferenciar 100% dos ativos preventivos com janelas de acesso',
    resp: 'Letícia Farias',
    prazoOrig: demoDiaNoMes_(m3, 18), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-05-a1/view',
    updatedDay: demoDiaNoMes_(m3, 17),
    eventos: [
      { dia: demoDiaNoMes_(m3, 17), dataConclusao: demoDiaNoMes_(m3, 17), antes: { status: 'Em andamento', percentual: 65 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m3, 17) }, comentario: 'Base georreferenciada validada.' }
    ]
  });
  addAcao('DEMO-05', 'A2', {
    titulo: 'Implantar algoritmo de agrupamento geográfico por cluster semanal',
    resp: 'Letícia Farias e Dados',
    prazoOrig: demoDiaNoMes_(m2, 12), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-05-a2/view',
    updatedDay: demoDiaNoMes_(m2, 22),
    eventos: [
      { dia: demoDiaNoMes_(m2, 22), dataConclusao: demoDiaNoMes_(m2, 22), antes: { status: 'Em andamento', percentual: 70 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m2, 22) }, comentario: 'Clusterização concluída com ajuste de restrições de trânsito.' }
    ]
  });
  addAcao('DEMO-05', 'A3', {
    titulo: 'Integrar agenda preventiva das regionais Sudeste ao roteirizador',
    resp: 'Letícia Farias',
    prazoOrig: demoSomarDias_(hoje, -12), prazoAtual: demoSomarDias_(hoje, -12),
    status: 'Em andamento', pct: 65,
    updatedDay: diaSemAtualA,
    eventos: [
      { dia: diaSemFechB, antes: { status: 'Em andamento', percentual: 35 }, depois: { status: 'Em andamento', percentual: 55 }, comentario: 'Pendência de sincronização de agenda em 2 praças.' },
      { dia: diaSemAtualA, antes: { status: 'Em andamento', percentual: 55 }, depois: { status: 'Em andamento', percentual: 65 }, comentario: 'Solicitada revisão de prazo para fechamento das praças do interior.' }
    ]
  });
  addAcao('DEMO-05', 'A4', {
    titulo: 'Redesenhar kit padrão de manutenção preventiva nos veículos leves',
    resp: 'Operações Regionais',
    prazoOrig: demoSomarDias_(hoje, 22), status: 'Em andamento', pct: 40,
    updatedDay: diaSemFechB,
    eventos: [
      { dia: diaSemFechB, antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 40 }, comentario: 'Lista padronizada em teste em 6 veículos.' }
    ]
  });
  addAcao('DEMO-05', 'A5', {
    titulo: 'Contratar módulo adicional de telemetria de combustível na frota Sul',
    resp: 'Suprimentos e Frota',
    prazoOrig: demoSomarDias_(hoje, 30), status: 'Pausada', pct: 25,
    updatedDay: demoSomarDias_(hoje, -18),
    eventos: [
      { dia: demoSomarDias_(hoje, -18), antes: { status: 'Em andamento', percentual: 25 }, depois: { status: 'Pausada', percentual: 25 }, comentario: 'Pausada aguardando janela de renovação contratual.' }
    ]
  });
  addAcao('DEMO-05', 'A6', {
    titulo: 'Manter planilha paralela manual de controle de rotas',
    resp: 'Operações Regionais',
    prazoOrig: demoDiaNoMes_(m2, 25), status: 'Descartada', pct: 10,
    updatedDay: demoDiaNoMes_(m2, 20),
    eventos: [
      { dia: demoDiaNoMes_(m2, 20), antes: { status: 'Em andamento', percentual: 10 }, depois: { status: 'Descartada', percentual: 10 }, comentario: 'Descartada após adoção direta do roteirizador.' }
    ]
  });
  addAcao('DEMO-05', 'A7', {
    titulo: 'Ação de exemplo arquivada (teste a restauração em "Ações removidas")',
    resp: 'Letícia Farias',
    prazoOrig: demoSomarDias_(hoje, 40), status: 'Não iniciada', pct: 0, ativo: false,
    updatedDay: demoSomarDias_(hoje, -15),
    eventos: [
      { dia: demoSomarDias_(hoje, -15), tipo: 'ACAO_REMOVIDA', antes: { status: 'Não iniciada', percentual: 0, ativo: true }, depois: { status: 'Não iniciada', percentual: 0, ativo: false }, comentario: 'Removida para demonstrar histórico auditável e restauração reversível.' }
    ]
  });

  // ===== DEMO-06 (CRÍTICO · AGING 31-60d e 61+d · PROJETO EM SILÊNCIO NO PULSO) =====
  addAcao('DEMO-06', 'A1', {
    titulo: 'Unificar checklist documental de licenciamento municipal',
    resp: 'Thiago Vasconcelos',
    prazoOrig: demoDiaNoMes_(m3, 20), status: 'Concluída', pct: 100,
    evidencia: 'https://drive.google.com/file/d/demo-a3-06-a1/view',
    updatedDay: demoDiaNoMes_(m3, 25),
    eventos: [
      { dia: demoDiaNoMes_(m3, 25), dataConclusao: demoDiaNoMes_(m3, 25), antes: { status: 'Em andamento', percentual: 75 }, depois: { status: 'Concluída', percentual: 100, data_conclusao: demoDiaNoMes_(m3, 25) }, comentario: 'Checklist entregue com 5 dias de atraso.' }
    ]
  });
  addAcao('DEMO-06', 'A2', {
    titulo: 'Automatizar acompanhamento de protocolos junto a prefeituras parceiras',
    resp: 'Thiago Vasconcelos e Regulatório',
    prazoOrig: demoSomarDias_(hoje, -68), prazoAtual: demoSomarDias_(hoje, -68),
    status: 'Em andamento', pct: 35,
    updatedDay: demoSomarDias_(hoje, -24),
    eventos: [
      { dia: demoSomarDias_(hoje, -24), antes: { status: 'Em andamento', percentual: 20 }, depois: { status: 'Em andamento', percentual: 35 }, comentario: 'Integração atrasada por mudança de portal municipal.' }
    ]
  });
  addAcao('DEMO-06', 'A3', {
    titulo: 'Reduzir tempo de aprovação de projetos estruturais com fornecedores',
    resp: 'Engenharia Civil',
    prazoOrig: demoSomarDias_(hoje, -42), prazoAtual: demoSomarDias_(hoje, -42),
    status: 'Em andamento', pct: 45,
    updatedDay: demoSomarDias_(hoje, -22),
    eventos: [
      { dia: demoSomarDias_(hoje, -22), antes: { status: 'Em andamento', percentual: 30 }, depois: { status: 'Em andamento', percentual: 45 }, comentario: 'Aguardando retorno de dois escritórios homologados.' }
    ]
  });
  addAcao('DEMO-06', 'A4', {
    titulo: 'Criar fila única de priorização de implantação com Comercial',
    resp: 'Thiago Vasconcelos',
    prazoOrig: demoSomarDias_(hoje, -16), prazoAtual: demoSomarDias_(hoje, -16),
    status: 'Não iniciada', pct: 0,
    updatedDay: demoSomarDias_(hoje, -25),
    eventos: []
  });
  addAcao('DEMO-06', 'A5', {
    titulo: 'Definir SLA de vistoria pré-obra para novos mobiliários urbanos',
    resp: 'Implantação',
    prazoOrig: demoSomarDias_(hoje, 15), status: 'Em andamento', pct: 20,
    updatedDay: demoSomarDias_(hoje, -21),
    eventos: [
      { dia: demoSomarDias_(hoje, -21), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 20 }, comentario: 'Rascunho inicial de SLA em revisão.' }
    ]
  });

  // ===== DEMO-07 (CRÍTICO · BAIXA TRAÇÃO · OMISSÃO NO BOX 6 · SILÊNCIO NO PULSO) =====
  addAcao('DEMO-07', 'A1', {
    titulo: 'Estruturar trilha digital de certificação para novos técnicos terceiros',
    resp: 'Beatriz Lacerda e RH',
    prazoOrig: demoSomarDias_(hoje, -36), prazoAtual: demoSomarDias_(hoje, -36),
    status: 'Em andamento', pct: 25,
    updatedDay: demoSomarDias_(hoje, -19),
    eventos: [
      { dia: demoSomarDias_(hoje, -19), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 25 }, comentario: 'Conteúdo do módulo 1 gravado; pendente revisão técnica.' }
    ]
  });
  addAcao('DEMO-07', 'A2', {
    titulo: 'Implantar avaliação prática eliminatória antes da liberação de crachá',
    resp: 'Beatriz Lacerda',
    prazoOrig: demoSomarDias_(hoje, -19), prazoAtual: demoSomarDias_(hoje, -19),
    status: 'Não iniciada', pct: 0,
    updatedDay: demoSomarDias_(hoje, -26),
    eventos: []
  });
  addAcao('DEMO-07', 'A3', {
    titulo: 'Criar scorecard mensal de SLA por empresa parceira',
    resp: 'Gestão de Parceiros',
    prazoOrig: demoSomarDias_(hoje, 10), status: 'Em andamento', pct: 30,
    updatedDay: demoSomarDias_(hoje, -20),
    eventos: [
      { dia: demoSomarDias_(hoje, -20), antes: { status: 'Não iniciada', percentual: 0 }, depois: { status: 'Em andamento', percentual: 30 }, comentario: 'Indicadores definidos; falta automatizar coleta.' }
    ]
  });
  addAcao('DEMO-07', 'A4', {
    titulo: 'Definir calendário de auditorias presenciais de campo com parceiros',
    resp: 'Beatriz Lacerda',
    precOrig: 'TEXTO', prazoOrig: 'A definir', precAtual: 'TEXTO', prazoAtual: 'A definir',
    status: 'A confirmar', pct: '',
    updatedDay: demoSomarDias_(hoje, -28),
    eventos: []
  });
  addAcao('DEMO-07', 'A5', {
    titulo: 'Consolidar cláusula de bônus/penalidade de SLA nos contratos regionais',
    resp: 'Jurídico e Compras',
    precOrig: 'MES', prazoOrig: mp2, precAtual: 'MES', prazoAtual: mp2,
    status: 'Não iniciada', pct: 0,
    updatedDay: demoSomarDias_(hoje, -28),
    eventos: []
  });

  // --- 5. BOX 6 (QUADROS + HISTÓRICO) ---
  function mkCell(value, note, extra) {
    return Object.assign({
      value: value || '',
      nature: value ? 'Realizado' : 'A confirmar',
      color: 'neutral',
      note: note || ''
    }, extra || {});
  }
  function mkVals(mapObj) {
    const out = {};
    periods.forEach(p => { out[p] = mapObj[p] || mkCell('', ''); });
    return out;
  }
  function mkExec(ym, dia, note, evUrl) {
    const dt = demoDiaNoMes_(ym, dia);
    return { done: true, date: dt <= hoje ? dt : hoje, evidence: evUrl || '', note: note };
  }

  const box6Specs = [
    // DEMO-01: Saudável (100% na meta, 1 KPI com Meta em definitivo, 1 KPI com avaliação manual documentada)
    {
      pid: 'DEMO-01',
      kpis: [
        {
          id: 'DEMO-01-k1', name: 'Tempo médio de triagem de chamado (min)', goal: '10 min', base: '38 min',
          linkedAction: 'A2', farolRule: { direction: 'lte' },
          values: mkVals({
            [m4]: mkCell('28 min', 'Fase inicial de mapeamento.'),
            [m3]: mkCell('16 min', 'Piloto de classificação em operação.'),
            [m2]: mkCell('9 min', 'Meta alcançada com automação ativa.'),
            [m1]: mkCell('7 min', 'Estabilização abaixo da meta.', { sustained: true, sustainedBy: 'Marina Duarte', sustainedAt: demoIsoTs_(demoDiaNoMes_(m1, 28), '17:00:00') }),
            [m0]: mkCell('6 min', 'Mantido na semana atual.')
          })
        },
        {
          id: 'DEMO-01-k2', name: 'Taxa de despacho automático sem intervenção (%)', goal: '85%', base: '15%',
          linkedAction: 'A3', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('32%', 'Início das regras de roteamento.'),
            [m3]: mkCell('68%', 'Expansão para grandes praças.'),
            [m2]: mkCell('86%', 'Meta superada.'),
            [m1]: mkCell('91%', 'Operação plena em todas as regionais.'),
            [m0]: mkCell('93%', 'Novo recorde operacional.')
          })
        },
        {
          id: 'DEMO-01-k3', name: 'SLA de atendimento crítico P1 dentro da meta (%)', goal: '95%', base: '76%',
          linkedAction: 'A4', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('81%', 'Baseline em ajuste.'),
            [m3]: mkCell('89%', 'Melhoria consistente.'),
            [m2]: mkCell('94%', 'Evento climático pontual impactou 2 chamados; avaliação manual validada pela gestão.', {
              evaluationMode: 'MANUAL', manualColor: 'good', color: 'good',
              manualAssessment: {
                color: 'good',
                reason: 'Excluindo força maior (tempestade SP), SLA efetivo atingiu 97,2%.',
                by: gestorBase.nome,
                at: demoIsoTs_(demoDiaNoMes_(m2, 28), '16:20:00'),
                signature: typeof b6FarolSignature_ === 'function'
                  ? b6FarolSignature_({ id: 'DEMO-01-k3', name: 'SLA de atendimento crítico P1 dentro da meta (%)', goal: '95%', farolRule: { direction: 'gte' } }, 'DEMO-01')
                  : ''
              }
            }),
            [m1]: mkCell('96%', 'Meta batida sem desvios.'),
            [m0]: mkCell('97%', 'Desempenho sustentado.')
          })
        }
      ],
      preditivas: [
        {
          id: 'DEMO-01-p1', name: 'Auditoria semanal de exceções de classificação IA', goal: '100%', base: '0%',
          linkedAction: 'A5', farolRule: { direction: 'gte' },
          values: mkVals({
            [m3]: mkCell('100%', '4/4 semanas auditadas.', { execution: mkExec(m3, 27, 'Auditoria mensal concluída com ajuste de 2 regras.', 'https://drive.google.com/file/d/demo-b6-01-m3/view') }),
            [m2]: mkCell('100%', '4/4 semanas auditadas.', { execution: mkExec(m2, 26, 'Precisão validada em 95,4%.', 'https://drive.google.com/file/d/demo-b6-01-m2/view') }),
            [m1]: mkCell('100%', 'Todas as regionais auditadas.', { execution: mkExec(m1, 27, 'Zero desvios críticos.', 'https://drive.google.com/file/d/demo-b6-01-m1/view') }),
            [m0]: mkCell('100%', 'Auditoria da semana em dia.', { execution: mkExec(m0, Math.min(25, Number(hoje.slice(8, 10))), 'Revisão semanal concluída pela coordenação.') })
          })
        }
      ]
    },
    // DEMO-02: Saudável (Telemetria e Energia)
    {
      pid: 'DEMO-02',
      kpis: [
        {
          id: 'DEMO-02-k1', name: 'Redução de consumo médio por painel digital (%)', goal: '15%', base: '0%',
          linkedAction: 'A2', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('4%', 'Sensores instalados; coleta de baseline.'),
            [m3]: mkCell('11%', 'Dimerização inicial ativa.'),
            [m2]: mkCell('15%', 'Meta atingida na onda piloto.'),
            [m1]: mkCell('16,8%', 'Superação consistente com perfis dinâmicos.'),
            [m0]: mkCell('17,2%', 'Expansão da onda 2 ampliando ganho.')
          })
        },
        {
          id: 'DEMO-02-k2', name: 'Disponibilidade de telemetria ativa nos painéis (%)', goal: '98%', base: '60%',
          linkedAction: 'A1', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('78%', 'Implantação em curso.'),
            [m3]: mkCell('96%', 'Quase totalidade conectada.'),
            [m2]: mkCell('98,5%', 'Estabilidade atingida.'),
            [m1]: mkCell('99,1%', 'Acima da meta.'),
            [m0]: mkCell('99,3%', 'Operação nominal.')
          })
        }
      ],
      preditivas: [
        {
          id: 'DEMO-02-p1', name: 'Verificação quinzenal de alertas de superaquecimento', goal: '100%', base: '0%',
          linkedAction: 'A3', farolRule: { direction: 'gte' },
          values: mkVals({
            [m2]: mkCell('100%', '2/2 revisões realizadas.', { execution: mkExec(m2, 25, 'Alertas preventivos evitaram 3 falhas de fonte.') }),
            [m1]: mkCell('100%', 'Revisão quinzenal mantida.', { execution: mkExec(m1, 26, '100% dos alertas tratados em até 4h.') })
          })
        }
      ]
    },
    // DEMO-03: Atenção (Alta execução Box 5, KPIs ainda em amarelo/vermelho -> demonstra Inefetividade)
    {
      pid: 'DEMO-03',
      kpis: [
        {
          id: 'DEMO-03-k1', name: 'Lead time de reposição de peças críticas (dias)', goal: '7 dias', base: '22 dias',
          linkedAction: 'A3', farolRule: { direction: 'lte' },
          values: mkVals({
            [m4]: mkCell('20 dias', 'Baseline anterior ao saneamento.'),
            [m3]: mkCell('16 dias', 'Primeira queda após curva ABC.'),
            [m2]: mkCell('13 dias', 'Fora da meta devido a transição de fornecedor.'),
            [m1]: mkCell('11 dias', 'Ainda acima da meta de 7 dias; segunda fonte em ramp-up.'),
            [m0]: mkCell('9 dias', 'Tendência de melhora na semana atual.')
          })
        },
        {
          id: 'DEMO-03-k2', name: 'Taxa de ruptura de itens curva A (%)', goal: '2%', base: '14%',
          linkedAction: 'A4', farolRule: { direction: 'lte' },
          values: mkVals({
            [m4]: mkCell('12%', 'Passivo elevado.'),
            [m3]: mkCell('9%', 'Em redução.'),
            [m2]: mkCell('6,5%', 'Acima da meta.'),
            [m1]: mkCell('5,2%', 'Fora da meta; lote novo chega no próximo ciclo.')
          })
        }
      ],
      preditivas: [
        {
          id: 'DEMO-03-p1', name: 'Auditoria mensal de acuracidade de estoque', goal: '100%', base: '40%',
          linkedAction: 'A5', farolRule: { direction: 'gte' },
          values: mkVals({
            [m2]: mkCell('80%', '4 de 5 bases auditadas.', { execution: mkExec(m2, 24, 'Divergência residual localizada na filial Sul.') }),
            [m1]: mkCell('100%', 'Todas as bases auditadas.', { execution: mkExec(m1, 28, 'Acuracidade subiu para 97,5%.') })
          })
        }
      ]
    },
    // DEMO-04: Saudável (Qualidade)
    {
      pid: 'DEMO-04',
      kpis: [
        {
          id: 'DEMO-04-k1', name: 'Taxa de revisitas corretivas em até 15 dias (%)', goal: '4%', base: '14%',
          linkedAction: 'A2', farolRule: { direction: 'lte' },
          values: mkVals({
            [m4]: mkCell('11,5%', 'Antes do checklist offline.'),
            [m3]: mkCell('6,8%', 'Queda acelerada após implantação.'),
            [m2]: mkCell('4,1%', 'Próximo da meta.'),
            [m1]: mkCell('3,2%', 'Meta superada com folga.'),
            [m0]: mkCell('2,9%', 'Estável abaixo da meta.')
          })
        },
        {
          id: 'DEMO-04-k2', name: 'Adesão ao checklist fotográfico digital (%)', goal: '95%', base: '30%',
          linkedAction: 'A1', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('58%', 'Primeiras equipes treinadas.'),
            [m3]: mkCell('88%', 'Expansão rápida.'),
            [m2]: mkCell('96%', 'Meta atingida.'),
            [m1]: mkCell('98%', 'Rotina consolidada.'),
            [m0]: mkCell('98,5%', 'Parceiros integrados.')
          })
        }
      ],
      preditivas: [
        {
          id: 'DEMO-04-p1', name: 'Amostragem semanal de qualidade das fotos enviadas', goal: '100%', base: '0%',
          linkedAction: 'A3', farolRule: { direction: 'gte' },
          values: mkVals({
            [m3]: mkCell('100%', 'Amostragem concluída.', { execution: mkExec(m3, 28, 'Feedback entregue às equipes.') }),
            [m2]: mkCell('100%', 'Amostragem concluída.', { execution: mkExec(m2, 27, '99% das fotos válidas.') }),
            [m1]: mkCell('100%', 'Amostragem concluída.', { execution: mkExec(m1, 28, 'Sem reincidências críticas.') })
          })
        }
      ]
    },
    // DEMO-05: Atenção (Roteirização)
    {
      pid: 'DEMO-05',
      kpis: [
        {
          id: 'DEMO-05-k1', name: 'Cumprimento do plano mensal de preventivas (%)', goal: '90%', base: '58%',
          linkedAction: 'A3', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('62%', 'Antes da clusterização.'),
            [m3]: mkCell('74%', 'Avanço nas capitais.'),
            [m2]: mkCell('84%', 'Próximo da meta.'),
            [m1]: mkCell('86%', 'Ainda em atenção nas praças do interior.'),
            [m0]: mkCell('88%', 'Em evolução nesta semana.')
          })
        },
        {
          id: 'DEMO-05-k2', name: 'Deslocamento médio por visita preventiva (km)', goal: '12 km', base: '21 km',
          linkedAction: 'A2', farolRule: { direction: 'lte' },
          values: mkVals({
            [m4]: mkCell('19,5 km', 'Rotas manuais.'),
            [m3]: mkCell('15,2 km', 'Ganho inicial.'),
            [m2]: mkCell('13,1 km', 'Próximo da meta.'),
            [m1]: mkCell('12,4 km', 'Faixa de atenção; ajuste de cluster em curso.')
          })
        }
      ],
      preditivas: [
        {
          id: 'DEMO-05-p1', name: 'Revisão semanal de roteiros planejados vs executados', goal: '100%', base: '25%',
          linkedAction: 'A3', farolRule: { direction: 'gte' },
          values: mkVals({
            [m2]: mkCell('75%', '3/4 semanas revisadas.', { execution: mkExec(m2, 26, 'Ajustados gargalos de acesso em condomínios.') }),
            [m1]: mkCell('100%', 'Todas as semanas revisadas.', { execution: mkExec(m1, 27, 'Aderência semanal melhorando.') })
          })
        }
      ]
    },
    // DEMO-06: Crítico (Licenciamento — fora da meta + omissão em m1)
    {
      pid: 'DEMO-06',
      kpis: [
        {
          id: 'DEMO-06-k1', name: 'Lead time médio de licenciamento até ativação (dias)', goal: '45 dias', base: '92 dias',
          linkedAction: 'A2', farolRule: { direction: 'lte' },
          values: mkVals({
            [m4]: mkCell('88 dias', 'Baseline inicial.'),
            [m3]: mkCell('82 dias', 'Leve redução documental.'),
            [m2]: mkCell('79 dias', 'Muito acima da meta; gargalo regulatório.'),
            [m1]: mkCell('76 dias', 'Fora da meta pelo 4º mês consecutivo.')
          })
        },
        {
          id: 'DEMO-06-k2', name: 'Protocolos sem pendência documental na 1ª submissão (%)', goal: '90%', base: '48%',
          linkedAction: 'A1', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('52%', 'Checklist em implantação.'),
            [m3]: mkCell('64%', 'Ainda abaixo da meta.'),
            [m2]: mkCell('61%', 'Queda por novas exigências municipais.')
            // m1 propositalmente omitido (mês fechado) para acender alerta de omissão e criticidade!
          })
        }
      ],
      preditivas: [
        {
          id: 'DEMO-06-p1', name: 'Reunião semanal de destravamento de alvarás críticos', goal: '100%', base: '0%',
          linkedAction: 'A4', farolRule: { direction: 'gte' },
          values: mkVals({
            [m3]: mkCell('50%', '2/4 semanas realizadas.'),
            [m2]: mkCell('25%', 'Ritual interrompido por troca de ponto focal.')
          })
        }
      ]
    },
    // DEMO-07: Crítico / Baixa Tração (Onboarding — fora da meta + omissão em m1)
    {
      pid: 'DEMO-07',
      kpis: [
        {
          id: 'DEMO-07-k1', name: 'Técnicos terceiros certificados antes da 1ª ida a campo (%)', goal: '100%', base: '35%',
          linkedAction: 'A1', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('38%', 'Trilha ainda em elaboração.'),
            [m3]: mkCell('42%', 'Piloto não iniciado.'),
            [m2]: mkCell('45%', 'Muito abaixo da meta.')
            // m1 propositalmente omitido para evidenciar baixa cobertura e criticidade!
          })
        },
        {
          id: 'DEMO-07-k2', name: 'SLA médio das empresas parceiras auditadas (%)', goal: '92%', base: '68%',
          linkedAction: 'A3', farolRule: { direction: 'gte' },
          values: mkVals({
            [m4]: mkCell('69%', 'Sem scorecard ativo.'),
            [m3]: mkCell('71%', 'Desempenho estagnado.'),
            [m2]: mkCell('70%', 'Fora da meta.'),
            [m1]: mkCell('67%', 'Piora em relação ao mês anterior.')
          })
        }
      ],
      preditivas: []
    }
  ];

  const box6Quadros = [];
  const box6Historico = [];

  box6Specs.forEach(spec => {
    const l = liderMap[spec.pid];
    const qObj = {
      id: spec.pid,
      date: demoFmtBr_(dataInicioBase),
      status: 'Em andamento',
      calendarVersion: 2,
      measurement: { start: m4, end: mp3 },
      groups: [
        {
          kind: 'KPI',
          periods: periods.slice(),
          sourcePeriods: [],
          referencePeriods: [],
          rows: spec.kpis.map(r => Object.assign({ status: 'Em andamento' }, r))
        },
        {
          kind: 'PREDITIVA',
          periods: periods.slice(),
          sourcePeriods: [],
          referencePeriods: [],
          rows: spec.preditivas.map(r => Object.assign({ status: 'Em andamento' }, r))
        }
      ]
    };
    const gruposJson = typeof b6Stored_ === 'function' ? b6Stored_(qObj) : JSON.stringify({ calendarVersion: 2, measurement: qObj.measurement, groups: qObj.groups });
    const hash = typeof b6Hash_ === 'function' ? b6Hash_(gruposJson) : ('demo-' + spec.pid);
    const updDay = (spec.pid === 'DEMO-06' || spec.pid === 'DEMO-07') ? demoSomarDias_(hoje, -22) : diaSemAtualB;

    box6Quadros.push({
      projeto_id: spec.pid,
      data_inicial: qObj.date,
      status: qObj.status,
      grupos_json: gruposJson,
      origem_hash: hash,
      versao: 2,
      atualizado_em: demoIsoTs_(updDay, '16:15:00'),
      atualizado_por: l.email
    });

    // Histórico Box 6 (alimenta última medição + Pulso Semanal de KPIs/Preditivas)
    if (spec.kpis.length) {
      const k0 = spec.kpis[0];
      const valCur = (k0.values[m0] && k0.values[m0].value) ? k0.values[m0].value : (k0.values[m1] ? k0.values[m1].value : '');
      const mesAlvo = (k0.values[m0] && k0.values[m0].value) ? m0 : m1;
      const evDay = (spec.pid === 'DEMO-06' || spec.pid === 'DEMO-07') ? demoSomarDias_(hoje, -22) : diaSemAtualB;
      const evTs = demoIsoTs_(evDay, '16:15:00');
      const alvoStr = k0.name + ' · ' + (typeof b6MonthLabel_ === 'function' ? b6MonthLabel_(mesAlvo) : mesAlvo);

      box6Historico.push({
        evento_id: 'B6EV-' + spec.pid + '-1',
        projeto_id: spec.pid,
        quadro_versao: 2,
        tipo: 'CELL',
        alvo: alvoStr,
        antes_json: JSON.stringify({ value: '', color: 'neutral' }),
        depois_json: JSON.stringify({ value: valCur, color: 'good', period: mesAlvo, row: k0.id }),
        comentario: 'Medição registrada no fechamento de rotina.',
        autor_email: l.email,
        autor_nome: l.nome,
        data_hora: evTs,
        chave: 'demo-seed-' + spec.pid + '-1',
        payload_hash: 'seed-' + spec.pid
      });

      historico.push({
        evento_id: 'EV-B6-' + spec.pid + '-1',
        projeto_id: spec.pid,
        acao_id: '',
        autor_email: l.email,
        autor_nome: l.nome,
        data_hora: evTs,
        tipo: 'BOX6_CELL',
        valores_antes: JSON.stringify({ value: '' }),
        valores_depois: JSON.stringify({ alvo: alvoStr, value: valCur, period: mesAlvo }),
        comentario: 'Medição mensal de KPI atualizada no Box 6.'
      });
    }
  });

  // --- 6. SOLICITAÇÕES DE PRAZO (3 PENDENTES + 1 APROVADA + 1 RECUSADA) ---
  const solicitacoesPrazo = [
    {
      solicitacao_id: 'SOL-DEMO-01',
      projeto_id: 'DEMO-05',
      acao_id: 'DEMO-05-A3',
      acao_codigo: 'A3',
      acao_titulo: 'Integrar agenda preventiva das regionais Sudeste ao roteirizador',
      solicitante_email: liderMap['DEMO-05'].email,
      solicitante_nome: liderMap['DEMO-05'].nome,
      gestor_carteira_email: demoGestorPadraoProjeto_('DEMO-05').email,
      gestor_carteira_nome: demoGestorPadraoProjeto_('DEMO-05').nome,
      prazo_original_valor: demoSomarDias_(hoje, -12),
      precisao_prazo_original: 'DIA',
      prazo_anterior_valor: demoSomarDias_(hoje, -12),
      precisao_prazo_anterior: 'DIA',
      prazo_solicitado_valor: demoSomarDias_(hoje, 16),
      precisao_prazo_solicitado: 'DIA',
      justificativa: 'Dependência da migração do calendário das praças do interior (Campinas e Ribeirão). Escopo 65% concluído.',
      status: 'PENDENTE',
      criado_em: demoIsoTs_(diaSemAtualA, '10:20:00'),
      decidido_em: '',
      decidido_por_email: '',
      decidido_por_nome: '',
      comentario_decisao: '',
      acao_versao_base: 3,
      evento_criacao_id: 'EV-SOL-DEMO-01',
      evento_decisao_id: '',
      email_gestor_status: 'SIMULADO_DEMO',
      email_lider_status: ''
    },
    {
      solicitacao_id: 'SOL-DEMO-02',
      projeto_id: 'DEMO-06',
      acao_id: 'DEMO-06-A3',
      acao_codigo: 'A3',
      acao_titulo: 'Reduzir tempo de aprovação de projetos estruturais com fornecedores',
      solicitante_email: liderMap['DEMO-06'].email,
      solicitante_nome: liderMap['DEMO-06'].nome,
      gestor_carteira_email: demoGestorPadraoProjeto_('DEMO-06').email,
      gestor_carteira_nome: demoGestorPadraoProjeto_('DEMO-06').nome,
      prazo_original_valor: demoSomarDias_(hoje, -42),
      precisao_prazo_original: 'DIA',
      prazo_anterior_valor: demoSomarDias_(hoje, -42),
      precisao_prazo_anterior: 'DIA',
      prazo_solicitado_valor: demoSomarDias_(hoje, 21),
      precisao_prazo_solicitado: 'DIA',
      justificativa: 'Ajuste de memorial estrutural solicitado pela nova norma técnica municipal; dois escritórios já enviaram revisão.',
      status: 'PENDENTE',
      criado_em: demoIsoTs_(diaSemAtualB, '11:45:00'),
      decidido_em: '',
      decidido_por_email: '',
      decidido_por_nome: '',
      comentario_decisao: '',
      acao_versao_base: 2,
      evento_criacao_id: 'EV-SOL-DEMO-02',
      evento_decisao_id: '',
      email_gestor_status: 'SIMULADO_DEMO',
      email_lider_status: ''
    },
    {
      solicitacao_id: 'SOL-DEMO-03',
      projeto_id: 'DEMO-07',
      acao_id: 'DEMO-07-A1',
      acao_codigo: 'A1',
      acao_titulo: 'Estruturar trilha digital de certificação para novos técnicos terceiros',
      solicitante_email: liderMap['DEMO-07'].email,
      solicitante_nome: liderMap['DEMO-07'].nome,
      gestor_carteira_email: demoGestorPadraoProjeto_('DEMO-07').email,
      gestor_carteira_nome: demoGestorPadraoProjeto_('DEMO-07').nome,
      prazo_original_valor: demoSomarDias_(hoje, -36),
      precisao_prazo_original: 'DIA',
      prazo_anterior_valor: demoSomarDias_(hoje, -36),
      precisao_prazo_anterior: 'DIA',
      prazo_solicitado_valor: demoSomarDias_(hoje, 28),
      precisao_prazo_solicitado: 'DIA',
      justificativa: 'Inclusão dos módulos de segurança em altura e elétrica na plataforma de ensino antes do lançamento.',
      status: 'PENDENTE',
      criado_em: demoIsoTs_(diaSemFechC, '15:05:00'),
      decidido_em: '',
      decidido_por_email: '',
      decidido_por_nome: '',
      comentario_decisao: '',
      acao_versao_base: 2,
      evento_criacao_id: 'EV-SOL-DEMO-03',
      evento_decisao_id: '',
      email_gestor_status: 'SIMULADO_DEMO',
      email_lider_status: ''
    },
    {
      solicitacao_id: 'SOL-DEMO-04',
      projeto_id: 'DEMO-02',
      acao_id: 'DEMO-02-A4',
      acao_codigo: 'A4',
      acao_titulo: 'Expandir regra de dimerização inteligente para 300 painéis da onda 2',
      solicitante_email: liderMap['DEMO-02'].email,
      solicitante_nome: liderMap['DEMO-02'].nome,
      gestor_carteira_email: demoGestorPadraoProjeto_('DEMO-02').email,
      gestor_carteira_nome: demoGestorPadraoProjeto_('DEMO-02').nome,
      prazo_original_valor: demoSomarDias_(hoje, 7),
      precisao_prazo_original: 'DIA',
      prazo_anterior_valor: demoSomarDias_(hoje, 7),
      precisao_prazo_anterior: 'DIA',
      prazo_solicitado_valor: demoSomarDias_(hoje, 14),
      precisao_prazo_solicitado: 'DIA',
      justificativa: 'Janela de validação comercial nos painéis de alto impacto da Av. Paulista.',
      status: 'APROVADA',
      criado_em: demoIsoTs_(diaSemFechA, '09:30:00'),
      decidido_em: demoIsoTs_(diaSemFechB, '14:10:00'),
      decidido_por_email: gestorBase.email,
      decidido_por_nome: gestorBase.nome,
      comentario_decisao: 'Aprovado considerando o ganho já comprovado nos 255 painéis ativos.',
      acao_versao_base: 2,
      evento_criacao_id: 'EV-SOL-DEMO-04',
      evento_decisao_id: 'EV-SOL-DEMO-04-DEC',
      email_gestor_status: 'SIMULADO_DEMO',
      email_lider_status: 'SIMULADO_DEMO'
    }
  ];

  // --- 7. MÓDULO FINANCEIRO (MODELOS, PREMISSAS E APURAÇÕES) ---
  const finModelos = [];
  const finPremissas = [];
  const finApuracoes = [];
  const anoAtual = hoje.slice(0, 4);
  const mesesFinCandidatos = [m3, m2, m1].filter(ym => ym.slice(0, 4) === anoAtual);
  if (!mesesFinCandidatos.length) mesesFinCandidatos.push(m0);

  DEMO_F2_CATALOGO_.forEach(d => {
    const fonteTxt = d.refs.map(r => r.arquivo + (r.aba ? ' · ' + r.aba + '!' + r.celulas.join(',') : '')).join('\n');
    finModelos.push({
      modelo_id: d.id,
      projeto_id: d.project,
      nome: d.name,
      tipo: 'EXT',
      natureza: d.nature,
      fonte: fonteTxt,
      ativo: true
    });

    const paramsObj = Object.fromEntries(d.params.map(f => [f.key, f.value]));
    const ehPendente = d.id === 'FIN-DEMO-QUALIDADE';
    const premissaId = 'PREM-' + d.id + '-V1';
    const vigenciaMes = m4;
    const reviewObj = ehPendente
      ? {
          texto: 'Premissas iniciais cadastradas para conferência da gestão (exemplo de fluxo pendente).',
          evidencia_url: '',
          escopo: '',
          natureza: d.nature,
          confirmacoes: [0]
        }
      : {
          texto: 'Premissas fictícias conferidas e liberadas para apuração mensal na vitrine.',
          evidencia_url: 'https://drive.google.com/file/d/demo-premissa-' + d.id.toLowerCase() + '/view',
          escopo: 'Escopo demonstrativo exclusivo do projeto ' + d.project + ' (dados fictícios).',
          natureza: d.nature,
          confirmacoes: d.checks.map((_, idx) => idx)
        };

    finPremissas.push({
      premissa_id: premissaId,
      modelo_id: d.id,
      projeto_id: d.project,
      versao: 1,
      vigencia_mes: ehPendente ? '' : vigenciaMes,
      situacao: ehPendente ? 'PENDENTE' : 'LIBERADA',
      parametros_json: JSON.stringify(paramsObj),
      fonte: fonteTxt,
      autor_email: gestorBase.email,
      autor_nome: gestorBase.nome,
      criado_em: tsInicio,
      comentario: 'FIN2:' + JSON.stringify(reviewObj)
    });

    if (ehPendente) return;

    mesesFinCandidatos.forEach((ym, idx) => {
      const validado = idx < mesesFinCandidatos.length - 1;
      const apDay = demoDiaNoMes_(ym, 27);
      const apTs = demoIsoTs_(apDay, '16:40:00');
      let dados, bruto, custos, compNome, compBase, compAtual;

      if (d.id === 'FIN-DEMO-CAMPO') {
        const hAntes = 240;
        const hDepois = 135 - idx * 8;
        dados = { periodos: 1, horas_antes_medidas: hAntes, horas_medidas: hDepois, identificador_beneficio: 'DEMO-01-TRIAGEM-' + ym, custo_implantacao: idx === 0 ? 1200 : 0, custo_adicional: 0 };
        bruto = (hAntes - hDepois) * paramsObj.custo_hora;
        custos = dados.custo_implantacao + dados.custo_adicional;
        compNome = 'Horas equivalentes';
        compBase = hAntes;
        compAtual = hDepois;
      } else if (d.id === 'FIN-DEMO-ENERGIA') {
        const gastoReal = 41200 - idx * 650;
        dados = { periodos: 1, gasto_real: gastoReal, identificador_beneficio: 'DEMO-02-ENERGIA-' + ym, custo_implantacao: idx === 0 ? 1500 : 0, custo_adicional: 250 };
        bruto = paramsObj.base_mensal * 1 - gastoReal;
        custos = dados.custo_implantacao + dados.custo_adicional;
        compNome = 'Encargos evitados';
        compBase = paramsObj.base_mensal;
        compAtual = gastoReal;
      } else {
        const baseComp = 145000 + idx * 15000;
        const gastoReal = Math.round(baseComp * 0.915);
        dados = { base_comparavel: baseComp, gasto_real: gastoReal, identificador_beneficio: 'DEMO-03-LOTE-' + ym, custo_implantacao: 0, custo_adicional: 400 };
        bruto = baseComp - gastoReal;
        custos = dados.custo_adicional;
        compNome = 'CAPEX comparável';
        compBase = baseComp;
        compAtual = gastoReal;
      }

      const brutoRnd = Math.round((bruto + Number.EPSILON) * 100) / 100;
      const custosRnd = Math.round((custos + Number.EPSILON) * 100) / 100;
      const liqRnd = Math.round((brutoRnd - custosRnd + Number.EPSILON) * 100) / 100;
      const resultadoObj = {
        natureza: d.nature,
        bruto: brutoRnd,
        custos: custosRnd,
        liquido: liqRnd,
        horas: null,
        componentes: [{ nome: compNome, base: compBase, atual: compAtual, beneficio: brutoRnd }],
        criterio: d.formula,
        unidade_base: 'R$',
        metodo: 'FORMULA',
        identificador_beneficio: dados.identificador_beneficio
      };

      finApuracoes.push({
        registro_id: 'FINREG-' + d.id + '-' + ym,
        apuracao_id: d.id + '-' + ym,
        modelo_id: d.id,
        projeto_id: d.project,
        mes: ym,
        versao: 1,
        atual: true,
        premissa_id: premissaId,
        premissas_json: JSON.stringify({
          versao: 1,
          vigencia_mes: vigenciaMes,
          parametros: paramsObj,
          fonte: fonteTxt,
          revisao: reviewObj,
          dependencia: null
        }),
        dados_json: JSON.stringify(dados),
        resultado_json: JSON.stringify(resultadoObj),
        evidencia_url: 'https://drive.google.com/file/d/demo-apuracao-' + d.id.toLowerCase() + '-' + ym + '/view',
        situacao: validado ? 'VALIDADO' : 'APURADO',
        autor_email: liderMap[d.project].email,
        autor_nome: liderMap[d.project].nome,
        criado_em: apTs,
        validador_email: validado ? gestorBase.email : '',
        validador_nome: validado ? gestorBase.nome : '',
        validado_em: validado ? demoIsoTs_(demoSomarDias_(apDay, 1), '11:00:00') : '',
        comentario: validado
          ? 'Apuração mensal conferida e validada pela gestão (dados fictícios).'
          : 'Apuração registrada e aguardando validação da gestão (clique em Validar para testar).',
        chave: 'seed-' + d.id + '-' + ym
      });
    });
  });

  // Ordenar histórico cronologicamente para paginação natural e reconstrução histórica fiel
  historico.sort((a, b) => String(a.data_hora || '').localeCompare(String(b.data_hora || '')));

  return {
    Usuarios: usuarios,
    Projetos: projetos,
    Acessos: acessos,
    Acoes: acoes,
    Historico: historico,
    Config: [{ chave: 'ambiente', valor: 'DEMO_CONCURSO_IA' }, { chave: 'gerado_em', valor: agora_() }],
    Box6Quadros: box6Quadros,
    Box6Historico: box6Historico,
    FinanceiroModelos: finModelos,
    FinanceiroPremissas: finPremissas,
    FinanceiroApuracoes: finApuracoes,
    SolicitacoesPrazo: solicitacoesPrazo
  };
}

// ============================================================================
// 4. PROVISIONAMENTO, ATIVAÇÃO, RESET E LIMPEZA TOTAL (CONTA TÉCNICA)
// ============================================================================

function demoDefinirAbasBase_(dataset) {
  return [
    { title: 'Usuarios', cols: COLUNAS_.Usuarios, rows: dataset.Usuarios, hidden: false },
    { title: 'Projetos', cols: COLUNAS_.Projetos, rows: dataset.Projetos, hidden: false },
    { title: 'Acessos', cols: COLUNAS_.Acessos, rows: dataset.Acessos, hidden: false },
    { title: 'Acoes', cols: COLUNAS_.Acoes, rows: dataset.Acoes, hidden: false },
    { title: 'Historico', cols: COLUNAS_.Historico, rows: dataset.Historico, hidden: false },
    { title: 'Config', cols: COLUNAS_.Config, rows: dataset.Config, hidden: false },
    { title: 'Box6Quadros', cols: B6_COLS_.Box6Quadros, rows: dataset.Box6Quadros, hidden: false },
    { title: 'Box6Historico', cols: B6_COLS_.Box6Historico, rows: dataset.Box6Historico, hidden: false },
    { title: 'FinanceiroModelos', cols: FIN_COLUNAS_.FinanceiroModelos, rows: dataset.FinanceiroModelos, hidden: false },
    { title: 'FinanceiroPremissas', cols: FIN_COLUNAS_.FinanceiroPremissas, rows: dataset.FinanceiroPremissas, hidden: false },
    { title: 'FinanceiroApuracoes', cols: FIN_COLUNAS_.FinanceiroApuracoes, rows: dataset.FinanceiroApuracoes, hidden: false },
    { title: PRAZOS_APROV_.aba, cols: PRAZOS_APROV_.colunas, rows: dataset.SolicitacoesPrazo, hidden: true }
  ];
}

function demoGravarPropriedadesBase_(demoBaseId, sheetIdMap) {
  const props = PropertiesService.getScriptProperties();
  const coreIds = {};
  Object.keys(COLUNAS_).forEach(k => { coreIds[k] = sheetIdMap[k]; });
  const b6Ids = {};
  Object.keys(B6_COLS_).forEach(k => { b6Ids[k] = sheetIdMap[k]; });
  const finIds = {};
  Object.keys(FIN_COLUNAS_).forEach(k => { finIds[k] = sheetIdMap[k]; });

  props.setProperties({
    DEMO_SPREADSHEET_ID: demoBaseId,
    DEMO_SHEET_IDS: JSON.stringify(coreIds),
    DEMO_B6_SCHEMA_VERSION: '1',
    DEMO_B6_SHEET_IDS: JSON.stringify(b6Ids),
    DEMO_FIN_SCHEMA_VERSION: '1',
    DEMO_FIN_SHEET_IDS: JSON.stringify(finIds),
    DEMO_PRAZOS_SHEET_ID: JSON.stringify({ baseId: demoBaseId, sheetId: sheetIdMap[PRAZOS_APROV_.aba] })
  });
}

function demoLimparCachesDemo_(demoBaseId) {
  if (!demoBaseId) return;
  try {
    const cache = CacheService.getScriptCache();
    const keys = [
      'A3_GOV_FAST_V2_' + demoBaseId,
      'A3_GOV_FAST_V3_' + demoBaseId,
      'A3_GOV_CONC_RES_' + demoBaseId,
      'A3_GOV_CONC_RES_V2_' + demoBaseId
    ];
    if (typeof pulsoChaveCacheAtual_ === 'function') {
      const k1 = pulsoChaveCacheAtual_(demoBaseId);
      if (k1) keys.push(k1);
    }
    if (typeof pulsoResolverJanelaSemana_ === 'function' && typeof pulsoChaveCacheSemana_ === 'function') {
      ['ATUAL', 'ULTIMA_FECHADA'].forEach(ref => {
        const j = pulsoResolverJanelaSemana_(ref);
        const k = pulsoChaveCacheSemana_(demoBaseId, j.janela.semanaKey, j.janela.fimReferenciaDia);
        if (k) keys.push(k);
      });
    }
    cache.removeAll(keys);
  } catch (_) {}
}

function demoPopularPlanilhaExistente_(demoBaseId) {
  const dataset = demoConstruirDatasetCompleto_();
  const specs = demoDefinirAbasBase_(dataset);
  let meta = Sheets.Spreadsheets.get(demoBaseId, { fields: 'sheets(properties(sheetId,title,gridProperties))' });
  const byTitle = {};
  let maxId = 0;
  (meta.sheets || []).forEach(s => {
    const p = s && s.properties;
    if (!p) return;
    byTitle[p.title] = p;
    if (Number(p.sheetId) > maxId) maxId = Number(p.sheetId);
  });

  const structReqs = [];
  const sheetIdMap = {};

  // Garante todas as abas base
  specs.forEach(sp => {
    const ex = byTitle[sp.title];
    if (ex) {
      sheetIdMap[sp.title] = ex.sheetId;
    } else {
      const sid = ++maxId;
      sheetIdMap[sp.title] = sid;
      structReqs.push({
        addSheet: {
          properties: {
            sheetId: sid,
            title: sp.title,
            hidden: Boolean(sp.hidden),
            gridProperties: {
              rowCount: Math.max(1000, sp.rows.length + 200),
              columnCount: Math.max(30, sp.cols.length + 4),
              frozenRowCount: 1
            }
          }
        }
      });
    }
  });

  // Remove eventuais abas Gov* antigas para recriá-las limpas (garante reset sem histórico sujo)
  const govTitles = (typeof GOV_ABAS_ !== 'undefined' && GOV_ABAS_) ? Object.values(GOV_ABAS_) : [];
  govTitles.forEach(gt => {
    if (byTitle[gt]) {
      structReqs.push({ deleteSheet: { sheetId: byTitle[gt].sheetId } });
    }
  });

  if (structReqs.length) {
    Sheets.Spreadsheets.batchUpdate({ requests: structReqs }, demoBaseId);
  }

  // Limpa conteúdo anterior e reescreve todas as abas base atomicamente
  const clearReqs = specs.map(sp => ({
    updateCells: {
      range: { sheetId: sheetIdMap[sp.title] },
      fields: 'userEnteredValue'
    }
  }));
  const writeReqs = specs.map(sp => {
    const headerRow = linha_(sp.cols, Object.fromEntries(sp.cols.map(c => [c, c])));
    const dataRows = sp.rows.map(r => linha_(sp.cols, r));
    return {
      updateCells: {
        start: { sheetId: sheetIdMap[sp.title], rowIndex: 0, columnIndex: 0 },
        rows: [headerRow].concat(dataRows),
        fields: 'userEnteredValue'
      }
    };
  });
  Sheets.Spreadsheets.batchUpdate({ requests: clearReqs.concat(writeReqs) }, demoBaseId);

  // Grava propriedades DEMO_* e remove metadados DEMO_A3_GOV_* antigos antes de recriar Governança
  const props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties() || {}).forEach(k => {
    if (k.indexOf('DEMO_A3_GOV_') === 0) props.deleteProperty(k);
  });
  demoGravarPropriedadesBase_(demoBaseId, sheetIdMap);
  demoLimparCachesDemo_(demoBaseId);

  // Provisiona Governança + Conciliação Delta Zero exclusivamente na Planilha Demo
  let concResult = null;
  demoExecutarEmModo_('DEMO', () => {
    if (typeof govGarantirEstruturaPlanilha_ === 'function') {
      govGarantirEstruturaPlanilha_('gestao.demo@demo.verticeooh.com.br', { pularCatalogoBox6: false });
    }
    if (typeof govCarregarConfigAtiva_ === 'function' && typeof govSincronizarPlanilhaAnalitica_ === 'function') {
      const govCfg = govCarregarConfigAtiva_(true);
      concResult = govSincronizarPlanilhaAnalitica_('TODOS', govCfg);
    }
  });

  return {
    spreadsheetId: demoBaseId,
    spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/' + demoBaseId + '/edit',
    resumo: {
      usuarios: dataset.Usuarios.length,
      projetos: dataset.Projetos.length,
      acoes: dataset.Acoes.length,
      historico: dataset.Historico.length,
      box6Quadros: dataset.Box6Quadros.length,
      financeiroModelos: dataset.FinanceiroModelos.length,
      financeiroApuracoes: dataset.FinanceiroApuracoes.length,
      solicitacoesPrazo: dataset.SolicitacoesPrazo.length,
      conciliacaoDeltaZeroOk: Boolean(concResult && concResult.ok),
      divergenciasConciliacao: concResult ? concResult.divergencias : null
    }
  };
}

/**
 * Cria a planilha sandbox (se ainda não existir) e popula todos os dados fictícios + Governança Delta Zero.
 * Por segurança, não ativa DEMO_CONCURSO_ATIVO automaticamente na 1ª instalação, permitindo validação privada antes.
 */
function instalarDemoConcurso() {
  exigirTecnico_();
  return comBloqueio_(() => {
    const props = PropertiesService.getScriptProperties();
    const prodId = String(props.getProperty('SPREADSHEET_ID') || '').trim();
    let demoBaseId = String(props.getProperty(DEMO_CONCURSO_.propSpreadsheetId) || '').trim();
    if (demoBaseId && demoBaseId === prodId) {
      falhar_('CONFIGURACAO', 'Proteção de segurança: DEMO_SPREADSHEET_ID não pode coincidir com SPREADSHEET_ID de produção.');
    }

    let criadaAgora = false;
    if (demoBaseId) {
      try {
        Sheets.Spreadsheets.get(demoBaseId, { fields: 'spreadsheetId' });
      } catch (_) {
        demoBaseId = '';
      }
    }

    if (!demoBaseId) {
      const datasetInicial = demoConstruirDatasetCompleto_();
      const specs = demoDefinirAbasBase_(datasetInicial);
      const sheetsPayload = specs.map((sp, i) => ({
        properties: {
          sheetId: i + 1,
          title: sp.title,
          hidden: Boolean(sp.hidden),
          gridProperties: {
            rowCount: Math.max(1000, sp.rows.length + 200),
            columnCount: Math.max(30, sp.cols.length + 4),
            frozenRowCount: 1
          }
        }
      }));
      const created = Sheets.Spreadsheets.create({
        properties: {
          title: DEMO_CONCURSO_.tituloPlanilha,
          locale: 'pt_BR',
          timeZone: APP_.fuso
        },
        sheets: sheetsPayload
      });
      demoBaseId = created.spreadsheetId;
      criadaAgora = true;
      if (props.getProperty(DEMO_CONCURSO_.propAtivo) == null) {
        props.setProperty(DEMO_CONCURSO_.propAtivo, 'false');
      }
    }

    const res = demoPopularPlanilhaExistente_(demoBaseId);
    const saida = Object.assign({
      ok: true,
      criadaAgora: criadaAgora,
      ativoParaDominio: props.getProperty(DEMO_CONCURSO_.propAtivo) === 'true',
      proximoPasso: props.getProperty(DEMO_CONCURSO_.propAtivo) === 'true'
        ? 'Vitrine já ativa para e-mails Vértice OOH não cadastrados.'
        : 'Valide no Preview (botão/link Preview Demo) e depois execute ativarDemoConcurso() para liberar no concurso.'
    }, res);
    console.log(JSON.stringify(saida));
    return saida;
  });
}

/**
 * Restaura a planilha sandbox existente para o estado inicial impecável (mantendo o mesmo link/compartilhamento).
 */
function resetarDemoConcurso() {
  return resposta_(() => {
    exigirTecnico_();
    return comBloqueio_(() => {
      const props = PropertiesService.getScriptProperties();
      const prodId = String(props.getProperty('SPREADSHEET_ID') || '').trim();
      const demoBaseId = String(props.getProperty(DEMO_CONCURSO_.propSpreadsheetId) || '').trim();
      if (!demoBaseId) {
        falhar_('CONFIGURACAO', 'A vitrine demo ainda não foi instalada. Execute instalarDemoConcurso() primeiro.');
      }
      if (demoBaseId === prodId) {
        falhar_('CONFIGURACAO', 'Proteção de segurança: DEMO_SPREADSHEET_ID coincide com a base de produção.');
      }
      const res = demoPopularPlanilhaExistente_(demoBaseId);
      const saida = Object.assign({ resetado: true, ativoParaDominio: props.getProperty(DEMO_CONCURSO_.propAtivo) === 'true' }, res);
      console.log(JSON.stringify(saida));
      return saida;
    });
  });
}

/**
 * Atalho 1-clique: instala (ou atualiza) a planilha sandbox e já ativa DEMO_CONCURSO_ATIVO = 'true'.
 */
function instalarEAtivarDemoConcurso() {
  exigirTecnico_();
  const inst = instalarDemoConcurso();
  const ativ = ativarDemoConcurso();
  return Object.assign({}, inst, { ativoParaDominio: ativ.ativoParaDominio });
}

/**
 * Liga a vitrine para qualquer colaborador Vértice OOH não cadastrado na base oficial Usuarios.
 */
function ativarDemoConcurso() {
  exigirTecnico_();
  const props = PropertiesService.getScriptProperties();
  const demoBaseId = String(props.getProperty(DEMO_CONCURSO_.propSpreadsheetId) || '').trim();
  const demoSheetIds = props.getProperty('DEMO_SHEET_IDS');
  if (!demoBaseId || !demoSheetIds) {
    falhar_('CONFIGURACAO', 'Execute instalarDemoConcurso() antes de ativar a vitrine.');
  }
  props.setProperty(DEMO_CONCURSO_.propAtivo, 'true');
  demoInvalidarCacheUsuariosProducao_();
  demoLimparCachesDemo_(demoBaseId);
  const out = {
    ok: true,
    ativoParaDominio: true,
    spreadsheetId: demoBaseId,
    spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/' + demoBaseId + '/edit'
  };
  console.log(JSON.stringify(out));
  return out;
}

/**
 * Kill switch imediato: bloqueia novamente e-mails não cadastrados (mantendo a planilha demo preservada).
 */
function desativarDemoConcurso() {
  exigirTecnico_();
  const props = PropertiesService.getScriptProperties();
  props.setProperty(DEMO_CONCURSO_.propAtivo, 'false');
  try { PropertiesService.getUserProperties().deleteProperty(DEMO_CONCURSO_.propPreviewUser); } catch (_) {}
  demoInvalidarCacheUsuariosProducao_();
  const out = { ok: true, ativoParaDominio: false };
  console.log(JSON.stringify(out));
  return out;
}

/**
 * Encerramento completo pós-concurso:
 * 1. Desativa imediatamente DEMO_CONCURSO_ATIVO.
 * 2. Limpa todos os dados da planilha sandbox e a renomeia para fácil exclusão no Google Drive.
 * 3. Remove todas as chaves DEMO_* das ScriptProperties e limpa os caches demo.
 */
function desativarELimparDemoConcurso() {
  exigirTecnico_();
  return comBloqueio_(() => {
    const props = PropertiesService.getScriptProperties();
    const prodId = String(props.getProperty('SPREADSHEET_ID') || '').trim();
    const demoBaseId = String(props.getProperty(DEMO_CONCURSO_.propSpreadsheetId) || '').trim();

    props.setProperty(DEMO_CONCURSO_.propAtivo, 'false');
    try { PropertiesService.getUserProperties().deleteProperty(DEMO_CONCURSO_.propPreviewUser); } catch (_) {}
    demoInvalidarCacheUsuariosProducao_();

    let planilhaLimpa = false;
    let avisoPlanilha = '';
    if (demoBaseId && demoBaseId !== prodId) {
      demoLimparCachesDemo_(demoBaseId);
      try {
        const meta = Sheets.Spreadsheets.get(demoBaseId, { fields: 'sheets(properties(sheetId))' });
        const reqs = [
          {
            updateSpreadsheetProperties: {
              properties: { title: '[DESATIVADA - PODE EXCLUIR] ' + DEMO_CONCURSO_.tituloPlanilha },
              fields: 'title'
            }
          }
        ];
        (meta.sheets || []).forEach(s => {
          if (s && s.properties && Number.isInteger(s.properties.sheetId)) {
            reqs.push({
              updateCells: {
                range: { sheetId: s.properties.sheetId },
                fields: 'userEnteredValue'
              }
            });
          }
        });
        Sheets.Spreadsheets.batchUpdate({ requests: reqs }, demoBaseId);
        planilhaLimpa = true;
      } catch (err) {
        avisoPlanilha = String(err && err.message ? err.message : err);
      }
    }

    const removidas = [];
    const todas = props.getProperties() || {};
    Object.keys(todas).forEach(k => {
      if (k.indexOf('DEMO_') === 0) {
        props.deleteProperty(k);
        removidas.push(k);
      }
    });

    const out = {
      ok: true,
      desativado: true,
      planilhaLimpa: planilhaLimpa,
      avisoPlanilha: avisoPlanilha,
      propriedadesRemovidas: removidas,
      planilhaDemoUrlParaExcluir: demoBaseId ? ('https://docs.google.com/spreadsheets/d/' + demoBaseId + '/edit') : ''
    };
    console.log(JSON.stringify(out));
    return out;
  });
}

function statusDemoConcurso() {
  exigirTecnico_();
  const props = PropertiesService.getScriptProperties();
  const demoBaseId = String(props.getProperty(DEMO_CONCURSO_.propSpreadsheetId) || '').trim();
  const userPreview = PropertiesService.getUserProperties().getProperty(DEMO_CONCURSO_.propPreviewUser) === 'true';
  const out = {
    ativoParaDominio: props.getProperty(DEMO_CONCURSO_.propAtivo) === 'true',
    previewTecnicoAtivo: userPreview,
    demoInstalado: Boolean(demoBaseId && props.getProperty('DEMO_SHEET_IDS')),
    spreadsheetId: demoBaseId,
    spreadsheetUrl: demoBaseId ? ('https://docs.google.com/spreadsheets/d/' + demoBaseId + '/edit') : ''
  };
  console.log(JSON.stringify(out));
  return out;
}

/**
 * RPC protegida para a conta técnica alternar entre Produção e Preview Demo direto pela interface.
 */
function alternarPreviewDemo(ativar) {
  return resposta_(() => {
    exigirTecnico_();
    const ligar = Boolean(ativar);
    if (ligar && !demoTemBasePronta_()) {
      falhar_('CONFIGURACAO', 'A vitrine demo ainda não foi instalada. Execute instalarDemoConcurso() no editor do Apps Script.');
    }
    const uProps = PropertiesService.getUserProperties();
    if (ligar) {
      uProps.setProperty(DEMO_CONCURSO_.propPreviewUser, 'true');
    } else {
      uProps.deleteProperty(DEMO_CONCURSO_.propPreviewUser);
    }
    return { previewDemoAtivo: ligar };
  });
}
