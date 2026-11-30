let cur="meca",yr="2016",K=null,M={},G={},gh={},T=0,N=0,msg="",done=new Set(),sel=null,anc=new Set(),des=new Set();
const cols=document.getElementById("cols"),info=document.getElementById("info");
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const save=()=>lsSet(K.key,JSON.stringify([...done]));
const nm=i=>M[i].n;
function undo(id){done.delete(id);M[id].s.forEach(s=>{if(done.has(s))undo(s)})}
function clr(){sel=null;msg="";info.textContent="Selecione uma disciplina.";paint()}
function pick(id){sel=id;anc=new Set(M[id].p);des=new Set(M[id].s);paint()}
function mkdd(host,onpick){
 host.innerHTML='<button class="ddb" aria-haspopup="listbox" aria-expanded="false"><span class="ddl"></span> <i aria-hidden="true">▾</i></button><span class="ddm" role="listbox" hidden></span>';
 const bt=host.querySelector(".ddb"),mn=host.querySelector(".ddm");
 const o={tg(v){mn.hidden=!v;bt.setAttribute("aria-expanded",v)},set(label,items,selv){host.querySelector(".ddl").textContent=label;
  mn.innerHTML=items.map(i=>`<button role="option" data-v="${i.v}"${i.off?" disabled":""} aria-selected="${i.v===selv}">${i.t}</button>`).join("")}};
 bt.onclick=e=>{e.stopPropagation();const v=mn.hidden;dds.forEach(d=>d.tg(false));o.tg(v)};
 mn.onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled)return;o.tg(false);onpick(b.dataset.v)};
 return o}
const dds=[],ddC=mkdd(document.getElementById("ddc"),v=>load(v,yr)),ddG=mkdd(document.getElementById("ddg"),v=>load(cur,v));
dds.push(ddC,ddG);
document.addEventListener("click",()=>dds.forEach(d=>d.tg(false)));
document.addEventListener("keydown",e=>{if(e.key==="Escape")dds.forEach(d=>d.tg(false))});
function load(id,y){
 const c=COURSES[id];if(!c.g[y])y=YEARS.find(v=>c.g[v]);
 cur=id;yr=y;lsSet("curso",id);lsSet("grade",y);K=c.g[y];G=K.G;M={};
 K.C.forEach(c=>M[c[0]]={id:c[0],n:c[1],f:c[2],h:c[3],p:c[4]?c[4].split(","):[],x:c[5]||"",s:[]});
 Object.values(M).forEach(c=>c.p.forEach(p=>M[p].s.push(c.id)));
 gh={};Object.values(M).forEach(c=>{if(G[c.id])gh[G[c.id]]=Math.max(gh[G[c.id]]||0,c.h)});
 const ng=Object.values(M).filter(c=>!G[c.id]);
 T=ng.reduce((a,c)=>a+c.h,0)+Object.values(gh).reduce((a,h)=>a+h,0);N=ng.length+Object.keys(gh).length;
 let d=[];try{d=JSON.parse(lsGet(K.key)||"[]")}catch(e){}
 done=new Set(d.filter(i=>M[i]));sel=null;msg="";
 document.getElementById("h1").textContent=K.title;document.getElementById("foot").textContent=K.foot;
 document.getElementById("sub").textContent="Currículo "+K.curr+". Toque numa disciplina para marcá-la como concluída (toque de novo para desmarcar). Ela mostra só o que vem logo antes e logo depois.";
 ddC.set(c.label,Object.keys(COURSES).map(k=>({v:k,t:COURSES[k].label})),id);
 ddG.set("Grade "+y,YEARS.map(v=>({v,t:c.g[v]?"Grade "+v:"Grade "+v+" (ainda não adicionada)",off:!c.g[v]})),y);
 build();info.textContent="Selecione uma disciplina.";paint()}
function build(){
 cols.innerHTML="";const nf=Math.max(...Object.values(M).map(c=>c.f));
 for(let f=1;f<=nf;f++){
  const list=Object.values(M).filter(c=>c.f===f),col=document.createElement("div");col.className="col";if(!list.length)continue;
  const hh=list.filter(c=>!G[c.id]).reduce((a,c)=>a+c.h,0)+[...new Set(list.filter(c=>G[c.id]).map(c=>G[c.id]))].reduce((a,g)=>a+gh[g],0);
  col.innerHTML=`<div class="ph">${f}ª fase<span>${hh} h/a</span><button class="pb" data-f="${f}"></button></div>`;
  list.forEach(c=>{const d=document.createElement("div");d.className="c";d.tabIndex=0;d.id=c.id;
   d.innerHTML=`<span class="n">${c.n}</span><small>${c.id} · ${c.h} h/a${G[c.id]?" · escolha 1 de 2":""}</small>`;
   const t=()=>{if(sel===c.id){if(done.has(c.id)){undo(c.id);save()}clr();return}msg="";
    if(done.has(c.id))undo(c.id);else{const f=c.p.filter(p=>!done.has(p));if(f.length)msg="Não dá para marcar: faltam os pré-requisitos "+f.map(nm).join(", ")+".";else done.add(c.id)}save();pick(c.id)};
   d.onclick=t;d.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();t()}};col.appendChild(d)});
  cols.appendChild(col)}
 cols.querySelectorAll(".pb").forEach(b=>b.onclick=()=>{
  const l=Object.values(M).filter(c=>c.f==b.dataset.f&&!G[c.id]),any=Object.values(M).some(c=>c.f==b.dataset.f&&done.has(c.id));msg="";
  if(any)Object.values(M).filter(c=>c.f==b.dataset.f).forEach(c=>undo(c.id));else{let sk=0;l.forEach(c=>{if(done.has(c.id))return;if(c.p.every(p=>done.has(p)))done.add(c.id);else sk++});if(sk)msg=sk+" disciplina(s) não foram marcadas por falta de pré-requisito."}
  save();paint();if(msg&&!sel)info.textContent=msg})}
function paint(){
 cols.querySelectorAll(".pb").forEach(b=>{b.textContent=Object.values(M).some(c=>c.f==b.dataset.f&&done.has(c.id))?"Desmarcar fase":"Concluir fase"});
 Object.values(M).forEach(c=>{const e=document.getElementById(c.id);let k="c";
  if(done.has(c.id))k+=" ok";else if(c.p.every(p=>done.has(p)))k+=" av";
  if(sel){if(c.id===sel)k+=" sel";else if(anc.has(c.id))k+=" up";else if(des.has(c.id))k+=" down"}
  e.className=k});
 const gd=new Set([...done].filter(i=>G[i]).map(i=>G[i])),pct=[...done].filter(i=>!G[i]).reduce((a,i)=>a+M[i].h,0)+[...gd].reduce((a,g)=>a+gh[g],0),cnt=[...done].filter(i=>!G[i]).length+gd.size;
 document.getElementById("pt").textContent=`${(100*pct/T).toFixed(1).replace(".",",")}% concluído · ${cnt} de ${N} disciplinas · ${pct} de ${T} h/a`;
 document.getElementById("pb").style.width=(100*pct/T)+"%";
 if(sel){const c=M[sel];
  info.innerHTML=`<h2>${c.n}</h2><p><b>${c.id}</b> · ${c.f}ª fase · ${c.h} h/a</p>
  <p><b>Pré-requisitos diretos:</b> ${c.p.length?c.p.map(nm).join(", "):"nenhuma disciplina"}${c.x?". "+c.x:""}</p>
  <p><b>Libera diretamente:</b> ${c.s.length?c.s.map(nm).join(", "):"nenhuma"}</p>${msg?`<p style="color:var(--down)"><b>${msg}</b></p>`:""}`}}
document.getElementById("bClr").onclick=clr;
document.getElementById("wrap").onclick=e=>{if(e.target.id==="wrap"||e.target.id==="cols"||e.target.classList.contains("col"))clr()};
{const b=document.getElementById("bRst");let tm;b.onclick=()=>{if(b.dataset.ask){clearTimeout(tm);delete b.dataset.ask;b.textContent="Zerar progresso";done.clear();save();clr()}else{b.dataset.ask=1;b.textContent="Toque de novo para apagar tudo";tm=setTimeout(()=>{delete b.dataset.ask;b.textContent="Zerar progresso"},4000)}}}
const lc=lsGet("curso"),lg=lsGet("grade");load(COURSES[lc]?lc:"meca",lg||"2016");
