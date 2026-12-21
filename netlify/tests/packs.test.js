// Run-pack tests. Square, Resend and OpenAI are stubbed; no network, no real money, no real keys.
// Database tests run the real migration SQL on a local throwaway Postgres:
//   PACKS_TEST_PSQL="psql -h /tmp/pgtest -p 54329 -U pgtest -d packs_test" node --test netlify/tests/
// Without PACKS_TEST_PSQL the database-backed tests are skipped (not passed).
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHmac,randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const P=require('../lib/packs.js'),X=require('../lib/extreme-core.js');
const extreme=require('../functions/extreme.js'),webhook=require('../functions/pack-webhook.js'),checkout=require('../functions/pack-checkout.js');

const PSQL=process.env.PACKS_TEST_PSQL?process.env.PACKS_TEST_PSQL.split(/\s+/):null;
const SKIP=PSQL?false:'set PACKS_TEST_PSQL to run database-backed tests';
const OWNER='owner-test-code-0123456789',SIGN='S'.repeat(8)+'k'.repeat(8)+'0123456789abcdef0123456789abcdef',SBURL='https://testproject12.supabase.co';
const WH_URL='https://obmworld.org/.netlify/functions/pack-webhook',WH_KEY='wh-signature-key-for-tests';
const ENV={OPENAI_API_KEY:'sk-test-not-a-real-key-000000',GENESIS_ACCESS_TOKEN:OWNER,GENESIS_EXTREME_SIGNING_KEY:SIGN,GENESIS_EXTREME_MODEL:'test-model',SUPABASE_URL:SBURL,SUPABASE_SERVICE_ROLE_KEY:'sb_secret_test_key_value_0123456789',
 SQUARE_ACCESS_TOKEN:'sq-test-token',SQUARE_LOCATION_ID:'LOC123',SQUARE_WEBHOOK_SIGNATURE_KEY:WH_KEY,SQUARE_WEBHOOK_URL:WH_URL,RESEND_API_KEY:'re_test_key',GENESIS_PACK_FROM:'GENESIS <genesis@example.org>',GENESIS_PACKS_ENABLED:'1'};

// ---- database stub: PostgREST RPC -> psql ----
const q=v=>typeof v==='number'?String(v):'$t$'+String(v)+'$t$';
const sql=text=>execFileSync(PSQL[0],[...PSQL.slice(1),'-v','ON_ERROR_STOP=1','-At','-q','-c',text],{encoding:'utf8'}).trim();
function resetDb(){sql('truncate public.genesis_runs, public.genesis_daily, public.genesis_packs cascade')}

// ---- outbound stub router ----
function sampleExplore(){return{candidates:[1,2,3,4,5,6].map(i=>({title:'Concept '+i,mechanism:'Mechanism '+i,disciplines:['Physics','Biology'],assumption:'Assumption '+i,test:'Test '+i,tradeoff:'Tradeoff '+i})),assumptions:['a1','a2'],questions:['q1','q2','q3'],unknowns:['u1','u2']}}
function sampleCritique(){return{reviews:[1,2,3,4,5,6].map(i=>({id:'C'+i,verdict:i===6?'reject':'retain',critique:'c',missingEvidence:'m',saferAlternative:'s'})),comparison:'cmp',blindSpots:['b1','b2'],disagreements:['d1']}}
function sampleSynth(){return{title:'Test proposal',chosenIds:['C1'],decision:'prototype',proposal:'p',mechanism:'m',noveltyCaveat:'n',revisionLog:['r1','r2'],predictions:['p1','p2'],experiment:{baseline:'b',variables:'v',control:'c',outcome:'o',stopConditions:'s',limits:'l'},nextSteps:['n1','n2'],risks:'r',stages:[1,2,3,4,5].map(i=>({body:'stage '+i}))}}
function router(opts={}){
 const calls=[];
 const fn=async(url,init={})=>{
  const u=String(url),body=init.body?JSON.parse(init.body):null;calls.push({url:u,body,headers:init.headers||{}});
  const json=(status,data)=>({ok:status<400,status,text:async()=>JSON.stringify(data),json:async()=>data});
  if(u==='https://api.openai.com/v1/responses'){
   const n=calls.filter(c=>c.url===u).length;
   if(opts.openaiFail&&opts.openaiFail(n))return json(500,{error:{type:'server_error',message:'boom '+ENV.OPENAI_API_KEY}});
   const dev=body.input[0].content,out=dev.includes('Recursive Intelligence')&&dev.includes('chosenIds')?sampleSynth():dev.includes('Collective Reasoning')?sampleCritique():sampleExplore();
   return json(200,{status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(out)}]}]});
  }
  if(u.startsWith(SBURL+'/rest/v1/rpc/')){
   const fnName=u.slice((SBURL+'/rest/v1/rpc/').length);
   const args=Object.entries(body).map(([k,v])=>k+' => '+q(v)).join(', ');
   const out=sql('select public.'+fnName+'('+args+')');return{ok:true,status:200,text:async()=>out||'null'};
  }
  if(u.startsWith('https://connect.squareup.com/v2/orders/')){return opts.order?json(200,{order:opts.order}):json(404,{})}
  if(u==='https://connect.squareup.com/v2/online-checkout/payment-links')return json(200,{payment_link:{url:'https://square.link/u/abc123'}});
  if(u==='https://api.resend.com/emails'){return opts.resendFail&&opts.resendFail()?json(500,{}):json(200,{id:'em_1'})}
  throw new Error('unexpected outbound call '+u);
 };
 fn.calls=calls;fn.count=pre=>calls.filter(c=>c.url.startsWith(pre)).length;return fn;
}
function useEnv(extra={}){for(const k of [...Object.keys(ENV),'GENESIS_DAILY_RUN_CAP','GENESIS_RESEARCH_MODEL'])delete process.env[k];Object.assign(process.env,ENV,extra)}
const ev=(token,body)=>({httpMethod:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify(body)});
const call=async(token,body)=>{const r=await extreme.handler(ev(token,body));return{status:r.statusCode,data:JSON.parse(r.body)}};
const goodOrder=(over={})=>({id:'ORDabc123XYZ',metadata:{genesis_pack:'1',email:'buyer@example.com'},line_items:[{name:P.PACK.name,quantity:'1',base_price_money:{amount:500,currency:'USD'}}],...over});
const payEvent=(over={})=>({type:'payment.updated',data:{object:{payment:{id:'PAYabc123XYZ',order_id:'ORDabc123XYZ',status:'COMPLETED',amount_money:{amount:500,currency:'USD'},...over}}}});
const signed=evt=>{const raw=JSON.stringify(evt);return{httpMethod:'POST',headers:{'x-square-hmacsha256-signature':createHmac('sha256',WH_KEY).update(WH_URL+raw).digest('base64')},body:raw}};
async function buy(f,paymentId='PAYabc123XYZ'){
 const r=await webhook.make({env:process.env,fetch:f})(signed(payEvent({id:paymentId})));
 const mail=f.calls.filter(c=>c.url==='https://api.resend.com/emails').at(-1);
 return{r,code:mail&&/OBM-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/.exec(mail.body.text)?.[0],mail};
}
const input={challenge:'Clean drinking water for rural communities',domain:'auto',constraint:'Low cost'};
// Drive the real client pipeline (three requests) against the handler.
const runClient=(token,web=false)=>X.run({input:{...input,web},token,send:async(body,tok)=>{const r=await call(tok,body);if(r.status!==200){const e=new Error(r.data.error);e.status=r.status;throw e}return r.data}});

test('code format, derivation and parsing',()=>{
 const c=P.deriveCode(SIGN,'PAYabc123XYZ');
 assert.match(c,/^OBM-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
 assert.equal(c,P.deriveCode(SIGN,'PAYabc123XYZ'));assert.notEqual(c,P.deriveCode(SIGN,'PAYother'));assert.notEqual(c,P.deriveCode('x'.repeat(40),'PAYabc123XYZ'));
 assert.equal(P.parseCode(c.toLowerCase().replace(/-/g,' ')),c);
 for(const bad of['','OBM-0000-0000-0000','OBM-ABCD-EFGH','owner-test-code-0123456789',null,'OBM-'+'A'.repeat(60)])assert.equal(P.parseCode(bad),null);
 assert.notEqual(P.hashCode(SIGN,c),c);assert.equal(P.hashCode(SIGN,c).length,64);
});
test('square signature check',()=>{
 const raw='{"a":1}',good=createHmac('sha256',WH_KEY).update(WH_URL+raw).digest('base64');
 assert.ok(P.squareSignatureValid(WH_KEY,WH_URL,raw,good));
 assert.ok(!P.squareSignatureValid(WH_KEY,WH_URL,raw+' ',good));assert.ok(!P.squareSignatureValid('other',WH_URL,raw,good));assert.ok(!P.squareSignatureValid(WH_KEY,WH_URL,raw,''));assert.ok(!P.squareSignatureValid(WH_KEY,WH_URL,raw,undefined));
});
test('checkout: off by default, validates email, sends buyer email in order metadata',async()=>{
 useEnv({GENESIS_PACKS_ENABLED:''});let f=router();
 assert.equal(JSON.parse((await checkout.make({env:process.env,fetch:f})({httpMethod:'GET',headers:{}})).body).enabled,false);
 assert.equal((await checkout.make({env:process.env,fetch:f})({httpMethod:'POST',headers:{},body:'{}'})).statusCode,503);
 useEnv();f=router();const h=checkout.make({env:process.env,fetch:f});
 for(const bad of['','nope','a@b','x y@z.com',null])assert.equal((await h({httpMethod:'POST',headers:{},body:JSON.stringify({email:bad})})).statusCode,400);
 assert.equal((await h({httpMethod:'POST',headers:{origin:'https://evil.example'},body:JSON.stringify({email:'a@b.co'})})).statusCode,403);
 assert.deepEqual(JSON.parse((await h({httpMethod:'GET',headers:{}})).body),{enabled:true,runs:10,price:'$5'});
 assert.equal((await h({httpMethod:'PUT',headers:{}})).statusCode,405);
 assert.equal(f.calls.length,0,'no Square call for rejected requests');
 const r=await h({httpMethod:'POST',headers:{origin:'https://obmworld.org'},body:JSON.stringify({email:'buyer@example.com'})});
 assert.equal(r.statusCode,200);assert.equal(JSON.parse(r.body).url,'https://square.link/u/abc123');
 const sent=f.calls[0].body;
 assert.equal(sent.order.metadata.email,'buyer@example.com');assert.equal(sent.order.metadata.genesis_pack,'1');
 assert.equal(sent.order.line_items[0].base_price_money.amount,500);assert.equal(sent.checkout_options.redirect_url,'https://obmworld.org/genesis/?pack=thanks');
 assert.equal(f.calls[0].headers.Authorization,'Bearer sq-test-token');
});

test('webhook: pays once, emails the code once, rejects forgeries and non-pack sales',{skip:SKIP},async()=>{
 useEnv();resetDb();let f=router({order:goodOrder()});
 const h=webhook.make({env:process.env,fetch:f});
 const forged=await h({httpMethod:'POST',headers:{'x-square-hmacsha256-signature':'bad'},body:JSON.stringify(payEvent())});
 assert.equal(forged.statusCode,401);assert.equal(f.calls.length,0);
 const {r,code,mail}=await buy(f);
 assert.equal(r.statusCode,200);assert.match(code,/^OBM-/);assert.equal(code,P.deriveCode(SIGN,'PAYabc123XYZ'));
 assert.deepEqual(mail.body.to,['buyer@example.com']);assert.equal(mail.headers['Idempotency-Key'],'genesis-pack-PAYabc123XYZ');
 assert.equal(sql("select runs_remaining||'/'||(emailed_at is not null)||'/'||(code_hash='"+P.hashCode(SIGN,code)+"') from public.genesis_packs"),'10/true/true');
 assert.ok(!sql('select * from public.genesis_packs').includes(code),'plain code is never stored');
 const again=await buy(f);assert.equal(again.r.statusCode,200);assert.equal(f.count('https://api.resend.com'),1,'duplicate delivery sends no second email');
 // a donation (no pack metadata) and a wrong price are ignored
 f=router({order:goodOrder({metadata:{}})});assert.equal((await buy(f,'PAYdonation1')).r.statusCode,200);assert.equal(f.count('https://api.resend.com'),0);
 f=router({order:goodOrder({line_items:[{name:'Donation',quantity:'1',base_price_money:{amount:500,currency:'USD'}}]})});await buy(f,'PAYdonation2');assert.equal(f.count('https://api.resend.com'),0);
 f=router({order:goodOrder()});const cheap=await webhook.make({env:process.env,fetch:f})(signed(payEvent({id:'PAYcheap0001',amount_money:{amount:100,currency:'USD'}})));assert.equal(cheap.statusCode,200);assert.equal(f.count('https://api.resend.com'),0);
 const pending=await webhook.make({env:process.env,fetch:f})(signed(payEvent({id:'PAYpending01',status:'APPROVED'})));assert.equal(pending.statusCode,200);assert.equal(f.calls.length,0);
 assert.equal(sql('select count(*) from public.genesis_packs'),'1');
});
test('webhook: a failed email returns 502 and a retry sends the same code',{skip:SKIP},async()=>{
 useEnv();resetDb();let fail=true;const f=router({order:goodOrder(),resendFail:()=>fail});
 const first=await buy(f);assert.equal(first.r.statusCode,502);
 assert.equal(sql('select emailed_at is null from public.genesis_packs'),'t');
 fail=false;const second=await buy(f);assert.equal(second.r.statusCode,200);
 assert.equal(first.code,second.code);assert.equal(sql('select emailed_at is not null from public.genesis_packs'),'t');
});
test('webhook: full refund removes remaining runs, partial refund does not',{skip:SKIP},async()=>{
 useEnv();resetDb();const f=router({order:goodOrder()});await buy(f);
 const h=webhook.make({env:process.env,fetch:f}),ref=a=>signed({type:'refund.updated',data:{object:{refund:{payment_id:'PAYabc123XYZ',status:'COMPLETED',amount_money:{amount:a,currency:'USD'}}}}});
 await h(ref(100));assert.equal(sql('select runs_remaining from public.genesis_packs'),'10');
 await h(ref(500));assert.equal(sql("select runs_remaining||'/'||revoked from public.genesis_packs"),'0/true');
});

test('pack code runs a full Extreme run, counted once, with owner path unchanged',{skip:SKIP},async()=>{
 useEnv();resetDb();let f=router({order:goodOrder()});const {code}=await buy(f);
 global.fetch=f;
 const lower=code.toLowerCase();
 const report=await runClient(lower);
 assert.equal(report.final.decision,'prototype');
 assert.equal(f.count('https://api.openai.com'),3);
 assert.equal(sql('select runs_remaining from public.genesis_packs'),'9');
 assert.equal(sql("select phases_done||'/'||phases_total||'/'||status from public.genesis_runs"),'3/3/active');
 const dbBefore=f.count(SBURL);await runClient(OWNER);
 assert.equal(f.count(SBURL),dbBefore,'owner runs never touch the database');assert.equal(sql('select runs_remaining from public.genesis_packs'),'9');
});
test('pack: continuation replay, other code, and malformed/unknown codes',{skip:SKIP},async()=>{
 useEnv();resetDb();let f=router({order:goodOrder()});const a=(await buy(f)).code;await buy(f,'PAYsecond0002');const b=P.deriveCode(SIGN,'PAYsecond0002');
 global.fetch=f;
 const s=await call(a,{action:'start',context:input});assert.equal(s.status,200);assert.equal(s.data.runsLeft,9);
 const n1=await call(a,{action:'next',session:s.data.session});assert.equal(n1.status,200);
 const openai=f.count('https://api.openai.com');
 const replay=await call(a,{action:'next',session:s.data.session});assert.equal(replay.status,409);assert.equal(f.count('https://api.openai.com'),openai,'replay costs nothing');
 const s2=await call(a,{action:'start',context:input}),stolen=await call(b,{action:'next',session:s2.data.session});assert.equal(stolen.status,409);
 for(const bad of['OBM-ZZZZ-ZZZZ-ZZZZ','garbage','OBM-0O0O-1I1I-0O0O'])assert.equal((await call(bad,{action:'start',context:input})).status,401);
 assert.equal((await call('',{action:'start',context:input})).status,401);
});
test('pack: no runs left, refunded pack, and daily cap stop before any AI call',{skip:SKIP},async()=>{
 useEnv();resetDb();const f=router({order:goodOrder()});const {code}=await buy(f);global.fetch=f;
 sql("update public.genesis_packs set runs_remaining=1");
 assert.equal((await call(code,{action:'start',context:input})).status,200);
 const empty=await call(code,{action:'start',context:input});assert.equal(empty.status,402);
 const ai=f.count('https://api.openai.com');
 sql("update public.genesis_packs set runs_remaining=5");useEnv({GENESIS_DAILY_RUN_CAP:'1'});
 const cap=await call(code,{action:'start',context:input});assert.equal(cap.status,429);assert.equal(sql('select runs_remaining from public.genesis_packs'),'5','capped start uses no run');
 useEnv();sql('update public.genesis_packs set revoked=true');assert.equal((await call(code,{action:'start',context:input})).status,403);
 assert.equal(f.count('https://api.openai.com'),ai,'blocked starts never reached the AI provider');
 assert.equal(ai,1,'only the one successful start reached the AI provider');
});
test('pack: first-pass failure returns the run (twice at most); later failure can be retried',{skip:SKIP},async()=>{
 useEnv();resetDb();let failing=true;const f=router({order:goodOrder(),openaiFail:()=>failing});const {code}=await buy(f);global.fetch=f;
 for(let i=0;i<3;i++)assert.equal((await call(code,{action:'start',context:input})).status,502);
 assert.equal(sql('select runs_remaining||\'/\'||refunds_used from public.genesis_packs'),'9/2','two failures returned, the third is charged (10 - 1)');
 assert.equal(sql("select count(*) from public.genesis_runs where status='refunded'"),'2');
 failing=false;sql('update public.genesis_packs set runs_remaining=10, refunds_used=0');
 const s=await call(code,{action:'start',context:input});assert.equal(s.status,200);
 failing=true;assert.equal((await call(code,{action:'next',session:s.data.session})).status,502);
 failing=false;const retry=await call(code,{action:'next',session:s.data.session});assert.equal(retry.status,200,'same continuation works after a failed step');
 assert.equal(sql('select runs_remaining from public.genesis_packs'),'9');
});
test('pack: web-search runs use four counted steps; no secrets in error responses',{skip:SKIP},async()=>{
 useEnv({GENESIS_RESEARCH_MODEL:'test-model'});resetDb();const f=router({order:goodOrder(),openaiFail:()=>true});const {code}=await buy(f);global.fetch=f;
 const s=await call(code,{action:'start',context:{...input,web:true}});assert.equal(s.status,502);
 const text=JSON.stringify(s.data);for(const secret of[ENV.OPENAI_API_KEY,ENV.SUPABASE_SERVICE_ROLE_KEY,SIGN,code,OWNER])assert.ok(!text.includes(secret),'response leaks a secret');
 assert.equal(sql('select phases_total from public.genesis_runs'),'4');
});
test('pack codes need the database; without it only the owner code works',async()=>{
 useEnv({SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:''});const f=router();global.fetch=f;
 assert.equal((await call(P.deriveCode(SIGN,'PAYx00000001'),{action:'start',context:input})).status,503);
 assert.equal((await call('wrong',{action:'start',context:input})).status,401);
 assert.equal(f.calls.length,0);
});
