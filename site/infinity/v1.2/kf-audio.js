/* OBM INFINITY V1.2 · Audio Intelligence Engine.
   - Audio discovery reuses V1.1 audioEvidence(): a result is "audio" only when the catalog says so; video is never relabeled.
   - Transcripts come only from text the learner supplies (paste or file, processed in the browser and never uploaded) or from an
     optional catalog field `transcriptUrl` that a provider has authorized. Nothing is scraped or auto-transcribed.
   - Browser text-to-speech reads text aloud in short chunks, which is far more reliable than one long utterance. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};

// ---- Transcript parsing (.txt, .srt, .vtt) ----
function parseTranscript(raw,nameHint){
 let t=String(raw||'').replace(/\r/g,'').replace(/^\uFEFF/,'');
 const isVtt=/^WEBVTT/.test(t.trim()),isSrt=/^\d+\s*\n\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->/.test(t.trim())||/\.srt$/i.test(nameHint||'');
 if(isVtt||isSrt||/-->/.test(t)){
  const cues=[];
  const blocks=t.split(/\n{2,}/);
  for(const b of blocks){
   const lines=b.split('\n').map(x=>x.trim()).filter(Boolean);
   const ti=lines.findIndex(l=>/-->/.test(l));
   if(ti<0)continue;
   const text=lines.slice(ti+1).join(' ').replace(/<[^>]+>/g,'').replace(/\{\\an\d\}/g,'').replace(/\s+/g,' ').trim();
   if(text)cues.push({start:timeToSec(lines[ti].split('-->')[0]),text});
  }
  // Collapse rolling duplicates common in auto-captions.
  const out=[];for(const c of cues){if(!out.length||out[out.length-1].text!==c.text)out.push(c)}
  return {format:isVtt?'vtt':'srt',cues:out,text:out.map(c=>c.text).join(' ')};
 }
 t=t.replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
 return {format:'text',cues:[],text:t};
}
function timeToSec(s){const m=String(s).trim().match(/(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})/);return m?(+(m[1]||0))*3600+(+m[2])*60+(+m[3])+(+m[4])/1000:0}

// ---- Sentence chunking for reliable speech ----
function chunkText(text,max=180){
 const clean=String(text||'').replace(/\s+/g,' ').trim();if(!clean)return [];
 const sentences=clean.match(/[^.!?…]+(?:[.!?…]+["')\]]*|$)/g)||[clean];
 const out=[];
 for(let s of sentences){
  s=s.trim();if(!s)continue;
  while(s.length>max){
   let cut=Math.max(s.lastIndexOf(', ',max),s.lastIndexOf('; ',max),s.lastIndexOf(': ',max));
   if(cut<max*.4)cut=s.lastIndexOf(' ',max);
   if(cut<=0)cut=max;
   out.push(s.slice(0,cut+1).trim());s=s.slice(cut+1).trim();
  }
  if(s)out.push(s);
 }
 // Merge very short neighbours so the voice does not stutter.
 const merged=[];for(const c of out){const last=merged[merged.length-1];if(last&&last.length+c.length+1<=max&&(last.length<40||c.length<25))merged[merged.length-1]=last+' '+c;else merged.push(c)}
 return merged;
}

// ---- Speech controller (browser speechSynthesis; the synth is injectable for tests) ----
// Design for reliability across Chrome, Android Chrome and iOS Safari:
//  - Text is spoken one short chunk at a time, so there is no long utterance to stall.
//  - "Pause" stops at the current chunk and "Resume" restarts that chunk. Native pause()/resume() is unreliable on Android and iOS,
//    and the Chrome pause/resume "keep-alive" trick breaks other browsers, so neither is used.
//  - A watchdog moves on if a chunk never reports completion (some browsers drop the end event).
//  - speak() must be called from a tap or click; iOS Safari refuses to start speech otherwise.
//  - If no voice is installed, the controller says so instead of failing silently.
class SpeechController{
 constructor(opts={}){
  this.synth=opts.synth||(root.speechSynthesis||null);
  this.Utterance=opts.Utterance||root.SpeechSynthesisUtterance||null;
  this.setTimeoutFn=opts.setTimeout||(root.setTimeout&&root.setTimeout.bind(root));
  this.clearTimeoutFn=opts.clearTimeout||(root.clearTimeout&&root.clearTimeout.bind(root));
  this.chunks=[];this.index=0;this.state='idle';this.rate=1;this.voice=null;this.lang=opts.lang||'en';this.onChange=opts.onChange||(()=>{});this.token=0;this.watchdog=null;this.error='';this.watchdogMs=opts.watchdogMs||12000;
 }
 get supported(){return !!(this.synth&&this.Utterance)}
 voices(){try{return this.synth?this.synth.getVoices()||[]:[]}catch{return []}}
 // Voices load asynchronously (Chrome, Safari, Android). Resolves with the list, possibly empty.
 async ready(timeout=1500){
  if(!this.synth)return [];
  const v=this.voices();if(v.length)return v;
  return new Promise(res=>{let done=false;const finish=()=>{if(done)return;done=true;res(this.voices())};
   if(this.synth.addEventListener)this.synth.addEventListener('voiceschanged',finish,{once:true});
   if(this.setTimeoutFn)this.setTimeoutFn(finish,timeout);else finish()})
 }
 pickVoice(){
  const vs=this.voices();if(!vs.length)return null;
  if(this.voice){const f=vs.find(v=>v.voiceURI===this.voice);if(f)return f}       // a voice that disappeared falls back to the default below
  const pref=vs.filter(v=>(v.lang||'').toLowerCase().startsWith(this.lang));
  return pref.find(v=>v.localService)||pref[0]||vs.find(v=>v.default)||vs[0];
 }
 load(text,max){this.cancelNative();this.chunks=chunkText(text,max);this.index=0;this.state='idle';this.error='';this.emit()}
 emit(){this.onChange({state:this.state,index:this.index,total:this.chunks.length,current:this.chunks[this.index]||'',error:this.error})}
 cancelNative(){this.token++;this.clearWatchdog();try{if(this.synth&&(this.synth.speaking||this.synth.pending||this.synth.paused))this.synth.cancel()}catch{}}
 clearWatchdog(){if(this.watchdog!=null&&this.clearTimeoutFn){this.clearTimeoutFn(this.watchdog);this.watchdog=null}}
 speak(){
  if(!this.supported){this.error='This browser cannot read text aloud. You can still read the plan on screen.';this.emit();return false}
  if(!this.chunks.length)return false;
  if(this.state==='playing')return true;
  this.error='';this.state='playing';this.token++;this.next(this.token);this.emit();return true;     // also resumes from the current chunk after pause()
 }
 next(tok){
  if(tok!==this.token)return;
  if(this.index>=this.chunks.length){this.finish();return}
  let u;try{u=new this.Utterance(this.chunks[this.index])}catch(e){this.fail('Could not start speech: '+e.message);return}
  const v=this.pickVoice();if(v){u.voice=v;u.lang=v.lang}else u.lang=this.lang;
  u.rate=this.rate;
  let advanced=false;
  const go=()=>{if(advanced||tok!==this.token)return;advanced=true;this.clearWatchdog();this.index++;this.emit();this.next(tok)};
  u.onend=go;
  u.onerror=e=>{if(tok!==this.token)return;const k=e&&e.error;if(k==='interrupted'||k==='canceled')return;
   if(k==='not-allowed'||k==='audio-busy'||k==='audio-hardware'||k==='synthesis-unavailable'||k==='language-unavailable'||k==='voice-unavailable'){this.fail(k==='not-allowed'?'The browser blocked speech. Tap Play again.':'Speech is unavailable right now ('+k+').');return}
   go()};
  try{this.synth.speak(u)}catch(e){this.fail('Could not start speech: '+e.message);return}
  this.clearWatchdog();if(this.setTimeoutFn)this.watchdog=this.setTimeoutFn(()=>{if(tok===this.token&&!advanced){try{this.synth.cancel()}catch{}go()}},Math.max(this.watchdogMs,this.chunks[this.index].length*120/this.rate));
 }
 fail(msg){this.cancelNative();this.state='idle';this.error=msg;this.emit()}
 pause(){if(this.state==='playing'){this.cancelNative();this.state='paused';this.emit()}}
 stop(){this.cancelNative();this.state='idle';this.index=0;this.error='';this.emit()}
 skip(n){if(!this.chunks.length)return;const was=this.state;this.cancelNative();this.index=Math.max(0,Math.min(this.chunks.length-1,this.index+n));if(was==='playing'){this.state='playing';this.next(++this.token)}this.emit()}
 setRate(r){this.rate=Math.max(.5,Math.min(2,r));if(this.state==='playing'){this.cancelNative();this.next(++this.token)}}
 setVoice(uri){this.voice=uri||null;if(this.state==='playing'){this.cancelNative();this.next(++this.token)}}
 finish(){this.clearWatchdog();this.state='idle';this.index=0;this.emit()}
}

// ---- Concept extraction from a supplied transcript ----
const STOP=new Set('the and for that with this have from they will your what when where which there their about would could should into than then them these those been being were was are but not you can our out all any how its has had his her she him who why also just more most other some such only over very much many even like well still after before because while each both between through during under again further once here once off own same too yes get got one two use used using really going know think said say says let make made way thing things lot kind sort actually basically okay right yeah'.split(' '));
function keyphrases(text,max=12){
 const words=(String(text).toLowerCase().match(/[a-z][a-z'-]{2,}/g)||[]);
 if(words.length<20)return [];
 const freq=new Map(),bi=new Map();
 for(let i=0;i<words.length;i++){
  const w=words[i];if(STOP.has(w))continue;
  freq.set(w,(freq.get(w)||0)+1);
  const n=words[i+1];if(n&&!STOP.has(n)){const k=w+' '+n;bi.set(k,(bi.get(k)||0)+1)}
 }
 const phr=[...bi].filter(([,c])=>c>=2).map(([k,c])=>({term:k,score:c*2.5}));
 const uni=[...freq].filter(([,c])=>c>=2).map(([k,c])=>({term:k,score:c}));
 const all=[...phr,...uni].sort((a,b)=>b.score-a.score||a.term.localeCompare(b.term));
 const out=[];for(const c of all){if(out.some(o=>o.term.includes(c.term)||c.term.includes(o.term)))continue;out.push(c);if(out.length>=max)break}
 return out.map(o=>o.term);
}
function analyze(text,DeepFusion){
 const parsed=typeof text==='string'?parseTranscript(text):text;
 const body=parsed.text||'';
 const concepts=keyphrases(body);
 let fields=[];
 if(DeepFusion&&body.length>40){
  const s=DeepFusion.scoreText(body);
  fields=(s||[]).slice(0,5).map(f=>({id:f.id,name:f.name,score:Math.round(f.score*10)/10,matched:(f.matched||[]).slice(0,4)}));
 }
 const words=(body.match(/\S+/g)||[]).length;
 return {words,minutes:Math.max(1,Math.round(words/150)),concepts,fields,format:parsed.format,note:'Concepts are the most frequent terms in the text you supplied. They are a study aid, not a summary.'};
}
// A catalog record's transcript may only be offered when the provider supplied an authorized URL.
function transcriptOffer(rec){
 if(rec&&rec.transcriptUrl&&/^https:\/\//i.test(rec.transcriptUrl))return {url:rec.transcriptUrl,note:'Transcript link supplied by the provider in the catalog.'};
 return null;
}
const api={parseTranscript,chunkText,SpeechController,keyphrases,analyze,transcriptOffer,timeToSec};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.audio=api;
})(typeof self==='object'?self:globalThis);
