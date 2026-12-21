// GENESIS Extreme run packs: access codes, database calls, Square checks, email.
// No secrets are stored in this file. All values come from Netlify environment variables.
'use strict';
const {createHmac,timingSafeEqual}=require('node:crypto');

// One product for now. Change here, not in the webhook.
const PACK={name:'GENESIS Extreme - 10 runs',runs:10,cents:500,currency:'USD'};
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols, no I/O/0/1
const CODE_RE=/^OBM[A-HJ-NP-Z2-9]{12}$/;
const hmac=(key,label,value)=>createHmac('sha256',key).update(label+value).digest();

// The code for a payment is derived from the payment id and the server signing key, so a
// webhook retry can re-send the same code without the code ever being stored in plain text.
function deriveCode(signingKey,paymentId){
 const d=hmac(signingKey,'obm-pack-code-v1.',String(paymentId));
 let s='';for(let i=0;i<12;i++)s+=ALPHABET[d[i]&31];
 return 'OBM-'+s.slice(0,4)+'-'+s.slice(4,8)+'-'+s.slice(8,12);
}
// Returns the canonical code (OBM-XXXX-XXXX-XXXX) or null. Case, spaces and hyphens are forgiven.
function parseCode(input){
 if(typeof input!=='string'||input.length>40)return null;
 const c=input.toUpperCase().replace(/[\s-]/g,'');
 if(!CODE_RE.test(c))return null;
 return 'OBM-'+c.slice(3,7)+'-'+c.slice(7,11)+'-'+c.slice(11,15);
}
const hashCode=(signingKey,canonical)=>hmac(signingKey,'obm-pack-hash-v1.',canonical).toString('hex');
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};

// ---- Supabase (service role, RPC only) ----
function database(env,fetchImpl){
 const url=String(env.SUPABASE_URL||'').replace(/\/+$/,''),key=String(env.SUPABASE_SERVICE_ROLE_KEY||'');
 if(!/^https:\/\/[a-z0-9-]{8,40}\.supabase\.co$/.test(url)||key.length<20)return null;
 const f=fetchImpl||fetch;
 async function rpc(fn,args){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);
  try{
   const headers={'Content-Type':'application/json',apikey:key};
   if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key; // legacy JWT keys only
   const r=await f(url+'/rest/v1/rpc/'+fn,{method:'POST',headers,body:JSON.stringify(args),signal:c.signal});
   if(!r.ok)throw new Error('database '+fn+' '+r.status);
   const text=await r.text();return text?JSON.parse(text):null;
  }finally{clearTimeout(t)}
 }
 return{
  issue:(paymentId,hash,email,amount,currency)=>rpc('genesis_issue_pack',{p_payment_id:paymentId,p_code_hash:hash,p_email:email,p_runs:PACK.runs,p_amount_cents:amount,p_currency:currency}),
  markEmailed:paymentId=>rpc('genesis_mark_emailed',{p_payment_id:paymentId}),
  revoke:paymentId=>rpc('genesis_revoke_pack',{p_payment_id:paymentId}),
  startRun:(hash,runId,phases,cap)=>rpc('genesis_start_run',{p_code_hash:hash,p_run_id:runId,p_phases:phases,p_daily_cap:cap}),
  claim:(runId,hash,step)=>rpc('genesis_claim_phase',{p_run_id:runId,p_code_hash:hash,p_step:step}),
  release:(runId,step)=>rpc('genesis_release_phase',{p_run_id:runId,p_step:step}),
  refund:(runId,hash)=>rpc('genesis_refund_run',{p_run_id:runId,p_code_hash:hash})
 };
}
const dailyCap=env=>{const n=Number.parseInt(env.GENESIS_DAILY_RUN_CAP,10);return Number.isInteger(n)&&n>=1&&n<=10000?n:300};

// ---- Square ----
function squareSignatureValid(signatureKey,notificationUrl,rawBody,header){
 if(!signatureKey||!notificationUrl||typeof header!=='string'||!header)return false;
 const expected=createHmac('sha256',signatureKey).update(notificationUrl+rawBody).digest('base64');
 return same(expected,header);
}
const squareBase=env=>env.SQUARE_ENVIRONMENT==='sandbox'?'https://connect.squareupsandbox.com':'https://connect.squareup.com';
async function square(env,fetchImpl,method,path,body){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);
 try{
  const r=await (fetchImpl||fetch)(squareBase(env)+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.SQUARE_ACCESS_TOKEN},body:body?JSON.stringify(body):undefined,signal:c.signal});
  if(!r.ok)throw new Error('square '+path.split('/')[2]+' '+r.status);
  return await r.json();
 }finally{clearTimeout(t)}
}
// An order is a pack order only if our own checkout function created it.
function packOrderEmail(order){
 const li=order?.line_items;
 if(!order||order.metadata?.genesis_pack!=='1'||!Array.isArray(li)||li.length!==1)return null;
 const x=li[0];
 if(x.name!==PACK.name||x.quantity!=='1'||x.base_price_money?.amount!==PACK.cents||x.base_price_money?.currency!==PACK.currency)return null;
 return validEmail(order.metadata.email);
}
function validEmail(e){
 if(typeof e!=='string')return null;const s=e.trim();
 return s.length<=254&&/^[^\s@<>()"',;:\\]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(s)?s:null;
}

// ---- Resend ----
const SUPPORT_EMAIL='Onebrotherhoodmovement@gmail.com';
function emailContent(code,siteUrl){
 const lines=[
  'Thank you for supporting GENESIS Extreme.',
  '',
  'Your access code:',
  code,
  '',
  'It includes '+PACK.runs+' runs. A run is one research question taken through three AI passes (a cited web search, if you choose it, is part of the same run).',
  '',
  'How to use it',
  '1. Open '+siteUrl+'/genesis/ and go to Settings.',
  '2. Paste the code under "Server access code" and press Apply access code.',
  '3. On Genesis command, choose Extreme Intelligence, tick the consent box and press Initiate Genesis.',
  '',
  'Good to know',
  '- A run is counted when it starts. If the first AI pass fails, the run is returned to you (up to two times per code).',
  '- Treat the code like a password. Anyone who has it can use the remaining runs.',
  '- Results are speculative research proposals, not verified inventions.',
  '- Free Local Intelligence stays available to everyone.',
  '',
  'Questions, a lost code or a refund (7 days, if no run is used): '+SUPPORT_EMAIL,
  'Terms, refund policy and privacy notice: '+siteUrl+'/genesis/terms/',
  '',
  'One Brotherhood Movement'
 ];
 const text=lines.join('\n');
 const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const html='<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:520px;margin:auto;color:#1a1a1a;line-height:1.5"><p>Thank you for supporting GENESIS Extreme.</p><p style="margin:18px 0 4px">Your access code</p><p style="font:600 22px/1.3 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;background:#f3f1e8;border-radius:8px;padding:14px 16px;margin:0">'+esc(code)+'</p><p>It includes <b>'+PACK.runs+' runs</b>. A run is one research question taken through three AI passes (a cited web search, if you choose it, is part of the same run).</p><p><b>How to use it</b></p><ol><li>Open <a href="'+esc(siteUrl)+'/genesis/">'+esc(siteUrl)+'/genesis/</a> and go to Settings.</li><li>Paste the code under &ldquo;Server access code&rdquo; and press Apply access code.</li><li>On Genesis command, choose Extreme Intelligence, tick the consent box and press Initiate Genesis.</li></ol><p><b>Good to know</b></p><ul><li>A run is counted when it starts. If the first AI pass fails, the run is returned to you (up to two times per code).</li><li>Treat the code like a password. Anyone who has it can use the remaining runs.</li><li>Results are speculative research proposals, not verified inventions.</li><li>Free Local Intelligence stays available to everyone.</li></ul><p>Questions, a lost code or a refund (7 days, if no run is used): <a href="mailto:'+SUPPORT_EMAIL+'">'+SUPPORT_EMAIL+'</a><br>Terms, refund policy and privacy notice: <a href="'+esc(siteUrl)+'/genesis/terms/">'+esc(siteUrl)+'/genesis/terms/</a></p><p style="color:#666">One Brotherhood Movement</p></div>';
 return{subject:'Your GENESIS Extreme access code',text,html};
}
async function sendEmail(env,fetchImpl,to,code,paymentId){
 const siteUrl=String(env.GENESIS_SITE_URL||'https://obmworld.org').replace(/\/+$/,'');
 const m=emailContent(code,siteUrl),c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
 try{
  const body={from:env.GENESIS_PACK_FROM,to:[to],subject:m.subject,text:m.text,html:m.html};
  if(env.GENESIS_PACK_REPLY_TO)body.reply_to=env.GENESIS_PACK_REPLY_TO;
  const r=await (fetchImpl||fetch)('https://api.resend.com/emails',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_API_KEY,'Idempotency-Key':'genesis-pack-'+paymentId},body:JSON.stringify(body),signal:c.signal});
  if(!r.ok)throw new Error('resend '+r.status);
 }finally{clearTimeout(t)}
}
const SITE_ORIGIN_RE=/^https:\/\/(?:[a-z0-9-]+\.)*(?:obmworld\.org|netlify\.app)$/;
function siteOrigin(env,headers){
 const o=String(headers?.origin||'');
 if(SITE_ORIGIN_RE.test(o))return o;
 return String(env.GENESIS_SITE_URL||'https://obmworld.org').replace(/\/+$/,'');
}
module.exports={PACK,deriveCode,parseCode,hashCode,same,database,dailyCap,squareSignatureValid,square,packOrderEmail,validEmail,sendEmail,emailContent,siteOrigin};
