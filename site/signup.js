(function(){
  var URL='https://wmgeruhdfcsjarktuzpd.supabase.co/rest/v1/rpc/';
  var KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndtZ2VydWhkZmNzamFya3R1enBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM3NDkyMTEsImV4cCI6MjEwOTMyNTIxMX0.BUHOoIl1MQgzUkoKYvUwB_dGw9NsRVPZlXamwa-UTBw';
  function call(fn,body){
    return fetch(URL+fn,{method:'POST',headers:{'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){return r.text().then(function(t){var j=null;try{j=JSON.parse(t)}catch(e){}return{ok:r.ok,data:j}})});
  }
  var FN='https://wmgeruhdfcsjarktuzpd.supabase.co/functions/v1/obmu-signup';
  function signup(email){
    // Preferred path: the signup function (saves the email and sends the welcome email).
    return fetch(FN,{method:'POST',headers:{'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email,source:'home'})})
      .then(function(r){
        if(r.ok)return r.json().then(function(j){return{ok:true,welcomed:!!(j&&j.welcomed)}},function(){return{ok:true}});
        if(r.status===400)return{ok:false,invalid:true};
        throw new Error('fn '+r.status);
      })
      .catch(function(){
        // Fallback: save the email directly so a signup is never lost.
        return call('obmu_subscribe',{p_email:email,p_source:'home'}).then(function(res){
          if(res.ok)return{ok:true};
          var m=(res.data&&res.data.message)||'';
          return{ok:false,invalid:m.indexOf('invalid_email')>-1};
        });
      });
  }
  var f=document.getElementById('joinForm');
  if(f){
    var msg=document.getElementById('joinMsg');
    f.addEventListener('submit',function(ev){
      ev.preventDefault();
      if(f.website&&f.website.value){msg.textContent='You\u2019re in. Thank you!';return}
      var email=(f.email.value||'').trim();
      var btn=f.querySelector('button');
      btn.disabled=true;msg.className='';msg.textContent='Joining\u2026';
      signup(email).then(function(res){
        if(res.ok){
          f.reset();msg.className='ok';msg.textContent=res.welcomed?'You\u2019re in. Welcome to OBM University! Check your inbox for a welcome email.':'You\u2019re in. Welcome to OBM University!';
        }else{
          msg.className='err';
          msg.textContent=res.invalid?'That email doesn\u2019t look right. Please check it and try again.':'We couldn\u2019t sign you up just now. Please try again in a minute.';
        }
        btn.disabled=false;
      }).catch(function(){msg.className='err';msg.textContent='Connection problem. Please try again.';btn.disabled=false});
    });
  }
  var u=document.getElementById('unsubMsg');
  if(u){
    var t=new URLSearchParams(location.search).get('t');
    if(!t||!/^[0-9a-f-]{36}$/i.test(t)){u.textContent='This unsubscribe link looks incomplete. Please use the link from your email.';return}
    call('obmu_unsubscribe',{p_token:t}).then(function(res){
      u.textContent=res.ok?'You\u2019ve been unsubscribed. You won\u2019t get more emails from OBM University.':'Something went wrong. Please try the link again.';
    }).catch(function(){u.textContent='Connection problem. Please try again.'});
  }
})();
