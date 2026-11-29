const fs=require('node:fs');
const harness=fs.readFileSync(__dirname+'/verify-mario-input.cjs','utf8').split('(async()=>{')[0];
const tests=`
(async()=>{
 const h=await harness();h.c.home();h.c.parentSession=false;
 let balance={admin:false,tickets:0,bonusSeconds:1440,earnedSeconds:0,canResume:false};
 h.c.apiRequest=async(_path,data)=>({...balance,...(data?.action?{id:'lease',remaining:1440}:{})});
 let missions=0;h.window.bunnyMarioMission={open(){missions++;}};
 await h.window.bunnyMario.refreshAccess();
 const earned=h.$('player-nav').querySelector('#mario-earned-play');
 const info=h.$('player-nav').querySelector('#mario-access-info');
 assert.equal(earned.hidden,false,'Child always sees the Mario entry');
 assert.match(earned.textContent,/Выбрать игру/);
 assert.match(info.textContent,/Доступно для игры: 24 мин/);
 assert.equal(earned.attrs['aria-describedby'],'mario-access-info');
 const starts=h.startedLevels.length;await earned.click();
 for(let i=0;i<20;i++)await Promise.resolve();
 assert.equal(h.c.phase,'player-nes-library');assert.equal(h.startedLevels.length,starts,'Opening the game picker spends no time');
 const game=h.$('player-panel').querySelectorAll('button').find(b=>b.dataset.game==='mario');await game.click();for(let i=0;i<20;i++)await Promise.resolve();assert.equal(h.c.phase,'player-mario');assert.equal(h.startedLevels.length,starts+1,'Existing ordinary minutes launch the chosen game');
 assert.equal(missions,0,'No mixed mission is required');
 const walk=el=>[el,...el.children.flatMap(walk)];
 h.c.home();balance={...balance,bonusSeconds:0};h.c.apiRequest=async()=>({...balance});await h.window.bunnyMario.refreshAccess();
 assert.match(earned.textContent,/заработать время/);await earned.click();
 assert.equal(h.c.phase,'player-mario-access');
 assert.ok(walk(h.$('player-panel')).some(el=>el.textContent?.includes('Пока нет заработанного времени')));
 walk(h.$('player-panel')).find(el=>el.textContent==='Начать смешанную миссию').click();assert.equal(missions,1);
 h.c.home();h.c.phase='finished';h.window.bunnyMario.refreshButtons();
 const round=h.$('finished').querySelector('#round-mario');assert.equal(round.hidden,false);assert.match(round.textContent,/заработать время/);
 balance={...balance,tickets:1,earnedSeconds:600};await h.window.bunnyMario.refreshAccess();assert.match(earned.textContent,/Выбрать игру/);
 balance={...balance,canResume:true};await h.window.bunnyMario.refreshAccess();assert.match(earned.textContent,/Продолжить/);
 // A temporary network error cannot masquerade as a lost reward or an unmet mission.
 h.c.apiRequest=async()=>{throw Error('offline');};await h.window.bunnyMario.refreshAccess();
 assert.equal(earned.hidden,false);assert.match(earned.textContent,/проверить доступ/);await earned.click();
 assert.equal(h.c.phase,'player-mario-access');assert.ok(walk(h.$('player-panel')).some(el=>el.textContent?.includes('Нужна связь')));
 assert.ok(walk(h.$('player-panel')).some(el=>el.textContent==='Проверить ещё раз'));
 // A different child's bank is never displayed while their access request is pending.
 h.c.activePlayer={id:'other'};h.window.bunnyMario.refreshButtons();assert.equal(info.hidden,true);assert.equal(earned.hidden,false);
 h.c.activePlayer=null;h.window.bunnyMario.refreshButtons();assert.equal(earned.hidden,true);
 h.c.activePlayer={id:'parent'};h.c.parentSession=true;h.c.apiRequest=async()=>({admin:true,tickets:0});await h.window.bunnyMario.refreshAccess();
 assert.equal(earned.hidden,true);assert.equal(h.$('game-menu').querySelector('#mario-admin-play').hidden,false);
 console.log('PASS Mario access: existing 24 ordinary minutes launch NES directly, no mission required, visible zero-balance action, finished-screen entry, earned and resume labels, network retry, profile isolation and unchanged admin access');
})().catch(error=>{console.error(error);process.exitCode=1;});
`;
new Function('require','__dirname',harness+tests)(require,__dirname);
