'use strict';
// Shared helpers: load the real catalog from disk and run the real V1.2 worker inside a vm sandbox with a filesystem fetch shim.
const fs=require('fs'),path=require('path'),vm=require('vm');
const DATA=path.join(__dirname,'..','..','..','data');
const V12=path.join(__dirname,'..');
const readJson=f=>JSON.parse(fs.readFileSync(path.join(DATA,f),'utf8'));
function fakeResponse(body,headers={}){const buf=Buffer.isBuffer(body)?body:Buffer.from(body,'utf8');return {ok:true,status:200,headers:{get:k=>headers[k.toLowerCase()]||null},text:async()=>buf.toString('utf8'),json:async()=>JSON.parse(buf.toString('utf8')),arrayBuffer:async()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)}}
// files: {name: string|Buffer} overrides real data; missing: Set of names that 404; failTimes: {name:n} fail with a network error the first n times.
function runWorker(params,{files={},missing=new Set(),failTimes={},log=[]}={}){
 return new Promise(resolve=>{
  const messages=[],failed={};
  const ctx={console,setTimeout,clearTimeout,URL,TextDecoder,TextEncoder,Promise,JSON,Math,Date,Object,Array,Set,Map,RegExp,Number,String,Error,Uint8Array,ArrayBuffer,crypto:require('crypto').webcrypto,atob:s=>Buffer.from(s,'base64').toString('binary'),
   fetch:async url=>{const name=String(url).replace(/^.*\//,'');log.push(name);
    if(failTimes[name]&&(failed[name]=(failed[name]||0)+1)<=failTimes[name])throw new TypeError('network error');
    if(missing.has(name))return {ok:false,status:404,headers:{get:()=>null},json:async()=>{throw Error('404')}};
    const body=name in files?files[name]:fs.readFileSync(path.join(DATA,name));return fakeResponse(body)}};
  ctx.self=ctx;ctx.globalThis=ctx;
  ctx.postMessage=m=>{messages.push(m);if(m.type==='result'||m.type==='error')resolve({messages,final:m})};
  ctx.importScripts=(...fs_)=>{for(const f of fs_)vm.runInContext(fs.readFileSync(path.join(f.startsWith('../')?path.join(V12,'..'):V12,f.replace(/^\.\.\//,'')),'utf8'),ctx,{filename:f})};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(V12,'kf-worker.js'),'utf8'),ctx,{filename:'kf-worker.js'});
  ctx.onmessage({data:{sleep:()=>Promise.resolve(),...params}});
 });
}
module.exports={DATA,V12,readJson,runWorker,fakeResponse};
