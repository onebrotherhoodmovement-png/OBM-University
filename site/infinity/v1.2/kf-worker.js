'use strict';
/* OBM INFINITY V1.2 · catalog search worker.
   Same rules as V1.1 (fresh manifest every search, bounded memory, visible failure instead of partial results),
   plus: exact text/row prefilters, an optional shard index, and adaptive concurrency. */
importScripts('../engine.js','kf-search.js');
let templatesCache=null; // {name, etag, data}
const S=self.KF.search,F=self.Fusion;
self.onmessage=async ({data})=>{
 const t0=Date.now();
 const {q,level,format,limit,useIndex=true,lowPower=false}=data;
 const post=m=>postMessage(m);
 if(!q||!Array.isArray(q.original)||!q.original.length&&!(q.facets||[]).length){post({type:'error',message:'Enter a specific learning objective or subject.'});return}
 // Regular expressions inside q.recognized arrive intact; rebuild defensively if a browser serialized them to plain objects.
 for(const r of q.recognized||[])if(r.exclude&&!(r.exclude instanceof RegExp)&&r.exclude.source)r.exclude=new RegExp(r.exclude.source,r.exclude.flags||'i');
 const base='../../data/';
 const get=async(name,asText)=>{if(!/^[a-zA-Z0-9_-]+\.json$/.test(name))throw Error('Unexpected catalog filename');const r=await fetch(base+name,{cache:'no-cache'});if(!r.ok)throw Error('Catalog file unavailable: '+name);return {res:r,body:asText?await r.text():await r.json()}};
 try{
  const manifest=(await get('manifest.json')).body;
  let templates;
  {const r=await fetch(base+manifest.templates,{cache:'no-cache'});if(!r.ok)throw Error('Catalog file unavailable: '+manifest.templates);const etag=r.headers.get('etag')||'';
   if(templatesCache&&templatesCache.name===manifest.templates&&etag&&templatesCache.etag===etag){templates=templatesCache.data;await r.arrayBuffer()}
   else{templates=await r.json();templatesCache={name:manifest.templates,etag,data:templates}}}
  const all=[...manifest.shards,...(format==='structured'?[]:(manifest.lessonShards||[]))];
  const matcher=S.buildMatcher(q);
  let index=null,indexNote='';
  if(useIndex){try{const r=await fetch(base+'infinity-index.json',{cache:'no-cache'});if(r.ok){const d=S.decodeIndex(await r.json(),manifest);index=d.index;indexNote=d.reason}else indexNote='No shard index published; scanning every catalog file.'}catch{indexNote='Shard index unavailable; scanning every catalog file.'}}
  const shards=[];let skippedIndex=0;
  for(const s of all){if(index&&!S.shardMayMatch(index,s.f,matcher.termTokens)){skippedIndex++;continue}shards.push(s)}
  const records=all.reduce((n,s)=>n+(s.n||0),0);
  const lists=Object.create(null);let done=0,skippedText=0,rowsParsed=0,rowsRanked=0;const mismatches=[];
  const conc=lowPower?2:4;
  post({type:'progress',done:0,total:shards.length,scanned:0,skippedIndex});
  for(let i=0;i<shards.length;i+=conc){
   const batch=shards.slice(i,i+conc);
   const texts=await Promise.all(batch.map(x=>get(x.f,true)));
   for(const [j,{body:text}] of texts.entries()){
    const shard=batch[j];
    if(!S.textMayMatch(text,matcher)){skippedText++}
    else{
     const rows=JSON.parse(text);if(!Array.isArray(rows))throw Error('Invalid catalog shard: '+shard.f);
     if(Number.isInteger(shard.n)&&rows.length!==shard.n)mismatches.push(shard.f);
     for(const row of rows){rowsParsed++;if(!S.rowMayMatch(row,matcher))continue;rowsRanked++;const c=F.decode(row,templates);const r=F.rank(c,q,{level,format});if(r)F.collect(lists,r)}
    }
    done++;
   }
   post({type:'progress',done,total:shards.length,scanned:Math.min(records,done*5000),skippedIndex});
  }
  const picked=S.selectMore(F,lists,limit,{format});
  post({type:'result',records:picked,scanned:records,schools:manifest.schools,version:manifest.version,coverage:F.summarize(picked,q),audioCount:picked.filter(r=>r.audio).length,mismatches,
   stats:{recordsTotal:records,shardsTotal:all.length,shardsFetched:shards.length,skippedByIndex:skippedIndex,skippedByText:skippedText,rowsParsed,rowsRanked,indexUsed:!!index,indexNote,ms:Date.now()-t0,fingerprint:S.fingerprint(manifest)}});
 }catch(e){post({type:'error',message:e.message+' — no partial roadmap was saved. Try again.'})}
};
