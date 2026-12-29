const fs=require('node:fs'),p=require('node:path');
const read=(f,encoding='utf8')=>fs.readFileSync(p.join(__dirname,'..',f),encoding);
const load=n=>read('reader/src/'+n);
function swap(src,before,after){
 if(!src.includes(before))throw Error('Expected reader fragment missing: '+before);
 return src.replace(before,()=>after);
}
let page=load('index.html').replace(/connect-src [^"]+/,"connect-src 'none'").replace('Blink · Mail reader','Blink Desktop');
page=swap(page,'<button class="primary" id="open">','<button id="manage" class="primary"><i data-icon="mail"></i>Accounts</button><button id="open" hidden>');
page=swap(page,'<div id="sideFooter">','<div id="sideFooter"><button id="alerts"><i data-icon="inbox"></i><span id="alertsTitle">Notifications</span></button><button id="sync"><i data-icon="refresh"></i><span id="syncStatus">Refresh inbox</span></button>');
let app=swap(load('app.js'),'const paths={',"const paths={refresh:'M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6m6 5a9 9 0 0 1-16 4l-2-3m0 6v-6h6',");
app=swap(app,"host:'Reader options'","host:'Open saved emails'");
let actions=swap(load('actions.js'),"$('source').onclick=options;","$('source').onclick=()=>state.source==='host'?$('files').click():returnToInbox();");
actions=swap(actions,'demo();\n})();',read('desktop/view.js')+'\n})();');
const map={LOGO:read('reader/icons/Blink.svg','base64'),FAV:read('reader/icons/Blink-32.png','base64'),
 REG:read('reader/type/DMSans_400Regular.ttf','base64'),BOLD:read('reader/type/DMSans_700Bold.ttf','base64'),
 LICENSE:read('reader/type/OFL.txt').replaceAll('--','—'),STYLE:load('layout.css')+'\n'+read('desktop/view.css'),
 MAIL:load('mail.js'),APP:app+'\n'+actions};
new Function(map.MAIL+'\n'+map.APP);
let html=page.replace(/@@([A-Z]+)@@/g,(_,k)=>map[k]);
if(html.includes('@@')||html.includes('ReaderUpdates')||html.includes('raw.githubusercontent'))throw Error('Unexpected reader feed');
fs.writeFileSync(p.join(__dirname,'ui.html'),html);
