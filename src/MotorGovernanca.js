/**
 * Motor Unificado de Governança, Variáveis Analíticas (Camada 1) e Fórmulas de Indicadores (Camada 2).
 * Isomórfico: executa identicamente no Google Apps Script (V8), no Navegador (Painel/Dashboard) e em testes Node.js,
 * além de compilar automaticamente todas as variáveis e expressões para fórmulas nativas do Google Sheets (Delta = 0).
 */
function __criarMotorGovernancaA3__(root) {
  'use strict';

  const VERSAO_MOTOR = '1.0.0';

  const BOX5_COLUMNS = Object.freeze([
    { key: 'projeto_id', col: 'A', header: 'projeto_id', type: 'string', desc: 'ID único do projeto' },
    { key: 'projeto_codigo', col: 'B', header: 'projeto_codigo', type: 'string', desc: 'Código A3 do projeto' },
    { key: 'acao_id', col: 'C', header: 'acao_id', type: 'string', desc: 'ID único da ação' },
    { key: 'codigo_original', col: 'D', header: 'codigo_original', type: 'string', desc: 'Código original no plano' },
    { key: 'titulo', col: 'E', header: 'titulo', type: 'string', desc: 'Título sanitizado da ação' },
    { key: 'status', col: 'F', header: 'status', type: 'string', desc: 'Status atual da ação' },
    { key: 'ativo', col: 'G', header: 'ativo', type: 'string', desc: 'SIM se ação ativa (não removida)' },
    { key: 'invalida', col: 'H', header: 'invalida', type: 'string', desc: 'SIM se ação possui inconsistência cadastral' },
    { key: 'elegivel_execucao', col: 'I', header: 'elegivel_execucao', type: 'string', desc: 'SIM se ativa, válida e não descartada' },
    { key: 'elegivel_avanco', col: 'J', header: 'elegivel_avanco', type: 'string', desc: 'SIM se elegível à execução e com percentual medido' },
    { key: 'percentual_efetivo', col: 'K', header: 'percentual_efetivo', type: 'number', desc: 'Percentual físico medido (0 a 100)' },
    { key: 'vencida_atual', col: 'L', header: 'vencida_atual', type: 'string', desc: 'SIM se aberta e prazo atual vencido' },
    { key: 'dias_atraso', col: 'M', header: 'dias_atraso', type: 'number', desc: 'Dias corridos de atraso quando vencida' },
    { key: 'faixa_aging', col: 'N', header: 'faixa_aging', type: 'string', desc: 'Faixa de aging configurada (ex.: 0-30, 31-60, 61+)' },
    { key: 'prazo_original', col: 'O', header: 'prazo_original', type: 'string', desc: 'Prazo baseline original (YYYY-MM-DD)' },
    { key: 'prazo_atual', col: 'P', header: 'prazo_atual', type: 'string', desc: 'Prazo reprogramado atual (YYYY-MM-DD)' },
    { key: 'data_conclusao', col: 'Q', header: 'data_conclusao', type: 'string', desc: 'Data efetiva de conclusão auditada' },
    { key: 'classificacao_aderencia', col: 'R', header: 'classificacao_aderencia', type: 'string', desc: 'NO_PRAZO, CONCLUIDA_FORA, ABERTA_VENCIDA, ANTECIPADA_FUTURA, AINDA_NO_PRAZO, CONCLUSAO_SEM_DATA, SEM_PRAZO_ORIGINAL' },
    { key: 'avaliavel_prazo_original', col: 'S', header: 'avaliavel_prazo_original', type: 'string', desc: 'SIM quando NO_PRAZO, CONCLUIDA_FORA ou ABERTA_VENCIDA' },
    { key: 'tem_prazo_atual', col: 'T', header: 'tem_prazo_atual', type: 'string', desc: 'SIM quando elegivel_execucao=SIM e possui prazo_atual definido' }
  ]);

  const BOX6_COLUMNS = Object.freeze([
    { key: 'projeto_id', col: 'A', header: 'projeto_id', type: 'string', desc: 'ID único do projeto' },
    { key: 'projeto_codigo', col: 'B', header: 'projeto_codigo', type: 'string', desc: 'Código A3 do projeto' },
    { key: 'indicador_id', col: 'C', header: 'indicador_id', type: 'string', desc: 'ID da linha do indicador no Box 6' },
    { key: 'tipo', col: 'D', header: 'tipo', type: 'string', desc: 'KPI ou PREDITIVA' },
    { key: 'indicador_nome', col: 'E', header: 'indicador_nome', type: 'string', desc: 'Nome sanitizado do indicador' },
    { key: 'natureza', col: 'F', header: 'natureza', type: 'string', desc: 'OPERACIONAL ou FINANCEIRO' },
    { key: 'unidade', col: 'G', header: 'unidade', type: 'string', desc: 'PERCENTUAL, OPERACIONAL ou MOEDA' },
    { key: 'elegivel_consolidado', col: 'H', header: 'elegivel_consolidado', type: 'string', desc: 'SIM quando entra no consolidado operacional' },
    { key: 'competencia', col: 'I', header: 'competencia', type: 'string', desc: 'Competência mensal (YYYY-MM)' },
    { key: 'ate_mes_atual', col: 'J', header: 'ate_mes_atual', type: 'string', desc: 'SIM quando competência <= mês atual (usado em TODOS)' },
    { key: 'previsto', col: 'K', header: 'previsto', type: 'string', desc: 'SIM para toda observação na janela de medição' },
    { key: 'registrado', col: 'L', header: 'registrado', type: 'string', desc: 'SIM quando há valor preenchido válido' },
    { key: 'avaliado', col: 'M', header: 'avaliado', type: 'string', desc: 'SIM quando registrado e com farol good/warn/bad' },
    { key: 'farol', col: 'N', header: 'farol', type: 'string', desc: 'good, warn, bad ou neutral' },
    { key: 'modo_avaliacao', col: 'O', header: 'modo_avaliacao', type: 'string', desc: 'AUTO, MANUAL ou NEUTRO' },
    { key: 'valor_exibicao', col: 'P', header: 'valor_exibicao', type: 'string', desc: 'Valor exibido respeitando trava financeira' },
    { key: 'mes_encerrado', col: 'Q', header: 'mes_encerrado', type: 'string', desc: 'SIM quando competencia < mesAtual (mês já encerrado)' },
    { key: 'elegivel_meta', col: 'R', header: 'elegivel_meta', type: 'string', desc: 'SIM quando elegivel_consolidado=SIM, ate_mes_atual=SIM e (competencia < mesAtual ou avaliado=SIM)' },
    { key: 'peso_competencia', col: 'S', header: 'peso_competencia', type: 'number', desc: 'Peso progressivo da competência (1 + max(0, meses desde 2026-06) * B6_PESO_PROGRESSIVO_PASSO quando ate_mes_atual=SIM, senão 1)' },
    { key: 'peso_elegivel_meta', col: 'T', header: 'peso_elegivel_meta', type: 'number', desc: 'Peso exigível no denominador de meta (peso_competencia quando elegivel_meta=SIM, senão 0)' },
    { key: 'peso_na_meta', col: 'U', header: 'peso_na_meta', type: 'number', desc: 'Peso de KPI na meta (peso_competencia quando elegivel_consolidado=SIM, ate_mes_atual=SIM, avaliado=SIM e farol=good, senão 0)' },
    { key: 'peso_atencao', col: 'V', header: 'peso_atencao', type: 'number', desc: 'Peso de KPI em atenção (peso_competencia quando elegivel_consolidado=SIM, ate_mes_atual=SIM, avaliado=SIM e farol=warn, senão 0)' }
  ]);

  function hasOwn(obj, key) {
    return obj != null && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function hasCellField(v) {
    return v !== undefined && v !== null && v !== '';
  }

  function parseNumericParamValue(rawVal) {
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

  function parseBooleanParamValue(rawVal) {
    if (typeof rawVal === 'boolean') return { valid: true, value: rawVal };
    if (typeof rawVal === 'number') {
      return (rawVal === 1 || rawVal === 0) ? { valid: true, value: rawVal === 1 } : { valid: false, value: false };
    }
    if (rawVal === null || rawVal === undefined || typeof rawVal === 'object') {
      return { valid: false, value: false };
    }
    const str = String(rawVal).trim();
    if (/^(?:true|1|sim|yes|verdadeiro|liberado|ativo)$/i.test(str)) return { valid: true, value: true };
    if (/^(?:false|0|nao|não|no|falso|bloqueado|inativo)$/i.test(str)) return { valid: true, value: false };
    return { valid: false, value: false };
  }

  function resolvePassoBox6(passoOpt) {
    const pn = parseNumericParamValue(passoOpt);
    return pn.valid ? Math.max(0, pn.value) : 1;
  }

  const BOX5_COL_MAP = Object.freeze(BOX5_COLUMNS.reduce((acc, c) => { acc[c.key] = c; return acc; }, Object.create(null)));
  const BOX6_COL_MAP = Object.freeze(BOX6_COLUMNS.reduce((acc, c) => { acc[c.key] = c; return acc; }, Object.create(null)));

  const DEFAULT_PARAMS = Object.freeze([
    { chave: 'HS_SAUDAVEL', valor: 75, tipo: 'NUMBER', grupo: 'SAUDE', unidade: 'pts', min: 1, max: 100, descricao: 'Pontuação mínima para classificar Saúde como Saudável (verde)' },
    { chave: 'HS_ATENCAO', valor: 52, tipo: 'NUMBER', grupo: 'SAUDE', unidade: 'pts', min: 0, max: 99, descricao: 'Pontuação mínima para classificar Saúde como Atenção (abaixo disso é Crítico)' },
    { chave: 'HS_COBERTURA_MIN', valor: 80, tipo: 'NUMBER', grupo: 'SAUDE', unidade: '%', min: 0, max: 100, descricao: 'Cobertura mínima de ações mensuradas e KPIs avaliados para diagnóstico conclusivo (não parcial)' },
    { chave: 'HS_TETO_SEM_BOX6', valor: 60, tipo: 'NUMBER', grupo: 'SAUDE', unidade: 'pts', min: 0, max: 100, descricao: 'Teto máximo do Índice de Saúde quando o projeto não possui KPIs avaliados/exigíveis no Box 6' },
    { chave: 'B6_PESO_AMARELO_SAUDE', valor: 0.5, tipo: 'NUMBER', grupo: 'SAUDE', unidade: 'peso', min: 0, max: 1, descricao: 'Crédito parcial (0 a 1) atribuído aos KPIs em atenção (farol amarelo) na componente Box 6 do Índice de Saúde' },
    { chave: 'EFET_EXECUCAO_MIN', valor: 80, tipo: 'NUMBER', grupo: 'EFETIVIDADE', unidade: '%', min: 0, max: 100, descricao: 'Limiar mínimo de execução física (Box 5) para avaliar alta execução na matriz de efetividade' },
    { chave: 'EFET_ATINGIMENTO_MIN', valor: 80, tipo: 'NUMBER', grupo: 'EFETIVIDADE', unidade: '%', min: 0, max: 100, descricao: 'Limiar mínimo de KPIs na meta (Box 6) para considerar resultado suficiente' },
    { chave: 'EFET_COBERTURA_MIN', valor: 80, tipo: 'NUMBER', grupo: 'EFETIVIDADE', unidade: '%', min: 0, max: 100, descricao: 'Cobertura mínima de avaliação de KPIs para classificação plena de efetividade' },
    { chave: 'EFET_BAIXA_TRACAO_EXEC_MAX', valor: 30, tipo: 'NUMBER', grupo: 'EFETIVIDADE', unidade: '%', min: 0, max: 100, descricao: 'Limite máximo de execução física (Box 5) abaixo do qual baixa execução combinada com baixo resultado caracteriza Baixa tração / sem resultado' },
    { chave: 'B5_DESCARTADAS_ALERTA_PCT', valor: 20, tipo: 'NUMBER', grupo: 'BOX5', unidade: '%', min: 1, max: 100, descricao: 'Percentual de ações descartadas sobre ações ativas válidas+descartadas a partir do qual exibe alerta de excesso de descartes' },
    { chave: 'AGING_LIMITE_1', valor: 30, tipo: 'NUMBER', grupo: 'PRAZOS', unidade: 'dias', min: 1, max: 365, descricao: 'Limite superior (em dias) da 1ª faixa de aging de ações vencidas (ex.: 0 a 30 dias)' },
    { chave: 'AGING_LIMITE_2', valor: 60, tipo: 'NUMBER', grupo: 'PRAZOS', unidade: 'dias', min: 2, max: 730, descricao: 'Limite superior (em dias) da 2ª faixa de aging de ações vencidas (ex.: 31 a 60 dias; acima é 3ª faixa)' },
    { chave: 'B6_TOLERANCIA_MES_1', valor: 35, tipo: 'NUMBER', grupo: 'BOX6', unidade: '%', min: 0, max: 100, descricao: 'Tolerância relativa de rampa (1º mês de registro do projeto) para farol amarelo no cálculo automático do Box 6' },
    { chave: 'B6_TOLERANCIA_MES_2', valor: 18, tipo: 'NUMBER', grupo: 'BOX6', unidade: '%', min: 0, max: 100, descricao: 'Tolerância relativa de rampa (2º mês a partir do primeiro registro do projeto) para farol amarelo no cálculo automático do Box 6' },
    { chave: 'B6_TOLERANCIA_PADRAO', valor: 10, tipo: 'NUMBER', grupo: 'BOX6', unidade: '%', min: 0, max: 100, descricao: 'Tolerância relativa padrão (a partir do 3º mês) para farol amarelo (Próximo da meta) no cálculo automático do Box 6' },
    { chave: 'B6_PESO_PROGRESSIVO_PASSO', valor: 1, tipo: 'NUMBER', grupo: 'BOX6', unidade: 'passo', min: 0, max: 5, descricao: 'Incremento mensal progressivo do peso da competência no consolidado TODOS a partir de 2026-06 (peso = 1 + meses * passo)' },
    { chave: 'CRIT_PESO_OMISSAO_KPI', valor: 40, tipo: 'NUMBER', grupo: 'CRITICIDADE', unidade: 'pts', min: 0, max: 500, descricao: 'Penalidade no Score de Criticidade por KPI elegível sem medição registrada em competência já encerrada' },
    { chave: 'CRIT_PESO_ACAO_SEM_PRAZO', valor: 15, tipo: 'NUMBER', grupo: 'CRITICIDADE', unidade: 'pts', min: 0, max: 500, descricao: 'Penalidade no Score de Criticidade por ação válida elegível sem prazo atual definido' },
    { chave: 'CRIT_PESO_ACAO_A_CONFIRMAR', valor: 12, tipo: 'NUMBER', grupo: 'CRITICIDADE', unidade: 'pts', min: 0, max: 500, descricao: 'Penalidade no Score de Criticidade por ação válida com status A confirmar' },
    { chave: 'CRIT_PESO_PLANO_VAZIO', valor: 80, tipo: 'NUMBER', grupo: 'CRITICIDADE', unidade: 'pts', min: 0, max: 1000, descricao: 'Penalidade estrutural no Score de Criticidade quando o projeto possui zero ações válidas no plano (Box 5 vazio)' },
    { chave: 'FIN_LIBERAR_CAIXAS', valor: false, tipo: 'BOOLEAN', grupo: 'FINANCEIRO', unidade: 'bool', min: 0, max: 1, descricao: 'Quando FALSE, mantém Curva S Financeira e Ganho Anualizado bloqueados em R$ 0,00 (regra de 04/11/2026)' },
    { chave: 'GOV_ESTAG_N1_DIAS', valor: 14, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias', min: 1, max: 120, descricao: 'Dias sem movimentação no Pulso para habilitar agravante de estagnação N1/N2' },
    { chave: 'GOV_ESTAG_N2_DIAS', valor: 21, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias', min: 2, max: 180, descricao: 'Dias sem movimentação no Pulso que elevam pendência ativa para N2' },
    { chave: 'GOV_ATRASO_N1_MAX_DIAS', valor: 15, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias', min: 1, max: 180, descricao: 'Atraso máximo em dias corridos para ação permanecer em N1 (acima sobe para N2)' },
    { chave: 'GOV_ATRASO_N2_MAX_DIAS', valor: 30, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias', min: 2, max: 365, descricao: 'Atraso máximo em dias corridos para ação permanecer em N2 (acima sobe para N3 Crítico)' },
    { chave: 'GOV_QTD_VENCIDAS_ATIVAS_N2', valor: 3, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'ações', min: 1, max: 50, descricao: 'Quantidade de ações vencidas que dispara N2 mesmo com projeto atualizado semanalmente' },
    { chave: 'GOV_QTD_VENCIDAS_ATIVAS_N3', valor: 4, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'ações', min: 2, max: 50, descricao: 'Quantidade de ações vencidas que dispara N3 Crítico mesmo com projeto atualizado semanalmente' },
    { chave: 'GOV_QTD_VENCIDAS_ESTAG_N2', valor: 2, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'ações', min: 1, max: 50, descricao: 'Quantidade de ações vencidas combinada com estagnação N1 que dispara N2' },
    { chave: 'GOV_KPI_JANELA_MESES', valor: 2, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'meses', min: 1, max: 12, descricao: 'Janela móvel de meses encerrados vigentes avaliados para desvios e omissões de KPI' },
    { chave: 'GOV_KPI_VERMELHO_MESES_N3', valor: 2, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'meses', min: 1, max: 12, descricao: 'Meses consecutivos vigentes com KPI fora da meta (vermelho) para disparar N3 Crítico' },
    { chave: 'GOV_KPI_SEM_FAROL_MESES_N2', valor: 2, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'meses', min: 1, max: 12, descricao: 'Meses consecutivos vigentes sem atribuição de farol no Box 6 para disparar N2 Alerta' },
    { chave: 'GOV_KPI_CARENCIA_DIAS_UTEIS', valor: 5, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias úteis', min: 0, max: 15, descricao: 'Dias úteis de carência no início do mês antes de cobrar KPI sem medição no mês recém-encerrado (M-1)' },
    { chave: 'GOV_KPI_AMARELO_MESES_N2', valor: 3, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'meses', min: 2, max: 12, descricao: 'Meses consecutivos vigentes com KPI em atenção (amarelo) para promover o alerta de N1 para N2' },
    { chave: 'GOV_OMISSAO_KPI_NIVEL', valor: 2, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'nível', min: 1, max: 3, descricao: 'Nível atribuído (1=N1, 2=N2, 3=N3) quando há KPI sem medição no mês encerrado vigente' },
    { chave: 'GOV_SAUDE_CRITICA_N3', valor: 52, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'pts', min: 0, max: 99, descricao: 'Piso do Índice de Saúde (0-100) abaixo do qual o projeto entra em N3 Crítico' },
    { chave: 'GOV_PROJETO_NOVO_CARENCIA_DIAS', valor: 15, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias', min: 0, max: 90, descricao: 'Dias de carência após data_inicio (ou projetos Não iniciado / A confirmar) antes de disparar N3 por plano vazio ou Índice de Saúde' },
    { chave: 'GOV_SLA_RETORNO_N2_DIAS', valor: 3, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'dias úteis', min: 1, max: 30, descricao: 'Prazo de retorno do líder após abordagem N2 antes de evoluir para reunião N3' },
    { chave: 'GOV_ENVIAR_FRIDAY_NIVEL_MIN', valor: 2, tipo: 'NUMBER', grupo: 'GOVERNANCA_ATIVA', unidade: 'nível', min: 1, max: 3, descricao: 'Nível mínimo (1=N1, 2=N2, 3=N3) que cria ou atualiza card automaticamente no Friday' },
    { chave: 'GOV_NOTIFICAR_GCHAT_ATIVO', valor: true, tipo: 'BOOLEAN', grupo: 'GOVERNANCA_ATIVA', unidade: 'bool', min: 0, max: 1, descricao: 'Quando TRUE, dispara avisos automáticos no Espaço Google Chat da equipe de governança' },
    { chave: 'GOV_IA_GEMINI_ATIVO', valor: true, tipo: 'BOOLEAN', grupo: 'GOVERNANCA_ATIVA', unidade: 'bool', min: 0, max: 1, descricao: 'Quando TRUE, enriquece cards N2/N3 e o briefing semanal com Gemini (custo zero, fallback seguro)' },
    { chave: 'GOV_EXCLUIR_PROJETO_TREINO', valor: true, tipo: 'BOOLEAN', grupo: 'GOVERNANCA_ATIVA', unidade: 'bool', min: 0, max: 1, descricao: 'Quando TRUE, exclui o projeto de treino (TREINO-01) da rotina automática de governança' }
  ]);

  const DEFAULT_PARAMS_MAP = Object.freeze(DEFAULT_PARAMS.reduce((acc, p) => { acc[p.chave] = p; return acc; }, Object.create(null)));

  const DEFAULT_VARIABLES = Object.freeze([
    { codigo: 'Acoes_Cadastradas', nome: 'Ações Ativas Cadastradas', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'ativo=SIM', aplicar_competencia: false, ativo: true, descricao: 'Total de ações ativas no plano (inclui descartadas e inválidas)' },
    { codigo: 'Acoes_Validas', nome: 'Ações Válidas (Elegíveis)', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM', aplicar_competencia: false, ativo: true, descricao: 'Ações ativas, sem erro cadastral e não descartadas (denominador oficial de execução)' },
    { codigo: 'Acoes_Invalidas', nome: 'Ações com Inconsistência', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'ativo=SIM; invalida=SIM', aplicar_competencia: false, ativo: true, descricao: 'Ações ativas isoladas por inconsistência de dados' },
    { codigo: 'Acoes_Descartadas', nome: 'Ações Descartadas', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'ativo=SIM; invalida=NAO; status=Descartada', aplicar_competencia: false, ativo: true, descricao: 'Ações formalmente descartadas (fora dos denominadores)' },
    { codigo: 'Acoes_Concluidas', nome: 'Ações Concluídas', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; status=Concluída', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas com status Concluída' },
    { codigo: 'Acoes_Em_Andamento', nome: 'Ações em Andamento', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; status=Em andamento', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas em andamento' },
    { codigo: 'Acoes_Pausadas', nome: 'Ações Pausadas', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; status=Pausada', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas pausadas' },
    { codigo: 'Acoes_Nao_Iniciadas', nome: 'Ações Não Iniciadas', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; status=Não iniciada', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas ainda não iniciadas' },
    { codigo: 'Acoes_A_Confirmar', nome: 'Ações a Confirmar', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; status=A confirmar', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas com status A confirmar' },
    { codigo: 'Acoes_Mensuradas', nome: 'Ações Mensuradas (% Físico)', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_avanco=SIM', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas com percentual físico medido' },
    { codigo: 'Soma_Percentuais_Mensurados', nome: 'Soma dos Percentuais Físicos', fonte: 'BOX5', agregacao: 'SOMA', coluna_soma: 'percentual_efetivo', filtros: 'elegivel_avanco=SIM', aplicar_competencia: false, ativo: true, descricao: 'Soma dos percentuais físicos (0 a 100) das ações mensuradas' },
    { codigo: 'Acoes_Vencidas', nome: 'Ações Vencidas', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; vencida_atual=SIM', aplicar_competencia: false, ativo: true, descricao: 'Ações abertas cujo prazo reprogramado atual já venceu' },
    { codigo: 'Acoes_No_Prazo_Original', nome: 'Ações Concluídas no Prazo Original', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'elegivel_execucao=SIM; classificacao_aderencia=NO_PRAZO', aplicar_competencia: false, ativo: true, descricao: 'Ações concluídas até a data limite do prazo original (baseline)' },
    { codigo: 'Acoes_Avaliaveis_Prazo_Original', nome: 'Ações Avaliáveis no Prazo Original', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'avaliavel_prazo_original=SIM', aplicar_competencia: false, ativo: true, descricao: 'Soma de concluídas no prazo + concluídas fora + abertas já vencidas no baseline original' },
    { codigo: 'KPIs_Previstos', nome: 'KPIs Operacionais Previstos', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; previsto=SIM', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI operacional previstas na janela/competência selecionada' },
    { codigo: 'KPIs_Registrados', nome: 'KPIs Operacionais Preenchidos', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; registrado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI operacional com medição preenchida' },
    { codigo: 'KPIs_Avaliados', nome: 'KPIs Operacionais Avaliados (c/ Farol)', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; avaliado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI preenchidas e classificadas com farol verde, amarelo ou vermelho' },
    { codigo: 'KPIs_Na_Meta', nome: 'KPIs na Meta (Farol Verde)', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; avaliado=SIM; farol=good', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI avaliadas como meta atingida (good)' },
    { codigo: 'KPIs_Atencao', nome: 'KPIs Próximos da Meta (Farol Amarelo)', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; avaliado=SIM; farol=warn', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI avaliadas na faixa de tolerância/atenção (warn)' },
    { codigo: 'KPIs_Fora_Da_Meta', nome: 'KPIs Fora da Meta (Farol Vermelho)', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; avaliado=SIM; farol=bad', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI avaliadas como fora da meta (bad)' },
    { codigo: 'Preditivas_Previstas', nome: 'Preditivas Operacionais Previstas', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=PREDITIVA; elegivel_consolidado=SIM; previsto=SIM', aplicar_competencia: true, ativo: true, descricao: 'Observações de medidas preditivas operacionais previstas na competência' },
    { codigo: 'Preditivas_Registradas', nome: 'Preditivas Operacionais Preenchidas', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=PREDITIVA; elegivel_consolidado=SIM; registrado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Observações de medidas preditivas com valor registrado' },
    { codigo: 'Preditivas_Avaliadas', nome: 'Preditivas Operacionais Avaliadas', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=PREDITIVA; elegivel_consolidado=SIM; avaliado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Observações de medidas preditivas registradas e com farol' },
    { codigo: 'Preditivas_Na_Meta', nome: 'Preditivas na Meta (Farol Verde)', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=PREDITIVA; elegivel_consolidado=SIM; avaliado=SIM; farol=good', aplicar_competencia: true, ativo: true, descricao: 'Observações de medidas preditivas avaliadas na meta (good)' },
    { codigo: 'Preditivas_Fora_Da_Meta', nome: 'Preditivas Fora da Meta (Farol Vermelho)', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=PREDITIVA; elegivel_consolidado=SIM; avaliado=SIM; farol=bad', aplicar_competencia: true, ativo: true, descricao: 'Observações de medidas preditivas avaliadas fora da meta (bad)' },
    { codigo: 'Acoes_Com_Prazo', nome: 'Ações Válidas com Prazo Atual', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'ativo=SIM; invalida=NAO; elegivel_execucao=SIM; tem_prazo_atual=SIM', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas elegíveis que possuem prazo atual definido (denominador oficial da taxa de vencidas)' },
    { codigo: 'Acoes_Sem_Prazo', nome: 'Ações Válidas sem Prazo Atual', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'ativo=SIM; invalida=NAO; elegivel_execucao=SIM; tem_prazo_atual=NAO', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas elegíveis sem prazo atual cadastrado (expostas como lacuna de planejamento)' },
    { codigo: 'Acoes_Antecipadas_Futuras', nome: 'Ações Concluídas Antecipadamente (Prazo Futuro)', fonte: 'BOX5', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'ativo=SIM; invalida=NAO; elegivel_execucao=SIM; classificacao_aderencia=ANTECIPADA_FUTURA', aplicar_competencia: false, ativo: true, descricao: 'Ações válidas já concluídas cujo prazo original pertence a competência futura (fora do denominador de aderência até o vencimento)' },
    { codigo: 'Peso_KPIs_Elegiveis_Meta', nome: 'Peso Exigível de KPIs (Denominador de Meta)', fonte: 'BOX6', agregacao: 'SOMA', coluna_soma: 'peso_elegivel_meta', filtros: 'tipo=KPI; elegivel_consolidado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Soma ponderada dos KPIs exigíveis (previstos em meses encerrados + avaliados no mês em curso)' },
    { codigo: 'Peso_KPIs_Na_Meta', nome: 'Peso de KPIs na Meta (Farol Verde)', fonte: 'BOX6', agregacao: 'SOMA', coluna_soma: 'peso_na_meta', filtros: 'tipo=KPI; elegivel_consolidado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Soma ponderada dos KPIs avaliados na meta (farol verde) até o mês atual' },
    { codigo: 'Peso_KPIs_Atencao', nome: 'Peso de KPIs em Atenção (Farol Amarelo)', fonte: 'BOX6', agregacao: 'SOMA', coluna_soma: 'peso_atencao', filtros: 'tipo=KPI; elegivel_consolidado=SIM', aplicar_competencia: true, ativo: true, descricao: 'Soma ponderada dos KPIs avaliados na faixa de tolerância/atenção (farol amarelo) até o mês atual' },
    { codigo: 'KPIs_Sem_Resultado_Encerrado', nome: 'KPIs sem Medição em Mês Encerrado', fonte: 'BOX6', agregacao: 'CONTAGEM', coluna_soma: '', filtros: 'tipo=KPI; elegivel_consolidado=SIM; mes_encerrado=SIM; registrado=NAO', aplicar_competencia: true, ativo: true, descricao: 'Observações de KPI operacional sem resultado preenchido em competências já encerradas (omissão de reporte)' }
  ]);

  const FORMULA_SAUDE_PADRAO =
    'SE(E(Acoes_Validas <= 0; Peso_KPIs_Elegiveis_Meta <= 0); NULO; ' +
    'MAX(0; MIN(100; ' +
    'SE(E(Acoes_Validas > 0; Peso_KPIs_Elegiveis_Meta > 0); ' +
      'ARRED((' +
        'MAX(0; MIN(100; ((Acoes_Concluidas / Acoes_Validas) * 60) + ((Soma_Percentuais_Mensurados / Acoes_Validas) * 0,40) - MIN(25; SE(Acoes_Com_Prazo > 0; (Acoes_Vencidas / Acoes_Com_Prazo) * 50; 0)))) * 0,45' +
      ') + (' +
        'MIN(100; ((Peso_KPIs_Na_Meta + (Peso_KPIs_Atencao * B6_PESO_AMARELO_SAUDE)) / Peso_KPIs_Elegiveis_Meta) * 100) * 0,55' +
      '); 0); ' +
    'SE(Acoes_Validas > 0; ' +
      'ARRED(MIN(HS_TETO_SEM_BOX6; MAX(0; MIN(100; ((Acoes_Concluidas / Acoes_Validas) * 60) + ((Soma_Percentuais_Mensurados / Acoes_Validas) * 0,40) - MIN(25; SE(Acoes_Com_Prazo > 0; (Acoes_Vencidas / Acoes_Com_Prazo) * 50; 0)))) * (HS_TETO_SEM_BOX6 / 100)); 0); ' +
      'ARRED(MIN(100; ((Peso_KPIs_Na_Meta + (Peso_KPIs_Atencao * B6_PESO_AMARELO_SAUDE)) / Peso_KPIs_Elegiveis_Meta) * 100) * 0,55; 0)' +
    ')))))';

  const DEFAULT_FORMULAS = Object.freeze([
    {
      codigo: 'conclusao_plano',
      nome: 'Execução do Plano (Box 5)',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED((Acoes_Concluidas / Acoes_Validas) * 100; 1)',
      ativo: true,
      descricao: 'Percentual de ações válidas concluídas no plano de ação (Box 5).'
    },
    {
      codigo: 'avanco_medio',
      nome: 'Avanço Físico Médio (Box 5)',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED(Soma_Percentuais_Mensurados / Acoes_Validas; 1)',
      ativo: true,
      descricao: 'Média do percentual físico sobre o total de ações válidas (ações A confirmar e sem medição entram como 0%).'
    },
    {
      codigo: 'taxa_vencidas',
      nome: 'Taxa de Ações Vencidas',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MENOR_MELHOR',
      formula: 'ARRED((Acoes_Vencidas / Acoes_Com_Prazo) * 100; 1)',
      ativo: true,
      descricao: 'Proporção de ações abertas com prazo atual vencido sobre o total de ações válidas com prazo definido.'
    },
    {
      codigo: 'aderencia_prazo_original',
      nome: 'Aderência ao Prazo Original',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED((Acoes_No_Prazo_Original / Acoes_Avaliaveis_Prazo_Original) * 100; 1)',
      ativo: true,
      descricao: 'Proporção de ações entregues até a data original entre todas as ações já exigíveis pelo baseline.'
    },
    {
      codigo: 'atingimento_kpi',
      nome: 'KPIs na Meta (Box 6)',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED((Peso_KPIs_Na_Meta / Peso_KPIs_Elegiveis_Meta) * 100; 1)',
      ativo: true,
      descricao: 'Percentual de KPIs operacionais na meta (sobre previstos em mês encerrado, avaliados em mês aberto e ponderado no consolidado).'
    },
    {
      codigo: 'cobertura_box6',
      nome: 'Cobertura de Medição (Box 6)',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED((KPIs_Registrados / KPIs_Previstos) * 100; 1)',
      ativo: true,
      descricao: 'Percentual de períodos/KPIs operacionais previstos que já possuem valor preenchido.'
    },
    {
      codigo: 'cobertura_avaliacao_kpi',
      nome: 'Cobertura de Avaliação de KPIs',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED((KPIs_Avaliados / KPIs_Previstos) * 100; 1)',
      ativo: true,
      descricao: 'Percentual de KPIs operacionais previstos que possuem valor preenchido e farol atribuído.'
    },
    {
      codigo: 'atingimento_preditiva',
      nome: 'Medidas Preditivas na Meta (Box 6)',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MAIOR_MELHOR',
      formula: 'ARRED((Preditivas_Na_Meta / Preditivas_Avaliadas) * 100; 1)',
      ativo: true,
      descricao: 'Percentual de medidas preditivas operacionais avaliadas que estão na meta.'
    },
    {
      codigo: 'indice_efetividade',
      nome: 'Índice de Inefetividade (Execução s/ Resultado)',
      categoria: 'OFICIAL',
      unidade: '%',
      casas_decimais: 1,
      direcao: 'MENOR_MELHOR',
      formula: 'SE(E(Acoes_Validas > 0; KPIs_Previstos > 0; Peso_KPIs_Elegiveis_Meta > 0); ARRED((Acoes_Concluidas / Acoes_Validas) * (1 - (Peso_KPIs_Na_Meta / Peso_KPIs_Elegiveis_Meta)) * 100; 1); NULO)',
      ativo: true,
      descricao: 'Mede esforço entregue sem conversão em KPI na meta (quanto maior, maior o alerta de inefetividade).'
    },
    {
      codigo: 'indice_saude',
      nome: 'Índice de Saúde (Health Score)',
      categoria: 'OFICIAL',
      unidade: 'pts',
      casas_decimais: 0,
      direcao: 'MAIOR_MELHOR',
      formula: FORMULA_SAUDE_PADRAO,
      ativo: true,
      descricao: 'Nota global de 0 a 100 combinando Box 5 (45%: conclusão, avanço sobre válidas e penalidade de atraso sobre ações com prazo) e Box 6 (55%: KPIs na meta com crédito parcial para amarelo), limitada por teto parcial sem Box 6.'
    },
    {
      codigo: 'score_criticidade',
      nome: 'Score de Criticidade (Ordenação)',
      categoria: 'OFICIAL',
      unidade: 'pts',
      casas_decimais: 0,
      direcao: 'MENOR_MELHOR',
      formula: '(KPIs_Fora_Da_Meta * 100) + (Acoes_Vencidas * 25) + (KPIs_Atencao * 10) + (KPIs_Sem_Resultado_Encerrado * CRIT_PESO_OMISSAO_KPI) + (Acoes_Sem_Prazo * CRIT_PESO_ACAO_SEM_PRAZO) + (Acoes_A_Confirmar * CRIT_PESO_ACAO_A_CONFIRMAR) + SE(Acoes_Validas == 0; CRIT_PESO_PLANO_VAZIO; 0)',
      ativo: true,
      descricao: 'Pontuação usada para priorizar projetos mais críticos no topo da carteira, somando desvios de meta, atrasos e omissões de governança.'
    }
  ]);

  const OFFICIAL_CODES = Object.freeze(DEFAULT_FORMULAS.map(f => f.codigo));

  const FUNCTION_SPECS = Object.freeze(Object.assign(Object.create(null), {
    SE: { canonical: 'IF', minArgs: 2, maxArgs: 3 },
    IF: { canonical: 'IF', minArgs: 2, maxArgs: 3 },
    E: { canonical: 'AND', minArgs: 1, maxArgs: 32 },
    AND: { canonical: 'AND', minArgs: 1, maxArgs: 32 },
    OU: { canonical: 'OR', minArgs: 1, maxArgs: 32 },
    OR: { canonical: 'OR', minArgs: 1, maxArgs: 32 },
    NAO: { canonical: 'NOT', minArgs: 1, maxArgs: 1 },
    NÃO: { canonical: 'NOT', minArgs: 1, maxArgs: 1 },
    NOT: { canonical: 'NOT', minArgs: 1, maxArgs: 1 },
    MIN: { canonical: 'MIN', minArgs: 1, maxArgs: 32 },
    MÍNIMO: { canonical: 'MIN', minArgs: 1, maxArgs: 32 },
    MINIMO: { canonical: 'MIN', minArgs: 1, maxArgs: 32 },
    MAX: { canonical: 'MAX', minArgs: 1, maxArgs: 32 },
    MÁXIMO: { canonical: 'MAX', minArgs: 1, maxArgs: 32 },
    MAXIMO: { canonical: 'MAX', minArgs: 1, maxArgs: 32 },
    ABS: { canonical: 'ABS', minArgs: 1, maxArgs: 1 },
    ARRED: { canonical: 'ROUND', minArgs: 1, maxArgs: 2 },
    ROUND: { canonical: 'ROUND', minArgs: 1, maxArgs: 2 },
    SEERRO: { canonical: 'IFERROR', minArgs: 2, maxArgs: 2 },
    IFERROR: { canonical: 'IFERROR', minArgs: 2, maxArgs: 2 },
    COALESCE: { canonical: 'COALESCE', minArgs: 2, maxArgs: 16 },
    EVAZIO: { canonical: 'ISBLANK', minArgs: 1, maxArgs: 1 },
    ISBLANK: { canonical: 'ISBLANK', minArgs: 1, maxArgs: 1 },
    NULO: { canonical: 'NULL_FN', minArgs: 0, maxArgs: 0 },
    VAZIO: { canonical: 'NULL_FN', minArgs: 0, maxArgs: 0 }
  }));

  const LITERAL_KEYWORDS = Object.freeze(Object.assign(Object.create(null), {
    NULO: { type: 'null', value: null },
    VAZIO: { type: 'null', value: null },
    NULL: { type: 'null', value: null },
    VERDADEIRO: { type: 'boolean', value: true },
    TRUE: { type: 'boolean', value: true },
    FALSO: { type: 'boolean', value: false },
    FALSE: { type: 'boolean', value: false }
  }));

  function makeEvalError(code, message) {
    return { __govError: true, code: code || '#VALUE!', message: message || '' };
  }
  function isEvalError(v) {
    return !!(v && typeof v === 'object' && v.__govError);
  }
  function isBlankValue(v) {
    return v === null || v === undefined || v === '' || isEvalError(v);
  }

  function roundHalfAwayFromZero(num, digits) {
    const d = digits === undefined ? 0 : Math.trunc(Number(digits) || 0);
    const factor = Math.pow(10, d);
    if (!Number.isFinite(factor) || factor === 0) return Math.round(num);
    const scaled = Math.abs(num) * factor;
    const rounded = Math.floor(scaled + 0.5 + 1e-12) / factor;
    return num < 0 ? -rounded : rounded;
  }

  /**
   * Tokenizador seguro para expressões algébricas em PT-BR e EN.
   * Suporta `;` ou `,` como separador de argumentos e `,` ou `.` como separador decimal.
   */
  function tokenizeFormula(rawExpr) {
    let src = String(rawExpr == null ? '' : rawExpr).trim();
    if (src.startsWith('=')) src = src.slice(1).trim();
    if (!src) throw new Error('A fórmula está vazia.');

    const tokens = [];
    let i = 0;
    const len = src.length;

    while (i < len) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }

      if (ch === '(' || ch === ')') {
        tokens.push({ type: ch, value: ch, pos: i });
        i++;
        continue;
      }

      if (ch === ';') {
        tokens.push({ type: 'SEP', value: ';', pos: i });
        i++;
        continue;
      }

      if (ch === ',') {
        tokens.push({ type: 'SEP', value: ',', pos: i });
        i++;
        continue;
      }

      if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
        tokens.push({ type: 'OP', value: ch, pos: i });
        i++;
        continue;
      }

      if (ch === '>' || ch === '<' || ch === '=' || ch === '!') {
        const two = src.slice(i, i + 2);
        if (two === '>=' || two === '<=' || two === '==' || two === '!=' || two === '<>') {
          tokens.push({ type: 'CMP', value: two === '==' ? '=' : two === '!=' ? '<>' : two, pos: i });
          i += 2;
          continue;
        }
        if (ch === '!') {
          throw new Error('Operador "!" isolado na posição ' + (i + 1) + '. Use NAO(...) ou <>.');
        }
        tokens.push({ type: 'CMP', value: ch, pos: i });
        i++;
        continue;
      }

      if (/\d/.test(ch)) {
        const start = i;
        while (i < len && /\d/.test(src[i])) i++;
        if (i < len && src[i] === '.') {
          i++;
          if (i >= len || !/\d/.test(src[i])) throw new Error('Número decimal inválido próximo à posição ' + (start + 1) + '.');
          while (i < len && /\d/.test(src[i])) i++;
        } else if (i < len && src[i] === ',' && i + 1 < len && /\d/.test(src[i + 1])) {
          // Vírgula colada entre dígitos (ex.: 0,55) é tratada como decimal brasileiro.
          i++;
          while (i < len && /\d/.test(src[i])) i++;
        }
        const rawNum = src.slice(start, i);
        const normalized = rawNum.replace(',', '.');
        const numVal = Number(normalized);
        if (!Number.isFinite(numVal)) throw new Error('Número inválido "' + rawNum + '".');
        tokens.push({ type: 'NUMBER', value: numVal, raw: rawNum, pos: start });
        continue;
      }

      if (/[A-Za-zÀ-ÿ_]/.test(ch)) {
        const start = i;
        while (i < len && /[A-Za-zÀ-ÿ0-9_]/.test(src[i])) i++;
        const ident = src.slice(start, i);
        tokens.push({ type: 'IDENT', value: ident, pos: start });
        continue;
      }

      throw new Error('Caractere inesperado "' + ch + '" na posição ' + (i + 1) + '.');
    }

    return tokens;
  }

  /**
   * Parser descendente recursivo (sem eval / Function):
   * Precedência: OU -> E -> Comparação (=, <>, <, <=, >, >=) -> Adição (+, -) -> Multiplicação (*, /) -> Unário (-, +, NAO) -> Primário.
   */
  function parseFormula(rawExpr) {
    try {
      const tokens = tokenizeFormula(rawExpr);
      let pos = 0;
      const symbols = new Set();
      const functions = new Set();

      function peek() { return tokens[pos] || null; }
      function consume(expectedType, expectedVal) {
        const t = tokens[pos];
        if (!t) throw new Error('Fim inesperado da fórmula.');
        if (expectedType && t.type !== expectedType) {
          throw new Error('Esperado "' + expectedType + '", encontrado "' + t.value + '" na posição ' + (t.pos + 1) + '.');
        }
        if (expectedVal && t.value !== expectedVal) {
          throw new Error('Esperado "' + expectedVal + '", encontrado "' + t.value + '" na posição ' + (t.pos + 1) + '.');
        }
        pos++;
        return t;
      }

      function parseExpr() {
        return parseOr();
      }

      function parseOr() {
        let left = parseAnd();
        while (peek() && peek().type === 'IDENT' && /^(?:OU|OR)$/i.test(peek().value) && (!tokens[pos + 1] || tokens[pos + 1].type !== '(')) {
          consume('IDENT');
          const right = parseAnd();
          left = { kind: 'call', fn: 'OR', args: [left, right] };
        }
        return left;
      }

      function parseAnd() {
        let left = parseComparison();
        while (peek() && peek().type === 'IDENT' && /^(?:E|AND)$/i.test(peek().value) && (!tokens[pos + 1] || tokens[pos + 1].type !== '(')) {
          consume('IDENT');
          const right = parseComparison();
          left = { kind: 'call', fn: 'AND', args: [left, right] };
        }
        return left;
      }

      function parseComparison() {
        let left = parseAdditive();
        while (peek() && peek().type === 'CMP') {
          const op = consume('CMP').value;
          const right = parseAdditive();
          left = { kind: 'binary', op: op, left: left, right: right };
        }
        return left;
      }

      function parseAdditive() {
        let left = parseMultiplicative();
        while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
          const op = consume('OP').value;
          const right = parseMultiplicative();
          left = { kind: 'binary', op: op, left: left, right: right };
        }
        return left;
      }

      function parseMultiplicative() {
        let left = parseUnary();
        while (peek() && peek().type === 'OP' && (peek().value === '*' || peek().value === '/')) {
          const op = consume('OP').value;
          const right = parseUnary();
          left = { kind: 'binary', op: op, left: left, right: right };
        }
        return left;
      }

      function parseUnary() {
        const t = peek();
        if (t && t.type === 'OP' && (t.value === '-' || t.value === '+')) {
          consume('OP');
          const arg = parseUnary();
          return t.value === '-' ? { kind: 'unary', op: '-', arg: arg } : arg;
        }
        return parsePrimary();
      }

      function parsePrimary() {
        const t = peek();
        if (!t) throw new Error('Expressão incompleta no final da fórmula.');

        if (t.type === '(') {
          consume('(');
          const inner = parseExpr();
          consume(')');
          return { kind: 'group', expr: inner };
        }

        if (t.type === 'NUMBER') {
          consume('NUMBER');
          return { kind: 'number', value: t.value };
        }

        if (t.type === 'IDENT') {
          const ident = consume('IDENT').value;
          const upper = ident.toUpperCase();

          if (peek() && peek().type === '(') {
            const spec = hasOwn(FUNCTION_SPECS, upper) ? FUNCTION_SPECS[upper] : null;
            if (!spec) {
              throw new Error('Função desconhecida "' + ident + '". Funções aceitas: SE, E, OU, NAO, MIN, MAX, ABS, ARRED, SEERRO, EVAZIO.');
            }
            consume('(');
            const args = [];
            if (peek() && peek().type !== ')') {
              args.push(parseExpr());
              while (peek() && peek().type === 'SEP') {
                consume('SEP');
                args.push(parseExpr());
              }
            }
            consume(')');
            if (args.length < spec.minArgs || args.length > spec.maxArgs) {
              throw new Error('A função "' + ident + '" exige entre ' + spec.minArgs + ' e ' + spec.maxArgs + ' argumento(s), mas recebeu ' + args.length + '.');
            }
            if (spec.canonical === 'NULL_FN') return { kind: 'null' };
            functions.add(spec.canonical);
            return { kind: 'call', fn: spec.canonical, args: args };
          }

          if (hasOwn(LITERAL_KEYWORDS, upper)) {
            const kw = LITERAL_KEYWORDS[upper];
            if (kw.type === 'null') return { kind: 'null' };
            return { kind: 'boolean', value: kw.value };
          }

          symbols.add(ident);
          return { kind: 'symbol', name: ident };
        }

        throw new Error('Elemento inesperado "' + t.value + '" na posição ' + (t.pos + 1) + '.');
      }

      const ast = parseExpr();
      if (pos < tokens.length) {
        throw new Error('Trecho inesperado "' + tokens[pos].value + '" após o término da expressão (posição ' + (tokens[pos].pos + 1) + ').');
      }

      return {
        ok: true,
        ast: ast,
        symbols: Array.from(symbols),
        functions: Array.from(functions),
        error: ''
      };
    } catch (err) {
      return {
        ok: false,
        ast: null,
        symbols: [],
        functions: [],
        error: err && err.message ? err.message : String(err)
      };
    }
  }

  function toNumericStrict(val) {
    if (isEvalError(val)) return val;
    if (val === null || val === undefined || val === '') return makeEvalError('#VALUE!', 'Valor vazio em operação numérica');
    if (typeof val === 'boolean') return val ? 1 : 0;
    const n = Number(val);
    if (!Number.isFinite(n)) return makeEvalError('#VALUE!', 'Valor não numérico');
    return n;
  }

  function toBooleanStrict(val) {
    if (isEvalError(val)) return val;
    if (val === null || val === undefined || val === '') return false;
    if (typeof val === 'boolean') return val;
    const n = Number(val);
    if (!Number.isFinite(n)) return makeEvalError('#VALUE!', 'Condição lógica inválida');
    return n !== 0;
  }

  function evalAstNode(node, lookupSymbol) {
    if (!node) return makeEvalError('#VALUE!', 'AST vazia');

    switch (node.kind) {
      case 'number':
        return node.value;
      case 'boolean':
        return node.value;
      case 'null':
        return null;
      case 'group':
        return evalAstNode(node.expr, lookupSymbol);
      case 'symbol': {
        const v = lookupSymbol(node.name);
        return v === undefined ? makeEvalError('#NAME?', 'Variável desconhecida: ' + node.name) : v;
      }
      case 'unary': {
        const arg = toNumericStrict(evalAstNode(node.arg, lookupSymbol));
        if (isEvalError(arg)) return arg;
        return node.op === '-' ? -arg : arg;
      }
      case 'binary': {
        const lvRaw = evalAstNode(node.left, lookupSymbol);
        if (isEvalError(lvRaw)) return lvRaw;
        const rvRaw = evalAstNode(node.right, lookupSymbol);
        if (isEvalError(rvRaw)) return rvRaw;

        if (node.op === '=' || node.op === '<>') {
          const lvBlank = lvRaw === null || lvRaw === undefined || lvRaw === '';
          const rvBlank = rvRaw === null || rvRaw === undefined || rvRaw === '';
          let eq;
          if (lvBlank && rvBlank) eq = true;
          else if (lvBlank || rvBlank) eq = false;
          else eq = Number(lvRaw) === Number(rvRaw) || String(lvRaw) === String(rvRaw);
          return node.op === '=' ? eq : !eq;
        }

        const lv = toNumericStrict(lvRaw);
        if (isEvalError(lv)) return lv;
        const rv = toNumericStrict(rvRaw);
        if (isEvalError(rv)) return rv;

        if (node.op === '+') return lv + rv;
        if (node.op === '-') return lv - rv;
        if (node.op === '*') return lv * rv;
        if (node.op === '/') {
          if (rv === 0) return makeEvalError('#DIV/0!', 'Divisão por zero');
          return lv / rv;
        }
        if (node.op === '>') return lv > rv;
        if (node.op === '>=') return lv >= rv;
        if (node.op === '<') return lv < rv;
        if (node.op === '<=') return lv <= rv;
        return makeEvalError('#VALUE!', 'Operador desconhecido: ' + node.op);
      }
      case 'call': {
        const fn = node.fn;
        if (fn === 'IF') {
          const cond = toBooleanStrict(evalAstNode(node.args[0], lookupSymbol));
          if (isEvalError(cond)) return cond;
          if (cond) return evalAstNode(node.args[1], lookupSymbol);
          return node.args[2] ? evalAstNode(node.args[2], lookupSymbol) : null;
        }
        if (fn === 'IFERROR') {
          const primary = evalAstNode(node.args[0], lookupSymbol);
          if (isEvalError(primary)) return evalAstNode(node.args[1], lookupSymbol);
          return primary;
        }
        if (fn === 'COALESCE') {
          for (let i = 0; i < node.args.length; i++) {
            const candidate = evalAstNode(node.args[i], lookupSymbol);
            if (!isBlankValue(candidate)) return candidate;
          }
          return null;
        }
        if (fn === 'ISBLANK') {
          const v = evalAstNode(node.args[0], lookupSymbol);
          return isBlankValue(v);
        }
        if (fn === 'AND' || fn === 'OR') {
          let acc = fn === 'AND';
          let firstErr = null;
          for (let i = 0; i < node.args.length; i++) {
            const b = toBooleanStrict(evalAstNode(node.args[i], lookupSymbol));
            if (isEvalError(b)) {
              if (!firstErr) firstErr = b;
            } else {
              acc = fn === 'AND' ? (acc && b) : (acc || b);
            }
          }
          return firstErr || acc;
        }
        if (fn === 'NOT') {
          const b = toBooleanStrict(evalAstNode(node.args[0], lookupSymbol));
          if (isEvalError(b)) return b;
          return !b;
        }
        if (fn === 'ABS') {
          const v = toNumericStrict(evalAstNode(node.args[0], lookupSymbol));
          return isEvalError(v) ? v : Math.abs(v);
        }
        if (fn === 'ROUND') {
          const v = toNumericStrict(evalAstNode(node.args[0], lookupSymbol));
          if (isEvalError(v)) return v;
          const digits = node.args[1] ? toNumericStrict(evalAstNode(node.args[1], lookupSymbol)) : 0;
          if (isEvalError(digits)) return digits;
          return roundHalfAwayFromZero(v, digits);
        }
        if (fn === 'MIN' || fn === 'MAX') {
          const nums = [];
          for (let i = 0; i < node.args.length; i++) {
            const v = toNumericStrict(evalAstNode(node.args[i], lookupSymbol));
            if (isEvalError(v)) return v;
            nums.push(v);
          }
          return fn === 'MIN' ? Math.min.apply(null, nums) : Math.max.apply(null, nums);
        }
        return makeEvalError('#NAME?', 'Função não suportada: ' + fn);
      }
      default:
        return makeEvalError('#VALUE!', 'Nó desconhecido');
    }
  }

  function evaluateAst(ast, scopeMap) {
    const map = scopeMap || Object.create(null);
    const raw = evalAstNode(ast, name => {
      if (hasOwn(map, name)) return map[name];
      const lower = String(name).toLowerCase();
      const keys = Object.keys(map);
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === lower) return map[keys[i]];
      }
      return undefined;
    });
    if (isEvalError(raw) || raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'boolean') return raw ? 1 : 0;
    return Number.isFinite(raw) ? raw : null;
  }

  /**
   * Analisa especificação de filtros da Camada 1, ex.:
   * "elegivel_execucao=SIM; status=Concluída" ou "classificacao_aderencia=NO_PRAZO|CONCLUIDA_FORA"
   */
  function parseFilterSpec(filterStr, fonte) {
    const schema = String(fonte || '').toUpperCase() === 'BOX6' ? BOX6_COL_MAP : BOX5_COL_MAP;
    const raw = String(filterStr == null ? '' : filterStr).trim();
    if (!raw) return { ok: true, clauses: [], error: '' };

    const parts = raw.split(';').map(s => s.trim()).filter(Boolean);
    const clauses = [];

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const m = part.match(/^([A-Za-z0-9_]+)\s*(>=|<=|!=|<>|=|>|<)\s*(.+)$/);
      if (!m) {
        return { ok: false, clauses: [], error: 'Filtro inválido "' + part + '". Use o formato coluna=valor separado por ponto e vírgula.' };
      }
      const field = m[1].trim();
      const op = m[2] === '!=' ? '<>' : m[2];
      const valRaw = m[3].trim();
      const colInfo = hasOwn(schema, field) ? schema[field] : null;
      if (!colInfo) {
        return {
          ok: false,
          clauses: [],
          error: 'Coluna "' + field + '" não existe na fonte ' + fonte + '. Colunas disponíveis: ' + Object.keys(schema).join(', ')
        };
      }
      const values = valRaw.split('|').map(v => v.trim()).filter(v => v.length > 0);
      if (!values.length) {
        return { ok: false, clauses: [], error: 'Valor vazio no filtro "' + part + '".' };
      }
      if (values.length > 1 && op !== '=') {
        return { ok: false, clauses: [], error: 'Múltiplos valores com "|" só são permitidos com o operador "=" em "' + part + '".' };
      }
      clauses.push({
        field: field,
        col: colInfo.col,
        type: colInfo.type,
        op: op,
        values: values
      });
    }
    return { ok: true, clauses: clauses, error: '' };
  }

  function matchClause(row, clause) {
    const cell = (row && hasOwn(row, clause.field)) ? row[clause.field] : undefined;
    if (clause.op === '=') {
      return clause.values.some(v => {
        if (clause.type === 'number') return Number(cell) === Number(v);
        return String(cell == null ? '' : cell) === v;
      });
    }
    if (clause.op === '<>') {
      const target = clause.values[0];
      if (clause.type === 'number') return Number(cell) !== Number(target);
      return String(cell == null ? '' : cell) !== target;
    }
    const numCell = Number(cell);
    const numTarget = Number(clause.values[0]);
    if (!Number.isFinite(numCell) || !Number.isFinite(numTarget)) return false;
    if (clause.op === '>') return numCell > numTarget;
    if (clause.op === '>=') return numCell >= numTarget;
    if (clause.op === '<') return numCell < numTarget;
    if (clause.op === '<=') return numCell <= numTarget;
    return false;
  }

  function paramsToMap(paramsList) {
    const map = Object.create(null);
    DEFAULT_PARAMS.forEach(p => { map[p.chave] = p.valor; });
    (paramsList || []).forEach(p => {
      if (!p || typeof p !== 'object') return;
      const key = String(p.chave || '').trim();
      if (!key || key === '__proto__' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return;
      const spec = hasOwn(DEFAULT_PARAMS_MAP, key) ? DEFAULT_PARAMS_MAP[key] : null;
      const tipo = spec ? spec.tipo : String(p.tipo || 'NUMBER').trim().toUpperCase();
      if (tipo === 'BOOLEAN') {
        const pb = parseBooleanParamValue(p.valor);
        if (pb.valid) map[key] = pb.value;
      } else if (tipo === 'NUMBER') {
        const pn = parseNumericParamValue(p.valor);
        if (pn.valid) map[key] = pn.value;
      }
    });
    return map;
  }

  /**
   * Valida toda a configuração de governança (Parâmetros, Variáveis Camada 1 e Fórmulas Camada 2),
   * verifica referências e ordena as fórmulas topologicamente (detectando qualquer ciclo).
   */
  function validateGovernanceConfig(rawConfig) {
    const config = rawConfig || {};
    const variables = Array.isArray(config.variaveis) && config.variaveis.length ? config.variaveis : DEFAULT_VARIABLES;
    const formulas = Array.isArray(config.formulas) && config.formulas.length ? config.formulas : DEFAULT_FORMULAS;
    const paramsList = Array.isArray(config.parametros) && config.parametros.length ? config.parametros : DEFAULT_PARAMS;

    const errors = [];
    const warnings = [];
    const invalidParamKeys = Object.create(null);

    paramsList.forEach((p, idx) => {
      if (!p || typeof p !== 'object') {
        errors.push('Parâmetro na linha ' + (idx + 1) + ' é inválido.');
        return;
      }
      const key = String(p.chave || '').trim();
      if (!key) {
        errors.push('Parâmetro na linha ' + (idx + 1) + ' está sem chave.');
        return;
      }
      if (key === '__proto__' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        errors.push('Chave de parâmetro inválida "' + key + '": use apenas letras sem acento, números e underscore (_).');
        return;
      }
      const spec = hasOwn(DEFAULT_PARAMS_MAP, key) ? DEFAULT_PARAMS_MAP[key] : null;
      const rawTipo = (p.tipo === undefined || p.tipo === null || String(p.tipo).trim() === '')
        ? (spec ? spec.tipo : 'NUMBER')
        : String(p.tipo).trim().toUpperCase();

      if (spec && rawTipo !== spec.tipo) {
        invalidParamKeys[key] = true;
        errors.push('Parâmetro "' + key + '": tipo "' + rawTipo + '" incompatível com o tipo oficial (' + spec.tipo + ').');
        return;
      }
      if (rawTipo !== 'NUMBER' && rawTipo !== 'BOOLEAN') {
        invalidParamKeys[key] = true;
        errors.push('Parâmetro "' + key + '": tipo "' + rawTipo + '" inválido (use NUMBER ou BOOLEAN).');
        return;
      }

      if (rawTipo === 'BOOLEAN') {
        const pb = parseBooleanParamValue(p.valor);
        if (!pb.valid) {
          invalidParamKeys[key] = true;
          errors.push('Parâmetro booleano "' + key + '" possui valor inválido (' + String(p.valor) + '). Use SIM/NAO ou TRUE/FALSE.');
        }
        return;
      }

      const pn = parseNumericParamValue(p.valor);
      if (!pn.valid) {
        invalidParamKeys[key] = true;
        errors.push('Parâmetro numérico "' + key + '" possui valor inválido ou não numérico (' + String(p.valor) + ').');
        return;
      }

      const minBound = spec
        ? spec.min
        : (hasCellField(p.min) ? parseNumericParamValue(p.min).value : NaN);
      const maxBound = spec
        ? spec.max
        : (hasCellField(p.max) ? parseNumericParamValue(p.max).value : NaN);

      if (Number.isFinite(minBound) && Number.isFinite(maxBound) && (pn.value < minBound || pn.value > maxBound)) {
        invalidParamKeys[key] = true;
        errors.push('Parâmetro ' + key + ' (' + pn.value + ') deve estar entre ' + minBound + ' e ' + maxBound + '.');
      } else if (Number.isFinite(minBound) && pn.value < minBound) {
        invalidParamKeys[key] = true;
        errors.push('Parâmetro ' + key + ' (' + pn.value + ') não pode ser menor que ' + minBound + '.');
      } else if (Number.isFinite(maxBound) && pn.value > maxBound) {
        invalidParamKeys[key] = true;
        errors.push('Parâmetro ' + key + ' (' + pn.value + ') não pode ser maior que ' + maxBound + '.');
      }
    });

    const paramMap = paramsToMap(paramsList);

    if (!invalidParamKeys.HS_ATENCAO && !invalidParamKeys.HS_SAUDAVEL && paramMap.HS_ATENCAO >= paramMap.HS_SAUDAVEL) {
      errors.push('Parâmetros de Saúde inválidos: HS_ATENCAO (' + paramMap.HS_ATENCAO + ') deve ser menor que HS_SAUDAVEL (' + paramMap.HS_SAUDAVEL + ').');
    }
    if (!invalidParamKeys.AGING_LIMITE_1 && !invalidParamKeys.AGING_LIMITE_2 && paramMap.AGING_LIMITE_1 >= paramMap.AGING_LIMITE_2) {
      errors.push('Parâmetros de Aging inválidos: AGING_LIMITE_1 (' + paramMap.AGING_LIMITE_1 + ') deve ser menor que AGING_LIMITE_2 (' + paramMap.AGING_LIMITE_2 + ').');
    }
    if (!invalidParamKeys.HS_TETO_SEM_BOX6 && !invalidParamKeys.HS_SAUDAVEL && paramMap.HS_TETO_SEM_BOX6 >= paramMap.HS_SAUDAVEL) {
      warnings.push('Parâmetro HS_TETO_SEM_BOX6 (' + paramMap.HS_TETO_SEM_BOX6 + ') está igual ou acima de HS_SAUDAVEL (' + paramMap.HS_SAUDAVEL + ').');
    }
    if (!invalidParamKeys.EFET_BAIXA_TRACAO_EXEC_MAX && !invalidParamKeys.EFET_EXECUCAO_MIN && paramMap.EFET_BAIXA_TRACAO_EXEC_MAX >= paramMap.EFET_EXECUCAO_MIN) {
      warnings.push('Parâmetro EFET_BAIXA_TRACAO_EXEC_MAX (' + paramMap.EFET_BAIXA_TRACAO_EXEC_MAX + ') está igual ou acima de EFET_EXECUCAO_MIN (' + paramMap.EFET_EXECUCAO_MIN + ').');
    }
    if (
      !invalidParamKeys.B6_TOLERANCIA_MES_1 &&
      !invalidParamKeys.B6_TOLERANCIA_MES_2 &&
      !invalidParamKeys.B6_TOLERANCIA_PADRAO &&
      (paramMap.B6_TOLERANCIA_MES_1 < paramMap.B6_TOLERANCIA_MES_2 || paramMap.B6_TOLERANCIA_MES_2 < paramMap.B6_TOLERANCIA_PADRAO)
    ) {
      errors.push(
        'Curva de tolerância do Box 6 inválida: deve seguir rampa não crescente B6_TOLERANCIA_MES_1 (' +
        paramMap.B6_TOLERANCIA_MES_1 + ') >= B6_TOLERANCIA_MES_2 (' +
        paramMap.B6_TOLERANCIA_MES_2 + ') >= B6_TOLERANCIA_PADRAO (' +
        paramMap.B6_TOLERANCIA_PADRAO + ').'
      );
    }

    const variableMap = Object.create(null);
    const activeVariables = [];

    variables.forEach((v, idx) => {
      const codigo = String(v && v.codigo || '').trim();
      if (!codigo) { errors.push('Variável na linha ' + (idx + 1) + ' está sem código.'); return; }
      if (codigo === '__proto__' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(codigo)) {
        errors.push('Código de variável inválido "' + codigo + '": use apenas letras sem acento, números e underscore (_).');
        return;
      }
      if (hasOwn(variableMap, codigo)) {
        errors.push('Código de variável duplicado: "' + codigo + '".');
        return;
      }
      const fonte = String(v.fonte || 'BOX5').toUpperCase();
      if (fonte !== 'BOX5' && fonte !== 'BOX6') {
        errors.push('Variável "' + codigo + '": fonte "' + fonte + '" inválida (use BOX5 ou BOX6).');
        return;
      }
      const agregacao = String(v.agregacao || 'CONTAGEM').toUpperCase();
      if (agregacao !== 'CONTAGEM' && agregacao !== 'SOMA') {
        errors.push('Variável "' + codigo + '": agregação "' + agregacao + '" inválida (use CONTAGEM ou SOMA).');
        return;
      }
      const schema = fonte === 'BOX6' ? BOX6_COL_MAP : BOX5_COL_MAP;
      const colSoma = String(v.coluna_soma || '').trim();
      if (agregacao === 'SOMA') {
        if (!colSoma || !hasOwn(schema, colSoma) || schema[colSoma].type !== 'number') {
          errors.push('Variável "' + codigo + '" com agregação SOMA exige uma coluna numérica válida em coluna_soma.');
          return;
        }
      }
      const parsedFilter = parseFilterSpec(v.filtros, fonte);
      if (!parsedFilter.ok) {
        errors.push('Variável "' + codigo + '": ' + parsedFilter.error);
        return;
      }
      const normalizedVar = {
        codigo: codigo,
        nome: String(v.nome || codigo).trim(),
        fonte: fonte,
        agregacao: agregacao,
        coluna_soma: colSoma,
        filtros: String(v.filtros || '').trim(),
        clauses: parsedFilter.clauses,
        aplicar_competencia: typeof v.aplicar_competencia === 'boolean'
          ? v.aplicar_competencia
          : /^(?:true|1|sim|yes)$/i.test(String(v.aplicar_competencia == null ? (fonte === 'BOX6' ? 'SIM' : 'NAO') : v.aplicar_competencia).trim()),
        ativo: v.ativo === undefined ? true : !/^(?:false|0|nao|não|no)$/i.test(String(v.ativo).trim()),
        descricao: String(v.descricao || '').trim()
      };
      variableMap[codigo] = normalizedVar;
      if (normalizedVar.ativo) activeVariables.push(normalizedVar);
    });

    DEFAULT_VARIABLES.forEach(dv => {
      if (!variableMap[dv.codigo]) {
        const parsedFilter = parseFilterSpec(dv.filtros, dv.fonte);
        if (!parsedFilter.ok) return;
        const fallbackVar = {
          codigo: dv.codigo,
          nome: dv.nome,
          fonte: dv.fonte,
          agregacao: dv.agregacao,
          coluna_soma: String(dv.coluna_soma || '').trim(),
          filtros: String(dv.filtros || '').trim(),
          clauses: parsedFilter.clauses,
          aplicar_competencia: !!dv.aplicar_competencia,
          ativo: true,
          descricao: String(dv.descricao || '').trim()
        };
        variableMap[dv.codigo] = fallbackVar;
        activeVariables.push(fallbackVar);
        warnings.push('Variável padrão "' + dv.codigo + '" ausente na configuração; adicionada automaticamente.');
      }
    });

    const formulaMap = Object.create(null);
    const activeFormulas = [];

    formulas.forEach((f, idx) => {
      const codigo = String(f && f.codigo || '').trim();
      if (!codigo) { errors.push('Indicador na linha ' + (idx + 1) + ' está sem código.'); return; }
      if (codigo === '__proto__' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(codigo)) {
        errors.push('Código de indicador inválido "' + codigo + '": use apenas letras sem acento, números e underscore (_).');
        return;
      }
      if (hasOwn(variableMap, codigo)) {
        errors.push('O código do indicador "' + codigo + '" conflita com uma variável da Camada 1 de mesmo nome.');
        return;
      }
      if (hasOwn(formulaMap, codigo)) {
        errors.push('Código de indicador duplicado: "' + codigo + '".');
        return;
      }
      const ativo = f.ativo === undefined ? true : !/^(?:false|0|nao|não|no)$/i.test(String(f.ativo).trim());
      const parsed = parseFormula(f.formula);
      if (ativo && !parsed.ok) {
        errors.push('Indicador "' + codigo + '": ' + parsed.error);
      }
      const normalizedFormula = {
        codigo: codigo,
        nome: String(f.nome || codigo).trim(),
        categoria: OFFICIAL_CODES.indexOf(codigo) >= 0 ? 'OFICIAL' : String(f.categoria || 'EXTRA').toUpperCase(),
        unidade: String(f.unidade == null ? '%' : f.unidade).trim(),
        casas_decimais: Number.isFinite(Number(f.casas_decimais)) ? Math.max(0, Math.min(4, Math.trunc(Number(f.casas_decimais)))) : 1,
        direcao: String(f.direcao || 'MAIOR_MELHOR').toUpperCase(),
        formula: String(f.formula || '').trim(),
        ativo: ativo,
        descricao: String(f.descricao || '').trim(),
        ast: parsed.ast,
        symbols: parsed.symbols,
        parseOk: parsed.ok,
        parseError: parsed.error
      };
      formulaMap[codigo] = normalizedFormula;
      if (ativo) activeFormulas.push(normalizedFormula);
    });

    OFFICIAL_CODES.forEach(reqCode => {
      if (!formulaMap[reqCode] || !formulaMap[reqCode].ativo) {
        warnings.push('Indicador oficial "' + reqCode + '" não estava ativo; usando definição padrão de segurança.');
        const fallback = DEFAULT_FORMULAS.find(d => d.codigo === reqCode);
        const parsed = parseFormula(fallback.formula);
        const clone = Object.assign({}, fallback, { ast: parsed.ast, symbols: parsed.symbols, parseOk: true, parseError: '' });
        formulaMap[reqCode] = clone;
        activeFormulas.push(clone);
      }
    });

    // Verifica símbolos desconhecidos e ordena o grafo acíclico (DAG) de indicadores
    const knownSymbols = new Set([
      ...activeVariables.map(v => v.codigo),
      ...activeFormulas.map(f => f.codigo),
      ...Object.keys(paramMap)
    ]);
    const knownLower = Object.create(null);
    knownSymbols.forEach(s => { knownLower[s.toLowerCase()] = s; });

    activeFormulas.forEach(f => {
      if (!f.parseOk) return;
      f.symbols.forEach(sym => {
        if (!knownLower[sym.toLowerCase()]) {
          errors.push('Indicador "' + f.codigo + '" referencia "' + sym + '", que não existe em GovVariaveisBase, GovFormulasIndicadores nem GovParametrosGerais.');
        }
      });
    });

    const visited = Object.create(null); // 0=unvisited, 1=visiting, 2=done
    const orderedFormulas = [];
    const formulaByLower = Object.create(null);
    activeFormulas.forEach(f => { formulaByLower[f.codigo.toLowerCase()] = f; });

    function visit(f, stack) {
      const state = visited[f.codigo] || 0;
      if (state === 2) return;
      if (state === 1) {
        errors.push('Dependência circular detectada entre indicadores: ' + stack.concat(f.codigo).join(' -> '));
        return;
      }
      visited[f.codigo] = 1;
      (f.symbols || []).forEach(sym => {
        const dep = hasOwn(formulaByLower, sym.toLowerCase()) ? formulaByLower[sym.toLowerCase()] : null;
        if (dep) visit(dep, stack.concat(f.codigo));
      });
      visited[f.codigo] = 2;
      orderedFormulas.push(f);
    }

    activeFormulas.forEach(f => {
      f.indicatorSymbols = (f.symbols || []).filter(sym => hasOwn(formulaByLower, sym.toLowerCase()));
    });

    activeFormulas.forEach(f => visit(f, []));

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings,
      paramMap: paramMap,
      variables: activeVariables,
      variableMap: variableMap,
      formulas: activeFormulas,
      orderedFormulas: orderedFormulas,
      formulaMap: formulaMap
    };
  }

  function computeBox6CompetenciaWeight(competenciaStr, ateMesAtualStr, passoOpt) {
    if (String(ateMesAtualStr || '') !== 'SIM') return 1;
    const passo = resolvePassoBox6(passoOpt);
    const m = String(competenciaStr || '').trim().match(/^(\d{4})-(\d{2})$/);
    if (!m) return 1;
    const mesesDesdeInicio = Math.max(0, (Number(m[1]) - 2026) * 12 + (Number(m[2]) - 6));
    return 1 + mesesDesdeInicio * passo;
  }

  function deriveBox5Row(row) {
    if (!row || typeof row !== 'object') return row;
    const needPrazo = !hasCellField(row.tem_prazo_atual);
    const needAtivo = row.elegivel_execucao === 'SIM' && row.ativo === undefined;
    const needInvalida = row.elegivel_execucao === 'SIM' && row.invalida === undefined;
    if (!needPrazo && !needAtivo && !needInvalida) return row;
    const clone = Object.assign({}, row);
    if (needAtivo) clone.ativo = 'SIM';
    if (needInvalida) clone.invalida = 'NAO';
    if (needPrazo) {
      let hasPrazo;
      if (row.prazo_atual !== undefined) {
        hasPrazo = Boolean(String(row.prazo_atual || '').trim());
      } else {
        hasPrazo = row.vencida_atual === 'SIM'
          ? true
          : (row.sem_prazo_aberto === 'SIM'
            ? false
            : (row.classificacao_aderencia === 'SEM_PRAZO_ORIGINAL' ? false : true));
      }
      clone.tem_prazo_atual = (clone.elegivel_execucao === 'SIM' && hasPrazo) ? 'SIM' : 'NAO';
    }
    return clone;
  }

  function deriveBox6Row(row, mesAtual, passoOpt, recomputeWeights) {
    if (!row || typeof row !== 'object') return row;
    const forceW = !!recomputeWeights;
    if (
      !forceW &&
      hasCellField(row.ate_mes_atual) &&
      hasCellField(row.registrado) &&
      hasCellField(row.mes_encerrado) &&
      hasCellField(row.elegivel_meta) &&
      hasCellField(row.peso_competencia) &&
      hasCellField(row.peso_elegivel_meta) &&
      hasCellField(row.peso_na_meta) &&
      hasCellField(row.peso_atencao)
    ) {
      return row;
    }
    const compRow = String(row.competencia || '');
    const ateMesAtual = hasCellField(row.ate_mes_atual)
      ? String(row.ate_mes_atual)
      : ((mesAtual && compRow) ? (compRow <= mesAtual ? 'SIM' : 'NAO') : 'NAO');
    const registrado = hasCellField(row.registrado)
      ? String(row.registrado)
      : (row.avaliado === 'SIM' ? 'SIM' : 'NAO');
    const mesEncerrado = hasCellField(row.mes_encerrado)
      ? String(row.mes_encerrado)
      : ((mesAtual && compRow && compRow < mesAtual) ? 'SIM' : 'NAO');
    const elegCons = row.elegivel_consolidado === 'SIM';
    const avaliado = row.avaliado === 'SIM';
    const elegivelMeta = hasCellField(row.elegivel_meta)
      ? String(row.elegivel_meta)
      : ((elegCons && ateMesAtual === 'SIM' && (mesEncerrado === 'SIM' || avaliado)) ? 'SIM' : 'NAO');
    const pesoComp = (!forceW && hasCellField(row.peso_competencia))
      ? Number(row.peso_competencia)
      : computeBox6CompetenciaWeight(compRow, ateMesAtual, passoOpt);
    const pesoElegMeta = (!forceW && hasCellField(row.peso_elegivel_meta))
      ? Number(row.peso_elegivel_meta)
      : (elegivelMeta === 'SIM' ? pesoComp : 0);
    const pesoNaMeta = (!forceW && hasCellField(row.peso_na_meta))
      ? Number(row.peso_na_meta)
      : ((elegCons && ateMesAtual === 'SIM' && avaliado && row.farol === 'good') ? pesoComp : 0);
    const pesoAtencao = (!forceW && hasCellField(row.peso_atencao))
      ? Number(row.peso_atencao)
      : ((elegCons && ateMesAtual === 'SIM' && avaliado && row.farol === 'warn') ? pesoComp : 0);

    if (
      row.ate_mes_atual === ateMesAtual &&
      row.registrado === registrado &&
      row.mes_encerrado === mesEncerrado &&
      row.elegivel_meta === elegivelMeta &&
      row.peso_competencia === pesoComp &&
      row.peso_elegivel_meta === pesoElegMeta &&
      row.peso_na_meta === pesoNaMeta &&
      row.peso_atencao === pesoAtencao
    ) {
      return row;
    }

    return Object.assign({}, row, {
      ate_mes_atual: ateMesAtual,
      registrado: registrado,
      mes_encerrado: mesEncerrado,
      elegivel_meta: elegivelMeta,
      peso_competencia: pesoComp,
      peso_elegivel_meta: pesoElegMeta,
      peso_na_meta: pesoNaMeta,
      peso_atencao: pesoAtencao
    });
  }

  /**
   * Avalia todas as variáveis da Camada 1 sobre as linhas analíticas do escopo (1 projeto ou carteira filtrada).
   */
  function evaluateVariablesForScope(box5Rows, box6Rows, validatedVariables, competencia, hoje, opts) {
    const comp = competencia == null || competencia === '' ? 'TODOS' : String(competencia);
    const mesAtual = String(hoje || '').slice(0, 7);
    const options = opts || {};
    const passo = hasOwn(options.paramMap, 'B6_PESO_PROGRESSIVO_PASSO')
      ? resolvePassoBox6(options.paramMap.B6_PESO_PROGRESSIVO_PASSO)
      : 1;
    const normBox5 = (box5Rows || []).map(deriveBox5Row);
    const normBox6 = (box6Rows || []).map(r => deriveBox6Row(r, mesAtual, passo, options.recomputeWeights));
    const result = Object.create(null);

    (validatedVariables || []).forEach(v => {
      const sourceRows = v.fonte === 'BOX6' ? normBox6 : normBox5;
      let acc = 0;
      for (let i = 0; i < sourceRows.length; i++) {
        const row = sourceRows[i];
        if (v.fonte === 'BOX6' && v.aplicar_competencia) {
          if (comp === 'TODOS') {
            if (mesAtual && String(row.competencia || '') > mesAtual) continue;
            if (!mesAtual && String(row.ate_mes_atual || '') !== 'SIM') continue;
          } else if (String(row.competencia || '') !== comp) {
            continue;
          }
        }
        let match = true;
        for (let c = 0; c < v.clauses.length; c++) {
          if (!matchClause(row, v.clauses[c])) { match = false; break; }
        }
        if (!match) continue;
        if (v.agregacao === 'SOMA') {
          const val = hasOwn(row, v.coluna_soma) ? Number(row[v.coluna_soma]) : NaN;
          if (Number.isFinite(val)) acc += val;
        } else {
          acc += 1;
        }
      }
      result[v.codigo] = acc;
    });

    return result;
  }

  /**
   * Avalia todos os indicadores da Camada 2 em ordem topológica (DAG).
   */
  function evaluateIndicatorsForScope(varsMap, orderedFormulas, paramMap, context) {
    const ctx = context || {};
    const scope = Object.assign(Object.create(null), paramMap || {}, varsMap || {});
    const values = Object.create(null);
    const competencia = String(ctx.competencia || 'TODOS');
    const mesAtual = String(ctx.hoje || '').slice(0, 7);
    const isFutureCompetencia = competencia !== 'TODOS' && mesAtual && competencia > mesAtual;

    (orderedFormulas || []).forEach(f => {
      if (!f.parseOk || !f.ast) {
        values[f.codigo] = null;
        scope[f.codigo] = null;
        return;
      }
      if (f.codigo === 'indice_efetividade' && isFutureCompetencia) {
        values[f.codigo] = null;
        scope[f.codigo] = null;
        return;
      }
      const val = evaluateAst(f.ast, scope);
      values[f.codigo] = val;
      scope[f.codigo] = val;
    });

    return values;
  }

  function evaluateHealthClassification(varsMap, indicadoresMap, paramMap, opts) {
    const options = opts || {};
    const vMap = varsMap || Object.create(null);
    const iMap = indicadoresMap || Object.create(null);
    const pMap = paramMap || Object.create(null);
    const score = hasOwn(iMap, 'indice_saude') ? iMap.indice_saude : null;
    const validas = hasOwn(vMap, 'Acoes_Validas') ? Number(vMap.Acoes_Validas || 0) : 0;
    const mensuradas = hasOwn(vMap, 'Acoes_Mensuradas') ? Number(vMap.Acoes_Mensuradas || 0) : 0;
    const previstos = hasOwn(vMap, 'KPIs_Previstos') ? Number(vMap.KPIs_Previstos || 0) : 0;
    const registrados = hasOwn(vMap, 'KPIs_Registrados') ? Number(vMap.KPIs_Registrados || 0) : 0;
    const avaliados = hasOwn(vMap, 'KPIs_Avaliados') ? Number(vMap.KPIs_Avaliados || 0) : 0;
    const good = hasOwn(vMap, 'KPIs_Na_Meta') ? Number(vMap.KPIs_Na_Meta || 0) : 0;
    const atencao = hasOwn(vMap, 'KPIs_Atencao') ? Number(vMap.KPIs_Atencao || 0) : 0;
    const pesoElegiveis = (hasOwn(vMap, 'Peso_KPIs_Elegiveis_Meta') && vMap.Peso_KPIs_Elegiveis_Meta !== undefined)
      ? Number(vMap.Peso_KPIs_Elegiveis_Meta || 0)
      : avaliados;

    const hasB5 = validas > 0;
    const hasB6 = pesoElegiveis > 0 && hasOwn(iMap, 'atingimento_kpi') && iMap.atingimento_kpi != null;
    const minimum = Number(hasOwn(pMap, 'HS_COBERTURA_MIN') && pMap.HS_COBERTURA_MIN != null ? pMap.HS_COBERTURA_MIN : 80);
    const limSaudavel = Number(hasOwn(pMap, 'HS_SAUDAVEL') && pMap.HS_SAUDAVEL != null ? pMap.HS_SAUDAVEL : 75);
    const limAtencao = Number(hasOwn(pMap, 'HS_ATENCAO') && pMap.HS_ATENCAO != null ? pMap.HS_ATENCAO : 52);
    const tetoSemBox6 = Number(hasOwn(pMap, 'HS_TETO_SEM_BOX6') && pMap.HS_TETO_SEM_BOX6 != null ? pMap.HS_TETO_SEM_BOX6 : 60);
    const pesoAmarelo = Number(hasOwn(pMap, 'B6_PESO_AMARELO_SAUDE') && pMap.B6_PESO_AMARELO_SAUDE != null ? pMap.B6_PESO_AMARELO_SAUDE : 0.5);
    const cobB5 = validas > 0 ? roundHalfAwayFromZero((mensuradas / validas) * 100, 1) : null;
    const cobB6 = previstos > 0 ? roundHalfAwayFromZero((avaliados / previstos) * 100, 1) : null;

    if (score === null || score === undefined || (!hasB5 && !hasB6)) {
      return {
        score: null,
        label: 'Dados insuficientes',
        cls: 'neutral',
        stroke: '#9c938b',
        parcial: false,
        confiavel: false,
        semDados: true,
        hasB5: hasB5,
        hasB6: hasB6,
        cobB5: cobB5,
        cobB6: cobB6,
        missingLabel: 'dados insuficientes',
        registrados: registrados,
        good: good,
        atencao: atencao,
        limSaudavel: limSaudavel,
        limAtencao: limAtencao,
        coberturaMinima: minimum,
        tetoSemBox6: tetoSemBox6,
        pesoAmarelo: pesoAmarelo
      };
    }

    const insufficientCoverage = hasB5 && hasB6 && (mensuradas * 100 < validas * minimum || (previstos > 0 && avaliados * 100 < previstos * minimum));
    const inconsistent = !!options.inconsistent;
    const avancoMedioVal = hasOwn(iMap, 'avanco_medio') ? iMap.avanco_medio : undefined;
    const parcial = !hasB5 || !hasB6 || avancoMedioVal == null || insufficientCoverage || inconsistent;
    const missingLabel = !hasB6
      ? 's/ Box 6'
      : !hasB5
        ? 's/ Box 5'
        : inconsistent
          ? 'dados inconsistentes'
          : insufficientCoverage
            ? 'cobertura insuficiente'
            : 's/ avanço';

    const roundedScore = Math.max(0, Math.min(100, roundHalfAwayFromZero(score, 0)));
    let label, cls, stroke;
    if (parcial) {
      if (roundedScore < limAtencao) {
        label = 'Crítico (' + missingLabel + ')';
        cls = 'bad';
        stroke = '#ff5c5c';
      } else {
        label = 'Parcial (' + missingLabel + ')';
        cls = 'warn';
        stroke = '#ffc400';
      }
    } else if (roundedScore >= limSaudavel) {
      label = 'Saudável';
      cls = 'good';
      stroke = '#32c85c';
    } else if (roundedScore >= limAtencao) {
      label = 'Atenção';
      cls = 'warn';
      stroke = '#ffc400';
    } else {
      label = 'Crítico';
      cls = 'bad';
      stroke = '#ff5c5c';
    }

    return {
      score: roundedScore,
      label: label,
      cls: cls,
      stroke: stroke,
      parcial: parcial,
      confiavel: !parcial,
      semDados: false,
      hasB5: hasB5,
      hasB6: hasB6,
      cobB5: cobB5,
      cobB6: cobB6,
      missingLabel: missingLabel,
      registrados: registrados,
      good: good,
      atencao: atencao,
      limSaudavel: limSaudavel,
      limAtencao: limAtencao,
      coberturaMinima: minimum,
      tetoSemBox6: tetoSemBox6,
      pesoAmarelo: pesoAmarelo
    };
  }

  function resolveEfetividadeCriterios(pMap, allowInvalid) {
    const defaults = {
      execucaoMinima: { key: 'EFET_EXECUCAO_MIN', def: 80 },
      atingimentoMinimo: { key: 'EFET_ATINGIMENTO_MIN', def: 80 },
      coberturaMinima: { key: 'EFET_COBERTURA_MIN', def: 80 },
      baixaTracaoExecucaoMaxima: { key: 'EFET_BAIXA_TRACAO_EXEC_MAX', def: 30 }
    };
    const out = {};
    const keys = Object.keys(defaults);
    for (let i = 0; i < keys.length; i++) {
      const prop = keys[i];
      const spec = defaults[prop];
      const raw = hasOwn(pMap, spec.key) ? pMap[spec.key] : undefined;
      if (raw === undefined) {
        out[prop] = spec.def;
        continue;
      }
      const pn = parseNumericParamValue(raw);
      if (!pn.valid || pn.value < 0 || pn.value > 100) {
        if (allowInvalid) {
          out[prop] = spec.def;
          continue;
        }
        if (root && typeof root.falhar_ === 'function') root.falhar_('CONFIGURACAO', 'Limiar de efetividade inválido.');
        throw new Error('CONFIGURACAO: Limiar de efetividade inválido.');
      }
      out[prop] = pn.value;
    }
    return out;
  }

  function evaluateEfetividadeClassification(varsMap, indicadoresMap, paramMap, opts) {
    const options = opts || {};
    const pMap = paramMap || Object.create(null);
    const vMap = varsMap || Object.create(null);
    const iMap = indicadoresMap || Object.create(null);
    const criterios = resolveEfetividadeCriterios(pMap, !!options.allowInvalidThresholds);
    const execMin = criterios.execucaoMinima;
    const atingMin = criterios.atingimentoMinimo;
    const cobMin = criterios.coberturaMinima;
    const baixaTracaoMax = criterios.baixaTracaoExecucaoMaxima;

    const competencia = String(options.competencia || 'TODOS');
    const mesAtual = String(options.hoje || '').slice(0, 7);
    const isFuture = competencia !== 'TODOS' && Boolean(mesAtual && competencia > mesAtual);
    const isSingleClosedMonth = competencia !== 'TODOS' && Boolean(mesAtual && competencia < mesAtual);
    const incluiMesEmCurso = !!options.incluiMesEmCurso;
    const hasExplicitPeriodoEncerrado = typeof options.periodoEncerrado === 'boolean';

    const validas = Number((hasOwn(vMap, 'Acoes_Validas') ? vMap.Acoes_Validas : 0) || 0);
    const concluidas = Number((hasOwn(vMap, 'Acoes_Concluidas') ? vMap.Acoes_Concluidas : 0) || 0);
    const previstos = Number((hasOwn(vMap, 'KPIs_Previstos') ? vMap.KPIs_Previstos : 0) || 0);
    const avaliados = Number((hasOwn(vMap, 'KPIs_Avaliados') ? vMap.KPIs_Avaliados : 0) || 0);
    const good = Number((hasOwn(vMap, 'KPIs_Na_Meta') ? vMap.KPIs_Na_Meta : 0) || 0);

    const histObj = (options.historico && typeof options.historico === 'object') ? options.historico : null;
    const hasClosedHistoryFromHist = (competencia === 'TODOS' && histObj)
      ? Object.keys(histObj).some(m => hasOwn(histObj, m) && /^\d{4}-\d{2}$/.test(m) && Boolean(mesAtual && m < mesAtual) && Number((histObj[m]?.kpi ?? histObj[m])?.previstos || 0) > 0)
      : false;
    const semResEnc = hasOwn(vMap, 'KPIs_Sem_Resultado_Encerrado') ? Number(vMap.KPIs_Sem_Resultado_Encerrado || 0) : 0;
    const hasClosedHistory = Boolean(options.hasClosedHistory) || semResEnc > 0 || hasClosedHistoryFromHist;

    const periodoEncerrado = hasExplicitPeriodoEncerrado
      ? options.periodoEncerrado
      : (competencia === 'TODOS' ? (!incluiMesEmCurso && previstos > 0) : isSingleClosedMonth);

    const usePrevistos = hasExplicitPeriodoEncerrado
      ? options.periodoEncerrado
      : (isSingleClosedMonth || (competencia === 'TODOS' && (!incluiMesEmCurso || (!avaliados && hasClosedHistory))));

    const hasGovWeights = hasOwn(vMap, 'Peso_KPIs_Elegiveis_Meta') && vMap.Peso_KPIs_Elegiveis_Meta !== undefined &&
      hasOwn(vMap, 'Peso_KPIs_Na_Meta') && vMap.Peso_KPIs_Na_Meta !== undefined;
    const hasGovAting = hasOwn(iMap, 'atingimento_kpi') && iMap.atingimento_kpi !== undefined;
    let pesoElegiveis = 0;
    let pesoNaMeta = 0;

    if (isFuture) {
      pesoElegiveis = 0;
      pesoNaMeta = 0;
    } else if (hasGovWeights) {
      pesoElegiveis = Number(vMap.Peso_KPIs_Elegiveis_Meta || 0);
      pesoNaMeta = Number(vMap.Peso_KPIs_Na_Meta || 0);
    } else {
      let usedHistorico = false;
      if (competencia === 'TODOS' && histObj && !hasGovAting) {
        let passo = 1;
        if (options.passoPesoProgressivo !== undefined && parseNumericParamValue(options.passoPesoProgressivo).valid) {
          passo = resolvePassoBox6(options.passoPesoProgressivo);
        } else if (hasOwn(pMap, 'B6_PESO_PROGRESSIVO_PASSO') && parseNumericParamValue(pMap.B6_PESO_PROGRESSIVO_PASSO).valid) {
          passo = resolvePassoBox6(pMap.B6_PESO_PROGRESSIVO_PASSO);
        }
        const histMonths = Object.keys(histObj).filter(m => hasOwn(histObj, m) && /^\d{4}-\d{2}$/.test(m)).sort();
        for (let i = 0; i < histMonths.length; i++) {
          const m = histMonths[i];
          if (mesAtual && m > mesAtual) continue;
          const hEntry = histObj[m];
          const hm = (hEntry && typeof hEntry === 'object')
            ? ((hEntry.kpi && typeof hEntry.kpi === 'object') ? hEntry.kpi : hEntry)
            : null;
          if (!hm) continue;
          usedHistorico = true;
          const w = computeBox6CompetenciaWeight(m, 'SIM', passo);
          const hmPrevistos = Number(hm.previstos || 0);
          const hmAvaliados = Number(hm.avaliados || 0);
          const hmGood = Number(hm.good || 0);
          const mesEnc = mesAtual
            ? (m < mesAtual || options.periodoEncerrado === true)
            : (hasExplicitPeriodoEncerrado ? options.periodoEncerrado : !incluiMesEmCurso);
          pesoElegiveis += (mesEnc ? hmPrevistos : hmAvaliados) * w;
          pesoNaMeta += hmGood * w;
        }
      }
      if (!usedHistorico) {
        pesoElegiveis = usePrevistos ? previstos : avaliados;
        pesoNaMeta = good;
      }
    }

    const exactExec = validas > 0 ? roundHalfAwayFromZero((concluidas / validas) * 100, 1) : null;
    const exactAting = (!isFuture && pesoElegiveis > 0) ? roundHalfAwayFromZero((pesoNaMeta / pesoElegiveis) * 100, 1) : null;

    const execucao = (hasOwn(iMap, 'conclusao_plano') && iMap.conclusao_plano !== undefined) ? iMap.conclusao_plano : exactExec;
    const atingimento = isFuture
      ? null
      : (hasGovAting ? iMap.atingimento_kpi : exactAting);
    const cobertura = (hasOwn(iMap, 'cobertura_avaliacao_kpi') && iMap.cobertura_avaliacao_kpi !== undefined)
      ? iMap.cobertura_avaliacao_kpi
      : (previstos > 0 ? roundHalfAwayFromZero((avaliados / previstos) * 100, 1) : null);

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
      criterios: criterios
    };

    if (isFuture) {
      result.diagnostico = 'Competência futura';
      return result;
    }
    if (options.box6Erro) {
      result.diagnostico = 'Box 6 indisponível';
      return result;
    }
    if (!validas) {
      if (atingimento !== null && atingimento >= atingMin) {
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
    if (options.box6Disponivel === false) {
      result.diagnostico = 'Box 6 sem quadro';
      return result;
    }
    if (!previstos) {
      result.diagnostico = options.periodoAtivo ? 'Sem KPI operacional previsto' : 'Fora da janela de medição';
      return result;
    }
    if (!avaliados && (atingimento === null || atingimento === undefined)) {
      result.diagnostico = 'Efetividade não mensurada';
      return result;
    }

    let computedIndice = null;
    if (hasOwn(iMap, 'indice_efetividade') && iMap.indice_efetividade !== undefined) {
      computedIndice = iMap.indice_efetividade;
    } else if (validas > 0 && pesoElegiveis > 0 && execucao === exactExec && atingimento === exactAting) {
      computedIndice = roundHalfAwayFromZero((concluidas / validas) * (1 - (pesoNaMeta / pesoElegiveis)) * 100, 1);
    } else if (execucao !== null && atingimento !== null) {
      computedIndice = roundHalfAwayFromZero((execucao / 100) * (1 - atingimento / 100) * 100, 1);
    }
    result.indice = computedIndice;
    if (result.indice === null || result.indice === undefined) {
      result.diagnostico = 'Efetividade não mensurada';
      return result;
    }

    if ((avaliados / previstos) * 100 < cobMin) {
      result.motivos.push('Avaliação de ' + avaliados + '/' + previstos + ' KPIs; mínimo de cobertura: ' + cobMin + '%.');
    }
    if (options.inconsistent) {
      result.motivos.push('Há registros inconsistentes fora dos totais.');
    }
    if (options.periodoEncerrado !== true && (competencia === mesAtual || (competencia === 'TODOS' && incluiMesEmCurso))) {
      result.motivos.push(competencia === 'TODOS' ? 'Consolidado inclui competência ainda em curso.' : 'Competência ainda em curso.');
    }
    result.parcial = result.motivos.length > 0;

    const altaExecucao = (execucao ?? 0) >= execMin;
    const metaSuficiente = (atingimento ?? 0) >= atingMin;
    const sinal = altaExecucao && !metaSuficiente;
    const isBaixaTracao = execucao !== null && execucao < baixaTracaoMax && atingimento !== null && atingimento < atingMin && (periodoEncerrado || avaliados > 0 || pesoElegiveis > 0);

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

  /**
   * Converte índice 0-based de coluna em letra do Google Sheets (0->A, 25->Z, 26->AA).
   */
  function colIndexToLetter(index) {
    let n = index + 1;
    let s = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function escapeSheetsString(str) {
    return '"' + String(str == null ? '' : str).replace(/"/g, '""') + '"';
  }

  function formatSheetsNumber(num, sep) {
    const s = String(num);
    return sep === ';' ? s.replace('.', ',') : s;
  }

  /**
   * Compila uma variável da Camada 1 para fórmula nativa do Google Sheets (COUNTIFS / SUMIFS)
   * apontando diretamente para BaseBox5Analitica ou BaseBox6Analitica.
   */
  function compileVariableSheetsFormula(variable, opts) {
    const options = opts || {};
    const sep = options.sep || ';';
    const rowNumber = options.rowNumber || 6;
    const isPortfolio = !!options.isPortfolio;
    const compCell = options.compCell || '$B$2';
    const projIdCol = options.projIdCol || '$A';
    const box5LastRow = Math.max(2, Number(options.box5LastRow || 5000));
    const box6LastRow = Math.max(2, Number(options.box6LastRow || 10000));

    const isBox6 = variable.fonte === 'BOX6';
    const sheetName = isBox6 ? 'BaseBox6Analitica' : 'BaseBox5Analitica';
    const lastRow = isBox6 ? box6LastRow : box5LastRow;
    const schema = isBox6 ? BOX6_COL_MAP : BOX5_COL_MAP;
    let clauses = variable.clauses;
    if (!clauses) {
      const pf = parseFilterSpec(variable.filtros, variable.fonte);
      if (!pf.ok) return '=""';
      clauses = pf.clauses;
    }
    if (variable.agregacao === 'SOMA' && (!variable.coluna_soma || !hasOwn(schema, variable.coluna_soma))) {
      return '=""';
    }

    // Expande cláusulas com "|" (OR) em produto cartesiano de conjunções COUNTIFS/SUMIFS
    let branches = [[]];
    clauses.forEach(c => {
      if (c.op === '=' && c.values.length > 1) {
        const next = [];
        branches.forEach(b => {
          c.values.forEach(val => {
            next.push(b.concat([{ col: c.col, type: c.type, op: '=', value: val }]));
          });
        });
        branches = next;
      } else {
        branches = branches.map(b => b.concat([{ col: c.col, type: c.type, op: c.op, value: c.values[0] }]));
      }
    });

    const rangeRef = col => sheetName + '!$' + col + '$2:$' + col + '$' + lastRow;

    const terms = branches.map(branch => {
      const args = [];
      if (variable.agregacao === 'SOMA') {
        const sumCol = schema[variable.coluna_soma].col;
        args.push(rangeRef(sumCol));
      }
      if (!isPortfolio) {
        args.push(rangeRef('A'));
        args.push(projIdCol + rowNumber);
      }
      if (isBox6 && variable.aplicar_competencia) {
        args.push(rangeRef('I'));
        args.push('IF(' + compCell + '="TODOS"' + sep + '"<>"' + sep + compCell + ')');
        args.push(rangeRef('J'));
        args.push('IF(' + compCell + '="TODOS"' + sep + '"SIM"' + sep + '"<>")');
      }
      branch.forEach(item => {
        args.push(rangeRef(item.col));
        if (item.op === '=') {
          args.push(item.type === 'number' ? formatSheetsNumber(Number(item.value), sep) : escapeSheetsString(item.value));
        } else {
          args.push(escapeSheetsString(item.op + item.value));
        }
      });

      if (variable.agregacao !== 'SOMA' && args.length === 0) {
        return 'COUNTA(' + rangeRef('A') + ')';
      }
      const fnName = variable.agregacao === 'SOMA' ? 'SUMIFS' : 'COUNTIFS';
      return fnName + '(' + args.join(sep) + ')';
    });

    return '=' + terms.join('+');
  }

  const DEFAULT_VAR_LOWER_SET = Object.freeze(DEFAULT_VARIABLES.reduce((acc, v) => {
    acc[v.codigo.toLowerCase()] = true;
    return acc;
  }, Object.create(null)));
  const OFFICIAL_CODE_LOWER_SET = Object.freeze(OFFICIAL_CODES.reduce((acc, c) => {
    acc[c.toLowerCase()] = true;
    return acc;
  }, Object.create(null)));

  /**
   * Compila a AST de um indicador da Camada 2 para fórmula nativa do Google Sheets (=IFERROR(...; "")).
   */
  function compileIndicatorSheetsFormula(formulaObj, opts) {
    const options = opts || {};
    const sep = options.sep || ';';
    const rowNumber = options.rowNumber || 6;
    const symbolColMap = options.symbolColMap || Object.create(null);
    const paramMap = options.paramMap || Object.create(null);

    const parsed = (formulaObj && formulaObj.ast) ? { ok: true, ast: formulaObj.ast } : parseFormula(formulaObj && formulaObj.formula);
    if (!parsed.ok || !parsed.ast) return '=""';

    const lowerColMap = Object.create(null);
    Object.keys(symbolColMap).forEach(k => { lowerColMap[k.toLowerCase()] = symbolColMap[k]; });
    const lowerParamMap = Object.create(null);
    Object.keys(paramMap).forEach(k => { lowerParamMap[k.toLowerCase()] = paramMap[k]; });

    let explicitIndLower = null;
    if (Array.isArray(options.indicatorSymbols)) {
      explicitIndLower = Object.create(null);
      options.indicatorSymbols.forEach(s => { explicitIndLower[String(s).toLowerCase()] = true; });
    } else if (formulaObj && Array.isArray(formulaObj.indicatorSymbols)) {
      explicitIndLower = Object.create(null);
      formulaObj.indicatorSymbols.forEach(s => { explicitIndLower[String(s).toLowerCase()] = true; });
    }

    function resolveColRef(name) {
      const lower = String(name).toLowerCase();
      const col = hasOwn(symbolColMap, name)
        ? symbolColMap[name]
        : (hasOwn(lowerColMap, lower) ? lowerColMap[lower] : null);
      return col ? (col + rowNumber) : null;
    }

    function isNullableIndicatorSymbol(name) {
      const lower = String(name).toLowerCase();
      if (explicitIndLower) return Boolean(hasOwn(explicitIndLower, lower) && explicitIndLower[lower]);
      if (hasOwn(OFFICIAL_CODE_LOWER_SET, lower) && OFFICIAL_CODE_LOWER_SET[lower]) return true;
      if (hasOwn(DEFAULT_VAR_LOWER_SET, lower) && DEFAULT_VAR_LOWER_SET[lower]) return false;
      return Boolean(resolveColRef(name));
    }

    function resolveSymbol(name, ctxMode) {
      const ref = resolveColRef(name);
      if (ref) {
        if (isNullableIndicatorSymbol(name)) {
          if (ctxMode === 'NUMERIC') return 'IF(' + ref + '=""' + sep + '0/0' + sep + ref + ')';
          if (ctxMode === 'BOOLEAN') return 'IF(' + ref + '=""' + sep + 'FALSE' + sep + ref + ')';
        }
        return ref;
      }
      const lower = String(name).toLowerCase();
      const paramVal = hasOwn(paramMap, name)
        ? paramMap[name]
        : (hasOwn(lowerParamMap, lower) ? lowerParamMap[lower] : undefined);
      if (paramVal !== undefined) {
        if (typeof paramVal === 'boolean') return paramVal ? 'TRUE' : 'FALSE';
        return formatSheetsNumber(Number(paramVal), sep);
      }
      return name;
    }

    function emit(node, ctxMode) {
      const mode = ctxMode || 'VALUE';
      switch (node.kind) {
        case 'number':
          return formatSheetsNumber(node.value, sep);
        case 'boolean':
          return node.value ? 'TRUE' : 'FALSE';
        case 'null':
          if (mode === 'NUMERIC') return '0/0';
          if (mode === 'BOOLEAN') return 'FALSE';
          return '""';
        case 'group':
          return '(' + emit(node.expr, mode) + ')';
        case 'symbol':
          return resolveSymbol(node.name, mode);
        case 'unary':
          if (node.op === '+') return '(0+' + emit(node.arg, 'NUMERIC') + ')';
          return node.op + emit(node.arg, 'NUMERIC');
        case 'binary':
          if (node.op === '=' || node.op === '<>') {
            return emit(node.left, 'VALUE') + node.op + emit(node.right, 'VALUE');
          }
          return emit(node.left, 'NUMERIC') + node.op + emit(node.right, 'NUMERIC');
        case 'call': {
          if (node.fn === 'ISBLANK') {
            return '(' + emit(node.args[0], 'VALUE') + '="")';
          }
          if (node.fn === 'COALESCE') {
            if (!node.args.length) {
              return mode === 'NUMERIC' ? '0/0' : mode === 'BOOLEAN' ? 'FALSE' : '""';
            }
            let acc = emit(node.args[node.args.length - 1], mode);
            for (let i = node.args.length - 2; i >= 0; i--) {
              const eVal = emit(node.args[i], 'VALUE');
              acc = 'IF(' + eVal + '<>""' + sep + eVal + sep + acc + ')';
            }
            return acc;
          }
          if (node.fn === 'ROUND') {
            if (node.args.length === 1) return 'ROUND(' + emit(node.args[0], 'NUMERIC') + sep + '0)';
            return 'ROUND(' + emit(node.args[0], 'NUMERIC') + sep + emit(node.args[1], 'NUMERIC') + ')';
          }
          if (node.fn === 'IF') {
            const condStr = emit(node.args[0], 'BOOLEAN');
            const thenStr = emit(node.args[1], mode);
            const elseStr = node.args.length >= 3
              ? emit(node.args[2], mode)
              : (mode === 'NUMERIC' ? '0/0' : mode === 'BOOLEAN' ? 'FALSE' : '""');
            return 'IF(' + condStr + sep + thenStr + sep + elseStr + ')';
          }
          if (node.fn === 'IFERROR') {
            return 'IFERROR(' + emit(node.args[0], mode) + sep + emit(node.args[1], mode) + ')';
          }
          if (node.fn === 'AND' || node.fn === 'OR') {
            return node.fn + '(' + node.args.map(a => emit(a, 'BOOLEAN')).join(sep) + ')';
          }
          if (node.fn === 'NOT') {
            return 'NOT(' + emit(node.args[0], 'BOOLEAN') + ')';
          }
          if (node.fn === 'ABS') {
            return 'ABS(' + emit(node.args[0], 'NUMERIC') + ')';
          }
          if (node.fn === 'MIN' || node.fn === 'MAX') {
            return node.fn + '(' + node.args.map(a => emit(a, 'NUMERIC')).join(sep) + ')';
          }
          return node.fn + '(' + node.args.map(a => emit(a, 'VALUE')).join(sep) + ')';
        }
        default:
          return '""';
      }
    }

    function isTopLevelBoolean(node) {
      if (!node) return false;
      if (node.kind === 'group') return isTopLevelBoolean(node.expr);
      if (node.kind === 'boolean') return true;
      if (node.kind === 'binary') {
        return node.op === '=' || node.op === '<>' || node.op === '<' || node.op === '<=' || node.op === '>' || node.op === '>=';
      }
      if (node.kind === 'call') {
        return node.fn === 'AND' || node.fn === 'OR' || node.fn === 'NOT' || node.fn === 'ISBLANK';
      }
      return false;
    }

    let body = emit(parsed.ast, 'VALUE');
    if (isTopLevelBoolean(parsed.ast)) {
      body = 'IF(' + body + sep + '1' + sep + '0)';
    }
    return '=IFERROR(' + body + sep + '"")';
  }

  /**
   * Simula Antes vs. Depois entre a configuração vigente e uma configuração candidata
   * sobre todo o portfólio e cada um dos projetos.
   */
  function simulateGovernance(dataset, currentRawConfig, candidateRawConfig, competencia, hoje) {
    const validCurrent = validateGovernanceConfig(currentRawConfig);
    const validCandidate = validateGovernanceConfig(candidateRawConfig);
    if (!validCandidate.ok) {
      return {
        ok: false,
        errors: validCandidate.errors,
        warnings: validCandidate.warnings
      };
    }

    const comp = competencia == null || competencia === '' ? 'TODOS' : String(competencia);
    const refHoje = hoje || (dataset && dataset.hoje) || '2026-11-11';
    const box5All = (dataset && dataset.box5Rows) || [];
    const box6All = (dataset && dataset.box6Rows) || [];
    const projetos = (dataset && dataset.projetos) || [];

    function evalScope(b5, b6, validated, opts, isCandidate) {
      const vars = evaluateVariablesForScope(b5, b6, validated.variables, comp, refHoje, {
        paramMap: validated.paramMap,
        recomputeWeights: true
      });
      const inds = evaluateIndicatorsForScope(vars, validated.orderedFormulas, validated.paramMap, { competencia: comp, hoje: refHoje });
      const saude = evaluateHealthClassification(vars, inds, validated.paramMap, opts);
      const efet = evaluateEfetividadeClassification(vars, inds, validated.paramMap, Object.assign({
        competencia: comp,
        hoje: refHoje,
        allowInvalidThresholds: !isCandidate && !validated.ok
      }, opts));
      return { variaveis: vars, indicadores: inds, saude: saude, efetividade: efet };
    }

    const portfolioBefore = evalScope(box5All, box6All, validCurrent, { inconsistent: !!dataset.totaisIncompletos, box6Disponivel: true, periodoAtivo: true }, false);
    const portfolioAfter = evalScope(box5All, box6All, validCandidate, { inconsistent: !!dataset.totaisIncompletos, box6Disponivel: true, periodoAtivo: true }, true);

    const b5ByProj = Object.create(null);
    const b6ByProj = Object.create(null);
    box5All.forEach(r => { (b5ByProj[r.projeto_id] || (b5ByProj[r.projeto_id] = [])).push(r); });
    box6All.forEach(r => { (b6ByProj[r.projeto_id] || (b6ByProj[r.projeto_id] = [])).push(r); });

    let affectedProjects = 0;
    const projectDiffs = projetos.map(p => {
      const pOpts = {
        inconsistent: !!p.inconsistencia,
        box6Erro: !!p.box6Erro,
        box6Disponivel: p.box6Disponivel !== false,
        periodoAtivo: p.periodoAtivo !== false,
        incluiMesEmCurso: !!p.incluiMesEmCurso
      };
      const before = evalScope(b5ByProj[p.id] || [], b6ByProj[p.id] || [], validCurrent, pOpts, false);
      const after = evalScope(b5ByProj[p.id] || [], b6ByProj[p.id] || [], validCandidate, pOpts, true);

      let changed = false;
      const metricDiffs = Object.create(null);
      validCandidate.orderedFormulas.forEach(f => {
        const vb = before.indicadores[f.codigo] !== undefined ? before.indicadores[f.codigo] : null;
        const va = after.indicadores[f.codigo] !== undefined ? after.indicadores[f.codigo] : null;
        const delta = (vb === null || va === null) ? (vb === va ? 0 : null) : roundHalfAwayFromZero(va - vb, 4);
        if (vb !== va && (delta === null || Math.abs(delta) > 1e-6)) changed = true;
        metricDiffs[f.codigo] = { antes: vb, depois: va, delta: delta };
      });
      if (before.saude.cls !== after.saude.cls || before.efetividade.classificacao !== after.efetividade.classificacao) {
        changed = true;
      }
      if (changed) affectedProjects++;

      return {
        id: p.id,
        codigo: p.codigo,
        nome: p.nome,
        alterado: changed,
        saudeAntes: before.saude,
        saudeDepois: after.saude,
        efetividadeAntes: before.efetividade,
        efetividadeDepois: after.efetividade,
        indicadores: metricDiffs
      };
    });

    // Gera pré-visualização das fórmulas nativas do Google Sheets para a linha de Portfólio (linha 5) e 1º Projeto (linha 6)
    const symbolColMap = Object.create(null);
    let colIdx = 3; // A=escopo_id, B=escopo_nome, C=tipo_escopo, D.. = variáveis e indicadores
    const sheetsPreviewVariables = validCandidate.variables.map(v => {
      const colLetter = colIndexToLetter(colIdx++);
      symbolColMap[v.codigo] = colLetter;
      return {
        codigo: v.codigo,
        coluna: colLetter,
        formulaPortfolio: compileVariableSheetsFormula(v, { isPortfolio: true, rowNumber: 5, sep: ';' }),
        formulaProjeto: compileVariableSheetsFormula(v, { isPortfolio: false, rowNumber: 6, sep: ';' })
      };
    });
    const sheetsPreviewFormulas = validCandidate.orderedFormulas.map(f => {
      const colLetter = colIndexToLetter(colIdx++);
      symbolColMap[f.codigo] = colLetter;
      return {
        codigo: f.codigo,
        nome: f.nome,
        categoria: f.categoria,
        unidade: f.unidade,
        casas_decimais: f.casas_decimais,
        coluna: colLetter,
        antesPortfolio: portfolioBefore.indicadores[f.codigo] !== undefined ? portfolioBefore.indicadores[f.codigo] : null,
        depoisPortfolio: portfolioAfter.indicadores[f.codigo] !== undefined ? portfolioAfter.indicadores[f.codigo] : null,
        formulaSheetsPortfolio: compileIndicatorSheetsFormula(f, { rowNumber: 5, symbolColMap: symbolColMap, paramMap: validCandidate.paramMap, sep: ';' }),
        formulaSheetsProjeto: compileIndicatorSheetsFormula(f, { rowNumber: 6, symbolColMap: symbolColMap, paramMap: validCandidate.paramMap, sep: ';' })
      };
    });

    return {
      ok: true,
      errors: [],
      warnings: validCandidate.warnings,
      competencia: comp,
      projetosAfetados: affectedProjects,
      totalProjetos: projetos.length,
      portfolioAntes: portfolioBefore,
      portfolioDepois: portfolioAfter,
      projetos: projectDiffs,
      sheetsPreview: {
        variaveis: sheetsPreviewVariables,
        indicadores: sheetsPreviewFormulas
      }
    };
  }

  const API = Object.freeze({
    VERSAO: VERSAO_MOTOR,
    BOX5_COLUMNS: BOX5_COLUMNS,
    BOX6_COLUMNS: BOX6_COLUMNS,
    BOX5_COL_MAP: BOX5_COL_MAP,
    BOX6_COL_MAP: BOX6_COL_MAP,
    DEFAULT_PARAMS: DEFAULT_PARAMS,
    DEFAULT_VARIABLES: DEFAULT_VARIABLES,
    DEFAULT_FORMULAS: DEFAULT_FORMULAS,
    OFFICIAL_CODES: OFFICIAL_CODES,
    roundHalfAwayFromZero: roundHalfAwayFromZero,
    colIndexToLetter: colIndexToLetter,
    tokenizeFormula: tokenizeFormula,
    parseFormula: parseFormula,
    evaluateAst: evaluateAst,
    parseFilterSpec: parseFilterSpec,
    paramsToMap: paramsToMap,
    computeBox6CompetenciaWeight: computeBox6CompetenciaWeight,
    deriveBox5Row: deriveBox5Row,
    deriveBox6Row: deriveBox6Row,
    validateGovernanceConfig: validateGovernanceConfig,
    evaluateVariablesForScope: evaluateVariablesForScope,
    evaluateIndicatorsForScope: evaluateIndicatorsForScope,
    evaluateHealthClassification: evaluateHealthClassification,
    evaluateEfetividadeClassification: evaluateEfetividadeClassification,
    compileVariableSheetsFormula: compileVariableSheetsFormula,
    compileIndicatorSheetsFormula: compileIndicatorSheetsFormula,
    simulateGovernance: simulateGovernance
  });

  if (root) root.A3MotorGovernanca = API;
  return API;
}
var A3MotorGovernanca = __criarMotorGovernancaA3__(typeof globalThis !== 'undefined' ? globalThis : this);
if (typeof module !== 'undefined' && module.exports) {
  module.exports = A3MotorGovernanca;
}
