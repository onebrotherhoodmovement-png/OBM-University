/* OBM INFINITY V1.2 · Discovery Engine.
   Turns a problem or idea into a structured exploration: relevant disciplines, research questions, solution ideas,
   safe experiments, evidence gaps and feasibility notes. Every idea carries one of three honesty tiers
   (educational suggestion, speculative hypothesis, established reference to verify). OBM does not claim any idea works. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const Packs=typeof require==='function'?require('./kf-packs.js'):KF.packs;
const Tax=typeof require==='function'?require('./kf-taxonomy.js'):KF.taxonomy;
const stem=t=>t.length>4&&t.endsWith('ies')?t.slice(0,-3)+'y':t.length>3&&t.endsWith('s')&&!t.endsWith('ss')?t.slice(0,-1):t;
const toks=s=>(String(s||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).map(stem);
function pickPack(problem){
 const t=new Set(toks(problem));let best=null,bestScore=0;
 for(const p of Packs.PACKS){let s=0;for(const m of p.match){const mt=toks(m);if(mt.every(x=>t.has(x)))s+=mt.length}if(s>bestScore){best=p;bestScore=s}}
 return bestScore>=1?best:null;
}
const nameOf=id=>Tax.byId[id]?Tax.byId[id].name:id;
// Generic scaffold for problems with no curated pack: honest, process-focused, and clearly marked as such.
function generic(problem,plan){
 const names=plan.disciplines.filter(d=>d.id!=='safety').slice(0,6).map(d=>d.name);
 return {
  id:'generic',name:'General exploration',
  questions:[`What exactly is the problem, who is affected, and what does success look like for “${problem.trim().slice(0,90)}”?`,
   'What is already known? Which organizations, textbooks or studies describe this problem?',
   names.length?`What do ${names.slice(0,3).join(', ')} contribute, and where do they disagree?`:'Which fields have studied this problem?',
   'What is the smallest safe experiment that would teach you something?','What would convince a skeptical expert?'],
  solutions:[
   {t:'Review existing solutions and how they were tested',tier:Packs.TIERS.educational.id,note:'Start by learning what has already been tried and what is documented.',ref:'',needs:[]},
   {t:'Break the problem into parts and study each with the courses in your roadmap',tier:Packs.TIERS.educational.id,note:'Use the learning roadmap to build the background first.',ref:'',needs:[]},
   {t:'Combine ideas from two different fields into a candidate approach',tier:Packs.TIERS.hypothesis.id,note:'Speculative. Treat it as a question to investigate, not a finding.',ref:'',needs:[]}],
  experiments:[{t:'Write down your best guess and a simple observation or measurement that could prove it wrong; then try that on a small, safe scale.',safe:'Choose something with no risk to people, animals or property.',measure:'A number or observation you record the same way each time.'}],
  evidence:['A clear definition of success that others can check.','Repeated observations, not one result.','Review by someone qualified in the field.'],
  feasibility:['Time, cost and skills available to you.','Who else must agree or approve.','Legal and safety rules that apply.'],
  safety:['If the problem could harm people, involve qualified professionals before building or testing anything.'],
  disciplines:[]
 };
}
function explore(problem,plan){
 const pack=pickPack(problem)||generic(problem,plan);
 const curated=pack.id!=='generic';
 // Disciplines: those the plan found, then any the pack names that the plan missed (so the brief's water example lists all six).
 const have=new Map(plan.disciplines.map(d=>[d.id,d]));
 const extra=(pack.disciplines||[]).filter(id=>!have.has(id)&&Tax.byId[id]).map(id=>({id,name:nameOf(id),role:'suggested',reason:'Suggested by the curated guide for this kind of problem.',concepts:Tax.byId[id].concepts||[]}));
 const disciplines=[...plan.disciplines.filter(d=>d.id!=='safety'),...extra].map(d=>({id:d.id,name:d.name,role:d.role,reason:d.reason}));
 const solutions=(pack.solutions||[]).map(s=>({idea:s.t,tier:s.tier,note:s.note,reference:s.ref||'',fields:(s.needs||[]).map(nameOf)}));
 const order={reference:0,educational:1,hypothesis:2};
 solutions.sort((a,b)=>order[a.tier]-order[b.tier]);
 const safety=[...(pack.safety||[])];
 if(plan.constraints.some(c=>c.id==='safety-critical')&&!safety.length)safety.push('This topic can involve risk. Involve qualified professionals and follow local rules.');
 return {
  problem:problem.trim(),guide:{name:pack.name,curated},
  disciplines,
  questions:pack.questions,
  solutions,
  experiments:(pack.experiments||[]).map(e=>({activity:e.t,safety:e.safe,measure:e.measure})),
  evidenceGaps:(pack.evidence||[]).map(e=>({needed:e,status:'Not yet gathered. OBM has not tested any idea on this page.'})),
  feasibility:pack.feasibility||[],
  safety,
  constraints:plan.constraints,
  separation:{
   educational:solutions.filter(s=>s.tier==='educational').length,
   hypothesis:solutions.filter(s=>s.tier==='hypothesis').length,
   reference:solutions.filter(s=>s.tier==='reference').length,
   validated:0,
   statement:'No idea on this page has been independently validated by OBM. “Established reference” means widely documented by recognized bodies; verify it with the named kind of source.'
  },
  tiers:Packs.TIERS
 };
}
const api={explore,pickPack,generic};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.discovery=api;
})(typeof self==='object'?self:globalThis);
