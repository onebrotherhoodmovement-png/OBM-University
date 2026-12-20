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
function terms(goal){const original=[...new Set(tokens(goal).filter(t=>t.length>1&&!stop.has(t)))].slice(0,18);
const recognized=intents.filter(i=>i.trigger.test(goal)).map(i=>({...i,exclude:i.unless?.test(goal)?null:i.exclude}));
return {original,related:[...new Set(original.flatMap(t=>aliases[t]||[]))].slice(0,24),recognized}}
function safeUrl(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}}
function decode(r,templates){if(!r||!Number.isInteger(r.T)||!templates[r.T])return null;const o={...templates[r.T],...r};delete o.T;if(o.s){o.source=o.url;delete o.s}return o}
function isAudio(c){const media=[c.mediaType,c.mediaFormat,c.format].filter(Boolean).join(' ');return /\b(audio|podcast|mp3|audiobook)\b/i.test(media)||/\b(audio[- ](?:only|lecture|lesson|recording)|podcast(?: episode)?|audiobook|mp3 recording)\b/i.test([c.title,c.desc].filter(Boolean).join(' '))&&!/\b(video lesson|video lecture)\b/i.test(c.desc||'')}
function eligible(c){return c&&c.status==='external'&&c.learningCost==='free'&&['verified','policy-reviewed'].includes(c.verification)&&c.school!=='youth'&&formats[c.resourceType]&&safeUrl(c.url)&&typeof c.title==='string'}
function rank(c,q,opts){if(!eligible(c))return null;const title=normalize(c.title),desc=normalize(c.desc);const direct=q.original.filter(t=>has(title,t)),body=q.original.filter(t=>has(desc,t)),related=q.related.filter(t=>has(title,t)||has(desc,t));if(!direct.length&&!body.length&&!related.length)return null;
const audio=isAudio(c);if(opts.format==='audio'&&!audio)return null;if(opts.format==='structured'&&!['course','path','module'].includes(c.resourceType))return null;if(opts.format==='lessons'&&c.resourceType!=='lesson')return null;
const recognized=q.recognized||[];if(recognized.some(i=>i.exclude?.test(c.title)))return null;
const hits=recognized.map(i=>({title:i.anchors.filter(a=>has(title,a)),body:i.anchors.filter(a=>has(desc,a))}));
if(recognized.length&&!hits.some(h=>h.title.length||h.body.length))return null;
if(!recognized.length&&q.original.length>1&&!direct.length&&!related.length)return null;
const anchorScore=hits.reduce((sum,h)=>sum+Math.min(3,h.title.length)*8+Math.min(2,h.body.length)*2,0);
let score=direct.length*6+body.length*1.5+related.length*2+anchorScore+(c.verification==='verified'?1:0)+(c.resourceType==='course'||c.resourceType==='path'?4:0);
if(opts.level==='beginner'&&/\b(introduction|introductory|beginner|foundation|fundamentals|basic)\b/i.test(c.title))score+=4;
if(opts.level==='advanced'&&/\b(advanced|intermediate|applied)\b/i.test(c.title))score+=3;
return {...c,audio,score,matched:[...new Set([...direct,...body,...related,...hits.flatMap(h=>[...h.title,...h.body])])].slice(0,8)}
}
function collect(lists,item){const k=item.school||'other';const list=lists[k]||(lists[k]=[]);list.push(item);list.sort((a,b)=>b.score-a.score||String(a.title).localeCompare(b.title));if(list.length>24)list.pop()}
function select(lists,limit){const chosen=[],seen=new Set,providerCounts=Object.create(null),parentCounts=Object.create(null);const add=(r,cap=true)=>{const k=r.url,p=r.resourceType==='lesson'?r.url.split('/lesson/')[0]:null;if(seen.has(k)||chosen.length>=limit||(cap&&p&&(parentCounts[p]||0)>=2))return;seen.add(k);chosen.push(r);providerCounts[r.provider]=(providerCounts[r.provider]||0)+1;if(p)parentCounts[p]=(parentCounts[p]||0)+1};const groups=Object.values(lists).filter(l=>l.length).sort((a,b)=>b[0].score-a[0].score);
if(!groups.length)return chosen;const threshold=Math.max(2,groups[0][0].score*.50);const strong=groups.filter(g=>g[0].score>=threshold);for(const g of strong.slice(0,Math.min(4,limit)))add(g[0]);const pool=strong.flat().filter(r=>r.score>=threshold).sort((a,b)=>b.score-a.score);for(const r of pool)if((providerCounts[r.provider]||0)<Math.ceil(limit/2))add(r);for(const r of pool)add(r);for(const r of pool)add(r,false);return chosen.sort((a,b)=>{const stage=x=> ['course','path','module'].includes(x.resourceType)?(/\b(introduction|introductory|foundation|fundamentals|beginner|basic)\b/i.test(x.title)?0:1):2;return stage(a)-stage(b)||b.score-a.score})}
const api={terms,safeUrl,decode,isAudio,eligible,rank,collect,select,formats};if(typeof module==='object'&&module.exports)module.exports=api;else root.Fusion=api;
})(typeof self==='object'?self:globalThis);
