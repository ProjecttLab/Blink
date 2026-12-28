(() => {
'use strict';
const paths={
 download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
 folder:'M5 19h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-8L9 4H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2ZM12 10v6m-3-3h6',
 inbox:'M3 13 6 5h12l3 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm0 0h5l1.5 3h5l1.5-3h5',
 mail:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 2 9 6a2 2 0 0 0 2 0l9-6',
 opened:'m2 9 10-7 10 7v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Zm0 0 9 6a2 2 0 0 0 2 0l9-6',
 codes:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Zm-3 10 2 2 4-5',
 star:'m12 2 3.1 6.4 7 1-5.05 4.95 1.2 7-6.25-3.3-6.25 3.3 1.2-7L1.9 9.4l7-1z',
 search:'M17 10.4a6.9 6.9 0 1 1-13.8 0 6.9 6.9 0 0 1 13.8 0ZM15.4 15.4 21 21',
 left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',back:'M21 12H3m8-8-8 8 8 8',
 copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 4V3H5Q3 3 3 5v10h1',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 16v-5h-1m1-4v.2',
 focus:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
 minimize:'M8 3v5H3m18 0h-5V3M3 16h5v5m8 0v-5h5',
 desc:'M4 6h10M4 11h7m-7 5h4m10-12v16m-4-4 4 4 4-4',
 asc:'M4 18h10M4 13h7M4 8h4m10 12V4m-4 4 4-4 4 4',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
 moon:'M21 14A9.3 9.3 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
 all:'M3 7l9-4 9 4-9 4Zm0 5 9 4 9-4M3 17l9 4 9-4',
 menu:'M3 6h18M3 12h18M3 18h18', close:'M5 5l14 14M5 19 19 5',check:'m4 12 5 5L20 6',
 clip:'m20 11-8.4 8.4a6 6 0 0 1-8.4-8.5l8.5-8.4a4 4 0 0 1 5.6 5.6l-8.5 8.5a2 2 0 0 1-2.8-2.8l7.5-7.5',
 school:'m2 9 10-5 10 5-10 5Zm4 3v5q6 5 12 0v-5m4-3v7',
 cloud:'M6 18a4 4 0 1 1 0-8 6 6 0 1 1 11.8 0A4 4 0 1 1 18 18Z',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14'
};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const icon=k=>svg(`<path d="${paths[k]}"/>`);
const narrow=matchMedia('(max-width:755px)');
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);if(el.ariaLabel)el.title=el.ariaLabel});
const names={inbox:'Inbox',mail:'Unread',star:'Starred',codes:'Codes'};
const state={data:[],view:[],folder:'inbox',account:'',sort:-1,current:null,source:'demo',focus:false};
let serial=0,session=0,toastTimer;
const pref=(key,value)=>{try{if(value)return localStorage.setItem('blink.'+key,value);return localStorage.getItem('blink.'+key)}catch{return null}};
function samples(){
 const ts=(day,h,m)=>{const d=new Date();d.setDate(d.getDate()-day);d.setHours(h,m,0,0);return +d};
 const personal='alex@example.com',college='alex@campus.example';
 return [
 {sender:'Forma',address:'security@forma.example',account:personal,subject:'Your sign-in code',at:ts(0,10,42),art:'forma',
  body:'Hi Alex,\n\nUse the following code to finish signing in to your Forma account.\n\n847261\n\nThis code expires in 10 minutes. If you didn’t request it, you can safely ignore this email.\n\nThanks,\nThe Forma team'},
 {sender:'Placement Cell',address:'careers@campus.example',account:college,subject:'Internship drive registration',at:ts(0,9,28),unread:true,art:'school',
  body:'Hi Alex,\n\nRegistration is open for the winter internship drive. Submit your preferences before 5 PM on Friday.\n\nPlease have these documents ready.\n\n• An updated résumé\n• Your most recent marksheet\n• A valid college ID\n\nYou can review the role descriptions in the placement portal before choosing a track.\n\nPlacement Cell'},
 {sender:'Riya Mehta',address:'riya@campus.example',account:college,subject:'Re: Project review',at:ts(0,8,15),starred:true,unread:true,
 body:'Hey Alex,\n\nI’ve added the new screenshots to the presentation. Can we go through the demo together after class?\n\nRiya\n\nOn Monday, Alex wrote:\n> I’ll finish the prototype today. We can check the slides tomorrow.'},
 {sender:'Cloudlane',address:'updates@cloudlane.example',account:personal,subject:'Your weekly usage report',at:ts(1,18,12),art:'cloud',
 body:'Hi Alex,\n\nYou used 1.2 GB of your 5 GB storage this week. You still have 3.8 GB available.\n\nYour current plan covers this usage. No action is required.\n\nCloudlane'},
 {sender:'Dev Club',address:'team@devclub.example',account:college,subject:'Python workshop details',at:ts(1,15,30),unread:true,art:'book',starred:true,
 body:'Hi Alex,\n\nWe’ve saved you a seat at Saturday’s Python workshop. Bring your laptop and arrive 10 minutes early.\n\nVenue – Computer Lab 2\nTime – 10 AM to noon\n\nSee you there!\nDev Club'},
 {sender:'Kabir Shah',address:'kabir@example.com',account:personal,subject:'Weekend plans',at:ts(1,12,40),
 body:'Hey,\n\nAre you still free for badminton on Sunday? I can book the court for 8 AM.\n\nKabir'},
 {sender:'Forma',address:'team@forma.example',account:personal,subject:'Welcome to Forma',at:ts(2,14,8),art:'forma',
 body:'Hi Alex,\n\nYour workspace is ready. You can invite teammates from the members tab whenever you want.\n\nThe Forma team'}
 ];
}
function normalize(raw,demo=false){
 const str=k=>Mail.clean(raw[k]).trim();
 const msg={id:++serial,sender:str('sender')||'Unknown sender',address:str('address'),subject:str('subject')||'(No subject)',account:str('account')||'Local mail',to:str('to')||str('account'),at:Number.isFinite(raw.at)&&!isNaN(new Date(raw.at))?raw.at:0,body:str('body'),attachments:Array.isArray(raw.attachments)?raw.attachments.map(Mail.clean):[],starred:!!raw.starred,unread:!!raw.unread,art:demo?raw.art:null};
 msg.links=Array.isArray(raw.links)?raw.links.filter(link=>typeof link?.href==='string'&&/^https?:\/\//i.test(link.href)).slice(0,80):[];
 if(!msg.body&&raw.html)msg.body=Mail.htmlText(str('html'),msg.links);
 msg.code=Mail.codeOf(msg.subject,msg.body);
 msg.search=[msg.subject,msg.sender,msg.address,msg.to,msg.body,...msg.attachments].join(' ').toLowerCase();
 return msg;
}
function showToast(text){
 clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,2600);
}
function label(id,text,ico){
 const el=$(id);el.title=text;el.setAttribute('aria-label',text);if(ico)el.innerHTML=icon(ico);
}
function avatar(m){
 const colors=[['#fee1ea','#9d345a'],['#e3ddff','#6342cd'],['#d3f4ee','#067b66'],['#ffedcf','#97580a'],['#dceaff','#27569d']];
 let [bg,fg]=colors[Array.from(m.sender).reduce((x,c)=>x+c.codePointAt(0),0)%colors.length];
 let content=esc(m.sender.split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase());
 if(m.art==='forma'){
  bg='#674fe1';fg='#fff';content=svg('<g stroke="none" fill="currentColor"><path d="M3 12 10 2h6L9 12zM9 12h6l-7 10H2zM12 12l7-10h4l-7 10zM13 15h6l-5 7H8z"/></g>');
 }else if(m.art){[bg,fg]=({school:['#dbecff','#275fac'],cloud:['#d1f6ef','#087e6c'],book:['#ffebda','#b75b13']})[m.art];content=icon(m.art)}
 if(m.sender==='Riya Mehta'&&state.source==='demo'){bg='#ffe1ed';fg='#a63f68'}
 return `<span class="avatar" style="background:${bg};color:${fg}" aria-hidden="true">${content}</span>`;
}
const date=(m,opts)=>m.at?new Date(m.at).toLocaleDateString('en-GB',opts):'No date';
const time=m=>m.at?new Date(m.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'';
function day(m){
 const now=new Date(),key=new Date(m.at).toDateString();
 if(key===now.toDateString())return 'Today';now.setDate(now.getDate()-1);
 if(key===now.toDateString())return 'Yesterday';
 return date(m,{day:'numeric',month:'short',year:'numeric'});
}
function matches(m){
 return state.folder==='inbox'||state.folder==='mail'&&m.unread||state.folder==='star'&&m.starred||state.folder==='codes'&&m.code;
}
function nav(){
 const available=state.data.filter(m=>!state.account||m.account===state.account);
 $('folders').innerHTML=Object.entries(names).map(([key,name])=>{
  const count=key==='mail'?available.filter(m=>m.unread).length:0;
  const active=state.folder===key;
  return `<button data-folder="${key}" class="${active?'active':''}" aria-pressed="${active}">${icon(key)}${name}${count?`<span class="num">${count}</span>`:''}</button>`;
 }).join('');
 const accounts=['',...new Set(state.data.map(m=>m.account))];
 $('accounts').innerHTML=accounts.map((a,i)=>{
  const n=!i?'All accounts':state.source==='demo'?(a.includes('campus')?'College':'Personal'):a;
  return `<button data-account="${i}" class="${state.account===a?'active':''}" aria-pressed="${state.account===a}" title="${esc(a||n)}">${i?'<span class="dot"></span>':icon('all')}<span class="trunc">${esc(n)}</span></button>`;
 }).join('');
 $('accounts').onclick=e=>{const b=e.target.closest('button');if(b){state.account=accounts[b.dataset.account];resetView()}};
 $('source').querySelector('span').textContent={demo:'Sample inbox',files:'Local files',host:'Reader options'}[state.source];
}
function list(){
 const q=$('query').value.toLowerCase().trim(),prev=$('list').scrollTop;
 state.view=state.data.filter(m=>matches(m)&&(!state.account||m.account===state.account)&&(!q||m.search.includes(q))).sort((a,b)=>state.sort*(a.at-b.at));
 $('heading').textContent=names[state.folder];
 $('count').textContent=state.view.length;
 let last='';
 $('list').innerHTML=state.view.map(m=>{
  const d=day(m),tag=d===last?'':`<div class="label">${esc(d)}</div>`;last=d;
  let preview=m.body.slice(0,650).replace(/\s+/g,' ').trim()||'No readable text';
  if(m.code)preview=preview.replaceAll(m.code.raw,'••••••');
  const subject=m.code?m.subject.replaceAll(m.code.raw,'••••••'):m.subject;
  const active=m===state.current;
  return tag+`<button data-id="${m.id}" class="row ${active?'selected':''} ${m.unread?'unread':''}" aria-current="${active}" dir="ltr">${avatar(m)}
  <span class="rowText">
    <span class="rowTop"><span dir="auto" class="rowSender trunc">${esc(m.sender)}</span>
    ${m.attachments.length?`<span class="clip">${icon('clip')}</span>`:''}
    ${m.starred?`<span class="rowStar" aria-label="Starred">${icon('star')}</span>`:''}
    <span class="rowTime">${time(m)}</span>${m.unread?'<span class="unreadDot" aria-label="Unread"></span>':''}</span>
    <span class="rowSub trunc" dir="auto">${esc(subject)}</span><span class="preview" dir="auto">${esc(preview)}</span>
  </span></button>`;
 }).join('')||`<div class="blank">${icon(q?'search':state.folder)}<strong>${q?'No matching messages':'Nothing here yet'}</strong><button id="reset">${q?'Clear search':'Show inbox'}</button></div>`;
 $('list').scrollTop=prev;
 if($('reset'))$('reset').onclick=()=>{if(q)$('query').value='';else{state.account='';state.folder='inbox'}resetView()};
 nav();toolbar();
}
function toolbar(){
 const m=state.current,idx=state.view.indexOf(m);
 $('position').textContent=idx>=0?`${idx+1} of ${state.view.length}`:'';
 $('previous').disabled=idx<=0;$('next').disabled=idx>=state.view.length-1;
 for(const i of ['star','mark','copy','font','focus'])$(i).disabled=!m;
 $('copy').disabled=!m?.body;
 $('star').classList.toggle('gold',!!m?.starred);
 label('star',m?.starred?'Remove star':'Star message');
 label('mark',m?.unread?'Mark as read':'Mark as unread',m?.unread?'opened':'mail');
 label('focus',state.focus?'Show inbox':'Focus on message',state.focus?'minimize':'focus');
}

