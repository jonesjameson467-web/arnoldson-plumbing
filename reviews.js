import { auth, db } from './account.js?v=3';
import { onIdTokenChanged } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, query, where, limit, serverTimestamp, collectionGroup
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const $=id=>document.getElementById(id);
const states=['Submitted','Under review','Contacted','Scheduled','Completed','Closed'];
const adminEmail='arnoldsonplumbing@gmail.com';
let reviewVersion=0, adminVersion=0, canAdmin=false;
const isVerified=u=>!!u&&!u.isAnonymous&&u.emailVerified;
// Display-only, intentionally limited word filter. Moderation is separate.
const forbidden=/\b(?:fuck\w*|shit\w*|bitch\w*|asshole\w*|cunt\w*|dick\w*|pussy\w*|porn\w*|sexual\w*|sex|nude\w*|naked|penis|vagina|orgasm\w*|masturbat\w*|cock\w*|slut\w*|whore\w*)\b/gi;
function filtered(text) {
  const fragment=document.createDocumentFragment();
  let cursor=0;
  for(const match of String(text).matchAll(forbidden)) {
    fragment.append(document.createTextNode(String(text).slice(cursor,match.index)));
    const span=document.createElement('span');
    span.className='filtered-word'; span.setAttribute('aria-label','Filtered word');
    span.textContent='●'.repeat(Math.min(match[0].length,10)); fragment.append(span);
    cursor=match.index+match[0].length;
  }
  fragment.append(document.createTextNode(String(text).slice(cursor)));
  return fragment;
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function card(snapshot,admin=false){
  const data=snapshot.data(), card=el('article',null,'review-card');
  const title=el('strong');title.append(filtered(data.displayName||'Customer'));
  const stars=el('div','★'.repeat(Math.max(0,Math.min(5,Number(data.rating)||0)))+'☆'.repeat(5-Math.max(0,Math.min(5,Number(data.rating)||0))),'review-stars');
  stars.setAttribute('aria-label',String(data.rating)+' out of 5 stars');
  const comment=el('p');comment.append(filtered(data.comment||''));
  card.append(title,stars,comment);
  const date=data.updatedAt?.toDate?.();
  if(date)card.append(el('small',date.toLocaleDateString(),'form-note'));
  if(admin){
    const state=el('p',data.visible?'Public review':'Hidden review','form-note');
    const btn=el('button',data.visible?'Hide review':'Publish review','secondary-btn');btn.type='button';
    btn.addEventListener('click',async()=>{
      if(!canAdmin)return;btn.disabled=true;
      try{await updateDoc(snapshot.ref,{visible:!data.visible});await Promise.all([loadPublic(),loadAdmin()]);}
      catch{state.textContent='Could not change review visibility.';btn.disabled=false;}
    });card.append(state,btn);
  }
  return card;
}
async function loadPublic(){
  const ver=++reviewVersion;
  try{
    const result=await getDocs(query(collection(db,'reviews'),where('visible','==',true),limit(50)));
    if(ver!==reviewVersion)return;
    const records=[...result.docs].sort((a,b)=>(b.data().updatedAt?.toMillis?.()||0)-(a.data().updatedAt?.toMillis?.()||0));
    $('reviews-list').replaceChildren(...records.map(r=>card(r)));
    $('reviews-state').textContent=records.length?'':'No customer reviews yet. Be the first to share your experience.';
  }catch{$('reviews-state').textContent='Reviews are temporarily unavailable.';}
}
const reviewForm=$('review-form'), submitReview=$('review-submit');
let pendingReview=false, editorOwner=null, editorRun=0, savingReview=false;
function setReviewButton(){
  submitReview.textContent=isVerified(auth.currentUser)?'Post review':'Continue to sign in';
}
function closeEditor(){
  editorRun++;pendingReview=false;editorOwner=null;reviewForm.reset();
  $('review-editor').hidden=true;$('review-status').textContent='';
  submitReview.disabled=false;
}
async function openEditor(preserveDraft=false){
  const u=auth.currentUser, verified=isVerified(u), run=++editorRun;
  if(!preserveDraft){reviewForm.reset();$('review-status').textContent='';}
  editorOwner=verified?u.uid:null;
  $('review-editor').hidden=false;
  $('review-title').textContent='Write a review';
  setReviewButton();
  $('review-editor').scrollIntoView({behavior:'smooth',block:'start'});
  if(!verified){
    submitReview.disabled=false;
    $('review-status').textContent='You can write your review now. Sign in or create an account when you’re ready to post.';
    return;
  }
  submitReview.disabled=true;
  $('review-status').textContent='Loading your review…';
  try{
    const snap=await getDoc(doc(db,'reviews',u.uid));
    if(run!==editorRun||auth.currentUser?.uid!==u.uid)return;
    if(snap.exists()){
      const d=snap.data();
      $('review-title').textContent='Edit your review';
      if(!preserveDraft){
        reviewForm.elements.displayName.value=d.displayName;
        reviewForm.elements.rating.value=String(d.rating);
        reviewForm.elements.comment.value=d.comment;
      }
      $('review-status').textContent=preserveDraft?'You already have a review. Posting this draft will replace it.':d.visible?'':'This review is currently hidden by moderation.';
      submitReview.textContent='Save changes';
    }else{
      if(!preserveDraft&&!reviewForm.elements.displayName.value)reviewForm.elements.displayName.value=(u.displayName||'').slice(0,60);
      $('review-status').textContent=preserveDraft?'You’re signed in. Review your draft and post when ready.':'';
    }
    submitReview.disabled=false;
  }catch{
    if(run!==editorRun)return;
    $('review-status').textContent='Could not load your previous review. Close and reopen the editor to try again.';
  }
}
$('review-write').addEventListener('click',()=>openEditor());
$('review-cancel').addEventListener('click',closeEditor);
$('account-close').addEventListener('click',()=>{
  if(pendingReview&&!isVerified(auth.currentUser)){
    pendingReview=false;
    $('review-editor').scrollIntoView({behavior:'smooth',block:'start'});
  }
});
reviewForm.addEventListener('submit',async e=>{
  e.preventDefault();
  if(savingReview||submitReview.disabled)return;
  const u=auth.currentUser,data=new FormData(reviewForm);
  const displayName=String(data.get('displayName')).trim(),comment=String(data.get('comment')).trim(),rating=Number(data.get('rating'));
  if(!displayName||!comment||!Number.isInteger(rating)||rating<1||rating>5){
    $('review-status').textContent='Enter a name, rating and review.';return;
  }
  if(!isVerified(u)){
    pendingReview=true;
    $('account-open').click();
    return;
  }
  savingReview=true;submitReview.disabled=true;
  const run=editorRun;
  try{
    const ref=doc(db,'reviews',u.uid),snap=await getDoc(ref);
    if(auth.currentUser?.uid!==u.uid||run!==editorRun)return;
    await setDoc(ref,{displayName,rating,comment,visible:snap.exists()?snap.data().visible:true,updatedAt:serverTimestamp()});
    if(run===editorRun){
      $('review-status').textContent='Thank you! Your review has been saved.';
      $('review-title').textContent='Edit your review';submitReview.textContent='Save changes';
    }
    await loadPublic();
  }catch{if(run===editorRun)$('review-status').textContent='Could not save your review. Please try again.';}
  finally{savingReview=false;if(run===editorRun)submitReview.disabled=false;}
});
function adminRequest(snapshot){
  const d=snapshot.data(), box=el('article',null,'admin-request'), title=el('h4',d.kind==='call'?'Call link opened':d.serviceType||'Plumbing inquiry');
  const date=d.submittedAt?.toDate?.();
  box.append(title,el('p',date?date.toLocaleString():'Date unavailable','form-note'));
  const details=el('dl');
  for(const [label,key] of [['Name','name'],['Phone','phone'],['Email','email'],['Location','location'],['Address','address'],['Original request','message']]){
    if(d[key])details.append(el('dt',label),el('dd',String(d[key])));
  }
  box.append(details);
  if(d.kind==='call'){box.append(el('p','A telephone link was opened. This is not confirmation of a completed phone call.','form-note'));return box;}
  const form=el('form'), statusLabel=el('label','Status'), select=el('select');
  for(const text of states){const option=el('option',text);option.value=text;select.append(option);}select.value=states.includes(d.status)?d.status:'Submitted';
  statusLabel.append(select);
  const replyLabel=el('label','Reply to customer (visible in their account)'), reply=el('textarea');reply.rows=3;reply.maxLength=3000;reply.value=d.reply||'';replyLabel.append(reply);
  const btn=el('button','Save status and reply','primary-btn');btn.type='submit';
  const result=el('p',null,'form-note');result.setAttribute('role','status');
  form.append(statusLabel,replyLabel,btn,result);
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!canAdmin)return;btn.disabled=true;
    try{await updateDoc(snapshot.ref,{status:select.value,reply:reply.value.trim(),updatedAt:serverTimestamp()});result.textContent='Saved. The reply is visible in the customer’s account.';}
    catch{result.textContent='Could not save the update.';}finally{btn.disabled=false;}
  });box.append(form);return box;
}
async function loadAdmin(){
  if(!canAdmin)return;const version=++adminVersion;
  $('admin-reviews-state').textContent='Loading reviews…';$('admin-requests-state').textContent='Loading requests…';
  try{
    const result=await getDocs(query(collection(db,'reviews'),limit(100)));
    if(!canAdmin||version!==adminVersion)return;
    $('admin-reviews').replaceChildren(...result.docs.map(item=>card(item,true)));
    $('admin-reviews-state').textContent=result.empty?'No reviews yet.':'';
  }catch{if(canAdmin)$('admin-reviews-state').textContent='Reviews unavailable.';}
  try{
    const result=await getDocs(query(collectionGroup(db,'requests'),limit(100)));
    if(!canAdmin||version!==adminVersion)return;
    const records=[...result.docs].sort((a,b)=>(b.data().submittedAt?.toMillis?.()||0)-(a.data().submittedAt?.toMillis?.()||0));
    $('admin-requests').replaceChildren(...records.map(adminRequest));
    $('admin-requests-state').textContent=records.length?'':'No saved requests yet. Guest inquiries without accounts remain in Formspree.';
  }catch{if(canAdmin)$('admin-requests-state').textContent='Request history unavailable.';}
}
$('admin-open').addEventListener('click',()=>{if(canAdmin){$('admin-panel').hidden=false;loadAdmin();$('admin-panel').scrollIntoView({behavior:'smooth'});}});
$('admin-close').addEventListener('click',()=>{$('admin-panel').hidden=true;});
$('admin-refresh').addEventListener('click',loadAdmin);
onIdTokenChanged(auth,async u=>{
  $('review-write').hidden=false;
  if(editorOwner&&(!isVerified(u)||editorOwner!==u.uid))closeEditor();
  if(pendingReview&&isVerified(u)){
    pendingReview=false;
    $('account-close').click();
    window.history.replaceState(null,'','#reviews');
    await openEditor(true);
  }else if(!editorOwner){setReviewButton();}
  canAdmin=false;adminVersion++;$('admin-open').hidden=true;$('admin-panel').hidden=true;
  $('admin-reviews').replaceChildren();$('admin-requests').replaceChildren();
  if(isVerified(u)){
    try{
      const result=await u.getIdTokenResult();
      if(auth.currentUser?.uid!==u.uid)return;
      canAdmin=u.email?.toLowerCase()===adminEmail&&result.signInProvider==='google.com';
      $('admin-open').hidden=!canAdmin;
    }catch{}
  }
});
loadPublic();

