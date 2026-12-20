/* OBM INFINITY V1.2 · DeepFusion Engine.
   Turns a learning goal into a transparent "discipline plan": which fields the goal touches, which complementary fields it
   depends on, how they connect, what constraints were detected, and which foundations may be missing.
   It builds a query that the existing V1.1 ranking engine can run, so eligibility, audio evidence and free-access rules are unchanged.
   Deterministic lookups over kf-taxonomy.js. No AI model, no network, no paid API. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const Tax=typeof require==='function'?require('./kf-taxonomy.js'):KF.taxonomy;
const Fusion=typeof require==='function'?require('../engine.js'):root.Fusion;
const MAX_PRIMARY=5,MAX_COMPLEMENT=7,MAX_FACETS=9;
const FILLER=new Set('without about using into over under than that this these those will would should could their there which what when where who whom why also just more most other some such only very clean'.split(' '));
const tokens=s=>String(s||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
// Very light plural folding so "filters" matches "filter". Applied to both sides.
const stem=t=>t.length>4&&t.endsWith('ies')?t.slice(0,-3)+'y':t.length>3&&t.endsWith('s')&&!t.endsWith('ss')&&!t.endsWith('us')?t.slice(0,-1):t;
const stems=s=>tokens(s).map(stem);
const phraseIndex=new Map();            // trigger text -> stemmed token array (memoized)
const phrase=t=>{let p=phraseIndex.get(t);if(!p){p=stems(t);phraseIndex.set(t,p)}return p};
function hasPhrase(tokenList,p){if(!p.length)return false;for(let i=0;i<=tokenList.length-p.length;i++){let ok=true;for(let j=0;j<p.length;j++)if(tokenList[i+j]!==p[j]){ok=false;break}if(ok)return true}return false}
function triggerScore(tokenList,d){
 let score=0;const matched=[];
 for(const t of d.strong){const p=phrase(t);if(hasPhrase(tokenList,p)){score+=p.length>1?2:1;matched.push(t)}}
 for(const t of d.soft){const p=phrase(t);if(hasPhrase(tokenList,p)){score+=p.length>1?1:.5;matched.push(t)}}
 return {score:Math.min(score,4),matched};
}
const nameOf=id=>Tax.byId[id].name;

function detectConstraints(goal){
 const found=[];let active=goal;
 for(const c of Tax.constraints){if(c.re.test(goal)){found.push({id:c.id,note:c.note,boost:c.boost});if(c.strip)active=active.replace(new RegExp(c.re.source,c.re.flags.replace('g','')+'g'),' ')}}
 return {found,active};
}
// A learner of field P needs P's foundations and contributing fields more than fields that merely build on P.
// Broad foundations (mathematics, statistics, computing) link outward to many application fields; those links count for less.
function dirWeight(n,primary){const k=n.edge.kind,broad=primary&&(primary.foundational||primary.id==='cs');
 if(k==='F')return n.dir==='in'?1:.35;
 if(k==='A')return n.dir==='in'?1:(broad?.3:.7);
 return n.dir==='out'&&broad?.4:1}
function relationBetween(a,b){ // strongest edge connecting two disciplines, either direction
 let best=null;for(const n of Tax.adjacency[a]||[])if(n.id===b){const w=Tax.kinds[n.edge.kind].w;if(!best||w>best.w)best={w,edge:n.edge}}return best;
}
function analyze(goal,opts={}){
 goal=String(goal||'').trim();
 const {found:constraints,active}=detectConstraints(goal);
 const tokenList=stems(active);
 const base=Fusion.terms(active); // V1.1 tokenizer / stop words, so direct-match scoring behaves as it did
 const direct=[];
 for(const d of Tax.disciplines){
  if(d.neg&&d.neg.test(goal))continue;
  if(d.id==='earth'&&!/\b(solar system|astronomy|planets?|space|geology|weather|climate|ocean|earth science|meteorology)\b/i.test(goal)&&triggerScore(tokenList,d).score<1)continue;
  const r=triggerScore(tokenList,d);if(r.score>0)direct.push({id:d.id,score:r.score,matched:r.matched});
 }
 direct.sort((a,b)=>b.score-a.score||Tax.disciplines.findIndex(d=>d.id===a.id)-Tax.disciplines.findIndex(d=>d.id===b.id));
 const primaries=direct.filter(x=>x.score>=1).slice(0,MAX_PRIMARY);
 const primaryIds=new Set(primaries.map(p=>p.id));
 // Activation spreads one step along taxonomy edges, plus softer direct matches and constraint boosts.
 const contrib=Object.create(null),why=Object.create(null);
 const bump=(id,v,reason)=>{(contrib[id]=contrib[id]||[]).push(v);if(reason)(why[id]=why[id]||[]).push({v,reason})};
 for(const p of primaries)for(const n of Tax.adjacency[p.id]){if(primaryIds.has(n.id))continue;
  const k=Tax.kinds[n.edge.kind],w=k.w*dirWeight(n,Tax.byId[p.id]);bump(n.id,p.score*w*.5+w*.5,{from:p.id,edge:n.edge,dir:n.dir})}
 for(const d of direct)if(!primaryIds.has(d.id))bump(d.id,d.score,{matchedWords:d.matched});
 const cBoost=Object.create(null);
 for(const c of constraints)for(const [id,v] of Object.entries(c.boost||{}))if(!primaryIds.has(id)){cBoost[id]=(cBoost[id]||0)+v;(why[id]=why[id]||[]).push({v,reason:{constraint:c.id}})}
 // Strongest single link counts in full; further links add only a third each, so a field linked to many others does not crowd out a better fit.
 const act=Object.create(null);
 for(const [id,vs] of Object.entries(contrib)){const m=Math.max(...vs);act[id]=m+.3*(vs.reduce((a,b)=>a+b,0)-m)}
 // A stated constraint (for example "without electricity") shifts the plan decisively, so its boost counts in full.
 for(const [id,v] of Object.entries(cBoost))act[id]=(act[id]||0)+v;
 let complementary=Object.entries(act).filter(([id,v])=>v>=.5).map(([id,v])=>({id,score:v})).sort((a,b)=>b.score-a.score||Tax.disciplines.findIndex(d=>d.id===a.id)-Tax.disciplines.findIndex(d=>d.id===b.id)).slice(0,MAX_COMPLEMENT);
 // Disciplines that can injure people bring Safety and Risk into the plan automatically.
 const included0=[...primaries.map(p=>p.id),...complementary.map(c=>c.id)];
 const hazardous=included0.filter(id=>Tax.hazardIds.includes(id));
 if(hazardous.length&&!included0.includes('safety')&&primaries.length)complementary.push({id:'safety',score:.5,auto:hazardous});
 const disciplines=[];
 const reasonText=(id)=>{
  const items=(why[id]||[]).slice().sort((a,b)=>b.v-a.v);const lead=items[0]&&items[0].reason;
  if(id==='safety'&&complementary.find(c=>c.id==='safety')?.auto)return 'Because '+complementary.find(c=>c.id==='safety').auto.map(nameOf).join(', ')+' can involve hazards, safe practice belongs in the plan.';
  if(!lead)return '';
  if(lead.edge){const other=nameOf(lead.from);return lead.edge.why+' ('+other+(lead.dir==='out'?' → ':' ← ')+nameOf(id)+', '+Tax.kinds[lead.edge.kind].label.toLowerCase()+')'}
  if(lead.matchedWords)return 'Your goal mentions: '+lead.matchedWords.slice(0,4).join(', ')+'.';
  if(lead.constraint){const c=constraints.find(x=>x.id===lead.constraint);return c?c.note:''}
  return '';
 };
 for(const p of primaries){const d=Tax.byId[p.id];disciplines.push({id:d.id,name:d.name,school:d.school,role:'primary',score:p.score,matched:p.matched,reason:'Your goal mentions: '+p.matched.slice(0,4).join(', ')+'.',concepts:d.concepts,prereqs:d.prereqs,foundational:d.foundational})}
 for(const c of complementary){const d=Tax.byId[c.id];disciplines.push({id:d.id,name:d.name,school:d.school,role:'complementary',score:c.score,matched:[],reason:reasonText(c.id),concepts:d.concepts,prereqs:d.prereqs,foundational:d.foundational})}
 const ids=new Set(disciplines.map(d=>d.id));
 // Bridges: every taxonomy relationship that connects two fields already in the plan.
 const bridges=Tax.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).map(e=>({from:e.from,to:e.to,kind:e.kind,why:e.why,label:Tax.kinds[e.kind].label})).sort((a,b)=>Tax.kinds[b.kind].w-Tax.kinds[a.kind].w);
 // Knowledge gaps: prerequisite fields the plan relies on but does not yet include.
 const gaps=[];const seenGap=new Set();
 for(const d of disciplines){for(const pre of d.prereqs){if(ids.has(pre)||seenGap.has(pre))continue;seenGap.add(pre);gaps.push({id:pre,name:nameOf(pre),neededFor:disciplines.filter(x=>x.prereqs.includes(pre)).map(x=>x.name),why:nameOf(pre)+' is a usual foundation for '+disciplines.filter(x=>x.prereqs.includes(pre)).map(x=>x.name).slice(0,3).join(', ')+'.'})}}
 // Words in the goal that no discipline explained still get searched as plain keywords (unfamiliar topics).
 const covered=new Set();for(const d of disciplines){const src=Tax.byId[d.id];for(const m of [...src.strong,...src.soft])for(const t of phrase(m))covered.add(t)}
 const leftover=[...new Set(base.original.filter(w=>!covered.has(stem(w))&&w.length>2&&!FILLER.has(w)))].slice(0,6);
 // ---- Build the query for the V1.1 ranking engine ----
 const facetSource=disciplines.slice(0,MAX_FACETS-(leftover.length?1:0));
 const facets=facetSource.map(d=>({id:d.id,label:d.name,anchors:Tax.byId[d.id].anchors}));
 if(leftover.length)facets.push({id:'lexical',label:leftover.join(' '),anchors:leftover});
 let q;let mode='deepfusion';
 if(!disciplines.length){q=base;mode='lexical'}
 else{
  const excludes=facetSource.map(d=>Tax.byId[d.id].exclude).filter(Boolean).map(r=>r.source);
  const related=[...new Set(facets.flatMap(f=>f.anchors))].slice(0,90);
  q={original:base.original,related,recognized:excludes.length?[{anchors:[],exclude:new RegExp(excludes.join('|'),'i')}]:[],facets};
 }
 const summary=disciplines.length?{primary:disciplines.filter(d=>d.role==='primary').length,complementary:disciplines.filter(d=>d.role==='complementary').length}:{primary:0,complementary:0};
 return {version:'1.2',goal,mode,constraints:constraints.map(c=>({id:c.id,note:c.note})),disciplines,bridges,gaps,leftover,q,summary,
  explanation:mode==='lexical'?'No specific discipline was recognized, so INFINITY searched the catalog using the words in your goal.':
   'Disciplines come from matching your words against a hand-written knowledge map (kf-taxonomy.js). Complementary fields are the neighbors that map links to the primary ones. This is a transparent lookup, not a trained AI model.'};
}
// Frequency-weighted discipline match for any text, such as a transcript the learner supplies.
function scoreText(text){
 const tl=stems(text);const out=[];if(!tl.length)return out;
 const counts=new Map();for(const t of tl)counts.set(t,(counts.get(t)||0)+1);
 for(const d of Tax.disciplines){let s=0;const hits=[];
  for(const t of [...d.strong,...d.soft]){const p=phrase(t);if(!p.length)continue;let c=0;
   if(p.length===1)c=counts.get(p[0])||0;else{for(let i=0;i<=tl.length-p.length;i++){let ok=true;for(let j=0;j<p.length;j++)if(tl[i+j]!==p[j]){ok=false;break}if(ok)c++}}
   if(c){s+=(d.soft.includes(t)?.5:1)*(1+Math.log(c))*(p.length>1?1.5:1);hits.push(t)}}
  if(s>0)out.push({id:d.id,name:d.name,score:Math.round(s*100)/100,matched:hits.slice(0,6)});
 }
 return out.sort((a,b)=>b.score-a.score);
}
// A short phrase the user can add to their goal to dig deeper into one discipline.
function explorationGoal(goal,id){const d=Tax.byId[id];if(!d)return goal;const w=d.strong.find(x=>x.split(' ').length<=2)||d.strong[0];return (goal.replace(/[.?!\s]+$/,'')+' and '+w).slice(0,300)}
const api={analyze,scoreText,explorationGoal,relationBetween,stems,MAX_FACETS};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.deepfusion=api;
})(typeof self==='object'?self:globalThis);
