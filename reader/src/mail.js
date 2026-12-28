// Offline MIME to text. Attachments and remote resources never become active markup.
const Mail = (() => {
  const clean=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\r\n?/g,'\n');
  function binary(b){
    let str='';for(let i=0;i<b.length;i+=16384) str+=String.fromCharCode(...b.subarray(i,i+16384));
    return str;
  }
  const bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
  function decode(s,cs){
    try{return new TextDecoder(cs||'utf-8').decode(bytes(s))}
    catch{return new TextDecoder().decode(bytes(s))}
  }
  const unquote=s=>s.replace(/=[ \t]*\r?\n/g,'').replace(/=([0-9A-F]{2})/ig,(_,v)=>String.fromCharCode(parseInt(v,16)));
  function header(raw=''){
    const str=decode(raw.replace(/(\?=)\s+(?==\?)/g,'$1'));
    return clean(str.replace(/=\?([^?\s]+)\?([bq])\?([^?]*)\?=/gi,(m,cs,e,s)=>{
      try{return decode(e.toLowerCase()==='b'?atob(s):unquote(s.replaceAll('_',' ')),cs)}catch{return m}
    })).trim();
  }
  function split(raw){
    const cut=/\r?\n\r?\n/.exec(raw);
    if(!cut)return [{},raw];
    const hdr=Object.create(null);
    for(const line of raw.slice(0,cut.index).replace(/\r?\n[ \t]+/g,' ').split(/\r?\n/)){
      const i=line.indexOf(':');if(i>0)hdr[line.slice(0,i).toLowerCase()]??=line.slice(i+1).trim();
    }
    return [hdr,raw.slice(cut.index+cut[0].length)];
  }
  function param(s,k){
    const m=new RegExp('(?:^|;)\\s*'+k+'(\\*?)\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))','i').exec(s);
    if(!m)return '';
    const value=m[2]||m[3]||'';
    if(m[1]){try{return clean(decodeURIComponent(value.replace(/^[^']*'[^']*'/,'')))}catch{}}
    return header(value);
  }
  function htmlText(html,links=[]){
    const t=document.createElement('template'); t.innerHTML=html;
    const out=[];
    function walk(node,pre,depth){
      if(depth>80)return;
      if(node.nodeType===3){out.push(pre?node.data:node.data.replace(/\s+/g,' '));return}
      const tag=node.localName;
      if(/^(script|style|head|link|title|noscript|object|svg|iframe|form|template|audio|video|canvas|picture|img|meta|button|input|select|math|embed)$/.test(tag) ||
          node.hasAttribute?.('hidden')||node.getAttribute?.('aria-hidden')==='true'||
          /display\s*:\s*none|visibility\s*:\s*hidden|mso-hide\s*:\s*all/i.test(node.getAttribute?.('style')||''))return;
      if(tag==='br'){out.push('\n');return}
      if(tag==='a'&&links.length<80){
        const href=(node.getAttribute('href')||'').trim();
        if(/^https?:\/\//i.test(href)&&href.length<=4096){
          try{
            const url=new URL(href);
            if(!url.username&&!url.password&&!links.some(link=>link.href===url.href)){
              links.push({href:url.href,label:clean(node.textContent).trim().replace(/\s+/g,' ').slice(0,90)});
            }
          }catch{}
        }
      }
      const block=/^(p|div|address|h[1-6]|article|section|header|footer|blockquote|tr|ul|ol|li|pre|hr)$/.test(tag);
      if(block)out.push('\n');
      if(tag==='li')out.push('• ');
      for(const child of node.childNodes)walk(child,pre||tag==='pre',depth+1);
      if(tag==='td'||tag==='th')out.push('  ');
      if(block)out.push(tag==='p'?'\n\n':'\n');
    }
    walk(t.content,false,0);
    return clean(out.join('')).replace(/\u00a0/g,' ').replace(/[ \t]*\n[ \t]*/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  }
  function read(buffer){
    const raw=binary(new Uint8Array(buffer));
    const [h]=split(raw);let parts=0;
    if(!h.from&&!h.subject&&!h['mime-version']&&!h['message-id']&&!h.date)throw Error('No email headers');
    const attachments=[],links=[];
    function visit(input,depth=0){
      if(depth>14||++parts>500)throw Error('Message has too many parts');
      const [hdr,body]=split(input);
      const ct=hdr['content-type']||'text/plain', disp=hdr['content-disposition']||'';
      const type=ct.split(';')[0].trim().toLowerCase();
      const filename=param(disp,'filename')||param(ct,'name');
      if(/^attachment/i.test(disp)||filename){
        if(!/^inline/i.test(disp)||!type.startsWith('image/'))attachments.push(filename||type);
        return null;
      }
      if(type.startsWith('multipart/')){
        const mark=param(ct,'boundary');if(!mark||mark.length>200)return null;
        const chunks=[];let start=-1;
        const rx=/^--([^\r\n]*)/gm;let match;
        while((match=rx.exec(body))){
          const line=match[1].trimEnd();
          if(line!==mark&&line!==mark+'--')continue;
          if(start>=0)chunks.push(body.slice(start,match.index));
          if(chunks.length>500)throw Error('Too many sections');
          start=rx.lastIndex+(body[rx.lastIndex]==='\r'?2:1);
          if(line===mark+'--'){start=-1;break}
        }
        if(start>=0)chunks.push(body.slice(start));
        const results=chunks.map(c=>visit(c,depth+1)).filter(r=>r?.text);
        if(type==='multipart/alternative'){
          const plain=results.find(r=>r.kind==='plain'),rich=results.find(r=>r.kind==='html');
          if(rich&&(!plain||/^(?:please )?(?:view|open|read).{0,80}(html|browser)/i.test(plain.text)||plain.text.length<30&&rich.text.length>140))return rich;
          return plain||rich||null;
        }
        return {kind:'plain',text:results.map(v=>v.text).join('\n\n')};
      }
      if(!['text/plain','text/html'].includes(type))return null;
      const enc=(hdr['content-transfer-encoding']||'').toLowerCase();
      let data=body;
      if(enc==='base64'){try{data=atob(body.replace(/\s/g,''))}catch{return null}}
      if(enc==='quoted-printable')data=unquote(body);
      let s=decode(data,param(ct,'charset'));
      if(type==='text/html')return {kind:'html',text:htmlText(s,links)};
      if(param(ct,'format').toLowerCase()==='flowed')s=s.replace(/([^\n]) \r?\n(?![>\s])/g,param(ct,'delsp')==='yes'?'$1':'$1 ');
      return {kind:'plain',text:clean(s).trim()};
    }
    const body=visit(raw)?.text||'';
    const from=header(h.from), to=header(h['delivered-to']||h.to);
    return {sender:from.replace(/<[^>]*>/g,'').trim().replace(/^"|"$/g,'')||from.match(/<(.+?)>/)?.[1]||'Unknown sender',
      address:from.match(/<(.+?)>/)?.[1]||(from.includes('@')?from:''),
      to,account:to.match(/[\w.!#$%&'*+/=?^_{}~-]+@[\w.-]+/)?.[0]||'Local mail',subject:header(h.subject)||'(No subject)',
      at:Date.parse(header(h.date))||0,body,attachments,links};
  }
  // Only surface standalone verification numbers in a sign-in context.
  function codeOf(subject,body){
    const hint=/\b(?:otp|one[- ]time (?:password|passcode|code|pin)|(?:sign[ -]?in|log[ -]?in|authentication|verification|security|access|confirmation) (?:code|pin)|passcode|verify your (?:email|account|identity))\b/i;
    const number=/(?:^|[^\p{L}\p{N}+#$₹.,/-])([0-9]{4,8}|[0-9]{3} [0-9]{3})(?![\p{L}\p{N}]|[.,:/-]\d)/gu;
    const head=subject.match(hint);
    if(!head&&!hint.test(body.slice(0,4000)))return null;
    const candidates=[];
    for(const [key,text] of [['body',body.slice(0,4000)],['subject',subject]]){
      for(const m of text.matchAll(number)){
        const raw=m[1],value=raw.replace(/ /g,''),index=m.index+m[0].length-raw.length;
        const before=text.slice(Math.max(0,index-105),index),after=text.slice(index+raw.length,index+raw.length+52);
        const nearby=hint.test(before)||/^\s+(?:is|as)\s+(?:your|the)\b/i.test(after)&&hint.test(after);
        const alone=(!index||/\n[ \t]*$/.test(before))&&/^\s*(?:\n|$)/.test(after);
        if(!nearby&&!(head&&(alone||/code\D{0,25}$/i.test(before))))continue;
        if(/(?:order|amount|year|invoice|ending in|ref|phone|card|ticket|account number|\d)\s*[:#-]?\s*$/i.test(before)||/^\s*\d/.test(after))continue;
        candidates.push({key,index,raw,value,score:Number(alone)*3+Number(nearby)*2+Number(value.length===6)+Number(key==='body')});
      }
    }
    return candidates.sort((a,b)=>b.score-a.score)[0]||null;
  }
  return {clean,read,htmlText,codeOf};
})();
