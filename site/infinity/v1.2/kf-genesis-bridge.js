/* Versioned, bounded, local-only KnowledgeFusion transfer. Shared by both apps. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OBMPlanBridge=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const SCHEMA='kf-plan-v1',KEY='obm-kf-genesis-bridge-v1',MAX_BYTES=500000;
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v,n=300)=>typeof v==='string'?v.trim().slice(0,n):'';
const array=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
function url(v){try{if(typeof v!=='string'||v.length>2048)return '';const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
const strings=(v,n,len)=>array(v,n).map(x=>text(x,len)).filter(Boolean);
function clean(p){
 if(!obj(p)||p.schema!==SCHEMA)throw Error('Choose an OBM INFINITY kf-plan-v1 JSON export.');
 const goal=text(p.goal,500);if(goal.length<8)throw Error('The imported goal must contain at least eight characters.');
 if(!Array.isArray(p.disciplines)||!Array.isArray(p.roadmap)||!Array.isArray(p.constraints))throw Error('Incomplete KnowledgeFusion plan.');
 const disciplines=array(p.disciplines,40).filter(obj).map(d=>({id:text(d.id,80),name:text(d.name,180),role:text(d.role,60),reason:text(d.reason,700)})).filter(d=>d.id&&d.name);
 const seen=new Set(),roadmap=[];
 for(const stage of array(p.roadmap,10)){
  if(!obj(stage)||!Array.isArray(stage.items))continue;
  const items=[];for(const r of array(stage.items,40)){
   if(!obj(r)||seen.size>=100)continue;
   const href=url(r.url),title=text(r.title,300);if(!href||!title||seen.has(href))continue;seen.add(href);
   const cost=obj(r.cost)?{learning:text(r.cost.learning,120),certificate:text(r.cost.certificate,160),certificateCost:text(r.cost.certificateCost,80),providerWording:text(r.cost.providerWording,350),verification:text(r.cost.verification,350)}:null;
   items.push({title,provider:text(r.provider,160),url:href,time:text(r.time,100),why:text(r.why,700),cost});
  }
  roadmap.push({stage:text(stage.stage,80),items});
 }
 const s=obj(p.settings)?p.settings:{};
 const d=obj(p.discovery)?p.discovery:null;
 const discovery=d?{problem:text(d.problem,500),questions:array(d.questions,25).map(q=>typeof q==='string'?text(q,500):obj(q)?text(q.question||q.text||q.prompt,500):'').filter(Boolean),ideas:array(d.ideas,25).filter(obj).map(i=>({idea:text(i.idea,650),tier:text(i.tier,100)})).filter(i=>i.idea),evidenceNeeded:strings(d.evidenceNeeded,30,600)}:null;
 return {schema:SCHEMA,generator:text(p.generator,150),generatedAt:text(p.generatedAt,60),goal,settings:{mode:text(s.mode,60),level:text(s.level,60),format:text(s.format,60),roadmapSize:Number.isInteger(s.roadmapSize)?Math.max(0,Math.min(100,s.roadmapSize)):null,fastMode:s.fastMode===true},catalogRevision:/^[a-f0-9]{64}$/i.test(p.catalogRevision||'')?p.catalogRevision.toLowerCase():null,disciplines,constraints:strings(p.constraints,40,100),roadmap,discovery,notice:'Imported educational plan; catalog metadata, suggested connections and ideas are not independent evidence.'};
}
function parse(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES)throw Error('Plan file exceeds 500 KB or is unreadable.');
 let p;try{p=JSON.parse(raw)}catch{throw Error('Invalid JSON. Export a plan from KnowledgeFusion and try again.')}return clean(p);
}
function write(storage,plan){
 const normalized=clean(plan),raw=JSON.stringify(normalized);
 if(new TextEncoder().encode(raw).length>MAX_BYTES)throw Error('Plan is too large to transfer.');
 storage.setItem(KEY,raw);return normalized;
}
function take(storage){
 const raw=storage.getItem(KEY);if(raw===null)return null;
 storage.removeItem(KEY);return parse(raw);
}
return {SCHEMA,KEY,MAX_BYTES,clean,parse,write,take,url};
});
