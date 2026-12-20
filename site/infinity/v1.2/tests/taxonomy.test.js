'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../kf-taxonomy.js'),{readJson}=require('./helpers.js');
test('taxonomy: ids unique, edges valid, prerequisites resolve',()=>{
 const ids=new Set(T.disciplines.map(d=>d.id));assert.equal(ids.size,T.disciplines.length);
 assert.ok(T.disciplines.length>=30);
 for(const e of T.edges){assert.ok(ids.has(e.from),'from '+e.from);assert.ok(ids.has(e.to),'to '+e.to);assert.ok(T.kinds[e.kind],'kind '+e.kind);assert.ok(e.why&&e.why.length>10)}
 for(const d of T.disciplines)for(const p of d.prereqs||[])assert.ok(ids.has(p),d.id+' prereq '+p);
 for(const id of T.hazardIds)assert.ok(ids.has(id));
});
test('taxonomy: every school exists in the catalog manifest',()=>{
 const m=readJson('manifest.json'),schools=new Set((Array.isArray(m.schools)?m.schools.map(s=>s.id||s):Object.keys(m.schools)));
 for(const d of T.disciplines)assert.ok(schools.has(d.school),d.id+' school '+d.school);
});
test('taxonomy: every discipline has anchors and concepts',()=>{for(const d of T.disciplines){assert.ok(d.anchors.length>=3,d.id);assert.ok((d.concepts||[]).length>=3,d.id)}});
