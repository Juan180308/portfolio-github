const F2_CATALOGO_ = [{"id":"FIN-DEMO-CAMPO","project":"A3-01","name":"Triagem automatizada: horas operacionais liberadas","type":"HORAS_MES","nature":"CAPACIDADE_LIBERADA","params":[{"key":"horas_liberadas_meta","label":"Horas mensais liberadas previstas","value":110,"kind":"number","unit":"h/mês","required":true},{"key":"custo_hora","label":"Custo-hora médio técnico","value":62,"kind":"number","unit":"R$/h","required":true}],"inputs":[{"key":"periodos","label":"Meses equivalentes do período","value":null,"kind":"number","unit":"mês","required":true},{"key":"horas_antes_medidas","label":"Horas no modelo anterior no período comparável","value":null,"kind":"number","unit":"h","required":true},{"key":"horas_medidas","label":"Horas após automação no mesmo período","value":null,"kind":"number","unit":"h","required":true}],"formula":"(Horas antes da automação − horas após a automação) × custo-hora médio − custos incrementais.","refs":[{"arquivo":"Memoria_Calculo_Impacto_OOH_Demo.xlsx","aba":"A3-01 Triagem","celulas":["B4","C4","D4"],"dados":[{"celula":"B4","ref":"B4","value":"110","type":null,"formula":null},{"celula":"C4","ref":"C4","value":"62","type":null,"formula":null},{"celula":"D4","ref":"D4","value":"81840","type":null,"formula":"B4*C4*12"}]}],"issues":["Modelo fictício criado exclusivamente para demonstração pública de portfólio."],"period":"ANUAL","reference":81840,"checks":["Confirmar escopo fictício comparável entre períodos.","Validar ausência de custos ocultos de implantação.","Confirmar inexistência de dupla contagem entre projetos demo."],"original":"Memoria_Calculo_Impacto_OOH_Demo.xlsx"},{"id":"FIN-DEMO-ENERGIA","project":"A3-02","name":"Telemetria preditiva: economia de energia em painéis","type":"GASTO","nature":"DESPESA_EVITADA","params":[{"key":"base_mensal","label":"Gasto mensal de referência em energia","value":48000,"kind":"number","unit":"R$/mês","required":true},{"key":"reducao_meta","label":"Redução-meta de consumo","value":0.15,"kind":"rate","unit":"proporção 0–1","required":true}],"inputs":[{"key":"periodos","label":"Meses equivalentes do período","value":null,"kind":"number","unit":"mês","required":true},{"key":"gasto_real","label":"Gasto energético apurado no período","value":null,"kind":"number","unit":"R$","required":true}],"formula":"Gasto mensal de referência × meses equivalentes − gasto energético efetivo − custos incrementais.","refs":[{"arquivo":"Memoria_Calculo_Impacto_OOH_Demo.xlsx","aba":"A3-02 Energia","celulas":["B6","C6","D6"],"dados":[{"celula":"B6","ref":"B6","value":"48000","type":null,"formula":null},{"celula":"C6","ref":"C6","value":"0.15","type":null,"formula":null},{"celula":"D6","ref":"D6","value":"86400","type":null,"formula":"B6*C6*12"}]}],"issues":["Premissas fictícias validadas para demonstração interativa de apuração e aprovação."],"period":"ANUAL","reference":86400,"checks":["Conferir base tarifária comparável nos circuitos monitorados.","Validar custos de sensores e conectividade no período.","Confirmar exclusividade da atribuição ao projeto A3-02."],"original":"Memoria_Calculo_Impacto_OOH_Demo.xlsx"},{"id":"FIN-DEMO-ESTOQUE","project":"A3-03","name":"Padronização de suprimentos: CAPEX evitado em reposição","type":"CAPEX","nature":"CAPEX_EVITADO","params":[{"key":"base_elegivel","label":"Volume anual elegível de reposição técnica","value":1400000,"kind":"number","unit":"R$","required":true},{"key":"saving_meta","label":"Percentual-meta de saving","value":0.08,"kind":"rate","unit":"proporção 0–1","required":true}],"inputs":[{"key":"base_comparavel","label":"CAPEX de referência para o mesmo lote","value":null,"kind":"number","unit":"R$","required":true},{"key":"gasto_real","label":"CAPEX efetivamente incorrido no lote","value":null,"kind":"number","unit":"R$","required":true}],"formula":"CAPEX de referência comparável − CAPEX incorrido − custos adicionais.","refs":[{"arquivo":"Memoria_Calculo_Impacto_OOH_Demo.xlsx","aba":"A3-03 Suprimentos","celulas":["B8","C8","D8"],"dados":[{"celula":"B8","ref":"B8","value":"1400000","type":null,"formula":null},{"celula":"C8","ref":"C8","value":"0.08","type":null,"formula":null},{"celula":"D8","ref":"D8","value":"112000","type":null,"formula":"B8*C8"}]}],"issues":["Dados 100% simulados para demonstrar CAPEX evitado e validação gerencial."],"period":"INVESTIMENTO","reference":112000,"checks":["Validar equivalência técnica dos lotes comparados.","Confirmar ausência de custos logísticos extraordinários.","Conciliar pedidos para evitar dupla contagem."],"original":"Memoria_Calculo_Impacto_OOH_Demo.xlsx"},{"id":"FIN-DEMO-QUALIDADE","project":"A3-04","name":"Checklist digital: redução de revisitas de instalação","type":"DOCUMENTAL","nature":"DESPESA_EVITADA","params":[{"key":"indicador","label":"Indicador operacional","value":"Taxa de revisitas corretivas em até 15 dias","kind":"text","unit":"","required":true},{"key":"baseline","label":"Baseline e unidade","value":"14,0% de revisitas em instalações novas","kind":"text","unit":"","required":true},{"key":"meta","label":"Meta e unidade","value":"≤ 4,0% de revisitas pós-checklist digital","kind":"text","unit":"","required":true},{"key":"formula_documentada","label":"Fórmula e memória de cálculo","value":"Revisitas evitadas × custo médio de deslocamento técnico − custo de licenciamento","kind":"text","unit":"","required":true},{"key":"periodicidade","label":"Periodicidade / critério do período","value":"Apuração mensal fechada com evidência de ordem de serviço","kind":"text","unit":"","required":true}],"inputs":[{"key":"valor_bruto","label":"Benefício bruto conforme memória de cálculo","value":null,"kind":"number","unit":"R$","required":true,"signed":true},{"key":"memoria_periodo","label":"Memória detalhada da apuração do período","value":null,"kind":"text","unit":"","required":true}],"formula":"Apuração documental validada pela gestão com dedução explícita de custos incrementais.","refs":[{"arquivo":"Memoria_Calculo_Impacto_OOH_Demo.xlsx","aba":"A3-04 Qualidade","celulas":["B10","C10"],"dados":[{"celula":"B10","ref":"B10","value":"64500","type":null,"formula":null},{"celula":"C10","ref":"C10","value":"Estimativa anual fictícia de revisitas evitadas","type":"s","formula":null}]}],"issues":["Modelo em revisão de premissas para demonstrar o fluxo de conferência."],"period":"ANUAL","reference":64500,"checks":["Confirmar custo médio unitário de revisita técnica.","Validar vigência da nova rotina em todas as equipes piloto.","Anexar evidência consolidada da memória de cálculo."],"original":"Memoria_Calculo_Impacto_OOH_Demo.xlsx"}];
/** Ampliação aditiva: usa as três tabelas financeiras existentes e preserva revisões. */
const F2_NATUREZAS_={DESPESA_EVITADA:'Despesa evitada',CAPACIDADE_LIBERADA:'Capacidade liberada',CAPEX_EVITADO:'CAPEX evitado',RECEITA_ANTECIPADA:'Receita antecipada',RECEITA_PRESERVADA:'Receita preservada',CONTRIBUICAO_INCREMENTAL:'Contribuição incremental',VENDA_MATERIAIS:'Venda de materiais'};
function f2Def_(id){if(typeof demoModoAtivo_==='function'&&demoModoAtivo_()&&typeof demoF2Def_==='function')return demoF2Def_(id);const d=F2_CATALOGO_.find(d=>d.id===id);if(!d)falhar_('DADOS_INVALIDOS','Modelo sem definição disponível.');return d;}
function f2Tables_(subset){
  const cfg=configuracao_(),names=subset&&subset.length?subset:Object.keys(FIN_COLUNAS_),ids=finJson_(ctxGetProp_('FIN_SHEET_IDS')||'{}');
  names.forEach(n=>{if(!Number.isInteger(ids[n]))falhar_('FINANCEIRO_NAO_ATIVADO','A estrutura financeira existente precisa ser preparada pela conta técnica.');});
  const missing=names.filter(n=>!Object.prototype.hasOwnProperty.call(CACHE_TABELAS_EXEC_,n));
  if(missing.length){
    const values=Sheets.Spreadsheets.Values.batchGet(cfg.id,{ranges:missing.map(n=>"'"+n+"'!A:AZ"),valueRenderOption:'UNFORMATTED_VALUE'}).valueRanges;
    METRICAS_LEITURA_EXEC_.batchGets++;METRICAS_LEITURA_EXEC_.rangesLidos+=missing.length;
    missing.forEach((name,i)=>{const rows=(values[i]||{}).values||[],cols=FIN_COLUNAS_[name];METRICAS_LEITURA_EXEC_.linhasLidas+=rows.length;if(!rows.length||rows[0].length!==cols.length||cols.some((k,j)=>rows[0][j]!==k))falhar_('BASE_INVALIDA','Cabeçalho financeiro inesperado: '+name);CACHE_TABELAS_EXEC_[name]=rows.slice(1).map((r,k)=>{const o=Object.assign({_linha:k+1},Object.fromEntries(cols.map((c,j)=>[c,r[j]==null?'':r[j]])));if(name==='FinanceiroModelos'&&o.modelo_id==='FIN-ENGENHARIA')o.nome=String(o.nome||'').replace(/\s*\/\s*APQP\b/i,'');return o;}).filter(r=>cols.some(c=>r[c]!==''));});
  }
  const out={};names.forEach(n=>{if(!missing.includes(n))METRICAS_LEITURA_EXEC_.cacheHits++;out[n]=clonarLinhasTabela_(CACHE_TABELAS_EXEC_[n]);});return out;
}
function f2Modelo_(t,id){idValido_(id);const m=unico_(t.FinanceiroModelos,'modelo_id',id);if(!m||!ativo_(m.ativo))falhar_('DADOS_INVALIDOS','Modelo financeiro indisponível.');f2Def_(id);return m;}
function f2Review_(p){if(String(p.comentario||'').startsWith('FIN2:'))return finJson_(p.comentario.slice(5));return {texto:p.comentario||'',evidencia_url:'',escopo:'',natureza:'',confirmacoes:[]};}
function f2Params_(d,p){
  if(!p||typeof p!=='object'||Array.isArray(p)||JSON.stringify(p).length>16000)falhar_('DADOS_INVALIDOS','Premissas inválidas.');
  semCamposExtras_(p,d.params.map(f=>f.key));const out={};
  d.params.forEach(f=>{let v=p[f.key];if(v==null||v===''){out[f.key]=null;return;}if(f.kind==='text'){out[f.key]=texto_(v,4000,false);return;}if(f.kind==='month'){out[f.key]=finMes_(v);return;}finNumero_(v,f.label,f.kind==='rate'?1:1e12,f.kind==='integer');out[f.key]=v;});return out;
}
function f2Ready_(d,p,review){
  const missing=d.params.filter(f=>f.required&&(p[f.key]==null||p[f.key]==='')).map(f=>f.label);
  if(missing.length)falhar_('PREMISSA_PENDENTE','Complete: '+missing.join('; ')+'.');
  if(!review.escopo||!review.evidencia_url)falhar_('PREMISSA_PENDENTE','Informe o escopo validado e o link da evidência das premissas.');
  if(!F2_NATUREZAS_[review.natureza])falhar_('PREMISSA_PENDENTE','Defina a natureza do benefício.');
  if(d.nature!=='A_DEFINIR'&&review.natureza!==d.nature)falhar_('DADOS_INVALIDOS','A natureza deve permanecer '+F2_NATUREZAS_[d.nature]+'.');
  if(d.checks.some((_,i)=>!review.confirmacoes.includes(i)))falhar_('PREMISSA_PENDENTE','Conclua todos os pontos de conferência antes de liberar.');
  if(d.type==='LEGACY'){finValidarParametros_(d.id==='FIN-FLOW'?'HORAS':'LOCACAO',p);if(d.id==='FIN-LOCADORAS'){finMes_(p.inicio_localiza);finMes_(p.inicio_urban);}}
  if(d.type==='CASCATA')f2Cascade_(p);
  if(d.type==='CUSTO_UNITARIO'&&(p.volume_base<=0||p.volume_meta<=0||p.custo_base<=0))falhar_('DADOS_INVALIDOS','Os volumes de atendimento devem ser maiores que zero.');
  if(['REPETICAO','COMBUSTIVEL','RETENCAO'].includes(d.type)&&p.meses_base<=0)falhar_('DADOS_INVALIDOS','Os meses observados devem ser maiores que zero.');
  if(['ANTECIPACAO','SLA'].includes(d.type)&&p.divisor_dias<=0)falhar_('DADOS_INVALIDOS','O divisor de dias deve ser maior que zero.');
}
function f2Cascade_(p){
  if(p.duracao_atendimento<=0||p.semanas_ciclo<=0||p.duplas_base<=0||p.duplas_custeadas<=0||p.ciclos_ano<=0)falhar_('DADOS_INVALIDOS','Duração, ciclo, duplas e ciclos anuais devem ser maiores que zero.');
  const productive=s=>p.jornada_min-s-p.desloc_inicial-p.desloc_entre-p.refeicao_excedente-p.almoco;
  if(productive(p.setup_base)<0||productive(p.setup_meta)<0)falhar_('DADOS_INVALIDOS','Os tempos excedem a jornada.');
  const volume=(s,teams)=>(productive(s)+p.desloc_entre)/p.duracao_atendimento*teams*p.dias_ciclo;
  const v=[volume(p.setup_base,p.duplas_base),volume(p.setup_meta,p.duplas_k4),volume(p.setup_meta,p.duplas_k5)];v.push(v[2]+p.visitas_adicionais);
  if(v.some(x=>x<=0))falhar_('DADOS_INVALIDOS','Volumes por ciclo inválidos.');
  const cost=p.custo_hora_dupla*p.horas_semana*p.semanas_ciclo*p.duplas_custeadas;
  return {volumes:v,cost:cost,unit:cost/v[0]};
}
function f2Projection_(d,p,m){
  try{
    if(d.params.some(f=>f.required&&(p[f.key]==null||p[f.key]==='')))return null;
    if(d.type==='LEGACY')return finMeta_(m,p);
    let x=null;
    if(d.type==='HORAS_MES')x=p.horas_liberadas_meta*p.custo_hora*12;
    if(d.type==='GASTO')x=p.base_mensal*p.reducao_meta*12;
    if(d.type==='VENDA')x=p.receita_meta-p.valor_contabil-p.custo_venda_meta;
    if(d.type==='CASCATA'){const c=f2Cascade_(p);x=c.unit*(c.volumes[d.stage]-c.volumes[d.stage-1])*p.ciclos_ano;}
    if(d.type==='REPETICAO')x=p.chamados_periodo/p.meses_base*12*p.reducao_meta*(d.part==='MAO_OBRA'?p.tempo_chamado*p.custo_hora:p.combustivel_chamado);
    if(d.type==='CAPEX')x=p.base_elegivel*p.saving_meta;
    if(d.type==='ANTECIPACAO')x=p.instalacoes_ano*(p.prazo_base-p.prazo_meta)*p.receita_face_mes/p.divisor_dias*p.ocupacao;
    if(d.type==='SLA')x=p.instalacoes_ano*(p.aderencia_meta-p.aderencia_base)*p.dias_excedentes_base*p.receita_face_mes/p.divisor_dias*p.ocupacao;
    if(d.type==='COMBUSTIVEL')x=p.gasto_base/p.meses_base*12*p.reducao_meta;
    if(d.type==='CUSTO_UNITARIO')x=(1-(p.custo_base/p.volume_meta)/(p.custo_base/p.volume_base))*p.custo_base*12;
    if(d.type==='RETENCAO')x=p.distratos_base/p.meses_base*12*p.reducao_meta*p.faces_contrato*p.meses_preservados*p.receita_face_mes*p.ocupacao;
    return x==null||!Number.isFinite(x)?null:finValor_(x);
  }catch(e){return null;}
}
function f2PremiseDto_(p,m){const d=f2Def_(m.modelo_id),params=finJson_(p.parametros_json),review=f2Review_(p);const o=Object.assign({},p,{versao:Number(p.versao),parametros:params,revisao:review,comentario:review.texto,meta_anual:f2Projection_(d,params,m)});delete o.parametros_json;delete o._linha;return o;}
function f2ContentSignature_(r){if(!r)return '';const prem=finJson_(r.premissas_json||'{}');return JSON.stringify({premissa_id:r.premissa_id||'',parametros:prem&&prem.parametros||{},dados:finJson_(r.dados_json||'{}'),resultado:finJson_(r.resultado_json||'{}')});}
function f2Usable_(all){
  const current=all.filter(r=>ativo_(r.atual)),map=Object.fromEntries(current.map(r=>[r.apuracao_id,r])),byVersion=new Map(all.map(x=>[x.apuracao_id+'#'+Number(x.versao),x]));
  function stale(r,seen){if(seen.has(r.apuracao_id))return true;const dep=finJson_(r.premissas_json).dependencia;if(!dep)return false;const parent=map[dep.id];if(!parent)return true;if(Number(parent.versao)!==Number(dep.versao)){const ref=byVersion.get(dep.id+'#'+Number(dep.versao)),expectedSig=dep.assinatura||f2ContentSignature_(ref);if(!expectedSig||f2ContentSignature_(parent)!==expectedSig)return true;}const next=new Set(seen);next.add(r.apuracao_id);return stale(parent,next);}
  return current.map(r=>({row:r,stale:stale(r,new Set())}));
}
function getFinanceiroV2(projetoId,ano){return resposta_(()=>{
  const c=finContexto_(projetoId,false),t=f2Tables_();ano=finAno_(ano);
  if(c.usuario.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Área financeira disponível apenas para o perfil de gestão.');
  const models=t.FinanceiroModelos.filter(m=>m.projeto_id===projetoId&&ativo_(m.ativo));
  const rows=f2Usable_(t.FinanceiroApuracoes).filter(x=>x.row.projeto_id===projetoId&&x.row.mes.slice(0,4)===ano);
  return {ano:ano,hoje:hoje_(),permissao:c.permissao,modelos:models.map(m=>Object.assign({},m,{_linha:undefined,definicao:f2Def_(m.modelo_id)})),premissas:t.FinanceiroPremissas.filter(p=>p.projeto_id===projetoId).map(p=>{const m=models.find(m=>m.modelo_id===p.modelo_id);return m?f2PremiseDto_(p,m):null;}).filter(Boolean),apuracoes:rows.map(x=>Object.assign(finPublica_(x.row),{desatualizada:x.stale})),resumo:finResumo_(rows.filter(x=>!x.stale).map(x=>x.row)),naturezas:F2_NATUREZAS_};
});}
function getResumoFinanceiroV2(ano){return resposta_(()=>{
  const core=lerTabelas_(['Usuarios','Projetos','Acessos']),u=autenticar_(core.Usuarios);if(u.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Consolidado disponível para a gestão.');
  const t=f2Tables_();ano=finAno_(ano);const current=f2Usable_(t.FinanceiroApuracoes).filter(x=>x.row.mes.slice(0,4)===ano),all=current.filter(x=>!x.stale).map(x=>x.row);
  return {ano:ano,resumo:finResumo_(all),desatualizadas:current.filter(x=>x.stale).length,naturezas:F2_NATUREZAS_,projetos:core.Projetos.map(p=>{const ms=t.FinanceiroModelos.filter(m=>m.projeto_id===p.projeto_id&&ativo_(m.ativo)),ps=ms.map(m=>t.FinanceiroPremissas.filter(x=>x.modelo_id===m.modelo_id).sort((a,b)=>Number(b.versao)-Number(a.versao))[0]);return {id:p.projeto_id,projeto_id:p.projeto_id,codigo:p.fonte_codigo||p.projeto_id,fonte_codigo:p.fonte_codigo||p.projeto_id,nome:p.nome,lider:p.lider_nome,lider_nome:p.lider_nome,modelos:ms.length,liberados:ps.filter(x=>x&&x.situacao==='LIBERADA').length,pendentes:ps.filter(x=>!x||x.situacao!=='LIBERADA').length,resumo:finResumo_(all.filter(r=>r.projeto_id===p.projeto_id))};})};
});}
function salvarPremissasFinanceirasV2(modeloId,payload,expected){return resposta_(()=>comBloqueio_(()=>{
  const t=f2Tables_(),m=f2Modelo_(t,modeloId),c=finContexto_(m.projeto_id,true);if(c.usuario.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Somente a gestão revisa e libera premissas.');
  semCamposExtras_(payload,['parametros','vigencia_mes','situacao','fonte','comentario','revisao']);
  const old=t.FinanceiroPremissas.filter(p=>p.modelo_id===modeloId).sort((a,b)=>Number(b.versao)-Number(a.versao))[0];if(!old)falhar_('BASE_INVALIDA','Premissa inicial ausente.');conferirVersao_(old,expected);
  const d=f2Def_(modeloId),p=f2Params_(d,payload.parametros),v=payload.vigencia_mes?finMes_(payload.vigencia_mes):'';
  if(!['PENDENTE','LIBERADA','AJUSTAR'].includes(payload.situacao))falhar_('DADOS_INVALIDOS','Situação inválida.');
  const r=payload.revisao||{};semCamposExtras_(r,['evidencia_url','escopo','natureza','confirmacoes']);
  const review={texto:texto_(payload.comentario,2000,true),evidencia_url:r.evidencia_url?evidenciaValida_(r.evidencia_url):'',escopo:texto_(r.escopo||'',2000,false),natureza:r.natureza||d.nature,confirmacoes:r.confirmacoes||[]};
  if(!Array.isArray(review.confirmacoes)||review.confirmacoes.length>d.checks.length||new Set(review.confirmacoes).size!==review.confirmacoes.length||review.confirmacoes.some(i=>!Number.isInteger(i)||i<0||i>=d.checks.length))falhar_('DADOS_INVALIDOS','Lista de conferência inválida.');
  const source=texto_(payload.fonte,2000,true);
  if(payload.situacao==='LIBERADA'){if(!v)falhar_('PREMISSA_PENDENTE','Defina a vigência da versão.');f2Ready_(d,p,review);if(d.type==='CASCATA')f2ConsistentCascade_(d,p,v,t);}
  const row={premissa_id:Utilities.getUuid(),modelo_id:modeloId,projeto_id:m.projeto_id,versao:Number(old.versao)+1,vigencia_mes:v,situacao:payload.situacao,parametros_json:JSON.stringify(p),fonte:source,autor_email:c.usuario.email,autor_nome:c.usuario.nome,criado_em:agora_(),comentario:'FIN2:'+JSON.stringify(review)};
  finGravar_('FinanceiroPremissas',[row],[],finEvento_(c,'FIN_PREMISSAS',old,row,review.texto));return {versao:row.versao,premissa_id:row.premissa_id};
}));}
function f2ConsistentCascade_(d,p,mes,t){
  if(!d.previous)return;const previous=finPremissaPeriodo_(d.previous,mes,t.FinanceiroPremissas),pp=finJson_(previous.parametros_json);
  if(d.params.some(f=>p[f.key]!==pp[f.key]))falhar_('PREMISSA_PENDENTE','As três etapas precisam usar as mesmas premissas compartilhadas. Concilie a versão da etapa anterior.');
}
function f2InputFields_(d){if(d.type!=='LEGACY')return d.inputs;return d.id==='FIN-LOCADORAS'?[
  {key:'dias',label:'Dias abrangidos no mês',kind:'integer'},{key:'localiza_veiculos',label:'Veículos Localiza',kind:'integer'},{key:'localiza_gasto',label:'Gasto Localiza no período (R$)',kind:'number'},{key:'urban_veiculos',label:'Veículos Urban',kind:'integer'},{key:'urban_gasto',label:'Gasto Urban no período (R$)',kind:'number'}
]:[{key:'semanas',label:'Semanas equivalentes abrangidas',kind:'number'},{key:'horas_analista',label:'Analista: horas medidas no período',kind:'number'},{key:'horas_supervisor',label:'Supervisor: horas medidas no período',kind:'number'}];}
function f2Calculate_(m,d,p,review,data,mes,t){
  const fields=f2InputFields_(d),extra=d.type==='LEGACY'?[]:[{key:'identificador_beneficio',kind:'text',label:'Identificador do evento / escopo do benefício'}];
  semCamposExtras_(data,fields.concat(extra).map(f=>f.key).concat(['custo_implantacao','custo_adicional']));
  const today=hoje_();finMes_(mes);if(mes>today.slice(0,7))falhar_('DADOS_INVALIDOS','Registre períodos atuais ou anteriores.');
  const days=new Date(Number(mes.slice(0,4)),Number(mes.slice(5,7)),0).getDate(),elapsed=mes===today.slice(0,7)?Number(today.slice(8,10)):days;
  fields.concat(extra).forEach(f=>{if(f.kind==='text'){texto_(data[f.key],4000,true);return;}if(f.signed){if(typeof data[f.key]!=='number'||!Number.isFinite(data[f.key])||Math.abs(data[f.key])>1e12)falhar_('DADOS_INVALIDOS','Verifique '+f.label);}else finNumero_(data[f.key],f.label,1e12,f.kind==='integer');});
  ['custo_implantacao','custo_adicional'].forEach(k=>finNumero_(data[k],k,1e9,false));
  if(d.type==='LEGACY')return {resultado:finCalcular_(m,p,data,mes),dependencia:null};
  if(data.periodos!=null&&(data.periodos<=0||data.periodos>elapsed/days+.000001))falhar_('DADOS_INVALIDOS','Meses equivalentes não podem exceder o período já transcorrido.');
  let gross,components=[],dependency=null;const comp=(nome,base,atual,beneficio)=>{components.push({nome,base,atual,beneficio});return beneficio;};
  if(d.type==='HORAS_MES')gross=comp('Horas equivalentes',data.horas_antes_medidas,data.horas_medidas,(data.horas_antes_medidas-data.horas_medidas)*p.custo_hora);
  if(d.type==='GASTO')gross=comp('Encargos evitados',p.base_mensal*data.periodos,data.gasto_real,p.base_mensal*data.periodos-data.gasto_real);
  if(d.type==='VENDA')gross=comp('Venda líquida',data.receita_venda,data.valor_contabil_vendido+data.despesas_venda,data.receita_venda-data.valor_contabil_vendido-data.despesas_venda);
  if(d.type==='CAPEX')gross=comp('CAPEX comparável',data.base_comparavel,data.gasto_real,data.base_comparavel-data.gasto_real);
  if(d.type==='COMBUSTIVEL')gross=comp('Combustível comparável',data.km_medidos*p.custo_km_base,data.gasto_real,data.km_medidos*p.custo_km_base-data.gasto_real);
  if(d.type==='REPETICAO'){const base=p.chamados_periodo/p.meses_base*data.periodos,unit=d.part==='MAO_OBRA'?p.tempo_chamado*p.custo_hora:p.combustivel_chamado;gross=comp('Repetições evitadas',base,data.chamados_repetidos,(base-data.chamados_repetidos)*unit);}
  if(d.type==='ANTECIPACAO')gross=comp('Antecipação dentro do SLA',p.prazo_base,data.prazo_medido,data.instalacoes*(p.prazo_base-data.prazo_medido)*p.receita_face_mes/p.divisor_dias*p.ocupacao);
  if(d.type==='SLA'){if(data.dentro_prazo>data.instalacoes)falhar_('DADOS_INVALIDOS','Entregas no prazo não podem exceder as instalações.');gross=comp('Dias excedentes evitados',p.aderencia_base,data.instalacoes?data.dentro_prazo/data.instalacoes:0,((data.dentro_prazo-data.instalacoes*p.aderencia_base)*p.dias_excedentes_base+(p.dias_excedentes_base-data.dias_excedentes)*(data.instalacoes-data.dentro_prazo))*p.receita_face_mes/p.divisor_dias*p.ocupacao);}
  if(d.type==='CUSTO_UNITARIO'){if(data.volume_medido<=0)falhar_('DADOS_INVALIDOS','Informe um volume maior que zero.');const base=p.custo_base/p.volume_base,current=data.custo_real/data.volume_medido;gross=comp('Capacidade por custo unitário',base,current,(1-current/base)*p.custo_base*data.periodos);}
  if(d.type==='RETENCAO'&&data.meses_medidos>elapsed/days+.000001)falhar_('DADOS_INVALIDOS','Informe apenas os meses equivalentes de receita preservada no intervalo já transcorrido.');
  if(d.type==='RETENCAO')gross=comp('Receita preservada',0,data.distratos_evitados,data.distratos_evitados*data.faces_medidas*data.meses_medidos*p.receita_face_mes*p.ocupacao);
  if(d.type==='CASCATA'){
    const c=f2Cascade_(p);if(data.ciclos<=0||data.ciclos>elapsed/(p.semanas_ciclo*7)+.000001)falhar_('DADOS_INVALIDOS','Ciclos equivalentes devem corresponder ao intervalo do mês.');
    let before=c.volumes[0];if(d.previous){const parent=t.FinanceiroApuracoes.find(r=>r.modelo_id===d.previous&&r.mes===mes&&ativo_(r.atual));if(!parent)falhar_('PREMISSA_PENDENTE','Registre a etapa anterior da cascata no mesmo mês.');const pd=finJson_(parent.dados_json);if(pd.volume_apos!==data.volume_anterior||pd.ciclos!==data.ciclos||pd.identificador_beneficio!==data.identificador_beneficio)falhar_('DADOS_INVALIDOS','Volume, ciclos e identificador devem coincidir com a etapa anterior.');const pp=finJson_(parent.premissas_json).parametros;if(d.params.some(f=>p[f.key]!==pp[f.key]))falhar_('PREMISSA_PENDENTE','A apuração anterior usa premissas compartilhadas diferentes.');before=data.volume_anterior;dependency={id:parent.apuracao_id,versao:Number(parent.versao),assinatura:f2ContentSignature_(parent)};}
    gross=comp('Etapa '+d.stage+' incremental',before,data.volume_apos,c.unit*(data.volume_apos-before)*data.ciclos);
  }
  if(d.type==='DOCUMENTAL')gross=comp('Valor conforme memória documental',0,data.valor_bruto,data.valor_bruto);
  if(!Number.isFinite(gross))falhar_('DADOS_INVALIDOS','Cálculo indisponível; revise denominadores e dados.');
  const costs=data.custo_implantacao+data.custo_adicional;
  return {resultado:{natureza:review.natureza,bruto:finValor_(gross),custos:finValor_(costs),liquido:finValor_(gross-costs),horas:null,componentes:components.map(c=>Object.fromEntries(Object.entries(c).map(([k,v])=>[k,typeof v==='number'?finValor_(v):v]))),criterio:d.formula,unidade_base:'R$',metodo:d.type==='DOCUMENTAL'?'MANUAL_DOCUMENTADO':'FORMULA',identificador_beneficio:data.identificador_beneficio},dependencia:dependency};
}
function f2ApuracaoContext_(modeloId,payload){
  const t=f2Tables_(),m=f2Modelo_(t,modeloId),c=finContexto_(m.projeto_id,true),d=f2Def_(modeloId),mes=finMes_(payload.mes),p=finPremissaPeriodo_(modeloId,mes,t.FinanceiroPremissas),params=finJson_(p.parametros_json),review=f2Review_(p);
  if(c.usuario.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Área financeira disponível apenas para o perfil de gestão.');
  if(d.type==='LEGACY'&&!review.natureza)review.natureza=m.natureza;
  f2Ready_(d,params,review);
  const calc=f2Calculate_(m,d,params,review,payload.dados,mes,t);return {t,m,c,d,mes,p,params,review,calc};
}
function simularApuracaoFinanceiraV2(modeloId,payload){return resposta_(()=>{semCamposExtras_(payload,['mes','dados']);const x=f2ApuracaoContext_(modeloId,payload);return {premissa_id:x.p.premissa_id,premissa_versao:Number(x.p.versao),resultado:x.calc.resultado};});}
function registrarApuracaoFinanceiraV2(modeloId,payload,expected){return resposta_(()=>comBloqueio_(()=>{
  semCamposExtras_(payload,['mes','dados','evidencia_url','comentario','chave','premissa_id']);const x=f2ApuracaoContext_(modeloId,payload),{t,m,c,mes,p}=x;
  const evidence=evidenciaValida_(payload.evidencia_url),comment=texto_(payload.comentario,2000,true),key=texto_(payload.chave,100,true);if(!evidence)falhar_('DADOS_INVALIDOS','Informe a evidência do resultado.');
  const repeat=t.FinanceiroApuracoes.find(r=>r.modelo_id===modeloId&&r.chave===key);
  if(repeat){if(repeat.autor_email===c.usuario.email&&repeat.mes===mes&&JSON.stringify(finJson_(repeat.dados_json))===JSON.stringify(payload.dados)&&repeat.evidencia_url===evidence&&repeat.comentario===comment&&repeat.premissa_id===payload.premissa_id)return {apuracao_id:repeat.apuracao_id,versao:Number(repeat.versao),repeticao:true};falhar_('CONFLITO','Chave já utilizada com outros dados.');}
  const aid=modeloId+'-'+mes,old=unico_(t.FinanceiroApuracoes.filter(r=>ativo_(r.atual)),'apuracao_id',aid);
  if(old){if(expected===0)falhar_('CONFLITO','O mês já possui apuração. Abra Revisar.');conferirVersao_(old,expected);}else if(expected!==0)falhar_('CONFLITO','Registro alterado ou inexistente.');
  if(payload.premissa_id!==p.premissa_id)falhar_('CONFLITO','As premissas mudaram. Recalcule a prévia.');
  const event=String(payload.dados.identificador_beneficio||'').trim().toLowerCase();
  if(event&&t.FinanceiroApuracoes.some(r=>ativo_(r.atual)&&r.mes===mes&&r.modelo_id!==modeloId&&String(finJson_(r.dados_json).identificador_beneficio||'').trim().toLowerCase()===event&&!(x.d.type==='CASCATA'&&f2Def_(r.modelo_id).type==='CASCATA')))
    falhar_('DUPLICIDADE','Este evento/escopo já foi apurado em outro modelo no mesmo mês. Concilie a atribuição.');
  const row={registro_id:Utilities.getUuid(),apuracao_id:aid,modelo_id:modeloId,projeto_id:m.projeto_id,mes:mes,versao:old?Number(old.versao)+1:1,atual:true,premissa_id:p.premissa_id,premissas_json:JSON.stringify({versao:Number(p.versao),vigencia_mes:p.vigencia_mes,parametros:x.params,fonte:p.fonte,revisao:x.review,dependencia:x.calc.dependencia}),dados_json:JSON.stringify(payload.dados),resultado_json:JSON.stringify(x.calc.resultado),evidencia_url:evidence,situacao:'APURADO',autor_email:c.usuario.email,autor_nome:c.usuario.nome,criado_em:agora_(),validador_email:'',validador_nome:'',validado_em:'',comentario:comment,chave:key};
  finGravar_('FinanceiroApuracoes',[row],old?[Object.assign({},old,{atual:false})]:[],finEvento_(c,old?'FIN_REVISAO':'FIN_APURACAO',old||{},row,comment));return {apuracao_id:aid,versao:row.versao,resultado:x.calc.resultado};
}));}
function validarApuracaoFinanceiraV2(id,comment,expected){
  return resposta_(()=>comBloqueio_(()=>{const t=f2Tables_(),r=unico_(t.FinanceiroApuracoes.filter(r=>ativo_(r.atual)),'apuracao_id',id);if(!r)falhar_('DADOS_INVALIDOS','Apuração indisponível.');const c=finContexto_(r.projeto_id,true);if(c.usuario.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Somente a gestão valida resultados.');conferirVersao_(r,expected);if(r.situacao==='VALIDADO')falhar_('CONFLITO','Esta revisão já foi validada.');if(f2Usable_(t.FinanceiroApuracoes).find(x=>x.row===r).stale)falhar_('CONFLITO','Revise a apuração após a alteração da etapa anterior.');
    const note=texto_(comment,2000,true),next=Object.assign({},r,{registro_id:Utilities.getUuid(),versao:Number(r.versao)+1,atual:true,situacao:'VALIDADO',validador_email:c.usuario.email,validador_nome:c.usuario.nome,validado_em:agora_(),comentario:note,chave:''});delete next._linha;finGravar_('FinanceiroApuracoes',[next],[Object.assign({},r,{atual:false})],finEvento_(c,'FIN_VALIDACAO',r,next,note));return {apuracao_id:id,versao:next.versao};}));
}
function prepararFinanceiroProjetos(){return resposta_(()=>comBloqueio_(()=>{
  if(typeof demoModoAtivo_==='function'&&demoModoAtivo_())falhar_('ACESSO_NEGADO','Execute a preparação financeira fora do modo demonstração.');
  const cfg=configuracao_(),email=String(Session.getActiveUser().getEmail()||'').toLowerCase();if(email!==cfg.tecnico)falhar_('ACESSO_NEGADO','Preparação restrita à conta técnica.');
  const core=lerTabelas_(['Usuarios','Projetos','Acessos']),u=autenticar_(core.Usuarios);if(u.perfil!=='GESTAO')falhar_('ACESSO_NEGADO','Preparação restrita à gestão.');
  const t=f2Tables_(),ids=finJson_(PropertiesService.getScriptProperties().getProperty('FIN_SHEET_IDS')),newModels=[],newPremises=[];
  F2_CATALOGO_.forEach(d=>{const project=core.Projetos.find(p=>p.projeto_id===d.project);if(!project)falhar_('BASE_INVALIDA','Projeto da fonte não encontrado: '+d.project);const found=unico_(t.FinanceiroModelos,'modelo_id',d.id);if(found&&(found.projeto_id!==d.project||!['EXT',d.id==='FIN-FLOW'?'HORAS':'LOCACAO'].includes(found.tipo)))falhar_('BASE_INVALIDA','Modelo conflitante: '+d.id);if(!found)newModels.push({modelo_id:d.id,projeto_id:d.project,nome:d.name,tipo:d.type==='LEGACY'?(d.id==='FIN-FLOW'?'HORAS':'LOCACAO'):'EXT',natureza:d.nature,fonte:d.refs.map(r=>r.arquivo+(r.aba?' · '+r.aba+'!'+r.celulas.join(','):r.secao?' · '+r.secao:'')).join('\n'),ativo:true});
    if(!t.FinanceiroPremissas.some(p=>p.modelo_id===d.id))newPremises.push({premissa_id:Utilities.getUuid(),modelo_id:d.id,projeto_id:d.project,versao:1,vigencia_mes:'',situacao:'PENDENTE',parametros_json:JSON.stringify(Object.fromEntries(d.params.map(f=>[f.key,f.value]))),fonte:d.refs.map(r=>r.arquivo+(r.aba?' · '+r.aba+'!'+r.celulas.join(','):r.secao?' · '+r.secao:'')).join('\n'),autor_email:email,autor_nome:u.nome,criado_em:agora_(),comentario:'FIN2:'+JSON.stringify({texto:'Referências extraídas das fontes em 15/10/2026. Aguardam conferência e validação da gestão.',escopo:'',evidencia_url:'',natureza:d.nature,confirmacoes:[]})});
  });
  if(!newModels.length&&!newPremises.length)return {modelosAdicionados:0,premissasAdicionadas:0,projetos:30};
  const requests=[];if(newModels.length)requests.push({appendCells:{sheetId:ids.FinanceiroModelos,rows:newModels.map(r=>linha_(FIN_COLUNAS_.FinanceiroModelos,r)),fields:'userEnteredValue'}});if(newPremises.length)requests.push({appendCells:{sheetId:ids.FinanceiroPremissas,rows:newPremises.map(r=>linha_(FIN_COLUNAS_.FinanceiroPremissas,r)),fields:'userEnteredValue'}});
  const backup=SpreadsheetApp.openById(cfg.id).copy('Backup A3 antes da ampliação financeira '+agora_());PropertiesService.getScriptProperties().setProperties({FIN2_LAST_BACKUP_ID:backup.getId()});
  Sheets.Spreadsheets.batchUpdate({requests:requests},cfg.id);invalidarCacheTabelas_();return {modelosAdicionados:newModels.length,premissasAdicionadas:newPremises.length,projetos:30};
}));}
