'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const DF=require('../kf-deepfusion.js');
const WATER='How can we create clean drinking water without electricity?';
test('water example: all six disciplines named in the brief are in the plan and in the search facets',()=>{
 const p=DF.analyze(WATER),have=new Set(p.disciplines.map(d=>d.id)),facets=new Set(p.q.facets.map(f=>f.id));
 for(const id of ['chemistry','physics','environment','mecheng','materials','trades']){assert.ok(have.has(id),'plan '+id);assert.ok(facets.has(id),'facet '+id)}
 assert.ok(p.disciplines.some(d=>d.id==='safety'),'safety added for hazardous topic');
 assert.ok(p.constraints.some(c=>c.id==='no-electricity'));
});
test('every discipline has a human-readable reason',()=>{for(const g of [WATER,'Build a solar-powered home','Learn nonviolence'])for(const d of DF.analyze(g).disciplines){assert.ok(d.reason&&d.reason.length>10,d.id)}});
test('engine-compatible query shape',()=>{
 const q=DF.analyze(WATER).q;assert.ok(Array.isArray(q.original)&&q.original.length);assert.ok(Array.isArray(q.related)&&q.related.length);
 assert.ok(q.facets.length<=DF.MAX_FACETS);for(const f of q.facets)assert.ok(f.anchors.length);
});
test('nonviolence goal is led by peace and society',()=>{const p=DF.analyze('Learn nonviolence and resolve community conflicts');const prim=p.disciplines.filter(d=>d.role==='primary').map(d=>d.id);assert.ok(prim.includes('peace'));assert.ok(prim.includes('society'))});
test('unrecognized goal falls back to exact terms instead of inventing fields',()=>{const p=DF.analyze('zxqv plorb');assert.equal(p.mode,'lexical');assert.ok(p.q.original.length)});
test('deterministic: same goal gives identical plan',()=>{assert.deepEqual(JSON.stringify(DF.analyze(WATER).disciplines),JSON.stringify(DF.analyze(WATER).disciplines))});
test('a broad foundation (data science) does not drag in unrelated application fields',()=>{const ids=DF.analyze('Learn Python and statistics for data science').disciplines.map(d=>d.id);for(const bad of ['bitcoin','security','hydrology'])assert.ok(!ids.includes(bad),bad)});
test('knowledge gaps flag missing foundations',()=>{const g=DF.analyze(WATER).gaps.map(x=>x.id);assert.ok(g.includes('math'))});
