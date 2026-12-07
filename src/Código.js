// ===== Config.gs =====
/** Preencha somente a configuração de instalação. Nunca use e-mails fictícios em produção. */
const INSTALACAO_ = Object.freeze({
  dominiosPermitidos: ['verticeooh.com.br', 'verticeooh.com'],
  emailTecnico: 'arquitetura.dados@verticeooh.com.br',
  gestores: [
    { email: 'fernanda.castro@verticeooh.com.br', nome: 'Fernanda Castro' },
    { email: 'eduardo.lima@verticeooh.com.br', nome: 'Eduardo Lima' },
    { email: 'patricia.nogueira@verticeooh.com.br', nome: 'Patrícia Nogueira' }
  ]
});

const APP_ = Object.freeze({
  nome: 'Vértice OOH | Acompanhamento A3',
  versao: '0.5.6',
  fuso: 'America/Sao_Paulo',
  esquema: '2',
  projetoPiloto: 'A3-01',
  statusAcao: ['A confirmar', 'Não iniciada', 'Em andamento', 'Pausada', 'Concluída', 'Descartada'],
  situacoesProjeto: ['A confirmar', 'Não iniciado', 'Em andamento', 'Concluído', 'Suspenso']
});

const COLUNAS_ = Object.freeze({
  Usuarios: ['email', 'nome', 'perfil', 'ativo'],
  Projetos: ['projeto_id', 'nome', 'lider_email', 'lider_nome', 'data_inicio', 'situacao_ciclo', 'versao', 'atualizado_em', 'atualizado_por', 'numero', 'fonte_codigo', 'fonte_url', 'observacao_importacao'],
  Acessos: ['email', 'projeto_id', 'permissao', 'ativo'],
  Acoes: ['acao_id', 'projeto_id', 'codigo_original', 'titulo', 'causa_potencial', 'descricao', 'responsaveis_texto', 'prazo_original_texto', 'prazo_original_valor', 'precisao_prazo_original', 'prazo_atual_valor', 'precisao_prazo_atual', 'status', 'percentual', 'evidencia_url', 'atualizado_em', 'atualizado_por', 'versao', 'status_original_texto', 'observacao_importacao', 'fonte_url', 'ativo'],
  Historico: ['evento_id', 'projeto_id', 'acao_id', 'autor_email', 'autor_nome', 'data_hora', 'tipo', 'valores_antes', 'valores_depois', 'comentario'],
  Config: ['chave', 'valor']
});

const ACESSOS_ADICIONAIS_ = Object.freeze([
  { email: 'camila.peixoto@verticeooh.com.br', nome: 'Camila Peixoto', perfil: 'LIDER', projeto_id: 'A3-01', permissao: 'LEITURA', ativo: true }
]);

function ctxPropKey_(chave) {
  return (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) ? ('DEMO_' + chave) : chave;
}

function ctxGetProp_(chave) {
  return PropertiesService.getScriptProperties().getProperty(ctxPropKey_(chave));
}

function ctxSetProp_(chave, valor) {
  return PropertiesService.getScriptProperties().setProperty(ctxPropKey_(chave), valor);
}

function ctxSetProps_(obj) {
  const out = {};
  Object.keys(obj || {}).forEach(k => { out[ctxPropKey_(k)] = obj[k]; });
  return PropertiesService.getScriptProperties().setProperties(out);
}

function ctxDeleteProp_(chave) {
  return PropertiesService.getScriptProperties().deleteProperty(ctxPropKey_(chave));
}

function configuracao_() {
  const p = PropertiesService.getScriptProperties();
  let dominios;
  try { dominios = JSON.parse(p.getProperty('ALLOWED_DOMAINS') || '[]'); } catch (_) { dominios = []; }
  const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
  const id = emDemo ? p.getProperty('DEMO_SPREADSHEET_ID') : p.getProperty('SPREADSHEET_ID');
  if (!id || p.getProperty('SCHEMA_VERSION') !== APP_.esquema || !Array.isArray(dominios) || !dominios.length) {
    falhar_('CONFIGURACAO', 'O aplicativo ainda precisa ser configurado pela equipe técnica.');
  }
  return { id: id, dominios: dominios, tecnico: p.getProperty('INSTALLER_EMAIL') || '', demo: emDemo };
}

function falhar_(codigo, mensagem) {
  const erro = new Error(mensagem);
  erro.codigoA3 = codigo;
  throw erro;
}

function sanitizarLogErro_(texto) {
  return String(texto == null ? '' : texto)
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 2000);
}

let CACHE_TABELAS_EXEC_ = Object.create(null);
let CACHE_CONCLUSOES_EXEC_ = null;
let METRICAS_LEITURA_EXEC_ = { batchGets: 0, rangesLidos: 0, linhasLidas: 0, cacheHits: 0 };

function invalidarCacheTabelas_() {
  CACHE_TABELAS_EXEC_ = Object.create(null);
  CACHE_CONCLUSOES_EXEC_ = null;
  if (typeof prazosInvalidarCache_ === 'function') prazosInvalidarCache_();
}

function resetarMetricasLeituraExec_() {
  METRICAS_LEITURA_EXEC_ = { batchGets: 0, rangesLidos: 0, linhasLidas: 0, cacheHits: 0 };
}

function metricasLeituraExec_() {
  return Object.assign({}, METRICAS_LEITURA_EXEC_);
}

function clonarLinhasTabela_(linhas) {
  return (linhas || []).map(r => Object.assign({}, r));
}

function resposta_(operacao) {
  const entrouDemo = typeof demoEntrarExecucao_ === 'function';
  if (entrouDemo) demoEntrarExecucao_();
  invalidarCacheTabelas_();
  resetarMetricasLeituraExec_();
  try {
    return { ok: true, data: operacao() };
  }
  catch (erro) {
    if (erro && erro.codigoA3) {
      return {
        ok: false,
        error: {
          code: erro.codigoA3,
          message: erro.message
        }
      };
    }
    const erroId = (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.getUuid === 'function')
      ? String(Utilities.getUuid())
      : ('err-' + Date.now());
    const nome = (erro && erro.name) ? erro.name : 'Error';
    const msg = sanitizarLogErro_((erro && erro.message) ? erro.message : String(erro));
    const stack = (erro && erro.stack) ? '\nStack: ' + sanitizarLogErro_(erro.stack) : '';
    console.error('Falha interna A3 [' + erroId + '] ' + nome + ': ' + msg + stack);
    return {
      ok: false,
      error: {
        code: 'INTERNO',
        erroId: erroId,
        message: 'Não foi possível concluir a operação. Tente recarregar ou contate a equipe técnica (protocolo: ' + erroId + ').'
      }
    };
  } finally {
    invalidarCacheTabelas_();
    if (entrouDemo && typeof demoSairExecucao_ === 'function') demoSairExecucao_();
  }
}

function emailNormalizado_(valor) {
  if (typeof valor !== 'string') falhar_('DADOS_INVALIDOS', 'E-mail inválido.');
  const email = valor.trim().toLowerCase();
  if (!/^[^\s@]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(email)) falhar_('DADOS_INVALIDOS', 'E-mail inválido.');
  return email;
}

function ativo_(valor) { return valor === true || String(valor).trim().toUpperCase() === 'TRUE'; }
function agora_() { return new Date().toISOString(); }
function hoje_() { return Utilities.formatDate(new Date(), APP_.fuso, 'yyyy-MM-dd'); }
function idValido_(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) falhar_('DADOS_INVALIDOS', 'Identificador inválido.');
  return id;
}
function texto_(valor, limite, obrigatorio) {
  if (typeof valor !== 'string') falhar_('DADOS_INVALIDOS', 'Texto inválido.');
  const texto = valor.trim();
  if ((obrigatorio && !texto) || texto.length > limite || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(texto)) {
    falhar_('DADOS_INVALIDOS', 'Verifique os campos e os limites de texto.');
  }
  return texto;
}


// ===== Storage.gs =====
/** Sheets API: stringValue grava texto literalmente, sem executar fórmulas. */
function celula_(valor) {
  if (typeof valor === 'number') return { userEnteredValue: { numberValue: valor } };
  if (typeof valor === 'boolean') return { userEnteredValue: { boolValue: valor } };
  return { userEnteredValue: { stringValue: valor == null ? '' : String(valor) } };
}

function linha_(colunas, registro) { return { values: colunas.map(c => celula_(registro[c])) }; }

function lerTabelas_(nomes) {
  const cfg = configuracao_();
  const faltantes = nomes.filter(nome => !Object.prototype.hasOwnProperty.call(CACHE_TABELAS_EXEC_, nome));
  if (faltantes.length) {
    const resposta = Sheets.Spreadsheets.Values.batchGet(cfg.id, {
      ranges: faltantes.map(nome => "'" + nome + "'!A:AZ"),
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING'
    });
    METRICAS_LEITURA_EXEC_.batchGets++;
    METRICAS_LEITURA_EXEC_.rangesLidos += faltantes.length;
    faltantes.forEach((nome, indice) => {
      const linhas = (resposta.valueRanges[indice] || {}).values || [];
      METRICAS_LEITURA_EXEC_.linhasLidas += linhas.length;
      const esperado = COLUNAS_[nome];
      if (!linhas.length || linhas[0].length !== esperado.length || esperado.some((c, i) => linhas[0][i] !== c)) {
        falhar_('BASE_INVALIDA', 'A estrutura da base foi alterada. Contate a equipe técnica.');
      }
      CACHE_TABELAS_EXEC_[nome] = linhas.slice(1).map((valores, i) => {
        const obj = { _linha: i + 1 };
        esperado.forEach((coluna, j) => { obj[coluna] = valores[j] == null ? '' : valores[j]; });
        if (nome === 'Projetos') {
          if (!obj.situacao_ciclo || obj.situacao_ciclo === 'A confirmar') {
            obj.situacao_ciclo = 'Em andamento';
          }
          const num = Number(obj.numero) || (obj.projeto_id === 'CAPEX-001' ? 12 : Number(String(obj.projeto_id || '').replace(/^A3-/i, '')) || 0);
          if (num > 0) {
            const numStr = String(num).padStart(2, '0');
            obj.fonte_codigo = 'A3 - ' + numStr;
            let tituloLimpo = String(obj.nome || '').replace(/^A3\s*(?:[-—]\s*)?\d+\s*[-—:]\s*/i, '').trim();
            if (obj.projeto_id === 'A3-09' && !/-\s*APQP\b/i.test(tituloLimpo)) {
              tituloLimpo = tituloLimpo.replace(/\s*\(Geral\)\.?\s*$/i, ' - APQP (Geral).');
            }
            obj.nome = 'A3 - ' + numStr + ' — ' + tituloLimpo;
          }
        }
        return obj;
      }).filter(r => esperado.some(c => r[c] !== ''));
      const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
      if (nome === 'Usuarios' && !emDemo) {
        ACESSOS_ADICIONAIS_.forEach(ad => {
          const existente = CACHE_TABELAS_EXEC_.Usuarios.find(u => String(u.email).trim().toLowerCase() === ad.email);
          if (!existente) {
            CACHE_TABELAS_EXEC_.Usuarios.push({ _linha: CACHE_TABELAS_EXEC_.Usuarios.length + 1, email: ad.email, nome: ad.nome, perfil: ad.perfil, ativo: true });
          } else {
            existente.ativo = true;
            if (!existente.perfil) existente.perfil = ad.perfil;
            if (!existente.nome) existente.nome = ad.nome;
          }
        });
      }
      if (nome === 'Acessos' && !emDemo) {
        ACESSOS_ADICIONAIS_.forEach(ad => {
          const existente = CACHE_TABELAS_EXEC_.Acessos.find(a => String(a.email).trim().toLowerCase() === ad.email && a.projeto_id === ad.projeto_id);
          if (!existente) {
            CACHE_TABELAS_EXEC_.Acessos.push({ _linha: CACHE_TABELAS_EXEC_.Acessos.length + 1, email: ad.email, projeto_id: ad.projeto_id, permissao: ad.permissao, ativo: true });
          } else {
            existente.ativo = true;
            existente.permissao = ad.permissao;
          }
        });
      }
    });
  }
  const tabelas = {};
  nomes.forEach(nome => {
    if (!faltantes.includes(nome)) METRICAS_LEITURA_EXEC_.cacheHits++;
    tabelas[nome] = clonarLinhasTabela_(CACHE_TABELAS_EXEC_[nome]);
  });
  return tabelas;
}

function garantirAcessosAdicionaisPlanilha_(forcar) {
  const props = PropertiesService.getScriptProperties();
  if (!forcar && props.getProperty('ACESSO_MARIA_MORI_A3_01_24_V2') === 'true' && props.getProperty('SITUACAO_TODOS_EM_ANDAMENTO_V1') === 'true') {
    return { sincronizado: true, jaAplicado: true };
  }
  return comBloqueio_(() => {
    const cfg = configuracao_();
    let ids = {};
    try { ids = JSON.parse(props.getProperty('SHEET_IDS') || '{}'); } catch (_) { ids = {}; }
    if (!Number.isInteger(ids.Usuarios) || !Number.isInteger(ids.Acessos) || !Number.isInteger(ids.Projetos)) {
      const meta = Sheets.Spreadsheets.get(cfg.id, { fields: 'sheets.properties' });
      (meta.sheets || []).forEach(s => {
        if (s && s.properties && COLUNAS_[s.properties.title]) {
          ids[s.properties.title] = s.properties.sheetId;
        }
      });
    }
    if (!Number.isInteger(ids.Usuarios) || !Number.isInteger(ids.Acessos) || !Number.isInteger(ids.Projetos)) {
      falhar_('CONFIGURACAO', 'Mapeamento das abas Usuarios/Acessos/Projetos indisponível.');
    }
    const raw = Sheets.Spreadsheets.Values.batchGet(cfg.id, {
      ranges: ["'Usuarios'!A:D", "'Acessos'!A:D", "'Projetos'!A:M"],
      valueRenderOption: 'UNFORMATTED_VALUE'
    });
    const rowsUsuarios = ((raw.valueRanges && raw.valueRanges[0]) || {}).values || [];
    const rowsAcessos = ((raw.valueRanges && raw.valueRanges[1]) || {}).values || [];
    const rowsProjetos = ((raw.valueRanges && raw.valueRanges[2]) || {}).values || [];
    const requests = [];
    const aplicados = [];
    const usuariosProcessados = new Set();

    ACESSOS_ADICIONAIS_.forEach(ad => {
      if (!usuariosProcessados.has(ad.email)) {
        usuariosProcessados.add(ad.email);
        let idxU = -1;
        for (let i = 1; i < rowsUsuarios.length; i++) {
          if (String((rowsUsuarios[i] || [])[0] || '').trim().toLowerCase() === ad.email) {
            idxU = i;
            break;
          }
        }
        if (idxU < 0) {
          requests.push({
            appendCells: {
              sheetId: ids.Usuarios,
              rows: [linha_(COLUNAS_.Usuarios, { email: ad.email, nome: ad.nome, perfil: ad.perfil, ativo: true })],
              fields: 'userEnteredValue'
            }
          });
          aplicados.push({ aba: 'Usuarios', acao: 'inserido', email: ad.email });
        } else {
          const atualU = rowsUsuarios[idxU] || [];
          if (!ativo_(atualU[3]) || !atualU[2]) {
            requests.push({
              updateCells: {
                start: { sheetId: ids.Usuarios, rowIndex: idxU, columnIndex: 0 },
                rows: [linha_(COLUNAS_.Usuarios, { email: ad.email, nome: atualU[1] || ad.nome, perfil: atualU[2] || ad.perfil, ativo: true })],
                fields: 'userEnteredValue'
              }
            });
            aplicados.push({ aba: 'Usuarios', acao: 'atualizado', email: ad.email });
          }
        }
      }

      let idxA = -1;
      for (let j = 1; j < rowsAcessos.length; j++) {
        const r = rowsAcessos[j] || [];
        if (String(r[0] || '').trim().toLowerCase() === ad.email && String(r[1] || '').trim() === ad.projeto_id) {
          idxA = j;
          break;
        }
      }
      if (idxA < 0) {
        requests.push({
          appendCells: {
            sheetId: ids.Acessos,
            rows: [linha_(COLUNAS_.Acessos, { email: ad.email, projeto_id: ad.projeto_id, permissao: ad.permissao, ativo: true })],
            fields: 'userEnteredValue'
          }
        });
        aplicados.push({ aba: 'Acessos', acao: 'inserido', email: ad.email, projeto_id: ad.projeto_id, permissao: ad.permissao });
      } else {
        const atualA = rowsAcessos[idxA] || [];
        if (!ativo_(atualA[3]) || String(atualA[2] || '') !== ad.permissao) {
          requests.push({
            updateCells: {
              start: { sheetId: ids.Acessos, rowIndex: idxA, columnIndex: 0 },
              rows: [linha_(COLUNAS_.Acessos, { email: ad.email, projeto_id: ad.projeto_id, permissao: ad.permissao, ativo: true })],
              fields: 'userEnteredValue'
            }
          });
          aplicados.push({ aba: 'Acessos', acao: 'atualizado', email: ad.email, projeto_id: ad.projeto_id, permissao: ad.permissao });
        }
      }
    });

    if (forcar || props.getProperty('SITUACAO_TODOS_EM_ANDAMENTO_V1') !== 'true') {
      for (let k = 1; k < rowsProjetos.length; k++) {
        const rowP = rowsProjetos[k] || [];
        const projId = String(rowP[0] || '').trim();
        const sitAtual = String(rowP[5] || '').trim();
        if (projId && sitAtual !== 'Em andamento') {
          requests.push({
            updateCells: {
              start: { sheetId: ids.Projetos, rowIndex: k, columnIndex: 5 },
              rows: [{ values: [celula_('Em andamento')] }],
              fields: 'userEnteredValue'
            }
          });
          aplicados.push({ aba: 'Projetos', acao: 'situacao_atualizada', projeto_id: projId, situacao_ciclo: 'Em andamento' });
        }
      }
    }

    if (requests.length) {
      Sheets.Spreadsheets.batchUpdate({ requests: requests }, cfg.id);
      invalidarCacheTabelas_();
      if (typeof demoInvalidarCacheUsuariosProducao_ === 'function') demoInvalidarCacheUsuariosProducao_();
    }
    props.setProperties({
      ACESSO_MARIA_MORI_A3_01_24_V2: 'true',
      SITUACAO_TODOS_EM_ANDAMENTO_V1: 'true'
    });
    return { sincronizado: true, alteracoesPlanilha: aplicados };
  });
}

function removerProjetoTreinoLegado_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('TREINO_AULA_V1_REMOVIDO') === 'true') {
    return { removido: false, jaAplicado: true };
  }
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    return { removido: false, motivo: 'modo_demo' };
  }
  return comBloqueio_(() => {
    if (props.getProperty('TREINO_AULA_V1_REMOVIDO') === 'true') {
      return { removido: false, jaAplicado: true };
    }
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
      return { removido: false, motivo: 'modo_demo' };
    }
    let cfg;
    try {
      cfg = configuracao_();
    } catch (_) {
      return { removido: false, motivo: 'nao_configurado' };
    }
    let ids = {};
    try { ids = JSON.parse(props.getProperty('SHEET_IDS') || '{}'); } catch (_) { ids = {}; }
    if (!Number.isInteger(ids.Projetos) || !Number.isInteger(ids.Acessos) || !Number.isInteger(ids.Acoes)) {
      const meta = Sheets.Spreadsheets.get(cfg.id, { fields: 'sheets.properties' });
      (meta.sheets || []).forEach(s => {
        if (s && s.properties && COLUNAS_[s.properties.title]) {
          ids[s.properties.title] = s.properties.sheetId;
        }
      });
    }

    const alvos = [];
    if (Number.isInteger(ids.Projetos)) alvos.push({ title: 'Projetos', sheetId: ids.Projetos, colIdx: 0, range: "'Projetos'!A:A" });
    if (Number.isInteger(ids.Acessos)) alvos.push({ title: 'Acessos', sheetId: ids.Acessos, colIdx: 1, range: "'Acessos'!A:B" });
    if (Number.isInteger(ids.Acoes)) alvos.push({ title: 'Acoes', sheetId: ids.Acoes, colIdx: 1, range: "'Acoes'!A:B" });

    if (props.getProperty('B6_SCHEMA_VERSION') === '1') {
      let b6Ids = {};
      try { b6Ids = JSON.parse(props.getProperty('B6_SHEET_IDS') || '{}'); } catch (_) { b6Ids = {}; }
      if (Number.isInteger(b6Ids.Box6Quadros)) alvos.push({ title: 'Box6Quadros', sheetId: b6Ids.Box6Quadros, colIdx: 0, range: "'Box6Quadros'!A:A" });
      if (Number.isInteger(b6Ids.Box6Historico)) alvos.push({ title: 'Box6Historico', sheetId: b6Ids.Box6Historico, colIdx: 1, range: "'Box6Historico'!A:B" });
    }

    if (typeof prazosObterSheetIdSeExistir_ === 'function') {
      try {
        const pSheetId = prazosObterSheetIdSeExistir_(cfg.id);
        if (Number.isInteger(pSheetId)) {
          alvos.push({ title: 'SolicitacoesPrazo', sheetId: pSheetId, colIdx: 1, range: "'SolicitacoesPrazo'!A:B" });
        }
      } catch (_) {}
    }

    const requests = [];
    const removidosPorAba = {};
    if (alvos.length) {
      const raw = Sheets.Spreadsheets.Values.batchGet(cfg.id, {
        ranges: alvos.map(a => a.range),
        valueRenderOption: 'UNFORMATTED_VALUE'
      });
      const valueRanges = (raw && raw.valueRanges) || [];
      alvos.forEach((alvo, idx) => {
        const rows = (valueRanges[idx] && valueRanges[idx].values) || [];
        let count = 0;
        for (let r = rows.length - 1; r >= 1; r--) {
          const val = String((rows[r] || [])[alvo.colIdx] || '').trim().toUpperCase();
          if (val === 'TREINO-01') {
            requests.push({
              deleteDimension: {
                range: {
                  sheetId: alvo.sheetId,
                  dimension: 'ROWS',
                  startIndex: r,
                  endIndex: r + 1
                }
              }
            });
            count++;
          }
        }
        if (count > 0) removidosPorAba[alvo.title] = count;
      });
    }

    if (requests.length) {
      Sheets.Spreadsheets.batchUpdate({ requests: requests }, cfg.id);
      invalidarCacheTabelas_();
    }
    props.deleteProperty('TREINO_AULA_V1_CRIADO');
    props.setProperty('TREINO_AULA_V1_REMOVIDO', 'true');
    return { removido: true, linhasRemovidas: requests.length, porAba: removidosPorAba };
  });
}

function unico_(registros, campo, valor) {
  const encontrados = registros.filter(r => String(r[campo]) === valor);
  if (encontrados.length > 1) falhar_('BASE_INVALIDA', 'A base contém identificadores duplicados. Contate a equipe técnica.');
  return encontrados[0] || null;
}

function gravarComHistorico_(aba, antes, depois, evento) {
  const cfg = configuracao_();
  const ids = JSON.parse(ctxGetProp_('SHEET_IDS') || '{}');
  if (!Number.isInteger(ids[aba]) || !Number.isInteger(ids.Historico)) falhar_('CONFIGURACAO', 'Mapeamento da base indisponível.');
  // As duas alterações pertencem a um único batchUpdate, validado e aplicado atomicamente pela API.
  Sheets.Spreadsheets.batchUpdate({ requests: [
    { updateCells: { start: { sheetId: ids[aba], rowIndex: antes._linha, columnIndex: 0 },
      rows: [linha_(COLUNAS_[aba], depois)], fields: 'userEnteredValue' } },
    { appendCells: { sheetId: ids.Historico, rows: [linha_(COLUNAS_.Historico, evento)], fields: 'userEnteredValue' } }
  ]}, cfg.id);
  invalidarCacheTabelas_();
}

function comBloqueio_(operacao) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) falhar_('OCUPADO', 'Outra atualização está em andamento. Aguarde e tente novamente.');
  invalidarCacheTabelas_();
  try { return operacao(); } finally { invalidarCacheTabelas_(); lock.releaseLock(); }
}

function conferirVersao_(registro, esperada) {
  if (!Number.isInteger(esperada) || esperada < 1) falhar_('DADOS_INVALIDOS', 'Versão de registro inválida.');
  if (Number(registro.versao) !== esperada) falhar_('CONFLITO', 'Este registro foi atualizado por outra pessoa. Recarregue antes de salvar.');
}


// ===== Auth.gs =====
/** Identidade sempre obtida no servidor; não existe impersonação ou modo demo na produção. */
function autenticar_(usuarios) {
  const cfg = configuracao_();
  const informado = Session.getActiveUser().getEmail();
  if (!informado) falhar_('IDENTIDADE_INDISPONIVEL', 'O Google não informou sua identidade. A equipe técnica precisa validar a configuração de acesso.');
  const email = emailNormalizado_(informado);
  const dominio = email.split('@')[1];
  if (cfg.dominios.indexOf(dominio) < 0) falhar_('ACESSO_NEGADO', 'Acesso permitido apenas às contas corporativas autorizadas.');
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    const uDemo = typeof demoUsuarioVirtual_ === 'function' ? demoUsuarioVirtual_() : null;
    if (uDemo) return uDemo;
  }
  const encontrados = usuarios.filter(u => String(u.email).trim().toLowerCase() === email);
  if (encontrados.length !== 1 || !ativo_(encontrados[0].ativo)) falhar_('ACESSO_NEGADO', 'Sua conta não está autorizada. Contate a equipe de melhoria contínua.');
  const u = encontrados[0];
  if (['GESTAO', 'LIDER'].indexOf(u.perfil) < 0) falhar_('ACESSO_NEGADO', 'Perfil de acesso inválido. Contate a equipe técnica.');
  return { email: email, nome: String(u.nome), perfil: u.perfil };
}

function permissao_(usuario, projetoId, acessos) {
  if (usuario.perfil === 'GESTAO') return 'EDICAO';
  const registros = acessos.filter(a => String(a.email).trim().toLowerCase() === usuario.email && a.projeto_id === projetoId && ativo_(a.ativo));
  if (registros.length > 1) falhar_('BASE_INVALIDA', 'Há vínculos duplicados na base. Contate a equipe técnica.');
  const valor = registros.length ? registros[0].permissao : '';
  return ['LEITURA', 'EDICAO'].indexOf(valor) >= 0 ? valor : '';
}

function autorizarProjeto_(usuario, projetoId, tabelas, escrita) {
  const p = unico_(tabelas.Projetos, 'projeto_id', projetoId);
  const permissao = permissao_(usuario, projetoId, tabelas.Acessos);
  // Mensagem uniforme para projeto inexistente ou não autorizado.
  if (!p || !permissao || (escrita && permissao !== 'EDICAO')) falhar_('ACESSO_NEGADO', 'Você não tem permissão para esta operação.');
  return { projeto: p, permissao: permissao };
}

function usuarioTemInstanciaHabilitada_(usuario, projetos, acessos) {
  if (!usuario) return false;
  if (usuario.perfil === 'GESTAO') return true;
  if (usuario.perfil !== 'LIDER') return false;
  return (projetos || []).filter(p => Boolean(permissao_(usuario, p.projeto_id, acessos || []))).length > 0;
}


// ===== Rules.gs =====
function statusNormalizado_(status) {
  if (status === '' || status == null || status === 'Não iniciado') return 'Não iniciada';
  if (status === 'Pausado') return 'Pausada';
  if (APP_.statusAcao.indexOf(status) < 0) falhar_('BASE_INVALIDA', 'Há um status inválido na base. Contate a equipe técnica.');
  return status;
}

function validarStatusPercentual_(status, percentual) {
  if (percentual == null && ['A confirmar', 'Em andamento', 'Pausada', 'Descartada'].indexOf(status) >= 0) return;
  if (APP_.statusAcao.indexOf(status) < 0 || !Number.isInteger(percentual) || percentual < 0 || percentual > 100 ||
      (status === 'Não iniciada' && percentual !== 0) ||
      (status === 'Em andamento' && (percentual < 1 || percentual > 99)) ||
      (status === 'Concluída' && percentual !== 100)) {
    falhar_('DADOS_INVALIDOS', 'Use 0% para não iniciada, 1–99% para em andamento e 100% para concluída.');
  }
}

function validarPrazo_(precisao, valor) {
  if (precisao === 'TEXTO' && typeof valor === 'string' && valor.length <= 200) return;
  if (precisao === 'MES' && typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor)) return;
  if (precisao === 'DIA' && typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(valor)) {
    const d = new Date(valor + 'T12:00:00Z');
    if (!isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor) return;
  }
  falhar_('DADOS_INVALIDOS', 'Prazo inválido. Informe uma data real ou um mês/ano.');
}

function evidenciaValida_(valor) {
  const url = texto_(valor, 2048, false);
  if (url && (!/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::443)?(?:[/?#][^\s]*)?$/i.test(url) || /[<>"'\\\s]/.test(url))) {
    falhar_('DADOS_INVALIDOS', 'A evidência precisa ser um link HTTPS válido, sem credenciais.');
  }
  return url ? url.replace(/^(https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?):443(?=[/?#]|$)/i, '$1') : url;
}

function semCamposExtras_(obj, permitidos) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(k => permitidos.indexOf(k) < 0)) {
    falhar_('DADOS_INVALIDOS', 'A atualização contém campos não permitidos.');
  }
}

function prazoLimite_(precisao, valor) {
  const texto = String(valor || '').trim();
  if (precisao === 'DIA' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(texto)) return texto;
  if (precisao === 'MES' && /^\d{4}-(0[1-9]|1[0-2])$/.test(texto)) {
    const p = texto.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1], 0)).toISOString().slice(0, 10);
  }
  return null;
}

function acaoAtrasada_(acao, hoje) {
  if (!acao || ['Concluída', 'Descartada', 'Pausada'].indexOf(acao.status) >= 0) return false;
  const limite = prazoLimite_(acao.precisao_prazo_atual, acao.prazo_atual_valor);
  return !!limite && limite < String(hoje || hoje_());
}

function acaoPublica_(registro, hoje) {
  const a = {};
  COLUNAS_.Acoes.forEach(c => { a[c] = registro[c]; });
  a.status = statusNormalizado_(registro.status);
  a.percentual = registro.percentual === '' || registro.percentual == null ? (a.status === 'Não iniciada' ? 0 : null) : Number(registro.percentual);
  a.versao = Number(registro.versao);
  validarStatusPercentual_(a.status, a.percentual);
  if (!Number.isInteger(a.versao) || a.versao < 1) falhar_('BASE_INVALIDA', 'Há uma versão inválida na base.');
  validarPrazo_(a.precisao_prazo_original, a.prazo_original_valor);
  validarPrazo_(a.precisao_prazo_atual, a.prazo_atual_valor);
  // Mesmo registros inseridos manualmente na base nunca geram links executáveis no navegador.
  a.evidencia_url = evidenciaValida_(String(a.evidencia_url || ''));
  a.prazo_limite = prazoLimite_(a.precisao_prazo_atual, a.prazo_atual_valor);
  a.atrasada = acaoAtrasada_(a, hoje);
  a.data_conclusao = null;
  if (a.status === 'Concluída') {
    if (!CACHE_CONCLUSOES_EXEC_) CACHE_CONCLUSOES_EXEC_ = gerDatasConclusao_(lerTabelas_(['Historico']).Historico, hoje);
    const conclusao = CACHE_CONCLUSOES_EXEC_[gerChaveAcaoPrazo_(a.projeto_id, a.acao_id)];
    if (conclusao && !conclusao.inconsistente && conclusao.status === a.status && conclusao.versao === a.versao) a.data_conclusao = conclusao.data;
  }
  return a;
}

function acoesPublicasComIsolamento_(registros, hoje) {
  const validas = [];
  const invalidas = [];
  const vistos = Object.create(null);
  (registros || []).forEach(r => {
    const aid = String(r && r.acao_id != null ? r.acao_id : '');
    if (aid && vistos[aid]) {
      invalidas.push({
        acao_id: aid,
        codigo_original: String((r && r.codigo_original) || ''),
        titulo: String((r && r.titulo) || 'Ação duplicada'),
        erro: 'Identificador de ação duplicado na base.'
      });
      return;
    }
    if (aid) vistos[aid] = true;
    try {
      validas.push(acaoPublica_(r, hoje));
    } catch (erro) {
      invalidas.push({
        acao_id: aid,
        codigo_original: String((r && r.codigo_original) || ''),
        titulo: String((r && r.titulo) || 'Ação com dados inválidos'),
        erro: (erro && erro.message) ? String(erro.message) : 'Dados inválidos na base.'
      });
    }
  });
  return { validas: validas, invalidas: invalidas };
}

function indicadores_(acoes, invalidasCount) {
  const ativas = acoes.filter(a => a.status !== 'Descartada');
  const mensuradas = ativas.filter(a => a.status !== 'A confirmar' && a.percentual !== '' && a.percentual != null && Number.isFinite(Number(a.percentual)));
  const somaPercentuais = mensuradas.reduce((s, a) => s + Number(a.percentual), 0);
  const invalidas = Number(invalidasCount || 0);
  return {
    cadastradas: acoes.length,
    aConfirmar: ativas.filter(a => a.status === 'A confirmar').length,
    mensuradas: mensuradas.length,
    somaPercentuais: somaPercentuais,
    semPercentual: ativas.filter(a => a.percentual == null).length,
    ativas: ativas.length,
    descartadas: acoes.length - ativas.length,
    concluidas: ativas.filter(a => a.status === 'Concluída').length,
    emAndamento: ativas.filter(a => a.status === 'Em andamento').length,
    pausadas: ativas.filter(a => a.status === 'Pausada').length,
    naoIniciadas: ativas.filter(a => a.status === 'Não iniciada').length,
    atrasadas: ativas.filter(a => a.atrasada).length,
    atrasadasDia: ativas.filter(a => a.atrasada && a.precisao_prazo_atual === 'DIA').length,
    atrasadasMes: ativas.filter(a => a.atrasada && a.precisao_prazo_atual === 'MES').length,
    avancoMedio: ativas.length ? Math.floor(((somaPercentuais / ativas.length) * 10) + 0.5 + 1e-12) / 10 : null,
    invalidas: invalidas,
    totaisIncompletos: invalidas > 0
  };
}

function projetoPublico_(p, permissao, acoes, usuario, invalidas) {
  const dto = {};
  COLUNAS_.Projetos.forEach(c => { dto[c] = p[c]; });
  dto.versao = Number(p.versao);
  dto.permissao = permissao;
  const listaInvalidas = Array.isArray(invalidas) ? invalidas : [];
  dto.indicadores = indicadores_(acoes, listaInvalidas.length);
  dto.acoesInvalidas = listaInvalidas;
  dto.inconsistencia = listaInvalidas.length > 0;
  dto.erroValidacao = dto.inconsistencia ? (listaInvalidas.length + ' ação(ões) com dados inválidos excluída(s) dos totais.') : '';
  const edicao = permissao === 'EDICAO';
  const concluido = p.situacao_ciclo === 'Concluído';
  dto.capacidades = {
    podeAlterarEstrutura: edicao && !concluido,
    podeAlterarExecucao: edicao && !concluido,
    podeComentarEvidenciar: edicao,
    podeAlterarSituacao: Boolean(usuario && usuario.perfil === 'GESTAO')
  };
  return dto;
}

function resumoAcao_(a) {
  return Object.assign({ status: a.status, percentual: a.percentual, evidencia_url: a.evidencia_url,
    prazo_atual_valor: a.prazo_atual_valor, precisao_prazo_atual: a.precisao_prazo_atual, ativo: a.ativo, titulo: a.titulo, responsaveis_texto: a.responsaveis_texto, versao: a.versao },
    Object.prototype.hasOwnProperty.call(a, 'data_conclusao') ? { data_conclusao: a.data_conclusao || null } : {});
}

function acaoAtiva_(a) { return a.ativo === '' || a.ativo == null || ativo_(a.ativo); }


// ===== Data.gs =====
/** Catálogo extraído dos arquivos fornecidos. E-mails presumidos não concedem acesso. */
const CATALOGO_ = [
  {
    "numero": 1,
    "nome": "A3 - 01 — Automação de Triagem e Despacho de Chamados em Campo",
    "lider_nome": "Marina Duarte",
    "projeto_id": "A3-01",
    "lider_email": "marina.duarte@verticeooh.com.br",
    "fonte_codigo": "A3 - 01",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-01/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-01/view"
    ],
    "observacao": "Projeto demonstrativo (perfil saudável · alta efetividade).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Mapear gargalos de abertura e triagem de chamados corretivos N1",
        "descricao": "Consolidar logs de 90 dias do Service Desk e separar atrasos de diagnóstico remoto versus despacho em campo.",
        "responsaveis_texto": "Marina Duarte · Time NOC",
        "prazo_original_texto": "15/06/2026",
        "prazo_original_valor": "2026-06-15",
        "precisao_prazo_original": "DIA",
        "status": "Concluída",
        "percentual": 100,
        "status_original_texto": "Concluída",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-01/view"
      },
      {
        "codigo_original": "A2",
        "titulo": "Implantar roteamento automático por cluster geográfico na Zona Sul SP",
        "descricao": "Configurar regras de proximidade no despachador de ordens de serviço para reduzir deslocamento ocioso.",
        "responsaveis_texto": "Lucas Andrade · Operações Campo",
        "prazo_original_texto": "10/11/2026",
        "prazo_original_valor": "2026-11-10",
        "precisao_prazo_original": "DIA",
        "status": "Em andamento",
        "percentual": 78,
        "status_original_texto": "Em andamento",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-01/view"
      },
      {
        "codigo_original": "A3",
        "titulo": "Padronizar kit de peças de reposição rápida nos veículos de plantão",
        "descricao": "Definir lista mínima de fontes, players e controladoras LED por van com reposição semanal automatizada.",
        "responsaveis_texto": "Marina Duarte · Suprimentos",
        "prazo_original_texto": "20/11/2026",
        "prazo_original_valor": "2026-11-20",
        "precisao_prazo_original": "DIA",
        "status": "Em andamento",
        "percentual": 65,
        "status_original_texto": "Em andamento",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-01/view"
      }
    ]
  },
  {
    "numero": 2,
    "nome": "A3 - 02 — Eficiência Energética e Telemetria Preditiva de Painéis Digitais",
    "lider_nome": "Rafael Nogueira",
    "projeto_id": "A3-02",
    "lider_email": "rafael.nogueira@verticeooh.com.br",
    "fonte_codigo": "A3 - 02",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-02/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-02/view"
    ],
    "observacao": "Projeto demonstrativo (perfil saudável · apuração financeira ativa).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Instalar sensores de telemetria de consumo nos painéis LED prioritários",
        "descricao": "Instrumentar 120 faces digitais com leitura contínua de corrente e temperatura interna.",
        "responsaveis_texto": "Rafael Nogueira · Engenharia",
        "prazo_original_texto": "20/07/2026",
        "prazo_original_valor": "2026-07-20",
        "precisao_prazo_original": "DIA",
        "status": "Concluída",
        "percentual": 100,
        "status_original_texto": "Concluída",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-02/view"
      },
      {
        "codigo_original": "A2",
        "titulo": "Ajustar curva noturna de luminosidade por estação e faixa horária",
        "descricao": "Automatizar dimerização adaptativa após 23h mantendo padrão visual de legibilidade.",
        "responsaveis_texto": "Engenharia OOH · NOC",
        "prazo_original_texto": "20/11/2026",
        "prazo_original_valor": "2026-11-20",
        "precisao_prazo_original": "DIA",
        "status": "Em andamento",
        "percentual": 82,
        "status_original_texto": "Em andamento",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-02/view"
      }
    ]
  },
  {
    "numero": 3,
    "nome": "A3 - 03 — Padronização do Fluxo de Suprimentos e Giro de Estoque Técnico",
    "lider_nome": "Camila Peixoto",
    "projeto_id": "A3-03",
    "lider_email": "camila.peixoto@verticeooh.com.br",
    "fonte_codigo": "A3 - 03",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-03/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-03/view"
    ],
    "observacao": "Projeto demonstrativo (atenção · alta execução com KPI em conversão).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Consolidar curva ABC de componentes críticos de reposição",
        "descricao": "Classificar itens por impacto em SLA de parada e lead time de compra.",
        "responsaveis_texto": "Camila Peixoto · Suprimentos",
        "prazo_original_texto": "30/08/2026",
        "prazo_original_valor": "2026-08-30",
        "precisao_prazo_original": "DIA",
        "status": "Concluída",
        "percentual": 100,
        "status_original_texto": "Concluída",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-03/view"
      },
      {
        "codigo_original": "A2",
        "titulo": "Implantar gatilho automático de reposição para itens classe A",
        "descricao": "Integrar saldo mínimo de almoxarifado à fila de requisição padronizada.",
        "responsaveis_texto": "Compras · Almoxarifado",
        "prazo_original_texto": "dez/26",
        "prazo_original_valor": "2026-12",
        "precisao_prazo_original": "MES",
        "status": "Em andamento",
        "percentual": 70,
        "status_original_texto": "Em andamento",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-03/view"
      }
    ]
  },
  {
    "numero": 4,
    "nome": "A3 - 04 — Redução de Retrabalho em Instalações e Checklist Digital de Qualidade",
    "lider_nome": "Bruno Alencar",
    "projeto_id": "A3-04",
    "lider_email": "bruno.alencar@verticeooh.com.br",
    "fonte_codigo": "A3 - 04",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-04/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-04/view"
    ],
    "observacao": "Projeto demonstrativo (saudável · medidas preditivas consolidadas).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Implantar checklist fotográfico obrigatório no encerramento de instalações",
        "descricao": "Validar nivelamento, aterramento e sinal antes da liberação comercial da face.",
        "responsaveis_texto": "Bruno Alencar · Campo",
        "prazo_original_texto": "15/09/2026",
        "prazo_original_valor": "2026-09-15",
        "precisao_prazo_original": "DIA",
        "status": "Concluída",
        "percentual": 100,
        "status_original_texto": "Concluída",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-04/view"
      },
      {
        "codigo_original": "A2",
        "titulo": "Integrar telemetria de frota terceirizada ao despachador RJ/MG",
        "descricao": "Acompanhar janela de chegada e tempo em campo das equipes parceiras.",
        "responsaveis_texto": "Bruno Alencar · Logística",
        "prazo_original_texto": "30/11/2026",
        "prazo_original_valor": "2026-11-30",
        "precisao_prazo_original": "DIA",
        "status": "Em andamento",
        "percentual": 55,
        "status_original_texto": "Em andamento",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-04/view"
      }
    ]
  },
  {
    "numero": 5,
    "nome": "A3 - 05 — Roteirização Inteligente de Manutenção Preventiva em Regionais",
    "lider_nome": "Letícia Farias",
    "projeto_id": "A3-05",
    "lider_email": "leticia.farias@verticeooh.com.br",
    "fonte_codigo": "A3 - 05",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-05/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-05/view"
    ],
    "observacao": "Projeto demonstrativo (atenção · ajuste de cobertura regional).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Mapear densidade de ativos por microrregião e janela de acesso",
        "descricao": "Agrupar pontos de mobiliário urbano por proximidade e restrição de tráfego.",
        "responsaveis_texto": "Letícia Farias · Planejamento",
        "prazo_original_texto": "10/10/2026",
        "prazo_original_valor": "2026-10-10",
        "precisao_prazo_original": "DIA",
        "status": "Concluída",
        "percentual": 100,
        "status_original_texto": "Concluída",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-05/view"
      },
      {
        "codigo_original": "A2",
        "titulo": "Validar inventário mínimo de placas por regional",
        "descricao": "Ajustar estoque avançado nas bases regionais Sul e Centro-Oeste.",
        "responsaveis_texto": "Letícia Farias · Regionais",
        "prazo_original_texto": "15/11/2026",
        "prazo_original_valor": "2026-11-15",
        "precisao_prazo_original": "DIA",
        "status": "Em andamento",
        "percentual": 60,
        "status_original_texto": "Em andamento",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-05/view"
      }
    ]
  },
  {
    "numero": 6,
    "nome": "A3 - 06 — Redução do Lead Time de Licenciamento e Implantação de Novos Pontos",
    "lider_nome": "Thiago Vasconcelos",
    "projeto_id": "A3-06",
    "lider_email": "thiago.vasconcelos@verticeooh.com.br",
    "fonte_codigo": "A3 - 06",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-06/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-06/view"
    ],
    "observacao": "Projeto demonstrativo (crítico · aging elevado em revisão).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Padronizar dossiê documental pré-protocolo para concessões municipais",
        "descricao": "Eliminar devoluções por pendência de planta ou ART no protocolo inicial.",
        "responsaveis_texto": "Thiago Vasconcelos · Expansão",
        "prazo_original_texto": "20/10/2026",
        "prazo_original_valor": "2026-10-20",
        "precisao_prazo_original": "DIA",
        "status": "Pausada",
        "percentual": 40,
        "status_original_texto": "Pausada",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-06/view"
      }
    ]
  },
  {
    "numero": 7,
    "nome": "A3 - 07 — Digitalização do Onboarding Técnico e Auditoria de SLA de Parceiros",
    "lider_nome": "Beatriz Lacerda",
    "projeto_id": "A3-07",
    "lider_email": "beatriz.lacerda@verticeooh.com.br",
    "fonte_codigo": "A3 - 07",
    "fonte_url": "https://drive.google.com/file/d/demo-a3-07/view",
    "fontes": [
      "https://drive.google.com/file/d/demo-a3-07/view"
    ],
    "observacao": "Projeto demonstrativo (crítico · etapa inicial de implantação).",
    "acoes": [
      {
        "codigo_original": "A1",
        "titulo": "Estruturar trilha digital de certificação para novas equipes parceiras",
        "descricao": "Digitalizar módulos de segurança elétrica, qualidade visual e uso do app de campo.",
        "responsaveis_texto": "Beatriz Lacerda · Treinamento",
        "prazo_original_texto": "jan/27",
        "prazo_original_valor": "2027-01",
        "precisao_prazo_original": "MES",
        "status": "Não iniciada",
        "percentual": 10,
        "status_original_texto": "Não iniciada",
        "observacao_importacao": "",
        "fonte_url": "https://drive.google.com/file/d/demo-a3-07/view"
      }
    ]
  }
];


// ===== Setup.gs =====
/** Entrada protegida; pode instalar do zero ou atualizar a base existente. */
function instalarMVP() { return atualizarMVP(); }

function atualizarMVP() {
  exigirTecnico_();
  const executar = () => comBloqueio_(() => sincronizarCatalogo_());
  return typeof demoExecutarEmModo_ === 'function' ? demoExecutarEmModo_('PROD', executar) : executar();
}

function exigirTecnico_() {
  const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  if (!email || email !== String(INSTALACAO_.emailTecnico || '').trim().toLowerCase()) {
    falhar_('ACESSO_NEGADO', 'Execute com a conta corporativa definida em emailTecnico.');
  }
}

function validarInstalacao_() {
  const dominios = INSTALACAO_.dominiosPermitidos;
  if (!Array.isArray(dominios) || !dominios.length || dominios.some(d => typeof d !== 'string' || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(d))) {
    falhar_('CONFIGURACAO', 'Preencha o domínio corporativo confirmado em letras minúsculas.');
  }
  exigirTecnico_();
  const permitido = e => dominios.indexOf(e.split('@')[1]) >= 0;
  const pessoa = p => ({ email: emailNormalizado_(p.email), nome: texto_(p.nome, 120, true) });
  const tecnico = emailNormalizado_(INSTALACAO_.emailTecnico);
  if (!permitido(tecnico)) falhar_('CONFIGURACAO', 'A conta técnica deve pertencer ao domínio corporativo.');
  if (!Array.isArray(INSTALACAO_.gestores) || INSTALACAO_.gestores.length < 1 || INSTALACAO_.gestores.length > 4) falhar_('CONFIGURACAO', 'Cadastre de um a quatro gestores.');
  const gestores = INSTALACAO_.gestores.map(pessoa);
  if (new Set(gestores.map(g => g.email)).size !== gestores.length || gestores.some(g => !permitido(g.email))) falhar_('CONFIGURACAO', 'Gestores devem ter e-mails distintos nos domínios permitidos.');
  const ids = new Set();
  CATALOGO_.forEach(p => {
    idValido_(p.projeto_id); texto_(p.lider_nome, 120, true); texto_(p.nome, 1500, true);
    if (ids.has(p.projeto_id)) falhar_('CONFIGURACAO', 'Há projetos duplicados no catálogo.');
    ids.add(p.projeto_id);
    if (p.lider_email && !permitido(emailNormalizado_(p.lider_email))) falhar_('CONFIGURACAO', 'E-mail do líder fora dos domínios permitidos.');
    const codigos = new Set();
    p.acoes.forEach(a => {
      if (codigos.has(a.codigo_original)) falhar_('CONFIGURACAO', 'Ações duplicadas no catálogo.');
      codigos.add(a.codigo_original);
      validarPrazo_(a.precisao_prazo_original, a.prazo_original_valor);
      validarStatusPercentual_(a.status, a.percentual);
    });
  });
  return { dominios, tecnico, gestores };
}

function sincronizarCatalogo_() {
  const cfg = validarInstalacao_();
  const props = PropertiesService.getScriptProperties();
  const existente = props.getProperty('SPREADSHEET_ID');
  const instante = agora_();
  let id = existente, meta, dados = {}, requests = [], ids = {};
  if (existente) {
    if (props.getProperty('INSTALLER_EMAIL') !== cfg.tecnico) falhar_('CONFIGURACAO', 'A base existente pertence a outra conta técnica.');
    const schema = props.getProperty('SCHEMA_VERSION');
    if (['1', APP_.esquema].indexOf(schema) < 0) falhar_('BASE_INVALIDA', 'Versão de base não suportada.');
    meta = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties' });
    const nomes = Object.keys(COLUNAS_);
    const raw = Sheets.Spreadsheets.Values.batchGet(id, { ranges: nomes.map(n => "'" + n + "'!A:AZ"), valueRenderOption: 'UNFORMATTED_VALUE' });
    nomes.forEach((nome, i) => {
      const sheet = meta.sheets.find(s => s.properties.title === nome);
      const values = (raw.valueRanges[i] || {}).values || [];
      const headers = values[0] || [], esperado = COLUNAS_[nome];
      const oldLength = schema === '1' ? ({ Projetos: 9, Acoes: 18 }[nome] || esperado.length) : esperado.length;
      // Uma migração interrompida após batch pode já conter os cabeçalhos novos.
      if (!sheet || ![oldLength, esperado.length].includes(headers.length) || headers.some((h, j) => h !== esperado[j])) falhar_('BASE_INVALIDA', 'Cabeçalho inesperado: ' + nome + '. Nenhum dado foi alterado.');
      ids[nome] = sheet.properties.sheetId;
      dados[nome] = values.slice(1).map((row, j) => {
        const r = { _linha: j + 1 };
        esperado.forEach((c, k) => r[c] = row[k] == null ? '' : row[k]);
        return r;
      }).filter(r => esperado.some(c => r[c] !== ''));
      if (headers.length !== esperado.length) {
        if (sheet.properties.gridProperties.columnCount < esperado.length) requests.push({ updateSheetProperties: { properties: { sheetId: ids[nome], gridProperties: { columnCount: esperado.length } }, fields: 'gridProperties.columnCount' } });
        requests.push({ updateCells: { start: { sheetId: ids[nome], rowIndex: 0, columnIndex: 0 }, rows: [linha_(esperado, Object.fromEntries(esperado.map(c => [c, c])))], fields: 'userEnteredValue' } });
      }
    });
  } else {
    Object.keys(COLUNAS_).forEach((n, i) => { ids[n] = i + 1; dados[n] = []; });
  }
  const novos = {}, alterados = new Set();
  const key = { Usuarios: r => String(r.email).trim().toLowerCase(), Projetos: r => r.projeto_id, Acoes: r => r.acao_id, Acessos: r => String(r.email).trim().toLowerCase() + '|' + r.projeto_id };
  Object.keys(key).forEach(n => {
    const set = new Set(); dados[n].forEach(r => { const k = key[n](r); if (set.has(k)) falhar_('BASE_INVALIDA', 'Identificador duplicado em ' + n + '. Nenhum dado alterado.'); set.add(k); });
  });
  function upsert(nome, record) {
    const found = dados[nome].find(r => key[nome](r) === key[nome](record));
    if (!found) {
      dados[nome].push(record);
      if (!novos[nome]) novos[nome] = [];
      novos[nome].push(record);
      return true;
    }
    if (Object.keys(record).every(k => JSON.stringify(found[k]) === JSON.stringify(record[k]))) return false;
    Object.assign(found, record); alterados.add(found); return true;
  }
  cfg.gestores.forEach(g => upsert('Usuarios', { email: g.email, nome: g.nome, perfil: 'GESTAO', ativo: true }));
  const autorizados = new Set(cfg.gestores.map(g => g.email).concat(CATALOGO_.map(p => p.lider_email).filter(Boolean)).concat(ACESSOS_ADICIONAIS_.map(a => a.email)));
  CATALOGO_.forEach(p => {
    if (p.lider_email && !cfg.gestores.some(g => g.email === p.lider_email)) upsert('Usuarios', { email: p.lider_email, nome: p.lider_nome, perfil: 'LIDER', ativo: true });
  });
  ACESSOS_ADICIONAIS_.forEach(ad => {
    if (!cfg.gestores.some(g => g.email === ad.email)) upsert('Usuarios', { email: ad.email, nome: ad.nome, perfil: ad.perfil, ativo: true });
  });
  // Garante consistência de associação de permissões de acesso.
  const velhoCapex = dados.Projetos.find(p => p.projeto_id === 'CAPEX-001');
  if (velhoCapex && velhoCapex.lider_email && !autorizados.has(velhoCapex.lider_email)) {
    const velhoUsuario = dados.Usuarios.find(u => u.email === velhoCapex.lider_email);
    if (velhoUsuario) upsert('Usuarios', Object.assign({}, velhoUsuario, { ativo: false }));
  }
  let totalNovas = 0, totalProjetos = 0;
  CATALOGO_.forEach(p => {
    const old = dados.Projetos.find(r => r.projeto_id === p.projeto_id);
    const emailPlanilha = old && old.lider_email ? String(old.lider_email).trim().toLowerCase() : '';
    const emailCatalogo = p.lider_email ? String(p.lider_email).trim().toLowerCase() : '';
    const emailEfetivo = emailPlanilha || emailCatalogo;
    const attrs = { projeto_id: p.projeto_id, nome: p.nome, lider_email: emailEfetivo, lider_nome: (old && old.lider_nome) || p.lider_nome, numero: p.numero,
      fonte_codigo: p.fonte_codigo, fonte_url: p.fonte_url, observacao_importacao: p.observacao || '' };
    let changed = false;
    if (!old) { upsert('Projetos', Object.assign(attrs, { data_inicio: '', situacao_ciclo: 'Em andamento', versao: 1, atualizado_em: instante, atualizado_por: cfg.tecnico })); totalProjetos++; changed = true; }
    else if (Object.keys(attrs).some(k => JSON.stringify(old[k]) !== JSON.stringify(attrs[k]))) { upsert('Projetos', Object.assign(attrs, { versao: Number(old.versao) + 1, atualizado_em: instante, atualizado_por: cfg.tecnico })); changed = true; }
    // Preserva acessos existentes na planilha quando o e-mail vier do controle de acesso.
    const adicionaisProjeto = ACESSOS_ADICIONAIS_.filter(ad => ad.projeto_id === p.projeto_id);
    const emailsAdicionaisSet = new Set(adicionaisProjeto.map(ad => ad.email));
    if (emailEfetivo) {
      dados.Acessos.filter(a => a.projeto_id === p.projeto_id && String(a.email).trim().toLowerCase() !== emailEfetivo && !emailsAdicionaisSet.has(String(a.email).trim().toLowerCase()) && ativo_(a.ativo)).forEach(a => { upsert('Acessos', Object.assign({}, a, { ativo: false })); changed = true; });
      changed = upsert('Acessos', { email: emailEfetivo, projeto_id: p.projeto_id, permissao: 'EDICAO', ativo: true }) || changed;
    }
    adicionaisProjeto.forEach(ad => {
      changed = upsert('Acessos', { email: ad.email, projeto_id: ad.projeto_id, permissao: ad.permissao, ativo: true }) || changed;
    });
    let added = 0;
    p.acoes.forEach(a => {
      const aid = p.projeto_id + '-' + a.codigo_original;
      const oldAction = dados.Acoes.find(r => r.acao_id === aid);
      if (oldAction) {
        // Preserva inclusive status, percentual, evidência, prazos e remoções existentes.
        const enriched = {};
        ['status_original_texto', 'observacao_importacao', 'fonte_url'].forEach(k => { if (!oldAction[k]) enriched[k] = a[k]; });
        if (oldAction.ativo === '') enriched.ativo = true;
        if (Object.keys(enriched).length) changed = upsert('Acoes', Object.assign({ acao_id: aid }, enriched)) || changed;
        return;
      }
      upsert('Acoes', Object.assign({}, a, { acao_id: aid, projeto_id: p.projeto_id, causa_potencial: '',
        prazo_atual_valor: a.prazo_original_valor, precisao_prazo_atual: a.precisao_prazo_original,
        evidencia_url: '', versao: 1, ativo: true, atualizado_em: instante, atualizado_por: cfg.tecnico })); added++;
    });
    totalNovas += added;
    if (changed || added) dados.Historico.push({ evento_id: Utilities.getUuid(), projeto_id: p.projeto_id, acao_id: '', autor_email: cfg.tecnico, autor_nome: (cfg.gestores.find(g => g.email === cfg.tecnico) || {}).nome || 'Instalação técnica', data_hora: instante,
      tipo: 'CATALOGO_IMPORTADO', valores_antes: '{}', valores_depois: JSON.stringify({ novas_acoes: added, lider_email: p.lider_email }), comentario: 'Importação do catálogo; registros e remoções anteriores preservados. Líder e acessos sincronizados com a relação fornecida.' });
  });
  if (!existente) {
    const sheets = Object.keys(COLUNAS_).map(nome => ({ properties: { sheetId: ids[nome], title: nome, gridProperties: { rowCount: 1000, columnCount: 30, frozenRowCount: 1 } },
      data: [{ rowData: [linha_(COLUNAS_[nome], Object.fromEntries(COLUNAS_[nome].map(c => [c, c])))].concat(dados[nome].map(r => linha_(COLUNAS_[nome], r))) }] }));
    const result = Sheets.Spreadsheets.create({ properties: { title: 'A3 Vértice OOH — Portfólio', locale: 'pt_BR', timeZone: APP_.fuso }, sheets });
    id = result.spreadsheetId;
  } else {
    Object.keys(COLUNAS_).forEach(n => {
      dados[n].filter(r => alterados.has(r)).forEach(r => requests.push({ updateCells: { start: { sheetId: ids[n], rowIndex: r._linha, columnIndex: 0 }, rows: [linha_(COLUNAS_[n], r)], fields: 'userEnteredValue' } }));
      const append = n === 'Historico' ? dados[n].filter(r => !r._linha) : (novos[n] || []);
      if (append.length) requests.push({ appendCells: { sheetId: ids[n], rows: append.map(r => linha_(COLUNAS_[n], r)), fields: 'userEnteredValue' } });
    });
    if (requests.length) {
      const backup = SpreadsheetApp.openById(id).copy('Backup A3 antes da atualização ' + instante);
      props.setProperties({ LAST_BACKUP_ID: backup.getId() });
      console.log('Backup criado: ' + backup.getUrl());
      Sheets.Spreadsheets.batchUpdate({ requests }, id);
    }
  }
  props.setProperties({ SPREADSHEET_ID: id, INSTALLER_EMAIL: cfg.tecnico, ALLOWED_DOMAINS: JSON.stringify(cfg.dominios), SHEET_IDS: JSON.stringify(ids), SCHEMA_VERSION: APP_.esquema });
  if (typeof demoInvalidarCacheUsuariosProducao_ === 'function') demoInvalidarCacheUsuariosProducao_();
  const resumo = { planilhaUrl: 'https://docs.google.com/spreadsheets/d/' + id, novosProjetos: totalProjetos, novasAcoes: totalNovas,
    lideresPendentes: CATALOGO_.filter(p => !p.lider_email).map(p => p.lider_nome), jaInstalado: !!existente };
  console.log(JSON.stringify(resumo));
  return resumo;
}


// ===== Actions.gs =====
function acaoPayloadHash_(projetoId, canonico) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify({
    projeto_id: String(projetoId || ''),
    titulo: String(canonico.titulo || ''),
    descricao: String(canonico.descricao || ''),
    responsaveis_texto: String(canonico.responsaveis_texto || ''),
    precisao_prazo: String(canonico.precisao_prazo || ''),
    prazo_valor: String(canonico.prazo_valor || ''),
    comentario: String(canonico.comentario || '')
  }), Utilities.Charset.UTF_8).map(b => (b + 256) % 256).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Inclusão com chave de repetição para evitar duplicação após falha de conexão. */
function adicionarAcao(projetoId, payload) {
  return resposta_(() => {
    idValido_(projetoId);
    semCamposExtras_(payload, ['titulo', 'descricao', 'responsaveis_texto', 'prazo', 'comentario', 'chave']);
    const chave = idValido_(payload.chave);
    semCamposExtras_(payload.prazo, ['precisao', 'valor']);
    validarPrazo_(payload.prazo.precisao, payload.prazo.valor);
    const titulo = texto_(payload.titulo, 1500, true);
    const descricao = texto_(payload.descricao, 4000, false);
    const responsaveisTexto = texto_(payload.responsaveis_texto, 1000, true);
    const comentario = texto_(payload.comentario, 2000, true);
    const prazoPrecisao = payload.prazo.precisao;
    const prazoValor = payload.prazo.valor;
    const payloadHash = acaoPayloadHash_(projetoId, {
      titulo,
      descricao,
      responsaveis_texto: responsaveisTexto,
      precisao_prazo: prazoPrecisao,
      prazo_valor: prazoValor,
      comentario
    });
    return comBloqueio_(() => {
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const u = autenticar_(t.Usuarios), p = autorizarProjeto_(u, projetoId, t, true).projeto;
      if (p.situacao_ciclo === 'Concluído') falhar_('DADOS_INVALIDOS', 'A gestão precisa reabrir o projeto antes de adicionar ações.');
      const id = projetoId + '-N-' + chave;
      idValido_(id);
      const existente = unico_(t.Acoes, 'acao_id', id);
      if (existente) {
        if (existente.atualizado_por !== u.email || !acaoAtiva_(existente)) falhar_('CONFLITO', 'A chave de inclusão já foi utilizada.');
        const camposIguais = existente.projeto_id === projetoId &&
          String(existente.titulo || '') === titulo &&
          String(existente.descricao || '') === descricao &&
          String(existente.responsaveis_texto || '') === responsaveisTexto &&
          String(existente.precisao_prazo_original || '') === String(prazoPrecisao || '') &&
          String(existente.prazo_original_valor || '') === String(prazoValor || '');
        if (!camposIguais) falhar_('CONFLITO', 'A chave de inclusão já foi utilizada com dados diferentes.');
        const hist = lerTabelas_(['Historico']).Historico;
        const evCriacao = hist.find(ev => ev.acao_id === id && ev.tipo === 'ACAO_ADICIONADA');
        if (evCriacao) {
          let dep = {};
          try { dep = JSON.parse(evCriacao.valores_depois || '{}'); } catch (err) {}
          if (dep.payload_hash && dep.payload_hash !== payloadHash) {
            falhar_('CONFLITO', 'A chave de inclusão já foi utilizada com dados diferentes.');
          }
          if (String(evCriacao.comentario || '') !== comentario) {
            falhar_('CONFLITO', 'A chave de inclusão já foi utilizada com dados diferentes.');
          }
        }
        return { acao: acaoPublica_(existente, hoje_()), eventoId: evCriacao ? evCriacao.evento_id : '', repetida: true, payloadHash, detail: detalheProjetoMemoria_(t, u, p, projetoId) };
      }
      const agora = agora_();
      const a = { acao_id: id, projeto_id: projetoId, codigo_original: 'N' + (t.Acoes.filter(a => a.projeto_id === projetoId && String(a.codigo_original).startsWith('N')).length + 1),
        titulo, descricao, causa_potencial: '', responsaveis_texto: responsaveisTexto,
        prazo_original_texto: prazoValor || 'A definir', prazo_original_valor: prazoValor, precisao_prazo_original: prazoPrecisao,
        prazo_atual_valor: prazoValor, precisao_prazo_atual: prazoPrecisao, status: 'Não iniciada', percentual: 0, evidencia_url: '',
        atualizado_em: agora, atualizado_por: u.email, versao: 1, status_original_texto: 'Não iniciada', observacao_importacao: '', fonte_url: '', ativo: true };
      const e = { evento_id: Utilities.getUuid(), projeto_id: projetoId, acao_id: id, autor_email: u.email, autor_nome: u.nome, data_hora: agora,
        tipo: 'ACAO_ADICIONADA', valores_antes: '{}', valores_depois: JSON.stringify(Object.assign({}, a, { payload_hash: payloadHash })), comentario };
      const cfg = configuracao_(), ids = JSON.parse(ctxGetProp_('SHEET_IDS'));
      Sheets.Spreadsheets.batchUpdate({ requests: [
        { appendCells: { sheetId: ids.Acoes, rows: [linha_(COLUNAS_.Acoes, a)], fields: 'userEnteredValue' } },
        { appendCells: { sheetId: ids.Historico, rows: [linha_(COLUNAS_.Historico, e)], fields: 'userEnteredValue' } }
      ] }, cfg.id);
      invalidarCacheTabelas_();
      t.Acoes.push(a);
      const detalheOut = detalheProjetoMemoria_(t, u, p, projetoId);
      if (typeof govSincronizarAposMutacaoOperacional_ === 'function') govSincronizarAposMutacaoOperacional_();
      return { acao: acaoPublica_(a, hoje_()), eventoId: e.evento_id, repetida: false, payloadHash, detail: detalheOut };
    });
  });
}

function detalheProjetoMemoria_(t, usuario, projetoObj, projetoId) {
  const hoje = hoje_();
  const permissao = permissao_(usuario, projetoId, t.Acessos);
  const lote = acoesPublicasComIsolamento_(t.Acoes.filter(a => a.projeto_id === projetoId && acaoAtiva_(a)), hoje);
  if (typeof prazosAnexarEmAcoes_ === 'function') prazosAnexarEmAcoes_(lote.validas);
  return {
    projeto: projetoPublico_(projetoObj, permissao, lote.validas, usuario, lote.invalidas),
    acoes: lote.validas,
    acoesInvalidas: lote.invalidas,
    totaisIncompletos: lote.invalidas.length > 0,
    hoje: hoje
  };
}

/** Remoção reversível: sai do plano e dos indicadores, mantendo conteúdo e histórico. */
function removerAcao(acaoId, comentario, versaoEsperada) {
  return alterarVisibilidadeAcao_(acaoId, comentario, versaoEsperada, false);
}

function restaurarAcao(acaoId, comentario, versaoEsperada) {
  return alterarVisibilidadeAcao_(acaoId, comentario, versaoEsperada, true);
}

function alterarVisibilidadeAcao_(acaoId, comentario, versaoEsperada, ativa) {
  return resposta_(() => {
    idValido_(acaoId);
    const motivo = texto_(comentario, 2000, true);
    return comBloqueio_(() => {
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const u = autenticar_(t.Usuarios), a = unico_(t.Acoes, 'acao_id', acaoId);
      if (!a) falhar_('ACESSO_NEGADO', 'Você não tem permissão para esta operação.');
      const p = autorizarProjeto_(u, a.projeto_id, t, true).projeto;
      conferirVersao_(a, versaoEsperada);
      if (p.situacao_ciclo === 'Concluído') falhar_('DADOS_INVALIDOS', 'A gestão precisa reabrir o projeto antes de remover ou restaurar ações.');
      if (acaoAtiva_(a) === ativa) falhar_('CONFLITO', 'A ação já está nesse estado. Recarregue o plano.');
      const depois = Object.assign({}, a, { ativo: ativa, versao: Number(a.versao) + 1, atualizado_em: agora_(), atualizado_por: u.email });
      const e = { evento_id: Utilities.getUuid(), projeto_id: a.projeto_id, acao_id: acaoId, autor_email: u.email, autor_nome: u.nome, data_hora: depois.atualizado_em,
        tipo: ativa ? 'ACAO_RESTAURADA' : 'ACAO_REMOVIDA', valores_antes: JSON.stringify(resumoAcao_(a)), valores_depois: JSON.stringify(resumoAcao_(depois)), comentario: motivo };
      gravarComHistorico_('Acoes', a, depois, e);
      Object.assign(a, depois);
      const detalheOut = detalheProjetoMemoria_(t, u, p, a.projeto_id);
      if (typeof govSincronizarAposMutacaoOperacional_ === 'function') govSincronizarAposMutacaoOperacional_();
      return { versao: depois.versao, eventoId: e.evento_id, detail: detalheOut };
    });
  });
}

function getAcoesRemovidas(projetoId) {
  return resposta_(() => {
    idValido_(projetoId);
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
    const u = autenticar_(t.Usuarios);
    autorizarProjeto_(u, projetoId, t, true);
    return { acoes: t.Acoes.filter(a => a.projeto_id === projetoId && !acaoAtiva_(a)).map(a => acaoPublica_(a, hoje_())) };
  });
}


// ===== App.gs =====
function doGet(e) {
  if (typeof demoResetarContextoExec_ === 'function') demoResetarContextoExec_();
  try {
    if (e && e.parameter && e.parameter.acao) {
      const acao = String(e.parameter.acao || '').trim();
      if (acao === 'prazo' && typeof prazosRenderizarPaginaEmail_ === 'function') {
        if (typeof demoResolverContextoExec_ === 'function') demoResolverContextoExec_();
        return prazosRenderizarPaginaEmail_(e);
      }
      if (acao === 'preview_demo_on' || acao === 'preview_demo_off') {
        try {
          exigirTecnico_();
          const ligar = acao === 'preview_demo_on';
          if (ligar && typeof demoTemBasePronta_ === 'function' && !demoTemBasePronta_()) {
            falhar_('CONFIGURACAO', 'Vitrine demo ainda não instalada. Execute instalarDemoConcurso() primeiro.');
          }
          const uProps = PropertiesService.getUserProperties();
          if (ligar) uProps.setProperty('DEMO_CONCURSO_PREVIEW', 'true');
          else uProps.deleteProperty('DEMO_CONCURSO_PREVIEW');
          // Prossegue renderizando a própria aplicação já no modo solicitado
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({
            ok: false,
            acao: acao,
            erro: String(err && err.message ? err.message : err)
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'resetar_demo' && typeof resetarDemoConcurso === 'function') {
        try {
          const res = resetarDemoConcurso();
          return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({
            ok: false,
            acao: acao,
            erro: String(err && err.message ? err.message : err)
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'status_demo' && typeof statusDemoConcurso === 'function') {
        try {
          const res = statusDemoConcurso();
          return ContentService.createTextOutput(JSON.stringify({ ok: true, acao: acao, status: res })).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({ ok: false, acao: acao, erro: String(err && err.message ? err.message : err) })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'instalar_demo' && typeof instalarDemoConcurso === 'function') {
        try {
          const res = instalarDemoConcurso();
          return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({ ok: false, acao: acao, erro: String(err && err.message ? err.message : err) })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'instalar_e_ativar_demo' && typeof instalarEAtivarDemoConcurso === 'function') {
        try {
          const res = instalarEAtivarDemoConcurso();
          return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({ ok: false, acao: acao, erro: String(err && err.message ? err.message : err) })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'ativar_demo' && typeof ativarDemoConcurso === 'function') {
        try {
          const res = ativarDemoConcurso();
          return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({ ok: false, acao: acao, erro: String(err && err.message ? err.message : err) })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'desativar_demo' && typeof desativarDemoConcurso === 'function') {
        try {
          const res = desativarDemoConcurso();
          return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({ ok: false, acao: acao, erro: String(err && err.message ? err.message : err) })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'disparar_teste_vencimento') {
        try {
          exigirTecnico_();
          const forcar = String(e.parameter.forcar || 'true') !== 'false';
          const resTeste = alertasVencimentoA3EnviarTesteGestores(forcar);
          return ContentService.createTextOutput(JSON.stringify({
            ok: true,
            acao: acao,
            resultadoTeste: resTeste,
            quotaRestante: MailApp.getRemainingDailyQuota(),
            executadoEm: new Date().toISOString()
          })).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({
            ok: false,
            acao: acao,
            erro: String(err && err.message ? err.message : err),
            stack: String(err && err.stack ? err.stack : '')
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'diagnostico_alertas') {
        try {
          exigirTecnico_();
          const triggers = ScriptApp.getProjectTriggers().map(t => ({
            id: t.getUniqueId(),
            handler: t.getHandlerFunction(),
            source: String(t.getTriggerSource())
          }));
          const store = PropertiesService.getScriptProperties();
          const props = Object.fromEntries(['A3_ALERTAS_V1','A3_ALERTAS_VENCIMENTO_TESTE_GESTORES_V1','A3_ALERTAS_VENCIMENTO_ULTIMA_DATA','A3_VENCIMENTO_V2'].map(k => [k,store.getProperty(k)]));
          return ContentService.createTextOutput(JSON.stringify({
            ok: true,
            acao: acao,
            quotaRestante: MailApp.getRemainingDailyQuota(),
            triggers: triggers,
            propriedadesAlertas: props,
            lideres: typeof alertasVencimentoListarLideresDeterminados === 'function'
              ? alertasVencimentoListarLideresDeterminados()
              : []
          })).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({
            ok: false,
            acao: acao,
            erro: String(err && err.message ? err.message : err),
            stack: String(err && err.stack ? err.stack : '')
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      if (acao === 'sincronizar_acessos') {
        try {
          exigirTecnico_();
          const res = garantirAcessosAdicionaisPlanilha_(true);
          return ContentService.createTextOutput(JSON.stringify({
            ok: true,
            acao: acao,
            resultado: res,
            executadoEm: new Date().toISOString()
          })).setMimeType(ContentService.MimeType.JSON);
        } catch (err) {
          return ContentService.createTextOutput(JSON.stringify({
            ok: false,
            acao: acao,
            erro: String(err && err.message ? err.message : err),
            stack: String(err && err.stack ? err.stack : '')
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
    }
    if (typeof demoResolverContextoExec_ === 'function') demoResolverContextoExec_();
    const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
    if (!emDemo) {
      try {
        garantirAcessosAdicionaisPlanilha_(false);
      } catch (_) {}
      try {
        removerProjetoTreinoLegado_();
      } catch (_) {}
    }
    const tpl = HtmlService.createTemplateFromFile('Index');
    tpl.modoDemo = emDemo;
    tpl.chatbotHabilitado = typeof chatbotUsuarioHabilitadoDoGet_ === 'function'
      ? chatbotUsuarioHabilitadoDoGet_()
      : false;
    return tpl
      .evaluate()
      .setTitle(emDemo ? (APP_.nome + ' · Demonstração') : APP_.nome)
      .setFaviconUrl(
        'https://verticeooh.com.br/icons/favicon.png'
      )
      .addMetaTag(
        'viewport',
        'width=device-width, initial-scale=1'
      );
  } finally {
    invalidarCacheTabelas_();
    if (typeof demoResetarContextoExec_ === 'function') demoResetarContextoExec_();
  }
}

function include_(nome) { return HtmlService.createHtmlOutputFromFile(nome).getContent(); }
function includeBox6Client_(modoDemo) {
  const html = HtmlService.createHtmlOutputFromFile('Box6Client').getContent();
  if (!modoDemo) return html;
  // Blindagem HTML (View Source): remove regras iniciais de KPIs reais da Vértice OOH no modo demonstração.
  return html.replace(/const B6_FAROL_INITIAL_RULES_\s*=\s*\[[\s\S]*?\];/, 'const B6_FAROL_INITIAL_RULES_ = [];');
}
function scriptMotorGovernanca_() { return '<script>(' + __criarMotorGovernancaA3__.toString() + ')(window);</script>'; }

function getBootstrap() {
  return resposta_(() => {
    const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
    if (!emDemo) {
      try {
        garantirAcessosAdicionaisPlanilha_(false);
      } catch (_) {}
      try {
        removerProjetoTreinoLegado_();
      } catch (_) {}
    }
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
    const usuario = autenticar_(t.Usuarios);
    if (!emDemo && !ctxGetProp_('PRAZOS_PERM_SHEET_ID') && typeof prazosGarantirAbaPermissoes_ === 'function') {
      try {
        prazosGarantirAbaPermissoes_(configuracao_().id, t.Usuarios);
      } catch (_) {}
    }
    const podeControlarPrazos = (typeof prazosUsuarioPodeControlar_ === 'function')
      ? prazosUsuarioPodeControlar_(usuario, t.Usuarios)
      : (usuario.perfil === 'GESTAO');
    const hoje = hoje_();
    const ids = Object.create(null);
    const acoesPorProjeto = Object.create(null);
    t.Acoes.forEach(a => {
      if (!acaoAtiva_(a)) return;
      (acoesPorProjeto[a.projeto_id] || (acoesPorProjeto[a.projeto_id] = [])).push(a);
    });
    const avisosIntegridade = [];
    const projetos = t.Projetos.filter(p => permissao_(usuario, p.projeto_id, t.Acessos)).map(p => {
      if (ids[p.projeto_id]) falhar_('BASE_INVALIDA', 'Há projetos duplicados na base.');
      ids[p.projeto_id] = true;
      const lote = acoesPublicasComIsolamento_(acoesPorProjeto[p.projeto_id] || [], hoje);
      const dto = projetoPublico_(p, permissao_(usuario, p.projeto_id, t.Acessos), lote.validas, usuario, lote.invalidas);
      if (dto.inconsistencia) {
        avisosIntegridade.push({
          projeto_id: p.projeto_id,
          codigo: p.fonte_codigo || p.projeto_id,
          invalidas: lote.invalidas.length,
          mensagem: dto.erroValidacao
        });
      }
      return dto;
    });
    return {
      usuario: usuario,
      demo: emDemo,
      previewTecnico: Boolean(typeof demoEhPreviewTecnico_ === 'function' && demoEhPreviewTecnico_()),
      podeAlternarPreviewDemo: Boolean(typeof demoEhContaTecnicaAtual_ === 'function' && demoEhContaTecnicaAtual_() && typeof demoTemBasePronta_ === 'function' && demoTemBasePronta_()),
      projetos: projetos,
      chatbotDisponivel: usuario.perfil === 'GESTAO' || projetos.length > 0,
      hoje: hoje,
      versao: APP_.versao,
      totaisIncompletos: avisosIntegridade.length > 0,
      avisosIntegridade: avisosIntegridade,
      podeControlarPrazos: podeControlarPrazos,
      pendenciasPrazo: (podeControlarPrazos && typeof prazosContarPendencias_ === 'function')
        ? prazosContarPendencias_(usuario, t.Usuarios)
        : { totalPendentes: 0 }
    };
  });
}

function getProjeto(projetoId) {
  return resposta_(() => {
    idValido_(projetoId);
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
    const usuario = autenticar_(t.Usuarios);
    const acesso = autorizarProjeto_(usuario, projetoId, t, false);
    const hoje = hoje_();
    const lote = acoesPublicasComIsolamento_(t.Acoes.filter(a => a.projeto_id === projetoId && acaoAtiva_(a)), hoje);
    if (typeof prazosAnexarEmAcoes_ === 'function') prazosAnexarEmAcoes_(lote.validas);
    return {
      projeto: projetoPublico_(acesso.projeto, acesso.permissao, lote.validas, usuario, lote.invalidas),
      acoes: lote.validas,
      acoesInvalidas: lote.invalidas,
      totaisIncompletos: lote.invalidas.length > 0,
      hoje: hoje
    };
  });
}

function getHistorico(projetoId, cursor) {
  return resposta_(() => {
    idValido_(projetoId);
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Historico']);
    const usuario = autenticar_(t.Usuarios);
    autorizarProjeto_(usuario, projetoId, t, false);
    return paginaHistorico_(t.Historico.filter(e => e.projeto_id === projetoId), cursor);
  });
}

/** Leitura da linha do tempo da ação, disponível também para vínculos de leitura. */
function getHistoricoAcao(acaoId, cursor) {
  return resposta_(() => {
    idValido_(acaoId);
    const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes', 'Historico']);
    const usuario = autenticar_(t.Usuarios);
    const acao = unico_(t.Acoes, 'acao_id', acaoId);
    if (!acao) falhar_('ACESSO_NEGADO', 'Você não tem permissão para esta operação.');
    autorizarProjeto_(usuario, acao.projeto_id, t, false);
    return paginaHistorico_(t.Historico.filter(e => e.projeto_id === acao.projeto_id && e.acao_id === acaoId), cursor);
  });
}

function paginaHistorico_(registros, cursor) {
  if (cursor != null && (!Number.isInteger(cursor) || cursor < 2)) falhar_('DADOS_INVALIDOS', 'Página inválida.');
  // Cursor físico: novas alterações não deslocam registros de páginas já consultadas.
  const eventos = registros.filter(e => cursor == null || e._linha < cursor).reverse();
  const pagina = eventos.slice(0, 50);
  return { eventos: pagina.map(e => {
    const dto = {}; COLUNAS_.Historico.forEach(c => { dto[c] = e[c]; }); return dto;
  }), proximoCursor: eventos.length > 50 ? pagina[pagina.length - 1]._linha : null };
}

function atualizarAcao(acaoId, payload, versaoEsperada) {
  return resposta_(() => {
    idValido_(acaoId);
    semCamposExtras_(payload, ['status', 'percentual', 'comentario', 'evidencia_url', 'prazo', 'data_conclusao', 'responsaveis_texto']);
    let emailTarefa = null;
    const saida = comBloqueio_(() => {
      // Releitura dentro do lock: validação sempre considera a versão e o acesso atuais.
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const usuario = autenticar_(t.Usuarios);
      const registro = unico_(t.Acoes, 'acao_id', acaoId);
      if (!registro || !acaoAtiva_(registro)) falhar_('ACESSO_NEGADO', 'Você não tem permissão para esta operação.');
      const acesso = autorizarProjeto_(usuario, registro.projeto_id, t, true);
      conferirVersao_(registro, versaoEsperada);
      const antes = acaoPublica_(registro, hoje_());
      const comentario = texto_(payload.comentario, 2000, true);
      if (payload.percentual !== null && typeof payload.percentual !== 'number') falhar_('DADOS_INVALIDOS', 'Percentual inválido.');
      const percentual = ['Descartada', 'Pausada'].indexOf(payload.status) >= 0 ? antes.percentual : payload.percentual;
      validarStatusPercentual_(payload.status, percentual);
      const informouConclusao = Object.prototype.hasOwnProperty.call(payload, 'data_conclusao');
      let dataConclusao = payload.status === 'Concluída' ? (antes.status === 'Concluída' ? antes.data_conclusao : hoje_()) : null;
      if (informouConclusao) {
        if (payload.status !== 'Concluída') falhar_('DADOS_INVALIDOS', 'A data de conclusão só pode ser informada para uma ação concluída.');
        validarDataConclusao_(payload.data_conclusao, hoje_());
        dataConclusao = payload.data_conclusao;
      }
      const temPrazo = Object.prototype.hasOwnProperty.call(payload, 'prazo');
      const informouResponsaveis = Object.prototype.hasOwnProperty.call(payload, 'responsaveis_texto');
      const responsaveisTexto = informouResponsaveis ? texto_(payload.responsaveis_texto, 1000, true) : String(antes.responsaveis_texto || '');
      const mudouResponsaveis = responsaveisTexto !== String(antes.responsaveis_texto || '');
      if (acesso.projeto.situacao_ciclo === 'Concluído' && (payload.status !== antes.status || percentual !== antes.percentual || temPrazo || mudouResponsaveis)) {
        falhar_('DADOS_INVALIDOS', 'A gestão precisa reabrir o projeto antes de alterar o status, percentual, responsável ou prazo de suas ações.');
      }

      const podeControlarPrazos = (typeof prazosUsuarioPodeControlar_ === 'function')
        ? prazosUsuarioPodeControlar_(usuario, t.Usuarios)
        : (usuario.perfil === 'GESTAO');
      if (temPrazo && !podeControlarPrazos) {
        if (['Concluída', 'Descartada'].indexOf(payload.status) >= 0) {
          falhar_('DADOS_INVALIDOS', 'Não é possível solicitar alteração de prazo para uma ação concluída ou descartada.');
        }
        if (typeof prazosPrepararCriacaoInterna_ !== 'function') {
          falhar_('INTERNO', 'Módulo de aprovação de prazo indisponível.');
        }
        const cfg = configuracao_();
        const ids = JSON.parse(ctxGetProp_('SHEET_IDS') || '{}');
        if (!Number.isInteger(ids.Acoes) || !Number.isInteger(ids.Historico)) {
          falhar_('CONFIGURACAO', 'Mapeamento da base indisponível.');
        }
        const evidenciaNorm = evidenciaValida_(payload.evidencia_url);
        const outrosCamposMudaram =
          payload.status !== antes.status ||
          percentual !== antes.percentual ||
          evidenciaNorm !== (antes.evidencia_url || '') ||
          (dataConclusao || '') !== (antes.data_conclusao || '') ||
          mudouResponsaveis;

        const depoisSemPrazo = Object.assign({}, registro, {
          status: payload.status,
          percentual: percentual,
          data_conclusao: dataConclusao,
          evidencia_url: evidenciaNorm,
          responsaveis_texto: responsaveisTexto,
          versao: antes.versao + 1,
          atualizado_em: agora_(),
          atualizado_por: usuario.email
        });
        const versaoBaseSolicitacao = outrosCamposMudaram ? depoisSemPrazo.versao : antes.versao;
        const prep = prazosPrepararCriacaoInterna_(t, usuario, acesso.projeto, registro, payload.prazo, comentario, versaoBaseSolicitacao);
        const requests = [];

        let eventoAcaoId = '';
        if (outrosCamposMudaram) {
          const eventoAcao = {
            evento_id: Utilities.getUuid(),
            projeto_id: registro.projeto_id,
            acao_id: acaoId,
            autor_email: usuario.email,
            autor_nome: usuario.nome,
            data_hora: depoisSemPrazo.atualizado_em,
            tipo: 'ACAO_ATUALIZADA',
            valores_antes: JSON.stringify(resumoAcao_(antes)),
            valores_depois: JSON.stringify(resumoAcao_(depoisSemPrazo)),
            comentario: comentario
          };
          eventoAcaoId = eventoAcao.evento_id;
          requests.push({
            updateCells: {
              start: { sheetId: ids.Acoes, rowIndex: registro._linha, columnIndex: 0 },
              rows: [linha_(COLUNAS_.Acoes, depoisSemPrazo)],
              fields: 'userEnteredValue'
            }
          });
          requests.push({
            appendCells: {
              sheetId: ids.Historico,
              rows: [linha_(COLUNAS_.Historico, eventoAcao)],
              fields: 'userEnteredValue'
            }
          });
        }

        requests.push({
          appendCells: {
            sheetId: prep.sheetId,
            rows: [linha_(PRAZOS_APROV_.colunas, prep.rowObj)],
            fields: 'userEnteredValue'
          }
        });
        requests.push({
          appendCells: {
            sheetId: ids.Historico,
            rows: [linha_(COLUNAS_.Historico, prep.historicoEvento)],
            fields: 'userEnteredValue'
          }
        });

        Sheets.Spreadsheets.batchUpdate({ requests: requests }, cfg.id);
        if (outrosCamposMudaram) {
          Object.assign(registro, depoisSemPrazo);
        }
        invalidarCacheTabelas_();
        if (typeof prazosInvalidarCache_ === 'function') prazosInvalidarCache_();
        const detalheOut = detalheProjetoMemoria_(t, usuario, acesso.projeto, registro.projeto_id);
        if (outrosCamposMudaram && typeof govSincronizarAposMutacaoOperacional_ === 'function') {
          govSincronizarAposMutacaoOperacional_();
        }
        emailTarefa = prep.emailTarefa;
        return {
          acao: acaoPublica_(outrosCamposMudaram ? depoisSemPrazo : registro, hoje_()),
          eventoId: eventoAcaoId || prep.historicoEvento.evento_id,
          solicitacaoPrazo: prazosDto_(prep.rowObj),
          acaoAtualizada: outrosCamposMudaram,
          detail: detalheOut
        };
      }

      const depois = Object.assign({}, registro, {
        status: payload.status, percentual: percentual, data_conclusao: dataConclusao,
        evidencia_url: evidenciaValida_(payload.evidencia_url),
        responsaveis_texto: responsaveisTexto,
        versao: antes.versao + 1, atualizado_em: agora_(), atualizado_por: usuario.email
      });
      if (temPrazo) {
        semCamposExtras_(payload.prazo, ['precisao', 'valor']);
        validarPrazo_(payload.prazo.precisao, payload.prazo.valor);
        depois.prazo_atual_valor = payload.prazo.valor;
        depois.precisao_prazo_atual = payload.prazo.precisao;
      }
      const evento = {
        evento_id: Utilities.getUuid(), projeto_id: registro.projeto_id, acao_id: acaoId,
        autor_email: usuario.email, autor_nome: usuario.nome, data_hora: depois.atualizado_em,
        tipo: 'ACAO_ATUALIZADA', valores_antes: JSON.stringify(resumoAcao_(antes)),
        valores_depois: JSON.stringify(resumoAcao_(depois)), comentario: comentario
      };
      gravarComHistorico_('Acoes', registro, depois, evento);
      Object.assign(registro, depois);
      invalidarCacheTabelas_();
      const detalheOut = detalheProjetoMemoria_(t, usuario, acesso.projeto, registro.projeto_id);
      if (typeof govSincronizarAposMutacaoOperacional_ === 'function') govSincronizarAposMutacaoOperacional_();
      return { acao: acaoPublica_(depois, hoje_()), eventoId: evento.evento_id, detail: detalheOut };
    });
    if (emailTarefa && typeof prazosEnviarEmailSolicitacaoSeguro_ === 'function') {
      prazosEnviarEmailSolicitacaoSeguro_(emailTarefa);
    }
    return saida;
  });
}

function atualizarProjeto(projetoId, payload, versaoEsperada) {
  return resposta_(() => {
    idValido_(projetoId);
    semCamposExtras_(payload, ['situacao_ciclo', 'comentario']);
    return comBloqueio_(() => {
      const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos', 'Acoes']);
      const usuario = autenticar_(t.Usuarios);
      if (usuario.perfil !== 'GESTAO') falhar_('ACESSO_NEGADO', 'Somente a gestão pode alterar a situação do projeto.');
      const antes = autorizarProjeto_(usuario, projetoId, t, true).projeto;
      conferirVersao_(antes, versaoEsperada);
      if (APP_.situacoesProjeto.indexOf(payload.situacao_ciclo) < 0) falhar_('DADOS_INVALIDOS', 'Situação do projeto inválida.');
      const comentario = texto_(payload.comentario, 2000, true);
      if (payload.situacao_ciclo === 'Concluído') {
        const ativas = t.Acoes.filter(a => a.projeto_id === projetoId && acaoAtiva_(a)).map(a => acaoPublica_(a, hoje_())).filter(a => a.status !== 'Descartada');
        if (!ativas.length || ativas.some(a => a.status !== 'Concluída')) falhar_('DADOS_INVALIDOS', 'Conclua as ações ativas antes de concluir o projeto.');
      }
      const depois = Object.assign({}, antes, { situacao_ciclo: payload.situacao_ciclo,
        versao: Number(antes.versao) + 1, atualizado_em: agora_(), atualizado_por: usuario.email });
      const evento = { evento_id: Utilities.getUuid(), projeto_id: projetoId, acao_id: '',
        autor_email: usuario.email, autor_nome: usuario.nome, data_hora: depois.atualizado_em,
        tipo: 'PROJETO_ATUALIZADO', valores_antes: JSON.stringify({ situacao_ciclo: antes.situacao_ciclo, versao: antes.versao }),
        valores_depois: JSON.stringify({ situacao_ciclo: depois.situacao_ciclo, versao: depois.versao }), comentario: comentario };
      gravarComHistorico_('Projetos', antes, depois, evento);
      Object.assign(antes, depois);
      const detalheOut = detalheProjetoMemoria_(t, usuario, depois, projetoId);
      if (typeof govSincronizarAposMutacaoOperacional_ === 'function') govSincronizarAposMutacaoOperacional_();
      return { versao: depois.versao, situacao_ciclo: depois.situacao_ciclo, eventoId: evento.evento_id, detail: detalheOut };
    });
  });
}


// ===== Finance.gs =====
/** Módulo financeiro piloto. Acrescente este arquivo ao projeto atual; não reimporte o catálogo. */
const FIN_COLUNAS_ = Object.freeze({
  FinanceiroModelos: ['modelo_id', 'projeto_id', 'nome', 'tipo', 'natureza', 'fonte', 'ativo'],
  FinanceiroPremissas: ['premissa_id', 'modelo_id', 'projeto_id', 'versao', 'vigencia_mes', 'situacao', 'parametros_json', 'fonte', 'autor_email', 'autor_nome', 'criado_em', 'comentario'],
  FinanceiroApuracoes: ['registro_id', 'apuracao_id', 'modelo_id', 'projeto_id', 'mes', 'versao', 'atual', 'premissa_id', 'premissas_json', 'dados_json', 'resultado_json', 'evidencia_url', 'situacao', 'autor_email', 'autor_nome', 'criado_em', 'validador_email', 'validador_nome', 'validado_em', 'comentario', 'chave']
});
const FIN_PILOTOS_ = Object.freeze([
  { modelo_id: 'FIN-FROTA-DEMO', projeto_id: 'A3-01', nome: 'Otimização de deslocamento em campo', tipo: 'HORAS', natureza: 'CAPACIDADE_LIBERADA', fonte: 'Simulacao_Impacto_OOH_Demo.xlsx — A3-01 (dados fictícios).',
    parametros: { horas_analista_base: 18, horas_supervisor_base: 12, horas_analista_meta: 6, horas_supervisor_meta: 4, custo_analista: 55, custo_supervisor: 95, semanas_ano: 52 } }
]);

function finJson_(v) { try { return JSON.parse(v); } catch (_) { falhar_('BASE_INVALIDA', 'Registro financeiro inválido. Contate a gestão.'); } }
function finNumero_(v, nome, maximo, inteiro) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > maximo || (inteiro && !Number.isInteger(v))) falhar_('DADOS_INVALIDOS', 'Verifique o campo ' + nome + '. Informe um número válido, inclusive zero quando aplicável.');
  return v;
}
function finMes_(m) { if (typeof m !== 'string' || !/^(20\d{2})-(0[1-9]|1[0-2])$/.test(m)) falhar_('DADOS_INVALIDOS', 'Informe um mês válido entre 2000 e 2099.'); return m; }
function finValor_(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
function finTabela_(nome) {
  if (typeof f2Tables_ === 'function') return f2Tables_([nome])[nome];
  const cfg = configuracao_(), ids = finJson_(ctxGetProp_('FIN_SHEET_IDS') || '{}');
  if (!Number.isInteger(ids[nome])) falhar_('FINANCEIRO_NAO_ATIVADO', 'O módulo financeiro precisa ser ativado pela conta técnica.');
  if (!Object.prototype.hasOwnProperty.call(CACHE_TABELAS_EXEC_, nome)) {
    const values = (Sheets.Spreadsheets.Values.batchGet(cfg.id, { ranges: ["'" + nome + "'!A:AZ"], valueRenderOption: 'UNFORMATTED_VALUE' }).valueRanges[0] || {}).values || [];
    METRICAS_LEITURA_EXEC_.batchGets++;
    METRICAS_LEITURA_EXEC_.rangesLidos++;
    METRICAS_LEITURA_EXEC_.linhasLidas += values.length;
    const cols = FIN_COLUNAS_[nome];
    if (!values.length || values[0].length !== cols.length || cols.some((c, i) => values[0][i] !== c)) falhar_('BASE_INVALIDA', 'Cabeçalho financeiro inesperado em ' + nome + '.');
    CACHE_TABELAS_EXEC_[nome] = values.slice(1).map((r, i) => { const o = { _linha: i + 1 }; cols.forEach((c, j) => o[c] = r[j] == null ? '' : r[j]); return o; }).filter(r => cols.some(c => r[c] !== ''));
  } else {
    METRICAS_LEITURA_EXEC_.cacheHits++;
  }
  return clonarLinhasTabela_(CACHE_TABELAS_EXEC_[nome]);
}
function finContexto_(projetoId, escrita) {
  idValido_(projetoId);
  const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos']);
  const u = autenticar_(t.Usuarios);
  if (u.perfil !== 'GESTAO') falhar_('ACESSO_NEGADO', 'Área financeira disponível apenas para o perfil de gestão.');
  const acesso = autorizarProjeto_(u, projetoId, t, !!escrita);
  return { usuario: u, projeto: acesso.projeto, permissao: acesso.permissao, tabelas: t };
}
function finModelo_(id) {
  idValido_(id);
  const m = unico_(finTabela_('FinanceiroModelos'), 'modelo_id', id);
  if (!m || !ativo_(m.ativo)) falhar_('DADOS_INVALIDOS', 'Modelo financeiro indisponível.');
  return m;
}
function finValidarParametros_(tipo, p) {
  const keys = tipo === 'LOCACAO' ? ['tarifa_localiza', 'tarifa_urban', 'meta_localiza', 'meta_urban', 'frota_localiza', 'frota_urban'] : ['horas_analista_base', 'horas_supervisor_base', 'horas_analista_meta', 'horas_supervisor_meta', 'custo_analista', 'custo_supervisor', 'semanas_ano'];
  if (!['LOCACAO', 'HORAS'].includes(tipo)) falhar_('BASE_INVALIDA', 'Tipo de cálculo financeiro desconhecido.');
  semCamposExtras_(p, keys.concat(tipo === 'LOCACAO' ? ['inicio_localiza', 'inicio_urban'] : []));
  if (tipo === 'LOCACAO') ['inicio_localiza', 'inicio_urban'].forEach(k => { if (p[k] !== '') finMes_(p[k]); });
  keys.forEach(k => finNumero_(p[k], k, k.indexOf('horas_') === 0 ? 44 : k === 'semanas_ano' ? 53 : 1000000, k.indexOf('frota_') === 0));
  if (tipo === 'HORAS' && (p.semanas_ano <= 0 || p.horas_analista_meta > p.horas_analista_base || p.horas_supervisor_meta > p.horas_supervisor_base)) falhar_('DADOS_INVALIDOS', 'Confira semanas anuais e metas de horas.');
  return p;
}
function finMeta_(m, p) {
  finValidarParametros_(m.tipo, p);
  return finValor_(m.tipo === 'LOCACAO' ? ((p.tarifa_localiza - p.meta_localiza) * p.frota_localiza + (p.tarifa_urban - p.meta_urban) * p.frota_urban) * 12 : ((p.horas_analista_base - p.horas_analista_meta) * p.custo_analista + (p.horas_supervisor_base - p.horas_supervisor_meta) * p.custo_supervisor) * p.semanas_ano);
}
function finPremissaPeriodo_(modeloId, mes, premissas) {
  const liberadas = premissas.filter(p => p.modelo_id === modeloId && p.situacao === 'LIBERADA' && p.vigencia_mes && p.vigencia_mes <= mes).sort((a, b) => b.vigencia_mes.localeCompare(a.vigencia_mes) || Number(b.versao) - Number(a.versao));
  if (!liberadas.length) falhar_('PREMISSA_PENDENTE', 'A gestão precisa liberar premissas com vigência aplicável a este período.');
  return liberadas[0];
}
function finCalcular_(m, p, dados, mes) {
  finValidarParametros_(m.tipo, p); finMes_(mes);
  const today = hoje_(), days = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).getDate();
  if (mes > today.slice(0, 7)) falhar_('DADOS_INVALIDOS', 'Registre resultados de períodos atuais ou anteriores.');
  const maxDays = mes === today.slice(0, 7) ? Number(today.slice(8, 10)) : days;
  const common = ['custo_implantacao', 'custo_adicional'];
  common.forEach(k => finNumero_(dados && dados[k], k, 1e9, false));
  let componentes, horas = null;
  if (m.tipo === 'LOCACAO') {
    semCamposExtras_(dados, common.concat(['dias', 'localiza_veiculos', 'localiza_gasto', 'urban_veiculos', 'urban_gasto']));
    finNumero_(dados.dias, 'dias abrangidos', maxDays, true);
    if (dados.dias < 1) falhar_('DADOS_INVALIDOS', 'Informe pelo menos um dia no período.');
    ['localiza', 'urban'].forEach(k => {
      finNumero_(dados[k + '_veiculos'], 'veículos ' + k, 100000, true); finNumero_(dados[k + '_gasto'], 'gasto ' + k, 1e9, false);
      if (dados[k + '_veiculos'] === 0 && dados[k + '_gasto'] !== 0) falhar_('DADOS_INVALIDOS', 'Há gasto de locação sem veículos no escopo.');
      if (dados[k + '_veiculos'] > 0 && (!p['inicio_' + k] || mes < p['inicio_' + k])) falhar_('DADOS_INVALIDOS', 'Período anterior à vigência confirmada de ' + k + '. Retire esse contrato do escopo ou revise a vigência.');
    });
    const l = p.tarifa_localiza * dados.localiza_veiculos * dados.dias / days, u = p.tarifa_urban * dados.urban_veiculos * dados.dias / days;
    componentes = [{ nome: 'Localiza', base: l, atual: dados.localiza_gasto, beneficio: l - dados.localiza_gasto }, { nome: 'Urban', base: u, atual: dados.urban_gasto, beneficio: u - dados.urban_gasto }];
  } else {
    semCamposExtras_(dados, common.concat(['semanas', 'horas_analista', 'horas_supervisor']));
    finNumero_(dados.semanas, 'semanas equivalentes', maxDays / 7 + 0.000001, false);
    if (dados.semanas <= 0) falhar_('DADOS_INVALIDOS', 'Informe semanas equivalentes maiores que zero.');
    finNumero_(dados.horas_analista, 'horas do analista', 44 * dados.semanas, false); finNumero_(dados.horas_supervisor, 'horas do supervisor', 44 * dados.semanas, false);
    const l = p.horas_analista_base * dados.semanas, u = p.horas_supervisor_base * dados.semanas;
    horas = (l - dados.horas_analista) + (u - dados.horas_supervisor);
    componentes = [{ nome: 'Analista', base: l, atual: dados.horas_analista, horas: l - dados.horas_analista, beneficio: (l - dados.horas_analista) * p.custo_analista }, { nome: 'Supervisor', base: u, atual: dados.horas_supervisor, horas: u - dados.horas_supervisor, beneficio: (u - dados.horas_supervisor) * p.custo_supervisor }];
  }
  const bruto = componentes.reduce((s, c) => s + c.beneficio, 0), custos = dados.custo_implantacao + dados.custo_adicional;
  return { natureza: m.natureza, bruto: finValor_(bruto), custos: finValor_(custos), liquido: finValor_(bruto - custos), horas: horas == null ? null : finValor_(horas), componentes: componentes.map(c => { const o = {}; Object.keys(c).forEach(k => o[k] = typeof c[k] === 'number' ? finValor_(c[k]) : c[k]); return o; }), unidade_base: m.tipo === 'LOCACAO' ? 'R$' : 'horas', criterio: m.tipo === 'LOCACAO' ? 'Tarifa de referência × veículos × dias informados ÷ dias do mês − gasto comparável. Proporção por dias corridos deve corresponder ao contrato.' : '(Horas semanais de referência × semanas abrangidas − horas medidas) × custo-hora; capacidade equivalente, sem redução automática de desembolso.' };
}
function finPublica_(r) {
  const o = {}; FIN_COLUNAS_.FinanceiroApuracoes.forEach(k => { if (!['dados_json', 'resultado_json', 'premissas_json', 'chave'].includes(k)) o[k] = r[k]; });
  o.versao = Number(r.versao); o.dados = finJson_(r.dados_json); o.resultado = finJson_(r.resultado_json); o.premissas = finJson_(r.premissas_json); return o;
}
function finResumo_(rows) {
  const porNatureza = {}; let ultima = '', validados = 0;
  rows.forEach(r => {
    const x = finJson_(r.resultado_json), k = x.natureza;
    if (!porNatureza[k]) porNatureza[k] = { natureza: k, apurado: 0, validado: 0, custos: 0, registros: 0, validados: 0 };
    const b = porNatureza[k]; b.apurado += x.liquido; b.custos += x.custos; b.registros++;
    if (r.situacao === 'VALIDADO') { b.validado += x.liquido; b.validados++; validados++; }
    if (r.criado_em > ultima) ultima = r.criado_em;
  });
  Object.keys(porNatureza).forEach(k => ['apurado', 'validado', 'custos'].forEach(c => porNatureza[k][c] = finValor_(porNatureza[k][c])));
  return { porNatureza: Object.keys(porNatureza).map(k => porNatureza[k]), registros: rows.length, validados: validados, pendentes: rows.length - validados, ultima: ultima };
}
function getFinanceiro(projetoId, ano) {
  return getFinanceiroV2(projetoId, ano);
}
function finAno_(a) { const ano = a == null ? hoje_().slice(0, 4) : String(a); if (!/^20\d{2}$/.test(ano)) falhar_('DADOS_INVALIDOS', 'Ano inválido.'); return ano; }
function getResumoFinanceiro(ano) {
  return getResumoFinanceiroV2(ano);
}
function finEvento_(ctx, tipo, antes, depois, comentario) {
  return { evento_id: Utilities.getUuid(), projeto_id: ctx.projeto.projeto_id, acao_id: '', autor_email: ctx.usuario.email, autor_nome: ctx.usuario.nome, data_hora: agora_(), tipo: tipo, valores_antes: JSON.stringify(antes || {}), valores_depois: JSON.stringify(depois), comentario: comentario };
}
function finGravar_(nome, novos, alterados, evento) {
  const cfg = configuracao_(), ids = finJson_(ctxGetProp_('FIN_SHEET_IDS') || '{}'), core = finJson_(ctxGetProp_('SHEET_IDS') || '{}');
  if (!Number.isInteger(ids[nome]) || !Number.isInteger(core.Historico)) falhar_('BASE_INVALIDA', 'Mapeamento financeiro indisponível.');
  const requests = (alterados || []).map(r => ({ updateCells: { start: { sheetId: ids[nome], rowIndex: r._linha, columnIndex: 0 }, rows: [linha_(FIN_COLUNAS_[nome], r)], fields: 'userEnteredValue' } }));
  if (novos && novos.length) requests.push({ appendCells: { sheetId: ids[nome], rows: novos.map(r => linha_(FIN_COLUNAS_[nome], r)), fields: 'userEnteredValue' } });
  requests.push({ appendCells: { sheetId: core.Historico, rows: [linha_(COLUNAS_.Historico, evento)], fields: 'userEnteredValue' } });
  Sheets.Spreadsheets.batchUpdate({ requests: requests }, cfg.id);
  invalidarCacheTabelas_();
}
function salvarPremissasFinanceiras(modeloId, payload, versaoEsperada) {
  return salvarPremissasFinanceirasV2(modeloId, payload, versaoEsperada);
}
function simularApuracaoFinanceira(modeloId, payload) {
  return simularApuracaoFinanceiraV2(modeloId, payload);
}
function registrarApuracaoFinanceira(modeloId, payload, versaoEsperada) {
  return registrarApuracaoFinanceiraV2(modeloId, payload, versaoEsperada);
}
function validarApuracaoFinanceira(apuracaoId, comentario, versaoEsperada) {
  return validarApuracaoFinanceiraV2(apuracaoId, comentario, versaoEsperada);
}
function getHistoricoFinanceiro(apuracaoId) {
  return resposta_(() => {
    idValido_(apuracaoId);
    const rows = finTabela_('FinanceiroApuracoes').filter(r => r.apuracao_id === apuracaoId);
    if (!rows.length) falhar_('DADOS_INVALIDOS', 'Apuração indisponível.');
    finContexto_(rows[0].projeto_id, false);
    return { revisoes: rows.sort((a, b) => Number(b.versao) - Number(a.versao)).map(finPublica_) };
  });
}

/** Migração aditiva e idempotente: não altera usuários, acessos, ações ou projetos. */
function ativarFinanceiroMVP() {
  const cfg = configuracao_(), email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!email || email !== cfg.tecnico) falhar_('ACESSO_NEGADO', 'Execute a ativação com a conta técnica da base existente.');
  return comBloqueio_(() => {
    const t = lerTabelas_(['Projetos']), props = PropertiesService.getScriptProperties(), meta = Sheets.Spreadsheets.get(cfg.id, { fields: 'sheets.properties' }), ids = {}, requests = [];
    let nextId = Math.max.apply(null, meta.sheets.map(s => s.properties.sheetId)) + 1;
    const nomes = Object.keys(FIN_COLUNAS_), present = nomes.filter(n => meta.sheets.some(s => s.properties.title === n));
    const existing = present.length ? Sheets.Spreadsheets.Values.batchGet(cfg.id, { ranges: present.map(n => "'" + n + "'!A:AZ"), valueRenderOption: 'UNFORMATTED_VALUE' }).valueRanges : [];
    const tables = {};
    nomes.forEach(n => {
      const sheet = meta.sheets.find(s => s.properties.title === n), cols = FIN_COLUNAS_[n];
      if (sheet) {
        ids[n] = sheet.properties.sheetId;
        const values = (existing[present.indexOf(n)] || {}).values || [];
        if (!values.length || values[0].length !== cols.length || cols.some((c, i) => values[0][i] !== c)) falhar_('BASE_INVALIDA', 'Aba financeira existente com estrutura inesperada: ' + n + '. Nenhum dado alterado.');
        tables[n] = values.slice(1).map(r => Object.fromEntries(cols.map((c, j) => [c, r[j] == null ? '' : r[j]])));
      } else {
        ids[n] = nextId++; tables[n] = [];
        requests.push({ addSheet: { properties: { sheetId: ids[n], title: n, gridProperties: { rowCount: 2000, columnCount: 30, frozenRowCount: 1 } } } });
        requests.push({ updateCells: { start: { sheetId: ids[n], rowIndex: 0, columnIndex: 0 }, rows: [linha_(cols, Object.fromEntries(cols.map(c => [c, c])))], fields: 'userEnteredValue' } });
      }
    });
    const seedsM = [], seedsP = [], faltantes = [];
    FIN_PILOTOS_.forEach(seed => {
      if (!t.Projetos.some(p => p.projeto_id === seed.projeto_id)) { faltantes.push(seed.projeto_id); return; }
      const found = tables.FinanceiroModelos.filter(m => m.modelo_id === seed.modelo_id);
      if (found.length > 1 || (found.length && (found[0].projeto_id !== seed.projeto_id || found[0].tipo !== seed.tipo || found[0].natureza !== seed.natureza))) falhar_('BASE_INVALIDA', 'Modelo piloto conflitante. Nenhum dado alterado.');
      if (!found.length) seedsM.push({ modelo_id: seed.modelo_id, projeto_id: seed.projeto_id, nome: seed.nome, tipo: seed.tipo, natureza: seed.natureza, fonte: seed.fonte, ativo: true });
      if (!tables.FinanceiroPremissas.some(p => p.modelo_id === seed.modelo_id)) seedsP.push({ premissa_id: Utilities.getUuid(), modelo_id: seed.modelo_id, projeto_id: seed.projeto_id, versao: 1, vigencia_mes: '', situacao: 'PENDENTE', parametros_json: JSON.stringify(seed.parametros), fonte: seed.fonte, autor_email: email, autor_nome: 'Conta técnica', criado_em: agora_(), comentario: 'Referência inicial da fonte. A gestão deve conferir as condições e a vigência antes de liberar.' });
    });
    if (seedsM.length) requests.push({ appendCells: { sheetId: ids.FinanceiroModelos, rows: seedsM.map(r => linha_(FIN_COLUNAS_.FinanceiroModelos, r)), fields: 'userEnteredValue' } });
    if (seedsP.length) requests.push({ appendCells: { sheetId: ids.FinanceiroPremissas, rows: seedsP.map(r => linha_(FIN_COLUNAS_.FinanceiroPremissas, r)), fields: 'userEnteredValue' } });
    if (requests.length) {
      const backup = SpreadsheetApp.openById(cfg.id).copy('Backup A3 antes do módulo financeiro ' + agora_());
      props.setProperties({ FIN_LAST_BACKUP_ID: backup.getId() });
      Sheets.Spreadsheets.batchUpdate({ requests: requests }, cfg.id);
      invalidarCacheTabelas_();
    }
    props.setProperties({ FIN_SHEET_IDS: JSON.stringify(ids), FIN_SCHEMA_VERSION: '1' });
    const result = { ativado: true, modelosAdicionados: seedsM.length, premissasAdicionadas: seedsP.length, projetosAusentes: faltantes, planilhaId: cfg.id }; console.log(JSON.stringify(result)); return result;
  });
  
}
