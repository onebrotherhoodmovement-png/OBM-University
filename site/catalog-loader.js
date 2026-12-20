/* OBM University catalog loader: fetches compact data shards, rebuilds full listings, then starts the site. */
(async()=>{
const status=document.getElementById('resultCount');
const say=t=>{if(status)status.textContent=t};
try{
say('Loading the free learning catalog…');
const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.json()});
const m=await get('data/manifest.json');
const [T,...shards]=await Promise.all([get('data/'+m.templates),...m.shards.map(s=>get('data/'+s.f))]);
const C=[];
for(const sh of shards)for(const r of sh){
  const o=Object.assign({},T[r.T],r);
  delete o.T;
  if(o.s){o.source=o.url;delete o.s}
  C.push(o);
}
window.OBMU_COURSES=C;window.OBMU_SCHOOLS=m.schools;
}catch(e){
  console.error(e);
  say('The catalog could not be loaded. Please refresh the page or try again later.');
  return;
}
const s=document.createElement('script');s.src='university.js';document.body.append(s);
})();
