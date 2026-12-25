/* Keeps everything on this device. With sync on, a copy also lives in one private GitHub repository. */
(()=>{
 const KEY='my-money-docs',OPS='my-money-ops',CFG='my-money-sync',API='https://api.github.com',L=new Set;
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
 const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{throw{code:'quota_exceeded'}}};
 const copy=x=>JSON.parse(JSON.stringify(x)),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const merge=(a,b)=>{for(const k of Object.keys(b)){if(k==='__proto__')continue;if(obj(b[k])&&obj(a[k]))merge(a[k],b[k]);else a[k]=copy(b[k])}return a};
 const apply=(P,o)=>{if(o.k==='del')delete P[o.id];else if(o.k==='set')P[o.id]=copy(o.d);else P[o.id]=merge(obj(P[o.id])?P[o.id]:{},o.d);return P};
 let P=get(KEY,{}),cfg=get(CFG,null),state=cfg?'Connecting':'Off',fresh=!cfg,busy=null,again=false,timer=0;
 const snap=()=>({docs:Object.keys(P).sort().map(id=>({id,exists:true,data:()=>copy(P[id])})),metadata:{fromCache:false}});
 const fire=()=>L.forEach(f=>f(snap()));
 const save=o=>{const n=apply(get(KEY,{}),o);if(cfg){const q=get(OPS,[]);q.push({...o,u:Math.random().toString(36).slice(2)+Date.now()});put(OPS,q)}put(KEY,n);P=n;fire();if(cfg){clearTimeout(timer);timer=setTimeout(sync,1200)}};
 const doc=id=>({get:async()=>({exists:id in P,data:()=>copy(P[id]),metadata:{fromCache:false}}),set:async d=>save({k:'set',id,d:copy(d)}),update:async d=>{if(!(id in get(KEY,{})))throw{code:'invalid_argument'};save({k:'upd',id,d:copy(d)})},delete:async()=>save({k:'del',id})});

 /* ---- GitHub ---- */
 const call=(path,o={})=>fetch(API+path,{...o,cache:'no-store',headers:{Authorization:'Bearer '+cfg.token,'X-GitHub-Api-Version':'2022-11-28',Accept:'application/vnd.github+json',...o.headers}});
 const file=()=>`/repos/${cfg.owner}/${cfg.repo}/contents/data.json`;
 const b64=t=>{const b=new TextEncoder().encode(t);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
 const sha=async t=>{const b=new TextEncoder().encode(t),h=new TextEncoder().encode(`blob ${b.length}\0`),a=new Uint8Array(h.length+b.length);a.set(h);a.set(b,h.length);return[...new Uint8Array(await crypto.subtle.digest('SHA-1',a))].map(x=>x.toString(16).padStart(2,'0')).join('')};
 const why=s=>s===401?'GitHub did not accept the token. It may have expired.':s===403||s===429?'GitHub refused. The token may not have write access to this repository.':s===404?'That repository was not found, or the token cannot open it.':'GitHub is not answering right now.';
 async function pull(){
  const r=await call(file(),{headers:{Accept:'application/vnd.github.raw+json'}});
  if(r.status===404){const q=await call(`/repos/${cfg.owner}/${cfg.repo}`);if(!q.ok)throw{status:q.status};const j=await q.json();if(!j.private)throw{msg:'That repository is public. Sync needs a private one.'};return null}
  if(!r.ok)throw{status:r.status};const text=await r.text();let j;try{j=JSON.parse(text)}catch{throw{msg:'The saved file could not be read.'}}
  if(!obj(j.docs))throw{msg:'The saved file could not be read.'};return{docs:j.docs,n:+j.n||0,sha:await sha(text)};
 }
 async function round(){
  for(let i=0;i<6;i++){
   const R=await pull(),ops=get(OPS,[]);
   if(R&&R.n<(cfg.n||0)){await new Promise(f=>setTimeout(f,700*(i+1)));continue}
   let docs;
   if(!R)docs=copy(get(KEY,{}));
   else{docs=R.docs;ops.forEach(o=>apply(docs,o))}
   if(!R||ops.length){
    const n=(R?.n||cfg.n||0)+1,w=await call(file(),{method:'PUT',body:JSON.stringify({message:'Update',content:b64(JSON.stringify({app:'my-money',n,docs})),...(R&&{sha:R.sha})})});
    if(w.status===409||w.status===422){await new Promise(f=>setTimeout(f,500*(i+1)+Math.random()*400));continue}
    if(!w.ok)throw{status:w.status};cfg.n=n;
   }else cfg.n=R.n;
   if(!cfg)return;
   const done=new Set(ops.map(o=>o.u)),left=get(OPS,[]).filter(o=>!done.has(o.u));left.forEach(o=>apply(docs,o));
   put(OPS,left);put(CFG,cfg);const changed=JSON.stringify(docs)!==JSON.stringify(get(KEY,{}));put(KEY,docs);P=docs;if(left.length)again=true;return changed;
  }
  throw{msg:'GitHub is busy. It will try again soon.'};
 }
 function sync(){
  if(!cfg)return Promise.resolve();if(busy){again=true;return busy}
  busy=(async()=>{try{const first=!fresh,ch=await round();fresh=true;state='On, last synced '+new Date().toLocaleTimeString('en-SG',{hour:'numeric',minute:'2-digit'});if(ch||first)fire()}
   catch(e){state=e?.msg||(e?.status?why(e.status):get(OPS,[]).length?'Offline. Changes will sync later.':'Offline.')}
   finally{busy=null;dispatchEvent(new Event('mm-sync'));if(again){again=false;setTimeout(sync,300)}}})();return busy}
 async function connect(token,repo,ask){
  const old=cfg;cfg={token:token.trim(),repo:repo.trim(),owner:'',n:0};
  try{
   const u=await call('/user');if(!u.ok)throw{status:u.status};cfg.owner=(await u.json()).login;
   const info=await call(`/repos/${cfg.owner}/${cfg.repo}`);if(!info.ok)throw{status:info.status};if(!(await info.json()).private)throw{msg:'That repository is public. Sync needs a private one.'};
   const R=await pull(),mine=get(KEY,{});let keep='online';
   if(R&&Object.keys(R.docs).length&&Object.keys(mine).length&&JSON.stringify(R.docs)!==JSON.stringify(mine)){keep=await ask();if(!keep)throw{msg:''}}
   if(R&&keep==='mine')put(OPS,[...Object.keys(R.docs).filter(k=>!(k in mine)).map(id=>({k:'del',id,u:'c'+id})),...Object.keys(mine).map(id=>({k:'set',id,d:mine[id],u:'c'+id}))]);else put(OPS,[]);
   put(CFG,cfg);fresh=false;await sync();if(!/^On/.test(state))throw{msg:state};
  }catch(e){cfg=old;fresh=!cfg||fresh;if(!old){localStorage.removeItem(CFG);localStorage.removeItem(OPS);state='Off'}throw{msg:e?.msg??(e?.status?why(e.status):'No connection. Check your internet and try again.')}}
 }
 const off=()=>{cfg=null;fresh=true;state='Off';clearTimeout(timer);localStorage.removeItem(CFG);localStorage.removeItem(OPS)};
 addEventListener('storage',e=>{if(e.key===KEY){P=get(KEY,{});fire()}if(e.key===CFG)cfg=get(CFG,null)});
 addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();else if(get(OPS,[]).length)sync()});
 setInterval(()=>{if(!document.hidden)sync()},30000);

 const downloads={async save({filename,data}){
  const f=new File([data],filename,{type:filename.endsWith('.json')?'application/json':'text/csv'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)}};
 const db={collection:()=>({doc,onSnapshot:f=>{L.add(f);setTimeout(()=>f(snap()),0);return()=>L.delete(f)}})};
 window.claude={local:true,wait:()=>!!cfg&&!fresh,use:async n=>({db,downloads,user:{id:async()=>'me'}})[n]||null,sync:{on:()=>!!cfg,status:()=>state,now:sync,connect,off,open(){}}};
 navigator.storage?.persist?.().catch(()=>{});if(cfg)setTimeout(sync,50);
})();
