/** Execução declarada de medida preditiva: independente da medição e da cor. */
function b6RegistrarExecucao_(q, p) {
  semCamposExtras_(p, ['row', 'period', 'executada', 'data', 'evidencia_url', 'reason']);
  const period = b6Text_(p.period, 7, true);
  b6MonthIndex_(period);
  const group = q.groups.find(g => (g.rows || []).some(r => r.id === p.row));
  const row = group && group.rows.find(r => r.id === p.row);
  if (!row || group.kind !== 'PREDITIVA' ||
      (!b6VisibleColumns_(group).includes(period) && !(group.outOfWindowPeriods || []).includes(period))) {
    falhar_('DADOS_INVALIDOS', 'Selecione uma competência de uma medida preditiva.');
  }
  if (typeof p.executada !== 'boolean') falhar_('DADOS_INVALIDOS', 'Informe se a medida foi executada.');
  const note = b6Text_(p.reason, 2000, true);
  let date = '', evidence = '';
  if (p.executada) {
    date = b6Text_(p.data, 10, true);
    validarPrazo_('DIA', date);
    if (date.slice(0, 7) !== period || date > hoje_()) falhar_('DADOS_INVALIDOS', 'A execução deve ter ocorrido na competência selecionada e não pode ser futura.');
    evidence = evidenciaValida_(b6Text_(p.evidencia_url, 2048, false));
  }
  const before = row.values[period] || b6BlankCell_();
  const after = Object.assign({}, before, { execution: { done: p.executada, date: date, evidence: evidence, note: note } });
  row.values[period] = after;
  return { before: before, after: after, target: row.name + ' · ' + b6MonthLabel_(period) + ' · execução preditiva' };
}
