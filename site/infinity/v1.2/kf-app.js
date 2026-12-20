'use strict';
(()=>{
const {deepfusion:DeepFusion,search:S,discovery:Disc,roadmap:RM,map:MAP,audio:AUD,registry:REG,cache:CACHE}=window.KF;
const F=window.Fusion,$=id=>document.getElementById(id);
const KEY='obmu-infinity-roadmaps-v2';           // separate from V1.1's storage so the two never interfere
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lowPower=(navigator.deviceMemory&&navigator.deviceMemory<=2)||(navigator.connection&&navigator.connection.saveData)||false;
let worker=null,current=null,saved=[],expanded=new Set(),runId=0;
try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))saved=v.filter(x=>x&&typeof x.goal==='string'&&x.roadmap&&Array.isArray(x.roadmap.stages)).slice(0,20)}catch{}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved));return true}catch{return false}};
const status=(t)=>{$('status').textContent=t};
const safe=u=>{try{return F.safeUrl(u)?u:null}catch{return null}};

// ---------- search ----------
function terminate(){if(worker){worker.terminate();worker=null}}
function runWorker(params){
 return new Promise((resolve,reject)=>{
  terminate();worker=new Worker('kf-worker.js');
  worker.onmessage=({data})=>{
   if(data.type==='progress'){$('scan-progress').max=Math.max(1,data.total);$('scan-progress').value=data.done;status(`Searching… ${data.done} of ${data.total} catalog files${data.skippedIndex?` (${data.skippedIndex} skipped by index)`:''}`)}
   else if(data.type==='result'){terminate();resolve(data)}
   else if(data.type==='error'){terminate();reject(new Error(data.message))}
  };
  worker.onerror=e=>{terminate();reject(new Error(e.message||'The search worker failed.'))};
  worker.postMessage(params);
 });
}
async function catalogSig(){const r=await fetch('../../data/manifest.json',{cache:'no-cache'});if(!r.ok)throw Error('Catalog manifest unavailable.');const m=await r.json();return S.fingerprint(m)}

$('kf-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const goal=$('goal').value.trim();if(!goal)return;
 const mode=document.querySelector('input[name=mode]:checked').value;
 const level=$('level').value,format=$('format').value,limit=+$('limit').value;
 const id=++runId;
 $('go').disabled=true;$('cancel').hidden=false;$('progress-wrap').hidden=false;$('scan-progress').value=0;$('results').hidden=true;
 try{
  status('Mapping the fields your goal touches…');
  const plan=DeepFusion.analyze(goal);
  const q=plan.q;
  let sig='';try{sig=await catalogSig()}catch{sig=''}
  const key=sig?S.cacheKey({goal,level,format,limit,q},sig):null;
  let result=null,fromCache=false;
  if(key){const c=await CACHE.get(key);if(c){result=c;fromCache=true}}
  if(!result){
   status('Searching the catalog…');
   result=await runWorker({q,level,format,limit,useIndex:true,lowPower});
   if(id!==runId)return;
   if(key&&!(result.mismatches&&result.mismatches.length))CACHE.put(key,result);
  }
  if(id!==runId)return;
  const roadmap=RM.build(plan,result.records,{level});
  const discovery=Disc.explore(goal,plan);
  current={goal,mode,level,format,limit,plan:slimPlan(plan),roadmap,discovery,stats:{...result.stats,fromCache},scanned:result.scanned,when:new Date().toISOString(),audioCount:result.audioCount};
  expanded=new Set();
  render(plan);
  status(fromCache?'Loaded from this device’s cache for the current catalog.':'Done.');
 }catch(err){
  if(id===runId){status(err.message||'Search failed. Nothing was saved. Please try again.')}
 }finally{
  if(id===runId){$('go').disabled=false;$('cancel').hidden=true;$('progress-wrap').hidden=true}
 }
});
$('cancel').addEventListener('click',()=>{runId++;terminate();$('go').disabled=false;$('cancel').hidden=true;$('progress-wrap').hidden=true;status('Search canceled. No partial plan was saved.')});
document.querySelectorAll('#examples button').forEach(b=>b.addEventListener('click',()=>{$('goal').value=b.dataset.example;const r=document.querySelector(`input[name=mode][value=${b.dataset.mode}]`);if(r)r.checked=true;$('goal').focus()}));
// A saved/exported plan must not carry compiled regexes or the large internal query.
function slimPlan(p){return {goal:p.goal,mode:p.mode,constraints:p.constraints,disciplines:p.disciplines,bridges:p.bridges,gaps:p.gaps,leftover:p.leftover,facets:p.q.facets.map(f=>f.label)}}

// ---------- rendering ----------
function render(){
 const c=current;$('results').hidden=false;
 $('result-kind').textContent=c.mode==='discover'?'YOUR EXPLORATION':'YOUR LEARNING PLAN';
 $('result-goal').textContent=c.goal;
 const n=c.roadmap.summary.items;
 $('result-count').textContent=`${n} free resources across ${c.plan.disciplines.filter(d=>d.id!=='safety').length} fields · searched ${c.scanned.toLocaleString()} catalog records`;
 $('plan').innerHTML=planHtml(c.plan);
 $('p-roadmap').innerHTML=roadmapHtml(c.roadmap,c);
 renderMap();$('p-discover').innerHTML=discoveryHtml(c.discovery,c);renderAudio();
 const s=c.stats||{};
 $('perf').textContent=`${s.fromCache?'Served from the on-device cache. ':''}${s.shardsTotal?`Catalog files: ${s.shardsFetched} read of ${s.shardsTotal} (${s.skippedByIndex} skipped by the index, ${s.skippedByText} skipped by a text check). Rows examined: ${s.rowsParsed.toLocaleString()}. `:''}${s.indexUsed?'Shard index in use. ':(s.indexNote||'')+' '}${s.ms?`Time: ${(s.ms/1000).toFixed(1)}s.`:''}`;
 selectTab(c.mode==='discover'?'discover':'roadmap');
 $('results').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
}
function planHtml(p){
 const prim=p.disciplines.filter(d=>d.role==='primary'),comp=p.disciplines.filter(d=>d.role!=='primary');
 const chip=d=>`<li class="kf-chip ${d.role==='primary'?'primary':''}" title="${esc(d.reason)}">${esc(d.name)}</li>`;
 return `<div><h3>Fields in your plan</h3><p class="small muted">Primary fields are named by your goal. Complementary fields are connected to them. Each reason is listed under the Knowledge map tab.</p><ul class="kf-chips" aria-label="Primary fields">${prim.map(chip).join('')}</ul><ul class="kf-chips" aria-label="Complementary fields">${comp.map(chip).join('')}</ul></div>`+
 (p.constraints.length?`<div class="kf-note"><strong>Detected in your goal:</strong> ${p.constraints.map(c=>esc(c.note)).join(' ')}</div>`:'')+
 (p.gaps.length?`<div class="kf-note kf-warn"><strong>Possible knowledge gaps:</strong> ${p.gaps.slice(0,4).map(g=>esc(g.name)+' ('+esc(g.why)+')').join(' ')}</div>`:'')+
 (p.mode==='lexical'?`<div class="kf-note kf-warn">No known field matched your words, so the search used your exact terms only. Try naming the subject more specifically.</div>`:'');
}
function itemHtml(i){
 const u=safe(i.url);
 const a=i.audio?`<span class="kf-badge ${i.audio.kind==='mixed'?'mixed':'audio'}" title="${esc(i.audio.reason)}">${i.audio.kind==='mixed'?'Audio and video indicators':'Audio listing'}</span>`:'';
 return `<article class="kf-item"><h4>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>`:esc(i.title)}</h4>
 <div class="kf-meta"><span>${esc(i.provider||'')}</span><span>${esc(i.type||'')}</span><span>${i.time?esc(i.time):'Time not stated'}</span>${a}</div>
 <p class="kf-why">${esc(i.explanation)}</p><p class="kf-pre"><strong>Stage:</strong> ${esc(i.stageWhy)}</p><p class="kf-pre"><strong>Prerequisite:</strong> ${esc(i.prerequisite)}</p>
 <p class="kf-pre">Source: ${u?esc(new URL(u).hostname):'link unavailable'}</p></article>`;
}
function roadmapHtml(r,c){
 const head=`<p class="small muted">Suggested sequence based on catalog text, not verified prerequisites. ${esc(r.summary.note)}</p>`;
 if(!r.summary.items)return head+'<p>No free matches were found. Try different words or choose “All formats”.</p>';
 return head+r.stages.filter(s=>s.items.length).map((s,i)=>`<section class="kf-stage" aria-labelledby="st-${s.id}"><h3 id="st-${s.id}">${i+1}. ${esc(s.name)} <span class="small muted">· ${s.items.length} item${s.items.length>1?'s':''}</span></h3><p class="kf-blurb">${esc(s.blurb)} ${esc(s.timeNote)}</p>${s.items.map(itemHtml).join('')}</section>`).join('');
}
// ---------- knowledge map ----------
function renderMap(){
 const c=current,ex=[...expanded],g=MAP.build({goal:c.goal,...c.plan},{expanded:ex});
 const out=MAP.outline({goal:c.goal,...c.plan});
 $('p-map').innerHTML=`<p class="small muted">Select a field to show or hide its key concepts. Dashed lines show shared principles and applications between fields. The outline beside the map has the same information as text.</p><div class="kf-map-wrap"><div id="kf-svg">${MAP.toSVG(g,{expanded:ex})}</div><div class="kf-outline" aria-label="Map outline">${out.map(o=>`<details><summary><strong>${esc(o.name)}</strong> <span class="small muted">· ${esc(o.role)}</span></summary><p class="small">${esc(o.reason)}</p>${o.concepts.length?`<p class="small"><strong>Key concepts</strong></p><ul>${o.concepts.map(k=>`<li>${esc(k.name)}${k.note?' — '+esc(k.note):''}</li>`).join('')}</ul>`:''}${o.links.length?`<p class="small"><strong>Connections</strong></p><ul>${o.links.map(l=>`<li>${esc(l.label)}: ${esc(l.why)}</li>`).join('')}</ul>`:''}</details>`).join('')}</div></div>`;
 const svg=$('kf-svg');
 const toggle=n=>{const id=n.dataset.id;if(!id)return;expanded.has(id)?expanded.delete(id):expanded.add(id);renderMap();const again=document.querySelector(`#kf-svg [data-id="${CSS.escape(id)}"]`);if(again)again.focus()};
 svg.querySelectorAll('[data-id]').forEach(n=>{n.addEventListener('click',()=>toggle(n));n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle(n)}})});
}
// ---------- discovery ----------
function discoveryHtml(d,c){
 const tier=t=>`<span class="kf-badge kf-tier-${t}">${esc(d.tiers[t].label)}</span>`;
 const sol=d.solutions.map(s=>`<li>${tier(s.tier)}<br><strong>${esc(s.idea)}</strong><br><span class="small muted">${esc(s.note)}${s.reference?' Verify with: '+esc(s.reference)+'.':''}${s.fields.length?' Fields: '+esc(s.fields.join(', '))+'.':''}</span></li>`).join('');
 const top=c.roadmap.stages.flatMap(s=>s.items).slice(0,6).map(i=>{const u=safe(i.url);return `<li>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>`:esc(i.title)} <span class="small muted">· ${esc(i.provider||'')}</span></li>`}).join('');
 return `<div class="kf-note kf-warn"><strong>Read this first.</strong> ${esc(d.separation.statement)} Counts: ${d.separation.reference} established reference, ${d.separation.educational} educational, ${d.separation.hypothesis} speculative, ${d.separation.validated} independently validated by OBM.</div>
 ${d.guide.curated?'':'<div class="kf-note">There is no curated guide for this topic yet, so this is a general exploration framework rather than topic-specific advice.</div>'}
 ${d.safety.length?`<div class="kf-note kf-warn"><strong>Safety</strong><ul>${d.safety.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`:''}
 <div class="kf-cols"><div class="kf-card"><h4>Relevant disciplines</h4><ul>${d.disciplines.map(x=>`<li><strong>${esc(x.name)}</strong><br><span class="small muted">${esc(x.reason)}</span></li>`).join('')}</ul></div>
 <div class="kf-card"><h4>Research questions</h4><ul>${d.questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul></div></div>
 <div class="kf-card" style="margin-top:14px"><h4>Ideas and approaches</h4><ul>${sol}</ul></div>
 <div class="kf-cols" style="margin-top:14px"><div class="kf-card"><h4>Practical experiments (low risk)</h4><ul>${d.experiments.map(x=>`<li>${esc(x.activity)}<br><span class="small"><strong>Safety:</strong> ${esc(x.safety)}</span><br><span class="small muted">Measure: ${esc(x.measure)}</span></li>`).join('')}</ul></div>
 <div class="kf-card"><h4>Evidence still needed</h4><ul>${d.evidenceGaps.map(x=>`<li>${esc(x.needed)}</li>`).join('')}</ul></div>
 <div class="kf-card"><h4>Feasibility to check</h4><ul>${d.feasibility.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div>
 ${top?`<div class="kf-card" style="margin-top:14px"><h4>Free courses that support this exploration</h4><ul>${top}</ul><p class="small muted">See the Roadmap tab for the full staged list.</p></div>`:''}`;
}
// ---------- audio ----------
const speech=new AUD.SpeechController({onChange:updateSpeech});
function updateSpeech(s){const el=$('kf-now');if(!el)return;el.textContent=s.state==='idle'&&!s.total?'Nothing loaded.':`${s.state==='playing'?'Reading':s.state==='paused'?'Paused':'Ready'} · part ${Math.min(s.index+1,s.total)} of ${s.total}${s.current?': '+s.current:''}`}
function renderAudio(){
 const c=current,items=c.roadmap.stages.flatMap(s=>s.items),aud=items.filter(i=>i.audio&&i.audio.kind==='audio'),mixed=items.filter(i=>i.audio&&i.audio.kind==='mixed');
 const li=i=>{const u=safe(i.url);return `<li>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>`:esc(i.title)} <span class="small muted">· ${esc(i.provider||'')} · ${esc(i.audio.reason)}</span></li>`};
 $('p-audio').innerHTML=`<div class="kf-audio-tools"><div class="kf-card"><h4>Audio in this plan</h4>${aud.length?`<ul>${aud.map(li).join('')}</ul>`:'<p class="small">The catalog does not identify any explicit audio resources for this plan. Try “Explicit audio listings only”, or listen to the plan below.</p>'}${mixed.length?`<p class="small muted">Audio and video indicators (confirm with the provider): ${mixed.length}</p><ul>${mixed.map(li).join('')}</ul>`:''}<p class="small muted">Video lessons are never labeled as audio here.</p></div>
 <div class="kf-card"><h4>Listen to this plan</h4><p class="small muted">Your browser reads the plan’s titles and reasons aloud. This is not the providers’ own lessons.</p><div class="kf-row"><button class="button outline" id="kf-listen" type="button">Read my plan aloud</button></div></div>
 <div class="kf-card"><h4>Study with a transcript</h4><p class="small muted">Paste a transcript or choose a .txt, .srt or .vtt file you are allowed to use. It is read on this device and never uploaded. OBM does not fetch or generate transcripts.</p>
 <label for="kf-tx">Transcript text</label><textarea id="kf-tx" placeholder="Paste transcript text here"></textarea><div class="kf-row"><input type="file" id="kf-file" accept=".txt,.srt,.vtt,text/plain,text/vtt" aria-label="Choose a transcript file"><button class="button outline" id="kf-analyze" type="button">Find key concepts</button><button class="button outline" id="kf-readtx" type="button">Read it aloud</button></div><div id="kf-tx-out" aria-live="polite"></div></div>
 <div class="kf-card"><h4>Speech controls</h4><div class="kf-row"><button class="button outline" id="kf-play" type="button">Play</button><button class="button outline" id="kf-pause" type="button">Pause</button><button class="button outline" id="kf-stop" type="button">Stop</button><button class="button outline" id="kf-back" type="button" aria-label="Previous part">⏮</button><button class="button outline" id="kf-fwd" type="button" aria-label="Next part">⏭</button></div>
 <div class="kf-row"><label for="kf-voice">Voice <select id="kf-voice"><option value="">Default</option></select></label><label for="kf-rate">Speed <select id="kf-rate"><option value="0.8">0.8×</option><option value="1" selected>1×</option><option value="1.2">1.2×</option><option value="1.5">1.5×</option></select></label></div><div class="kf-speak-now" id="kf-now" role="status">Nothing loaded.</div>${speech.supported?'':'<p class="small">Your browser does not offer text-to-speech. Plans can still be read on screen.</p>'}</div></div>`;
 const txt=()=>{const s=['Learning plan for '+c.goal+'.'];for(const st of c.roadmap.stages)if(st.items.length){s.push(st.name+'.');st.items.slice(0,6).forEach(i=>s.push(i.title+', from '+(i.provider||'the catalog')+'. '+i.explanation))}return s.join(' ')};
 $('kf-listen').onclick=()=>{speech.load(txt());speech.speak()};
 $('kf-play').onclick=()=>speech.speak();$('kf-pause').onclick=()=>speech.pause();$('kf-stop').onclick=()=>speech.stop();$('kf-back').onclick=()=>speech.skip(-1);$('kf-fwd').onclick=()=>speech.skip(1);
 $('kf-rate').onchange=e=>speech.setRate(+e.target.value);$('kf-voice').onchange=e=>{speech.voice=e.target.value||null};
 speech.ready().then(vs=>{const sel=$('kf-voice');if(!sel)return;vs.filter(v=>/^en/i.test(v.lang)).forEach(v=>{const o=document.createElement('option');o.value=v.voiceURI;o.textContent=v.name+' ('+v.lang+')';sel.appendChild(o)})});
 let parsed=null;
 $('kf-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>2e6){$('kf-tx-out').textContent='That file is over 2 MB. Please use a smaller transcript.';return}parsed=AUD.parseTranscript(await f.text(),f.name);$('kf-tx').value=parsed.text};
 $('kf-analyze').onclick=()=>{const t=$('kf-tx').value.trim();if(!t){$('kf-tx-out').textContent='Add transcript text first.';return}const r=AUD.analyze(parsed&&parsed.text===t?parsed:AUD.parseTranscript(t),DeepFusion);
  $('kf-tx-out').innerHTML=r.concepts.length?`<p class="small">${r.words.toLocaleString()} words, about ${r.minutes} minute${r.minutes>1?'s':''} of speech.</p><p><strong>Key terms:</strong></p><ul class="kf-chips">${r.concepts.map(k=>`<li class="kf-chip">${esc(k)}</li>`).join('')}</ul>${r.fields.length?`<p><strong>Fields it touches:</strong> ${r.fields.map(f=>esc(f.name)).join(', ')}</p>`:''}<p class="small muted">${esc(r.note)}</p>`:'<p class="small">Not enough text to find key terms. Add more of the transcript.</p>'};
 $('kf-readtx').onclick=()=>{const t=$('kf-tx').value.trim();if(!t){$('kf-tx-out').textContent='Add transcript text first.';return}speech.load(t);speech.speak()};
 updateSpeech({state:'idle',index:0,total:0,current:''});
}
// ---------- tabs ----------
const TABS=['roadmap','map','discover','audio'];
function selectTab(id){TABS.forEach(t=>{const sel=t===id;$('t-'+t).setAttribute('aria-selected',sel);$('t-'+t).tabIndex=sel?0:-1;$('p-'+t).hidden=!sel})}
TABS.forEach(t=>{const b=$('t-'+t);b.addEventListener('click',()=>selectTab(t));b.addEventListener('keydown',e=>{const i=TABS.indexOf(t);let n=null;if(e.key==='ArrowRight')n=(i+1)%TABS.length;if(e.key==='ArrowLeft')n=(i+TABS.length-1)%TABS.length;if(n!=null){e.preventDefault();selectTab(TABS[n]);$('t-'+TABS[n]).focus()}})});
// ---------- save / export ----------
$('save').addEventListener('click',()=>{if(!current)return;saved=[{goal:current.goal,mode:current.mode,when:current.when,roadmap:current.roadmap,plan:current.plan},...saved.filter(x=>x.goal!==current.goal)].slice(0,20);status(persist()?'Saved on this device.':'Could not save: browser storage is unavailable.');renderSaved()});
$('export').addEventListener('click',()=>{if(!current)return;const out=REG.exportPlan({goal:current.goal,level:current.level,plan:{disciplines:current.plan.disciplines,constraints:current.plan.constraints},roadmap:current.roadmap,discovery:current.mode==='discover'?current.discovery:null});
 const b=new Blob([JSON.stringify(out,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='obm-infinity-plan.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
function renderSaved(){
 $('saved').innerHTML=saved.length?saved.map((s,i)=>`<div class="kf-saved"><span><strong>${esc(s.goal)}</strong><br><span class="small muted">${esc(new Date(s.when).toLocaleDateString())} · ${s.roadmap.summary?s.roadmap.summary.items:0} resources</span></span><span class="kf-row"><button class="button outline" data-open="${i}" type="button">Open</button><button class="button outline" data-del="${i}" type="button" aria-label="Delete ${esc(s.goal)}">Delete</button></span></div>`).join(''):'<p class="muted small">No saved plans yet.</p>';
 $('saved').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const s=saved[+b.dataset.open];$('goal').value=s.goal;const r=document.querySelector(`input[name=mode][value=${s.mode||'learn'}]`);if(r)r.checked=true;$('kf-form').requestSubmit()});
 $('saved').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{saved.splice(+b.dataset.del,1);persist();renderSaved()});
}
renderSaved();
// ---------- planned modules (honest status) ----------
$('future').innerHTML=REG.list().map(m=>`<article class="fusion-panel kf-planned"><p class="overline">${esc(m.name.toUpperCase())} · <span class="kf-badge">${esc(m.status.toUpperCase())}</span></p><h3>${esc(m.name)}</h3><p class="muted">${esc(m.summary)}</p></article>`).join('');
window.addEventListener('pagehide',()=>{speech.stop();terminate()});
})();
