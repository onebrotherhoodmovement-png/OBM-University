'use strict';
// V1.2.2: runs the REAL steps of .github/workflows/harvest.yml (parsed from the file) with GitHub's shell semantics inside a scratch git
// repository with a local bare "origin". Nothing touches the real repository, network or GitHub. Needs the full repository layout.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
const ROOT=path.resolve(__dirname,'..','..','..','..');
const have=['.github/workflows/harvest.yml','tools/build_catalog.py','tools/validate_catalog.py','tools/build_infinity_index.py'].every(f=>fs.existsSync(path.join(ROOT,f)));
const skip=have?false:'needs the full repository layout';
const sh=(cmd,cwd,env={})=>cp.spawnSync('bash',['-c',cmd],{cwd,encoding:'utf8',env:{...process.env,...env}});
const HARVESTER=`
import json,os,sys
D='site/data';m=json.load(open(D+'/manifest.json'));T=json.load(open(D+'/'+m['templates']));r=json.load(open(D+'/'+m['shards'][0]['f']))[0]
o={**T[r['T']],**r};del o['T'];o.pop('s',None)
o.update(id='v122-fixture-1',title='Zzyzx Fixture Course V122',url='https://example.org/v122-fixture-1',resourceType='course')
os.makedirs('harvested',exist_ok=True);open('harvested/fixture.ndjson','w').write(json.dumps(o)+'\\n')
`;
function make(sabotage){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'obm-wf-')),work=path.join(dir,'work'),origin=path.join(dir,'origin.git'),bin=path.join(dir,'bin');
 fs.mkdirSync(work);fs.mkdirSync(bin);fs.writeFileSync(path.join(bin,'python'),'#!/bin/sh\nexec python3 -I "$@"\n',{mode:0o755});
 for(const d of ['tools','site/data','.github']){fs.cpSync(path.join(ROOT,d),path.join(work,d),{recursive:true})}
 fs.rmSync(path.join(work,'tools','harvesters'),{recursive:true,force:true});fs.rmSync(path.join(work,'tools','__pycache__'),{recursive:true,force:true});
 fs.mkdirSync(path.join(work,'tools','harvesters'));fs.writeFileSync(path.join(work,'tools','harvesters','fixture.py'),HARVESTER);
 if(sabotage)sabotage(work);
 sh(`git init -q -b main . && git config user.email t@t && git config user.name t && git add -A && git commit -qm base && git init -q --bare -b main "${origin}" && git remote add origin "${origin}" && git push -q -u origin main`,work);
 return {dir,work,origin,bin,head:()=>sh('git rev-parse main',origin).stdout.trim(),clean:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
// Same semantics as Actions: steps run in order, the first failing step stops the job; shell is bash -eo pipefail when `shell: bash` is set.
function runJob(env){
 const yaml=JSON.parse(cp.spawnSync('python3',['-I','-c','import sys,yaml,json;print(json.dumps(yaml.safe_load(open(sys.argv[1]))))',path.join(env.work,'.github/workflows/harvest.yml')],{encoding:'utf8'}).stdout);
 const job=yaml.jobs.harvest,sell=(job.defaults&&job.defaults.run&&job.defaults.run.shell)||null,log=[];
 for(const st of job.steps){
  if(!st.run)continue;
  const script=path.join(env.dir,'step.sh');fs.writeFileSync(script,st.run);
  const flags=(st.shell||sell)==='bash'?['--noprofile','--norc','-eo','pipefail']:['--noprofile','--norc','-e'];
  const r=cp.spawnSync('bash',[...flags,script],{cwd:env.work,encoding:'utf8',env:{...process.env,PATH:env.bin+':'+process.env.PATH,GITHUB_STEP_SUMMARY:path.join(env.dir,'summary.md')}});
  log.push({name:st.name,status:r.status,out:(r.stdout||'')+(r.stderr||'')});
  if(r.status!==0)return {ok:false,failedStep:st.name,log};
 }
 return {ok:true,log};
}
const recCount=env=>{const m=JSON.parse(sh('git show main:site/data/manifest.json',env.origin).stdout);return m.total+m.lessonTotal};
const filesAt=env=>sh('git ls-tree -r --name-only main site/data',env.origin).stdout.split('\n');

test('success: new record is committed with a matching, verified revision and index',{skip},()=>{
 const e=make();try{
  const before=e.head(),n0=recCount(e),r=runJob(e);assert.ok(r.ok,JSON.stringify(r.log.map(x=>[x.name,x.status,x.out.slice(-300)])));
  assert.notEqual(e.head(),before);assert.equal(recCount(e),n0+1);
  sh('git clone -q "'+e.origin+'" ../check',e.work);const chk=path.join(e.dir,'check');
  {const c=sh('python3 -I tools/build_infinity_index.py --check',chk);assert.equal(c.status,0,c.stdout+c.stderr)}assert.equal(sh('python3 -I tools/validate_catalog.py --baseline-ref HEAD~1',chk).status,0);
  assert.ok(filesAt(e).includes('site/data/catalog-revision.json')&&filesAt(e).includes('site/data/infinity-index.json'));
 }finally{e.clean()}
});
test('core catalog build crashes after partly rewriting data (exit 1 behind a pipe): job fails, NOTHING is committed',{skip},()=>{
 const e=make(w=>{fs.writeFileSync(path.join(w,'tools','build_catalog.py'),"import glob,os,sys\nfor f in sorted(glob.glob('site/data/c00*.json'))[:2]: os.remove(f)\nprint('partial')\nsys.exit(1)\n")});
 try{
  const before=e.head(),r=runJob(e);assert.equal(r.ok,false);assert.match(r.failedStep,/Merge/);assert.equal(e.head(),before);
  assert.ok(!r.log.some(x=>/Commit/.test(x.name)),'commit step must not run');assert.ok(!r.log.some(x=>/INFINITY/.test(x.name)),'index step must not run');
 }finally{e.clean()}
});
test('control: the SAME crash under the old no-pipefail shell would have been masked by tee',{skip},()=>{
 const r=cp.spawnSync('bash',['--noprofile','--norc','-e','-c','python3 -c "import sys;sys.exit(1)" | tee /dev/null'],{encoding:'utf8'});assert.equal(r.status,0);
});
test('builder exits 0 but wrote a corrupt shard: validator blocks, NOTHING is committed',{skip},()=>{
 const e=make(w=>{const p=path.join(w,'tools','build_catalog.py');fs.writeFileSync(p,fs.readFileSync(p,'utf8')+"\nopen('site/data/c001.json','w').write('[{\"id\":')\n")});
 try{const before=e.head(),r=runJob(e);assert.equal(r.ok,false);assert.match(r.failedStep,/Verify/);assert.equal(e.head(),before)}finally{e.clean()}
});
test('builder exits 0 but dropped records: validator blocks, NOTHING is committed',{skip},()=>{
 const e=make(w=>{const p=path.join(w,'tools','build_catalog.py');fs.writeFileSync(p,fs.readFileSync(p,'utf8')+`
import json
m=json.load(open('site/data/manifest.json'));f='site/data/'+m['shards'][0]['f'];rows=json.load(open(f));json.dump(rows[:-5],open(f,'w'),separators=(',',':'))
`)});
 try{const before=e.head(),r=runJob(e);assert.equal(r.ok,false);assert.match(r.failedStep,/Verify/);assert.equal(e.head(),before)}finally{e.clean()}
});

test('builder exits 0 but silently replaces one of two shared-id records (same count): validator blocks, NOTHING is committed',{skip},()=>{
 const e=make(w=>{const p=path.join(w,'tools','build_catalog.py');fs.writeFileSync(p,fs.readFileSync(p,'utf8')+`
import json
m=json.load(open('site/data/manifest.json'));seen={}
for s in m['shards']+m['lessonShards']:
    f='site/data/'+s['f'];rows=json.load(open(f))
    for i,r in enumerate(rows):
        k=r.get('id');u=r.get('url')
        if k in seen and seen[k]!=u and u:
            rows[i]=dict(r,id='synthetic-unique',url='https://example.invalid/x');json.dump(rows,open(f,'w'),separators=(',',':'));raise SystemExit(0)
        seen.setdefault(k,u)
`)});
 try{const before=e.head(),r=runJob(e);assert.equal(r.ok,false);assert.match(r.failedStep,/Verify/);assert.match(r.log.at(-1).out,/missing or have a changed url/);assert.equal(e.head(),before)}finally{e.clean()}
});
test('index-only failure after a valid catalog: new record IS committed, stale revision/index are NOT',{skip},()=>{
 const e=make(w=>{fs.writeFileSync(path.join(w,'tools','build_infinity_index.py'),'import sys\nsys.exit(1)\n')});
 try{
  const n0=recCount(e),before=e.head(),r=runJob(e);assert.ok(r.ok,JSON.stringify(r.log.map(x=>[x.name,x.status,x.out.slice(-200)])));
  assert.notEqual(e.head(),before);assert.equal(recCount(e),n0+1);
  assert.ok(!filesAt(e).includes('site/data/catalog-revision.json'));assert.ok(!filesAt(e).includes('site/data/infinity-index.json'));
 }finally{e.clean()}
});
test('index built but fails its own --check: stale files removed, catalog still committed',{skip},()=>{
 const e=make(w=>{const p=path.join(w,'tools','build_infinity_index.py');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace("print('CHECK OK'","print('CHECK FAILED forced'); sys.exit(1); print('CHECK OK'"))});
 try{const before=e.head(),r=runJob(e);assert.ok(r.ok);assert.notEqual(e.head(),before);assert.ok(!filesAt(e).includes('site/data/infinity-index.json'))}finally{e.clean()}
});
test('workflow file: concurrency lock, explicit bash, no cancel-in-progress',{skip},()=>{
 const y=JSON.parse(cp.spawnSync('python3',['-I','-c','import yaml,json;print(json.dumps(yaml.safe_load(open(".github/workflows/harvest.yml"))))'],{cwd:ROOT,encoding:'utf8'}).stdout);
 assert.equal(y.concurrency.group,'harvest-catalog');assert.equal(y.concurrency['cancel-in-progress'],false);assert.equal(y.jobs.harvest.defaults.run.shell,'bash');
 assert.ok(y[true].schedule&&y[true].workflow_dispatch!==undefined,'weekly schedule and manual dispatch preserved');
});
