/* MindFusion Extreme v1: bounded pipeline schema, context sharing and client. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExtremeFusion=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION='extreme-v1', LIMIT=180000;
const ENGINES=[
 ['DeepFusion','Connect distant disciplines through a proposed mechanism.','explore'],
 ['Infinite Inquiry','Ask the questions that would change the design.','explore'],
 ['Assumption Breaker','Challenge a limiting assumption with a testable alternative.','explore'],
 ['Reverse Intelligence','Reason backward from the intended outcome.','explore'],
 ['Collective Reasoning','Compare different intellectual perspectives and objections.','critique'],
 ['Unknown Discovery','Map blind spots and evidence gaps, not imaginary facts.','critique'],
 ['Reality Engine','Check scientific constraints, hazards and measurable comparisons.','critique'],
 ['Recursive Intelligence','Revise or reject proposals using the previous review.','synthesize']
];
const PHASES={research:'Evidence search',explore:'Divergent concepts · 4 engines',critique:'Adversarial review · 3 engines',synthesize:'Reconstruction · Recursive Intelligence'};
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v,n=1000)=>typeof v==='string'?v.trim().slice(0,n):'';
const arr=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
const list=(v,n,len=500)=>arr(v,n).map(x=>text(x,len)).filter(Boolean);
function req(v,n,label){const s=text(v,n);if(!s)throw Error('Incomplete Extreme response: '+label+'.');return s}
function requiredList(v,n,len,label,min=1){const a=list(v,n,len);if(a.length<min)throw Error('Incomplete Extreme response: '+label+'.');return a}
function url(s){try{const u=new URL(s);return typeof s==='string'&&s.length<=2048&&['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
function context(input){
 if(!obj(input))throw Error('Invalid challenge context.');
 const challenge=text(input.challenge,500);if(challenge.length<8)throw Error('Describe the challenge in at least eight characters.');
 const share=input.shareContext===true;const plan=share&&obj(input.plan)?input.plan:null;
 const context={challenge,domain:text(input.domain,80)||'auto',constraint:text(input.constraint,100)||'Low cost',shareContext:share,web:input.web===true};
 // The default shares only the three form fields. More is opt-in and bounded.
 if(share){
  context.assumption=text(input.assumption,450);context.notes=text(input.notes,1200);context.criteria=text(input.criteria,450);
  context.plan=plan?{goal:text(plan.goal,500),disciplines:arr(plan.disciplines,12).filter(obj).map(d=>({name:text(d.name,140),reason:text(d.reason,220)})).filter(d=>d.name),constraints:list(plan.constraints,20,100),
   resources:arr(plan.resources||arr(plan.roadmap,10).flatMap(s=>arr(s?.items,25)),12).filter(obj).map(r=>({title:text(r.title,180),provider:text(r.provider,120)})).filter(r=>r.title),
   questions:list(plan.questions||plan.discovery?.questions,8,240),revision:text(plan.revision||plan.catalogRevision,64)}:null;
 }
 return context;
}
function cleanEvidence(raw){
 if(!obj(raw))return null;
 const summary=typeof raw.summary==='string'?raw.summary.slice(0,8000):'';
 const sources=[];const seen=new Set();
 for(const s of arr(raw.sources,12)){
  if(!obj(s))continue;const link=url(s.url);if(!link||seen.has(link))continue;seen.add(link);
  sources.push({id:'S'+(sources.length+1),url:link,title:text(s.title,220)||link,positions:arr(s.positions,20).filter(n=>Number.isInteger(n)&&n>=0&&n<=summary.length)});
 }
 if(!summary.trim()||!sources.length)return null;
 return {summary,sources,notice:'Provider-retrieved references; check original sources, relevance and evidence quality. Not independent validation.'};
}
function exploration(raw){
 if(!obj(raw))throw Error('Incomplete Extreme exploration.');
 const candidates=arr(raw.candidates,8).filter(obj).map((c,i)=>({id:'C'+(i+1),title:req(c.title,130,'concept title'),mechanism:req(c.mechanism,650,'mechanism'),disciplines:requiredList(c.disciplines,5,100,'disciplines',2),assumption:req(c.assumption,280,'assumption'),test:req(c.test,350,'testable comparison'),tradeoff:req(c.tradeoff,250,'tradeoff')}));
 if(candidates.length<6||new Set(candidates.map(c=>c.title.toLowerCase())).size!==candidates.length)throw Error('Extreme exploration must contain at least six distinct concepts.');
 return {candidates,assumptions:requiredList(raw.assumptions,8,300,'challenged assumptions',2),questions:requiredList(raw.questions,10,300,'research questions',3),unknowns:requiredList(raw.unknowns,8,300,'unknowns',2)};
}
function critique(raw,explore,evidence=null){
 if(!obj(raw))throw Error('Incomplete adversarial review.');
 const ids=explore.candidates.map(c=>c.id),seen=new Set(),reviews=[];
 for(const r of arr(raw.reviews,8)){
  if(!obj(r)||!ids.includes(r.id)||seen.has(r.id)||!['retain','revise','reject'].includes(r.verdict))throw Error('Invalid or duplicate candidate review.');
  seen.add(r.id);reviews.push({id:r.id,verdict:r.verdict,critique:req(r.critique,500,'critique'),missingEvidence:req(r.missingEvidence,350,'missing evidence'),saferAlternative:req(r.saferAlternative,350,'safe alternative')});
 }
 if(seen.size!==ids.length)throw Error('Every proposed concept must receive a distinct review.');
 const sourceIds=(evidence?.sources||[]).map(s=>s.id);
 return {reviews,comparison:req(raw.comparison,600,'comparative judgment'),blindSpots:requiredList(raw.blindSpots,8,350,'blind spots',2),disagreements:requiredList(raw.disagreements,6,350,'disagreements'),sourceChecks:arr(raw.sourceChecks,12).filter(s=>obj(s)&&sourceIds.includes(s.id)).map(s=>({id:s.id,note:text(s.note,350)})).filter(s=>s.note)};
}
function synthesis(raw,review){
 if(!obj(raw))throw Error('Incomplete synthesis.');
 const allowed=review.reviews.filter(r=>r.verdict!=='reject').map(r=>r.id),selected=arr(raw.chosenIds,3);
 if(!Array.isArray(raw.chosenIds)||selected.some(id=>!allowed.includes(id))||new Set(selected).size!==selected.length||raw.chosenIds.length>3)throw Error('Synthesis selected a rejected or unknown concept.');
 if(!selected.length&&!['stop','pivot'].includes(raw.decision))throw Error('Synthesis must select an eligible concept or explicitly stop/pivot.');
 if(selected.length&&raw.decision!=='prototype')throw Error('Selected concepts require a prototype decision.');
 const e=raw.experiment||{};
 const stages=arr(raw.stages,6);
 if(stages.length!==5||stages.some(s=>!obj(s)||!text(s.body,1600)))throw Error('Synthesis requires all five Genesis stages.');
 return {title:req(raw.title,180,'title'),chosenIds:selected,decision:raw.decision,proposal:req(raw.proposal,1200,'proposal'),mechanism:req(raw.mechanism,900,'mechanism'),noveltyCaveat:req(raw.noveltyCaveat,450,'novelty caveat'),revisionLog:requiredList(raw.revisionLog,8,380,'revision log',2),predictions:requiredList(raw.predictions,6,350,'testable predictions',2),experiment:{baseline:req(e.baseline,500,'baseline'),variables:req(e.variables,500,'variables'),control:req(e.control,500,'controls'),outcome:req(e.outcome,500,'success criteria'),stopConditions:req(e.stopConditions,500,'stop conditions'),limits:req(e.limits,500,'limitations')},nextSteps:requiredList(raw.nextSteps,7,400,'next steps',2),risks:req(raw.risks,800,'safety review'),stages:stages.map(s=>({body:text(s.body,1600)}))};
}
function report(raw){
 if(!obj(raw)||raw.schema!==VERSION)throw Error('Unknown Extreme report schema.');
 const evidence=cleanEvidence(raw.evidence);if((raw.webRequested===true)!==Boolean(evidence))throw Error('Research report evidence does not match requested search.');
 const explore=exploration(raw.explore),review=critique(raw.review,explore,evidence),final=synthesis(raw.final,review);
 return {schema:VERSION,model:text(raw.model,120)||'Configured AI model',researchModel:text(raw.researchModel,120),created:text(raw.created,60),webRequested:raw.webRequested===true,sharedContext:raw.sharedContext===true,imported:raw.imported===true,evidence,explore,review,final,notice:'AI-generated speculation; no independent scientific validation, patent search, experiment or assurance of safety.'};
}
async function run({input,token,send,onProgress=()=>{},signal}){
 const ctx=context(input);
 if(!text(token,1000))throw Error('Apply your server access code in Settings first.');
 const phases=[...(ctx.web?['research']:[]),'explore','critique','synthesize'];let session=null;
 function check(){if(signal?.aborted)throw Error('Research cancelled.')}
 for(let i=0;i<phases.length;i++){
  check();const phase=phases[i];onProgress({phase,index:i+1,total:phases.length,completed:phases.slice(0,i)});
  const result=await send(i===0?{action:'start',context:ctx}:{action:'next',session},token,signal);
  check();
  if(!result||result.phase!==phase)throw Error('Unexpected research phase; no completed discovery was saved.');
  if(i===phases.length-1){const r=report(result.report);if(ctx.web&&!r.evidence)throw Error('Requested cited research did not complete.');if(r.webRequested!==ctx.web||r.sharedContext!==ctx.shareContext)throw Error('Unexpected research settings.');return r}
  if(typeof result.session!=='string'||result.session.length>LIMIT)throw Error('Incomplete research session.');
  session=result.session;
 }
 throw Error('Research did not complete.');
}
return {VERSION,LIMIT,ENGINES,PHASES,context,url,cleanEvidence,exploration,critique,synthesis,report,run};
});
