'use strict';
/* OBM INFINITY V1.2.1 · catalog search worker.
   Integrity rules:
   - Every catalog file read is hashed (SHA-256) and compared with catalog-revision.json. A mismatch means the catalog changed
     after the revision was published: the index and cache are then not trusted, and the search uses the real file content.
   - By default every catalog file is read (so every file is verified). The shard index is used only in opt-in Fast mode, and only
     when it was built for exactly the verified revision. If a mismatch appears during a Fast search, the search restarts without the index.
   - A failed download is retried, then the whole search fails with no partial result. */
importScripts('../engine.js','kf-search.js');
let templatesCache=null; // {sha, data}
const S=self.KF.search,F=self.Fusion;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
self.onmessage=async ({data})=>{
 const post=m=>postMessage(m);
 const {q,level,format,limit,fast=false,lowPower=false}=data;
 if(!q||!Array.isArray(q.original)||!q.original.length&&!(q.facets||[]).length){post({type:'error',message:'Enter a specific learning objective or subject.'});return}
 for(const r of q.recognized||[])if(r.exclude&&!(r.exclude instanceof RegExp)&&r.exclude.source)r.exclude=new RegExp(r.exclude.source,r.exclude.flags||'i');
 try{
  let useIndex=!!fast,restarts=0,out;
  for(;;){out=await runOnce({q,level,format,limit,useIndex,lowPower,data,post});if(out.restart&&useIndex){useIndex=false;restarts++;post({type:'notice',message:'The catalog changed after its index was published. Re-reading every catalog file.'});continue}break}
  out.stats.restarts=restarts;post(out);
 }catch(e){post({type:'error',message:e.message+' — no partial roadmap was saved. Try again.'})}
};
async function runOnce({q,level,format,limit,useIndex,lowPower,data,post}){
 const t0=Date.now(),base='../../data/',get=url=>S.fetchBuffer(self.fetch.bind(self),url,{sleep:data.sleep||sleep,retries:data.retries==null?2:data.retries});
 const dec=new TextDecoder();
 const mbuf=await get(base+'manifest.json'),manifest=JSON.parse(dec.decode(mbuf)),msha=await S.sha256Hex(mbuf);
 // Published revision (optional file). Without it nothing is trusted beyond the files themselves: no index, no cache.
 let revState={ok:false,reason:'No catalog revision published.'};
 try{const rr=await fetch(base+'catalog-revision.json',{cache:'no-cache'});if(rr.ok)revState=await S.validateRevision(await rr.json(),manifest,msha)}catch{}
 let rev=revState.ok?revState.rev:null,notes=[];
 if(!rev)notes.push(revState.reason+' Searching the real catalog files; index and cache are off.');
 const tbuf=await get(base+manifest.templates),tsha=await S.sha256Hex(tbuf);
 if(rev&&rev.files[manifest.templates].sha256!==tsha){rev=null;notes.push('The templates file differs from the published revision; index and cache are off.')}
 let templates;if(templatesCache&&templatesCache.sha===tsha)templates=templatesCache.data;else{templates=JSON.parse(dec.decode(tbuf));templatesCache={sha:tsha,data:templates}}
 const all=[...manifest.shards,...(format==='structured'?[]:(manifest.lessonShards||[]))];
 const matcher=S.buildMatcher(q);
 let index=null;
 if(useIndex){
  if(!rev)notes.push('Fast mode needs a verified revision; reading every file instead.');
  else try{const ir=await fetch(base+'infinity-index.json',{cache:'no-cache'});if(ir.ok){const d=S.decodeIndex(await ir.json(),rev);index=d.index;if(d.reason)notes.push(d.reason)}else notes.push('No shard index published; reading every file.')}catch{notes.push('Shard index unavailable; reading every file.')}
 }
 const shards=[];let skippedIndex=0;
 for(const s of all){if(index&&!S.shardMayMatch(index,s.f,matcher.termTokens)){skippedIndex++;continue}shards.push(s)}
 const records=all.reduce((n,s)=>n+(s.n||0),0);
 const lists=Object.create(null),hashMismatch=[],rowMismatch=[];
 let done=0,skippedText=0,rowsParsed=0,rowsRanked=0,bytes=0;
 const conc=lowPower?1:4;
 post({type:'progress',done:0,total:shards.length,scanned:0,skippedIndex,bytes:0});
 for(let i=0;i<shards.length;i+=conc){
  const batch=shards.slice(i,i+conc);
  const bufs=await Promise.all(batch.map(x=>get(base+x.f)));
  for(let j=0;j<bufs.length;j++){
   const shard=batch[j],buf=bufs[j];bytes+=buf.byteLength;
   const sha=await S.sha256Hex(buf);
   if(rev){const want=rev.files[shard.f];if(!want||want.sha256!==sha){hashMismatch.push(shard.f);
     if(index&&skippedIndex>0)return {restart:true,stats:{}}   // skipped files cannot be trusted any more
     rev=null;notes.push('A catalog file differs from the published revision; index and cache are off.')}}
   let text=dec.decode(buf);bufs[j]=null;
   if(!S.textMayMatch(text,matcher)){skippedText++}
   else{
    const rows=JSON.parse(text);if(!Array.isArray(rows))throw Error('Invalid catalog shard: '+shard.f);
    if(Number.isInteger(shard.n)&&rows.length!==shard.n)rowMismatch.push(shard.f);
    for(const row of rows){rowsParsed++;if(!S.rowMayMatch(row,matcher))continue;rowsRanked++;const c=F.decode(row,templates);const r=F.rank(c,q,{level,format});if(r)F.collect(lists,r)}
   }
   text=null;done++;
  }
  post({type:'progress',done,total:shards.length,scanned:Math.min(records,done*5000),skippedIndex,bytes});
 }
 const picked=S.selectMore(F,lists,limit,{format});
 const verified=!!rev&&hashMismatch.length===0&&skippedIndex===0;
 return {type:'result',records:picked,scanned:records,schools:manifest.schools,version:manifest.version,coverage:F.summarize(picked,q),audioCount:picked.filter(r=>r.audio).length,mismatches:rowMismatch,
  stats:{recordsTotal:records,shardsTotal:all.length,shardsFetched:shards.length,skippedByIndex:skippedIndex,skippedByText:skippedText,rowsParsed,rowsRanked,indexUsed:!!index,bytes,ms:Date.now()-t0,
   revision:rev?rev.revision:null,verified,hashMismatch,notes,catalogSha:{manifest:msha,templates:tsha}}};
}
