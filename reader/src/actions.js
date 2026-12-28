function messageHTML(m){
 const c=m.code;
 const codeCard=c?`<div class="codeCard"><div><span class="codeLabel">${icon('codes')}Verification code</span><span dir="ltr" class="codeValue">${esc(c.value)}</span></div><button class="codeCopy" id="copyCode">${icon('copy')}Copy code</button></div>`:'';
 let placed=false;
 const chunks=m.body.split(/\n{2,}/);
 let hidden=false;
 const text=chunks.map((p,i)=>{
  if(!placed&&c?.key==='body'&&p.trim()===c.raw){placed=true;return codeCard}
  let more='';
  if(!hidden&&i>0&&/^(?:> |On .{1,400} wrote:\s*(\n|$)|-----Original Message-----)/i.test(p.trim())){
   hidden=true;more='<button class="more" id="quoted" aria-expanded="false" aria-controls="earlier">Show earlier messages</button><div id="earlier" hidden>';
  }
  return more+`<p dir="auto">${esc(p)}</p>`;
 }).join('')+(hidden?'</div>':'');
 return (placed?'':codeCard)+(m.body?text:'<p>This message has no readable text. Check the original email for images, files or encrypted content.</p>');
}
function read(){
 const m=state.current;
 $('page').scrollTop=0;toolbar();
 if(!m){
   $('letter').innerHTML=`<div class="blank">${icon('mail')}<strong>${state.view.length?'Select a message':'No message selected'}</strong></div>`;
   return;
 }
 const sent=date(m,{day:'numeric',month:'short',year:'numeric'});
 const recipient=state.source==='demo'?('me · '+(m.account.includes('campus')?'College':'Personal')):(m.to||'Recipient unavailable');
 $('letter').innerHTML=`<h2 dir="auto">${esc(m.subject)}</h2>
 <div class="byline">${avatar(m)}<div class="meta"><strong dir="auto">${esc(m.sender)}</strong>
 <button class="to" id="detailsBtn" aria-controls="details" aria-expanded="false" title="Sender and recipient details"><span class="trunc" dir="auto">to ${esc(recipient)}</span>${icon('down')}</button></div>
 <div class="when" title="${esc(sent)}">${esc(day(m))}<span>${time(m)}</span></div></div>
 <div id="details" class="details" hidden><div><strong>From</strong> ${esc(m.address||m.sender)}</div><div><strong>To</strong> ${esc(m.to||'Unavailable')}</div><div><strong>Date</strong> ${esc(sent)} ${time(m)}</div></div>
 <div class="message">${messageHTML(m)}</div>
 ${m.links.length?`<details class="mailLinks"><summary>Links in this message (${m.links.length})</summary>${m.links.map((link,i)=>`<div><strong>${esc(link.label||'Link '+(i+1))}</strong><span dir="ltr">${esc(link.href)}</span><button class="more" data-link="${i}">${icon('copy')}Copy link</button></div>`).join('')}</details>`:''}
 ${m.attachments.length?`<div class="fileNote">Open the original email to access attachments.${m.attachments.map(a=>`<span>${icon('clip')}${esc(a)}</span>`).join('')}</div>`:''}`;
 $('detailsBtn').onclick=()=>{$('details').hidden=!$('details').hidden;$('detailsBtn').setAttribute('aria-expanded',!$('details').hidden)};
 $('letter').querySelectorAll('[data-link]').forEach(el=>el.onclick=()=>copy(m.links[Number(el.dataset.link)].href,'Link copied'));
 if($('quoted'))$('quoted').onclick=()=>{
   $('earlier').hidden=!$('earlier').hidden;
   $('quoted').textContent=$('earlier').hidden?'Show earlier messages':'Hide earlier messages';
   $('quoted').setAttribute('aria-expanded',!$('earlier').hidden);
 };
 if($('copyCode'))$('copyCode').onclick=async e=>{
   const b=e.currentTarget;
   if(await copy(m.code.value,'Code copied')){
    b.innerHTML=icon('check')+'Copied';
    setTimeout(()=>b.innerHTML=icon('copy')+'Copy code',1600);
   }
 };
}
async function copy(text,notice){
 try{await navigator.clipboard.writeText(text)}
 catch{
  const el=document.createElement('textarea');el.value=text;el.style.cssText='position:fixed;left:-3000px';document.body.append(el);
  const prev=document.activeElement;el.select();let ok=false;
  try{ok=document.execCommand('copy')}catch{}
  el.remove();prev?.focus({preventScroll:true});
  if(!ok){showToast('Select the text and press Ctrl+C to copy.');return false}
 }
 showToast(notice);return true;
}
function setFocus(f){
 state.focus=!!(f&&!narrow.matches&&state.current);$('shell').classList.toggle('focus',state.focus);toolbar();
}
function side(open){
 $('shell').classList.toggle('nav',open);
 $('mailbox').inert=$('reader').inert=open;
 if(open)$('closeNav').focus();else if($('side').contains(document.activeElement)&&getComputedStyle($('menu')).display!=='none')$('menu').focus();
}
function showList(){$('shell').classList.remove('open');setFocus(false);side(false)}
function select(m,byUser=true){
 state.current=m;
 if(m&&byUser){
  if(state.folder!=='mail')m.unread=false;
  $('shell').classList.add('open');
 }
 if(!m)showList();
 list();read();
 if(m&&byUser){
  $('list').querySelector('.selected')?.scrollIntoView({block:'nearest'});
  if(narrow.matches)$('back').focus({preventScroll:true});
 }
}
function resetView(){
 showList();state.current=null;list();$('list').scrollTop=0;
 if(state.view.length&&!narrow.matches&&state.folder!=='mail')select(state.view[0],false);else read();
}
function replace(rows,source){
 state.source=source;state.data=rows;state.account='';state.folder='inbox';state.sort=-1;
 label('sort','Newest first. Change sort order','desc');
 $('query').value='';resetView();
}
function demo(){session++;replace(samples().map(v=>normalize(v,true)),'demo')}
function navigate(delta){
 const i=state.view.indexOf(state.current);const next=state.view[i+delta];
 if(next)select(next);
}
function toggle(key){
 const m=state.current;if(!m)return;
 const idx=state.view.indexOf(m);
 m[key]=!m[key];
 if(!matches(m)){
   list();select(state.view[Math.min(idx,state.view.length-1)]||null,false);
 }else list();
 showToast(key==='starred'?(m.starred?'Starred':'Star removed'):(m.unread?'Marked unread':'Marked as read'));
}
function theme(key){
 const value=key==='dark'?'dark':'light';
 document.documentElement.dataset.scheme=value;
 for(const id of ['light','dark'])$(id).setAttribute('aria-pressed',value===id);
}
const fonts={small:'15px',standard:'16.5px',large:'19px',largest:'22px'};
let size='standard';
function font(v){
 size=Object.hasOwn(fonts,v)?v:'standard';
 document.documentElement.style.setProperty('--size',fonts[size]);
}
function dialog(title,html){
 $('dialogTitle').textContent=title;$('dialogBody').innerHTML=html;
 $('dialog').showModal();
}
function options(){
 const demoOn=state.source==='demo',host=state.source==='host';
 dialog(demoOn?'Sample inbox':host?'Reader options':'Local files',`<p>${demoOn?'These are fictional messages. Opening .eml files replaces this sample inbox.':host?'You’re viewing messages supplied by the desktop app.':'These emails stay in this window. You can open more files or drop them here.'}</p>
 <p>Stars and read status apply only to this reader. Closing or reloading clears the messages. Only theme and text size are remembered.</p>
 <p class="hint">Ctrl+K searches. Ctrl+O opens email files. J and K move between messages. F toggles focus mode on wide screens. Esc returns to the list.</p>
 <button id="pick">Open .eml files</button>${!demoOn?'<button id="clear">Clear messages and show samples</button>':''}`);
 $('pick').onclick=()=>{$('dialog').close();$('files').click()};
 if($('clear'))$('clear').onclick=()=>{$('dialog').close();demo()};
}
async function openFiles(files){
 if(!files.length)return;
 const token=++session,added=[];let skipped=0,total=0;
 for(const file of files){
  if(!/\.eml$/i.test(file.name)||file.size>16*1024*1024||total+file.size>48*1024*1024||added.length>=100){skipped++;continue}
  total+=file.size;
  try{
   const raw=Mail.read(await file.arrayBuffer());
   if(token!==session)return;
   const key=[file.name,file.lastModified,file.size,raw.address,raw.subject,raw.at].join('::');
   if(added.some(x=>x.key===key)||state.data.some(x=>x.key===key)){skipped++;continue}
   added.push({...normalize({...raw,unread:true}),key});
  }catch{skipped++}
 }
 if(token!==session)return;
 if(added.length){
  replace(state.source==='files'?[...state.data,...added]:added,'files');
  if(added.length===1)select(added[0]);
 }
 showToast((added.length?`Opened ${added.length} email${added.length===1?'':'s'}`:'No new mail opened')+(skipped?` · ${skipped} duplicate, invalid or over the file limit`:''));
}
$('open').onclick=()=>$('files').click();
$('files').onchange=e=>{openFiles([...e.target.files]);e.target.value=''};
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('drop').hidden=false}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
document.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;if(!$('dialog').open)openFiles([...e.dataTransfer.files])});
$('close').onclick=()=>$('dialog').close();
$('source').onclick=options;
$('font').onclick=()=>{
 dialog('Message text size',Object.keys(fonts).map((v,i)=>`<button data-size="${v}" style="font-size:${fonts[v]}" aria-pressed="${size===v}">${['Small','Standard','Large','Extra large'][i]}</button>`).join(''));
 $('dialogBody').querySelectorAll('button').forEach(b=>b.onclick=()=>{font(b.dataset.size);pref('size',size);$('dialog').close()});
};
$('menu').onclick=()=>side(true);
$('closeNav').onclick=$('scrim').onclick=()=>side(false);
$('back').onclick=showList;
$('focus').onclick=()=>setFocus(!state.focus);
$('folders').onclick=e=>{const el=e.target.closest('button');if(el){state.folder=el.dataset.folder;$('query').value='';resetView()}};
$('list').onclick=e=>{const el=e.target.closest('.row');if(el){const m=state.view.find(v=>v.id===Number(el.dataset.id));if(m)select(m)}};
$('sort').onclick=()=>{
 state.sort*=-1;label('sort',state.sort===1?'Oldest first. Change sort order':'Newest first. Change sort order',state.sort===1?'asc':'desc');resetView();
};
$('query').oninput=resetView;
$('previous').onclick=()=>navigate(-1);$('next').onclick=()=>navigate(1);
$('mark').onclick=()=>toggle('unread');$('star').onclick=()=>toggle('starred');
$('copy').onclick=()=>copy(state.current.body,'Message copied');
$('themes').onclick=e=>{const el=e.target.closest('button');if(el){theme(el.id);pref('theme',el.id)}};
document.addEventListener('keydown',e=>{
 if($('dialog').open||e.altKey)return;
 const k=e.key.toLowerCase(),control=e.ctrlKey||e.metaKey;
 if(control&&k==='o'){e.preventDefault();$('files').click();return}
 if(control&&k==='k'){e.preventDefault();showList();$('query').focus();$('query').select();return}
 if(control)return;
 if(e.key==='Escape'){
   if($('shell').classList.contains('nav'))side(false);
   else if(e.target===$('query')){$('query').value='';resetView();$('query').blur()}
   else showList();return;
 }
 if($('shell').classList.contains('nav'))return;
 if(e.target===$('query')){if(e.key==='Enter'&&state.view.length){$('query').blur();select(state.view[0])}return}
 if(k==='j'||k==='k'||(e.target.closest('#list')&&['arrowup','arrowdown'].includes(k))){
   e.preventDefault();navigate(k==='j'||k==='arrowdown'?1:-1);
 }
 if(k==='f')setFocus(!state.focus);
});
narrow.addEventListener('change',()=>{setFocus(false);side(false)});
matchMedia('(max-width:1080px)').addEventListener('change',()=>side(false));
theme(pref('theme')||'light');font(pref('size')||'standard');
window.BlinkReader=Object.freeze({
 load(messages){
  if(!Array.isArray(messages))throw new TypeError('Expected an array of mail objects');
  const rows=messages.map(m=>normalize(m));session++;replace(rows,'host');
 },
 openEml(bytes){const m=normalize(Mail.read(bytes));session++;replace([m],'host');select(m)},
 clear(){session++;replace([],'host')}
});
demo();
})();
