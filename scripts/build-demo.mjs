import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTFOLIO_ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(PORTFOLIO_ROOT, 'src');
const DOCS_DIR = path.join(PORTFOLIO_ROOT, 'docs');

fs.mkdirSync(DOCS_DIR, { recursive: true });

function readSrc(name) {
  const filePath = path.join(SRC_DIR, name);
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf8');
}

function logoMarcaDataUri() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1152">' +
    '<rect x="432" y="454" width="140" height="242" rx="28" fill="#FA4B00"/>' +
    '<path d="M462 508 L502 642 L542 508" stroke="#ffffff" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<text x="628" y="632" font-family="Schibsted Grotesk,Inter,Segoe UI,Arial,sans-serif" font-weight="800" font-size="164" letter-spacing="-4" fill="#ffffff">vértice ooh</text>' +
    '</svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
}

function buildMotorGovernancaScript() {
  const src = readSrc('MotorGovernanca.js');
  if (!src) return '<script>window.__A3MotorGovernanca = window.__A3MotorGovernanca || {};</script>';
  return `<script>\n${src}\nif (typeof __criarMotorGovernancaA3__ === 'function') { __criarMotorGovernancaA3__(window); }\n</script>`;
}

const DEMO_MOCK_JS = String.raw`(() => {
  'use strict';
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
  const getParam = (k) => params.get(k) || hashParams.get(k) || '';

  const initialTheme = getParam('theme');
  if (initialTheme === 'light') {
    try { localStorage.setItem('a3_ger_dark', '0'); } catch (_) {}
  } else if (initialTheme === 'dark') {
    try { localStorage.setItem('a3_ger_dark', '1'); } catch (_) {}
  }

  const TODAY = '2026-11-27';
  const ROLE = getParam('role').toUpperCase() === 'LIDER' ? 'LIDER' : 'GESTAO';
  const USER = ROLE === 'LIDER'
    ? { email: 'marina.duarte@verticeooh.com.br', nome: 'Marina Duarte', perfil: 'LIDER' }
    : { email: 'fernanda.castro@verticeooh.com.br', nome: 'Fernanda Castro', perfil: 'GESTAO' };

  const PROJECTS = [
    {
      projeto_id: 'A3-01',
      numero: 1,
      nome: 'Automação de Triagem e Despacho de Chamados em Campo',
      lider_nome: 'Marina Duarte',
      lider_email: 'marina.duarte@verticeooh.com.br',
      data_inicio: '2026-02-10',
      situacao_ciclo: 'Em andamento',
      permissao: 'EDICAO',
      versao: 4,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-01',
      indicadores: { cadastradas: 14, descartadas: 1, ativas: 13, concluidas: 8, emAndamento: 4, pausadas: 0, naoIniciadas: 1, aConfirmar: 0, atrasadas: 2, semPrazo: 0, mensuradas: 13, semPercentual: 0, avancoMedio: 74.5, taxaConclusao: 61.5 }
    },
    {
      projeto_id: 'A3-02',
      numero: 2,
      nome: 'Eficiência Energética e Telemetria Preditiva de Painéis Digitais',
      lider_nome: 'Rafael Nogueira',
      lider_email: 'rafael.nogueira@verticeooh.com.br',
      data_inicio: '2026-01-22',
      situacao_ciclo: 'Em andamento',
      permissao: ROLE === 'LIDER' ? 'LEITURA' : 'EDICAO',
      versao: 6,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-02',
      indicadores: { cadastradas: 11, descartadas: 0, ativas: 11, concluidas: 9, emAndamento: 2, pausadas: 0, naoIniciadas: 0, aConfirmar: 0, atrasadas: 0, semPrazo: 0, mensuradas: 11, semPercentual: 0, avancoMedio: 88.2, taxaConclusao: 81.8 }
    },
    {
      projeto_id: 'A3-03',
      numero: 3,
      nome: 'Padronização do Fluxo de Suprimentos e Giro de Estoque Técnico',
      lider_nome: 'Camila Peixoto',
      lider_email: 'camila.peixoto@verticeooh.com.br',
      data_inicio: '2026-03-04',
      situacao_ciclo: 'Concluído',
      permissao: ROLE === 'LIDER' ? 'LEITURA' : 'EDICAO',
      versao: 9,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-03',
      indicadores: { cadastradas: 10, descartadas: 0, ativas: 10, concluidas: 10, emAndamento: 0, pausadas: 0, naoIniciadas: 0, aConfirmar: 0, atrasadas: 0, semPrazo: 0, mensuradas: 10, semPercentual: 0, avancoMedio: 100, taxaConclusao: 100 }
    },
    {
      projeto_id: 'A3-04',
      numero: 4,
      nome: 'Redução de Retrabalho em Instalações e Checklist Digital de Qualidade',
      lider_nome: 'Bruno Alencar',
      lider_email: 'bruno.alencar@verticeooh.com.br',
      data_inicio: '2026-04-15',
      situacao_ciclo: 'Em andamento',
      permissao: ROLE === 'LIDER' ? 'LEITURA' : 'EDICAO',
      versao: 3,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-04',
      indicadores: { cadastradas: 12, descartadas: 1, ativas: 11, concluidas: 4, emAndamento: 5, pausadas: 1, naoIniciadas: 1, aConfirmar: 0, atrasadas: 3, semPrazo: 0, mensuradas: 10, semPercentual: 1, avancoMedio: 52.0, taxaConclusao: 36.4 }
    },
    {
      projeto_id: 'A3-05',
      numero: 5,
      nome: 'Roteirização Inteligente de Manutenção Preventiva em Regionais',
      lider_nome: 'Letícia Farias',
      lider_email: 'leticia.farias@verticeooh.com.br',
      data_inicio: '2026-05-08',
      situacao_ciclo: 'Em andamento',
      permissao: 'LEITURA',
      versao: 2,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-05',
      indicadores: { cadastradas: 9, descartadas: 0, ativas: 9, concluidas: 5, emAndamento: 3, pausadas: 0, naoIniciadas: 1, aConfirmar: 0, atrasadas: 1, semPrazo: 0, mensuradas: 9, semPercentual: 0, avancoMedio: 66.7, taxaConclusao: 55.6 }
    },
    {
      projeto_id: 'A3-06',
      numero: 6,
      nome: 'Redução do Lead Time de Licenciamento e Implantação de Novos Pontos',
      lider_nome: 'Thiago Vasconcelos',
      lider_email: 'thiago.vasconcelos@verticeooh.com.br',
      data_inicio: '2026-06-12',
      situacao_ciclo: 'Suspenso',
      permissao: ROLE === 'LIDER' ? 'LEITURA' : 'EDICAO',
      versao: 2,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-06',
      indicadores: { cadastradas: 8, descartadas: 0, ativas: 8, concluidas: 2, emAndamento: 1, pausadas: 4, naoIniciadas: 1, aConfirmar: 0, atrasadas: 0, semPrazo: 1, mensuradas: 7, semPercentual: 1, avancoMedio: 34.0, taxaConclusao: 25.0 }
    },
    {
      projeto_id: 'A3-07',
      numero: 7,
      nome: 'Digitalização do Onboarding Técnico e Auditoria de SLA de Parceiros',
      lider_nome: 'Beatriz Lacerda',
      lider_email: 'beatriz.lacerda@verticeooh.com.br',
      data_inicio: '2026-09-01',
      situacao_ciclo: 'Não iniciado',
      permissao: ROLE === 'LIDER' ? 'LEITURA' : 'EDICAO',
      versao: 1,
      fonte_url: 'https://docs.google.com/presentation/d/demo-a3-07',
      indicadores: { cadastradas: 6, descartadas: 0, ativas: 6, concluidas: 0, emAndamento: 0, pausadas: 0, naoIniciadas: 5, aConfirmar: 1, atrasadas: 0, semPrazo: 1, mensuradas: 5, semPercentual: 1, avancoMedio: 8.0, taxaConclusao: 0 }
    }
  ];

  const VISIBLE_PROJECTS = ROLE === 'LIDER' ? PROJECTS.slice(0, 2) : PROJECTS;

  const ACTIONS_BY_PROJECT = {
    'A3-01': [
      { acao_id: 'ACT-101', projeto_id: 'A3-01', codigo_original: 'A01', titulo: 'Mapear gargalos de abertura e triagem de chamados corretivos N1', descricao: 'Consolidar logs de 90 dias do Service Desk e separar atrasos de diagnóstico remoto versus despacho de equipe em campo.', responsaveis_texto: 'Marina Duarte · Time NOC', prazo_original_texto: '15/06/2026', prazo_atual_valor: '2026-06-15', precisao_prazo_atual: 'DIA', status: 'Concluída', percentual: 100, data_conclusao: '2026-06-12', evidencia_url: 'https://drive.google.com/file/d/demo-ev-1', atualizado_em: '2026-06-12T17:40:00Z', versao: 3 },
      { acao_id: 'ACT-102', projeto_id: 'A3-01', codigo_original: 'A02', titulo: 'Implantar roteamento automático por cluster geográfico na Zona Sul SP', descricao: 'Configurar regras de proximidade no despachador de ordens de serviço para reduzir deslocamento ocioso em 28%.', responsaveis_texto: 'Lucas Andrade · Operações Campo', prazo_original_texto: '10/11/2026', prazo_atual_valor: '2026-11-10', precisao_prazo_atual: 'DIA', status: 'Em andamento', percentual: 78, evidencia_url: 'https://drive.google.com/file/d/demo-ev-2', atualizado_em: '2026-11-25T14:20:00Z', versao: 5, solicitacao_prazo_pendente: { solicitacao_id: 'SOL-01', prazo_solicitado_valor: '2026-12-10', precisao_prazo_solicitado: 'DIA', justificativa: 'Dependência de janela de atualização com a concessionária de energia.' } },
      { acao_id: 'ACT-103', projeto_id: 'A3-01', codigo_original: 'A03', titulo: 'Padronizar kit de peças de reposição rápida nos veículos de plantão', descricao: 'Definir lista mínima de fontes, players e controladoras LED por van com reposição semanal automatizada.', responsaveis_texto: 'Marina Duarte · Suprimentos', prazo_original_texto: '20/11/2026', prazo_atual_valor: '2026-11-20', precisao_prazo_atual: 'DIA', status: 'Em andamento', percentual: 65, evidencia_url: '', atualizado_em: '2026-11-24T11:05:00Z', versao: 2 },
      { acao_id: 'ACT-104', projeto_id: 'A3-01', codigo_original: 'A04', titulo: 'Criar painel de alerta preventivo para faces com queda intermitente de telemetria', descricao: 'Disparar alerta antes de 3 reconexões consecutivas para atuação remota sem abrir chamado corretivo.', responsaveis_texto: 'Felipe Rocha · Engenharia OOH', prazo_original_texto: '18/12/2026', prazo_atual_valor: '2026-12-18', precisao_prazo_atual: 'DIA', status: 'Em andamento', percentual: 55, evidencia_url: '', atualizado_em: '2026-11-26T09:15:00Z', versao: 2 },
      { acao_id: 'ACT-105', projeto_id: 'A3-01', codigo_original: 'A05', titulo: 'Treinar líderes de turno no novo protocolo de escalonamento de criticidade', descricao: 'Aplicar treinamento prático com 24 supervisores cobrindo critérios P1/P2 e registro fotográfico de encerramento.', responsaveis_texto: 'Carla Mendes · Treinamento', prazo_original_texto: '12/2026', prazo_atual_valor: '2026-12', precisao_prazo_atual: 'MES', status: 'Não iniciada', percentual: 0, evidencia_url: '', atualizado_em: '2026-11-18T16:00:00Z', versao: 1 },
      { acao_id: 'ACT-106', projeto_id: 'A3-01', codigo_original: 'A06', titulo: 'Homologar fornecedor reserva de placas controladoras para abrigos 4K', descricao: 'Testar lote piloto em 12 pontos de alto fluxo durante 30 dias contínuos.', responsaveis_texto: 'Engenharia · Qualidade', prazo_original_texto: '08/10/2026', prazo_atual_valor: '2026-10-08', precisao_prazo_atual: 'DIA', status: 'Concluída', percentual: 100, data_conclusao: '2026-10-06', evidencia_url: 'https://drive.google.com/file/d/demo-ev-6', atualizado_em: '2026-10-06T18:30:00Z', versao: 4 }
    ]
  };

  function getActions(pid) {
    if (!ACTIONS_BY_PROJECT[pid]) {
      const p = PROJECTS.find(x => x.projeto_id === pid) || PROJECTS[0];
      ACTIONS_BY_PROJECT[pid] = [
        { acao_id: pid + '-A01', projeto_id: pid, codigo_original: 'A01', titulo: 'Diagnóstico operacional e definição de linha de base', descricao: 'Levantamento de indicadores atuais e validação com a liderança.', responsaveis_texto: p.lider_nome, prazo_original_texto: '30/09/2026', prazo_atual_valor: '2026-09-30', precisao_prazo_atual: 'DIA', status: 'Concluída', percentual: 100, data_conclusao: '2026-09-28', evidencia_url: '', atualizado_em: '2026-09-28T15:00:00Z', versao: 2 },
        { acao_id: pid + '-A02', projeto_id: pid, codigo_original: 'A02', titulo: 'Implantação do plano piloto em 3 regionais prioritárias', descricao: 'Execução assistida com acompanhamento semanal de desvios.', responsaveis_texto: p.lider_nome + ' · Operações', prazo_original_texto: '15/12/2026', prazo_atual_valor: '2026-12-15', precisao_prazo_atual: 'DIA', status: 'Em andamento', percentual: 60, evidencia_url: '', atualizado_em: '2026-11-24T10:00:00Z', versao: 2 }
      ];
    }
    return ACTIONS_BY_PROJECT[pid];
  }

  const HISTORY_EVENTS = [
    { evento_id: 'EV-01', projeto_id: 'A3-01', acao_id: 'ACT-102', autor_nome: 'Marina Duarte', autor_email: 'marina.duarte@verticeooh.com.br', data_hora: '2026-11-25T14:20:00Z', tipo: 'ACAO_ATUALIZADA', valores_antes: JSON.stringify({ status: 'Em andamento', percentual: 60 }), valores_depois: JSON.stringify({ status: 'Em andamento', percentual: 78 }), comentario: 'Regras de cluster aplicadas nos 3 setores da Zona Sul; faltam 4 abrigos aguardando liberação de energia.' },
    { evento_id: 'EV-02', projeto_id: 'A3-01', acao_id: 'ACT-102', autor_nome: 'Marina Duarte', autor_email: 'marina.duarte@verticeooh.com.br', data_hora: '2026-11-22T11:10:00Z', tipo: 'PRAZO_SOLICITADO', valores_antes: JSON.stringify({ prazo_atual_valor: '2026-11-10', precisao_prazo_atual: 'DIA' }), valores_depois: JSON.stringify({ prazo_solicitado_valor: '2026-12-10', precisao_prazo_solicitado: 'DIA' }), comentario: 'Solicitado replanejamento por janela da concessionária.' },
    { evento_id: 'EV-03', projeto_id: 'A3-01', acao_id: 'ACT-101', autor_nome: 'Fernanda Castro', autor_email: 'fernanda.castro@verticeooh.com.br', data_hora: '2026-06-12T17:40:00Z', tipo: 'ACAO_ATUALIZADA', valores_antes: JSON.stringify({ status: 'Em andamento', percentual: 90 }), valores_depois: JSON.stringify({ status: 'Concluída', percentual: 100, data_conclusao: '2026-06-12' }), comentario: 'Relatório final validado com o NOC e anexado no Drive.' }
  ];

  const BOX6_STORE = {
    'A3-01': {
      id: 'A3-01',
      numero: 1,
      code: 'A3 - 01',
      name: PROJECTS[0].nome,
      leader: PROJECTS[0].lider_nome,
      date: '10/02/2026',
      status: 'Em andamento',
      permission: 'EDICAO',
      version: 7,
      rampPolicy: { mes1Pct: 35, mes2Pct: 18, padraoPct: 10, anchorMonth: '2026-06' },
      measurement: { start: '2026-06', end: '2026-11' },
      outOfWindowCount: 2,
      outOfWindowPeriods: ['2026-05'],
      groups: [
        {
          kind: 'KPI',
          referencePeriods: [],
          periods: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'],
          outOfWindowPeriods: ['2026-05'],
          rows: [
            {
              id: 'B6-KPI-01',
              name: 'SLA médio de atendimento corretivo N2 (SP)',
              goal: '≤ 18 horas',
              base: '31 horas',
              status: 'Na meta',
              linkedAction: 'A02',
              archived: false,
              farolRule: { direction: 'lte' },
              farolEffectiveRule: { direction: 'lte' },
              values: {
                '2026-05': { value: '30 horas', nature: 'Medido', color: 'bad', note: 'Baseline pré-piloto' },
                '2026-06': { value: '27 horas', nature: 'Medido', color: 'bad', note: 'Início da triagem NOC' },
                '2026-07': { value: '20,5 horas', nature: 'Medido', color: 'warn', note: 'Ajuste de rotas Zona Sul' },
                '2026-08': { value: '17,8 horas', nature: 'Medido', color: 'good', note: 'Cluster geográfico ativo' },
                '2026-09': { value: '16,2 horas', nature: 'Medido', color: 'good', note: 'Estabilização de plantão' },
                '2026-10': { value: '15,4 horas', nature: 'Medido', color: 'good', note: 'Melhor marca do ciclo' },
                '2026-11': { value: '', nature: 'A confirmar', color: 'neutral', note: '' }
              }
            },
            {
              id: 'B6-KPI-02',
              name: 'Disponibilidade operacional de faces digitais (%)',
              goal: '≥ 98%',
              base: '91,4%',
              status: 'Meta mantida',
              linkedAction: 'A04',
              archived: false,
              farolRule: { direction: 'gte' },
              farolEffectiveRule: { direction: 'gte' },
              values: {
                '2026-05': { value: '91,8%', nature: 'Medido', color: 'bad', note: 'Medição pré-janela' },
                '2026-06': { value: '94,2%', nature: 'Medido', color: 'warn', note: 'Primeira rodada de firmware' },
                '2026-07': { value: '96,8%', nature: 'Medido', color: 'warn', note: 'Queda de reconexões' },
                '2026-08': { value: '98,6%', nature: 'Medido', color: 'good', sustained: true, note: 'Meta atingida e estabilizada' },
                '2026-09': { value: '', nature: 'A confirmar', color: 'neutral', note: '' },
                '2026-10': { value: '', nature: 'A confirmar', color: 'neutral', note: '' },
                '2026-11': { value: '', nature: 'A confirmar', color: 'neutral', note: '' }
              }
            },
            {
              id: 'B6-KPI-03',
              name: 'Chamados resolvidos remotamente sem deslocamento (%)',
              goal: '≥ 45%',
              base: '22%',
              status: 'Em recuperação',
              linkedAction: 'A01',
              archived: false,
              farolRule: { direction: 'gte' },
              farolEffectiveRule: { direction: 'gte' },
              values: {
                '2026-06': { value: '25%', nature: 'Medido', color: 'bad', note: 'Roteiro remoto em implantação' },
                '2026-07': { value: '31%', nature: 'Medido', color: 'bad', note: 'Treinamento N1 parcial' },
                '2026-08': { value: '34%', nature: 'Medido', color: 'bad', note: 'Oscilação de modems 4G' },
                '2026-09': { value: '41,5%', nature: 'Medido', color: 'warn', note: 'Novo script de reset remoto' },
                '2026-10': { value: '43,2%', nature: 'Medido', color: 'warn', note: 'A 1,8 p.p. da meta' },
                '2026-11': { value: '', nature: 'A confirmar', color: 'neutral', note: '' }
              }
            },
            {
              id: 'B6-KPI-04',
              name: 'Reincidência técnica no mesmo abrigo em 30 dias (%)',
              goal: '≤ 6%',
              base: '14,2%',
              status: 'Na meta',
              linkedAction: 'A06',
              archived: false,
              farolRule: { direction: 'lte' },
              farolEffectiveRule: { direction: 'lte' },
              values: {
                '2026-06': { value: '11,8%', nature: 'Medido', color: 'bad', note: 'Lote antigo de fontes' },
                '2026-07': { value: '9,1%', nature: 'Medido', color: 'bad', note: 'Substituição iniciada' },
                '2026-08': { value: '6,5%', nature: 'Medido', color: 'warn', note: 'Quase na meta' },
                '2026-09': { value: '5,9%', nature: 'Medido', color: 'good', note: 'Dentro da meta' },
                '2026-10': { value: '5,2%', nature: 'Medido', color: 'good', note: 'Tendência consistente' },
                '2026-11': { value: '5,0%', nature: 'Medido', color: 'good', note: 'Parcial de novembro' }
              }
            },
            {
              id: 'B6-KPI-OLD',
              name: 'Tempo de resposta inicial do fornecedor antigo (h)',
              goal: '≤ 12 horas',
              base: '26 horas',
              status: 'Descartado',
              archived: true,
              archiveInfo: { by: 'Marina Duarte', reason: 'Substituído pelo SLA consolidado N2 após internalização.' },
              farolRule: { direction: 'lte' },
              values: {
                '2026-06': { value: '22 horas', nature: 'Medido', color: 'bad', note: 'Encerrado' }
              }
            }
          ]
        },
        {
          kind: 'PREDITIVA',
          referencePeriods: [],
          periods: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'],
          outOfWindowPeriods: [],
          rows: [
            {
              id: 'B6-PRED-01',
              name: 'Auditoria semanal dos kits de reposição rápida nas vans SP',
              goal: '≥ 95%',
              base: '40%',
              status: 'Em rotina',
              linkedAction: 'A03',
              archived: false,
              farolRule: { direction: 'gte' },
              farolEffectiveRule: { direction: 'gte' },
              values: {
                '2026-06': { value: '72%', nature: 'Medido', color: 'warn', note: '13 de 18 vans auditadas' },
                '2026-07': { value: '84%', nature: 'Medido', color: 'warn', note: 'Falta reposição Zona Leste' },
                '2026-08': { value: '96%', nature: 'Medido', color: 'good', execution: { done: true, date: '2026-08-27', note: 'Todas as bases conferidas' }, note: 'Meta atingida' },
                '2026-09': { value: '98%', nature: 'Medido', color: 'good', execution: { done: true, date: '2026-09-25', note: 'Checklist digital ativo' }, note: 'Rotina aderente' },
                '2026-10': { value: '100%', nature: 'Medido', color: 'good', execution: { done: true, date: '2026-10-29', note: '100% conformidade' }, note: 'Zero pendências' },
                '2026-11': { value: '', nature: 'A confirmar', color: 'neutral', note: '' }
              }
            },
            {
              id: 'B6-PRED-02',
              name: 'Inspeção preventiva de fontes LED nos 40 abrigos críticos',
              goal: '≥ 90%',
              base: '0%',
              status: 'Em andamento',
              linkedAction: 'A04',
              archived: false,
              farolRule: { direction: 'gte' },
              farolEffectiveRule: { direction: 'gte' },
              values: {
                '2026-06': { value: '35%', nature: 'Medido', color: 'bad', note: '14 abrigos concluídos' },
                '2026-07': { value: '62%', nature: 'Medido', color: 'bad', note: '25 abrigos concluídos' },
                '2026-08': { value: '82%', nature: 'Medido', color: 'warn', note: '33 abrigos concluídos' },
                '2026-09': { value: '92,5%', nature: 'Medido', color: 'good', execution: { done: true, date: '2026-09-21', note: 'Lote crítico entregue' }, note: '37 de 40 concluídos' },
                '2026-10': { value: '95%', nature: 'Medido', color: 'good', execution: { done: true, date: '2026-10-24', note: 'Manutenção preventiva ok' }, note: '38 de 40 concluídos' },
                '2026-11': { value: '', nature: 'A confirmar', color: 'neutral', note: '' }
              }
            }
          ]
        }
      ]
    }
  };

  const BOX6_HISTORY = [
    { title: 'SLA médio de atendimento corretivo N2 (SP) · out/26', who: 'Marina Duarte', time: '2026-11-04T15:18:00Z', version: 7, before: { value: '16,2 horas', color: 'good' }, after: { value: '15,4 horas', color: 'good' }, note: 'Fechamento de outubro com redução de 50% frente ao baseline.' },
    { title: 'Disponibilidade operacional de faces digitais (%) · ago/26', who: 'Marina Duarte', time: '2026-09-03T11:42:00Z', version: 5, before: { value: '96,8%', color: 'warn', sustained: false }, after: { value: '98,6%', color: 'good', sustained: true }, note: 'Meta atingida e marcada como contínua após estabilização do novo firmware.' },
    { title: 'Auditoria semanal dos kits de reposição rápida · out/26', who: 'Fernanda Castro', time: '2026-10-30T18:05:00Z', version: 6, before: { value: '98%', execution: null }, after: { value: '100%', execution: { done: true, date: '2026-10-29' } }, note: 'Execução validada nas 18 vans de plantão.' }
  ];

  function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }

  function projectBox6(q) {
    const copy = cloneObj(q);
    copy.groups.forEach(g => {
      g.rows.forEach(r => {
        if (!r.values) r.values = {};
        let activeSustain = null;
        const mkeys = Object.keys(r.values).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
        mkeys.forEach(m => {
          const c = r.values[m];
          if (!c) return;
          const hasVal = !c.sustainedInherited && String(c.value || '').trim() !== '';
          if (hasVal) {
            const labelMap = { good: 'Na meta', warn: 'Próximo da meta', bad: 'Fora da meta', neutral: 'Sem avaliação' };
            c.evaluation = c.evaluation || { color: c.color || 'neutral', source: 'AUTO_V1', label: labelMap[c.color || 'neutral'] + (c.sustained ? ' · contínua' : ''), reason: (labelMap[c.color || 'neutral']) + ' · resultado ' + c.value + ' · meta ' + (r.goal || '—') };
            if (c.color === 'good' && c.sustained) activeSustain = { from: m, value: c.value };
            else if (c.color !== 'good') activeSustain = null;
          } else if (activeSustain) {
            r.values[m] = Object.assign({}, c, {
              value: activeSustain.value,
              nature: 'Meta mantida',
              color: 'good',
              sustainedInherited: true,
              sustainedFrom: activeSustain.from,
              evaluation: { color: 'good', source: 'AUTO_V1', label: 'Na meta · mantida', reason: 'Meta alcançada em ' + activeSustain.from + ' (' + activeSustain.value + ') e mantida automaticamente.', sustainedFrom: activeSustain.from, sustainedInherited: true }
            });
          }
        });
      });
    });
    return copy;
  }

  function getBox6Data(pid) {
    const key = BOX6_STORE[pid] ? pid : 'A3-01';
    return projectBox6(BOX6_STORE[key]);
  }

  function answerChatbot(question) {
    const q = String(question || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/segur|rbac|hmac|lgpd|audit|token|dlp|permiss/.test(q)) {
      return {
        text: '### Segurança Corporativa e Governança de Dados\n\nEsta arquitetura opera com **Zero Data Exfiltration** dentro do perímetro Google Workspace:\n\n- **RBAC em 2 camadas:** perfil global (\x60GESTAO\x60 vs \x60LIDER\x60) + ACL granular por projeto (\x60EDICAO\x60 / \x60LEITURA\x60).\n- **Aprovações HMAC-SHA256:** links transacionais por e-mail assinados criptograficamente com validação de expiração.\n- **Auditoria Imutável & Idempotência:** controle otimista (\x60versao\x60), \x60LockService\x60, digest SHA-256 e trilha *append-only* (\x60valores_antes\x60 → \x60valores_depois\x60).\n- **DLP e Cofre:** segredos em \x60PropertiesService\x60, mascaramento na UI e redaction \x60Bearer [REDACTED]\x60 em logs.',
        model: 'Gemini 2.5 Flash-Lite (Demo)',
        source: 'live',
        cached: false
      };
    }
    if (/box\s*6|farol|rampa|kpi|preditiv|sustent/.test(q)) {
      return {
        text: '### Efetividade (Box 6) e Farol Automático\n\nO motor de farol avalia automaticamente cada competência mensal:\n\n- **Rampa progressiva de tolerância:** inicia em **35%** no 1º mês, reduz para **18%** no 2º e estabiliza em **10%** nos demais.\n- **Meta mantida (sustentação):** ao atingir a meta e marcar sustentabilidade, a projeção herda o status \x60Na meta\x60 até eventual desvio.\n- **Preditivas independentes:** execução declarada com data e evidência separada da medição numérica.',
        model: 'Gemini 2.5 Flash-Lite (Demo)',
        source: 'live',
        cached: false
      };
    }
    if (/financ|capex|naturez|dupla|econom|premiss/.test(q)) {
      return {
        text: '### Apuração Financeira Auditável\n\nOs ganhos são segregados por **natureza econômica** para impedir dupla contagem entre projetos:\n\n- **Despesa Evitada** (ex.: economia de energia em painéis — \x60A3-02\x60)\n- **Capacidade Liberada** (ex.: horas operacionais em triagem — \x60A3-01\x60)\n- **CAPEX Evitado** (ex.: padronização de suprimentos — \x60A3-03\x60)\n- **Fluxo de versão:** toda apuração referencia uma **premissa versionada e liberada** pela Gestão.',
        model: 'Gemini 2.5 Flash-Lite (Demo)',
        source: 'live',
        cached: false
      };
    }
    if (/governan|critic|n0|n1|n2|n3|mcp|pulseboard|pulso/.test(q)) {
      return {
        text: '### Governança Ativa (N0–N3) e Orquestração MCP\n\nO motor isomórfico (\x60MotorGovernanca.js\x60) classifica desvios da carteira em **N0 a N3** e aciona:\n\n- **PulseBoard MCP:** sincronização estruturada de cartões por workspace/board.\n- **Pulso Semanal:** consolidação semanal de movimentações e projetos em silêncio operacional.\n- **Simulação pré-publicação:** compara Saúde e indicadores antes/depois de salvar novas fórmulas.',
        model: 'Gemini 2.5 Flash-Lite (Demo)',
        source: 'live',
        cached: false
      };
    }
    return {
      text: '### Panorama do Portfólio Demonstrativo\n\nVocê está explorando a **Live Demo White-Label (Vértice OOH)** com **perfil ' + USER.perfil + '** (' + USER.nome + '):\n\n\x60\x60\x60\nConclusao_Box5 = (Acoes_Concluidas / Acoes_Validas) * 100\n\x60\x60\x60\n\n- **7 projetos A3** fictícios com estados saudável, atenção e crítico.\n- Experimente perguntar sobre **Box 6 / Farol**, **Apuração Financeira**, **Governança N0–N3** ou **Segurança & RBAC**.',
      model: 'Gemini 2.5 Flash-Lite (Demo)',
      source: 'live',
      cached: false
    };
  }

  const HANDLERS = {
    getBox6Abertura(id) {
      const pid = BOX6_STORE[id] ? id : 'A3-01';
      const quadro = getBox6Data(pid);
      return {
        boot: {
          ready: true,
          user: USER,
          projects: VISIBLE_PROJECTS.map(p => ({ id: p.projeto_id, name: p.nome, leader: p.lider_nome, code: 'A3 - ' + String(p.numero).padStart(2, '0'), loaded: p.projeto_id === pid, indicators: p.projeto_id === pid ? 6 : 4, version: p.versao }))
        },
        quadro
      };
    },
    getBox6Projeto(id) {
      return getBox6Data(id);
    },
    getBox6Historico() {
      return { events: BOX6_HISTORY, cursor: null };
    },
    salvarBox6(projectId, op, payload) {
      const pid = BOX6_STORE[projectId] ? projectId : 'A3-01';
      const q = BOX6_STORE[pid];
      q.version = (q.version || 1) + 1;
      const allRows = q.groups.flatMap(g => g.rows);
      if (op === 'CELL' && payload) {
        const r = allRows.find(x => x.id === payload.row);
        if (r) {
          r.values[payload.period] = Object.assign({}, r.values[payload.period] || {}, {
            value: payload.value,
            nature: payload.value ? 'Medido' : 'A confirmar',
            color: payload.color || 'neutral',
            note: payload.reason || 'Atualização de medição',
            sustained: !!payload.sustainGoal
          });
          delete r.values[payload.period].sustainedInherited;
          delete r.values[payload.period].sustainedFrom;
          delete r.values[payload.period].evaluation;
        }
      } else if (op === 'HEADER' && payload) {
        q.date = payload.date || q.date;
        q.status = payload.status || q.status;
      } else if (op === 'ROW' && payload) {
        const r = allRows.find(x => x.id === payload.row);
        if (r) {
          if (payload.name) r.name = payload.name;
          if (payload.goal !== undefined) r.goal = payload.goal;
          if (payload.base !== undefined) r.base = payload.base;
          if (payload.status !== undefined) r.status = payload.status;
        }
      } else if (op === 'ADD_ROW' && payload) {
        const g = q.groups.find(x => x.kind === (payload.kind || 'KPI')) || q.groups[0];
        g.rows.push({
          id: 'B6-NEW-' + Date.now(),
          name: payload.name || 'Novo indicador',
          goal: payload.goal || '—',
          base: payload.base || '—',
          status: payload.status || 'A confirmar',
          archived: false,
          farolRule: payload.farolRule || {},
          values: {}
        });
      } else if ((op === 'ARCHIVE_ROW' || op === 'RESTORE_ROW') && payload) {
        const r = allRows.find(x => x.id === payload.row);
        if (r) {
          r.archived = op === 'ARCHIVE_ROW';
          if (r.archived) r.archiveInfo = { by: USER.nome, reason: payload.reason || '' };
        }
      } else if (op === 'EXECUTION' && payload) {
        const r = allRows.find(x => x.id === payload.row);
        if (r) {
          r.values[payload.period] = Object.assign({ value: '', color: 'neutral', nature: 'A confirmar', note: '' }, r.values[payload.period] || {}, {
            execution: { done: !!payload.executada, date: payload.data || '', evidence: payload.evidencia_url || '', note: payload.reason || '' }
          });
        }
      }
      return { quadro: projectBox6(q), version: q.version };
    },
    salvarPeriodoBox6(projectId, payload) {
      const pid = BOX6_STORE[projectId] ? projectId : 'A3-01';
      const q = BOX6_STORE[pid];
      q.version = (q.version || 1) + 1;
      q.measurement = { start: payload.start, end: payload.end };
      return { quadro: projectBox6(q), scope: payload.scope || 'PROJECT', measurement: q.measurement };
    },
    getBootstrap() {
      return {
        usuario: USER,
        hoje: TODAY,
        versao: '0.5.6 · Portfolio Live Demo',
        demo: true,
        previewTecnico: false,
        podeAlternarPreviewDemo: false,
        chatbotDisponivel: true,
        totaisIncompletos: false,
        avisosIntegridade: [],
        projetos: VISIBLE_PROJECTS,
        pendenciasPrazo: { totalPendentes: ROLE === 'GESTAO' ? 2 : 1, minhaCarteiraPendentes: ROLE === 'GESTAO' ? 2 : 1 }
      };
    },
    getProjeto(id) {
      const projeto = VISIBLE_PROJECTS.find(p => p.projeto_id === id) || VISIBLE_PROJECTS[0];
      return { projeto, acoes: getActions(projeto.projeto_id), totaisIncompletos: false };
    },
    getHistorico() {
      return { eventos: HISTORY_EVENTS, proximoCursor: null };
    },
    getHistoricoAcao(acaoId) {
      return { eventos: HISTORY_EVENTS.filter(e => !acaoId || e.acao_id === acaoId || HISTORY_EVENTS.length > 0), proximoCursor: null };
    },
    getAcoesRemovidas() {
      return { acoes: [] };
    },
    atualizarAcao(acaoId, payload) {
      for (const pid of Object.keys(ACTIONS_BY_PROJECT)) {
        const list = ACTIONS_BY_PROJECT[pid];
        const item = list.find(a => a.acao_id === acaoId);
        if (item) {
          item.status = payload.status;
          item.percentual = payload.percentual;
          if (payload.responsaveis_texto) item.responsaveis_texto = payload.responsaveis_texto;
          item.evidencia_url = payload.evidencia_url;
          item.versao = (item.versao || 1) + 1;
          item.atualizado_em = new Date().toISOString();
          const projeto = PROJECTS.find(p => p.projeto_id === pid);
          return { acaoAtualizada: true, detail: { projeto, acoes: list } };
        }
      }
      return { acaoAtualizada: true };
    },
    adicionarAcao(pid, payload) {
      const list = getActions(pid);
      const nextNum = String(list.length + 1).padStart(2, '0');
      list.unshift({
        acao_id: 'ACT-NEW-' + Date.now(),
        projeto_id: pid,
        codigo_original: 'A' + nextNum,
        titulo: payload.titulo,
        descricao: payload.descricao || '',
        responsaveis_texto: payload.responsaveis_texto,
        prazo_original_texto: payload.prazo?.valor || 'A definir',
        prazo_atual_valor: payload.prazo?.valor || '',
        precisao_prazo_atual: payload.prazo?.precisao || 'DIA',
        status: 'Não iniciada',
        percentual: 0,
        evidencia_url: '',
        atualizado_em: new Date().toISOString(),
        versao: 1
      });
      const projeto = PROJECTS.find(p => p.projeto_id === pid);
      return { detail: { projeto, acoes: list } };
    },
    getFinanceiroV2(owner, year) {
      const pid = owner || 'A3-01';
      return {
        hoje: TODAY,
        projeto_id: pid,
        ano: String(year || '2026'),
        modelos: [
          {
            modelo_id: 'MOD-01',
            nome: 'Economia de deslocamento N2 (Frota SP)',
            tipo: 'HORAS',
            natureza: 'DESPESA_EVITADA',
            definicao: {
              type: 'LEGACY',
              id: 'FIN-FROTA-SP',
              reference: 420000,
              period: 'ANUAL',
              nature: 'DESPESA_EVITADA',
              formula: '(Horas semanais de referência × semanas abrangidas − horas medidas) × custo-hora − custos adicionais.',
              params: [
                { key: 'horas_analista_base', label: 'Analista: referência (h/semana)', kind: 'number' },
                { key: 'horas_analista_meta', label: 'Analista: meta (h/semana)', kind: 'number' },
                { key: 'custo_analista', label: 'Custo-hora analista (R$/h)', kind: 'number' },
                { key: 'semanas_ano', label: 'Semanas na projeção anual', kind: 'integer' }
              ],
              inputs: [
                { key: 'semanas', label: 'Semanas equivalentes abrangidas', kind: 'number' },
                { key: 'horas_analista', label: 'Analista: horas medidas no período', kind: 'number' }
              ],
              checks: [
                'Confirmar escopo restrito às equipes de manutenção corretiva SP.',
                'Verificar ausência de dupla contagem com o modelo de peças críticas.'
              ],
              refs: [
                {
                  arquivo: 'A3-01_BusinessCase_OOH_Demo.xlsx',
                  aba: 'Financeiro',
                  celulas: ['C14', 'C18', 'E22'],
                  dados: [
                    { celula: 'C14', value: 180, formula: '' },
                    { celula: 'C18', value: 112, formula: '' },
                    { celula: 'E22', value: 145, formula: 'C14*0.805' }
                  ]
                }
              ]
            }
          },
          {
            modelo_id: 'MOD-02',
            nome: 'Redução de chamados sem diagnóstico remoto',
            tipo: 'DOCUMENTAL',
            natureza: 'CAPACIDADE_LIBERADA',
            definicao: {
              type: 'DOCUMENTAL',
              id: 'FIN-DOC-02',
              reference: 185000,
              period: 'ANUAL',
              nature: 'CAPACIDADE_LIBERADA',
              formula: 'Apuração mensal baseada na memória validada de chamados evitados × custo médio de visita.',
              params: [
                { key: 'custo_analista', label: 'Custo médio por visita evitada (R$)', kind: 'number' }
              ],
              inputs: [
                { key: 'visitas_evitadas', label: 'Visitas técnicas evitadas no mês', kind: 'integer' }
              ],
              checks: ['Conferir log mensal do NOC antes da aprovação.'],
              refs: []
            }
          }
        ],
        premissas: [
          {
            premissa_id: 'PREM-01',
            modelo_id: 'MOD-01',
            versao: 2,
            vigencia_mes: '2026-06',
            situacao: 'LIBERADA',
            meta_anual: 384000,
            fonte: 'Planilha simulada de custos operacionais SP Q2/2026.',
            autor_nome: 'Fernanda Castro',
            criado_em: '2026-06-05T14:20:00Z',
            comentario: 'Premissas calibradas após piloto da Zona Sul.',
            parametros: { horas_analista_base: 180, horas_analista_meta: 112, custo_analista: 145, semanas_ano: 52 },
            revisao: { escopo: 'Equipes de manutenção corretiva SP (18 vans)', evidencia_url: 'https://drive.google.com/file/d/demo-fin-1', natureza: 'DESPESA_EVITADA', confirmacoes: [0, 1] }
          },
          {
            premissa_id: 'PREM-00',
            modelo_id: 'MOD-01',
            versao: 1,
            vigencia_mes: '2026-02',
            situacao: 'PENDENTE',
            meta_anual: 350000,
            fonte: 'Estimativa inicial do A3.',
            autor_nome: 'Marina Duarte',
            criado_em: '2026-02-12T10:00:00Z',
            comentario: 'Cadastro inicial.',
            parametros: { horas_analista_base: 170, horas_analista_meta: 115, custo_analista: 140, semanas_ano: 52 },
            revisao: { escopo: 'SP Capital', confirmacoes: [] }
          },
          {
            premissa_id: 'PREM-02',
            modelo_id: 'MOD-02',
            versao: 1,
            vigencia_mes: '2026-08',
            situacao: 'PENDENTE',
            meta_anual: 185000,
            fonte: 'Memória inicial NOC.',
            autor_nome: 'Marina Duarte',
            criado_em: '2026-08-10T11:00:00Z',
            comentario: 'Aguardando conferência da gestão.',
            parametros: { custo_analista: 210 },
            revisao: { escopo: 'Chamados N1/N2 com telemetria ativa', confirmacoes: [] }
          }
        ],
        apuracoes: [
          {
            apuracao_id: 'APUR-01',
            modelo_id: 'MOD-01',
            mes: '2026-08',
            versao: 1,
            situacao: 'VALIDADO',
            desatualizada: false,
            dados: { semanas: 4.3, horas_analista: 520, custo_implantacao: 2500, custo_adicional: 0 },
            evidencia_url: 'https://drive.google.com/file/d/demo-ap-1',
            resultado: { bruto: 36830, custos: 2500, liquido: 34330, natureza: 'DESPESA_EVITADA', criterio: 'Horas economizadas no roteamento SP', componentes: [{ nome: 'Economia N2', beneficio: 36830 }] }
          },
          {
            apuracao_id: 'APUR-02',
            modelo_id: 'MOD-01',
            mes: '2026-09',
            versao: 1,
            situacao: 'VALIDADO',
            desatualizada: false,
            dados: { semanas: 4.3, horas_analista: 485, custo_implantacao: 0, custo_adicional: 0 },
            evidencia_url: 'https://drive.google.com/file/d/demo-ap-2',
            resultado: { bruto: 41905, custos: 0, liquido: 41905, natureza: 'DESPESA_EVITADA', criterio: 'Redução contínua na Zona Sul', componentes: [{ nome: 'Economia N2', beneficio: 41905 }] }
          },
          {
            apuracao_id: 'APUR-03',
            modelo_id: 'MOD-01',
            mes: '2026-10',
            versao: 1,
            situacao: 'APURADO',
            desatualizada: false,
            dados: { semanas: 4.3, horas_analista: 470, custo_implantacao: 0, custo_adicional: 1200 },
            evidencia_url: 'https://drive.google.com/file/d/demo-ap-3',
            resultado: { bruto: 44080, custos: 1200, liquido: 42880, natureza: 'DESPESA_EVITADA', criterio: 'Fechamento de outubro', componentes: [{ nome: 'Economia N2', beneficio: 44080 }] }
          }
        ]
      };
    },
    simularApuracaoFinanceiraV2(modeloId, data) {
      return {
        premissa_id: 'PREM-01',
        premissa_versao: 2,
        resultado: {
          natureza: 'DESPESA_EVITADA',
          bruto: 45200,
          custos: Number(data?.dados?.custo_implantacao || 0) + Number(data?.dados?.custo_adicional || 0),
          liquido: 45200 - Number(data?.dados?.custo_implantacao || 0) - Number(data?.dados?.custo_adicional || 0),
          criterio: 'Simulação pela regra vigente',
          componentes: [{ nome: 'Economia apurada', beneficio: 45200 }]
        }
      };
    },
    getHistoricoFinanceiro() {
      return {
        revisoes: [
          { mes: '2026-09', versao: 1, situacao: 'VALIDADO', autor_nome: 'Marina Duarte', criado_em: '2026-10-03T13:15:00Z', validador_nome: 'Fernanda Castro', validado_em: '2026-10-05T16:40:00Z', comentario: 'Fechamento validado com relatório NOC.', evidencia_url: 'https://drive.google.com/file/d/demo-ap-2', dados: { semanas: 4.3, horas_analista: 485 }, premissas: { versao: 2, fonte: 'Planilha SP Demo', parametros: { horas_analista_base: 180, custo_analista: 145 } }, resultado: { liquido: 41905, natureza: 'DESPESA_EVITADA', criterio: 'Horas economizadas × R$ 145/h' } }
        ]
      };
    },
    getResumoFinanceiroV2() {
      return {
        desatualizadas: 0,
        resumo: {
          porNatureza: [
            { natureza: 'DESPESA_EVITADA', apurado: 119115, validado: 76235, validados: 2 },
            { natureza: 'CAPACIDADE_LIBERADA', apurado: 42500, validado: 28000, validados: 1 },
            { natureza: 'CAPEX_EVITADO', apurado: 95000, validado: 95000, validados: 1 }
          ]
        },
        projetos: PROJECTS.slice(0, 4).map((p, idx) => ({
          id: p.projeto_id,
          numero: p.numero,
          nome: p.nome,
          lider: p.lider_nome,
          modelos: idx === 0 ? 2 : 1,
          liberados: idx < 3 ? 1 : 0,
          pendentes: idx === 0 || idx === 3 ? 1 : 0
        }))
      };
    },
    getDashboardGerencial(competencia) {
      const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
      const comp = competencia || 'TODOS';
      const gerProjects = PROJECTS.map((p, i) => {
        const ind = p.indicadores;
        const vencidas = ind.atrasadas || 0;
        const comPrazo = Math.max(1, ind.ativas - (ind.semPrazo || 0));
        const semPrazo = ind.semPrazo || 0;
        const kpiGood = i === 0 ? 11 : i === 1 ? 14 : i === 2 ? 15 : i === 3 ? 5 : i === 4 ? 7 : i === 5 ? 3 : 0;
        const kpiWarn = i === 0 ? 5 : i === 1 ? 3 : i === 2 ? 1 : i === 3 ? 4 : i === 4 ? 3 : i === 5 ? 2 : 0;
        const kpiBad = i === 0 ? 4 : i === 1 ? 1 : i === 2 ? 0 : i === 3 ? 7 : i === 4 ? 2 : i === 5 ? 3 : 2;
        const avaliados = kpiGood + kpiWarn + kpiBad;
        const semRes = i === 6 ? 6 : (i === 3 ? 2 : 1);
        const previstos = avaliados + semRes;
        const ating = avaliados ? Math.round((kpiGood / avaliados) * 1000) / 10 : null;
        const cob = previstos ? Math.round((avaliados / previstos) * 1000) / 10 : null;
        const hist = {};
        months.forEach((m, mi) => {
          const factor = Math.min(1, 0.55 + mi * 0.09);
          const g = Math.max(0, Math.round((kpiGood / Math.max(1, months.length)) * (0.7 + mi * 0.12)));
          const w = i === 3 ? 1 : (mi % 2);
          const b = i === 3 || i === 0 ? Math.max(0, Math.round(kpiBad / 4)) : 0;
          const tot = Math.max(1, g + w + b + (mi === 5 ? 1 : 0));
          hist[m] = {
            kpi: { good: g, warn: w, bad: b, neutral: mi === 5 ? 1 : 0, avaliados: g + w + b, registrados: g + w + b, previstos: tot, semResultado: mi === 5 ? 1 : 0 },
            preditiva: { good: Math.max(0, Math.round(g * factor)), warn: 1, bad: i === 3 ? 1 : 0, neutral: 0, avaliados: Math.max(1, Math.round(g * factor) + 1), registrados: Math.max(1, Math.round(g * factor) + 1), previstos: Math.max(1, Math.round(g * factor) + 1), semResultado: 0 }
          };
        });
        const acts = getActions(p.projeto_id).map(a => ({
          id: a.acao_id,
          codigo: a.codigo_original,
          titulo: a.titulo,
          responsaveis: a.responsaveis_texto,
          status: a.status,
          percentual: a.percentual,
          prazo: a.prazo_atual_valor,
          precisao: a.precisao_prazo_atual || 'DIA',
          vencida: a.status !== 'Concluída' && a.status !== 'Pausada' && a.prazo_atual_valor && a.prazo_atual_valor < TODAY
        }));
        const efIdx = Math.round((ind.taxaConclusao || 0) * (1 - ((ating || 0) / 100)));
        return {
          id: p.projeto_id,
          codigo: 'A3 - ' + String(p.numero).padStart(2, '0'),
          numero: p.numero,
          nome: p.nome,
          lider: p.lider_nome,
          liderEmail: p.lider_email,
          liderVinculado: true,
          situacao: p.situacao_ciclo,
          ultimaMedicao: '2026-11-24T16:20:00Z',
          acoes: {
            cadastradas: ind.cadastradas,
            validas: ind.ativas,
            concluidas: ind.concluidas,
            descartadas: ind.descartadas,
            emAndamento: ind.emAndamento,
            pausadas: ind.pausadas,
            naoIniciadas: ind.naoIniciadas,
            aConfirmar: ind.aConfirmar,
            vencidas,
            vencidasDia: vencidas,
            vencidasMes: 0,
            comPrazo,
            semPrazo,
            semPrazoAbertas: semPrazo,
            mensuradas: ind.mensuradas,
            somaPercentuais: Math.round(ind.avancoMedio * ind.ativas),
            conclusao: ind.taxaConclusao,
            avancoMedio: ind.avancoMedio,
            taxaVencidas: Math.round((vencidas / comPrazo) * 1000) / 10
          },
          box6: {
            disponivel: i !== 6,
            periodoAtivo: true,
            kpi: { previstos, registrados: avaliados, avaliados, good: kpiGood, warn: kpiWarn, bad: kpiBad, neutral: semRes, semResultado: semRes, avaliacaoSemValor: 0, atingimento: ating, cobertura: cob },
            preditiva: { previstos: 8, registrados: 7, avaliados: 7, good: i === 3 ? 2 : 5, warn: 1, bad: i === 3 ? 4 : 1, neutral: 1, semResultado: 1, avaliacaoSemValor: 0, atingimento: i === 3 ? 28.6 : 71.4 },
            historico: hist,
            linhas: i === 6 ? [] : [
              { id: p.projeto_id + '-K1', tipo: 'KPI', nome: 'Indicador principal de SLA / produtividade', baseline: '31 horas', objetivo: '≤ 18 horas', status: 'Em acompanhamento', unidade: 'horas', valores: Object.fromEntries([...months.map(m => [m, { value: i === 3 ? '26 h' : '16,2 h', color: i === 3 ? 'bad' : 'good', evaluation: { source: 'AUTO_V1', reason: 'Avaliado pela rampa padrão' } }]), ['TODOS', { value: i === 3 ? '26 h' : '16,2 h', color: i === 3 ? 'bad' : 'good', consolidado: true, evaluation: { source: 'AUTO_V1', reason: 'Tendência recente dos últimos meses' } }]]) }
            ],
            linhasExcluidas: []
          },
          listaAcoes: acts,
          exclusoesAcoes: [],
          acoesInvalidas: [],
          tendenciaBox5: { meses: months.map((m, mi) => ({ mes: m, validas: ind.ativas, conhecidas: ind.ativas, concluidas: Math.min(ind.ativas, Math.round(ind.concluidas * (0.4 + mi * 0.12))), mensuradas: ind.mensuradas, somaPercentuais: Math.round(ind.avancoMedio * ind.ativas * (0.45 + mi * 0.11)) })) },
          aderenciaOriginal: { resumo: { noPrazo: Math.max(0, ind.concluidas - 1), concluidasFora: 1, abertasVencidas: vencidas, avaliaveis: Math.max(1, ind.concluidas + vencidas), concluidasSemData: 0, semPrazoOriginal: 0, futuras: Math.max(0, ind.ativas - ind.concluidas - vencidas), antecipadasFuturas: 0, percentual: Math.round((Math.max(0, ind.concluidas - 1) / Math.max(1, ind.concluidas + vencidas)) * 1000) / 10 }, itens: [] },
          aging: {
            total: vencidas,
            faixas: [
              { id: '0-30', rotulo: '0–30 dias', quantidade: vencidas > 0 ? 1 : 0 },
              { id: '31-60', rotulo: '31–60 dias', quantidade: vencidas > 1 ? 1 : 0 },
              { id: '61+', rotulo: '61+ dias', quantidade: vencidas > 2 ? vencidas - 2 : 0 }
            ],
            itens: vencidas ? [{ codigo: 'A02', titulo: acts[1]?.titulo || 'Entrega atrasada', prazo: '2026-11-10', dias: 17, faixa: '0-30' }] : []
          },
          curvaAcoes: { populacao: ind.ativas, semBaseline: 0, conclusoesSemData: 0, concluidasComData: ind.concluidas, meses: months.map((m) => ({ mes: m, planejado: Math.max(1, Math.round(ind.ativas / 6)), realizado: m > TODAY.slice(0, 7) ? null : Math.max(0, Math.round(ind.concluidas / 6)) })) },
          curvaAvanco: { populacao: ind.ativas, semBaseline: 0, meses: months.map((m, mi) => ({ mes: m, planejado: Math.max(10, Math.round(100 / 6)), somaPercentuais: Math.round(ind.avancoMedio * ind.ativas * (0.4 + mi * 0.12)), mensuradas: ind.mensuradas })), itens: [] },
          rankingLider: { porLider: [{ liderEmail: p.lider_email, liderNome: p.lider_nome, liderVinculado: true, ehLiderAtual: true, acoes: { quantidade: ind.concluidas, universo: ind.ativas, itens: [] }, metas: { quantidade: kpiGood, universo: Math.max(1, avaliados), itens: [] }, preditivas: { quantidade: 5, universo: 8, registradas: 7, itens: [] } }] },
          efetividade: { indice: efIdx, execucao: ind.taxaConclusao, atingimento: ating, coberturaAvaliacao: cob, acoesValidas: ind.ativas, concluidas: ind.concluidas, kpisNaMeta: kpiGood, kpisAvaliados: avaliados, kpisPrevistos: previstos, prioritario: i === 0 && (ating || 0) < 80, sinalProvisorio: false, baixaTracao: i === 5 || i === 6, classificavel: i !== 6, parcial: i === 6, diagnostico: i === 3 ? 'KPIs fora da meta' : i === 5 ? 'Baixa tração' : 'Saudável', classificacao: i === 3 ? 'bad' : i === 5 ? 'warn' : 'good', motivos: [] },
          alertas: (vencidas || kpiBad) ? [{ nivel: kpiBad >= 4 || vencidas >= 2 ? 'bad' : 'warn', texto: (vencidas ? vencidas + ' vencida(s)' : '') + (vencidas && kpiBad ? ' · ' : '') + (kpiBad ? kpiBad + ' KPI(s) fora da meta' : '') }] : []
        };
      });
      return {
        usuario: USER,
        hoje: TODAY,
        mesAtual: '2026-11',
        competencia: comp,
        periodo: comp === 'TODOS' ? 'CONSOLIDADO' : (comp < '2026-11' ? 'ENCERRADO' : 'EM_CURSO'),
        box6Pronto: true,
        demo: true,
        totaisIncompletos: false,
        avisosIntegridade: [],
        geradoEm: '2026-11-27T18:00:00Z',
        meses: months,
        governanca: { hashAtual: 'V1', versaoAtivaId: 'GOV-2026.11', config: {}, errosPlanilha: [] },
        criteriosConfianca: { coberturaMinima: 80, tetoSemBox6: 60, pesoAmareloSaude: 0.5, baixaTracaoExecMax: 30, atingimentoMinimo: 80 },
        projetos: gerProjects
      };
    },
    getGovernancaCompleta: function (comp) {
      var M = window.A3MotorGovernanca || {};
      var vars = JSON.parse(JSON.stringify(M.DEFAULT_VARIABLES || []));
      var forms = JSON.parse(JSON.stringify(M.DEFAULT_FORMULAS || []));
      var params = JSON.parse(JSON.stringify(M.DEFAULT_PARAMS || []));
      var conc = HANDLERS.sincronizarConciliacaoSheets(comp || 'TODOS');
      var diag = HANDLERS.getDiagnosticoTriggers();
      var metaB6 = HANDLERS.sincronizarCatalogoBox6();
      return {
        competencia: comp || 'TODOS',
        meses: ['TODOS', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'],
        versaoAtivaId: 'GOV-2026.11',
        ultimaSincronizacao: '2026-11-27T18:00:00Z',
        conciliacaoUrl: 'https://docs.google.com/spreadsheets/d/EXEMPLO_SPREADSHEET_ID_PORTFOLIO/edit',
        formulasSheetUrl: 'https://docs.google.com/spreadsheets/d/EXEMPLO_SPREADSHEET_ID_PORTFOLIO/edit',
        config: {
          variaveis: vars,
          formulas: forms,
          parametros: params,
          metadadosBox6: metaB6,
          triggers: {
            MUDANCAS_ATIVO: 'SIM',
            MUDANCAS_PERIODICIDADE_TIPO: 'MINUTOS',
            MUDANCAS_PERIODICIDADE_VALOR: '15',
            MUDANCAS_TIPOS_EVENTOS: 'ACAO_ADICIONADA,ACAO_ATUALIZADA,ACAO_CONCLUIDA,BOX6_CELL',
            VENCIMENTO_ATIVO: 'SIM',
            VENCIMENTO_HORA_DIARIA: '8',
            VENCIMENTO_MARCOS_DIAS: '30,21,14,7,5,3,1',
            SYNC_ON_EDIT_ATIVO: 'SIM'
          },
          carteiras: PROJECTS.map(function (p) {
            return {
              projeto_codigo: 'A3 - ' + String(p.numero).padStart(2, '0'),
              projeto_nome: p.nome,
              lider_nome: p.lider_nome,
              lider_email: p.lider_email,
              gestor_responsavel_nome: USER.nome,
              gestor_responsavel_email: USER.email,
              alertas_mudancas_ativo: true,
              alertas_vencimento_ativo: true
            };
          })
        },
        conciliacao: conc,
        conciliacaoPendente: false,
        alertasTriggers: diag,
        catalogoBox6Pendente: false,
        errosPlanilha: [],
        versoes: [
          { versao_id: 'GOV-2026.11', data_hora: '2026-11-27T14:20:00Z', autor_nome: USER.nome, autor_email: USER.email, origem: 'PAINEL', comentario: 'Maturação progressiva Box 6 e ajuste de periodicidade', hash_config: '9F4A2C' },
          { versao_id: 'GOV-2026.10', data_hora: '2026-10-15T11:05:00Z', autor_nome: USER.nome, autor_email: USER.email, origem: 'PAINEL', comentario: 'Baseline inicial da governança A3', hash_config: '7B11D0' }
        ]
      };
    },
    sincronizarConciliacaoSheets: function (comp) {
      return {
        ok: true,
        divergencias: 0,
        competencia: comp || 'TODOS',
        totalLinhasBox5: 68,
        totalLinhasBox6: 105,
        sincronizadoEm: '2026-11-27T18:00:00Z',
        versaoAtivaId: 'GOV-2026.11',
        conciliacaoUrl: 'https://docs.google.com/spreadsheets/d/EXEMPLO_SPREADSHEET_ID_PORTFOLIO/edit',
        indicadoresMeta: [
          { codigo: 'Conclusao_Box5', nome: 'Conclusão Box 5', unidade: '%', casas_decimais: 1 },
          { codigo: 'Avanco_Medio_Box5', nome: 'Avanço Médio Box 5', unidade: '%', casas_decimais: 1 },
          { codigo: 'Atingimento_Box6', nome: 'KPIs na Meta', unidade: '%', casas_decimais: 1 }
        ],
        escopos: [
          {
            tipo: 'PORTFOLIO',
            nome: 'Portfólio Consolidado A3',
            ok: true,
            indicadores: {
              Conclusao_Box5: { sistema: 55.9, planilha: 55.9, ok: true },
              Avanco_Medio_Box5: { sistema: 65.2, planilha: 65.2, ok: true },
              Atingimento_Box6: { sistema: 59.8, planilha: 59.8, ok: true }
            }
          }
        ].concat(PROJECTS.slice(0, 4).map(function (p) {
          var ind = p.indicadores || { taxaConclusao: 60, avancoMedio: 70 };
          return {
            tipo: 'PROJETO',
            nome: 'A3 - ' + String(p.numero).padStart(2, '0') + ' · ' + p.nome,
            ok: true,
            indicadores: {
              Conclusao_Box5: { sistema: ind.taxaConclusao, planilha: ind.taxaConclusao, ok: true },
              Avanco_Medio_Box5: { sistema: ind.avancoMedio, planilha: ind.avancoMedio, ok: true },
              Atingimento_Box6: { sistema: 66.7, planilha: 66.7, ok: true }
            }
          };
        }))
      };
    },
    getDiagnosticoTriggers: function () {
      return {
        cotaDiariaEmail: 94,
        remetenteContaExecutora: USER.email,
        triggersInstalados: [
          { handler: 'processarFilaAlteracoes', tipo: 'CLOCK', detalhe: 'A cada 15 min' },
          { handler: 'enviarAvisosVencimentoDiario', tipo: 'DAILY', detalhe: '08:00 BRT' }
        ],
        triggersOrfaos: [],
        estadoMudancas: { triggerAtivo: true },
        estadoVencimento: { triggerAtivo: true, ultimaColeta: '27/11 08:00', ultimoSucesso: '2026-11-27T11:02:00Z' },
        todosTiposEventos: ['ACAO_ADICIONADA', 'ACAO_ATUALIZADA', 'ACAO_CONCLUIDA', 'ACAO_REMOVIDA', 'BOX6_CELL', 'BOX6_ROW'],
        gestoresDisponiveis: [{ nome: USER.nome, email: USER.email }, { nome: 'Marina Duarte', email: 'marina.duarte@verticeooh.com.br' }],
        filas: {
          FilaAlteracoesA3: { existe: true, visivel: false, total: 12, estados: { ENVIADO: 12 }, sheetUrl: 'https://docs.google.com/spreadsheets/d/EXEMPLO_SPREADSHEET_ID_PORTFOLIO/edit' },
          FilaVencimentosA3: { existe: true, visivel: false, total: 6, estados: { PENDENTE: 0, ENVIADO: 6 }, sheetUrl: 'https://docs.google.com/spreadsheets/d/EXEMPLO_SPREADSHEET_ID_PORTFOLIO/edit' }
        },
        itensCriticos: []
      };
    },
    sincronizarCatalogoBox6: function () {
      return [
        { projeto_codigo: 'A3 - 01', tipo: 'KPI', indicador_nome: 'SLA médio de atendimento corretivo N2 (SP)', unidade: 'horas', meta_atual: '≤ 18 horas', natureza_auto: 'OPERACIONAL', revisar: false, revisao_sugerida: false, barrado_palavra_financeira: false, incluir_consolidado: true, natureza_override: '', sentido_meta: 'lte', tolerancia_relativa_pct: 10, observacao: '' },
        { projeto_codigo: 'A3 - 02', tipo: 'KPI', indicador_nome: 'Consumo médio kWh por face digital', unidade: 'kWh', meta_atual: '≤ 140 kWh', natureza_auto: 'OPERACIONAL', revisao_sugerida: false, barrado_palavra_financeira: false, incluir_consolidado: true, natureza_override: '', sentido_meta: 'lte', tolerancia_relativa_pct: 10, observacao: '' },
        { projeto_codigo: 'A3 - 04', tipo: 'KPI', indicador_nome: 'Custo unitário de deslocamento corretivo', unidade: 'visitas/dia', meta_atual: '≤ 4 visitas', natureza_auto: 'FINANCEIRO', motivo_bloqueio_auto: 'TERMO_FINANCEIRO', termo_detectado: 'custo', barrado_palavra_financeira: true, revisao_sugerida: true, incluir_consolidado: false, natureza_override: '', sentido_meta: 'lte', tolerancia_relativa_pct: 10, observacao: '' },
        { projeto_codigo: 'A3 - 01', tipo: 'PREDITIVA', indicador_nome: 'Roteiro preventivo de campo concluído antes de 10h', unidade: '%', meta_atual: '≥ 90%', natureza_auto: 'OPERACIONAL', revisao_sugerida: false, barrado_palavra_financeira: false, incluir_consolidado: true, natureza_override: '', sentido_meta: 'gte', tolerancia_relativa_pct: null, observacao: '' }
      ];
    },
    simularGovernanca: function () {
      return {
        ok: true,
        competencia: 'TODOS',
        projetosAfetados: 2,
        totalProjetos: 7,
        sheetsPreview: {
          indicadores: [
            { codigo: 'Conclusao_Box5', nome: 'Conclusão Box 5', unidade: '%', casas_decimais: 1, coluna: 'I', antesPortfolio: 55.9, depoisPortfolio: 55.9 },
            { codigo: 'Avanco_Medio_Box5', nome: 'Avanço Médio Box 5', unidade: '%', casas_decimais: 1, coluna: 'J', antesPortfolio: 65.2, depoisPortfolio: 66.4 }
          ]
        },
        projetos: [
          { codigo: 'A3 - 01', nome: 'Automação de Triagem e Despacho de Chamados em Campo', alterado: true, saudeAntes: { score: 62, label: 'Atenção' }, saudeDepois: { score: 66, label: 'Atenção' }, indicadores: { Conclusao_Box5: { antes: 61.5, depois: 61.5 }, Avanco_Medio_Box5: { antes: 74.5, depois: 76.2 } } }
        ]
      };
    },
    getPulsoSemanalBadge: function () {
      return HANDLERS.getPulsoSemanalGestao({ semanaRef: 'AUTO' });
    },
    getPulsoSemanalGestao: function (opts) {
      var ref = (opts && opts.semanaRef) || 'AUTO';
      var fechada = ref === 'ULTIMA_FECHADA' || ref === '2026-W47';
      return {
        usuario: USER,
        ehSextaFeira: true,
        emailsAlteracaoPausados: true,
        ultimoEventoId: 'EV-20261127-99',
        leitura: { exibirToastCanto: false, novosEventosNaoVistos: fechada ? 0 : 2, ultimaFechadaVista: true },
        janela: fechada
          ? { semanaKey: '2026-W47', ultimaFechadaKey: '2026-W47', semanaAnteriorKey: '2026-W46', proximaSemanaKey: '2026-W48', modo: 'FECHADA', rotuloEdicao: 'Semana 47 · Edição Consolidada', rotuloCurto: '16/11 – 20/11', inicioDia: '2026-11-16', fimReferenciaDia: '2026-11-20' }
          : { semanaKey: '2026-W48', ultimaFechadaKey: '2026-W47', semanaAnteriorKey: '2026-W47', proximaSemanaKey: '', modo: 'ATUAL', rotuloEdicao: 'Semana 48 · Panorama Executivo', rotuloCurto: '23/11 – 27/11', inicioDia: '2026-11-23', fimReferenciaDia: '2026-11-27' },
        resumoGeral: { totalProjetosAtivos: 7, projetosComAlteracao: 4, projetosSemAlteracao: 3, acoesTocadas: 9, acoesConcluidas: 3, kpisAlterados: 5, preditivasAlteradas: 4 },
        projetosMovimentados: [
          {
            projetoId: 'A3-01',
            codigo: 'A3 - 01',
            nome: 'Automação de Triagem e Despacho de Chamados em Campo',
            liderNome: 'Marina Duarte',
            gestorNome: USER.nome,
            gestorEmail: USER.email,
            contadores: { acoes: 3, acoesConcluidas: 1, kpis: 2, preditivas: 1 },
            acoes: [
              { codigoOriginal: 'A04', titulo: 'Implantar despacho automático por zona e criticidade', operacaoLiquida: 'CONCLUIDA', evidenciaUrl: 'https://drive.google.com/drive/folders/a04', deltas: [{ campo: 'Avanço', antes: '85%', depois: '100%' }, { campo: 'Status', antes: 'Em andamento', depois: 'Concluída' }], observacoes: [{ autor: 'Marina Duarte', dataHora: '2026-11-27T11:30:00Z', texto: 'Regra ativada nas 3 bases regionais da capital com redução imediata de deslocamento.' }] },
              { codigoOriginal: 'A05', titulo: 'Calibrar estoque avançado de fontes e controladoras', operacaoLiquida: 'ATUALIZADA', deltas: [{ campo: 'Avanço', antes: '40%', depois: '65%' }], observacoes: [] }
            ],
            kpis: [
              { indicador: 'SLA médio de atendimento corretivo N2 (SP)', competenciaRotulo: 'nov/26', operacao: 'MEDICAO', corAntes: 'warn', corDepois: 'good', valorAntes: '20,5 h', valorDepois: '16,2 h', metaMantida: true, financeiro: false, observacoes: [{ autor: 'Marina Duarte', dataHora: '2026-11-26T17:10:00Z', texto: 'Meta atingida com 2 dias de antecedência do fechamento.' }] }
            ],
            preditivas: [
              { indicador: 'Roteiro preventivo concluído antes das 10h', competenciaRotulo: 'nov/26', operacao: 'MEDICAO', corAntes: 'neutral', corDepois: 'good', valorAntes: '84%', valorDepois: '93%', metaMantida: true, financeiro: false, observacoes: [] }
            ]
          },
          {
            projetoId: 'A3-02',
            codigo: 'A3 - 02',
            nome: 'Eficiência Energética e Telemetria Preditiva de Painéis Digitais',
            liderNome: 'Rafael Nogueira',
            gestorNome: USER.nome,
            gestorEmail: USER.email,
            contadores: { acoes: 2, acoesConcluidas: 1, kpis: 1, preditivas: 0 },
            mudancaProjeto: { autor: USER.nome, dataHora: '2026-11-25T15:00:00Z', antes: 'Em andamento', depois: 'Em andamento', comentario: 'Validação técnica das 14 estações prioritárias confirmada.' },
            acoes: [
              { codigoOriginal: 'A02', titulo: 'Ajustar curva noturna de luminosidade por estação', operacaoLiquida: 'PRAZO_APROVADO', deltas: [{ campo: 'Prazo', antes: '20/11', depois: '04/12' }], observacoes: [] }
            ],
            kpis: [],
            preditivas: []
          }
        ],
        projetosSemMovimento: [
          { projetoId: 'A3-05', codigo: 'A3 - 05', nome: 'Roteirização Inteligente de Manutenção Preventiva em Regionais', liderNome: 'Letícia Farias', gestorNome: USER.nome, gestorEmail: USER.email, diasSemAlteracao: 21, semanasCompletasParado: 3, nivelSilencio: 'CRITICO', semHistoricoRegistrado: false, ultimaAlteracaoDia: '2026-11-06', ultimaAlteracaoAutor: 'Letícia Farias' },
          { projetoId: 'A3-06', codigo: 'A3 - 06', nome: 'Redução do Lead Time de Licenciamento e Implantação de Novos Pontos', liderNome: 'Thiago Vasconcelos', gestorNome: USER.nome, gestorEmail: USER.email, diasSemAlteracao: 14, semanasCompletasParado: 2, nivelSilencio: 'PERSISTENTE', semHistoricoRegistrado: false, ultimaAlteracaoDia: '2026-11-13', ultimaAlteracaoAutor: 'Thiago Vasconcelos' }
        ]
      };
    },
    fridayPreparar: function (projectId) {
      var pid = projectId || 'A3-01';
      var proj = PROJECTS.find(function (p) { return p.projeto_id === pid; }) || PROJECTS[0];
      return {
        email: USER.email,
        conectado: true,
        conexaoValida: true,
        quadro: 'A3 - ' + String(proj.numero).padStart(2, '0') + ' · ' + proj.nome,
        workspaceId: 'WS-OPS',
        workspaces: [
          { id: 'WS-OPS', nome: 'Operações OOH · SP' },
          { id: 'WS-ENG', nome: 'Engenharia & Campo Nacional' }
        ],
        criacaoWorkspacePendente: null,
        envio: null,
        aviso: '',
        acoes: [
          { id: 'ACT-101', nome: 'A01 · Mapear gargalos de abertura e triagem de chamados corretivos N1', status: 'Concluída', prazo: '15/06/2026', percentual: 100, cor: '#34d399' },
          { id: 'ACT-102', nome: 'A02 · Implantar roteamento automático por cluster geográfico na Zona Sul SP', status: 'Em andamento', prazo: '10/11/2026', percentual: 78, cor: '#60a5fa' },
          { id: 'ACT-103', nome: 'A03 · Padronizar kit de peças de reposição rápida nos veículos de plantão', status: 'Em andamento', prazo: '20/11/2026', percentual: 65, cor: '#fbbf24' },
          { id: 'ACT-104', nome: 'A04 · Criar painel de alerta preventivo para faces com queda intermitente de telemetria', status: 'Em andamento', prazo: '18/12/2026', percentual: 55, cor: '#60a5fa' },
          { id: 'ACT-105', nome: 'A05 · Treinar líderes de turno no novo protocolo de escalonamento de criticidade', status: 'Não iniciada', prazo: '12/2026', percentual: 0, cor: '#94a3b8' }
        ]
      };
    },
    fridayConectar: function (projectId) { return HANDLERS.fridayPreparar(projectId); },
    fridayDesconectar: function (projectId) {
      var d = HANDLERS.fridayPreparar(projectId);
      d.conectado = false;
      d.conexaoValida = false;
      d.workspaceId = '';
      return d;
    },
    fridayCriarWorkspace: function (projectId, nome) {
      return { pendente: false, workspace: { id: 'WS-' + Date.now(), nome: nome || 'Novo Workspace A3' } };
    },
    fridayIniciarEnvio: function () {
      return { id: 'JOB-1', status: 'CONCLUIDO', processadas: 5, total: 5, workspace: 'Operações OOH · SP', quadro: 'A3 - 01', criados: 3, reutilizados: 2, camposAtualizados: 5 };
    },
    fridayContinuarEnvio: function () { return HANDLERS.fridayIniciarEnvio(); },
    fridayEncerrarEnvio: function () { return { id: 'JOB-1', status: 'ENCERRADO', processadas: 3, total: 5, workspace: 'Operações OOH · SP', quadro: 'A3 - 01', criados: 2, reutilizados: 1, camposAtualizados: 3 }; },
    fridayObterTutorial: function () { return { mime: 'video/mp4', base64: '' }; },
    getResumoPendenciasPrazo: function () {
      return { totalPendentes: ROLE === 'GESTAO' ? 2 : 1, minhaCarteiraPendentes: ROLE === 'GESTAO' ? 2 : 1 };
    },
    listarSolicitacoesPrazo: function () {
      return {
        podeDecidir: ROLE === 'GESTAO',
        contadores: { totalPendentes: 2, minhaCarteiraPendentes: 2 },
        pendentes: [
          {
            solicitacao_id: 'SOL-01',
            projeto_id: 'A3-01',
            projeto_codigo: 'A3 - 01',
            projeto_nome: PROJECTS[0].nome,
            acao_id: 'ACT-102',
            acao_codigo: 'A02',
            acao_titulo: 'Implantar roteamento automático por cluster geográfico na Zona Sul SP',
            solicitante_nome: 'Marina Duarte',
            solicitante_email: 'marina.duarte@verticeooh.com.br',
            criado_em: '2026-11-26T14:35:00Z',
            prazo_original_fmt: '10/11/2026',
            prazo_anterior_fmt: '25/11/2026',
            prazo_solicitado_fmt: '10/12/2026',
            delta_dias: 15,
            justificativa: 'Dependência de janela de atualização elétrica em subestação compartilhada com a concessionária local.',
            status: 'PENDENTE',
            ehMinhaCarteira: true,
            gestor_carteira_nome: 'Fernanda Castro'
          },
          {
            solicitacao_id: 'SOL-02',
            projeto_id: 'A3-04',
            projeto_codigo: 'A3 - 04',
            projeto_nome: PROJECTS[3].nome,
            acao_id: 'A3-04-A02',
            acao_codigo: 'A04',
            acao_titulo: 'Integrar telemetria de frota terceirizada ao despachador RJ/MG',
            solicitante_nome: 'Bruno Alencar',
            solicitante_email: 'bruno.alencar@verticeooh.com.br',
            criado_em: '2026-11-25T18:10:00Z',
            prazo_original_fmt: '15/11/2026',
            prazo_anterior_fmt: '30/11/2026',
            prazo_solicitado_fmt: '18/12/2026',
            delta_dias: 18,
            justificativa: 'Aguardando homologação do endpoint de rastreamento pelo parceiro logístico.',
            status: 'PENDENTE',
            ehMinhaCarteira: true,
            gestor_carteira_nome: 'Fernanda Castro'
          }
        ],
        historico: [
          {
            solicitacao_id: 'SOL-00',
            projeto_id: 'A3-02',
            projeto_codigo: 'A3 - 02',
            projeto_nome: PROJECTS[1].nome,
            acao_id: 'A3-02-A01',
            acao_codigo: 'A02',
            acao_titulo: 'Ajustar curva noturna de luminosidade por estação',
            solicitante_nome: 'Rafael Nogueira',
            criado_em: '2026-11-18T10:00:00Z',
            prazo_original_fmt: '20/11/2026',
            prazo_anterior_fmt: '20/11/2026',
            prazo_solicitado_fmt: '04/12/2026',
            delta_dias: 14,
            justificativa: 'Reprogramação coordenada com manutenção noturna da via metroviária.',
            status: 'APROVADA',
            status_rotulo: 'Aprovada',
            ehMinhaCarteira: true,
            gestor_carteira_nome: 'Fernanda Castro',
            decidido_por_nome: 'Fernanda Castro',
            decidido_em: '2026-11-19T09:15:00Z',
            comentario_decisao: 'Aprovado em alinhamento operacional.'
          },
          {
            solicitacao_id: 'SOL-99',
            projeto_id: 'A3-05',
            projeto_codigo: 'A3 - 05',
            projeto_nome: PROJECTS[4].nome,
            acao_id: 'A3-05-A02',
            acao_codigo: 'A03',
            acao_titulo: 'Validar inventário mínimo de placas por regional',
            solicitante_nome: 'Letícia Farias',
            criado_em: '2026-11-12T16:20:00Z',
            prazo_original_fmt: '15/11/2026',
            prazo_anterior_fmt: '15/11/2026',
            prazo_solicitado_fmt: '20/12/2026',
            delta_dias: 35,
            justificativa: 'Extensão de inventário para centros regionais secundários.',
            status: 'REJEITADA',
            status_rotulo: 'Recusada',
            ehMinhaCarteira: false,
            gestor_carteira_nome: 'Eduardo Lima',
            decidido_por_nome: 'Eduardo Lima',
            decidido_em: '2026-11-13T11:40:00Z',
            comentario_decisao: 'Manter entrega da etapa piloto no ciclo atual.'
          }
        ]
      };
    },
    decidirSolicitacaoPrazo: function (id, decisao) {
      return {
        jaDecidida: false,
        resumo: { totalPendentes: 1, minhaCarteiraPendentes: 1 },
        solicitacao: { solicitacao_id: id, status: decisao === 'APROVAR' ? 'APROVADA' : 'REJEITADA' }
      };
    },
    cancelarSolicitacaoPrazo: function () {
      return { jaDecidida: false, resumo: { totalPendentes: 1, minhaCarteiraPendentes: 1 } };
    },
    perguntarChatbotIA: function (pergunta) {
      return answerChatbot(pergunta);
    }
  };

  function makeRunner(onSuccess, onFailure) {
    return new Proxy({}, {
      get(_, prop) {
        if (prop === 'withSuccessHandler') return fn => makeRunner(fn, onFailure);
        if (prop === 'withFailureHandler') return fn => makeRunner(onSuccess, fn);
        return (...args) => {
          setTimeout(() => {
            try {
              const fn = HANDLERS[String(prop)];
              if (!fn) {
                onSuccess && onSuccess({ ok: true, data: {} });
                return;
              }
              const data = fn(...args);
              onSuccess && onSuccess({ ok: true, data });
            } catch (err) {
              onFailure && onFailure(err);
            }
          }, 40);
        };
      }
    });
  }

  window.google = { script: { run: makeRunner(null, null) } };

  // Seletor discreto de demonstração para avaliar RBAC (GESTAO vs LIDER) e Tema na Live Demo
  window.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div');
    bar.id = 'portfolio-demo-switcher';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Controles da demonstração interativa');
    bar.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:95;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;background:rgba(20,22,26,.92);border:1px solid rgba(255,255,255,.14);color:#f3f4f6;font:500 12px/1.2 "Schibsted Grotesk",system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);backdrop-filter:blur(8px);';
    const nextRole = ROLE === 'GESTAO' ? 'LIDER' : 'GESTAO';
    const makeUrl = (r) => {
      const u = new URL(window.location.href);
      u.searchParams.set('role', r);
      return u.toString();
    };
    bar.innerHTML =
      '<span style="display:inline-flex;align-items:center;gap:6px;padding-left:4px;"><span style="width:7px;height:7px;border-radius:50%;background:#FA4B00;display:inline-block"></span><b>LIVE DEMO</b> · Perfil: <strong>' + ROLE + '</strong></span>' +
      '<a href="' + makeUrl(nextRole) + '" style="padding:4px 9px;border-radius:999px;background:#FA4B00;color:#000;font-weight:700;text-decoration:none;">Alternar para ' + nextRole + '</a>' +
      '<button type="button" aria-label="Minimizar barra demo" style="background:transparent;border:0;color:#9ca3af;cursor:pointer;font-size:14px;padding:0 4px;">×</button>';
    bar.querySelector('button').addEventListener('click', () => { bar.remove(); });
    document.body.appendChild(bar);
  });

  const targetView = getParam('view');
  const targetSub = getParam('sub');
  const targetProject = getParam('project') || 'A3-01';
  if (targetView && targetView !== 'projects') {
    const origVT = document.startViewTransition;
    let bootSettled = false;
    document.startViewTransition = function (cb) {
      if (!bootSettled) { cb(); return { finished: Promise.resolve() }; }
      return origVT ? origVT.call(document, cb) : cb();
    };
    window.addEventListener('load', () => {
      const waitReady = setInterval(() => {
        if (window.A3App && window.A3App.state && window.A3App.state.projects && window.A3App.state.projects.length) {
          if (targetView === 'box6' && !window.A3Box6) return;
          if (targetView === 'gestao' && !window.A3Gestao) return;
          if (targetView === 'governanca' && !window.A3Governanca) return;
          if (targetView === 'pulso' && !window.A3PulsoSemanal) return;
          if (targetView === 'finance' && !window.A3Finance) return;
          if (targetView === 'aprovacoes' && !window.A3AprovacaoPrazo) return;
          if (targetView === 'chatbot' && !window.A3Chatbot) return;
          clearInterval(waitReady);
          window.A3App.state.selected = targetProject;
          if (targetView === 'box6') {
            window.A3Box6.selectProject(targetProject);
            Promise.resolve(window.A3Box6.open()).finally(() => {
              if (targetSub === 'history') {
                setTimeout(() => document.getElementById('b6-history')?.click(), 180);
              }
              setTimeout(() => { bootSettled = true; }, 450);
            });
          } else if (targetView === 'gestao') {
            Promise.resolve(window.A3Gestao.open()).finally(() => {
              setTimeout(() => { bootSettled = true; }, 450);
            });
          } else if (targetView === 'governanca') {
            Promise.resolve(window.A3Governanca.open(getParam('tab') || 'formulas', 'TODOS')).finally(() => {
              setTimeout(() => { bootSettled = true; }, 450);
            });
          } else if (targetView === 'pulso') {
            Promise.resolve(window.A3PulsoSemanal.open('AUTO')).finally(() => {
              setTimeout(() => { bootSettled = true; }, 450);
            });
          } else if (targetView === 'friday') {
            Promise.resolve(window.A3App.navigate('actions')).finally(() => {
              const waitBtn = setInterval(() => {
                const fbtn = document.querySelector('[data-friday-projeto]');
                if (fbtn) {
                  clearInterval(waitBtn);
                  fbtn.click();
                  setTimeout(() => { bootSettled = true; }, 450);
                }
              }, 40);
            });
          } else if (targetView === 'aprovacoes') {
            window.A3AprovacaoPrazo.open();
            setTimeout(() => { bootSettled = true; }, 450);
          } else if (targetView === 'chatbot') {
            window.A3Chatbot.open();
            setTimeout(() => {
              window.A3Chatbot.ask('Como funciona o Farol Automático do Box 6?');
              setTimeout(() => { bootSettled = true; }, 400);
            }, 140);
          } else {
            Promise.resolve(window.A3App.navigate(targetView)).finally(() => {
              setTimeout(() => { bootSettled = true; }, 350);
            });
          }
        }
      }, 30);
    });
  }
})();`;

function compileStaticHtml() {
  let html = readSrc('Index.html');
  html = html.replace(/<\?\s*if\s*\(\s*typeof\s+chatbotHabilitado[\s\S]*?\)\s*\{\s*\?>/g, '');
  html = html.replace(/<\?\s*\}\s*\?>/g, '');
  html = html.replace(/<\?!=\s*logoMarca_\(\)\s*;?\s*\?>/g, () => logoMarcaDataUri());
  html = html.replace(/<\?!=\s*scriptMotorGovernanca_\(\)\s*;?\s*\?>/g, () => buildMotorGovernancaScript());
  html = html.replace(/<\?!=\s*includeBox6Client_\([^)]*\)\s*;?\s*\?>/g, () => readSrc('Box6Client.html'));
  html = html.replace(/<\?!=\s*include_\(\s*['"]([^'"]+)['"]\s*\)\s*;?\s*\?>/g, (_, name) => readSrc(`${name}.html`));
  html = html.replace('<title>', '<title>Vértice OOH | Plataforma A3 Inteligente — ');
  if (!/<title>/i.test(html)) {
    html = html.replace('<head>', '<head>\n<title>Vértice OOH | Plataforma A3 Inteligente (Live Demo)</title>');
  }
  const safeMock = DEMO_MOCK_JS.replace(/<\/script>/gi, '<\\/script>');
  html = html.replace('<head>', `<head>\n<script>\n${safeMock}\n</script>`);

  if (/<\?/.test(html)) {
    throw new Error('Template tag Apps Script (<?) residual detectada após compilação estática.');
  }
  return html;
}

const compiled = compileStaticHtml();
fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), compiled, 'utf8');
fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');
console.log(`DEMO_BUILT bytes=${Buffer.byteLength(compiled, 'utf8')}`);
