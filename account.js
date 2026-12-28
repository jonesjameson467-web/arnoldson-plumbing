// Firebase web configuration is public client configuration, not a private credential.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, sendEmailVerification, sendPasswordResetEmail,
  signOut, reload
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore, collection, doc, setDoc, getDocs, getDoc, query, orderBy, limit, serverTimestamp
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
    ? 'Save your recent plumbing request in your private account history.'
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
  if (!dialog.open) dialog.showModal();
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
  if (dialog.open && u.emailVerified) loadHistory(u);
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
      return listItem(String(value.serviceType || 'Plumbing request'), date ? date.toLocaleString() : 'Date unavailable');
    });
    history.replaceChildren(...(items.length ? items : [listItem('No saved requests yet.')]));
  } catch {
    if (token === historyRun && user()?.uid === u.uid) history.replaceChildren(listItem('Request history is unavailable. Try Refresh history.'));
  }
}
async function savePending(u) {
  if (!u || user()?.uid !== u.uid || !pending.length) return;
  const records = [...pending];
  for (const item of records) {
    if (user()?.uid !== u.uid) break;
    // Prevent the same inquiry from creating additional records on retry.
    const ref = doc(db,'users',u.uid,'requests',item.id);
    try {
      await setDoc(ref,{serviceType:item.serviceType,submittedAt:serverTimestamp()});
    } catch (error) {
      // A previous write may have succeeded even if its acknowledgment was lost.
      if (!u.emailVerified) throw error;
      const existing = await getDoc(ref);
      if (!existing.exists()) throw error;
    }
    pending = pending.filter(record => record.id !== item.id);
  }
  offer.hidden = true;
  renderAccount(u);
  tell('Your request was saved to your account.', 'success');
}
async function trySaveAfterAuth(u) {
  if (!pending.length) return;
  try { await savePending(u); }
  catch { tell('You are signed in, but your request history could not be saved. Your original inquiry was sent. Use Save request to try again.', 'error'); }
}
byId('account-open').addEventListener('click', () => openAccount());
byId('account-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { byId('account-password').value = ''; });
byId('offer-create').addEventListener('click',()=>openAccount('create'));
byId('offer-signin').addEventListener('click',()=>openAccount('signin'));
byId('offer-dismiss').addEventListener('click',()=>{offer.hidden=true; pending=[];});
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
  dialog.close();
  byId('request').scrollIntoView({behavior:'smooth'});
  byId('contact-form').querySelector('input').focus({preventScroll:true});
});
byId('account-signout').addEventListener('click',()=>run(async()=>{
  pending=[]; offer.hidden=true; history.replaceChildren(); historyRun++;
  await signOut(auth);
  tell('Signed out.', 'success');
  setMode('signin');
}));
document.addEventListener('plumbing-request-sent',event=>{
  const serviceType=event.detail?.serviceType;
  if (!knownServices.has(serviceType)) return;
  pending.push({id:crypto.randomUUID(),serviceType});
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
});

export { auth, db };
