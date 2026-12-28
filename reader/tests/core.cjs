// Offline tests. The view adapter records output strings, without opening a browser.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('Blink-Reader.html');
const script=html.split('<script>')[1].split('</script>')[0];
let total=0;
function test(name,condition){
 assert.ok(condition,name);total++;console.log('ok',total,name);
}
const el=()=>({value:'',innerHTML:'',hidden:false,classList:{toggle(){},remove(){},add(){},contains(){return false}},
 focus(){},contains(){return false},scrollIntoView(){},setAttribute(){},querySelector(){return el()},querySelectorAll(){return []}});
const nodes={};
for(const m of html.matchAll(/\bid="([^"]+)"/g)) nodes[m[1]]=el();
const document={getElementById:id=>nodes[id]||null,querySelectorAll:()=>[],addEventListener(){},documentElement:{dataset:{},style:{setProperty(){}}},
 createElement(tag){
  // Deterministic DOM fixture for the text walker. The browser suite tests raw HTML parsing.
  assert.equal(tag,'template');
  const txt=data=>({nodeType:3,data});
  const elem=(name,children=[],hidden=false)=>({localName:name,childNodes:children,hasAttribute:key=>hidden&&key==='hidden'});
  return {content:elem('#document-fragment',[elem('p',[txt('Visible & readable')]),elem('style',[txt('not text')]),elem('script',[txt('bad')]),elem('img'),elem('div',[txt('hidden')],true),elem('p',[txt('Second line')])])};
 }};
let copied='';
const env=new Function('document','window','navigator','matchMedia','setTimeout','localStorage',script.replace('window.BlinkReader=','window.runDemo=demo;window.access={state,select,nav,resetView,read,messageHTML,normalize,openFiles,copy,Mail};window.BlinkReader=')+'\nreturn window;')(
document,{}, {clipboard:{writeText:async s=>{copied=s}}},()=>({matches:false,addEventListener(){}}),()=>{}, {getItem(){return null},setItem(){}});
const {state,Mail,openFiles,copy}=env.access;
const parse=s=>Mail.read(Buffer.from(s.replace(/\n/g,'\r\n')));
const eml=`From: =?UTF-8?Q?Riya_Mehta?= <riya@campus.example>
To: Alex <a@example.com>
Subject: =?UTF-8?B?Q2Fmw6kg4pyT?=
Date: Tue, 22 Dec 2026 10:00:00 +0530
Content-Type: multipart/mixed;
 boundary="mix"

--mix
Content-Type: multipart/alternative; boundary=alt

--alt
Content-Type: text/plain; charset=UTF-8
Content-Transfer-Encoding: quoted-printable

Hello =E2=9C=93 =
there
--alt
Content-Type: text/html; charset=UTF-8

<p>Visible &amp; readable</p>
--alt--
--mix
Content-Type: application/pdf
Content-Disposition: attachment; filename="report.pdf"
Content-Transfer-Encoding: base64

U29tZSByYW5kb20gYmluYXJ5
--mix--`;
const msg=parse(eml);
test('Encoded sender and subject',msg.sender==='Riya Mehta'&&msg.subject==='Café ✓');
test('Recipient and address',msg.account==='a@example.com'&&msg.address==='riya@campus.example');
test('Mail date with timezone',msg.at===Date.UTC(2026,11,22,4,30));
test('Quoted printable soft wrap and one alternative',msg.body==='Hello ✓ there');
test('Attachment separated',msg.attachments[0]==='report.pdf');
test('Base64 UTF-8',parse('Subject: Hi\nContent-Transfer-Encoding: base64\n\n'+Buffer.from('नमस्ते नागपुर').toString('base64')).body==='नमस्ते नागपुर');
test('UTF-8 header',parse('From: मोबाइल\nSubject: नमस्ते\n\nHi').subject==='नमस्ते');
test('Western encoding',parse('Subject: Hi\nContent-Type: text/plain; charset=iso-8859-1\nContent-Transfer-Encoding: quoted-printable\n\nCaf=E9').body==='Café');
test('HTML-to-text walker ignores styles, scripts and hidden content',Mail.htmlText('<p>fixture</p>')==='Visible & readable\n\nSecond line');
test('Malformed base64',parse('Subject: Hi\nContent-Transfer-Encoding: base64\n\n!!').body==='');
assert.throws(()=>parse('no headers'));test('Invalid mail rejected',true);
for(const [s,b,c] of [
 ['OTP:049833','Welcome','049833'],
 ['Login OTP','Your OTP is 005901.','005901'],
 ['Verify','Your login code is 345 678.','345678'],
 ['Verification code','Code\n\n602939','602939'],
 ['Sign-in code','249852 is your sign-in code','249852'],
 ['Order receipt','Order 253248 shipped.',undefined],
 ['OTP notice','Your OTP expired. Order 220016 is pending.',undefined],
 ['Invoice','Amount ₹4500',undefined],
 ['Security code','Your phone +919123452012',undefined],
 ['Sign in','Your OTP is 0123456790',undefined],
 ['Verify your account','Your code is 0456.','0456']
])test(s+' / '+b,Mail.codeOf(s,b)?.value===c);
test('Subject masks when OTP appears in inbox',(()=>{env.BlinkReader.load([{subject:'OTP:049833',body:'Use the code in the subject.'}]);const ok=!nodes.list.innerHTML.includes('049833')&&nodes.letter.innerHTML.includes('049833');return ok})());
env.runDemo();
test('Sample first message',state.view.length===7&&nodes.letter.innerHTML.includes('847261'));
test('OTP hidden in list',!nodes.list.innerHTML.includes('847261'));
nodes.next.onclick();test('Next',state.current.sender==='Placement Cell');
nodes.previous.onclick();test('Previous',state.current.sender==='Forma');
nodes.query.value='slides';nodes.query.oninput();
test('Body search and quoting',state.view.length===1&&nodes.letter.innerHTML.includes('id="earlier" hidden'));
nodes.query.value='unmatchable search';nodes.query.oninput();
test('No results state',!state.view.length&&nodes.mark.disabled);
nodes.query.value='';nodes.query.oninput();
nodes.star.onclick();state.folder='star';env.access.resetView();
test('Star filtering',state.view.length===3);
nodes.star.onclick();test('Unstar from starred',state.view.length===2);
state.folder='mail';env.access.resetView();test('Unread view',state.view.length===2);
state.folder='codes';env.access.resetView();test('Verification codes view',state.view.length===1);
state.folder='inbox';state.account='alex@campus.example';env.access.resetView();test('Account filtering',state.view.length===3);
nodes.sort.onclick();test('Oldest first',state.current.sender==='Dev Club');
const b='word'.repeat(500)+' End of message';
env.BlinkReader.load([{sender:'<script>sender',account:'"<input>',subject:'<style>subject',body:b+' <img src=x>'}]);
test('Escaped inputs',!nodes.letter.innerHTML.includes('<script>')&&!nodes.letter.innerHTML.includes('<img')&&!nodes.accounts.innerHTML.includes('<input>'));
test('Long body preserved',nodes.letter.innerHTML.includes(b));
env.BlinkReader.load([{body:'For details, see my links',links:[{href:'https://example.com/test',label:'Example'},{href:'javascript:alert(1)'}]}]);
test('Links shown as copyable text only',nodes.letter.innerHTML.includes('https://example.com/test')&&!nodes.letter.innerHTML.includes('javascript:')&&!nodes.letter.innerHTML.includes('<a '));
env.BlinkReader.clear();test('Clear view',!nodes.letter.innerHTML.includes(b)&&state.data.length===0);
(async()=>{
 const file=new File([eml],'hello.eml',{type:'message/rfc822'});
 await openFiles([file,file]);
 test('EML import with duplicate suppression',state.data.length===1&&state.source==='files'&&nodes.letter.innerHTML.includes('report.pdf'));
 await copy(state.current.body,'Done');test('Clipboard receives readable text',copied==='Hello ✓ there');
 const ico=fs.readFileSync(path.join(__dirname,'../icons/Blink.ico'));
 const sizes=[];let offset=6+ico.readUInt16LE(4)*16;
 for(let k=0;k<ico.readUInt16LE(4);k++){
  const i=6+k*16,n=ico[i]||256,sz=ico.readUInt32LE(i+8);
  assert.equal(ico.readUInt32LE(i+12),offset);
  assert.equal(ico.readUInt32BE(offset+16),n);assert.equal(ico.readUInt32BE(offset+20),n);
  assert.deepEqual(ico.subarray(offset,offset+sz),fs.readFileSync(path.join(__dirname,'../icons/Blink-'+n+'.png')));
  sizes.push(n);offset+=sz;
 }
 test('Windows icon frame sizes and data',offset===ico.length&&sizes.length===17&&sizes[0]===16&&sizes.at(-1)===256);
 test('Self-contained build',!html.includes('@@')&&!/<script[^>]* src=|<link[^>]*href="https?:|<img[^>]*src="https?:/i.test(html));
 console.log(total+' passed');
})().catch(e=>{console.error(e);process.exitCode=1});
