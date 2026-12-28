// Firebase web configuration is public client configuration, not a private credential.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, sendEmailVerification, sendPasswordResetEmail,
  signOut, reload
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore, collection, doc, setDoc, getDocs, getDoc, deleteDoc, query, orderBy, limit, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyA0ZdfelAxl2N06SRkn_hJpz8y80r-NHN0',
  authDomain: 'arnoldson-plumbing-964f2.firebaseapp.com',
  projectId: 'arnoldson-plumbing-964f2',
  storageBucket: 'arnoldson-plumbing-964f2.firebasestorage.app',
  messagingSenderId: '590649758909',
  appId: '1:590649758909:web:0ec36df9bb280f81c0d3d4'
});
const auth = getAuth(app);
const db = getFirestore(app);
const byId = id => document.getElementById(id);
const dialog = byId('account-dialog');
const accountForm = byId('auth-form');
const status = byId('account-status');
const history = byId('request-history');
const offer = byId('account-offer');
const controls = [...dialog.querySelectorAll('button, input')];
const knownServices = new Set([...document.querySelectorAll('#contact-form select[name="service"] option')].map(o => o.value).filter(Boolean));
let mode = 'signin';
let busy = false;
let pending = [];
const callKey='arnoldson-call-attempt';
try { const call=JSON.parse(sessionStorage.getItem(callKey)||'null'); if(call && Date.now()-call.time<86400000 && typeof call.id==='string') pending.push(call); } catch {}
let activeSave=false, settingsRun=0;
const blankRecord=(kind,serviceType)=>({kind,serviceType,name:'',phone:'',email:'',location:'',address:'',message:''});
let historyRun = 0;
let currentUid = null;

function tell(message='', type='') {
  status.textContent = message;
  status.dataset.state = type;
}
function lock(value) {
  busy = value;
  controls.forEach(control => { if (control.id !== 'account-close') control.disabled = value; });
}
function user() {
  const u = auth.currentUser;
  return u && !u.isAnonymous ? u : null;
}
function setMode(next) {
  mode = next;
  const create = mode === 'create';
  byId('account-title').textContent = create ? 'Create an account' : 'Sign in';
  byId('account-intro').textContent = pending.length
    ? 'Save your recent plumbing requests or call-link activity in your private account history.'
    : create ? 'Create an account to keep track of future plumbing requests.' : 'Sign in to see your private request history.';
  byId('account-password').autocomplete = create ? 'new-password' : 'current-password';
  byId('account-password').minLength = create ? 8 : 0;
  byId('password-hint').hidden = !create;
  byId('forgot-password').hidden = create;
  byId('auth-submit').textContent = create ? 'Create account' : 'Sign in';
  byId('mode-prompt').textContent = create ? 'Already have an account?' : 'New here?';
  byId('auth-switch').textContent = create ? 'Sign in' : 'Create an account';
}
function openAccount(next='signin') {
  tell();
  if (!user()) setMode(next);
  document.querySelector('main').hidden=true;
  dialog.hidden=false;
  window.history.replaceState(null,'','#account');
  window.scrollTo(0,0);
  renderAccount(user());
}
function renderAccount(u) {
  byId('account-open').hidden = false;
  byId('account-open').textContent = u ? 'My Account' : 'Sign in / Account';
  byId('account-auth').hidden = !!u;
  byId('account-dashboard').hidden = !u;
  if (!u) {
    historyRun++;
    history.replaceChildren();
    byId('settings-form').reset(); settingsRun++;
    currentUid = null;
    byId('account-identity').textContent = '';
    setMode(mode);
    return;
  }
  if (currentUid !== u.uid) {
    historyRun++;
    history.replaceChildren();
    currentUid = u.uid;
  }
  byId('account-title').textContent = 'My Account';
  byId('account-identity').textContent = u.email || 'Signed in';
  byId('verify-panel').hidden = u.emailVerified;
  byId('history-panel').hidden = !u.emailVerified;
  byId('save-pending').hidden = pending.length === 0;
  byId('settings-panel').hidden=!u.emailVerified;
  if (!dialog.hidden && u.emailVerified) { loadHistory(u); loadSettings(u); }
}
function formatError(error) {
  const code = error?.code || '';
  if (code === 'auth/email-already-in-use' || code === 'auth/account-exists-with-different-credential') return 'An account already exists for this email. Sign in with your original method.';
  if (['auth/invalid-credential','auth/user-not-found','auth/wrong-password','auth/invalid-email'].includes(code)) return 'That email or password is not valid. Try again or reset your password.';
  if (code === 'auth/weak-password') return 'Please choose a stronger password.';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'Google sign-in was closed. You can try again.';
  if (code === 'auth/popup-blocked') return 'Your browser blocked the Google sign-in window. Allow pop-ups for this website, or sign in using email.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'auth/network-request-failed' || code === 'unavailable') return 'Connection unavailable. Please try again.';
  return 'We could not complete that action. Please try again.';
}
async function run(action) {
  if (busy) return;
  tell();
  lock(true);
  try { await action(); }
  catch (error) { tell(formatError(error), 'error'); }
  finally { lock(false); }
}
function listItem(title, date) {
  const li = document.createElement('li');
  const strong = document.createElement('strong');
  strong.textContent = title;
  li.append(strong);
  if (date) {
    const small = document.createElement('small');
    small.textContent = date;
    li.append(small);
  }
  return li;
}
async function loadHistory(u) {
  if (!u?.emailVerified) return;
  const token = ++historyRun;
  history.replaceChildren(listItem('Loading your requests…'));
  try {
    const result = await getDocs(query(collection(db,'users',u.uid,'requests'), orderBy('submittedAt','desc'), limit(50)));
    if (token !== historyRun || user()?.uid !== u.uid) return;
    const items = result.docs.map(snapshot => {
      const value = snapshot.data();
      const date = value.submittedAt?.toDate?.();
      const li=listItem(String(value.kind==='call'?'Call link opened':value.serviceType||'Plumbing request'),date?date.toLocaleString():'Date unavailable');
      const state=document.createElement('span');state.className='request-state';state.textContent=value.kind==='call'?'Call attempted (link opened)':value.status||'Submitted';li.append(state);
      if(value.kind!=='call'){
        const details=document.createElement('details'), summary=document.createElement('summary');summary.textContent='View request details';details.append(summary);
        for(const [key,label] of Object.entries({name:'Name',phone:'Phone',email:'Email',location:'City or ZIP',address:'Service address',message:'Your message'})){
          if(!value[key])continue;const row=document.createElement('p');const title=document.createElement('strong');title.textContent=label+': ';row.append(title,document.createTextNode(value[key]));details.append(row);
        } li.append(details);
      }
      if(value.reply){const reply=document.createElement('div');reply.className='request-reply';const title=document.createElement('strong');title.textContent='Reply from Arnoldson Plumbing';const body=document.createElement('p');body.textContent=value.reply;reply.append(title,body);li.append(reply);}
      return li;
    });
    history.replaceChildren(...(items.length ? items : [listItem('No saved requests yet.')]));
  } catch {
    if (token === historyRun && user()?.uid === u.uid) history.replaceChildren(listItem('Request history is unavailable. Try Refresh history.'));
  }
}
async function savePending(u) {
  if (!u || user()?.uid !== u.uid || !pending.length || activeSave) return;
  activeSave=true;
  try {
  const records = [...pending];
  for (const item of records) {
    if (user()?.uid !== u.uid) break;
    // Prevent the same inquiry from creating additional records on retry.
    const ref = doc(db,'users',u.uid,'requests',item.id);
    try {
      const {id,time,...fields}=item; await setDoc(ref,{...fields,status:'Submitted',submittedAt:serverTimestamp()});
    } catch (error) {
      // A previous write may have succeeded even if its acknowledgment was lost.
      if (!u.emailVerified) throw error;
      const existing = await getDoc(ref);
      if (!existing.exists()) throw error;
    }
    pending = pending.filter(record => record.id !== item.id);
    if(item.kind==='call') {try{sessionStorage.removeItem(callKey);}catch{}}
  }
  offer.hidden = true;
  renderAccount(u);
  tell('Your activity was saved to your account.', 'success');
  } finally { activeSave=false; }
}
async function trySaveAfterAuth(u) {
  if (!pending.length) return;
  try { await savePending(u); }
  catch { tell('You are signed in, but your request history could not be saved. Your original inquiry was sent. Use Save request to try again.', 'error'); }
}
byId('account-open').addEventListener('click', () => openAccount());
function closeAccount(hash=''){
  dialog.hidden=true; document.querySelector('main').hidden=false;byId('account-password').value='';
  window.history.replaceState(null,'',hash||window.location.pathname+window.location.search);
}
byId('account-close').addEventListener('click',()=>closeAccount());
document.querySelectorAll('.site-nav a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{if(!dialog.hidden)closeAccount(a.hash);}));
byId('admin-open').addEventListener('click',()=>{if(!dialog.hidden)closeAccount();});
window.addEventListener('hashchange',()=>{if(location.hash==='#account'&&dialog.hidden)openAccount();else if(location.hash!=='#account'&&!dialog.hidden)closeAccount(location.hash);});
byId('offer-create').addEventListener('click',()=>openAccount('create'));
byId('offer-signin').addEventListener('click',()=>openAccount('signin'));
byId('offer-dismiss').addEventListener('click',()=>{offer.hidden=true; pending=[];try{sessionStorage.removeItem(callKey)}catch{}});
byId('auth-switch').addEventListener('click',()=>{tell(); setMode(mode==='create'?'signin':'create');});
accountForm.addEventListener('submit',event=>{
  event.preventDefault();
  const email=byId('account-email').value.trim();
  const password=byId('account-password').value;
  run(async()=>{
    const create=mode==='create';
    const result=create
      ? await createUserWithEmailAndPassword(auth,email,password)
      : await signInWithEmailAndPassword(auth,email,password);
    byId('account-password').value='';
    if (create) {
      try { await sendEmailVerification(result.user); }
      catch { tell('Account created, but verification email could not be sent. Use Resend email.', 'error'); }
    }
    renderAccount(result.user);
    await trySaveAfterAuth(result.user);
  });
});
byId('google-auth').addEventListener('click',()=>run(async()=>{
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  const result=await signInWithPopup(auth,provider);
  renderAccount(result.user);
  await trySaveAfterAuth(result.user);
}));
byId('forgot-password').addEventListener('click',()=>{
  const field=byId('account-email');
  if (!field.reportValidity()) return;
  run(async()=>{
    try { await sendPasswordResetEmail(auth,field.value.trim()); }
    catch (error) { if (error?.code !== 'auth/user-not-found') throw error; }
    tell('If an account exists for that email, a password reset link has been requested.', 'success');
  });
});
byId('verify-resend').addEventListener('click',()=>run(async()=>{
  const u=user();
  if (!u) return;
  await sendEmailVerification(u);
  tell('Verification email requested. Check your inbox and spam folder.', 'success');
}));
byId('verify-refresh').addEventListener('click',()=>run(async()=>{
  const u=user();
  if (!u) return;
  await reload(u);
  await u.getIdToken(true);
  renderAccount(u);
  tell(u.emailVerified?'Your email is verified.':'Email not verified yet. Open the verification link and try again.',u.emailVerified?'success':'error');
}));
byId('save-request').addEventListener('click',()=>run(async()=>{await savePending(user());}));
byId('history-refresh').addEventListener('click',()=>run(async()=>{await loadHistory(user());}));
byId('new-request').addEventListener('click',()=>{
  closeAccount('#request');
  byId('request').scrollIntoView({behavior:'smooth'});
  byId('contact-form').querySelector('input').focus({preventScroll:true});
});
byId('account-signout').addEventListener('click',()=>run(async()=>{
  pending=[]; try{sessionStorage.removeItem(callKey)}catch{} offer.hidden=true; history.replaceChildren(); historyRun++;
  byId("contact-form").reset(); settingsForm.reset();
  await signOut(auth);
  tell('Signed out.', 'success');
  setMode('signin');
}));
document.addEventListener('plumbing-request-sent',event=>{
  const serviceType=event.detail?.serviceType;
  if (!knownServices.has(serviceType)) return;
  const record=blankRecord('inquiry',serviceType);
  for(const [key,max] of Object.entries({name:120,phone:40,email:254,location:100,address:200,message:2500})) record[key]=String(event.detail[key]||'').slice(0,max);
  pending.push({id:crypto.randomUUID(),...record});
  const u=user();
  if (u) {
    savePending(u).catch(()=>{
      offer.hidden=false;
      byId('form-status').textContent='Your message was sent, but it could not be saved to your account history. You can save it in My Account.';
    });
  } else {
    offer.hidden=false;
  }
});
onAuthStateChanged(auth,u=>{
  renderAccount(u && !u.isAnonymous ? u : null);
  if(location.hash==='#account'&&dialog.hidden)openAccount();
  if(u&&!u.isAnonymous&&u.emailVerified&&dialog.hidden)loadSettings(u);
});

const settingsForm=byId('settings-form'), settingsStatus=byId('settings-status');
const settingsRef=u=>doc(db,'users',u.uid,'settings','contact');
async function loadSettings(u){
  if(!u?.emailVerified)return;const token=++settingsRun;
  try{const snap=await getDoc(settingsRef(u));if(token!==settingsRun||user()?.uid!==u.uid)return;
    const values=snap.data()||{};for(const key of ['name','phone','location','address']){
      settingsForm.elements[key].value=values[key]||'';
      const target=byId('contact-form').elements[key];if(target&&!target.value)target.value=values[key]||'';
    }
    const email=byId('contact-form').elements.email;if(!email.value)email.value=u.email||'';
  }catch{settingsStatus.textContent='Saved details could not be loaded.';}
}
settingsForm.addEventListener('submit',e=>{e.preventDefault();const u=user();if(!u?.emailVerified)return;
  run(async()=>{const data={};for(const key of ['name','phone','location','address'])data[key]=settingsForm.elements[key].value.trim();await setDoc(settingsRef(u),data);settingsStatus.textContent='Contact details saved.';await loadSettings(u);});
});
byId('clear-settings').addEventListener('click',()=>run(async()=>{const u=user();if(!u?.emailVerified)return;await deleteDoc(settingsRef(u));settingsForm.reset();settingsStatus.textContent='Saved contact details cleared.';}));
byId('account-review').addEventListener('click',()=>{closeAccount('#reviews');byId('reviews').scrollIntoView();byId('review-write').click();});
byId('account-password-reset').addEventListener('click',()=>run(async()=>{const u=user();if(!u?.email)return;await sendPasswordResetEmail(auth,u.email);tell('Password reset requested. Check your email.','success');}));
let lastCall=0;
document.querySelectorAll('a[href^="tel:"]').forEach(a=>a.addEventListener('click',()=>{
  if(Date.now()-lastCall<15000)return;lastCall=Date.now();
  const call={id:crypto.randomUUID(),time:Date.now(),...blankRecord('call','Call link opened')};
  pending=pending.filter(r=>r.kind!=='call');pending.push(call);
  try{sessionStorage.setItem(callKey,JSON.stringify(call));}catch{}
  const u=user();if(u)savePending(u).catch(()=>{}); 
}));
export { auth, db };
