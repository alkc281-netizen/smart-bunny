// No cartridge is bundled with this check. Use the private installed fixture.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/mario-replay.js','utf8');
const fix=vm.runInNewContext(source.slice(source.indexOf('  function fixKirbySpriteTiles('),source.indexOf('  const replayFrameMs'))+';fixKirbySpriteTiles',{});
const engine=require(__dirname+'/assets/emulation/jsnes-2.1.0.min.js');
// Independent NES 8x16 addressing oracle: bit 0 chooses the table, bits 1..7
// choose the even top tile, and vertical flip reverses all 16 source rows.
const n=new engine.NES({onFrame(){}}),p=n.ppu;n.mmap={latchAccess(){}};fix(n);p.f_spVisibility=1;p.f_spriteSize=1;
for(let tile=0;tile<512;tile++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)p.ptTile[tile].pix[y*8+x]=1+((tile+y+x)%3);
p.sprPalette.set(Array.from({length:16},(_,i)=>i+100));
for(let tile=0;tile<256;tile++)for(const attr of [0,64,128,192,35,227]){
 for(let row=0;row<16;row++){
  const scan=41+row,base=scan*32;p.scanlineSpriteCount[scan]=1;p.scanlineSecondaryOAM.set([40,tile,attr,23],base);p.pixrendered.fill(255);p.buffer.fill(0);
  p.renderSpritesPartially(scan,1,(attr>>5)&1);
  const sourceRow=attr&128?15-row:row,index=(tile&1)*256+(tile&254)+(sourceRow>>3);
  for(let x=0;x<8;x++){const sx=attr&64?7-x:x,expected=p.sprPalette[p.ptTile[index].pix[(sourceRow&7)*8+sx]+(attr&3)*4];assert.equal(p.buffer[scan*256+23+x],expected,'8x16 tile/row/flip address');}
 }
}
console.log('PASS 24,576 sprite rows: both pattern tables, all tile IDs, horizontal/vertical flips and palettes');
let harness=fs.readFileSync(__dirname+'/verify-mario-worlds.cjs','utf8').split('(async()=>{')[0];
harness=harness.replace('window.routeTest={verifyRoute','window.kirbyGraphicsTest={fixKirbySpriteTiles};window.routeTest={verifyRoute');
const test=`(async()=>{
 const game=await window.bunnyReplay.manualGame('kirby',()=>{}),step=(n,m=0)=>{for(let i=0;i<n;i++)game.step(m);};
 for(const [n,m]of [[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0],[2,128],[240,0],[120,1],[2,8],[150,0]])step(n,m);
 const oldCheckpoint=game.snapshot();
 // Loading old snapshots must reapply the instance fix after JSNES replaces PPU.
 game.restore(oldCheckpoint);const native=new engine.NES({onFrame(){},sampleRate:44100});native.loadROM(new Uint8Array(fs.readFileSync(root+'/assets/emulation/nes/kirby.nes')));native.fromJSON(structuredClone(oldCheckpoint));
 let graphicsDiffer=false;
 for(let i=0;i<90;i++){game.step(0);native.frame();const state=game.snapshot();assert.deepEqual(state.cpu,native.toJSON().cpu,'CPU/timing must remain identical');graphicsDiffer||=state.ppu.buffer.some((v,j)=>v!==native.ppu.buffer[j]);}
 assert.equal(graphicsDiffer,true,'Regression fixture must exercise the original broken sprite address');
 step(2,16);step(90);assert.equal(game.isPaused(),true);const paused=game.snapshot();game.restore(paused);step(30);assert.equal(game.isPaused(),true);step(2,16);step(90);assert.equal(game.isPaused(),false);
 const run=()=>{step(12,129);step(15,1);step(10,64);return game.snapshot();},ready=game.snapshot(),a=run();game.restore(ready);const b=run();assert.deepEqual(b.cpu,a.cpu);assert.deepEqual(b.ppu.buffer,a.ppu.buffer,'Fixed graphics survive a checkpoint round trip');
 console.log('PASS real Kirby old saves, corrected graphics, unchanged CPU/timing, native pause/resume, movement/jump/inhale and deterministic restoration');
})().catch(error=>{console.error(error.name,String(error.message).slice(0,400));process.exitCode=1});`;
new Function('require','__dirname',harness+test)(require,__dirname);
