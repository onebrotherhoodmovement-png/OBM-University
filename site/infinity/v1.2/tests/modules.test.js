'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const DF=require('../kf-deepfusion.js'),RM=require('../kf-roadmap.js'),MAP=require('../kf-map.js'),AUD=require('../kf-audio.js'),DISC=require('../kf-discovery.js'),REG=require('../kf-registry.js'),PK=require('../kf-packs.js');
const WATER='How can we create clean drinking water without electricity?';
// ---- Roadmap ----
const rec=(o)=>({title:'T',provider:'P',url:'https://example.org/'+Math.random(),resourceType:'course',coverage:[0],score:10,matched:['water'],verification:'verified',...o});
test('roadmap: hours are only taken from stated time and never invented',()=>{
 assert.equal(RM.hoursOf({time:'62 hours'}),62);assert.equal(RM.hoursOf({time:'Up to 24 hours'}),24);assert.equal(RM.hoursOf({time:'4-6 hours'}),5);
 assert.equal(RM.hoursOf({time:'30 minutes'}),.5);assert.equal(RM.hoursOf({time:'Self-paced'}),null);assert.equal(RM.hoursOf({time:'6 weeks'}),null);assert.equal(RM.hoursOf({}),null);
});
test('roadmap: stage cues',()=>{
 const ctx={facetLabels:['A','B','C','D'],level:'any'};
 assert.equal(RM.assignStage(rec({title:'Introduction to Water Treatment'}),ctx).stage,'foundations');
 assert.equal(RM.assignStage(rec({title:'Advanced Water Chemistry'}),ctx).stage,'advanced');
 assert.equal(RM.assignStage(rec({title:'Water filter build project'}),ctx).stage,'application');
 assert.equal(RM.assignStage(rec({title:'Applied Hydraulics Methods'}),ctx).stage,'intermediate');
 assert.equal(RM.assignStage(rec({title:'Systems thinking',coverage:[0,1,2]}),ctx).stage,'interdisciplinary');
 assert.equal(RM.assignStage(rec({title:'Pumps',resourceType:'lesson'}),ctx).stage,'application');
});
test('roadmap: every item has an explanation, prerequisite note, source; five stages in order; totals only count stated hours',()=>{
 const plan=DF.analyze(WATER);
 const recs=[rec({title:'Introduction to Water',time:'10 hours'}),rec({title:'Advanced Chemistry',coverage:[1],time:'Self-paced'}),rec({title:'Build a filter project',coverage:[0]}),rec({title:'Applied Methods',coverage:[2]}),rec({title:'Water, materials and tools',coverage:[0,1,2]})];
 const r=RM.build(plan,recs,{level:'beginner'});
 assert.deepEqual(r.stages.map(s=>s.id),['foundations','intermediate','advanced','application','interdisciplinary']);
 let n=0;for(const s of r.stages)for(const i of s.items){n++;assert.ok(i.explanation.startsWith('Recommended because'));assert.ok(i.prerequisite);assert.ok(i.source);assert.ok(i.stageWhy)}
 assert.equal(n,5);assert.equal(r.summary.totalHours,10);assert.equal(r.summary.counted,1);assert.match(r.summary.note,/1 of 5/);
 assert.match(r.stages[0].items[0].prerequisite,/No prerequisite/);
 assert.match(r.stages[2].items[0].prerequisite,/not verified|Helpful first/);
});
test('roadmap: video is never labelled audio; mixed stays mixed',()=>{
 const plan=DF.analyze(WATER);
 const r=RM.build(plan,[rec({title:'Video course',media:{kind:'unknown',reason:'Video lesson in catalog'}}),rec({title:'Mixed',media:{kind:'mixed',reason:'x'}}),rec({title:'Podcast',audio:true,media:{kind:'audio',reason:'Catalog media format'}})],{});
 const all=r.stages.flatMap(s=>s.items);
 assert.equal(all.find(i=>i.title==='Video course').audio,null);assert.equal(all.find(i=>i.title==='Mixed').audio.kind,'mixed');assert.equal(all.find(i=>i.title==='Podcast').audio.kind,'audio');
});
test('roadmap: duplicate urls collapse',()=>{const plan=DF.analyze(WATER);const a=rec({url:'https://x.org/a'});assert.equal(RM.build(plan,[a,{...a}],{}).summary.items,1)});
// ---- Map ----
test('map: deterministic, in bounds, no overlapping disciplines, bridges capped',()=>{
 const plan=DF.analyze(WATER),g1=MAP.build(plan,{expanded:['hydrology','physics']}),g2=MAP.build(plan,{expanded:['hydrology','physics']});
 assert.equal(JSON.stringify(g1),JSON.stringify(g2));
 const [x0,y0,w,h]=g1.viewBox.split(' ').map(Number);
 for(const n of g1.nodes){assert.ok(n.x-n.r>=x0&&n.x+n.r<=x0+w,n.id+' x');assert.ok(n.y-n.r>=y0&&n.y+n.r<=y0+h,n.id+' y')}
 const ds=g1.nodes.filter(n=>n.kind==='discipline');
 for(let i=0;i<ds.length;i++)for(let j=i+1;j<ds.length;j++)assert.ok(Math.hypot(ds[i].x-ds[j].x,ds[i].y-ds[j].y)>ds[i].r+ds[j].r+8,ds[i].id+'/'+ds[j].id);
 assert.ok(g1.links.filter(l=>['S','A','C','F','X'].includes(l.kind)).length<=12);
 const ids=new Set(g1.nodes.map(n=>n.id));for(const l of g1.links){assert.ok(ids.has(l.from)&&ids.has(l.to))}
});
test('map: SVG escapes text and exposes keyboard-operable fields',()=>{
 const g=MAP.build({goal:'<img src=x onerror=alert(1)>',disciplines:[{id:'a',name:'A & B',role:'primary',reason:'r"q',concepts:[{name:'<b>',note:'n'}]}],bridges:[]},{expanded:['a']});
 const svg=MAP.toSVG(g,{expanded:['a']});assert.ok(!/<img|<b>/.test(svg));assert.match(svg,/role="button" tabindex="0"/);assert.match(svg,/aria-expanded="true"/);
 assert.equal(MAP.outline({goal:'g',disciplines:[{id:'a',name:'A',role:'primary',reason:'r'}],bridges:[]}).length,1);
});
// ---- Audio ----
test('audio: chunking keeps sentences, respects the limit, loses no words',()=>{
 const text='First sentence here. '+'Second sentence is quite long, with commas, and clauses, that go on and on and on and on, so it has to be broken somewhere sensible. '.repeat(3)+'Last one!';
 const c=AUD.chunkText(text,100);for(const x of c)assert.ok(x.length<=100,x.length+': '+x);
 assert.equal(c.join(' ').replace(/\s+/g,' '),text.replace(/\s+/g,' ').trim());assert.deepEqual(AUD.chunkText(''),[]);
});
test('audio: VTT and SRT parsing strips markup and timing',()=>{
 const v=AUD.parseTranscript('WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello <i>there</i>\n\n00:00:03.500 --> 00:00:05.000\nGeneral Kenobi');
 assert.equal(v.format,'vtt');assert.equal(v.text,'Hello there General Kenobi');assert.equal(v.cues[1].start,3.5);
 const s=AUD.parseTranscript('1\n00:00:01,000 --> 00:00:02,000\nOne line\n\n2\n00:01:02,500 --> 00:01:04,000\nTwo\nlines');
 assert.equal(s.format,'srt');assert.equal(s.text,'One line Two lines');assert.equal(s.cues[1].start,62.5);
 assert.equal(AUD.parseTranscript('plain  text\n\n\n\nhere').format,'text');
});
test('audio: key phrases come from the supplied text only',()=>{
 const t=('Water filtration removes particles. Slow sand filtration uses a biological layer. Chlorine disinfection kills germs. '.repeat(4));
 const k=AUD.keyphrases(t);assert.ok(k.length>2);assert.ok(k.some(x=>/filtration|sand|chlorine|disinfection/.test(x)));
 assert.deepEqual(AUD.keyphrases('too short'),[]);
 const a=AUD.analyze(t,DF);assert.ok(a.fields.some(f=>f.id==='hydrology'));
});
test('audio: transcripts are offered only from an https provider-supplied field',()=>{
 assert.equal(AUD.transcriptOffer({title:'x'}),null);assert.equal(AUD.transcriptOffer({transcriptUrl:'http://a.org/t'}),null);assert.ok(AUD.transcriptOffer({transcriptUrl:'https://a.org/t'}));
});
function fakeSynth(){const s={spoken:[],speaking:false,paused:false,pending:false,cancelled:0,voices:[],getVoices(){return this.voices},speak(u){this.spoken.push(u);this.speaking=true;this.last=u},cancel(){this.cancelled++;this.speaking=false},addEventListener(){}};return s}
class FakeU{constructor(t){this.text=t}}
const mk=(synth,extra={})=>new AUD.SpeechController({synth,Utterance:FakeU,setTimeout:()=>1,clearTimeout:()=>{},...extra});
test('audio: controller reads chunks in order and reports progress',()=>{
 const synth=fakeSynth(),events=[];const c=mk(synth,{onChange:e=>events.push(e)});
 c.load('One. Two. Three.',5);assert.equal(c.chunks.length,3);assert.ok(c.speak());assert.equal(synth.spoken[0].text,'One.');
 synth.last.onend();assert.equal(synth.spoken[1].text,'Two.');synth.last.onend();synth.last.onend();assert.equal(c.state,'idle');assert.equal(synth.spoken.length,3);assert.equal(events.at(-1).state,'idle');
});
test('audio: pause stops at the current sentence and play resumes from it (no native pause needed)',()=>{
 const synth=fakeSynth();const c=mk(synth);c.load('One. Two. Three.',5);c.speak();synth.last.onend();assert.equal(c.index,1);
 c.pause();assert.equal(c.state,'paused');assert.ok(synth.cancelled>=1);const spokenBefore=synth.spoken.length;
 c.speak();assert.equal(c.state,'playing');assert.equal(synth.spoken.length,spokenBefore+1);assert.equal(synth.last.text,'Two.');
 const stale=synth.spoken[spokenBefore-1];stale.onend();assert.equal(synth.spoken.length,spokenBefore+1,'an old utterance must not advance the queue');
 c.stop();assert.equal(c.state,'idle');assert.equal(c.index,0);
});
test('audio: skip and speed change keep reading from the right place',()=>{
 const synth=fakeSynth();const c=mk(synth);c.load('A one. B two. C three.',7);c.speak();c.skip(1);assert.equal(synth.last.text,'B two.');c.setRate(1.5);assert.equal(synth.last.text,'B two.');assert.equal(synth.last.rate,1.5);c.skip(-5);assert.equal(c.index,0);
});
test('audio: voice selection, fallback when the chosen voice disappears, and language preference',()=>{
 const synth=fakeSynth();synth.voices=[{voiceURI:'fr',lang:'fr-FR',name:'F',localService:true},{voiceURI:'en-net',lang:'en-US',name:'N',localService:false},{voiceURI:'en-loc',lang:'en-GB',name:'L',localService:true}];
 const c=mk(synth);c.load('Hello there.');c.speak();assert.equal(synth.last.voice.voiceURI,'en-loc','prefers a local English voice');
 c.stop();c.load('Hello there.');c.setVoice('en-net');c.speak();assert.equal(synth.last.voice.voiceURI,'en-net');
 c.stop();c.load('Hello there.');c.setVoice('gone');c.speak();assert.equal(synth.last.voice.voiceURI,'en-loc','missing voice falls back, no crash');
});
test('audio: no voices installed still tries the system default and does not throw',()=>{const synth=fakeSynth();const c=mk(synth);c.load('Hi there.');assert.doesNotThrow(()=>c.speak());assert.equal(synth.last.voice,undefined);assert.equal(synth.last.lang,'en')});
test('audio: blocked or unavailable speech is reported to the user and stops cleanly',()=>{
 const synth=fakeSynth(),evs=[];const c=mk(synth,{onChange:e=>evs.push(e)});c.load('One. Two.',5);c.speak();synth.last.onerror({error:'not-allowed'});
 assert.equal(c.state,'idle');assert.match(evs.at(-1).error,/blocked speech/);
 c.load('One. Two.',5);c.speak();synth.last.onerror({error:'synthesis-failed'});assert.equal(synth.spoken.at(-1).text,'Two.','a failed sentence is skipped');
 const n=synth.spoken.length;synth.last.onerror({error:'interrupted'});assert.equal(synth.spoken.length,n);
});
test('audio: a sentence whose end event never fires is skipped by the watchdog',()=>{
 const synth=fakeSynth();let fire;const c=mk(synth,{setTimeout:fn=>{fire=fn;return 7}});c.load('One. Two.',5);c.speak();assert.equal(synth.spoken.length,1);fire();assert.equal(synth.spoken.length,2);assert.equal(synth.spoken[1].text,'Two.');
});
test('audio: unsupported browser is reported, not thrown',()=>{const evs=[];const c=new AUD.SpeechController({synth:null,Utterance:null,onChange:e=>evs.push(e)});assert.equal(c.supported,false);c.load('x');assert.equal(c.speak(),false);assert.match(evs.at(-1).error,/cannot read text aloud/)});
test('audio: ready() resolves with an empty list when the browser never reports voices',async()=>{const synth=fakeSynth();const c=mk(synth,{setTimeout:fn=>{fn();return 1}});assert.deepEqual(await c.ready(5),[])});
// ---- Discovery ----
test('discovery: brief water example lists all six disciplines, separates evidence tiers, claims no validation',()=>{
 const plan=DF.analyze(WATER),d=DISC.explore(WATER,plan),names=d.disciplines.map(x=>x.name).join('|');
 for(const n of ['Chemistry','Physics','Environmental','Mechanical Engineering','Materials','Trades'])assert.ok(names.includes(n),n);
 assert.ok(d.questions.length>=4);assert.ok(d.experiments.length>=2);assert.ok(d.evidenceGaps.length>=3);assert.ok(d.feasibility.length>=3);assert.ok(d.safety.length>=2);
 for(const s of d.solutions)assert.ok(['educational','hypothesis','reference'].includes(s.tier));
 assert.ok(d.solutions.some(s=>s.tier==='hypothesis'));assert.ok(d.solutions.some(s=>s.tier==='reference'));
 assert.equal(d.separation.validated,0);assert.match(d.separation.statement,/No idea on this page has been independently validated/);
 for(const s of d.solutions.filter(x=>x.tier==='reference'))assert.ok(s.reference,'reference needs a named source: '+s.idea);
});
test('discovery: water experiments never invite drinking the output',()=>{
 for(const e of DISC.explore(WATER,DF.analyze(WATER)).experiments)assert.match(e.safety,/not drink|do not drink|clean tap water|Clarity is not safety/i);
});
test('discovery: no invented links in packs; every experiment states safety and measurement',()=>{
 for(const p of PK.PACKS){for(const e of p.experiments){assert.ok(e.safe&&e.measure)}for(const s of p.solutions)assert.ok(!/https?:\/\//.test(JSON.stringify(s)),'url in '+p.id)}
});
test('discovery: unknown problem gets the generic framework and says so',()=>{
 const d=DISC.explore('How do I get better at chess endgames?',DF.analyze('How do I get better at chess endgames?'));
 assert.equal(d.guide.curated,false);assert.ok(d.questions.length>=4);assert.equal(d.separation.reference,0);assert.equal(d.separation.validated,0);
});
// ---- Registry ----
test('registry: MindFusion and GENESIS are available via the explicit plan handoff',()=>{
 for(const id of ['mindfusion','genesis']){const m=REG.get(id);assert.equal(m.status,'available');const r=m.run();assert.equal(r.ok,false);assert.match(r.message,/completed KnowledgeFusion plan/)}
 assert.ok(REG.list().every(m=>m.status==='available'));
});
test('registry: exported plan has a versioned schema and a not-validated notice',()=>{
 const plan=DF.analyze(WATER),roadmap=RM.build(plan,[rec({title:'Introduction'})],{}),disc=DISC.explore(WATER,plan);
 const out=REG.exportPlan({goal:WATER,level:'beginner',plan,roadmap,discovery:disc});
 assert.equal(out.schema,'kf-plan-v1');assert.match(out.notice,/Not validated/);assert.ok(out.roadmap.length===5);assert.doesNotThrow(()=>JSON.stringify(out));
});
