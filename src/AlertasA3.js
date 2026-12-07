/** Alertas A3 v1.0.1. Usa o histórico já gravado atomicamente pelo aplicativo.
 * Instalação explícita; nenhuma função deste arquivo instala ou envia ao carregar.
 */
const ALERTAS_A3_ = Object.freeze({
  versao: '1.0.1', propriedade: 'A3_ALERTAS_V1', fuso: 'America/Sao_Paulo',
  fila: 'AlertasA3Fila', controle: 'AlertasA3Controle', origem: 'Historico',
  loteHistorico: 150, loteEnvio: 20, leaseMs: 600000,
  url: 'https://script.google.com/a/macros/verticeooh.com.br/s/EXEMPLO_DEPLOYMENT_ID/exec',
  destinatarios: Object.freeze({
    fernanda: 'fernanda.castro@verticeooh.com.br',
    eduardo: 'eduardo.lima@verticeooh.com.br',
    patricia: 'patricia.nogueira@verticeooh.com.br'
  }),
  luan: Object.freeze(['A3-01','A3-02','A3-03']),
  victor: Object.freeze(['A3-04','A3-05']),
  colunasFila: Object.freeze(['evento_id','origem_linha','projeto_id','destinatario','tipo','estado','tentativas','criado_em','reservado_em','enviado_em','ultimo_erro','conteudo_json']),
  colunasControle: Object.freeze(['origem','ultima_linha','ultimo_evento']),
  tipos: Object.freeze(['ACAO_ADICIONADA','ACAO_ATUALIZADA','ACAO_REMOVIDA','ACAO_RESTAURADA','PROJETO_ATUALIZADO','BOX6_CELL','BOX6_ROW','BOX6_HEADER','BOX6_ADD_ROW','BOX6_PERIOD','BOX6_IMPORTACAO'])
});

function alertasA3Previa() {
  exigirTecnico_();
  const projetos = lerTabelas_(['Projetos']).Projetos;
  const mapa = alertasA3Mapa_(projetos);
  const cfg = alertasA3Config_();
  const resultado = { versao: ALERTAS_A3_.versao, ativo: !!(cfg && cfg.ativo), projetos: mapa,
    regra: 'Um destinatário por projeto; somente eventos posteriores à ativação inicial.',
    pendencias: cfg ? alertasA3ResumoFila_(cfg) : {},
    remetente: cfg ? cfg.proprietario : String(Session.getActiveUser().getEmail() || '') };
  console.log(JSON.stringify(resultado));
  return resultado;
}

/** Executar uma vez pelo editor, com a conta técnica, após autorizar o envio. */
function alertasA3Ativar() {
  exigirTecnico_();
  const quota = MailApp.getRemainingDailyQuota(); // Valida a autorização, sem enviar e-mail.
  const resultado = alertasA3Lock_(() => {
    const projetos = lerTabelas_(['Projetos']).Projetos;
    const mapa = alertasA3Mapa_(projetos);
    const base = configuracao_().id;
    let cfg = alertasA3Config_();
    if (cfg && cfg.base !== base) throw new Error('A base mudou. Revise a configuração dos alertas.');
    if (!cfg) {
      const history = alertasA3Ler_(base, ALERTAS_A3_.origem, COLUNAS_.Historico);
      const last = history.length ? history[history.length - 1] : null;
      const meta = Sheets.Spreadsheets.get(base, {fields:'sheets(properties)'});
      if (meta.sheets.some(s => [ALERTAS_A3_.fila, ALERTAS_A3_.controle].includes(s.properties.title))) {
        throw new Error('Existem abas de alertas sem configuração. Preserve-as e revise antes de reinstalar.');
      }
      const next = Math.max(0, ...meta.sheets.map(s => s.properties.sheetId)) + 1;
      cfg = {ativo:false, base:base, filaId:next, controleId:next+1,
        proprietario:String(Session.getActiveUser().getEmail() || '').toLowerCase(),
        inicio:new Date().toISOString(), versao:ALERTAS_A3_.versao};
      const cursor = last ? {origem:'Historico', ultima_linha:last._linha, ultimo_evento:last.evento_id} : {origem:'Historico',ultima_linha:1,ultimo_evento:''};
      const requests = [
        {addSheet:{properties:{sheetId:next,title:ALERTAS_A3_.fila,gridProperties:{rowCount:1000,columnCount:12,frozenRowCount:1}}}},
        {addSheet:{properties:{sheetId:next+1,title:ALERTAS_A3_.controle,gridProperties:{rowCount:1000,columnCount:3,frozenRowCount:1}}}},
        alertasA3Append_(next,ALERTAS_A3_.colunasFila,alertasA3Cabecalho_(ALERTAS_A3_.colunasFila)),
        alertasA3Append_(next+1,ALERTAS_A3_.colunasControle,alertasA3Cabecalho_(ALERTAS_A3_.colunasControle)),
        alertasA3Append_(next+1,ALERTAS_A3_.colunasControle,cursor)
      ];
      // Não se notificam registros históricos anteriores ao início.
      Sheets.Spreadsheets.batchUpdate({requests:requests},base);
      PropertiesService.getScriptProperties().setProperty(ALERTAS_A3_.propriedade,JSON.stringify(cfg));
    } else {
      alertasA3Ler_(base, ALERTAS_A3_.fila, ALERTAS_A3_.colunasFila);
      alertasA3Cursor_(cfg);
    }
    const handlers = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'alertasA3Processar');
    let trigger = handlers.find(t => t.getUniqueId() === cfg.triggerId);
    if (!trigger && handlers.length) throw new Error('Há outro gatilho de alertas nesta conta. Revise antes de ativar.');
    if (!trigger) trigger = ScriptApp.newTrigger('alertasA3Processar').timeBased().everyMinutes(1).create();
    cfg.triggerId = trigger.getUniqueId(); cfg.ativo = true;
    PropertiesService.getScriptProperties().setProperty(ALERTAS_A3_.propriedade,JSON.stringify(cfg));
    let vencimento = null;
    try { vencimento = alertasVencimentoGarantirEstruturaETrigger_(base); } catch (_) {}
    return {ativo:true, intervalo:'1 minuto', remetente:cfg.proprietario, inicio:cfg.inicio, projetos:mapa, cotaDisponivel:quota, alertasVencimento:vencimento};
  });
  console.log(JSON.stringify(resultado)); return resultado;
}

function alertasA3Desativar() {
  exigirTecnico_();
  return alertasA3Lock_(() => {
    const cfg=alertasA3Config_(); if(!cfg)return {ativo:false};
    cfg.ativo=false;PropertiesService.getScriptProperties().setProperty(ALERTAS_A3_.propriedade,JSON.stringify(cfg));
    ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='alertasA3Processar'&&t.getUniqueId()===cfg.triggerId).forEach(t=>ScriptApp.deleteTrigger(t));
    ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='alertasVencimentoA3ProcessarDiario').forEach(t=>ScriptApp.deleteTrigger(t));
    return {ativo:false,preservado:'Histórico, fila e ponto de leitura mantidos. Reativar não descarta pendências.'};
  });
}

/** O gatilho não depende de uma identidade interativa. Chamadas manuais exigem a conta técnica. */
function alertasA3Processar(e) {
  try{if(typeof garantirAcessosAdicionaisPlanilha_==='function')garantirAcessosAdicionaisPlanilha_(false);}catch(_){}
  const cfg=alertasA3Config_();
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  let cicloVencimento=null,erroVencimento=null;
  if(govAlertas&&!govAlertas.mudancasAtivo&&!(e&&e.manualGestao)){
    if(cfg&&cfg.base===configuracao_().id&&String(Session.getEffectiveUser().getEmail()||'').toLowerCase()===cfg.proprietario&&govAlertas.vencimentoAtivo){
      try{cicloVencimento=alertasVencimentoA3CicloAutomatico_(cfg);}catch(err){erroVencimento=err;}
    }
    return {ativo:false,motivo:'E-mails de alteração desativados; acompanhamento via Pulso Semanal na plataforma.',vencimento:cicloVencimento,erroVencimento:erroVencimento?erroVencimento.message:null};
  }
  if(!cfg||(!cfg.ativo&&!(e&&e.manualGestao)))return {ativo:false};
  if(!(e&&e.manualGestao)&&(!e||String(e.triggerUid||'')!==String(cfg.triggerId||'')))exigirTecnico_();
  if(String(Session.getEffectiveUser().getEmail()||'').toLowerCase()!==cfg.proprietario)throw new Error('Conta executora dos alertas divergente.');
  if(configuracao_().id!==cfg.base)throw new Error('Base dos alertas divergente.');
  if(!govAlertas||govAlertas.vencimentoAtivo){try{cicloVencimento=alertasVencimentoA3CicloAutomatico_(cfg);}catch(err){erroVencimento=err;}}
  const limite=Date.now()+180000;
  const stage=alertasA3Lock_(()=>alertasA3Coletar_(cfg));
  let enviados=0;
  for(let i=0;i<ALERTAS_A3_.loteEnvio&&Date.now()<limite;i++){
    if(MailApp.getRemainingDailyQuota()<1)break;
    const item=alertasA3Lock_(()=>alertasA3Reservar_(cfg));if(!item)break;
    let mensagem;
    try{mensagem=alertasA3Mensagem_(JSON.parse(item.conteudo_json),item.destinatario);}
    catch(_){alertasA3Lock_(()=>alertasA3Concluir_(cfg,item,'ERRO_DADOS','Conteúdo do alerta inválido.'));continue;}
    try{
      // Fora do lock: o envio não bloqueia salvamentos de ações e medições.
      MailApp.sendEmail(mensagem);
    }catch(_){
      // MailApp não fornece chave de idempotência/recibo. Não repetir uma entrega incerta automaticamente.
      alertasA3Lock_(()=>alertasA3Concluir_(cfg,item,'INCERTO','O serviço não confirmou o envio. Conferir antes de reenviar.'));continue;
    }
    // Se esta gravação falhar após o envio, a reserva vencida vai para INCERTO, sem duplicação automática.
    alertasA3Lock_(()=>alertasA3Concluir_(cfg,item,'ENVIADO',''));enviados++;
  }
  if(erroVencimento)throw new Error('Alertas de alterações processados; vencimento falhou: '+erroVencimento.message);
  return {coletados:stage.coletados,enviados:enviados,vencimento:cicloVencimento};
}

/** Reenvio somente depois de conferir a entrega anterior; exige ID e confirmação literal. */
function alertasA3ReenviarIncerto(eventoId,confirmacao) {
  exigirTecnico_();if(confirmacao!=='REENVIAR')throw new Error('Confirme com REENVIAR após conferir a entrega anterior.');
  const cfg=alertasA3Config_();if(!cfg)throw new Error('Alertas ainda não preparados.');
  return alertasA3Lock_(()=>{
    const item=alertasA3Ler_(cfg.base,ALERTAS_A3_.fila,ALERTAS_A3_.colunasFila).find(r=>r.evento_id===eventoId);
    if(!item||item.estado!=='INCERTO')throw new Error('Evento incerto não encontrado.');
    alertasA3AtualizarFila_(cfg,Object.assign({},item,{estado:'PENDENTE',reservado_em:'',ultimo_erro:'Reenvio solicitado pela conta técnica.'}));
    return {eventoId:eventoId,estado:'PENDENTE'};
  });
}

function alertasA3Config_(){const raw=PropertiesService.getScriptProperties().getProperty(ALERTAS_A3_.propriedade);return raw?JSON.parse(raw):null;}
function alertasA3Lock_(fn){const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Alertas ocupados; nova tentativa no próximo ciclo.');try{return fn();}finally{lock.releaseLock();}}
function alertasA3Cabecalho_(cols){return Object.fromEntries(cols.map(c=>[c,c]));}
function alertasA3Append_(id,cols,r){return {appendCells:{sheetId:id,rows:[linha_(cols,r)],fields:'userEnteredValue'}};}
function alertasA3Update_(id,row,cols,r){return {updateCells:{start:{sheetId:id,rowIndex:row-1,columnIndex:0},rows:[linha_(cols,r)],fields:'userEnteredValue'}};}
function alertasA3Ler_(base,nome,cols){
  const rows=(Sheets.Spreadsheets.Values.batchGet(base,{ranges:["'"+nome+"'!A:L"],valueRenderOption:'UNFORMATTED_VALUE'}).valueRanges[0]||{}).values||[];
  if(!rows[0]||rows[0].length!==cols.length||cols.some((c,i)=>rows[0][i]!==c))throw new Error('Estrutura de alertas/histórico incompatível: '+nome);
  return rows.slice(1).map((r,i)=>Object.assign({_linha:i+2},Object.fromEntries(cols.map((c,j)=>[c,r[j]==null?'':r[j]])))).filter(r=>cols.some(c=>r[c]!==''));
}
function alertasA3Cursor_(cfg){const rows=alertasA3Ler_(cfg.base,ALERTAS_A3_.controle,ALERTAS_A3_.colunasControle);if(rows.length!==1||rows[0].origem!=='Historico'||!Number.isInteger(Number(rows[0].ultima_linha))||Number(rows[0].ultima_linha)<1)throw new Error('Ponto de leitura dos alertas inválido.');return rows[0];}
function alertasA3Normalizar_(s,id){
  let titulo=String(s||'');
  const prefixo=/^A3\s*[-–—]?\s*(\d+)\s*[-–—:]\s*/i.exec(titulo);
  const numero=id==='CAPEX-001'?12:Number(String(id||'').replace(/^A3-/i,''));
  // Remove apenas a identificação visual que corresponde ao ID interno validado.
  if(prefixo&&Number(prefixo[1])===numero)titulo=titulo.slice(prefixo[0].length);
  return titulo.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\bapqp\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
function alertasA3Responsavel_(id){return ALERTAS_A3_.luan.includes(id)?'fernanda':ALERTAS_A3_.victor.includes(id)?'eduardo':'patricia';}
function alertasA3DestinatarioProjeto_(id,govAlertasOpt){
  if(typeof govResolverGestorProjeto_==='function')return govResolverGestorProjeto_(id,govAlertasOpt);
  const k=alertasA3Responsavel_(id);
  return {email:ALERTAS_A3_.destinatarios[k],nome:{fernanda:'Fernanda Castro',eduardo:'Eduardo Lima',patricia:'Patrícia Nogueira'}[k],mudancasAtivo:true,vencimentoAtivo:true};
}
function alertasA3Mapa_(projetos){
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const vistos=new Set();projetos.forEach(p=>{if(!p.projeto_id||vistos.has(p.projeto_id))throw new Error('Projeto sem ID ou duplicado.');vistos.add(p.projeto_id);});
  Object.keys(ALERTAS_A3_TITULOS_).forEach(id=>{const p=projetos.find(x=>x.projeto_id===id);if(!p||alertasA3Normalizar_(p.nome,id)!==alertasA3Normalizar_(ALERTAS_A3_TITULOS_[id],id))throw new Error('Confira a associação do projeto '+id+' antes de ativar os alertas.');});
  return projetos.map(p=>({id:p.projeto_id,codigo:alertasA3Codigo_(p.projeto_id),nome:p.nome,destinatario:alertasA3DestinatarioProjeto_(p.projeto_id,govAlertas).email}));
}

function alertasA3Coletar_(cfg){
  const current=alertasA3Config_();if(!current||!current.ativo)return {coletados:0};
  const cursor=alertasA3Cursor_(cfg),last=Number(cursor.ultima_linha);
  const rows=(Sheets.Spreadsheets.Values.batchGet(cfg.base,{ranges:["'Historico'!A1:J1","'Historico'!A"+last+':J'+(last+ALERTAS_A3_.loteHistorico)],valueRenderOption:'UNFORMATTED_VALUE'}).valueRanges||[]);
  const header=(rows[0]||{}).values||[],chunk=(rows[1]||{}).values||[];
  if(!header[0]||COLUNAS_.Historico.some((c,i)=>header[0][i]!==c))throw new Error('Cabeçalho do histórico alterado.');
  if(!chunk[0]||(last===1?chunk[0][0]!=='evento_id':String(chunk[0][0])!==String(cursor.ultimo_evento)))throw new Error('O histórico foi removido ou reordenado. Revisão técnica necessária; leitura interrompida.');
  if(chunk.length<2)return {coletados:0};
  const projetos=lerTabelas_(['Projetos']).Projetos;alertasA3Mapa_(projetos);
  const fila=alertasA3Ler_(cfg.base,ALERTAS_A3_.fila,ALERTAS_A3_.colunasFila),ids=new Set(fila.map(r=>String(r.evento_id)));
  let box=[];if(PropertiesService.getScriptProperties().getProperty('B6_SCHEMA_VERSION')==='1')box=b6Ler_(['Box6Historico']).Box6Historico;
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const tiposAtivos=govAlertas?govAlertas.tiposEventosAtivos:ALERTAS_A3_.tipos;
  const requests=[];let total=0,newLast=last,anchor=cursor.ultimo_evento;
  chunk.slice(1).forEach((raw,i)=>{
    const event=Object.fromEntries(COLUNAS_.Historico.map((c,j)=>[c,raw[j]==null?'':raw[j]]));
    newLast=last+i+1;anchor=String(event.evento_id||'');
    if(!anchor)throw new Error('Evento sem identificação no histórico.');
    if(ids.has(anchor))return;ids.add(anchor);
    if(!tiposAtivos.includes(event.tipo))return;
    if(String(event.projeto_id||'').trim().toUpperCase()==='TREINO-01'||(typeof ehProjetoTreino_==='function'&&ehProjetoTreino_(event.projeto_id)))return;
    const projeto=projetos.find(p=>p.projeto_id===event.projeto_id);let payload,erro='';
    const gestorDest=projeto?alertasA3DestinatarioProjeto_(projeto.projeto_id,govAlertas):null;
    if(gestorDest&&gestorDest.mudancasAtivo===false)return;
    try{if(!projeto)throw new Error('Projeto ausente.');payload=alertasA3Conteudo_(event,projeto,box);}
    catch(_){erro='Registro de histórico ou associação de projeto inválido.';}
    if(!erro&&!payload)return; // Apenas versão/horário, sem alteração de conteúdo.
    const item={evento_id:anchor,origem_linha:newLast,projeto_id:event.projeto_id,destinatario:gestorDest?gestorDest.email:'',tipo:event.tipo,
      estado:erro?'ERRO_DADOS':'PENDENTE',tentativas:0,criado_em:new Date().toISOString(),reservado_em:'',enviado_em:'',ultimo_erro:erro,conteudo_json:payload?JSON.stringify(payload):''};
    requests.push(alertasA3Append_(cfg.filaId,ALERTAS_A3_.colunasFila,item));total++;
  });
  requests.push(alertasA3Update_(cfg.controleId,cursor._linha,ALERTAS_A3_.colunasControle,{origem:'Historico',ultima_linha:newLast,ultimo_evento:anchor}));
  // A fila e o cursor são confirmados em uma única transação Sheets. Resposta perdida é recuperável por releitura.
  Sheets.Spreadsheets.batchUpdate({requests:requests},cfg.base);return {coletados:total};
}

function alertasA3Reservar_(cfg){
  if(!alertasA3Config_().ativo)return null;
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const autorizados=govAlertas?govAlertas.destinatariosAutorizados:Object.values(ALERTAS_A3_.destinatarios);
  const fila=alertasA3Ler_(cfg.base,ALERTAS_A3_.fila,ALERTAS_A3_.colunasFila),now=Date.now();
  const expired=fila.filter(r=>r.estado==='EM_ENVIO'&&(!Number.isFinite(Date.parse(r.reservado_em))||now-Date.parse(r.reservado_em)>ALERTAS_A3_.leaseMs));
  if(expired.length)Sheets.Spreadsheets.batchUpdate({requests:expired.map(r=>alertasA3Update_(cfg.filaId,r._linha,ALERTAS_A3_.colunasFila,Object.assign({},r,{estado:'INCERTO',ultimo_erro:'Execução interrompida durante o envio. Conferir a entrega antes de reenviar.'})))},cfg.base);
  const item=fila.find(r=>r.estado==='PENDENTE');if(!item)return null;
  if(!autorizados.includes(String(item.destinatario||'').toLowerCase())){alertasA3AtualizarFila_(cfg,Object.assign({},item,{estado:'ERRO_DADOS',ultimo_erro:'Destinatário fora da lista autorizada.'}));return null;}
  const next=Object.assign({},item,{estado:'EM_ENVIO',tentativas:Number(item.tentativas||0)+1,reservado_em:new Date().toISOString()});
  alertasA3AtualizarFila_(cfg,next);return next;
}
function alertasA3AtualizarFila_(cfg,r){Sheets.Spreadsheets.batchUpdate({requests:[alertasA3Update_(cfg.filaId,r._linha,ALERTAS_A3_.colunasFila,r)]},cfg.base);}
function alertasA3Concluir_(cfg,item,estado,erro){
  const actual=alertasA3Ler_(cfg.base,ALERTAS_A3_.fila,ALERTAS_A3_.colunasFila).find(r=>r.evento_id===item.evento_id);
  if(!actual||actual.estado!=='EM_ENVIO'||actual.reservado_em!==item.reservado_em)throw new Error('Reserva de envio alterada; revisão necessária.');
  alertasA3AtualizarFila_(cfg,Object.assign({},actual,{estado:estado,enviado_em:estado==='ENVIADO'?new Date().toISOString():'',ultimo_erro:erro}));
}
function alertasA3ResumoFila_(cfg){const out={};alertasA3Ler_(cfg.base,ALERTAS_A3_.fila,ALERTAS_A3_.colunasFila).forEach(r=>{out[r.estado]=(out[r.estado]||0)+1;});return out;}

function alertasA3Json_(raw){const v=JSON.parse(raw||'{}');if(v===null||!['object','string','number','boolean'].includes(typeof v))throw new Error('Histórico inválido.');return v;}
function alertasA3Texto_(v,max){let s=v==null||v===''?'Não informado':typeof v==='object'?JSON.stringify(v):String(v);s=s.replace(/friday_live_[A-Za-z0-9_-]+/gi,'[chave ocultada]').replace(/(api_token=)[^\s&"<>]+/gi,'$1[ocultado]');return s.length>(max||2500)?s.slice(0,max||2500)+'… [conteúdo abreviado; consulte a plataforma]':s;}
function alertasA3Conteudo_(e,p,box){
  const before=alertasA3Json_(e.valores_antes),after=alertasA3Json_(e.valores_depois),medicao=e.tipo.startsWith('BOX6_');
  const campos={titulo:'Título',descricao:'Detalhamento',responsaveis_texto:'Responsáveis',status:'Status',percentual:'Avanço (%)',prazo_atual_valor:'Prazo',precisao_prazo_atual:'Precisão do prazo',evidencia_url:'Evidência',ativo:'Ativa no plano',situacao_ciclo:'Situação do projeto',value:'Resultado medido',color:'Avaliação',nature:'Natureza',note:'Observação',name:'Indicador',goal:'Meta',base:'Linha de base',date:'Data inicial',start:'Início da medição',end:'Fim da medição',linkedAction:'Ação vinculada',indicadores:'Quantidade de indicadores'};
  const diff=[];Object.keys(campos).forEach(k=>{
    const a=before&&typeof before==='object'?before[k]:undefined,b=after&&typeof after==='object'?after[k]:undefined;
    if(JSON.stringify(a)!==JSON.stringify(b))diff.push({campo:campos[k],antes:alertasA3Texto_(a,1500),depois:alertasA3Texto_(b,1500)});
  });
  if(!diff.length&&!['ACAO_REMOVIDA','ACAO_RESTAURADA'].includes(e.tipo))return null;
  const matches=box.filter(r=>r.projeto_id===e.projeto_id&&r.tipo===e.tipo.replace(/^BOX6_/,'')&&r.autor_email===e.autor_email&&r.data_hora===e.data_hora&&r.antes_json===e.valores_antes&&r.depois_json===e.valores_depois);
  const alvo=medicao?((after&&after.alvo)||(matches.length===1?matches[0].alvo:'Box 6 — '+alertasA3Operacao_(e.tipo))):alertasA3Texto_((after&&after.titulo)||(before&&before.titulo)||e.acao_id||'Situação do projeto',1500);
  const payload={id:String(e.evento_id),projetoId:p.projeto_id,projetoNome:alertasA3Texto_(p.nome,1600),tipo:e.tipo,medicao:medicao,alvo:alertasA3Texto_(alvo,1800),autor:alertasA3Texto_(e.autor_nome,160),email:alertasA3Texto_(e.autor_email,160),data:String(e.data_hora),comentario:alertasA3Texto_(e.comentario,2000),mudancas:diff};
  if(!Number.isFinite(Date.parse(payload.data))||JSON.stringify(payload).length>43000)throw new Error('Conteúdo do evento inválido.');return payload;
}
function alertasA3Operacao_(tipo){return ({ACAO_ADICIONADA:'Ação adicionada',ACAO_ATUALIZADA:'Ação atualizada',ACAO_REMOVIDA:'Ação removida',ACAO_RESTAURADA:'Ação restaurada',PRAZO_SOLICITADO:'Alteração de prazo solicitada',PRAZO_APROVADO:'Novo prazo aprovado',PRAZO_REJEITADO:'Alteração de prazo recusada',PRAZO_CANCELADO:'Solicitação de prazo cancelada',PROJETO_ATUALIZADO:'Situação do projeto atualizada',BOX6_CELL:'Medição atualizada',BOX6_ROW:'Indicador atualizado',BOX6_HEADER:'Dados do Box 6 atualizados',BOX6_ADD_ROW:'Indicador adicionado',BOX6_PERIOD:'Período de medição atualizado',BOX6_IMPORTACAO:'Quadro de medições incluído'})[tipo]||'Atualização';}
function alertasA3Codigo_(id){
  if(String(id||'')==='CAPEX-001')return 'A3 - 12';
  const m=/^A3\s*[-–—]?\s*(\d+)$/i.exec(String(id||'').trim());
  return m?'A3 - '+String(Number(m[1])).padStart(2,'0'):String(id||'');
}
function alertasA3Rotulo_(id,nome){
  const codigo=alertasA3Codigo_(id);
  const limpo=String(nome||'').replace(/^A3\s*[-–—]?\s*\d+\s*[-–—:]\s*/i,'').trim();
  return {codigo:codigo,titulo:limpo||codigo,completo:limpo?(codigo+' — '+limpo):codigo};
}
function alertasA3Escape_(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function alertasA3Mensagem_(p,to){
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const autorizados=govAlertas?govAlertas.destinatariosAutorizados:Object.values(ALERTAS_A3_.destinatarios);
  const destInfo=alertasA3DestinatarioProjeto_(p.projetoId,govAlertas);
  const toNorm=String(to||'').toLowerCase();
  if(!autorizados.includes(toNorm)||!Array.isArray(p.mudancas)||!p.id)throw new Error('Alerta sem destinatário/conteúdo válido.');
  const quando=Utilities.formatDate(new Date(p.data),ALERTAS_A3_.fuso,'dd/MM/yyyy HH:mm:ss')+' (Brasília)',op=alertasA3Operacao_(p.tipo);
  const nome=toNorm===destInfo.email&&destInfo.nome?String(destInfo.nome).split(/\s+/)[0]:(toNorm===ALERTAS_A3_.destinatarios.luan?'Luan':toNorm===ALERTAS_A3_.destinatarios.victor?'Victor':'Juan');
  const rotulo=alertasA3Rotulo_(p.projetoId,p.projetoNome);
  const subject=('[A3] '+rotulo.codigo+' — '+op).replace(/[\r\n]/g,' ').slice(0,220);
  const body=['Olá, '+nome+'.','',op+' em um projeto sob seu acompanhamento.','Projeto: '+rotulo.completo,'Registro: '+p.alvo,'Alterado por: '+p.autor+' ('+p.email+')','Data e hora: '+quando,'',...p.mudancas.map(d=>d.campo+': '+d.antes+' → '+d.depois),'','Comentário: '+p.comentario,'','Abrir a plataforma: '+ALERTAS_A3_.url,'Selecione o projeto '+rotulo.codigo+' no portfólio.','Referência do alerta: '+p.id,'Notificação automática da Plataforma A3.'].join('\n');
  const esc=alertasA3Escape_,trs=p.mudancas.map(d=>'<tr><td style="padding:12px;border-bottom:1px solid #e2e5ea;font-weight:600">'+esc(d.campo)+'</td><td style="padding:12px;border-bottom:1px solid #e2e5ea">'+esc(d.antes)+'</td><td style="padding:12px;border-bottom:1px solid #e2e5ea">'+esc(d.depois)+'</td></tr>').join('');
  const html='<div style="background:#f3f4f6;padding:24px;font-family:Arial,sans-serif;color:#222"><div style="max-width:720px;margin:auto;background:white;border:1px solid #e2e5ea;border-radius:16px;overflow:hidden"><div style="padding:28px;background:#181b20;color:white;border-top:5px solid #fa4b00"><div style="color:#ff8b54;font-size:11px;letter-spacing:2px">verticeooh · PLATAFORMA A3</div><h1 style="font-size:24px;margin:14px 0 0">'+esc(op)+'</h1></div><div style="padding:28px"><p>Olá, '+nome+'.</p><p><b>'+esc(rotulo.codigo)+'</b> — '+esc(rotulo.titulo)+'</p><p><b>Registro:</b> '+esc(p.alvo)+'<br><b>Alterado por:</b> '+esc(p.autor)+' ('+esc(p.email)+')<br><b>Quando:</b> '+esc(quando)+'</p><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#fff0e8;text-align:left"><th style="padding:12px">Campo</th><th style="padding:12px">Antes</th><th style="padding:12px">Depois</th></tr></thead><tbody>'+trs+'</tbody></table><p style="padding:14px;background:#f6f7f9;border-left:3px solid #fa4b00"><b>Comentário:</b><br>'+esc(p.comentario)+'</p><p style="margin:26px 0"><a href="'+esc(ALERTAS_A3_.url)+'" style="display:inline-block;padding:13px 20px;background:#fa4b00;color:white;text-decoration:none;border-radius:9px;font-weight:bold">Abrir a plataforma A3 →</a></p><p style="font-size:12px;color:#666">Selecione o projeto '+esc(rotulo.codigo)+' no portfólio.</p><p style="font-size:11px;color:#777">Notificação automática · Referência '+esc(p.id)+'</p></div></div></div>';
  return {to:to,subject:subject,body:body,htmlBody:html,name:'Vértice OOH · Plataforma A3'};
}

// Cadastro de referência conferido por ID e título; códigos visuais A3/LSS podem diferir.
const ALERTAS_A3_TITULOS_ = Object.freeze({
  "A3-01": "Automação de Triagem e Despacho de Chamados em Campo",
  "A3-02": "Eficiência Energética e Telemetria Preditiva de Painéis Digitais",
  "A3-03": "Padronização do Fluxo de Suprimentos e Giro de Estoque Técnico",
  "A3-04": "Redução de Retrabalho em Instalações e Checklist Digital de Qualidade",
  "A3-05": "Roteirização Inteligente de Manutenção Preventiva em Regionais",
  "A3-06": "Redução do Lead Time de Licenciamento e Implantação de Novos Pontos",
  "A3-07": "Digitalização do Onboarding Técnico e Auditoria de SLA de Parceiros"
});

// ============================================================================
// ALERTAS DIÁRIOS DE VENCIMENTO DE AÇÕES (LÍDERES DE PROJETO + TESTE GESTORES)
// Marcos: 30d (1 mês), 21d (3 semanas), 14d (2 semanas), 7d (1 semana), 5d, 3d, 1d
// ============================================================================

const MARCOS_VENCIMENTO_A3_ = Object.freeze([
  Object.freeze({
    codigo: 'M30D',
    dias: 30,
    rotulo: '1 mês',
    badge: 'AVISO PREVENTIVO · FALTA 1 MÊS (30 DIAS)',
    cor: '#2563eb',
    bg: '#eff6ff',
    intro: 'As ações abaixo do seu projeto A3 entraram na janela preventiva de 1 mês (30 dias) para o vencimento.',
    orientacao: 'Revise o planejamento com os responsáveis e antecipe eventuais dependências ou recursos necessários.'
  }),
  Object.freeze({
    codigo: 'M21D',
    dias: 21,
    rotulo: '3 semanas',
    badge: 'ACOMPANHAMENTO · FALTAM 3 SEMANAS (21 DIAS)',
    cor: '#0284c7',
    bg: '#f0f9ff',
    intro: 'Restam 3 semanas (21 dias) para o prazo previsto das ações abaixo no seu projeto A3.',
    orientacao: 'Confirme se as entregas intermediárias estão em andamento conforme o cronograma e atualize o avanço.'
  }),
  Object.freeze({
    codigo: 'M14D',
    dias: 14,
    rotulo: '2 semanas',
    badge: 'ATENÇÃO · FALTAM 2 SEMANAS (14 DIAS)',
    cor: '#d97706',
    bg: '#fffbeb',
    intro: 'As ações abaixo estão a 2 semanas (14 dias) do prazo final de conclusão.',
    orientacao: 'Acompanhe de perto possíveis gargalos operacionais e mantenha o percentual de avanço atualizado na plataforma.'
  }),
  Object.freeze({
    codigo: 'M07D',
    dias: 7,
    rotulo: '1 semana',
    badge: 'PRIORIDADE · FALTA 1 SEMANA (7 DIAS)',
    cor: '#ea580c',
    bg: '#fff7ed',
    intro: 'Falta 1 semana (7 dias) para o vencimento das ações listadas abaixo em seu projeto A3.',
    orientacao: 'Priorize a execução nesta semana com sua equipe e registre qualquer bloqueio ou observação na Plataforma A3.'
  }),
  Object.freeze({
    codigo: 'M05D',
    dias: 5,
    rotulo: '5 dias',
    badge: 'URGENTE · FALTAM 5 DIAS',
    cor: '#fa4b00',
    bg: '#fff0e8',
    intro: 'Atenção: faltam apenas 5 dias para o vencimento das ações abaixo no seu projeto A3.',
    orientacao: 'Alinhe com os responsáveis a validação da entrega final e atualize o status e progresso na plataforma.'
  }),
  Object.freeze({
    codigo: 'M03D',
    dias: 3,
    rotulo: '3 dias',
    badge: 'CRÍTICO · FALTAM 3 DIAS',
    cor: '#dc2626',
    bg: '#fef2f2',
    intro: 'Alerta crítico de prazo: restam apenas 3 dias para o vencimento das ações abaixo.',
    orientacao: 'Verifique a conclusão imediata das entregas para evitar que a ação entre em atraso no portfólio A3.'
  }),
  Object.freeze({
    codigo: 'M01D',
    dias: 1,
    rotulo: '1 dia (vence amanhã)',
    badge: 'PRAZO FINAL · FALTA 1 DIA (VENCE AMANHÃ)',
    cor: '#991b1b',
    bg: '#fef2f2',
    intro: 'Aviso final de vencimento: as ações listadas abaixo vencem amanhã (1 dia restante).',
    orientacao: 'Conclua a entrega e atualize o status para "Concluído" na Plataforma A3 até amanhã para manter seu projeto em dia.'
  })
]);

const ALERTAS_VENCIMENTO_A3_ = Object.freeze({
  abaLog: 'AlertasVencimentoLog',
  colunasLog: Object.freeze([
    'chave_unica',
    'data_disparo',
    'marco_codigo',
    'dias_restantes',
    'projeto_id',
    'projeto_codigo',
    'lider_nome',
    'lider_email',
    'qtd_acoes',
    'acoes_ids',
    'assunto',
    'modo',
    'criado_em'
  ]),
  fnTriggerDiario: 'alertasVencimentoA3ProcessarDiario',
  horaTrigger: 8,
  propUltimaExecucaoDiaria: 'A3_ALERTAS_VENCIMENTO_ULTIMA_DATA',
  propTesteGestoresEnviado: 'A3_ALERTAS_VENCIMENTO_TESTE_GESTORES_V1',
  gestores: Object.freeze([
    Object.freeze({ nome: 'Fernanda Castro', email: 'fernanda.castro@verticeooh.com.br' }),
    Object.freeze({ nome: 'Eduardo Lima', email: 'eduardo.lima@verticeooh.com.br' }),
    Object.freeze({ nome: 'Patrícia Nogueira', email: 'patricia.nogueira@verticeooh.com.br' })
  ])
});

function alertasVencimentoBaseId_(baseOpt) {
  if (baseOpt && typeof baseOpt === 'string') return baseOpt;
  if (baseOpt && typeof baseOpt === 'object' && baseOpt.base) return String(baseOpt.base);
  if (baseOpt && typeof baseOpt === 'object' && baseOpt.baseId) return String(baseOpt.baseId);
  const cfg = alertasA3Config_();
  if (cfg && cfg.base) return String(cfg.base);
  return String(configuracao_().id);
}

function alertasVencimentoGarantirEstruturaETrigger_(baseOpt) {
  const baseId=alertasVencimentoBaseId_(baseOpt),cols=ALERTAS_VENCIMENTO_A3_.colunasLog;
  const meta=Sheets.Spreadsheets.get(baseId,{fields:'sheets(properties)'}).sheets||[];
  let item=meta.find(s=>s.properties.title===ALERTAS_VENCIMENTO_A3_.abaLog);
  if(!item){const id=Math.max(0,...meta.map(s=>s.properties.sheetId))+1;Sheets.Spreadsheets.batchUpdate({requests:[{addSheet:{properties:{sheetId:id,title:ALERTAS_VENCIMENTO_A3_.abaLog,hidden:true,gridProperties:{rowCount:2000,columnCount:cols.length,frozenRowCount:1}}}},alertasA3Append_(id,cols,alertasA3Cabecalho_(cols))]},baseId);item={properties:{sheetId:id}};}
  av2Ler_(baseId,ALERTAS_VENCIMENTO_A3_.abaLog,cols);
  const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===ALERTAS_VENCIMENTO_A3_.fnTriggerDiario);
  if(!triggers.length)ScriptApp.newTrigger(ALERTAS_VENCIMENTO_A3_.fnTriggerDiario).timeBased().everyDays(1).atHour(8).inTimezone(ALERTAS_A3_.fuso).create();
  if(triggers.length>1)throw new Error('Há gatilhos diários duplicados; revisão técnica necessária.');
  return {baseId,sheetId:item.properties.sheetId};
}

function alertasVencimentoLerChavesLog_(baseId){
  if(!baseId)throw new Error('Base do log não informada.');
  return new Set(av2Ler_(baseId,ALERTAS_VENCIMENTO_A3_.abaLog,ALERTAS_VENCIMENTO_A3_.colunasLog).filter(r=>r.modo==='PRODUCAO_LIDER').map(r=>r.chave_unica));
}

function alertasVencimentoRegistrarLog_(logMeta,registros){
  if(!logMeta||!logMeta.baseId||logMeta.sheetId==null)throw new Error('Log indisponível.');
  if(registros.length)Sheets.Spreadsheets.batchUpdate({requests:registros.map(r=>alertasA3Append_(logMeta.sheetId,ALERTAS_VENCIMENTO_A3_.colunasLog,r))},logMeta.baseId);
}

function alertasVencimentoNormalizarTexto_(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function alertasVencimentoEmailValido_(email) {
  const limpo = String(email || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) ? limpo : '';
}

function alertasVencimentoHojeData_() {
  const hojeStr = Utilities.formatDate(new Date(), ALERTAS_A3_.fuso, 'yyyy-MM-dd');
  const p = hojeStr.split('-').map(Number);
  return {
    iso: hojeStr,
    br: p[2].toString().padStart(2, '0') + '/' + p[1].toString().padStart(2, '0') + '/' + p[0],
    utcMs: Date.UTC(p[0], p[1] - 1, p[2])
  };
}

function alertasVencimentoParsePrazo_(valor,precisaoOpt){
  if(precisaoOpt==='TEXTO'||valor==null||String(valor).trim()==='')return null;
  let texto=String(valor).trim();
  if(Object.prototype.toString.call(valor)==='[object Date]'){if(isNaN(valor.getTime()))throw new Error('Data inválida.');texto=Utilities.formatDate(valor,ALERTAS_A3_.fuso,'yyyy-MM-dd');}
  let m,y,mo,d;
  if(precisaoOpt==='MES'){
    m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(texto);if(!m)throw new Error('Prazo mensal deve usar AAAA-MM.');
    y=+m[1];mo=+m[2];d=new Date(Date.UTC(y,mo,0)).getUTCDate();
  }else{
    m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
    if(m){y=+m[1];mo=+m[2];d=+m[3];}else{m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);if(!m)throw new Error('Prazo diário deve usar AAAA-MM-DD ou DD/MM/AAAA.');y=+m[3];mo=+m[2];d=+m[1];}
  }
  const dt=new Date(Date.UTC(y,mo-1,d));if(y<1900||y>9999||dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)throw new Error('Dia/mês inexistente no calendário.');
  const mm=String(mo).padStart(2,'0'),dd=String(d).padStart(2,'0');return {iso:y+'-'+mm+'-'+dd,br:dd+'/'+mm+'/'+y,utcMs:dt.getTime()};
}

function alertasVencimentoExtrairPrazoAcao_(a){
  if(!a)return null;
  if(Object.prototype.hasOwnProperty.call(a,'prazo_atual_valor'))return alertasVencimentoParsePrazo_(a.prazo_atual_valor,a.precisao_prazo_atual);
  // Compatibilidade somente com registros antigos que não possuem a coluna atual.
  return alertasVencimentoParsePrazo_(a.prazo_original_valor,a.precisao_prazo_original);
}

function alertasVencimentoSomarDias_(hojeObj, dias) {
  const dt = new Date(hojeObj.utcMs + dias * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return {
    iso: y + '-' + m + '-' + d,
    br: d + '/' + m + '/' + y,
    utcMs: dt.getTime()
  };
}

function alertasVencimentoCarregarContextoLideres_(){
  const t=lerTabelas_(['Projetos','Acoes','Acessos','Usuarios']);
  ['Projetos','Acoes','Acessos','Usuarios'].forEach(k=>{if(!Array.isArray(t[k]))throw new Error('Tabela indisponível: '+k);});
  if(!t.Projetos.length||!t.Usuarios.length)throw new Error('Cadastro de projetos/usuários vazio; processamento interrompido.');
  const usuariosPorEmail={},acessosPorProjeto={};
  t.Usuarios.forEach(u=>{const em=alertasVencimentoEmailValido_(u.email);if(!em)throw new Error('Usuário com e-mail inválido.');if(usuariosPorEmail[em])throw new Error('Usuário duplicado: '+em);usuariosPorEmail[em]=u;});
  const vistos=new Set();t.Projetos.forEach(p=>{if(!p.projeto_id||vistos.has(p.projeto_id))throw new Error('Projeto sem ID ou duplicado.');vistos.add(p.projeto_id);});
  t.Acessos.forEach(a=>{if(String(a.ativo).toLowerCase()==='false')return;const pid=String(a.projeto_id||''),em=alertasVencimentoEmailValido_(a.email);if(!pid||!em)throw new Error('Acesso com projeto/e-mail inválido.');(acessosPorProjeto[pid]||(acessosPorProjeto[pid]=[])).push({email:em,papel:alertasVencimentoNormalizarTexto_(a.permissao||a.papel)});});
  return {projetos:t.Projetos,acoes:t.Acoes,usuariosPorEmail,acessosPorProjeto};
}

function alertasVencimentoResolverLider_(proj,ctx){
  const nome=String(proj.lider_nome||'Líder do projeto').trim(),email=alertasVencimentoEmailValido_(proj.lider_email),u=ctx.usuariosPorEmail[email];
  let erro='';
  if(!email||!/@verticeooh\.com\.br$/.test(email))erro='E-mail corporativo explícito do líder ausente/inválido.';
  else if(!u||String(u.ativo).toLowerCase()!=='true')erro='Líder ausente/inativo em Usuarios.';
  else if(!(ctx.acessosPorProjeto[proj.projeto_id]||[]).some(a=>a.email===email&&['edicao','editor','lider'].includes(a.papel))&&String(u.perfil).toUpperCase()!=='GESTAO')erro='Líder sem acesso de edição ao projeto.';
  return {nome,email:erro?'':email,origem:'Projetos.lider_email validado',erro};
}

function alertasVencimentoMontarEmail_(dados) {
  const esc = alertasA3Escape_;
  const marco = dados.marco;
  const rotulo = alertasA3Rotulo_(dados.projetoId, dados.projetoNome);
  const acoes = Array.isArray(dados.acoes) ? dados.acoes : [];
  const isTeste = Boolean(dados.isTeste);
  const qtd = acoes.length;
  const plural = qtd > 1 ? 'ações vencem' : 'ação vence';

  const prefixoAssunto = isTeste ? '[TESTE MODELO ' + marco.codigo + ' · ' + marco.rotulo.toUpperCase() + '] ' : '';
  const subject = (
    prefixoAssunto +
    '[A3] ' + rotulo.codigo + ' — Aviso de Prazo: ' + qtd + ' ' + plural + ' em ' + marco.rotulo
  ).replace(/[\r\n]/g, ' ').slice(0, 230);

  const saudacaoNome = dados.destinatarioNome || dados.liderNome || 'Líder';

  const linhasTexto = [
    'Olá, ' + saudacaoNome + '.',
    ''
  ];
  if (isTeste) {
    linhasTexto.push(
      '=== MODO DE DEMONSTRAÇÃO / TESTE DE MODELO DE ALERTA ===',
      'Modelo testado: ' + marco.codigo + ' — Falta(m) ' + marco.rotulo + ' (' + marco.dias + ' dia(s) para o vencimento)',
      'Líder titular configurado no projeto: ' + (dados.liderNome || 'Não informado') + ' <' + (dados.liderEmailOriginal || 'sem e-mail na planilha') + '>',
      '========================================================',
      ''
    );
  }
  linhasTexto.push(
    marco.intro,
    '',
    'Projeto: ' + rotulo.completo,
    'Líder do Projeto: ' + (dados.liderNome || '-'),
    'Marco de Alerta: ' + marco.rotulo + ' (' + marco.dias + ' dia(s) restantes)',
    '',
    'Ações próximas ao vencimento (' + qtd + '):'
  );
  acoes.forEach((a, idx) => {
    linhasTexto.push(
      (idx + 1) + '. [' + (a.acao_id || 'AÇÃO') + '] ' + (a.titulo || 'Sem título') +
      ' | Responsável: ' + (a.responsavel || '-') +
      ' | Prazo: ' + (a.prazoBr || a.prazo || '-') +
      ' | Status: ' + (a.status || 'Pendente') +
      ' (' + Number(a.progresso || 0) + '%)'
    );
  });
  linhasTexto.push(
    '',
    'Orientação: ' + marco.orientacao,
    '',
    'Acessar a Plataforma A3: ' + ALERTAS_A3_.url,
    'Selecione o projeto ' + rotulo.codigo + ' no portfólio para atualizar suas ações.',
    'Notificação automática diária · Vértice OOH · Plataforma A3'
  );

  const bannerTesteHtml = isTeste
    ? '<div style="margin-bottom:20px;padding:14px 16px;background:#1e293b;color:#f8fafc;border-radius:10px;border-left:4px solid #38bdf8;font-size:12px;line-height:1.5">' +
        '<div style="color:#38bdf8;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">Demonstração de Modelo · Envio de Teste aos Gestores</div>' +
        '<div><b>Modelo:</b> ' + esc(marco.codigo) + ' — Faltam <b>' + esc(marco.rotulo) + '</b> (' + esc(String(marco.dias)) + ' dia(s))</div>' +
        '<div><b>Projeto de exemplo:</b> ' + esc(rotulo.completo) + '</div>' +
        '<div><b>Líder titular na planilha:</b> ' + esc(dados.liderNome || '-') + ' (' + esc(dados.liderEmailOriginal || 'e-mail pendente na planilha') + ')</div>' +
      '</div>'
    : '';

  const trsHtml = acoes.map(a => {
    const prog = Math.max(0, Math.min(100, Number(a.progresso || 0)));
    return (
      '<tr>' +
        '<td style="padding:12px 10px;border-bottom:1px solid #e2e5ea;font-weight:600;color:#181b20">' +
          '<div style="font-size:11px;color:#64748b;margin-bottom:2px">' + esc(a.acao_id || 'AÇÃO') + '</div>' +
          esc(a.titulo || 'Sem título') +
        '</td>' +
        '<td style="padding:12px 10px;border-bottom:1px solid #e2e5ea;color:#334155">' + esc(a.responsavel || '-') + '</td>' +
        '<td style="padding:12px 10px;border-bottom:1px solid #e2e5ea;font-weight:700;color:' + esc(marco.cor) + ';white-space:nowrap">' + esc(a.prazoBr || a.prazo || '-') + '</td>' +
        '<td style="padding:12px 10px;border-bottom:1px solid #e2e5ea;white-space:nowrap">' +
          '<span style="display:inline-block;padding:3px 8px;border-radius:999px;background:#f1f5f9;color:#334155;font-size:11px;font-weight:600">' +
            esc(a.status || 'Pendente') + ' · ' + esc(String(prog)) + '%' +
          '</span>' +
        '</td>' +
      '</tr>'
    );
  }).join('');

  const html =
    '<div style="background:#f3f4f6;padding:24px;font-family:Arial,sans-serif;color:#222">' +
      '<div style="max-width:740px;margin:auto;background:#ffffff;border:1px solid #e2e5ea;border-radius:16px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,0.05)">' +
        '<div style="padding:26px 28px;background:#181b20;color:#ffffff;border-top:5px solid ' + esc(marco.cor) + '">' +
          '<div style="color:#ff8b54;font-size:11px;letter-spacing:2px;font-weight:700">verticeooh · PLATAFORMA A3 · AVISO DE VENCIMENTO</div>' +
          '<div style="margin-top:10px;display:inline-block;padding:5px 12px;border-radius:6px;background:' + esc(marco.cor) + ';color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.8px">' +
            esc(marco.badge) +
          '</div>' +
          '<h1 style="font-size:21px;margin:12px 0 0;line-height:1.3;color:#ffffff">' +
            esc(rotulo.codigo) + ' — ' + esc(rotulo.titulo) +
          '</h1>' +
        '</div>' +
        '<div style="padding:28px">' +
          bannerTesteHtml +
          '<p style="margin:0 0 12px;font-size:15px">Olá, <b>' + esc(saudacaoNome) + '</b>.</p>' +
          '<p style="margin:0 0 18px;font-size:14px;line-height:1.55;color:#334155">' + esc(marco.intro) + '</p>' +
          '<div style="margin-bottom:20px;padding:14px 16px;background:' + esc(marco.bg) + ';border-left:4px solid ' + esc(marco.cor) + ';border-radius:8px;font-size:13px;color:#1e293b">' +
            '<div><b>Projeto:</b> ' + esc(rotulo.completo) + '</div>' +
            '<div style="margin-top:4px"><b>Líder da Iniciativa:</b> ' + esc(dados.liderNome || '-') + '</div>' +
            '<div style="margin-top:4px"><b>Janela de Vencimento:</b> Faltam <b>' + esc(marco.rotulo) + '</b> (' + esc(String(marco.dias)) + ' dia(s))</div>' +
          '</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px">' +
            '<thead>' +
              '<tr style="background:#f8fafc;text-align:left;border-bottom:2px solid #e2e5ea">' +
                '<th style="padding:11px 10px;color:#475569">Ação / Entrega (Box 5)</th>' +
                '<th style="padding:11px 10px;color:#475569">Responsável</th>' +
                '<th style="padding:11px 10px;color:#475569">Prazo</th>' +
                '<th style="padding:11px 10px;color:#475569">Status / Avanço</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' + trsHtml + '</tbody>' +
          '</table>' +
          '<div style="padding:14px 16px;background:#f8fafc;border-left:3px solid #fa4b00;border-radius:6px;font-size:13px;color:#334155;margin-bottom:24px">' +
            '<b>Recomendação:</b> ' + esc(marco.orientacao) +
          '</div>' +
          '<p style="margin:24px 0 18px">' +
            '<a href="' + esc(ALERTAS_A3_.url) + '" style="display:inline-block;padding:13px 22px;background:#fa4b00;color:#ffffff;text-decoration:none;border-radius:9px;font-weight:700;font-size:14px">' +
              'Abrir a Plataforma A3 →' +
            '</a>' +
          '</p>' +
          '<p style="font-size:12px;color:#64748b;margin:0 0 6px">Selecione o projeto <b>' + esc(rotulo.codigo) + '</b> no menu de portfólio para atualizar o andamento.</p>' +
          '<p style="font-size:11px;color:#94a3b8;margin:0">Notificação preventiva diária da Plataforma A3 · Referência ' + esc(dados.referencia || marco.codigo) + '</p>' +
        '</div>' +
      '</div>' +
    '</div>';

  return {
    to: dados.to,
    subject: subject,
    body: linhasTexto.join('\n'),
    htmlBody: html,
    name: 'Vértice OOH · Plataforma A3'
  };
}

// Fila preventiva v2: persiste antes de enviar; nunca repete uma entrega incerta.
const AV2_ = Object.freeze({prop:'A3_VENCIMENTO_V2',aba:'AlertasVencimentoFila',lease:600000,
  cols:['chave_unica','projeto_id','acao_id','marco_codigo','prazo_iso','agendado_para','estado','tentativas','proxima_tentativa','reservado_em','enviado_em','ultimo_erro','destinatario','assunto','lote_id','criado_em','atualizado_em']});
function av2Ler_(base,nome,cols){
  const r=Sheets.Spreadsheets.Values.batchGet(base,{ranges:["'"+nome+"'!A:Q"],valueRenderOption:'UNFORMATTED_VALUE'});
  const rows=((r.valueRanges||[])[0]||{}).values||[];
  if(!rows[0]||rows[0].length!==cols.length||cols.some((c,i)=>rows[0][i]!==c))throw new Error('Cabeçalho incompatível: '+nome);
  return rows.slice(1).map((v,i)=>Object.assign({_linha:i+2},Object.fromEntries(cols.map((c,j)=>[c,v[j]==null?'':v[j]])))).filter(v=>cols.some(c=>v[c]!==''));
}
function av2Estado_(){const raw=PropertiesService.getScriptProperties().getProperty(AV2_.prop);return raw?JSON.parse(raw):null;}
function av2Salvar_(s){PropertiesService.getScriptProperties().setProperty(AV2_.prop,JSON.stringify(s));}
function av2MarcosAtivos_(govAlertasOpt){
  const cfg=govAlertasOpt||(typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null);
  if(!cfg||!Array.isArray(cfg.marcosDiasAtivos)||!cfg.marcosDiasAtivos.length)return MARCOS_VENCIMENTO_A3_;
  return cfg.marcosDiasAtivos.map(dias=>{
    const padrao=MARCOS_VENCIMENTO_A3_.find(m=>m.dias===dias);
    if(padrao)return padrao;
    const cod='M'+String(dias).padStart(2,'0')+'D';
    return {codigo:cod,dias:dias,rotulo:dias+' dias',badge:'AVISO PREVENTIVO · FALTAM '+dias+' DIAS',cor:'#ea580c',bg:'#fff7ed',
      intro:'Restam '+dias+' dias para o vencimento das ações listadas abaixo no seu projeto A3.',
      orientacao:'Acompanhe o andamento das entregas com os responsáveis e mantenha o status atualizado na Plataforma A3.'};
  });
}
function av2Config_(){
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const c=alertasA3Config_();
  if(govAlertas&&!govAlertas.vencimentoAtivo)return null;
  if(!govAlertas&&(!c||!c.ativo))return null;
  const base=configuracao_().id;
  if(c&&c.base&&c.base!==base)throw new Error('Base dos alertas divergente.');
  const prop=(c&&c.proprietario)||String(Session.getEffectiveUser().getEmail()||'').toLowerCase();
  if(String(Session.getEffectiveUser().getEmail()||'').toLowerCase()!==prop)throw new Error('Conta executora divergente.');
  return c||{ativo:true,base:base,proprietario:prop};
}
function av2Exigir_(e){
  if(e&&e.triggerUid){const t=ScriptApp.getProjectTriggers().find(t=>String(t.getUniqueId())===String(e.triggerUid)&&t.getHandlerFunction()===ALERTAS_VENCIMENTO_A3_.fnTriggerDiario);if(t&&av2Config_())return;}
  exigirTecnico_();
}
function alertasVencimentoA3Preparar(){
  exigirTecnico_();const resultado=alertasA3Lock_(()=>{
    const cfg=av2Config_();if(!cfg)throw new Error('Ative os alertas A3 antes de preparar a fila.');
    const estrutura=alertasVencimentoGarantirEstruturaETrigger_(cfg);
    let s=av2Estado_();if(s&&s.base!==cfg.base)throw new Error('A fila pertence a outra base.');
    const meta=Sheets.Spreadsheets.get(cfg.base,{fields:'sheets(properties)'}).sheets||[];
    let fila=meta.find(x=>x.properties.title===AV2_.aba);
    if(!fila){const id=Math.max(0,...meta.map(x=>x.properties.sheetId))+1;Sheets.Spreadsheets.batchUpdate({requests:[{addSheet:{properties:{sheetId:id,title:AV2_.aba,hidden:true,gridProperties:{rowCount:5000,columnCount:AV2_.cols.length,frozenRowCount:1}}}},alertasA3Append_(id,AV2_.cols,alertasA3Cabecalho_(AV2_.cols))]},cfg.base);fila={properties:{sheetId:id}};}
    av2Ler_(cfg.base,AV2_.aba,AV2_.cols);av2Ler_(cfg.base,ALERTAS_VENCIMENTO_A3_.abaLog,ALERTAS_VENCIMENTO_A3_.colunasLog);
    if(!s)s={versao:2,base:cfg.base,inicio:alertasVencimentoHojeData_().iso,ultimaColeta:'',ultimoSucesso:'',ultimoErro:''};
    s.filaId=fila.properties.sheetId;s.logId=estrutura.sheetId;s=ag2Garantir_(s);av2Salvar_(s);
    return {ok:true,versao:2,inicio:s.inicio,preservados:'Log e envios anteriores',envios:0,notificacoesGestores:true};
  });console.log(JSON.stringify(resultado));return resultado;
}
function alertasVencimentoA3InstalarTriggerDiario(){return alertasVencimentoA3Preparar();}
function av2Plano_(ctx,hoje,inicio,ultima,anteriores,fila){
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const marcosAtivos=av2MarcosAtivos_(govAlertas);
  const pmap=Object.fromEntries(ctx.projetos.filter(p=>p.projeto_id&&String(p.ativo).toLowerCase()!=='false'&&!(typeof ehProjetoTreino_==='function'&&ehProjetoTreino_(p.projeto_id))).map(p=>[p.projeto_id,p]));
  const existentes=new Set(fila.map(r=>r.chave_unica));const novos=[],problemas=[];const ids=new Set();
  const desde=ultima&&ultima>=inicio?ultima:inicio;
  ctx.acoes.forEach(a=>{
    if(!a.acao_id||ids.has(a.acao_id))throw new Error('Ação sem ID ou ID duplicado: '+String(a.acao_id||''));ids.add(a.acao_id);
    if(!av2AcaoElegivel_(a)||!pmap[a.projeto_id])return;
    if(alertasA3DestinatarioProjeto_(a.projeto_id,govAlertas).vencimentoAtivo===false)return;
    let prazo;try{prazo=alertasVencimentoExtrairPrazoAcao_(a);}catch(e){problemas.push({acao:a.acao_id,erro:e.message});return;}
    if(!prazo||prazo.iso<=hoje.iso)return;
    const itens=marcosAtivos.map(m=>{const ag=new Date(prazo.utcMs-m.dias*86400000).toISOString().slice(0,10);return {m,ag,key:[a.projeto_id,m.codigo,prazo.iso,a.acao_id].join('|')};});
    const recuperavel=itens.filter(x=>x.ag>=inicio&&x.ag>=desde&&x.ag<=hoje.iso).sort((a,b)=>b.ag.localeCompare(a.ag))[0];
    itens.filter(x=>x.ag>=hoje.iso||x===recuperavel).forEach(x=>{
      if(anteriores.has(x.key)||existentes.has(x.key))return;existentes.add(x.key);
      novos.push({chave_unica:x.key,projeto_id:a.projeto_id,acao_id:a.acao_id,marco_codigo:x.m.codigo,prazo_iso:prazo.iso,agendado_para:x.ag,estado:'PENDENTE',tentativas:0,proxima_tentativa:'',reservado_em:'',enviado_em:'',ultimo_erro:'',destinatario:'',assunto:'',lote_id:'',criado_em:new Date().toISOString(),atualizado_em:new Date().toISOString()});
    });
  });return {novos,problemas};
}
function av2AcaoElegivel_(a){return String(a.ativo).toLowerCase()!=='false'&&!['concluida','concluido','descartada','descartado','cancelada','cancelado'].includes(alertasVencimentoNormalizarTexto_(a.status));}
function av2PrepararGrupos_(ctx,fila,hoje,agora,anteriores){
  const amap=Object.fromEntries(ctx.acoes.map(a=>[a.acao_id,a])),pmap=Object.fromEntries(ctx.projetos.map(p=>[p.projeto_id,p]));
  const grupos={},updates=[],prontos=[];const ajustar=(r,estado,erro)=>updates.push(Object.assign({},r,{estado,ultimo_erro:erro,atualizado_em:new Date(agora).toISOString()}));
  fila.forEach(r=>{
    if(r.estado==='EM_ENVIO'&&(!Number.isFinite(Date.parse(r.reservado_em))||agora-Date.parse(r.reservado_em)>AV2_.lease)){ajustar(r,'INCERTO','Execução interrompida: conferir entrega antes de reenviar.');return;}
    if(!['PENDENTE','BLOQUEADO','FALHA'].includes(r.estado)||r.agendado_para>hoje.iso)return;
    if(r.proxima_tentativa&&Date.parse(r.proxima_tentativa)>agora)return;
    if(anteriores.has(r.chave_unica)){ajustar(r,'ENVIADO','Envio já registrado no log anterior.');return;}
    const a=amap[r.acao_id],p=pmap[r.projeto_id];let prazo;
    try{prazo=a&&alertasVencimentoExtrairPrazoAcao_(a);}catch(e){ajustar(r,'CANCELADO','Prazo inválido: '+e.message);return;}
    if(!a||!p||String(p.ativo).toLowerCase()==='false'||!av2AcaoElegivel_(a)||!prazo||prazo.iso!==r.prazo_iso||prazo.iso<=hoje.iso){ajustar(r,'CANCELADO','Ação encerrada/inativa, prazo alterado/indefinido ou vencido.');return;}
    const lider=alertasVencimentoResolverLider_(p,ctx);
    if(!lider.email){updates.push(Object.assign({},r,{estado:'BLOQUEADO',ultimo_erro:lider.erro||'Líder sem cadastro válido.',proxima_tentativa:new Date(agora+3600000).toISOString(),atualizado_em:new Date(agora).toISOString()}));return;}
    const todosMarcos=av2MarcosAtivos_();
    let m=todosMarcos.find(m=>m.codigo===r.marco_codigo)||MARCOS_VENCIMENTO_A3_.find(m=>m.codigo===r.marco_codigo);
    if(!m){const dm=/^M(\d+)D$/.exec(String(r.marco_codigo||''));if(dm)m=av2MarcosAtivos_({marcosDiasAtivos:[Number(dm[1])]})[0];}
    if(!m)throw new Error('Marco desconhecido na fila.');
    prontos.push({r,a,p,lider,m,prazo});
  });
  const maisRecente={};prontos.forEach(x=>{const k=x.r.projeto_id+'|'+x.r.acao_id;maisRecente[k]=[maisRecente[k]||'',x.r.agendado_para].sort().pop();});
  prontos.forEach(x=>{
    if(x.r.agendado_para!==maisRecente[x.r.projeto_id+'|'+x.r.acao_id]){ajustar(x.r,'CANCELADO','Marco superado: recuperado somente o aviso mais recente.');return;}
    const dias=Math.round((x.prazo.utcMs-hoje.utcMs)/86400000),k=x.r.projeto_id+'|'+x.r.marco_codigo+'|'+x.lider.email+'|'+dias;
    if(!grupos[k])grupos[k]={projeto:x.p,lider:x.lider,marco:x.m,dias,acoes:[],rows:[]};
    grupos[k].rows.push(x.r);grupos[k].acoes.push({acao_id:x.a.codigo_original||x.a.acao_id,titulo:alertasA3Texto_(x.a.titulo,500),responsavel:alertasA3Texto_(x.a.responsaveis_texto||x.lider.nome,160),prazoBr:x.prazo.br,status:x.a.status||'A confirmar',progresso:Number(x.a.percentual)||0});
  });return {grupos:Object.values(grupos),updates};
}
function av2Atualizar_(s,rows){if(rows.length)Sheets.Spreadsheets.batchUpdate({requests:rows.map(r=>alertasA3Update_(s.filaId,r._linha,AV2_.cols,r))},s.base);}
function av2Contexto_(){return alertasVencimentoCarregarContextoLideres_();}
function av2Coletar_(cfg,s,forcar){
  const hoje=alertasVencimentoHojeData_();if(!forcar&&s.ultimaColeta===hoje.iso)return s;
  const ctx=av2Contexto_(),log=av2Ler_(s.base,ALERTAS_VENCIMENTO_A3_.abaLog,ALERTAS_VENCIMENTO_A3_.colunasLog),fila=av2Ler_(s.base,AV2_.aba,AV2_.cols);
  const plano=av2Plano_(ctx,hoje,s.inicio,s.ultimaColeta,new Set(log.filter(r=>r.modo==='PRODUCAO_LIDER').map(r=>r.chave_unica)),fila);
  if(plano.novos.length)Sheets.Spreadsheets.batchUpdate({requests:plano.novos.map(r=>alertasA3Append_(s.filaId,AV2_.cols,r))},s.base);
  s.ultimaColeta=hoje.iso;s.problemasDados=plano.problemas;s.ultimaColetaEm=new Date().toISOString();av2Salvar_(s);return s;
}
function av2Reservar_(s){
  const ctx=av2Contexto_(),hoje=alertasVencimentoHojeData_(),fila=av2Ler_(s.base,AV2_.aba,AV2_.cols);
  const keys=alertasVencimentoLerChavesLog_(s.base),plan=av2PrepararGrupos_(ctx,fila,hoje,Date.now(),keys);av2Atualizar_(s,plan.updates);
  const g=plan.grupos[0];if(!g)return null;
  const agora=new Date().toISOString(),lote=Utilities.getUuid();g.rows=g.rows.map(r=>Object.assign({},r,{estado:'EM_ENVIO',reservado_em:agora,lote_id:lote,tentativas:Number(r.tentativas||0)+1,destinatario:g.lider.email,atualizado_em:agora,ultimo_erro:''}));
  av2Atualizar_(s,g.rows);return g;
}
function av2Concluir_(s,g,estado,erro,subject){
  const fila=av2Ler_(s.base,AV2_.aba,AV2_.cols),atual=new Map(fila.map(r=>[r.chave_unica,r]));
  const rows=g.rows.map(r=>{const a=atual.get(r.chave_unica);if(!a||a.estado!=='EM_ENVIO'||a.lote_id!==r.lote_id)throw new Error('Reserva de envio divergente.');return Object.assign({},a,{estado,ultimo_erro:String(erro||'').slice(0,1000),assunto:subject||'',enviado_em:estado==='ENVIADO'?new Date().toISOString():'',atualizado_em:new Date().toISOString(),proxima_tentativa:estado==='FALHA'?new Date(Date.now()+Math.min(60,Math.pow(2,Number(a.tentativas)||1))*60000).toISOString():''});});
  const requests=rows.map(r=>alertasA3Update_(s.filaId,r._linha,AV2_.cols,r));
  if(estado==='ENVIADO')rows.forEach(r=>requests.push(alertasA3Append_(s.logId,ALERTAS_VENCIMENTO_A3_.colunasLog,{chave_unica:r.chave_unica,data_disparo:alertasVencimentoHojeData_().iso,marco_codigo:r.marco_codigo,dias_restantes:g.dias,projeto_id:r.projeto_id,projeto_codigo:alertasA3Codigo_(r.projeto_id),lider_nome:g.lider.nome,lider_email:g.lider.email,qtd_acoes:g.acoes.length,acoes_ids:g.acoes.map(a=>a.acao_id).join(', '),assunto:subject,modo:'PRODUCAO_LIDER',criado_em:new Date().toISOString()})));
  if(estado==='ENVIADO'){if(s.gestoresId==null)throw new Error('Fila dos gestores indisponível.');requests.push(alertasA3Append_(s.gestoresId,AG2_.cols,ag2Novo_(g,subject)));}
  Sheets.Spreadsheets.batchUpdate({requests},s.base);
}
function av2Mensagem_(g){
  const m=Object.assign({},g.marco);if(g.dias!==m.dias){m.rotulo=g.dias+' dias';m.dias=g.dias;m.badge='AVISO RECUPERADO · FALTAM '+g.dias+' DIAS';m.intro='Este aviso preventivo foi recuperado após uma indisponibilidade. Faltam '+g.dias+' dias para o prazo das ações abaixo.';}
  return alertasVencimentoMontarEmail_({to:g.lider.email,destinatarioNome:g.lider.nome,liderNome:g.lider.nome,liderEmailOriginal:g.lider.email,projetoId:g.projeto.projeto_id,projetoNome:g.projeto.nome,marco:m,acoes:g.acoes,isTeste:false,referencia:g.rows[0].lote_id});
}
function alertasVencimentoA3CicloAutomatico_(cfgOpt,forcar){
  const cfg=av2Config_();if(!cfg)return {ok:false,motivo:'Alertas desativados'};
  let s=av2Estado_();if(!s)return {ok:false,motivo:'Fila v2 ainda não preparada; executar alertasVencimentoA3Preparar.'};
  if(s.base!==cfg.base)throw new Error('Base da fila divergente.');
  if(s.gestoresId==null)return {ok:false,motivo:'Preparar fila de notificações aos gestores.'};
  const govAlertas=typeof govObterConfigAlertas_==='function'?govObterConfigAlertas_():null;
  const horaMinima=govAlertas?govAlertas.horaDiaria:8;
  const hora=Number(Utilities.formatDate(new Date(),ALERTAS_A3_.fuso,'H'));if(!forcar&&hora<horaMinima)return {ok:true,aguardandoHorario:true,horaConfigurada:horaMinima};
  try{
    s=alertasA3Lock_(()=>av2Coletar_(cfg,av2Estado_(),!!forcar));let enviados=0,incertos=0;const limite=Date.now()+60000;
    for(let i=0;i<20&&Date.now()<limite;i++){
      if(MailApp.getRemainingDailyQuota()<1)break;
      const g=alertasA3Lock_(()=>av2Reservar_(s));if(!g)break;
      let msg;try{msg=av2Mensagem_(g);}catch(err){alertasA3Lock_(()=>av2Concluir_(s,g,'FALHA',err.message,''));throw err;}
      try{MailApp.sendEmail(msg);}catch(err){alertasA3Lock_(()=>av2Concluir_(s,g,'INCERTO','Serviço não confirmou entrega: '+err.message,msg.subject));incertos++;continue;}
      // Uma falha nesta confirmação deixa EM_ENVIO; a reserva vencida vira INCERTO, nunca PENDENTE.
      alertasA3Lock_(()=>av2Concluir_(s,g,'ENVIADO','',msg.subject));enviados++;
    }
    const gestores=ag2Processar_(s);
    alertasA3Lock_(()=>{const atual=av2Estado_();atual.ultimoSucesso=new Date().toISOString();atual.ultimoErro='';av2Salvar_(atual);});
    const resumo={ok:true,enviados,incertos,gestores,coleta:s.ultimaColeta,problemasDados:(s.problemasDados||[]).length};console.log('VENCIMENTO_V2 '+JSON.stringify(resumo));return resumo;
  }catch(err){try{alertasA3Lock_(()=>{const atual=av2Estado_();atual.ultimoErro=String(err.message||err);atual.ultimoErroEm=new Date().toISOString();av2Salvar_(atual);});}catch(_){}console.error('VENCIMENTO_V2_FALHA '+String(err.message||err));throw err;}
}
function alertasVencimentoA3ProcessarDiario(e){av2Exigir_(e);return alertasVencimentoA3CicloAutomatico_(null,true);}
function alertasVencimentoA3EnviarTesteGestores(){exigirTecnico_();throw new Error('Disparo de demonstrações desativado. Execute alertasVencimentoA3Simular, que não envia e-mails.');}
function alertasVencimentoA3Simular(){
  exigirTecnico_();const cfg=av2Config_();if(!cfg)throw new Error('Alertas desativados.');const s=av2Estado_(),ctx=av2Contexto_(),hoje=alertasVencimentoHojeData_();
  const keys=alertasVencimentoLerChavesLog_(cfg.base),fila=s?av2Ler_(cfg.base,AV2_.aba,AV2_.cols):[];
  const plano=av2Plano_(ctx,hoje,s?s.inicio:hoje.iso,s?s.ultimaColeta:'',keys,fila);
  const combinada=fila.concat(plano.novos.map((r,i)=>Object.assign({_linha:100000+i},r)));
  const prontos=av2PrepararGrupos_(ctx,combinada,hoje,Date.now(),keys);
  const resultado={ok:true,simulacao:true,enviosRealizados:0,data:hoje.iso,preparado:!!s,projetos:ctx.projetos.length,acoes:ctx.acoes.length,novosAvisos:plano.novos.length,problemasDados:plano.problemas,destinatariosBloqueados:prontos.updates.filter(r=>r.estado==='BLOQUEADO').map(r=>({acao:r.acao_id,erro:r.ultimo_erro})),gruposElegiveisHoje:prontos.grupos.map(g=>({projeto:g.projeto.projeto_id,destinatario:g.lider.email,antecedencia:g.dias,acoes:g.acoes.map(a=>a.acao_id)})),fila:fila.reduce((m,r)=>(m[r.estado]=(m[r.estado]||0)+1,m),{}),ultimoErro:s?s.ultimoErro:'',notificacoesGestores:ag2Diagnostico_(s)};console.log(JSON.stringify(resultado));return resultado;
}
function alertasVencimentoListarLideresDeterminados(){exigirTecnico_();const ctx=av2Contexto_();return ctx.projetos.map(p=>({projeto:p.projeto_id,lider:alertasVencimentoResolverLider_(p,ctx)}));}

// Notificações dos gestores: criadas atomicamente ao confirmar o envio ao líder.
const AG2_=Object.freeze({aba:'AlertasVencimentoGestores',cols:['notificacao_id','projeto_id','gestor_email','lider_email','estado','tentativas','reservado_em','enviado_em','ultimo_erro','criado_em','conteudo_json','lote_lider']});
function ag2Garantir_(s){
  const meta=Sheets.Spreadsheets.get(s.base,{fields:'sheets(properties)'}).sheets||[];let item=meta.find(x=>x.properties.title===AG2_.aba);
  if(!item){const id=Math.max(0,...meta.map(x=>x.properties.sheetId))+1;Sheets.Spreadsheets.batchUpdate({requests:[{addSheet:{properties:{sheetId:id,title:AG2_.aba,hidden:true,gridProperties:{rowCount:2000,columnCount:AG2_.cols.length,frozenRowCount:1}}}},alertasA3Append_(id,AG2_.cols,alertasA3Cabecalho_(AG2_.cols))]},s.base);item={properties:{sheetId:id}};}
  av2Ler_(s.base,AG2_.aba,AG2_.cols);s.gestoresId=item.properties.sheetId;return s;
}
function ag2Destinatario_(pid){
  if(typeof govResolverGestorProjeto_==='function'){
    const g=govResolverGestorProjeto_(pid);
    return {email:g.email,nome:g.nome};
  }
  if(!Object.prototype.hasOwnProperty.call(ALERTAS_A3_TITULOS_,pid)&&!['CAPEX-001','A3-03','A3-04','A3-13','A3-19','A3-20','A3-21','A3-22','A3-23','A3-25'].includes(pid))throw new Error('Projeto sem associação de gestor validada.');
  const chave=alertasA3Responsavel_(pid),email=ALERTAS_A3_.destinatarios[chave];
  return {email,nome:{fernanda:'Fernanda Castro',eduardo:'Eduardo Lima',patricia:'Patrícia Nogueira'}[chave]};
}
function ag2Novo_(g,subject){
  const gestor=ag2Destinatario_(g.projeto.projeto_id),lote=g.rows[0].lote_id;
  const dados={gestorNome:gestor.nome,projetoId:g.projeto.projeto_id,projetoNome:alertasA3Texto_(g.projeto.nome,1600),liderNome:g.lider.nome,liderEmail:g.lider.email,dias:g.dias,marco:g.marco.codigo,quantidade:g.acoes.length,codigos:g.acoes.slice(0,50).map(a=>String(a.acao_id)),assuntoLider:subject,envioLiderEm:new Date().toISOString(),lote};
  return {notificacao_id:'GESTOR|'+lote,projeto_id:g.projeto.projeto_id,gestor_email:gestor.email,lider_email:g.lider.email,estado:'PENDENTE',tentativas:0,reservado_em:'',enviado_em:'',ultimo_erro:'',criado_em:new Date().toISOString(),conteudo_json:JSON.stringify(dados),lote_lider:lote};
}
function ag2Atualizar_(s,rows){if(rows.length)Sheets.Spreadsheets.batchUpdate({requests:rows.map(r=>alertasA3Update_(s.gestoresId,r._linha,AG2_.cols,r))},s.base);}
function ag2Reservar_(s){
  const ctx=av2Contexto_(),fila=av2Ler_(s.base,AG2_.aba,AG2_.cols),agora=Date.now(),ids=new Set(),updates=[];let selected=null;
  fila.forEach(r=>{
    if(ids.has(r.notificacao_id))throw new Error('Notificação de gestor duplicada: revisão necessária.');ids.add(r.notificacao_id);
    if(r.estado==='EM_ENVIO'&&(!Number.isFinite(Date.parse(r.reservado_em))||agora-Date.parse(r.reservado_em)>AV2_.lease)){updates.push(Object.assign({},r,{estado:'INCERTO',ultimo_erro:'Execução interrompida: conferir entrega ao gestor antes de reenviar.'}));return;}
    if(selected||!['PENDENTE','BLOQUEADO'].includes(r.estado))return;
    let dados,gestor;try{dados=JSON.parse(r.conteudo_json);gestor=ag2Destinatario_(r.projeto_id);if(dados.projetoId!==r.projeto_id||dados.lote!==r.lote_lider||r.notificacao_id!=='GESTOR|'+r.lote_lider||gestor.email!==r.gestor_email)throw new Error('Associação de destinatário/conteúdo divergente.');}catch(e){updates.push(Object.assign({},r,{estado:'BLOQUEADO',ultimo_erro:String(e.message)}));return;}
    const u=typeof govUsuarioGestaoEquivalente_==='function'?govUsuarioGestaoEquivalente_(ctx.usuariosPorEmail,r.gestor_email):ctx.usuariosPorEmail[r.gestor_email];if(!u||String(u.ativo).toLowerCase()!=='true'||String(u.perfil).toUpperCase()!=='GESTAO'){updates.push(Object.assign({},r,{estado:'BLOQUEADO',ultimo_erro:'Gestor ausente, inativo ou sem perfil GESTAO.'}));return;}
    selected=Object.assign({},r,{estado:'EM_ENVIO',reservado_em:new Date().toISOString(),tentativas:Number(r.tentativas||0)+1,ultimo_erro:''});updates.push(selected);
  });ag2Atualizar_(s,updates);return selected;
}
function ag2Mensagem_(r){
  const d=JSON.parse(r.conteudo_json),esc=alertasA3Escape_,p=alertasA3Rotulo_(d.projetoId,d.projetoNome),quando=Utilities.formatDate(new Date(d.envioLiderEm),ALERTAS_A3_.fuso,'dd/MM/yyyy HH:mm:ss')+' (Brasília)';
  const assunto=('[A3] '+p.codigo+' — Líder avisado: prazo em '+d.dias+' dia(s)').slice(0,220),codigos=d.codigos.join(', ')+(d.quantidade>d.codigos.length?' e outras ações; consulte a plataforma.':'');
  const resumo='O serviço de e-mail confirmou o envio de um aviso preventivo ao líder de um projeto sob seu acompanhamento.';
  const linhas=['Olá, '+d.gestorNome+'.','',resumo,'','Projeto: '+p.completo,'Líder avisado: '+d.liderNome+' <'+d.liderEmail+'>','Enviado em: '+quando,'Prazo restante: '+d.dias+' dia(s)','Quantidade de ações: '+d.quantidade,'Ações: '+codigos,'','Assunto enviado ao líder: '+d.assuntoLider,'','Abrir a Plataforma A3: '+ALERTAS_A3_.url,'','Este registro confirma o envio pelo serviço, não a entrega na caixa de entrada nem a leitura.','Referência: '+r.notificacao_id];
  const html='<div style="background:#f3f4f6;padding:24px;font-family:Arial,sans-serif;color:#222"><div style="max-width:720px;margin:auto;background:#fff;border:1px solid #e2e5ea;border-radius:16px;overflow:hidden"><div style="padding:26px;background:#181b20;color:#fff;border-top:5px solid #fa4b00"><div style="color:#ff8b54;font-size:11px;letter-spacing:2px">verticeooh · PLATAFORMA A3</div><h1 style="font-size:23px;margin:14px 0 0">Aviso enviado ao líder</h1></div><div style="padding:28px"><p>Olá, '+esc(d.gestorNome)+'.</p><p>'+esc(resumo)+'</p><p><b>'+esc(p.completo)+'</b></p><div style="padding:16px;background:#fff0e8;border-left:4px solid #fa4b00;line-height:1.7"><b>Líder avisado:</b> '+esc(d.liderNome)+' ('+esc(d.liderEmail)+')<br><b>Quando:</b> '+esc(quando)+'<br><b>Prazo restante:</b> '+esc(d.dias)+' dia(s)<br><b>Ações:</b> '+esc(d.quantidade)+' — '+esc(codigos)+'</div><p><b>Assunto enviado ao líder:</b><br>'+esc(d.assuntoLider)+'</p><p style="margin:24px 0"><a href="'+esc(ALERTAS_A3_.url)+'" style="display:inline-block;padding:13px 20px;background:#fa4b00;color:#fff;text-decoration:none;border-radius:9px;font-weight:bold">Abrir a plataforma A3 →</a></p><p style="font-size:12px;color:#666">Confirmação de envio pelo serviço; não confirma entrega na caixa de entrada nem leitura.</p><p style="font-size:11px;color:#777">Referência '+esc(r.notificacao_id)+'</p></div></div></div>';
  return {to:r.gestor_email,subject:assunto,body:linhas.join('\n'),htmlBody:html,name:'Vértice OOH · Plataforma A3'};
}
function ag2Concluir_(s,r,estado,erro){
  const actual=av2Ler_(s.base,AG2_.aba,AG2_.cols).find(x=>x.notificacao_id===r.notificacao_id);
  if(!actual||actual.estado!=='EM_ENVIO'||actual.reservado_em!==r.reservado_em)throw new Error('Reserva de notificação do gestor divergente.');
  ag2Atualizar_(s,[Object.assign({},actual,{estado,enviado_em:estado==='ENVIADO'?new Date().toISOString():'',ultimo_erro:String(erro||'').slice(0,1000)})]);
}
function ag2Processar_(s){
  let enviados=0,incertos=0;const limite=Date.now()+60000;
  for(let i=0;i<20&&Date.now()<limite;i++){
    if(MailApp.getRemainingDailyQuota()<1)break;
    const r=alertasA3Lock_(()=>ag2Reservar_(s));if(!r)break;
    let msg;try{msg=ag2Mensagem_(r);}catch(e){alertasA3Lock_(()=>ag2Concluir_(s,r,'BLOQUEADO','Conteúdo inválido: '+e.message));throw e;}
    try{MailApp.sendEmail(msg);}catch(e){alertasA3Lock_(()=>ag2Concluir_(s,r,'INCERTO','Serviço não confirmou entrega: '+e.message));incertos++;continue;}
    alertasA3Lock_(()=>ag2Concluir_(s,r,'ENVIADO',''));enviados++;
  }return {enviados,incertos};
}
function ag2Diagnostico_(s){
  if(!s||!s.gestoresId)return {preparado:false,estados:{}};
  const rows=av2Ler_(s.base,AG2_.aba,AG2_.cols);
  return {preparado:true,total:rows.length,estados:rows.reduce((m,r)=>(m[r.estado]=(m[r.estado]||0)+1,m),{})};
}
