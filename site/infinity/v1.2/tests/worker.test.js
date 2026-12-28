'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {runWorker,readJson,DATA}=require('./helpers.js'),DF=require('../kf-deepfusion.js'),F=require('../../engine.js'),S=require('../kf-search.js');
const fs=require('fs'),path=require('path');
const WATER='How can we create clean drinking water without electricity?';
const params=(g,extra={})=>({q:DF.analyze(g).q,level:'beginner',format:'all',limit:18,...extra});
test('worker result equals a brute-force V1.1 scan of the whole catalog (index on, index off)',async()=>{
 const manifest=readJson('manifest.json'),templates=readJson('templates.json');
 const total=manifest.total+manifest.lessonTotal;assert.ok(total>0,'manifest gives a catalog size');
 for(const g of [WATER,'Learn nonviolence and resolve community conflicts']){
  const q=DF.analyze(g).q,lists={};let rows=0;
  for(const s of [...manifest.shards,...manifest.lessonShards])for(const row of JSON.parse(fs.readFileSync(path.join(DATA,s.f),'utf8'))){rows++;const r=F.rank(F.decode(row,templates),q,{level:'beginner',format:'all'});if(r)F.collect(lists,r)}
  assert.equal(rows,total,'manifest total equals the rows actually in the catalog files');
  const want=F.select(lists,18,{format:'all'}).map(r=>r.url+'|'+r.title);
  for(const useIndex of [true,false]){
   const {final}=await runWorker(params(g,{fast:useIndex}));
   assert.equal(final.type,'result');
   assert.equal(JSON.stringify(final.records.map(r=>r.url+'|'+r.title)),JSON.stringify(want),g+' useIndex='+useIndex);
   assert.equal(final.scanned,total);assert.equal(final.stats.verified,final.stats.skippedByIndex===0,'verified only when no file was skipped unverified');
  }
 }
});
test('rare-term search reads far fewer files than the full catalog',async()=>{
 const {final}=await runWorker({q:{original:['beekeeping'],related:[],recognized:[],facets:[]},level:'beginner',format:'all',limit:12,fast:true});
 assert.equal(final.type,'result');assert.ok(final.stats.shardsFetched<10,'fetched '+final.stats.shardsFetched);assert.ok(final.records.length>0);
});
test('a failed catalog file fails the whole search with no partial result',async()=>{
 const manifest=readJson('manifest.json');
 const {final}=await runWorker(params(WATER,{fast:false,retries:1}),{missing:new Set([manifest.lessonShards[5].f])});
 assert.equal(final.type,'error');assert.match(final.message,/no partial roadmap/i);assert.equal(final.records,undefined);
});
test('empty or missing query is rejected',async()=>{const {final}=await runWorker({q:{original:[],facets:[]},level:'any',format:'all',limit:6});assert.equal(final.type,'error')});
test('shard row-count mismatch is reported, not silently ignored',async()=>{
 const manifest=readJson('manifest.json');const m={...manifest,shards:manifest.shards.map((s,i)=>i===0?{...s,n:s.n+7}:s)};
 const {final}=await runWorker(params(WATER,{fast:false}),{files:{'manifest.json':JSON.stringify(m)}});
 assert.equal(final.type,'result');assert.ok(final.mismatches.includes(manifest.shards[0].f));
});
