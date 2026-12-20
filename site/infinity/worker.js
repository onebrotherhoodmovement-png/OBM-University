'use strict';
importScripts('engine.js');
self.onmessage=async ({data})=>{
 const {goal,level,format,limit}=data;const q=Fusion.terms(goal);if(!q.original.length){postMessage({type:'error',message:'Enter a specific learning objective or subject.'});return}
 const get=async name=>{if(!/^[a-zA-Z0-9_-]+\.json$/.test(name))throw Error('Unexpected catalog filename');const r=await fetch('../data/'+name,{cache:'no-cache'});if(!r.ok)throw Error('Catalog file unavailable: '+name);return r.json()};
 try{const m=await get('manifest.json'),templates=await get(m.templates);const shards=[...m.shards,...(format==='structured'?[]:(m.lessonShards||[]))];const lists=Object.create(null);let scanned=0,done=0;const mismatches=[];
 // Bounded concurrency; only the best matches are retained in memory.
 for(let i=0;i<shards.length;i+=3){const batch=shards.slice(i,i+3);const parts=await Promise.all(batch.map(x=>get(x.f)));for(const [j,part] of parts.entries()){if(!Array.isArray(part))throw Error('Invalid catalog shard: '+batch[j].f);if(Number.isInteger(batch[j].n)&&part.length!==batch[j].n)mismatches.push(batch[j].f);for(const row of part){scanned++;const c=Fusion.decode(row,templates);const r=Fusion.rank(c,q,{level,format});if(r)Fusion.collect(lists,r)}done++;postMessage({type:'progress',done,total:shards.length,scanned})}}
 const records=Fusion.select(lists,limit,{format});postMessage({type:'result',records,scanned,schools:m.schools,version:m.version,coverage:Fusion.summarize(records,q),audioCount:records.filter(r=>r.audio).length,mismatches});
 }catch(e){postMessage({type:'error',message:e.message+' — no partial roadmap was saved. Try again.'})}
};

