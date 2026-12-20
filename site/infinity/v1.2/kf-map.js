/* OBM INFINITY V1.2 · Knowledge Mapping Engine.
   Builds an explorable graph from a DeepFusion plan: goal at the centre, disciplines in a ring, concepts as branches that open on demand.
   Layout is deterministic (no physics, no randomness) so the same plan always draws the same map. Rendering is SVG with keyboard-accessible nodes. */
(function(root){'use strict';
const KF=root.KF=root.KF||{};
const W=720,H=720,CX=360,CY=360,MAX_BRIDGES=12;
const trunc=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
// Graph: nodes {id,kind,label,role,x,y,r}, links {from,to,kind,label,why}
function build(plan,opts={}){
 const expanded=new Set(opts.expanded||[]);
 const nodes=[],links=[];
 const goal={id:'goal',kind:'goal',label:trunc(plan.goal||'Your goal',34),x:CX,y:CY,r:46};
 nodes.push(goal);
 const ds=plan.disciplines.filter(d=>d.id!=='safety'||plan.disciplines.length<4).concat(plan.disciplines.filter(d=>d.id==='safety'&&plan.disciplines.length>=4));
 const n=ds.length,R1=n>8?215:195;
 ds.forEach((d,i)=>{
  const a=-Math.PI/2+i*2*Math.PI/Math.max(1,n);
  nodes.push({id:d.id,kind:'discipline',role:d.role,label:trunc(d.name,24),full:d.name,x:round(CX+R1*Math.cos(a)),y:round(CY+R1*Math.sin(a)),r:d.role==='primary'?30:24,angle:a,reason:d.reason,concepts:d.concepts||[]});
  links.push({from:'goal',to:d.id,kind:'goal',label:d.role==='primary'?'Primary field':'Complementary field',why:d.reason});
 });
 // Shared-principle and application bridges between disciplines present in the plan.
 const present=new Set(ds.map(d=>d.id));
 // Showing every relationship turns the map into a hairball; draw the strongest MAX_BRIDGES and list the rest in the outline.
 const prim=new Set(ds.filter(d=>d.role==='primary').map(d=>d.id)),kw={S:3,A:2.5,C:2,F:1.5,X:1};
 const cand=(plan.bridges||[]).filter(b=>present.has(b.from)&&present.has(b.to)).map(b=>({b,w:(kw[b.kind]||1)+(prim.has(b.from)?1:0)+(prim.has(b.to)?1:0)}));
 cand.sort((x,y)=>y.w-x.w||(x.b.from+x.b.to).localeCompare(y.b.from+y.b.to));
 for(const {b} of cand.slice(0,MAX_BRIDGES))links.push({from:b.from,to:b.to,kind:b.kind,label:b.label,why:b.why});
 // Concept branches for expanded disciplines.
 for(const id of expanded){
  const d=nodes.find(x=>x.id===id&&x.kind==='discipline');if(!d)continue;
  const cs=(d.concepts||[]).slice(0,5);
  const base=d.angle,spread=Math.min(1.2,.28*cs.length);
  cs.forEach((c,i)=>{
   const a=base+(cs.length===1?0:(-spread/2+spread*i/(cs.length-1)));
   const cid=id+':c'+i,R=R1+112;
   nodes.push({id:cid,kind:'concept',parent:id,label:trunc(c.name,22),full:c.name,note:c.note,x:round(CX+R*Math.cos(a)),y:round(CY+R*Math.sin(a)),r:16});
   links.push({from:id,to:cid,kind:'concept',label:'Concept',why:c.note||''});
  });
 }
 return {nodes,links,width:W,height:H,viewBox:`-70 -50 ${W+140} ${H+100}`};
}
const round=v=>Math.round(v*10)/10;
// Shared principles: disciplines linked by S (shared principle) edges, grouped for the outline.
function sharedPrinciples(plan){return (plan.bridges||[]).filter(b=>b.kind==='S')}
function outline(plan){
 return plan.disciplines.map(d=>({id:d.id,name:d.name,role:d.role,reason:d.reason,concepts:d.concepts||[],
  links:(plan.bridges||[]).filter(b=>b.from===d.id||b.to===d.id).map(b=>({other:b.from===d.id?b.to:b.from,label:b.label,why:b.why}))}));
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toSVG(g,opts={}){
 const byId=Object.fromEntries(g.nodes.map(n=>[n.id,n]));
 const ls=g.links.map(l=>{const a=byId[l.from],b=byId[l.to];if(!a||!b)return '';
  return `<line class="kfm-link kfm-${l.kind==='goal'?'goal':l.kind==='concept'?'concept':'bridge'}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"><title>${esc(l.label+': '+(l.why||''))}</title></line>`}).join('');
 const ns=g.nodes.map(n=>{
  const cls=`kfm-node kfm-${n.kind}${n.role?' kfm-'+n.role:''}`;
  const open=n.kind==='discipline'?` data-id="${esc(n.id)}" role="button" tabindex="0" aria-expanded="${(opts.expanded||[]).includes(n.id)}" aria-label="${esc((n.full||n.label)+(n.role?', '+n.role+' field':'')+'. Press Enter to show or hide concepts.')}"`:` aria-label="${esc(n.full||n.label)}"`;
  const lines=wrap(n.label,n.kind==='goal'?14:14);
  const text=lines.map((t,i)=>`<tspan x="${n.x}" dy="${i?13:-(lines.length-1)*6.5+4}">${esc(t)}</tspan>`).join('');
  return `<g class="${cls}"${open}><circle cx="${n.x}" cy="${n.y}" r="${n.r}"/><text x="${n.x}" y="${n.y}" text-anchor="middle">${text}</text><title>${esc((n.full||n.label)+(n.note?': '+n.note:n.reason?': '+n.reason:''))}</title></g>`}).join('');
 return `<svg class="kfm" viewBox="${g.viewBox}" role="group" aria-label="Knowledge map" xmlns="http://www.w3.org/2000/svg">${ls}${ns}</svg>`;
}
function wrap(s,n){const w=s.split(' '),out=[];let cur='';for(const x of w){if((cur+' '+x).trim().length>n&&cur){out.push(cur);cur=x}else cur=(cur+' '+x).trim()}if(cur)out.push(cur);return out.slice(0,3)}
const api={build,outline,sharedPrinciples,toSVG,wrap,W,H};
if(typeof module==='object'&&module.exports)module.exports=api;else KF.map=api;
})(typeof self==='object'?self:globalThis);
