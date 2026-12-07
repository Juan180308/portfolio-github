/** Integração A3 → PulseBoard. Destino compartilhado; vínculo por base/projeto/workspace. */
const FRIDAY_INTEGRACAO_ = Object.freeze({
  versao: '2.5.1', acoesPorEtapa: 5, tempoEtapaMs: 85000,
  colunas: [
    { chave: 'id', nome: 'A3 - ID da aç��o', tipo: 'text' },
    { chave: 'responsaveis', nome: 'A3 - Responsáveis (texto)', tipo: 'text' },
    { chave: 'prazo', nome: 'A3 - Prazo informado', tipo: 'text' },
    { chave: 'data', nome: 'A3 - Vencimento exato', tipo: 'date' },
    { chave: 'percentual', nome: 'A3 - Avanço (%)', tipo: 'number' },
    { chave: 'evidencia', nome: 'A3 - Evidência', tipo: 'text' }
  ]
});

function fridayPreparar(projetoId) {
  return fridayResponder_(() => fridayPrevia_(fridayContexto_(projetoId)));
}
function fridayObterTutorial(projetoId) {
  return fridayResponder_(() => {
    fridayContexto_(projetoId);
    throw new Error('O vídeo demonstrativo foi omitido na edição pública de portfólio. Siga os 4 passos listados abaixo.');
  });
}
function fridayConectar(projetoId, token) {
  return fridayResponder_(() => {
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) throw new Error('No modo demonstração, a conexão externa ao PulseBoard fica desativada para proteger workspaces reais.');
    const c = fridayContexto_(projetoId);
    token = String(token || '').trim();
    if (!token || token.length > 300 || /[\s?#&]/.test(token)) throw new Error('Informe somente sua chave de API PulseBoard, sem a URL.');
    c.token = token;
    const pessoal = fridayValidarTitular_(c);
    const reserva = fridayReservar_('CONEXAO|' + c.email);
    try {
      c.props.setProperty(c.conexaoChave, JSON.stringify({ email: c.email, token: token,
        workspaceId: pessoal.id, workspaceNome: pessoal.nome, conectadoEm: new Date().toISOString() }));
    } finally { fridayLiberar_(reserva); }
    return fridayPrevia_(c);
  });
}
function fridayDesconectar(projetoId) {
  return fridayResponder_(() => {
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) throw new Error('No modo demonstração, a conexão externa ao PulseBoard fica desativada.');
    const c = fridayContexto_(projetoId);
    const reserva = fridayReservar_('CONEXAO|' + c.email);
    try { c.props.deleteProperty(c.conexaoChave); } finally { fridayLiberar_(reserva); }
    return fridayPrevia_(c);
  });
}
function fridayCriarWorkspace(projetoId, nome, descricao, solicitacaoId) {
  return fridayResponder_(() => {
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) throw new Error('No modo demonstração, a criação de workspaces externos no PulseBoard fica desativada.');
    const c = fridayContexto_(projetoId);
    if (typeof nome !== 'string' || /[\x00-\x1f\x7f]/.test(nome)) throw new Error('Informe um nome válido para o workspace.');
    nome = nome.trim().replace(/\s+/g, ' ');
    if (!nome || nome.length > 150) throw new Error('O nome do workspace deve ter de 1 a 150 caracteres.');
    if (typeof descricao !== 'string' || descricao.length > 1000) throw new Error('A descrição deve ter até 1.000 caracteres.');
    descricao = descricao.trim();
    if (typeof solicitacaoId !== 'string' || !/^[A-Za-z0-9_-]{10,80}$/.test(solicitacaoId)) throw new Error('Reabra a janela para iniciar a criação do workspace.');
    fridayCarregarToken_(c);
    const reserva = fridayReservar_('WORKSPACE|' + c.baseId + '|' + c.email);
    try {
      let r = fridayLerJson_(c.props, c.workspaceCriacaoChave);
      if (r && r.fase !== 'CONCLUIDO' && r.solicitacaoId !== solicitacaoId) return fridayWorkspacePendente_(r);
      if (r && r.solicitacaoId === solicitacaoId) {
        if (r.nome !== nome || r.descricao !== descricao) throw new Error('Verifique a criação anterior antes de alterar os dados.');
        try { return fridayConfirmarWorkspaceCriado_(c, r); }
        catch (_) { return fridayWorkspacePendente_(r); }
      }
      const existentes = fridayWorkspaces_(c);
      if (existentes.some(w => w.nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))) {
        throw new Error('Já existe um workspace acessível com esse nome. Selecione-o na lista ou escolha outro nome.');
      }
      r = { solicitacaoId: solicitacaoId, nome: nome, descricao: descricao, fase: 'ENVIADO', enviadoEm: new Date().toISOString() };
      // Registrar antes da chamada impede repetir a criação se a resposta for perdida.
      c.props.setProperty(c.workspaceCriacaoChave, JSON.stringify(r));
      try {
        const resultado = fridayA3Ferramenta_(c, 'create_workspace', { name: nome, description: descricao, color: '#fa4b00' });
        let id = null;
        try { id = fridayA3IdCriado_(resultado, 'workspace'); } catch (_) { /* Confirmar pela lista quando a resposta vier em texto. */ }
        if (id) { r.workspaceId = id; c.props.setProperty(c.workspaceCriacaoChave, JSON.stringify(r)); }
        return fridayConfirmarWorkspaceCriado_(c, r);
      } catch (_) { return fridayWorkspacePendente_(r); }
    } finally { fridayLiberar_(reserva); }
  });
}
function fridayWorkspacePendente_(r) {
  return { pendente: true, solicitacao: { id: r.solicitacaoId, nome: r.nome, descricao: r.descricao },
    mensagem: 'A criação ainda não foi confirmada. Use Verificar criação para consultar o Friday sem criar outro workspace. Se continuar pendente, confira o resultado no PulseBoard.' };
}
function fridayConfirmarWorkspaceCriado_(c, r) {
  const encontrados = fridayWorkspaces_(c).filter(w => r.workspaceId ? w.id === r.workspaceId : w.nome === r.nome);
  if (encontrados.length !== 1) throw new Error('O Friday ainda não confirmou o novo workspace.');
  const w = encontrados[0];
  const donos = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_workspace_members', { workspace_id: w.id }), 'members')
    .filter(m => String(m.role || '').toLowerCase() === 'owner');
  if (!donos.some(m => String(m.email || '').trim().toLowerCase() === c.email)) throw new Error('Não foi possível confirmar a titularidade do novo workspace.');
  r.workspaceId = w.id; r.fase = 'CONCLUIDO'; r.concluidoEm = new Date().toISOString();
  c.props.setProperty(c.workspaceCriacaoChave, JSON.stringify(r));
  c.props.setProperty(c.destinoChave, String(w.id));
  return { pendente: false, workspace: w };
}
function fridayIniciarEnvio(projetoId, workspaceId, acaoIds) {
  return fridayResponder_(() => {
    if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) throw new Error('No modo demonstração, o envio externo ao PulseBoard fica desativado para proteger workspaces reais.');
    const c = fridayContexto_(projetoId), plano = fridayPlano_(c);
    if (!Array.isArray(acaoIds) || !acaoIds.length || new Set(acaoIds).size !== acaoIds.length ||
        acaoIds.some(id => typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(id))) {
      throw new Error('Selecione ao menos uma ação deste projeto.');
    }
    const mapa = Object.create(null);
    plano.acoes.forEach(a => { if (mapa[a.acao_id]) throw new Error('Há identificadores de ação duplicados na base.'); mapa[a.acao_id] = a; });
    acaoIds.forEach(id => { if (!mapa[id]) throw new Error('Uma ação selecionada mudou ou não pertence a este projeto. Atualize a prévia.'); });
    fridayCarregarToken_(c);
    fridayConferirWorkspace_(c, workspaceId);
    const reserva = fridayReservar_('JOB|' + c.email + '|' + c.projetoId);
    try {
      const anterior = fridayJobAtual_(c);
      if (anterior && !['CONCLUIDO', 'ENCERRADO'].includes(anterior.status)) {
        throw new Error('Existe um envio pendente deste projeto. Retome ou encerre esse envio antes de iniciar outro.');
      }
      const id = Utilities.getUuid();
      const partes = [];
      // Identificadores ASCII em propriedades pequenas; sem limite de seleção para o usuário.
      for (let i = 0; i < acaoIds.length; i += 12) partes.push(acaoIds.slice(i, i + 12));
      partes.forEach((parte, i) => c.props.setProperty('FRIDAY_V2_IDS_' + id + '_' + i, JSON.stringify(parte)));
      const j = { id: id, email: c.email, baseId: c.baseId, projetoId: c.projetoId,
        workspaceId: c.workspaceId, workspaceNome: c.workspaceNome, quadro: plano.nomeQuadro,
        partes: partes.length, total: acaoIds.length, cursor: 0, criados: 0, reutilizados: 0,
        camposAtualizados: 0, nomesDiferentes: 0, status: 'AGUARDANDO', criadoEm: new Date().toISOString() };
      fridaySalvarJob_(c, j);
      c.props.setProperty(c.jobAtualChave, id);
      c.props.setProperty(c.destinoChave, String(c.workspaceId));
      if (anterior) {
        try {
          for (let i = 0; i < anterior.partes; i++) c.props.deleteProperty('FRIDAY_V2_IDS_' + anterior.id + '_' + i);
          c.props.deleteProperty('FRIDAY_V2_JOB_' + anterior.id);
        } catch (_) { /* A limpeza técnica pode ser retomada sem afetar cartões. */ }
      }
      return fridayJobPublico_(j);
    } finally { fridayLiberar_(reserva); }
  });
}
function fridayConsultarEnvio(projetoId, envioId) {
  return fridayResponder_(() => fridayJobPublico_(fridayJob_(fridayContexto_(projetoId), envioId)));
}
function fridayEncerrarEnvio(projetoId, envioId) {
  return fridayResponder_(() => {
    const c = fridayContexto_(projetoId), j = fridayJob_(c, envioId);
    const reserva = fridayReservar_(fridayAlvo_(c, j.workspaceId));
    try { j.status = 'ENCERRADO'; delete j.erro; fridaySalvarJob_(c, j); return fridayJobPublico_(j); }
    finally { fridayLiberar_(reserva); }
  });
}
function fridayContinuarEnvio(projetoId, envioId) {
  return fridayResponder_(() => {
    const c = fridayContexto_(projetoId);
    let j = fridayJob_(c, envioId);
    if (j.status === 'CONCLUIDO' || j.status === 'ENCERRADO') return fridayJobPublico_(j);
    const reserva = fridayReservar_(fridayAlvo_(c, j.workspaceId));
    try {
      j = fridayJob_(c, envioId); // Outra chamada pode ter concluído a etapa antes da reserva.
      if (['CONCLUIDO', 'ENCERRADO'].includes(j.status)) return fridayJobPublico_(j);
      fridayCarregarToken_(c);
      fridayConferirWorkspace_(c, j.workspaceId);
      const plano = fridayPlano_(c);
      if (plano.nomeQuadro !== j.quadro && j.cursor === 0) j.quadro = plano.nomeQuadro;
      const ids = fridayIdsJob_(c, j), porId = Object.create(null);
      plano.acoes.forEach(a => { if (porId[a.acao_id]) throw new Error('Há ações duplicadas na base.'); porId[a.acao_id] = a; });
      ids.slice(j.cursor).forEach(id => { if (!porId[id]) throw new Error('Uma ação pendente foi removida ou mudou. Encerre este envio e selecione as ações atuais.'); });
      c.registroChave = 'FRIDAY_V2_QUADRO_' + fridayA3Hash_(fridayAlvo_(c, j.workspaceId));
      c.registro = fridayLerJson_(c.props, c.registroChave) || { grupos: {}, colunas: {} };
      if (!c.registro.grupos || !c.registro.colunas) throw new Error('O vínculo do quadro precisa ser conferido pela gestão.');
      const remoto = fridayPrepararQuadro_(c, plano);
      j.quadroId = remoto.quadroId; j.quadro = remoto.nome; j.status = 'EM_ANDAMENTO'; delete j.erro;
      fridaySalvarJob_(c, j);
      let processadas = 0;
      while (j.cursor < ids.length && processadas < FRIDAY_INTEGRACAO_.acoesPorEtapa) {
        if (processadas && Date.now() - c.iniciadoEm > FRIDAY_INTEGRACAO_.tempoEtapaMs) break;
        const a = porId[ids[j.cursor]], r = fridaySincronizarAcao_(c, remoto, plano.projeto, a);
        j.cursor++; processadas++;
        j.criados += r.criado ? 1 : 0; j.reutilizados += r.criado ? 0 : 1;
        j.camposAtualizados += r.campos; j.nomesDiferentes += r.nomeDiferente ? 1 : 0;
        fridaySalvarJob_(c, j);
      }
      // Uma criação de cartão de versão anterior é recuperada antes de ampliar os grupos.
      if (!remoto.gruposPreparados) fridayPrepararGrupos_(c, remoto);
      if (j.cursor >= j.total) { j.status = 'CONCLUIDO'; j.concluidoEm = new Date().toISOString(); }
      fridaySalvarJob_(c, j);
      return fridayJobPublico_(j);
    } catch (e) {
      j.status = 'ERRO'; j.erro = fridayErroSeguro_(e); fridaySalvarJob_(c, j);
      return fridayJobPublico_(j);
    } finally { fridayLiberar_(reserva); }
  });
}

function fridayContexto_(projetoId) {
  if (typeof projetoId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(projetoId)) throw new Error('Projeto inválido.');
  const t = lerTabelas_(['Usuarios', 'Projetos', 'Acessos']);
  const usuario = autenticar_(t.Usuarios);
  const email = String(usuario.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) throw new Error('Não foi possível identificar sua conta Google.');
  autorizarProjeto_(usuario, projetoId, t, true);
  const props = PropertiesService.getScriptProperties(), baseId = String(configuracao_().id || '');
  if (!baseId) throw new Error('A base A3 não está configurada.');
  const pessoa = fridayA3Hash_(baseId + '|' + email), projetoPessoa = fridayA3Hash_(baseId + '|' + email + '|' + projetoId);
  return { props: props, email: email, projetoId: projetoId, baseId: baseId, iniciadoEm: Date.now(), sequencia: 0,
    conexaoChave: 'FRIDAY_PESSOAL_CONEXAO_' + pessoa,
    workspaceCriacaoChave: 'FRIDAY_V2_WORKSPACE_CRIACAO_' + pessoa,
    jobAtualChave: 'FRIDAY_V2_JOB_ATUAL_' + projetoPessoa,
    destinoChave: 'FRIDAY_V2_DESTINO_' + projetoPessoa };
}
function fridayPlano_(c) {
  const r = getProjeto(c.projetoId);
  if (!r || !r.ok || !r.data || !r.data.projeto || !Array.isArray(r.data.acoes)) throw new Error('Não foi possível carregar o projeto atual.');
  if (r.data.totaisIncompletos) throw new Error('Há ações inválidas neste projeto. Corrija os dados na base antes de enviar ao PulseBoard.');
  const p = r.data.projeto;
  const numero = String(p.numero || String(p.projeto_id).replace(/^A3-/, '')).trim();
  if (!/^\d+$/.test(numero) || Number(numero) < 1) throw new Error('O projeto precisa de um número válido cadastrado no A3.');
  const nome = String(p.nome || '').replace(/^A3\s*(?:[-—]\s*)?\d+\s*[-—:]\s*/i, '').trim();
  if (!nome) throw new Error('O projeto precisa de um nome.');
  const acoes = r.data.acoes.slice().sort((a, b) => String(a.codigo_original || a.acao_id).localeCompare(String(b.codigo_original || b.acao_id), 'pt-BR', { numeric: true }));
  acoes.forEach(a => {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(String(a.acao_id))) throw new Error('Há um identificador de ação inválido.');
    fridayNomeAcao_(a);
  });
  return { projeto: p, acoes: acoes, nomeQuadro: 'A3-' + numero.padStart(2, '0') + '-' + nome };
}
function fridayNomeAcao_(a) {
  const codigo = String(a.codigo_original || String(a.acao_id).match(/(?:^|-)(A\d+|N\d+)$/i)?.[1] || '').trim().replace(/\s+/g, '').toUpperCase();
  const titulo = String(a.titulo || '').trim();
  if (!codigo || !titulo) throw new Error('Uma ação precisa de código e título antes de ser enviada.');
  return codigo + '-' + titulo;
}
function fridayConexao_(c) {
  const r = fridayLerJson_(c.props, c.conexaoChave);
  if (!r) return null;
  if (r.email !== c.email || typeof r.token !== 'string' || !r.token || r.token.length > 300 || /[\s?#&]/.test(r.token)) {
    throw new Error('Sua conexão Friday precisa ser refeita. Desconecte e conecte novamente.');
  }
  return r;
}
function fridayCarregarToken_(c) {
  const conexao = fridayConexao_(c);
  if (!conexao) throw new Error('Conecte sua própria conta PulseBoard antes de enviar.');
  c.token = conexao.token;
  const pessoal = fridayValidarTitular_(c);
  c.workspacePessoalId = pessoal.id;
}
function fridayValidarTitular_(c) {
  fridayA3Iniciar_(c);
  const r = fridayA3Ferramenta_(c, 'get_my_personal_board', {}), d = r && r.data && r.data.workspace ? r.data : r;
  if (!d || !d.workspace || d.workspace.is_personal !== true) throw new Error('O Friday não confirmou a identidade da conta conectada.');
  const id = fridayA3Id_(d.workspace.id);
  const membros = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_workspace_members', { workspace_id: id }), 'members');
  const donos = membros.filter(m => String(m.role || '').toLowerCase() === 'owner');
  if (donos.length !== 1 || String(donos[0].email || '').trim().toLowerCase() !== c.email) throw new Error('Use uma chave PulseBoard do mesmo e-mail da sua conta Google no A3.');
  return { id: id, nome: String(d.workspace.name || 'Meu Workspace') };
}
function fridayWorkspaces_(c) {
  return fridayA3Lista_(fridayA3Ferramenta_(c, 'list_workspaces', {}), 'workspaces')
    .filter(w => fridayA3Id_(w.id) !== c.workspacePessoalId && w.is_personal !== true && w.is_personal !== 1 && w.is_personal !== '1')
    .map(w => ({ id: fridayA3Id_(w.id), nome: String(w.name || 'Workspace') }));
}
function fridayConferirWorkspace_(c, id) {
  const destino = fridayWorkspaces_(c).find(w => w.id === fridayA3Id_(id));
  if (!destino) throw new Error('Escolha um workspace compartilhado ao qual sua conta PulseBoard tenha acesso.');
  c.workspaceId = destino.id; c.workspaceNome = destino.nome;
  return destino;
}
function fridayPrevia_(c) {
  const p = fridayPlano_(c);
  if (typeof demoModoAtivo_ === 'function' && demoModoAtivo_()) {
    return {
      projetoId: c.projetoId, projetoNome: p.projeto.nome, quadro: p.nomeQuadro, email: c.email,
      conectado: false, conexaoValida: false,
      aviso: 'Modo demonstração: visualize o plano pronto para sincronização e o vídeo tutorial. A conexão externa com o Friday fica desativada neste ambiente sandbox.',
      workspaces: [], workspaceId: null, criacaoWorkspacePendente: null, envio: null,
      acoes: p.acoes.map(a => ({ id: a.acao_id, nome: fridayNomeAcao_(a), status: a.status, cor: fridayStatusDef_(a.status).cor,
        prazo: fridayA3Prazo_(a), percentual: a.percentual == null || a.percentual === '' ? null : a.percentual }))
    };
  }
  const conexao = fridayConexao_(c);
  const criacao = fridayLerJson_(c.props, c.workspaceCriacaoChave);
  let workspaces = [], aviso = '';
  if (conexao) {
    try { fridayCarregarToken_(c); workspaces = fridayWorkspaces_(c); }
    catch (e) { aviso = fridayErroSeguro_(e); }
  }
  const salvo = Number(c.props.getProperty(c.destinoChave) || 0);
  return { projetoId: c.projetoId, projetoNome: p.projeto.nome, quadro: p.nomeQuadro, email: c.email,
    conectado: !!conexao, conexaoValida: !!conexao && !aviso, aviso: aviso, workspaces: workspaces,
    workspaceId: workspaces.some(w => w.id === salvo) ? salvo : workspaces.length === 1 ? workspaces[0].id : null,
    criacaoWorkspacePendente: criacao && criacao.fase !== 'CONCLUIDO' ? fridayWorkspacePendente_(criacao).solicitacao : null,
    envio: fridayJobPublico_(fridayJobAtual_(c)),
    acoes: p.acoes.map(a => ({ id: a.acao_id, nome: fridayNomeAcao_(a), status: a.status, cor: fridayStatusDef_(a.status).cor,
      prazo: fridayA3Prazo_(a), percentual: a.percentual == null || a.percentual === '' ? null : a.percentual })) };
}
function fridayAlvo_(c, workspaceId) { return c.baseId + '|' + workspaceId + '|' + c.projetoId; }
function fridayMarcador_(c, acaoId) { return 'Vínculo A3: ' + fridayA3Hash_(c.baseId) + '|' + c.projetoId + (acaoId ? '|' + acaoId : ''); }
function fridayPrepararQuadro_(c, plano) {
  const estado = c.registro;
  const quadros = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_boards', { workspace_id: c.workspaceId }), 'boards');
  let q = estado.quadroId ? quadros.find(q => fridayA3Id_(q.id) === estado.quadroId) : null;
  if (estado.quadroId && !q) throw new Error('O quadro já vinculado não está acessível. Confira o Friday antes de recriar.');
  if (!q) {
    const nomes = quadros.filter(q => q.name === plano.nomeQuadro);
    if (nomes.length > 1) throw new Error('Há mais de um quadro com o nome deste projeto. Confira o workspace.');
    if (nomes.length) {
      const vinculado = String(nomes[0].description || '').split('\n').includes(fridayMarcador_(c));
      const pendente = estado.pendente && estado.pendente.tipo === 'board' && estado.pendente.referencia === plano.nomeQuadro;
      if (!vinculado && !pendente) throw new Error('Já existe um quadro com esse nome sem vínculo confirmado ao A3. Confira o destino.');
      q = nomes[0]; estado.quadroId = fridayA3Id_(q.id); fridayConfirmarPendente_(c, 'board', plano.nomeQuadro);
    }
  }
  if (!q) {
    const id = fridayCriar_(c, 'board', plano.nomeQuadro, 'create_board', { workspace_id: c.workspaceId,
      name: plano.nomeQuadro, description: 'Plano de ação: ' + plano.projeto.nome + '\n' + fridayMarcador_(c) },
      id => { estado.quadroId = id; });
    q = { id: id, name: plano.nomeQuadro };
  }
  fridayConfirmarPendente_(c, 'board', plano.nomeQuadro);
  estado.quadroId = fridayA3Id_(q.id); fridaySalvarRegistro_(c);
  const grupos = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_groups', { board_id: estado.quadroId }), 'groups');
  const colunas = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_columns', { board_id: estado.quadroId }), 'columns');
  const idsColunas = Object.create(null);
  FRIDAY_INTEGRACAO_.colunas.forEach(def => {
    const matches = estado.colunas[def.chave] ? colunas.filter(x => fridayA3Id_(x.id) === estado.colunas[def.chave]) : colunas.filter(x => x.name === def.nome);
    if (matches.length > 1 || (estado.colunas[def.chave] && !matches.length)) throw new Error('Uma coluna A3 foi removida ou duplicada no PulseBoard. Confira o quadro.');
    if (matches.length) {
      const x = matches[0]; if ((x.type || x.column_type) !== def.tipo) throw new Error('Tipo incompatível na coluna ' + def.nome + '.');
      idsColunas[def.chave] = fridayA3Id_(x.id); estado.colunas[def.chave] = idsColunas[def.chave];
      fridayConfirmarPendente_(c, 'column', def.chave);
    } else idsColunas[def.chave] = fridayCriar_(c, 'column', def.chave, 'create_column', {
      board_id: estado.quadroId, name: def.nome, type: def.tipo }, id => { estado.colunas[def.chave] = id; });
  });
  const itens = [];
  grupos.forEach(g => fridayA3Lista_(fridayA3Ferramenta_(c, 'list_items', { group_id: fridayA3Id_(g.id) }), 'items')
    .forEach(i => itens.push(Object.assign({}, i, { _grupoId: fridayA3Id_(g.id) }))));
  const status = fridayPrepararStatus_(c, plano, colunas);
  idsColunas.status = status.colunaId;
  const remoto = { quadroId: estado.quadroId, nome: String(q.name || plano.nomeQuadro), grupos: grupos, itens: itens,
    colunas: idsColunas, statusValores: status.valores, statusNomes: status.nomes };
  if (!estado.pendente || estado.pendente.tipo !== 'item') fridayPrepararGrupos_(c, remoto);
  return remoto;
}
function fridayStatusTexto_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase(); }
function fridayStatusDef_(nome) {
  const defs = {
    'Não iniciada': { id: 'todo', rotulo: 'Não Iniciadas', cor: '#646d7a', aliases: ['Não iniciado', 'Não iniciada'] },
    'Em andamento': { id: 'working', cor: '#2563eb', aliases: [] },
    'Concluída': { id: 'done', cor: '#12805c', aliases: ['Concluído', 'Concluída'] },
    'A confirmar': { id: 'a3_confirmar', cor: '#b45309', aliases: [] },
    'Pausada': { id: 'a3_pausada', rotulo: 'Pausadas', cor: '#6d28d9', aliases: ['Pausado', 'Pausada'] },
    'Descartada': { id: 'a3_descartada', rotulo: 'Descartadas', cor: '#c9372c', aliases: ['Descartado', 'Descartada'] }
  };
  return defs[nome] || { id: 'a3_' + fridayA3Hash_(nome), cor: '#646d7a', aliases: [] };
}
function fridayStatusSettings_(coluna) {
  let settings = coluna.settings;
  if (typeof settings === 'string') { try { settings = JSON.parse(settings); } catch (_) { throw new Error('As opções da coluna Status estão inválidas. Confira o Friday.'); } }
  if (settings == null) settings = {};
  if (typeof settings !== 'object' || Array.isArray(settings) || (settings.options != null && !Array.isArray(settings.options))) throw new Error('Formato de opções Status não reconhecido. Confira o Friday.');
  const options = settings.options || [], ids = new Set();
  options.forEach(o => {
    if (!o || typeof o !== 'object' || o.id == null || !String(o.id).length || typeof o.label !== 'string' || ids.has(String(o.id))) throw new Error('Há opções Status sem ID, inválidas ou duplicadas no PulseBoard.');
    ids.add(String(o.id));
  });
  return Object.assign({}, settings, { options: options.map(o => Object.assign({}, o)) });
}
function fridayPrepararStatus_(c, plano, colunas) {
  const estado = c.registro, nomesOrigem = plano.acoes.map(a => a.status);
  if (nomesOrigem.some(n => typeof n !== 'string' || !n.trim())) throw new Error('Uma ação está sem status. Corrija a origem antes de enviar.');
  // As cinco opções existem mesmo sem cartões; estados adicionais da origem são preservados.
  const nomes = [...new Set(['Em andamento', 'Concluída', 'Pausada', 'Descartada', 'Não iniciada'].concat(nomesOrigem))];
  const matches = estado.colunas.status ? colunas.filter(x => fridayA3Id_(x.id) === estado.colunas.status) : colunas.filter(x => x.name === 'Status');
  if (matches.length > 1 || (estado.colunas.status && !matches.length)) throw new Error('A coluna Status vinculada foi removida ou duplicada. Confira o quadro.');
  let coluna = matches[0];
  if (coluna && (coluna.type || coluna.column_type) !== 'status') throw new Error('A coluna Status do quadro precisa ser do tipo status.');
  if (!coluna) {
    const options = nomes.map(n => { const d = fridayStatusDef_(n); return { id: d.id, label: d.rotulo || n, color: d.cor }; });
    const id = fridayCriar_(c, 'column', 'status', 'create_column', { board_id: estado.quadroId, name: 'Status', type: 'status', settings: { options: options } },
      id => { estado.colunas.status = id; });
    coluna = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_columns', { board_id: estado.quadroId }), 'columns').find(x => fridayA3Id_(x.id) === id);
    if (!coluna) throw new Error('O Friday ainda não confirmou a coluna Status criada. Retome para conferir.');
  }
  estado.colunas.status = fridayA3Id_(coluna.id); fridayConfirmarPendente_(c, 'column', 'status');
  const settings = fridayStatusSettings_(coluna), original = JSON.stringify(settings), valores = Object.create(null);
  const salvos = estado.statusOpcoes || {};
  nomes.forEach(nome => {
    const d = fridayStatusDef_(nome), rotulo = d.rotulo || nome, normal = fridayStatusTexto_(rotulo);
    let encontrados = salvos[nome] != null ? settings.options.filter(o => String(o.id) === String(salvos[nome])) : settings.options.filter(o => fridayStatusTexto_(o.label) === normal);
    if (salvos[nome] != null && encontrados.length !== 1) throw new Error('Uma opção de status vinculada foi removida. Confira o Friday antes de reenviar.');
    if (!encontrados.length) encontrados = settings.options.filter(o => d.aliases.some(a => fridayStatusTexto_(a) === fridayStatusTexto_(o.label)));
    if (encontrados.length > 1) throw new Error('Há opções duplicadas para o status ' + nome + '. Confira o quadro.');
    let opcao = encontrados[0];
    if (!opcao) {
      const id = settings.options.some(o => String(o.id) === d.id) ? 'a3_' + fridayA3Hash_(nome) : d.id;
      if (settings.options.some(o => String(o.id) === id)) throw new Error('Há um conflito de identificadores de status no quadro.');
      opcao = { id: id, label: rotulo, color: d.cor }; settings.options.push(opcao);
    } else { opcao.label = rotulo; opcao.color = d.cor; }
    valores[nome] = String(opcao.id);
  });
  const idsA3 = new Set(nomes.map(n => valores[n]));
  settings.options = nomes.map(n => settings.options.find(o => String(o.id) === valores[n]))
    .concat(settings.options.filter(o => !idsA3.has(String(o.id))));
  if (JSON.stringify(settings) !== original) {
    fridayA3Ferramenta_(c, 'update_column', { column_id: estado.colunas.status, settings: settings });
    const confirmada = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_columns', { board_id: estado.quadroId }), 'columns')
      .find(x => fridayA3Id_(x.id) === estado.colunas.status);
    if (!confirmada) throw new Error('A atualização da coluna Status não foi confirmada. Retome o envio.');
    const opcoes = fridayStatusSettings_(confirmada).options;
    nomes.forEach(n => {
      const o = opcoes.find(o => String(o.id) === valores[n]);
      const d = fridayStatusDef_(n);
      if (!o || o.label !== (d.rotulo || n) || String(o.color || '').toLowerCase() !== d.cor) throw new Error('O Friday ainda não confirmou o status e a cor de ' + n + '. Retome o envio.');
    });
  }
  estado.statusOpcoes = Object.assign({}, salvos, valores); fridaySalvarRegistro_(c);
  return { colunaId: estado.colunas.status, valores: valores, nomes: nomes };
}
function fridayPrepararGrupos_(c, remoto) {
  const p = c.registro.pendente;
  // Recuperar primeiro o grupo cuja resposta se perdeu, antes de criar outros.
  if (p && p.tipo === 'group') fridayGrupo_(c, remoto, p.referencia);
  remoto.statusNomes.forEach(nome => fridayGrupo_(c, remoto, nome));
  remoto.gruposPreparados = true;
}
function fridayGrupo_(c, remoto, status) {
  const salvo = c.registro.grupos[status], d = fridayStatusDef_(status), nome = d.rotulo || status;
  let matches = salvo ? remoto.grupos.filter(g => fridayA3Id_(g.id) === salvo) : remoto.grupos.filter(g => g.name === nome);
  if (!salvo && !matches.length) matches = remoto.grupos.filter(g => [status].concat(d.aliases).some(n => fridayStatusTexto_(n) === fridayStatusTexto_(g.name)));
  if (matches.length > 1 || (salvo && !matches.length)) throw new Error('Um grupo de status foi removido ou duplicado no PulseBoard.');
  // O grupo padrão vazio é reaproveitado; nenhum grupo ou cartão é apagado.
  if (!matches.length && !c.registro.pendente) {
    const usados = new Set(Object.values(c.registro.grupos).map(String));
    const padroes = remoto.grupos.filter(g => fridayStatusTexto_(g.name) === 'tarefas' && !usados.has(String(g.id)) && !remoto.itens.some(i => i._grupoId === fridayA3Id_(g.id)));
    if (padroes.length === 1 && !fridayA3Lista_(fridayA3Ferramenta_(c, 'list_items', { group_id: fridayA3Id_(padroes[0].id) }), 'items').length) matches = padroes;
  }
  let id;
  if (matches.length) {
    const g = matches[0]; id = fridayA3Id_(g.id);
    if (remoto.grupos.some(x => x.name === nome && fridayA3Id_(x.id) !== id)) throw new Error('Já existe outro grupo com o nome ' + nome + '. Confira o quadro.');
    c.registro.grupos[status] = id; fridaySalvarRegistro_(c);
    if (g.name !== nome) {
      fridayA3Ferramenta_(c, 'rename_group', { group_id: id, name: nome });
      const confirmado = fridayA3Lista_(fridayA3Ferramenta_(c, 'list_groups', { board_id: remoto.quadroId }), 'groups').find(x => fridayA3Id_(x.id) === id);
      if (!confirmado || confirmado.name !== nome) throw new Error('O Friday ainda não confirmou o nome do grupo. Retome o envio.');
      Object.assign(g, confirmado);
    }
    fridayConfirmarPendente_(c, 'group', status);
  }
  else {
    id = fridayCriar_(c, 'group', status, 'create_group', { board_id: remoto.quadroId, name: nome, color: d.cor }, id => { c.registro.grupos[status] = id; });
    remoto.grupos.push({ id: id, name: nome, color: d.cor });
  }
  return id;
}
function fridaySincronizarAcao_(c, remoto, projeto, a) {
  const chave = 'FRIDAY_V2_ITEM_' + fridayA3Hash_(fridayAlvo_(c, c.workspaceId) + '|' + a.acao_id);
  const registro = fridayLerJson_(c.props, chave);
  const marcador = fridayMarcador_(c, a.acao_id);
  const candidatos = remoto.itens.filter(i => String(i.description || '').split('\n').includes(marcador) ||
    (i.columns || []).some(col => Number(col.column_id) === remoto.colunas.id && String(col.value || '') === a.acao_id));
  if (candidatos.length > 1) throw new Error('Há cartões duplicados para ' + a.acao_id + '. Confira o quadro.');
  const salvo = registro ? remoto.itens.find(i => fridayA3Id_(i.id) === registro.id) : null;
  if (registro && !salvo) throw new Error('O cartão vinculado de ' + a.acao_id + ' foi removido ou ficou inacessível. Confira antes de recriar.');
  if (salvo && candidatos.length && fridayA3Id_(candidatos[0].id) !== registro.id) throw new Error('Há vínculos conflitantes para ' + a.acao_id + '.');
  let item = salvo || candidatos[0], criado = false;
  const nome = fridayNomeAcao_(a), destino = fridayGrupo_(c, remoto, a.status);
  if (item) {
    fridayConfirmarPendente_(c, 'item', a.acao_id);
    if (item._grupoId !== destino) { fridayA3Ferramenta_(c, 'move_item', { item_id: fridayA3Id_(item.id), target_group_id: destino }); item._grupoId = destino; }
  } else {
    const descricao = fridayA3Descricao_(projeto, a) + '\n' + marcador;
    const id = fridayCriar_(c, 'item', a.acao_id, 'create_item', { group_id: destino, name: nome, description: descricao },
      id => c.props.setProperty(chave, JSON.stringify({ id: id, nomeCriado: nome })),
      i => String(i.description || '').split('\n').includes(marcador));
    item = { id: id, name: nome, description: descricao, columns: [], _grupoId: destino };
    remoto.itens.push(item); criado = true;
  }
  const valores = fridayA3Valores_(a); let campos = 0;
  FRIDAY_INTEGRACAO_.colunas.forEach(def => {
    const coluna = (item.columns || []).find(col => Number(col.column_id) === remoto.colunas[def.chave]);
    const atual = coluna ? String(coluna.value == null ? '' : coluna.value) : null;
    if (atual === valores[def.chave]) return;
    fridayA3Ferramenta_(c, 'update_cell_value', { item_id: fridayA3Id_(item.id), column_id: remoto.colunas[def.chave], value: valores[def.chave] }); campos++;
  });
  const status = (item.columns || []).find(col => Number(col.column_id) === remoto.colunas.status);
  const statusAtual = status ? String(status.value == null ? '' : status.value) : '';
  const statusEsperado = remoto.statusValores[a.status];
  if (!statusEsperado) throw new Error('O status da ação não foi confirmado no quadro. Retome o envio.');
  if (statusAtual !== statusEsperado) {
    fridayA3Ferramenta_(c, 'update_cell_value', { item_id: fridayA3Id_(item.id), column_id: remoto.colunas.status, value: statusEsperado }); campos++;
  }
  c.props.setProperty(chave, JSON.stringify({ id: fridayA3Id_(item.id), nomeCriado: registro && registro.nomeCriado || item.name,
    versaoA3: a.versao, sincronizadoEm: new Date().toISOString() }));
  return { criado: criado, campos: campos, nomeDiferente: item.name !== nome };
}
function fridayCriar_(c, tipo, referencia, ferramenta, argumentos, registrar, filtro) {
  if (c.registro.pendente) throw new Error('Há uma criação anterior sem confirmação. Confira o Friday e retome o envio para recuperar o vínculo.');
  if (Date.now() - c.iniciadoEm > FRIDAY_MCP_.tempoMaximoMs - 1000) throw new Error('A etapa atingiu seu tempo máximo. Retome o envio.');
  c.registro.pendente = { tipo: tipo, referencia: referencia, enviadoEm: new Date().toISOString() }; fridaySalvarRegistro_(c);
  const r = fridayA3Ferramenta_(c, ferramenta, argumentos);
  let id;
  try { id = fridayA3IdCriado_(r, tipo); }
  catch (_) {
    const leituras = {
      board: ['list_boards', { workspace_id: argumentos.workspace_id }, 'boards'],
      column: ['list_columns', { board_id: argumentos.board_id }, 'columns'],
      group: ['list_groups', { board_id: argumentos.board_id }, 'groups'],
      item: ['list_items', { group_id: argumentos.group_id }, 'items']
    };
    const l = leituras[tipo], lista = fridayA3Lista_(fridayA3Ferramenta_(c, l[0], l[1]), l[2]);
    const encontrados = lista.filter(x => x.name === argumentos.name && (!filtro || filtro(x)));
    if (encontrados.length !== 1) throw new Error('A criação ficou sem confirmação inequívoca. O vínculo pendente foi preservado; confira o Friday antes de reenviar.');
    id = fridayA3Id_(encontrados[0].id);
  }
  registrar(id); delete c.registro.pendente; fridaySalvarRegistro_(c); return id;
}
function fridayConfirmarPendente_(c, tipo, referencia) {
  const p = c.registro.pendente;
  if (p && p.tipo === tipo && p.referencia === referencia) delete c.registro.pendente;
  fridaySalvarRegistro_(c);
}
function fridaySalvarRegistro_(c) { c.props.setProperty(c.registroChave, JSON.stringify(c.registro)); }
function fridayLerJson_(props, chave) {
  const texto = props.getProperty(chave); if (!texto) return null;
  try { return JSON.parse(texto); } catch (_) { throw new Error('Um registro da integração está inválido. Solicite a conferência da gestão.'); }
}
function fridayJobAtual_(c) {
  const id = c.props.getProperty(c.jobAtualChave); return id ? fridayJob_(c, id) : null;
}
function fridayJob_(c, id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9-]{1,80}$/.test(id)) throw new Error('Envio inválido.');
  const j = fridayLerJson_(c.props, 'FRIDAY_V2_JOB_' + id);
  if (!j || j.email !== c.email || j.baseId !== c.baseId || j.projetoId !== c.projetoId) throw new Error('Este envio não pertence à sua conta e ao projeto atual.');
  return j;
}
function fridayIdsJob_(c, j) {
  let ids = [];
  for (let i = 0; i < j.partes; i++) {
    const parte = fridayLerJson_(c.props, 'FRIDAY_V2_IDS_' + j.id + '_' + i);
    if (!Array.isArray(parte)) throw new Error('A seleção persistida deste envio está incompleta.'); ids = ids.concat(parte);
  }
  if (ids.length !== j.total) throw new Error('A seleção deste envio precisa ser refeita.'); return ids;
}
function fridaySalvarJob_(c, j) { j.atualizadoEm = new Date().toISOString(); c.props.setProperty('FRIDAY_V2_JOB_' + j.id, JSON.stringify(j)); }
function fridayJobPublico_(j) {
  if (!j) return null;
  return { id: j.id, status: j.status, total: j.total, processadas: j.cursor, criados: j.criados,
    reutilizados: j.reutilizados, camposAtualizados: j.camposAtualizados, nomesDiferentes: j.nomesDiferentes,
    quadro: j.quadro, quadroId: j.quadroId || null, workspace: j.workspaceNome, erro: j.erro || '' };
}
function fridayReservar_(alvo) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('Há outra operação no A3. Aguarde um instante.');
  try {
    const props = PropertiesService.getScriptProperties(), chave = 'FRIDAY_V2_RESERVA_' + fridayA3Hash_(alvo);
    const anterior = fridayLerJson_(props, chave);
    if (anterior && anterior.venceEm > Date.now()) throw new Error('Este destino está recebendo outro envio. Aguarde e retome em instantes.');
    const r = { chave: chave, id: Utilities.getUuid(), venceEm: Date.now() + 480000 };
    props.setProperty(chave, JSON.stringify(r)); return r;
  } finally { lock.releaseLock(); }
}
function fridayLiberar_(r) {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties(), atual = fridayLerJson_(props, r.chave);
    if (atual && atual.id === r.id) props.deleteProperty(r.chave);
  } finally { lock.releaseLock(); }
}
function fridayA3Hash_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(texto), Utilities.Charset.UTF_8)
    .map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('').slice(0, 16);
}
function fridayErroSeguro_(e) {
  return String(e && e.message || 'Não foi possível concluir a integração.')
    .replace(/friday_live_[A-Za-z0-9_-]+/gi, '[CHAVE OCULTA]').replace(/api_token=[^\s&]+/gi, 'api_token=[OCULTO]').slice(0, 500);
}
function fridayResponder_(fn) {
  const entrouDemo = typeof demoEntrarExecucao_ === 'function';
  if (entrouDemo) demoEntrarExecucao_();
  invalidarCacheTabelas_();
  try {
    return { ok: true, data: fn() };
  }
  catch (e) { return { ok: false, error: { code: 'FRIDAY', message: fridayErroSeguro_(e) } }; }
  finally {
    invalidarCacheTabelas_();
    if (entrouDemo && typeof demoSairExecucao_ === 'function') demoSairExecucao_();
  }
}
