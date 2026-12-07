/**
 * Base de Conhecimento Modular e Governança Viva do Assistente A3.
 *
 * Contém:
 * - CHATBOT_KB_VERSION_: versão da KB para invalidação automática do CacheService.
 * - CHATBOT_SYNONYMS_: grupos expandidos de sinônimos (UI + matemática/indicadores).
 * - CHATBOT_KB_MASTER_INDEX_LIDER_ / CHATBOT_KB_MASTER_INDEX_GESTAO_: índices compactos por perfil.
 * - CHATBOT_KB_CHUNKS_: blocos detalhados por tópico (com fórmulas, bordas e exemplos numéricos).
 * - chatbotMontarGovernancaViva_(): injeta parâmetros e fórmulas vigentes da Governança (em cache por hash).
 */

const CHATBOT_KB_VERSION_ = '2026-11-27-v3';

const CHATBOT_SYNONYMS_ = Object.freeze([
  ['ponderacao', 'ponderado', 'ponderada', 'peso', 'pesos', 'progressivo', 'progressivos', 'passo', 'proporcional', 'fator', 'composicao', 'calculo', 'calcular', 'formula', 'equacao', 'numerador', 'denominador', 'media', 'arredondamento'],
  ['box6', 'kpi', 'kpis', 'indicador', 'indicadores', 'meta', 'metas', 'medicao', 'medicoes', 'resultado', 'resultados', 'atingimento', 'cobertura', 'efetividade', 'farol', 'semaforo', 'cor', 'verde', 'amarelo', 'vermelho', 'tolerancia', 'rampa', 'ancora', 'tendencia', 'composta', 'zero', 'omissao'],
  ['box5', 'acao', 'acoes', 'tarefa', 'entrega', 'atividade', 'plano', 'execucao', 'conclusao', 'avanco', 'fisico', 'curvas', 'curva', 'descartar', 'descartada'],
  ['prazo', 'prazos', 'data', 'vencimento', 'atraso', 'atrasada', 'vencida', 'vencidas', 'replanejar', 'replanejamento', 'aderencia', 'aging', 'baseline', 'original', 'antecipada', 'antecipadas', 'aprovacao', 'solicitacao', 'solicitar', 'aprovar', 'recusar', 'pendente'],
  ['saude', 'health', 'healthscore', 'score', 'nota', 'saudavel', 'atencao', 'critico', 'parcial', 'teto', 'penalidade', 'faixa'],
  ['efetividade', 'inefetividade', 'baixa', 'tracao', 'conversao', 'matriz', 'provisorio', 'sinal', 'esforco'],
  ['criticidade', 'priorizacao', 'ranking', 'ordenacao', 'radar', 'vazio', 'omissao', 'penalidade'],
  ['volumetrico', 'igual', 'delta0', 'sheets', 'conciliacao', 'countifs', 'sumifs', 'camada', 'variavel', 'parametro', 'curadoria', 'classificacao', 'moeda', 'operacional', 'financeiro'],
  ['governanca', 'regra', 'regras', 'planilha', 'trigger', 'triggers', 'motor', 'snapshot', 'versao', 'restaurar', 'simular'],
  ['financeiro', 'dinheiro', 'custo', 'saving', 'capex', 'opex', 'orcamento', 'valor', 'receita', 'premissa', 'trava', 'cascata', 'natureza', 'apuracao', 'fin'],
  ['friday', 'integracao', 'exportar', 'sincronizar', 'enviar', 'board', 'quadro', 'token', 'workspace'],
  ['pulso', 'newsletter', 'resumo', 'semanal', 'email', 'notificacao', 'alerta', 'silencio'],
  ['acesso', 'permissao', 'bloqueado', 'editar', 'perfil', 'gestao', 'usuario', 'login', 'lider', 'lideres', 'pessoas', 'carteira'],
  ['projeto', 'portfolio', 'situacao', 'status', 'suspenso', 'concluido', 'ciclo'],
  ['historico', 'log', 'comentario', 'timeline', 'auditoria', 'alteracao', 'mudanca', 'reconstrucao', 'fotografia'],
  ['atalho', 'teclado', 'ctrl', 'ctrlk', 'alt', 'alth', 'buscar', 'pesquisar', 'comando', 'paleta', 'mascote', 'tema', 'escuro', 'claro', 'drawer', 'csv', 'cards'],
  ['remover', 'excluir', 'apagar', 'deletar', 'descartar', 'descartada', 'cancelar'],
  ['preditiva', 'preditivas', 'medida', 'execucao', 'ranking'],
  ['manual', 'sobrescrever', 'override', 'definitivo', 'manter', 'herdar', 'sustentar', 'avaliacao', 'assinatura']
]);

const CHATBOT_KB_MASTER_INDEX_LIDER_ = [
  'MAPA DO PERFIL LÍDER (EDIÇÃO):',
  '- Portfólio: atualizar situação do projeto (A confirmar, Não iniciado, Em andamento, Concluído, Suspenso) com justificativa. Concluído trava edições.',
  '- Box 5 (Plano de ação): criar ações (dia/mês/a definir), atualizar status/avanço %/responsáveis/evidência/comentário, concluir (exige data efetiva <= hoje), replanejar/solicitar alteração de prazo (preserva baseline original), remover/descartar com justificativa (>20% gera alerta).',
  '- Box 6 (Efetividade): lançar medições mensais (Enter salva, Ctrl+Enter salva e avança), definir o período de medição do seu projeto, trocar modo de avaliação para Manual com justificativa, marcar Meta alcançada em definitivo (herança automática), registrar execução mensal de Medidas Preditivas.',
  '- PulseBoard & Histórico: conectar token, validar workspace, enviar ações do Box 5 e consultar histórico por ação ou projeto.',
  '- Interface: Ctrl+K (paleta de busca), Alt+H (Assistente), Esc (fecha), tema Claro/Escuro, arrastar/resetar mascote.'
].join('\n');

const CHATBOT_KB_MASTER_INDEX_GESTAO_ = [
  'MAPA MESTRE DOS INDICADORES E MÓDULOS (PERFIL GESTÃO):',
  '1) conclusao_plano = (Acoes_Concluidas / Acoes_Validas) * 100 [1 casa].',
  '2) avanco_medio = Soma_Percentuais_Mensurados / Acoes_Validas [1 casa; A confirmar/sem % = 0%].',
  '3) taxa_vencidas = (Acoes_Vencidas / Acoes_Com_Prazo) * 100 [1 casa; sem prazo fora do denominador; Pausada não vence].',
  '4) aderencia_prazo_original = (Acoes_No_Prazo_Original / Acoes_Avaliaveis_Prazo_Original) * 100 [1 casa; baseline preservado].',
  '5) atingimento_kpi = (Peso_KPIs_Na_Meta / Peso_KPIs_Elegiveis_Meta) * 100 [1 casa; ponderação progressiva a partir de jun/2026 em TODOS; mês encerrado penaliza omissão].',
  '6) cobertura_box6 = (KPIs_Registrados / KPIs_Previstos) * 100  |  cobertura_avaliacao_kpi = (KPIs_Avaliados / KPIs_Previstos) * 100.',
  '7) atingimento_preditiva = (Preditivas_Na_Meta / Preditivas_Avaliadas) * 100 [sem ponderação progressiva].',
  '8) indice_efetividade = (Acoes_Concluidas / Acoes_Validas) * (1 - atingimento_kpi/100) * 100 [menor é melhor; esforço sem resultado].',
  '9) indice_saude (0-100, 0 casas) = Box 5 (45%: 60% conclusão + 40% avanço - MIN(25; taxa_vencidas*0,5)) + Box 6 (55%: Verde 100% + Amarelo*B6_PESO_AMARELO_SAUDE); teto sem Box 6 = HS_TETO_SEM_BOX6 (60); só Box 6 = máx 55.',
  '10) score_criticidade (menor é melhor) = Vermelho*100 + Vencida*25 + Amarelo*10 + Omissão*CRIT_PESO_OMISSAO_KPI(40) + SemPrazo*15 + AConfirmar*12 + PlanoVazio*80.',
  '11) Farol automático Box 6: rampa 35% (1º mês) / 18% (2º) / 10% (3º+), metas compostas (pior vence), override GovMetadadosBox6 e curadoria financeira.',
  '12) Outros: Volumétrico (Delta=0 Sheets) vs Média Igual; Curva S Física & Reconstrução Histórica; Ranking de Líderes; Aprovação de Prazo; Pulso Semanal; Financeiro Ampliado + trava FIN_LIBERAR_CAIXAS.'
].join('\n');

const CHATBOT_KB_CHUNKS_ = Object.freeze([
  /* ================= PERFIL LÍDER (gestaoOnly: false) ================= */
  {
    id: 'lider-visao-geral',
    gestaoOnly: false,
    analytical: false,
    views: ['projects', 'actions', 'box6'],
    related: ['lider-situacao-projeto', 'lider-adicionar-acao', 'lider-box6-medicao'],
    tags: 'lider lideres permissao edicao bloqueio concluido portfolio box5 box6 friday gestao somente leitura',
    text: 'Perfil Líder (EDIÇÃO) gerencia os projetos vinculados à sua conta no Portfólio, Plano de Ação (Box 5), KPIs e Medidas Preditivas (Box 6) e integração Friday. Regra crítica: ao alterar a situação do projeto para "Concluído", edições de estrutura e execução ficam bloqueadas automaticamente (modo somente leitura). Módulos executivos (Dashboard Gerencial, Governança, Pulso Semanal e Financeiro) são exclusivos do perfil GESTÃO.'
  },
  {
    id: 'lider-situacao-projeto',
    gestaoOnly: false,
    analytical: false,
    views: ['projects'],
    related: ['lider-visao-geral', 'lider-friday-atalhos'],
    tags: 'portfolio situacao status projeto confirmar nao iniciado andamento concluido suspenso justificativa',
    text: 'Portfólio de Projetos: pelo modal "Atualizar situação", o líder escolhe entre A confirmar, Não iniciado, Em andamento, Concluído e Suspenso. O campo de justificativa é obrigatório e fica auditado no histórico oficial com autor e data/hora. Só marque "Concluído" após encerrar todos os lançamentos do Box 5 e Box 6, pois o projeto passa a somente leitura.'
  },
  {
    id: 'lider-adicionar-acao',
    gestaoOnly: false,
    analytical: false,
    views: ['actions', 'projects'],
    related: ['lider-atualizar-acao', 'lider-replanejar-prazo'],
    tags: 'box5 plano acao adicionar nova criar incluir entrega responsavel motivo prazo dia mes texto definir',
    text: 'Adicionar ação no Box 5: dentro do projeto, clique em "Adicionar ação +". Campos obrigatórios: Ação/entrega, Responsáveis e Motivo da inclusão (Detalhamento é opcional, mas recomendado). Escolha o tipo de prazo: Data exata (DIA), Mês/ano (MES) ou A definir (TEXTO). A ação nasce com status "Não iniciada" e 0%. Sempre que possível defina prazo para evitar alertas de ação sem prazo.'
  },
  {
    id: 'lider-atualizar-acao',
    gestaoOnly: false,
    analytical: false,
    views: ['actions'],
    related: ['lider-replanejar-prazo', 'lider-remover-acao', 'fluxo-aprovacao-prazo'],
    tags: 'box5 atualizar editar acao status avanco percentual responsavel responsaveis trocar alterar evidencia link comentario concluir data efetiva pausada',
    text: 'Atualizar ação no Box 5: clique na ação para abrir "Detalhes da ação" e editar Status (A confirmar, Não iniciada, Em andamento, Pausada, Concluída, Descartada), Avanço físico (0 a 100%), Responsáveis (pessoa ou equipe), Link de evidência (URL opcional) e Comentário da atualização (sempre obrigatório). Ao marcar como Concluída, exige Data efetiva de conclusão (não aceita data futura; é usada na aderência ao prazo original) e assume 100%. Ações Pausadas mantêm seu % de avanço e não entram como vencidas.'
  },
  {
    id: 'lider-replanejar-prazo',
    gestaoOnly: false,
    analytical: false,
    views: ['actions'],
    related: ['fluxo-aprovacao-prazo', 'lider-atualizar-acao'],
    tags: 'box5 replanejar prazo alterar data conflito edicao simultanea recarregar baseline original',
    text: 'Replanejar prazo e conflitos no Box 5: no modal da ação, marque "Definir ou alterar o prazo" (Data exata ou Mês/ano). O prazo original (baseline) nunca é apagado — ele continua preservado para auditoria e cálculo de Aderência ao Prazo Original. Em edição simultânea, se outro usuário salvar antes, a plataforma bloqueia sobrescrita e exibe o botão "Recarregar ação".'
  },
  {
    id: 'fluxo-aprovacao-prazo',
    gestaoOnly: false,
    analytical: false,
    views: ['actions', 'projects'],
    related: ['lider-replanejar-prazo', 'lider-atualizar-acao'],
    tags: 'aprovacao prazo solicitacao solicitar aprovar recusar cancelar pendente email gestor carteira',
    text: 'Fluxo de Aprovação de Alteração de Prazo: alterações de prazo solicitadas geram registro em SolicitacoesPrazo com status PENDENTE, APROVADA, REJEITADA ou CANCELADA, notificando o gestor da carteira por e-mail (com confirmação segura via token HMAC) e no painel da plataforma. O solicitante pode acompanhar ou cancelar uma solicitação pendente; se aprovada, o prazo_atual é atualizado mantendo o prazo_original (baseline) intacto e registrando evento PRAZO_APROVADO no histórico.'
  },
  {
    id: 'lider-remover-acao',
    gestaoOnly: false,
    analytical: false,
    views: ['actions'],
    related: ['lider-atualizar-acao', 'lider-friday-atalhos'],
    tags: 'box5 remover excluir apagar descartar descartada justificativa alerta 20%',
    text: 'Remover ou descartar ação no Box 5: você pode mudar o status para "Descartada" ou remover a ação do plano ativo informando justificativa obrigatória. Ações descartadas ou removidas saem dos denominadores de execução, permanecem auditáveis no histórico e, se ultrapassarem 20% do total (válidas + descartadas), geram alerta de excesso de descartes para a Gestão.'
  },
  {
    id: 'lider-box6-medicao',
    gestaoOnly: false,
    analytical: false,
    views: ['box6'],
    related: ['lider-box6-manual', 'lider-box6-preditiva'],
    tags: 'box6 kpi preencher medicao medicoes celula valor atalho enter ctrl shift fila descartados fora janela omissao periodo definir janela inicio fim',
    text: 'Preencher KPIs e período no Box 6: clique na célula do mês desejado, informe o Valor do período (ex.: 98%, 316 ou texto) e comentário opcional. Atalhos: Enter salva, Shift+Enter quebra linha e Ctrl+Enter salva e avança para a próxima célula. As gravações vão para uma fila automática sem travar a digitação. Líderes com permissão de edição também podem ajustar o período de medição do seu projeto pelo botão "Definir período". Também exibe indicadores descartados e períodos fora da janela. Importante: deixar KPI elegível vazio em mês já encerrado conta como omissão e penaliza o indicador e a Criticidade.'
  },
  {
    id: 'lider-box6-manual',
    gestaoOnly: false,
    analytical: false,
    views: ['box6'],
    related: ['lider-box6-medicao', 'lider-box6-preditiva'],
    tags: 'box6 manual farol override modo avaliacao justificativa meta alcancada definitivo herdar manter verde amarelo vermelho assinatura',
    text: 'Farol manual e Meta alcançada em definitivo (Box 6): na célula do mês, mude Modo de avaliação de Automático para Manual e escolha Meta atingida (verde), Próximo da meta (amarelo), Fora da meta (vermelho) ou Sem avaliação (justificativa opcional). Segurança: se o objetivo ou a regra do indicador mudar depois, a assinatura do override manual quebra e o sistema recalcula automaticamente. Em célula Verde, marcar "Meta alcançada em definitivo" faz os meses futuros sem registro herdarem Verde automaticamente (a herança é interrompida se algum mês posterior tiver valor real fora da meta).'
  },
  {
    id: 'lider-box6-preditiva',
    gestaoOnly: false,
    analytical: false,
    views: ['box6'],
    related: ['lider-box6-medicao', 'lider-box6-manual'],
    tags: 'box6 medida preditiva preditivas registrar corrigir execucao data efetiva evidencia comentario ranking lider',
    text: 'Medidas Preditivas no Box 6: além do valor da célula, salve qualquer medição pendente e clique em "Registrar / corrigir execução" (independente da cor ou valor). Informe se foi executada na competência, Data efetiva (não futura e dentro da competência), link de evidência opcional e comentário obrigatório. O ranking conta 1 execução válida por medida/competência para o líder do projeto.'
  },
  {
    id: 'lider-friday-atalhos',
    gestaoOnly: false,
    analytical: false,
    views: ['actions', 'history', 'projects'],
    related: ['lider-visao-geral', 'lider-atualizar-acao'],
    tags: 'friday token workspace video tutorial enviar historico comentarios timeline atalho ctrlk alth esc tema claro escuro mascote arrastar reset',
    text: 'PulseBoard, Histórico e Atalhos: conecte o token do PulseBoard, confira o workspace (há vídeo tutorial no modal) e envie ações do Box 5 acompanhando o status de envio. O histórico fica na aba "Comentários e histórico" de cada ação e no menu Histórico. Atalhos: Ctrl+K abre busca rápida, Alt+H abre/fecha o Assistente A3, Esc fecha modais/chat. Botões no topo alternam tema Claro/Escuro e "Atualizar dados"; o mascote pode ser arrastado e resetado em ⌖.'
  },

  /* ================= PERFIL GESTÃO — INDICADORES PONTO A PONTO (gestaoOnly: true) ================= */
  {
    id: 'dash-box6-ponderacao',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'box6'],
    related: ['dash-box6-tendencia-consolidada', 'dash-box6-farol-rampa', 'dash-health-score-formula'],
    tags: 'box6 ponderacao ponderado peso progressivo passo competencia mes encerrado em curso omissao atingimento_kpi denominador numerador jun 2026',
    text: [
      'PONDERAÇÃO DAS MEDIÇÕES DO BOX 6 (atingimento_kpi — "KPIs na Meta"):',
      '1) FÓRMULA OFICIAL: atingimento_kpi = ARRED((Peso_KPIs_Na_Meta / Peso_KPIs_Elegiveis_Meta) * 100; 1) — arredondamento half-away-from-zero com 1 casa decimal. Somente KPIs operacionais elegíveis (tipo=KPI e elegivel_consolidado=SIM) entram; Medidas Preditivas e linhas excluídas como financeiras não entram.',
      '2) PESO PROGRESSIVO DA COMPETÊNCIA: cada célula (indicador × mês) até o mês atual recebe peso(YYYY-MM) = 1 + MAX(0; (ano - 2026) * 12 + (mês - 6)) * B6_PESO_PROGRESSIVO_PASSO (padrão = 1). Na prática, com passo=1: até jun/2026 peso=1; jul/2026 peso=2; ago/2026 peso=3; set/2026 peso=4; out/2026 peso=5; nov/2026 peso=6; dez/2026 peso=7. Se B6_PESO_PROGRESSIVO_PASSO=0, todos os meses têm peso 1.',
      '3) REGRA DE ELEGIBILIDADE NO DENOMINADOR (mês encerrado vs. em curso vs. futuro):',
      '   - Mês encerrado (competência < mês atual): elegivel_meta = SIM para TODOS os KPIs previstos na janela, mesmo sem medição preenchida (omissão entra no denominador com peso cheio, puxando o atingimento para baixo).',
      '   - Mês em curso (competência == mês atual): elegivel_meta = SIM APENAS quando avaliado=SIM (preenchido e com farol verde/amarelo/vermelho). Meses ainda abertos sem medição não penalizam.',
      '   - Mês futuro (competência > mês atual): não entra no consolidado TODOS; em filtro específico de mês futuro retorna NULO.',
      '4) NUMERADOR E CORES: em atingimento_kpi, apenas farol Verde (good) soma em Peso_KPIs_Na_Meta. Amarelo (warn) e Vermelho (bad) contam 0 no numerador do atingimento_kpi (observação: no Índice de Saúde, o Amarelo ganha crédito parcial via B6_PESO_AMARELO_SAUDE, padrão 0,5).',
      '5) FILTRO DE COMPETÊNCIA ÚNICA vs. TODOS: ao filtrar um único mês (ex.: 2026-09), todos os registros têm o mesmo peso w, que se cancela (w/w), equivalendo a (Na Meta / Elegíveis) do mês. A ponderação progressiva diferencia os meses quando o filtro é "TODOS".',
      '6) EXEMPLO NUMÉRICO: 1 KPI operacional medido em jun/26 (Vermelho, peso 1), jul/26 (Verde, peso 2) e ago/26 (Verde, peso 3), estando em set/26 (mês em curso sem medição): Peso_Elegiveis = 1 + 2 + 3 = 6; Peso_Na_Meta = 0 + 2 + 3 = 5 → atingimento_kpi = (5/6)*100 = 83,3% (média simples seria 2/3 = 66,7%). Se avançar para out/26 e set/26 (peso 4, agora encerrado) continuar vazio: Peso_Elegiveis passa para 1+2+3+4 = 10 e Peso_Na_Meta segue 5 → cai para 50,0%.'
    ].join('\n')
  },
  {
    id: 'dash-box6-tendencia-consolidada',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'box6'],
    related: ['dash-box6-ponderacao', 'dash-box6-farol-rampa'],
    tags: 'box6 tendencia recente cor consolidada todos os meses media ponderada nota farol linha gerCorTendenciaRecenteBox6',
    text: [
      'COR CONSOLIDADA DA LINHA NO BOX 6 EM "TODOS" (Tendência Recente):',
      '1) CÁLCULO DA MÉDIA PONDERADA DA LINHA: entre os meses efetivamente avaliados (good, warn ou bad) até o mês atual, cada mês recebe nota Verde=1, Amarelo=0,5, Vermelho=0 e o mesmo peso progressivo w = 1 + MAX(0; meses desde jun/26) * passo. Calcula-se mediaPonderada = Soma(w * nota) / Soma(w).',
      '2) REGRA DE DECISÃO (prioriza o último mês avaliado + média ponderada):',
      '   - Se o último mês avaliado for Vermelho (bad) → farol consolidado é Vermelho (bad), mesmo com histórico verde.',
      '   - Se o último mês avaliado for Amarelo (warn) → Vermelho se mediaPonderada < 0,40; senão Amarelo (warn).',
      '   - Se o último mês avaliado for Verde (good) → Verde (good) se mediaPonderada >= 0,65; senão Amarelo (warn).',
      '   - Se nenhum mês tiver avaliação → Neutro (neutral).',
      '3) EXEMPLO NUMÉRICO: com passo=1, KPI teve jun/26 Vermelho (peso 1, nota 0), jul/26 Amarelo (peso 2, nota 0,5) e ago/26 Verde (peso 3, nota 1). Soma(w*nota) = 0 + 1 + 3 = 4; Soma(w) = 6; mediaPonderada = 0,667 >= 0,65 e último mês é Verde → consolidado Verde. Se jul/26 tivesse sido Vermelho (nota 0): Soma = 3/6 = 0,50 (< 0,65) → mesmo com ago/26 Verde, consolidado fica Amarelo.'
    ].join('\n')
  },
  {
    id: 'dash-box6-farol-rampa',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'box6'],
    related: ['dash-box6-ponderacao', 'dash-box6-tendencia-consolidada', 'lider-box6-manual'],
    tags: 'box6 farol automatico rampa tolerancia 35% 18% 10% ancora primeiro mes meta zero composta override manual assinatura',
    text: [
      'MOTOR DE FAROL AUTOMÁTICO DO BOX 6 (Rampa de Tolerância, Meta Zero e Metas Compostas):',
      '1) ÂNCORA DA RAMPA: o sistema encontra o 1º mês com valor real preenchido do projeto (b6PrimeiroMesRegistroProjeto_, ignorando células herdadas de "Meta alcançada em definitivo"; fallback = início da janela ou 2026-06).',
      '2) CURVA DE TOLERÂNCIA DO AMARELO (offset = meses desde a âncora):',
      '   - 1º mês (offset <= 0): B6_TOLERANCIA_MES_1 (padrão 35%).',
      '   - 2º mês (offset == 1): B6_TOLERANCIA_MES_2 (padrão 18%).',
      '   - 3º mês em diante (offset >= 2): B6_TOLERANCIA_PADRAO (padrão 10%).',
      '   - Precedência de override: tolerância explícita em GovMetadadosBox6 > tolerância na linha > rampa automática.',
      '3) CÁLCULO DO FAROL SIMPLES: calcula delta desfavorável (gte: meta - resultado; lte: resultado - meta). Se atendeu (delta <= 0, ou < 0 para > / < estrito) → Verde. Senão, compara delta com |meta| * tolRel: se dentro → Amarelo; se acima → Vermelho. Unidades incompatíveis entre objetivo e resultado geram Neutro.',
      '4) META ZERO: quando a meta numérica é 0, rampa relativa não se aplica (0 * % = 0). Só há Amarelo se existir tolerancia_zero_abs configurada na linha/Governança; sem ela, qualquer desvio de zero vai direto para Vermelho.',
      '5) METAS COMPOSTAS ("1 - ... / 2 - ..."): cada componente é avaliado individualmente e vence a PIOR classificação (se qualquer componente for Neutro → Neutro; senão Bad > Warn > Good).',
      '6) EXEMPLO NUMÉRICO: meta >= 100 (maior melhor), âncora em ago/26. No 1º mês (ago/26, tol 35%), resultado 70 tem distância 30 <= 35 → Amarelo. No 3º mês (out/26, tol 10%), o mesmo resultado 70 tem distância 30 > 10 → Vermelho (precisaria >= 90 para ficar Amarelo).'
    ].join('\n')
  },
  {
    id: 'dash-box6-cobertura-preditivas',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'box6'],
    related: ['dash-box6-ponderacao', 'dash-health-score-faixas-teto', 'lider-box6-preditiva'],
    tags: 'box6 cobertura medicao avaliacao preditiva preditivas placeholders sem resultado atingimento_preditiva cobertura_box6 cobertura_avaliacao_kpi',
    text: [
      'COBERTURA DE MEDIÇÃO/AVALIAÇÃO E MEDIDAS PREDITIVAS (Box 6):',
      '1) PLACEHOLDERS NÃO CONTAM COMO PREENCHIDOS: traços (-, –, —), "?", "A confirmar", "N/D", "N/A", "Pendente", "Sem dados", "Aguardando", "Em apuração" e "TBD" são tratados como vazios (não preenchidos).',
      '2) COBERTURA DE MEDIÇÃO (cobertura_box6) = (KPIs_Registrados / KPIs_Previstos) * 100 [1 casa]. Mede quantas células previstas na janela possuem algum valor válido digitado (mesmo sem cor de farol).',
      '3) COBERTURA DE AVALIAÇÃO (cobertura_avaliacao_kpi) = (KPIs_Avaliados / KPIs_Previstos) * 100 [1 casa]. Exige valor válido + farol classificado (good, warn ou bad). Usada nos critérios de confiança do Health Score e da Matriz de Efetividade.',
      '4) MEDIDAS PREDITIVAS (atingimento_preditiva) = (Preditivas_Na_Meta / Preditivas_Avaliadas) * 100 [1 casa]. Diferente dos KPIs: usa sempre avaliadas no denominador (não penaliza omissão no denominador) e NÃO aplica ponderação progressiva por competência.',
      '5) EXEMPLO NUMÉRICO: projeto com 10 observações de KPI previstas no período; 8 preenchidas, mas 1 está sem farol (Neutro por falta de regra): cobertura_box6 = 8/10 = 80,0%; cobertura_avaliacao_kpi = 7/10 = 70,0% (abaixo dos 80% mínimos, deixando Health Score e Efetividade como Parciais).'
    ].join('\n')
  },
  {
    id: 'dash-box6-classificacao-fin',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'governanca', 'box6'],
    related: ['dash-box6-ponderacao', 'dash-governanca-motor', 'dash-financeiro-trava'],
    tags: 'box6 classificacao operacional financeiro moeda percentual curadoria 1 clique GovMetadadosBox6 exclusao consolidado',
    text: [
      'CLASSIFICAÇÃO OPERACIONAL vs. FINANCEIRA NO BOX 6:',
      '1) POR QUE EXISTE: evitar que indicadores puramente financeiros (em R$, saving, CAPEX, OPEX, receita) distorçam o consolidado operacional ou fiquem expostos antes da liberação financeira.',
      '2) DETECÇÃO DE UNIDADE E TERMOS: analisa nome, objetivo, base e valores para classificar unidade em MOEDA (R$, US$, BRL, reais), PERCENTUAL (%) ou OPERACIONAL, e detecta termos financeiros (GER_FINANCEIRO_). Linhas iniciadas com "%" ou termos operacionais explícitos (ex.: "tempo efetivo", "rotina de gestão", "cronograma físico") são protegidas.',
      '3) PRECEDÊNCIA: override explícito em GovMetadadosBox6 (natureza_override ou incluir_consolidado) > metadado explícito na linha > classificação automática. Apenas linhas com incluirConsolidado=true (elegivel_consolidado=SIM) entram nas variáveis de Box 6.',
      '4) CURADORIA EM 1 CLIQUE: no painel de Governança, indicadores barrados apenas por menção a termo financeiro sem unidade monetária aparecem destacados para liberação rápida no consolidado.'
    ].join('\n')
  },
  {
    id: 'dash-health-score-formula',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-health-score-faixas-teto', 'dash-box6-ponderacao', 'dash-execucao-avanco'],
    tags: 'health score healthscore indice_saude saude formula composicao 45% 55% 60% 40% penalidade vencidas amarelo peso',
    text: [
      'COMPOSIÇÃO EXATA DO ÍNDICE DE SAÚDE (indice_saude / Health Score 0–100):',
      '1) COMPONENTE BOX 5 (peso 45%): Box5 = MAX(0; MIN(100; ((Acoes_Concluidas / Acoes_Validas) * 60) + ((Soma_Percentuais_Mensurados / Acoes_Validas) * 0,40) - MIN(25; Taxa_Vencidas * 0,5))).',
      '   - Conclusão (Acoes_Concluidas / Acoes_Validas) vale até 60 pts; Avanço Médio (Soma_Percentuais / Acoes_Validas) vale até 40 pts (já em escala 0–100 × 0,40); Penalidade de atraso subtrai metade da taxa de vencidas (Acoes_Vencidas / Acoes_Com_Prazo * 50), limitada a 25 pts.',
      '2) COMPONENTE BOX 6 (peso 55%): Box6 = MIN(100; ((Peso_KPIs_Na_Meta + (Peso_KPIs_Atencao * B6_PESO_AMARELO_SAUDE)) / Peso_KPIs_Elegiveis_Meta) * 100).',
      '   - Usa os mesmos pesos progressivos de competência e exige meses encerrados no denominador; KPIs amarelos recebem crédito parcial (padrão B6_PESO_AMARELO_SAUDE = 0,5 = 50%).',
      '3) FÓRMULA COMPLETA (com Box 5 e Box 6): indice_saude = ARRED((Box5 * 0,45) + (Box6 * 0,55); 0) [arredondado para inteiro de 0 a 100].',
      '4) EXEMPLO NUMÉRICO: projeto com 10 ações válidas, 6 concluídas (60%), soma de avanços = 750 (média 75%), 10 ações com prazo sendo 1 vencida (10%): Box5 = (0,6*60) + (75*0,40) - MIN(25; 0,1*50) = 36 + 30 - 5 = 61 pts → ×0,45 = 27,45. No Box 6: Peso_Elegiveis = 10, Peso_Na_Meta = 7, Peso_Atencao = 2 (peso amarelo 0,5): Box6 = ((7 + 2*0,5)/10)*100 = 80 pts → ×0,55 = 44,0. Total = ARRED(27,45 + 44,0; 0) = 71 pts (Atenção).'
    ].join('\n')
  },
  {
    id: 'dash-health-score-faixas-teto',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-health-score-formula', 'dash-box6-cobertura-preditivas'],
    tags: 'health score healthscore faixas saudavel 75 atencao 52 critico parcial teto 60 55 cobertura 80 dados insuficientes',
    text: [
      'FAIXAS, TETOS E DIAGNÓSTICO PARCIAL DO ÍNDICE DE SAÚDE:',
      '1) FAIXAS OFICIAIS: Saudável >= HS_SAUDAVEL (75 pts, verde); Atenção >= HS_ATENCAO (52 a 74 pts, amarelo); Crítico < 52 pts (vermelho).',
      '2) OS 4 CENÁRIOS DE DISPONIBILIDADE:',
      '   - Ambos os boxes presentes: cálculo pleno 45% Box 5 + 55% Box 6 (0–100 pts).',
      '   - Só Box 5 (sem KPIs exigíveis/avaliados no Box 6): nota = ARRED(MIN(HS_TETO_SEM_BOX6; Box5 * (HS_TETO_SEM_BOX6 / 100)); 0), teto padrão = 60 pts (rótulo "Parcial (s/ Box 6)").',
      '   - Só Box 6 (sem ações válidas no Box 5): nota = ARRED(MIN(100; Box6) * 0,55; 0), teto implícito = 55 pts (rótulo "Parcial (s/ Box 5)").',
      '   - Sem Box 5 e sem Box 6: retorna NULO ("Dados insuficientes").',
      '3) REGRA DO SELO "PARCIAL": ativa quando falta um dos boxes, falta avanço médio, há inconsistência cadastral, ou cobertura < HS_COBERTURA_MIN (80%) em Box 5 (Acoes_Mensuradas / Acoes_Validas) ou Box 6 (KPIs_Avaliados / KPIs_Previstos). Um projeto Parcial nunca recebe selo verde "Saudável": se ficar < 52 pts vira "Crítico (motivo)"; se >= 52 vira "Parcial (motivo)".',
      '4) EXEMPLO NUMÉRICO: projeto com 100% no Box 5 (0 vencidas) e sem nenhum KPI no Box 6: Box5 = 100 → escalado por 60/100 = 60 pts ("Parcial (s/ Box 6)", amarelo), nunca chega a 75.'
    ].join('\n')
  },
  {
    id: 'dash-execucao-avanco',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-curva-s-reconstrucao', 'dash-health-score-formula', 'lider-atualizar-acao'],
    tags: 'box5 execucao conclusao_plano avanco_medio acoes validas descartadas alerta 20% pausada a confirmar',
    text: [
      'EXECUÇÃO DO PLANO E AVANÇO FÍSICO MÉDIO (Box 5):',
      '1) DENOMINADOR OFICIAL (Acoes_Validas): apenas ações ativas (não removidas), sem inconsistência cadastral e com status != Descartada. Ações descartadas saem de ambos os denominadores; se descartadas/(válidas+descartadas) > B5_DESCARTADAS_ALERTA_PCT (20%), dispara alerta de excesso de descartes.',
      '2) EXECUÇÃO DO PLANO (conclusao_plano) = ARRED((Acoes_Concluidas / Acoes_Validas) * 100; 1). Métrica estritamente binária: só conta status "Concluída" (mesmo que outra ação esteja em 90%).',
      '3) AVANÇO FÍSICO MÉDIO (avanco_medio) = ARRED(Soma_Percentuais_Mensurados / Acoes_Validas; 1). Soma os percentuais de ações com elegivel_avanco=SIM dividindo por TODAS as Acoes_Validas — portanto, ações "A confirmar" ou sem % medido entram efetivamente como 0%. Ações "Pausada" mantêm seu % informado.',
      '4) EXEMPLO NUMÉRICO: 4 ações válidas: A (Concluída, 100%), B (Em andamento, 80%), C (Pausada, 40%), D (A confirmar, sem %). conclusao_plano = 1/4 = 25,0%. Soma_Percentuais = 100+80+40 = 220 → avanco_medio = 220/4 = 55,0% (D puxa a média como 0%).'
    ].join('\n')
  },
  {
    id: 'dash-curva-s-reconstrucao',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-execucao-avanco', 'dash-prazos-aderencia'],
    tags: 'curvas curva s fisica reconstrucao historica fotografia fechamento mensal 0.8 equivalente baseline sem retroagir',
    text: [
      'CURVA S FÍSICA E RECONSTRUÇÃO HISTÓRICA (Box 5):',
      '1) CURVA S FÍSICA (gerCurvaAvancoAcoes_): usa a população ATUAL ativa, válida e com prazo original definido (ações sem baseline ficam fora em semBaseline). Cada 80% de avanço equivale a 0,8 ação concluída equivalente (peso igual 1 por ação).',
      '   - Planejado: 100% da ação entra no mês do seu prazo original (sem interpolação linear prévia).',
      '   - Realizado: usa a posição auditável do percentual em cada fechamento mensal (último dia do mês ou hoje no mês corrente), exigindo continuidade comprovada no histórico — nunca retroage medição atual para meses passados sem evidência; correções/reaberturas podem reduzir o realizado.',
      '2) RECONSTRUÇÃO HISTÓRICA POR COMPETÊNCIA (gerReconstruirAcoesNaData_): ao filtrar uma competência encerrada (ex.: 2026-08) no Dashboard, o sistema reconstrói ações criadas até o fechamento do mês, remove criações posteriores, restaura status/avanço/prazos/conclusões daquela data pelo histórico e mantém simetria temporal exata entre Box 5 e Box 6.'
    ].join('\n')
  },
  {
    id: 'dash-prazos-vencidas-aging',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-prazos-aderencia', 'dash-criticidade', 'dash-health-score-formula'],
    tags: 'taxa_vencidas acoes vencidas aging atraso dias 0-30 31-60 61+ sem prazo pausada precisao dia mes',
    text: [
      'TAXA DE AÇÕES VENCIDAS E FAIXAS DE AGING (Box 5):',
      '1) FÓRMULA: taxa_vencidas = ARRED((Acoes_Vencidas / Acoes_Com_Prazo) * 100; 1).',
      '2) O QUE ENTRA E O QUE SAI: denominador Acoes_Com_Prazo inclui apenas ações válidas com prazo atual definido (tem_prazo_atual=SIM). Ações sem prazo ("A definir") NÃO diluem a taxa — são expostas em separado e penalizam Criticidade (+15 pts). Ações "Concluída" e "Pausada" NÃO contam como vencidas. Prazo com precisão MES vence apenas após o último dia daquele mês.',
      '3) AGING DE ATRASOS: para cada ação aberta vencida, calcula dias_atraso = hoje - prazo_atual (em dias corridos) e agrupa em 3 faixas configuráveis pelos parâmetros AGING_LIMITE_1 (padrão 30) e AGING_LIMITE_2 (padrão 60): 0–30 dias, 31–60 dias e 61+ dias.',
      '4) EXEMPLO NUMÉRICO: 10 ações válidas, sendo 2 sem prazo e 8 com prazo. Das 8 com prazo, 2 estão abertas e vencidas (15 dias e 45 dias) e 1 está Pausada com data passada. Resultado: Acoes_Com_Prazo = 8, Acoes_Vencidas = 2 (Pausada não conta) → taxa_vencidas = 2/8 = 25,0%. Aging: 1 em 0–30 dias (50%), 1 em 31–60 dias (50%).'
    ].join('\n')
  },
  {
    id: 'dash-prazos-aderencia',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-prazos-vencidas-aging', 'fluxo-aprovacao-prazo', 'lider-replanejar-prazo'],
    tags: 'aderencia_prazo_original aderencia prazo original baseline replanejamento antecipada futura sem data classificacao',
    text: [
      'ADERÊNCIA AO PRAZO ORIGINAL / BASELINE (aderencia_prazo_original):',
      '1) FÓRMULA: aderencia_prazo_original = ARRED((Acoes_No_Prazo_Original / Acoes_Avaliaveis_Prazo_Original) * 100; 1). Replanejar o prazo atual NÃO apaga o prazo original.',
      '2) AS 7 CLASSIFICAÇÕES DE ADERÊNCIA:',
      '   - Entram no denominador (avaliavel_prazo_original = SIM, ações cujo baseline <= hoje): NO_PRAZO (concluída com data_conclusao <= prazo_original), CONCLUIDA_FORA (concluída após prazo_original) e ABERTA_VENCIDA (ainda aberta após prazo_original).',
      '   - Ficam FORA do denominador: ANTECIPADA_FUTURA (já concluída, mas prazo_original ainda é futuro — exibida em linha própria para não inflar artificialmente antes do vencimento), AINDA_NO_PRAZO (aberta com baseline futuro), CONCLUSAO_SEM_DATA e SEM_PRAZO_ORIGINAL.',
      '   - Regra legada: ações importadas já concluídas sem data de conclusão explícita recebem fallback de 1 dia antes do prazo limite.',
      '3) EXEMPLO NUMÉRICO: 6 ações válidas: 3 concluídas até o baseline (NO_PRAZO), 1 concluída 10 dias após o baseline (CONCLUIDA_FORA), 1 aberta com baseline vencido (ABERTA_VENCIDA) e 1 já concluída com baseline para o mês que vem (ANTECIPADA_FUTURA). Avaliáveis = 3 + 1 + 1 = 5 → aderencia_prazo_original = 3/5 = 60,0% (a antecipada fica separada).'
    ].join('\n')
  },
  {
    id: 'dash-efetividade',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-box6-ponderacao', 'dash-execucao-avanco', 'dash-criticidade'],
    tags: 'efetividade indice_efetividade inefetividade baixa tracao sinal provisorio matriz 80% 30% esforco resultado',
    text: [
      'MATRIZ DE EFETIVIDADE, ÍNDICE DE INEFETIVIDADE E BAIXA TRAÇÃO:',
      '1) FÓRMULA DO ÍNDICE DE INEFETIVIDADE (menor é melhor): indice_efetividade = ARRED((Acoes_Concluidas / Acoes_Validas) * (1 - Peso_KPIs_Na_Meta / Peso_KPIs_Elegiveis_Meta) * 100; 1). Mede o % de esforço já entregue no Box 5 que NÃO converteu em KPI na meta no Box 6.',
      '2) LIMIARES DE GOVERNANÇA: EFET_EXECUCAO_MIN (80%), EFET_ATINGIMENTO_MIN (80%), EFET_COBERTURA_MIN (80%) e EFET_BAIXA_TRACAO_EXEC_MAX (30%).',
      '3) ORDEM DE CLASSIFICAÇÃO (evaluateEfetividadeClassification):',
      '   - Se competência futura, Box 6 indisponível, sem KPI previsto ou sem avaliação/atingimento → diagnóstico informativo (neutro).',
      '   - Sem ações válidas (com atingimento < 80%) OU (execucao < 30% e atingimento < 80%) → "Baixa tração / sem resultado" (vermelho se 0%/0% em período encerrado, senão amarelo).',
      '   - Se Parcial (cobertura < 80%, inconsistência ou mês em curso incluído): se execucao >= 80% e atingimento < 80% → "Sinal provisório · alta execução, resultado insuficiente"; senão → "Parcial · completar avaliação".',
      '   - Pleno (classificável): execucao >= 80% e atingimento < 80% → "Alta execução, resultado insuficiente" (prioritário); execucao >= 80% e atingimento >= 80% → "Execução com resultado" (verde); demais → "Acompanhar evolução da execução".',
      '4) EXEMPLO NUMÉRICO: projeto com 90% de execução (9/10 ações) e 40% dos KPIs na meta: indice_efetividade = 0,90 * (1 - 0,40) * 100 = 54,0% ("Alta execução, resultado insuficiente"). Se tivesse 90% nos KPIs, cairia para 0,90 * 0,10 * 100 = 9,0%.'
    ].join('\n')
  },
  {
    id: 'dash-criticidade',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao'],
    related: ['dash-health-score-formula', 'dash-prazos-vencidas-aging', 'dash-box6-ponderacao'],
    tags: 'score_criticidade criticidade priorizacao ordenacao radar peso 100 25 10 40 15 12 80 vermelho vencida omissao vazio',
    text: [
      'SCORE DE CRITICIDADE (score_criticidade — Ordenação do Radar, menor é melhor):',
      '1) FÓRMULA EXATA: score_criticidade = (KPIs_Fora_Da_Meta * 100) + (Acoes_Vencidas * 25) + (KPIs_Atencao * 10) + (KPIs_Sem_Resultado_Encerrado * CRIT_PESO_OMISSAO_KPI) + (Acoes_Sem_Prazo * CRIT_PESO_ACAO_SEM_PRAZO) + (Acoes_A_Confirmar * CRIT_PESO_ACAO_A_CONFIRMAR) + SE(Acoes_Validas == 0; CRIT_PESO_PLANO_VAZIO; 0).',
      '2) PESOS FIXOS NA FÓRMULA: KPI vermelho (×100), ação vencida (×25), KPI amarelo (×10).',
      '3) PESOS CONFIGURÁVEIS NA GOVERNANÇA (padrão): omissão de KPI em mês encerrado CRIT_PESO_OMISSAO_KPI = 40; ação válida sem prazo atual CRIT_PESO_ACAO_SEM_PRAZO = 15; ação "A confirmar" CRIT_PESO_ACAO_A_CONFIRMAR = 12; plano Box 5 sem ações válidas CRIT_PESO_PLANO_VAZIO = 80.',
      '4) EXEMPLO NUMÉRICO: projeto com 2 KPIs vermelhos (2×100=200), 1 KPI amarelo (1×10=10), 1 omissão em mês encerrado (1×40=40), 3 ações vencidas (3×25=75), 2 ações sem prazo (2×15=30) e 1 ação "A confirmar" (1×12=12): Score = 200 + 10 + 40 + 75 + 30 + 12 = 367 pts.'
    ].join('\n')
  },
  {
    id: 'dash-volumetrico-media-igual',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'governanca'],
    related: ['dash-governanca-motor', 'dash-box6-ponderacao', 'dash-health-score-formula'],
    tags: 'volumetrico media igual projeto delta0 sheets conciliacao peso igual diferenca carteira portfolio',
    text: [
      'VOLUMÉTRICO (DELTA = 0) vs. MÉDIA IGUAL POR PROJETO (Dashboard Gerencial):',
      '1) CONSOLIDADO VOLUMÉTRICO: soma todas as variáveis brutas da Camada 1 do recorte (todas as ações válidas ou todos os pesos elegíveis de KPI de todos os projetos juntos) e aplica a fórmula do indicador uma única vez sobre os totais. É 100% conciliado com Delta = 0 na aba ConciliacaoIndicadores do Google Sheets.',
      '2) MÉDIA IGUAL POR PROJETO (gerCalcularMediaPorProjeto_): pega o indicador já calculado de cada projeto válido (que possua o dado) e faz a média aritmética simples dando peso 1 a cada projeto, independentemente de o projeto ter 2 ou 40 ações/KPIs.',
      '3) POR QUE OS NÚMEROS DIFEREM (EXEMPLO): Projeto A tem 20 ações e 10% de conclusão (2/20); Projeto B tem 2 ações e 100% de conclusão (2/2). Volumétrico = (2 + 2) / (20 + 2) = 4/22 = 18,2%. Média Igual = (10% + 100%) / 2 = 55,0%. O Volumétrico reflete o volume real de entregas/medições da carteira; a Média Igual mostra o desempenho médio por projeto.'
    ].join('\n')
  },
  {
    id: 'dash-ranking-lideres',
    gestaoOnly: true,
    analytical: true,
    views: ['gestao', 'box6'],
    related: ['lider-box6-preditiva', 'dash-box6-cobertura-preditivas'],
    tags: 'ranking lider lideres pessoas linha do tempo troca carteira acoes concluidas metas preditivas desempate',
    text: [
      'RANKING DE LÍDERES & PESSOAS (GerencialPessoas.js):',
      '1) LINHA DO TEMPO DE LÍDERES: reconstrói trocas de liderança por projeto via Histórico e versões da Governança (gerConstruirLinhaTempoLideres_), resolvendo identidade canônica por e-mail corporativo para atribuir eventos corretamente.',
      '2) TRÊS DIMENSÕES POR COMPETÊNCIA:',
      '   - Ações: concluídas com data efetiva dentro da competência (<= hoje) sobre universo (concluídas no mês ou com prazo no mês).',
      '   - Metas (KPIs): KPIs preenchidos com farol Verde (good) na competência até hoje sobre previstos (usando data do evento no histórico).',
      '   - Preditivas: 1 execução válida por medida/competência (done=true, data dentro da competência e <= hoje, com comentário obrigatório).',
      '3) ORDENAÇÃO (gerOrdenarPorLider_): líderes vinculados vêm primeiro → maior taxa de ações → maior taxa de metas → maior volume total (ações + metas + preditivas) → ordem alfabética.'
    ].join('\n')
  },
  {
    id: 'dash-governanca-motor',
    gestaoOnly: true,
    analytical: true,
    views: ['governanca', 'gestao'],
    related: ['dash-volumetrico-media-igual', 'dash-box6-classificacao-fin', 'dash-criticidade'],
    tags: 'governanca motor 2 camadas variaveis formulas parametros sheets delta0 simular versao restaurar triggers alertas snapshot ia',
    text: [
      'MOTOR DE GOVERNANÇA EM 2 CAMADAS E CONCILIAÇÃO DELTA = 0:',
      '1) ARQUITETURA: GovVariaveisBase (Camada 1 — filtros sobre BaseBox5Analitica e BaseBox6Analitica compilados em COUNTIFS/SUMIFS nativos no Sheets), GovFormulasIndicadores (Camada 2 — expressões algébricas PT-BR/EN com SE, E, OU, NAO, MIN, MAX, ABS, ARRED, SEERRO, EVAZIO, NULO ordenadas em DAG sem ciclos) e GovParametrosGerais (limiares e pesos).',
      '2) SIMULAÇÃO E SEGURANÇA: antes de publicar, "Simular" calcula Antes vs. Depois no portfólio e em cada projeto. Ao aplicar, grava nova versão auditável em GovHistoricoVersoes (permite restauração em 1 clique), sincroniza abas analíticas e valida Delta = 0.',
      '3) RECURSOS EXTRAS: curadoria 1 clique do Box 6, painel de triggers/filas de alertas diários, roteamento de gestores por carteira e "Exportar Snapshot IA" (JSON completo da governança viva).'
    ].join('\n')
  },
  {
    id: 'dash-pulso-semanal',
    gestaoOnly: true,
    analytical: false,
    views: ['pulso', 'gestao'],
    related: ['dash-governanca-motor', 'lider-friday-atalhos'],
    tags: 'pulso semanal newsletter resumo alteracoes liquidas silencio operacional email desligar',
    text: 'Pulso Semanal (exclusivo GESTÃO): consolida em uma newsletter semanal as alterações líquidas (Ações, KPIs e Medidas Preditivas) por projeto e semana, evitando spam de e-mails individuais a cada edição. Também calcula o indicador de "silêncio operacional" dia a dia para destacar projetos sem movimentação recente.'
  },
  {
    id: 'dash-financeiro-trava',
    gestaoOnly: true,
    analytical: true,
    views: ['finance', 'gestao', 'governanca'],
    related: ['dash-governanca-motor', 'dash-box6-classificacao-fin'],
    tags: 'financeiro ampliado premissa natureza saving capex opex custo receita apuracao cascata revisao trava fin_liberar_caixas',
    text: [
      'MÓDULO FINANCEIRO AMPLIADO E TRAVA GERENCIAL (FIN_LIBERAR_CAIXAS):',
      '1) ESTRUTURA: organiza premissas e apurações mensais por projeto e ano em naturezas como CAPACIDADE_LIBERADA, DESPESA_EVITADA, CAPEX_EVITADO, RECEITA_ANTECIPADA, VENDA_MATERIAIS e CONTRIBUICAO_INCREMENTAL, com controle de cascata incremental (etapas usam a etapa anterior no mesmo mês para evitar dupla contagem) e trilha de revisões.',
      '2) TRAVA DE EXIBIÇÃO (FIN_LIBERAR_CAIXAS): parâmetro booleano na Governança. Quando FALSE (padrão seguro), mantém Curva S Financeira e Ganho Anualizado bloqueados em R$ 0,00 no Dashboard Gerencial e omite valores monetários nos textos operacionais.'
    ].join('\n')
  },
  {
    id: 'dash-exploracao-exportacao',
    gestaoOnly: true,
    analytical: false,
    views: ['gestao', 'governanca'],
    related: ['dash-volumetrico-media-igual', 'dash-governanca-motor'],
    tags: 'tabela cards drawer lateral exportar csv memoria analitica rosca filtros rapidos atalho barra',
    text: 'Exploração e Exportação no Dashboard Gerencial: alterne entre Tabela e Cards (ordenação por coluna), use "/" para focar a busca rápida, clique em qualquer projeto, faixa de aging ou fatia de rosca para abrir o Drawer Lateral (navegável com setas esquerda/direita e Esc) com KPIs, Preditivas e evidências, e use "Exportar Memória (CSV)" para baixar a base analítica auditável.'
  }
]);

/**
 * Monta um resumo compacto e atualizado da configuração vigente da Governança
 * (parâmetros + fórmulas oficiais/extras), cacheado pelo hashAtual da Governança.
 * Retorna string vazia em caso de indisponibilidade sem interromper o chatbot.
 */
function chatbotMontarGovernancaViva_() {
  const fallbackObj = () => {
    if (typeof A3MotorGovernanca === 'undefined' || !A3MotorGovernanca || typeof A3MotorGovernanca.validateGovernanceConfig !== 'function') {
      return { hash: 'DEFAULT', text: '', customParamsCount: 0, extraFormulasCount: 0 };
    }
    const val = A3MotorGovernanca.validateGovernanceConfig({});
    return chatbotFormatarGovernancaViva_(val, 'DEFAULT', '');
  };

  let govCfg = null;
  if (typeof govCarregarConfigAtiva_ === 'function') {
    try {
      govCfg = govCarregarConfigAtiva_(false, { leve: true });
    } catch (_) {
      govCfg = null;
    }
  }

  if (!govCfg || !govCfg.validacao) {
    return fallbackObj();
  }

  const govHash = String(govCfg.hashAtual || 'ATIVO').trim() || 'ATIVO';
  const verId = String(govCfg.versaoAtivaId || '').trim();
  const cacheKey = 'a3govkb_' + CHATBOT_KB_VERSION_ + '_' + govHash.slice(0, 24);

  try {
    const cache = CacheService.getScriptCache();
    const hit = cache.get(cacheKey);
    if (hit) {
      const parsed = JSON.parse(hit);
      if (parsed && typeof parsed.text === 'string') return parsed;
    }
  } catch (_) {}

  const built = chatbotFormatarGovernancaViva_(govCfg.validacao, govHash, verId);

  try {
    CacheService.getScriptCache().put(cacheKey, JSON.stringify(built), 21600);
  } catch (_) {}

  return built;
}

function chatbotFormatarGovernancaViva_(val, govHash, versaoId) {
  const defaultParamsMap = Object.create(null);
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && Array.isArray(A3MotorGovernanca.DEFAULT_PARAMS)) {
    A3MotorGovernanca.DEFAULT_PARAMS.forEach(p => {
      if (p && p.chave) defaultParamsMap[p.chave] = p.valor;
    });
  }
  const defaultFormulasMap = Object.create(null);
  if (typeof A3MotorGovernanca !== 'undefined' && A3MotorGovernanca && Array.isArray(A3MotorGovernanca.DEFAULT_FORMULAS)) {
    A3MotorGovernanca.DEFAULT_FORMULAS.forEach(f => {
      if (f && f.codigo) defaultFormulasMap[f.codigo] = String(f.formula || '').trim();
    });
  }

  let customParamsCount = 0;
  const paramMap = (val && val.paramMap) || {};
  const paramParts = Object.keys(paramMap).map(k => {
    const curVal = paramMap[k];
    const hasDef = Object.prototype.hasOwnProperty.call(defaultParamsMap, k);
    const isCustom = !hasDef || String(curVal) !== String(defaultParamsMap[k]);
    if (isCustom) {
      customParamsCount++;
      return k + '=' + String(curVal) + (hasDef ? ' [CUSTOM; padrão ' + String(defaultParamsMap[k]) + ']' : ' [CUSTOM]');
    }
    return k + '=' + String(curVal);
  });

  let extraFormulasCount = 0;
  const formulaLines = [];
  const formulas = (val && Array.isArray(val.orderedFormulas)) ? val.orderedFormulas : [];
  formulas.forEach(f => {
    if (!f || !f.codigo) return;
    const fExpr = String(f.formula || '').trim();
    const defExpr = defaultFormulasMap[f.codigo];
    const isExtra = String(f.categoria || '').toUpperCase() !== 'OFICIAL' || !defExpr;
    const isModified = Boolean(defExpr && fExpr !== defExpr);
    if (isExtra || isModified) {
      extraFormulasCount++;
      formulaLines.push('  - ' + f.codigo + ' (' + (f.nome || f.codigo) + ', ' + (isExtra ? 'EXTRA' : 'OFICIAL MODIFICADA') + '): ' + fExpr);
    }
  });

  const lines = [
    'GOVERNANÇA VIVA ATIVA (versão ' + (versaoId || 'padrão') + ' · hash ' + govHash.slice(0, 12) + '):',
    'Parâmetros vigentes (' + paramParts.length + '): ' + paramParts.join('; ') + '.'
  ];
  if (formulaLines.length) {
    lines.push('Fórmulas customizadas/extras ativas (' + formulaLines.length + '):');
    formulaLines.forEach(l => lines.push(l));
  } else {
    lines.push('Fórmulas oficiais: todas as 11 fórmulas oficiais estão com a expressão padrão vigente (0 customizações/extras).');
  }

  return {
    hash: govHash,
    text: lines.join('\n'),
    customParamsCount: customParamsCount,
    extraFormulasCount: extraFormulasCount
  };
}
