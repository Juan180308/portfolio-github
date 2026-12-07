/**
 * Backend do Assistente A3 — Gemini Developer API via API Key.
 *
 * Estratégia:
 * 1. Modelo configurável via GEMINI_MODEL (padrão fallback: gemini-2.5-flash-lite) com thinking adaptativo (minimal / low).
 * 2. Micro-RAG dinâmico no servidor sobre ChatbotKB.js (índice mestre + top-6 blocos relacionados + Governança viva + RBAC).
 * 3. Cache compartilhado via CacheService (TTL 6h) invalidado por versão da KB e hash da Governança.
 * 4. Histórico mínimo (somente em follow-ups reais) e maxOutputTokens adequado para explicações detalhadas (1400 padrão / 1800 analítico).
 * 5. Rate limit por usuário (minuto e janela de 6h) para evitar desperdício/abuso.
 *
 * Configuração inicial no editor do Apps Script:
 *   configurarChaveGemini('SUA_API_KEY_DO_GOOGLE_AI_STUDIO');
 */

const CHATBOT_GEMINI_DEFAULTS_ = Object.freeze({
  model: 'gemini-2.5-flash-lite',
  fallbackModels: Object.freeze([
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.1-flash-lite-preview',
    'gemini-flash-lite-latest',
    'gemini-2.5-flash-lite',
    'gemini-3-flash-preview',
    'gemini-flash-latest',
    'gemini-2.5-flash',
    'gemini-2.0-flash-lite'
  ]),
  maxOutputTokens: 1400,
  maxOutputTokensAnalitico: 1800,
  temperature: 0.2,
  cacheTtlSec: 21600,
  rateLimitPerMin: 8,
  rateLimitPer6h: 40,
  maxHistoryTurns: 4,
  maxHistoryChars: 600,
  maxUserChars: 700,
  maxContextTopics: 6,
  thinkingLevelPadrao: 'minimal',
  thinkingLevelAnalitico: 'low'
});

const CHATBOT_STOP_WORDS_ = {
  a: 1, o: 1, as: 1, os: 1, um: 1, uma: 1, uns: 1, umas: 1, de: 1, do: 1, da: 1, dos: 1, das: 1,
  em: 1, no: 1, na: 1, nos: 1, nas: 1, por: 1, para: 1, pra: 1, com: 1, sem: 1, sobre: 1,
  entre: 1, ate: 1, que: 1, qual: 1, quais: 1, como: 1, onde: 1, quando: 1, quem: 1, eu: 1,
  voce: 1, ele: 1, ela: 1, nos2: 1, eles: 1, me: 1, te: 1, se: 1, meu: 1, minha: 1, seu: 1,
  sua: 1, isso: 1, isto: 1, esse: 1, essa: 1, este: 1, esta: 1, e: 1, ou: 1, mas: 1, nao: 1,
  sim: 1, ser: 1, estar: 1, ter: 1, fazer: 1, faz: 1, faco: 1, posso: 1, consigo: 1, funciona: 1,
  significa: 1, quero: 1, preciso: 1, duvida: 1, ajuda: 1, plataforma: 1, sistema: 1, a3: 1
};

// CHATBOT_SYNONYMS_, CHATBOT_KB_CHUNKS_ e chatbotMontarGovernancaViva_() ficam definidos em ChatbotKB.js.

function chatbotClampInt_(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function chatbotGeminiConfig_() {
  const props = PropertiesService.getScriptProperties();
  const baseLimit = chatbotClampInt_(props.getProperty('GEMINI_LIMIT_6H_USER'), 5, 500, CHATBOT_GEMINI_DEFAULTS_.rateLimitPer6h);
  const emDemo = typeof demoModoAtivo_ === 'function' && demoModoAtivo_();
  const limitDemo = (typeof DEMO_CONCURSO_ !== 'undefined' && DEMO_CONCURSO_.chatbotLimit6hDemo) ? DEMO_CONCURSO_.chatbotLimit6hDemo : 18;
  const rawThinking = String(props.getProperty('GEMINI_THINKING_LEVEL') || '').trim().toLowerCase();
  const thinkingLevelOverride = (rawThinking === 'minimal' || rawThinking === 'low' || rawThinking === 'medium' || rawThinking === 'high') ? rawThinking : '';
  return {
    apiKey: String(props.getProperty('GEMINI_API_KEY') || '').trim(),
    model: String(props.getProperty('GEMINI_MODEL') || CHATBOT_GEMINI_DEFAULTS_.model).trim() || CHATBOT_GEMINI_DEFAULTS_.model,
    maxOutputTokens: chatbotClampInt_(props.getProperty('GEMINI_MAX_OUTPUT_TOKENS'), 120, 2600, CHATBOT_GEMINI_DEFAULTS_.maxOutputTokens),
    rateLimitPer6h: emDemo ? Math.min(baseLimit, limitDemo) : baseLimit,
    cacheEpoch: String(props.getProperty('GEMINI_CACHE_EPOCH') || '1').trim() || '1',
    thinkingLevelOverride: thinkingLevelOverride
  };
}

function chatbotMascararChave_(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 8) return s.slice(0, 2) + '…';
  return s.slice(0, 4) + '…' + s.slice(-4);
}

function chatbotNormalizar_(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bbox\s*([56])\b/g, 'box$1')
    .replace(/\bcurva\s+s\b/g, 'curvas')
    .replace(/\bdelta\s*=?\s*0\b/g, 'delta0')
    .replace(/\bhealth\s+score\b/g, 'healthscore')
    .replace(/\bctrl\s*\+?\s*k\b/g, 'ctrlk')
    .replace(/\balt\s*\+?\s*h\b/g, 'alth')
    .replace(/[^a-z0-9_\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function chatbotTokenizar_(text) {
  const norm = chatbotNormalizar_(text);
  if (!norm) return [];
  return norm.split(' ').filter(t => t.length > 1 && !CHATBOT_STOP_WORDS_[t]);
}

function chatbotExpandirTokens_(tokens) {
  const seen = Object.create(null);
  const out = [];
  const syns = typeof CHATBOT_SYNONYMS_ !== 'undefined' ? CHATBOT_SYNONYMS_ : [];
  tokens.forEach(tok => {
    if (!seen[tok]) { seen[tok] = true; out.push(tok); }
    syns.forEach(group => {
      const hit = group.some(w => w === tok || (tok.length >= 4 && w.indexOf(tok) === 0) || (w.length >= 4 && tok.indexOf(w) === 0));
      if (hit) {
        group.forEach(w => {
          if (!seen[w]) { seen[w] = true; out.push(w); }
        });
      }
    });
  });
  return out;
}

function chatbotResolverTela_(telaAtual) {
  const n = chatbotNormalizar_(telaAtual);
  if (!n) return 'projects';
  if (n.indexOf('box 6') >= 0 || n.indexOf('box6') >= 0 || n.indexOf('efetividade') >= 0 || n.indexOf('kpi') >= 0) return 'box6';
  if (n.indexOf('plano') >= 0 || n.indexOf('box 5') >= 0 || n.indexOf('box5') >= 0 || n.indexOf('actions') >= 0) return 'actions';
  if (n.indexOf('gerencial') >= 0 || n.indexOf('dashboard') >= 0 || n === 'gestao') return 'gestao';
  if (n.indexOf('governanca') >= 0) return 'governanca';
  if (n.indexOf('pulso') >= 0) return 'pulso';
  if (n.indexOf('financ') >= 0) return 'finance';
  if (n.indexOf('historic') >= 0) return 'history';
  return 'projects';
}

function chatbotEhFollowUp_(mensagemNorm, historico) {
  if (!Array.isArray(historico) || !historico.length) return false;
  const words = mensagemNorm ? mensagemNorm.split(' ') : [];
  const tokens = chatbotTokenizar_(mensagemNorm);
  if (words.length > 0 && words.length <= 3 && tokens.length > 0) return true;
  if (/^(e se|e o|e a|e os|e as|mas |entao |disso |nisso |dele |dela )/.test(mensagemNorm)) return true;
  return /\b(acima|anterior|como assim|nao entendi|pode detalhar|explique melhor|me de um exemplo|nesse caso|nisso|disso|isso|isto|desse|dessa|nesse|nessa|nele|nela)\b/.test(mensagemNorm);
}

function chatbotEhPerguntaAnalitica_(normQuery, topChunk) {
  if (topChunk && topChunk.analytical === true) return true;
  return /\b(pondera|ponderacao|ponderado|peso|pesos|progressivo|composicao|formula|calcula|calculo|equacao|numerador|denominador|como funciona|como e feito|diferenca|comparar|exemplo|pontinho|ponto a ponto|detalh|criterio|criterios|regra|regras|limiar|teto|parcial|rampa|tolerancia|aging|aderencia|criticidade|efetividade|inefetividade|healthscore|saude|volumetrico|media igual|curvas|delta0|governanca|parametro|ranking)\b/.test(normQuery);
}

function chatbotSelecionarContexto_(isGestao, telaAtual, mensagem, historico) {
  const viewKey = chatbotResolverTela_(telaAtual);
  const normMsg = chatbotNormalizar_(mensagem);
  const isFollowUp = chatbotEhFollowUp_(normMsg, historico);

  let queryText = mensagem;
  if (isFollowUp && Array.isArray(historico)) {
    const prevUsers = historico.filter(t => t && t.role === 'user' && t.text).slice(-1);
    if (prevUsers.length) queryText = prevUsers[0].text + ' ' + mensagem;
  }

  const normQuery = chatbotNormalizar_(queryText);
  const rawTokens = chatbotTokenizar_(queryText);
  const expanded = chatbotExpandirTokens_(rawTokens);
  const rawSet = Object.create(null);
  rawTokens.forEach(t => { rawSet[t] = true; });

  const allChunks = typeof CHATBOT_KB_CHUNKS_ !== 'undefined' ? CHATBOT_KB_CHUNKS_ : [];
  const allowed = allChunks.filter(c => isGestao || !c.gestaoOnly);
  const allowedById = Object.create(null);
  allowed.forEach(c => { allowedById[c.id] = c; });

  const scored = allowed.map(chunk => {
    const idNorm = chatbotNormalizar_(String(chunk.id || '').replace(/-/g, ' '));
    const tagsNorm = chatbotNormalizar_(chunk.tags);
    const bodyNorm = chatbotNormalizar_(chunk.text);
    const tagWords = Object.create(null);
    tagsNorm.split(' ').forEach(w => { if (w) tagWords[w] = true; });
    const idWords = Object.create(null);
    idNorm.split(' ').forEach(w => { if (w) idWords[w] = true; });

    let score = 0;

    expanded.forEach(tok => {
      const weight = rawSet[tok] ? 2.5 : 1;
      if (idWords[tok]) score += 6 * weight;
      if (tagWords[tok]) score += 5 * weight;
      else if (tok.length >= 4 && tagsNorm.indexOf(tok) >= 0) score += 3 * weight;

      if (tok.length >= 4 && bodyNorm.indexOf(tok) >= 0) score += 2 * weight;
      else if (tok.length < 4 && new RegExp('(?:^|\\s)' + tok + '(?:$|\\s)').test(bodyNorm)) score += 2 * weight;
    });

    if (score > 0 && chunk.views && chunk.views.indexOf(viewKey) >= 0) {
      score += 2;
    }

    return { chunk: chunk, score: score };
  });

  scored.sort((a, b) => b.score - a.score);
  const positivos = scored.filter(x => x.score > 0);
  const maxTopics = CHATBOT_GEMINI_DEFAULTS_.maxContextTopics;
  const escolhidos = positivos.slice(0, maxTopics).map(x => x.chunk);
  const chosenIds = Object.create(null);
  escolhidos.forEach(c => { chosenIds[c.id] = true; });

  if (escolhidos.length && Array.isArray(escolhidos[0].related)) {
    let addedRelated = 0;
    for (let i = 0; i < escolhidos[0].related.length && addedRelated < 2; i++) {
      const relId = escolhidos[0].related[i];
      const relChunk = allowedById[relId];
      if (!relChunk || chosenIds[relChunk.id]) continue;
      if (escolhidos.length < maxTopics) {
        escolhidos.push(relChunk);
        chosenIds[relChunk.id] = true;
        addedRelated++;
      } else if (positivos[escolhidos.length - 1] && positivos[escolhidos.length - 1].score < 12) {
        const removed = escolhidos.pop();
        delete chosenIds[removed.id];
        escolhidos.push(relChunk);
        chosenIds[relChunk.id] = true;
        addedRelated++;
      }
    }
  }

  if (!escolhidos.length) {
    allowed.filter(c => c.views && c.views.indexOf(viewKey) >= 0).slice(0, 3).forEach(c => {
      escolhidos.push(c);
      chosenIds[c.id] = true;
    });
    if (!escolhidos.length) {
      allowed.slice(0, 3).forEach(c => {
        escolhidos.push(c);
        chosenIds[c.id] = true;
      });
    }
  }

  const topChunk = escolhidos.length ? escolhidos[0] : null;
  const isAnalytical = Boolean(isGestao && chatbotEhPerguntaAnalitica_(normQuery, topChunk));

  return {
    chunks: escolhidos,
    topScore: positivos.length ? positivos[0].score : 0,
    chunkIds: escolhidos.map(c => c.id),
    viewKey: viewKey,
    isFollowUp: isFollowUp,
    isAnalytical: isAnalytical
  };
}

function chatbotSystemPrompt_(isGestao, telaAtual, chunks, opts) {
  const options = opts || {};
  const isAnalytical = Boolean(isGestao && options.isAnalytical);
  const escopo = isGestao
    ? 'Perfil GESTÃO (acesso completo: Portfólio, Box 5, Box 6, PulseBoard, Dashboard Gerencial, Governança, Pulso Semanal e Financeiro).'
    : 'Perfil Líder (acesso restrito: NÃO revele detalhes, fórmulas nem parâmetros de Dashboard Gerencial, Governança, Financeiro ou Pulso Semanal; informe educadamente que são exclusivos do perfil GESTÃO).';

  const masterIndex = isGestao
    ? (typeof CHATBOT_KB_MASTER_INDEX_GESTAO_ !== 'undefined' ? CHATBOT_KB_MASTER_INDEX_GESTAO_ : '')
    : (typeof CHATBOT_KB_MASTER_INDEX_LIDER_ !== 'undefined' ? CHATBOT_KB_MASTER_INDEX_LIDER_ : '');

  const blocos = (chunks || []).map(c => '[' + c.id + ']\n' + c.text).join('\n\n');

  const estilo = isAnalytical
    ? [
        'Modo de resposta ANALÍTICO (pontinho por pontinho):',
        '- Como a pergunta envolve composição, fórmula, ponderação, peso ou regra de cálculo de indicador, explique de forma completa, clara e concisa usando exatamente os parâmetros e fórmulas vigentes na Governança viva abaixo.',
        '- Estruture a resposta com subtítulos curtos e bullets objetivos cobrindo: 1) Resumo objetivo; 2) Fórmula e composição (numerador, denominador, pesos e arredondamento); 3) Regras de borda e exceções (mês encerrado vs. em curso vs. futuro, omissões, tetos/parciais/overrides quando aplicável); 4) Exemplo numérico curto resolvido passo a passo até o resultado final (evite preâmbulos longos para não truncar).'
      ].join('\n')
    : 'Responda em português do Brasil, de forma curta, direta e prática (use no máximo 5 bullets em passos quando explicar um fluxo).';

  const regraFormatacao = [
    'FORMATAÇÃO OBRIGATÓRIA (o chat NÃO renderiza LaTeX):',
    '- NUNCA use $, $$, \\text{}, \\frac{}, \\left, \\right, \\times, \\rightarrow, \\max ou barras invertidas para matemática.',
    '- Escreva fórmulas em texto simples dentro de bloco cercado ``` ou crases `, usando símbolos Unicode (×, ÷, →, ≥, ≤). Ex.: `w(YYYY-MM) = 1 + MAX(0; (ano - 2026) × 12 + (mês - 6)) × passo`.'
  ].join('\n');

  const parts = [
    'Você é o Assistente A3 da Vértice OOH (Operações • Melhoria Contínua).',
    estilo,
    regraFormatacao,
    'Integridade rigorosa: use exclusivamente os fatos, fórmulas e parâmetros fornecidos abaixo; não invente botões, fórmulas nem dados individuais de projetos/planilhas.',
    escopo,
    'Tela atual: ' + String(telaAtual || 'Portfólio de projetos') + '.'
  ];

  if (isGestao && options.competenciaAtiva) {
    parts.push('Competência atualmente selecionada no Dashboard pelo gestor: ' + String(options.competenciaAtiva) + ' (use isso para contextualizar sua explicação quando relevante).');
  }
  if (masterIndex) {
    parts.push(masterIndex);
  }
  if (isGestao && options.govVivaText) {
    parts.push(options.govVivaText);
  }
  parts.push('Detalhamento dos tópicos mais relevantes:\n' + blocos);

  return parts.join('\n\n');
}

function chatbotHash_(str) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(str || ''), Utilities.Charset.UTF_8);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    const unsigned = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    hex += (unsigned < 16 ? '0' : '') + unsigned.toString(16);
  }
  return hex.slice(0, 24);
}

function chatbotLerCacheMulti_(cache, keys) {
  if (typeof cache.getAll === 'function') {
    return cache.getAll(keys) || {};
  }
  const res = {};
  keys.forEach(k => {
    const v = cache.get(k);
    if (v != null) res[k] = v;
  });
  return res;
}

function chatbotVerificarRateLimit_(email, cfg) {
  const cache = CacheService.getScriptCache();
  const userHash = chatbotHash_(String(email || 'anon').toLowerCase());
  const nowMs = Date.now();
  const minBucket = Math.floor(nowMs / 60000);
  const winBucket = Math.floor(nowMs / (CHATBOT_GEMINI_DEFAULTS_.cacheTtlSec * 1000));
  const minKey = 'a3rlm_' + userHash + '_' + minBucket;
  const winKey = 'a3rlw_' + userHash + '_' + winBucket;

  const vals = chatbotLerCacheMulti_(cache, [minKey, winKey]);
  const minCount = parseInt(vals[minKey] || '0', 10) || 0;
  const winCount = parseInt(vals[winKey] || '0', 10) || 0;

  if (minCount >= CHATBOT_GEMINI_DEFAULTS_.rateLimitPerMin || winCount >= cfg.rateLimitPer6h) {
    falhar_('LIMITE_EXCEDIDO', 'Limite temporário de consultas à IA atingido. Aguarde alguns instantes e tente novamente.');
  }

  cache.put(minKey, String(minCount + 1), 90);
  cache.put(winKey, String(winCount + 1), CHATBOT_GEMINI_DEFAULTS_.cacheTtlSec);
}

function chatbotExecutarFetchGemini_(url, apiKey, body) {
  let resp;
  try {
    resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'x-goog-api-key': apiKey
      },
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
  } catch (e) {
    falhar_('GEMINI_REDE', 'Falha de comunicação com a API Gemini.');
  }

  const code = resp.getResponseCode();
  const raw = resp.getContentText() || '';
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch (_) {}

  return { code: code, raw: raw, parsed: parsed };
}

function chatbotLerBraceArg_(str, startIdx) {
  if (!str || str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === '\\' && i + 1 < str.length) {
      i++;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { inner: str.slice(startIdx + 1, i), endIdx: i + 1 };
      }
    }
  }
  return null;
}

function chatbotLimparExpressaoLatex_(expr) {
  let s = String(expr || '').trim();
  if (!s) return '';

  s = s
    .replace(/\\(?:left|right)\b\s*/g, '')
    .replace(/\\_/g, '_')
    .replace(/\\(?:times|cdot)\b/g, ' × ')
    .replace(/\\div\b/g, ' ÷ ')
    .replace(/\\(?:rightarrow|to)\b/g, ' → ')
    .replace(/\\Rightarrow\b/g, ' ⇒ ')
    .replace(/\\(?:geq|ge)\b/g, ' ≥ ')
    .replace(/\\(?:leq|le)\b/g, ' ≤ ')
    .replace(/\\(?:neq|ne)\b/g, ' ≠ ')
    .replace(/\\approx\b/g, ' ≈ ')
    .replace(/\\pm\b/g, ' ± ')
    .replace(/\\max\b/g, 'MAX')
    .replace(/\\min\b/g, 'MIN')
    .replace(/\\quad\b|\\qquad\b|\\,|\\;|\\:/g, ' ');

  for (let pass = 0; pass < 6; pass++) {
    let changed = false;

    const textCmdRe = /\\(?:text|mathrm|mathbf|operatorname|mathcal|mathit)\s*\{/;
    const tm = textCmdRe.exec(s);
    if (tm) {
      const braceStart = tm.index + tm[0].length - 1;
      const parsed = chatbotLerBraceArg_(s, braceStart);
      if (parsed) {
        s = s.slice(0, tm.index) + parsed.inner + s.slice(parsed.endIdx);
        changed = true;
      }
    }

    const fracRe = /\\d?frac\s*\{/;
    const fm = fracRe.exec(s);
    if (fm) {
      const numBraceStart = fm.index + fm[0].length - 1;
      const numArg = chatbotLerBraceArg_(s, numBraceStart);
      if (numArg) {
        let denStart = numArg.endIdx;
        while (denStart < s.length && /\s/.test(s[denStart])) denStart++;
        const denArg = chatbotLerBraceArg_(s, denStart);
        if (denArg) {
          const a = chatbotLimparExpressaoLatex_(numArg.inner);
          const b = chatbotLimparExpressaoLatex_(denArg.inner);
          const wrapA = /[+\-×÷/\s]/.test(a) ? '(' + a + ')' : a;
          const wrapB = /[+\-×÷/\s]/.test(b) ? '(' + b + ')' : b;
          s = s.slice(0, fm.index) + wrapA + ' / ' + wrapB + s.slice(denArg.endIdx);
          changed = true;
        }
      }
    }

    if (!changed) break;
  }

  return s
    .replace(/\\([A-Za-z]+)/g, '$1')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+;/g, ';')
    .trim();
}

function chatbotLimparLatex_(texto) {
  let out = String(texto || '');
  if (!out) return '';

  // Protege marcadores monetários (ex.: R$ 0,00, US$ 50) para não parearem como $...$
  const moedas = [];
  out = out.replace(/\b(R|US|CA|AU|HK|NZ|SG)(\s*\$)/gi, (_, cur, sym) => {
    const token = '\u0001A3MOEDA_' + moedas.length + '\u0001';
    moedas.push(cur + sym);
    return token;
  });

  // Blocos $$...$$ viram blocos de fórmula cercados com ```
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
    const limpa = chatbotLimparExpressaoLatex_(expr);
    return limpa ? ('\n```\n' + limpa + '\n```\n') : '';
  });

  // Inline $...$ (apenas expressões matemáticas plausíveis)
  out = out.replace(/\$([^\n$]{1,140}?)\$/g, (full, expr) => {
    if (/^\s/.test(expr) || /\s$/.test(expr)) return full;
    const limpa = chatbotLimparExpressaoLatex_(expr);
    return limpa;
  });

  // Limpa comandos LaTeX soltos fora de $...$ caso o modelo emita sem delimitadores
  out = out
    .replace(/\\(?:left|right)\b\s*/g, '')
    .replace(/\\(?:times|cdot)\b/g, '×')
    .replace(/\\div\b/g, '÷')
    .replace(/\\(?:rightarrow|to)\b/g, '→')
    .replace(/\\Rightarrow\b/g, '⇒')
    .replace(/\\(?:geq|ge)\b/g, '≥')
    .replace(/\\(?:leq|le)\b/g, '≤')
    .replace(/\\(?:neq|ne)\b/g, '≠');

  out = out.replace(/\u0001A3MOEDA_(\d+)\u0001/g, (_, idx) => moedas[Number(idx)] || 'R$');
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

function chamarGeminiApi_(systemText, historyList, userMessage, overrideOpts) {
  const cfg = chatbotGeminiConfig_();
  const opts = overrideOpts || {};
  const apiKey = String(opts.apiKey || cfg.apiKey || '').trim();
  if (!apiKey) {
    falhar_('GEMINI_SEM_CHAVE', 'Configure a chave executando configurarChaveGemini("SUA_CHAVE") ou defina GEMINI_API_KEY nas Propriedades do Script.');
  }

  const model = String(opts.model || cfg.model || CHATBOT_GEMINI_DEFAULTS_.model).trim();
  const maxOutputTokens = chatbotClampInt_(opts.maxOutputTokens, 20, 2600, cfg.maxOutputTokens);
  const temperature = typeof opts.temperature === 'number' ? opts.temperature : CHATBOT_GEMINI_DEFAULTS_.temperature;
  const disableThinking = opts.disableThinking !== false;
  const thinkingLevel = String(opts.thinkingLevel || CHATBOT_GEMINI_DEFAULTS_.thinkingLevelPadrao || 'minimal').trim().toLowerCase();

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent';

  const contents = [];
  if (Array.isArray(historyList) && historyList.length) {
    historyList.slice(-CHATBOT_GEMINI_DEFAULTS_.maxHistoryTurns).forEach(turn => {
      if (!turn || !turn.text) return;
      contents.push({
        role: turn.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(turn.text).slice(0, CHATBOT_GEMINI_DEFAULTS_.maxHistoryChars) }]
      });
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: String(userMessage).slice(0, CHATBOT_GEMINI_DEFAULTS_.maxUserChars) }]
  });

  const genConfig = {
    temperature: temperature,
    maxOutputTokens: maxOutputTokens
  };
  if (disableThinking) {
    if (/^gemini-2\.5-/i.test(model)) {
      genConfig.thinkingConfig = { thinkingBudget: thinkingLevel === 'low' ? 512 : 0 };
    } else if (/^gemini-[3-9]/i.test(model)) {
      genConfig.thinkingConfig = { thinkingLevel: thinkingLevel };
    }
  }

  const body = {
    systemInstruction: {
      parts: [{ text: String(systemText || '') }]
    },
    contents: contents,
    generationConfig: genConfig
  };

  let res = chatbotExecutarFetchGemini_(url, apiKey, body);
  if (res.code === 400 && genConfig.thinkingConfig) {
    const errTxt = String((res.parsed && res.parsed.error && res.parsed.error.message) || res.raw || '');
    if (/thinkingConfig|thinkingBudget|thinkingLevel/i.test(errTxt)) {
      delete body.generationConfig.thinkingConfig;
      res = chatbotExecutarFetchGemini_(url, apiKey, body);
    }
  }

  const code = res.code;
  const parsed = res.parsed;

  if (code === 401 || code === 403) {
    falhar_('GEMINI_AUTH', 'Chave da API Gemini inválida ou sem permissão.');
  }
  if (code === 429) {
    falhar_('GEMINI_QUOTA', 'Cota temporária da API Gemini atingida. Tente novamente em instantes.');
  }
  if (code === 404) {
    falhar_('GEMINI_MODEL', 'Modelo Gemini indisponível: ' + model);
  }
  if (code < 200 || code >= 300) {
    const apiMsg = (parsed && parsed.error && parsed.error.message ? parsed.error.message : res.raw.slice(0, 220))
      .replace(apiKey, '[REDACTED]');
    falhar_('GEMINI_HTTP_' + code, 'Gemini API (' + code + '): ' + apiMsg);
  }

  const cand = parsed && parsed.candidates && parsed.candidates[0];
  const parts = cand && cand.content && cand.content.parts ? cand.content.parts : [];
  const rawText = parts
    .filter(p => p && !p.thought && p.text)
    .map(p => String(p.text))
    .join('')
    .trim();
  const text = chatbotLimparLatex_(rawText);

  if (!text) {
    falhar_('GEMINI_EMPTY', 'O modelo não retornou texto na resposta.');
  }

  const usage = parsed && parsed.usageMetadata ? parsed.usageMetadata : {};
  return {
    text: text,
    model: model,
    source: 'gemini',
    cached: false,
    truncated: Boolean(cand && cand.finishReason === 'MAX_TOKENS'),
    tokens: {
      input: Number(usage.promptTokenCount || 0),
      output: Number(usage.candidatesTokenCount || 0),
      total: Number(usage.totalTokenCount || 0)
    }
  };
}

function chatbotAutorizarUsuario_() {
  const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos']);
  const usuario = autenticar_(t.Usuarios);
  const isGestao = usuario.perfil === 'GESTAO';
  const habilitado = typeof usuarioTemInstanciaHabilitada_ === 'function'
    ? usuarioTemInstanciaHabilitada_(usuario, t.Projetos, t.Acessos)
    : (isGestao || (t.Projetos || []).filter(p => Boolean(permissao_(usuario, p.projeto_id, t.Acessos || []))).length > 0);
  if (!habilitado) {
    falhar_('ACESSO_NEGADO', 'Sua conta não está habilitada em nenhuma instância da plataforma. Contate a equipe de melhoria contínua.');
  }
  return { usuario: usuario, isGestao: isGestao };
}

function chatbotUsuarioHabilitadoDoGet_() {
  invalidarCacheTabelas_();
  try {
    if (typeof demoResolverContextoExec_ === 'function') demoResolverContextoExec_();
    chatbotAutorizarUsuario_();
    return true;
  } catch (_) {
    return false;
  } finally {
    invalidarCacheTabelas_();
  }
}

/**
 * RPC chamada pelo Assistente A3 para perguntas com IA (com Micro-RAG, Cache 6h e Rate Limit).
 */
function perguntarChatbotIA(payload) {
  return resposta_(() => {
    const auth = chatbotAutorizarUsuario_();
    const usuario = auth.usuario;
    const isGestao = auth.isGestao;

    const req = payload && typeof payload === 'object' ? payload : {};
    const mensagem = String(req.mensagem || '').trim();
    if (!mensagem) falhar_('MENSAGEM_VAZIA', 'Informe uma pergunta.');

    const cfg = chatbotGeminiConfig_();
    if (!cfg.apiKey) {
      falhar_('GEMINI_SEM_CHAVE', 'Configure a chave executando configurarChaveGemini("SUA_CHAVE") ou defina GEMINI_API_KEY nas Propriedades do Script.');
    }

    const historico = Array.isArray(req.historico) ? req.historico : [];
    const ctx = chatbotSelecionarContexto_(isGestao, req.telaAtual || '', mensagem, historico);
    const isFollowUp = req.forceStandalone ? false : ctx.isFollowUp;
    const normMsg = chatbotNormalizar_(mensagem);

    let competenciaAtiva = '';
    if (isGestao && req.competenciaAtiva) {
      const rawComp = String(req.competenciaAtiva).trim();
      if (rawComp === 'TODOS' || /^\d{4}-(?:0[1-9]|1[0-2])$/.test(rawComp)) {
        competenciaAtiva = rawComp;
      }
    }

    const govViva = (isGestao && typeof chatbotMontarGovernancaViva_ === 'function')
      ? chatbotMontarGovernancaViva_()
      : { hash: 'L', text: '' };
    const kbVer = typeof CHATBOT_KB_VERSION_ !== 'undefined' ? CHATBOT_KB_VERSION_ : 'v1';

    let cache = null;
    let cacheKey = '';
    if (!isFollowUp && normMsg) {
      cache = CacheService.getScriptCache();
      const cacheParts = [
        kbVer,
        cfg.cacheEpoch,
        isGestao ? 'G' : 'L',
        isGestao ? String(govViva.hash || 'DEFAULT') : 'L',
        isGestao ? (competenciaAtiva || '-') : '-',
        normMsg,
        ctx.chunkIds.join(',')
      ];
      cacheKey = 'a3g_' + chatbotHash_(cacheParts.join('|'));
      const hitRaw = cache.get(cacheKey);
      if (hitRaw) {
        try {
          const hit = JSON.parse(hitRaw);
          if (hit && hit.text) {
            return {
              text: hit.text,
              model: hit.model || cfg.model,
              source: 'cache',
              cached: true
            };
          }
        } catch (_) {}
      }
    }

    chatbotVerificarRateLimit_(usuario.email, cfg);

    const systemText = chatbotSystemPrompt_(isGestao, req.telaAtual || '', ctx.chunks, {
      isAnalytical: ctx.isAnalytical,
      govVivaText: govViva.text,
      competenciaAtiva: competenciaAtiva
    });
    const histParaApi = isFollowUp ? historico.slice(-CHATBOT_GEMINI_DEFAULTS_.maxHistoryTurns) : [];
    const thinkingLevel = ctx.isAnalytical
      ? (cfg.thinkingLevelOverride || CHATBOT_GEMINI_DEFAULTS_.thinkingLevelAnalitico)
      : CHATBOT_GEMINI_DEFAULTS_.thinkingLevelPadrao;
    const maxTokens = ctx.isAnalytical
      ? Math.max(cfg.maxOutputTokens, CHATBOT_GEMINI_DEFAULTS_.maxOutputTokensAnalitico)
      : cfg.maxOutputTokens;
    const res = chamarGeminiApi_(systemText, histParaApi, mensagem, {
      thinkingLevel: thinkingLevel,
      maxOutputTokens: maxTokens
    });

    if (cache && cacheKey && res && res.text) {
      try {
        cache.put(cacheKey, JSON.stringify({ text: res.text, model: res.model }), CHATBOT_GEMINI_DEFAULTS_.cacheTtlSec);
      } catch (_) {}
    }

    return res;
  });
}

/**
 * Configura a GEMINI_API_KEY nas ScriptProperties (nunca no código-fonte),
 * remove propriedades legadas do Vertex AI e testa a conexão.
 */
function configurarChaveGemini(apiKey, modeloOpcional) {
  exigirTecnico_();
  const cleanKey = String(apiKey || '').trim();
  if (cleanKey.length < 20 || /\s/.test(cleanKey)) {
    falhar_('CHAVE_INVALIDA', 'Informe uma GEMINI_API_KEY válida (sem espaços e com pelo menos 20 caracteres).');
  }

  const props = PropertiesService.getScriptProperties();
  props.setProperty('GEMINI_API_KEY', cleanKey);

  const modeloLimpo = String(modeloOpcional || '').trim();
  if (modeloLimpo) {
    props.setProperty('GEMINI_MODEL', modeloLimpo);
  } else if (!props.getProperty('GEMINI_MODEL')) {
    props.setProperty('GEMINI_MODEL', CHATBOT_GEMINI_DEFAULTS_.model);
  }

  props.deleteProperty('VERTEX_PROJECT_ID');
  props.deleteProperty('VERTEX_LOCATION');
  props.deleteProperty('VERTEX_MODEL');

  const teste = testarConexaoChatbotGemini();
  const masked = chatbotMascararChave_(cleanKey);
  Logger.log('GEMINI_API_KEY configurada (' + masked + ') com modelo: ' + teste.model);
  return {
    ok: true,
    maskedKey: masked,
    model: teste.model,
    text: teste.text,
    usage: teste.usage
  };
}

/**
 * Remove a GEMINI_API_KEY das ScriptProperties.
 */
function removerChaveGemini() {
  exigirTecnico_();
  PropertiesService.getScriptProperties().deleteProperty('GEMINI_API_KEY');
  Logger.log('GEMINI_API_KEY removida das Propriedades do Script.');
  return { ok: true, configured: false };
}

/**
 * Exibe status atual da configuração Gemini sem expor a chave.
 */
function statusConfigChatbotGemini() {
  exigirTecnico_();
  const cfg = chatbotGeminiConfig_();
  const info = {
    configured: Boolean(cfg.apiKey),
    maskedKey: chatbotMascararChave_(cfg.apiKey),
    model: cfg.model,
    maxOutputTokens: cfg.maxOutputTokens,
    rateLimitPer6h: cfg.rateLimitPer6h
  };
  Logger.log(JSON.stringify(info));
  return info;
}

/**
 * Invalida todo o cache compartilhado do chatbot incrementando a época do cache.
 */
function limparCacheChatbot() {
  exigirTecnico_();
  const epoch = String(Date.now());
  PropertiesService.getScriptProperties().setProperty('GEMINI_CACHE_EPOCH', epoch);
  Logger.log('Cache do chatbot invalidado (epoch ' + epoch + ').');
  return { ok: true, cacheEpoch: epoch };
}

function chatbotPontuarModeloEconomia_(id) {
  const s = String(id || '').toLowerCase();
  const isPreview = /preview|exp/.test(s) ? 1 : 0;
  let tier = 40;
  if (/flash-lite/.test(s)) tier = 0;
  else if (/flash-8b/.test(s)) tier = 10;
  else if (/flash/.test(s)) tier = 20;
  else if (/gemma/.test(s)) tier = 30;

  const verMatch = s.match(/gemini-(\d+)(?:\.(\d+))?/);
  const verScore = verMatch
    ? (Number(verMatch[1] || 0) * 100 + Number(verMatch[2] || 0))
    : (/latest/.test(s) ? 90 : 0);

  return { tier: tier + isPreview, verScore: verScore };
}

function chatbotListarModelosGemini_(apiKey) {
  let resp;
  try {
    resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
      method: 'get',
      headers: {
        'x-goog-api-key': apiKey
      },
      muteHttpExceptions: true
    });
  } catch (_) {
    return [];
  }

  const code = resp.getResponseCode();
  if (code === 401 || code === 403) {
    falhar_('GEMINI_AUTH', 'Chave da API Gemini inválida ou sem permissão.');
  }
  if (code < 200 || code >= 300) {
    return [];
  }

  let parsed = null;
  try { parsed = JSON.parse(resp.getContentText() || ''); } catch (_) {}
  const list = parsed && Array.isArray(parsed.models) ? parsed.models : [];

  const elegiveis = [];
  list.forEach(m => {
    const methods = m && Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
    if (methods.indexOf('generateContent') < 0) return;
    const id = String(m.name || '').replace(/^models\//, '').trim();
    if (!/^gemini-/i.test(id)) return;
    if (/embedding|tts|image|audio|live|robotics|computer-use|aqa|vision/i.test(id)) return;
    elegiveis.push(id);
  });

  elegiveis.sort((a, b) => {
    const pa = chatbotPontuarModeloEconomia_(a);
    const pb = chatbotPontuarModeloEconomia_(b);
    if (pa.tier !== pb.tier) return pa.tier - pb.tier;
    if (pa.verScore !== pb.verScore) return pb.verScore - pa.verScore;
    return a < b ? -1 : (a > b ? 1 : 0);
  });

  return elegiveis;
}

/**
 * Testa a conexão na Gemini Developer API descobrindo automaticamente o modelo
 * mais econômico disponível para a chave cadastrada.
 */
function testarConexaoChatbotGemini() {
  exigirTecnico_();
  const cfg = chatbotGeminiConfig_();
  if (!cfg.apiKey) {
    falhar_('GEMINI_SEM_CHAVE', 'Configure a chave executando configurarChaveGemini("SUA_CHAVE") ou defina GEMINI_API_KEY nas Propriedades do Script.');
  }

  const descobertos = chatbotListarModelosGemini_(cfg.apiKey);
  if (descobertos.length) {
    Logger.log('Modelos elegíveis descobertos (ordem de economia): ' + descobertos.slice(0, 8).join(', '));
  }

  const seen = Object.create(null);
  const candidatos = [];
  const pushModel = m => {
    const clean = String(m || '').trim();
    if (clean && !seen[clean]) {
      seen[clean] = true;
      candidatos.push(clean);
    }
  };

  if (!descobertos.length || descobertos.indexOf(cfg.model) >= 0) {
    pushModel(cfg.model);
  }
  descobertos.forEach(pushModel);
  CHATBOT_GEMINI_DEFAULTS_.fallbackModels.forEach(pushModel);

  const erros = [];
  for (let i = 0; i < candidatos.length; i++) {
    const model = candidatos[i];
    try {
      const res = chamarGeminiApi_(
        'Responda em uma frase curta em português confirmando que o Assistente A3 está conectado.',
        [],
        'Teste de conexão',
        { model: model, maxOutputTokens: 40, disableThinking: true }
      );
      if (model !== cfg.model) {
        PropertiesService.getScriptProperties().setProperty('GEMINI_MODEL', model);
      }
      Logger.log('SUCESSO Gemini! Modelo: ' + res.model);
      Logger.log('Resposta: ' + res.text);
      Logger.log('Tokens: ' + JSON.stringify(res.tokens));
      return {
        ok: true,
        model: res.model,
        text: res.text,
        usage: res.tokens
      };
    } catch (e) {
      if (e && e.codigoA3 === 'GEMINI_AUTH') {
        throw e;
      }
      erros.push(model + ' -> ' + (e && e.message ? e.message : String(e)));
    }
  }

  Logger.log('Nenhum modelo Gemini respondeu:\n' + erros.join('\n'));
  falhar_('GEMINI_SEM_MODELO', 'Nenhum modelo Gemini respondeu. Veja o log com os detalhes.');
}
