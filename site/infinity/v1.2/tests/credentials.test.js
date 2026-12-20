'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../kf-credentials.js'),{readJson}=require('./helpers.js');
test('every template in the real catalog gets a label that never overstates a certificate',()=>{
 const t=readJson('templates.json');const seen=new Set();
 for(const r of t){
  const d=C.describe(r);seen.add(r.credentialCost+'|'+r.verification);
  if(r.credentialCost!=='free')assert.ok(!/^free credential/i.test(d.label),'non-free labelled free: '+r.credentialCost+' '+d.label);
  if(r.credentialCost==='paid')assert.match(d.label,/costs money/);
  if(r.credentialCost==='free-plus-paid')assert.match(d.label,/cost money/);
  if(['varies','unknown'].includes(r.credentialCost))assert.match(d.label,/not confirmed/);
  if(r.credentialCost==='none')assert.match(d.label,/No certificate/);
  if(r.credentialCost==='free'&&r.verification==='verified')assert.match(d.label,/confirmed on the course page/);
  if(r.credentialCost==='free'&&r.verification!=='verified')assert.ok(!/confirmed on the course page/.test(d.label)&&/not confirmed/.test(d.label));
  if(r.verification==='policy-reviewed')assert.match(d.verificationLabel,/policy reviewed/);
  assert.equal(d.learningFree,r.learningCost==='free');
 }
 assert.ok(seen.size>=8);
});
test('missing or odd values are reported as unconfirmed, never free',()=>{
 for(const r of [{},{credentialCost:'FREE'},{credentialCost:'gratis'},undefined,null]){const d=C.describe(r);assert.equal(d.tone,'unknown');assert.match(d.label,/not confirmed/);assert.equal(d.learning,'Learning cost not confirmed')}
});
test('policy links must be https without credentials',()=>{
 assert.equal(C.describe({policyUrl:'http://x.org'}).policyUrl,null);assert.equal(C.describe({policyUrl:'https://u:p@x.org'}).policyUrl,null);assert.equal(C.describe({policyUrl:'javascript:alert(1)'}).policyUrl,null);assert.ok(C.describe({policyUrl:'https://x.org/p'}).policyUrl);
});
test('roadmap items carry the cost block and the provider wording',()=>{
 const DF=require('../kf-deepfusion.js'),RM=require('../kf-roadmap.js');
 const rec={title:'Intro',provider:'P',url:'https://e.org/1',resourceType:'course',coverage:[0],score:1,matched:[],learningCost:'free',credentialCost:'paid',credential:'Optional paid certificate',verification:'policy-reviewed',reviewedOn:'2026-12-18',requirements:'Enroll'};
 const it=RM.build(DF.analyze('solar home'),[rec],{}).stages.flatMap(s=>s.items)[0];
 assert.equal(it.cost.credentialCost,'paid');assert.match(it.cost.label,/costs money/);assert.equal(it.cost.credentialText,'Optional paid certificate');
});
