/* MindFusion 1.0: transparent local reasoning and research planning, not an LLM or scientific validator. */
(function(root,factory){const api=typeof module==='object'&&module.exports?factory(require('./plan-bridge.js'),require('./engine.js')):factory(root.OBMPlanBridge,root.Genesis);if(typeof module==='object'&&module.exports)module.exports=api;else root.MindFusion=api})(typeof globalThis!=='undefined'?globalThis:this,function(Bridge,G){
'use strict';
const VERSION='mindfusion-v1';
const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const unique=a=>[...new Set(a.filter(Boolean))];
// Human-authored research lenses; each gives a distinct question and a testable design contribution.
const LENSES={
 physics:['Physical constraints','energy, forces and transfer limits','model the material or energy balance before assuming the mechanism works'],
 hydrology:['Water science','flow paths and water-quality risks','compare flow behavior using non-potable test water; qualified lab testing is essential'],
 chemistry:['Chemistry','material compatibility and contaminants','identify variables and required qualified analytical evidence; do not run unreviewed chemical experiments'],
 biology:['Biology','biological variability and contamination','identify biological confounders with qualified review; do not culture unknown organisms'],
 environment:['Environmental science','lifecycle and resource effects','compare resource use and waste against a baseline over a defined lifecycle'],
 materials:['Materials science','durability and material compatibility','compare non-load-bearing sample models and document limits'],
 mecheng:['Mechanical engineering','component behavior and maintenance','compare a non-energized model with an existing design'],
 energy:['Energy systems','energy demand and storage','compare simulated input, losses and output under fixed conditions'],
 electrical:['Electrical systems','power and control constraints','model the system in software; obtain qualified electrical review before any physical implementation'],
 programming:['Software','automation and information flow','test a small prototype with synthetic data and explicit failure cases'],
 computing:['Computing','processing and information flow','test a software prototype on synthetic data with reproducible inputs'],
 networking:['Connectivity','communication reliability and latency','simulate interruptions and measure recovery without collecting personal data'],
 education:['Education','retention, accessibility and feedback','compare a short lesson with an existing approach using voluntary adult testers'],
 agriculture:['Agriculture','resource use and seasonal variability','use synthetic or historical data to compare alternative allocation schedules'],
 accessibility:['Accessibility','inclusive interaction and task barriers','compare interface mockups through voluntary adult feedback and accessibility review'],
 community:['Community planning','fair access and stakeholder needs','simulate allocation using fictional data; review fairness with participants'],
 economics:['Economics','cost and tradeoffs','estimate cost under explicit assumptions and compare it with a baseline'],
 business:['Business','resource constraints and viability','compare cost and operational requirements with a baseline'],
 stats:['Statistics','measurement variability and uncertainty','predefine outcome measures, controls and uncertainty before interpreting results'],
 math:['Mathematics','relationships, scale and quantities','express assumptions as a bounded model and check sensitivity'],
 safety:['Safety and risk','failure modes and acceptable limits','identify hazards and qualified review requirements before any exposure or deployment'],
 ethics:['Ethics','privacy, fairness and unintended impacts','review harm and consent scenarios with fictional data'],
 civil:['Civil engineering','site, loads and infrastructure limits','use a non-load-bearing scale model and request qualified structural review'],
 trades:['Skilled trades','maintainability and locally available skills','document service tasks, materials and training in a mockup'],
 manufacturing:['Manufacturing','repeatability and assembly variability','compare assembly concepts using a small non-functional mockup'],
 ai:['AI and machine learning','data representativeness and model errors','evaluate on non-sensitive synthetic examples and document failure cases'],
 robotics:['Robotics and automation','feedback, control and failure modes','simulate motions and failure states; keep machinery unpowered until qualified review'],
 security:['Cybersecurity','privacy and trust boundaries','review a fictional threat model and test only an isolated authorized sandbox'],
 marketing:['Marketing','communication and adoption barriers','compare clear messages using voluntary feedback without unsupported promises'],
 finance:['Finance and economics','cost assumptions and affordability','compare scenarios using explicit hypothetical costs, not investment recommendations'],
 bitcoin:['Digital economics','verification, incentives and access','model hypothetical ledger and transaction scenarios without moving money'],
 management:['Management','coordination and accountability','compare role definitions and scheduling using a fictional process'],
 psychology:['Human behavior','motivation and differences across participants','use consent-based feedback and avoid drawing clinical conclusions'],
 peace:['Nonviolence and peacebuilding','trust, listening and conflict prevention','compare peaceful dialogue frameworks in fictional scenarios and document inclusion'],
 society:['Sociology and civics','community context and institutional access','compare fictional access scenarios and seek community input'],
 health:['Public health','exposure pathways and population-level risk','identify evidence needs and seek qualified public health review; no human testing'],
 nutrition:['Food science','storage conditions, contamination and resource loss','compare inventory scenarios using synthetic data; no consumption of experimental food'],
 communication:['Communication','comprehension and language access','compare information designs with voluntary adult feedback'],
 history:['History and culture','context, past approaches and interpretive assumptions','compare documented sources and identify missing perspectives'],
 systems:['Systems and research methods','boundaries, feedback and interactions','map system inputs, outputs and failure modes before testing one bounded change'],
 earth:['Earth and space science','environmental variation and scale','model scenarios with documented or synthetic observations and compare uncertainty']
};
const domainLenses={Energy:['energy','physics','stats','safety'],Water:['hydrology','physics','chemistry','biology','safety','stats'],Education:['education','accessibility','computing','stats'],Agriculture:['agriculture','environment','stats','safety'],Accessibility:['accessibility','education','computing','ethics'],Materials:['materials','mecheng','physics','safety'],Community:['community','economics','ethics','stats']};
const lensAliases={computer:'computing',cs:'computing',software:'programming',electeng:'electrical',electricalengineering:'electrical',educationpedagogy:'education',pedagogy:'education',publichealth:'health',sociology:'society'};
const constraintLabels={'no-electricity':'No electricity','off-grid':'Off-grid','low-cost':'Low cost','open-access':'Open access','safety-critical':'Safety-critical','remote':'Remote / limited infrastructure'};
const limitReason='This is a rule-based research proposal. Imported learning resources are starting points, not verified scientific evidence. No novelty, safety, feasibility or success has been demonstrated.';
const assumptionDefaults=['The conventional approach is necessary','The intended users can access the required resources','Performance in a small test will generalize'];
function fallbackLens(d){return [d.name||d.id,'the perspective introduced by this discipline','identify one relevant principle, a measurable variable and a credible reference; obtain domain review']}
function analyze(input={}){
 const challenge=text(input.challenge,500);if(challenge.length<8)throw Error('Describe the challenge in at least eight characters.');
 const base=G.local(challenge,text(input.domain,80)||'auto',text(input.constraint,100)||'Low cost');
 const plan=input.plan?Bridge.clean(input.plan):null; const notes=text(input.notes,1800),assumption=text(input.assumption,450),criteria=text(input.criteria,450);
 const supplied=plan?plan.disciplines:[];
 const seen=new Set(),lenses=[];
 const add=(id,name,reason,origin)=>{if(!id||seen.has(id)||lenses.length>=12)return;seen.add(id);const key=lensAliases[id]||id;const l=LENSES[key]||fallbackLens({id,name});lenses.push({id,name:name||l[0],focus:l[1],contribution:l[2],reason:reason||'Suggested by the local domain rules.',origin})};
 supplied.forEach(d=>add(d.id,d.name,d.reason,'KnowledgeFusion'));
 (domainLenses[base.domain]||domainLenses.Community).forEach(id=>add(id,LENSES[id]?.[0],'Suggested for '+base.domain,'MindFusion rules'));
 // Prefer imported primary fields, then additional nonidentical lenses; never label a suggested link as established fact.
 const constraintSet=unique([base.constraint,...(plan?.constraints||[]).map(x=>constraintLabels[x]||x)]);
 const main=lenses[0],pairs=[];
 for(const other of lenses.slice(1,5)){
  pairs.push({fields:[main.name,other.name],hypothesis:'Explore whether combining '+main.focus+' with '+other.focus+' can improve one defined outcome for “'+challenge+'” under '+constraintSet.join('; ')+'.',
   method:'Start with the existing approach as the baseline. '+main.contribution+'. Then '+other.contribution+'. Isolate one change at a time and record uncertainty.',status:'Speculative connection'});
 }
 const resources=plan?plan.roadmap.flatMap(s=>s.items.map(i=>({...i,stage:s.stage}))).slice(0,100):[];
 const importedIdeas=plan?.discovery?.ideas||[],gaps=unique([...(plan?.discovery?.evidenceNeeded||[]),'Evidence of existing approaches and prior art','A defined comparison outcome, controls and repeat measurements','Domain-qualified safety and feasibility review']);
 const assumptions=unique([assumption,...assumptionDefaults]).slice(0,4).map(a=>({claim:a,question:'What evidence would show this assumption is unnecessary or false? Compare against the existing approach.'}));
 const mf={schema:VERSION,challenge,domain:base.domain,constraints:constraintSet,notes,assumptions,criteria:criteria||'Before testing, define a primary measurable outcome, baseline, acceptable uncertainty and stop conditions.',lenses,pairs,
  sourcePlan:plan,resources,importedIdeas,gaps,
  alternatives:[{name:'Baseline',description:'Document the existing approach, its outcome and limits.'},{name:'Simpler alternative',description:'Test a reduced-complexity concept that satisfies the primary constraint; compare costs and failures.'},{name:'Cross-disciplinary option',description:pairs.length?pairs[0].hypothesis:'Test one bounded alternative using a safe simulation.'}],notice:limitReason};
 return mf;
}
function enrich(record,mf){
 const stages=record.stages.map((s,i)=>({...s,body:s.body+['\nMindFusion: challenge the assumption “'+mf.assumptions[0].claim+'”. '+(mf.notes?'User observation (unverified): '+mf.notes:'Record observations before choosing a direction.'),
 '\nMindFusion: '+(mf.pairs[0]?.hypothesis||'Explore a second discipline.')+' '+(mf.pairs[0]?.method||'')+' All connections are speculative.',
 '\nMindFusion: '+mf.criteria+' Evidence still needed: '+mf.gaps.slice(0,4).join('; ')+'.',
 '\nMindFusion: compare the baseline, simpler alternative and cross-disciplinary option using a safe, reversible simulation or mockup. Do not treat an untested proposal as safe for actual use.',
 '\nMindFusion: keep the original hypothesis, measurements, limitations and rejected alternatives; change only supported assumptions. Review the imported resources and catalog revision before the next cycle.'][i]}));
 return {...record,stages,mindfusion:mf,status:'Speculative concept',scores:{...record.scores,evidence:0},source:record.source+' + MindFusion'};
}
function local(input){const mf=analyze(input);return enrich(G.local(mf.challenge,mf.domain,input.constraint||'Low cost'),mf)}
// Archive imports only trust the plan shape; regenerate MindFusion from stored input, and reset attestations separately.
function restore(raw,challenge,domain,constraint){
 if(!raw||raw.schema!==VERSION)return null;
 try{return analyze({challenge,domain,constraint,plan:raw.sourcePlan||null,notes:raw.notes,assumption:raw.assumptions?.[0]?.claim,criteria:raw.criteria})}catch{return null}
}
return {VERSION,LENSES,analyze,enrich,local,restore};
});
