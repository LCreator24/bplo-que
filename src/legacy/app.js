/* ===== FIREBASE SETUP: paste your web-app config values between the quotes ===== */
const FIREBASE_CONFIG={apiKey:"AIzaSyDYOgB9lC2a0RsD9ncwmcfcgv7KDxe_0Fc",authDomain:"bplo-que.firebaseapp.com",databaseURL:"https://bplo-que-default-rtdb.asia-southeast1.firebasedatabase.app",projectId:"bplo-que",storageBucket:"bplo-que.firebasestorage.app",messagingSenderId:"652614863216",appId:"1:652614863216:web:a79721961ebd286cb9e7b5"};
/* ================================================================================ */
const KEY='mto_queue_v1',$=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const day=()=>new Date().toDateString();
const NOTE='Please prepare your documents and exact payment while waiting for your number.';
const PERMS=[['call','Call, recall, skip and complete tickets','Run the queue at a counter'],['transfer','Transfer tickets','Send a ticket to another counter'],['issue','Issue tickets','Create queue numbers for visitors'],['users','Manage users','Create accounts and assign roles and counters'],['roles','Manage roles','Change what each role can do'],['tv','Control live TV','Turn the TV on the public display on or off'],['announce','Manage announcements','Add and remove the scrolling text on the display'],['reset','Reset tickets','Clear all tickets and restart the ticket numbering']];
const def=()=>({users:[],roles:[{id:'admin',name:'Administrator',locked:true,perms:{call:1,transfer:1,issue:1,users:1,roles:1}},{id:'sup',name:'Supervisor',perms:{call:1,transfer:1,issue:1}},{id:'staff',name:'Counter Staff',perms:{call:1,transfer:1}}],counters:[{id:'1',n:'1',svc:'Submit',p:'A'},{id:'1E',n:'1-E',svc:'Endorsing Office',p:'E',offs:['RHU','BFP']},{id:'2',n:'2',svc:'Pay',p:'B'},{id:'3',n:'3',svc:'Claim',p:'C'}],tickets:[],seq:{},log:[],now:{},last:null,notice:NOTE,chime:true,day:day()});
let S,me=null,sid=null,ui={},vids=[],vi=0,tm=0,seen=0,snd=true,hls=null,chFail=0,chTm=0,tvOn=true,ducked=false,duckT=0,sayId=0;const A={},F={},C={};
try{sid=sessionStorage.getItem('mtoq_s')}catch(e){}
function load(){try{S=JSON.parse(localStorage.getItem(KEY))||def()}catch(e){S=S||def()}['users','tickets','log'].forEach(k=>S[k]=S[k]||[]);S.seq=S.seq||{};S.now=(S.now&&!Array.isArray(S.now))?S.now:{};S.tickets.forEach(t=>{if(t.st==='serving')t.st='waiting';if(t.eo)for(const k in t.eo)if(t.eo[k]==='s')t.eo[k]='w'});if(!Array.isArray(S.notes)||!S.notes.length)S.notes=[S.notice||NOTE];if(S.chime===undefined)S.chime=true;if(S.tv===undefined)S.tv=true;S.counters.forEach(c=>{if(c.id==='1E'&&!c.offs)c.offs=['RHU','BFP']});S.tickets.forEach(t=>{const c=S.counters[t.stage];if(c&&c.offs&&!t.eo){t.st='waiting';t.eo={};t.ea={};c.offs.forEach(f=>t.eo[f]='w')}});S.tickets.forEach(t=>{if(!t.ord)t.ord=t.at||Date.now()});S.tickets=S.tickets.filter(t=>typeof t.stage==='number');if(S.day!==day()){S.tickets=[];S.seq={};S.log=[];S.now={};S.last=null;S.day=day()}}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}fbPush()};
let DB=null;
const fbPush=()=>{try{if(DB)DB.child('state').set(JSON.parse(JSON.stringify(S)))}catch(e){}};
function fbInit(){if(!FIREBASE_CONFIG.apiKey)return;
 if(!window.firebase){window.FB_WAIT='Firebase could not be loaded. Check the internet connection.';return}
 window.FB_WAIT='Connecting to Firebase…';
 try{firebase.initializeApp(FIREBASE_CONFIG);DB=firebase.database().ref('mto');
  DB.child('state').on('value',snap=>{const v=snap.val();window.FB_WAIT='';
   if(!v){fbPush();return}
   try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}load();
   const a=document.activeElement;if(a&&/INPUT|SELECT/.test(a.tagName)&&!isPub())return;
   if(isPub()&&$('#dp'))upd();else render()},e=>{window.FB_WAIT='Cannot read from Firebase: '+e.message;render()});
  DB.child('hb').on('value',snap=>{try{localStorage.setItem('mtoq_hb',String(snap.val()||0))}catch(e){}})
 }catch(e){window.FB_WAIT='Firebase error: '+e.message}}
const route=()=>{const h=location.hash.slice(1)||'login';return h==='queue'?'display':h};
const isPub=()=>['display','queue'].includes(route());
const can=p=>{const r=S.roles.find(x=>x.id===me.roleId);return !!(r&&(r.locked||r.perms[p]))};
const cn=id=>S.counters.find(c=>c.id===id),cur=(id,f)=>S.now['k'+id+(f?':'+f:'')]||null;
let ordN=0;const tick=()=>ordN=Math.max(Date.now(),ordN+1);
const idx=c=>S.counters.indexOf(c),KIND={R:'Regular',S:'Senior',P:'PWD',B:'Pregnant or with Baby'};
const ordr=c=>(a,b)=>idx(c)?a.ord-b.ord:((b.kind!=='R')-(a.kind!=='R')||a.ord-b.ord);
const waiting=(c,f)=>S.tickets.filter(t=>t.stage===idx(c)&&(f?t.eo&&(t.eo[f]==='w'||t.eo[f]==='k'):(t.st==='waiting'||t.st==='skipped'))).sort(ordr(c));
const mins=t=>Math.max(0,Math.round((Date.now()-t)/60000)),tm12=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const chip=t=>`<span class="chip">${esc(t)}</span>`;
const head=(t,s)=>`<div class="hd"><div><h1>${t}</h1><p class="mu">${s}</p></div></div>`;
async function H(p){try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('mtoq:'+p));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){return'x'+btoa(unescape(encodeURIComponent(p)))}}
function beep(){try{const a=new(window.AudioContext||window.webkitAudioContext)(),m=a.createGain(),t0=a.currentTime+.03;m.gain.value=.6;m.connect(a.destination);
 const bell=(f,t,d)=>{[[1,1],[2.01,.5],[2.76,.3],[4.07,.14]].forEach(([r,g])=>{const o=a.createOscillator(),e=a.createGain();o.type='sine';o.frequency.value=f*r;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.4*g,t+.012);e.gain.exponentialRampToValueAtTime(.0005,t+d/Math.sqrt(r));o.connect(e);e.connect(m);o.start(t);o.stop(t+d+.1)})};
 bell(880,t0,1.2);bell(659.25,t0+.5,1.6);setTimeout(()=>{try{a.close()}catch(x){}},3200)}catch(e){}}

function render(){if(window.FB_WAIT){$('#app').innerHTML='<div style="padding:48px;text-align:center;font-weight:600">'+esc(window.FB_WAIT)+'</div>';return}const r=route();if(r==='display'||r==='queue'){ui.slip=null;mod();return Display()}
 me=S.users.find(u=>u.id===sid&&u.active)||null;
 if(!me){$('#app').innerHTML=Login();return}
 const v={console:Console,tools:Tools,users:Users,roles:Roles}[r];
 if(!v||(r==='tools'&&!(can('issue')||can('announce')||can('reset')))||(r==='users'&&!can('users'))||(r==='roles'&&!can('roles'))){location.hash='console';return}
 $('#app').innerHTML=shell(r,v());mod();updPill()}

function Login(){const setup=!S.users.length;
 return `<div class="wrap"><div class="brand"><img class="seal" src="displayLguLogo.png" alt="Municipality of Liloan official seal" onerror="this.style.display='none'"><div><h1>Queue Management System</h1><p>Business Permit and Licensing Office, Liloan, Southern Leyte</p></div><p>${setup?'First time here? Create the administrator account.':'Accounts are created and managed by your administrator.'}</p></div>
<div class="lform"><form data-f="login" class="fw"><h2>${setup?'Set up administrator':'Sign in'}</h2>
${setup?'<div><label for="n">Full name</label><input id="n" required></div>':''}
<div><label for="u">Username</label><input id="u" value="${esc(ui.u)}" autocomplete="username" required></div>
<div><label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required></div>
${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
<button class="btn">${setup?'Create account':'Sign in'}</button>
<p class="mu">${setup?'':'Forgot your password? Ask your administrator to reset it.'}</p><a href="#display">Open public display</a></form></div></div>`}
function setSid(i){sid=i;try{sessionStorage.setItem('mtoq_s',i)}catch(e){}ui={};if(location.hash==='#console')render();else location.hash='console'}
F.login=async f=>{const u=f.u.value.trim().toLowerCase(),h=await H(f.p.value);ui.u=u;ui.err='';
 if(!S.users.length){if(f.p.value.length<4){ui.err='Use a password of at least 4 characters.';return render()}
  const x={id:uid(),name:f.n.value.trim(),username:u,hash:h,roleId:'admin',counterId:'',active:true};S.users.push(x);save();return setSid(x.id)}
 const x=S.users.find(y=>y.username===u&&y.hash===h&&y.active);
 if(!x){ui.err='Wrong username or password, or the account is disabled.';return render()}setSid(x.id)};
A.out=()=>{sid=null;try{sessionStorage.removeItem('mtoq_s')}catch(e){}location.hash='login';render()};

const ic=d=>`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const STAR='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7.5.6-5.7 4.9 1.8 7.4L12 18l-6.6 3.9 1.8-7.4L1.5 9.6 9 9z" fill="currentColor"/></svg>';
const CHK=ic('<path d="M5 12l5 5 9-10"/>'),RCL=ic('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'),XFR=ic('<path d="M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4"/>'),PLUS=ic('<path d="M12 5v14M5 12h14"/>'),MENU=ic('<path d="M4 7h16M4 12h10M4 17h16"/>');
const sinceTxt=t=>{const s=Math.max(0,Math.floor((Date.now()-t)/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const initials=n=>String(n).split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join('');
const curUnit=()=>{let[id,o]=String(me.counterId?me.counterId+':'+(me.office||''):(ui.cid||S.counters[0].id)).split(':');const c=cn(id)||S.counters[0];o=c.offs?(c.offs.includes(o)?o:c.offs[0]):'';return{c,o}};
const callAt=(t,f)=>f?(t.ea&&t.ea[f])||t.at:t.at,ST={w:'waiting',s:'being called',d:'done',k:'skipped'};
function updPill(){const e=$('#dpill');if(!e)return;let h=0;try{h=+localStorage.getItem('mtoq_hb')||0}catch(x){}const on=Date.now()-h<6000;e.classList.toggle('off',!on);$('#dtxt').textContent=on?'Display online':'Display offline'}
function shell(r,inner){const u=r==='console'?curUnit():null,c=u&&u.c,o=u&&u.o,nav=[['console','Queue Console',1],['tools','Tickets &amp; Announcements',can('issue')||can('announce')||can('reset')],['users','Users',can('users')],['roles','Roles &amp; Permissions',can('roles')]].filter(x=>x[2]).map(x=>`<a href="#${x[0]}" class="${r===x[0]?'on':''}">${x[1]}</a>`).join('');
 const sel=c&&!me.counterId?`<select id="cs" data-c="cid" aria-label="Counter">${S.counters.flatMap(x=>x.offs?x.offs.map(f=>[x.id+':'+f,`Counter ${x.n} · ${x.svc} · ${f}`,x.id===c.id&&f===o]):[[x.id,`Counter ${x.n} · ${x.svc}`,x.id===c.id]]).map(a=>`<option value="${a[0]}" ${a[2]?'selected':''}>${esc(a[1])}</option>`).join('')}</select>`:'';
 return `<header class="hdr"><button class="mb" data-a="menu" aria-label="Menu" aria-expanded="${!!ui.menu}">${MENU}</button><div class="ht"><b>Queue Console</b><span>Business Permit and Licensing Office</span></div>
<div class="hr">${sel}<span class="pill off" id="dpill"><i class="dot"></i><b id="dtxt">Display offline</b></span><span class="av" aria-hidden="true">${esc(initials(me.name))}</span><span>${esc(me.name)}</span></div>
${ui.menu?`<nav class="menu" aria-label="Main menu">${nav}<a href="#display">Open public display</a><a href="#" data-a="out">Sign out</a></nav>`:''}</header><main class="pg">${inner}</main>`}
A.menu=()=>{ui.menu=!ui.menu;render()};
const enter=(t,c)=>{t.st='waiting';t.stage=idx(c);t.cid='';t.ord=tick();if(c.offs){t.eo={};t.ea={};c.offs.forEach(x=>t.eo[x]='w')}else{delete t.eo;delete t.ea}};
const fin=(c,t,f)=>{S.log.push({id:t.id,kind:t.kind,cid:c.id,ofc:f||'',at:Date.now()});if(f){t.eo[f]='d';if(c.offs.some(x=>t.eo[x]!=='d'))return}const i=idx(c);if(i<S.counters.length-1)enter(t,S.counters[i+1]);else t.st='done'};
function Console(){const{c,o:f}=curUnit(),i=idx(c),ok=can('call'),o=cur(c.id,f),all=S.tickets.filter(t=>t.stage===i&&(f?t.eo&&(t.eo[f]==='w'||t.eo[f]==='k'):(t.st==='waiting'||t.st==='skipped'))).sort(ordr(c)),pr=all.filter(t=>t.kind!=='R'),rg=all.filter(t=>t.kind==='R'),log=S.log.filter(x=>x.cid===c.id&&(x.ofc||'')===f),sk=S.tickets.filter(t=>t.stage===i&&(f?t.eo&&t.eo[f]==='k':t.st==='skipped')).sort((a,b)=>a.ord-b.ord),L=S.last||{},at=o?callAt(o,f):0,calling=o&&L.cid===c.id&&(L.ofc||'')===f&&Date.now()-L.at<10000,staff=i===0&&can('issue'),dis=ok&&o?'':'disabled',tid=o?o.id:'',oth=f?c.offs.find(x=>x!==f):'';
 const cc=`<section class="card"><div class="ct"><span class="eb">Counter ${c.n}${f?' · '+f:''} · Now serving</span><span class="chs3">${o?(o.kind!=='R'?`<span class="chip2 dk">${STAR} Priority</span>`:'')+`<span class="chip2">${calling?'Calling':'Called'}</span>`:'<span class="chip2">Available</span>'}</span></div>
<div class="tkn">${o?o.id:'—'}</div>
<dl class="meta"><div><dt>Type</dt><dd>${o?KIND[o.kind]:'—'}</dd></div><div><dt>Waited</dt><dd>${o?Math.max(0,Math.round((at-o.ord)/60000))+' min':'—'}</dd></div><div><dt>At counter</dt><dd ${o?`data-since="${at}"`:''}>${o?sinceTxt(at):'—'}</dd></div></dl>
<div class="two"><button class="btn b2" data-a="recall" data-id="${c.id}" data-o="${f}" ${dis}>${RCL} Recall</button><button class="btn b2" data-a="skip" data-id="${c.id}" data-o="${f}" ${dis}>${SKP} Skip</button>${i===0?`<button class="btn b2" data-a="xtog" ${dis}>${XFR} Transfer</button>`:''}</div>
${ui.xfer&&o&&i===0?`<div class="two"><select id="tr" aria-label="Send to counter">${S.counters.filter(x=>x.id!==c.id).map(x=>`<option value="${x.id}">Counter ${x.n} · ${esc(x.svc)}</option>`).join('')}</select><button class="btn" data-a="xfer">Send</button></div>`:''}</section>`;
 const qc=(p,a)=>`<section class="qc ${p?'pri':''}"><div class="qt">${p?STAR:''}<h3>${p?'Priority tickets':'Regular tickets'}</h3><div class="sp">${p?'<span>Called first</span>':''}<span class="chip2 ${p?'':'dk'}">${a.length} waiting</span></div></div>
<div class="tw"><table class="tb"><thead><tr><th>TICKET</th><th>TYPE</th><th>WAITED</th><th>ACTION</th></tr></thead><tbody>${a.length?a.map((t,k)=>`<tr class="${k||isk(t)?'':'nx'}"><td class="nw"><span class="tn2">${t.id}</span>${isk(t)?'<span class="nb sk">Skipped</span>':k?'':'<span class="nb">Next</span>'}${f?`<div class="mu" style="font-size:12px">${oth}: ${ST[t.eo[oth]]}</div>`:''}</td><td>${KIND[t.kind]}</td><td class="nw">${mins(t.ord)} min</td><td><button class="btn cb" data-a="call" data-id="${c.id}" data-o="${f}" data-tid="${t.id}" ${ok?'':'disabled'}>Call</button></td></tr>`).join(''):'<tr><td colspan="4" class="mu" style="padding:24px">Nobody is waiting.</td></tr>'}</tbody></table></div></section>`;
 const isk=t=>f?t.eo&&t.eo[f]==='k':t.st==='skipped';
 const skp=`<section class="qc"><div class="qt"><h3>Skipped tickets</h3><div class="sp"><span class="chip2 dk">${sk.length} skipped</span></div></div><div class="tw"><table class="tb"><thead><tr><th>TICKET</th><th>TYPE</th><th>WAITED</th><th>ACTION</th></tr></thead><tbody>${sk.length?sk.map(t=>`<tr><td class="nw"><span class="tn2">${t.id}</span></td><td>${KIND[t.kind]}</td><td class="nw">${mins(t.ord)} min</td><td><button class="btn cb" data-a="call" data-id="${c.id}" data-o="${f}" data-tid="${t.id}" ${ok?'':'disabled'}>Call</button></td></tr>`).join(''):'<tr><td colspan="4" class="mu" style="padding:24px">No skipped tickets.</td></tr>'}</tbody></table></div></section>`;
 const tabs=`<div class="qh"><h2>Waiting queues</h2><div class="tabs" role="group" aria-label="Queue view"><button data-a="tab" data-v="w" aria-pressed="${!ui.tab||ui.tab==='w'}">Waiting · ${all.length}</button><button data-a="tab" data-v="s" aria-pressed="${ui.tab==='s'}">Called · ${log.length}</button></div></div>`;
 const served=`<section class="qc"><div class="qt"><h3>Called today</h3><div class="sp"><span class="chip2 dk">${log.length} called</span></div></div><div class="tw"><table class="tb"><thead><tr><th>TICKET</th><th>TYPE</th><th>CALLED AT</th></tr></thead><tbody>${log.length?log.slice().reverse().map(x=>`<tr><td><span class="tn2">${x.id}</span></td><td>${KIND[x.kind]}</td><td class="nw">${tm12(x.at)}</td></tr>`).join(''):'<tr><td colspan="3" class="mu" style="padding:24px">Nothing called yet.</td></tr>'}</tbody></table></div></section>`;
 const note=f?`<p class="mu">A ticket goes to Counter ${S.counters[i+1].n} only after both ${c.offs.join(' and ')} have called it.</p>`:'';
 return `${ui.msg?`<div class="ok" role="status">${esc(ui.msg)}</div>`:''}${tabs}<div class="cm"><div class="lc">${cc}</div><div class="rc">${note}${ui.tab==='s'?served:ui.tab==='k'?skp:`<div class="qs">${qc(0,rg)}${qc(1,pr)}</div>`}</div></div>`}
function Tools(){
 const issue=can('issue')?`<section class="card"><div class="eb">Issue walk-in ticket</div><div class="stk"><button class="btn mint xl" data-a="iss" data-k="R">${PLUS} Regular ticket</button><button class="btn xl" data-a="ptog" aria-expanded="${!!ui.po}">${STAR} Priority ticket</button>${ui.po?'<div class="grp"><button class="btn b2" data-a="iss" data-k="S">Senior</button><button class="btn b2" data-a="iss" data-k="P">PWD</button><button class="btn b2" data-a="iss" data-k="B">Pregnant or with Baby</button></div>':''}</div><p class="mu" style="margin-top:12px">New tickets wait at Counter ${S.counters[0].n} first.</p></section>`:'';
  const notes=S.notes&&S.notes.length?S.notes:[NOTE];
 const tvC=can('tv')?`<section class="card"><h3>Live TV</h3><p class="mu" style="margin:-6px 0 12px">Turn the TV on the public display on or off. It switches within a few seconds.</p><label class="ck"><input type="checkbox" data-c="tv" ${S.tv!==false?'checked':''}>Play live TV on the public display</label></section>`:'';
 const annC=can('announce')?`<section class="card"><h3>Announcements</h3><p class="mu" style="margin:-6px 0 12px">These scroll at the bottom of the public display, one after another.</p>${notes.map((x,n)=>`<div class="pm" style="justify-content:space-between"><span style="min-width:0;overflow-wrap:anywhere">${esc(x)}</span><button class="btn b2 cb" data-a="adel" data-i="${n}">Remove</button></div>`).join('')}<form data-f="ann" class="fw" style="margin-top:12px"><div><label for="at">Add announcement</label><input id="at" maxlength="200" placeholder="Type a new scrolling message" required></div><button class="btn xl">${PLUS} Add to display</button></form><label class="ck" style="margin-top:14px"><input type="checkbox" data-c="chime" ${S.chime!==false?'checked':''}>Play chime when a ticket is called</label></section>`:'';
 const adm=can('reset')?`<section class="card"><h3>Admin tools</h3><p class="mu" style="margin:-6px 0 12px">Clear every ticket and start the numbering again from 0001.</p>${ui.rc?`<div class="err" role="alert">Reset all tickets and numbering? This cannot be undone.</div><div class="two" style="margin-top:12px"><button class="btn b2" data-a="rno">Cancel</button><button class="btn" data-a="rok">Yes, reset</button></div>`:`<button class="btn b2" data-a="rreq">Reset ticket numbers</button>`}</section>`:'';
 return `${ui.msg?`<div class="ok" role="status">${esc(ui.msg)}</div>`:''}<div class="qh"><h2>Tickets &amp; announcements</h2></div><div class="tl">${issue}${tvC}${annC}${adm}</div>`}
A.tab=el=>{ui.tab=el.dataset.v;render()};A.ptog=()=>{ui.po=!ui.po;render()};A.xtog=()=>{ui.xfer=!ui.xfer;render()};
const SKP=ic('<path d="M5 4l10 8-10 8zM19 5v14"/>');
const nkey=(c,f)=>'k'+c.id+(f?':'+f:'');
A.call=el=>{const c=cn(el.dataset.id),f=el.dataset.o||'',t=S.tickets.find(x=>x.id===el.dataset.tid);if(!t||t.stage!==idx(c))return;
 if(f){if(!t.eo||t.eo[f]==='d')return}else if(t.st!=='waiting'&&t.st!=='skipped')return;
 const i=idx(c),nx=S.counters[i+1];S.now[nkey(c,f)]={id:t.id,kind:t.kind,ord:t.ord,at:Date.now()};S.last={cid:c.id,ofc:f,at:Date.now()};
 fin(c,t,f);const moved=t.st==='done'||t.stage!==i;
 ui.msg='Ticket '+t.id+' called'+(f?' by '+f:'')+(moved?(nx?'. It is now on the waiting list of Counter '+nx.n+'.':'. All counters are done.'):'. It waits for '+c.offs.filter(x=>t.eo[x]!=='d').join(' and ')+' before going to Counter '+nx.n+'.');save();render()};
A.callnext=el=>{const c=cn(el.dataset.id),n=waiting(c,el.dataset.o||'')[0];if(n){el.dataset.tid=n.id;A.call(el)}};
A.recall=el=>{const c=cn(el.dataset.id),f=el.dataset.o||'';if(!S.now[nkey(c,f)])return;S.last={cid:c.id,ofc:f,at:Date.now()};ui.msg='';save();render()};
A.skip=el=>{const c=cn(el.dataset.id),f=el.dataset.o||'',k=nkey(c,f),n=S.now[k];if(!n)return;
 const t=S.tickets.find(x=>x.id===n.id),i=idx(c),nx=S.counters[i+1];if(!t)return;
 const back=t.stage!==i;
 if(back&&!(t.stage===i+1&&t.st==='waiting'&&(!t.eo||Object.values(t.eo).every(v=>v==='w')))){ui.msg='Ticket '+t.id+' was already called at Counter '+(nx?nx.n:'')+' and cannot be skipped.';return render()}
 if(back){t.stage=i;t.ord=n.ord;t.cid='';t.st='waiting';if(c.offs){t.eo={};t.ea={};c.offs.forEach(x=>t.eo[x]='d')}else{delete t.eo;delete t.ea}}
 if(f)t.eo[f]='k';else t.st='skipped';
 const li=S.log.map(x=>x.id+'|'+x.cid+'|'+(x.ofc||'')).lastIndexOf(t.id+'|'+c.id+'|'+f);if(li>=0)S.log.splice(li,1);
 delete S.now[k];if(S.last&&S.last.cid===c.id&&(S.last.ofc||'')===f)S.last=null;
 ui.msg='Ticket '+t.id+' skipped. It was not sent to the next counter. It stays in the waiting list, marked Skipped.';save();render()};
A.xfer=()=>{const c=curUnit().c,n=cur(c.id),o=n&&S.tickets.find(x=>x.id===n.id),t=cn($('#tr').value);if(!o||!t)return;
 if(o.st!=='waiting'||o.stage!==idx(c)+1||(o.eo&&Object.values(o.eo).some(v=>v!=='w'))){ui.xfer=false;ui.msg='Ticket '+o.id+' was already called and cannot be transferred.';return render()}
 enter(o,t);delete S.now[nkey(c,'')];ui.xfer=false;ui.msg='Ticket '+o.id+' sent to Counter '+t.n+'.';save();render()};
A.iss=el=>{const k=el.dataset.k,q=k==='R'?'R':'PR';S.seq[q]=(S.seq[q]||0)+1;const id=k+'-'+String(S.seq[q]).padStart(4,'0');S.tickets.push({id,kind:k,st:'waiting',stage:0,at:Date.now(),ord:tick(),cid:''});ui.msg='';ui.po=false;ui.slip={id,kind:k,at:Date.now(),ahead:waiting(S.counters[0]).findIndex(x=>x.id===id)};save();render()};
F.ann=f=>{const v=f.at.value.trim();if(!v)return;S.notes=(S.notes&&S.notes.length?S.notes:[NOTE]).concat(v);ui.msg='Announcement added to the display.';save();render()};
A.adel=el=>{const l=S.notes&&S.notes.length?S.notes.slice():[NOTE];if(l.length<2){ui.msg='At least one announcement must stay on the display.';return render()}l.splice(+el.dataset.i,1);S.notes=l;ui.msg='Announcement removed.';save();render()};
C.chime=el=>{S.chime=el.checked;save()};
C.tv=el=>{S.tv=el.checked;save();render()};
A.rreq=()=>{ui.rc=true;render()};A.rno=()=>{ui.rc=false;render()};
A.rok=()=>{S.tickets=[];S.seq={};S.log=[];S.now={};S.last=null;ui.rc=false;ui.msg='All tickets were cleared. Numbering restarts at 0001.';save();render()};
C.cid=el=>{ui.cid=el.value;ui.xfer=false;render()};
const Modal=()=>{const t=ui.slip,d=new Date(t.at);return `<div class="mdl"><div class="bk" data-a="mclose"></div><div class="mc" role="dialog" aria-modal="true" aria-label="Ticket issued"><h2 class="nop">Ticket issued</h2>
<div class="slip" id="slip"><div class="s1">Business Permit and Licensing Office</div><div class="s2">Liloan, Southern Leyte</div><hr><div class="s3">YOUR NUMBER</div><div class="s4">${t.id}</div><div class="s5">${KIND[t.kind]}</div><hr><div class="s6">${d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})} ${tm12(t.at)}</div><div class="s6">Ahead of you: ${t.ahead}</div><div class="s6">Please wait for your number to be called.</div></div>
<p class="mu nop" style="font-size:14px">To use a Bluetooth printer, pair it in your device settings, then choose it in the print window.</p>
<div class="btns nop" style="margin:0"><button class="btn" id="pbtn" data-a="print">Print ticket</button><button class="btn b2" data-a="mclose">Close</button></div></div></div>`};
function mod(){const m=$('#modal'),id=ui.slip?ui.slip.id:'';if(m.dataset.id===id)return;m.dataset.id=id;m.innerHTML=id?Modal():'';if(id){const b=$('#pbtn');if(b&&b.focus)b.focus()}}
A.print=()=>{try{window.print()}catch(e){}};A.mclose=()=>{ui.slip=null;mod()};

function Users(){const e=S.users.find(u=>u.id===ui.edit)||{};
 const ro=o=>S.roles.map(r=>`<option value="${r.id}" ${r.id===o?'selected':''}>${esc(r.name)}</option>`).join('');
 const cl=o=>'<option value="">None</option>'+S.counters.map(c=>`<option value="${c.id}" ${c.id===o?'selected':''}>Counter ${c.n} · ${c.svc}</option>`).join('');
 const rows=S.users.map(u=>{const r=S.roles.find(x=>x.id===u.roleId),c=cn(u.counterId);return `<tr><td><b>${esc(u.name)}</b></td><td class="mu">${esc(u.username)}</td><td>${chip(r?r.name:'—')}</td><td>${c?'Counter '+c.n+' · '+c.svc+(u.office?' ('+u.office+')':''):'None'}</td><td><b class="${u.active?'on':'mu'}">${u.active?'Active':'Disabled'}</b></td><td class="nw"><a href="#" data-a="uedit" data-id="${u.id}">Edit</a>${u.id!==me.id?` &nbsp; <a href="#" data-a="utog" data-id="${u.id}">${u.active?'Disable':'Enable'}</a>`:''}</td></tr>`}).join('');
 return `${head('Users','Create accounts and assign each user a role and counter')}${ui.msg?`<div class="ok" role="status">${esc(ui.msg)}</div>`:''}
<div class="row"><div class="tw card p0 g9"><table><thead><tr><th>NAME</th><th>USERNAME</th><th>ROLE</th><th>COUNTER</th><th>STATUS</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
<form class="card g3 fw" data-f="user"><h3 style="margin:0">${e.id?'Edit user':'Add user'}</h3>
<div><label for="fn">Full name</label><input id="fn" value="${esc(e.name)}" required></div>
<div><label for="un">Username</label><input id="un" value="${esc(e.username)}" required></div>
<div><label for="pw">${e.id?'New password (leave blank to keep)':'Temporary password'}</label><input id="pw" type="password" ${e.id?'':'required'}></div>
<div><label for="rl">Role</label><select id="rl">${ro(e.roleId||'staff')}</select></div>
<div><label for="ac">Assigned counter</label><select id="ac" data-c="acs">${cl(e.counterId)}</select></div>
<div id="ow" style="display:${e.counterId==='1E'?'block':'none'}"><label for="of">Endorsing office</label><select id="of">${['RHU','BFP'].map(x=>`<option ${e.office===x?'selected':''}>${x}</option>`).join('')}</select></div>
<label class="ck"><input type="checkbox" id="ia" ${e.id&&!e.active?'':'checked'}>Account is active</label>
<div class="btns" style="margin:0"><button class="btn">${e.id?'Save changes':'Create user'}</button>${e.id?'<button class="btn b2" type="button" data-a="ucancel">Cancel</button>':''}</div></form></div>`}
F.user=async f=>{const e=S.users.find(u=>u.id===ui.edit),n=f.fn.value.trim(),u=f.un.value.trim().toLowerCase(),p=f.pw.value;
 if(S.users.some(x=>x.username===u&&(!e||x.id!==e.id))){ui.msg='That username is already taken.';return render()}
 if((!e&&p.length<4)||(e&&p&&p.length<4)){ui.msg='Use a password of at least 4 characters.';return render()}
 const d={name:n,username:u,roleId:f.rl.value,counterId:f.ac.value,office:f.ac.value==='1E'?f.of.value:'',active:f.ia.checked};
 if(e){if(e.id===me.id){d.roleId=e.roleId;d.active=true}Object.assign(e,d);if(p)e.hash=await H(p)}else S.users.push({id:uid(),hash:await H(p),...d});
 ui.msg=e?'Changes saved.':'User created.';ui.edit=null;save();render()};
C.acs=el=>{$('#ow').style.display=el.value==='1E'?'block':'none'};
A.uedit=el=>{ui.edit=el.dataset.id;ui.msg='';render()};A.ucancel=()=>{ui.edit=null;render()};
A.utog=el=>{const u=S.users.find(x=>x.id===el.dataset.id);if(u){u.active=!u.active;ui.msg='';save();render()}};

function Roles(){const r=S.roles.find(x=>x.id===ui.role)||S.roles[S.roles.length-1],n=S.users.filter(u=>u.roleId===r.id).length;
 return `${head('Roles &amp; Permissions','Choose what each role can do. Changes save automatically.')}
<div class="row"><div style="flex:1 1 280px;max-width:320px;display:flex;flex-direction:column;gap:12px">${S.roles.map(x=>`<a href="#" class="rl ${x.id===r.id?'on':''}" data-a="rsel" data-id="${x.id}"><b>${esc(x.name)}</b><small>${S.users.filter(u=>u.roleId===x.id).length} users</small></a>`).join('')}
<form class="card fw" data-f="role" style="padding:16px"><div><label for="rn">New role name</label><input id="rn" required></div><button class="btn">Add role</button></form></div>
<div class="card g9"><h3 style="margin:0">${esc(r.name)}</h3><p class="mu" style="margin:4px 0 12px">${r.locked?'The administrator role always has every permission.':'Pick the actions this role may use.'}</p>
${PERMS.map(([k,t,d])=>`<label class="pm"><input type="checkbox" data-c="perm" data-k="${k}" ${r.perms[k]?'checked':''} ${r.locked?'disabled':''}><span><b>${t}</b><small>${d}</small></span></label>`).join('')}
${!r.locked&&!n?`<div class="btns"><button class="btn b2" data-a="rdel" data-id="${r.id}">Delete role</button></div>`:''}</div></div>`}
A.rsel=el=>{ui.role=el.dataset.id;render()};
A.rdel=el=>{S.roles=S.roles.filter(x=>x.id!==el.dataset.id);ui.role='staff';save();render()};
C.perm=el=>{const r=S.roles.find(x=>x.id===(ui.role||'staff'));if(r&&!r.locked){r.perms[el.dataset.k]=el.checked?1:0;save()}};
F.role=f=>{const r={id:uid(),name:f.rn.value.trim(),perms:{call:1}};S.roles.push(r);ui.role=r.id;save();render()};

const SPK='<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const BELL=ic('<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0"/>');
function Display(){const Q=route()==='queue';
 if(!$('#dp')||$('#dp').dataset.m!==route()){$('#app').innerHTML=`<div id="dp" class="dp${Q?' qp':''}" data-m="${route()}"><header class="dh"><img class="seal sm" src="displayLguLogo.png" alt="Municipality of Liloan official seal" onerror="this.style.display='none'"><div class="dt"><b>Business Permit and Licensing Office</b><span>Queue information</span></div><div class="dc"><b id="clk"></b><span id="dte"></span></div></header>${Q?'<button class="qsnd" id="snd" data-a="snd"></button>':''}
<div class="dm">${Q?'':`<div class="dl"><section class="vp"><video id="vid" playsinline></video><div id="vph" class="vph"><div class="ring"><svg width="52" height="52" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="#0E7A55"/></svg></div><b>Live TV</b><span>Loading channels…</span></div>
<div class="fsbar" id="fsbar"><button class="btn vb2" data-a="vp">Previous</button><span class="fsn" id="fsn"></span><button class="btn vb2" data-a="vn">Next</button></div>
<button class="fsi" id="fsb" data-a="fs" aria-label="Full screen" title="Full screen"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
<div class="tkc" id="tkc" aria-live="polite"></div></section>
<div id="vbar" class="ctl"><button class="btn vb2" id="vp" data-a="vp" disabled>&#9664; Previous</button><span id="nowp" class="nowp"><i class="dot"></i><span id="vname"></span><span class="vc" id="vcount"></span></span><button class="btn vb2" id="vn" data-a="vn" disabled>Next &#9654;</button></div></div>`}
<aside class="dr" id="cnt"></aside></div>
<footer class="df"><span class="chip2 mi">${BELL} NOTICE</span><div class="mq"><span id="mqt"></span></div></footer></div>`;
  if(!Q){const v=$('#vid');v.addEventListener('ended',()=>{if(tvOn)chErr()});pv()}}
 sndUi();upd();if(!tm)tm=setInterval(()=>{if(isPub()&&$('#dp'))upd();else{clearInterval(tm);tm=0}},1000)}
const setH=(s,h)=>{const e=$(s);if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h}};
function upd(){const d=new Date(),L=S.last||{},hot=Date.now()-(L.at||0)<10000,w=waiting(S.counters[0]);
 $('#clk').textContent=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});$('#dte').textContent=d.toLocaleDateString('en-GB',{weekday:'long'})+', '+d.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
 if(route()==='display')try{localStorage.setItem('mtoq_hb',String(Date.now()))}catch(e){}if(DB&&route()==='display'&&Date.now()-(window._hb||0)>3000){window._hb=Date.now();try{DB.child('hb').set(Date.now())}catch(e){}}
 {const on=S.tv!==false;if(on!==tvOn&&$('#vid'))pv()}
 {const t0=cur(L.cid,L.ofc||''),c0=cn(L.cid),k=$('#tkc');if(k){if(hot&&t0&&c0)setH('#tkc',`<div class="tkn">NOW CALLING</div><div class="tkrow"><span class="tkt">${esc(t0.id)}</span><span class="tka">&rarr;</span><span class="tkx">COUNTER ${esc(c0.n)}</span></div><div class="tks">${esc(L.ofc?L.ofc+' Endorsing Office':c0.svc)}</div>`);k.classList.toggle('on',!!(hot&&t0&&c0))}}
 if(L.at&&L.at!==seen){seen=L.at;const t=cur(L.cid,L.ofc||''),c=cn(L.cid);if(hot&&snd&&t&&c){duck(true);clearTimeout(duckT);duckT=setTimeout(()=>duck(false),25000);if(S.chime!==false)beep();setTimeout(()=>say('Ticket '+t.kind+', '+parseInt(t.id.split('-')[1],10)+'. Please proceed to Counter '+c.n.replace('-',' ')+', '+(L.ofc?L.ofc.split('').join(' ')+' endorsing':c.svc)+'.'),S.chime!==false?1500:100)}}
 setH('#cnt',S.counters.map(c=>{const h=hot&&L.cid===c.id;let chips,body,act;
  if(c.offs){const us=c.offs.map(f=>({f,t:cur(c.id,f)}));act=us.some(x=>x.t);chips=act?(h?`<span class="dchip dk">${SPK} CALLING</span>`:'<span class="dchip">SERVING</span>'):'<span class="dchip av2"><i class="dot"></i>AVAILABLE</span>';body=`<div class="dual">${us.map(x=>`<div class="du"><span class="nsl">${x.f}</span><div class="ctn s2">${x.t?x.t.id:'—'}</div></div>`).join('')}</div>`}
  else{const o=cur(c.id),p=o&&o.kind!=='R';act=!!o;chips=o?(p?`<span class="dchip dk">${STAR} PRIORITY</span>`:'')+(h?`<span class="dchip dk">${SPK} CALLING</span>`:'<span class="dchip">SERVING</span>'):'<span class="dchip av2"><i class="dot"></i>AVAILABLE</span>';body=`<div class="ctn">${o?o.id:'—'}</div>`}
  return `<div class="cc ${h&&act?'hot':''}"><div class="cl"><span>COUNTER</span><b>${c.n}</b><small>${esc(c.svc).toUpperCase()}</small></div><div class="cr2"><div class="crt"><span class="nsl">NOW SERVING</span><div class="chs2">${chips}</div></div>${body}</div></div>`}).join(''));
 if(window._fa!==L.at){window._fa=L.at;document.querySelectorAll('#cnt .cc.hot,#cnt .cc.hot .ctn,#cnt .cc.hot .nsl').forEach(e=>{e.style.animation='none';void e.offsetWidth;e.style.animation=''})}
 const ch=(a,p)=>a.length?a.slice(0,5).map(t=>`<span class="ch ${p?'p':''}">${t.id}</span>`).join(''):'<span class="mu">None waiting</span>';

 const nl=S.notes&&S.notes.length?S.notes:[NOTE],m=$('#mqt');window._nl=nl;if(!m._b){m._b=1;m.addEventListener('animationiteration',()=>{const l=window._nl||[NOTE],i=l.indexOf(m.dataset.t);mqShow(l[(i+1)%l.length])})}if(!m.dataset.t||!nl.includes(m.dataset.t))mqShow(nl[0])}
function mqShow(t){const m=$('#mqt');m.dataset.t=t;m.textContent=t;m.style.animation='none';void m.offsetWidth;m.style.animation='';m.style.animationDuration=Math.max(16,t.length*.3)+'s'}
let voices=[];
const vscore=v=>{const n=v.name;let x=0;if(/natural|neural|online/i.test(n))x+=50;if(/aria|jenny|sonia|libby|ava|emma|michelle|clara/i.test(n))x+=30;if(/google/i.test(n))x+=20;if(/samantha|karen|moira|tessa|serena|zira|hazel|susan|catherine/i.test(n))x+=15;if(/female/i.test(n))x+=10;if(/(^|[^e])male|david|mark|guy|ryan|george|daniel|alex|fred|ralph|james|richard/i.test(n)&&!/female/i.test(n))x-=100;if(/^en[-_](US|GB|AU|PH)/i.test(v.lang))x+=5;return x};
const loadV=()=>{try{voices=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)).sort((a,b)=>vscore(b)-vscore(a))}catch(e){}};
const pickV=()=>voices.find(v=>/google uk english female/i.test(v.name))||voices[0];
const duck=on=>{ducked=on;const v=$('#vid');if(v)v.volume=on?0:1};
function say(t){const id=++sayId;try{const y=speechSynthesis;y.cancel();const v=pickV();for(let k=0;k<2;k++){const u=new SpeechSynthesisUtterance(t);if(v){u.voice=v;u.lang=v.lang}u.rate=.92;u.pitch=1.05;if(k===1)u.onend=u.onerror=()=>{if(id===sayId){clearTimeout(duckT);duck(false)}};y.speak(u)}}catch(e){clearTimeout(duckT);duck(false)}}
try{loadV();speechSynthesis.onvoiceschanged=()=>{loadV()}}catch(e){}
const vbUi=()=>{const b=$('#vbar');if(b)b.classList.toggle('show',!vids.length||!snd)};
const sndUi=()=>{const b=$('#snd');if(b){b.textContent=snd?'Sound on':(route()==='queue'?'Tap here to turn on sound and voice announcements':'Sound off · click to turn on');b.classList.toggle('son',snd)}vbUi()};
A.snd=()=>{snd=!snd;sndUi();if(snd){beep();setTimeout(()=>say('Announcements are on.'),1500)}else{try{speechSynthesis.cancel()}catch(e){}}};
const CHP=[{"name": "Abante TV", "url": "https://amg19223-amg19223c12-amgplt0352.playout.now3.amagi.tv/playlist/amg19223-amg19223c12-amgplt0352/playlist.m3u8"}, {"name": "Asia Flix TV", "url": "https://asiaflixtvph.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "Bigscreen TV", "url": "https://bigscreentv.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "Bilyonaryo News Channel", "url": "https://amg19223-amg19223c11-amgplt0352.playout.now3.amagi.tv/playlist/amg19223-amg19223c11-amgplt0352/playlist.m3u8"}, {"name": "CLTV 36", "url": "https://live.cltv36.tv:5443/LiveApp/streams/cltvlive.m3u8"}, {"name": "Durian TV", "url": "https://duriantvph.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "Hope Channel Philippines", "url": "https://jstre.am/live/jsl:nX5eC7gQvZb.m3u8"}, {"name": "Hype TV", "url": "https://hypetvphbydtmmbs.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "INC Radio", "url": "https://stream-243529.castr.net/6842a712b68c56f675d988f1/live_b60a96e056fc11f084c05f5d0649296b/rewind-1800.m3u8"}, {"name": "INC TV", "url": "https://stream-243529.castr.net/6842a712b68c56f675d988f1/live_f5ac22b0566511f0805217b960326aaa/rewind-1800.m3u8"}, {"name": "INTRAVEL", "url": "https://amg00861-amg00861c10-firetv-us-4726.playouts.now.amagi.tv/playlist.m3u8"}, {"name": "Living Asia Channel", "url": "https://cdn.vegasplus.us/vegas/lac/playlist.m3u8"}, {"name": "Mindanow Network TV", "url": "https://cdn.vegasplus.us/vegas/mmn01/playlist.m3u8"}, {"name": "Premier Sports", "url": "https://amg19223-amg19223c3-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c3-amgplt0351/playlist.m3u8"}, {"name": "Premier Sports 2", "url": "https://amg19223-amg19223c4-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c4-amgplt0351/playlist.m3u8"}, {"name": "SDTV Network", "url": "https://sdtvnetworkph.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "Sine Plus", "url": "https://sineplusph.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "SMNI", "url": "https://stream.kdlc.click/hls/0/stream.m3u8"}, {"name": "Star Television", "url": "https://startelevisionph.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "Star TV Philippines", "url": "https://startvphilippines.itunerworldwide.workers.dev/master.live.m3u8"}, {"name": "TAP Sports", "url": "https://amg19223-amg19223c2-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c2-amgplt0351/playlist.m3u8"}];
const CH_URL='https://raw.githubusercontent.com/famelack/famelack-data/main/tv/countries/ph.json';
vids=CHP.slice();try{const l=localStorage.getItem('mtoq_ch');const x=l&&JSON.parse(l);if(x&&x.length)vids=x;const n=localStorage.getItem('mtoq_chn');const k=vids.findIndex(c=>c.name===n);if(k>=0)vi=k}catch(e){}
const tvPlay=v=>{v.muted=false;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})})};
document.addEventListener('pointerdown',()=>{const v=$('#vid');if(v&&v.muted&&tvOn)v.muted=false});document.addEventListener('keydown',()=>{const v=$('#vid');if(v&&v.muted&&tvOn)v.muted=false});
function chUi(){const e=$('#chs');if(!e)return;e.innerHTML=vids.map((c,n)=>`<option value="${n}">${esc(c.name)}</option>`).join('');e.value=vi}
function chErr(){const v=$('#vid');if(!v||!vids.length)return;clearTimeout(chTm);if(hls){hls.destroy();hls=null}chFail++;const ph=$('#vph');v.style.display='none';ph.style.display='flex';
 if(chFail>=vids.length){ph.innerHTML='<b>No channels available</b><span>Retrying in 30 seconds…</span>';chFail=0;chTm=setTimeout(pv,30000)}
 else{ph.innerHTML='<b>'+esc(vids[vi].name)+'</b><span>Channel unavailable. Switching to the next channel…</span>';chTm=setTimeout(()=>{vi=(vi+1)%vids.length;pv()},2500)}}
function pv(){const v=$('#vid'),n=vids.length;if(!v)return;clearTimeout(chTm);if(hls){hls.destroy();hls=null}
 tvOn=S.tv!==false;const vpe=$('.vp');if(vpe)vpe.classList.toggle('off',!tvOn||!n);
 if(!tvOn){try{v.pause();v.removeAttribute('src');v.load()}catch(e){}v.style.display='none';const p0=$('#vph');p0.innerHTML='<b>Live TV is off</b><span>The TV has been paused by the administrator.</span>';p0.style.display='flex';$('#nowp').style.display='none';$('#vp').disabled=$('#vn').disabled=true;const fn0=$('#fsn');if(fn0)fn0.textContent='';return}
 if(vi>=n)vi=0;chUi();$('#nowp').style.display=n?'inline-flex':'none';$('#vname').textContent=n?vids[vi].name:'';const fn=$('#fsn');if(fn)fn.textContent=n?vids[vi].name+' ('+(vi+1)+' of '+n+')':'';$('#vcount').textContent=n?(vi+1)+' of '+n:'';$('#vp').disabled=$('#vn').disabled=!n;vbUi();
 if(!n)return;try{localStorage.setItem('mtoq_chn',vids[vi].name)}catch(e){}
 const u=vids[vi].url,ph=$('#vph');ph.innerHTML='<b>'+esc(vids[vi].name)+'</b><span>Connecting…</span>';ph.style.display='flex';v.style.display='none';v.muted=false;v.volume=ducked?0:1;
 v.onplaying=()=>{chFail=0;clearTimeout(chTm);v.style.display='block';ph.style.display='none'};
 chTm=setTimeout(chErr,20000);
 if(window.Hls&&Hls.isSupported()){hls=new Hls({enableWorker:true,maxBufferLength:20});hls.loadSource(u);hls.attachMedia(v);hls.on(Hls.Events.MANIFEST_PARSED,()=>tvPlay(v));hls.on(Hls.Events.ERROR,(e,d)=>{if(d.fatal){if(d.type===Hls.ErrorTypes.MEDIA_ERROR){try{hls.recoverMediaError();return}catch(x){}}chErr()}})}
 else if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=u;tvPlay(v)}else chErr()}
C.chsel=el=>{vi=+el.value||0;chFail=0;pv()};
A.fs=()=>{const p=$('.vp'),d=document;if(!p)return;clearTimeout(tapT);p.classList.add('tap');tapT=setTimeout(()=>p.classList.remove('tap'),4000);
 if(d.fullscreenElement||d.webkitFullscreenElement){try{(d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(e){}return}
 if(p.classList.contains('pfs')){p.classList.remove('pfs');fsUi();return}
 const rq=p.requestFullscreen||p.webkitRequestFullscreen,pf=()=>{p.classList.add('pfs');fsUi()};
 if(!rq)return pf();try{const r=rq.call(p);if(r&&r.catch)r.catch(pf)}catch(e){pf()}};
const fsUi=()=>{const p=$('.vp'),on=!!(document.fullscreenElement||document.webkitFullscreenElement||(p&&p.classList.contains('pfs')));if(p)p.classList.toggle('isfs',on);const b=$('#fsb');if(b){b.innerHTML=on?`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`:`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;b.title=b.ariaLabel=on?'Exit full screen':'Full screen'}};
['fullscreenchange','webkitfullscreenchange'].forEach(n=>document.addEventListener(n,fsUi));
let fsT=0;document.addEventListener('mousemove',()=>{const p=$('.vp');if(!p||!p.classList.contains('isfs'))return;p.classList.add('act');clearTimeout(fsT);fsT=setTimeout(()=>p.classList.remove('act'),3000)});
document.addEventListener('keydown',e=>{const p=$('.vp');if(e.key==='Escape'&&p&&p.classList.contains('pfs')){p.classList.remove('pfs');fsUi()}});
let tapT=0;document.addEventListener('click',e=>{const p=e.target.closest('.vp');if(!p||e.target.closest('[data-a]')||e.target.closest('.tkc'))return;clearTimeout(tapT);const on=p.classList.toggle('tap');if(on)tapT=setTimeout(()=>p.classList.remove('tap'),4000)});
A.vp=()=>{if(tvOn&&vids.length){vi=(vi-1+vids.length)%vids.length;chFail=0;pv()}};
A.vn=()=>{if(tvOn&&vids.length){vi=(vi+1)%vids.length;chFail=0;pv()}};
async function loadCh(){try{const c=new AbortController();setTimeout(()=>c.abort(),10000);const r=await fetch(CH_URL,{signal:c.signal,cache:'no-store'});if(!r.ok)throw 0;const d=await r.json();
 const l=d.filter(x=>x.sources&&x.sources.streams&&x.sources.streams.length).map(x=>({name:x.name,url:x.sources.streams[0]}));if(!l.length)return;
 if(JSON.stringify(l)===JSON.stringify(vids))return;const cur=vids[vi]&&vids[vi].name,same=vids[vi]&&l.find(x=>x.name===cur&&x.url===vids[vi].url);
 vids=l;try{localStorage.setItem('mtoq_ch',JSON.stringify(l))}catch(e){}
 if(same){vi=l.indexOf(same);if($('#chs')){chUi();$('#vcount').textContent=(vi+1)+' of '+l.length}}else{vi=Math.max(0,l.findIndex(x=>x.name===cur));if($('#vid')&&tvOn)pv()}}catch(e){}}
loadCh();setInterval(loadCh,6*3600*1000);

document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el&&A[el.dataset.a]){e.preventDefault();A[el.dataset.a](el)}});
document.addEventListener('submit',e=>{const f=e.target.closest('[data-f]');if(f&&F[f.dataset.f]){e.preventDefault();F[f.dataset.f](f)}});
document.addEventListener('change',e=>{const el=e.target.closest('[data-c]');if(el&&C[el.dataset.c])C[el.dataset.c](el)});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(ui.slip)A.mclose();else if(ui.menu){ui.menu=false;render()}});
window.addEventListener('hashchange',()=>{ui.menu=false;ui.msg='';load();render()});
window.addEventListener('storage',e=>{if(e.key!==KEY)return;load();const r=route();if((r==='display'||r==='queue')&&$('#dp'))upd();else if(r==='console'&&me)render()});
setInterval(updPill,2000);setInterval(()=>{document.querySelectorAll('[data-since]').forEach(e=>{e.textContent=sinceTxt(+e.dataset.since)})},1000);
load();fbInit();render();
