const host=window.chrome.webview;
const send=s=>host.postMessage(s);
let devices=[],waiting=false,activePane='',mailbox=[],status={version:'',text:'',busy:false};
function welcome(){
 if(state.source!=='host'||state.data.length)return;
 const empty=!devices.length;
 const title=empty?'Bring your inbox to Blink':waiting?'Checking Gmail…':'No recent messages';
 const body=empty?'Connect a Gmail account to read recent messages and get desktop alerts.':waiting?'The first sync can take a moment.':devices.map(d=>d.status).join(' · ');
 $('list').innerHTML=`<div class="blank">${icon('mail')}<strong>${empty?'No accounts yet':'Inbox'}</strong><button id="setupList">${empty?'Connect Gmail':'Manage accounts'}</button><button id="tryDemo">Explore sample mail</button></div>`;
 $('letter').innerHTML=`<div class="welcome"><div class="mark">${icon('mail')}</div><h2>${title}</h2><p>${esc(body)}</p><button class="primary" id="setupMain">${empty?'Connect Gmail':'Manage accounts'}</button><button class="more" id="local">Open an .eml file</button></div>`;
 $('setupList').onclick=$('setupMain').onclick=()=>empty?send('connect'):manage();
 $('local').onclick=()=>$('files').click();
 $('tryDemo').onclick=()=>{demo();$('source').querySelector('span').textContent='Return to inbox'};
}
function returnToInbox(){session++;replace(mailbox,'host');welcome()}
function receive(rows){
 const prior=new Map(mailbox.map(x=>[x.key,x]));
 mailbox=rows.map(raw=>{
  const old=prior.get(raw.key);
  if(old)return old;
  return {...normalize(raw),key:raw.key};
 });
 if(state.source!=='host')return;
 const cur=state.current,scroll=$('page').scrollTop;
 state.data=mailbox;
 if(state.account&&!mailbox.some(m=>m.account===state.account))state.account='';
 if(cur&&mailbox.includes(cur)){list();$('page').scrollTop=scroll}
 else {state.current=null;list();if(state.view.length&&!narrow.matches&&state.folder!=='mail')select(state.view[0],false);else{showList();read()}}
 welcome();
}
function manage(){
 activePane='accounts';
 dialog('Gmail accounts','<div id="accountList"></div><p class="hint">Blink checks the latest 25 messages per account every minute. Stars and read status in the reader stay local to this session.</p><button id="addGmail">Connect Gmail</button><button id="goGmail">Open Gmail in browser</button><button id="quitBlink">Exit Blink Desktop</button>');
 $('addGmail').onclick=()=>send('connect');
 $('goGmail').onclick=()=>send('gmail');
 $('quitBlink').onclick=()=>send('exit');
 refreshAccounts();
}
function refreshAccounts(){
 if(!$('accountList'))return;
 $('accountList').innerHTML=devices.map((d,i)=>`<div class="accountEntry"><strong>${esc(d.address)}</strong><div>${esc(d.status)}</div><button data-disconnect="${i}" ${waiting?'disabled':''}>Disconnect</button></div>`).join('')||'<p>Use a dedicated Google app password in the Windows sign-in window. It is saved only for this Windows user.</p>';
 $('accountList').querySelectorAll('button').forEach(el=>el.onclick=()=>send('remove:'+devices[Number(el.dataset.disconnect)].address));
 $('addGmail').disabled=waiting;
 $('addGmail').textContent=waiting?'Connecting to Gmail…':'Connect Gmail';
}
function renderUpdates(){
 if(!$('checkNow'))return;
 $('version').textContent='Blink Desktop '+status.version;
 $('updateStatus').textContent=status.text;
 $('checkNow').disabled=!!status.busy;
 $('downloadNow').hidden=!status.available||status.downloaded;
 $('downloadNow').textContent='Download v'+status.available+' installer';
 $('downloadNow').disabled=!!status.busy;
 $('installNow').hidden=!status.downloaded;
 $('installNow').disabled=!!status.busy;
}
function updates(){
 if($('dialog').open)$('dialog').close();
 activePane='updates';
 dialog('Updates',`<div class="versionRow">${icon('download')}<strong id="version"></strong></div><p role="status" id="updateStatus"></p><button id="checkNow">Check for updates</button><button id="downloadNow" hidden></button><button id="installNow" hidden>Install and close Blink</button><p class="hint">Blink checks GitHub on request. Downloads are checked before setup starts. Your saved accounts stay in place when updating this version.</p><button id="releases">View releases on GitHub</button>`);
 for(const action of ['check','download','install'])$(action+'Now').onclick=()=>send('update:'+action);
 $('releases').onclick=()=>send('releases');
 renderUpdates();send('update:status');
}
$('updates').onclick=updates;
$('manage').onclick=manage;
$('sync').onclick=()=>{if(state.source!=='host')returnToInbox();if(devices.length)send('sync');else manage()};
$('dialog').addEventListener('close',()=>{if(!$('dialog').open)activePane=''});
let alertCount=0,soundOn=true;
function refreshAlerts(){
 $('alertsTitle').textContent=alertCount?`Notifications · ${alertCount}`:'Notifications';
 if(activePane!=='alerts'||!$('pending'))return;
 $('pending').hidden=!alertCount;
 $('pending').textContent=`Review ${alertCount} email${alertCount===1?'':'s'}`;
 $('previewAlerts').disabled=!!alertCount;
 $('sound').textContent=soundOn?'Sound on · Mute':'Sound off · Unmute';
}
$('alerts').onclick=()=>{
 activePane='alerts';
 dialog('Notifications',`<p>New mail lights up the Blink icon above your taskbar. Click it for a short summary and priority estimate.</p>
 <p><b>Low</b> · 1 ring<br><b>Medium</b> · 2 rings<br><b>High</b> · 3 rings</p>
 <button id="pending" hidden></button><button id="sound"></button><button id="previewAlerts">Start / stop 5 sample alerts</button>
 <p class="hint">Skip dismisses an alert only. Next keeps it in the queue. The samples use fictional messages and are available when your queue is empty.</p>`);
 $('sound').onclick=()=>send('toggleSound');
 $('pending').onclick=()=>{$('dialog').close();send('alerts')};
 $('previewAlerts').onclick=()=>{$('dialog').close();send('sampleAlerts')};
 refreshAlerts();
};
function openAlert(data){
 if($('dialog').open)$('dialog').close();
 const target=mailbox.find(m=>m.key===data.letter.key)??{...normalize(data.letter),key:data.letter.key};
 if(data.sample){
    replace([target],'files');
    $('source').querySelector('span').textContent='Return to inbox';
 }else{
    replace(mailbox.includes(target)?mailbox:[target,...mailbox],'host');
 }
 select(target);$('page').focus({preventScroll:true});
}

host.addEventListener('message',({data})=>{
 switch(data.type){
  case 'alertStatus':alertCount=data.count;soundOn=data.sound;refreshAlerts();break;
  case 'openLetter':openAlert(data);break;
  case 'sync':
   devices=data.accounts;waiting=data.busy;
   if(data.messages)receive(data.messages);
   else if(!mailbox.length)welcome();
   $('syncStatus').textContent=waiting?'Syncing…':'Refresh inbox';$('sync').disabled=waiting;
   $('manage').disabled=waiting&&devices.length===0;
   if(activePane==='accounts')refreshAccounts();
   break;
  case 'connected':
   if(activePane==='accounts')$('dialog').close();
   returnToInbox();showToast('Gmail connected');break;
  case 'notice':
   if($('dialog').open)$('dialog').close();
   showToast(data.text);break;
  case 'update':status=data;renderUpdates();break;
  case 'openUpdates':updates();break;
 }
});
$('source').onclick=()=>state.source==='host'?$('files').click():returnToInbox();
$('source').addEventListener('pointerenter',()=>{if(state.source!=='host')$('source').querySelector('span').textContent='Return to inbox'});
$('query').addEventListener('input',()=>{if(!$('query').value)welcome()});
returnToInbox();send('ready');
