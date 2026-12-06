
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const p2=n=>String(n).padStart(2,'0');
const td=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const ym=d=>d.slice(0,7),mFull=m=>MN[+m.slice(5)-1]+' '+m.slice(0,4),dim=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate();
const inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const dLong=d=>{const[y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})};
const addDays=(d,n)=>{const[y,m,dd]=d.split('-').map(Number),x=new Date(y,m-1,dd+n);return x.getFullYear()+'-'+p2(x.getMonth()+1)+'-'+p2(x.getDate())};
const fmtT=t=>new Date(t).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
const mapA=(p,l)=>p&&p.lat?`<a class="lk" href="https://www.google.com/maps?q=${p.lat},${p.lng}" target="_blank" rel="noopener">${l}</a>`:'';
const distM=(a,b)=>{const R=6371000,r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dn=r(b.lng-a.lng),h=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const rand=n=>crypto.getRandomValues(new Uint8Array(n));
const b64=b=>{b=new Uint8Array(b);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)},ub=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

/* ---------- data ---------- */

const blank=()=>({students:[],att:{},pay:{},log:{},hol:[],leave:[],off:[],name:''});
let D=blank();

let FT=0;const save=()=>{clearTimeout(FT);FT=setTimeout(flushQ,200)};

let S={date:td(),q:'',f:'all',batch:''},KB=null;

const inMonth=(s,m)=>s.active&&(!s.join||ym(s.join)<=m);
const activeOn=d=>D.students.filter(s=>s.active&&(!s.join||s.join<=d)).sort((a,b)=>a.name.localeCompare(b.name));
const due=s=>Number(s.fee)||0;
const payList=(s,m)=>D.pay[m]?.[s.id]||[];
const paid=(s,m)=>payList(s,m).reduce((a,p)=>a+p.amt,0);
const status=(s,m)=>{const d=due(s),p=paid(s,m);return d<=0?'free':p>=d?'paid':p>0?'part':'due'};
const isHol=d=>{const h=D.hol.find(x=>d>=x.from&&d<=x.to);if(h)return h.reason||'Holiday';if(D.off.includes(new Date(d+'T00:00').getDay()))return 'Weekly off';return null};
const leaveOf=(sid,d)=>D.leave.find(x=>d>=x.from&&d<=x.to&&x.sids.includes(sid));
const eff=(sid,d)=>{const v=(D.att[d]||{})[sid];if(v)return v;if(isHol(d))return'H';if(leaveOf(sid,d))return'L';return''};
const studentsOn=d=>D.students.filter(s=>(!s.join||s.join<=d)&&(s.active||(D.att[d]||{})[s.id])).sort((a,b)=>a.name.localeCompare(b.name));
const attStats=(s,m)=>{let p=0,a=0;const now=td();for(let i=1;i<=dim(m);i++){const d=m+'-'+p2(i);if(d>now||(s.join&&d<s.join))continue;const e=eff(s.id,d);if(e=='P')p++;else if(e=='A'||e=='L')a++}return{p,a}};
let PH=new Set(),_db;
const idb=()=>_db||(_db=new Promise((res,rej)=>{const r=indexedDB.open('tuition_photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const tx=async(mode,fn)=>{const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('p',mode),q=fn(t.objectStore('p'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
const phPut=async(k,v)=>{const e=await gcm(CK,enc8.encode(JSON.stringify(v)),'ph|'+k);await tx('readwrite',s=>s.put(e,k));PH.add(k)};
const phGet=async k=>{const e=await tx('readonly',s=>s.get(k));return e&&JSON.parse(dec8.decode(await ungcm(CK,e,'ph|'+k)))};
const phDel=async k=>{if(!PH.has(k))return;PH.delete(k);try{await tx('readwrite',s=>s.delete(k))}catch(e){}};
function setAtt(sid,date,v,toggle=true){const day=D.att[date]||(D.att[date]={});if(toggle&&day[sid]==v)delete day[sid];else if(v)day[sid]=v;else delete day[sid];if(!Object.keys(day).length)delete D.att[date];save();if(day[sid]!='P'){phDel(date+'|'+sid);if(D.log[date]){delete D.log[date][sid];if(!Object.keys(D.log[date]).length)delete D.log[date];save()}}}

/* ---------- ui helpers ---------- */
function toast(m,err){const t=document.createElement('div');t.className='toast'+(err?' err':'');t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2600)}
function modal(html){const o=document.createElement('div');o.className='ov';o.innerHTML=`<div class="box" role="dialog" aria-modal="true">${html}</div>`;o.addEventListener('mousedown',e=>{if(e.target==o)o.remove()});o.addEventListener('click',e=>{if(e.target.closest('[data-close]'))o.remove()});document.body.appendChild(o);return o}
addEventListener('keydown',e=>{if(e.key=='Escape'){const o=[...document.querySelectorAll('.ov')].pop();if(o)o.remove()}else if(KB&&!sessionStorage.tu&&e.target.tagName!='INPUT'&&!document.querySelector('.ov'))KB(e)});
const ask=(msg,ok='Yes, continue')=>new Promise(r=>{const m=modal(`<h3>Please confirm</h3><p>${esc(msg)}</p><div class="dacts"><span class="sp"></span><button class="btn gh" data-close>Cancel</button><button class="btn dng" id="ok">${esc(ok)}</button></div>`);m.querySelector('#ok').onclick=()=>{m.remove();r(true)};const obs=new MutationObserver(()=>{if(!m.isConnected){obs.disconnect();r(false)}});obs.observe(document.body,{childList:true})});
const LOGO=`<svg class="lg" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#0B3B2A" stroke="#C9A24B" stroke-width="1.5"/><path d="M8 11c3-1.6 6-1.6 8 .6 2-2.2 5-2.2 8-.6v11c-3-1.6-6-1.6-8 .6-2-2.200-5-2.200-8-.6z" fill="#C9A24B"/></svg>`;
const CAM=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
const FPI=`<svg viewBox="0 0 24 24" fill="none" stroke="#E6C77A" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M12 11v3c0 2.500-.6 4.500-1.800 6.500M8 14c0 3-.5 4.500-1.500 6M16 14c0 1.800-.3 3.500-1 5M5 9a7 7 0 0 1 14 0v2M8.500 8.500a3.500 3.500 0 0 1 7 0V14"/></svg>`;

/* ---------- security: encrypted vault ---------- */
const VK='tuition_vault_v2',enc8=new TextEncoder(),dec8=new TextDecoder(),IT=600000;
const gcm=async(key,data,ad)=>{const iv=rand(12);return{iv:b64(iv),ct:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc8.encode(ad)},key,data))}};
const ungcm=(key,o,ad)=>crypto.subtle.decrypt({name:'AES-GCM',iv:ub(o.iv),additionalData:enc8.encode(ad)},key,ub(o.ct));
const aes=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
const kek=async(pw,salt,it)=>{const k=await crypto.subtle.importKey('raw',enc8.encode(pw),'PBKDF2',false,['deriveBits']);return aes(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-512',salt:ub(salt),iterations:it},k,256))};
let V=(()=>{try{return JSON.parse(localStorage[VK]||'null')}catch(e){return null}})(),RAW=null,CK=null,Q=Promise.resolve();
let fails=+localStorage.tu_fail||0,until=+localStorage.tu_until||0,lvl=+localStorage.tu_lvl||0,authAt=0;
const wait=ms=>ms>=60000?Math.ceil(ms/60000)+' min':Math.ceil(ms/1000)+' sec';
const pwBad=a=>a.length<10?'Use at least 10 characters. A few random words work well.':/^(.)\1+$/.test(a)?'Choose something less repetitive.':'';
async function flush(){if(!CK)return;try{const d=await gcm(CK,enc8.encode(JSON.stringify(D)),'data');await tx('readwrite',s=>s.put(d,'__data'));localStorage[VK]=JSON.stringify(V)}catch(e){toast('Could not save. Browser storage is full or blocked.',1)}}
const flushQ=()=>Q=Q.then(flush);
async function openVault(raw){RAW=raw;CK=await aes(raw);const e=await tx('readonly',s=>s.get('__data'));D=e?Object.assign(blank(),JSON.parse(dec8.decode(await ungcm(CK,e,'data')))):blank()}
async function createVault(pw,name){const salt=b64(rand(16)),dek=rand(32);D=blank();D.name=name;V={v:2,salt,it:IT,wp:await gcm(await kek(pw,salt,IT),dek,'wp'),f:null};RAW=dek;CK=await aes(dek);await flushQ()}
async function unlockPw(pw,verify){let dek;try{dek=new Uint8Array(await ungcm(await kek(pw,V.salt,V.it),V.wp,'wp'))}catch(e){return false}if(!verify)await openVault(dek);return true}
async function setPw(pw){V.salt=b64(rand(16));V.it=IT;V.wp=await gcm(await kek(pw,V.salt,V.it),RAW,'wp');await flushQ()}
async function attempt(pw,verify){
 if(Date.now()<until)return{ok:false,msg:'Too many wrong tries. Wait '+wait(until-Date.now())+'.'};
 if(await unlockPw(pw,verify)){fails=lvl=0;localStorage.tu_fail=0;localStorage.tu_lvl=0;return{ok:true}}
 localStorage.tu_fail=++fails;
 if(fails>=5){fails=0;localStorage.tu_fail=0;localStorage.tu_lvl=++lvl;until=Date.now()+Math.min(30*2**(lvl-1),3600)*1000;localStorage.tu_until=until;return{ok:false,msg:'Too many wrong tries. Wait '+wait(until-Date.now())+'.'}}
 return{ok:false,msg:'Wrong passphrase. '+(5-fails)+' tries left.'}}
function askPw(why,verify=true){return new Promise(res=>{let fin=false;const m=modal(`<h3>${verify?'Confirm it is you':'Passphrase needed'}</h3><p>${esc(why)}</p><div class="err" id="er"></div><label>Passphrase<input id="rp" type="password" autocomplete="off"></label><div class="dacts"><span class="sp"></span><button class="btn gh" data-close>Cancel</button><button class="btn" id="rk">Confirm</button></div>`);
 const go=async()=>{const pw=$('#rp',m).value;if(!pw)return;if(verify){const r=await attempt(pw,true);if(!r.ok)return $('#er',m).textContent=r.msg;authAt=Date.now()}fin=true;m.remove();res(pw)};
 $('#rk',m).onclick=go;$('#rp',m).onkeydown=e=>{if(e.key=='Enter')go()};$('#rp',m).focus();
 const obs=new MutationObserver(()=>{if(!m.isConnected){obs.disconnect();if(!fin)res(null)}});obs.observe(document.body,{childList:true})})}
const reauth=async(why,force)=>(!force&&Date.now()-authAt<60000)||!!await askPw(why);
async function encBackup(pw){const salt=b64(rand(16));return{tm:2,salt,it:IT,data:await gcm(await kek(pw,salt,IT),enc8.encode(JSON.stringify(D)),'bk')}}
async function decBackup(x,pw){return JSON.parse(dec8.decode(await ungcm(await kek(pw,x.salt,x.it),x.data,'bk')))}
/* fingerprint: WebAuthn PRF gives a device-bound secret that unwraps the vault key */
const fpSupported=async()=>{try{return !!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}};
async function prf(cid,salt){const g=await navigator.credentials.get({publicKey:{challenge:rand(32),allowCredentials:[{type:'public-key',id:cid,transports:['internal']}],userVerification:'required',extensions:{prf:{eval:{first:salt}}},timeout:60000}});const r=g.getClientExtensionResults().prf;return r&&r.results&&r.results.first}
async function enrollFP(){const salt=rand(32),c=await navigator.credentials.create({publicKey:{challenge:rand(32),rp:{name:'Tuition Manager'},user:{id:rand(16),name:'admin',displayName:'Admin'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},extensions:{prf:{eval:{first:salt}}},timeout:60000}});
 const cid=new Uint8Array(c.rawId);let out=(c.getClientExtensionResults().prf||{}).results;out=out&&out.first||await prf(cid,salt);if(!out)throw new Error('noprf');
 V.f={cid:b64(cid),salt:b64(salt),w:await gcm(await aes(out),RAW,'wf')};await flushQ()}
async function unlockFP(){const out=await prf(ub(V.f.cid),ub(V.f.salt));if(!out)throw new Error('noprf');await openVault(new Uint8Array(await ungcm(await aes(out),V.f.w,'wf')))}
function fpMsg(e){return e&&e.name=='NotAllowedError'?'Fingerprint was cancelled or not recognised. Try again or use your passphrase.':e&&e.message=='noprf'?'This device cannot use the fingerprint to unlock encrypted data. Use your passphrase.':'Fingerprint needs a device with a fingerprint sensor or Windows Hello / Touch ID.'}
const shell=inner=>`<div class="lw"><div class="lc">${LOGO}${inner}</div></div>`;
function setupView(){
 $('#root').innerHTML=shell(`<h1>Welcome</h1><p>Create your admin passphrase. It encrypts all data on this device. If you forget it, the data cannot be recovered.</p><div class="err" id="er"></div><label>Tuition name<input id="sn" placeholder="e.g. Sunrise Tuition" autocomplete="off"></label><label>Passphrase (10+ characters)<input id="p1" type="password" autocomplete="new-password"></label><label>Repeat passphrase<input id="p2" type="password" autocomplete="new-password"></label><button class="btn gold" id="go" style="width:100%;margin-top:6px">Create encrypted vault</button>`);
 $('#go').onclick=async()=>{const a=$('#p1').value,e=pwBad(a);if(e)return $('#er').textContent=e;if(a!=$('#p2').value)return $('#er').textContent='Passphrases did not match.';
  $('#go').disabled=true;$('#er').textContent='Encrypting…';await createVault(a,$('#sn').value.trim()||'My Tuition');
  if(!await fpSupported())return enter();
  $('#root').innerHTML=shell(`<h1>Use your fingerprint?</h1><p>Unlock with one touch. Your passphrase still works.</p><div class="err" id="er"></div><button class="fp" id="en">${FPI}Enable fingerprint</button><button class="btn gh" id="sk" style="margin-top:10px;width:100%">Skip for now</button>`);
  $('#sk').onclick=enter;$('#en').onclick=async()=>{try{await enrollFP();toast('Fingerprint enabled');enter()}catch(e){$('#er').textContent=fpMsg(e)}}}}
function loginView(auto){
 $('#root').innerHTML=shell(`<h1>Tuition Manager</h1><p>Admin sign in</p><div class="err" id="er"></div>${V.f?`<button class="fp" id="fp">${FPI}Touch to open</button><p>or enter your passphrase</p>`:''}<label>Passphrase<input id="pw" type="password" autocomplete="current-password"></label><button class="btn" id="go" style="width:100%">Unlock</button>`);
 const go=async()=>{const pw=$('#pw').value;if(!pw)return;$('#go').disabled=true;$('#er').textContent='Unlocking…';const r=await attempt(pw);$('#go').disabled=false;$('#pw').value='';if(r.ok)enter();else $('#er').textContent=r.msg};
 $('#go').onclick=go;$('#pw').onkeydown=e=>{if(e.key=='Enter')go()};
 const tryFP=async()=>{try{await unlockFP();enter()}catch(e){$('#er').textContent=fpMsg(e)}};
 if(V.f){$('#fp').onclick=tryFP;if(auto)tryFP()}}

function enter(){sessionStorage.tu='1';KB=null;last=Date.now();authAt=Date.now();appView()}
async function lock(){await flushQ();sessionStorage.removeItem('tu');authAt=0;RAW=CK=null;D=blank();document.querySelectorAll('.ov').forEach(o=>o.remove());loginView(false)}
let last=Date.now();['pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,()=>last=Date.now(),{passive:true}));
setInterval(()=>{if(sessionStorage.tu&&Date.now()-last>5*60*1000)lock()},15000);let hid=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hid=Date.now();flushQ()}else if(sessionStorage.tu&&hid&&Date.now()-hid>120000)lock()});

/* ---------- dashboard ---------- */
const TABS=[['today','Today'],['students','Students'],['hist','History'],['hol','Holidays']];
function appView(){
 document.title=D.name||'Tuition Manager';
 $('#root').innerHTML=`<div class="hd"><div class="top">${LOGO}<b>${esc(D.name||'Tuition Manager')}</b><button id="st" aria-label="Settings and backup">Settings</button><button id="lk" aria-label="Lock the app">Lock</button></div><nav class="tabs" id="tabs" aria-label="Sections">${TABS.map(t=>`<button data-t="${t[0]}">${t[1]}</button>`).join('')}</nav></div><main id="pg"></main>`;
 $('#st').onclick=openSettings;$('#lk').onclick=lock;
 $('#tabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b)showTab(b.dataset.t)};
 showTab(S.tab||'today')}
function showTab(t){S.tab=t;document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.t==t);b.setAttribute('aria-current',b.dataset.t==t?'page':'false')});({today:todayView,students:studentsView,hist:histView,hol:holView})[t]();scrollTo(0,0)}
function refresh(){({today:refreshToday,students:drawStudents,hist:drawHist,hol:drawHol})[S.tab||'today']()}
function todayView(){
 $('#pg').innerHTML=`<section class="hero"><div><h2 id="dl"></h2><small id="gr"></small></div>
  <div class="acts"><div class="ds"><button id="pd" aria-label="Previous day">‹</button><input type="date" id="dt" aria-label="Choose date"><button id="nd" aria-label="Next day">›</button><button id="tdy">Today</button></div><button class="btn gold" id="all">Mark all present</button></div></section>
  <div class="cards" id="cards"></div>
  <div class="tb"><input type="search" id="q" placeholder="Search student or phone" aria-label="Search students"><select id="bt" aria-label="Filter by batch"></select>
   <div class="ms"><button id="pm" aria-label="Previous month">‹</button><b id="ml"></b><button id="nm" aria-label="Next month">›</button></div></div>
  <div class="chips" id="chips" style="margin-bottom:10px"></div>
  <div class="list" id="list"></div>`;
 const setDate=d=>{if(d){S.date=d;refresh()}};
 $('#pd').onclick=()=>setDate(addDays(S.date,-1));$('#nd').onclick=()=>setDate(addDays(S.date,1));$('#tdy').onclick=()=>setDate(td());
 $('#dt').onchange=e=>setDate(e.target.value);
 $('#pm').onclick=()=>shiftMonth(-1);$('#nm').onclick=()=>shiftMonth(1);
 $('#q').oninput=e=>{S.q=e.target.value;drawList()};$('#bt').onchange=e=>{S.batch=e.target.value;drawList();drawCards()};
 $('#all').onclick=markAll;
 $('#chips').onclick=e=>{const b=e.target.closest('[data-f]');if(b){S.f=b.dataset.f;drawList()}};
 $('#cards').onclick=e=>{const b=e.target.closest('[data-f]');if(b){S.f=S.f==b.dataset.f?'all':b.dataset.f;drawList()}};
 $('#list').onclick=e=>{if(e.target.closest('[data-add]'))return openStudent();const b=e.target.closest('[data-a]'),r=e.target.closest('.row');if(!b||!r)return;const id=r.dataset.id,a=b.dataset.a;
  if(a=='P'&&(D.att[S.date]||{})[id]!='P')startIn(id,S.date,false);else if(a=='P'||a=='A'){setAtt(id,S.date,a);refresh()}else if(a=='out')checkOut(id);else if(a=='log')showLog(id,S.date);else if(a=='cam')camClick(id);else if(a=='open')openProfile(id);else if(a=='fee')openFee(id)};
 refreshToday()}
function shiftMonth(n){const[y,m]=[+S.date.slice(0,4),+S.date.slice(5,7)],x=new Date(y,m-1+n,1),nm=x.getFullYear()+'-'+p2(x.getMonth()+1);S.date=nm==ym(td())?td():nm+'-01';refresh()}
function markAll(){const day=D.att[S.date]||(D.att[S.date]={});let n=0;activeOn(S.date).filter(s=>!S.batch||s.batch==S.batch).forEach(s=>{if(!eff(s.id,S.date)){day[s.id]='P';n++}});if(!Object.keys(day).length)delete D.att[S.date];save();refresh();toast(n?n+' marked present':'Everyone is already marked')}
function refreshToday(){
 $('#dl').textContent=S.date==td()?'Today':dLong(S.date).split(',')[0];
 {const hr=isHol(S.date);$('#gr').innerHTML=esc(dLong(S.date))+(hr?` <span class="chip H" style="margin-left:6px">${esc(hr)}</span>`:'')}$('#dt').value=S.date;$('#ml').textContent=mFull(ym(S.date));
 const bs=[...new Set(D.students.map(s=>s.batch).filter(Boolean))].sort();if(S.batch&&!bs.includes(S.batch))S.batch='';
 $('#bt').innerHTML='<option value="">All batches</option>'+bs.map(b=>`<option ${b==S.batch?'selected':''}>${esc(b)}</option>`).join('');
 drawCards();drawList()}
function drawCards(){
 const list=activeOn(S.date).filter(s=>!S.batch||s.batch==S.batch),day=D.att[S.date]||{},M=ym(S.date);
 let p=0,a=0,hh=0;list.forEach(s=>{const e=eff(s.id,S.date);if(e=='P')p++;else if(e=='A'||e=='L')a++;else if(e=='H')hh++});
 let col=0,pend=0,pc=0;D.students.filter(s=>inMonth(s,M)&&(!S.batch||s.batch==S.batch)).forEach(s=>{const d=due(s),pd=paid(s,M);col+=pd;if(pd<d){pend+=d-pd;pc++}});
 const c=(f,cls,v,l)=>`<button class="card ${cls} ${S.f==f?'on':''}" data-f="${f}"><b>${v}</b><small>${l}</small></button>`;
 $('#cards').innerHTML=c('P','',p,'Present')+c('A','a',a,'Absent')+c('N','m',list.length-p-a-hh,'Not marked')+c('due','f',inr(pend),pc+' unpaid · '+mFull(M).split(' ')[0])+`<div class="card f" style="border-top-color:var(--g)"><b>${inr(col)}</b><small>Collected · ${mFull(M).split(' ')[0]}</small></div>`}
function drawList(){
 const M=ym(S.date),q=S.q.trim().toLowerCase(),E=id=>eff(id,S.date),G=id=>{const e=E(id);return e=='L'?'A':e};
 let all=activeOn(S.date).filter(s=>!S.batch||s.batch==S.batch);
 const cnt={all:all.length,P:0,A:0,N:0,due:0};all.forEach(s=>{const v=G(s.id);if(v=='P')cnt.P++;else if(v=='A')cnt.A++;else if(!v)cnt.N++;if(['due','part'].includes(status(s,M)))cnt.due++});
 const L={all:'All',P:'Present',A:'Absent',N:'Not marked',due:'Fee pending'};
 $('#chips').innerHTML=Object.keys(L).map(k=>`<button class="${S.f==k?'on':''}" data-f="${k}">${L[k]} (${cnt[k]})</button>`).join('');
 let v=all.filter(s=>!q||s.name.toLowerCase().includes(q)||(s.phone||'').includes(q)||(s.email||'').toLowerCase().includes(q));
 v=v.filter(s=>{const x=G(s.id);return S.f=='all'||(S.f=='P'&&x=='P')||(S.f=='A'&&x=='A')||(S.f=='N'&&!x)||(S.f=='due'&&['due','part'].includes(status(s,M)))});
 if(!D.students.length){$('#list').innerHTML=`<div class="empty"><h3>No students yet</h3><p>Add your first student to start marking attendance.</p><button class="btn gold" data-add="1">+ Add student</button></div>`;return}
 if(!v.length){$('#list').innerHTML=`<div class="empty">${all.length?'No students match this filter.':'No students attending on this date.'}</div>`;return}
 $('#list').innerHTML=v.map(s=>{const x=E(s.id),st=status(s,M),at=attStats(s,M),bal=due(s)-paid(s,M);
  const live=S.date==td(),lg=(D.log[S.date]||{})[s.id];
  const mid=x=='P'&&lg?(live&&!lg.out?'<button class="co" data-a="out">Check out</button>':`<button class="pb on" data-a="log">${lg.out?'Done':'Present'}</button>`):`<button class="pb ${x=='P'?'on':''}" data-a="P" aria-pressed="${x=='P'}">${live?'Check in':'Present'}</button>`;
  const tm=lg?(lg.in?'In '+fmtT(lg.in.t):'')+(lg.out?' · Out '+fmtT(lg.out.t):''):'';
  const fl={paid:'Paid',part:'Partial · '+inr(bal)+' left',due:'Unpaid · '+inr(bal),free:'No fee'}[st];
  return `<div class="row ${x=='P'?'rp':x=='A'||x=='L'?'ra':x=='H'?'rh':''}" data-id="${s.id}"><button class="who" data-a="open" aria-label="Open ${esc(s.name)}"><span class="av">${esc(s.name[0]||'?').toUpperCase()}</span><span><b>${esc(s.name)}</b><small>${esc(s.batch||'No batch')} · ${tm||(x=='H'?'Holiday · '+esc(isHol(S.date)):x=='L'?'On leave'+(leaveOf(s.id,S.date).reason?' · '+esc(leaveOf(s.id,S.date).reason):''):at.p+at.a?at.p+' of '+(at.p+at.a)+' days present':'No days marked')}</small></span></button>
  <button class="fee ${st}" data-a="fee" aria-label="Fee ${fl}">${fl}</button>
  <div class="pa"><button class="cam ${PH.has(S.date+'|'+s.id)?'has':''}" data-a="cam" aria-label="${PH.has(S.date+'|'+s.id)?'View attendance photo':'Take attendance photo'}">${CAM}</button>${mid}<button class="ab ${x=='A'||x=='L'?'on':''}" data-a="A" aria-pressed="${x=='A'}">Absent</button></div></div>`}).join('')}

/* ---------- Students tab ---------- */
const byName=(a,b)=>a.name.localeCompare(b.name);
function studentsView(){
 $('#pg').innerHTML=`<div class="sh"><h2>Students</h2><button class="btn gold" id="sa">+ Add student</button></div><div class="tb"><input type="search" id="sq" placeholder="Search name, phone, batch" aria-label="Search students"><select id="sf" aria-label="Show"><option value="1">Attending</option><option value="0">Not attending</option><option value="">All</option></select></div><div class="list" id="sl"></div>`;
 $('#sq').value=S.sq||'';$('#sf').value=S.sf??'1';
 $('#sa').onclick=()=>openStudent();$('#sq').oninput=e=>{S.sq=e.target.value;drawStudents()};$('#sf').onchange=e=>{S.sf=e.target.value;drawStudents()};
 $('#sl').onclick=e=>{const b=e.target.closest('[data-id]');if(b)b.dataset.a=='edit'?editStudent(b.dataset.id):openProfile(b.dataset.id)};drawStudents()}
function drawStudents(){
 const M=ym(td()),q=(S.sq||'').toLowerCase(),f=S.sf??'1';
 const v=D.students.filter(s=>(f===''||(f=='1')==s.active)&&(!q||[s.name,s.phone,s.email,s.batch,s.parent].some(x=>(x||'').toLowerCase().includes(q)))).sort(byName);
 if(!D.students.length)return $('#sl').innerHTML=`<div class="empty"><h3>No students yet</h3><p>Add your first student to begin.</p></div>`;
 if(!v.length)return $('#sl').innerHTML='<div class="empty">No students match.</div>';
 $('#sl').innerHTML=v.map(s=>{const at=attStats(s,M),t=at.p+at.a,st=status(s,M),bal=due(s)-paid(s,M),pct=t?Math.round(at.p/t*100)+'% attendance':'No days yet';
  const fl=!s.active?'Not attending':{paid:'Paid',part:'Part paid · '+inr(bal)+' left',due:'Unpaid · '+inr(bal),free:'No fee'}[st];
  return `<div class="srw"><button class="srow ${s.active?'':'off'}" data-a="view" data-id="${s.id}"><span class="av">${esc(s.name[0]||'?').toUpperCase()}</span><span style="min-width:0"><b>${esc(s.name)}</b><small>${esc([s.batch,s.phone].filter(Boolean).join(' · ')||'No batch or phone')}</small></span><span class="sr"><b>${inr(due(s))}/mo</b><small>${pct}</small><small>${fl}</small></span></button><button class="btn gh" data-a="edit" data-id="${s.id}" aria-label="Edit ${esc(s.name)}">Edit</button></div>`}).join('')}

/* ---------- History tab ---------- */
function histView(){
 S.hm=S.hm||ym(td());S.hd=S.hd||td();
 $('#pg').innerHTML=`<div class="sh"><h2>History</h2></div><div class="tb"><select id="hs" aria-label="Choose student"></select><div class="ms"><button id="hp" aria-label="Previous month">‹</button><b id="hl"></b><button id="hn" aria-label="Next month">›</button></div></div><div class="pn" style="padding:10px"><div class="hcal" id="hc"></div><p style="margin:8px 0 0;font-size:.85em;color:var(--mu)">Green: mostly present · Red: absent or on leave · Gold: holiday. Tap a day for details.</p></div><div class="pn" id="hd"></div>`;
 $('#hs').onchange=e=>{S.hs=e.target.value;drawHist()};
 const mv=n=>{const x=new Date(+S.hm.slice(0,4),+S.hm.slice(5)-1+n,1);S.hm=x.getFullYear()+'-'+p2(x.getMonth()+1);if(ym(S.hd)!=S.hm)S.hd=S.hm==ym(td())?td():S.hm+'-01';if(S.hd>td())S.hd=td();drawHist()};
 $('#hp').onclick=()=>mv(-1);$('#hn').onclick=()=>mv(1);
 $('#hc').onclick=e=>{const b=e.target.closest('[data-d]');if(b&&!b.disabled){S.hd=b.dataset.d;drawHist()}};
 $('#hd').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const sid=b.dataset.s,a=b.dataset.a;if(a=='P'||a=='A'){setAtt(sid,S.hd,a);drawHist()}else if(a=='ph')viewPhoto(sid,S.hd);else if(a=='open')openProfile(sid)};
 drawHist()}
function drawHist(){
 const m=S.hm,sid=S.hs||'',now=td();
 if(sid&&!D.students.find(x=>x.id==sid))S.hs='';
 $('#hs').innerHTML='<option value="">All students</option>'+D.students.slice().sort(byName).map(s=>`<option value="${s.id}" ${s.id==S.hs?'selected':''}>${esc(s.name)}</option>`).join('');
 $('#hl').textContent=mFull(m);
 const first=new Date(+m.slice(0,4),+m.slice(5)-1,1).getDay();
 let h='SMTWTFS'.split('').map(x=>`<i>${x}</i>`).join('')+'<span></span>'.repeat(first);
 for(let i=1;i<=dim(m);i++){const d=m+'-'+p2(i);let cls='',sm='';
  if(S.hs){const s=D.students.find(x=>x.id==S.hs),e=s&&(!s.join||d>=s.join)?eff(s.id,d):'';cls=e=='L'?'A':e;sm={P:'Present',A:'Absent',L:'Leave',H:'Holiday'}[e]||''}
  else{let p=0,a=0;studentsOn(d).forEach(s=>{const e=eff(s.id,d);if(e=='P')p++;else if(e=='A'||e=='L')a++});const hol=isHol(d)&&!p;cls=hol?'H':p||a?(p>=a?'P':'A'):'';sm=hol?'Holiday':p||a?p+'P '+a+'A':''}
  if(d>now){cls='';sm=''}
  h+=`<button type="button" data-d="${d}" class="${cls} ${d==S.hd?'sel':''} ${d==now?'tdy':''}" ${d>now?'disabled':''} aria-label="${dLong(d)}"><b>${i}</b><small>${sm}</small></button>`}
 $('#hc').innerHTML=h;
 const d=S.hd,L=(S.hs?D.students.filter(s=>s.id==S.hs):studentsOn(d)).filter(s=>!s.join||s.join<=d),hr=isHol(d),c={P:0,A:0,L:0,H:0,N:0};
 L.forEach(s=>c[eff(s.id,d)||'N']++);
 let o=`<h3>${dLong(d)}</h3>${hr?`<p style="margin:6px 0"><span class="chip H">Holiday · ${esc(hr)}</span></p>`:''}<p style="margin:4px 0 8px"><b>${c.P}</b> present · <b>${c.A+c.L}</b> absent${c.L?' ('+c.L+' on leave)':''} · <b>${c.N}</b> not marked</p>`;
 if(!L.length)o+='<p>No students on this date.</p>';
 L.forEach(s=>{const e=eff(s.id,d),lg=(D.log[d]||{})[s.id],x=(D.att[d]||{})[s.id]||'',ph=PH.has(d+'|'+s.id),lv=leaveOf(s.id,d);
  const info=lg?[lg.in?'In '+fmtT(lg.in.t):'',lg.out?'Out '+fmtT(lg.out.t):''].filter(Boolean).join(' · ')+mapA(lg.in,'In map')+mapA(lg.out,'Out map'):e=='L'?'On leave'+(lv&&lv.reason?' · '+esc(lv.reason):''):e=='H'?'Holiday':'';
  o+=`<div class="hrow"><div class="wh"><span class="av">${esc(s.name[0]||'?').toUpperCase()}</span><span style="min-width:0"><button class="lnk" data-a="open" data-s="${s.id}">${esc(s.name)}</button><small>${info||esc(s.batch||'')}</small></span></div><span class="chip ${e=='L'?'A':e||'N'}">${{P:'Present',A:'Absent',L:'On leave',H:'Holiday','':'Not marked'}[e]}</span>${ph?`<button class="thumb" data-a="ph" data-s="${s.id}" data-ph="${d}|${s.id}" aria-label="View photo of ${esc(s.name)}"></button>`:''}<span class="mini"><button class="p ${x=='P'?'on':''}" data-a="P" data-s="${s.id}" aria-label="Mark ${esc(s.name)} present">P</button><button class="a ${x=='A'?'on':''}" data-a="A" data-s="${s.id}" aria-label="Mark ${esc(s.name)} absent">A</button></span></div>`});
 $('#hd').innerHTML=o;
 document.querySelectorAll('#hd [data-ph]').forEach(b=>phGet(b.dataset.ph).then(r=>{if(r)b.style.backgroundImage='url("'+r.img+'")'}).catch(()=>{}))}

/* ---------- Holidays and leave tab ---------- */
const fmtD=d=>+d.slice(8)+' '+MN[+d.slice(5,7)-1].slice(0,3)+' '+d.slice(0,4);
const fmtR=(a,b)=>a==b?fmtD(a):fmtD(a)+' to '+fmtD(b);
const nDays=x=>Math.round((new Date(x.to)-new Date(x.from))/864e5)+1;
function holView(){
 const act=D.students.filter(s=>s.active).sort(byName),rng=k=>`<div class="rng" data-for="${k}"><button data-n="1">1 day</button><button data-n="7">1 week</button><button data-n="14">2 weeks</button><button data-n="30">1 month</button><button data-n="60">2 months</button><button data-n="90">3 months</button></div>`;
 $('#pg').innerHTML=`<div class="sh"><h2>Holidays and leave</h2></div>
 <section class="pn"><h3>Holiday for everyone</h3><p>Festivals, exams or vacations. Nobody is counted absent on these days.</p>
  <div class="f3"><label>From<input type="date" id="hf" value="${td()}"></label><label>To<input type="date" id="ht" value="${td()}"></label><label class="w">Reason<input id="hr" placeholder="e.g. Diwali break" autocomplete="off"></label></div>
  <p style="margin:0 0 4px;color:var(--mu)">Quick length from the start date:</p>${rng('h')}
  <button class="btn gold" id="ha">Add holiday</button><div id="hl2" style="margin-top:12px"></div>
  <h3 style="margin-top:16px;font-size:1em">Weekly off</h3><div class="wk" id="wk">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>`<label><input type="checkbox" value="${i}" ${D.off.includes(i)?'checked':''}>${n}</label>`).join('')}</div></section>
 <section class="pn"><h3>Long absence for students</h3><p>For a student who will be away for days or weeks (illness, travel, exams). They show as absent on these dates unless you check them in.</p>
  <b>Students</b><div class="pick" id="pk">${act.length?`<label class="chk"><input type="checkbox" id="pall"> <b>Select all</b></label>`+act.map(s=>`<label class="chk"><input type="checkbox" class="pc" value="${s.id}"> <span>${esc(s.name)}${s.batch?` <small style="color:var(--mu)">${esc(s.batch)}</small>`:''}</span></label>`).join(''):'<p>Add students first.</p>'}</div>
  <div class="f3"><label>From<input type="date" id="lf" value="${td()}"></label><label>To<input type="date" id="lt" value="${td()}"></label><label class="w">Reason<input id="lr" placeholder="e.g. Fever, family trip" autocomplete="off"></label></div>
  <p style="margin:0 0 4px;color:var(--mu)">Quick length from the start date:</p>${rng('l')}
  <button class="btn gold" id="la">Mark absent for these dates</button><div id="lvl" style="margin-top:12px"></div></section>`;
 const pg=$('#pg');
 pg.onclick=async e=>{
  const rb=e.target.closest('.rng button');
  if(rb){const k=rb.parentNode.dataset.for,fi=$(k=='h'?'#hf':'#lf'),ti=$(k=='h'?'#ht':'#lt');if(!fi.value)fi.value=td();ti.value=addDays(fi.value,+rb.dataset.n-1);return}
  const db=e.target.closest('[data-del]');
  if(db){const[k,id]=db.dataset.del.split(':');if(!await ask(k=='h'?'Delete this holiday?':'Remove this planned absence? Days will go back to Not marked.','Delete'))return;if(k=='h')D.hol=D.hol.filter(x=>x.id!=id);else D.leave=D.leave.filter(x=>x.id!=id);save();drawHol();return}
  if(e.target.id=='ha'){const f=$('#hf').value,t=$('#ht').value||f;if(!f)return toast('Choose the start date',1);if(t<f)return toast('The end date is before the start date',1);
   D.hol.push({id:uid(),from:f,to:t,reason:$('#hr').value.trim()||'Holiday'});save();$('#hr').value='';drawHol();toast('Holiday added')}
  if(e.target.id=='la'){const sids=[...pg.querySelectorAll('.pc:checked')].map(x=>x.value),f=$('#lf').value,t=$('#lt').value||f;if(!sids.length)return toast('Choose at least one student',1);if(!f)return toast('Choose the start date',1);if(t<f)return toast('The end date is before the start date',1);
   D.leave.push({id:uid(),sids,from:f,to:t,reason:$('#lr').value.trim()});save();$('#lr').value='';pg.querySelectorAll('.pc,#pall').forEach(x=>x.checked=false);drawHol();toast(sids.length+' student'+(sids.length>1?'s':'')+' marked absent')}};
 pg.onchange=e=>{if(e.target.id=='pall')pg.querySelectorAll('.pc').forEach(x=>x.checked=e.target.checked);
  if(e.target.closest('#wk')){D.off=[...pg.querySelectorAll('#wk input:checked')].map(x=>+x.value);save();toast('Weekly off saved')}};
 drawHol()}
function drawHol(){
 const now=td(),flag=x=>x.from<=now&&x.to>=now?' <span class="chip H">Now</span>':x.to<now?' <span class="chip N">Past</span>':' <span class="chip P">Upcoming</span>';
 const cmp=(a,b)=>b.from.localeCompare(a.from),plural=n=>n+' day'+(n>1?'s':'');
 $('#hl2').innerHTML=D.hol.length?D.hol.slice().sort(cmp).map(x=>`<div class="it"><span><b>${esc(x.reason)}</b>${flag(x)}<small>${fmtR(x.from,x.to)} · ${plural(nDays(x))}</small></span><button data-del="h:${x.id}">Delete</button></div>`).join(''):'<p style="color:var(--mu)">No holidays added yet.</p>';
 $('#lvl').innerHTML=D.leave.length?D.leave.slice().sort(cmp).map(x=>{const nm=x.sids.map(id=>(D.students.find(s=>s.id==id)||{}).name).filter(Boolean);return `<div class="it"><span><b>${esc(nm.slice(0,3).join(', '))}${nm.length>3?' +'+(nm.length-3)+' more':''}</b>${flag(x)}<small>${fmtR(x.from,x.to)} · ${plural(nDays(x))}${x.reason?' · '+esc(x.reason):''}</small></span><button data-del="l:${x.id}">Remove</button></div>`}).join(''):'<p style="color:var(--mu)">No planned absences yet.</p>'}

/* ---------- student month panel (calendar + fees) ---------- */
function mxHTML(s,st,cal){
 const m=st.m,P=payList(s,m),pd=paid(s,m),d=due(s),bal=Math.max(0,d-pd),now=td();
 let h=`<div class="ms" style="margin:0 0 6px"><button data-a="pm" aria-label="Previous month">‹</button><b>${mFull(m)}</b><button data-a="nm" aria-label="Next month">›</button></div>`;
 if(cal){const first=new Date(+m.slice(0,4),+m.slice(5)-1,1).getDay(),n=dim(m),at=attStats(s,m);
  h+=`<div class="sum"><span>Present <b>${at.p}</b></span><span>Absent <b>${at.a}</b></span></div><div class="cal">${'SMTWTFS'.split('').map(x=>`<i>${x}</i>`).join('')}${'<span></span>'.repeat(first)}`;
  for(let i=1;i<=n;i++){const dt=m+'-'+p2(i),v=eff(s.id,dt),off=dt>now||(s.join&&dt<s.join);h+=`<button type="button" data-a="cal" data-d="${dt}" class="${v}${PH.has(dt+'|'+s.id)?' ph':''}" ${off?'disabled':''} aria-label="${dt} ${v=='P'?'present':v=='A'?'absent':'not marked'}">${i}<small>${v}</small></button>`}
  h+='</div><small>Tap a day to switch: present, absent, clear. Gold outline means a photo was taken.</small>';
  const ls=Object.keys(D.log).filter(d=>d.startsWith(m)&&D.log[d][s.id]).sort().reverse();
  if(ls.length)h+=`<div class="sec"><h3 style="font-size:1.05em">Check-in and check-out</h3>${ls.map(d=>{const r=D.log[d][s.id];return `<div class="pay"><span>${+d.slice(8)} ${MN[+m.slice(5)-1].slice(0,3)} · In ${r.in?fmtT(r.in.t):'-'} · Out ${r.out?fmtT(r.out.t):'-'}</span><span>${mapA(r.in,'In map')}${mapA(r.out,'Out map')}</span></div>`}).join('')}</div>`}
 h+=`<div class="sec"><h3 style="font-size:1.05em">Fees for ${mFull(m)}</h3><div class="sum"><span>Fee <b>${inr(d)}</b></span><span>Paid <b>${inr(pd)}</b></span><span>Balance <b>${inr(bal)}</b></span></div>`;
 h+=P.map((p,i)=>`<div class="pay"><span>${inr(p.amt)} <small>on ${esc(p.date)}</small></span><button data-a="dp" data-i="${i}" aria-label="Remove payment">Remove</button></div>`).join('');
 if(d>0){h+=`<div class="pf"><label>Amount (₹)<input id="pa" type="number" inputmode="numeric" min="1" value="${bal||''}"></label><label>Paid on<input id="pdte" type="date" value="${now}"></label><button class="btn" data-a="ap">Add payment</button></div>`;
  if(bal>0)h+=`<div class="dacts">${bal>0?`<button class="btn gold" data-a="full">Mark fully paid (${inr(bal)})</button>`:''}${waLink(s,m,bal)}</div>`}
 return h+'</div>'}
function waLink(s,m,bal){let n=(s.phone||'').replace(/\D/g,'');if(!n)return'';if(n.length==10)n='91'+n;const t=`Hello${s.parent?' '+s.parent:''}, this is a gentle reminder that the tuition fee for ${s.name} for ${mFull(m)} has a balance of ${inr(bal)}. Thank you.`;return `<a class="btn gh" style="display:inline-grid;place-items:center;padding:0 16px;min-height:44px;border-radius:10px;text-decoration:none;font-weight:600" href="https://wa.me/${n}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">WhatsApp reminder</a>`}
function bindMx(root,sid,cal){
 const st={m:ym(S.date)},get=()=>D.students.find(x=>x.id==sid),draw=()=>{root.innerHTML=mxHTML(get(),st,cal)};draw();
 const mv=n=>{const x=new Date(+st.m.slice(0,4),+st.m.slice(5)-1+n,1);st.m=x.getFullYear()+'-'+p2(x.getMonth()+1);draw()};
 const addPay=(amt,date)=>{if(!(amt>0))return toast('Enter an amount above 0',1);((D.pay[st.m]||(D.pay[st.m]={}))[sid]||(D.pay[st.m][sid]=[])).push({amt,date});save();draw();refresh();toast('Payment saved')};
 root.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a=='pm')mv(-1);else if(a=='nm')mv(1);
  else if(a=='cal'){const c=(D.att[b.dataset.d]||{})[sid]||'';setAtt(sid,b.dataset.d,c==''?'P':c=='P'?'A':'',false);draw();refresh()}
  else if(a=='ap')addPay(Number($('#pa',root).value),$('#pdte',root).value||td());
  else if(a=='full'){const s=get();addPay(due(s)-paid(s,st.m),td())}
  else if(a=='dp'){if(!await reauth('Enter your passphrase to remove this payment.'))return;D.pay[st.m][sid].splice(+b.dataset.i,1);save();draw();refresh()}}}

/* ---------- student form ---------- */
function openStudent(id){
 const s=id?D.students.find(x=>x.id==id):{active:true,join:S.date,fee:'',email:'',name:'',phone:'',parent:'',batch:'',note:''};if(!s)return;
 const bs=[...new Set(D.students.map(x=>x.batch).filter(Boolean))];
 const m=modal(`<h3>${id?'Student details':'Add student'}</h3><div class="fg"><label>Student name *<input id="f_n" value="${esc(s.name)}" autocomplete="off"></label><label>Phone (WhatsApp)<input id="f_p" type="tel" inputmode="tel" value="${esc(s.phone)}"></label><label>Email ID *<input id="f_e" type="email" inputmode="email" autocomplete="off" maxlength="120" value="${esc(s.email)}"></label><label>Parent name<input id="f_pa" value="${esc(s.parent)}"></label><label>Class / batch<input id="f_b" list="bl" value="${esc(s.batch)}" placeholder="e.g. Class 9 Maths"></label><datalist id="bl">${bs.map(b=>`<option value="${esc(b)}">`).join('')}</datalist><label>Monthly fee (₹) *<input id="f_f" type="number" inputmode="numeric" min="0" value="${esc(s.fee)}"></label><label>Joining date<input id="f_j" type="date" value="${esc(s.join)}"></label></div><label class="chk"><input type="checkbox" id="f_a" ${s.active?'checked':''}> Currently attending</label><label>Note<input id="f_no" value="${esc(s.note)}"></label>
 
 <div class="dacts">${id?'<button class="btn dng" id="del">Delete</button>':''}<span class="sp"></span><button class="btn gh" data-close>Close</button><button class="btn" id="sv">Save student</button></div>`);
 
 if(!id)$('#f_n',m).focus();
 $('#sv',m).onclick=()=>{const n=$('#f_n',m).value.trim(),f=$('#f_f',m).value;if(!n)return toast('Enter the student name',1);const em=$('#f_e',m).value.trim().toLowerCase();if(!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(em))return toast('Enter a valid email ID',1);if(f===''||+f<0)return toast('Enter the monthly fee (0 if free)',1);
  const o={name:n,email:em,phone:$('#f_p',m).value.trim(),parent:$('#f_pa',m).value.trim(),batch:$('#f_b',m).value.trim(),fee:+f,join:$('#f_j',m).value,active:$('#f_a',m).checked,note:$('#f_no',m).value.trim()};
  if(id)Object.assign(s,o);else D.students.push({id:uid(),...o});save();m.remove();refresh();toast(id?'Changes saved':n+' added')};
 if(id)$('#del',m).onclick=async()=>{if(!await reauth('Enter your passphrase to delete this student.',true))return;if(!await ask('Delete '+s.name+' with all attendance and payment records? This cannot be undone. To keep the history, untick "Currently attending" instead.','Delete student'))return;
  D.students=D.students.filter(x=>x.id!=id);for(const d in D.att){delete D.att[d][id];if(!Object.keys(D.att[d]).length)delete D.att[d]}for(const k in D.pay)delete D.pay[k][id];for(const d in D.log){delete D.log[d][id];if(!Object.keys(D.log[d]).length)delete D.log[d]}D.leave.forEach(l=>l.sids=l.sids.filter(x=>x!=id));D.leave=D.leave.filter(l=>l.sids.length);[...PH].filter(k=>k.endsWith('|'+id)).forEach(phDel);save();m.remove();refresh();toast('Student deleted')}}
function openFee(id){const s=D.students.find(x=>x.id==id);if(!s)return;const m=modal(`<h3>${esc(s.name)}</h3><div id="mx"></div><div class="dacts"><span class="sp"></span><button class="btn gh" data-close>Done</button></div>`);bindMx($('#mx',m),id,false)}

/* ---------- settings, backup ---------- */
function dl(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
function openSettings(){
 const m=modal(`<h3>Settings</h3><label>Tuition name<input id="sn" value="${esc(D.name)}"></label><button class="btn" id="sn2">Save name</button>
 <div class="sec"><h3 style="font-size:1.05em">Tuition centre location</h3><p id="cs" style="margin:2px 0 6px;color:var(--mu)"></p><label>Allowed distance<select id="cr">${[50,100,200,500].map(x=>`<option value="${x}" ${(D.centre?D.centre.r:100)==x?'selected':''}>${x} metres</option>`).join('')}</select></label><div class="dacts" style="margin-top:0"><button class="btn gh" id="cset">Set this spot as centre</button><button class="btn gh" id="cclr">Clear</button></div></div>
 <div class="sec"><h3 style="font-size:1.05em">Attendance photo</h3><p style="margin:2px 0;color:var(--mu)">Every live check-in takes a photo. Photos stay on this device for 90 days and are not in the backup file.</p></div>
 <div class="sec"><h3 style="font-size:1.05em">Sign in</h3><div class="err" id="er"></div><div class="dacts" style="margin-top:0"><button class="btn gh" id="fpb"></button><button class="btn gh" id="pin">Change passphrase</button></div></div>
 <div class="sec"><h3 style="font-size:1.05em">Reports and backup</h3><p style="margin:4px 0 8px;color:var(--mu)">Your data lives only in this browser. Download a backup often The backup is encrypted with your passphrase. Excel reports are plain files, so keep them private.</p><div class="dacts" style="margin-top:0"><button class="btn gh" id="csv">${mFull(ym(S.date))} report (Excel)</button><button class="btn gh" id="lgc">Check-in log (Excel)</button><button class="btn gh" id="bk">Download backup</button><button class="btn gh" id="rs">Restore backup</button></div></div>
 <div class="dacts"><button class="btn dng" id="wipe">Erase everything</button><span class="sp"></span><button class="btn gh" data-close>Close</button></div>`);
 const cs=()=>$('#cs',m).textContent=D.centre?'Centre saved. Check-ins farther than '+D.centre.r+' m will ask you to confirm.':'Not set. Stand at your tuition and tap Set this spot as centre.';cs();
 $('#cset',m).onclick=async()=>{const p=await getPos(true);if(p&&p.lat){D.centre={lat:p.lat,lng:p.lng,r:+$('#cr',m).value};save();cs();toast('Centre saved')}else if(p)toast('Could not read location',1)};
 $('#cclr',m).onclick=()=>{delete D.centre;save();cs()};$('#cr',m).onchange=e=>{if(D.centre){D.centre.r=+e.target.value;save();cs()}};
 const fpb=$('#fpb',m);fpb.textContent=V.f?'Turn off fingerprint':'Turn on fingerprint';
 fpb.onclick=async()=>{if(!await reauth('Enter your passphrase.',true))return;if(V.f){V.f=null;await flushQ();fpb.textContent='Turn on fingerprint';return toast('Fingerprint turned off')}
  try{if(!await fpSupported())throw 0;await enrollFP();fpb.textContent='Turn off fingerprint';toast('Fingerprint enabled')}catch(e){$('#er',m).textContent=e?fpMsg(e):'Fingerprint is not available on this device.'}};
 $('#sn2',m).onclick=()=>{const n=$('#sn',m).value.trim();if(!n)return toast('Enter a name',1);D.name=n;save();m.remove();appView();toast('Saved')};
 $('#pin',m).onclick=async()=>{if(!await reauth('Enter your current passphrase.',true))return;m.remove();const o=modal(`<h3>Change passphrase</h3><div class="err" id="er"></div><label>New passphrase (10+ characters)<input id="n1" type="password" autocomplete="new-password"></label><label>Repeat it<input id="n2" type="password" autocomplete="new-password"></label><div class="dacts"><span class="sp"></span><button class="btn gh" data-close>Cancel</button><button class="btn" id="go">Change</button></div>`);
  $('#go',o).onclick=async()=>{const x=$('#n1',o).value,e=pwBad(x);if(e)return $('#er',o).textContent=e;if(x!=$('#n2',o).value)return $('#er',o).textContent='Passphrases did not match.';await setPw(x);o.remove();toast('Passphrase changed')}};
 $('#csv',m).onclick=()=>{const M=ym(S.date),q=v=>'"'+sf(String(v??'')).replace(/"/g,'""')+'"',rows=[['Name','Batch','Phone','Email','Monthly fee','Paid','Balance','Fee status','Days present','Days absent','Attendance %']];
  D.students.filter(s=>inMonth(s,M)).sort((a,b)=>a.name.localeCompare(b.name)).forEach(s=>{const a=attStats(s,M),pd=paid(s,M),t=a.p+a.a;rows.push([s.name,s.batch,s.phone,s.email,due(s),pd,Math.max(0,due(s)-pd),{paid:'Paid',part:'Partial',due:'Unpaid',free:'No fee'}[status(s,M)],a.p,a.a,t?Math.round(a.p/t*100):''])});
  dl('tuition-report-'+M+'.csv','\ufeff'+rows.map(r=>r.map(q).join(',')).join('\n'),'text/csv')};
 $('#lgc',m).onclick=()=>{const q=v=>'"'+sf(String(v??'')).replace(/"/g,'""')+'"',rows=[['Date','Student','Check in','In latitude','In longitude','In metres from centre','Check out','Out latitude','Out longitude','Minutes in class']];
  Object.keys(D.log).sort().forEach(d=>{for(const id in D.log[d]){const s=D.students.find(x=>x.id==id),r=D.log[d][id];if(!s)continue;rows.push([d,s.name,r.in?fmtT(r.in.t):'',r.in?.lat??'',r.in?.lng??'',r.in?.d??'',r.out?fmtT(r.out.t):'',r.out?.lat??'',r.out?.lng??'',r.in&&r.out?Math.round((r.out.t-r.in.t)/60000):''])}});
  dl('tuition-checkin-log-'+td()+'.csv','\ufeff'+rows.map(r=>r.map(q).join(',')).join('\n'),'text/csv')};
 $('#bk',m).onclick=async()=>{const pw=await askPw('Enter your passphrase to encrypt the backup.');if(!pw)return;dl('tuition-backup-'+td()+'.enc.json',JSON.stringify(await encBackup(pw)),'application/json');toast('Encrypted backup downloaded')};
 $('#rs',m).onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{let x=JSON.parse(await i.files[0].text());if(x.tm==2){const pw=await askPw('Enter the passphrase this backup was made with.',false);if(!pw)return;x=await decBackup(x,pw)}if(!Array.isArray(x.students)||typeof x.att!='object'||typeof x.pay!='object')throw 0;
   if(!await ask('Replace all current data with this backup ('+x.students.length+' students)?','Restore'))return;if(!await reauth('Enter your passphrase to restore this backup.',true))return;D=clean(x);save();m.remove();appView();toast('Backup restored')}catch(e){toast('That is not a valid backup file',1)}};i.click()};
 $('#wipe',m).onclick=async()=>{if(!await ask('Erase all students, attendance, payments and your passphrase? Nothing can be recovered without it. Download a backup first if unsure.','Erase everything'))return;if(!await reauth('Enter your passphrase to erase everything.',true))return;try{indexedDB.deleteDatabase('tuition_photos')}catch(e){}localStorage.removeItem(VK);sessionStorage.removeItem('tu');location.reload()}}

/* ---------- GPS check in / check out ---------- */
function getPos(skipCentre){return new Promise(res=>{
 const t=document.createElement('div');t.className='toast';t.textContent='Getting your location…';document.body.appendChild(t);const done=v=>{t.remove();res(v)};
 const fail=async msg=>{t.remove();res(await ask(msg+' Continue without location?','Continue')?{}:false)};
 if(!navigator.geolocation)return fail('Location is not available here.');
 navigator.geolocation.getCurrentPosition(async p=>{const o={lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy)};
  if(D.centre&&!skipCentre){o.d=Math.round(distM(o,D.centre));if(o.d>D.centre.r){t.remove();return res(await ask('You are about '+o.d+' m from the tuition centre. Continue anyway?','Continue')?o:false)}}
  done(o)},e=>fail(e.code==1?'Location permission is blocked.':'Could not get your location.'),{enableHighAccuracy:true,timeout:12000,maximumAge:0})})}
async function startIn(sid,date,photo){let pos={};if(date==td()){pos=await getPos();if(pos===false)return}
 if(date==td())openCam(sid,date,pos);else finalizeIn(sid,date,pos)}
function finalizeIn(sid,date,pos){setAtt(sid,date,'P',false);if(date==td()){(D.log[date]||(D.log[date]={}))[sid]={in:{t:Date.now(),...pos}}}save();refresh();toast(date==td()?'Checked in at '+fmtT(Date.now()):'Marked present')}
async function checkOut(sid){const date=S.date,pos=await getPos();if(pos===false)return;const L=D.log[date]||(D.log[date]={}),r=L[sid]||(L[sid]={});r.out={t:Date.now(),...pos};save();refresh();toast('Checked out at '+fmtT(r.out.t))}
function camClick(sid){const date=S.date;if(PH.has(date+'|'+sid))return viewPhoto(sid,date);if((D.att[date]||{})[sid]!='P')startIn(sid,date,true);else openCam(sid,date,null)}
function showLog(sid,date){const s=D.students.find(x=>x.id==sid),r=(D.log[date]||{})[sid];if(!s||!r)return;
 const loc=p=>!p?'-':p.lat?`${p.d!=null?(p.d<=D.centre.r?'At the centre':p.d+' m from centre'):'Location saved'} (±${p.acc} m) ${mapA(p,'Open map')}`:'No location';
 const mins=r.in&&r.out?Math.round((r.out.t-r.in.t)/60000):null;
 const m=modal(`<h3>${esc(s.name)}</h3><p style="margin:2px 0 10px;color:var(--mu)">${dLong(date)}</p><div class="pay"><span><b>Check in</b> ${r.in?fmtT(r.in.t):'-'}<br><small>${loc(r.in)}</small></span></div><div class="pay"><span><b>Check out</b> ${r.out?fmtT(r.out.t):'Not yet'}<br><small>${loc(r.out)}</small></span></div>${mins!=null?`<p>Time in class: <b>${Math.floor(mins/60)} h ${mins%60} min</b></p>`:''}<div class="dacts"><button class="btn dng" id="un">Undo check-in</button>${r.out?'<button class="btn gh" id="uo">Clear check-out</button>':''}<span class="sp"></span><button class="btn" data-close>Close</button></div>`);
 $('#un',m).onclick=()=>{setAtt(sid,date,'P');m.remove();refresh()};
 const uo=$('#uo',m);if(uo)uo.onclick=()=>{delete r.out;save();m.remove();refresh()}}

/* ---------- attendance photo ---------- */
function toJpeg(src,w,h){const z=Math.min(1,480/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*z);c.height=Math.round(h*z);c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.6)}
async function savePhoto(sid,date,img,m,pos){try{await phPut(date+'|'+sid,{img,at:Date.now()})}catch(e){return toast('Could not store the photo. Marked present without it.',1)}
 m.remove();if((D.att[date]||{})[sid]!='P')finalizeIn(sid,date,pos||{});else refresh();toast('Photo saved')}
function openCam(sid,date,pos){
 const s=D.students.find(x=>x.id==sid);if(!s)return;if(PH.has(date+'|'+sid))return viewPhoto(sid,date);
 const m=modal(`<h3>${(D.att[date]||{})[sid]=='P'?'Photo':'Check-in photo'} · ${esc(s.name)}</h3><p style="margin:2px 0 10px;color:var(--mu)">${dLong(date)}</p><div class="cv"><video id="vd" playsinline muted autoplay></video></div><div class="err" id="ce"></div><div class="dacts"><button class="btn gh" data-close>Cancel</button><button class="btn gh" id="flip">Flip camera</button><span class="sp"></span><button class="btn gold" id="snap">${(D.att[date]||{})[sid]=='P'?'Take photo':'Take photo & check in'}</button></div>`);
 const vd=$('#vd',m);let stream=null,mode='user';
 const stop=()=>stream&&stream.getTracks().forEach(t=>t.stop());
 const obs=new MutationObserver(()=>{if(!m.isConnected){stop();obs.disconnect()}});obs.observe(document.body,{childList:true});
 const fileFallback=()=>{const i=document.createElement('input');i.type='file';i.accept='image/*';i.capture='user';i.onchange=()=>{const f=i.files[0];if(!f)return;const im=new Image();im.onload=()=>savePhoto(sid,date,toJpeg(im,im.width,im.height),m,pos);im.src=URL.createObjectURL(f)};i.click()};
 const start=async()=>{stop();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:mode,width:{ideal:720}},audio:false});vd.srcObject=stream;vd.style.transform=mode=='user'?'scaleX(-1)':'none';$('#ce',m).textContent=''}catch(e){stream=null;$('#ce',m).textContent=e&&e.name=='NotAllowedError'?'Camera permission is blocked. Allow it in the browser, or use Take photo to open your camera app.':'Live camera is not available here. Tap Take photo to open your camera app.'}};
 if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)start();else $('#ce',m).textContent='Live camera is not available here. Tap Take photo to open your camera app.';
 $('#flip',m).onclick=()=>{mode=mode=='user'?'environment':'user';start()};
 $('#snap',m).onclick=()=>{if(stream&&vd.videoWidth){$('#snap',m).disabled=true;savePhoto(sid,date,toJpeg(vd,vd.videoWidth,vd.videoHeight),m,pos)}else fileFallback()}}
async function viewPhoto(sid,date){
 const s=D.students.find(x=>x.id==sid);let r=null;try{r=await phGet(date+'|'+sid)}catch(e){}
 if(!r){PH.delete(date+'|'+sid);refresh();return openCam(sid,date)}
 const m=modal(`<h3>${esc(s.name)}</h3><p style="margin:2px 0 10px;color:var(--mu)">${dLong(date)} at ${new Date(r.at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}</p><div class="cv"><img src="${r.img}" alt="Attendance photo of ${esc(s.name)}"></div><div class="dacts"><button class="btn dng" id="rm">Remove photo</button><button class="btn gh" id="rt">Retake</button><span class="sp"></span><button class="btn" data-close>Close</button></div>`);
 $('#rm',m).onclick=async()=>{await phDel(date+'|'+sid);m.remove();refresh();toast('Photo removed')};
 $('#rt',m).onclick=async()=>{await phDel(date+'|'+sid);m.remove();refresh();openCam(sid,date)}}
(async()=>{try{const ks=await tx('readonly',s=>s.getAllKeys()),old=addDays(td(),-90);PH=new Set(ks);for(const k of ks)if(k.slice(0,10)<old)await phDel(k);if(document.querySelector('#list'))drawList()}catch(e){}})();

/* ---------- read-only student profile, guarded edit, backup cleaning ---------- */
const sf=v=>/^[=+\-@\t\r]/.test(v)&&!/^\+?[\d\s()-]+$/.test(v)?"'"+v:v;
async function editStudent(id){if(await reauth('Enter your passphrase to edit student details.'))openStudent(id)}
function openProfile(id){const s=D.students.find(x=>x.id==id);if(!s)return;let mo=ym(S.date);
 const m=modal(`<div id="pf"></div><div class="dacts"><span class="sp"></span><button class="btn" data-close>Close</button></div>`),root=$('#pf',m);
 const draw=()=>{const now=td(),first=new Date(+mo.slice(0,4),+mo.slice(5)-1,1).getDay(),at=attStats(s,mo),t=at.p+at.a,L={P:'P',A:'A',L:'Leave',H:'Hol'},pr=[],ab=[];let c='';
  for(let i=1;i<=dim(mo);i++){const d=mo+'-'+p2(i),off=d>now||(s.join&&d<s.join),v=off?'':eff(s.id,d);if(v=='P')pr.push(i);else if(v=='A'||v=='L')ab.push(i);c+=`<div class="c ${v} ${off?'x':''}"><span>${i}</span><small>${L[v]||''}</small></div>`}
  root.innerHTML=`<div class="wh"><span class="av">${esc(s.name[0]||'?').toUpperCase()}</span><span style="min-width:0"><h3>${esc(s.name)}</h3><small>${esc([s.batch,s.active?'':'Not attending'].filter(Boolean).join(' · ')||'No batch')}</small></span></div>${s.email?`<p style="margin:8px 0 0"><a class="lk" style="margin:0" href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>`:''}
  <div class="ms" style="margin:10px 0 6px"><button data-a="pm" aria-label="Previous month">‹</button><b>${mFull(mo)}</b><button data-a="nm" aria-label="Next month">›</button></div>
  <div class="sum"><span>Attended <b>${at.p}</b></span><span>Absent <b>${at.a}</b></span><span>Attendance <b>${t?Math.round(at.p/t*100)+'%':'-'}</b></span></div>
  <div class="cal">${'SMTWTFS'.split('').map(x=>`<i>${x}</i>`).join('')}${'<span></span>'.repeat(first)}${c}</div>
  <p style="margin:6px 0"><b>Days attended:</b> ${pr.join(', ')||'none'}</p><p style="margin:6px 0"><b>Days absent:</b> ${ab.join(', ')||'none'}</p><small style="color:var(--mu)">Read only. Leave days count as absent. Holidays are not counted.</small>`};
 root.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const x=new Date(+mo.slice(0,4),+mo.slice(5)-1+(b.dataset.a=='pm'?-1:1),1);mo=x.getFullYear()+'-'+p2(x.getMonth()+1);draw()};draw()}
const ID=/^[\w-]{1,40}$/,DT=/^\d{4}-\d{2}-\d{2}$/,sx=(v,n)=>String(v??'').slice(0,n),dt=v=>DT.test(v),ro=v=>v&&typeof v=='object'?v:{};
function clean(x){const o=blank(),ok=new Set();o.name=sx(x.name,80);
 x.students.forEach(s=>{if(s&&ID.test(s.id)){ok.add(s.id);o.students.push({id:s.id,name:sx(s.name,80),phone:sx(s.phone,20),email:sx(s.email,120),parent:sx(s.parent,80),batch:sx(s.batch,60),note:sx(s.note,200),fee:Math.max(0,+s.fee||0),join:dt(s.join)?s.join:'',active:!!s.active})}});
 for(const d in ro(x.att)){if(!dt(d))continue;const e={};for(const k in ro(x.att[d]))if(ok.has(k)&&['P','A'].includes(x.att[d][k]))e[k]=x.att[d][k];if(Object.keys(e).length)o.att[d]=e}
 for(const m in ro(x.pay)){if(!/^\d{4}-\d{2}$/.test(m))continue;const e={};for(const k in ro(x.pay[m]))if(ok.has(k)&&Array.isArray(x.pay[m][k]))e[k]=x.pay[m][k].map(p=>({amt:+ro(p).amt||0,date:dt(ro(p).date)?p.date:''})).filter(p=>p.amt>0);o.pay[m]=e}
 for(const d in ro(x.log)){if(!dt(d))continue;const e={};for(const k in ro(x.log[d])){if(!ok.has(k))continue;const q={};for(const w of['in','out']){const p=ro(x.log[d][k])[w];if(p&&+p.t){q[w]={t:+p.t};for(const f of['lat','lng','acc','d'])if(Number.isFinite(p[f]))q[w][f]=p[f]}}if(q.in||q.out)e[k]=q}if(Object.keys(e).length)o.log[d]=e}
 o.hol=(x.hol||[]).filter(h=>h&&ID.test(h.id)&&dt(h.from)&&dt(h.to)).map(h=>({id:h.id,from:h.from,to:h.to,reason:sx(h.reason,60)}));
 o.leave=(x.leave||[]).filter(l=>l&&ID.test(l.id)&&dt(l.from)&&dt(l.to)&&Array.isArray(l.sids)).map(l=>({id:l.id,sids:l.sids.filter(i=>ok.has(i)),from:l.from,to:l.to,reason:sx(l.reason,60)})).filter(l=>l.sids.length);
 o.off=(Array.isArray(x.off)?x.off:[]).map(Number).filter(n=>n>=0&&n<=6);
 const c=x.centre;if(c&&[c.lat,c.lng,c.r].every(Number.isFinite))o.centre={lat:c.lat,lng:c.lng,r:c.r};
 return o}

/* ---------- start ---------- */
addEventListener('pagehide',()=>{clearTimeout(FT);flushQ()});
if(!V)setupView();else loginView(true);
