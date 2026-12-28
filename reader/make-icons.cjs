// Rasterise directly from the vector at every Windows scale. Requires Node and sharp.
const fs=require('node:fs'),sharp=require('sharp'),path=require('node:path');
const save=(name,data)=>fs.writeFileSync(path.join(__dirname,'icons',name),data);
const vector=small=>fs.readFileSync(path.join(__dirname,'icons',small?'Tray.svg':'Blink.svg'));
async function main(){
 const sizes=[16,20,24,28,32,36,40,44,48,56,60,64,72,80,96,128,256];
 const head=Buffer.alloc(6+16*sizes.length);
 head.writeUInt16LE(1,2); head.writeUInt16LE(sizes.length,4);
 let offset=head.length, frames=[head];
 for (const [i,n] of sizes.entries()){
  const png=await sharp(vector(n<=24),{density:576}).resize(n,n).ensureAlpha().png().toBuffer();
  const k=6+16*i;
  head[k]=head[k+1]=n % 256;
  head.writeUInt16LE(1,k+4);head.writeUInt16LE(32,k+6);
  head.writeUInt32LE(png.length,k+8);head.writeUInt32LE(offset,k+12);
  offset+=png.length;frames.push(png);save('Blink-'+n+'.png',png);
 }
 save('Blink.ico',Buffer.concat(frames));
}
main().catch(err=>{console.error(err);process.exitCode=1;});
