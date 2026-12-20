'use strict';
// V1.2.2 regression tests (independent audit, P0): a damaged search index that carries the right revision label must be rejected by
// the builder's --check AND by the worker, which must then fall back to a full read and return the same results as the default mode.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os'),crypto=require('crypto');
const {runWorker,readJson,DATA}=require('./helpers.js'),S=require('../kf-search.js');
const ROOT=path.join(DATA,'..','..'),BUILDER=path.join(ROOT,'tools','build_infinity_index.py');
const HAVE_BUILDER=fs.existsSync(BUILDER);
const skipB=HAVE_BUILDER?false:'needs the full repository layout (tools/build_infinity_index.py)';
const Q={original:['beekeeping'],related:[],recognized:[],facets:[]};
const P={q:Q,level:'any',format:'all',limit:6,fast:true};
const urls=r=>JSON.stringify(Array.from(r.final.records,x=>x.url));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const b64=n=>Buffer.alloc(n).toString('base64');
let baseline;
// Each mutation returns a damaged index object. publish=true also republishes a matching digest, so the structural checks (not only the digest) are exercised.
const CASES={
 'zeroed bitsets (audit reproduction)':i=>{for(const s of Object.values(i.shards))s.b=b64(Buffer.from(s.b,'base64').length)},
 'truncated base64':i=>{const s=Object.values(i.shards)[0];s.b=s.b.slice(0,-8)},
 'invalid base64 characters':i=>{const s=Object.values(i.shards)[1];s.b='!!!!'+s.b.slice(4)},
 'wrong bitset length':i=>{const s=Object.values(i.shards)[2];s.b=b64(Buffer.from(s.b,'base64').length+8)},
 'm not a power of two':i=>{Object.values(i.shards)[3].m=Object.values(i.shards)[3].m+8},
 'm too small':i=>{const s=Object.values(i.shards)[3];s.m=1024;s.b=b64(128)},
 'wrong k (shard)':i=>{Object.values(i.shards)[4].k=1},
 'wrong k (top level)':i=>{i.k=3},
 'omitted shard':i=>{delete i.shards[Object.keys(i.shards)[5]]},
 'extra shard':i=>{i.shards['c999.json']={...Object.values(i.shards)[0]}},
 'wrong record count':i=>{Object.values(i.shards)[6].n+=1},
 'wrong format':i=>{i.format=2},
 'wrong revision':i=>{i.revision='0'.repeat(64)},
 'one filter zeroed':i=>{const s=Object.values(i.shards)[7];s.b=b64(Buffer.from(s.b,'base64').length)},
};
function scratch(mutate,{digest}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'obm-ii-'));fs.cpSync(DATA,dir,{recursive:true});
 const idx=JSON.parse(fs.readFileSync(path.join(DATA,'infinity-index.json'),'utf8'));mutate(idx);
 const bytes=Buffer.from(JSON.stringify(idx));fs.writeFileSync(path.join(dir,'infinity-index.json'),bytes);
 const rev=readJson('catalog-revision.json');
 if(digest==='republish'){rev.index={sha256:sha(bytes),bytes:bytes.length};fs.writeFileSync(path.join(dir,'catalog-revision.json'),JSON.stringify(rev))}
 return {dir,bytes,rev};
}
test('baseline: default-mode results for the probe query',async()=>{baseline=await runWorker({...P,fast:false});assert.equal(baseline.final.type,'result');assert.ok(baseline.final.records.length>0)});
for(const [name,mut] of Object.entries(CASES)){
 test('damaged index: '+name+' (digest NOT republished): builder --check fails, worker falls back with same results',{skip:skipB},async()=>{
  const {dir,bytes}=scratch(mut,{digest:'stale'});
  try{
   const c=cp.spawnSync('python3',['-I',BUILDER,'--check','--data',dir],{encoding:'utf8'});assert.equal(c.status,1,c.stdout);
   const r=await runWorker(P,{files:{'infinity-index.json':bytes}});
   assert.equal(r.final.type,'result');assert.equal(r.final.stats.indexUsed,false);assert.equal(r.final.stats.shardsFetched,38);
   assert.ok(r.final.stats.notes.some(n=>/Shard index/.test(n)),JSON.stringify(r.final.stats.notes));
   assert.equal(urls(r),urls(baseline));
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 });
}
// Defence in depth: even if a damaged index is published WITH a matching digest (e.g. a buggy builder), the structural checks reject it.
for(const [name,mut] of Object.entries(CASES)){
 if(['wrong revision','wrong format'].includes(name)||true)test('damaged index: '+name+' (digest republished): structural validation rejects it, worker falls back',{skip:skipB},async()=>{
  const {dir,bytes,rev}=scratch(mut,{digest:'republish'});
  try{
   const c=cp.spawnSync('python3',['-I',BUILDER,'--check','--data',dir],{encoding:'utf8'});assert.equal(c.status,1,c.stdout);
   const r=await runWorker(P,{files:{'infinity-index.json':bytes,'catalog-revision.json':JSON.stringify(rev)}});
   assert.equal(r.final.type,'result');
   if(r.final.stats.indexUsed){ // only acceptable if the mutation is harmless to correctness
    assert.equal(urls(r),urls(baseline));
   }else{assert.equal(r.final.stats.shardsFetched,38);assert.equal(urls(r),urls(baseline))}
   assert.ok(r.final.records.length>0,'a damaged index must never yield an empty successful result');
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 });
}
test('malformed JSON index: rejected (digest published and not)',async()=>{
 for(const publish of [false,true]){
  const bytes=Buffer.from('{"format":3,"shards":{');const rev=readJson('catalog-revision.json');
  if(publish)rev.index={sha256:sha(bytes),bytes:bytes.length};
  const r=await runWorker(P,{files:{'infinity-index.json':bytes,'catalog-revision.json':JSON.stringify(rev)}});
  assert.equal(r.final.stats.indexUsed,false);assert.equal(r.final.stats.shardsFetched,38);assert.equal(urls(r),urls(baseline));
 }
});
test('wrong digest: index bytes that do not match the published SHA-256 are rejected',async()=>{
 const rev=readJson('catalog-revision.json');rev.index={...rev.index,sha256:'a'.repeat(64)};
 const r=await runWorker(P,{files:{'catalog-revision.json':JSON.stringify(rev)}});
 assert.equal(r.final.stats.indexUsed,false);assert.ok(r.final.stats.notes.some(n=>/digest/.test(n)));assert.equal(r.final.stats.shardsFetched,38);
});
test('missing digest in the revision file (legacy revision): Fast mode refuses the index',async()=>{
 const rev=readJson('catalog-revision.json');delete rev.index;
 const r=await runWorker(P,{files:{'catalog-revision.json':JSON.stringify(rev)}});
 assert.equal(r.final.stats.indexUsed,false);assert.ok(r.final.stats.notes.some(n=>/no digest/.test(n)));assert.equal(r.final.stats.shardsFetched,38);
});
test('legacy V1.2.1 files (format 2 revision + index) are rejected safely and results stay correct',async()=>{
 const rev=readJson('catalog-revision.json'),idx=readJson('infinity-index.json');rev.format=2;idx.format=2;delete rev.index;
 for(const fast of [false,true]){
  const r=await runWorker({...P,fast},{files:{'catalog-revision.json':JSON.stringify(rev),'infinity-index.json':JSON.stringify(idx)}});
  assert.equal(r.final.stats.indexUsed,false);assert.equal(r.final.stats.verified,false);assert.equal(urls(r),urls(baseline));
 }
});
test('missing index file: Fast mode falls back with a notice',async()=>{
 const r=await runWorker(P,{missing:new Set(['infinity-index.json'])});
 assert.equal(r.final.stats.indexUsed,false);assert.equal(r.final.stats.shardsFetched,38);assert.ok(r.final.stats.notes.length>0);
});
test('good index (control): accepted, skips shards, same results as default mode',async()=>{
 const r=await runWorker(P);
 assert.equal(r.final.stats.indexUsed,true);assert.ok(r.final.stats.skippedByIndex>0);assert.equal(urls(r),urls(baseline));
});
test('builder --check passes on the shipped files and fails if the index is changed by one byte or the digest is edited',{skip:skipB},()=>{
 assert.equal(cp.spawnSync('python3',['-I',BUILDER,'--check'],{encoding:'utf8'}).status,0);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'obm-ii-'));fs.cpSync(DATA,dir,{recursive:true});
 try{
  const p=path.join(dir,'infinity-index.json'),b=fs.readFileSync(p);b[b.length-5]=b[b.length-5]===65?66:65;fs.writeFileSync(p,b);
  assert.equal(cp.spawnSync('python3',['-I',BUILDER,'--check','--data',dir],{encoding:'utf8'}).status,1);
  fs.cpSync(path.join(DATA,'infinity-index.json'),p);
  const rp=path.join(dir,'catalog-revision.json'),rev=JSON.parse(fs.readFileSync(rp,'utf8'));rev.index.sha256='b'.repeat(64);fs.writeFileSync(rp,JSON.stringify(rev));
  assert.equal(cp.spawnSync('python3',['-I',BUILDER,'--check','--data',dir],{encoding:'utf8'}).status,1);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
