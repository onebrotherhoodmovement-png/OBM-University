const test=require('node:test'),assert=require('node:assert/strict'),F=require('./engine.js');
const record=(fields={})=>({id:'a',title:'Introduction to solar energy',desc:'Photovoltaic fundamentals',url:'https://example.org/course',provider:'Demo',school:'engineering',status:'external',learningCost:'free',verification:'verified',resourceType:'course',...fields});
test('decompresses live catalog schema',()=>assert.equal(F.decode({T:0,title:'Example',s:1,url:'https://example.org'},[{provider:'Demo'}]).source,'https://example.org'));
test('relevance and format filters',()=>{const q=F.terms('Build a solar home');assert.ok(F.rank(record(),q,{format:'all',level:'beginner'}));assert.equal(F.rank(record({learningCost:'paid'}),q,{format:'all'}),null);assert.equal(F.rank(record(),q,{format:'audio'}),null);assert.ok(F.rank(record({title:'Solar audio lecture',resourceType:'lesson'}),q,{format:'audio'}));assert.equal(F.rank(record({status:'planned'}),q,{format:'all'}),null)});
test('collects and deduplicates across schools',()=>{const q=F.terms('solar energy'),l={};for(const c of [record(),record({id:'b',title:'Solar energy science',school:'science',url:'https://example.org/science'}),record({id:'c'})]) F.collect(l,F.rank(c,q,{format:'all'}));assert.equal(F.select(l,6).length,2)});
test('rejects unreviewed, unsafe URLs and unsupported youth content',()=>{for(const c of [record({verification:'pending'}),record({url:'javascript:alert(1)'}),record({school:'youth'})])assert.equal(F.eligible(c),false)});
test('specific goals reject misleading word matches',()=>{const options={format:'all',level:'beginner'};const solar=F.terms('Build a solar-powered home');assert.ok(F.rank(record(),solar,options));assert.equal(F.rank(record({title:'AI Powered Cybersecurity Fundamentals',desc:''}),solar,options),null);assert.equal(F.rank(record({title:'Introduction to Solar System Astronomy',desc:''}),solar,options),null);const peace=F.terms('Learn nonviolence and resolve community conflicts');assert.equal(F.rank(record({title:'Resolve GitHub Merge Conflicts',desc:''}),peace,options),null);assert.ok(F.rank(record({title:'Conflict Resolution and Peace Education',desc:'',school:'humanity'}),peace,options));const comp=F.terms('Learn programming and computer science');assert.equal(F.rank(record({title:'Introduction to Linear Programming',desc:''}),comp,options),null);assert.ok(F.rank(record({title:'Computer Programming Fundamentals',desc:''}),comp,options))});

test('audio is delivery evidence, not an audio-related topic',()=>{
 assert.equal(F.audioEvidence(record({title:'Build a podcast player',desc:'MP3 recording and playback programming'})).kind,'unknown');
 assert.equal(F.audioEvidence(record({title:'NOC:MobiMOOC (Audio Course in Hindi)',desc:'Taught in Hindi'})).kind,'audio');
 assert.equal(F.audioEvidence(record({title:'Lecture 01 (NOC:MobiMOOC (Audio Course in Hindi))',desc:'Free video lesson in the NPTEL course'})).kind,'mixed');
 assert.equal(F.audioEvidence(record({mediaType:'audio',desc:'Free video lesson'})).kind,'mixed');
 assert.equal(F.audioEvidence(record({url:'https://example.org/lesson.mp3'})).kind,'audio');
 assert.equal(F.audioEvidence(record({desc:'Materials include audio, video, and Web materials'})).kind,'mixed');
});
test('multi-subject goals reserve space for each discipline, even within one school',()=>{
 const q=F.terms('Learn artificial intelligence and business'),l={};
 for(let i=0;i<40;i++)F.collect(l,F.rank(record({id:'ai'+i,title:'Artificial Intelligence AI Machine Learning',desc:'Deep learning neural networks',url:'https://example.org/ai'+i,school:'technology'}),q,{format:'all'}));
 F.collect(l,F.rank(record({title:'Business foundations',desc:'Management',url:'https://example.org/business',school:'technology'}),q,{format:'all'}));
 const r=F.select(l,6);assert.ok(r.some(x=>x.title==='Business foundations'));assert.ok(F.summarize(r,q).every(x=>x.count>0));
});
test('unknown requested discipline is not lost when another intent is recognized',()=>{
 const q=F.terms('Learn artificial intelligence and healthcare'),l={};
 for(const c of [record({title:'Artificial Intelligence Fundamentals',url:'https://example.org/ai'}),record({title:'Healthcare systems',url:'https://example.org/health'})])F.collect(l,F.rank(c,q,{format:'all'}));
 assert.equal(F.summarize(F.select(l,6),q).filter(x=>x.count>0).length,2)
});
test('duplicates cannot flood the shortlist; audio preference and strict filtering are separate',()=>{
 const q=F.terms('solar'),l={};
 for(let i=0;i<40;i++)F.collect(l,F.rank(record({title:'Solar energy',url:'https://example.org/solar?utm_source='+i}),q,{format:'listen'}));
 F.collect(l,F.rank(record({title:'Solar energy audio lecture',url:'https://example.org/audio'}),q,{format:'listen'}));
 const r=F.select(l,6,{format:'listen'});assert.equal(r.length,2);assert.ok(r.some(x=>x.audio));
 assert.equal(F.rank(record({title:'Solar energy audio devices',resourceType:'course'}),q,{format:'audio'}),null);
});

test('same provider and normalized title does not occupy multiple roadmap slots',()=>{const q=F.terms('solar energy'),l={};for(const c of [record(),record({url:'https://example.org/alternate'})])F.collect(l,F.rank(c,q,{format:'all'}));assert.equal(F.select(l,6).length,1)});
