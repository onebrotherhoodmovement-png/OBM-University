/* OBM KnowledgeFusion: transparent relevance ranking, no external AI or paid APIs. */
(function(root){'use strict';
const stop=new Set('a an the i me my to and or of in on for with from how can could would should want need learn learning make build create develop become use using your our plan roadmap goal skills skill course courses beginner beginners introduction introductory fundamentals basic basics advanced start powered resolve achieve understand study'.split(' '));
const aliases={ai:['artificial intelligence','machine learning'],solar:['photovoltaic','renewable energy'],water:['water treatment','filtration','hydrology'],business:['entrepreneurship','management','marketing'],app:['application development','programming','software'],bitcoin:['blockchain','cryptocurrency'],food:['agriculture','nutrition','food safety'],nonviolence:['peace education','conflict resolution'],robot:['robotics','automation'],robotics:['robot','automation'],coding:['programming','software'],audio:['audio','podcast','listening']};
const formats={course:'Course',path:'Learning path',module:'Training module',lesson:'Lesson / lecture',reference:'Reference / tutorial',exercise:'Interactive exercise',archived:'Archived material',edition:'Alternative edition',assessment:'Assessment'};
const tokens=s=>String(s||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const normalize=s=>' '+tokens(s).join(' ')+' ';
const has=(text,term)=>text.includes(normalize(term));
const intents=[
 {trigger:/\bsolar\b/i,anchors:['solar energy','solar power','solar photovoltaic','photovoltaic','photovoltaics','solar panel','solar panels','solar cell','solar cells','solar thermal','solar radiation','renewable energy','energy efficiency','home energy'],exclude:/\b(solar system|astronomy|cosmology|astrology)\b/i},
 {trigger:/\b(nonviolence|nonviolent|peacebuilding|peace education|conflict resolution|community conflicts)\b/i,anchors:['nonviolence','nonviolent','peace education','peacebuilding','conflict resolution','conflict management','peaceful conflict','mediation','negotiation','resolve conflicts','conflicts and peace','peace and conflict','peace studies'],exclude:/\b(merge conflicts?|github|gitlab|source control|code reviews?|software conflicts?)\b/i},
 {trigger:/\b(programming|coding|computer science)\b/i,anchors:['programming','coding','computer science','software development','python','javascript','algorithm','algorithms','data structures'],exclude:/\b(linear programming|integer programming|computer aided|cnc|keyboard|vocabulary|conversations)\b/i,unless:/\b(linear|integer|cnc|keyboard|vocabulary|conversations)\b/i},
 {trigger:/\b(ai|artificial intelligence|machine learning)\b/i,anchors:['artificial intelligence','ai','machine learning','deep learning','generative ai','neural networks']},
 {trigger:/\b(business|entrepreneurship)\b/i,anchors:['business','entrepreneurship','business plan','marketing','small business','management','accounting']}
];
// Explicit subjects are separated from filler and each recognized discipline gets a coverage target.
function terms(goal){const original=[...new Set(tokens(goal).filter(t=>t.length>1&&!stop.has(t)))].slice(0,18);
const recognized=intents.filter(i=>i.trigger.test(goal)).map(i=>({...i,exclude:i.unless?.test(goal)?null:i.exclude}));
const labels=['Solar & clean energy','Nonviolence & conflict resolution','Computing & programming','Artificial intelligence','Business & entrepreneurship'];
const facets=recognized.map(i=>({label:labels[intents.findIndex(x=>x.trigger===i.trigger)],anchors:i.anchors}));
for(const word of original){if(facets.some(f=>f.anchors.some(a=>tokens(a).includes(word))))continue;
 if(aliases[word]&&!['audio'].includes(word))facets.push({label:word[0].toUpperCase()+word.slice(1),anchors:[word,...aliases[word]]});
}
for(const clause of goal.split(/\s+(?:and|with|plus|alongside)\s+|[,;]+/i)){const a=[...new Set(tokens(clause).filter(t=>t.length>1&&!stop.has(t)))];if(a.length&&!facets.some(f=>f.anchors.some(anchor=>tokens(anchor).some(t=>a.includes(t)))))facets.push({label:a.join(' '),anchors:a});}

return {original,related:[...new Set(original.flatMap(t=>aliases[t]||[]))].slice(0,24),recognized,facets:facets.slice(0,8)}}
function safeUrl(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}}
function decode(r,templates){if(!r||!Number.isInteger(r.T)||!templates[r.T])return null;const o={...templates[r.T],...r};delete o.T;if(o.s){o.source=o.url;delete o.s}return o}
// A topic about audio is not evidence that a provider delivers the course in audio.
function audioEvidence(c){
 const media=[c.mediaType,c.mediaFormat,c.format,c.learningFormat].filter(Boolean).join(' ');
 const title=String(c.title||''),desc=String(c.desc||''),url=String(c.url||'');
 const video=/\bvideo[- ](?:lesson|lecture|course|only)\b/i.test(desc)||/\bvideo[- ]only\b/i.test(media);
 const explicit=/\b(audio|podcast|mp3|audiobook)\b/i.test(media);
 const file=/\.(?:mp3|m4a|ogg|wav|aac)(?:[?#]|$)/i.test(url);
 const named=/\b(audio[- ](?:only|course|lecture|lesson|recording|version)|podcast episode|audiobook)\b/i.test(title)&&!/\b(?:create|build|design|produce|record|edit|about|marketing|promote|types? of|models? for|how to)\b/i.test(title);
 const described=/\b(?:available (?:as|in) audio|listen to (?:the|this) (?:course|lecture|lesson)|audio recordings? of (?:the |these )?(?:lectures?|lessons?)|audio[- ]only (?:course|lecture|lesson))\b/i.test(desc);
 const mixed=/\baudio,? (?:and |or )?video\b|\baudio and video materials\b/i.test(desc);
 if(file)return {kind:'audio',reason:'Direct audio file URL'};
 if((explicit||named||described)&&!video&&!/\bvideo\b/i.test(media))return {kind:'audio',reason:explicit?'Catalog media format':named?'Catalog title identifies audio':'Catalog description identifies audio'};
 if((explicit||named||described)&&video||mixed||explicit&&/\bvideo\b/i.test(media))return {kind:'mixed',reason:'Audio and video indicators; provider format needs confirmation'};
 return {kind:'unknown',reason:video?'Video lesson in catalog':'Audio delivery not identified'};
}
function isAudio(c){return audioEvidence(c).kind==='audio'}
function eligible(c){return c&&c.status==='external'&&c.learningCost==='free'&&['verified','policy-reviewed'].includes(c.verification)&&c.school!=='youth'&&formats[c.resourceType]&&safeUrl(c.url)&&typeof c.title==='string'}
function rank(c,q,opts){if(!eligible(c))return null;const title=normalize(c.title),desc=normalize(c.desc);const direct=q.original.filter(t=>has(title,t)),body=q.original.filter(t=>has(desc,t)),related=q.related.filter(t=>has(title,t)||has(desc,t));if(!direct.length&&!body.length&&!related.length&&!(q.facets||[]).some(f=>f.anchors.some(a=>has(title,a)||has(desc,a))))return null;
const media=audioEvidence(c),audio=media.kind==='audio';if(opts.format==='audio'&&!audio)return null;if(opts.format==='structured'&&!['course','path','module'].includes(c.resourceType))return null;if(opts.format==='lessons'&&c.resourceType!=='lesson')return null;
const recognized=q.recognized||[];if(recognized.some(i=>i.exclude?.test(c.title)))return null;
const hits=recognized.map(i=>({title:i.anchors.filter(a=>has(title,a)),body:i.anchors.filter(a=>has(desc,a))}));
const facets=(q.facets||[]).map((f,i)=>({i,title:f.anchors.filter(a=>has(title,a)),body:f.anchors.filter(a=>has(desc,a))}));
if(recognized.length&&!facets.some(h=>h.title.length||h.body.length))return null;
if(!recognized.length&&q.original.length>1&&!direct.length&&!related.length)return null;
const anchorScore=hits.reduce((sum,h)=>sum+Math.min(3,h.title.length)*8+Math.min(2,h.body.length)*2,0);
let score=direct.length*6+body.length*1.5+related.length*2+anchorScore+(c.verification==='verified'?1:0)+(c.resourceType==='course'||c.resourceType==='path'?4:0);
if(opts.level==='beginner'&&/\b(introduction|introductory|beginner|foundation|fundamentals|basic)\b/i.test(c.title))score+=4;
if(opts.level==='advanced'&&/\b(advanced|intermediate|applied)\b/i.test(c.title))score+=3;
const coverage=facets.filter(f=>f.title.length||f.body.length).map(f=>f.i);
const strongCoverage=facets.filter(f=>f.title.length).map(f=>f.i);
if(opts.format==='listen'&&audio)score+=5;
return {...c,audio,media,coverage,strongCoverage,score,matched:[...new Set([...direct,...body,...related,...hits.flatMap(h=>[...h.title,...h.body])])].slice(0,8)}
}
function identity(r){try{const u=new URL(r.url);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);return u.href.replace(/\/$/,'')}catch{return r.url}}
function collect(lists,item){
 const keys=['school:'+item.school,...(item.coverage||[]).map(i=>'facet:'+i),...(item.audio?['audio']:[])];
 for(const k of keys){const list=lists[k]||(lists[k]=[]),id=identity(item),old=list.findIndex(r=>identity(r)===id);if(old>=0){if(list[old].score>=item.score)continue;list.splice(old,1)}
 list.push(item);list.sort((a,b)=>b.score-a.score||String(a.title).localeCompare(b.title));if(list.length>24)list.pop()}
}
function select(lists,limit,opts={}){
 limit=Math.max(1,Math.min(18,Number(limit)||12));
 const chosen=[],seen=new Set,seenTitle=new Set,providerCounts=Object.create(null),parentCounts=Object.create(null),covered=new Set;
 const parent=r=>r.resourceType==='lesson'?(r.url.includes('/lesson/')?r.url.split('/lesson/')[0]:r.url.includes('/learn/')?r.url.split('/').slice(0,-1).join('/'):null):null;
 const add=(r,cap=true)=>{const k=identity(r),p=parent(r);const titleKey=normalize(r.provider)+'|'+normalize(r.title);if(seen.has(k)||seenTitle.has(titleKey)||chosen.length>=limit||(cap&&p&&(parentCounts[p]||0)>=2))return false;seen.add(k);seenTitle.add(titleKey);chosen.push(r);for(const f of r.strongCoverage||[])covered.add(f);providerCounts[r.provider]=(providerCounts[r.provider]||0)+1;if(p)parentCounts[p]=(parentCounts[p]||0)+1;return true};
 const pool=[...new Map(Object.values(lists).flat().sort((a,b)=>a.score-b.score).map(r=>[identity(r),r])).values()].sort((a,b)=>b.score-a.score);
 if(!pool.length)return [];
 // Prefer a strong title match for each facet; do not let one subject's large catalog crowd out others.
 const facetGroups=Object.keys(lists).filter(k=>k.startsWith('facet:')).sort((a,b)=>Number(a.slice(6))-Number(b.slice(6)));
 for(const k of facetGroups){const i=Number(k.slice(6));const g=lists[k],strong=g.filter(r=>(r.strongCoverage||[]).includes(i));const dedicated=strong.find(r=>r.strongCoverage.length===1&&!seen.has(identity(r)));if(facetGroups.length>1&&dedicated&&dedicated.score>=Math.max(2,g[0].score*.45))add(dedicated);else if(!covered.has(i)){for(const r of strong.length?strong:g)if(add(r))break;}}
 if(opts.format==='listen'&&lists.audio?.length&&!chosen.some(r=>r.audio))add(lists.audio[0]);
 const threshold=Math.max(2,pool[0].score*.5);
 const schools=new Set(chosen.map(r=>r.school));
 for(const r of pool)if(schools.size<4&&r.score>=threshold&&!schools.has(r.school)&&add(r))schools.add(r.school);
 for(const r of pool)if(r.score>=threshold&&(providerCounts[r.provider]||0)<Math.ceil(limit/2))add(r);
 for(const r of pool)if(r.score>=threshold)add(r);
 const stage=r=>['course','path','module'].includes(r.resourceType)?(/\b(introduction|introductory|foundation|fundamentals|beginner|basic)\b/i.test(r.title)?0:1):2;
 return chosen.sort((a,b)=>stage(a)-stage(b)||b.score-a.score);
}
function summarize(records,q){return (q.facets||[]).map((f,i)=>({label:f.label,count:records.filter(r=>(r.coverage||[]).includes(i)).length,bridgeCount:records.filter(r=>(r.coverage||[]).length>1&&r.coverage.includes(i)).length}))}
const api={terms,safeUrl,decode,isAudio,audioEvidence,eligible,rank,collect,select,summarize,formats};if(typeof module==='object'&&module.exports)module.exports=api;else root.Fusion=api;
})(typeof self==='object'?self:globalThis);

