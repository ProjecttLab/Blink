// Check the actual packaged bytes and the update client without making a network request.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(p.join(__dirname,'..',f));
const metadata=JSON.parse(read('../updates/reader.json'));
const zip=read('../packages/Blink-Reader-'+metadata.version+'.zip');
const conf=read('src/updates.js').toString().replace('@@VERSION@@',read('VERSION').toString().trim());
let calls=0,broken=false,modified=false,offline=false;
const fetch=async(url,opts)=>{
  assert.deepEqual(Object.keys(opts).sort(),['cache','credentials','redirect','referrerPolicy','signal']);
  assert.equal(opts.credentials,'omit');
  assert.equal(opts.referrerPolicy,'no-referrer');
  assert.equal(opts.redirect,'error');
  assert.equal(opts.cache,'no-store');
  calls++;
  if(offline)throw Error('Offline');
  if(url==='https://raw.githubusercontent.com/ProjecttLab/Blink/main/updates/reader.json')
    return new Response(JSON.stringify(metadata));
  assert.equal(url,metadata.url);
  const copy=Buffer.from(zip);if(modified)copy[8]^=1;
  return new Response(broken?copy.subarray(0,-5):copy);
};
const u=new Function('fetch','crypto',conf+'\nreturn ReaderUpdates;')(fetch,require('node:crypto').webcrypto);
(async()=>{
 assert.equal(calls,0);
 const m=await u.check();assert.equal(m.version,u.current);assert.equal(calls,1);
 assert.equal(u.compare(m.version,m.version),0);
 assert(u.compare('1.10.0','1.9.9')>0);assert(u.compare('1.0.0','2.0.0')<0);
 assert.equal(m.filename,'Blink-Reader-'+m.version+'.zip');
 assert.deepEqual(Buffer.from(await u.download(m)),zip);
 for(const changes of [{product:'blink-desktop'},{version:'../../foo'},{version:'1.0.0-beta'},
    {url:'https://example.org/evil.zip'},{url:m.url+'?redirect=1'},{bytes:9000000},{bytes:-1},{sha256:'bad'}])
   assert.throws(()=>u.validate({...m,...changes}));
 broken=true;await assert.rejects(u.download(m),/Invalid ZIP/);
 broken=false;modified=true;await assert.rejects(u.download(m),/integrity/);
 offline=true;await assert.rejects(u.check(),/Offline/);
 assert.equal(calls,5);
 console.log('Reader version, feed, verified ZIP, policy, damaged downloads and offline checks passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
