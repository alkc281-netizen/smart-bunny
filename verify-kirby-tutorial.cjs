const fs=require('node:fs');
let harness=fs.readFileSync(__dirname+'/verify-mario-worlds.cjs','utf8').split('(async()=>{')[0];
harness=harness.replace('window.routeTest={verifyRoute','window.kirbyTutorialTest={kirbyTutorialCaption,paintKirbyTutorial,kirbyRussianTutorial,fixKirbySpriteTiles};window.routeTest={verifyRoute');
const tests=`(async()=>{
 const k=window.kirbyTutorialTest,seen=new Set(),saved=[];let caption=null,drawn=0;
 const rects=[],texts=[],ctx={save(){},restore(){},scale(){},fillRect:(...v)=>rects.push(v),fillText:(text,x,y)=>texts.push({text,x,y}),measureText:text=>({width:text.length*4.5})};
 const runtime=await window.bunnyReplay.manualGame('kirby',(_b,c)=>caption=c);
 const control=new engine.NES({onFrame(){},sampleRate:44100});control.loadROM(new Uint8Array(fs.readFileSync(root+'/assets/emulation/nes/kirby.nes')));k.fixKirbySpriteTiles(control);
 for(let f=0;f<7300;f++){
  runtime.step(0);control.frame();
  if(f%600===0)assert.deepEqual(runtime.snapshot().cpu,control.toJSON().cpu,'Tutorial translation cannot change CPU or demo input');
  if(caption?.kind!=='kirby-tutorial')continue;
  assert.ok(Object.values(k.kirbyRussianTutorial).includes(caption.text));
  if(!seen.has(caption.text)){seen.add(caption.text);saved.push(runtime.snapshot());}
  rects.length=0;texts.length=0;k.paintKirbyTutorial(ctx,caption);assert.deepEqual(rects,[[24,190,208,32]]);
  assert.ok(texts.length>=1&&texts.length<=3,'Line count '+texts.length);assert.ok(texts.every(t=>t.x===128&&t.y>=192&&t.y<=220));drawn++;
 }
 assert.equal(seen.size,12,'Every native tutorial message must have Russian text');assert.ok(drawn>2500,'Expected native tutorial coverage, got '+drawn);
 for(const state of saved){runtime.restore(state);runtime.step(0);assert.equal(caption?.kind,'kirby-tutorial','Older tutorial checkpoint shows Russian text after restoring');}
 const fake=new engine.NES({onFrame(){}});fake.loadROM(new Uint8Array(fs.readFileSync(root+'/assets/emulation/nes/kirby.nes')));fake.fromJSON(structuredClone(saved[1]));fake.cpu.mem[0x55e]=43;fake.cpu.mem[0x55f]=0;
 assert.equal(k.kirbyTutorialCaption(fake),null,'Stale tutorial nametable cannot cover ordinary gameplay');
 fake.cpu.mem[0x55e]=0x38;fake.cpu.mem[0x55f]=1;fake.cpu.mem[0x37]=0;assert.equal(k.kirbyTutorialCaption(fake),null,'No translation over native blanking');
 console.log('PASS 12/12 real native tutorial messages, '+drawn+' translated frames, original frame bounds, restored checkpoints, unchanged CPU/timing, ordinary-gameplay and native-blank isolation');
})().catch(error=>{console.error(String(error.stack).slice(0,600));process.exitCode=1});`;
new Function('require','__dirname',harness+tests)(require,__dirname);
