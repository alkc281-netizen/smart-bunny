const fs=require('node:fs'),assert=require('node:assert/strict');
let harness=fs.readFileSync(__dirname+'/verify-mario-input.cjs','utf8').split('(async()=>{')[0];
harness=harness.replace('async function harness(){','async function harness(){\n let nativePaused=false;const calls=[],intervals=[];let heldHeartbeat=null,holdHeartbeat=false;\n const server={remaining:600000,expires:600000,paused:false};');
harness=harness.replace('session?.step(mask);},isPaused:()=>false','session?.step(mask);if(mask&16)nativePaused=!nativePaused;},isPaused:()=>nativePaused');
harness=harness.replace("apiRequest:async()=>({player:'test',admin:true,id:'lease',tickets:0}),stopMusic(){},",`apiRequest:async(route,data)=>{
 if(data?.action){calls.push(data.action);if(data.action==='heartbeat'&&holdHeartbeat){holdHeartbeat=false;await new Promise(resolve=>heldHeartbeat=resolve);}
 if(data.action==='pause'&&!server.paused){server.remaining=Math.max(0,server.expires-now);server.paused=true;}
 if(data.action==='resume'&&server.paused){server.expires=now+server.remaining;server.paused=false;}}
 return {player:'test',admin:false,id:'lease',tickets:0,canResume:true,paused:server.paused,remaining:(server.paused?server.remaining:Math.max(0,server.expires-now))/1000};},stopMusic(){},`);
harness=harness.replace('setInterval(){},','setInterval(fn){intervals.push(fn)},');
harness=harness.replace("vm.runInContext(fs.readFileSync(__dirname+'/mario-manual.js','utf8'),c);",`vm.runInContext(fs.readFileSync(__dirname+'/mario-manual.js','utf8').replace('window.bunnyMario={','window.pauseTest={heartbeat,updateClock,quota:()=>({quotaPaused,frozenRemaining,deadline}),settled:()=>leaseOperations};window.bunnyMario={'),c);`);
harness=harness.replace('startedLevels,c,$,released:',`startedLevels,c,$,calls,server,intervals,advance:ms=>now+=ms,holdHeartbeat:()=>holdHeartbeat=true,releaseHeartbeat:()=>heldHeartbeat?.(),released:`);
harness=harness.replaceAll('i<15','i<60');
const catalog=JSON.parse(fs.readFileSync(__dirname+'/mario-replay.js','utf8').match(/const games=Object.freeze\((\[.*\])\.map/)[1]);
harness=harness.replace("vm.runInContext(fs.readFileSync(__dirname+'/mario-manual.js'",'window.bunnyReplay.games='+JSON.stringify(catalog)+";window.bunnyReplay.manualGame=async()=>runtime;vm.runInContext(fs.readFileSync(__dirname+'/mario-manual.js'");
const tests=`
(async()=>{
 const h=await harness(),api=h.window.pauseTest;
 await h.window.bunnyMario.open('lolo');for(let i=0;i<60;i++)await Promise.resolve();
 const button=h.$('player-panel').querySelectorAll('button').find(b=>b.id==='manual-emulator-pause');assert.ok(button&&!button.disabled);
 const before=h.masks.length;h.advance(45000);api.updateClock();assert.equal((function find(e){return e.id==='manual-clock'?e:e.children.map(find).find(Boolean)})(h.$('player-panel')).textContent,'Осталось 9:15');
 await button.click();await api.settled();assert.equal(h.window.bunnyMario.isPlaying(),false);assert.equal(h.server.paused,true);assert.equal(button.attrs['aria-pressed'],'true');
 h.advance(3600000);h.tick(3);api.updateClock();assert.equal(h.masks.length,before,'Paused Lolo executes no emulation frames');assert.equal(h.server.remaining,555000,'Unused minutes remain frozen');
 await button.click();await api.settled();assert.equal(h.window.bunnyMario.isPlaying(),true);assert.equal(h.server.paused,false);assert.equal(button.attrs['aria-pressed'],'false');h.tick(2);assert.ok(h.masks.length>before);
 h.c.home();await h.window.bunnyMario.open('bubblebobble');for(let i=0;i<60;i++)await Promise.resolve();assert.equal(h.$('player-panel').querySelectorAll('button').some(b=>b.id==='manual-emulator-pause'),false,'Bubble Bobble keeps native START pause');
 console.log('PASS Lolo app pause stops emulation and earned-time clock, 1-hour freeze, resume, input release; native START kept for Bubble Bobble');
})().catch(error=>{console.error(error.name,String(error.message).slice(0,600));process.exitCode=1});
`;
new Function('require','__dirname',harness+tests)(require,__dirname);
