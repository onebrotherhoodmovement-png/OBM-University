/* OBM INFINITY V1.2 · Result cache (IndexedDB, on this device only).
   Key = search settings + catalog fingerprint, so a changed catalog never serves old results. Entries expire after 6 hours.
   Every operation fails soft: if storage is blocked (private mode, quota) the search simply runs without a cache. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const DB='obmu-infinity-v12',STORE='results',TTL=6*3600*1000,MAX=30;
function open(){return new Promise((res,rej)=>{if(!root.indexedDB)return rej(new Error('no idb'));const r=root.indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'k'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'))})}
const wrap=(req)=>new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)});
async function get(k,now=Date.now()){
 try{const db=await open();const e=await wrap(db.transaction(STORE).objectStore(STORE).get(k));db.close();
  if(e&&now-e.t<TTL)return e.v;return null}catch{return null}
}
async function put(k,v,now=Date.now()){
 try{const db=await open();const tx=db.transaction(STORE,'readwrite'),st=tx.objectStore(STORE);
  st.put({k,v,t:now});
  const all=await wrap(st.getAll());
  if(all.length>MAX)all.sort((a,b)=>a.t-b.t).slice(0,all.length-MAX).forEach(x=>st.delete(x.k));
  await new Promise(r=>{tx.oncomplete=r;tx.onerror=r;tx.onabort=r});db.close();return true}catch{return false}
}
async function clear(){try{const db=await open();await wrap(db.transaction(STORE,'readwrite').objectStore(STORE).clear());db.close();return true}catch{return false}}
const api={get,put,clear,TTL};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.cache=api;
})(typeof self==='object'?self:globalThis);
