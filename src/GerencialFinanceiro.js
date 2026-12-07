/**
 * REGRA TEMPORÁRIA DEFINIDA POR JUAN EM 04/11/2026 — NÃO LIBERAR AUTOMATICAMENTE.
 * Os ganhos ainda não foram validados. Por orientação expressa do responsável,
 * os boxes de Curva S financeira e ganho anualizado devem existir no dashboard,
 * mas permanecer ZERADOS ATÉ SEGUNDA ORDEM, inclusive o esperado financeiro.
 * O zero é um estado de apresentação bloqueada, não uma apuração de ganho zero.
 * Este módulo não lê, altera, valida nem anualiza os registros financeiros.
 * Validar um resultado no módulo financeiro NÃO libera estes boxes: a futura
 * ativação exige nova orientação de Juan e implementação/revisão desta política.
 *
 * IDEIA REGISTRADA PARA IMPLEMENTAÇÃO FUTURA (ainda não autorizada para cálculo):
 * 1. Curva S: cadastrar plano MENSAL LÍQUIDO por modelo, escopo e natureza,
 *    aprovado pela gestão e versionado. Comparar seu acumulado com o resultado
 *    líquido validado da revisão vigente, sem dependências desatualizadas.
 *    Usar a competência do resultado, preservando auditoria e evitando dupla
 *    contagem. NÃO dividir automaticamente por 12 projeções pontuais/por ciclo.
 * 2. Anualização: avaliar o último mês encerrado validado de ganhos RECORRENTES
 *    vezes 12, com mês-base e cobertura explícitos. Separar CAPEX evitado, vendas
 *    e outros ganhos pontuais; não multiplicá-los por 12. Preservar as naturezas
 *    (ex.: capacidade liberada e economia de caixa). Critério ainda a confirmar
 *    antes da liberação; esta sugestão não é uma fórmula aprovada em produção.
 */
function gerFinanceiroPendente_(govCfgOpt) {
  const liberar = !!(govCfgOpt && govCfgOpt.paramMap && govCfgOpt.paramMap.FIN_LIBERAR_CAIXAS === true);
  if (liberar) {
    return {
      status: 'LIBERADO_GOVERNANCA',
      bloqueado: false,
      motivo: 'Apresentação financeira desbloqueada na Governança (GovParametrosGerais: FIN_LIBERAR_CAIXAS = SIM).',
      orientacaoEm: '2026-11-04',
      moeda: 'BRL',
      esperado: 0,
      capturado: 0,
      anualizado: 0,
      serie: [],
      mesBase: null
    };
  }
  return {
    status: 'AGUARDANDO_LIBERACAO',
    bloqueado: true,
    motivo: 'Ganhos ainda não validados. Valores mantidos zerados por orientação de Juan até nova liberação.',
    orientacaoEm: '2026-11-04',
    moeda: 'BRL',
    esperado: 0,
    capturado: 0,
    anualizado: 0,
    serie: [],
    mesBase: null
  };
}
