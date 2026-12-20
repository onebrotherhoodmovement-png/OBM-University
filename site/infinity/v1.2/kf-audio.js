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
class SpeechController{
 constructor(opts={}){
  this.synth=opts.synth||(root.speechSynthesis||null);
  this.Utterance=opts.Utterance||root.SpeechSynthesisUtterance||null;
  this.setTimer=opts.setInterval||(root.setInterval&&root.setInterval.bind(root));
  this.clearTimer=opts.clearInterval||(root.clearInterval&&root.clearInterval.bind(root));
  this.chunks=[];this.index=0;this.state='idle';this.rate=1;this.voice=null;this.lang=opts.lang||'en';this.onChange=opts.onChange||(()=>{});this.token=0;this.keepalive=null;
 }
 get supported(){return !!(this.synth&&this.Utterance)}
 voices(){return this.synth?this.synth.getVoices():[]}
 // Voices load asynchronously in Chrome and Safari; wait briefly for them.
 async ready(timeout=1500){
  if(!this.synth)return [];
  const v=this.voices();if(v.length)return v;
  return new Promise(res=>{let done=false;const finish=()=>{if(done)return;done=true;res(this.voices())};
   if(this.synth.addEventListener)this.synth.addEventListener('voiceschanged',finish,{once:true});
   setTimeout(finish,timeout)})
 }
 pickVoice(){
  const vs=this.voices();if(!vs.length)return null;
  if(this.voice){const f=vs.find(v=>v.voiceURI===this.voice);if(f)return f}
  const pref=vs.filter(v=>(v.lang||'').toLowerCase().startsWith(this.lang));
  return pref.find(v=>v.localService)||pref[0]||vs[0];
 }
 load(text,max){this.stop();this.chunks=chunkText(text,max);this.index=0;this.emit()}
 emit(){this.onChange({state:this.state,index:this.index,total:this.chunks.length,current:this.chunks[this.index]||''})}
 speak(){
  if(!this.supported)return false;
  if(this.state==='paused'){this.synth.resume();this.state='playing';this.startKeepalive();this.emit();return true}
  if(!this.chunks.length)return false;
  if(this.state==='playing')return true;
  this.state='playing';this.token++;this.startKeepalive();this.next(this.token);this.emit();return true;
 }
 next(tok){
  if(tok!==this.token)return;
  if(this.index>=this.chunks.length){this.finish();return}
  const u=new this.Utterance(this.chunks[this.index]);
  const v=this.pickVoice();if(v){u.voice=v;u.lang=v.lang}else u.lang=this.lang;
  u.rate=this.rate;
  let advanced=false;
  const go=()=>{if(advanced||tok!==this.token)return;advanced=true;this.index++;this.emit();this.next(tok)};
  u.onend=go;
  u.onerror=e=>{if(tok!==this.token)return;if(e&&(e.error==='interrupted'||e.error==='canceled'))return;go()};
  this.synth.speak(u);
 }
 // Chrome silently stops long speech after ~15s; a pause/resume nudge keeps it going.
 startKeepalive(){this.stopKeepalive();if(this.setTimer)this.keepalive=this.setTimer(()=>{if(this.state==='playing'&&this.synth.speaking&&!this.synth.paused){this.synth.pause();this.synth.resume()}},10000)}
 stopKeepalive(){if(this.keepalive!=null&&this.clearTimer){this.clearTimer(this.keepalive);this.keepalive=null}}
 pause(){if(this.state==='playing'){this.synth.pause();this.state='paused';this.stopKeepalive();this.emit()}}
 stop(){this.token++;this.stopKeepalive();if(this.synth&&(this.synth.speaking||this.synth.pending||this.synth.paused))this.synth.cancel();this.state='idle';this.index=0;this.emit()}
 skip(n){if(!this.chunks.length)return;const was=this.state;this.token++;if(this.synth)this.synth.cancel();this.index=Math.max(0,Math.min(this.chunks.length-1,this.index+n));if(was==='playing'||was==='paused'){this.state='playing';this.next(this.token)}this.emit()}
 setRate(r){this.rate=Math.max(.5,Math.min(2,r));if(this.state==='playing'){const i=this.index;this.token++;this.synth.cancel();this.index=i;this.next(this.token)}}
 finish(){this.stopKeepalive();this.state='idle';this.index=0;this.emit()}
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
