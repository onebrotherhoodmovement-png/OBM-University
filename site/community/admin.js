(() => {
'use strict';
const status=document.getElementById('adminStatus'), count=document.getElementById('adminCount'), list=document.getElementById('adminApplications');
const logout=document.getElementById('adminLogout'), form=document.getElementById('adminLogin');
const ADMIN_UID='679a7d14-ccb5-4b69-8c6f-45609bd0d07f';
const url=window.OBM_SUPABASE_URL, key=window.OBM_SUPABASE_PUBLISHABLE_KEY;
if(!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !key || !window.supabase){
 status.textContent='Connection not configured yet. Add the Supabase Project URL to supabase-config.js before testing admin login.';
 form.querySelector('button[type=submit]').disabled=true;
 return;
}
const db=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const say=(s)=>status.textContent=s;
async function refresh(){
 list.replaceChildren();
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError || !user || user.id!==ADMIN_UID){
  logout.hidden=true;count.textContent='Sign in as the authorized administrator.';
  if(user && user.id!==ADMIN_UID){await db.auth.signOut();say('This account is not authorized for OBM World administration.');}
  return;
 }
 logout.hidden=false;form.querySelector('button[type=submit]').disabled=true;
 say('Administrator authenticated.');
 const {data,error}=await db.from('obm_world_organizations').select('id,organization_name,organization_type,city,country,website,community_programs,description,contact_email,status,logo_url,created_at').order('created_at',{ascending:false}).limit(100);
 if(error){count.textContent='Unable to load applications: '+error.message;return;}
 count.textContent=`${data.length} application(s) loaded (up to 100).`;
 if(!data.length){list.textContent='No applications yet.';return;}
 for(const item of data){
  const card=document.createElement('article');card.className='projectcard admin-item';
  const body=document.createElement('div');body.className='cardbody';
  const title=document.createElement('h3');title.textContent=item.organization_name||'Unnamed organization';
  const info=document.createElement('p');info.textContent=[item.organization_type,item.city,item.country].filter(Boolean).join(' · ');
  const description=document.createElement('p');description.textContent=item.community_programs||item.description||'';
  const state=document.createElement('p');state.textContent='Status: '+item.status;
  body.append(title,info,description,state);
  // Admin-only logo management. All database and storage operations are enforced by Supabase policies.
  const logoBox=document.createElement('div');logoBox.className='logo-admin';
  const logoLabel=document.createElement('label');logoLabel.textContent='Organization logo (PNG/JPG/WebP · max 2 MB)';
  const logoInput=document.createElement('input');logoInput.type='file';logoInput.accept='image/png,image/jpeg,image/webp';
  logoLabel.append(logoInput);logoBox.append(logoLabel);
  if(item.logo_url){const preview=document.createElement('img');preview.src=item.logo_url;preview.alt='Current organization logo';preview.className='organization-logo';logoBox.prepend(preview);}
  const managedPath=(logoUrl)=>{
   if(!logoUrl)return null;
   try{
    const u=new URL(logoUrl),base=new URL(url);
    const prefix='/storage/v1/object/public/obm-world-logos/';
    if(u.origin!==base.origin||!u.pathname.startsWith(prefix))return null;
    const path=decodeURIComponent(u.pathname.slice(prefix.length));
    return path.startsWith(`organization-${item.id}/`) && !path.includes('..') ? path:null;
   }catch{return null;}
  };
  const eraseStoredLogo=async(logoUrl)=>{
   const path=managedPath(logoUrl);
   if(!path)return {error:'The previous logo is not a managed OBM World file. Its reference was changed, but the external file was not deleted.'};
   const {error}=await db.storage.from('obm-world-logos').remove([path]);
   return {error:error?.message||null};
  };
  const upload=document.createElement('button');upload.type='button';upload.className='btn secondary';upload.textContent=item.logo_url?'Replace logo':'Upload logo';
  upload.onclick=async()=>{
   const file=logoInput.files?.[0];if(!file){say('Choose a logo first.');return;}
   const mimeExt={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
   if(!mimeExt[file.type]||file.size>2*1024*1024||file.size===0){say('Use a PNG, JPG, or WebP image up to 2 MB.');return;}
   if(!confirm(`${item.logo_url?'Replace':'Upload'} the logo for ${item.organization_name}?`))return;
   upload.disabled=true;say('Saving logo…');
   const path=`organization-${item.id}/${crypto.randomUUID()}.${mimeExt[file.type]}`;
   const {error:uploadError}=await db.storage.from('obm-world-logos').upload(path,file,{contentType:file.type,upsert:false});
   if(uploadError){say('Logo upload failed: '+uploadError.message);upload.disabled=false;return;}
   const {data:publicUrl}=db.storage.from('obm-world-logos').getPublicUrl(path);
   const {data:saved,error:saveError}=await db.from('obm_world_organizations').update({logo_url:publicUrl.publicUrl}).eq('id',item.id).select('id');
   if(saveError||!saved?.length){
    const cleanup=await db.storage.from('obm-world-logos').remove([path]);
    say('Profile update failed: '+(saveError?.message||'No row updated')+(cleanup.error?'; uploaded file may require manual cleanup.':''));upload.disabled=false;return;
   }
   let warning='';
   if(item.logo_url){const result=await eraseStoredLogo(item.logo_url);if(result.error)warning=' Previous file cleanup: '+result.error;}
   await refresh();say('Logo saved. Refresh the public directory to verify.'+warning);
  };
  logoBox.append(upload);
  if(item.logo_url){
   const remove=document.createElement('button');remove.type='button';remove.className='btn secondary';remove.textContent='Remove logo';
   remove.onclick=async()=>{
    if(!confirm(`Remove the logo for ${item.organization_name}? The organization will show its default placeholder.`))return;
    remove.disabled=true;say('Removing logo…');
    const {data:saved,error}=await db.from('obm_world_organizations').update({logo_url:null}).eq('id',item.id).select('id');
    if(error||!saved?.length){say('Could not remove logo: '+(error?.message||'No row updated'));remove.disabled=false;return;}
    const result=await eraseStoredLogo(item.logo_url);
    await refresh();say('Logo removed from organization profile.'+(result.error?' Stored image cleanup: '+result.error:''));
   };
   logoBox.append(remove);
  }
  body.append(logoBox);
  if(item.status==='pending'){
   const controls=document.createElement('div');controls.className='heroactions';
   for(const [label,next] of [['Approve','approved'],['Reject','rejected']]){
    const b=document.createElement('button');b.type='button';b.className=next==='approved'?'btn':'btn secondary';b.textContent=label;
    b.addEventListener('click',async()=>{
      if(!confirm(`${label} ${item.organization_name}?`))return;
      b.disabled=true;
      const changes={status:next,approved_at:next==='approved'?new Date().toISOString():null};
      const {data:updated,error}=await db.from('obm_world_organizations').update(changes).eq('id',item.id).eq('status','pending').select('id');
      if(error || !updated?.length){say('Update not completed: '+(error?.message||'Application was already changed.'));b.disabled=false;return;}
      say(`${item.organization_name}: ${next}.`);await refresh();
    });controls.append(b);
   }body.append(controls);
  }
  const actions=document.createElement('div');actions.className='heroactions';
  const addAction=(label,action,style='btn secondary')=>{
   const b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;
   b.addEventListener('click',async()=>{
    const warning=action==='delete'?'Permanently delete this organization? This cannot be undone.':`${label} ${item.organization_name}?`;
    if(!confirm(warning))return;
    b.disabled=true;say('Saving change…');
    const {error}=await db.rpc('obm_world_manage_organization',{p_id:item.id,p_action:action});
    if(error){say('Could not save: '+error.message);b.disabled=false;return;}
    await refresh();say(`${item.organization_name}: ${label.toLowerCase()} completed.`);
   });actions.append(b);
  };
  const edit=document.createElement('button');edit.type='button';edit.className='btn secondary';edit.textContent='Edit details';
  edit.addEventListener('click',()=>{
   if(body.querySelector('.admin-edit'))return;
   const editor=document.createElement('form');editor.className='admin-edit';
   const fields=[['Organization name','p_name',item.organization_name,100],['Organization type','p_type',item.organization_type,100],['City','p_city',item.city,80],['Country','p_country',item.country,80],['Website (HTTPS only)','p_website',item.website,250],['Community programs','p_programs',item.community_programs,600]];
   for(const [label,name,value,max] of fields){const wrap=document.createElement('label');wrap.textContent=label;
    const input=name==='p_programs'?document.createElement('textarea'):document.createElement('input');
    input.name=name;input.maxLength=max;input.value=value||'';
    if(name!=='p_website')input.required=true;
    wrap.append(input);editor.append(wrap);}
   const save=document.createElement('button');save.className='btn';save.type='submit';save.textContent='Save changes';
   const cancel=document.createElement('button');cancel.className='btn secondary';cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>editor.remove();
   editor.append(save,cancel);
   editor.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;
    const args={p_id:item.id,p_action:'edit'};
    for(const [,name] of fields)args[name]=editor.elements.namedItem(name).value.trim();
    const {error}=await db.rpc('obm_world_manage_organization',args);
    if(error){say('Edit failed: '+error.message);save.disabled=false;return;}
    await refresh();say('Organization details saved.');});
   body.append(editor);
  });actions.append(edit);
  if(item.status==='approved')addAction('Suspend','suspend');
  if(item.status==='rejected')addAction('Restore approval','restore');
  addAction('Delete permanently','delete');
  body.append(actions);
  card.append(body);list.append(card);
 }
}
form.addEventListener('submit',async e=>{
 e.preventDefault();say('Signing in…');
 const email=document.getElementById('adminEmail').value.trim(), password=document.getElementById('adminPassword').value;
 const {error}=await db.auth.signInWithPassword({email,password});
 document.getElementById('adminPassword').value='';
 if(error){say('Sign-in failed: '+error.message);return;}
 await refresh();
});
logout.addEventListener('click',async()=>{await db.auth.signOut();form.querySelector('button[type=submit]').disabled=false;list.replaceChildren();count.textContent='Signed out.';say('Signed out.');logout.hidden=true;});
refresh().catch(e=>say('Connection error: '+e.message));
})();
