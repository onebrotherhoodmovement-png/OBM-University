/* OBM INFINITY V1.2.2 · Integration registry for the MindFusion-powered GENESIS V3.0 review package. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const Bridge=typeof module==='object'&&module.exports?require('./kf-genesis-bridge.js'):root.OBMPlanBridge;
function handoff(plan,storage){
 try{if(!plan||!storage)throw Error('A completed KnowledgeFusion plan and same-tab browser storage are required.');
 const sent=Bridge.write(storage,plan);return {ok:true,status:'available',goal:sent.goal,schema:sent.schema};}
 catch(e){return {ok:false,status:'available',message:e.message};}
}
const modules={
 mindfusion:{id:'mindfusion',name:'OBM MindFusion',status:'available',summary:'Local reasoning inside GENESIS, with optional owner-configured Extreme Intelligence. Combines disciplines and observations into unverified research.',run:handoff},
 genesis:{id:'genesis',name:'OBM GENESIS',status:'available',summary:'Import a learning plan into GENESIS V3.0. Five invention engines, optional AI refinement, and a local discovery archive. Proposals require evidence review.',run:handoff}
};
// Versioned export so a future module can consume today’s plans without changing them.
const PLAN_SCHEMA='kf-plan-v1';
function exportPlan({goal,mode,level,format,limit,fast,plan,roadmap,discovery,catalogRevision,generatedAt}){
 return {schema:PLAN_SCHEMA,generator:'OBM INFINITY KnowledgeFusion V1.2.2',generatedAt:generatedAt||new Date().toISOString(),goal,
  settings:{mode:mode||null,level:level||null,format:format||null,roadmapSize:limit==null?null:limit,fastMode:!!fast},
  catalogRevision:catalogRevision||null,
  disciplines:plan.disciplines.map(d=>({id:d.id,name:d.name,role:d.role,reason:d.reason})),
  constraints:plan.constraints.map(c=>c.id),
  roadmap:roadmap?roadmap.stages.map(s=>({stage:s.id,items:s.items.map(i=>({title:i.title,provider:i.provider,url:i.url,time:i.time,why:i.explanation,
   cost:i.cost?{learning:i.cost.learning,certificate:i.cost.label,certificateCost:i.cost.credentialCost,providerWording:i.cost.credentialText,verification:i.cost.verificationLabel}:null}))})):[],
  discovery:discovery?{problem:discovery.problem,questions:discovery.questions,ideas:discovery.solutions.map(s=>({idea:s.idea,tier:s.tier})),evidenceNeeded:discovery.evidenceGaps.map(e=>e.needed)}:null,
  notice:'Educational plan. Not validated by OBM. Verify before acting.'};
}
function list(){return Object.values(modules).map(({run,...m})=>m)}
function get(id){return modules[id]||null}
const api={PLAN_SCHEMA,exportPlan,list,get,modules};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.registry=api;
})(typeof self==='object'?self:globalThis);
