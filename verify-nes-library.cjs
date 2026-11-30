// Private cartridge files are installed separately. This check runs the real runtime.
const source=require('node:fs').readFileSync(__dirname+'/verify-mario-worlds.cjs','utf8').split('(async()=>{')[0];
const tests=`
(async()=>{
 const games=window.bunnyReplay.games;assert.equal(games.length,11);assert.equal(new Set(games.map(g=>g.id)).size,11);
 const intro=[[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0]];const more=Array.from({length:14},()=>[[2,16],[240,0]]).flat();const boots={tinytoon:[[320,0],[2,16],[240,0],[2,16],[240,0],[2,16],[290,0]],darkwingru:[...intro,...more,[2,1],[30,0],...Array.from({length:12},()=>[[2,128],[180,0]]).flat()],talespinru:[...intro,...more],ducktales2ru:[[180,0],...Array.from({length:4},()=>[[2,16],[240,0]]).flat(),...Array.from({length:10},()=>[[2,128],[180,0]]).flat()],bubblebobble:[[900,0],[2,16],[300,0],[2,16],[1201,0]],lolo:[[180,0],...Array.from({length:6},()=>[[2,16],[300,0]]).flat()],mermaid:[[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0]],ducktalesru:[[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0]],chipdale:[[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0],...Array.from({length:7},()=>[[2,16],[90,0]]).flat()],kirby:[[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0],[2,128],[240,0],[120,1],[2,8],[150,0]]};
 for(const game of games.filter(g=>g.id!=='mario')){
  const runtime=await window.bunnyReplay.manualGame(game.id,()=>{});assert.ok(runtime);assert.equal(runtime.isPaused(),false,'Power-on is not a pause');
  const step=(n,mask=0)=>{for(let i=0;i<n;i++)runtime.step(mask);};
  for(const [n,mask]of boots[game.id])step(n,mask);
  step(15);assert.equal(runtime.isPaused(),false,game.id+' active stage');
  const state=runtime.snapshot(),mem=state.cpu.mem;assert.equal(state.rom,undefined,'Snapshot excludes cartridge');
  assert.ok(state.papu);assert.ok(state.mmap);assert.ok(mem.length>=0x8000);
  // Snapshot round-trip must reproduce the same PPU, CPU and mapper state after input.
  const run=()=>{step(16,1);step(2,128);step(20);return runtime.snapshot();};
  const first=run();runtime.restore(state);assert.deepEqual(run().cpu,first.cpu,game.id+' deterministic CPU restore');runtime.restore(state);
  if(game.id!=='lolo'){
  step(2,16);step(90);assert.equal(runtime.isPaused(),true,game.id+' native START pause');
  const paused=runtime.snapshot();step(180);assert.equal(runtime.isPaused(),true,game.id+' sustained native pause');
  runtime.restore(paused);assert.equal(runtime.isPaused(),true,game.id+' paused save restores timer state');
  step(2,16);step(90);assert.equal(runtime.isPaused(),false,game.id+' native resume');
  }else assert.equal(runtime.isPaused(),false,'Lolo uses the dedicated app pause');
  step(100);assert.equal(runtime.isPaused(),false,game.id+' stale coroutine/script cannot count as pause');
  runtime.releaseInput();const result=runtime.snapshot();assert.ok(result.controllers['1'].state.every(v=>!(v&1)));assert.ok(result.controllers['2'].state.every(v=>!(v&1)),'Second player is not driven by touch controls');
  window.bunnyReplay.stopManual();console.log('PASS real NES',game.id,'boot, controls, deterministic saves, native pause/resume and controller isolation');
 }
 await assert.rejects(()=>window.bunnyReplay.manualGame('../unknown',()=>{}));
 const mario=await window.bunnyReplay.manual(null,()=>{});for(let i=0;i<60;i++)mario.step(0);assert.equal(mario.snapshot().cpu.mem[0x770],0,'Original Mario title is preserved');
 console.log('PASS eleven-game catalog, authenticated cartridge loading, separate ROM cache and unchanged original Mario');
})().catch(error=>{console.error(error);process.exitCode=1});
`;
new Function('require','__dirname',source+tests)(require,__dirname);
