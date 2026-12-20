'use strict';
// V1.2.1 regression tests: catalog content changes that keep file names and record counts identical must never serve stale results.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
const {runWorker,readJson,DATA}=require('./helpers.js'),S=require('../kf-search.js'),DF=require('../kf-deepfusion.js');
const ROOT=path.join(DATA,'..','..');
const MARK='Zzyzxqwerty Brewing Chemistry';
const goalQ=()=>({original:['zzyzxqwerty'],related:[],recognized:[],facets:[]});
// Same-count edit: replace one course title inside a shard, leaving every file name and row count alone.
function editedShard(){
 const manifest=readJson('manifest.json'),name=manifest.shards[0].f,rows=JSON.parse(fs.readFileSync(path.join(DATA,name),'utf8'));
 const i=rows.findIndex(r=>Number.isInteger(r.T)&&r.title);rows[i].title=MARK;return {name,body:JSON.stringify(rows),title0:MARK,n:rows.length,manifestN:manifest.shards[0].n};
}
test('audit scenario: a same-count title change is found, and the index is rejected',async()=>{
 const e=editedShard();assert.equal(e.n,e.manifestN);
 // Default (verified) mode reads and hashes every file, so the edit is seen even though the old index says the word is absent.
 const r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6},{files:{[e.name]:e.body}});
 assert.equal(r.final.type,'result');assert.ok(r.final.records.some(x=>x.title===MARK),'edited title must be found');
 assert.equal(r.final.stats.verified,false);assert.deepEqual(Array.from(r.final.stats.hashMismatch),[e.name]);assert.equal(r.final.stats.revision,null);
 assert.ok(r.final.stats.notes.some(n=>/differs from the published revision/.test(n)));
});
test('fast mode: a changed file that gets read restarts the search without the index',async()=>{
 // "chemistry" appears in the edited shard's other rows, so that shard is read in fast mode; the mismatch must force a full re-read.
 const e=editedShard();
 const q={original:['zzyzxqwerty','chemistry'],related:[],recognized:[],facets:[]};
 const r=await runWorker({q,level:'any',format:'all',limit:6,fast:true},{files:{[e.name]:e.body}});
 assert.equal(r.final.type,'result');assert.equal(r.final.stats.restarts,1);assert.equal(r.final.stats.indexUsed,false);assert.equal(r.final.stats.shardsFetched,r.final.stats.shardsTotal);
 assert.ok(r.final.records.some(x=>x.title===MARK));assert.equal(r.final.stats.verified,false);
});
test('unchanged catalog: verified, revision reported, every file hashed',async()=>{
 const r=await runWorker({q:{original:['beekeeping'],related:[],recognized:[],facets:[]},level:'any',format:'all',limit:6});
 assert.equal(r.final.stats.verified,true);assert.equal(r.final.stats.revision,readJson('catalog-revision.json').revision);assert.equal(r.final.stats.shardsFetched,38);
});
test('missing revision file: search still correct, index and cache off',async()=>{
 const r=await runWorker({q:{original:['beekeeping'],related:[],recognized:[],facets:[]},level:'any',format:'all',limit:6,fast:true},{missing:new Set(['catalog-revision.json'])});
 assert.equal(r.final.type,'result');assert.equal(r.final.stats.revision,null);assert.equal(r.final.stats.verified,false);assert.equal(r.final.stats.indexUsed,false);assert.ok(r.final.records.length>0);
});
test('revision for a different manifest is rejected',async()=>{
 const rev=readJson('catalog-revision.json');rev.manifest.sha256='0'.repeat(64);
 const r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6},{files:{'catalog-revision.json':JSON.stringify(rev)}});
 assert.equal(r.final.stats.revision,null);assert.ok(r.final.stats.notes.some(n=>/manifest changed after the revision/.test(n)));
});
test('tampered revision (self-consistency) is rejected',async()=>{
 const rev=readJson('catalog-revision.json'),k=Object.keys(rev.files)[3];rev.files[k].sha256='a'.repeat(64);
 const r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6},{files:{'catalog-revision.json':JSON.stringify(rev)}});
 assert.equal(r.final.stats.revision,null);assert.ok(r.final.stats.notes.some(n=>/self-consistent/.test(n)));
});
test('index built for another revision is ignored in fast mode',async()=>{
 const idx=readJson('infinity-index.json');idx.revision='f'.repeat(64);
 const r=await runWorker({q:{original:['beekeeping'],related:[],recognized:[],facets:[]},level:'any',format:'all',limit:6,fast:true},{files:{'infinity-index.json':JSON.stringify(idx)}});
 assert.equal(r.final.stats.indexUsed,false);assert.equal(r.final.stats.shardsFetched,38);assert.ok(r.final.stats.notes.some(n=>/Shard index/.test(n)));
});
test('old-format (count-based) index is rejected',()=>{
 const rev=readJson('catalog-revision.json');const man=readJson('manifest.json');assert.equal(S.decodeIndex({format:1,fingerprint:'x',shards:{}},rev,man).index,null);assert.equal(S.decodeIndex({...readJson('infinity-index.json'),format:2},rev,man).index,null);
 const idx=readJson('infinity-index.json');assert.ok(S.decodeIndex(idx,rev,man).index);assert.equal(S.decodeIndex(idx,{...rev,revision:'0'},man).index,null);
});
test('templates file edit (same size) is detected',async()=>{
 const t=fs.readFileSync(path.join(DATA,'templates.json'),'utf8');const edited=t.replace('"learningCost":"free"','"learningCost":"fre3"');assert.equal(edited.length,t.length);
 const r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6},{files:{'templates.json':edited}});
 assert.equal(r.final.stats.revision,null);assert.ok(r.final.stats.notes.some(n=>/templates file differs/.test(n)));
});
test('cache key follows the content revision: any content change gives a new key',()=>{
 const q=DF.analyze('solar home').q,p={goal:'solar home',level:'beginner',format:'all',limit:18,q};
 assert.notEqual(S.cacheKey(p,'rev-A'),S.cacheKey(p,'rev-B'));
});
test('loadSignature: valid revision gives its hash; edited manifest or missing revision gives no signature (so nothing is cached)',async()=>{
 const mk=(over={})=>async url=>{const name=String(url).replace(/^.*\//,'');if(name in over&&over[name]===null)return {ok:false,status:404};const body=name in over?over[name]:fs.readFileSync(path.join(DATA,name));const b=Buffer.from(body);return {ok:true,status:200,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),json:async()=>JSON.parse(b.toString())}};
 const good=await S.loadSignature(mk(),'');assert.equal(good.sig,readJson('catalog-revision.json').revision);
 const man=fs.readFileSync(path.join(DATA,'manifest.json'),'utf8');
 assert.equal((await S.loadSignature(mk({'manifest.json':man.replace('"total": ','"total":  ')}),'')).sig,null);
 assert.equal((await S.loadSignature(mk({'catalog-revision.json':null}),'')).sig,null);
});
test('builder --check passes on the current data and fails when a shard is edited in place',{skip:fs.existsSync(path.join(ROOT,'tools','build_infinity_index.py'))?false:'needs the full repository layout (tools/ folder)'},()=>{
 const py=['-I',path.join(ROOT,'tools','build_infinity_index.py')];
 assert.equal(cp.spawnSync('python3',[...py,'--check']).status,0);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'kfdata-'));
 for(const f of fs.readdirSync(DATA))fs.copyFileSync(path.join(DATA,f),path.join(tmp,f));
 assert.equal(cp.spawnSync('python3',[...py,'--check','--data',tmp]).status,0);
 const e=editedShard();fs.writeFileSync(path.join(tmp,e.name),e.body);
 assert.equal(cp.spawnSync('python3',[...py,'--check','--data',tmp]).status,1,'--check must fail after a same-count edit');
 assert.equal(cp.spawnSync('python3',[...py,'--data',tmp]).status,0);
 assert.equal(cp.spawnSync('python3',[...py,'--check','--data',tmp]).status,0,'rebuild brings it back in sync');
 fs.rmSync(tmp,{recursive:true});
});
test('after a rebuild the new index finds the edited title in fast mode (published flow stays correct)',{skip:fs.existsSync(path.join(ROOT,'tools','build_infinity_index.py'))?false:'needs the full repository layout (tools/ folder)'},async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'kfdata2-'));for(const f of fs.readdirSync(DATA))fs.copyFileSync(path.join(DATA,f),path.join(tmp,f));
 const e=editedShard();fs.writeFileSync(path.join(tmp,e.name),e.body);
 assert.equal(cp.spawnSync('python3',['-I',path.join(ROOT,'tools','build_infinity_index.py'),'--data',tmp]).status,0);
 const files={};for(const n of ['catalog-revision.json','infinity-index.json',e.name])files[n]=fs.readFileSync(path.join(tmp,n));
 const r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6,fast:true},{files});
 assert.equal(r.final.stats.indexUsed,true);assert.ok(r.final.records.some(x=>x.title===MARK));assert.ok(r.final.stats.shardsFetched<10);
 fs.rmSync(tmp,{recursive:true});
});
test('download interruption: transient failure is retried; persistent failure gives no partial result',async()=>{
 const m=readJson('manifest.json');
 let r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6},{failTimes:{[m.shards[2].f]:2}});
 assert.equal(r.final.type,'result');
 r=await runWorker({q:goalQ(),level:'any',format:'all',limit:6},{failTimes:{[m.shards[2].f]:99}});
 assert.equal(r.final.type,'error');assert.match(r.final.message,/no partial/i);assert.equal(r.final.records,undefined);
});
