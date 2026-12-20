/* OBM INFINITY V1.2 · Intelligent Roadmap Engine.
   Orders catalog results into five stages and explains every placement.
   Stage placement uses only visible evidence (title cues, resource type, the catalog's own descriptions). It is guidance, not a credential.
   Time is only ever taken from what the catalog states; nothing is estimated. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const Cred=typeof require==='function'?require('./kf-credentials.js'):KF.credentials;
const STAGES=[
 {id:'foundations',name:'Foundations',blurb:'Core ideas and vocabulary. Start here if the field is new to you.'},
 {id:'intermediate',name:'Intermediate knowledge',blurb:'Builds on the basics with methods and deeper concepts.'},
 {id:'advanced',name:'Advanced understanding',blurb:'Rigorous, specialized or research-level material.'},
 {id:'application',name:'Practical application',blurb:'Projects, labs, hands-on skills and real-world practice.'},
 {id:'interdisciplinary',name:'Interdisciplinary exploration',blurb:'Where several fields meet, so ideas connect.'}
];
const CUES={
 foundations:/\b(introduction|introductory|intro|beginner|beginners|fundamentals?|basics?|basic|foundations?|getting started|primer|essentials|101|principles of|overview|first course|for dummies)\b/i,
 advanced:/\b(advanced|graduate|research|seminar|theory of|topics in|special topics|mastery|expert|professional certificate|II\b|III\b|IV\b|\b[2-9]\d\d\b)/i,
 intermediate:/\b(intermediate|applied|methods|techniques|analysis|design of|engineering|systems|modeling|modelling|continued|part (2|two|ii))\b/i,
 application:/\b(project|projects|lab|labs|workshop|hands-on|hands on|practical|practice|build|building|capstone|case study|case studies|how to|apprentice|portfolio|exercise|exercises|bootcamp|studio|repair|installation|troubleshooting)\b/i
};
// Lessons are single units (practice-sized); named courses carry more weight as anchors.
function hoursOf(rec){
 const t=String(rec.time||'').toLowerCase();
 const m=t.match(/(\d+(?:\.\d+)?)\s*(?:-|to|–)\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?|weeks?|minutes?|mins?)/)||t.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|weeks?|minutes?|mins?)/);
 if(!m)return null;
 const range=m.length===4,a=parseFloat(m[1]),b=range?parseFloat(m[2]):a,unit=m[range?3:2];
 const n=(a+b)/2;
 if(/^week/.test(unit))return null;      // weekly pacing is not a total; leave it uncounted rather than guess hours per week
 if(/^min/.test(unit))return n/60;
 return n;
}
function levelCue(rec){
 const title=String(rec.title||'');
 if(CUES.foundations.test(title))return 'foundations';
 if(CUES.advanced.test(title)&&!/\b(advanced placement)\b/i.test(title))return 'advanced';
 if(CUES.application.test(title))return 'application';
 if(CUES.intermediate.test(title))return 'intermediate';
 return null;
}
function assignStage(rec,ctx){
 const cue=levelCue(rec),multi=(rec.coverage||[]).length;
 // Strong cross-field items go to the interdisciplinary stage unless the title clearly marks a level.
 if(multi>=3&&!/\b(introduction|introductory|beginner)\b/i.test(rec.title||''))return {stage:'interdisciplinary',why:`Touches ${multi} of the fields in your plan (${(rec.coverage||[]).map(i=>ctx.facetLabels[i]).filter(Boolean).slice(0,3).join(', ')}), so it helps connect them.`};
 if(cue==='foundations')return {stage:'foundations',why:'Title signals an introduction or fundamentals.'};
 if(cue==='advanced')return {stage:'advanced',why:'Title signals advanced or specialized study.'};
 if(cue==='application')return {stage:'application',why:'Title signals hands-on practice or a project.'};
 if(cue==='intermediate')return {stage:'intermediate',why:'Title signals applied or intermediate methods.'};
 if(multi===2)return {stage:'interdisciplinary',why:`Touches two fields in your plan (${(rec.coverage||[]).map(i=>ctx.facetLabels[i]).join(' and ')}).`};
 if(rec.resourceType==='lesson')return {stage:'application',why:'A single lesson, useful as practice once the ideas are familiar.'};
 if(ctx.level==='beginner')return {stage:'foundations',why:'No level is stated in the title; placed first because you chose a beginner start.'};
 if(ctx.level==='advanced')return {stage:'intermediate',why:'No level is stated in the title; placed in the middle for an advanced learner.'};
 return {stage:'foundations',why:'No level is stated in the title; placed early as a safe starting point. Check the description.'};
}
function explain(rec,ctx){
 const bits=[];
 if(rec.matched&&rec.matched.length)bits.push('matches '+rec.matched.slice(0,4).map(m=>'“'+m+'”').join(', '));
 const fields=(rec.coverage||[]).map(i=>ctx.facetLabels[i]).filter(Boolean);
 if(fields.length)bits.push('covers '+fields.slice(0,3).join(', '));
 if(rec.verification==='verified')bits.push('its free access was verified by OBM');
 else if(rec.verification)bits.push('its access policy was reviewed (not each page)');
 if(rec.audio)bits.push('catalog data identifies audio delivery');
 return 'Recommended because it '+(bits.join('; ')||'matches your goal')+'.';
}
function prereqFor(stage,rec,ctx,prevStageNames){
 if(stage==='foundations')return 'No prerequisite stated.';
 const names=(rec.coverage||[]).map(i=>ctx.facetLabels[i]).filter(Boolean);
 const need=ctx.prereqByFacet?[...new Set(names.flatMap(n=>ctx.prereqByFacet[n]||[]))]:[];
 const head=stage==='intermediate'?'Helpful first: the Foundations items above.':stage==='advanced'?'Helpful first: Foundations and Intermediate items.':stage==='application'?'Best after you know the basics of the field.':'Best after the earlier stages for each field you want to connect.';
 return head+(need.length?' Usual background: '+need.slice(0,3).join(', ')+' (general guidance, not verified for this item).':'');
}
// plan: DeepFusion output; records: ranked catalog records; facets order must match plan.q.facets
function build(plan,records,opts={}){
 const facetLabels=plan.q.facets.map(f=>f.label);
 const prereqByFacet={};
 for(const d of plan.disciplines)prereqByFacet[d.name]=(d.prereqs||[]).map(p=>p.name||p).filter(Boolean);
 const ctx={facetLabels,level:opts.level||'any',prereqByFacet};
 const stages=STAGES.map(s=>({...s,items:[],hours:0,counted:0}));
 const byId=Object.fromEntries(stages.map(s=>[s.id,s]));
 const seen=new Set();
 for(const rec of records){
  const k=(rec.url||rec.title)+'';if(seen.has(k))continue;seen.add(k);
  const {stage,why}=assignStage(rec,ctx);
  const hours=hoursOf(rec);
  byId[stage].items.push({title:rec.title,provider:rec.provider,url:rec.url,school:rec.school,type:rec.resourceType,time:rec.time||null,hours,
   stageWhy:why,explanation:explain(rec,ctx),prerequisite:prereqFor(stage,rec,ctx),fields:(rec.coverage||[]).map(i=>facetLabels[i]).filter(Boolean),
   audio:rec.audio?{kind:rec.media&&rec.media.kind||'audio',reason:rec.media&&rec.media.reason||''}:(rec.media&&rec.media.kind==='mixed'?{kind:'mixed',reason:rec.media.reason}:null),
   verification:rec.verification||'',cost:Cred.describe(rec),score:rec.score,
   transcriptUrl:rec.transcriptUrl||null,source:rec.source||rec.url||null});
  if(hours!=null){byId[stage].hours+=hours;byId[stage].counted++}
 }
 for(const s of stages){
  s.items.sort((a,b)=>b.score-a.score||String(a.title).localeCompare(b.title));
  s.hours=Math.round(s.hours*10)/10;
  s.timeNote=s.items.length?(s.counted?`${s.hours} hours stated for ${s.counted} of ${s.items.length} items; the rest list no hours.`:'No hours are stated for these items.'):'';
 }
 const total=stages.reduce((n,s)=>n+s.hours,0),counted=stages.reduce((n,s)=>n+s.counted,0),items=stages.reduce((n,s)=>n+s.items.length,0);
 return {stages,summary:{items,counted,totalHours:Math.round(total*10)/10,note:counted?`${Math.round(total*10)/10} hours are stated for ${counted} of ${items} items. Treat this as a floor, not a schedule.`:'The catalog lists no hours for these items.'}};
}
const api={STAGES,hoursOf,assignStage,build,levelCue};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.roadmap=api;
})(typeof self==='object'?self:globalThis);
