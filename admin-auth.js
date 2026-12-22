import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
const supabase=createClient('https://bnjjueupuvhaspvbzhzi.supabase.co','sb_publishable_I_jEuoKus9_bsbfGAwhORQ_tyWutMpN');
const $=s=>document.querySelector(s);
let session=null,authorized=false,revision=0,lastUser=null;
window.hhSupabase=supabase;
window.hhIsStoreAdmin=()=>authorized;
window.hhGetStoreSession=()=>session;
function status(message,bad=false){$('#authStatus').textContent=message;$('#authStatus').style.color=bad?'var(--danger)':'';}
async function syncSession(){
  const current=++revision;
  const {data,error}=await supabase.auth.getSession();
  if(current!==revision)return;
  session=data.session||null;
  if(error||!session){authorized=false;lastUser=null;$('#workspace').hidden=true;$('#authGate').hidden=false;if(error)status(error.message,true);return;}
  const {data:allowed,error:accessError}=await supabase.rpc('store_admin_access');
  if(current!==revision)return;
  authorized=!accessError&&allowed===true;
  $('#workspace').hidden=!authorized;$('#authGate').hidden=authorized;
  if(!authorized){status(accessError?'Could not verify administrator access. '+accessError.message:'This account does not have administrator access.',true);return;}
  $('#profileName').textContent='Admin';$('#profileEmail').textContent=session.user.email||'';$('#sessionDetails').textContent='Signed in as '+(session.user.email||'administrator');
  if(lastUser!==session.user.id){lastUser=session.user.id;window.dispatchEvent(new Event('hh:admin-ready'));}
  if(location.hash.includes('access_token')||new URLSearchParams(location.search).has('code'))history.replaceState(null,'','/admin.html'+location.hash.replace(/.*access_token.*/,''));
}
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();const email=$('#loginEmail').value.trim().toLowerCase();const button=e.currentTarget.querySelector('button');button.disabled=true;status('Sending sign-in link…');
  const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+'/admin.html'}});
  button.disabled=false;if(error){status(error.message,true);return;}
  status('Check your email and open the link in this browser.');
  if(!$('#linkFallback')){
    const details=document.createElement('details');details.id='linkFallback';
    details.innerHTML='<summary>Link opens the storefront instead?</summary><p>Copy the sign-in link from your email without opening it, then paste it here. Use only a link from your S.MUSHI sign-in email.</p><form id="linkForm"><label>Sign-in link<input id="emailLink" type="password" autocomplete="off" required></label><button class="secondary" type="submit">Verify sign-in link</button></form>';
    $('#authStatus').after(details);
    $('#linkForm').addEventListener('submit',async ev=>{ev.preventDefault();const input=$('#emailLink');let url;
      try{url=new URL(input.value.trim());}catch{status('Enter a valid Supabase sign-in link.',true);return;}
      if(url.origin!=='https://bnjjueupuvhaspvbzhzi.supabase.co'||url.pathname!=='/auth/v1/verify'||!['magiclink','email'].includes(url.searchParams.get('type'))){status('This is not a S.MUSHI sign-in link.',true);return;}
      const hash=url.searchParams.get('token_hash')||url.searchParams.get('token');input.value='';
      if(!hash){status('The sign-in link has no verification token.',true);return;}
      const {error}=await supabase.auth.verifyOtp({token_hash:hash,type:'email'});
      if(error)status(error.message,true);else await syncSession();
    });
  }
  let code=$('#otpForm');
  if(!code){code=document.createElement('form');code.id='otpForm';code.innerHTML='<label>Email code, if provided<input id="otpCode" inputmode="numeric" autocomplete="one-time-code" required></label><button class="secondary">Verify code</button>';$('#authStatus').before(code);
    code.addEventListener('submit',async ev=>{ev.preventDefault();const {error}=await supabase.auth.verifyOtp({email:$('#loginEmail').value.trim().toLowerCase(),token:$('#otpCode').value.trim(),type:'email'});if(error)status(error.message,true);else await syncSession();});}
});
async function signOut(){const {error}=await supabase.auth.signOut();if(error){window.hhToast?.(error.message,true);return;}session=null;authorized=false;lastUser=null;$('#workspace').hidden=true;$('#authGate').hidden=false;$('#profileMenu').hidden=true;status('Signed out.');}
$('#signOut').onclick=signOut;$('#staffSignOut').onclick=signOut;
supabase.auth.onAuthStateChange(()=>{setTimeout(()=>syncSession().catch(e=>status(e.message,true)),0);});
syncSession().catch(e=>status(e.message,true));
