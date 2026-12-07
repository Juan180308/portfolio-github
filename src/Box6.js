/** Box 6: quadro editável; depende dos helpers do Código.gs existente. */
const B6_COLS_ = {
  Box6Quadros: ['projeto_id','data_inicial','status','grupos_json','origem_hash','versao','atualizado_em','atualizado_por'],
  Box6Historico: ['evento_id','projeto_id','quadro_versao','tipo','alvo','antes_json','depois_json','comentario','autor_email','autor_nome','data_hora','chave','payload_hash']
};
const B6_COLORS_ = ['neutral','good','warn','bad'];
function b6Contexto_(id,write) {
  const t=lerTabelas_(['Usuarios','Projetos','Acessos']), u=autenticar_(t.Usuarios);
  return {t:t,u:u,access:id?autorizarProjeto_(u,id,t,!!write):null};
}
function b6EditarIndicadores_(c){if(!['GESTAO','LIDER'].includes(c.u.perfil))falhar_('ACESSO_NEGADO','Somente líderes e gestores com acesso de edição podem gerenciar indicadores.');}
function b6EditarPeriodo_(c){if(!['GESTAO','LIDER'].includes(c.u.perfil))falhar_('ACESSO_NEGADO','Somente líderes e gestores com acesso de edição podem definir o período de medição.');}
function b6Gestao_(c) { if(c.u.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Operação disponível para a gestão.'); }
function b6Text_(v,max,required) {
  if(v!==null&&v!==undefined&&typeof v!=='string')falhar_('DADOS_INVALIDOS','Informe um texto válido.');
  return texto_(v==null?'':v,max,!!required);
}
function b6Json_(v,contextId) { const s=JSON.stringify(v);if(s.length>45000)falhar_('LIMITE',contextId?'O quadro do projeto '+contextId+' excede o limite de armazenamento ('+s.length+' de 45000 caracteres).':'O conteúdo excede o limite de armazenamento.');return s; }
function b6Hash_(v) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,typeof v==='string'?v:JSON.stringify(v)).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join(''); }
function b6Ids_() {
  if(ctxGetProp_('B6_SCHEMA_VERSION')!=='1')falhar_('CONFIGURACAO','Prepare o módulo Box 6 antes de importar o MD.');
  const ids=JSON.parse(ctxGetProp_('B6_SHEET_IDS')||'{}');
  Object.keys(B6_COLS_).forEach(n=>{if(!Number.isInteger(ids[n]))falhar_('BASE_INVALIDA','Mapeamento do Box 6 inválido.');});return ids;
}
function b6Ler_(names) {
  b6Ids_();
  const missing=names.filter(n=>!Object.prototype.hasOwnProperty.call(CACHE_TABELAS_EXEC_,n));
  if(missing.length){
    const result=Sheets.Spreadsheets.Values.batchGet(configuracao_().id,{ranges:missing.map(n=>"'"+n+"'!A:AZ"),valueRenderOption:'UNFORMATTED_VALUE'}).valueRanges;
    METRICAS_LEITURA_EXEC_.batchGets++;METRICAS_LEITURA_EXEC_.rangesLidos+=missing.length;
    missing.forEach((n,i)=>{const rows=(result[i]||{}).values||[],cols=B6_COLS_[n];METRICAS_LEITURA_EXEC_.linhasLidas+=rows.length;if(!rows.length||rows[0].length!==cols.length||cols.some((k,j)=>rows[0][j]!==k))falhar_('BASE_INVALIDA','Estrutura inesperada: '+n+'.');CACHE_TABELAS_EXEC_[n]=rows.slice(1).map((r,k)=>Object.assign({_linha:k+1},Object.fromEntries(cols.map((v,j)=>[v,r[j]==null?'':r[j]])))).filter(r=>cols.some(k=>r[k]!==''));});
  }
  const out={};names.forEach(n=>{if(!missing.includes(n))METRICAS_LEITURA_EXEC_.cacheHits++;out[n]=clonarLinhasTabela_(CACHE_TABELAS_EXEC_[n]);});return out;
}
function b6ResumoQuadro_(record) {
  if(!record)return null;
  let data;try{data=JSON.parse(record.grupos_json);}catch(e){return {id:record.projeto_id,indicators:0,version:Number(record.versao)||null,invalid:true,error:'Quadro com JSON inválido na base.'};}
  const groups=Array.isArray(data)?data:data&&data.groups;
  if(!Array.isArray(groups))return {id:record.projeto_id,indicators:0,version:Number(record.versao)||null,invalid:true,error:'Estrutura de grupos inválida no quadro.'};
  return {id:record.projeto_id,indicators:groups.reduce((n,g)=>n+(Array.isArray(g&&g.rows)?g.rows.filter(r=>!r.archived).length:0),0),version:Number(record.versao),invalid:false,error:''};
}
function b6Dto_(record) {
  if(!record)return null;
  let data;try{data=JSON.parse(record.grupos_json);}catch(e){falhar_('BASE_INVALIDA','O quadro está com conteúdo inválido.');}
  const groups=Array.isArray(data)?data:data&&data.groups;
  if(!Array.isArray(groups))falhar_('BASE_INVALIDA','O quadro está com conteúdo inválido.');
  const q={id:record.projeto_id,date:record.data_inicial,status:record.status,groups:groups,version:Number(record.versao),calendarVersion:Array.isArray(data)?0:data.calendarVersion,measurement:Array.isArray(data)?null:data.measurement};
  return b6HydrateQuadro_(b6NormalizeCalendar_({projects:[q]}).projects[0]);
}
function b6Quadro_(id) { const r=unico_(b6Ler_(['Box6Quadros']).Box6Quadros,'projeto_id',id);if(!r)falhar_('SEM_QUADRO','Importe o MD para carregar o Box 6 deste projeto.');return r; }
function b6Audit_(c,id,type,before,after,note,target) {
  const afterObj=(target&&after&&typeof after==='object'&&!Array.isArray(after))?Object.assign({alvo:target},after):(after==null?{}:after);
  return {evento_id:Utilities.getUuid(),projeto_id:id,acao_id:'',autor_email:c.u.email,autor_nome:c.u.nome,data_hora:agora_(),tipo:'BOX6_'+type,valores_antes:b6Json_(before==null?{}:before),valores_depois:b6Json_(afterObj),comentario:note};
}
function b6AuditRequest_(c,id,type,before,after,note,target) {
  const ids=JSON.parse(ctxGetProp_('SHEET_IDS')||'{}');
  if(!Number.isInteger(ids.Historico))falhar_('BASE_INVALIDA','Histórico principal indisponível.');
  return {appendCells:{sheetId:ids.Historico,rows:[linha_(COLUNAS_.Historico,b6Audit_(c,id,type,before,after,note,target))],fields:'userEnteredValue'}};
}
function ativarBox6() { return resposta_(()=>comBloqueio_(()=>{
  if(typeof demoModoAtivo_==='function'&&demoModoAtivo_())falhar_('ACESSO_NEGADO','Ativação administrativa indisponível no modo demonstração.');
  const c=b6Contexto_();b6Gestao_(c);const cfg=configuracao_(),meta=Sheets.Spreadsheets.get(cfg.id,{fields:'sheets(properties)'}),ids={},requests=[];
  let next=Math.max(0,...meta.sheets.map(s=>s.properties.sheetId))+1;
  Object.keys(B6_COLS_).forEach(n=>{const existing=meta.sheets.find(s=>s.properties.title===n);if(existing){ids[n]=existing.properties.sheetId;const rows=Sheets.Spreadsheets.Values.batchGet(cfg.id,{ranges:["'"+n+"'!A1:AZ1"],valueRenderOption:'UNFORMATTED_VALUE'}).valueRanges[0].values||[];if(!rows.length||rows[0].length!==B6_COLS_[n].length||B6_COLS_[n].some((v,i)=>rows[0][i]!==v))falhar_('BASE_INVALIDA','Cabeçalho inesperado: '+n);}else{ids[n]=next++;requests.push({addSheet:{properties:{sheetId:ids[n],title:n,gridProperties:{rowCount:1000,columnCount:26,frozenRowCount:1}}}},{updateCells:{start:{sheetId:ids[n],rowIndex:0,columnIndex:0},rows:[linha_(B6_COLS_[n],Object.fromEntries(B6_COLS_[n].map(v=>[v,v])))],fields:'userEnteredValue'}});}});
  const props=PropertiesService.getScriptProperties();if(requests.length){const backup=SpreadsheetApp.openById(cfg.id).copy('Backup A3 antes do Box 6 '+agora_());props.setProperties({B6_LAST_BACKUP_ID:backup.getId()});Sheets.Spreadsheets.batchUpdate({requests:requests},cfg.id);invalidarCacheTabelas_();}
  props.setProperties({B6_SCHEMA_VERSION:'1',B6_SHEET_IDS:JSON.stringify(ids)});return {ativado:true};
})); }
function getBox6Bootstrap() { return resposta_(()=>{
  const c=b6Contexto_();
  const emDemo=typeof demoModoAtivo_==='function'&&demoModoAtivo_();
  if(c.u.perfil==='GESTAO'&&!emDemo) b6InicializarAutomatico_();
  const ready=ctxGetProp_('B6_SCHEMA_VERSION')==='1',records=ready?b6Ler_(['Box6Quadros']).Box6Quadros:[];
  const projects=c.t.Projetos.filter(p=>permissao_(c.u,p.projeto_id,c.t.Acessos)).map(p=>{const r=unico_(records,'projeto_id',p.projeto_id),q=b6ResumoQuadro_(r);return {id:p.projeto_id,code:p.fonte_codigo||p.projeto_id,name:p.nome,leader:p.lider_nome,permission:permissao_(c.u,p.projeto_id,c.t.Acessos),indicators:q?q.indicators:0,loaded:!!(q&&!q.invalid),version:q?q.version:null,invalid:!!(q&&q.invalid),error:(q&&q.error)||''};});
  return {user:c.u,ready:ready,projects:projects};
}); }
function b6QuadroComMeta_(c,q){
  const p=c&&c.access&&c.access.projeto;
  return b6FarolProject_(Object.assign(q,{
    code:(p&&p.fonte_codigo)||q.id,
    name:(p&&p.nome)||'',
    leader:(p&&p.lider_nome)||'',
    permission:(c&&c.access&&c.access.permissao)||'LEITURA'
  }));
}
function b6IdempCacheKey_(id,email,key){
  return 'b6k_'+b6Hash_(String(configuracao_().id)+'|'+String(id)+'|'+String(email)+'|'+String(key)).slice(0,40);
}
function b6CheckRepeat_(id,email,key,hash){
  let cache=null;
  try{cache=CacheService.getScriptCache();}catch(_e){}
  const ck=b6IdempCacheKey_(id,email,key);
  const cachedHash=cache?cache.get(ck):null;
  if(cachedHash){
    if(cachedHash!==hash)falhar_('CONFLITO','Esta atualização foi reenviada com conteúdo diferente.');
    return {repeated:true,ck:ck,cache:cache};
  }
  if(typeof CACHE_TABELAS_EXEC_==='object'&&CACHE_TABELAS_EXEC_&&Array.isArray(CACHE_TABELAS_EXEC_.Box6Historico)){
    const repeat=CACHE_TABELAS_EXEC_.Box6Historico.find(r=>r.projeto_id===id&&r.autor_email===email&&r.chave===key);
    if(repeat){
      if(repeat.payload_hash!==hash)falhar_('CONFLITO','Esta atualização foi reenviada com conteúdo diferente.');
      return {repeated:true,ck:ck,cache:cache};
    }
  }
  return {repeated:false,ck:ck,cache:cache};
}
function getBox6Projeto(id) { return resposta_(()=>{id=idValido_(id)||id;const c=b6Contexto_(id);return b6QuadroComMeta_(c,b6Dto_(b6Quadro_(id)));}); }
function getBox6Historico(id,cursor) { return resposta_(()=>{
  b6Contexto_(id);if(cursor!=null&&(!Number.isInteger(cursor)||cursor<1))falhar_('DADOS_INVALIDOS','Página inválida.');
  const all=b6Ler_(['Box6Historico']).Box6Historico.filter(r=>r.projeto_id===id&&(cursor==null||r._linha<cursor)).sort((a,b)=>b._linha-a._linha),chunk=all.slice(0,50);
  return {events:chunk.map(r=>({title:r.alvo,type:r.tipo,before:JSON.parse(r.antes_json),after:JSON.parse(r.depois_json),note:r.comentario,who:r.autor_nome,time:r.data_hora,version:Number(r.quadro_versao)})),cursor:all.length>50?chunk[chunk.length-1]._linha:null};
}); }
function b6Period_(v) { v=b6Text_(v,100,true);if(['__proto__','constructor','prototype'].includes(v))falhar_('DADOS_INVALIDOS','Nome de coluna inválido.');return v; }
function salvarBox6(id,op,p,expected,key) { return resposta_(()=>comBloqueio_(()=>{
  const c=b6Contexto_(id,true),ids=b6Ids_();if(!p||typeof p!=='object'||Array.isArray(p)||JSON.stringify(p).length>14000)falhar_('DADOS_INVALIDOS','Atualização inválida.');
  key=b6Text_(key,150,true);if(!/^[a-zA-Z0-9:_-]+$/.test(key))falhar_('DADOS_INVALIDOS','Identificador de atualização inválido.');
  const hash=b6Hash_({op:op,p:p,expected:expected}),repeatCheck=b6CheckRepeat_(id,c.u.email,key,hash);
  if(repeatCheck.repeated){const rq=b6Dto_(b6Quadro_(id));return {repeated:true,version:rq.version,quadro:b6QuadroComMeta_(c,rq)};}
  const record=b6Quadro_(id);conferirVersao_(record,expected);const q=b6Dto_(record),rawNote=b6Text_(p.reason,2000,op!=='CELL');let auditNote=rawNote||(op==='CELL'?'Atualização de medição':''),before,after,target;
  if(['HEADER','ADD_PERIOD'].includes(op))b6Gestao_(c);
  if(['ADD_ROW','ROW','ARCHIVE_ROW','RESTORE_ROW'].includes(op))b6EditarIndicadores_(c);
  if(['CELL','ROW','EXECUTION'].includes(op)){const selected=q.groups.flatMap(g=>g.rows).find(r=>r.id===p.row);if(selected&&selected.archived)falhar_('DADOS_INVALIDOS','Indicador descartado. Reative-o antes de alterar seus dados.');}
  if(op==='CELL'){
    const g=q.groups.find(g=>g.rows.some(r=>r.id===p.row)),r=g&&g.rows.find(r=>r.id===p.row),period=b6Period_(p.period);
    if(!r||(!b6VisibleColumns_(g).includes(period)&&!(g.outOfWindowPeriods||[]).includes(period)))falhar_('DADOS_INVALIDOS','Célula não encontrada.');
    if(/^\d{4}-\d{1,2}$/.test(period))b6MonthIndex_(period);
    if(p.sustainGoal!==undefined&&typeof p.sustainGoal!=='boolean')falhar_('DADOS_INVALIDOS','Opção de meta contínua inválida.');
    const value=b6Text_(p.value,5000),color=b6Text_(p.color,20,true),sustainGoal=p.sustainGoal===true;
    if(!B6_COLORS_.includes(color))falhar_('DADOS_INVALIDOS','Avaliação inválida.');
    before=r.values[period]||b6BlankCell_();after=Object.assign({},before,{value:value,color:color,note:rawNote});
    delete after.sustainedInherited;delete after.sustainedFrom;
    if(['KPI','PREDITIVA'].includes(g.kind)){
      const prevAnchor=b6PrimeiroMesRegistroProjeto_(q);
      const mode=String(p.evaluationMode||'AUTO');if(!['AUTO','MANUAL'].includes(mode))falhar_('DADOS_INVALIDOS','Modo de avaliação inválido.');
      if(mode==='MANUAL'&&!value.trim())falhar_('DADOS_INVALIDOS','Informe o resultado para a avaliação manual.');
      after.manualColor=before.manualColor||before.color||'neutral';after.evaluationMode=mode;
      if(mode==='MANUAL')after.manualAssessment={color:color,reason:rawNote,signature:b6FarolSignature_(r,id),who:c.u.nome,at:agora_()};else delete after.manualAssessment;
      r.values[period]=after;
      const nextAnchor=b6PrimeiroMesRegistroProjeto_(q);
      const evaluation=b6FarolCell_(r,after,id,period,undefined,nextAnchor);after.color=evaluation.color;after.evaluation=evaluation;
      if(sustainGoal){
        if(!String(value||'').trim()||evaluation.color!=='good')falhar_('DADOS_INVALIDOS','Só é possível manter na meta os meses seguintes quando o resultado do mês estiver avaliado como "Na meta".');
        after.sustained=true;after.sustainedBy=c.u.nome;after.sustainedAt=agora_();
      }else{
        delete after.sustained;delete after.sustainedBy;delete after.sustainedAt;
      }
      if(!rawNote){
        if(sustainGoal&&!before.sustained)auditNote='Meta alcançada em definitivo — mantida para os próximos meses';
        else if(!sustainGoal&&before.sustained)auditNote='Manutenção automática da meta desativada';
      }
      if(prevAnchor!==nextAnchor){
        const reeval=b6FarolProject_(q);
        q.groups=reeval.groups;
      }
    }else{
      if(sustainGoal)falhar_('DADOS_INVALIDOS','Manutenção automática de meta disponível apenas para KPIs e medidas preditivas.');
      delete after.sustained;delete after.sustainedBy;delete after.sustainedAt;
      r.values[period]=after;
    }
    target=r.name+' · '+b6MonthLabel_(period);
  }else if(op==='EXECUTION'){
    const change=b6RegistrarExecucao_(q,p);before=change.before;after=change.after;target=change.target;
  }else if(op==='ROW'){
    const r=q.groups.flatMap(g=>g.rows).find(r=>r.id===p.row);if(!r)falhar_('DADOS_INVALIDOS','Indicador não encontrado.');
    before={name:r.name,goal:r.goal,base:r.base,status:r.status,farolRule:r.farolRule||{}};
    after={name:b6Text_(p.name===undefined?r.name:p.name,4000,true),goal:b6Text_(p.goal===undefined?r.goal:p.goal,4000),base:b6Text_(p.base===undefined?r.base:p.base,4000),status:b6Text_(p.status===undefined?r.status:p.status,1000),farolRule:b6FarolChangedRule_(id,r,p.goal===undefined?r.goal:b6Text_(p.goal,4000),p.farolRule)};Object.assign(r,after);target=r.name;
  }else if(op==='ARCHIVE_ROW'||op==='RESTORE_ROW'){
    const r=q.groups.flatMap(g=>g.rows).find(r=>r.id===p.row);if(!r)falhar_('DADOS_INVALIDOS','Indicador não encontrado.');
    const archived=op==='ARCHIVE_ROW';if(!!r.archived===archived)falhar_('DADOS_INVALIDOS',archived?'Indicador já descartado.':'Indicador já está ativo.');
    before={id:r.id,name:r.name,archived:!!r.archived,archiveInfo:r.archiveInfo||null};
    r.archived=archived;r.archiveInfo=archived?{at:agora_(),by:c.u.nome,reason:rawNote}:Object.assign({},r.archiveInfo||{},{restoredAt:agora_(),restoredBy:c.u.nome,restoreReason:rawNote});
    after={id:r.id,name:r.name,archived:r.archived,archiveInfo:r.archiveInfo};target=r.name;
  }else if(op==='HEADER'){
    before={date:q.date,status:q.status};after={date:b6Text_(p.date,100),status:b6Text_(p.status,1000)};Object.assign(q,after);target='Dados do Box 6';
  }else if(op==='ADD_ROW'){
    if(!['KPI','PREDITIVA'].includes(p.kind))falhar_('DADOS_INVALIDOS','Grupo inválido.');let g=q.groups.find(g=>g.kind===p.kind);
    if(!g){g={kind:p.kind,periods:b6MonthRange_(q.measurement.start,q.measurement.end),referencePeriods:[],rows:[]};q.groups.push(g);}if(g.rows.length>=100)falhar_('LIMITE','Limite de indicadores atingido.');
    after={id:Utilities.getUuid(),name:b6Text_(p.name,4000,true),goal:b6Text_(p.goal,4000),base:b6Text_(p.base,4000),status:b6Text_(p.status,1000),linkedAction:'',values:Object.fromEntries(b6VisibleColumns_(g).map(k=>[k,b6BlankCell_()]))};if(['KPI','PREDITIVA'].includes(p.kind))after.farolRule=b6FarolChangedRule_(id,{name:after.name,goal:''},after.goal,p.farolRule);g.rows.push(after);before='Sem linha';target='Novo indicador';
  }else falhar_('DADOS_INVALIDOS','Operação inválida.');
  if(JSON.stringify(before)===JSON.stringify(after))falhar_('DADOS_INVALIDOS','Nenhuma alteração foi feita.');
  const version=Number(record.versao)+1,now=agora_(),next=Object.assign({},record,{data_inicial:q.date,status:q.status,grupos_json:b6Stored_(q),versao:version,atualizado_em:now,atualizado_por:c.u.email});
  const event={evento_id:Utilities.getUuid(),projeto_id:id,quadro_versao:version,tipo:op,alvo:target,antes_json:b6Json_(before),depois_json:b6Json_(after),comentario:auditNote,autor_email:c.u.email,autor_nome:c.u.nome,data_hora:now,chave:key,payload_hash:hash};
  Sheets.Spreadsheets.batchUpdate({requests:[{updateCells:{start:{sheetId:ids.Box6Quadros,rowIndex:record._linha,columnIndex:0},rows:[linha_(B6_COLS_.Box6Quadros,next)],fields:'userEnteredValue'}},{appendCells:{sheetId:ids.Box6Historico,rows:[linha_(B6_COLS_.Box6Historico,event)],fields:'userEnteredValue'}},b6AuditRequest_(c,id,op,before,after,auditNote,target)]},configuracao_().id);
  if(repeatCheck.cache){try{repeatCheck.cache.put(repeatCheck.ck,hash,21600);}catch(_e){}}
  invalidarCacheTabelas_();
  q.version=version;
  if(typeof govSincronizarAposMutacaoOperacional_==='function')govSincronizarAposMutacaoOperacional_();
  return {version:version,quadro:b6QuadroComMeta_(c,b6HydrateQuadro_(q))};
})); }

const B6_FONTES_ = {
  "demo-a3-01": "A3-01",
  "demo-a3-02": "A3-02",
  "demo-a3-03": "A3-03",
  "demo-a3-04": "A3-04",
  "demo-a3-05": "A3-05",
  "demo-a3-06": "A3-06",
  "demo-a3-07": "A3-07"
};
function b6Parse_(md,c) {
  md=b6Text_(md,700000,true);const projects={},seen=[],parts=md.replace(/\r/g,'').split(/^## /m).slice(1);let count=0;
  parts.forEach(section=>{
    const pdf=(section.match(/https:\/\/drive\.google\.com\/file\/d\/([^/]+)\//)||[])[1],id=B6_FONTES_[pdf];
    if(!id||seen.includes(pdf))falhar_('DADOS_INVALIDOS','Fonte desconhecida ou repetida no MD.');seen.push(pdf);
    const base=unico_(c.t.Projetos,'projeto_id',id);if(!base)falhar_('BASE_INVALIDA','Projeto da fonte ausente na plataforma: '+id);
    const actual=(String(base.fonte_url).match(/\/file\/d\/([^/]+)\//)||[])[1];if(actual&&B6_FONTES_[actual]!==id)falhar_('BASE_INVALIDA','O vínculo do PDF diverge da base: '+id);
    const p=projects[id]||(projects[id]={id:id,date:'',status:'',groups:[],sourceIds:[]});p.sourceIds.push(pdf);
    const head=section.split('###')[0],dm=head.match(/(?:DATA INICIAL:|Data inicial:)\s*(?:\*\*)?(\d{2}\/\d{2}\/\d{4})/i),dates=head.match(/\b\d{2}\/\d{2}\/\d{4}\b/g);
    if(dm)p.date=dm[1];else if(dates&&!head.includes('Data fim:'))p.date=dates[0];const sm=head.match(/STATUS:\s*([^.;\n*]+)/i);if(sm)p.status=sm[1].trim();
    section.split(/^### /m).slice(1).forEach(chunk=>{
      const subtitle=chunk.split('\n')[0];if(!/preditiv|kpi|métrica|metrica/i.test(subtitle))return;
      const lines=chunk.split('\n').map(s=>s.trim()).filter(s=>s.startsWith('|'));if(lines.length<2)return;
      const cells=s=>s.replace(/^\||\|$/g,'').split('|').map(v=>v.trim()),headers=cells(lines[0]);
      const goal=headers.findIndex(v=>['Objetivo','Meta'].includes(v)),baseline=headers.findIndex(v=>v.startsWith('Baseline')),extra=headers.findIndex(v=>v.includes('Ação vinculada')),status=headers.findIndex(v=>v==='Status'),kind=/preditiv/i.test(subtitle)?'PREDITIVA':'KPI';
      const indices=headers.map((v,i)=>i).filter(i=>![0,goal,baseline,extra,status].includes(i)),periods=indices.map(i=>b6Period_(headers[i]));
      if(id==='A3-09'&&!periods.length)for(let i=1;i<=12;i++)periods.push('Mês '+i);
      if(id==='A3-29')periods.push('Setembro','Outubro','Novembro','Dezembro','Janeiro','Fevereiro','Março','Abril','Maio','Junho');
      let g=p.groups.find(g=>g.kind===kind&&JSON.stringify(g.periods)===JSON.stringify(periods));if(!g){g={kind:kind,periods:periods,rows:[]};p.groups.push(g);}
      lines.slice(2).forEach(line=>{const v=cells(line);if(!v[0])return;const values={};indices.forEach(i=>values[headers[i]]={value:v[i]||'',nature:'A confirmar',color:'neutral',note:''});periods.forEach(k=>{if(!Object.prototype.hasOwnProperty.call(values,k))values[k]={value:'',nature:'A confirmar',color:'neutral',note:''};});
        const r={name:v[0],goal:goal<0?'':v[goal]||'',base:baseline<0?'':v[baseline]||'',status:status<0?'':v[status]||'',linkedAction:extra<0?'':v[extra]||'',values:values};
        if(id==='A3-18'&&g.rows.some(old=>['name','goal','base','status','values'].every(k=>JSON.stringify(old[k])===JSON.stringify(r[k]))))return;
        r.id=id+'-r'+p.groups.reduce((n,g)=>n+g.rows.length,0);g.rows.push(r);count++;
      });
    });
  });
  if(seen.length!==Object.keys(B6_FONTES_).length||Object.keys(projects).length!==30)falhar_('DADOS_INVALIDOS','Selecione o MD completo dos 30 projetos, com suas 31 fontes.');
  Object.values(projects).forEach(p=>{if(!p.groups.length)p.groups=[{kind:'KPI',periods:[],rows:[]},{kind:'PREDITIVA',periods:[],rows:[]}];p.hash=b6Hash_({date:p.date,status:p.status,groups:p.groups,sourceIds:p.sourceIds.slice().sort()});b6Json_(p.groups);});
  return {projects:Object.values(projects),sources:seen.length,count:count};
}
function analisarBox6(md) { return resposta_(()=>{
  if(typeof demoModoAtivo_==='function'&&demoModoAtivo_())falhar_('ACESSO_NEGADO','Importação de MD indisponível no modo demonstração.');
  const c=b6Contexto_();b6Gestao_(c);const data=b6Parse_(md,c);
  return {sources:data.sources,count:data.count,projects:data.projects.map(p=>{const b=unico_(c.t.Projetos,'projeto_id',p.id);return {id:p.id,name:b.nome,leader:b.lider_nome,indicators:p.groups.reduce((n,g)=>n+g.rows.length,0)};})};
}); }
function importarBox6(md) { return resposta_(()=>comBloqueio_(()=>{
  if(typeof demoModoAtivo_==='function'&&demoModoAtivo_())falhar_('ACESSO_NEGADO','Importação de MD indisponível no modo demonstração.');
  const c=b6Contexto_();b6Gestao_(c);const data=b6Parse_(md,c),ids=b6Ids_(),stored=b6Ler_(['Box6Quadros']).Box6Quadros,requests=[],now=agora_();let added=0;
  data.projects.forEach(p=>{const old=unico_(stored,'projeto_id',p.id);if(old){if(old.origem_hash!==p.hash)falhar_('CONFLITO','A fonte mudou para '+p.id+'. O quadro existente foi preservado.');return;}
    const next={projeto_id:p.id,data_inicial:p.date,status:p.status,grupos_json:b6Stored_(b6NormalizeCalendar_({projects:[p]}).projects[0]),origem_hash:p.hash,versao:1,atualizado_em:now,atualizado_por:c.u.email};
    requests.push({appendCells:{sheetId:ids.Box6Quadros,rows:[linha_(B6_COLS_.Box6Quadros,next)],fields:'userEnteredValue'}},b6AuditRequest_(c,p.id,'IMPORTACAO',null,{indicadores:p.groups.reduce((n,g)=>n+g.rows.length,0)},'Quadro inicial do Box 6 incluído na plataforma.'));added++;
  });if(requests.length){Sheets.Spreadsheets.batchUpdate({requests:requests},configuracao_().id);invalidarCacheTabelas_();}return {added:added,projects:data.projects.length,indicators:data.count};
})); }

/** Inicialização interna; não depende de uma chamada extra no navegador. */
function b6InicializarAutomatico_() {
  const ready=PropertiesService.getScriptProperties().getProperty('B6_SCHEMA_VERSION')==='1';
  if(ready){
    const records=b6Ler_(['Box6Quadros']).Box6Quadros;
    if(typeof b6AberturaPreparada_==='function'&&b6AberturaPreparada_(ready,records))return;
    if([...new Set(Object.values(B6_FONTES_))].every(id=>records.some(r=>r.projeto_id===id))){b6MigrarCalendario_();return;}
  }
  const preparado=ativarBox6();
  if(!preparado.ok)falhar_(preparado.error.code,preparado.error.message);
  const md=Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(B6_AUTOMATICO_GZIP_),'application/gzip')).getDataAsString('UTF-8');
  const resultado=importarBox6(md);
  if(!resultado.ok)falhar_(resultado.error.code,resultado.error.message);
  b6MigrarCalendario_();
}
function b6Clone_(v){return JSON.parse(JSON.stringify(v));}
const B6_MONTH_LABELS_=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function b6MonthIndex_(value){
  const m=/^(\d{4})-(\d{2})$/.exec(String(value));
  if(!m||Number(m[1])<2000||Number(m[1])>2100||Number(m[2])<1||Number(m[2])>12)falhar_('DADOS_INVALIDOS','Informe um mês válido entre 2000 e 2100.');
  return Number(m[1])*12+Number(m[2])-1;
}
function b6MonthKey_(index){return Math.floor(index/12)+'-'+String(index%12+1).padStart(2,'0');}
function b6MonthLabel_(key){if(!/^\d{4}-\d{2}$/.test(key))return /m[eê]s.*\ba\b.*m[eê]s/i.test(key)?'Período consolidado':key;const i=b6MonthIndex_(key);return B6_MONTH_LABELS_[i%12]+'/'+String(Math.floor(i/12)).slice(-2);}
function b6MonthRange_(start,end){
  const a=b6MonthIndex_(start),b=b6MonthIndex_(end);
  if(b<a)falhar_('DADOS_INVALIDOS','O fim da medição deve ser igual ou posterior ao início.');
  if(b-a+1>48)falhar_('DADOS_INVALIDOS','Escolha um intervalo de até 48 meses.');
  return Array.from({length:b-a+1},(_,i)=>b6MonthKey_(a+i));
}
function b6BlankCell_(){return {value:'',nature:'A confirmar',color:'neutral',note:''};}
function b6NormalizeCalendar_(data){
  data.projects.forEach(p=>{
    if(p.calendarVersion===2)return;
    p.measurement={start:'2026-07',end:'2027-02'};
    p.groups.forEach(g=>{
      const source=g.periods.slice();g.sourcePeriods=source;g.referencePeriods=[];
      let year=2026,last=-1;
      const mapping=source.map(label=>{
        const text=label.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
        const explicit=/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?\s*\/\s*(\d{2}|\d{4})\b/.exec(text);
        if(explicit){const mo=B6_MONTH_LABELS_.indexOf(explicit[1]);year=Number(explicit[2])<100?2000+Number(explicit[2]):Number(explicit[2]);last=mo;return b6MonthKey_(year*12+mo);}
        if(/mes\s*\d+\s*a\s*mes\s*\d+/.test(text)){g.referencePeriods.push(label);return label;}
        const name=/^(?:mes\s+\d+\s+)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:\s|$)/.exec(text);
        if(name){const mo=B6_MONTH_LABELS_.indexOf(name[1].slice(0,3));if(last>=0&&mo<last)year++;last=mo;return b6MonthKey_(year*12+mo);}
        const relative=/^mes\s*(\d+)(?:\s|$)/.exec(text);
        if(relative)return b6MonthKey_(b6MonthIndex_('2026-07')+Number(relative[1])-1);
        g.referencePeriods.push(label);return label;
      });
      g.rows.forEach(r=>{
        r.sourceValues=b6Clone_(r.values);const values={};
        source.forEach((label,i)=>{
          const target=mapping[i],v=b6Clone_(r.values[label]||b6BlankCell_());
          if(!values[target]||(!values[target].value&&v.value))values[target]=v;
          else if(v.value&&JSON.stringify(values[target])!==JSON.stringify(v)){
            const reference='Registro '+label;if(!g.referencePeriods.includes(reference))g.referencePeriods.push(reference);values[reference]=v;
          }
        });
        r.values=values;
      });
      g.periods=b6MonthRange_(p.measurement.start,p.measurement.end);
      g.rows.forEach(r=>g.periods.forEach(k=>{if(!r.values[k])r.values[k]=b6BlankCell_();}));
    });
    p.calendarVersion=2;
  });
  return data;
}
function b6VisibleColumns_(g){return [...(g.referencePeriods||[]),...g.periods];}
function b6IsBlankCell_(v){
  return !v||v.sustainedInherited||(!v.value&&(!v.color||v.color==='neutral')&&!v.note&&(!v.nature||v.nature==='A confirmar')&&!v.execution&&!v.sustained);
}
function b6CompactCell_(v){
  const out={};
  if(v.sustainedInherited)return out;
  if(v.value)out.value=v.value;
  if(v.color&&v.color!=='neutral')out.color=v.color;
  if(v.note)out.note=v.note;
  if(v.nature&&v.nature!=='A confirmar')out.nature=v.nature;
  if(v.execution)out.execution=v.execution;
  if(v.manualColor)out.manualColor=v.manualColor;
  if(v.evaluationMode)out.evaluationMode=v.evaluationMode;
  if(v.manualAssessment)out.manualAssessment=v.manualAssessment;
  if(v.sustained===true){out.sustained=true;if(v.sustainedBy)out.sustainedBy=v.sustainedBy;if(v.sustainedAt)out.sustainedAt=v.sustainedAt;}
  return out;
}
function b6HydrateCell_(v){
  return Object.assign(b6BlankCell_(),v&&typeof v==='object'?v:{});
}
function b6HydrateQuadro_(q){
  if(!q||!Array.isArray(q.groups))return q;
  const allOutPeriods=new Set();
  let totalOutCount=0;
  q.groups.forEach(g=>{
    const visible=new Set(b6VisibleColumns_(g));
    const groupOutPeriods=new Set();
    let groupOutCount=0;
    (g.rows||[]).forEach(r=>{
      const vals={};
      Object.entries(r.values||{}).forEach(([k,v])=>{
        const cell=b6HydrateCell_(v);
        vals[k]=cell;
        if(!r.archived&&!visible.has(k)&&!cell.sustainedInherited&&(String(cell.value||'').trim()!==''||!!cell.execution)){
          groupOutPeriods.add(k);
          allOutPeriods.add(k);
          groupOutCount++;
          totalOutCount++;
        }
      });
      b6VisibleColumns_(g).forEach(k=>{if(!vals[k])vals[k]=b6BlankCell_();});
      r.values=vals;
      if(r.sourceValues||Array.isArray(g.sourcePeriods)){
        const src={};
        Object.entries(r.sourceValues||{}).forEach(([k,v])=>{src[k]=b6HydrateCell_(v);});
        (g.sourcePeriods||[]).forEach(k=>{if(!src[k])src[k]=b6BlankCell_();});
        r.sourceValues=src;
      }
    });
    g.outOfWindowPeriods=Array.from(groupOutPeriods).sort();
    g.outOfWindowCount=groupOutCount;
  });
  q.outOfWindowPeriods=Array.from(allOutPeriods).sort();
  q.outOfWindowCount=totalOutCount;
  return q;
}
function b6Stored_(q){
  const groups=(q.groups||[]).map(g=>({
    kind:g.kind,
    periods:g.periods||[],
    sourcePeriods:g.sourcePeriods||[],
    referencePeriods:g.referencePeriods||[],
    rows:(g.rows||[]).map(r=>{
      const values={},sourceValues={};
      Object.entries(r.values||{}).forEach(([k,v])=>{if(!b6IsBlankCell_(v))values[k]=b6CompactCell_(v);});
      Object.entries(r.sourceValues||{}).forEach(([k,v])=>{if(!b6IsBlankCell_(v))sourceValues[k]=b6CompactCell_(v);});
      const row={id:r.id,name:r.name,goal:r.goal,base:r.base,status:r.status,linkedAction:r.linkedAction,values:values};
      if(Object.keys(sourceValues).length)row.sourceValues=sourceValues;
      if(r.farolRule&&Object.keys(r.farolRule).length)row.farolRule=r.farolRule;
      if(r.archived)row.archived=true;
      if(r.archiveInfo)row.archiveInfo=r.archiveInfo;
      return row;
    })
  }));
  return b6Json_({calendarVersion:2,measurement:q.measurement,groups:groups},q.id);
}

function b6Requests_(c,record,q,type,before,after,note,key,hash){
  const ids=b6Ids_(),version=Number(record.versao)+1,now=agora_();
  const next=Object.assign({},record,{data_inicial:q.date,status:q.status,grupos_json:b6Stored_(q),versao:version,atualizado_em:now,atualizado_por:c.u.email});
  const event={evento_id:Utilities.getUuid(),projeto_id:record.projeto_id,quadro_versao:version,tipo:type,alvo:type==='PERIOD'?'Período de medição':'Padronização do calendário',antes_json:b6Json_(before),depois_json:b6Json_(after),comentario:note,autor_email:c.u.email,autor_nome:c.u.nome,data_hora:now,chave:key,payload_hash:hash};
  return [{updateCells:{start:{sheetId:ids.Box6Quadros,rowIndex:record._linha,columnIndex:0},rows:[linha_(B6_COLS_.Box6Quadros,next)],fields:'userEnteredValue'}},{appendCells:{sheetId:ids.Box6Historico,rows:[linha_(B6_COLS_.Box6Historico,event)],fields:'userEnteredValue'}},b6AuditRequest_(c,record.projeto_id,type,before,after,note)];
}
function b6MigrarCalendario_(){
  return comBloqueio_(()=>{
    const c=b6Contexto_();b6Gestao_(c);
    const records=b6Ler_(['Box6Quadros']).Box6Quadros.filter(r=>{let data;try{data=JSON.parse(r.grupos_json);}catch(e){return false;}return Array.isArray(data)||(data&&data.calendarVersion!==2);});
    if(!records.length)return;
    const requests=[];
    records.forEach(record=>{
      const q=b6Dto_(record),old=JSON.parse(record.grupos_json),groups=Array.isArray(old)?old:old.groups;
      requests.push(...b6Requests_(c,record,q,'CALENDAR',{periodos:groups.map(g=>g.periods)},{start:q.measurement.start,end:q.measurement.end},'Padronização dos meses. Valores anteriores preservados; meses fora do intervalo apenas ocultos.','calendar-v2-'+record.projeto_id+'-'+record.versao,'calendar-v2'));
    });
    const cfg=configuracao_(),backup=SpreadsheetApp.openById(cfg.id).copy('Backup A3 antes da padronização Box 6 '+agora_());
    PropertiesService.getScriptProperties().setProperties({B6_LAST_CALENDAR_BACKUP_ID:backup.getId()});
    Sheets.Spreadsheets.batchUpdate({requests:requests},cfg.id);
    invalidarCacheTabelas_();
  });
}
function salvarPeriodoBox6(id,p,expected,key){
  return resposta_(()=>comBloqueio_(()=>{
    const c=b6Contexto_(id,true);b6EditarPeriodo_(c);
    if(!p||typeof p!=='object'||Array.isArray(p)||JSON.stringify(p).length>14000)falhar_('DADOS_INVALIDOS','Período inválido.');
    const start=b6Text_(p.start,7,true),end=b6Text_(p.end,7,true),months=b6MonthRange_(start,end),note=b6Text_(p.reason,2000,true);
    if(!['PROJECT','ALL'].includes(p.scope))falhar_('DADOS_INVALIDOS','Escopo inválido.');
    if(p.scope==='ALL')b6Gestao_(c);
    if(!expected||typeof expected!=='object'||Array.isArray(expected)||JSON.stringify(expected).length>14000)falhar_('DADOS_INVALIDOS','Versões inválidas.');
    key=b6Text_(key,150,true);if(!/^[a-zA-Z0-9:_-]+$/.test(key))falhar_('DADOS_INVALIDOS','Identificador inválido.');
    const hash=b6Hash_({id:id,op:'PERIOD',p:p,expected:expected}),repeatCheck=b6CheckRepeat_(id,c.u.email,key,hash);
    if(repeatCheck.repeated){const rq=b6Dto_(b6Quadro_(id));return {repeated:true,changed:0,quadro:b6QuadroComMeta_(c,rq),scope:p.scope};}
    const stored=b6Ler_(['Box6Quadros']).Box6Quadros;
    const targets=p.scope==='ALL'?stored.filter(r=>c.t.Projetos.some(x=>x.projeto_id===r.projeto_id)):[b6Quadro_(id)];
    if(!targets.some(r=>r.projeto_id===id))falhar_('SEM_QUADRO','Quadro não encontrado.');
    targets.forEach(record=>{autorizarProjeto_(c.u,record.projeto_id,c.t,true);conferirVersao_(record,expected[record.projeto_id]);});
    const items=targets.map(record=>({record:record,q:b6Dto_(record)}));
    if(!items.some(x=>x.q.measurement.start!==start||x.q.measurement.end!==end))falhar_('DADOS_INVALIDOS','Nenhuma alteração foi feita.');
    const requests=[],versions={};let changed=0,activeQuadro=null;
    items.filter(x=>x.record.projeto_id===id||x.q.measurement.start!==start||x.q.measurement.end!==end).forEach(({record,q})=>{
      const before=Object.assign({},q.measurement);q.measurement={start:start,end:end};
      q.groups.forEach(g=>{g.periods=months.slice();g.rows.forEach(r=>months.forEach(k=>{if(!r.values[k])r.values[k]=b6BlankCell_();}));});
      requests.push(...b6Requests_(c,record,q,'PERIOD',before,q.measurement,note,key,hash));changed++;
      q.version=Number(record.versao)+1;
      versions[record.projeto_id]=q.version;
      if(record.projeto_id===id)activeQuadro=b6QuadroComMeta_(c,b6HydrateQuadro_(q));
    });
    Sheets.Spreadsheets.batchUpdate({requests:requests},configuracao_().id);
    if(repeatCheck.cache){try{repeatCheck.cache.put(repeatCheck.ck,hash,21600);}catch(_e){}}
    invalidarCacheTabelas_();
    if(typeof govSincronizarAposMutacaoOperacional_==='function')govSincronizarAposMutacaoOperacional_();
    return {changed:changed,quadro:activeQuadro,versions:versions,scope:p.scope,measurement:{start:start,end:end}};
  }));
}

const B6_AUTOMATICO_GZIP_ = 'H4sIAAAAAAACCu2XzW7jRgzH734KAkaA5OD1t+PNTXWyhVsn68YuemY0tEysNFRnRu6i0KEP0RcoeijSe5/Ab9InKWYkO97e1oBRF9kLQcwAEsn5Df+cZhOiPrSg04W/f/kVosJJhts/tr8LKIKlYUwoA4JbsjnG67A6WWOGSixQBhPMcmncRssIpg/TyTSa3UCn2+6M2r1Ob9RYLKPl94sbuMsAtcKMtJPGO9GObmDtXG5v2m1leENvEpEkpTexZO0Vp9RWbUWZtLDf6nTbG6afGo1mswnfzqe2UcJUK45RiYES7skhlPAVWkpZE5TwTZG2eyMoIUqkchbkKud9UTsPsglOo4RWqwWfYRslLGYRZNtnxaEe6EgrDrlBLMaQ443AQw8uF/MrKKE7hrUYtFDCI63IbP/UMSOw5pgxhRLGvQtvx96+Df7bYbDXF1BWed+TYoUW5oYUO96gr0K1+N+UICoUOzGMYClDjWmohNpnJzkZjFn8zmWN2NU+s2HH2+vgj4cHeY+CHdd512z2Apt3K465/vqdJpNsnx3HCARLSikj54PZ18eHM0fW22e2cMsJO2R7YlB7ZwfqLdtcND9xygoVfXIqimCFMVlQdXXg8uJqV/3XTWrvWFL7gdQ5KiOaf941UoF3afEx9IpFkZuqVVgg+JpNWL2zTn4sCJbb51hzfOqG2j87TieibZHJrql++GENuZjAZ42np6876IStV05n/1g6B4HOR1LFXuEfyRl8wnQtXs2n2jpMPbZ/kedzsqb4Q8rW1R00BPddgVU3OTGlg7OjdEaoYMkZHYi/oVwsV/WMU7SWIPKo9kDxF8kfHIvqsEJVHLHZN9KpdpRyQtqR//U96sKRrvbmhjakg/JTBo+U+DhOrvjDs2M0ejkPFIj3F3glThKz/W3FsexbaiX43U7n1Sv+8FhQR//uqXLQJhTBjGPyP62eBwTTLE9Ru5c31oNsxMJc/EhwYlpH56f7Rbabh0AhGHEI+ctN3h1fPZgOXz2mo2MxvQ6Y1ip+OJm+10+CRrFO9tMn0EFofmadRdVrysTE5uSUXv8vdD/95F5nhScxDygOhl+k3xP3eaj+A2nkqeSJEgAA';

/** Farol automático de KPI v1 — tolerância relativa de 10%.
 * Motor puro: não grava dados, não envia mensagens e preserva o farol manual
 * na projeção. Integrar à leitura e à gravação do Box 6 após conferir o código
 * vigente. Regras explícitas por indicador têm precedência sobre o texto.
 */
function b6FarolNorm_(value) {
  return String(value == null ? '' : value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g,' ').trim().toLowerCase();
}
function b6FarolNumber_(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? {value:text,unit:''} : null;
  let s=String(text==null?'':text).trim().replace(/\u00a0/g,' ');
  s=s.replace(/h\s*\/\s*semana$/i,' horas/semana');
  const m=s.match(/^(?:(R\$)\s*)?([+-]?(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?))\s*(%|dias?|horas?\/semana|horas?|minutos?|unidades?|itens?|entregas?)?$/i);
  if(!m||m[1]&&m[3])return null;
  let n=m[2];if(n.includes(','))n=n.replace(/\./g,'').replace(',','.');else if(/^[+-]?\d{1,3}(?:\.\d{3})+$/.test(n))n=n.replace(/\./g,'');
  const v=Number(n);if(!Number.isFinite(v))return null;
  const raw=b6FarolNorm_(m[1]||m[3]||'');
  const unit=raw==='r$'?'BRL':raw==='%'?'%':/^dia/.test(raw)?'dia':raw==='horas/semana'?'hora/semana':/^hora/.test(raw)?'hora':/^minuto/.test(raw)?'minuto':raw?'quantidade':'';
  return {value:v,unit:unit};
}
function b6NormDirection_(dir) {
  const raw = String(dir == null ? '' : dir).trim();
  if (!raw) return '';
  const low = raw.toLowerCase();
  if (low === 'gte' || low === 'maior_melhor') return 'gte';
  if (low === 'lte' || low === 'menor_melhor') return 'lte';
  return raw;
}
function b6ResolveGovCfg_(govCfgOpt) {
  if (govCfgOpt !== undefined) return govCfgOpt;
  if (typeof govCarregarConfigAtiva_ === 'function') {
    try { return govCarregarConfigAtiva_(false); } catch (_) { return null; }
  }
  return null;
}
function b6ParseFiniteNonNeg_(val) {
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0 ? (val === 0 ? 0 : val) : null;
  if (typeof val !== 'string') return null;
  const s = val.trim().replace(/%$/, '').trim();
  if (!s) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? (n === 0 ? 0 : n) : null;
}
function b6ParseToleranceRatio_(val) {
  const n = b6ParseFiniteNonNeg_(val);
  if (n === null) return null;
  return (typeof val === 'string' && /%\s*$/.test(val)) ? n / 100 : n;
}
function b6ExtractParamMap_(govCfg) {
  if (!govCfg || typeof govCfg !== 'object') return {};
  if (govCfg.paramMap && typeof govCfg.paramMap === 'object') return govCfg.paramMap;
  if (govCfg.validacao && govCfg.validacao.paramMap && typeof govCfg.validacao.paramMap === 'object') return govCfg.validacao.paramMap;
  if (Array.isArray(govCfg.parametros)) {
    const pm = {};
    govCfg.parametros.forEach(p => { if (p && p.chave) pm[String(p.chave).trim()] = p.valor; });
    return pm;
  }
  return govCfg;
}
function b6IsValidMonthKey_(pk) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(pk == null ? '' : pk).trim());
  if (!m) return false;
  const y = Number(m[1]);
  return y >= 2000 && y <= 2100;
}
function b6MonthOffsetSafe_(anchorKey, periodKey) {
  const a = /^(\d{4})-(\d{2})$/.exec(String(anchorKey || ''));
  const b = /^(\d{4})-(\d{2})$/.exec(String(periodKey || ''));
  if (!a || !b) return null;
  return (Number(b[1]) * 12 + Number(b[2]) - 1) - (Number(a[1]) * 12 + Number(a[2]) - 1);
}
function b6PrimeiroMesRegistroProjeto_(quadro, extraPeriodOpt, hasExtraValueOpt) {
  let minFilled = '';
  if (quadro && Array.isArray(quadro.groups)) {
    const evalGroups = quadro.groups.filter(g => ['KPI', 'PREDITIVA'].includes(g.kind));
    const groupsToScan = evalGroups.length ? evalGroups : quadro.groups;
    groupsToScan.forEach(g => {
      (g.rows || []).forEach(r => {
        if (!r || r.archived) return;
        Object.entries(r.values || {}).forEach(([k, cell]) => {
          if (!b6IsValidMonthKey_(k)) return;
          if (!cell || cell.sustainedInherited || String(cell.value == null ? '' : cell.value).trim() === '') return;
          if (!minFilled || k < minFilled) minFilled = k;
        });
      });
    });
  }
  const extra = String(extraPeriodOpt == null ? '' : extraPeriodOpt).trim();
  if (hasExtraValueOpt && b6IsValidMonthKey_(extra) && (!minFilled || extra < minFilled)) {
    minFilled = extra;
  }
  if (minFilled) return minFilled;
  const start = quadro && quadro.measurement ? String(quadro.measurement.start || '').trim() : '';
  if (b6IsValidMonthKey_(start)) return start;
  if (b6IsValidMonthKey_(extra)) return extra;
  return null;
}
function b6RampPolicySnapshot_(govCfgOpt, anchorMonthOpt) {
  const govCfg = b6ResolveGovCfg_(govCfgOpt);
  const pm = b6ExtractParamMap_(govCfg);
  const tolMes1 = b6ParseFiniteNonNeg_(pm.B6_TOLERANCIA_MES_1);
  const tolMes2 = b6ParseFiniteNonNeg_(pm.B6_TOLERANCIA_MES_2);
  const tolPadrao = b6ParseFiniteNonNeg_(pm.B6_TOLERANCIA_PADRAO);
  return {
    anchorMonth: b6IsValidMonthKey_(anchorMonthOpt) ? String(anchorMonthOpt).trim() : null,
    mes1Pct: tolMes1 !== null ? tolMes1 : 35,
    mes2Pct: tolMes2 !== null ? tolMes2 : 18,
    padraoPct: tolPadrao !== null ? tolPadrao : 10
  };
}
function b6ToleranciaDetalhes_(periodKey, govCfgOpt, anchorMonthOpt) {
  const policy = b6RampPolicySnapshot_(govCfgOpt, anchorMonthOpt);
  const anchor = policy.anchorMonth || '2026-06';
  const pk = String(periodKey == null ? '' : periodKey).trim();
  if (!pk) return { pct: policy.padraoPct, stage: 'STANDARD', anchorMonth: policy.anchorMonth, periodInvalid: false };
  if (!b6IsValidMonthKey_(pk)) {
    return {
      pct: policy.padraoPct,
      stage: 'FALLBACK_NON_MONTHLY',
      anchorMonth: policy.anchorMonth,
      periodInvalid: /^\d{4}-\d{1,2}$/.test(pk)
    };
  }
  const offset = b6MonthOffsetSafe_(anchor, pk);
  if (offset === null) return { pct: policy.padraoPct, stage: 'STANDARD', anchorMonth: anchor, periodInvalid: false };
  if (offset <= 0) return { pct: policy.mes1Pct, stage: 'RAMP_1', offset: 0, anchorMonth: anchor, periodInvalid: false };
  if (offset === 1) return { pct: policy.mes2Pct, stage: 'RAMP_2', offset: 1, anchorMonth: anchor, periodInvalid: false };
  return { pct: policy.padraoPct, stage: 'STANDARD', offset: offset, anchorMonth: anchor, periodInvalid: false };
}
function b6ToleranciaCompetencia_(periodKey, govCfgOpt, anchorMonthOpt) {
  return b6ToleranciaDetalhes_(periodKey, govCfgOpt, anchorMonthOpt).pct;
}
function b6FindMetaOverride_(project, row, govCfg) {
  if (!govCfg || !row || !row.id) return null;
  const pid = project != null ? String(project) : String(row.project || row.projeto_id || '');
  const rid = String(row.id);
  if (govCfg.metadadosBox6Map && typeof govCfg.metadadosBox6Map === 'object') {
    const byComposite = pid ? govCfg.metadadosBox6Map[pid + '||' + rid] : null;
    if (byComposite) return byComposite;
    if (govCfg.metadadosBox6Map[rid]) return govCfg.metadadosBox6Map[rid];
  }
  if (Array.isArray(govCfg.metadadosBox6)) {
    return govCfg.metadadosBox6.find(m => m && m.ativo !== false && String(m.indicador_id || '') === rid && (!pid || !m.projeto_id || String(m.projeto_id) === pid)) || null;
  }
  return null;
}
function b6ExplicitToleranceDetails_(project, row, govCfgOpt) {
  const govCfg = b6ResolveGovCfg_(govCfgOpt);
  const metaOv = b6FindMetaOverride_(project, row, govCfg);
  if (metaOv) {
    const metaCandidates = [
      metaOv.tolerancia_relativa_pct,
      metaOv.tolerancia_amarelo_pct,
      metaOv.tolerancia_override,
      metaOv.toleranceRelPct
    ];
    for (let i = 0; i < metaCandidates.length; i++) {
      const parsed = b6ParseFiniteNonNeg_(metaCandidates[i]);
      if (parsed !== null) return { pct: parsed, source: 'EXPLICIT_META' };
    }
  }
  if (row && typeof row === 'object') {
    const rowCandidates = [
      row.tolerancia_override,
      row.tolerancia_relativa_pct,
      row.tolerancia_amarelo_pct,
      row.toleranceRelPct
    ];
    for (let i = 0; i < rowCandidates.length; i++) {
      const parsed = b6ParseFiniteNonNeg_(rowCandidates[i]);
      if (parsed !== null) return { pct: parsed, source: 'EXPLICIT_ROW' };
    }
    const rawRule = !row._b6RuleResolved && row.farolRule && typeof row.farolRule === 'object' ? row.farolRule : null;
    if (rawRule) {
      const rulePctCandidates = [
        rawRule.tolerancia_override,
        rawRule.tolerancia_relativa_pct,
        rawRule.tolerancia_amarelo_pct,
        rawRule.toleranceRelPct
      ];
      for (let i = 0; i < rulePctCandidates.length; i++) {
        const parsed = b6ParseFiniteNonNeg_(rulePctCandidates[i]);
        if (parsed !== null) return { pct: parsed, source: 'EXPLICIT_ROW' };
      }
      if (rawRule.toleranceExplicit === true) {
        const relRatio = b6ParseToleranceRatio_(rawRule.toleranceRelative);
        if (relRatio !== null) return { pct: relRatio * 100, source: 'EXPLICIT_ROW' };
      }
    }
  }
  return null;
}
function b6ExplicitTolerancePct_(project, row, govCfgOpt) {
  const det = b6ExplicitToleranceDetails_(project, row, govCfgOpt);
  return det ? det.pct : null;
}
function b6RuntimeToleranceInfo_(row, periodKey, govCfgOpt, projectOpt, anchorMonthOpt) {
  const govCfg = b6ResolveGovCfg_(govCfgOpt);
  const explicit = b6ExplicitToleranceDetails_(projectOpt, row, govCfg);
  if (explicit) {
    return {
      pct: explicit.pct,
      source: explicit.source,
      anchorMonth: b6IsValidMonthKey_(anchorMonthOpt) ? String(anchorMonthOpt).trim() : null,
      periodInvalid: false
    };
  }
  const det = b6ToleranciaDetalhes_(periodKey, govCfg, anchorMonthOpt);
  return {
    pct: det.pct,
    source: det.stage,
    anchorMonth: det.anchorMonth,
    periodInvalid: !!det.periodInvalid
  };
}
function b6RuntimeTolerancePct_(row, periodKey, govCfgOpt, projectOpt, anchorMonthOpt) {
  return b6RuntimeToleranceInfo_(row, periodKey, govCfgOpt, projectOpt, anchorMonthOpt).pct;
}
function b6FarolGoal_(goal, rule) {
  rule=rule||{};
  let s=b6FarolNorm_(goal),direction=b6NormDirection_(rule.direction||''),deadline='',strict=false;
  if(direction&&!['gte','lte'].includes(direction))return {error:'Sentido de melhoria inválido.'};
  const timed=s.match(/\s+ate\s+((?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\/?\d{2,4}|\d{2}\/\d{2}\/\d{4})$/);
  if(timed){deadline=timed[1];s=s.slice(0,timed.index).trim();}
  let fromText='';
  const prefix=s.match(/^(>=|≥|<=|≤|>|<|pelo menos\s+|no minimo\s+|minimo\s*:?\s*|no maximo\s+|maximo\s*:?\s*|reduzir para\s+|aumentar para\s+)/);
  if(prefix){const x=prefix[0];strict=x==='>'||x==='<';fromText=/^(<=|≤|<|no maximo|maximo|reduzir para)/.test(x)?'lte':'gte';s=s.slice(x.length).trim();}
  if(direction&&fromText&&direction!==fromText)return {error:'Sentido configurado diverge do objetivo escrito.'};
  direction=direction||fromText;
  if(/% dos meses$/.test(s))s=s.replace(/ dos meses$/,'');
  const hasRuleTarget=rule.target!==undefined&&rule.target!==null&&String(rule.target).trim()!=='';
  let target=b6FarolNumber_(hasRuleTarget?rule.target:s);
  if(!target&&hasRuleTarget&&/^(?:zero|0)(?:\s+[a-z_/-]+(?:\s+[a-z_/-]+){0,3})?$/.test(b6FarolNorm_(rule.target))){
    target={value:0,unit:''};
    if(!direction)direction='lte';
  }
  if(!target&&!hasRuleTarget&&/^(?:zero|0)(?:\s+[a-z_/-]+(?:\s+[a-z_/-]+){0,3})?$/.test(s)){
    target={value:0,unit:''};
    if(!direction)direction='lte';
  }
  if(target&&hasRuleTarget&&!target.unit&&!rule.unit){
    const goalNum=b6FarolNumber_(s);
    if(goalNum&&goalNum.unit)target.unit=goalNum.unit;
  }
  if(!target)return {error:'Objetivo não contém uma meta numérica simples.'};
  if(!direction)return {error:'Definir se maior ou menor é melhor.'};
  if(rule.unit){if(target.unit&&target.unit!==rule.unit)return {error:'Unidade configurada diverge da meta.'};target.unit=rule.unit;}
  const tolerance=(rule.zeroTolerance===null||rule.zeroTolerance==='')?undefined:rule.zeroTolerance;
  if(tolerance!==undefined&&(typeof tolerance!=='number'||!Number.isFinite(tolerance)||tolerance<0))return {error:'Tolerância absoluta inválida para meta zero.'};
  return {direction:direction,strict:strict,target:target.value,unit:target.unit,zeroTolerance:tolerance,deadline:deadline};
}
function b6FarolSingle_(goal,result,rule) {
  const fail=reason=>({color:'neutral',source:'AUTO_V1',label:'Sem avaliação automática',reason:reason});
  const g=b6FarolGoal_(goal,rule);if(g.error)return fail(g.error);
  let r=b6FarolNumber_(result);
  if(!r&&g.target===0&&!g.unit&&result!=null){
    const rn=b6FarolNorm_(result);
    if(/^zero(?:\s+[a-z_/-]+(?:\s+[a-z_/-]+){0,3})?$/.test(rn))r={value:0,unit:''};
    else{const rm=rn.match(/^([+-]?\d+(?:[.,]\d+)?)\s+[a-z_/-]+(?:\s+[a-z_/-]+){0,2}$/);if(rm){const rv=Number(rm[1].replace(',','.'));if(Number.isFinite(rv))r={value:rv,unit:''};}}
  }
  if(!r)return fail('Resultado vazio ou formato não numérico.');
  // Unidade ausente no resultado pode herdar a unidade explícita do objetivo.
  // Resultado com unidade explícita exige unidade compatível no objetivo.
  if(r.unit&&r.unit!==g.unit)return fail('Unidades incompatíveis entre objetivo e resultado.');
  const delta=g.direction==='gte'?g.target-r.value:r.value-g.target;
  const epsilon=Number.EPSILON*8*Math.max(1,Math.abs(g.target),Math.abs(r.value));
  const met=g.strict?delta < -epsilon:delta<=epsilon;
  const parsedTolRel=rule?b6ParseToleranceRatio_(rule.toleranceRelative):null;
  const tolRel=parsedTolRel!==null?parsedTolRel:0.10;
  const hasZeroTol=g.target===0&&g.zeroTolerance!==undefined;
  const allowed=g.target===0?(hasZeroTol?g.zeroTolerance:0):Math.abs(g.target)*tolRel;
  const near=!met&&delta<=allowed+epsilon,color=met?'good':near?'warn':'bad';
  const distance=met?0:g.target===0?null:Math.max(0,delta)/Math.abs(g.target)*100;
  const label=met?'Na meta':near?'Próximo da meta':'Fora da meta';
  const zeroSuffix=g.target===0
    ?(hasZeroTol?' · tolerância absoluta '+allowed:' · meta zero sem tolerância absoluta configurada (rampa relativa não aplicável)')
    :'';
  const periodWarn=rule&&rule._tolerancePeriodInvalid?' · Atenção: competência com formato inválido (aplicada tolerância padrão).':'';
  const out={color:color,source:'AUTO_V1',label:label,target:g.target,result:r.value,unit:g.unit,direction:g.direction,toleranceRelative:tolRel,distancePercent:distance,exceeded:met&&delta < -epsilon,deadline:g.deadline,
    reason:label+' · resultado '+r.value+(g.unit?' '+g.unit:'')+' · meta '+(g.direction==='gte'?(g.strict?'> ':'≥ '):(g.strict?'< ':'≤ '))+g.target+(g.unit?' '+g.unit:'')+(distance!==null?' · distância desfavorável '+Math.max(0,distance).toFixed(2)+'%':zeroSuffix)+(g.deadline?' · objetivo final até '+g.deadline:'')+periodWarn};
  if(rule&&rule._toleranceSource)out.toleranceSource=rule._toleranceSource;
  if(rule&&rule._rampAnchorMonth)out.rampAnchorMonth=rule._rampAnchorMonth;
  if(rule&&rule._tolerancePeriodInvalid)out.warning='Competência com formato inválido; aplicada tolerância padrão.';
  return out;
}
function b6FarolParts_(text) {
  const s=String(text==null?'':text).trim();
  // Somente componentes enumerados explicitamente: 1 - ... / 2 - ...
  if(!/^\d+\s*[-–:]\s*/.test(s))return null;
  const out={},parts=s.split(/\s*\/\s*(?=\d+\s*[-–:])/);
  for(let i=0;i<parts.length;i++){
    const m=parts[i].match(/^(\d+)\s*[-–:]\s*(.+)$/);
    if(!m||Object.prototype.hasOwnProperty.call(out,m[1]))return null;
    out[m[1]]=m[2];
  }
  return Object.keys(out).length>1?out:null;
}
function b6FarolComposite_(goals,results,rule) {
  const fail=reason=>({color:'neutral',source:'AUTO_V1',label:'Sem avaliação automática',reason:reason});
  if(!goals||!results||JSON.stringify(Object.keys(goals).sort())!==JSON.stringify(Object.keys(results).sort()))return fail('Objetivos e resultados precisam ter os mesmos componentes numerados.');
  const baseRule=rule||{};
  const baseTolRel=b6ParseToleranceRatio_(baseRule.toleranceRelative);
  const parts=Object.keys(goals).map(k=>{
    const compOv=(baseRule.components&&typeof baseRule.components==='object'&&baseRule.components[k])||{};
    const compRule=Object.assign({},baseRule,compOv);
    const ovTolRel=b6ParseToleranceRatio_(compOv.toleranceRelative);
    if(ovTolRel!==null)compRule.toleranceRelative=ovTolRel;
    else if(baseTolRel!==null)compRule.toleranceRelative=baseTolRel;
    else delete compRule.toleranceRelative;
    const compPctCandidates=[compOv.tolerancia_override,compOv.tolerancia_relativa_pct,compOv.tolerancia_amarelo_pct,compOv.toleranceRelPct];
    for(let i=0;i<compPctCandidates.length;i++){
      const cp=b6ParseFiniteNonNeg_(compPctCandidates[i]);
      if(cp!==null){compRule.toleranceRelative=cp/100;break;}
    }
    return {key:k,evaluation:b6FarolSingle_(goals[k],results[k],compRule)};
  });
  if(parts.some(p=>p.evaluation.color==='neutral'))return Object.assign(fail('Há componente sem regra ou resultado válido.'),{components:parts});
  const color=parts.some(p=>p.evaluation.color==='bad')?'bad':parts.some(p=>p.evaluation.color==='warn')?'warn':'good';
  return {color:color,source:'AUTO_V1',label:color==='good'?'Na meta':color==='warn'?'Próximo da meta':'Fora da meta',reason:'Pior classificação entre os componentes; todos precisam atingir suas metas para o verde.',components:parts};
}
function b6FarolStructuralRule_(rule, explicitPctOpt) {
  if(!rule||typeof rule!=='object'||Array.isArray(rule))return {};
  const out={};
  let explicitPct=explicitPctOpt!==undefined&&explicitPctOpt!==null?b6ParseFiniteNonNeg_(explicitPctOpt):null;
  if(explicitPct===null){
    const candidates=[rule.explicitTolerancePct,rule.tolerancia_override,rule.tolerancia_relativa_pct,rule.tolerancia_amarelo_pct,rule.toleranceRelPct];
    for(let i=0;i<candidates.length;i++){
      const p=b6ParseFiniteNonNeg_(candidates[i]);
      if(p!==null){explicitPct=p;break;}
    }
    if(explicitPct===null&&rule.toleranceExplicit===true){
      const r=b6ParseToleranceRatio_(rule.toleranceRelative);
      if(r!==null)explicitPct=r*100;
    }
  }
  Object.keys(rule).forEach(k=>{
    if(k==='toleranceRelative'||k==='toleranceRelPct'||k==='tolerancia_override'||k==='tolerancia_relativa_pct'||k==='tolerancia_amarelo_pct'||k==='explicitTolerancePct'||k==='toleranceExplicit'||k==='_toleranceSource'||k==='_rampAnchorMonth'||k==='_tolerancePeriodInvalid'||k==='_b6RuleResolved')return;
    const v=rule[k];
    if(v===undefined||v===null||v==='')return;
    if(k==='direction'){
      const d=b6NormDirection_(v);
      if(d)out.direction=d;
      return;
    }
    if(k==='components'&&typeof v==='object'&&!Array.isArray(v)){
      const comps={};
      Object.keys(v).forEach(ck=>{
        const cv=v[ck];
        comps[ck]=(cv&&typeof cv==='object'&&!Array.isArray(cv))?b6FarolStructuralRule_(cv):cv;
      });
      out.components=comps;
      return;
    }
    out[k]=v;
  });
  if(explicitPct!==null)out.explicitTolerancePct=explicitPct;
  return out;
}
function b6CanonicalJson_(val) {
  if(val===null||typeof val!=='object')return JSON.stringify(val);
  if(Array.isArray(val))return '['+val.map(b6CanonicalJson_).join(',')+']';
  const keys=Object.keys(val).filter(k=>val[k]!==undefined).sort();
  return '{'+keys.map(k=>JSON.stringify(k)+':'+b6CanonicalJson_(val[k])).join(',')+'}';
}
function b6ResolveBaseRule_(project,row,govCfg) {
  row=row||{};
  const pid=project!=null&&project!==''?String(project):String(row.project||row.projeto_id||'');
  const computed=b6FarolEffectiveRule_(pid,row,govCfg);
  if(row.farolEffectiveRule&&typeof row.farolEffectiveRule==='object'){
    if(!pid){
      const merged=Object.assign({},row.farolEffectiveRule,computed);
      if(!computed.direction&&row.farolEffectiveRule.direction)merged.direction=b6NormDirection_(row.farolEffectiveRule.direction);
      return merged;
    }
    if(!computed.direction&&row.farolEffectiveRule.direction){
      computed.direction=b6NormDirection_(row.farolEffectiveRule.direction);
    }
  }
  return computed;
}
function b6FarolEvaluate_(row,value,periodKeyOpt,govCfgOpt,anchorMonthOpt) {
  row=row||{};
  let rule;
  if(row._b6RuleResolved){
    rule=Object.assign({},row.farolRule||{});
  }else{
    const govCfg=b6ResolveGovCfg_(govCfgOpt);
    const pid=String(row.project||row.projeto_id||'');
    const baseRule=b6ResolveBaseRule_(pid,row,govCfg);
    const tolInfo=b6RuntimeToleranceInfo_(row,periodKeyOpt,govCfg,pid,anchorMonthOpt);
    rule=Object.assign({},baseRule,{toleranceRelative:Math.max(0,Number(tolInfo.pct))/100,_toleranceSource:tolInfo.source,_rampAnchorMonth:tolInfo.anchorMonth,_tolerancePeriodInvalid:tolInfo.periodInvalid});
  }
  const goals=b6FarolParts_(row.goal),results=b6FarolParts_(value);
  if(!goals&&!results)return b6FarolSingle_(row.goal,value,rule);
  return b6FarolComposite_(goals,results,rule);
}
function b6FarolSignature_(row,project,govCfgOpt){
  row=row||{};
  const govCfg=b6ResolveGovCfg_(govCfgOpt);
  const effRule=b6ResolveBaseRule_(project,row,govCfg);
  const explicitPct=b6ExplicitTolerancePct_(project,row,govCfg);
  return JSON.stringify([b6FarolNorm_(row.goal),b6FarolStructuralRule_(effRule,explicitPct)]);
}
function b6FarolSignatureMatches_(storedSig,row,project,govCfgOpt){
  if(typeof storedSig!=='string'||!storedSig)return false;
  row=row||{};
  const govCfg=b6ResolveGovCfg_(govCfgOpt);
  let parsed=null;
  try{parsed=JSON.parse(storedSig);}catch(_e){parsed=null;}
  if(!Array.isArray(parsed)||parsed.length!==2||typeof parsed[0]!=='string'||!parsed[1]||typeof parsed[1]!=='object'||Array.isArray(parsed[1])){
    return storedSig===b6FarolSignature_(row,project,govCfg);
  }
  const effRule=b6ResolveBaseRule_(project,row,govCfg);
  const explicitPct=b6ExplicitTolerancePct_(project,row,govCfg);
  if(b6FarolNorm_(parsed[0])!==b6FarolNorm_(row.goal))return false;
  return b6CanonicalJson_(b6FarolStructuralRule_(parsed[1]))===b6CanonicalJson_(b6FarolStructuralRule_(effRule,explicitPct));
}
function b6FarolCell_(row,cell,project,periodKeyOpt,govCfgOpt,anchorMonthOpt){
  row=row||{};
  cell=cell||{};
  const govCfg=b6ResolveGovCfg_(govCfgOpt);
  const baseRule=b6ResolveBaseRule_(project,row,govCfg);
  const tolInfo=b6RuntimeToleranceInfo_(row,periodKeyOpt,govCfg,project,anchorMonthOpt);
  const evalRule=Object.assign({},baseRule,{toleranceRelative:Math.max(0,Number(tolInfo.pct))/100,_toleranceSource:tolInfo.source,_rampAnchorMonth:tolInfo.anchorMonth,_tolerancePeriodInvalid:tolInfo.periodInvalid});
  const automatic=b6FarolEvaluate_(Object.assign({},row,{farolRule:evalRule,_b6RuleResolved:true}),cell.value,periodKeyOpt,govCfg,anchorMonthOpt);
  if(!String(cell.value==null?'':cell.value).trim())return automatic;
  const a=cell.manualAssessment;
  const active=cell.evaluationMode==='MANUAL'&&(a?b6FarolSignatureMatches_(a.signature,row,project,govCfg):['good','warn','bad'].includes(cell.manualColor||cell.color));
  const legacy=!cell.evaluationMode&&automatic.color==='neutral'&&['good','warn','bad'].includes(cell.manualColor||cell.color);
  if(active||legacy){const color=(active&&a)?a.color:(cell.manualColor||cell.color),label=({good:'Na meta',warn:'Próximo da meta',bad:'Fora da meta',neutral:'Sem avaliação'})[color]||'Sem avaliação';
    const manualReason=(active&&a&&a.reason)?'Avaliação manual: '+a.reason:(active?'Avaliação manual sem observação.':'Avaliação manual anterior preservada.');
    return {color:color,source:active?'MANUAL':'MANUAL_LEGACY',label:label+' · manual',reason:manualReason+' · Cálculo automático: '+automatic.reason,automatic:automatic};}
  if(cell.evaluationMode==='MANUAL'&&a&&!active)automatic.reason+=' · Avaliação manual anterior desativada após mudança do objetivo ou regra.';
  return automatic;
}
function b6FarolChangedRule_(id,row,goal,p){
  const previous=b6FarolEffectiveRule_(id,row),rule=Object.assign({},b6FarolRuleInput_(p,row.farolRule));
  const parsed=b6FarolGoal_(goal,{});
  if(!rule.direction&&!parsed.direction&&previous.direction)rule.direction=previous.direction;
  const check=b6FarolGoal_(goal,rule);
  if(check.error==='Definir se maior ou menor é melhor.'||check.error==='Sentido configurado diverge do objetivo escrito.')falhar_('DADOS_INVALIDOS',check.error+' Selecione o sentido no indicador para recalcular os resultados.');
  return rule;
}
function b6ApplyRowSustain_(row,projectId,govCfg,anchorMonth){
  if(!row||!row.values||typeof row.values!=='object')return;
  const keys=Object.keys(row.values);
  keys.filter(k=>!b6IsValidMonthKey_(k)).forEach(k=>{
    const cell=row.values[k];if(!cell||typeof cell!=='object')return;
    const evaluation=b6FarolCell_(row,cell,projectId,k,govCfg,anchorMonth);
    cell.manualColor=cell.manualColor||cell.color||'neutral';
    cell.color=evaluation.color;cell.evaluation=evaluation;
  });
  const monthKeys=keys.filter(k=>b6IsValidMonthKey_(k)).sort();
  let activeSustain=null;
  monthKeys.forEach(month=>{
    const cell=row.values[month];if(!cell||typeof cell!=='object')return;
    const hasRealValue=!cell.sustainedInherited&&String(cell.value==null?'':cell.value).trim()!=='';
    if(hasRealValue){
      const evaluation=b6FarolCell_(row,cell,projectId,month,govCfg,anchorMonth);
      cell.manualColor=cell.manualColor||cell.color||'neutral';
      cell.color=evaluation.color;cell.evaluation=evaluation;
      if(evaluation.color==='good'){
        if(cell.sustained===true){
          activeSustain={from:month,value:cell.value,evaluation:evaluation};
          cell.evaluation=Object.assign({},evaluation,{sustainedOrigin:true,label:evaluation.label+' · contínua'});
        }
      }else{
        activeSustain=null;
      }
      return;
    }
    if(activeSustain){
      const originEval=activeSustain.evaluation||{};
      const isManual=String(originEval.source||'').startsWith('MANUAL');
      const existingExec=cell.execution;
      const projected=Object.assign(b6BlankCell_(),{
        value:activeSustain.value,
        nature:'Meta mantida',
        color:'good',
        note:'Meta alcançada em '+b6MonthLabel_(activeSustain.from)+' e mantida automaticamente.',
        sustainedInherited:true,
        sustainedFrom:activeSustain.from,
        evaluation:{
          color:'good',
          source:originEval.source||'AUTO_V1',
          label:(isManual?'Na meta · manual · mantida':'Na meta · mantida'),
          reason:'Meta alcançada em '+b6MonthLabel_(activeSustain.from)+' ('+activeSustain.value+') e mantida para os meses seguintes.'+(originEval.reason?' · Origem: '+originEval.reason:''),
          sustainedFrom:activeSustain.from,
          sustainedInherited:true
        }
      });
      if(existingExec)projected.execution=existingExec;
      row.values[month]=projected;
    }else if(cell.sustainedInherited){
      const existingExec=cell.execution;
      const blank=b6BlankCell_();
      if(existingExec)blank.execution=existingExec;
      const evaluation=b6FarolCell_(row,blank,projectId,month,govCfg,anchorMonth);
      blank.manualColor='neutral';blank.color=evaluation.color;blank.evaluation=evaluation;
      row.values[month]=blank;
    }else{
      const evaluation=b6FarolCell_(row,cell,projectId,month,govCfg,anchorMonth);
      cell.manualColor=cell.manualColor||cell.color||'neutral';
      cell.color=evaluation.color;cell.evaluation=evaluation;
    }
  });
}
function b6FarolProject_(quadro,govCfgOpt) {
  // Projeção para DTO: abrange meses preenchidos sem reescrever os registros
  // manuais. O resultado exibido será sempre recalculado pela regra vigente.
  const govCfg=b6ResolveGovCfg_(govCfgOpt);
  const copy=JSON.parse(JSON.stringify(quadro));
  const anchorMonth=b6PrimeiroMesRegistroProjeto_(copy);
  copy.rampAnchorMonth=anchorMonth;
  copy.rampPolicy=b6RampPolicySnapshot_(govCfg,anchorMonth);
  (copy.groups||[]).filter(g=>['KPI','PREDITIVA'].includes(g.kind)).forEach(g=>(g.rows||[]).forEach(r=>{
    r.farolEffectiveRule=b6FarolEffectiveRule_(copy.id,r,govCfg);
    b6ApplyRowSustain_(r,copy.id,govCfg,anchorMonth);
  }));
  return copy;
}

const B6_FAROL_INITIAL_RULES_ = [{"project":"A3-01","name":"SLA médio de atendimento corretivo N2 (SP)","goal":"18 horas","direction":"lte"},{"project":"A3-01","name":"Disponibilidade operacional de faces digitais (%)","goal":"98%","direction":"gte"},{"project":"A3-02","name":"Consumo médio kWh por face digital","goal":"140 kWh","direction":"lte"},{"project":"A3-03","name":"Lead Time médio de reposição classe A","goal":"12 dias","direction":"lte"},{"project":"A3-04","name":"Aderência ao checklist fotográfico digital (%)","goal":"100%","direction":"gte"},{"project":"A3-05","name":"Cumprimento da rota preventiva semanal (%)","goal":"95%","direction":"gte"},{"project":"A3-06","name":"Lead Time médio de licenciamento municipal","goal":"45 dias","direction":"lte"},{"project":"A3-07","name":"Equipes certificadas no onboarding digital (%)","goal":"100%","direction":"gte"}];
function b6FarolEffectiveRule_(project,row,govCfgOpt){
  row=row||{};
  const pid=project!=null&&project!==''?String(project):String(row.project||row.projeto_id||'');
  const govCfg=b6ResolveGovCfg_(govCfgOpt);
  const tolPadraoPct=b6ToleranciaCompetencia_(undefined,govCfg);
  const metaOv=b6FindMetaOverride_(pid,row,govCfg);
  const found=B6_FAROL_INITIAL_RULES_.find(x=>x.project===pid&&b6FarolNorm_(x.name)===b6FarolNorm_(row.name)&&b6FarolNorm_(x.goal)===b6FarolNorm_(row.goal));
  const out=Object.assign({},found?{direction:found.direction}:{},row.farolRule&&typeof row.farolRule==='object'?row.farolRule:{});
  if(out.direction)out.direction=b6NormDirection_(out.direction);
  if(metaOv&&(metaOv.sentido_meta||metaOv.sentido_meta_override))out.direction=b6NormDirection_(metaOv.sentido_meta||metaOv.sentido_meta_override);
  if(metaOv&&metaOv.meta_numerica_override!==undefined&&metaOv.meta_numerica_override!==null&&String(metaOv.meta_numerica_override).trim()!==''){
    const mn=b6FarolNumber_(metaOv.meta_numerica_override);
    if(mn){
      out.target=mn.value;
      if(mn.unit&&!out.unit)out.unit=mn.unit;
    }else if(/^(?:zero|0)(?:\s+[a-z_/-]+(?:\s+[a-z_/-]+){0,3})?$/.test(b6FarolNorm_(metaOv.meta_numerica_override))){
      out.target=0;
      if(!out.direction)out.direction='lte';
    }
  }
  if(metaOv&&metaOv.tolerancia_zero_abs!==null&&metaOv.tolerancia_zero_abs!==undefined&&String(metaOv.tolerancia_zero_abs).trim()!==''){
    const z=b6ParseFiniteNonNeg_(metaOv.tolerancia_zero_abs);
    if(z!==null)out.zeroTolerance=z;
  }
  const explicitDetails=b6ExplicitToleranceDetails_(pid,row,govCfg);
  const tolPct=explicitDetails!==null?explicitDetails.pct:tolPadraoPct;
  out.toleranceRelative=Math.max(0,Number(tolPct))/100;
  if(explicitDetails!==null){
    out.explicitTolerancePct=explicitDetails.pct;
    out.toleranceExplicit=true;
  }else{
    delete out.explicitTolerancePct;
    delete out.toleranceExplicit;
  }
  return out;
}
function b6FarolRuleInput_(p,existing){
  if(p===undefined){
    const ex=existing&&typeof existing==='object'?Object.assign({},existing):{};
    if(ex.toleranceExplicit!==true)delete ex.toleranceRelative;
    return ex;
  }
  if(!p||typeof p!=='object'||Array.isArray(p))falhar_('DADOS_INVALIDOS','Regra de farol inválida.');
  const direction=b6NormDirection_(p.direction||'');
  if(!['','gte','lte'].includes(direction))falhar_('DADOS_INVALIDOS','Sentido do indicador inválido.');
  const out={};if(direction)out.direction=direction;
  if(p.zeroTolerance!==undefined&&p.zeroTolerance!==null&&p.zeroTolerance!==''){
    const n=Number(String(p.zeroTolerance).replace(',','.'));
    if(!Number.isFinite(n)||n<0)falhar_('DADOS_INVALIDOS','Tolerância de meta zero deve ser não negativa.');
    out.zeroTolerance=n;
  }
  return out;
}
