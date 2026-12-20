'use strict';
(() => {
const search=document.getElementById('directorySearch');
const type=document.getElementById('directoryType');
const country=document.getElementById('directoryCountry');
const cards=document.getElementById('directoryCards');
const status=document.getElementById('directoryStatus');
const empty=document.getElementById('directoryEmpty');
const refreshButton=document.getElementById('directoryRefresh');
let records=[];
const normalize=v=>String(v||'').trim();
function optionList(select,values,allLabel){
 const previous=select.value;
 select.replaceChildren(new Option(allLabel,'all'));
 for(const v of [...new Set(values.map(normalize).filter(Boolean))].sort((a,b)=>a.localeCompare(b)))select.add(new Option(v,v));
 if([...select.options].some(o=>o.value===previous))select.value=previous;
}
function render(){
 const q=normalize(search.value).toLocaleLowerCase();
 const filtered=records.filter(o=>(type.value==='all'||o.organization_type===type.value)&&(country.value==='all'||o.country===country.value)&&[o.organization_name,o.organization_type,o.city,o.country,o.community_programs].some(v=>normalize(v).toLocaleLowerCase().includes(q)));
 cards.replaceChildren();
 for(const o of filtered){
  const card=document.createElement('article');card.className='projectcard directory-card';
  const body=document.createElement('div');body.className='cardbody';
  const tag=document.createElement('span');tag.className='tag';tag.textContent=normalize(o.organization_type)||'Community organization';
  const title=document.createElement('h3');title.textContent=normalize(o.organization_name)||'Unnamed organization';
  const loc=document.createElement('p');loc.className='location';loc.textContent='⌖ '+[o.city,o.country].map(normalize).filter(Boolean).join(', ');
  const desc=document.createElement('p');desc.textContent=normalize(o.community_programs);
  const verified=document.createElement('small');verified.className='directory-reviewed';verified.textContent='APPROVED LISTING · INFORMATION PROVIDED BY ORGANIZATION';
  if(o.logo_url){try{const u=new URL(o.logo_url);if(u.protocol==='https:' && u.hostname===new URL(window.OBM_SUPABASE_URL).hostname && u.pathname.includes('/storage/v1/object/public/obm-world-logos/')){const img=document.createElement('img');img.src=u.href;img.alt=`${o.organization_name} logo`;img.loading='lazy';img.className='organization-logo';body.append(img);}}catch{}}
  body.append(tag,title,loc,desc);
  const profile=document.createElement('button');profile.type='button';profile.className='btn secondary';profile.textContent='View profile';
  profile.onclick=()=>{const dlg=document.createElement('dialog');dlg.className='organization-profile';const wrap=document.createElement('div');wrap.className='profile-inner';
   const h=document.createElement('h2');h.textContent=o.organization_name;wrap.append(h);
   if(o.logo_url){const img=body.querySelector('.organization-logo');if(img)wrap.append(img.cloneNode(true));}
   for(const [label,value] of [['Type',o.organization_type],['Location',[o.city,o.country].filter(Boolean).join(', ')],['Community programs',o.community_programs]]){const heading=document.createElement('strong');heading.textContent=label;const para=document.createElement('p');para.textContent=value||'Not provided';wrap.append(heading,para);}
   if(o.website){try{const u=new URL(o.website);if(u.protocol==='https:'){const link=document.createElement('a');link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Visit organization website';wrap.append(link)}}catch{}}
   const close=document.createElement('button');close.type='button';close.className='btn';close.textContent='Close';close.onclick=()=>dlg.close();wrap.append(close);dlg.append(wrap);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove());dlg.showModal();};
  body.append(profile);
  if(o.website){try{const u=new URL(o.website);if(['https:','http:'].includes(u.protocol)){const a=document.createElement('a');a.className='directory-link';a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Visit organization website ↗';body.append(a)}}catch{}}
  body.append(verified);card.append(body);cards.append(card);
 }
 empty.hidden=filtered.length!==0;
 status.textContent=`${filtered.length} of ${records.length} approved organization${records.length===1?'':'s'} shown.`;
}
async function load(){
 refreshButton.disabled=true;status.textContent='Loading approved organizations…';
 if(!window.supabase||!window.OBM_SUPABASE_URL||!window.OBM_SUPABASE_PUBLISHABLE_KEY){status.textContent='Directory connection unavailable.';refreshButton.disabled=false;return;}
 try{
  const db=window.supabase.createClient(window.OBM_SUPABASE_URL,window.OBM_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await db.rpc('obm_world_public_directory_v16');
  if(error)throw error;
  records=Array.isArray(data)?data:[];
  optionList(type,records.map(o=>o.organization_type),'All organization types');
  optionList(country,records.map(o=>o.country),'All countries');
  render();
 }catch(e){records=[];cards.replaceChildren();empty.hidden=true;status.textContent='Directory unavailable. Please install the V1.4 Supabase SQL update and refresh. ('+(e.code||'connection error')+')';}
 finally{refreshButton.disabled=false;}
}
search.addEventListener('input',render);type.addEventListener('change',render);country.addEventListener('change',render);refreshButton.addEventListener('click',load);
load();
})();
