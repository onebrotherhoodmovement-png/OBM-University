'use strict';
(() => {
const $=id=>document.getElementById(id), login=$('moderationLogin'), logout=$('moderationLogout'), panel=$('moderationPanel'), status=$('moderationStatus'), count=$('moderationCount'), cards=$('moderationCards'), more=$('moderationMore'), refresh=$('moderationRefresh');
const url=window.OBM_SUPABASE_URL,key=window.OBM_SUPABASE_PUBLISHABLE_KEY, owner='679a7d14-ccb5-4b69-8c6f-45609bd0d07f';
const say=s=>status.textContent=s;
if(!url||!key||!window.supabase){say('Project moderation is not connected.');login.querySelector('button').disabled=true;return}
const db=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
let rows=[],page=0,hasMore=false,busy=false,loaded=false,authorized=false,epoch=0;const size=30;
function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function clear(){authorized=false;epoch++;panel.hidden=true;rows=[];page=0;loaded=false;hasMore=false;cards.replaceChildren()}
function render(){
 if(!authorized||!loaded)return;
 const q=$('moderationSearch').value.trim().toLowerCase(),f=$('moderationFilter').value;const list=rows.filter(p=>(f==='all'||p.status===f)&&[p.id,p.project_name,p.location,p.description].join(' ').toLowerCase().includes(q));
 cards.replaceChildren();count.textContent=list.length+' matching post(s) from '+rows.length+' loaded.';more.hidden=!hasMore;
 for(const p of list){const card=make('article','projectcard'),body=make('div','cardbody'),actions=make('div','admin-controls');body.append(make('span','tag',p.status==='published'?'PUBLISHED':'REMOVED'),make('h3','',p.project_name),make('p','location',p.location+' · '+p.category),make('p','',p.description),make('div','post-id',new Date(p.created_at).toLocaleString()+' · Post '+p.id));
 const b=make('button','btn secondary',p.status==='published'?'Remove from public view':'Restore to public view');b.type='button';b.addEventListener('click',async()=>{
  if(!authorized||!confirm(b.textContent+'?'))return;b.disabled=true;const next=p.status==='published'?'hidden':'published';say('Saving moderation change…');
  try{const {data,error}=await db.from('obm_world_public_projects').update({status:next}).eq('id',p.id).eq('status',p.status).select('id,status').maybeSingle();
   if(error||!data||data.status!==next){say('Change not confirmed. Check administrator permission or refresh the post.');return}
   p.status=next;render();say(next==='hidden'?'Post removed from public view.':'Post restored to public view.');
  }catch{say('Unable to save the change. Refresh and check again.')}finally{b.disabled=false}
 });actions.append(b);body.append(actions);card.append(body);cards.append(card)}
}
async function load(reset=false){
 if(!authorized||busy)return;busy=true;const start=epoch;refresh.disabled=true;more.disabled=true;if(reset){rows=[];page=0;hasMore=false;loaded=false;cards.replaceChildren()}count.textContent='Loading posts…';
 try{const {data,error}=await db.from('obm_world_public_projects').select('id,project_name,location,category,description,created_at,status').order('created_at',{ascending:false}).order('id',{ascending:false}).range(page*size,(page+1)*size-1);if(start!==epoch)return;if(error||!Array.isArray(data))throw Error();rows.push(...data);page++;hasMore=data.length===size;loaded=true;render()}
 catch{if(start===epoch){count.textContent='Could not load posts. Check that project backend setup is complete.';loaded=false;more.hidden=true}}
 finally{busy=false;refresh.disabled=false;more.disabled=false}
}
async function verify(){
 clear();try{const {data,error}=await db.auth.getUser();const user=data?.user;
 logout.hidden=!user;login.hidden=!!user;if(error||!user){login.hidden=false;say('Sign in with your existing OBM World administrator account.');return}
 if(user.id!==owner){say('This account is not authorized. Sign out and use your administrator account.');return}
 const check=await db.rpc('obm_world_project_admin_access');if(check.error||check.data!==true){say('Administrator permission or project backend is not configured.');return}
 authorized=true;panel.hidden=false;say('Administrator authorized.');await load(true);
 }catch{say('Could not verify the administrator. Try refreshing.');login.hidden=false}
}
login.addEventListener('submit',async e=>{e.preventDefault();const b=login.querySelector('button');b.disabled=true;say('Signing in…');try{const {error}=await db.auth.signInWithPassword({email:$('moderatorEmail').value.trim(),password:$('moderatorPassword').value});if(error){say('Sign-in failed. Check your email and password.');return}login.reset();await verify()}catch{say('Sign-in unavailable. Try again.')}finally{b.disabled=false}});
logout.addEventListener('click',async()=>{clear();try{const {error}=await db.auth.signOut();if(error){say('Sign-out not confirmed. Try again.');return}logout.hidden=true;login.hidden=false;say('Signed out.')}catch{say('Sign-out unavailable.')}});
refresh.addEventListener('click',()=>load(true));more.addEventListener('click',()=>load());$('moderationSearch').addEventListener('input',render);$('moderationFilter').addEventListener('change',render);verify();
})();
