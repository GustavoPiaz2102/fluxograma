"use strict";
/* Fluxograma (dados do repositório do Gustavo) + simulador de matrícula
   com turmas públicas do MatrUFSC/CAGR, campus Joinville (JOI). */
const SEMESTERS=["20271"];
const COURSE_CODE={bct:601,aero:602,auto:603,ferro:604,meca:605,naval:606,civil:607,tlog:608};
const DAYS={2:"Segunda",3:"Terça",4:"Quarta",5:"Quinta",6:"Sexta",7:"Sábado"};
const DAYS_S={2:"seg",3:"ter",4:"qua",5:"qui",6:"sex",7:"sáb"};
const PALETTE=["#7c3aed","#0b7a8f","#d9780f","#2e8b57","#c2417a","#3b5bdb","#a16207","#0f766e","#b91c1c","#6d28d9","#0369a1","#4d7c0f"];
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const semLabel=s=>s.slice(0,4)+"."+s.slice(4);

let cur="meca",yr="2016",sem="20271",K=null,M={},G={},gh={},T=0,N=0,msg="";
let done=new Set(),sel=null,anc=new Set(),des=new Set();
let offer=null,offerState="loading",offerErr="",byCode=new Map(),byName=new Map(),offerCache={};
let plan=[],excluded=new Set(),comboIdx=0,combos=[],combosTrunc=false,simMsg="";
let offerVersion=0,combosMeta=null,combosCacheKey="",cachedItems=[];
const cols=$("cols"),info=$("info");

/* ---------- tema: tratado no script independente, junto das abas ---------- */

/* ---------- fluxograma: núcleo (mesma lógica do site atual) ---------- */
const save=()=>lsSet(K.key,JSON.stringify([...done]));
const nm=i=>M[i].n;
function undo(id){done.delete(id);M[id].s.forEach(s=>{if(done.has(s))undo(s)})}
function doneH(){const g=new Set([...done].filter(i=>G[i]).map(i=>G[i]));
 return [...done].filter(i=>!G[i]).reduce((a,i)=>a+M[i].h,0)+[...g].reduce((a,x)=>a+gh[x],0)}
function enforce(){let n=0,ch=true;while(ch){ch=false;const H=doneH();
 for(const i of done){const c=M[i];if(c.re&&c.re>H-(G[i]?0:c.h)){undo(i);n++;ch=true;break}}}return n}
function note(c){return c.r?c.x.replace(/Exige \d+ h cumpridas[^.]*\.\s*/,"").trim():c.x}
function reqLine(c){const H=doneH(),q=Math.min(100,Math.round(100*H/c.re));
 return `<p><b>Horas exigidas:</b> ${c.r} h/a de disciplinas concluídas${c.re<c.r?` (o fluxograma só soma ${c.re} h/a, então libera ao concluir todas as outras)`:""}. Você tem ${H} h/a (${q}%).</p><div class="req"><i style="width:${q}%"></i></div>`}
function isAvail(c){return !done.has(c.id)&&c.p.every(p=>done.has(p))&&c.re<=doneH()}

/* ---------- oferta de turmas (MatrUFSC/CAGR) ---------- */
function parseOffer(json){
 offerVersion++;
 byCode=new Map();byName=new Map();
 (json.disciplinas||[]).forEach(([code,name,turmas])=>{
  const ts=(turmas||[]).map(t=>({id:t[0],ha:t[1],vo:t[2],voc:t[3],esp:t[4],saldo:t[5],ped:t[6],
   aulas:(t[7]||[]).map(h=>{const m=/^([2-7])\.(\d{2})(\d{2})-(\d+)\s*\/\s*(.+)$/.exec(h);
     return m?{dia:+m[1],ini:+m[2]*60+ +m[3],count:+m[4],sala:m[5]}:null}).filter(Boolean),
   profs:t[8]||[],curso:t[9],status:t[10]||null}));
  byCode.set(code,{code,name,turmas:ts});
  const k=norm(name);if(!byName.has(k))byName.set(k,code);
 });
 offer=json;
}
function offerValida(j){
 return !!(j&&Array.isArray(j.disciplinas)&&j.disciplinas.length&&
  j.disciplinas.some(d=>Array.isArray(d)&&d[0]&&Array.isArray(d[2])&&d[2].length));
}
function renderOfferStatus(){
 const el=$("offerStatus");if(!el)return;
 const n=byCode.size;
 if(offerState==="ok")
  el.innerHTML="Turmas de "+semLabel(sem)+" atualizadas da fonte pública do MatrUFSC/CAGR ("+n+" disciplinas ofertadas em Joinville).";
 else if(offerState==="snapshot")
  el.innerHTML="Usando os dados salvos de "+semLabel(sem)+" ("+n+" disciplinas, extraídos do CAGR em "+
   esc(offer&&offer.data_extracao||"—")+"); a fonte ao vivo não respondeu agora. A busca e o plano funcionam normalmente com esses dados.";
 else if(offerState==="loading")
  el.innerHTML="Carregando turmas de "+semLabel(sem)+"…";
 else
  el.innerHTML='<span class="err">'+esc(offerErr)+'</span> <button id="bRetryOffer" type="button">Tentar de novo</button>';
 const b=$("bRetryOffer");if(b)b.onclick=()=>loadOffer(sem);
}
async function loadOffer(s){
 sem=s;lsSet("semestre",s);
 if(offerCache[s]&&offerValida(offerCache[s])){parseOffer(offerCache[s]);offerState="ok";afterOffer();return}
 /* retrato embutido entra já: busca e plano funcionam sem rede */
 if(s==="20271"&&typeof SNAPSHOT_20271!=="undefined"&&offerValida(SNAPSHOT_20271)){
  parseOffer(SNAPSHOT_20271);offerState="snapshot";afterOffer();
 }else{offerState="loading";offerErr="";renderInfo();renderSim()}
 const url="https://matrufsc.github.io/data/"+s.slice(0,4)+"/"+s+"-JOI.json";
 try{
  const ctl=("AbortController" in window)?new AbortController():null;
  const tm=ctl?setTimeout(()=>ctl.abort(),6000):null;
  const r=await fetch(url,{cache:"no-cache",signal:ctl?ctl.signal:undefined});
  if(tm)clearTimeout(tm);
  if(!r.ok)throw new Error("HTTP "+r.status);
  const j=await r.json();
  if(!offerValida(j))throw new Error("resposta vazia ou em formato inesperado");
  offerCache[s]=j;parseOffer(j);offerState="ok";offerErr="";afterOffer();
 }catch(e){
  if(offerState==="snapshot"){renderOfferStatus();return}
  offerState="error";
  offerErr="Não consegui carregar as turmas de "+semLabel(s)+
   " da fonte pública do MatrUFSC ("+url+") e não há retrato embutido para este semestre. "+
   "Sem inventar horário: confira a conexão e tente de novo.";
  byCode=new Map();byName=new Map();offer=null;afterOffer();
 }
}
function afterOffer(){comboIdx=0;paint();renderSim();renderOfferStatus();syncHash();const f=$("foot2");if(offer&&offer.data_extracao&&!f.dataset.ext){f.dataset.ext=1;f.innerHTML+=" Dados de "+semLabel(sem)+" extraídos do CAGR em "+esc(offer.data_extracao)+(offerState==="snapshot"?" (retrato embutido, fonte ao vivo inacessível agora)":"")+"."}}
/* disciplina do currículo -> oferta (código exato ou mesmo nome) */
function matchCurr(c){
 if(!byCode.size)return null;
 if(byCode.has(c.id))return{offer:byCode.get(c.id),via:"codigo"};
 const code=byName.get(norm(c.n));
 if(code&&byCode.has(code))return{offer:byCode.get(code),via:"nome"};
 return null;
}
function currForOffer(code){
 return Object.values(M).find(c=>{const m=matchCurr(c);return m&&m.offer.code===code})||null;
}
const fmtTime=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function aulaResumo(t,rooms){
 if(!t.aulas.length)return "sem horário fixo";
 return t.aulas.map(a=>DAYS_S[a.dia]+" "+fmtTime(a.ini)+"–"+fmtTime(a.ini+a.count*50)+
  (rooms&&a.sala?" ("+a.sala+")":"")).join(" · ");
}
function turmasVisiveis(off){
 const mine=$("chkMine").checked,cc=COURSE_CODE[cur];
 let ts=off.turmas.slice().sort((a,b)=>(b.curso===cc)-(a.curso===cc)||a.id.localeCompare(b.id));
 if(mine){const own=ts.filter(t=>t.curso===cc);if(own.length)return{ts:own,filtered:true}}
 return{ts,filtered:false};
}
/* Turmas equivalentes: mesma disciplina, mesmos horários e mesmos
   professores — é a mesma aula com várias turmas juntas (ex.: EMB5001
   01601 e 01604, mesmo professor e horário). Só o "Montar com as
   disponíveis" trata isso: ele mantém a primeira turma marcada de cada
   grupo equivalente e desmarca as repetidas, para não gerar junções
   idênticas variando só o código da turma. As desmarcadas continuam na
   lista e dá para remarcar; fora do montar, nada muda. */
function turmaEquivKey(t){
 const aulas=t.aulas.map(a=>[a.dia,a.ini,a.count])
  .sort((x,y)=>x[0]-y[0]||x[1]-y[1]||x[2]-y[2]);
 const profs=t.profs.map(norm).sort();
 return JSON.stringify([aulas,profs]);
}
function desmarcarEquivalentes(code){
 const o=byCode.get(code);if(!o)return 0;
 const{ts}=turmasVisiveis(o);
 const vistas=new Set();let n=0;
 ts.forEach(t=>{
  if(excluded.has(code+"|"+t.id))return; /* já desmarcada: respeita */
  const k=turmaEquivKey(t);
  if(vistas.has(k)){excluded.add(code+"|"+t.id);n++}
  else vistas.add(k);
 });
 return n;
}
function turmaRow(off,t,rooms){
 const cc=COURSE_CODE[cur];
 return `<tr><td><b>${esc(t.id)}</b>${t.curso===cc?' <span class="st mine">seu curso</span>':""}`+
  (t.status?' <span class="st">'+esc(t.status)+"</span>":"")+
  `</td><td>${esc(t.profs.join(", ")||"—")}</td><td>${esc(aulaResumo(t,rooms))}</td>`+
  `<td>${t.voc}/${t.vo}${t.saldo!=null?"<br><small>saldo "+t.saldo+"</small>":""}</td></tr>`;
}
/* ---------- plano / simulação ---------- */
function savePlan(){lsSet("simulacao",JSON.stringify({sem,plan,excluded:[...excluded],
 mine:$("chkMine").checked,rooms:$("chkRooms").checked}))}
function planCredits(){
 return plan.reduce((a,code)=>{const o=byCode.get(code);
  const ha=o&&o.turmas.length?o.turmas[0].ha:((currForOffer(code)||{}).h||0);
  return a+Math.round(ha/18)},0);
}
function addToPlan(code,quiet){
 if(plan.includes(code))return false;
 plan.push(code);comboIdx=0;savePlan();paint();renderSim();syncHash();
 if(!quiet){const o=byCode.get(code);simMsg=(o?o.name:code)+" entrou na simulação.";renderSimMsg()}
 return true;
}
function removeFromPlan(code){
 plan=plan.filter(c=>c!==code);
 excluded=new Set([...excluded].filter(k=>!k.startsWith(code+"|")));
 comboIdx=0;savePlan();paint();renderSim();syncHash();
}
function syncHash(){
 try{const h=plan.length?"#p="+plan.join(",")+"&s="+sem:"";
  history.replaceState(null,"",h||location.pathname+location.search)}catch(e){}
}
function overlaps(a,b){return a.aulas.some(x=>b.aulas.some(y=>
 x.dia===y.dia&&x.ini<y.ini+y.count*50&&y.ini<x.ini+x.count*50))}
/* Melhor junção: nem sempre cabem todas as disciplinas do plano sem
   choque, então a busca maximiza quantas entram (mínimo de exclusões),
   com desempate por mais h/a, menos dias e menos janelas. Devolve todas
   as junções com esse nº máximo de disciplinas (até 999) para o
   paginador navegar entre elas — outra junção pode trocar quais ficam
   de fora. Branch-and-bound com limite de tempo: se estourar, fica a
   melhor junção encontrada até ali (timedOut avisa na tela). */
function comboScore(chosen){
 const byDay={};let ha=0;
 chosen.forEach(c=>{ha+=c.ha||0;c.t.aulas.forEach(a=>{
  (byDay[a.dia]=byDay[a.dia]||[]).push([a.ini,a.ini+a.count*50])})});
 let gap=0;const days=Object.keys(byDay).length;
 Object.values(byDay).forEach(iv=>{iv.sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<iv.length;i++)gap+=Math.max(0,iv[i][0]-iv[i-1][1])});
 return{ha,days,gap};
}
function bestCombos(items){
 const deadline=Date.now()+650;
 let nodes=0,timedOut=false,trunc=false,best=-1,found=[],seen=new Set();
 function consider(chosen){
  if(chosen.length<best)return;
  const key=chosen.map(c=>c.code+"|"+c.t.id).sort().join(",");
  if(chosen.length>best){best=chosen.length;found=[];seen=new Set()}
  if(seen.has(key))return;
  if(found.length>=999){trunc=true;return}
  seen.add(key);found.push(chosen.slice());
 }
 const fits=(chosen,t)=>!chosen.some(c=>overlaps(c.t,t));
 /* sementes gulosas em várias ordens: sobem o piso (best) antes da busca
    exaustiva, o que poda muito; e garantem uma boa junção se o tempo
    estourar. A turma escolhida é a que menos espalha a semana. */
 function greedy(order){
  const chosen=[],groups=new Set();
  order.forEach(it=>{
   if(it.group&&groups.has(it.group))return;
   let cand=null,candKey=null;
   it.ts.forEach(t=>{if(!fits(chosen,t))return;
    const s=comboScore(chosen.concat([{code:it.code,off:it.off,t,ha:it.ha}]));
    const k=s.days*100000+s.gap;
    if(candKey===null||k<candKey){candKey=k;cand=t}});
   if(cand){chosen.push({code:it.code,off:it.off,t:cand,ha:it.ha});
    if(it.group)groups.add(it.group)}
  });
  consider(chosen);
 }
 const byFewest=items.slice().sort((a,b)=>a.ts.length-b.ts.length||b.ha-a.ha||a.code.localeCompare(b.code));
 greedy(byFewest);
 greedy(items.slice().sort((a,b)=>b.ha-a.ha||a.ts.length-b.ts.length));
 greedy(items.slice().sort((a,b)=>(a.f||99)-(b.f||99)||b.ha-a.ha));
 let seed=1234567;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 for(let s=0;s<12;s++){const o=items.slice();
  for(let i=o.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[o[i],o[j]]=[o[j],o[i]]}
  greedy(o)}
 /* busca exaustiva com poda: teto otimista = já escolhidas + restantes
    que ainda têm alguma turma compatível (no máximo uma por grupo de
    escolha). Abaixo do melhor conhecido, corta; igual ao melhor, segue
    para coletar as junções alternativas. A cada passo ataca a disciplina
    mais restrita (menos turmas compatíveis), que é onde o choque aperta. */
 const chosen=[],usedGroups=new Set();
 (function dfs(rem){
  if(timedOut)return;
  if((++nodes&255)===0&&Date.now()>deadline){timedOut=true;return}
  const feas=[];let bound=chosen.length;const seenGroups=new Set();
  for(const it of rem){
   if(it.group&&usedGroups.has(it.group))continue;
   const tsF=it.ts.filter(t=>fits(chosen,t));
   if(!tsF.length)continue;
   feas.push({it,tsF});
   if(it.group){if(seenGroups.has(it.group))continue;seenGroups.add(it.group)}
   bound++;
  }
  if(bound<best)return;
  if(bound===best&&found.length>=999){trunc=true;return}
  if(!feas.length){consider(chosen);return}
  feas.sort((a,b)=>a.tsF.length-b.tsF.length||b.it.ha-a.it.ha);
  const pick=feas[0],rest=feas.slice(1).map(x=>x.it);
  for(const t of pick.tsF){
   chosen.push({code:pick.it.code,off:pick.it.off,t,ha:pick.it.ha});
   if(pick.it.group)usedGroups.add(pick.it.group);
   dfs(rest);
   chosen.pop();if(pick.it.group)usedGroups.delete(pick.it.group);
   if(timedOut)return;
  }
  dfs(rest); /* deixar esta disciplina de fora */
 })(byFewest);
 const scored=found.map(c=>({c,s:comboScore(c)}));
 scored.sort((a,b)=>b.s.ha-a.s.ha||a.s.days-b.s.days||a.s.gap-b.s.gap);
 return{combos:scored.map(x=>x.c),best:Math.max(best,0),trunc,timedOut,
  bestHa:scored.length?scored[0].s.ha:0};
}
function computeCombos(){
 const key=[offerVersion,cur,yr,$("chkMine").checked,plan.join(","),
  [...excluded].sort().join(",")].join("|");
 if(key===combosCacheKey&&combosMeta)return cachedItems;
 combosCacheKey=key;
 const all=plan.map(code=>{const o=byCode.get(code),c=currForOffer(code);
  if(!o)return{code,off:null,ts:[],ha:c?c.h:0,group:null,f:c?c.f:99,
   reason:"sem turma ofertada em "+semLabel(sem)};
  const{ts}=turmasVisiveis(o);
  const sel=ts.filter(t=>!excluded.has(code+"|"+t.id));
  return{code,off:o,ts:sel,ha:o.turmas[0]?o.turmas[0].ha:(c?c.h:0),
   group:c&&G[c.id]?G[c.id]:null,f:c?c.f:99,
   reason:sel.length?"":"todas as turmas desmarcadas"}});
 const items=all.filter(i=>i.ts.length);
 const res=items.length?bestCombos(items)
  :{combos:[],best:0,trunc:false,timedOut:false,bestHa:0};
 combos=res.combos;combosTrunc=res.trunc;
 combosMeta={total:plan.length,withTurma:items.length,best:res.best,
  bestHa:res.bestHa,timedOut:res.timedOut,forcedOut:all.filter(i=>!i.ts.length)};
 if(comboIdx>=combos.length)comboIdx=0;
 cachedItems=all;
 return all;
}
function labelForCode(code){
 const o=byCode.get(code),c=currForOffer(code);
 return (o?o.name:code)+(c?" ("+c.f+"ª fase)":"");
}
function colorOf(code){const i=plan.indexOf(code);return PALETTE[(i<0?0:i)%PALETTE.length]}

function renderSimMsg(){$("simMsg").innerHTML=simMsg?`<p class="warn" style="margin:0">${esc(simMsg)}</p>`:""}
function renderSim(){
 renderSimMsg();
 const badge=$("simBadge");badge.hidden=!plan.length;badge.textContent=plan.length;
 const items=computeCombos();
 const comboNow=combos[comboIdx]||[],inCombo=new Set(comboNow.map(c=>c.code));
 const comboCredits=Math.round(comboNow.reduce((a,c)=>a+(c.ha||0),0)/18);
 $("planSum").textContent=plan.length?
  comboNow.length+" de "+plan.length+" disciplinas sem choque na simulação · "+
  comboCredits+" créditos ("+semLabel(sem)+")":
  "nenhuma disciplina na simulação";
 $("gridSem").textContent="· "+semLabel(sem)+" · Joinville";
 $("planCredits").textContent=plan.length?"· "+comboCredits+" créditos na junção mostrada"+
  (comboNow.length<plan.length?" ("+planCredits()+" no plano todo)":""):"";
 const list=$("planList");
 if(offerState==="loading")list.innerHTML='<p class="empty">Carregando turmas de '+semLabel(sem)+'…</p>';
 else if(offerState==="error")list.innerHTML='<p class="err">'+esc(offerErr)+'</p>';
 else if(!plan.length)list.innerHTML='<p class="empty">Nada aqui ainda. Busque uma disciplina acima, use “Montar com as disponíveis” ou adicione pelo painel da disciplina no fluxograma.</p>';
 else list.innerHTML=plan.map(code=>{
  const o=byCode.get(code),c=currForOffer(code);
  if(!o)return `<div class="planitem"><div class="head"><div><span class="dot" style="background:${colorOf(code)}"></span><b>${esc(code)}</b><small>sem turma ofertada em ${semLabel(sem)}</small></div><button class="rm" data-rm="${esc(code)}">Remover</button></div></div>`;
  const{ts,filtered}=turmasVisiveis(o);
  const preWarn=c&&!done.has(c.id)&&!isAvail(c)?
   `<p class="warn" style="margin:6px 0 0">Pré-requisito ainda não concluído: ${esc(c.p.filter(p=>!done.has(p)).map(nm).join(", ")||"horas exigidas")}.</p>`:"";
  const selCount=ts.filter(t=>!excluded.has(code+"|"+t.id)).length;
  const foraWarn=combos.length&&!inCombo.has(code)?
   `<p class="warn" style="margin:6px 0 0">Fora da junção mostrada na grade — ${selCount?
    "não coube sem choque de horário com as outras"+(combos.length>1?"; outra junção pode incluí-la":""):
    "todas as turmas desmarcadas"}.</p>`:"";
  return `<div class="planitem"><div class="head"><div><span class="dot" style="background:${colorOf(code)}"></span><b>${esc(o.name)}</b>
   <small>${esc(code)} · ${o.turmas[0]?o.turmas[0].ha:0} h/a · ${Math.round((o.turmas[0]?o.turmas[0].ha:0)/18)} créditos${c?" · "+c.f+"ª fase do seu curso":" · fora do fluxograma"}</small></div>
   <button class="rm" data-rm="${esc(code)}">Remover</button></div>${preWarn}${foraWarn}
   <div class="tlist">${ts.map(t=>{const k=code+"|"+t.id,on=!excluded.has(k);
    return `<label class="${on?"":"off"}"><input type="checkbox" data-turma="${esc(k)}" ${on?"checked":""}>
     <span><b>Turma ${esc(t.id)}</b>${t.curso===COURSE_CODE[cur]?' <span class="st mine">seu curso</span>':""}${t.status?' <span class="st">'+esc(t.status)+"</span>":""}
     <small>${esc(t.profs.join(", ")||"professor não informado")} · vagas ${t.voc}/${t.vo}</small>
     <small>${esc(aulaResumo(t,$("chkRooms").checked))}</small></span></label>`}).join("")}</div>
   ${filtered?'<small style="color:var(--muted)">Mostrando só turmas do seu curso; desmarque o filtro acima para ver todas.</small>':""}
  </div>`}).join("");
 list.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>removeFromPlan(b.dataset.rm));
 list.querySelectorAll("[data-turma]").forEach(ch=>ch.onchange=()=>{
  if(ch.checked)excluded.delete(ch.dataset.turma);else excluded.add(ch.dataset.turma);
  comboIdx=0;savePlan();renderSim()});
 renderGrid(items);
 renderResults();
}
function renderGrid(items){
 const week=$("week"),H=609,T0=450,T1=1320; /* 07:30–22:00, 0,7px/min */
 /* grade sempre visível, mesmo com o plano vazio; só o paginador some */
 $("pager").style.display=plan.length?"flex":"none";
 $("gridEmpty").style.display=plan.length?"none":"";
 $("planHint").style.display=plan.length?"":"none";
 const dh='style="font-weight:700;text-align:center;padding:8px 4px;border-bottom:1px solid var(--line,#c9d3df);font-size:13px"';
 let html='<div class="dh" '+dh+'></div>'+[2,3,4,5,6,7].map(d=>`<div class="dh" ${dh}>${DAYS[d]}</div>`).join("");
 html+='<div class="tcol" style="position:relative;border-right:1px solid var(--line,#c9d3df);height:'+H+'px">'+
  Array.from({length:15},(_,i)=>450+i*60).filter(m=>m<=1320)
   .map(m=>`<span class="tlab" style="position:absolute;right:6px;transform:translateY(-50%);font-size:10px;color:var(--muted,#5d6b82);top:${(m-T0)/(T1-T0)*H}px">${fmtTime(m)}</span>`).join("")+"</div>";
 const combo=combos[comboIdx]||[];
 for(let d=2;d<=7;d++){
  html+='<div class="dcol" style="position:relative;border-right:1px solid var(--line,#c9d3df);height:'+H+'px">';
  combo.forEach(({code,off,t})=>t.aulas.filter(a=>a.dia===d).forEach(a=>{
   const top=(a.ini-T0)/(T1-T0)*H,h=Math.max(26,a.count*50/(T1-T0)*H);
   html+=`<div class="blk" style="position:absolute;left:3px;right:3px;border-radius:6px;padding:4px 6px;font-size:11px;line-height:1.25;color:#fff;overflow:hidden;top:${top}px;height:${h}px;background:${colorOf(code)}" title="${esc(off.name)} · turma ${esc(t.id)}">
    <b>${esc(code)} · ${esc(t.id)}</b><span>${fmtTime(a.ini)}–${fmtTime(a.ini+a.count*50)}${$("chkRooms").checked&&a.sala?" · "+esc(a.sala):""}</span></div>`}));
  html+="</div>";
 }
 week.innerHTML=html;
 const inC=new Set(combo.map(c=>c.code));
 const fora=(items||[]).filter(i=>!inC.has(i.code));
 $("pgInfo").textContent=!plan.length?"sem disciplinas":
  combos.length?("junção "+(comboIdx+1)+" de "+combos.length+(combosTrunc?"+":"")+
   " · "+combo.length+" de "+plan.length+" disciplinas sem choque"):
  "nenhuma junção sem choque";
 $("pgPrev").disabled=combos.length<2;$("pgNext").disabled=combos.length<2;
 $("gridMsg").innerHTML=
  (plan.length&&!combos.length?'<p class="err">Nenhuma disciplina do plano tem turma selecionada '+
   "(sem oferta no semestre ou todas desmarcadas). Reative uma turma para montar a grade.</p>":"")+
  (combos.length&&fora.length?'<p class="warn">Fora desta junção: '+
   esc(fora.map(i=>labelForCode(i.code)+" ("+(i.reason||(i.group&&
    (items||[]).some(j=>j.group===i.group&&inC.has(j.code))?
    "escolha 1 de 2":"choque de horário"))+")").join(", "))+
   ". "+(combosMeta&&!combosMeta.timedOut?
    "Com as turmas selecionadas, "+combo.length+" é o máximo sem choque — excluir menos que isso não dá. ":"")+
   (combos.length>1?"Use ‹ › para ver outras junções com o mesmo nº de disciplinas; pode trocar quais ficam de fora.":"")+"</p>":"")+
  (combosMeta&&combosMeta.timedOut?'<p style="color:var(--muted)">A busca bateu no limite de tempo: '+
   "esta é a melhor junção encontrada até aqui, sem garantia de ser o mínimo absoluto de exclusões. "+
   "Desmarque turmas para afunilar e tente de novo.</p>":"")+
  (combosTrunc?'<p style="color:var(--muted)">Há pelo menos 999 junções com esse nº de disciplinas; '+
   "mostrando 999 delas. Desmarque turmas para afunilar.</p>":"");
}

/* ---------- busca de disciplinas (optativas etc.) ---------- */
function renderResults(){
 const q=norm($("search").value),box=$("results");
 if(!q){box.innerHTML="";return}
 if(!byCode.size){box.innerHTML='<p class="err">Ainda não há dados de turmas carregados, então a busca não tem o que mostrar. '+
  (offerState==="loading"?"Aguarde um instante.":"Veja o aviso acima e tente de novo.")+"</p>";return}
 if(q.length<2){box.innerHTML='<p class="empty">Digite pelo menos 2 letras ou números para buscar (ex.: EMB5641, controle).</p>';return}
 const hits=[...byCode.values()].filter(o=>norm(o.code+" "+o.name).includes(q)).slice(0,30);
 if(!hits.length){box.innerHTML='<p class="empty">Nenhuma disciplina ofertada em '+semLabel(sem)+' com esse termo no campus Joinville.</p>';return}
 box.innerHTML=hits.map(o=>{const c=currForOffer(o.code),inPlan=plan.includes(o.code);
  return `<div class="res"><div><b>${esc(o.name)}</b>
   <small>${esc(o.code)} · ${o.turmas[0]?o.turmas[0].ha:0} h/a · ${o.turmas.length} turma(s)${c?" · "+c.f+"ª fase":""}${c&&isAvail(c)?' · <span class="st mine">disponível</span>':""}${c&&done.has(c.id)?' · <span class="st">já concluída</span>':""}</small></div>
   <div class="acts"><button data-add="${esc(o.code)}" ${inPlan?"disabled":""}>${inPlan?"Na simulação":"Adicionar"}</button></div></div>`}).join("");
 box.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{addToPlan(b.dataset.add);
  $("search").value="";box.innerHTML="";$("search").blur()});
}

/* ---------- painel de detalhes ---------- */
function renderInfo(){
 if(!sel){info.textContent=msg||"Clique numa disciplina para marcar como concluída (clique de novo para desmarcar) e ver os detalhes dela aqui.";return}
 const c=M[sel],m=matchCurr(c),inPlan=m&&plan.includes(m.offer.code);
 const missing=c.p.filter(p=>!done.has(p));
 let turmasHtml="";
 if(offerState==="loading")turmasHtml=`<p>Carregando turmas de ${semLabel(sem)}…</p>`;
 else if(offerState==="error")turmasHtml=`<p class="err">${esc(offerErr)}</p>`;
 else if(!m)turmasHtml=`<p class="warn">Sem turma em ${semLabel(sem)} no campus Joinville (nem pelo código ${esc(c.id)}, nem pelo nome).</p>`;
 else{
  const{ts,filtered}=turmasVisiveis(m.offer);
  turmasHtml=`<p><b>Turmas em ${semLabel(sem)}</b>${m.via==="nome"?` — ofertada como <b>${esc(m.offer.code)}</b> (mesmo nome, código diferente do currículo)`:""}${filtered?" · só do seu curso":""}:</p>
  <div style="overflow:auto"><table class="turmas"><thead><tr><th>Turma</th><th>Professor</th><th>Horários${$("chkRooms").checked?" e salas":""}</th><th>Vagas ocup./ofert.</th></tr></thead>
  <tbody>${ts.map(t=>turmaRow(m.offer,t,$("chkRooms").checked)).join("")}</tbody></table></div>`;
 }
 info.innerHTML=`<h2>${esc(c.n)}</h2>
  <p><b>${esc(c.id)}</b> · ${c.f}ª fase · ${c.h} h/a · ${Math.round(c.h/18)} créditos${done.has(c.id)?" · <b>concluída</b>":isAvail(c)?" · <b>disponível para cursar</b>":""}${inPlan?" · <b>na simulação</b>":""}</p>
  <p><b>Pré-requisitos diretos:</b> ${c.p.length?esc(c.p.map(nm).join(", ")):"nenhuma disciplina"}${note(c)?". "+esc(note(c)):""}</p>
  ${c.r?reqLine(c):""}
  <p><b>Libera diretamente:</b> ${c.s.length?esc(c.s.map(nm).join(", ")):"nenhuma"}</p>
  ${msg?`<p class="warn">${esc(msg)}</p>`:""}
  ${turmasHtml}
  <div class="actions">
   <button id="bDone" class="${done.has(c.id)?"":"donebtn"}">${done.has(c.id)?"Desmarcar concluída":"Marcar concluída"}</button>
   ${m?`<button id="bPlan" class="${inPlan?"":"primary"}">${inPlan?"Remover da simulação":"Adicionar à simulação"}</button>`
      :`<button disabled>Sem turma em ${semLabel(sem)}</button>`}
   ${inPlan?'<button id="bGoSim">Ver na grade do semestre</button>':""}
  </div>
  ${m&&!inPlan&&missing.length?`<p class="warn">Atenção: pré-requisito ainda não concluído (${esc(missing.map(nm).join(", "))}). Dá para simular mesmo assim.</p>`:""}`;
 $("bDone").onclick=()=>toggleDone(c);
 const bp=$("bPlan");if(bp)bp.onclick=()=>{if(inPlan)removeFromPlan(m.offer.code);
  else{addToPlan(m.offer.code,true);simMsg="";switchTab(true)}};
 const bg=$("bGoSim");if(bg)bg.onclick=()=>switchTab(true);
}
function toggleDone(c){
 msg="";
 if(done.has(c.id))undo(c.id);
 else{const f=c.p.filter(p=>!done.has(p));
  if(f.length){msg="Não dá para marcar: faltam os pré-requisitos "+f.map(nm).join(", ")+".";paint();return}
  if(c.re>doneH()){msg="Não dá para marcar: faltam "+(c.re-doneH())+" h/a cumpridas (exige "+c.re+" h/a de disciplinas concluídas).";paint();return}
  done.add(c.id)}
 save();paint();
}

/* ---------- fluxograma: montar e pintar ---------- */
function clr(){sel=null;msg="";paint()}
function pick(id){sel=id;msg="";anc=new Set(M[id].p);des=new Set(M[id].s);paint()}
function mkdd(host,onpick){
 host.innerHTML='<button class="ddb" aria-haspopup="listbox" aria-expanded="false"><span class="ddl"></span> <i aria-hidden="true">▾</i></button><span class="ddm" role="listbox" hidden></span>';
 const bt=host.querySelector(".ddb"),mn=host.querySelector(".ddm");
 const o={tg(v){mn.hidden=!v;bt.setAttribute("aria-expanded",v)},
  set(label,items,selv){host.querySelector(".ddl").textContent=label;
   mn.innerHTML=items.map(i=>`<button role="option" data-v="${i.v}"${i.off?" disabled":""} aria-selected="${i.v===selv}">${esc(i.t)}</button>`).join("")}};
 bt.onclick=e=>{e.stopPropagation();const v=mn.hidden;dds.forEach(d=>d.tg(false));o.tg(v)};
 mn.onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled)return;o.tg(false);onpick(b.dataset.v)};
 return o;
}
const dds=[],ddC=mkdd($("ddc"),v=>load(v,yr)),ddG=mkdd($("ddg"),v=>load(cur,v));
dds.push(ddC,ddG);
document.addEventListener("click",()=>dds.forEach(d=>d.tg(false)));
document.addEventListener("keydown",e=>{if(e.key==="Escape")dds.forEach(d=>d.tg(false))});

function load(id,y){
 const c=COURSES[id];if(!c.g[y])y=YEARS.find(v=>c.g[v]);
 cur=id;yr=y;lsSet("curso",id);lsSet("grade",y);K=c.g[y];G=K.G;M={};
 K.C.forEach(x=>M[x[0]]={id:x[0],n:x[1],f:x[2],h:x[3],p:x[4]?x[4].split(","):[],x:x[5]||"",s:[],r:0,re:0});
 Object.values(M).forEach(x=>x.p.forEach(p=>{if(M[p])M[p].s.push(x.id)}));
 gh={};Object.values(M).forEach(x=>{if(G[x.id])gh[G[x.id]]=Math.max(gh[G[x.id]]||0,x.h)});
 Object.values(M).forEach(x=>{const m=/Exige (\d+) h/.exec(x.x);
  x.r=(m&&/^Estágio/.test(x.n))?+m[1]:0;x.re=x.r;
  if(x.r){const ex=new Set([x.id]);(function w(i){M[i].s.forEach(s=>{if(!ex.has(s)){ex.add(s);w(s)}})})(x.id);
   let H=0;const gs=new Set();Object.values(M).forEach(z=>{if(ex.has(z.id))return;
    if(G[z.id])gs.add(G[z.id]);else H+=z.h});gs.forEach(g=>H+=gh[g]);x.re=Math.min(x.r,H)}});
 const ng=Object.values(M).filter(x=>!G[x.id]);
 T=ng.reduce((a,x)=>a+x.h,0)+Object.values(gh).reduce((a,h)=>a+h,0);
 N=ng.length+Object.keys(gh).length;
 let d=[];try{d=JSON.parse(lsGet(K.key)||"[]")}catch(e){}
 done=new Set(d.filter(i=>M[i]));sel=null;msg="";
 $("h1").textContent=K.title;
 $("sub").textContent="Currículo "+K.curr+". Clique numa disciplina para marcar/desmarcar como concluída e ver detalhes, pré-requisitos e turmas do semestre no painel abaixo.";
 $("foot").textContent=K.foot;
 ddC.set(c.label,Object.keys(COURSES).map(k=>({v:k,t:COURSES[k].label})),id);
 ddG.set("Grade "+y,YEARS.map(v=>({v,t:c.g[v]?"Grade "+v:"Grade "+v+" (ainda não adicionada)",off:!c.g[v]})),y);
 buildCols();paint();renderSim();
}
function buildCols(){
 cols.innerHTML="";const nf=Math.max(...Object.values(M).map(c=>c.f));
 for(let f=1;f<=nf;f++){
  const list=Object.values(M).filter(c=>c.f===f);if(!list.length)continue;
  const col=document.createElement("div");col.className="col";
  const hh=list.filter(c=>!G[c.id]).reduce((a,c)=>a+c.h,0)+
   [...new Set(list.filter(c=>G[c.id]).map(c=>G[c.id]))].reduce((a,g)=>a+gh[g],0);
  col.innerHTML=`<div class="ph">${f}ª fase<span>${hh} h/a</span></div>`;
  list.forEach(c=>{const d=document.createElement("div");d.className="c";d.tabIndex=0;
   d.dataset.id=c.id;d.setAttribute("role","button");
   d.innerHTML=`<span class="n">${esc(c.n)}</span><small>${esc(c.id)} · ${c.h} h/a${G[c.id]?" · escolha 1 de 2":""}</small>${c.r?'<em class="rq"><i></i></em>':""}<span class="tag" hidden>na simulação</span>`;
   /* clique no cartão marca/desmarca a disciplina (comportamento original)
      e já deixa o painel de detalhes nela; bloqueada só avisa no painel */
   d.onclick=()=>{sel=c.id;anc=new Set(c.p);des=new Set(c.s);toggleDone(c)};
   d.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();d.onclick()}};
   col.appendChild(d)});
  cols.appendChild(col);
 }
}
function paint(){
 const nn=enforce();if(nn&&!msg)msg="Desmarquei também "+nn+" disciplina(s) que dependiam dessas horas.";
 const H=doneH();
 Object.values(M).forEach(c=>{
  const e=cols.querySelector('[data-id="'+c.id+'"]');if(!e)return;
  let k="c";
  if(done.has(c.id))k+=" ok";else if(c.p.every(p=>done.has(p))&&c.re<=H)k+=" av";
  if(!done.has(c.id)&&c.re>H)k+=" lk";
  const m=matchCurr(c),planned=m&&plan.includes(m.offer.code);
  if(planned)k+=" planned";
  if(sel){if(c.id===sel)k+=" sel";else if(anc.has(c.id))k+=" up";
   else if(des.has(c.id))k+=" down"}
  e.className=k;
  e.setAttribute("aria-pressed",done.has(c.id)?"true":"false");
  const tag=e.querySelector(".tag");if(tag)tag.hidden=!planned;
  const bar=e.querySelector(".rq");
  if(bar){const q=c.re?Math.min(1,H/c.re):1;bar.firstChild.style.width=(100*q)+"%";
   bar.classList.toggle("full",q>=1)}
 });
 const gd=new Set([...done].filter(i=>G[i]).map(i=>G[i])),
  pct=[...done].filter(i=>!G[i]).reduce((a,i)=>a+M[i].h,0)+[...gd].reduce((a,g)=>a+gh[g],0),
  cnt=[...done].filter(i=>!G[i]).length+gd.size;
 $("pt").textContent=(100*pct/T).toFixed(1).replace(".",",")+"% concluído · "+cnt+" de "+N+
  " disciplinas · "+pct+" de "+T+" h/a";
 $("pb").style.width=(100*pct/T)+"%";
 const fm=$("fluxMsg");if(fm){fm.textContent=msg;fm.style.display=msg?"":"none"}
 renderInfo();
}

/* ---------- abas e ações ---------- */
function switchTab(sim){
 /* a troca em si é do scriptzinho logo após o </main> (window.showTab),
    que já chama renderSim ao abrir a simulação */
 if(typeof window.showTab==="function")window.showTab(sim);
 else{$("tabFlux").setAttribute("aria-selected",!sim);
  $("tabSim").setAttribute("aria-selected",sim);
  $("secFlux").hidden=sim;$("secSim").hidden=!sim;
  if(sim)renderSim()}
 window.scrollTo({top:0,behavior:"smooth"});
}
$("bClr").onclick=clr;
$("wrap").onclick=e=>{if(["wrap","cols"].includes(e.target.id)||e.target.classList.contains("col"))clr()};
(function(){const b=$("bRst");let tm;b.onclick=()=>{
 if(b.dataset.ask){clearTimeout(tm);delete b.dataset.ask;b.textContent="Zerar progresso";
  done.clear();save();clr()}
 else{b.dataset.ask=1;b.textContent="Toque de novo para apagar tudo";
  tm=setTimeout(()=>{delete b.dataset.ask;b.textContent="Zerar progresso"},4000)}}})();
$("chkMine").onchange=()=>{comboIdx=0;savePlan();renderSim();renderInfo()};
$("chkRooms").onchange=()=>{savePlan();renderSim();renderInfo()};
$("search").addEventListener("input",renderResults);
$("pgPrev").onclick=()=>{if(combos.length){comboIdx=(comboIdx-1+combos.length)%combos.length;renderSim()}};
$("pgNext").onclick=()=>{if(combos.length){comboIdx=(comboIdx+1)%combos.length;renderSim()}};
$("bClearPlan").onclick=()=>{plan=[];excluded=new Set();comboIdx=0;simMsg="Plano limpo.";
 savePlan();paint();renderSim();syncHash()};
$("bAvail").onclick=()=>{
 if(!byCode.size){simMsg="Ainda não há dados de turmas carregados, então não dá para montar o plano. Veja o aviso acima da busca e tente de novo.";renderSim();return}
 /* todas as disponíveis, de todas as fases (não só da menor fase):
    quem tem matéria espalhada pega as liberadas de qualquer fase */
 const av=Object.values(M).filter(isAvail)
  .sort((a,b)=>a.f-b.f||a.n.localeCompare(b.n,"pt-BR"));
 if(!av.length){simMsg="Nenhuma disciplina disponível agora (tudo concluído ou bloqueado por pré-requisito/horas).";renderSim();return}
 const before=plan.length,added=[],ja=[],semTurma=[],seenCodes=new Set();
 av.forEach(c=>{const m=matchCurr(c),rotulo=c.n+" ("+c.f+"ª fase)";
  if(!m)semTurma.push(rotulo);
  else if(seenCodes.has(m.offer.code))return;
  else{seenCodes.add(m.offer.code);
   if(plan.includes(m.offer.code))ja.push(rotulo);
   else{plan.push(m.offer.code);added.push(rotulo)}}});
 /* turmas equivalentes (mesma matéria, horário e professor = mesma aula
    com turmas juntas): mantém a primeira e desmarca as repetidas, para
    não simular junções idênticas variando só o código da turma. Elas
    continuam na lista, desmarcadas, e dá para remarcar manualmente. */
 let equivDesmarcadas=0;
 seenCodes.forEach(code=>{equivDesmarcadas+=desmarcarEquivalentes(code)});
 comboIdx=0;savePlan();paint();renderSim();syncHash();
 /* renderSim já calculou a melhor junção (máximo de disciplinas sem
    choque); a mensagem conta quantas entraram, quantas ficaram de fora
    e quais, com o motivo de cada exclusão */
 const combo=combos[0]||[],inC=new Set(combo.map(c=>c.code));
 const foraChoque=cachedItems.filter(i=>i.ts.length&&!inC.has(i.code));
 const foraSemSel=cachedItems.filter(i=>!i.ts.length);
 const fases=[...new Set(av.map(c=>c.f))];
 const manual=before-ja.length;
 simMsg="Disponíveis de todas as fases: "+av.length+" disciplina"+(av.length>1?"s":"")+
  (fases.length>1?" (fases "+fases.join(", ")+")":" ("+fases[0]+"ª fase)")+
  (added.length?"; "+added.length+" entraram agora no plano":"; nenhuma nova para adicionar")+
  (ja.length?"; "+ja.length+" já estavam":"")+
  (manual>0?"; o plano também tinha "+manual+" disciplina"+(manual>1?"s":"")+
   " fora das disponíveis, que entrou na conta":"")+". "+
  (plan.length&&combo.length===plan.length?
   "Cabem todas: "+combo.length+" de "+plan.length+" sem choque ("+
   Math.round(combosMeta.bestHa/18)+" créditos).":
   plan.length?"Melhor junção sem choque: entram "+combo.length+" de "+plan.length+
   " disciplinas do plano ("+Math.round(combosMeta.bestHa/18)+" créditos); ficam de fora "+
   (plan.length-combo.length)+".":"")+
  (foraChoque.length?" Fora nesta junção, por choque de horário: "+
   foraChoque.map(i=>labelForCode(i.code)).join(", ")+
   (combos.length>1?". Use ‹ › na grade para ver outras junções com "+combo.length+
    " disciplinas — pode trocar quais ficam de fora":"")+".":"")+
  (foraSemSel.length?" Fora por não ter turma selecionada: "+
   foraSemSel.map(i=>labelForCode(i.code)+" ("+i.reason+")").join(", ")+".":"")+
  (semTurma.length?" Sem turma em "+semLabel(sem)+": "+semTurma.join(", ")+".":"")+
  (equivDesmarcadas?" Desmarquei "+equivDesmarcadas+" turma(s) equivalente(s) repetida(s) "+
   "(mesmo horário e professor, mesma aula), mantendo a primeira de cada uma — "+
   "elas continuam na lista, é só remarcar se quiser.":"")+
  (combosMeta&&combosMeta.timedOut?" A busca bateu no limite de tempo, então essa é a melhor "+
   "junção encontrada até aqui, sem garantia de ser o mínimo absoluto de exclusões.":"");
 renderSimMsg();
};
$("bCopy").onclick=async()=>{
 const code=plan.length?"#p="+plan.join(",")+"&s="+sem:"";
 if(!code){simMsg="Plano vazio: nada para copiar.";renderSimMsg();return}
 try{await navigator.clipboard.writeText(code);
  simMsg="Código do plano copiado ("+code+"). Cole no fim do endereço da página para abrir o mesmo plano."}
 catch(e){simMsg="Copie manualmente o código do plano: "+code}
 renderSimMsg();
};
$("bImg").onclick=()=>{
 const combo=combos[comboIdx]||[];
 if(!combo.length){simMsg="Monte uma combinação antes de exportar a imagem.";renderSimMsg();return}
 const W=1280,H=820,x0=70,y0=70,cw=(W-x0-16)/6,ch=H-y0-16,T0=450,T1=1320;
 const cv=document.createElement("canvas");cv.width=W;cv.height=H;
 const g=cv.getContext("2d");
 g.fillStyle="#ffffff";g.fillRect(0,0,W,H);
 g.fillStyle="#14213a";g.font="600 22px 'IBM Plex Sans',sans-serif";
 g.fillText("Grade do semestre "+semLabel(sem)+" · UFSC Joinville",16,34);
 g.font="14px 'IBM Plex Sans',sans-serif";g.fillStyle="#5d6b82";
 g.fillText(combo.length+" de "+plan.length+" disciplinas · "+
  Math.round(combo.reduce((a,c)=>a+(c.ha||0),0)/18)+" créditos · junção "+(comboIdx+1)+" de "+combos.length,16,56);
 g.strokeStyle="#c9d3df";g.lineWidth=1;
 for(let d=0;d<6;d++){const x=x0+d*cw;
  g.fillStyle="#14213a";g.font="600 15px 'IBM Plex Sans',sans-serif";g.textAlign="center";
  g.fillText(DAYS[d+2],x+cw/2,y0-8);g.textAlign="left";
  g.strokeRect(x,y0,cw,ch)}
 g.font="11px 'IBM Plex Sans',sans-serif";g.fillStyle="#5d6b82";
 for(let m=T0;m<=T1;m+=60){const y=y0+(m-T0)/(T1-T0)*ch;
  g.fillText(fmtTime(m),26,y+4);
  g.beginPath();g.moveTo(x0,y);g.lineTo(W-16,y);g.stroke()}
 combo.forEach(({code,off,t})=>t.aulas.forEach(a=>{
  const x=x0+(a.dia-2)*cw+3,y=y0+(a.ini-T0)/(T1-T0)*ch,
   h=Math.max(30,a.count*50/(T1-T0)*ch);
  g.fillStyle=colorOf(code);
  g.beginPath();g.roundRect(x,y,cw-6,h,6);g.fill();
  g.fillStyle="#fff";g.font="600 12px 'IBM Plex Sans',sans-serif";
  g.fillText(code+" · "+t.id,x+6,y+16);
  g.font="11px 'IBM Plex Sans',sans-serif";
  g.fillText(fmtTime(a.ini)+"–"+fmtTime(a.ini+a.count*50)+
   ($("chkRooms").checked&&a.sala?" · "+a.sala:""),x+6,y+32);
  const nm2=off.name.length>26?off.name.slice(0,25)+"…":off.name;
  if(h>52)g.fillText(nm2,x+6,y+48);
 }));
 const a=document.createElement("a");
 a.download="grade-"+semLabel(sem)+".png";a.href=cv.toDataURL("image/png");a.click();
};

/* ---------- início ---------- */
(function init(){
 /* plano salvo / vindo do endereço (#p=COD,COD&s=20271) */
 let saved=null;try{saved=JSON.parse(lsGet("simulacao")||"null")}catch(e){}
 if(saved){if(SEMESTERS.includes(saved.sem))sem=saved.sem;
  plan=Array.isArray(saved.plan)?saved.plan:[];
  excluded=new Set(saved.excluded||[]);
  if(saved.mine===false)$("chkMine").checked=false;
  if(saved.rooms)$("chkRooms").checked=true}
 try{const h=new URLSearchParams(location.hash.replace(/^#/,""));
  if(h.get("p")){plan=h.get("p").split(",").filter(Boolean);
   if(SEMESTERS.includes(h.get("s")))sem=h.get("s")}}
 catch(e){}
 const lc=lsGet("curso"),lg=lsGet("grade"),lsem=lsGet("semestre");
 if(!plan.length&&SEMESTERS.includes(lsem))sem=lsem;
 load(COURSES[lc]?lc:"meca",lg||"2016");
 loadOffer(sem);
 $("foot2").innerHTML="Simulador não oficial, inspirado no <a href=\"https://matrufsc.github.io/\" target=\"_blank\" rel=\"noopener\">MatrUFSC</a>: "+
  "turmas, professores, vagas e horários vêm dos dados públicos do CAGR republicados pelo MatrUFSC (campus Joinville), "+
  "buscados ao abrir a página. A matrícula de verdade é no CAGR — confira lá antes de fechar. "+
  "Progresso e plano ficam salvos neste navegador; o plano também vai no endereço da página (#p=…) para compartilhar.";
})();

