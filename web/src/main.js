import "./style.css";
import {basicSetup, EditorView} from "codemirror";
import {EditorState, Compartment, StateField, StateEffect} from "@codemirror/state";
import {Decoration, WidgetType, keymap} from "@codemirror/view";
import {indentWithTab} from "@codemirror/commands";
import {cpp} from "@codemirror/lang-cpp";
import {python} from "@codemirror/lang-python";
import {java} from "@codemirror/lang-java";
import {javascript} from "@codemirror/lang-javascript";
import {html} from "@codemirror/lang-html";
import {css} from "@codemirror/lang-css";
import {php} from "@codemirror/lang-php";
import {go} from "@codemirror/lang-go";
import {rust} from "@codemirror/lang-rust";
import {sql} from "@codemirror/lang-sql";
import {oneDark} from "@codemirror/theme-one-dark";
import {Home, Clock, BookOpen, Bookmark, Settings, Plus, FolderOpen, MoreVertical, Play, ChevronLeft, Copy, Eraser, Trash2, Pencil, X, Sun, Moon, Monitor, Code2, Terminal, Eye, Save} from "lucide";
import {LANGS, PISTON, EXAMPLES} from "./langs.js";

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function icon(node,size=20){const [tag,attrs,children]=node;const kids=(children||[]).map(([t,a])=>`<${t} ${Object.entries(a).map(([k,v])=>`${k}="${v}"`).join(" ")}/>`).join("");return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${kids}</svg>`;}
const LOGO=`<svg class="logo" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#007AFF" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"><path d="M198 74 A86 86 0 1 0 198 182"/><path d="M102 90 L148 128 L102 166"/></g></svg>`;
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};
let projects=store.get("cf.projects",[]);
let snippets=store.get("cf.snippets",[]);
let runs=store.get("cf.runs",[]);
let settings=Object.assign({theme:"system",fontSize:14},store.get("cf.settings",{}));
let view="home", current=null, editor=null, blankValues=[], extraBlanks=0, outputState=null, running=false;
const saveAll=()=>{store.set("cf.projects",projects);store.set("cf.snippets",snippets);store.set("cf.runs",runs);store.set("cf.settings",settings);};
function applyTheme(){const dark=settings.theme==="dark"||(settings.theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=dark?"dark":"light";document.documentElement.style.setProperty("--code-size",settings.fontSize+"px");return dark;}
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",()=>{applyTheme();render();});
const langExt=l=>({c:cpp,cpp:cpp,python,java,javascript,typescript:()=>javascript({typescript:true}),html,css,php,go,rust,sql,kotlin:java,csharp:java}[l]||(()=>[]))();
const badge=l=>`<div class="langbadge" style="background:${LANGS[l].color}">${esc(LANGS[l].name.replace("JavaScript","JS").replace("TypeScript","TS").slice(0,4))}</div>`;
const fmtDate=t=>new Date(t).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})+" · "+new Date(t).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});

function header(){return `<header class="top">${LOGO}<div class="wordmark">Code<span>Flow</span></div></header>`;}
function bottomNav(){const items=[["home","Home",Home],["recent","Recent",Clock],["examples","Examples",BookOpen],["snippets","Snippets",Bookmark],["settings","Settings",Settings]];
 return `<nav class="bottom">${items.map(([v,label,ic])=>`<button data-nav="${v}" class="${view===v?"active":""}">${icon(ic,23)}${label}</button>`).join("")}</nav>`;}
function projectCard(p){return `<div class="card project" data-open="${p.id}">${badge(p.lang)}<div class="meta"><div class="name">${esc(p.name)}</div><div class="sub">${LANGS[p.lang].name} · ${fmtDate(p.updated)}</div></div><button class="iconbtn" data-menu="${p.id}" aria-label="Options">${icon(MoreVertical)}</button></div>`;}

function homeView(){const recent=[...projects].sort((a,b)=>b.updated-a.updated).slice(0,4);
 return `${header()}<main><h1 class="welcome">Welcome to CodeFlow</h1><p class="subtitle">Your coding workspace.</p>
 <div class="actions"><button class="btn primary" id="newProject">${icon(Plus,17)}New Project</button><button class="btn secondary" id="openProject">${icon(FolderOpen,17)}Open Project</button></div>
 <h2 class="section">Recent Projects${projects.length?`<button class="see" data-nav="recent">See all</button>`:""}</h2>
 ${recent.length?recent.map(projectCard).join(""):`<div class="card empty">No projects yet.<br>Tap New Project to start coding.</div>`}
 <h2 class="section">Supported Languages</h2>
 <div class="langgrid">${Object.entries(LANGS).map(([k,l])=>`<div class="langtile" data-newlang="${k}">${badge(k)}<div class="lname">${l.name}</div><div class="lfile">${l.file}</div></div>`).join("")}</div>
 </main>${bottomNav()}`;}
function recentView(){const list=[...projects].sort((a,b)=>b.updated-a.updated);
 return `${header()}<main><h1 class="welcome">Recent Projects</h1><p class="subtitle">${list.length} project${list.length===1?"":"s"} on this device.</p>
 ${list.length?list.map(projectCard).join(""):`<div class="card empty">No projects yet.</div>`}</main>${bottomNav()}`;}
function examplesView(q=""){const list=EXAMPLES.filter(e=>(e.title+LANGS[e.lang].name).toLowerCase().includes(q.toLowerCase()));
 return `${header()}<main><h1 class="welcome">Examples</h1><p class="subtitle">Ready-to-run programs. Tap one to open it.</p>
 <input class="search" id="exSearch" placeholder="Search examples" value="${esc(q)}">
 ${list.map((e,i)=>`<div class="card project" data-example="${EXAMPLES.indexOf(e)}">${badge(e.lang)}<div class="meta"><div class="name">${esc(e.title)}</div><div class="sub">${LANGS[e.lang].name} · ${esc(e.desc)}</div></div></div>`).join("")||`<div class="card empty">No examples match.</div>`}
 </main>${bottomNav()}`;}
function snippetsView(){return `${header()}<main><h1 class="welcome">Snippets</h1><p class="subtitle">Code you saved for later.</p>
 ${snippets.length?snippets.map((s,i)=>`<div class="card" style="margin-bottom:10px"><div style="display:flex;align-items:center;gap:12px">${badge(s.lang)}<div class="meta" style="flex:1"><div class="name" style="font-weight:600">${esc(s.name)}</div><div class="sub" style="color:var(--secondary);font-size:13px">${LANGS[s.lang].name} · ${fmtDate(s.updated)}</div></div><button class="iconbtn" data-snipdel="${i}">${icon(Trash2)}</button></div><div class="snipcode">${esc(s.code)}</div><button class="chipbtn" data-snipopen="${i}" style="margin-top:10px">${icon(Code2,14)}Open in editor</button></div>`).join(""):`<div class="card empty">No snippets yet.<br>Save one from the editor.</div>`}
 </main>${bottomNav()}`;}
function settingsView(){const seg=(val,label,ic)=>`<button data-theme="${val}" class="${settings.theme===val?"active":""}">${label}</button>`;
 return `${header()}<main><h1 class="welcome">Settings</h1><p class="subtitle">Make CodeFlow yours.</p>
 <div class="card">
 <div class="setrow"><div><div class="lab">Appearance</div><div class="desc">Light, dark, or follow your phone</div></div></div>
 <div class="seg" style="margin:12px 0 6px">${seg("light","Light")}${seg("dark","Dark")}${seg("system","System")}</div>
 <div class="setrow"><div><div class="lab">Editor font size</div><div class="desc">${settings.fontSize}px</div></div>
 <div style="display:flex;gap:8px"><button class="chipbtn" id="fontMinus">A−</button><button class="chipbtn" id="fontPlus">A+</button></div></div>
 <div class="setrow" style="border:none"><div><div class="lab">About</div><div class="desc">CodeFlow 1.2 · ${projects.length} projects · ${runs.length} runs on this device</div></div></div>
 </div>
 <p class="note">Code runs on public execution sandboxes (Wandbox / Judge0 / Piston). Never paste passwords, API keys, or secrets into code you run.</p>
 </main>${bottomNav()}`;}

/* ---------- input blanks ---------- */
function detectInputs(code,lang){
 const out=[];const lines=code.split("\n");
 lines.forEach((line,li)=>{
  let vars=null;
  let m=line.match(/\bscanf\s*\((.*)\)/); if(m){vars=[...m[1].matchAll(/&\s*([A-Za-z_]\w*)/g)].map(x=>x[1]);}
  if(!vars){m=line.match(/\bcin\s*>>(.+)/); if(m)vars=m[1].split(">>").map(s=>s.trim().replace(/;.*/,"")).filter(s=>/^[A-Za-z_]\w*$/.test(s));}
  if(!vars){m=line.match(/^\s*([A-Za-z_]\w*)\s*=.*\binput\s*\(/); if(m)vars=[m[1]];}
  if(!vars&&/\binput\s*\(/.test(line)&&lang==="python")vars=["input"];
  if(!vars){const ms=[...line.matchAll(/([A-Za-z_]\w*)\s*=\s*\w+\.next\w*\s*\(/g)]; if(ms.length)vars=ms.map(x=>x[1]);}
  if(!vars){m=line.match(/fmt\.Scan\w*\s*\(([^)]*)\)/); if(m)vars=[...m[1].matchAll(/&\s*([A-Za-z_]\w*)/g)].map(x=>x[1]);}
  if(!vars&&/Console\.ReadLine\s*\(/.test(line)){m=line.match(/([A-Za-z_]\w*)\s*=/);vars=[m?m[1]:"input"];}
  if(!vars&&/fgets\s*\(\s*STDIN/.test(line)){m=line.match(/\$([A-Za-z_]\w*)\s*=/);vars=[m?m[1]:"input"];}
  if(!vars&&/read_line\s*\(/.test(line)){m=line.match(/&\s*mut\s+([A-Za-z_]\w*)/)||line.match(/read_line\s*\(\s*&mut\s+([A-Za-z_]\w*)/);vars=[m?m[1]:"input"];}
  if(!vars&&/\breadln\s*\(/.test(line))vars=["a","b"];
  if(!vars&&/readFileSync\(0/.test(line))vars=["a","b"];
  if(vars&&vars.length)out.push({line:li,vars});
 });
 return out;
}
class BlankWidget extends WidgetType{
 constructor(idx,label){super();this.idx=idx;this.label=label;}
 eq(o){return o.idx===this.idx&&o.label===this.label;}
 toDOM(){const span=document.createElement("span");span.className="inputblank";
  const input=document.createElement("input");input.placeholder=this.label;input.value=blankValues[this.idx]||"";
  input.setAttribute("aria-label","Value for "+this.label);
  input.addEventListener("input",()=>{blankValues[this.idx]=input.value;});
  input.addEventListener("keydown",e=>e.stopPropagation());
  span.appendChild(input);return span;}
 ignoreEvent(){return true;}
}
const setBlanks=StateEffect.define();
const blankField=StateField.define({create:()=>Decoration.none,update(deco,tr){deco=deco.map(tr.changes);for(const e of tr.effects)if(e.is(setBlanks))deco=e.value;return deco;},provide:f=>EditorView.decorations.from(f)});
function refreshBlanks(){
 if(!editor||!current)return;
 const code=editor.state.doc.toString();
 const groups=detectInputs(code,current.lang);
 const decos=[];let idx=0;
 for(const g of groups){const line=editor.state.doc.line(g.line+1);
  for(const v of g.vars){decos.push(Decoration.widget({widget:new BlankWidget(idx,v),side:1}).range(line.to));idx++;}}
 const total=idx+extraBlanks;
 blankValues.length=Math.max(blankValues.length,total);
 editor.dispatch({effects:setBlanks.of(Decoration.set(decos,true))});
 const bar=$("#blankBar"); if(bar)bar.innerHTML=groups.length?`<span class="note" style="margin:0">Fill the underlined blanks in your code, then Run.</span> <button class="chipbtn" id="addBlank">+ Add another value</button>`:"";
 const add=$("#addBlank"); if(add)add.onclick=()=>{extraBlanks++;blankValues.push("");renderOutput();};
}
let blankTimer=null;
function scheduleBlanks(){clearTimeout(blankTimer);blankTimer=setTimeout(refreshBlanks,350);}

/* ---------- editor ---------- */
const themeComp=new Compartment(), langComp=new Compartment();
function editorView(p){
 const L=LANGS[p.lang];
 return `<div class="editorwrap">
 <div class="editortop"><button class="iconbtn" id="backBtn" aria-label="Back">${icon(ChevronLeft,24)}</button>
 <div class="tab">${esc(L.file)}</div>
 <select id="langSel" aria-label="Language">${Object.entries(LANGS).map(([k,l])=>`<option value="${k}" ${k===p.lang?"selected":""}>${l.name}</option>`).join("")}</select>
 <button class="iconbtn" id="saveSnippet" aria-label="Save snippet">${icon(Save)}</button>
 <button class="runbtn" id="runBtn">${icon(Play,15)}${L.preview?"Preview":"Run"}</button></div>
 <div id="cm"></div>
 <div class="panel"><div id="blankBar" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px"></div>
 <div id="outputArea"></div>
 <p class="note">Runs on a public sandbox — don't paste passwords or API keys.</p></div></div>`;
}
function mountEditor(p){
 const dark=applyTheme();
 editor=new EditorView({parent:$("#cm"),state:EditorState.create({doc:p.code,extensions:[
  basicSetup,keymap.of([indentWithTab]),langComp.of(langExt(p.lang)),themeComp.of(dark?oneDark:[]),blankField,
  EditorView.lineWrapping,
  EditorView.updateListener.of(u=>{if(u.docChanged){p.code=u.state.doc.toString();p.updated=Date.now();saveAll();scheduleBlanks();}})
 ]})});
 refreshBlanks();renderOutput();
 $("#backBtn").onclick=()=>{view="home";current=null;render();};
 $("#langSel").onchange=e=>{p.lang=e.target.value;if(!p.code.trim()||Object.values(LANGS).some(l=>l.tpl===p.code))p.code=LANGS[p.lang].tpl;p.updated=Date.now();blankValues=[];extraBlanks=0;outputState=null;saveAll();render();};
 $("#runBtn").onclick=runCurrent;
 $("#saveSnippet").onclick=()=>{snippets.unshift({name:p.name+" snippet",lang:p.lang,code:p.code,updated:Date.now()});saveAll();toast("Snippet saved");};
}
function renderOutput(){
 const area=$("#outputArea");if(!area||!current)return;
 const L=LANGS[current.lang];
 if(L.preview&&outputState?.preview){area.innerHTML=`<div class="panelhead">${icon(Eye,16)}<span class="ptitle">Preview</span></div><iframe class="preview" sandbox="allow-scripts" srcdoc="${esc(outputState.preview)}"></iframe>`;return;}
 const extra=extraBlanks?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${Array.from({length:extraBlanks},(_,i)=>{const idx=detectInputs(current.code,current.lang).reduce((n,g)=>n+g.vars.length,0)+i;return `<span class="inputblank"><input data-extra="${idx}" placeholder="value" value="${esc(blankValues[idx]||"")}"></span>`;}).join("")}</div>`:"";
 area.innerHTML=`${extra}<div class="panelhead">${icon(Terminal,16)}<span class="ptitle">Program output</span><span class="spacer"></span>
 <button class="chipbtn" id="copyOut">${icon(Copy,14)}Copy</button><button class="chipbtn" id="clearOut">${icon(Eraser,14)}Clear</button></div>
 ${outputState?.warn?`<div class="warn">${esc(outputState.warn)}</div>`:""}
 <div class="outputbox">${outputState?.text!=null?`<pre>${esc(outputState.text)||"(no output)"}</pre>`:`<span class="placeholder">Tap Run and your program output appears here.</span>`}</div>
 ${outputState?.status?`<div class="statusline">${outputState.status}</div>`:""}`;
 area.querySelectorAll("[data-extra]").forEach(inp=>inp.oninput=()=>blankValues[+inp.dataset.extra]=inp.value);
 const cp=$("#copyOut");if(cp)cp.onclick=()=>{navigator.clipboard?.writeText(outputState?.text||"");toast("Output copied");};
 const cl=$("#clearOut");if(cl)cl.onclick=()=>{outputState=null;renderOutput();};
}
async function postJSON(url,body,timeout=60000){
 const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),timeout);
 try{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:ctl.signal});
  if(!r.ok)throw new Error("HTTP "+r.status);return await r.json();}
 finally{clearTimeout(t);}
}
async function runWandbox(L,code,stdin){
 const d=await postJSON("https://wandbox.org/api/compile.json",{compiler:L.compiler,code,stdin,save:false});
 // Wandbox *_message fields already combine stdout+stderr, so adding
 // *_output / *_error as well printed everything twice. Prefer *_message.
 const compiler=d.compiler_message||d.compiler_error||"";
 const program=d.program_message||[d.program_output,d.program_error].filter(Boolean).join("");
 return {text:[compiler,program].filter(Boolean).join(""),exit:d.status};
}
async function runJudge0(L,code,stdin){
 const d=await postJSON("https://ce.judge0.com/submissions?base64_encoded=false&wait=true",{language_id:L.judge0,source_code:code,stdin},90000);
 return {text:[d.compile_output,d.stderr,d.stdout].filter(Boolean).join("")||d.message||"",exit:d.status?.id===3?0:1};
}
async function runPiston(lang,L,code,stdin){
 const p=PISTON[lang];if(!p)throw new Error("No fallback backend for "+L.name);
 const d=await postJSON("https://emkc.org/api/v2/piston/execute",{language:p[0],version:p[1],files:[{name:L.file,content:code}],stdin});
 const text=[d.compile?.stderr,d.compile?.stdout,d.run?.stderr,d.run?.stdout].filter(Boolean).join("");
 return {text,exit:d.run?.code};
}
async function runCurrent(){
 if(running)return;
 const p=current,L=LANGS[p.lang];const btn=$("#runBtn");
 if(L.preview){const doc=p.lang==="css"?`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${p.code}</style></head><body><h1>Hello from CodeFlow</h1><p>Your coding workspace.</p></body></html>`:p.code;
  outputState={preview:doc};renderOutput();return;}
 const groups=detectInputs(p.code,p.lang);const needed=groups.reduce((n,g)=>n+g.vars.length,0)+extraBlanks;
 const values=Array.from({length:needed},(_,i)=>(blankValues[i]||"").trim());
 if(needed&&values.some(v=>v==="")){outputState={text:outputState?.text??null,warn:"Fill every underlined blank first — or add values, then Run."};renderOutput();
  const first=[...document.querySelectorAll(".inputblank input")].find(i=>!i.value.trim());first?.focus();return;}
 const stdin=values.join("\n")+(values.length?"\n":"");
 running=true;btn.disabled=true;btn.textContent="Running…";
 outputState={text:"",status:`<span>Compiling and running on ${L.judge0?"Judge0":"Wandbox"}…</span>`};renderOutput();
 const t0=performance.now();
 try{
  let res,backend=L.judge0?"Judge0":"Wandbox";
  try{res=L.judge0?await runJudge0(L,p.code,stdin):await runWandbox(L,p.code,stdin);}
  catch(e1){backend="Piston (fallback)";res=await runPiston(p.lang,L,p.code,stdin);}
  const secs=((performance.now()-t0)/1000).toFixed(2);
  const ok=String(res.exit)==="0";
  outputState={text:res.text,status:`<span class="${ok?"ok":"err"}">${ok?"Finished":"Exited with code "+esc(res.exit)}</span><span>${backend}</span><span>${secs}s</span>`};
  runs.unshift({lang:p.lang,at:Date.now(),ok});runs=runs.slice(0,100);saveAll();
 }catch(e){
  outputState={text:"",status:`<span class="err">Backend down or no internet.</span><span>${esc(e.message||e)}</span><span>Check your connection and tap Run again.</span>`};
 }finally{running=false;btn.disabled=false;btn.innerHTML=`${icon(Play,15)}Run`;renderOutput();}
}

/* ---------- sheets / toast ---------- */
function sheet(html){const m=document.createElement("div");m.className="menu";m.innerHTML=`<div class="sheet">${html}</div>`;
 m.onclick=e=>{if(e.target===m)m.remove();};document.body.appendChild(m);return m;}
function toast(msg){const t=document.createElement("div");t.textContent=msg;
 t.style.cssText="position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:var(--text);color:var(--bg);padding:10px 18px;border-radius:999px;font-weight:600;font-size:14px;z-index:99;box-shadow:0 8px 24px rgba(0,0,0,.2)";
 document.body.appendChild(t);setTimeout(()=>t.remove(),1800);}
function newProjectSheet(preselect="c"){
 const m=sheet(`<h3>New Project</h3><input type="text" id="npName" placeholder="Project name" value="Untitled">
 <div class="langgrid" style="max-height:46vh;overflow-y:auto">${Object.entries(LANGS).map(([k,l])=>`<div class="langtile" data-np="${k}" style="${k===preselect?"outline:2px solid var(--accent)":""}">${badge(k)}<div class="lname">${l.name}</div></div>`).join("")}</div>`);
 m.querySelectorAll("[data-np]").forEach(el=>el.onclick=()=>{
  const lang=el.dataset.np;const name=m.querySelector("#npName").value.trim()||"Untitled";
  const p={id:Date.now()+"",name,lang,code:LANGS[lang].tpl,updated:Date.now()};
  projects.unshift(p);saveAll();m.remove();openProject(p);});
}
function projectMenu(p){
 const m=sheet(`<h3>${esc(p.name)}</h3>
 <button class="row" id="pmOpen">${icon(FolderOpen)}Open</button>
 <button class="row" id="pmRename">${icon(Pencil)}Rename</button>
 <button class="row danger" id="pmDelete">${icon(Trash2)}Delete project</button>`);
 m.querySelector("#pmOpen").onclick=()=>{m.remove();openProject(p);};
 m.querySelector("#pmRename").onclick=()=>{m.innerHTML=`<div class="sheet"><h3>Rename project</h3><input type="text" id="rn" value="${esc(p.name)}"><button class="btn primary" id="rnSave" style="width:100%;justify-content:center">Save</button></div>`;
  m.querySelector("#rnSave").onclick=()=>{p.name=m.querySelector("#rn").value.trim()||p.name;p.updated=Date.now();saveAll();m.remove();render();};};
 m.querySelector("#pmDelete").onclick=()=>{projects=projects.filter(x=>x.id!==p.id);saveAll();m.remove();render();toast("Project deleted");};
}
function openProject(p){current=p;view="editor";blankValues=[];extraBlanks=0;outputState=null;render();}

function render(){
 applyTheme();
 if(editor){editor.destroy();editor=null;}
 const app=$("#app");
 if(view==="editor"&&current){app.innerHTML=editorView(current);mountEditor(current);return;}
 app.innerHTML={home:homeView,recent:recentView,examples:()=>examplesView(),snippets:snippetsView,settings:settingsView}[view]();
 app.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{view=b.dataset.nav;render();});
 app.querySelectorAll("[data-open]").forEach(el=>el.onclick=e=>{if(e.target.closest("[data-menu]"))return;openProject(projects.find(p=>p.id===el.dataset.open));});
 app.querySelectorAll("[data-menu]").forEach(b=>b.onclick=e=>{e.stopPropagation();projectMenu(projects.find(p=>p.id===b.dataset.menu));});
 app.querySelectorAll("[data-newlang]").forEach(el=>el.onclick=()=>newProjectSheet(el.dataset.newlang));
 const np=$("#newProject");if(np)np.onclick=()=>newProjectSheet();
 const op=$("#openProject");if(op)op.onclick=()=>{view="recent";render();};
 app.querySelectorAll("[data-example]").forEach(el=>el.onclick=()=>{const e=EXAMPLES[+el.dataset.example];
  const p={id:Date.now()+"",name:e.title,lang:e.lang,code:e.code,updated:Date.now()};projects.unshift(p);saveAll();openProject(p);});
 const search=$("#exSearch");if(search)search.oninput=()=>{const q=search.value;$("#app").innerHTML=examplesView(q);renderExamplesOnly(q);};
 app.querySelectorAll("[data-snipdel]").forEach(b=>b.onclick=()=>{snippets.splice(+b.dataset.snipdel,1);saveAll();render();});
 app.querySelectorAll("[data-snipopen]").forEach(b=>b.onclick=()=>{const s=snippets[+b.dataset.snipopen];
  const p={id:Date.now()+"",name:s.name,lang:s.lang,code:s.code,updated:Date.now()};projects.unshift(p);saveAll();openProject(p);});
 app.querySelectorAll("[data-theme]").forEach(b=>b.onclick=()=>{settings.theme=b.dataset.theme;saveAll();render();});
 const fm=$("#fontMinus"),fp=$("#fontPlus");
 if(fm)fm.onclick=()=>{settings.fontSize=Math.max(11,settings.fontSize-1);saveAll();render();};
 if(fp)fp.onclick=()=>{settings.fontSize=Math.min(20,settings.fontSize+1);saveAll();render();};
}
function renderExamplesOnly(q){const app=$("#app");
 app.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{view=b.dataset.nav;render();});
 app.querySelectorAll("[data-example]").forEach(el=>el.onclick=()=>{const e=EXAMPLES[+el.dataset.example];
  const p={id:Date.now()+"",name:e.title,lang:e.lang,code:e.code,updated:Date.now()};projects.unshift(p);saveAll();openProject(p);});
 const search=$("#exSearch");search.focus();search.setSelectionRange(q.length,q.length);
 search.oninput=()=>{$("#app").innerHTML=examplesView(search.value);renderExamplesOnly(search.value);};}
render();
window.__cfBack=()=>{const m=document.querySelector(".menu");if(m){m.remove();return true;}
 if(view==="editor"){view="home";current=null;render();return true;}
 if(view!=="home"){view="home";render();return true;}return false;};
