const fs=require('node:fs'),p=require('node:path');
const read=(f,encoding='utf8')=>fs.readFileSync(p.join(__dirname,f),encoding);
const version=read('VERSION').trim();
if(!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Invalid reader version');
const updateCore=read('src/updates.js').replace('@@VERSION@@',version);
const map={LOGO:read('icons/Blink.svg','base64'),FAV:read('icons/Blink-32.png','base64'),
 REG:read('type/DMSans_400Regular.ttf','base64'),BOLD:read('type/DMSans_700Bold.ttf','base64'),
 LICENSE:read('type/OFL.txt').replaceAll('--','—'),STYLE:read('src/layout.css'),MAIL:read('src/mail.js'),
 APP:[updateCore,read('src/app.js'),read('src/update-view.js'),read('src/actions.js')].join('\n')};
new Function(map.MAIL+'\n'+map.APP);
const html=read('src/index.html').replace(/@@([A-Z]+)@@/g,(_,k)=>map[k]);
fs.writeFileSync(p.join(__dirname,'Blink-Reader.html'),html);

