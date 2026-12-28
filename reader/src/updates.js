// Only explicit button clicks can contact the public Blink Reader feed.
const ReaderUpdates = (() => {
  const base = 'https://raw.githubusercontent.com/ProjecttLab/Blink/main/';
  const current = '@@VERSION@@';
  const validVersion = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
  function compare(a,b){
    if(!validVersion.test(a)||!validVersion.test(b))throw Error('Invalid version');
    const A=a.split('.').map(Number),B=b.split('.').map(Number);
    return A[0]-B[0]||A[1]-B[1]||A[2]-B[2];
  }
  function validate(m){
    if(!m||m.schema!==1||m.product!=='blink-reader'||typeof m.version!=='string'||
        !validVersion.test(m.version)||!/^[a-f0-9]{64}$/.test(m.sha256)||
        !Number.isSafeInteger(m.bytes)||m.bytes<100||m.bytes>8*1024*1024)
      throw Error('Invalid reader metadata');
    const filename='Blink-Reader-'+m.version+'.zip';
    if(m.url!==base+'packages/'+filename)throw Error('Unexpected download URL');
    return {...m,filename};
  }
  async function get(url,signal,limit){
    const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
    if(!response.ok||Number(response.headers.get('content-length'))>limit)throw Error('Download unavailable');
    const data=await response.arrayBuffer();
    if(data.byteLength>limit)throw Error('Download too large');
    return data;
  }
  async function check(signal){
    const buffer=await get(base+'updates/reader.json',signal,12000);
    return validate(JSON.parse(new TextDecoder().decode(buffer)));
  }
  async function download(m,signal){
    const meta=validate(m);
    const data=await get(meta.url,signal,meta.bytes);
    if(data.byteLength!==meta.bytes||new DataView(data).getUint32(0)!==0x504b0304)throw Error('Invalid ZIP');
    const digest=await crypto.subtle.digest('SHA-256',data);
    const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    if(hex!==meta.sha256)throw Error('File integrity check failed');
    return data;
  }
  return Object.freeze({current,compare,check,download,validate});
})();
