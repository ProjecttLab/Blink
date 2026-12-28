function showUpdates(){
  const u=ReaderUpdates;
  dialog('Updates',`<div class="versionRow">${icon('codes')} Blink Reader <b>v${u.current}</b></div>
  <p id="updateStatus" role="status">Check GitHub for a new copy of the standalone reader. No messages or account information are sent.</p>
  <button id="checkNow">Check for updates</button><button id="downloadNow" hidden>Download ZIP</button>
  <p class="hint">This updates the reader only. Your Windows Gmail notifier stays in place.</p>
  <a class="releaseLink" href="https://github.com/ProjecttLab/Blink/releases" rel="noopener noreferrer" target="_blank">View GitHub releases ↗</a>`);
  const status=$('updateStatus'),check=$('checkNow'),download=$('downloadNow');
  let available=null;
  const modal=$('dialog');
  const lifetime=new AbortController();
  modal.addEventListener('close',()=>lifetime.abort(),{once:true});
  async function run(action,onError){
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    lifetime.signal.addEventListener('abort',cancel);
    const timeout=setTimeout(cancel,20000);
    check.disabled=download.disabled=true;
    try{await action(controller.signal)}
    catch{if(!lifetime.signal.aborted)status.textContent=onError}
    finally{
      clearTimeout(timeout);
      lifetime.signal.removeEventListener('abort',cancel);
      check.disabled=download.disabled=false;
    }
  }
  check.onclick=()=>run(async signal=>{
    download.hidden=true;
    status.textContent='Checking GitHub…';
    available=await u.check(signal);
    const newer=u.compare(available.version,u.current);
    if(newer<0){status.textContent='This copy is newer than the published version.';return}
    status.textContent=newer?'Blink Reader '+available.version+' is available.':'You have the latest reader. You can download another copy below.';
    download.textContent='Download v'+available.version+' ZIP · '+Math.ceil(available.bytes/1024)+' KB';
    download.hidden=false;check.textContent='Check again';
  },'Couldn’t check for updates. Check your connection or use GitHub releases.');
  download.onclick=()=>run(async signal=>{
    status.textContent='Downloading and checking the ZIP…';
    const data=await u.download(available,signal);
    if(signal.aborted||!modal.open||!download.isConnected)return;
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob([data],{type:'application/zip'}));
    link.href=url;link.download=available.filename;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    status.textContent='ZIP verified. Open your downloads, extract the ZIP and open Blink-Reader.html.';
  },'Couldn’t download or verify the ZIP. No file was saved. Check again or use GitHub releases.');
}
$('updates').onclick=showUpdates;
