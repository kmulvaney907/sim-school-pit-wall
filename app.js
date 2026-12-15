"use strict";
const $=s=>document.querySelector(s), A=$("#app"), {drills,weeks,flags}=window.PIT, KEY="pitwall-v1";
const empty=()=>({version:1,sessions:[],done:[],lessons:[],checks:{},setup:"",timer:null,last:{sim:"ACC",car:"BMW M4 GT3",track:"Monza",condition:"Dry"}});
const sims=["ACC","Assetto Corsa","F1 25","Other"], conditions=["Dry","Wet","Mixed","Unspecified"];
const stages=[["Warm-up",10],["Focus",25],["Race sim",15],["Log",5]];
let state=empty(), loadIssue=false;
try{const raw=localStorage.getItem(KEY);if(raw) state=validate(JSON.parse(raw));}catch(e){loadIssue=true;}
let tick,noticeTimer,qa={idx:0,n:0,right:0,answer:null,order:null},rulesView="flags";
const e=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const opts=(a,v)=>a.map(x=>'<option'+(x===v?' selected':'')+'>'+e(x)+'</option>').join("");
const clone=x=>JSON.parse(JSON.stringify(x));
const fmt=t=>{let m=Math.floor(t/60000),s=Math.floor(t/1000)%60;return m+":"+String(s).padStart(2,"0")+"."+String(t%1000).padStart(3,"0");};
function lap(x){
 const s=String(x).trim();if(!s)return null;
 const m=s.match(/^(?:(\d{1,2}):([0-5]\d)|(\d{1,4}))(?:[.,](\d{1,3}))?$/);
 if(!m)return NaN;
 const n=(m[1]?+m[1]*60+ +m[2]:+m[3])*1000+ +(m[4]||"").padEnd(3,"0");return n>0&&n<=3600000?n:NaN;
}
function stats(s){
 let x=s.laps.filter(v=>v!==null);
 return {valid:x.length,total:s.laps.length,best:x.length?Math.min(...x):null,spread:x.length>1?Math.max(...x)-Math.min(...x):null};
}
const norm=s=>String(s||"").trim().toLowerCase();
const combo=s=>[s.sim,s.car,s.track,s.condition].map(norm).join("\u001f");
function date(){
 const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
function flash(s){const b=$("#notice");b.textContent=s;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>b.textContent="",4200);}
function validate(d){
 if(!d||d.version!==1||!Array.isArray(d.sessions)||d.sessions.length>10000)throw Error("Not a supported Pit Wall backup.");
 const n=empty(), str=(x,l=120)=>typeof x==="string"?x.slice(0,l):"";
 n.sessions=d.sessions.map(s=>{
  if(!s||!s.id||!Array.isArray(s.laps)||s.laps.length>150||s.laps.some(x=>x!==null&&(!Number.isInteger(x)||x<1||x>3600000)))throw Error("A session contains invalid lap data.");
  const a={id:str(s.id,90),date:str(s.date,10),ts:Number.isFinite(s.ts)?s.ts:0,sim:str(s.sim),car:str(s.car),track:str(s.track),condition:str(s.condition),focus:str(s.focus),corner:str(s.corner),note:str(s.note,2000),laps:s.laps.slice(),legacyBest:Number.isInteger(s.legacyBest)&&s.legacyBest>0&&s.legacyBest<=3600000?s.legacyBest:null};
  if(!a.id||!a.car||!a.track||!sims.includes(a.sim)||!conditions.includes(a.condition)||!/^\d{4}-\d{2}-\d{2}$/.test(a.date))throw Error("A session is missing its date, car, track, game, or conditions.");
  return a;
 });
 if(new Set(n.sessions.map(s=>s.id)).size!==n.sessions.length)throw Error("Duplicate session IDs in backup.");
 if(Array.isArray(d.done))n.done=[...new Set(d.done.filter(x=>Number.isInteger(x)&&x>=0&&x<weeks.length))];
 if(Array.isArray(d.lessons))n.lessons=[...new Set(d.lessons.filter(id=>drills.some(r=>r[0]===id)))];
 n.checks=Object.fromEntries(drills.map(r=>[r[0],[0,1,2].map(i=>!!d.checks?.[r[0]]?.[i])]));
 n.setup=str(d.setup,6000);
 if(d.last&&sims.includes(d.last.sim)&&conditions.includes(d.last.condition)&&str(d.last.car)&&str(d.last.track)) n.last={sim:d.last.sim,car:str(d.last.car),track:str(d.last.track),condition:d.last.condition};
 const t=d.timer;if(t&&Number.isInteger(t.stage)&&t.stage>=0&&t.stage<stages.length&&Number.isFinite(t.left)&&t.left>=0&&t.left<=3600000&&Number.isFinite(t.end)&&t.end>=0)n.timer={stage:t.stage,left:t.left,end:t.end,duration:Math.min(60,Math.max(1,Number(t.duration)||stages[t.stage][1]))};
 return n;
}
function commit(n,ok){
 try{localStorage.setItem(KEY,JSON.stringify(n));}catch(err){flash("Did not save. Your current entry is still here.");return false;}
 state=n;loadIssue=false;if(ok)flash(ok);return true;
}
function patch(f,ok){let n=clone(state);f(n);return commit(n,ok);}
const activeWeek=()=>weeks.findIndex((_,i)=>!state.done.includes(i));
const intro=(tag,title,sub)=>'<p class="kicker">'+e(tag)+'</p><h1 tabindex="-1">'+e(title)+'</h1><p class="intro muted">'+e(sub)+'</p>';
const getDrill=id=>drills.find(d=>d[0]===id);
function timer(){return state.timer||{stage:0,left:600000,end:0,duration:10};}
function left(t=timer()){return t.end?Math.max(0,t.end-Date.now()):t.left;}
const clock=t=>{let s=Math.ceil(left(t)/1000);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");};
function timerDraw(){
 const c=$("#clock");if(!c)return;
 const t=timer(), done=left(t)===0;c.textContent=clock(t);
 const msg=$("#timerStatus"), txt=done?"Stage complete. Start the next stage when ready.":t.end?"Running":t.left<t.duration*60000?"Paused":"Ready";
 if(msg.textContent!==txt) msg.textContent=txt;
 $("#run").textContent=t.end&&!done?"Pause":t.left<t.duration*60000&&!done?"Resume":"Start";
 $("#run").disabled=done;
 $("#duration").disabled=!!t.end||t.left!==t.duration*60000;
}
function renderToday(){
 const w=activeWeek(), d=getDrill(w<0?"review":weeks[w][1]), t=timer();
 const recent=state.sessions.filter(s=>combo(s)===combo(state.last)).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts)[0], s=recent?stats(recent):null;
 A.innerHTML=intro("Driver development / Today","Pit Wall","One focus. One stint. One thing to improve.")+
 '<div class="grid"><section class="panel hero"><p class="kicker">'+(w<0?"Plan complete":"Week "+(w+1)+" of "+weeks.length)+'</p><h2>'+e(d[1])+'</h2><p>'+e(d[2])+'</p><span class="pill">'+e(state.last.sim+" / "+state.last.car+" / "+state.last.track)+'</span><p class="gate"><strong>Target:</strong> '+e(d[3])+'</p><div class="row"><a class="btn primary" href="#lesson/'+d[0]+'">Open drill</a><a class="btn" href="#log">Log a stint</a></div></section>'+
 '<section class="panel timer"><p class="kicker">Session clock</p><h2>'+e(stages[t.stage][0])+'</h2><div class="stages">'+stages.map((s,i)=>'<span '+(i===t.stage?'class="active" aria-current="step"':'')+'>'+e(s[0])+'</span>').join("")+'</div><strong class="clock" id="clock">'+clock(t)+'</strong><p role="status" class="muted" id="timerStatus"></p><label class="field">Stage minutes<select id="duration">'+[...new Set([1,5,10,15,20,25,30,40,45,60,t.duration])].sort((a,b)=>a-b).map(m=>'<option'+(m===t.duration?' selected':'')+'>'+m+'</option>').join("")+'</select></label><div class="row"><button class="primary" id="run">Start</button><button id="next">'+(t.stage===3?"Open log":"Next stage")+'</button><button id="reset">Reset</button></div></section></div>'+
 '<section class="panel section"><div class="row between"><h2>Last comparable stint</h2><a href="#log">Lap notebook</a></div>'+(s?'<p class="muted">'+e(recent.date+" · "+recent.condition)+'</p>'+metrics(s,recent.legacyBest):'<p class="muted">No stints for this combination yet. Record three comfortable flying laps and start from there.</p>')+'</section>';
 $("#run").onclick=()=>{const t=timer(),l=left(t);if(!l)return;if(patch(n=>n.timer={...t,left:l,end:t.end?0:Date.now()+l}))timerDraw();};
 $("#next").onclick=()=>{const t=timer(), next=t.stage+1;if(next===stages.length){if(patch(n=>n.timer=null)){openLog(d[1]);}return;}if(patch(n=>n.timer={stage:next,left:stages[next][1]*60000,duration:stages[next][1],end:0}))renderToday();};
 $("#reset").onclick=()=>{if(patch(n=>n.timer=null,"Session clock reset."))renderToday();};
 $("#duration").onchange=ev=>{const m=+ev.target.value;if(patch(n=>n.timer={...timer(),duration:m,left:m*60000,end:0}))timerDraw();};
 clearInterval(tick);timerDraw();tick=setInterval(timerDraw,300);
}
function renderLearn(){
 A.innerHTML=intro("Driver development / Learn","Drill library","Pick one skill and take it straight to the track.")+'<label class="field intro">Find a drill<input id="search" type="search" placeholder="Brake release, wet, traffic…"></label><div id="results" class="list"></div>';
 const draw=()=>{const q=norm($("#search").value);$("#results").innerHTML=drills.filter(d=>norm(d.join(" ")).includes(q)).map(d=>'<a class="item" href="#lesson/'+d[0]+'"><strong>'+e(d[1])+'</strong>'+(state.lessons.includes(d[0])?' <span class="yes">✓</span>':'')+'<br><small>'+e(d[2])+'</small></a>').join("")||'<div class="empty">No matching drills.</div>';};$("#search").oninput=draw;draw();
}
function renderLesson(d){
 const id=d[0], done=state.lessons.includes(id), steps=d[4].split("|"), q=d[5].split("|");
 A.innerHTML='<a href="#learn">All drills</a><div class="section">'+intro("Track drill",d[1],d[2])+'</div><section class="panel"><h2>Run sheet</h2><div>'+steps.map((s,i)=>'<label class="inlinecheck"><input type="checkbox" data-check="'+i+'" '+(state.checks[id]?.[i]?"checked":"")+'>'+e(s)+'</label>').join("")+'</div><p class="gate">'+e(d[3])+'</p><details><summary>'+e(q[0])+'</summary><p>'+e(q[1])+'</p></details><div class="row"><button id="ldone" class="'+(done?"":"primary")+'">'+(done?"Mark incomplete":"Mark lesson complete")+'</button><button id="ldlog">Log this drill</button></div></section>';
 A.querySelectorAll("[data-check]").forEach(b=>b.onchange=()=>{if(!patch(n=>{n.checks[id]??=[false,false,false];n.checks[id][+b.dataset.check]=b.checked;}))b.checked=!b.checked;});
 $("#ldone").onclick=()=>{if(patch(n=>{n.lessons=done?n.lessons.filter(x=>x!==id):[...n.lessons,id];},done?"Lesson marked incomplete.":"Lesson complete.")){renderLesson(d);$("#ldone").focus();}};
 $("#ldlog").onclick=()=>openLog(d[1]);
}
function renderPlan(){
 A.innerHTML=intro("Driver development / Plan","24-week roadbook","Work at your own pace. Complete a gate when you can repeat the skill.")+'<section class="panel"><p class="kicker">'+state.done.length+' / '+weeks.length+' COMPLETE</p><progress max="'+weeks.length+'" value="'+state.done.length+'" aria-label="Weeks completed"></progress></section>'+
 ["Foundations","Technique","Racecraft","Setup & qualifying","Pit stops & weather","Race readiness"].map((p,x)=>'<section class="panel"><h2>'+p+'</h2>'+weeks.slice(x*4,x*4+4).map(([name,id],j)=>{const i=x*4+j;return '<details '+(i===activeWeek()?'open':'')+'><summary>Week '+(i+1)+' · '+e(name)+(state.done.includes(i)?' ✓':'')+'</summary><p class="gate">'+e(getDrill(id)[3])+'</p><div class="row"><a class="btn" href="#lesson/'+id+'">Open drill</a><button data-week="'+i+'" aria-pressed="'+state.done.includes(i)+'">'+(state.done.includes(i)?"Undo gate":"Mark gate met")+'</button></div></details>';}).join("")+'</section>').join("");
 A.querySelectorAll("[data-week]").forEach(b=>b.onclick=()=>{const i=+b.dataset.week;if(patch(n=>n.done=n.done.includes(i)?n.done.filter(j=>j!==i):[...n.done,i],"Roadbook updated.")){renderPlan();const t=A.querySelector('[data-week="'+i+'"]');t.closest("details").open=true;t.focus();}});
}
function renderRules(){
 A.innerHTML=intro("Race control","Flags & conduct","Use this to study. Your game or league rulebook governs the race.")+'<div class="row intro">'+["flags","quiz","conduct"].map(x=>'<button data-rule="'+x+'" aria-pressed="'+(x===rulesView)+'">'+({flags:"Flags",quiz:"Flag quiz",conduct:"Conduct"}[x])+'</button>').join("")+'</div><section id="rulesBody" class="panel"></section>';
 A.querySelectorAll("[data-rule]").forEach(b=>b.onclick=()=>{rulesView=b.dataset.rule;renderRules();A.querySelector('[data-rule="'+rulesView+'"]').focus();});
 const box=$("#rulesBody");
 if(rulesView==="flags")box.innerHTML='<h2>Flag reference</h2>'+flags.map(f=>'<div class="item row"><div class="row"><span class="flag" style="background:'+f[1]+'" aria-hidden="true"></span><strong>'+e(f[0])+'</strong></div><span>'+e(f[2])+'</span></div>').join("");
 if(rulesView==="conduct")box.innerHTML='<h2>Keep the race clean</h2><ul><li>Be predictable in traffic, especially on Lap 1.</li><li>Leave room when alongside. Don’t force an overlap by missing the corner.</li><li>Rejoin safely without gaining an advantage.</li><li>Check the league’s own rules for overlap, track limits, pit stops, and blue flags.</li></ul><p><a href="https://api.fia.com/sites/default/files/2026_f1_driving_standards_guidelines.pdf" target="_blank" rel="noopener">FIA F1 guidelines (F1-specific reference)</a></p>';
 if(rulesView==="quiz"){
   if(!qa.order){qa.order=shuffle(flags.map((_,i)=>i));}const f=flags[qa.order[qa.idx]];
   const choices=qa.choices??=shuffle([f,...shuffle(flags.filter(g=>g!==f)).slice(0,3)]);
   box.innerHTML='<p class="kicker">Question '+(qa.idx+1)+' of '+flags.length+'</p><h2>What does this flag mean?</h2><div class="flag big" style="background:'+f[1]+'" role="img" aria-label="'+e(f[0])+' flag"></div><div class="list section">'+choices.map((c,i)=>'<button data-answer="'+i+'" '+(qa.answer!==null?"disabled":"")+'>'+e(c[2])+'</button>').join("")+'</div>'+
   (qa.answer!==null?'<p class="section" role="status">'+(choices[qa.answer]===f?"Correct. ":"Not quite. ")+e(f[0])+' · Score '+qa.right+'/'+qa.n+'</p><button id="fqNext">'+(qa.idx+1===flags.length?"Restart quiz":"Next flag")+'</button>':'');
   box.querySelectorAll("[data-answer]").forEach(b=>b.onclick=()=>{qa.answer=+b.dataset.answer;qa.n++;if(choices[qa.answer]===f)qa.right++;renderRules();$("#fqNext").focus();});
   const next=$("#fqNext");if(next)next.onclick=()=>{if(++qa.idx===flags.length)qa={idx:0,n:0,right:0,answer:null,order:null};else{qa.choices=null;qa.answer=null;}renderRules();boxScrollFocus();};
 }
}
function boxScrollFocus(){const b=$("[data-answer]");if(b)b.focus();}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

let pendingFocus="", seriesKey="";
function openLog(f){pendingFocus=f;if(location.hash==="#log")renderLog();else location.hash="log";}
const metrics=(s,old)=>'<div class="facts"><div><strong class="metric">'+(s.total?s.valid+"/"+s.total:"–")+'</strong><small>Valid laps</small></div><div><strong class="metric">'+(s.best||old?fmt(s.best||old):"–")+'</strong><small>Best lap</small></div><div><strong class="metric">'+(s.spread!==null?(s.spread/1000).toFixed(3)+"s":"–")+'</strong><small>Valid-lap spread</small></div></div>';
const newest=(a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts;
function record(form){
 const get=name=>String(new FormData(form).get(name)||"").trim();
 const tokens=get("laps").split(/[\s;]+/).filter(Boolean);
 if(!tokens.length)throw Error("Enter at least one flying lap. Use X for an invalid lap.");
 if(tokens.length>150)throw Error("Enter no more than 150 laps per stint.");
 const laps=tokens.map((x,i)=>{
   if(/^(x|invalid)$/i.test(x))return null;
   const l=lap(x);if(!Number.isInteger(l))throw Error("Lap "+(i+1)+" isn’t valid input. Use 1:51.947, seconds, or X.");return l;
 });
 const date=get("date"),sim=get("sim"),car=get("car"),track=get("track"),condition=get("condition");
 if(!car||!track||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!sims.includes(sim)||!conditions.includes(condition))throw Error("Enter the date, game, car, track, and conditions.");
 return {id:globalThis.crypto?.randomUUID?.()||("lap-"+Date.now()+"-"+Math.random().toString(36).slice(2)),ts:Date.now(),date,sim,car,track,condition,laps,focus:get("focus"),corner:get("corner"),note:get("note")};
}
function renderLog(){
 const l=state.last, recent=[...state.sessions].sort(newest);
 const by=new Map();for(const s of recent){const k=combo(s);if(!by.has(k))by.set(k,[s.sim,s.car,s.track,s.condition].join(" · "));}
 if(!by.has(seriesKey))seriesKey=by.has(combo(l))?combo(l):(by.keys().next().value||"");
 const focus=pendingFocus;pendingFocus="";
 A.innerHTML=intro("Driver development / Log","Lap notebook","Compare valid laps between stints with the same game, car, track and conditions.")+
 '<section class="panel"><h2>New stint</h2><form class="form" id="lapForm">'+
 '<label>Date<input name="date" type="date" value="'+date()+'" required></label><label>Game<select name="sim">'+opts(sims,l.sim)+'</select></label>'+
 '<label>Car<input name="car" maxlength="120" value="'+e(l.car)+'" required></label><label>Track<input name="track" maxlength="120" value="'+e(l.track)+'" required></label>'+
 '<label>Conditions<select name="condition">'+opts(conditions,l.condition)+'</select></label><label>Focus<input name="focus" maxlength="120" placeholder="Brake release into T1" value="'+e(focus)+'"></label>'+
 '<label class="wide">Flying laps<textarea name="laps" rows="3" maxlength="2340" required spellcheck="false" autocapitalize="off" placeholder="1:51.947  1:52.300  X  1:52.104" aria-describedby="lapHelp"></textarea><span id="lapHelp">Separate laps with spaces or new lines. X = invalid lap. Leave out the out-lap and in-lap.</span></label>'+
 '<label>First invalid corner<input name="corner" maxlength="120" placeholder="Optional"></label><label class="wide">One note for next time<textarea name="note" rows="2" maxlength="2000"></textarea></label><p id="formErr" class="wide error" role="alert" hidden></p><button class="primary wide" type="submit">Save stint</button></form></section>'+
 '<section class="panel"><h2>Consistency trend</h2>'+(by.size?'<label class="field">Compare combination<select id="series">'+[...by].map(([k,v],i)=>'<option value="'+i+'" '+(k===seriesKey?'selected':'')+'>'+e(v)+'</option>').join("")+'</select></label>':'')+'<div id="trend" class="section chart"></div></section>'+
 '<section class="panel"><h2>Stint history</h2><div id="history" class="list"></div></section>'+
 '<section class="panel"><h2>Rig settings & backup</h2><label class="field">Wheel and pedal notes<textarea id="setup" rows="3" maxlength="6000">'+e(state.setup)+'</textarea></label><div class="row section"><button id="setupSave">Save settings</button></div><p class="muted section">Stints are stored in this browser, not synced. Download a backup before clearing browser data. Restoring replaces the existing notebook.</p><div class="row"><button id="export">Download backup</button><button id="import">Restore backup</button><input type="file" accept=".json,application/json" id="backup" hidden></div></section>';
 $("#lapForm").onsubmit=ev=>{ev.preventDefault();const form=ev.currentTarget, fe=$("#formErr");try{const s=record(form);if(patch(n=>{n.sessions.push(s);n.last={sim:s.sim,car:s.car,track:s.track,condition:s.condition};},"Stint saved.")){seriesKey=combo(s);renderLog();$("#trend").scrollIntoView({block:"nearest"});}else{fe.textContent="The save failed. Your entry is intact; copy the lap text before leaving this page.";fe.hidden=false;}}catch(err){fe.textContent=err.message;fe.hidden=false;}};
 const sel=$("#series");if(sel)sel.onchange=()=>{seriesKey=[...by.keys()][+sel.value];drawLog(recent);};
 $("#setupSave").onclick=()=>{patch(n=>n.setup=$("#setup").value,"Rig settings saved.");};
 $("#export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="pit-wall-"+date()+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  flash("Backup download requested.");
 };
 $("#import").onclick=()=>$("#backup").click();
 $("#backup").onchange=async ev=>{
  const file=ev.target.files[0];if(!file)return;
  try{if(file.size>4000000)throw Error("Backup file is too large.");const raw=JSON.parse(await file.text());const n=raw?.v===2?legacy(raw):validate(raw);
   if(!window.confirm("Replace this notebook with "+n.sessions.length+" imported stints? Download a backup first if you want to keep the current data."))return;
   if(commit(n,"Backup restored.")){seriesKey="";renderLog();}
  }catch(err){flash("Could not restore: "+err.message);}
  finally{ev.target.value="";}
 };
 drawLog(recent);
}
function legacy(old){
 if(!Array.isArray(old.log))throw Error("Not a supported Sim Racing School backup.");
 const n=empty();n.done=Object.keys(old.done||{}).filter(k=>old.done[k]).map(k=>+k-1);n.setup=old.settings||"";
 n.sessions=old.log.map((s,i)=>{
  const [c,...tail]=String(s?.combo||"").split(",");
  return {id:"legacy-"+i,ts:+s.ts||0,date:s.date,sim:s.sim,car:tail.length?c.trim():"Unknown car",track:tail.length?tail.join(",").trim():c.trim()||"Unknown track",condition:"Unspecified",laps:[],legacyBest:lap(s.best),focus:s.focus,note:s.lesson};
 });
 n.lessons=Object.keys(old.lessons||{}).filter(k=>old.lessons[k]);return validate(n);
}
function drawLog(recent){
 const group=recent.filter(s=>combo(s)===seriesKey), pts=group.slice().reverse().filter(s=>stats(s).spread!==null).slice(-12);
 const show=group.length?group:recent;
 const trend=$("#trend");
 if(pts.length<2)trend.innerHTML='<p class="empty">Log two stints with at least two valid laps each in this combination to see the spread trend.</p>';
 else{
  const v=pts.map(s=>stats(s).spread), max=Math.max(1000,...v)*1.1,x=i=>34+i*310/(v.length-1), y=z=>123-(z/max)*96;
  trend.innerHTML='<svg viewBox="0 0 362 153" role="img" aria-label="Valid-lap spread, oldest to newest: '+v.map(z=>(z/1000).toFixed(3)+" seconds").join(", ")+'"><path d="M34 19V123H344" fill="none" stroke="#7d8a8d"/><polyline points="'+v.map((z,i)=>x(i)+','+y(z)).join(' ')+'" fill="none" stroke="#ff755e" stroke-width="3"/>'+v.map((z,i)=>'<circle cx="'+x(i)+'" cy="'+y(z)+'" r="4" fill="#e7f2a3"/>').join("")+'<text x="34" y="145" fill="#b1bcbd" font-size="11">'+e(pts[0].date)+'</text><text x="344" y="145" text-anchor="end" fill="#b1bcbd" font-size="11">'+e(pts.at(-1).date)+'</text></svg><p class="trendtxt">Latest spread: <strong>'+(v.at(-1)/1000).toFixed(3)+' s</strong> · Lower means tighter valid laps. Read alongside your valid count.</p>';
 }
 $("#history").innerHTML=show.length?show.map(s=>'<details><summary>'+e(s.date+' · '+s.car+' · '+s.track)+'</summary><p class="muted">'+e(s.sim+' · '+s.condition+(s.focus?' · '+s.focus:''))+'</p>'+metrics(stats(s),s.legacyBest)+(s.corner?'<p>First invalid: '+e(s.corner)+'</p>':'')+(s.note?'<p>'+e(s.note)+'</p>':'')+(s.laps.length?'<p class="muted">'+s.laps.map(l=>l===null?"Invalid":fmt(l)).join(" · ")+'</p>':'<p class="muted">Imported session; individual laps weren’t available.</p>')+'<button class="danger" data-delete="'+e(s.id)+'">Delete stint</button></details>').join(""):'<p class="empty">No stints logged yet.</p>';
 $("#history").querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{if(window.confirm("Delete this stint from this browser?")&&patch(n=>n.sessions=n.sessions.filter(s=>s.id!==b.dataset.delete),"Stint deleted."))renderLog();});
}
function route(){
 const h=location.hash.slice(1);if(h==="main")return;clearInterval(tick);
 let where=["today","learn","plan","rules","log"].includes(h)?h:"today", d=h.startsWith("lesson/")?getDrill(h.slice(7)):null;
 if(d)where="learn";
 document.querySelectorAll("[data-nav]").forEach(a=>{if(a.dataset.nav===where)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 if(d)renderLesson(d);else({today:renderToday,learn:renderLearn,plan:renderPlan,rules:renderRules,log:renderLog})[where]();
 window.scrollTo(0,0);const title=$("h1");if(title&&h){title.focus({preventScroll:true});}
}
window.addEventListener("hashchange",route);document.addEventListener("visibilitychange",()=>{if(!document.hidden)timerDraw();});
route();if(loadIssue)flash("Saved data could not be read. Restore a backup if you have one.");
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});
