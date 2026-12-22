import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
const supabase=createClient('https://bnjjueupuvhaspvbzhzi.supabase.co','sb_publishable_I_jEuoKus9_bsbfGAwhORQ_tyWutMpN');
const $=s=>document.querySelector(s);
let session=null,authorized=false,revision=0,lastUser=null,verified=false;
window.hhSupabase=supabase;
window.hhIsStoreAdmin=()=>authorized;
window.hhGetStoreSession=()=>session;
function status(message,bad=false){$('#authStatus').textContent=message;$('#authStatus').style.color=bad?'var(--danger)':'';}
const gate=$('#authGate .auth-card');
const login=$('#loginForm');
login.innerHTML='<label>Email address<input id="loginEmail" type="email" autocomplete="username" required placeholder="you@example.com"></label><label>Password<input id="loginPassword" type="password" autocomplete="current-password"></label><button class="primary" type="submit">Sign in</button><button class="secondary" id="sendCode" type="button">Send email code to set or reset password</button>';
const codeForm=document.createElement('form');codeForm.hidden=true;
codeForm.innerHTML='<label>Code from your email<input id="emailCode" inputmode="numeric" autocomplete="one-time-code" required></label><button class="primary">Verify code</button>';
login.after(codeForm);
const passForm=document.createElement('form');passForm.hidden=true;
passForm.innerHTML='<label>New password<input id="newPassword" type="password" autocomplete="new-password" minlength="12" required></label><label>Confirm password<input id="confirmPassword" type="password" autocomplete="new-password" minlength="12" required></label><button class="primary">Save password</button>';
codeForm.after(passForm);
function showPassword(){login.hidden=true;codeForm.hidden=true;passForm.hidden=false;status('Email verified. Set your administrator password.');}
async function syncSession(){
 const current=++revision;const {data,error}=await supabase.auth.getSession();if(current!==revision)return;
 session=data.session||null;
 if(error||!session){authorized=false;lastUser=null;$('#workspace').hidden=true;$('#authGate').hidden=false;if(error)status(error.message,true);return;}
 const {data:allowed,error:accessError}=await supabase.rpc('store_admin_access');if(current!==revision)return;
 if(accessError||!allowed){authorized=false;$('#workspace').hidden=true;$('#authGate').hidden=false;status(accessError?accessError.message:'This account has no administrator access.',true);return;}
 if(!session.user.user_metadata?.admin_password_set || verified){authorized=false;$('#workspace').hidden=true;$('#authGate').hidden=false;showPassword();return;}
 authorized=true;$('#workspace').hidden=false;$('#authGate').hidden=true;
 $('#profileName').textContent='Admin';$('#profileEmail').textContent=session.user.email||'';$('#sessionDetails').textContent='Signed in as '+session.user.email;
 if(lastUser!==session.user.id){lastUser=session.user.id;window.dispatchEvent(new Event('hh:admin-ready'));}
 if(location.hash.includes('access_token')||new URLSearchParams(location.search).has('code'))history.replaceState(null,'','/admin.html');
}
login.addEventListener('submit',async e=>{e.preventDefault();const email=$('#loginEmail').value.trim().toLowerCase(),password=$('#loginPassword').value;
 if(!password){status('Enter your password or request an email code.',true);return;}
 status('Signing in…');const {error}=await supabase.auth.signInWithPassword({email,password});if(error)status(error.message,true);else{verified=false;await syncSession();}
});
$('#sendCode').onclick=async()=>{const email=$('#loginEmail').value.trim().toLowerCase();if(!$('#loginEmail').reportValidity())return;
 const b=$('#sendCode');b.disabled=true;status('Sending email code…');
 const {error}=await supabase.auth.signInWithOtp({email,options:{shouldCreateUser:true}});b.disabled=false;
 if(error){status(error.message,true);return;}codeForm.hidden=false;status('Enter the code sent to your email.');$('#emailCode').focus();
};
codeForm.onsubmit=async e=>{e.preventDefault();verified=true;const {error}=await supabase.auth.verifyOtp({email:$('#loginEmail').value.trim().toLowerCase(),token:$('#emailCode').value.trim(),type:'email'});
 if(error){verified=false;status(error.message,true);return;}await syncSession();};
passForm.onsubmit=async e=>{e.preventDefault();const password=$('#newPassword').value;if(password!==$('#confirmPassword').value){status('Passwords do not match.',true);return;}
 const b=passForm.querySelector('button');b.disabled=true;
 const {error}=await supabase.auth.updateUser({password,data:{admin_password_set:true}});b.disabled=false;
 if(error){status(error.message,true);return;}verified=false;passForm.reset();passForm.hidden=true;login.hidden=false;await syncSession();};
async function signOut(){const {error}=await supabase.auth.signOut();if(error){status(error.message,true);return;}session=null;authorized=false;verified=false;lastUser=null;$('#workspace').hidden=true;$('#authGate').hidden=false;$('#profileMenu').hidden=true;login.hidden=false;codeForm.hidden=true;passForm.hidden=true;status('Signed out.');}
$('#signOut').onclick=signOut;$('#staffSignOut').onclick=signOut;
supabase.auth.onAuthStateChange(()=>{setTimeout(()=>syncSession().catch(e=>status(e.message,true)),0);});
syncSession().catch(e=>status(e.message,true));
