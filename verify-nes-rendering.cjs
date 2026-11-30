const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const code=fs.readFileSync(__dirname+'/mario-replay.js','utf8');
const factory=vm.runInNewContext(code.slice(code.indexOf('  function roundNesPixels('),code.indexOf('  const replayFrameMs'))+';createRoundedRenderer',{Uint32Array});
function target(){let result,allocations=0,draws=0;const element={getContext:()=>({createImageData:(w,h)=>{allocations++;return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},putImageData:image=>{result=image;draws++;}})};return {element,pixels:()=>new Uint32Array(result.data.buffer),counts:()=>({allocations,draws})};}
function decode(file){const b=fs.readFileSync(file),chunks=[];let w,h;for(let p=8;p<b.length;){const n=b.readUInt32BE(p),type=b.toString('ascii',p+4,p+8),data=b.subarray(p+8,p+8+n);if(type==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);assert.equal(data[9],2);}if(type==='IDAT')chunks.push(data);p+=n+12;}const bytes=zlib.inflateSync(Buffer.concat(chunks)),pixels=new Uint32Array(w*h);for(let y=0;y<h;y++){assert.equal(bytes[y*(w*3+1)],0);for(let x=0;x<w;x++){const k=y*(w*3+1)+1+x*3;pixels[y*w+x]=(0xff000000|bytes[k]|bytes[k+1]<<8|bytes[k+2]<<16)>>>0;}}return {pixels,w,h};}
for(const id of ['mario','mermaid','kirby','chipdale','ducktalesru','bubblebobble','lolo','ducktales2ru','darkwingru','talespinru']){
 const src=decode(__dirname+'/assets/emulation/covers/title-'+id+'.png'),gold=decode(__dirname+'/assets/emulation/covers/smooth-title-'+id+'.png');
 const t=target(),render=factory(t.element),before=new Uint32Array(src.pixels);render(src.pixels);
 assert.equal(t.element.width,512);assert.equal(t.element.height,480);assert.deepEqual(src.pixels,before,'NES frame must remain unchanged');const palette=new Set(src.pixels);assert.ok(t.pixels().every(pixel=>palette.has(pixel)),id+' retains original colors and opaque output');assert.ok(new Set(t.pixels()).size>1,'Output must contain the game frame');
 for(let y=0;y<240;y++)for(let x=0;x<256;x++){const k=y*2*512+x*2,color=src.pixels[y*256+x];for(const offset of [0,1,512,513])assert.equal(t.pixels()[k+offset],color,'Sharp Bilinear integer prescale preserves every native pixel');}
 console.log('PASS Sharp Bilinear exact 2x prescale:',id);
}
const sample=decode(__dirname+'/assets/emulation/covers/title-ducktales.png').pixels,t=target(),render=factory(t.element,{deferred:true});
render(sample);render(sample);render(sample);assert.equal(t.counts().draws,0);render.flush();assert.equal(t.counts().draws,1,'Three native catch-up frames produce one displayed frame');render.flush();assert.equal(t.counts().draws,1);
const copy=new Uint32Array(sample);render(copy);copy.fill(0);render.flush();assert.equal(t.pixels()[5000],targetPixel(sample,5000),'Deferred draw owns its copy, not mutable emulator memory');
function targetPixel(input,index){const q=target();factory(q.element)(input);return q.pixels()[index];}
const times=[];for(let i=0;i<180;i++){const start=performance.now();render(sample);render.flush();if(i>=30)times.push(performance.now()-start);}times.sort((a,b)=>a-b);
assert.equal(t.counts().allocations,1,'No new ImageData allocation per frame');
console.log('PASS deferred last-frame display, source isolation and persistent buffers. Local filter CPU ms:',JSON.stringify({median:+times[Math.floor(times.length*.5)].toFixed(2),p95:+times[Math.floor(times.length*.95)].toFixed(2)}));
