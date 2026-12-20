'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../kf-search.js'),F=require('../../engine.js'),DF=require('../kf-deepfusion.js'),{readJson}=require('./helpers.js');
const manifest=readJson('manifest.json'),templates=readJson('templates.json');
const files=[...manifest.shards,...manifest.lessonShards];
const QUERIES=['How can we create clean drinking water without electricity?','Build a solar-powered home','Learn nonviolence and resolve community conflicts','Learn Python and statistics for data science','Start a small business using artificial intelligence'];
const rawCache={};const raw=f=>rawCache[f]||(rawCache[f]=require('fs').readFileSync(require('path').join(require('../tests/helpers.js').DATA,f),'utf8'));

test('prefilters never drop a record the V1.1 ranker would accept (real catalog, 5 queries)',()=>{
 for(const g of QUERIES){
  const q=DF.analyze(g).q,m=S.buildMatcher(q);
  let accepted=0;
  for(const s of files){
   const text=raw(s.f),rows=JSON.parse(text);
   const textOk=S.textMayMatch(text,m);let anyAccept=false;
   for(const row of rows){
    const c=F.decode(row,templates);const r=F.rank(c,q,{level:'beginner',format:'all'});
    if(r){anyAccept=true;accepted++;assert.ok(S.rowMayMatch(row,m),'row prefilter dropped '+row.title+' for '+g)}
   }
   if(anyAccept)assert.ok(textOk,'text prefilter skipped shard '+s.f+' that has a match for '+g);
  }
  assert.ok(accepted>0,'sanity: query '+g+' should match something');
 }
});
test('Bloom shard index: never skips a shard that has an accepted record; fingerprint matches manifest',()=>{
 const d=S.decodeIndex(readJson('infinity-index.json'),manifest);assert.ok(d.index,d.reason);
 for(const g of QUERIES){
  const q=DF.analyze(g).q,m=S.buildMatcher(q);
  for(const s of files){
   const rows=JSON.parse(raw(s.f));let any=false;
   for(const row of rows)if(F.rank(F.decode(row,templates),q,{level:'beginner',format:'all'})){any=true;break}
   if(any)assert.ok(S.shardMayMatch(d.index,s.f,m.termTokens),'index skipped '+s.f+' for '+g);
  }
 }
});
test('Bloom filter built by Python is read identically by JS (all tokens of sampled rows present)',()=>{
 const d=S.decodeIndex(readJson('infinity-index.json'),manifest);let n=0;
 for(const s of [manifest.shards[0],manifest.lessonShards[3],manifest.lessonShards[20]]){
  const sh=d.index.shards[s.f];
  for(const r of JSON.parse(raw(s.f)).slice(0,2000))for(const t of ((r.title||'')+' '+(r.desc||'')).toLowerCase().match(/[a-z0-9]+/g)||[]){n++;assert.ok(S.bloomHas(sh.bytes,sh.m,sh.k,t),t)}
 }
 assert.ok(n>10000);
});
test('index is ignored when the catalog changed (stale fingerprint)',()=>{
 const idx=readJson('infinity-index.json');const changed={...manifest,shards:manifest.shards.map((s,i)=>i===0?{...s,n:s.n+1}:s)};
 const d=S.decodeIndex(idx,changed);assert.equal(d.index,null);assert.match(d.reason,/does not match/);
});
test('non-ASCII search terms are never skipped by the ASCII index',()=>{
 const d=S.decodeIndex(readJson('infinity-index.json'),manifest),m=S.buildMatcher({original:['café'],related:[],facets:[],recognized:[]});
 assert.ok(S.shardMayMatch(d.index,manifest.shards[0].f,m.termTokens));
});
test('text prefilter handles JSON escapes and word boundaries',()=>{
 const m=S.buildMatcher({original:['solar'],related:[],facets:[],recognized:[]});
 assert.ok(S.textMayMatch('{"title":"Intro\\nsolar energy"}',m));
 assert.ok(S.textMayMatch('{"title":"Solar power"}',m));
 assert.ok(!S.textMayMatch('{"title":"Insolar"}',m),'must respect word boundary like V1.1');
});
test('selectMore: sizes above 18 return distinct results',()=>{
 const lists={'facet:0':[]};for(let i=0;i<40;i++)lists['facet:0'].push({title:'T'+i,provider:'P',url:'https://example.org/'+i,score:100-i,school:'x',coverage:[0],resourceType:'course'});
 const out=S.selectMore(F,lists,24,{});assert.ok(out.length>18);assert.equal(new Set(out.map(r=>r.url)).size,out.length);
 assert.ok(S.selectMore(F,lists,12,{}).length<=12);
});
test('cacheKey changes with catalog signature and settings',()=>{
 const q=DF.analyze('solar home').q,a=S.cacheKey({goal:'solar home',level:'beginner',format:'all',limit:18,q},'sigA');
 assert.notEqual(a,S.cacheKey({goal:'solar home',level:'beginner',format:'all',limit:18,q},'sigB'));
 assert.notEqual(a,S.cacheKey({goal:'solar home',level:'advanced',format:'all',limit:18,q},'sigA'));
 assert.equal(a,S.cacheKey({goal:'Solar Home ',level:'beginner',format:'all',limit:18,q},'sigA'));
});
