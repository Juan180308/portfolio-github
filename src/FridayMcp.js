/** Transporte MCP Friday: POST JSON-RPC, sem exposição de credenciais. */
const FRIDAY_MCP_ = Object.freeze({ endpoint: 'https://pulseboard.verticeooh.example/api/mcp_sse.php', tempoMaximoMs: 210000 });

function fridayA3Iniciar_(ctx) {
  const resultado = fridayA3Rpc_(ctx, 'initialize', {
    protocolVersion: '2024-11-05', capabilities: {},
    clientInfo: { name: 'A3-Friday-AppsScript', version: '2.4.0' }
  });
  if (!resultado || !resultado.capabilities || !resultado.capabilities.tools) {
    throw new Error('O servidor não anunciou ferramentas MCP.');
  }
  fridayA3Rpc_(ctx, 'notifications/initialized', null, true);
}

/** Este endpoint foi verificado com POST JSON direto; nao abre um stream SSE. */
function fridayA3Rpc_(ctx, metodo, parametros, notificacao) {
  if (Date.now() - ctx.iniciadoEm > FRIDAY_MCP_.tempoMaximoMs) {
    throw new Error('Piloto pausado para respeitar o tempo de execução. Repita o envio das mesmas ações para continuar.');
  }
  const payload = { jsonrpc: '2.0', method: metodo };
  if (!notificacao) payload.id = ++ctx.sequencia;
  if (parametros !== null && parametros !== undefined) payload.params = parametros;
  let resposta;
  try {
    resposta = UrlFetchApp.fetch(FRIDAY_MCP_.endpoint + '?api_token=' + encodeURIComponent(ctx.token), {
      method: 'post', contentType: 'application/json', headers: { Accept: 'application/json' },
      payload: JSON.stringify(payload), muteHttpExceptions: true, followRedirects: false,
      validateHttpsCertificates: true
    });
  } catch (_) {
    // Nao propaga a excecao original do UrlFetch, pois ela pode conter a URL e a chave.
    throw new Error('Falha de conexão com o Friday. Uma criação pode ter sido recebida; confira o quadro antes de tentar novamente.');
  }
  const status = resposta.getResponseCode();
  if (status < 200 || status >= 300) throw new Error('Friday respondeu HTTP ' + status + '. Confira a chave e as permissões.');
  if (notificacao) return null;
  let obj;
  try { obj = JSON.parse(resposta.getContentText()); }
  catch (_) { throw new Error('O Friday não retornou JSON direto. O endpoint pode ter mudado; uma criação pode precisar de conferência.'); }
  if (obj.id !== payload.id || obj.jsonrpc !== '2.0') throw new Error('Resposta MCP inválida ou sem confirmação da operação.');
  if (obj.error) throw new Error('Friday/MCP: ' + fridayA3LimparErro_(ctx, obj.error.message || 'erro sem mensagem'));
  if (!Object.prototype.hasOwnProperty.call(obj, 'result')) throw new Error('A resposta MCP não contém um resultado.');
  return obj.result;
}

function fridayA3Ferramenta_(ctx, nome, argumentos) {
  const resultado = fridayA3Rpc_(ctx, 'tools/call', { name: nome, arguments: argumentos });
  if (!resultado || resultado.isError) throw new Error('Friday recusou a ferramenta ' + nome + '. Confira os dados e permissões.');
  if (resultado.structuredContent !== undefined) return fridayA3ConferirResultado_(resultado.structuredContent, nome);
  const textos = (resultado.content || []).filter(c => c.type === 'text').map(c => c.text);
  for (let i = 0; i < textos.length; i++) {
    let valor;
    try { valor = JSON.parse(textos[i]); } catch (_) { continue; }
    return fridayA3ConferirResultado_(valor, nome);
  }
  // MCP permite respostas de ferramenta em texto simples. O Friday usa esse
  // formato em algumas escritas; leituras continuam exigindo dados estruturados.
  const escritas = ['create_workspace', 'create_board', 'create_group', 'rename_group', 'create_column', 'update_column', 'create_item', 'update_item', 'edit_item', 'update_item_description', 'update_task', 'update_cell_value', 'move_item', 'add_comment', 'delete_item'];
  if (textos.length && escritas.indexOf(nome) >= 0) {
    if (/(?:^|\n)\s*(?:erro|error|falha|failed|permission denied|acesso negado)\b/i.test(textos.join('\n'))) {
      throw new Error('Friday informou falha em ' + nome + '. Confira os dados e permissões.');
    }
    console.log('Friday: confirmação em texto recebida para ' + nome + '.');
    return { _fridayMcpTexto: true };
  }
  throw new Error('A ferramenta ' + nome + ' retornou um formato não reconhecido. Confira o resultado no PulseBoard.');
}

function fridayA3ListarFerramentas_(ctx) {
  const resultado = fridayA3Rpc_(ctx, 'tools/list', {});
  return (resultado && Array.isArray(resultado.tools)) ? resultado.tools : [];
}

function fridayA3ConferirResultado_(valor, nome) {
  if (valor && typeof valor === 'object' && (valor.success === false || valor.ok === false || valor.error)) {
    throw new Error('Friday informou falha em ' + nome + '. Confira os dados e permissões.');
  }
  return valor;
}

function fridayA3Lista_(valor, chave) {
  if (Array.isArray(valor)) return valor;
  if (valor && Array.isArray(valor[chave])) return valor[chave];
  if (valor && Array.isArray(valor.data)) return valor.data;
  if (valor && valor.data && Array.isArray(valor.data[chave])) return valor.data[chave];
  throw new Error('A lista de ' + chave + ' veio em formato inesperado. Operação interrompida.');
}

function fridayA3Id_(valor) {
  const texto = String(valor);
  if (!/^[1-9]\d*$/.test(texto) || !Number.isSafeInteger(Number(texto))) throw new Error('O Friday retornou um ID inválido.');
  return Number(texto);
}

function fridayA3IdCriado_(obj, tipo) {
  const candidatos = [obj, obj && obj[tipo], obj && obj.data, obj && obj.data && obj.data[tipo]];
  for (let i = 0; i < candidatos.length; i++) {
    const atual = candidatos[i];
    if (!atual || typeof atual !== 'object') continue;
    const id = atual[tipo + '_id'] !== undefined ? atual[tipo + '_id'] : atual.id;
    if (id !== undefined) return fridayA3Id_(id);
  }
  throw new Error('O Friday não confirmou o ID criado. Confira o quadro; não repita a criação manualmente.');
}


function fridayA3Prazo_(a) {
  if (a.precisao_prazo_atual === 'MES') return String(a.prazo_atual_valor || '') + ' (mês; dia não definido)';
  return String(a.prazo_atual_valor || a.prazo_original_texto || 'Não informado');
}

function fridayA3Valores_(a) {
  return {
    id: String(a.acao_id), responsaveis: String(a.responsaveis_texto || ''),
    prazo: fridayA3Prazo_(a), data: a.precisao_prazo_atual === 'DIA' ? String(a.prazo_atual_valor || '') : '',
    percentual: a.percentual === null || a.percentual === undefined || a.percentual === '' ? '' : String(a.percentual),
    evidencia: String(a.evidencia_url || '')
  };
}

function fridayA3Descricao_(p, a) {
  return [
    '## Plano de ação A3', 'Projeto: ' + p.nome,
    'Ação: ' + a.acao_id + (a.codigo_original ? ' (' + a.codigo_original + ')' : ''),
    '', String(a.descricao || a.titulo || ''),
    a.causa_potencial ? '\nCausa potencial: ' + a.causa_potencial : '',
    '', 'Status na criação: ' + a.status,
    'Responsáveis informados: ' + (a.responsaveis_texto || 'Não informados'),
    'Prazo informado: ' + fridayA3Prazo_(a),
    'Avanço na criação: ' + (a.percentual == null ? 'Não informado' : a.percentual + '%'),
    a.evidencia_url ? 'Evidência na criação: ' + a.evidencia_url : '',
    a.fonte_url || p.fonte_url ? 'Fonte: ' + (a.fonte_url || p.fonte_url) : '',
    '', 'Integrado pelo A3 → Friday. Consulte os campos A3 e o grupo para os valores atualizados.'
  ].filter(l => l !== undefined).join('\n');
}

function fridayA3LimparErro_(ctx, mensagem) {
  return String(mensagem).split(ctx.token).join('[CHAVE OCULTA]').replace(/api_token=[^\s&]+/gi, 'api_token=[OCULTO]').slice(0, 300);
}
