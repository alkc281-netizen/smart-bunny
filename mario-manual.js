'use strict';

(() => {
  const adminButton=playerButton($('game-menu'),'🎮 Игры',openLibrary);
  const missionButton=playerButton($('game-menu'),'🎮 Заработать время для игр',()=>window.bunnyMarioMission.open());
  const bonusInfo=playerElement('p','',$('player-nav'));bonusInfo.className='hint';
  const earnedButton=playerButton($('player-nav'),'🎮 Награда за задания',openLibrary);
  const roundButton=playerButton($('finished'),'🎮 Игры',openLibrary);
  adminButton.id='mario-admin-play';earnedButton.id='mario-earned-play';roundButton.id='round-mario';roundButton.className='wide';
  earnedButton.className='wide';bonusInfo.id='mario-access-info';earnedButton.setAttribute('aria-describedby',bonusInfo.id);
  const gameCatalog=window.bunnyReplay?.games||[{id:'mario',title:'Марио',subtitle:'Super Mario Bros.',cover:'mario.png',a:'Прыжок',b:'Бег / огонь',hint:'START — начать игру и пауза.'}];
  const segaCatalog=window.bunnyReplay?.genesisGames||[];
  let currentGame=gameCatalog[0],duel=null;
  let libraryVersion=0;
  let access=null,accessVersion=0,screenOpen=false,owner=null,generation=0;
  let quotaPaused=false,frozenRemaining=0,timerRevision=0,leaseOperations=Promise.resolve();
  let runtime=null,lease=null,deadline=0,verifiedUntil=0;
  let playing=false,loading=false,frameRequest=0,lastFrame=null,heartbeatFlight=null,heartbeatVersion=-1;
  let saveSlot='';
  let canvas,status,pauseButton,startButton,clock,frameRender,emulatorPauseButton;
  let pendingPress=0,audioPrimed=false;
  let gamepadFrame=0,gamepadIndex=null,gamepadMask=0,gamepadSystemMask=0;
  let tvSystemHeld=0,tvExitRequested=false;
  // Standard Gamepad API button indices describe physical positions, not the printed labels.
  const gamepadDirections=[[15,1],[14,2],[13,4],[12,8]];
  const gamepadNesActions=[[0,128],[1,64],[2,64]];
  const gamepadNintendoNesActions=[[1,128],[0,64],[2,64]];
  const gamepadSegaActions=[[2,128],[0,64],[1,256]];
  const gamepadSixButtonActions=[...gamepadSegaActions,[4,512],[3,1024],[5,2048]];
  const tapFrames=new Map(),touchPanels=new WeakSet();
  const nativeTouch='ontouchstart' in window;
  const pointers=new Map(),keys=new Map(),memory=new Map();
  const frameMs=1000/60.0988138974405;

  function canPlay(value){return Boolean(value&&(value.admin||value.canPlay||value.tickets>0||value.bonusSeconds>0||value.canResume));}
  function timeAvailable(value){
    const seconds=Math.max(0,Math.floor(value.availableSeconds??((value.earnedSeconds||0)+(value.bonusSeconds||0)+(value.canResume?value.remaining||0:0))));
    return Math.floor(seconds/60)+' мин.'+(seconds%60?' '+seconds%60+' с.':'');
  }

  function refreshButtons() {
    const same=Boolean(activePlayer&&access?.player===activePlayer.id);
    const allowed=same&&canPlay(access);
    adminButton.hidden=!(same&&parentSession&&access.admin);
    missionButton.hidden=!activePlayer;
    bonusInfo.hidden=!(same&&!access.admin);
    bonusInfo.textContent=same?'🎮 Доступно для игры: '+timeAvailable(access)+(allowed?'':' Пополни запас тренировкой или смешанной миссией.'):'';
    earnedButton.hidden=!activePlayer||parentSession;
    earnedButton.textContent=!same?'🎮 Игры · проверить доступ':access.canResume?'🎮 Продолжить игру':allowed?'🎮 Выбрать игру':'🎮 Игры · заработать время';
    roundButton.hidden=!(activePlayer&&phase==='finished'&&(!parentSession||allowed));
    roundButton.textContent=same&&access.admin?'🎮 Выбрать игру':earnedButton.textContent;
  }

  async function refreshAccess() {
    const player=activePlayer?.id,version=++accessVersion;
    if (!player) {access=null;refreshButtons();return null;}
    try {
      const result=await apiRequest('mario');
      if (activePlayer?.id!==player||version!==accessVersion) return null;
      access={...result,player};refreshButtons();return access;
    } catch {
      if(version===accessVersion){access=null;refreshButtons();}return null;
    }
  }

  function checkpoint(action,value) {
    // Keep the existing original-game save. Old level-specific saves are not deleted.
    const gameKey=currentGame.id==='mario'?owner+':original':owner+':'+(currentGame.platform||'nes')+':'+currentGame.id;
    const key=gameKey+saveSlot;
    if(action==='put')memory.set(key,value);
    return new Promise(resolve=>{
      if(!window.indexedDB){resolve(memory.get(key));return;}
      const request=indexedDB.open('bunny-mario-saves',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('states');
      request.onerror=()=>resolve(memory.get(key));
      request.onsuccess=()=>{
        const db=request.result;
        try {
          const tx=db.transaction('states',action==='put'?'readwrite':'readonly');
          const operation=action==='put'?tx.objectStore('states').put(value,key):tx.objectStore('states').get(key);
          let result;
          operation.onsuccess=()=>{result=operation.result;};
          tx.oncomplete=()=>{db.close();resolve(action==='put'?value:result||memory.get(key));};
          tx.onerror=tx.onabort=()=>{db.close();resolve(memory.get(key));};
        }catch{db.close();resolve(memory.get(key));}
      };
    });
  }

  function saveState() {
    if(!runtime||!owner||duel)return Promise.resolve();
    try{return checkpoint('put',{version:1,gameId:currentGame.id,state:runtime.snapshot()});}catch{return Promise.resolve();}
  }

  function clearInput() {
    pointers.clear();keys.clear();gamepadMask=0;pendingPress=0;tapFrames.clear();
    runtime?.releaseInput();
    for(const button of document.querySelectorAll('.mario-touch-controls [data-mask]'))button.setAttribute('aria-pressed','false');
  }

  function report(text) {
    if(status&&screenOpen&&status.textContent!==text)status.textContent=text;
  }

  function pause(text='Пауза') {
    syncQuotaTimer(true);
    playing=false;clearInput();
    if(frameRequest)cancelAnimationFrame(frameRequest);
    frameRequest=0;lastFrame=null;runtime?.silence();stopMusic();
    if(pauseButton){pauseButton.textContent='START';pauseButton.setAttribute('aria-label','Продолжить игру');pauseButton.setAttribute('aria-pressed','true');}
    if(emulatorPauseButton){emulatorPauseButton.textContent='▶';emulatorPauseButton.setAttribute('aria-label','Продолжить игру');emulatorPauseButton.setAttribute('aria-pressed','true');}
    report(text);
  }

  function leave() {
    if(!screenOpen)return;
    const expiry=$('manual-expiry');
    if(expiry){expiry.close();expiry.remove();}
    saveState();pause();screenOpen=false;generation++;
    if(gamepadFrame)cancelAnimationFrame(gamepadFrame);
    gamepadFrame=0;gamepadIndex=null;gamepadSystemMask=0;
    tvSystemHeld=0;tvExitRequested=false;
    if(duel&&!runtime?.status)apiRequest('duel',{action:'leave',code:duel.code}).catch(()=>{});
    runtime?.dispose?.();runtime=null;lease=null;frameRender=null;duel=null;
    $('app').classList.remove('manual-playing');
    window.bunnyReplay?.stopManual();
  }

  // Called directly from gestures, before any network or IndexedDB awaits.
  // Safari may suspend/interrupt Web Audio independently of the emulator.
  function unlockAudio() {
    if(mute)return;
    try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
    const wasSleeping=!audioCtx||audioCtx.state!=='running';
    if(!ensureAudio())return;
    if(!audioPrimed||wasSleeping){
      try{
        const source=audioCtx.createBufferSource();source.buffer=audioCtx.createBuffer(1,1,22050);
        source.connect(audioCtx.destination);source.onended=()=>source.disconnect();source.start();audioPrimed=true;
      }catch{}
    }
    setAudioLevel();
  }

  function heldMask() {
    return gamepadMask|[...pointers.values()].reduce((mask,touch)=>mask|touch.mask,0)|[...keys.values()].reduce((mask,key)=>mask|key,0);
  }

  function gamepadActions(pad) {
    if(currentGame.sixButtonPad)return gamepadSixButtonActions;
    if(currentGame.platform==='sega')return gamepadSegaActions;
    const nintendoLabels=/\bSN30\s*Pro\b|Vendor:\s*2dc8\s+Product:\s*6001\b/i.test(pad.id);
    return nintendoLabels?gamepadNintendoNesActions:gamepadNesActions;
  }

  function tvGamepadSystem(current) {
    const released=tvSystemHeld&~current;
    tvSystemHeld=current;
    if(tvExitRequested)return;
    if(current===48){
      tvExitRequested=true;
      openLibrary();
    }else if(released&16)systemButton(16);
    else if((released&32)&&currentGame.platform!=='sega')systemButton(32);
  }

  function pollGamepad() {
    gamepadFrame=0;
    if(!screenOpen)return;
    const focused=!document.hidden&&document.hasFocus();
    let next=0,system=focused?0:48;
    let tvPadPresent=false;
    if(focused){
      let pads=[];
      try{pads=navigator.getGamepads();}catch{}
      const compatible=Array.from(pads).filter(pad=>pad?.connected&&pad.mapping==='standard');
      const pad=compatible.find(item=>item.index===gamepadIndex)||compatible.find(item=>
        item.buttons.slice(0,16).some(button=>button.pressed)
        ||item.axes.slice(0,2).some(axis=>Math.abs(axis)>0.5));
      gamepadIndex=pad?.index??null;
      if(pad){
        tvPadPresent=true;
        const pressed=index=>pad.buttons[index]?.pressed;
        const sega=currentGame.platform==='sega';
        const [x=0,y=0]=pad.axes;
        if(playing){
          for(const [index,mask]of gamepadDirections)if(pressed(index))next|=mask;
          for(const [index,mask]of gamepadActions(pad))if(pressed(index))next|=mask;
          if(x>0.5)next|=1;
          if(x < -0.5)next|=2;
          if(y>0.5)next|=4;
          if(y < -0.5)next|=8;
        }
        if(pressed(9))system|=16;
        if((!sega||tvPlayers)&&pressed(8))system|=32;
      }
    }
    const rising=system&~gamepadSystemMask;
    gamepadSystemMask=system;
    if(next!==gamepadMask){
      const newlyPressed=next&~gamepadMask;
      for(let mask=1;mask<=2048;mask*=2)if(newlyPressed&mask)press(mask);
      gamepadMask=next;updateControls();
    }
    if(tvPlayers){
      if(tvPadPresent&&!$('manual-expiry')?.open)tvGamepadSystem(system);
      else tvSystemHeld=0;
    }else if(focused&&rising)systemButton((rising&16)||32);
    gamepadFrame=requestAnimationFrame(pollGamepad);
  }

  function updateControls() {
    const held=heldMask();
    for(const button of document.querySelectorAll('.mario-touch-controls [data-mask]'))
      button.setAttribute('aria-pressed',String(Boolean(held&Number(button.dataset.mask))));
  }

  function press(mask) {
    // Two NES frames let even a quick tap reach the ROM's input polling.
    // A held control keeps its mask after the short pulse ends.
    if(!(heldMask()&mask))tapFrames.set(mask,2);
  }

  function releaseContact(id,cancelled=false) {
    const contact=pointers.get(id);if(!contact)return;
    pointers.delete(id);
    if(cancelled&&!(heldMask()&contact.mask))tapFrames.delete(contact.mask);
    updateControls();
  }

  function moveContact(contact,x,y) {
    if(!contact.pad.classList.contains('manual-dpad'))return;
    const button=document.elementFromPoint(x,y)?.closest('[data-mask]');
    if(button&&contact.pad.contains(button)){
      const mask=Number(button.dataset.mask);
      if(mask!==contact.mask)press(mask);
      contact.button=button;contact.mask=mask;
    }else{
      const r=contact.button.getBoundingClientRect(),slop=16;
      if(x<r.left-slop||x>r.right+slop||y<r.top-slop||y>r.bottom+slop)contact.mask=0;
    }
    updateControls();
  }

  function bindControls(container) {
    container.onpointerdown=event=>{
      if(nativeTouch&&event.pointerType==='touch')return;
      const button=event.target.closest('[data-mask]')||event.target.closest('.manual-action')?.querySelector('button');
      if(!playing||!button||event.button!==0)return;
      event.preventDefault();unlockAudio();
      const mask=Number(button.dataset.mask);press(mask);
      pointers.set('pointer:'+event.pointerId,{mask,button,pad:container});
      // Capture on the stable pad, and also listen for release at window level.
      try{container.setPointerCapture(event.pointerId);}catch{}
      updateControls();
    };
    container.onpointermove=event=>{
      const id='pointer:'+event.pointerId,contact=pointers.get(id);if(!contact)return;
      if(event.buttons===0){releaseContact(id,true);return;}
      event.preventDefault();moveContact(contact,event.clientX,event.clientY);
    };
    container.onlostpointercapture=event=>releaseContact('pointer:'+event.pointerId,true);
  }

  function reconcileTouches(event,cancelled=false) {
    const live=new Set(Array.from(event.touches,touch=>'touch:'+touch.identifier));
    for(const id of [...pointers.keys()])
      if(id.startsWith('touch:')&&!live.has(id))releaseContact(id,cancelled);
  }

  function bindTouchControls(panel) {
    if(touchPanels.has(panel))return;
    touchPanels.add(panel);
    // Non-passive touch handling prevents Safari selection/callouts and uses
    // the real active-finger list instead of relying on pointer capture alone.
    panel.addEventListener('touchstart',event=>{
      if(!screenOpen)return;
      reconcileTouches(event);unlockAudio();
      for(const touch of Array.from(event.changedTouches)){
        const pad=touch.target.closest?.('.mario-touch-controls');
        if(!pad||!panel.contains(pad))continue;
        event.preventDefault();
        const button=touch.target.closest('button')||touch.target.closest('.manual-action')?.querySelector('button');
        if(button&&!button.disabled&&playing){
          const mask=Number(button.dataset.mask);press(mask);
          pointers.set('touch:'+touch.identifier,{mask,button,pad});
        }
      }
      updateControls();
    },{passive:false});
    panel.addEventListener('touchmove',event=>{
      if(!screenOpen)return;
      reconcileTouches(event);
      for(const touch of Array.from(event.changedTouches)){
        const contact=pointers.get('touch:'+touch.identifier);
        if(contact){event.preventDefault();moveContact(contact,touch.clientX,touch.clientY);}
      }
    },{passive:false});
  }

  function tick(now) {
    frameRequest=0;
    if(!playing||!screenOpen||!runtime)return;
    if(document.hidden){pause('Пауза. Нажми START, когда вернёшься.');saveState();return;}
    if(now>=deadline){expire();return;}
    if(now>=verifiedUntil){pause('Проверяем доступ. Нажми START.');heartbeat();return;}
    const duration=runtime.frameMs??frameMs;
    const count=lastFrame===null?1:Math.min(3,Math.floor((now-lastFrame)/duration));
    if(count>0){
      lastFrame=lastFrame===null?now:Math.max(now-2*duration,lastFrame+count*duration);
      try {for(let i=0;i<count;i++){
        // Deliver held controls and short taps at the original NES frame rate.
        let mask=heldMask()|pendingPress;pendingPress=0;
        for(const [button,frames]of tapFrames){
          mask|=button;
          if(frames<=1)tapFrames.delete(button);else tapFrames.set(button,frames-1);
        }
        runtime.step(mask);
      }
      frameRender?.flush();
      runtime.flush?.();
      }catch{pause('Не удалось продолжить. Вернись к заданиям и открой игру ещё раз.');return;}
      const nativePaused=runtime.isPaused();
      syncQuotaTimer(nativePaused);
      pauseButton.setAttribute('aria-pressed',String(nativePaused));
      report(runtime.status?.()||(nativePaused?'Пауза '+(currentGame.platform==='sega'?'Sega':'NES'):''));
    }
    frameRequest=requestAnimationFrame(tick);
  }

  function applyLease(result,sent) {
    lease=result.id;
    quotaPaused=Boolean(result.paused);
    frozenRemaining=result.admin?Infinity:Math.max(0,result.remaining*1000);
    deadline=result.admin||quotaPaused?Infinity:sent+frozenRemaining;
    verifiedUntil=performance.now()+6500;
    access={...result,player:owner};refreshButtons();
    updateClock();
  }

  function sendLease(action,revision=timerRevision) {
    const current=generation,player=owner,id=lease;
    if(!id)return Promise.resolve(false);
    const request=leaseOperations.catch(()=>{}).then(async()=>{
      const sent=performance.now();
      try {
        const result=await apiRequest('mario',{action,id});
        if(current!==generation||player!==activePlayer?.id||!screenOpen)return false;
        // A heartbeat already in flight must not undo a more recent local pause/resume.
        if(revision===timerRevision)applyLease(result,sent);
        else verifiedUntil=performance.now()+6500;
        if(action==='heartbeat'&&!playing&&!quotaPaused)syncQuotaTimer(true);
        return true;
      }catch(error){
        if(current===generation&&screenOpen){
          if(error.status===403)expire();
          else {
            // Stop locally without enqueuing another failing pause from this handler.
            if(!quotaPaused){frozenRemaining=Math.max(0,deadline-performance.now());quotaPaused=true;deadline=Infinity;timerRevision++;}
            playing=false;clearInput();if(frameRequest)cancelAnimationFrame(frameRequest);frameRequest=0;lastFrame=null;runtime?.silence();
            report('Нет связи с сервером. Нажми START после восстановления связи.');updateClock();
          }
          if(error.status===401)loadPlayerSession().catch(()=>{});
        }
        return false;
      }
    });
    // Pause/resume and periodic heartbeats reach the server in their original order.
    leaseOperations=request.then(()=>{},()=>{});
    return request;
  }

  function syncQuotaTimer(paused) {
    if(!lease)return Promise.resolve(false);
    if(access?.admin){quotaPaused=paused;return Promise.resolve(true);}
    if(quotaPaused===paused)return Promise.resolve(true);
    const now=performance.now();
    if(paused){frozenRemaining=Math.max(0,deadline-now);deadline=Infinity;}
    else deadline=now+frozenRemaining;
    quotaPaused=paused;timerRevision++;updateClock();
    return sendLease(paused?'pause':'resume');
  }

  async function heartbeat() {
    if(!lease||!screenOpen)return null;
    if(heartbeatFlight&&heartbeatVersion===generation)return heartbeatFlight;
    const current=generation;heartbeatVersion=current;
    heartbeatFlight=sendLease('heartbeat');
    try{return await heartbeatFlight;}finally{if(heartbeatVersion===current)heartbeatFlight=null;}
  }

  function updateClock() {
    if(!screenOpen||!clock)return;
    if(!lease){clock.textContent='';return;}
    if(access?.admin){clock.textContent='Администратор · без ограничения';return;}
    const seconds=Math.max(0,Math.ceil((quotaPaused?frozenRemaining:deadline-performance.now())/1000));
    clock.textContent='Осталось '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+(quotaPaused?' · пауза':'');
    if(!seconds)expire();
  }

  function expire() {
    if(!screenOpen||!lease)return;
    const expiredGeneration=generation;
    timerRevision++;lease=null;
    saveState();pause('Время закончилось. Пополни запас тренировкой или смешанной миссией.');
    pauseButton.disabled=true;if(emulatorPauseButton)emulatorPauseButton.disabled=true;
    startButton.hidden=Boolean(tvPlayers);startButton.disabled=false;
    startButton.textContent='🎮 Следующий заработанный запуск';
    clock.textContent='Время закончилось';
    const tvContinue=tvPlayers?showTvTimeLimit():null;
    refreshAccess().then(result=>{
      if(!screenOpen||lease||expiredGeneration!==generation)return;
      const more=canPlay(result);
      if(tvContinue){tvContinue.hidden=!more;return;}
      startButton.textContent=more?'▶ Использовать заработанное время':'← К заданиям';
      startButton.onclick=more?()=>loadGame():home;
    });
  }

  function showTvTimeLimit() {
    const dialog=playerElement('dialog','',$('player-panel'));
    dialog.id='manual-expiry';
    dialog.setAttribute('aria-labelledby','manual-expiry-title');
    playerElement('h2','Время игры закончилось',dialog).id='manual-expiry-title';
    playerElement('p','Выполни задания, чтобы заработать ещё минуты.',dialog);
    const actions=playerElement('div','',dialog);
    actions.className='player-choices';
    const resume=playerButton(actions,'Продолжить игру',()=>{
      dialog.close();
      dialog.remove();
      loadGame();
    });
    resume.hidden=true;
    const back=playerButton(actions,'К заданиям',home);
    back.dataset.tvBack='';
    back.autofocus=true;
    dialog.oncancel=event=>{event.preventDefault();home();};
    dialog.showModal();
    return resume;
  }

  async function resume() {
    if(!screenOpen||!runtime||!lease||loading)return false;
    unlockAudio();const current=generation,player=owner;
    const ok=await heartbeat();
    if(!ok||current!==generation||player!==owner||!screenOpen||!runtime)return false;
    const timerOk=await syncQuotaTimer(runtime.isPaused());
    if(!timerOk||current!==generation||!screenOpen)return false;
    playing=true;lastFrame=null;clearInput();report('');
    if(emulatorPauseButton){emulatorPauseButton.textContent='Ⅱ';emulatorPauseButton.setAttribute('aria-label','Пауза — игра и заработанное время');emulatorPauseButton.setAttribute('aria-pressed','false');}
    if(!frameRequest)frameRequest=requestAnimationFrame(tick);
    return true;
  }

  async function systemButton(mask) {
    if(tvPlayers&&screenOpen&&!loading&&!lease&&mask===16&&!startButton.hidden){
      startButton.click();
      return;
    }
    if(!screenOpen||!runtime||!lease||loading)return;
    unlockAudio();
    let resumed=false;
    if(!playing){
      const nativePaused=runtime.isPaused();
      if(!await resume())return;
      // Returning from a browser/background pause must not immediately pause a running ROM.
      resumed=mask===16&&!nativePaused;
    }
    if(mask===16&&runtime.skipIntro?.())return;
    if(resumed&&!runtime.startAfterResume?.())return;
    if(currentGame.platform==='sega')tapFrames.set(mask,3);
    else pendingPress|=mask;
    if(mask===16)saveState();
  }

  function bindPhoneStart(button) {
    let directAt=-Infinity,pointerAt=-Infinity;
    function activate(){
      button.animate?.([{backgroundColor:'#687996'},{backgroundColor:'#363d4a'}],180);
      systemButton(16);
    }
    // Handle a contact even if Safari consumes the click when a browser or
    // system gesture interrupts the tap. Keep click for keyboard activation.
    button.addEventListener('pointerdown',event=>{
      if(button.disabled||event.pointerType!=='touch'||!event.isPrimary)return;
      const now=performance.now();
      if(now-directAt<80)return;
      pointerAt=directAt=now;
      activate();
    });
    button.addEventListener('touchstart',event=>{
      if(button.disabled)return;
      event.preventDefault();
      const now=performance.now();
      if(now-pointerAt<80)return;
      directAt=now;
      activate();
    },{passive:false});
    button.onclick=()=>{
      if(performance.now()-directAt>=700)activate();
    };
  }

  function phoneControls(){
    return !tvPlayers&&(navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches);
  }

  function duelRuntime(core,room,playLease) {
    const inputs=[],frames=[];
    const capacity=room.buffer??4,online=capacity>4;
    let frame=0,submitted=0,pending=0,ready=false,busy=false,closed=false;
    let buffering=online,roundTrip=85,lastFrameAt=performance.now(),issue='',nextRequest=0;
    const paused=()=>!ready||buffering||performance.now()-lastFrameAt>350;

    async function exchange() {
      busy=true;
      const ack=frame,sent=performance.now();
      try {
        const result=await apiRequest('duel',{
          action:'frames',code:room.code,lease:playLease,ack,start:submitted,
          inputs:inputs.slice(submitted-ack),
        },{signal:AbortSignal.timeout(online?2500:1200)});
        if(closed)return;
        if(online)roundTrip=.75*roundTrip+.25*(performance.now()-sent);
        ready=result.ready;
        submitted=result.accepted;
        frames.splice(0,frames.length,...result.frames.slice(frame-ack));
        if(frames.length)lastFrameAt=performance.now();
      }catch(error){
        if(error.status&&error.status<500){
          issue=error.message;
          ready=false;
          closed=true;
          core.silence();
          apiRequest('duel',{action:'leave',code:room.code}).catch(()=>{});
        }
      }finally{busy=false;}
    }

    return {
      frameMs:core.frameMs,
      step(mask){
        if(closed)return;
        const now=performance.now();
        pending|=mask;
        if(inputs.length<capacity){
          inputs.push(pending);
          pending=0;
        }
        if(!busy&&now>=nextRequest){
          nextRequest=now+(ready?18:online?95:200);
          exchange();
        }
        if(!ready)return;
        if(online){
          if(!frames.length&&now-lastFrameAt>350)buffering=true;
          if(buffering){
            const minimum=Math.min(capacity-4,Math.max(4,Math.ceil((roundTrip+34)/core.frameMs)));
            if(frames.length<minimum)return;
            buffering=false;
          }
        }
        if(!frames.length)return;
        const [first,second]=frames.shift();
        core.step(first,second);
        frame++;inputs.shift();
      },
      flush:core.flush,
      isPaused:paused,
      status(){
        if(issue)return issue;
        if(!ready)return 'Код '+room.code+' · ждём соперника';
        if(paused())return 'Синхронизация. Бой на паузе.';
        return 'Игрок '+(room.slot+1);
      },
      releaseInput(){pending=0;core.releaseInput();},
      silence:core.silence,
      dispose(){
        closed=true;
        core.dispose();
        apiRequest('duel',{action:'leave',code:room.code}).catch(()=>{});
      },
    };
  }

  function openDuelLobby(game, panel) {
    playerElement('h2','Играть вдвоём',panel);
    const online=window.location?.protocol==='https:';
    const address=online?'этот внешний адрес':'этот домашний адрес';
    playerElement('p','Откройте '+address+' на обоих телефонах и войдите в разные профили.',panel).className='hint';
    playerElement('p','Игрок 1 открывает START GAME и выбирает Mortal Kombat. На экране выбора бойцов Игрок 2 нажимает START.',panel).className='hint';
    const code=playerElement('input','',panel);
    code.placeholder='Код комнаты';code.maxLength=6;code.autocomplete='off';
    code.setAttribute('aria-label','Код комнаты');
    const status=playerElement('p','',panel);
    status.setAttribute('role','status');
    const player=activePlayer.id;
    const enter=async action=>{
      create.disabled=join.disabled=true;
      try{
        await apiRequest('duel');
        const room=await apiRequest('duel',{action,code:code.value.trim().toUpperCase(),engine:'arena-wide-v1'});
        if(activePlayer?.id!==player||!panel.contains(create)){
          apiRequest('duel',{action:'leave',code:room.code}).catch(()=>{});
          return;
        }
        await open(game.id,room);
        if(phase!=='player-mario')apiRequest('duel',{action:'leave',code:room.code}).catch(()=>{});
      }catch(error){status.textContent=error.message;}
      finally{create.disabled=join.disabled=false;}
    };
    const create=playerButton(panel,'Создать комнату',()=>enter('create'));
    const join=playerButton(panel,'Войти по коду',()=>enter('join'));
  }

  async function loadGame() {
    if(loading||!screenOpen)return;
    unlockAudio();pause('Готовим уровень…');
    loading=true;const current=++generation,player=owner,previousLease=lease;
    await saveState();
    if(current!==generation||!screenOpen||activePlayer?.id!==player)return;
    startButton.disabled=true;pauseButton.disabled=true;
    try {
      const sega=currentGame.platform==='sega';
      const render=sega?null:window.bunnyReplay.createRenderer(canvas,{deferred:true});
      frameRender=render;
      const widePhone=sega&&phoneControls();
      const next=sega?await window.bunnyReplay.manualGenesis(currentGame.id,canvas,widePhone,duel?.engine)
        :currentGame.id==='mario'?await window.bunnyReplay.manual(null,render)
        :await window.bunnyReplay.manualGame(currentGame.id,render);
      if(!next||current!==generation||activePlayer?.id!==player||!screenOpen){
        next?.dispose?.();
        return;
      }
      runtime?.dispose?.();
      runtime=next;
      const saved=duel?null:await checkpoint('get');if(current!==generation)return;
      let recovered=false;
      if(saved?.version===1&&(!saved.gameId?currentGame.id==='mario':saved.gameId===currentGame.id)){
        try{runtime.restore(saved.state);}catch(error){
          if(currentGame.id==='desert-demolition'&&error.restoreFailed&&!saveSlot){
            // Leave the original checkpoint in place when it cannot boot.
            saveSlot=':recovered';
            const replacement=await checkpoint('get');
            if(current!==generation)return;
            if(replacement?.version===1&&replacement.gameId===currentGame.id)
              try{runtime.restore(replacement.state);}catch{}
            else recovered=true;
          }
        }
      }
      await leaseOperations;
      if(current!==generation||!screenOpen)return;
      const sent=performance.now();
      const result=await apiRequest('mario',previousLease?{action:'heartbeat',id:previousLease}:{action:'start'});
      if(current!==generation||activePlayer?.id!==player||!screenOpen)return;
      applyLease(result,sent);startButton.hidden=true;pauseButton.disabled=false;
      if(duel)runtime=duelRuntime(runtime,duel,result.id);
      const timerOk=await syncQuotaTimer(runtime.isPaused());
      if(!timerOk||current!==generation||!screenOpen)return;
      playing=true;lastFrame=null;report('');
      if(emulatorPauseButton){emulatorPauseButton.disabled=false;emulatorPauseButton.textContent='Ⅱ';emulatorPauseButton.setAttribute('aria-label','Пауза — игра и заработанное время');emulatorPauseButton.setAttribute('aria-pressed','false');}
      pauseButton.textContent='START';pauseButton.setAttribute('aria-label',emulatorPauseButton?'START — начать игру / подтвердить':'START — начать игру или пауза');pauseButton.setAttribute('aria-pressed','false');
      if(recovered)runtime.skipIntro?.();
      frameRequest=requestAnimationFrame(tick);
      saveState();
    }catch(error){
      if(current===generation&&screenOpen){
        if(error.status===403&&lease)expire();
        else{
          const text=error.message||'Не удалось запустить игру.';
          pause(tvPlayers?text+' Нажми START, чтобы повторить.':text);
          startButton.hidden=false;startButton.disabled=false;refreshAccess();
        }
        if(error.status===401)loadPlayerSession().catch(()=>{});
      }
    }finally{if(current===generation){loading=false;startButton.disabled=false;}}
  }

  async function availableSegaGames() {
    const present=await Promise.all(segaCatalog.map(async game=>{
      if(!game.optionalRom)return true;
      try {
        const response=await fetch('assets/emulation/sega/'+game.id+'.md',{
          method:'HEAD',signal:AbortSignal.timeout(2500),
        });
        return response.ok&&Number(response.headers.get('Content-Length'))===game.size;
      }catch{return false;}
    }));
    return segaCatalog.filter((_,index)=>present[index]);
  }

  async function openLibrary() {
    if(!activePlayer)return;
    // Save and pause the old game before checking access or rendering the picker.
    if(screenOpen){await saveState();leave();}
    const version=++libraryVersion,player=activePlayer.id;
    const [allowed,availableSega]=await Promise.all([refreshAccess(),availableSegaGames()]);
    if(version!==libraryVersion||activePlayer?.id!==player)return;
    if(!canPlay(allowed)){await open();return;}
    const panel=playerScreen('🎮 Игры','Выбери приключение','player-nes-library');
    playerElement('p',allowed.admin?'Администратор · без ограничения времени':'Общий запас: '+timeAvailable(allowed),panel).className='hint';
    playerElement('p','У каждой игры своё сохранение. При переключении оставшиеся минуты сохраняются.',panel).className='hint';
    if(tvPlayers)playerElement('p','Чтобы выйти из игры, нажми START и SELECT одновременно.',panel).className='hint';
    for(const [system,catalog] of [['NES',gameCatalog],['Sega Mega Drive / Genesis',availableSega]]){
      if(!catalog.length)continue;
      playerElement('h2',system,panel);
      const grid=playerElement('div','',panel);grid.className='nes-library';
      for(const game of catalog){
        const card=playerButton(grid,'',()=>open(game.id));card.className='nes-game-card';card.dataset.game=game.id;
        const picture=playerElement('img','',card);picture.src='assets/emulation/covers/'+game.cover;picture.alt=game.title;picture.loading='lazy';picture.width=256;picture.height=240;
        playerElement('strong',game.title,card);playerElement('span',game.subtitle,card).className='nes-game-subtitle';
        if(!game.duel){
          const controls='A — '+game.a+' · B — '+game.b+(game.c?' · C — '+game.c:'');
          playerElement('span',controls,card).className='nes-game-controls';
        }
        playerElement('span',game.hint,card).className='nes-game-controls';
      }
    }
    playerButton(panel,'← К заданиям',home).className='wide';
    $('heading').scrollIntoView?.({block:'start'});
  }

  async function open(gameId, room=null, {solo=false}={}) {
    if(!activePlayer)return;
    if(screenOpen){await saveState();leave();}
    currentGame=[...gameCatalog,...segaCatalog].find(game=>game.id===gameId)||gameCatalog[0];
    const selected=currentGame,request=++libraryVersion;
    duel=room;
    unlockAudio();const player=activePlayer.id;
    const allowed=await refreshAccess();
    if(activePlayer?.id!==player||request!==libraryVersion)return;
    if(!canPlay(allowed)){
      const panel=playerScreen('🎮 Игры',allowed?'Пополни запас времени':'Проверка доступа','player-mario-access');
      if(allowed){
        playerElement('p','Пока нет заработанного времени. Любые минуты за успешную тренировку или смешанную миссию сразу доступны для игры.',panel);
        playerElement('p','Обычные тренировки дают по 1 минуте за 10 вопросов, смешанные миссии — от 10 минут. У каждой тренировки есть порог верных ответов.',panel).className='hint';
        playerButton(panel,'Начать смешанную миссию',()=>window.bunnyMarioMission.open()).className='wide';
      }else{
        playerElement('p','Не удалось проверить доступ. Нужна связь с сервером. Заработанные минуты сохраняются.',panel);
        playerButton(panel,'Проверить ещё раз',openLibrary).className='wide';
      }
      playerButton(panel,'К заданиям',home).className='wide';
      $('heading').scrollIntoView?.({block:'start'});
      return;
    }
    if(selected.duel&&!room&&!solo){
      const panel=playerScreen(selected.title,'Выбери режим игры','player-sega-mode');
      const choices=playerElement('div','',panel);choices.className='player-choices';
      const single=playerButton(choices,'1 игрок',()=>open(selected.id,null,{solo:true}));
      single.dataset.tvInitial='';
      playerButton(choices,'2 игрока',()=>{
        const lobby=playerScreen(selected.title,'','player-sega-duel');
        openDuelLobby(selected,lobby);
        const back=playerButton(lobby,'← К выбору режима',()=>open(selected.id));
        back.className='wide';back.dataset.tvBack='';
      });
      playerButton(panel,'← К играм',openLibrary).className='wide';
      return;
    }
    const panel=playerScreen('🎮 '+selected.title,'', 'player-mario');
    screenOpen=true;owner=player;generation++;timerRevision++;quotaPaused=false;frozenRemaining=0;loading=false;lease=null;runtime=null;playing=false;saveSlot='';
    $('app').classList.add('manual-playing');
    const layout=playerElement('div','',panel);
    const sega=currentGame.platform==='sega';
    const emulatorPause=selected.emulatorPause||(selected.duel&&!room);
    layout.className=sega?'manual-layout manual-layout-sega':'manual-layout';
    if(selected.sixButtonPad)layout.className+=' manual-layout-six-button';
    const left=playerElement('div','',layout);left.className='manual-side manual-left';
    clock=playerElement('p','',left);clock.id='manual-clock';
    status=playerElement('p','',left);status.id='manual-status';status.setAttribute('role','status');
    const view=playerElement('div','',layout);view.className='manual-view';
    canvas=playerElement('canvas','',view);canvas.width=256;canvas.height=240;canvas.id='manual-picture';canvas.setAttribute('aria-label',currentGame.subtitle);
    const right=playerElement('div','',layout);right.className='manual-side manual-right';
    const top=playerElement('div','',right);top.className='manual-top';
    pauseButton=playerButton(top,'START',()=>systemButton(16));pauseButton.disabled=true;pauseButton.id='manual-pause';
    if((selected.id==='desert-demolition'||selected.duel)&&phoneControls())
      bindPhoneStart(pauseButton);
    pauseButton.setAttribute('aria-label',emulatorPause?'START — начать игру / подтвердить':'START — начать игру или пауза');pauseButton.setAttribute('aria-pressed','false');
    emulatorPauseButton=null;
    if(emulatorPause){
      emulatorPauseButton=playerButton(right,'Ⅱ',async()=>{
        if(!runtime||!lease||loading)return;
        if(playing){pause('Пауза. Нажми ▶ для продолжения.');await saveState();}
        else await resume();
      });
      emulatorPauseButton.id='manual-emulator-pause';emulatorPauseButton.disabled=true;
      emulatorPauseButton.setAttribute('aria-label','Пауза — игра и заработанное время');
      emulatorPauseButton.setAttribute('aria-pressed','false');
    }
    if(!sega){
      const select=playerButton(top,'SELECT',()=>systemButton(32));select.id='manual-select';select.setAttribute('aria-label',currentGame.id==='lolo'?'SELECT — начать комнату заново, потеряв жизнь':'SELECT — выбор в оригинальном меню NES');
    }
    playerButton(left,'← К играм',openLibrary).id='manual-home';
    startButton=playerButton(left,'Повторить загрузку',()=>loadGame());startButton.id='manual-start';startButton.hidden=true;
    const pad=playerElement('div','',left);pad.className='manual-dpad mario-touch-controls';pad.setAttribute('role','group');pad.setAttribute('aria-label','Движение');
    for(const [name,mask,direction]of[['↑',8,'up'],['←',2,'left'],['↓',4,'down'],['→',1,'right']]){
      const button=playerButton(pad,name,()=>{});button.dataset.mask=mask;button.dataset.direction=direction;button.setAttribute('aria-label',({up:'Вверх',left:'Влево',down:'Вниз',right:'Вправо'})[direction]);
    }
    const actions=playerElement('div','',right);actions.className='manual-action-pad mario-touch-controls';actions.setAttribute('role','group');actions.setAttribute('aria-label','Действия');
    const buttons=sega?[['A',128,currentGame.a],['B',64,currentGame.b],['C',256,currentGame.c]]:[['B',64,currentGame.b],['A',128,currentGame.a]];
    if(selected.sixButtonPad)buttons.push(['X',512,currentGame.x],['Y',1024,currentGame.y],['Z',2048,currentGame.z]);
    for(const [name,mask,note]of buttons){
      const action=playerElement('div','',actions);action.className='manual-action manual-action-'+name.toLowerCase();
      const button=playerButton(action,name,()=>{});button.dataset.mask=mask;button.setAttribute('aria-label',name+' · '+note);
      playerElement('span',note,action).className='manual-control-note';
    }
    // Block text selection/callouts only inside the manual game, not in lessons.
    panel.oncontextmenu=panel.onselectstart=event=>{if(screenOpen)event.preventDefault();};
    bindControls(pad);bindControls(actions);bindTouchControls(panel);refreshButtons();
    if(typeof navigator.getGamepads==='function')gamepadFrame=requestAnimationFrame(pollGamepad);
    loadGame();
  }

  document.addEventListener('keydown',event=>{
    if(!screenOpen||$('manual-expiry')?.open||['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName))return;
    if(tvPlayers&&event.code==='Escape'){
      event.preventDefault();
      if(!event.repeat&&!tvExitRequested){tvExitRequested=true;openLibrary();}
      return;
    }
    if(['Escape','KeyP','Enter','ShiftLeft','ShiftRight'].includes(event.code)){
      event.preventDefault();if(!event.repeat&&!(currentGame.platform==='sega'&&event.code.startsWith('Shift')))systemButton(event.code.startsWith('Shift')?32:16);return;
    }
    const sega=currentGame.platform==='sega';
    const mask={ArrowRight:1,ArrowLeft:2,ArrowDown:4,ArrowUp:8,KeyZ:sega?128:64,KeyX:sega?64:128,KeyC:sega?256:0,KeyA:currentGame.sixButtonPad?512:0,KeyS:currentGame.sixButtonPad?1024:0,KeyD:currentGame.sixButtonPad?2048:0,Space:sega?64:128}[event.code];
    if(playing&&mask){event.preventDefault();unlockAudio();if(!keys.has(event.code))press(mask);keys.set(event.code,mask);}
  });
  document.addEventListener('keyup',event=>{if(keys.delete(event.code))event.preventDefault();});
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,event=>{
    releaseContact('pointer:'+event.pointerId,type==='pointercancel');
  },true);
  for(const type of ['touchend','touchcancel'])window.addEventListener(type,event=>{
    if(!screenOpen)return;
    reconcileTouches(event,type==='touchcancel');
    if(event.cancelable&&event.target.closest?.('#player-panel .mario-touch-controls'))event.preventDefault();
  },{capture:true,passive:false});
  document.addEventListener('selectionchange',()=>{
    if(screenOpen){const selection=window.getSelection();if(selection?.rangeCount)selection.removeAllRanges();}
  });
  window.addEventListener('blur',()=>{if(screenOpen){gamepadSystemMask=48;pause('Пауза. Нажми START.');saveState();}});
  window.addEventListener('offline',()=>{if(screenOpen){pause('Нет связи с сервером. Нажми START после восстановления связи.');saveState();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&screenOpen){gamepadSystemMask=48;pause('Пауза. Нажми START.');saveState();}});
  window.addEventListener('pagehide',()=>{if(screenOpen){pause();saveState();}});
  setInterval(()=>{if(screenOpen&&lease)heartbeat();},4000);
  setInterval(updateClock,250);
  setInterval(()=>{if(screenOpen&&playing)saveState();},15000);
  window.bunnyMario={open,openLibrary,refreshAccess,refreshButtons,isPlaying:()=>playing,
    isPaused:()=>quotaPaused||Boolean(runtime?.isPaused()),
    screenChanged(){if(screenOpen&&phase!=='player-mario')leave();},
    playerChanged(){libraryVersion++;leave();access=null;accessVersion++;refreshButtons();refreshAccess();},
  };
  refreshButtons();if(activePlayer)refreshAccess();
})();
