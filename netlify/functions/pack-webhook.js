// Square webhook: payment completed -> record pack once -> email the access code.
// Only orders created by pack-checkout.js (marked in order metadata) are accepted.
// A failed email returns 502 so Square redelivers; the same code is re-derived, never stored.
'use strict';
const P=require('../lib/packs.js');
const reply=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(data)});
const log=(level,msg,extra)=>console[level]('[genesis-pack] '+msg+(extra?' '+JSON.stringify(extra):''));
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{6,80}$/.test(v)?v:null;

const make=(deps={})=>async(event)=>{
 const env=deps.env||process.env,fetchImpl=deps.fetch||fetch;
 if(event.httpMethod!=='POST')return reply(405,{error:'POST required.'});
 const signing=env.GENESIS_EXTREME_SIGNING_KEY,db=P.database(env,fetchImpl);
 if(!env.SQUARE_WEBHOOK_SIGNATURE_KEY||!env.SQUARE_WEBHOOK_URL||!env.SQUARE_ACCESS_TOKEN||!env.RESEND_API_KEY||!env.GENESIS_PACK_FROM||!signing||signing.length<32||!db){
  log('error','not configured');return reply(503,{error:'Packs are not configured.'});
 }
 const raw=event.isBase64Encoded?Buffer.from(event.body||'','base64').toString('utf8'):String(event.body||'');
 if(raw.length>200000)return reply(413,{error:'Too large.'});
 const sig=event.headers?.['x-square-hmacsha256-signature']||event.headers?.['X-Square-Hmacsha256-Signature']||'';
 if(!P.squareSignatureValid(env.SQUARE_WEBHOOK_SIGNATURE_KEY,env.SQUARE_WEBHOOK_URL,raw,sig))return reply(401,{error:'Bad signature.'});
 let evt;try{evt=JSON.parse(raw)}catch{return reply(400,{error:'Bad JSON.'})}
 const type=String(evt?.type||'');
 try{
  if(type==='refund.created'||type==='refund.updated'){
   const r=evt.data?.object?.refund,paymentId=safeId(r?.payment_id);
   if(!paymentId||!['PENDING','COMPLETED'].includes(r?.status))return reply(200,{ignored:true});
   // Only a full refund of the pack price removes the remaining runs.
   if(!(r.amount_money?.amount>=P.PACK.cents)||r.amount_money.currency!==P.PACK.currency){log('warn','partial refund ignored',{paymentId});return reply(200,{ignored:'partial'})}
   const out=await db.revoke(paymentId);
   log('info','refund processed',{paymentId,found:!!out?.found,runsRemoved:out?.runs_removed});
   return reply(200,{ok:true});
  }
  if(type!=='payment.updated'&&type!=='payment.created')return reply(200,{ignored:true});
  const p=evt.data?.object?.payment,paymentId=safeId(p?.id),orderId=safeId(p?.order_id);
  if(!p||p.status!=='COMPLETED'||!paymentId||!orderId)return reply(200,{ignored:true});
  const total=p.amount_money;
  if(!total||total.currency!==P.PACK.currency||!(total.amount>=P.PACK.cents)){log('warn','payment amount does not match a pack',{paymentId});return reply(200,{ignored:'amount'})}
  // Never trust the webhook body for what was bought: fetch the order from Square.
  const order=(await P.square(env,fetchImpl,'GET','/v2/orders/'+encodeURIComponent(orderId))).order;
  if(order?.id!==orderId)return reply(200,{ignored:'order'});
  const email=P.packOrderEmail(order);
  if(!email)return reply(200,{ignored:'not-a-pack-order'}); // donations and other sales land here
  const code=P.deriveCode(signing,paymentId),hash=P.hashCode(signing,code);
  const row=await db.issue(paymentId,hash,email,total.amount,total.currency);
  if(!row||row.hash_match!==true){log('error','stored pack does not match derived code (was the signing key changed?)',{paymentId});return reply(500,{error:'Code mismatch.'})}
  if(row.revoked){log('warn','payment already refunded; not emailing',{paymentId});return reply(200,{ignored:'revoked'})}
  if(row.emailed)return reply(200,{ok:true,duplicate:true});
  await P.sendEmail(env,fetchImpl,email,code,paymentId);
  await db.markEmailed(paymentId);
  log('info','pack issued and emailed',{paymentId});
  return reply(200,{ok:true});
 }catch(e){
  log('error','processing failed: '+String(e?.message||e).slice(0,120));
  return reply(502,{error:'Temporary failure. Please retry.'}); // Square retries non-2xx
 }
};
exports.make=make;
exports.handler=make();
