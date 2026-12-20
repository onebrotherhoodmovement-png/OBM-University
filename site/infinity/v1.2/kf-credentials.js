/* OBM INFINITY V1.2.1 · Credential and cost transparency.
   Turns the catalog's own fields (learningCost, credentialCost, credential, verification, requirements, policyUrl, reviewedOn)
   into plain labels. Rules:
   - "Free" is said about a certificate ONLY when the catalog says credentialCost is "free".
   - "Confirmed" is said ONLY when OBM's verification is "verified" (course page reviewed). A policy review is described as a policy review.
   - Paid, mixed, varies, unknown and missing values are never softened into "free". */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const COST={
 free:{tone:'free',label:'Free credential'},
 'free-plus-paid':{tone:'mixed',label:'Some credential options are free and some cost money'},
 paid:{tone:'paid',label:'Certificate costs money (learning itself is free)'},
 varies:{tone:'unknown',label:'Certificate cost varies and is not confirmed'},
 unknown:{tone:'unknown',label:'Certificate cost not confirmed'},
 none:{tone:'none',label:'No certificate offered'}
};
const VERIFY={
 verified:'Course page reviewed by OBM',
 'policy-reviewed':'Provider policy reviewed by OBM; this exact course page was not individually checked',
 pilot:'Pilot listing; not fully reviewed'
};
const httpsOnly=u=>{try{const x=new URL(u);return x.protocol==='https:'&&!x.username&&!x.password?x.href:null}catch{return null}};
function describe(rec){
 rec=rec||{};
 const learningFree=rec.learningCost==='free';
 const c=COST[rec.credentialCost]||{tone:'unknown',label:'Certificate cost not confirmed'};
 let label=c.label;
 if(rec.credentialCost==='free')label=rec.verification==='verified'?'Free credential, confirmed on the course page':'Free credential according to provider policy (not confirmed on this course page)';
 return {
  learning:learningFree?'Free to learn':'Learning cost not confirmed',
  learningFree,
  tone:c.tone,label,
  credentialText:rec.credential||'',
  credentialCost:COST[rec.credentialCost]?rec.credentialCost:'unknown',
  verification:rec.verification||'unverified',
  verificationLabel:VERIFY[rec.verification]||'Not verified by OBM',
  requirements:rec.requirements||'',
  reviewedOn:rec.reviewedOn||'',
  policyUrl:httpsOnly(rec.policyUrl)
 };
}
const api={describe,COST,VERIFY};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.credentials=api;
})(typeof self==='object'?self:globalThis);
