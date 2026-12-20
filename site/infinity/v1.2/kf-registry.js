/* OBM INFINITY V1.2 · Extension registry.
   Reserved extension points for future systems. Both are PLANNED ONLY: no functionality exists, and they must not be presented as working.
   A module may only move to status "available" once it has a real implementation and passing tests. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const unavailable=name=>()=>({ok:false,status:'planned',message:name+' is planned and not yet built. Nothing here is functional.'});
const modules={
 mindfusion:{id:'mindfusion',name:'OBM MindFusion',status:'planned',summary:'Planned: combining learning, notes and reasoning across a learner’s own work. Not built.',run:unavailable('OBM MindFusion')},
 genesis:{id:'genesis',name:'OBM GENESIS',status:'planned',summary:'Planned: turning validated ideas into projects and products. Not built.',run:unavailable('OBM GENESIS')}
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
