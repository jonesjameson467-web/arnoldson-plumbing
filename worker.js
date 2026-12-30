const WINDOW=15000;
const SERVICE_NAMES=new Set(['Leaks or pipe repairs','Drains and clogs','Toilets, faucets and fixtures','Water heaters','Parts and delivery','Other plumbing service']);
const FIELDS={name:120,phone:40,email:254,location:100,address:200,service:100,message:2500};
function json(data,status=200,headers={}){return Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});}
export class InquiryLimiter {
  constructor(ctx){this.ctx=ctx;}
  async fetch(request){
    if(request.method!=='POST')return json({error:'Method not allowed'},405);
    const storage=this.ctx.storage;
    const result=await storage.transaction(async tx=>{
      const now=Date.now(), next=(await tx.get('next'))||0;
      if(now<next)return Math.ceil((next-now)/1000);
      await tx.put('next',now+WINDOW);
      return 0;
    });
    if(result)return json({error:'Wait before submitting again'},429,{'Retry-After':String(result)});
    await storage.setAlarm(Date.now()+60000);
    return json({ok:true});
  }
  async alarm(){
    const next=await this.ctx.storage.get('next');
    if(next&&next>Date.now())await this.ctx.storage.setAlarm(next+60000);
    else await this.ctx.storage.deleteAll();
  }
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    // Send visitors from the legacy Workers site to the canonical Pages site.
    // Keep the inquiry API and Google verification endpoint available.
    if(url.hostname==='arnoldson-plumbing.late-silence-2482.workers.dev' &&
       url.pathname!=='/api/inquiry' &&
       url.pathname!=='/googledd0b18af6bf0b305.html'){
      url.protocol='https:';
      url.hostname='arnoldsonplumbing.pages.dev';
      url.port='';
      return Response.redirect(url.toString(),301);
    }
    // Keep Google's required .html verification URL accessible without a redirect.
    if(url.pathname==='/googledd0b18af6bf0b305.html' && (request.method==='GET'||request.method==='HEAD')){
      const asset=new URL(request.url);asset.pathname='/googledd0b18af6bf0b305';
      return env.ASSETS.fetch(new Request(asset,request));
    }
    if(url.pathname!=='/api/inquiry')return env.ASSETS.fetch(request);
    if(request.method!=='POST')return json({error:'Method not allowed'},405,{'Allow':'POST'});
    const origin=request.headers.get('Origin');
    if(origin&&origin!==url.origin)return json({error:'Invalid origin'},403);
    // Bound the amount of data read, even if the caller omits Content-Length.
    const reader=request.body?.getReader();if(!reader)return json({error:'Missing form'},400);
    const chunks=[];let size=0;
    try {while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>32768){await reader.cancel();return json({error:'Request too large'},413);}chunks.push(value);}}catch{return json({error:'Invalid request'},400);}
    const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.byteLength;}
    let incoming;
    try{incoming=await new Response(bytes,{headers:{'Content-Type':request.headers.get('Content-Type')||''}}).formData();}catch{return json({error:'Invalid form'},400);}
    if(incoming.get('_gotcha'))return json({error:'Invalid form'},400);
    const payload=new FormData();
    for(const [key,max] of Object.entries(FIELDS)){
      const raw=incoming.get(key)??'';
      if(typeof raw!=='string'||raw.length>max)return json({error:'Invalid form field'},400);
      const value=raw.trim();
      if(['name','phone','location','service','message'].includes(key)&&!value)return json({error:'Required field missing'},400);
      if(key==='email'&&value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))return json({error:'Invalid email'},400);
      if(key==='service'&&!SERVICE_NAMES.has(value))return json({error:'Invalid service'},400);
      payload.set(key,value);
    }
    payload.set('_subject','New Arnoldson Plumbing inquiry');
    const ip=request.headers.get('CF-Connecting-IP')||'unknown';
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip));
    const key=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    try{
      const limiter=env.INQUIRY_LIMITER.get(env.INQUIRY_LIMITER.idFromName(key));
      const permit=await limiter.fetch('https://limiter.internal/',{method:'POST'});
      if(!permit.ok)return permit.status===429?permit:json({error:'Please try later'},503);
      const response=await fetch(env.FORMSPREE_ENDPOINT||'https://formspree.io/f/mqpbnaae',{method:'POST',body:payload,headers:{Accept:'application/json'}});
      if(response.status===429)return json({error:'Please wait before submitting again'},429,{'Retry-After':'15'});
      if(!response.ok)return json({error:'Unable to deliver inquiry'},502);
      return json({ok:true});
    }catch{return json({error:'Unable to deliver inquiry'},503);}
  }
};
