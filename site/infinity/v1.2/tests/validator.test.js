'use strict';
// V1.2.2 (final audit): the harvest validator must preserve every baseline (id, url) record with multiplicity, including distinct
// records that share an id, and must not approve silent url changes. Runs on scratch copies of the real catalog.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
const {DATA}=require('./helpers.js');
const ROOT=path.join(DATA,'..','..'),V=path.join(ROOT,'tools','validate_catalog.py');
const skip=fs.existsSync(V)?false:'needs the full repository layout (tools/ folder)';
const man=JSON.parse(fs.readFileSync(path.join(DATA,'manifest.json'),'utf8'));
const shards=[...man.shards,...man.lessonShards];
// Find two baseline rows that share an id but have different urls.
const seen=new Map();let pair=null;
if(!skip)for(const s of shards){const rows=JSON.parse(fs.readFileSync(path.join(DATA,s.f),'utf8'));
 for(let i=0;i<rows.length&&!pair;i++){const r=rows[i];if(!r.id||!r.url)continue;const p=seen.get(r.id);if(p&&p.url!==r.url)pair=[p,{f:s.f,i,url:r.url,id:r.id}];else if(!p)seen.set(r.id,{f:s.f,i,url:r.url,id:r.id})}
 if(pair)break}
function scratch(mutate){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'obm-val-'));fs.cpSync(DATA,d,{recursive:true});
 const ctx={d,rows:f=>JSON.parse(fs.readFileSync(path.join(d,f),'utf8')),save:(f,r)=>fs.writeFileSync(path.join(d,f),JSON.stringify(r)),man:JSON.parse(fs.readFileSync(path.join(d,'manifest.json'),'utf8')),saveMan(){fs.writeFileSync(path.join(d,'manifest.json'),JSON.stringify(this.man))}};
 mutate&&mutate(ctx);return ctx;
}
const run=d=>cp.spawnSync('python3',['-I',V,'--data',d,'--baseline-dir',DATA],{encoding:'utf8'});
const withScratch=(mut,fn)=>{const c=scratch(mut);try{fn(run(c.d),c)}finally{fs.rmSync(c.d,{recursive:true,force:true})}};
const unique=(i=1)=>({id:'new-unique-'+i,title:'New Course '+i,url:'https://example.org/new-'+i,T:0});
test('catalog has a shared-id pair to test with',{skip},()=>assert.ok(pair,'no shared ids found'));
test('intact baseline passes (the URL-less pilot record is kept)',{skip},()=>withScratch(null,r=>{assert.equal(r.status,0,r.stdout);assert.match(r.stdout,/VALID/)}));
test('a valid newly appended record passes',{skip},()=>withScratch(c=>{const f=c.man.lessonShards.at(-1).f,rows=c.rows(f);rows.push(unique());c.save(f,rows);c.man.lessonShards.at(-1).n++;c.man.lessonTotal++;c.saveMan()},r=>assert.equal(r.status,0,r.stdout)));
test('AUDIT CASE: replace one of two shared-id records with a unique record (same total): fails',{skip:skip||!pair&&'no pair'},()=>withScratch(c=>{const [a]=pair,rows=c.rows(a.f);rows[a.i]={...rows[a.i],id:'synthetic-unique',url:'https://example.invalid/x'};c.save(a.f,rows)},r=>{assert.equal(r.status,1);assert.match(r.stdout,/missing or have a changed url/)}));
test('drop one duplicate occurrence and add a different unique record: fails',{skip:skip||!pair&&'no pair'},()=>withScratch(c=>{const [,b]=pair,rows=c.rows(b.f);rows.splice(b.i,1,unique(2));c.save(b.f,rows)},r=>assert.equal(r.status,1,r.stdout)));
test('drop one duplicate occurrence entirely (count shrinks): fails',{skip:skip||!pair&&'no pair'},()=>withScratch(c=>{const [,b]=pair,rows=c.rows(b.f);rows.splice(b.i,1);c.save(b.f,rows);const s=c.man.shards.concat(c.man.lessonShards).find(s=>s.f===b.f);s.n--;(c.man.lessonShards.includes(s)?c.man.lessonTotal--:c.man.total--);c.saveMan()},r=>assert.equal(r.status,1,r.stdout)));
test('changing an existing record\'s url (same id, same count) is not approved',{skip},()=>withScratch(c=>{const f=man.shards[0].f,rows=c.rows(f),i=rows.findIndex(x=>x.url);rows[i].url='https://example.org/changed';c.save(f,rows)},r=>{assert.equal(r.status,1);assert.match(r.stdout,/changed url/)}));
test('swapping the ids of two existing records (identities change) is not approved',{skip},()=>withScratch(c=>{const f=man.shards[0].f,rows=c.rows(f);const a=rows.findIndex(x=>x.url),b=rows.findIndex((x,i)=>i>a&&x.url);[rows[a].id,rows[b].id]=[rows[b].id,rows[a].id];c.save(f,rows)},r=>assert.equal(r.status,1,r.stdout)));
test('removing the url from another record is not approved (url-less exception covers only the existing pilot record)',{skip},()=>withScratch(c=>{const f=man.shards[0].f,rows=c.rows(f),i=rows.findIndex(x=>x.url);delete rows[i].url;c.save(f,rows)},r=>assert.equal(r.status,1,r.stdout)));
test('duplicating an existing record (duplicate ids grow) is not approved',{skip},()=>withScratch(c=>{const f=c.man.lessonShards.at(-1).f,rows=c.rows(f);rows.push({...rows[0]});c.save(f,rows);c.man.lessonShards.at(-1).n++;c.man.lessonTotal++;c.saveMan()},r=>assert.equal(r.status,1,r.stdout)));
