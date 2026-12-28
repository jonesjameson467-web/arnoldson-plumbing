'use strict';
const form=document.getElementById('contact-form');
if(form){
  document.querySelectorAll('[data-online]').forEach(el=>el.hidden=false);
  const status=document.getElementById('form-status'), submit=form.querySelector('button[type="submit"]');
  let busy=false, until=0, timer;
  function refresh(){
    const remaining=Math.max(0,Math.ceil((until-Date.now())/1000));
    submit.disabled=busy||remaining>0;
    submit.textContent=busy?'Sending…':remaining?'Send again in '+remaining+'s':'Send message';
    if(remaining===0&&timer){clearInterval(timer);timer=null;}
  }
  function wait(seconds){until=Date.now()+Math.max(1,seconds)*1000;if(!timer)timer=setInterval(refresh,250);refresh();}
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy||Date.now()<until)return;
    busy=true;refresh();status.dataset.state='';status.textContent='Sending your message…';
    const payload=new FormData(form);
    try{
      const result=await fetch('/api/inquiry',{method:'POST',body:payload,headers:{Accept:'application/json'}});
      if(result.status===429){wait(Number(result.headers.get('Retry-After'))||15);status.dataset.state='error';status.textContent='Please wait before sending another request.';return;}
      if(!result.ok)throw Error('Submission failed');
      wait(15);form.reset();status.dataset.state='success';
      status.textContent=payload.get('email')?'Your request was sent. Check your email for our response.':'Your request was sent. We will contact you at the number you provided.';
      const detail={serviceType:String(payload.get('service')||'')};
      for(const key of ['name','phone','email','location','address','message'])detail[key]=String(payload.get(key)||'');
      document.dispatchEvent(new CustomEvent('plumbing-request-sent',{detail}));
    }catch{status.dataset.state='error';status.textContent='Your message could not be sent. Please try again or call (518) 318-2979.';}
    finally{busy=false;refresh();}
  });
}
