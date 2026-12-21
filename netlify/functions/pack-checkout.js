// Creates a Square checkout link for one GENESIS Extreme pack. The buyer's email travels in the
// order metadata so the webhook can email the code. Sales stay off until GENESIS_PACKS_ENABLED=1.
'use strict';
const {randomUUID}=require('node:crypto');
const P=require('../lib/packs.js');
const reply=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},body:JSON.stringify(data)});
const SQUARE_URL=/^https:\/\/(?:[a-z0-9-]+\.)*(?:square\.link|square\.site|squareup\.com|squareupsandbox\.com)\//;

const make=(deps={})=>async(event)=>{
 const env=deps.env||process.env,fetchImpl=deps.fetch||fetch;
 const signing=env.GENESIS_EXTREME_SIGNING_KEY;
 const ready=env.GENESIS_PACKS_ENABLED==='1'&&!!(env.SQUARE_ACCESS_TOKEN&&env.SQUARE_LOCATION_ID&&env.SQUARE_WEBHOOK_SIGNATURE_KEY&&env.SQUARE_WEBHOOK_URL&&env.RESEND_API_KEY&&env.GENESIS_PACK_FROM&&signing&&signing.length>=32&&P.database(env,fetchImpl));
 // The Settings page asks this to decide whether to show the Buy button. No secrets, no side effects.
 if(event.httpMethod==='GET')return reply(200,{enabled:ready,runs:P.PACK.runs,price:'$'+(P.PACK.cents/100)});
 if(event.httpMethod!=='POST')return reply(405,{error:'POST required.'});
 if(env.GENESIS_PACKS_ENABLED!=='1')return reply(503,{error:'Run packs are not on sale yet.'});
 if(!ready)return reply(503,{error:'Run packs are not available right now. Nothing was charged.'});
 const origin=String(event.headers?.origin||event.headers?.Origin||'');
 if(origin&&!/^https:\/\/(?:[a-z0-9-]+\.)*(?:obmworld\.org|netlify\.app)$/.test(origin))return reply(403,{error:'Not allowed from this site.'});
 if(typeof event.body!=='string'||event.body.length>2000)return reply(400,{error:'Invalid request.'});
 let body;try{body=JSON.parse(event.body)}catch{return reply(400,{error:'Invalid request.'})}
 const email=P.validEmail(body?.email);
 if(!email)return reply(400,{error:'Enter a valid email address. Your access code is sent there.'});
 try{
  const site=P.siteOrigin(env,event.headers);
  const out=await P.square(env,fetchImpl,'POST','/v2/online-checkout/payment-links',{
   idempotency_key:randomUUID(),
   order:{location_id:env.SQUARE_LOCATION_ID,line_items:[{name:P.PACK.name,quantity:'1',base_price_money:{amount:P.PACK.cents,currency:P.PACK.currency}}],metadata:{genesis_pack:'1',email}},
   checkout_options:{redirect_url:site+'/genesis/?pack=thanks',ask_for_shipping_address:false},
   pre_populated_data:{buyer_email:email}
  });
  const url=out?.payment_link?.url;
  if(typeof url!=='string'||!SQUARE_URL.test(url))throw new Error('no checkout url');
  return reply(200,{url});
 }catch(e){
  console.error('[genesis-pack] checkout failed: '+String(e?.message||e).slice(0,120));
  return reply(502,{error:'Could not start checkout. Nothing was charged. Please try again.'});
 }
};
exports.make=make;
exports.handler=make();
