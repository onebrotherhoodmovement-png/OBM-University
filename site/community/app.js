'use strict';
// These entries are fictional UI examples, NOT verified real-world initiatives.
const projects=[{name:'Neighborhood Peace Workshops',place:'Raleigh, United States',category:'Nonviolence',desc:'Illustrative workshops exploring peaceful responses to everyday conflict.',emoji:'🕊️',coords:[-78.64,35.78]},{name:'Youth Reading Circles',place:'Accra, Ghana',category:'Education',desc:'Illustrative reading circles encouraging literacy and independent thinking.',emoji:'📚',coords:[-0.19,5.56]},{name:'Community Garden Network',place:'London, United Kingdom',category:'Community',desc:'Illustrative neighborhood gardening and shared community spaces.',emoji:'🌱',coords:[-0.13,51.51]},{name:'Small Business Skills Lab',place:'São Paulo, Brazil',category:'Entrepreneurship',desc:'Illustrative training in practical business and financial skills.',emoji:'💼',coords:[-46.63,-23.55]},{name:'Youth Dialogue Sessions',place:'Nairobi, Kenya',category:'Nonviolence',desc:'Illustrative youth discussions on empathy, responsibility, and conflict resolution.',emoji:'🤝',coords:[36.82,-1.29]},{name:'Community Learning Hub',place:'Tokyo, Japan',category:'Education',desc:'Illustrative community-led learning and collaborative problem solving.',emoji:'💡',coords:[139.69,35.68]}];
// Fictional faith-community examples: not real congregations or verified programs.
projects.push(
{name:'Interfaith Neighborhood Food Pantry',place:'Toronto, Canada',category:'Faith Communities',desc:'Illustrative interfaith food assistance program; no actual organization is represented.',emoji:'🕊️',coords:[-79.38,43.65]},
{name:'Community Youth Mentoring Circle',place:'Cape Town, South Africa',category:'Faith Communities',desc:'Illustrative faith-community youth mentoring and educational support.',emoji:'🤝',coords:[18.42,-33.92]},
{name:'Temple Community Meal Initiative',place:'New Delhi, India',category:'Faith Communities',desc:'Illustrative volunteer community meal program open to neighbors.',emoji:'🍲',coords:[77.21,28.61]},
{name:'Faith-Based Family Support Network',place:'Chicago, United States',category:'Faith Communities',desc:'Illustrative neighborhood family support and community service collaboration.',emoji:'❤️',coords:[-87.63,41.88]}
);
const cards=document.getElementById('cards'),search=document.getElementById('search'),category=document.getElementById('category');
function render(){const q=search.value.toLowerCase().trim(),cat=category.value;const filtered=projects.filter(p=>(cat==='all'||p.category===cat)&&[p.name,p.place,p.category,p.desc].some(v=>v.toLowerCase().includes(q)));cards.replaceChildren();for(const p of filtered){const el=document.createElement('article');el.className='projectcard';const top=document.createElement('div');top.className='cardtop';top.textContent=p.emoji;const body=document.createElement('div');body.className='cardbody';const tag=document.createElement('span');tag.className='tag';tag.textContent=p.category;const h=document.createElement('h3');h.textContent=p.name;const loc=document.createElement('div');loc.className='location';loc.textContent='⌖ '+p.place;const desc=document.createElement('p');desc.textContent=p.desc;const demo=document.createElement('div');demo.className='demotag';demo.textContent='DEMONSTRATION ONLY • NOT A VERIFIED PROJECT';body.append(tag,h,loc,desc,demo);el.append(top,body);cards.append(el)}document.getElementById('empty').hidden=filtered.length!==0;document.getElementById('searchStatus').textContent=q||cat!=='all'?`${filtered.length} matching demonstration project${filtered.length===1?'':'s'}. Tap View matching projects to see them below.`:`Showing all ${filtered.length} demonstration projects.`}
search.addEventListener('input',render);category.addEventListener('change',render);document.getElementById('showResults').addEventListener('click',()=>document.getElementById('projects').scrollIntoView({behavior:'smooth',block:'start'}));render();
document.getElementById('menu').addEventListener('click',()=>{const nav=document.getElementById('nav');nav.classList.toggle('open');document.getElementById('menu').setAttribute('aria-expanded',String(nav.classList.contains('open')))});
document.querySelectorAll('#nav a').forEach(a=>a.addEventListener('click',()=>document.getElementById('nav').classList.remove('open')));

if(typeof maplibregl!=='undefined'){
try{const map=new maplibregl.Map({container:'map',style:'https://demotiles.maplibre.org/style.json',center:[0,18],zoom:0.7,attributionControl:true});map.addControl(new maplibregl.NavigationControl(),'bottom-right');map.on('style.load',()=>{map.setProjection({type:'globe'});});map.on('load',()=>{map.setProjection({type:'globe'});for(const p of projects){const marker=document.createElement('button');marker.className='marker';marker.setAttribute('aria-label','Demo project: '+p.name);new maplibregl.Marker({element:marker}).setLngLat(p.coords).setPopup(new maplibregl.Popup({offset:18}).setHTML(`<strong>${p.name.replaceAll('<','&lt;')}</strong><br>${p.place}<br><em>Demonstration only</em>`)).addTo(map)}});document.getElementById('reset').addEventListener('click',()=>map.flyTo({center:[0,18],zoom:0.7,duration:1100}));map.on('error',e=>{console.warn('Map tiles may be unavailable:',e.error)});
}catch(e){console.warn('Globe unavailable; fallback displayed',e)}
}else{document.querySelector('.fallback p').textContent='Interactive globe requires an internet connection.'}

// Public applications use the verified Edge Function, never the public registration RPC.
document.getElementById('registrationForm').addEventListener('submit',async event=>{
 event.preventDefault();
 const form=event.currentTarget, data=new FormData(form), status=document.getElementById('registrationStatus');
 const button=form.querySelector('button[type="submit"]');
 if(String(data.get('extra_contact')||'').trim()){status.textContent='Unable to submit application.';return;}
 if(!window.OBM_SUPABASE_URL || !window.OBM_SUPABASE_PUBLISHABLE_KEY){status.textContent='Registration connection unavailable.';return;}
 const token=String(data.get('cf-turnstile-response')||'');
 if(!token){status.textContent='Please complete the security verification and try again.';return;}
 if(!data.get('permission')){status.textContent='Please confirm you are authorized to submit.';return;}
 const payload={p_name:String(data.get('organization')||'').trim(),p_type:String(data.get('organizationType')||'').trim(),p_city:String(data.get('city')||'').trim(),p_country:String(data.get('country')||'').trim(),p_website:String(data.get('website')||'').trim(),p_programs:String(data.get('programs')||'').trim(),permission:true,extra_contact:'',turnstileToken:token};
 button.disabled=true;status.textContent='Verifying and submitting application…';
 try{
  const endpoint=window.OBM_SUPABASE_URL.replace(/\/$/,'')+'/functions/v1/obm-world-register';
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','apikey':window.OBM_SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){const error=new Error(result.error||'Application not accepted');error.status=response.status;throw error;}
  status.textContent='Application received for administrator review. It is not publicly listed.';
  form.reset();document.getElementById('registrationPreview').hidden=true;
 }catch(e){status.textContent=e.status===409?'An application or approved listing already exists for this organization and location. Contact the administrator if you need to make a correction.':e.status===403?'Security verification failed. Please retry.':e.status===429?'Too many attempts. Please try again later.':'Application not submitted. Please check your details or try again later.';}
 finally{button.disabled=false;if(window.turnstile){try{window.turnstile.reset();}catch(_){}}}
});
