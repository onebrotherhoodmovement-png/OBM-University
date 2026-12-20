/* OBM INFINITY V1.2 · Search layer: exact prefilters, a compact shard index and result caching helpers.
   Everything here is an optimization that must never change which records qualify:
   - the text and row prefilters only reject records the V1.1 ranker would also reject (a superset test);
   - the shard index is a Bloom filter (no false negatives), used only in opt-in Fast mode, and only when it was built for the exact SHA-256 catalog revision. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const tokens=s=>String(s||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const normalize=s=>' '+tokens(s).join(' ')+' ';
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

// ---- Matcher: one compiled expression for every term the ranker could match ----
function collectTerms(q){
 const set=new Set();
 for(const t of q.original||[])set.add(t);
 for(const t of q.related||[])set.add(t);
 for(const f of q.facets||[])for(const a of f.anchors||[])set.add(a);
 for(const r of q.recognized||[])for(const a of r.anchors||[])set.add(a);
 return [...set].map(t=>tokens(t)).filter(t=>t.length);
}
function buildMatcher(q){
 const termTokens=collectTerms(q);
 if(!termTokens.length)return {re:null,termTokens,test:()=>true};
 const alts=[...new Set(termTokens.map(t=>t.map(esc).join('[^\\p{L}\\p{N}]+')))].sort((a,b)=>b.length-a.length);
 let re=null;
 // No lookbehind (older Safari): consume one separator character before the term instead.
 try{re=new RegExp('(?:^|[^\\p{L}\\p{N}])(?:'+alts.join('|')+')(?![\\p{L}\\p{N}])','iu')}catch{re=null}
 return {re,termTokens,test:re?s=>re.test(s):()=>true};
}
// JSON escapes (\n, \u00e9 ...) hide word boundaries in raw shard text; turn them into spaces first. Only adds boundaries, so it cannot lose a match.
const ESCAPES=/\\(?:u[0-9a-fA-F]{4}|[nrtbf"\\/])/g;
function textMayMatch(rawText,matcher){return !matcher.re||matcher.re.test(rawText.replace(ESCAPES,' '))}
function rowMayMatch(row,matcher){return !matcher.re||matcher.re.test(row.title||'')||matcher.re.test(row.desc||'')}

// ---- Shard Bloom index (see tools/build_infinity_index.py; the hash below must stay identical) ----
function fnv(str,basis){let h=basis>>>0;for(let i=0;i<str.length;i++){h=(h^str.charCodeAt(i))>>>0;h=Math.imul(h,16777619)>>>0}return h>>>0}
function bloomHas(bytes,m,k,token){
 const h1=fnv(token,0x811c9dc5),h2=(fnv(token,0x9747b28c)|1)>>>0,mask=m-1;
 for(let i=0;i<k;i++){const pos=((h1+Math.imul(i,h2))>>>0)&mask;if(!(bytes[pos>>3]&(1<<(pos&7))))return false}
 return true;
}
// ---- Content-based catalog revision (SHA-256) ----
// catalog-revision.json lists the SHA-256 of the manifest, the templates file and every shard, plus a combined hash.
// File names and record counts are NOT trusted: an in-place edit that keeps the count must still be detected.
async function sha256Hex(buf){
 const subtle=(typeof crypto!=='undefined'&&crypto.subtle)||null;
 if(!subtle)throw new Error('SHA-256 is not available in this browser context');
 const d=await subtle.digest('SHA-256',buf instanceof ArrayBuffer||ArrayBuffer.isView(buf)?buf:new TextEncoder().encode(String(buf)));
 return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function combinedRevision(rev){
 const t=rev.templates,files=rev.files,lines=['manifest.json:'+rev.manifest.sha256,t+':'+files[t].sha256];
 for(const n of Object.keys(files))if(n!==t)lines.push(n+':'+files[n].sha256);
 return sha256Hex(lines.join('\n')+'\n');
}
// Returns {ok:true,rev} or {ok:false,reason}. Never throws on a bad file: a bad revision just disables the index and cache.
async function validateRevision(rev,manifest,manifestSha){
 try{
  if(!rev||rev.format!==2||rev.algorithm!=='sha256'||!rev.files||!rev.manifest)return {ok:false,reason:'No usable catalog revision file.'};
  if(rev.manifest.sha256!==manifestSha)return {ok:false,reason:'The catalog manifest changed after the revision file was published.'};
  if(rev.templates!==manifest.templates||!rev.files[rev.templates])return {ok:false,reason:'Revision file does not list the templates file.'};
  for(const sh of [...(manifest.shards||[]),...(manifest.lessonShards||[])]){const e=rev.files[sh.f];if(!e||e.n!==sh.n||!/^[0-9a-f]{64}$/.test(e.sha256))return {ok:false,reason:'Revision file does not match the manifest file list.'}}
  if(await combinedRevision(rev)!==rev.revision)return {ok:false,reason:'Revision file is not self-consistent.'};
  return {ok:true,rev};
 }catch(e){return {ok:false,reason:'Could not verify the catalog revision ('+e.message+').'}}
}
// An index is accepted only if it was built for exactly this revision.
function decodeIndex(json,rev){
 if(!json||json.format!==2||!json.shards)return {index:null,reason:'No usable index file.'};
 if(!rev||json.revision!==rev.revision)return {index:null,reason:'Index was built for a different catalog revision; reading every catalog file instead.'};
 const shards={};
 for(const [f,s] of Object.entries(json.shards)){const bin=atob(s.b),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);shards[f]={n:s.n,m:s.m,k:s.k,bytes}}
 return {index:{shards},reason:''};
}

// Small files only (manifest + revision). Used by the page to key its result cache before any catalog file is read.
async function loadSignature(fetchFn,base){
 try{
  const mr=await fetchFn(base+'manifest.json',{cache:'no-cache'});if(!mr.ok)return {sig:null,reason:'Manifest unavailable.'};
  const mbuf=await mr.arrayBuffer(),msha=await sha256Hex(mbuf),manifest=JSON.parse(new TextDecoder().decode(mbuf));
  const rr=await fetchFn(base+'catalog-revision.json',{cache:'no-cache'});if(!rr.ok)return {sig:null,reason:'No catalog revision published; results are not cached.'};
  const v=await validateRevision(await rr.json(),manifest,msha);
  return v.ok?{sig:v.rev.revision,reason:''}:{sig:null,reason:v.reason+' Results are not cached.'};
 }catch(e){return {sig:null,reason:'Catalog revision check failed; results are not cached.'}}
}
// Retries a download a couple of times so a dropped connection on a slow network does not fail the whole search.
async function fetchBuffer(fetchFn,url,{retries=2,delay=500,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 let last;
 for(let a=0;a<=retries;a++){
  try{const r=await fetchFn(url,{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status);return await r.arrayBuffer()}
  catch(e){last=e;if(a<retries)await sleep(delay*(a+1)**2)}
 }
 throw last;
}
// A shard can be skipped only if no search term could be present in it. Non-ASCII terms are never skipped (the index stores ASCII tokens).
function shardMayMatch(index,file,termTokens){
 const s=index&&index.shards[file];if(!s||!termTokens.length)return true;
 for(const toks of termTokens){
  if(toks.some(t=>/[^a-z0-9]/.test(t)))return true;
  if(toks.every(t=>bloomHas(s.bytes,s.m,s.k,t)))return true;
 }
 return false;
}

// ---- Result selection beyond the V1.1 limit of 18 ----
function identity(r){try{const u=new URL(r.url);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);return u.href.replace(/\/$/,'')}catch{return r.url}}
const titleKey=r=>normalize(r.provider)+'|'+normalize(r.title);
function selectMore(Fusion,lists,limit,opts){
 limit=Math.max(1,Math.min(36,Number(limit)||12));
 if(limit<=18)return Fusion.select(lists,limit,opts);
 const first=Fusion.select(lists,18,opts);
 const ids=new Set(first.map(identity)),titles=new Set(first.map(titleKey));
 const rest=Object.create(null);
 for(const [k,list] of Object.entries(lists))rest[k]=list.filter(r=>!ids.has(identity(r))&&!titles.has(titleKey(r)));
 return [...first,...Fusion.select(rest,limit-18,opts)];
}
// ---- Cache key: identical searches against an identical catalog can reuse a stored result ----
function cacheKey(params,sig){
 const f=(params.q.facets||[]).map(x=>x.label+':'+(x.anchors||[]).join(',')).join(';');
 return JSON.stringify([params.goal.trim().toLowerCase(),params.level,params.format,params.limit,f,(params.q.original||[]).join(','),sig]);
}
const api={tokens,buildMatcher,collectTerms,textMayMatch,rowMayMatch,bloomHas,fnv,sha256Hex,combinedRevision,validateRevision,loadSignature,fetchBuffer,decodeIndex,shardMayMatch,selectMore,identity,titleKey,cacheKey};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.search=api;
})(typeof self==='object'?self:globalThis);
