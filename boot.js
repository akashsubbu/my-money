if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
{
 const $=i=>document.getElementById(i),S=window.claude.sync,d=$('sy');
 const b=$('inst'),app=navigator.standalone||matchMedia('(display-mode: standalone)').matches;let no=false;try{no=sessionStorage.getItem('no-inst')}catch{}
 if(!app&&!no&&/iPhone|iPad/.test(navigator.userAgent))b.hidden=false;
 b.querySelector('button').onclick=()=>{b.hidden=true;try{sessionStorage.setItem('no-inst','1')}catch{}};
 const show=()=>{const on=S.on();$('syt').textContent=on?S.status():'Keeps your iPhone and Mac the same, using a private repository on your GitHub.';$('syf').hidden=on;$('sygo').textContent=on?'Sync now':'Turn on sync';$('syoff').hidden=!on};
 S.open=()=>{$('sye').textContent='';show();d.showModal()};
 addEventListener('mm-sync',()=>{if(d.open)show();document.querySelector('#v-more:not([hidden]) [data-act=sync] small')?.replaceChildren(S.status())});
 $('syx').onclick=()=>d.close();$('syoff').onclick=()=>{S.off();show()};
 const ask=()=>new Promise(f=>{const p=$('sye');p.replaceChildren('Both this device and GitHub have entries. Which should stay?',...[['online','Keep GitHub'],['mine','Keep this device']].map(([v,n])=>{const x=document.createElement('button');x.type='button';x.className='quiet wide';x.textContent=n;x.dataset.keep=v;x.onclick=()=>{p.textContent='';f(v)};return x}))});
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();const g=$('sygo');if(g.disabled)return;$('sye').textContent='';
  if(S.on()){g.disabled=true;await S.now();g.disabled=false;return show()}
  const t=$('sy-tok').value,r=$('sy-repo').value;if(!t.trim()||!/^[\w.-]+$/.test(r.trim())){$('sye').textContent='Fill in both boxes first.';return}
  g.disabled=true;$('syt').textContent='Connecting';try{await S.connect(t,r,ask);$('sy-tok').value='';show()}catch(x){show();$('sye').textContent=x.msg||''}g.disabled=false};
}
