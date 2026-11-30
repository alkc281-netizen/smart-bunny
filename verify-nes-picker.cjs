const fs=require('node:fs');
let harness=fs.readFileSync(__dirname+'/verify-mario-input.cjs','utf8').split('(async()=>{')[0];
harness=harness.replace("const runtime={step:","const restored=[];let marker='original';const runtime={step:").replace("snapshot:()=>({}),restore(){}","snapshot:()=>({marker}),restore(state){restored.push(state.marker);marker=state.marker;}");
harness=harness.replace('return {window,document,button,','return {restored,setMarker:value=>marker=value,window,document,button,');
const catalog=JSON.parse(fs.readFileSync(__dirname+'/mario-replay.js','utf8').match(/const games=Object.freeze\((\[.*\])\.map/)[1]);
harness=harness.replace("vm.runInContext(fs.readFileSync(__dirname+'/mario-manual.js','utf8'),c);",'window.bunnyReplay.games='+JSON.stringify(catalog)+";vm.runInContext(fs.readFileSync(__dirname+'/mario-manual.js','utf8'),c);");
const tests=`
(async()=>{
 const h=await harness(),{window}=h;const states=new Map();
 const flush=async()=>{for(let i=0;i<35;i++)await Promise.resolve();};
 window.bunnyReplay.manualGame=async id=>{const item={marker:id};states.set(id,item);return {step(){},isPaused:()=>false,snapshot:()=>({marker:item.marker}),restore(state){h.restored.push(state.marker);item.marker=state.marker;},releaseInput(){},silence(){}};};
 h.setMarker('mario-kept');await window.bunnyMario.openLibrary();assert.equal(h.c.phase,'player-nes-library');assert.equal(window.bunnyMario.isPlaying(),false);
 const choices=h.$('player-panel').querySelectorAll('button').filter(b=>b.dataset.game);assert.equal(choices.length,11,'All eleven games are selectable');
 const tinytoon=choices.find(b=>b.dataset.game==='tinytoon');
 assert.equal(tinytoon.children.find(child=>child.tagName==='IMG').src,'assets/emulation/covers/box-tinytoon.png');
 await choices.find(b=>b.dataset.game==='mermaid').click();await flush();assert.equal(h.c.phase,'player-mario');states.get('mermaid').marker='ariel-stage-2';
 await window.bunnyMario.openLibrary();await window.bunnyMario.open('chipdale');await flush();states.get('chipdale').marker='chip-zone-b';
 await window.bunnyMario.openLibrary();await window.bunnyMario.open('mermaid');await flush();assert.equal(states.get('mermaid').marker,'ariel-stage-2');
 await window.bunnyMario.openLibrary();await window.bunnyMario.open('chipdale');await flush();assert.equal(states.get('chipdale').marker,'chip-zone-b');
 await window.bunnyMario.openLibrary();await window.bunnyMario.open();await flush();assert.equal(h.restored.at(-1),'mario-kept','Original Mario save remains in its original key');
 for(const id of ['darkwingru','talespinru','bubblebobble','lolo','ducktalesru','ducktales2ru','tinytoon']){h.c.home();await window.bunnyMario.open(id);await flush();states.get(id).marker=id+'-kept';await window.bunnyMario.openLibrary();await window.bunnyMario.open(id);await flush();assert.equal(states.get(id).marker,id+'-kept');}
 h.c.home();const count=h.restored.length;h.c.activePlayer={id:'other'};await window.bunnyMario.open('mermaid');await flush();assert.equal(h.restored.length,count,'Other child starts with a separate save');
 h.c.home();h.c.activePlayer={id:'test'};await window.bunnyMario.open('mermaid');await flush();assert.equal(states.get('mermaid').marker,'ariel-stage-2');
 h.c.home();await window.bunnyMario.open('unknown');await flush();assert.equal(h.startedLevels.at(-1),null,'Unknown id cannot load an arbitrary cartridge');
 console.log('PASS eleven selectable games, pause on picker, independent per-game/per-child continuation, retained Mario save and allowlisted fallback');
})().catch(error=>{console.error(error);process.exitCode=1});
`;
new Function('require','__dirname',harness+tests)(require,__dirname);
