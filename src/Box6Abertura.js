/** Abre o Box 6 em uma chamada; reutiliza autenticação e regras do módulo existente. */
function getBox6Abertura(id) { return resposta_(()=>{
  id=idValido_(id)||id;
  const c=b6Contexto_(id);
  const emDemo=typeof demoModoAtivo_==='function'&&demoModoAtivo_();
  let ready=ctxGetProp_('B6_SCHEMA_VERSION')==='1';
  let records=ready?b6Ler_(['Box6Quadros']).Box6Quadros:[];
  if(c.u.perfil==='GESTAO'&&!emDemo&&!b6AberturaPreparada_(ready,records)){
    b6InicializarAutomatico_();
    ready=ctxGetProp_('B6_SCHEMA_VERSION')==='1';
    records=ready?b6Ler_(['Box6Quadros']).Box6Quadros:[];
  }
  const projects=c.t.Projetos.filter(p=>permissao_(c.u,p.projeto_id,c.t.Acessos)).map(p=>{
    const r=unico_(records,'projeto_id',p.projeto_id),q=b6ResumoQuadro_(r);
    return {id:p.projeto_id,code:p.fonte_codigo||p.projeto_id,name:p.nome,leader:p.lider_nome,permission:permissao_(c.u,p.projeto_id,c.t.Acessos),indicators:q?q.indicators:0,loaded:!!(q&&!q.invalid),version:q?q.version:null,invalid:!!(q&&q.invalid),error:(q&&q.error)||''};
  });
  const boot={user:c.u,ready:ready,projects:projects};
  if(!ready)return {boot:boot,quadro:null};
  const record=unico_(records,'projeto_id',id);
  if(!record)falhar_('SEM_QUADRO','Importe o MD para carregar o Box 6 deste projeto.');
  return {boot:boot,quadro:b6QuadroComMeta_(c,b6Dto_(record))};
}); }
function b6AberturaPreparada_(ready,records){
  if(!ready)return false;
  if(![...new Set(Object.values(B6_FONTES_))].every(id=>records.some(r=>r.projeto_id===id)))return false;
  return records.every(r=>{
    let data;try{data=JSON.parse(r.grupos_json);}catch(e){return true;}
    return !Array.isArray(data)&&data&&data.calendarVersion===2;
  });
}
