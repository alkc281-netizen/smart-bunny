const fs=require('node:fs');
let harness=fs.readFileSync(__dirname+'/verify-mario-worlds.cjs','utf8').split('(async()=>{')[0];
harness=harness.replace('window.routeTest={verifyRoute','window.kirbyLanguageTest={kirbyCaption,paintNativeTranslation,kirbyRussianAbilities,kirbyRussianNormal,fixKirbySpriteTiles};window.routeTest={verifyRoute');
const tests=`
(async()=>{
 const k=window.kirbyLanguageTest;assert.equal(k.kirbyRussianAbilities.length,25);
 let caption=null;const runtime=await window.bunnyReplay.manualGame('kirby',(_buffer,info)=>caption=info);
 const step=(n,mask=0)=>{for(let i=0;i<n;i++)runtime.step(mask);};
 for(const [n,mask]of [[180,0],[2,16],[180,0],[2,16],[180,0],[2,128],[180,0],[2,128],[240,0],[120,1],[2,8],[150,0]])step(n,mask);
 const ready=runtime.snapshot();assert.equal(runtime.isPaused(),false);assert.equal(caption,null,'No help text over active gameplay');
 const output=[];const ctx={save(){},restore(){},scale(){},fillRect(){},fillText:(text,x,y)=>output.push({text,x,y}),measureText:text=>({width:text.length*4.5})};
 for(const ability of [...Array(25).keys(),255]){
  const state=structuredClone(ready);state.cpu.mem[0x5e3]=ability;runtime.restore(state);step(2,16);step(90);
  assert.equal(runtime.isPaused(),true);assert.equal(caption?.kind,'kirby-help');assert.equal(caption.ability,ability);
  assert.match(caption.title,/[А-ЯЁ]/);assert.match(caption.text,/[а-яё]/);
  output.length=0;k.paintNativeTranslation(ctx,caption);assert.equal(output[0].text,caption.title);assert.ok(output.length>=2);assert.ok(output.slice(1).every(x=>x.y>=43&&x.y<=134),'Cyrillic body stays inside native help box');
  const paused=runtime.snapshot();runtime.restore(paused);step(1);assert.equal(caption.ability,ability,'Restored English save gets Russian help without migration');
  step(2,16);step(90);assert.equal(runtime.isPaused(),false);assert.equal(caption,null,'Translation disappears after native resume');
 }
 runtime.restore(ready);const control=new engine.NES({onFrame(){},onAudioSample(){}});control.loadROM(new Uint8Array(fs.readFileSync(root+'/assets/emulation/nes/kirby.nes')));control.fromJSON(structuredClone(ready));k.fixKirbySpriteTiles(control);
 for(let i=0;i<30;i++){runtime.step(0);control.frame();}const result=runtime.snapshot();
 assert.deepEqual(result.cpu,control.toJSON().cpu,'Read-only translation cannot change emulation');assert.deepEqual(result.ppu.buffer,Array.from(control.ppu.buffer),'Original NES framebuffer stays unchanged');
 for(const id of ['mermaid','chipdale','ducktales']){let extra='unset';const game=await window.bunnyReplay.manualGame(id,(_buffer,info)=>extra=info);for(let i=0;i<60;i++)game.step(0);assert.equal(extra,undefined,'Other games remain unchanged');}
 console.log('PASS Kirby Russian help: normal + 25 abilities; native pause/resume; old checkpoint restoration; Cyrillic bounds; unchanged CPU/framebuffer; other games unchanged');
})().catch(error=>{console.error(error.name, String(error.message).slice(0,600));process.exitCode=1});
`;
new Function('require','__dirname',harness+tests)(require,__dirname);
