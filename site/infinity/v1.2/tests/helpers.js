'use strict';
// Shared helpers: load the real catalog from disk and run the real V1.2 worker inside a vm sandbox with a filesystem fetch shim.
const fs=require('fs'),path=require('path'),vm=require('vm');
const DATA=path.join(__dirname,'..','..','..','data');
const V12=path.join(__dirname,'..');
const readJson=f=>JSON.parse(fs.readFileSync(path.join(DATA,f),'utf8'));
function fakeResponse(body,headers={}){return {ok:true,status:200,headers:{get:k=>headers[k.toLowerCase()]||null},text:async()=>body,json:async()=>JSON.parse(body),arrayBuffer:async()=>new ArrayBuffer(0)}}
// files: {name: string body} overrides; falls back to real data directory. missing: set of names to fail.
function runWorker(params,{files={},missing=new Set(),log=[]}={}){
 return new Promise(resolve=>{
  const messages=[];
  const ctx={console,setTimeout,clearTimeout,URL,TextDecoder,Promise,JSON,Math,Date,Object,Array,Set,Map,RegExp,Number,String,Error,Uint8Array,atob:s=>Buffer.from(s,'base64').toString('binary'),
   fetch:async url=>{const name=String(url).replace(/^.*\//,'');log.push(name);if(missing.has(name))return {ok:false,status:404,headers:{get:()=>null}};
    const body=name in files?files[name]:fs.readFileSync(path.join(DATA,name),'utf8');return fakeResponse(body)}};
  ctx.self=ctx;ctx.globalThis=ctx;
  ctx.postMessage=m=>{messages.push(m);if(m.type==='result'||m.type==='error')resolve({messages,final:m})};
  ctx.importScripts=(...fs_)=>{for(const f of fs_)vm.runInContext(fs.readFileSync(path.join(f.startsWith('../')?path.join(V12,'..'):V12,f.replace(/^\.\.\//,'')),'utf8'),ctx,{filename:f})};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(V12,'kf-worker.js'),'utf8'),ctx,{filename:'kf-worker.js'});
  ctx.onmessage({data:params});
 });
}
module.exports={DATA,V12,readJson,runWorker,fakeResponse};
