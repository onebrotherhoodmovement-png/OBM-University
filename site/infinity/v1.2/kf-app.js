'use strict';
(()=>{
const {deepfusion:DeepFusion,search:S,discovery:Disc,roadmap:RM,map:MAP,audio:AUD,registry:REG,cache:CACHE}=window.KF;
const F=window.Fusion,$=id=>document.getElementById(id);
const KEY='obmu-infinity-roadmaps-v2';           // separate from V1.1's storage so the two never interfere
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Phones and small devices read one catalog file at a time to keep memory use low.
const lowPower=!!((navigator.userAgentData&&navigator.userAgentData.mobile)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||(navigator.connection&&navigator.connection.saveData));
let worker=null,current=null,saved=[],expanded=new Set(),runId=0;
const MODES=['learn','discover'],LEVELS=['beginner','intermediate','advanced'],FORMATS=['all','structured','lessons','listen','audio'],LIMITS=[12,18,24];
// A saved plan is data from storage: validate its shape and drop anything unsafe before it is ever rendered.
function cleanSaved(x){
 if(!x||typeof x.goal!=='string'||!x.roadmap||!Array.isArray(x.roadmap.stages)||x.roadmap.stages.length!==5||!x.plan||!Array.isArray(x.plan.disciplines))return null;
 const st=x.settings,ok=st&&MODES.includes(st.mode)&&LEVELS.includes(st.level)&&FORMATS.includes(st.format)&&LIMITS.includes(+st.limit);
 const stages=x.roadmap.stages.map(g=>({...g,items:(Array.isArray(g.items)?g.items:[]).filter(i=>i&&typeof i.title==='string'&&F.safeUrl(i.url))}));
 return {goal:x.goal.slice(0,300),when:x.when,settings:ok?{mode:st.mode,level:st.level,format:st.format,limit:+st.limit,fast:!!st.fast}:null,catalogRevision:x.catalogRevision||null,
  plan:x.plan,roadmap:{...x.roadmap,stages},discovery:x.discovery||null,scanned:+x.scanned||0}
}
try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))saved=v.map(cleanSaved).filter(Boolean).slice(0,20)}catch{}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved));return true}catch{return false}};
const status=(t)=>{$('status').textContent=t};
const safe=u=>{try{return F.safeUrl(u)?u:null}catch{return null}};

// ---------- search ----------
function terminate(){if(worker){worker.terminate();worker=null}}
function runWorker(params){
 return new Promise((resolve,reject)=>{
  terminate();worker=new Worker('kf-worker.js');
  worker.onmessage=({data})=>{
   if(data.type==='progress'){$('scan-progress').max=Math.max(1,data.total);$('scan-progress').value=data.done;status(`Searching… ${data.done} of ${data.total} catalog files${data.bytes?` (${(data.bytes/1048576).toFixed(0)} MB checked)`:''}${data.skippedIndex?`, ${data.skippedIndex} skipped by the index`:''}`)}
   else if(data.type==='notice'){status(data.message);$('scan-progress').value=0}
   else if(data.type==='result'){terminate();resolve(data)}
   else if(data.type==='error'){terminate();reject(new Error(data.message))}
  };
  worker.onerror=e=>{terminate();reject(new Error(e.message||'The search worker failed.'))};
  worker.postMessage(params);
 });
}

$('kf-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const goal=$('goal').value.trim();if(!goal)return;
 const mode=document.querySelector('input[name=mode]:checked').value;
 const level=$('level').value,format=$('format').value,limit=+$('limit').value,fast=$('fast').checked;
 await runSearch({goal,mode,level,format,limit,fast});
});
async function runSearch({goal,mode,level,format,limit,fast}){
 const id=++runId;
 $('go').disabled=true;$('cancel').hidden=false;$('progress-wrap').hidden=false;$('scan-progress').value=0;$('results').hidden=true;
 try{
  status('Mapping the fields your goal touches…');
  const plan=DeepFusion.analyze(goal);
  const q=plan.q;
  let sig=null,sigNote='';try{const r=await S.loadSignature(fetch.bind(window),'../../data/');sig=r.sig;sigNote=r.reason}catch{}
  if(id!==runId)return;
  const key=sig?S.cacheKey({goal,level,format,limit,q},sig):null;
  let result=null,fromCache=false;
  if(key){const c=await CACHE.get(key);if(c&&c.stats&&c.stats.verified&&c.stats.revision===sig){result=c;fromCache=true}}
  if(id!==runId)return;
  if(!result){
   status('Searching the catalog…');
   result=await runWorker({q,level,format,limit,fast,lowPower});
   if(id!==runId)return;
   // Only a fully verified result for the published revision is cached. Anything else is shown but never reused.
   if(key&&result.stats.verified&&result.stats.revision===sig&&!(result.mismatches&&result.mismatches.length))CACHE.put(key,result);
   else if(result.stats.hashMismatch&&result.stats.hashMismatch.length)CACHE.clear();
  }
  const roadmap=RM.build(plan,result.records,{level});
  const discovery=Disc.explore(goal,plan);
  current={goal,mode,level,format,limit,fast,plan:slimPlan(plan),roadmap,discovery,stats:{...result.stats,fromCache,sigNote},scanned:result.scanned,when:new Date().toISOString(),audioCount:result.audioCount,catalogRevision:result.stats.revision||null};
  expanded=new Set();
  render();
  status(fromCache?'Loaded from this device’s cache; the catalog revision is unchanged.':'Done.');
 }catch(err){
  if(id===runId){status(err.message||'Search failed. Nothing was saved. Please try again.')}
 }finally{
  if(id===runId){$('go').disabled=false;$('cancel').hidden=true;$('progress-wrap').hidden=true}
 }
}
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
 const trust=s.fromCache?'Served from this device’s cache for catalog revision '+(s.revision||'').slice(0,12)+'. ':s.verified?`Every catalog file was checked against the published SHA-256 revision ${(s.revision||'').slice(0,12)}. `:'Catalog files could not all be verified against a published revision, so the index and cache were not used. ';
 $('perf').textContent=trust+(s.shardsTotal?`Catalog files read: ${s.shardsFetched} of ${s.shardsTotal}${s.skippedByIndex?` (${s.skippedByIndex} skipped by the Fast-mode index and not re-verified)`:''}. Rows examined: ${(s.rowsParsed||0).toLocaleString()}. `:'')+((s.notes||[]).join(' '))+(s.restarts?' The search restarted once without the index.':'')+(s.ms?` Time: ${(s.ms/1000).toFixed(1)}s.`:'');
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
 ${costHtml(i.cost)}
 <p class="kf-why">${esc(i.explanation)}</p><p class="kf-pre"><strong>Stage:</strong> ${esc(i.stageWhy)}</p><p class="kf-pre"><strong>Prerequisite:</strong> ${esc(i.prerequisite)}</p>
 <p class="kf-pre">Source: ${u?esc(new URL(u).hostname):'link unavailable'}</p></article>`;
}
function costHtml(c){
 if(!c)return '';
 const pu=c.policyUrl?` <a href="${esc(c.policyUrl)}" target="_blank" rel="noopener noreferrer">Provider policy</a>`:'';
 return `<div class="kf-cost kf-cost-${esc(c.tone)}" role="group" aria-label="Cost and credential"><p><span class="kf-badge ${c.learningFree?'kf-free':'kf-unk'}">${esc(c.learning)}</span> <span class="kf-badge kf-cost-badge-${esc(c.tone)}">${esc(c.label)}</span></p>
 ${c.credentialText?`<p class="small">Provider’s credential wording: ${esc(c.credentialText)}</p>`:''}
 <p class="small muted">${esc(c.verificationLabel)}${c.reviewedOn?' · reviewed '+esc(c.reviewedOn):''}.${pu}</p>
 ${c.requirements?`<details><summary class="small">What you need to do</summary><p class="small muted">${esc(c.requirements)}</p></details>`:''}</div>`;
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
 $('p-map').innerHTML=`<p class="small muted">Select a field to show or hide its key concepts (one at a time on a phone). Dashed lines show shared principles and applications between fields. The outline beside the map has the same information as text.</p><div class="kf-map-wrap"><div id="kf-svg">${MAP.toSVG(g,{expanded:ex})}</div><div class="kf-outline" aria-label="Map outline">${out.map(o=>`<details><summary><strong>${esc(o.name)}</strong> <span class="small muted">· ${esc(o.role)}</span></summary><p class="small">${esc(o.reason)}</p>${o.concepts.length?`<p class="small"><strong>Key concepts</strong></p><ul>${o.concepts.map(k=>`<li>${esc(k.name)}${k.note?' — '+esc(k.note):''}</li>`).join('')}</ul>`:''}${o.links.length?`<p class="small"><strong>Connections</strong></p><ul>${o.links.map(l=>`<li>${esc(l.label)}: ${esc(l.why)}</li>`).join('')}</ul>`:''}</details>`).join('')}</div></div>`;
 const svg=$('kf-svg');
 const toggle=n=>{const id=n.dataset.id;if(!id)return;const narrow=matchMedia('(max-width:560px)').matches;if(expanded.has(id))expanded.delete(id);else{if(narrow)expanded.clear();expanded.add(id)}renderMap();const again=document.querySelector(`#kf-svg [data-id="${CSS.escape(id)}"]`);if(again)again.focus()};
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
const speech=new AUD.SpeechController({onChange:s=>updateSpeech(s)});
function updateSpeech(s){const el=$('kf-now');if(!el)return;
 if(s.error){el.textContent=s.error;el.setAttribute('role','alert');return}
 el.setAttribute('role','status');
 el.textContent=s.state==='idle'&&!s.total?'Nothing loaded.':`${s.state==='playing'?'Reading':s.state==='paused'?'Paused':'Ready'} · part ${Math.min(s.index+1,s.total)} of ${s.total}${s.current?': '+s.current:''}`}
const AUDIO_KEY='obmu-infinity-audio-v2';
try{const a=JSON.parse(localStorage.getItem(AUDIO_KEY)||'{}');if(a.voice)speech.voice=a.voice;if(a.rate)speech.rate=Math.max(.5,Math.min(2,+a.rate||1))}catch{}
const saveAudioPrefs=()=>{try{localStorage.setItem(AUDIO_KEY,JSON.stringify({voice:speech.voice,rate:speech.rate}))}catch{}};
function renderAudio(){
 const c=current,items=c.roadmap.stages.flatMap(s=>s.items),aud=items.filter(i=>i.audio&&i.audio.kind==='audio'),mixed=items.filter(i=>i.audio&&i.audio.kind==='mixed');
 const li=i=>{const u=safe(i.url);return `<li>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>`:esc(i.title)} <span class="small muted">· ${esc(i.provider||'')} · ${esc(i.audio.reason)}</span></li>`};
 $('p-audio').innerHTML=`<div class="kf-audio-tools"><div class="kf-card"><h4>Audio lessons in this plan</h4><p class="small muted">These are provider lessons that the catalog itself identifies as audio. Open them at the provider to listen.</p>${aud.length?`<ul>${aud.map(li).join('')}</ul>`:'<p class="small">The catalog does not identify any explicit audio lessons for this plan. Try the “Explicit audio listings only” format, or use the plan narration below.</p>'}${mixed.length?`<p class="small muted">Audio and video indicators (confirm with the provider before relying on audio): ${mixed.length}</p><ul>${mixed.map(li).join('')}</ul>`:''}<p class="small muted">Video lessons are never labeled as audio here.</p></div>
 <div class="kf-card"><h4>Plan narration <span class="kf-badge">computer voice</span></h4><p class="small muted">Your device’s text-to-speech voice reads this plan’s titles and reasons aloud. This is <strong>not</strong> an audio lesson from a provider.</p><div class="kf-row"><button class="button outline" id="kf-listen" type="button">Read my plan aloud</button><button class="button outline" id="kf-testvoice" type="button">Test my device’s voice</button></div></div>
 <div class="kf-card"><h4>Study with a transcript</h4><p class="small muted">Paste a transcript or choose a .txt, .srt or .vtt file you are allowed to use. It is read on this device and never uploaded. OBM does not fetch or generate transcripts.</p>
 <label for="kf-tx">Transcript text</label><textarea id="kf-tx" placeholder="Paste transcript text here"></textarea><div class="kf-row"><input type="file" id="kf-file" accept=".txt,.srt,.vtt,text/plain,text/vtt" aria-label="Choose a transcript file"><button class="button outline" id="kf-analyze" type="button">Find key concepts</button><button class="button outline" id="kf-readtx" type="button">Read it aloud</button></div><div id="kf-tx-out" aria-live="polite"></div></div>
 <div class="kf-card"><h4>Speech controls</h4><div class="kf-row"><button class="button outline" id="kf-play" type="button">Play</button><button class="button outline" id="kf-pause" type="button">Pause</button><button class="button outline" id="kf-stop" type="button">Stop</button><button class="button outline" id="kf-back" type="button" aria-label="Previous part">⏮</button><button class="button outline" id="kf-fwd" type="button" aria-label="Next part">⏭</button></div>
 <div class="kf-row"><label for="kf-voice">Voice <select id="kf-voice"><option value="">Device default</option></select></label><label for="kf-rate">Speed <select id="kf-rate"><option value="0.8">0.8×</option><option value="1">1×</option><option value="1.2">1.2×</option><option value="1.5">1.5×</option></select></label></div><p class="small muted" id="kf-voice-note"></p><div class="kf-speak-now" id="kf-now" role="status">Nothing loaded.</div><p class="small muted">Pause stops at the current sentence and Play continues from it. Speech must be started by tapping a button.</p>${speech.supported?'':'<p class="small" role="alert">This browser does not offer text-to-speech. Plans can still be read on screen.</p>'}</div></div>`;
 const txt=()=>{const s=['Learning plan for '+c.goal+'.'];for(const st of c.roadmap.stages)if(st.items.length){s.push(st.name+'.');st.items.slice(0,6).forEach(i=>s.push(i.title+', from '+(i.provider||'the catalog')+'. '+i.explanation))}return s.join(' ')};
 $('kf-listen').onclick=()=>{speech.load(txt());speech.speak()};
 $('kf-play').onclick=()=>speech.speak();$('kf-pause').onclick=()=>speech.pause();$('kf-stop').onclick=()=>speech.stop();$('kf-back').onclick=()=>speech.skip(-1);$('kf-fwd').onclick=()=>speech.skip(1);
 $('kf-rate').value=String(speech.rate);
 $('kf-rate').onchange=e=>{speech.setRate(+e.target.value);saveAudioPrefs()};
 $('kf-voice').onchange=e=>{speech.setVoice(e.target.value||null);saveAudioPrefs()};
 $('kf-testvoice').onclick=()=>{speech.load('This is a test of your device voice. If you can hear this, plan narration will work.');speech.speak()};
 const fillVoices=vs=>{const sel=$('kf-voice');if(!sel)return;const keep=speech.voice;while(sel.options.length>1)sel.remove(1);
  vs.filter(v=>/^en/i.test(v.lang)).forEach(v=>{const o=document.createElement('option');o.value=v.voiceURI;o.textContent=v.name+' ('+v.lang+')';sel.appendChild(o)});
  if(keep&&[...sel.options].some(o=>o.value===keep))sel.value=keep;
  const n=$('kf-voice-note');if(n)n.textContent=!speech.supported?'':vs.length?'':'No voices were reported by this device. Speech may still work with the system default; if it stays silent, install or enable a text-to-speech voice in your device settings.'};
 if(speech.supported){speech.ready().then(fillVoices);if(speech.synth.addEventListener)speech.synth.addEventListener('voiceschanged',()=>fillVoices(speech.voices()))}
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
$('save').addEventListener('click',()=>{if(!current)return;
 const entry={goal:current.goal,when:current.when,settings:{mode:current.mode,level:current.level,format:current.format,limit:current.limit,fast:!!current.fast},catalogRevision:current.catalogRevision,plan:current.plan,roadmap:current.roadmap,discovery:current.discovery,scanned:current.scanned};
 // Same goal AND same settings replaces; a different level/format/size is kept as its own plan.
 const same=x=>x.goal===entry.goal&&JSON.stringify(x.settings)===JSON.stringify(entry.settings);
 saved=[entry,...saved.filter(x=>!same(x))].slice(0,20);status(persist()?'Saved on this device with your settings.':'Could not save: browser storage is unavailable.');renderSaved()});
function exportCurrent(){return REG.exportPlan({goal:current.goal,mode:current.mode,level:current.level,format:current.format,limit:current.limit,fast:current.fast,plan:{disciplines:current.plan.disciplines,constraints:current.plan.constraints},roadmap:current.roadmap,discovery:current.mode==='discover'?current.discovery:null,catalogRevision:current.catalogRevision})}
$('export').addEventListener('click',()=>{if(!current)return;const out=exportCurrent();
 const b=new Blob([JSON.stringify(out,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='obm-infinity-plan.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
$('send-genesis').addEventListener('click',()=>{if(!current)return;
 try{const result=REG.get('genesis').run(exportCurrent(),sessionStorage);
 if(!result.ok)throw Error(result.message);
 window.location.assign('../../genesis/?from=knowledgefusion#workspace');}
 catch(e){status('Unable to transfer plan directly: '+e.message+' Use Export (JSON) and import it in GENESIS.');}});
const LABEL={level:{beginner:'Starting out',intermediate:'Some experience',advanced:'Advanced topics'},format:{all:'All formats',structured:'Courses, paths & modules',lessons:'Lessons & lectures',listen:'All formats · prefer audio',audio:'Explicit audio listings only'},mode:{learn:'Learn',discover:'Explore a problem'}};
const settingsText=st=>st?`${LABEL.mode[st.mode]} · ${LABEL.level[st.level]} · ${LABEL.format[st.format]} · ${st.limit} items${st.fast?' · Fast mode':''}`:'Settings were not recorded';
function renderSaved(){
 $('saved').innerHTML=saved.length?saved.map((s,i)=>`<div class="kf-saved"><span><strong>${esc(s.goal)}</strong><br><span class="small muted">${esc(new Date(s.when).toLocaleDateString())} · ${s.roadmap.summary?s.roadmap.summary.items:0} resources · ${esc(settingsText(s.settings))}</span></span><span class="kf-row"><button class="button outline" data-open="${i}" type="button">Open</button><button class="button outline" data-del="${i}" type="button" aria-label="Delete ${esc(s.goal)}">Delete</button></span></div>`).join(''):'<p class="muted small">No saved plans yet.</p>';
 $('saved').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openSaved(saved[+b.dataset.open]));
 $('saved').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{saved.splice(+b.dataset.del,1);persist();renderSaved()});
}
// Opening shows the plan exactly as it was saved, and puts the form back to the saved settings. It never re-searches by itself.
async function openSaved(s){
 runId++;terminate();$('go').disabled=false;$('cancel').hidden=true;$('progress-wrap').hidden=true;
 $('goal').value=s.goal;
 const st=s.settings;
 if(st){document.querySelector(`input[name=mode][value=${st.mode}]`).checked=true;$('level').value=st.level;$('format').value=st.format;$('limit').value=String(st.limit);$('fast').checked=!!st.fast}
 current={goal:s.goal,mode:st?st.mode:document.querySelector('input[name=mode]:checked').value,level:st?st.level:$('level').value,format:st?st.format:$('format').value,limit:st?st.limit:+$('limit').value,fast:st?st.fast:false,plan:s.plan,roadmap:s.roadmap,discovery:s.discovery||Disc.explore(s.goal,{disciplines:s.plan.disciplines,constraints:s.plan.constraints||[]}),stats:{fromSaved:true,notes:[]},scanned:s.scanned,when:s.when,catalogRevision:s.catalogRevision};
 expanded=new Set();render();
 $('perf').textContent='Opened from your saved plan; no new search was run.';
 let note=`Saved plan from ${new Date(s.when).toLocaleDateString()}. Settings: ${settingsText(st)}.${st?'':' The form keeps your current settings.'}`;
 try{const r=await S.loadSignature(fetch.bind(window),'../../data/');if(s.catalogRevision&&r.sig&&r.sig!==s.catalogRevision)note+=' The catalog has changed since this was saved. Press “Update with current catalog” to search again with the same settings.';else if(!s.catalogRevision)note+=' The catalog version it was built from was not recorded.'}catch{}
 status(note);
 $('resave').hidden=false;
}
$('resave').addEventListener('click',()=>{if(!current)return;$('resave').hidden=true;const c=current;runSearch({goal:c.goal,mode:c.mode,level:c.level,format:c.format,limit:c.limit,fast:c.fast})});
renderSaved();
// ---------- integrated local modules (honest status) ----------
$('future').innerHTML=REG.list().map(m=>`<article class="fusion-panel kf-available"><p class="overline">${esc(m.name.toUpperCase())} · <span class="kf-badge">${esc(m.status.toUpperCase())}</span></p><h3>${esc(m.name)}</h3><p class="muted">${esc(m.summary)}</p><a class="button outline" href="../../genesis/">Open GENESIS →</a></article>`).join('');
window.addEventListener('pagehide',()=>{speech.stop();terminate()});
})();
