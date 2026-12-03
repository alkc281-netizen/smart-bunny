'use strict';

(() => {
  // One Scale2x pass keeps light rounding without the stronger doubled filter. Buffers are
  // presentation-only: NES memory, audio, collisions and controller polling stay native.
  function roundNesPixels(input,width,height,output,opaque=false) {
    const stride=width*2,alpha=opaque?0xff000000:0;
    for(let y=0;y<height;y++){
      const row=y*width,up=y?row-width:row,down=y+1<height?row+width:row;
      let dest=y*2*stride;
      for(let x=0;x<width;x++,dest+=2){
        const center=input[row+x],above=input[up+x],below=input[down+x];
        const left=input[row+(x?x-1:x)],right=input[row+(x+1<width?x+1:x)];
        if(above!==below&&left!==right){
          output[dest]=alpha|(left===above?left:center);
          output[dest+1]=alpha|(above===right?right:center);
          output[dest+stride]=alpha|(left===below?left:center);
          output[dest+stride+1]=alpha|(below===right?right:center);
        }else{
          const color=alpha|center;
          output[dest]=output[dest+1]=output[dest+stride]=output[dest+stride+1]=color;
        }
      }
    }
  }
  function createRoundedRenderer(target,{deferred=false,width=256,height=240}={}) {
    target.width=width*2;target.height=height*2;
    const ctx=target.getContext('2d'),image=ctx.createImageData(target.width,target.height);
    const output=new Uint32Array(image.data.buffer);
    const pending=deferred?new Uint32Array(width*height):null;
    let dirty=false,pendingCaption=null;
    function draw(buffer,caption){
      roundNesPixels(buffer,width,height,output,true);
      ctx.putImageData(image,0,0);
      paintNativeTranslation(ctx,caption);
    }
    const render=(buffer,caption=null)=>{if(deferred){pending.set(buffer);pendingCaption=caption;dirty=true;}else draw(buffer,caption);};
    // Catch-up frames still run at native speed, but only the latest image is filtered.
    render.flush=()=>{if(dirty){dirty=false;draw(pending,pendingCaption);}};
    return render;
  }
  const kirbyRussianAbilities=Object.freeze([["ОГОНЬ","Нажимай B, чтобы выдыхать пламя и поджигать врагов перед Кирби."],["ИСКРА","Нажми B: электрический разряд вокруг Кирби поразит приблизившихся врагов."],["БУМЕРАНГ","Нажми B, чтобы бросить острый бумеранг. Он летит вперёд и возвращается к Кирби."],["МЕЧ","Нажимай B, чтобы атаковать мечом. Попробуй ударить и во время прыжка!"],["ОГНЕННЫЙ ШАР","Нажми B: Кирби превратится в огненный шар и стремительно полетит вперёд."],["ЛАЗЕР","Нажми B, чтобы выстрелить лазером. Луч отражается от наклонных поверхностей."],["МИКРОФОН","Нажми B, чтобы оглушить врагов мощным голосом. Способность можно использовать три раза."],["КОЛЕСО","Нажми B, чтобы стать быстрым колесом. Меняй направление стрелками. Нажми B ещё раз, чтобы остановиться."],["МОЛОТ","Нажимай B, чтобы бить молотом. Используй его на земле и в прыжке!"],["ЗОНТИК","Нажми B, чтобы ударить зонтиком. Раскрытый зонтик помогает плавно опускаться после прыжка."],["СОН","Кирби заснул! Немного подожди: он проснётся и снова сможет двигаться."],["ИГЛЫ","Нажми B, чтобы покрыться иглами. Приблизившиеся враги получат укол!"],["ЛЁД","Нажми B, чтобы выдыхать ледяной воздух и замораживать врагов. Ледяные глыбы можно толкать."],["ЗАМОРОЗКА","Нажми B: морозная сила вокруг Кирби заморозит близких врагов."],["СУПЕРПРЫЖОК","Нажми B, чтобы взлететь очень высоко и поразить врагов на пути вверх."],["ЛУЧ","Нажми B, чтобы атаковать врагов перед собой энергетическим лучом."],["КАМЕНЬ","Нажми B, чтобы стать тяжёлым камнем и упасть на врагов. Ещё одно нажатие B вернёт обычный облик."],["МЯЧ","Нажми B, чтобы стать упругим мячом. Отскакивай от земли и старайся прыгнуть повыше!"],["СМЕРЧ","Нажми B, чтобы превратиться в смерч. Двигайся к врагам и поднимайся в воздух!"],["ВЗРЫВ","Нажми B, чтобы устроить мощный взрыв и поразить врагов на экране. Эта сила используется один раз."],["СВЕТ","Нажми B, чтобы осветить тёмную комнату. Осмотрись: там может скрываться что-нибудь полезное!"],["БРОСОК НАЗАД","Кирби освоил борцовский приём — бросок назад. Захвати противника и продемонстрируй свою силу!"],["БРОСОК","Захвати врага и брось его, словно звезду! Используй одного противника, чтобы победить остальных."],["ЛЕТАЮЩАЯ ТАРЕЛКА","Удерживай B для зарядки, затем отпусти. У этой способности четыре разных способа атаки!"],["ЗВЁЗДНЫЙ ЖЕЗЛ","Последний рывок! Стреляй звёздами, чтобы победить последнего врага!"]].map(entry=>Object.freeze(entry)));
  const kirbyRussianNormal=Object.freeze(["ОБЫЧНЫЙ","Нажми ↓, когда у Кирби во рту враг, чтобы скопировать его особую способность!"]);
  const kirbyRussianTutorial=Object.freeze(Object.fromEntries([["Here is the famous", "Это Кирби — знаменитый герой Страны мечты!"], ["Right or Left makes", "← и → — ходьба. Двойное нажатие в сторону — бег!"], ["Press the A Button,", "Нажми A, чтобы Кирби подпрыгнул."], ["Slide by pressing", "Удерживай ↓ и нажми A, чтобы выполнить подкат."], ["Press Up and Kirby", "Нажми ↑: Кирби надуется и сможет лететь над препятствиями."], ["The B Button makes", "Удерживай B, чтобы втягивать врагов."], ["Press Down to eat", "Нажми ↓, чтобы проглотить втянутого врага."], ["Kirby can then take", "Кирби может скопировать особую способность врага!"], ["Hit Select to drop", "Нажми SELECT, чтобы отказаться от способности."], ["When a big enemy is", "Победи большого врага, а затем проглоти его!"], ["Kirby has lots of", "У Кирби много приёмов. Попробуй их все!"], ["That's it! See you", "Вот и всё! До встречи в игровом мире!"]]));
  function kirbyTutorialCaption(nes) {
    const m=nes.cpu.mem,ppu=nes.ppu;
    // The native how-to-play demonstration uses room $0138 and a wide lower
    // message frame. Normal gameplay can retain these off-screen nametable tiles.
    if(m[0x55e]!==0x38||m[0x55f]!==1||m[0x37]!==255)return null;
    const tiles=ppu.nameTable[1].tile;
    if(tiles[23*32+2]!==0x85||tiles[23*32+30]!==0x8c)return null;
    let line='';
    for(let i=24*32+4;i<24*32+30;i++){
      const c=tiles[i];
      line+=c>=0x40&&c<=0x59?String.fromCharCode(c+33):c>=0x5a&&c<=0x73?String.fromCharCode(c-25):c===0x74?'!':c===0x75?"'":c===0x76?',':c===0x81?' ':'?';
    }
    const text=kirbyRussianTutorial[line.trim()];
    if(!text)return null;
    const background=ppu.buffer[190*256+32]&0xffffff;
    // Skip the native fade/blank frame rather than painting over another scene.
    if(background===0||background===(ppu.buffer[0]&0xffffff)
      ||background!==(ppu.buffer[190*256+232]&0xffffff))return null;
    return {kind:'kirby-tutorial',text,background};
  }
  function paintKirbyTutorial(ctx,caption) {
    const c=caption.background;
    ctx.save();ctx.scale(2,2);
    ctx.fillStyle=`rgb(${c&255},${c>>8&255},${c>>16&255})`;
    ctx.fillRect(24,190,208,32);
    ctx.fillStyle='#693600';ctx.font='9px system-ui, sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    const lines=[];let line='';
    for(const word of caption.text.split(' ')){
      const next=line?line+' '+word:word;
      if(line&&ctx.measureText(next).width>202){lines.push(line);line=word;}else line=next;
    }
    if(line)lines.push(line);
    const gap=lines.length>2?10:14,top=206-(lines.length-1)*gap/2;
    for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],128,top+i*gap,202);
    ctx.restore();
  }
  function kirbyCaption(nes) {
    const m=nes.cpu.mem,free=new Set();let slot=m[0x6034];
    for(let n=0;slot<32&&n<32&&!free.has(slot);n++){free.add(slot);slot=m[0x6320+slot];}
    // Only paint the finished native ability-help page, never its fade/transition.
    for(let i=0;i<32;i++){
      const pc=m[0x6380+i]|m[0x63a0+i]<<8;
      if(!free.has(i)&&m[0x63c0+i]===0x38&&(pc===0xaff3||pc===0xb016)){
        const ability=m[0x5e3],entry=ability>=26?kirbyRussianNormal:kirbyRussianAbilities[ability];
        return entry?{kind:'kirby-help',ability,title:entry[0],text:entry[1]}:null;
      }
    }
    return kirbyTutorialCaption(nes);
  }
  function paintNativeTranslation(ctx,caption) {
    if(caption?.kind==='kirby-tutorial'){paintKirbyTutorial(ctx,caption);return;}
    if(caption?.kind!=='kirby-help')return;
    ctx.save();ctx.scale(2,2);
    // Keep the native border, icons and character illustration in their original positions.
    ctx.fillStyle='#ffffff';ctx.fillRect(88,23,80,10);ctx.fillRect(40,43,176,91);
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle='#b51e00';
    ctx.font='bold 8px Georgia, serif';
    if(ctx.measureText(caption.title).width>76)ctx.font='bold 6.5px Georgia, serif';
    ctx.fillText(caption.title,128,28,76);
    ctx.fillStyle='#151515';ctx.textAlign='left';ctx.font='9px system-ui, sans-serif';
    const lines=[];let line='';
    for(const word of caption.text.split(' ')){
      const next=line?line+' '+word:word;
      if(line&&ctx.measureText(next).width>162){lines.push(line);line=word;}else line=next;
    }
    if(line)lines.push(line);
    const step=lines.length>5?11.5:14;
    const top=88-(lines.length-1)*step/2;
    for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],46,top+i*step);
    ctx.restore();
  }

  function fixKirbySpriteTiles(nes) {
    const ppu=nes.ppu,original=ppu.renderSpritesPartially;
    // JSNES 2.1.0 subtracts one twice for odd 8x16 tile IDs. Keep the fix
    // local to verified games; CPU, mapper, OAM and serialized checkpoints stay native.
    ppu.renderSpritesPartially=function(start,count,priority){
      if(this.f_spriteSize!==1)return original.call(this,start,count,priority);
      if(this.f_spVisibility!==1)return;
      for(let scan=Math.max(0,start);scan<Math.min(240,start+count);scan++){
        const base=scan*32;
        for(let i=0;i<this.scanlineSpriteCount[scan];i++){
          const offset=base+i*4,oam=this.scanlineSecondaryOAM;
          const y=oam[offset]+1,tile=oam[offset+1],attr=oam[offset+2],x=oam[offset+3];
          const row=scan-y,vertical=(attr>>7)&1;
          if(row<0||row>=16||((attr>>5)&1)!==priority)continue;
          const half=row>>3,part=vertical?1-half:half;
          const pattern=(tile&1)*256+(tile&0xfe);
          this.ptTile[pattern+part].render(this.buffer,0,row&7,8,(row&7)+1,
            x,y+half*8,(attr&3)*4,this.sprPalette,(attr>>6)&1,vertical,i,this.pixrendered);
          this.nes.mmap.latchAccess((tile&1)*0x1000+(tile&0xfe)*16+8);
          this.nes.mmap.latchAccess((tile&1)*0x1000+((tile&0xfe)+1)*16+8);
        }
      }
    };
  }

  const replayFrameMs = 1000 / 60.0988138974405;
  const assets = 'assets/emulation/';
  const levelTitle=level=>`${Math.floor(level/4)+1}-${level%4+1}`;
  let routeManifest;
  function romSignature(bytes){let hash=2166136261;for(const byte of bytes)hash=Math.imul(hash^byte,16777619)>>>0;return hash.toString(16).padStart(8,'0');}
  async function loadRouteManifest(){
    if(!routeManifest)routeManifest=fetch(assets+'routes/manifest.json',{cache:'no-cache'}).then(response=>{if(!response.ok)throw Error('Маршруты недоступны. Проверь соединение.');return response.json();}).catch(error=>{routeManifest=null;throw error;});
    return routeManifest;
  }
  async function loadRoutePacket(record,folder='routes/'){
    let response;
    if(typeof DecompressionStream==='function'){
      response=await fetch(assets+folder+record.compressed);
      if(!response.ok)throw Error('Не удалось загрузить маршрут.');
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }
    response=await fetch(assets+folder+record.file);
    if(!response.ok)throw Error('Не удалось загрузить маршрут.');
    return response.json();
  }
  function expandRuns(runs,maximum,limit){
    if(!Array.isArray(runs))throw Error('Некорректный маршрут.');
    const values=[];
    for(const pair of runs){if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||pair[0]<1||!Number.isInteger(pair[1])||pair[1]<0||pair[1]>maximum||values.length+pair[0]>limit)throw Error('Некорректный маршрут.');for(let i=0;i<pair[0];i++)values.push(pair[1]);}
    return values;
  }
  const levelSelect = $('nes-level');
  const progressLabel = $('nes-caption');
  const status = $('nes-status');
  const romInput = $('nes-rom');
  const screen = $('nes-screen');
  const stage = $('mario-stage');
  const toggle = $('nes-toggle');
  const setup = $('nes-setup');
  const canvas = $('nes-picture');
  const context = canvas.getContext('2d');
  if (!context) return;

  const paint = createRoundedRenderer(canvas);
  let dependencies;
  let rom;
  const verifiedLevels = new Map();
  let verified;
  let session;
  let target = 0;
  let frame = 0;
  let lastFrame = null;
  let frameRequest = 0;
  let chosen = false;
  let marioTheme = false;
  let loadVersion = 0;
  let currentCompleted = 0;
  let currentTotal = 0;
  let manualActive = false;
  let effectsBus;
  let nextAudioTime = 0;
  const effectSources = new Set();
  let sampleCount = 0;
  const leftSamples = new Float32Array(4096);
  const rightSamples = new Float32Array(4096);
  // Discovery clips run in another NES instance. The learning route stays intact.
  const secrets = [
    {id:'oneup11',level:0,title:'Скрытый гриб 1‑UP',hint:'1‑1 · После четвёртой трубы прыгни под невидимым блоком. Зелёный гриб добавит жизнь.',proof:'life'},
    {id:'coins11',level:0,title:'Комната с монетами',hint:'1‑1 · Встань на четвёртую трубу и нажми вниз. Собери монеты и выйди через правую трубу.',proof:'room'},
    {id:'oneup12',level:1,title:'Гриб над шестью монетами',hint:'1‑2 · Над площадкой с шестью монетами спрятан блок с зелёным грибом 1‑UP.',proof:'reveal'},
    {id:'mushroom13',level:2,title:'Бонус на высоте',hint:'1‑3 · Из блока на высокой площадке можно достать супергриб. Он превращает маленького Марио в большого.',proof:'grow'},
    {id:'coins14',level:3,title:'Невидимые монеты в замке',hint:'1‑4 · В просторном зале прыгай под невидимыми блоками: в них спрятаны монеты.',proof:'coins'},
    {id:'oneup21',level:4,title:'Гриб над невидимой ступенькой',hint:'2‑1 · Два скрытых блока ведут к 1‑UP. Гриб появляется после 21 монеты на 1‑3 или продолжения игры.',proof:'life'},
    {id:'cloud21',level:4,title:'Лоза к облачным монетам',hint:'2‑1 · Найди лозу в верхнем кирпиче, поднимись по ней и прыгни на движущуюся платформу за монетами.',proof:'cloud'},
    {id:'coins21',level:4,title:'Подземный запас монет',hint:'2‑1 · После лозы есть труба в монетную комнату. Собери монеты и выйди через правую трубу.',proof:'roomCoins'},
  ];
  const discoveryKey='bunny-mario-discoveries';
  const secretCache=new Map();
  let secretEpoch=0,secretRun=null,secretAttempted=false;
  const secretNotice=$('nes-secret-notice'),secretText=$('nes-secret-text');
  const secretsButton=$('nes-secrets'),secretDialog=$('nes-secret-dialog');
  const secretList=$('nes-secret-list'),secretViewer=$('nes-secret-viewer');
  const secretCanvas=$('nes-secret-picture');
  const paintSecret=createRoundedRenderer(secretCanvas);

  function discoveries(){
    try {const ids=JSON.parse(readPlayerPreference(discoveryKey,'[]'));return new Set(Array.isArray(ids)?ids.filter(id=>secrets.some(s=>s.id===id)):[]);}catch{return new Set();}
  }
  function refreshSecrets(){
    secretsButton.textContent=`📖 Секреты Марио · ${discoveries().size}/${secrets.length}`;
    secretsButton.disabled=currentTotal>0&&currentCompleted<currentTotal;
  }
  function rememberSecret(id,owner){
    if(!owner||activePlayer?.id!==owner)return;
    const found=discoveries();if(found.has(id))return;
    found.add(id);savePlayerPreference(discoveryKey,JSON.stringify([...found]));refreshSecrets();
  }
  function secretLive(run){
    return secretRun===run&&run.epoch===secretEpoch&&activePlayer?.id===run.owner&&!manualActive
      &&(run.inline?chosen&&marioTheme&&currentTotal>0&&currentCompleted<currentTotal:secretDialog.open);
  }
  function cancelSecret(restore=true){
    secretEpoch++;
    if(secretRun?.request)cancelAnimationFrame(secretRun.request);
    secretRun=null;secretNotice.hidden=true;stopEffectsPlayback();lastFrame=null;
    if(restore&&session&&verified){paint(frame===0?verified.startImage:session.nes.ppu.buffer);updateCaption();schedulePlayback();}
  }
  async function prepareSecret(record,engine,bytes,run){
    if(secretCache.has(record.id))return secretCache.get(record.id);
    const packet=await loadRoutePacket({file:record.id+'.json',compressed:record.id+'.json.gz'},'secrets/');
    if(!secretLive(run))return null;
    if(packet.version!==1||packet.id!==record.id||packet.level!==levelTitle(record.level)||packet.proof!==record.proof||packet.romSignature!==romSignature(bytes))throw Error('Эпизод не подходит к этому файлу игры.');
    const buttons=expandRuns(packet.inputs,255,900),picture=expandRuns(packet.startImage,0xffffff,256*240);
    if(!Number.isInteger(packet.end)||packet.end<1||buttons.length!==packet.end+1||picture.length!==256*240)throw Error('Неполный эпизод.');
    const probe=makeSession(engine,bytes,()=>{},()=>{});probe.restore(packet.startState,buttons[0]);
    const m=probe.nes.cpu.mem,before={lives:m[0x75a],coins:m[0x75e],status:m[0x756],area:m[0x750]};let reveal=false,room=false,underground=false,cloud=false,vine=false,deadline=performance.now()+8;
    for(let i=1;i<buttons.length;i++){
      if(!secretLive(run))return null;
      probe.step(buttons[i]);
      if(m[0x75f]!==Math.floor(record.level/4)||m[0x75c]!==record.level%4||m[0x770]!==1||[4,5,11].includes(m[0xe]))throw Error('Эпизод не прошёл проверку.');
      reveal ||=m[0x39]===3&&m[0x1b]===46&&m[0x14]!==0;room ||=m[0x750]!==before.area;underground ||=m[0x74e]===2;cloud ||=m[0x743]>0&&m[0x772]===3&&m[0xe]===8;vine ||=m[0x399]>0&&m[0x1b]===47&&m[0x1d]===3;
      if(performance.now()>deadline){await new Promise(resolve=>setTimeout(resolve,0));deadline=performance.now()+8;}
    }
    const coins=(m[0x75e]-before.coins+100)%100;
    const valid=record.proof==='life'?reveal&&m[0x75a]===before.lives+1:record.proof==='room'?room&&m[0x750]===before.area&&coins>=10:record.proof==='roomCoins'?underground&&m[0x74e]===1&&m[0xe]===8&&coins>=8:record.proof==='cloud'?cloud&&vine&&coins>=7:record.proof==='reveal'?reveal:record.proof==='grow'?m[0x756]>before.status:coins>=3;
    if(!valid)throw Error('Бонус не подтверждён в эмуляторе.');
    const result={packet,buttons,picture};secretCache.set(record.id,result);return result;
  }
  async function startSecret(record,inline){
    cancelSecret(false);stopPlayback();
    const run={record,inline,owner:activePlayer?.id,epoch:secretEpoch,request:0,frame:0,last:null,runtime:null};secretRun=run;
    const label=inline?secretText:$('nes-secret-viewer-text');
    label.textContent=record.hint+' Готовим показ…';
    if(inline)secretNotice.hidden=false;else secretViewer.hidden=false;
    try {
      const bytes=rom||new Uint8Array(await readHomeRom()),engine=await loadReplayEngine();
      validateRomHeader(bytes);
      if(!secretLive(run))return;
      const data=await prepareSecret(record,engine,bytes,run);
      if(!data||!secretLive(run))return;
      rom=bytes;run.data=data;
      const render=inline?paint:paintSecret;
      run.runtime=makeSession(engine,bytes,render,recordSample);run.runtime.restore(data.packet.startState,data.buttons[0]);isolateEffects(run.runtime.nes);render(data.picture);
      label.textContent=record.hint;
      run.request=requestAnimationFrame(now=>advanceSecret(run,now));
    }catch(error){
      if(secretRun!==run)return;
      cancelSecret();
      if(!inline)$('nes-secret-viewer-text').textContent=error.message||'Не удалось показать секрет.';
      // A missing optional episode must never block the next learning question.
    }
  }
  function advanceSecret(run,now){
    run.request=0;
    if(!secretLive(run)){if(secretRun===run)cancelSecret();return;}
    if(document.hidden||phase==='settings'||phase==='show'){run.last=null;stopEffectsPlayback();}
    else {
      const count=run.last===null?0:Math.min(3,Math.floor((now-run.last)/replayFrameMs));
      if(run.last===null)run.last=now+900; // Read the hint before the action starts.
      if(count>0){
        run.last=Math.max(now-2*replayFrameMs,run.last+count*replayFrameMs);sampleCount=0;
        for(let i=0;i<count&&run.frame<run.data.packet.end;i++)run.runtime.step(run.data.buttons[++run.frame]);
        playEffectSamples();
      }
      if(run.frame===run.data.packet.end){
        if(run.inline){rememberSecret(run.record.id,run.owner);cancelSecret();}
        else {$('nes-secret-viewer-text').textContent=run.record.hint+' Показ завершён.';secretRun=null;stopEffectsPlayback();}
        return;
      }
    }
    run.request=requestAnimationFrame(next=>advanceSecret(run,next));
  }
  function maybeShowSecret(){
    if(secretAttempted||manualActive||!chosen||!marioTheme||!session||!activePlayer||currentTotal<2||currentCompleted<Math.min(5,Math.floor(currentTotal/2))||currentCompleted>=currentTotal)return;
    const candidates=secrets.filter(s=>s.level===Number(levelSelect.value));if(!candidates.length)return;
    secretAttempted=true;
    const found=discoveries(),record=candidates.find(s=>!found.has(s.id))||candidates[currentTotal% candidates.length];
    void startSecret(record,true);
  }
  secretsButton.onclick=()=>{
    if(currentTotal>0&&currentCompleted<currentTotal)return;
    cancelSecret();secretList.replaceChildren();secretViewer.hidden=true;
    const found=discoveries();
    for(const record of secrets){
      const button=playerButton(secretList,`${found.has(record.id)?'▶':'🔒'} ${levelTitle(record.level)} · ${record.title}`,()=>{ensureAudio();void startSecret(record,false);});button.disabled=!found.has(record.id);
    }
    secretDialog.showModal();
  };
  $('nes-secret-skip').onclick=()=>cancelSecret();
  $('nes-secret-close').onclick=()=>secretDialog.close();
  secretDialog.addEventListener('close',()=>cancelSecret());
  refreshSecrets();

  function loadEngine() {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = assets + 'jsnes-2.1.0.min.js';
      script.onload = () => window.jsnes ? resolve(window.jsnes) : reject(Error('Эмулятор не загрузился.'));
      script.onerror = () => { script.remove(); reject(Error('Эмулятор доступен по домашнему адресу игры.')); };
      document.head.append(script);
    });
  }

  function loadReplayEngine() {
    if (!dependencies) {
      const engine = window.jsnes ? Promise.resolve(window.jsnes) : loadEngine();
      dependencies = engine.catch(error => { dependencies=null; throw error; });
    }
    return dependencies;
  }

  function makeSession(engine,rom,render,onAudioSample,mirrorControls=false) {
    const nes = new engine.NES({onFrame:render,onAudioSample,onStatusUpdate:()=>{},sampleRate:44100});
    nes.loadROM(rom);
    const directions = ['RIGHT','LEFT','DOWN','UP','START','SELECT','B','A']
      .map(name => engine.Controller['BUTTON_'+name]);
    let previous = 0;
    return {
      nes,
      restore(state,buttons) {
        nes.fromJSON(structuredClone(state));
        for(let i=0;i<directions.length;i++){
          nes[buttons&(1<<i)?'buttonDown':'buttonUp'](1,directions[i]);
          if(mirrorControls)nes[buttons&(1<<i)?'buttonDown':'buttonUp'](2,directions[i]);
        }
        previous=buttons;
      },
      release() { for(const button of directions){nes.buttonUp(1,button);if(mirrorControls)nes.buttonUp(2,button);}previous=0; },
      step(buttons) {
        for (let i=0;i<8;i++) {
          const mask=1<<i;
          if ((buttons&mask)===(previous&mask)) continue;
          nes[buttons&mask?'buttonDown':'buttonUp'](1,directions[i]);
          // In manual two-player mode the same screen pad controls whoever is
          // taking their turn. The ROM still decides which player is active.
          if(mirrorControls)nes[buttons&mask?'buttonDown':'buttonUp'](2,directions[i]);
        }
        previous=buttons;
        nes.frame();
      },
    };
  }

  function isolateEffects(nes) {
    const apu=nes.papu;
    const sample=apu.sample;
    // The SMB sound engine uses these RAM buffers to give effects priority over music.
    // Its triangle and DMC channels never carry effects.
    const square1Left=apu.stereoPosLSquare1, square1Right=apu.stereoPosRSquare1;
    const square2Left=apu.stereoPosLSquare2, square2Right=apu.stereoPosRSquare2;
    const noiseLeft=apu.stereoPosLNoise, noiseRight=apu.stereoPosRNoise;
    apu.stereoPosLTriangle=apu.stereoPosRTriangle=apu.stereoPosLDMC=apu.stereoPosRDMC=0;
    apu.prevSampleL=apu.prevSampleR=apu.square_table[0]+apu.tnd_table[0]-apu.dcValue;
    apu.smpAccumL=apu.smpAccumR=0;
    apu.sample=function () {
      const ram=nes.cpu.mem;
      const square1=ram[0xf1] || ram[0x07b2];
      const square2=ram[0xf2];
      const noise=ram[0xf3];
      this.stereoPosLSquare1=square1 ? square1Left : 0;
      this.stereoPosRSquare1=square1 ? square1Right : 0;
      this.stereoPosLSquare2=square2 ? square2Left : 0;
      this.stereoPosRSquare2=square2 ? square2Right : 0;
      this.stereoPosLNoise=noise ? noiseLeft : 0;
      this.stereoPosRNoise=noise ? noiseRight : 0;
      sample.call(this);
    };
  }

  function setEffectsVolume(value) {
    if (effectsBus) effectsBus.gain.value=value;
  }

  function recordSample(left,right) {
    if (sampleCount>=leftSamples.length) return;
    leftSamples[sampleCount]=left;
    rightSamples[sampleCount++]=right;
  }

  function stopEffectsPlayback() {
    for (const source of effectSources) source.stop();
    effectSources.clear();
    nextAudioTime=0;
  }

  function playEffectSamples(sampleRate=44100) {
    if (!sampleCount || !audioCtx || audioCtx.state!=='running') return;
    if (!effectsBus) {
      effectsBus=audioCtx.createGain();
      effectsBus.connect(audioCtx.destination);
      setEffectsVolume(mute ? 0 : fxVolume);
    }
    const buffer=audioCtx.createBuffer(2,sampleCount,sampleRate);
    buffer.copyToChannel(leftSamples.subarray(0,sampleCount),0);
    buffer.copyToChannel(rightSamples.subarray(0,sampleCount),1);
    const now=audioCtx.currentTime;
    if (nextAudioTime>now+.10) stopEffectsPlayback();
    if (nextAudioTime<=now) nextAudioTime=now+.025;
    const source=audioCtx.createBufferSource();
    source.buffer=buffer;
    source.connect(effectsBus);
    source.onended=()=>{
      effectSources.delete(source);
      source.disconnect();
    };
    effectSources.add(source);
    source.start(nextAudioTime);
    nextAudioTime+=buffer.duration;
  }

  function validateRomHeader(rom) {
    const expected = [0x4e,0x45,0x53,0x1a,2,1];
    if (rom.length < 40976 || expected.some((byte,i) => rom[i]!==byte)
        || (rom[6]&0xf4) || (rom[7]&0xf0)) {
      throw Error('Нужен оригинальный файл Super Mario Bros. (World/USA–Japan) в формате .nes.');
    }
  }

  async function verifyRoute(engine,rom,level,version) {
    if(!Number.isInteger(level)||level<0||level>31)throw Error('Выберите уровень от 1-1 до 8-4.');
    const manifest=await loadRouteManifest();
    if(manifest.version!==1||manifest.romSignature!==romSignature(rom))throw Error('Этот маршрут подготовлен для другого файла игры. Выберите оригинальный Super Mario Bros. (World).');
    const record=manifest.levels.find(item=>item.id===levelTitle(level));
    if(!record)throw Error('Маршрут уровня пока недоступен.');
    const packet=await loadRoutePacket(record);
    if(version!==loadVersion)return null;
    if(packet.version!==1||packet.id!==record.id||packet.romSignature!==manifest.romSignature||packet.goal!==record.goal||packet.end!==record.end||!Number.isInteger(packet.goal)||!Number.isInteger(packet.end)||packet.goal<1||packet.end<packet.goal)throw Error('Некорректный маршрут уровня.');
    const buttons=expandRuns(packet.inputs,255,20000),startImage=expandRuns(packet.startImage,0xffffff,256*240);
    if(buttons.length!==packet.end+1||startImage.length!==256*240)throw Error('Неполный маршрут уровня.');
    const probe=makeSession(engine,rom,()=>{},()=>{});
    probe.restore(packet.startState,buttons[0]);
    const matches=()=>{const m=probe.nes.cpu.mem;return m[0x075f]===Math.floor(level/4)&&m[0x075c]===level%4;};
    if(!matches()||probe.nes.cpu.mem[0x0770]!==1||probe.nes.cpu.mem[0x0e]!==8)throw Error('Неверное начало уровня.');
    let deadline=performance.now()+8;
    for(let i=1;i<buttons.length;i++){
      if(version!==loadVersion)return null;
      probe.step(buttons[i]);
      const m=probe.nes.cpu.mem;
      if(!matches()||(m[0x0770]===1&&m[0x0e]===11))throw Error('Маршрут сбился. Попробуйте загрузить уровень снова.');
      const goal=packet.goalKind==='castle'?m[0x0770]===2:m[0x0770]===1&&(m[0x0e]===4||m[0x0e]===5);
      if(i<packet.goal&&goal)throw Error('Финиш наступил раньше последнего задания.');
      if(i===packet.goal&&!goal)throw Error('Не подтверждён финиш уровня.');
      if(performance.now()>deadline){await new Promise(resolve=>setTimeout(resolve,0));deadline=performance.now()+8;}
    }
    const m=probe.nes.cpu.mem;
    if(packet.goalKind==='castle' ? !(m[0x0770]===2&&m[0x0772]===4) : !(m[0x0770]===1&&m[0x0e]===5))throw Error('Не подтверждено завершение уровня.');
    return {engine,rom,buttons,start:0,startState:packet.startState,startImage,flag:packet.goal,end:packet.end};
  }

  async function bootManualLevel(runtime,level,version){
    if(!Number.isInteger(level)||level<0||level>31)throw Error('Выберите уровень от 1-1 до 8-4.');
    const world=Math.floor(level/4),number=level%4;
    for(let i=0;i<120;i++){runtime.step(0);if(runtime.nes.cpu.mem[0x0770]===0&&runtime.nes.cpu.mem[0x0772]===3)break;}
    const m=runtime.nes.cpu.mem;
    if(m[0x0770]!==0||m[0x0772]!==3)throw Error('Не удалось открыть оригинальное меню NES.');
    const area=[0,1,3,4].includes(world)&&number>=2?number+1:number;
    m[0x075f]=m[0x0766]=world;m[0x075c]=m[0x0763]=number;m[0x0760]=m[0x0767]=area;
    runtime.step(16);
    let deadline=performance.now()+8;
    for(let i=0;i<1000;i++){
      if(version!==loadVersion||!manualActive)return false;
      runtime.step(0);
      if(m[0x0770]===1&&m[0x0772]===3&&m[0x0e]===8&&m[0x075f]===world&&m[0x075c]===number){runtime.release();return true;}
      if(performance.now()>deadline){await new Promise(resolve=>setTimeout(resolve,0));deadline=performance.now()+8;}
    }
    throw Error('Не удалось запустить уровень '+levelTitle(level)+'.');
  }

  function stopPlayback() {
    if(frameRequest)cancelAnimationFrame(frameRequest);
    frameRequest=0;
    lastFrame=null;
    stopEffectsPlayback();
  }

  function updateCaption() {
    progressLabel.textContent=currentTotal>0 && currentCompleted===currentTotal && frame===verified?.end
      ? 'Финиш!' : frame>=target ? 'Ждёт задания' : 'Марио бежит';
  }

  function schedulePlayback() {
    // Waiting for an answer is not elapsed emulation time. A new segment must
    // start with a fresh clock rather than catching up across the task pause.
    if (frame>=target) lastFrame=null;
    if (!secretRun && !manualActive && !frameRequest && chosen && marioTheme && session && frame<target && !document.hidden) {
      if (lastFrame===null) lastFrame=performance.now();
      frameRequest=requestAnimationFrame(advance);
    }
  }

  function advance(now) {
    frameRequest=0;
    if (secretRun || manualActive || !chosen || !marioTheme || !session || document.hidden) return;
    if (phase==='settings' || phase==='show') {
      lastFrame=null;
      stopEffectsPlayback();
      schedulePlayback();
      return;
    }
    const count=lastFrame===null?1:Math.min(3,Math.floor((now-lastFrame)/replayFrameMs));
    if (count>0) {
      lastFrame=lastFrame===null?now:Math.max(now-2*replayFrameMs,lastFrame+count*replayFrameMs);
      sampleCount=0;
      for (let i=0;i<count && frame<target;i++) session.step(verified.buttons[++frame]);
      playEffectSamples();
    }
    updateCaption();
    schedulePlayback();
  }

  function resetSession() {
    cancelSecret(false);
    stopPlayback();
    session=makeSession(verified.engine,verified.rom,paint,recordSample);
    session.restore(verified.startState,verified.buttons[verified.start]);
    isolateEffects(session.nes);
    paint(verified.startImage);
    frame=target=verified.start;
    updateCaption();
  }

  function updateVisibility() {
    $('nes-controls').hidden=!marioTheme;
    screen.hidden=!(marioTheme && chosen && verified);
    stage.setAttribute('data-nes',String(!screen.hidden));
    if (screen.hidden) {cancelSecret(false);stopPlayback();}
    else schedulePlayback();
  }

  function setSetupOpen(open) {
    setup.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }

  function applyProgress() {
    if (!verified) return;
    if (currentCompleted===0) {
      if (frame!==verified.start || target!==verified.start || frameRequest) resetSession();
      return;
    }
    if (currentTotal<=0) return;
    target=currentCompleted>=currentTotal ? verified.end
      : verified.start+Math.floor((verified.flag-1-verified.start)*currentCompleted/currentTotal);
    updateCaption();
    schedulePlayback();
  }

  toggle.onclick=()=>{
    ensureAudio();
    if (chosen) {
      chosen=false;
      toggle.textContent='📺 Настоящий уровень';
      setSetupOpen(false);
      updateVisibility();
      return;
    }
    if (verified) {
      chosen=true;
      toggle.textContent='← К рисунку';
      updateVisibility();
      return;
    }
    if (!setup.hidden || (!rom && location.protocol==='file:')) {
      setSetupOpen(setup.hidden);
      return;
    }
    return loadHomeRom();
  };

  levelSelect.onchange=()=>{
    const reopen=chosen;
    chosen=false;
    verified=null;
    toggle.textContent='📺 Настоящий уровень';
    updateVisibility();
    if (reopen) return loadHomeRom();
  };

  async function readHomeRom() {
    const abort=new AbortController();
    const timeout=setTimeout(()=>abort.abort(),5000);
    try {
      const response=await fetch(assets+'smb-world.nes',{signal:abort.signal,redirect:'error'});
      if (!response.ok) throw Error();
      const buffer=await response.arrayBuffer();
      if (buffer.byteLength!==40976) throw Error();
      return buffer;
    } catch {
      throw Error('Файл на домашнем сервере недоступен. Выберите файл на этом устройстве.');
    } finally {
      clearTimeout(timeout);
    }
  }

  async function loadHomeRom() {
    toggle.disabled=true;
    toggle.textContent='Готовим уровень…';
    try {
      await loadRom(readHomeRom,true);
    } finally {
      toggle.disabled=false;
      if (!chosen) {
        toggle.textContent='📺 Настоящий уровень';
        setSetupOpen(true);
      }
    }
  }

  async function loadRom(readRom,reuseRom=false) {
    const version=++loadVersion;
    const level=Number(levelSelect.value);
    levelSelect.disabled=true;
    status.textContent='Проверяем маршрут до конца уровня…';
    try {
      const gameRom=(reuseRom && rom) || new Uint8Array(await readRom());
      validateRomHeader(gameRom);
      const engine=await loadReplayEngine();
      const cached=gameRom===rom && verifiedLevels.get(level);
      const result=cached || await verifyRoute(engine,gameRom,level,version);
      if (!result||version!==loadVersion) return;
      chosen=true;
      if (gameRom!==rom) {verifiedLevels.clear();secretCache.clear();}
      rom=gameRom;
      verified=result;
      verifiedLevels.delete(level);verifiedLevels.set(level,result);
      if(verifiedLevels.size>4)verifiedLevels.delete(verifiedLevels.keys().next().value);
      $('nes-level-label').textContent=`Мир ${levelTitle(level)}`;
      canvas.setAttribute('aria-label',`Super Mario Bros., мир ${levelTitle(level)}`);
      resetSession();
      applyProgress();
      status.textContent='';
      toggle.textContent='← К рисунку';
      setSetupOpen(false);
      updateVisibility();
    } catch (error) {
      if (version===loadVersion) status.textContent=error.message||'Не удалось запустить уровень.';
    } finally {
      if (version===loadVersion) levelSelect.disabled=false;
    }
  }

  romInput.onchange=()=>{
    const file=romInput.files?.[0];
    romInput.value='';
    if (!file) return;
    return loadRom(()=>{
      if (file.size>131072) throw Error('Выберите файл Super Mario Bros. для NES.');
      return file.arrayBuffer();
    });
  };

  document.addEventListener('visibilitychange',()=>{
    if(secretRun)secretRun.last=null;
    if(document.hidden)stopPlayback();
    else schedulePlayback();
  });

  // Only these verified cartridges can be launched; the files stay on the private server.
  const games=Object.freeze([{"id":"mario","title":"Марио","subtitle":"Super Mario Bros.","cover":"smooth-title-mario.png","a":"Прыжок","b":"Бег / огонь","hint":"START — начать игру и поставить на паузу."},{"id":"mermaid","title":"Русалочка","subtitle":"The Little Mermaid","cover":"smooth-title-mermaid.png","a":"Пузырь / прыжок","b":"Плыть быстрее","hint":"Стрелки — плыть. Вверх + A — выпрыгнуть на уступ.","size":131088,"mapper":2,"crc":149657563},{"id":"kirby","title":"Кирби","subtitle":"Kirby’s Adventure","cover":"smooth-title-kirby.png","a":"Прыжок / полёт","b":"Вдох / умение","hint":"Вверх — дверь. Вниз — проглотить. SELECT — сбросить умение.","size":786448,"mapper":4,"crc":2667403095},{"id":"chipdale","title":"Чип и Дейл","subtitle":"Rescue Rangers","cover":"smooth-title-chipdale.png","a":"Прыжок","b":"Взять / бросить","hint":"В оригинальном меню выбери одного игрока: 1 PLAYER.","size":262160,"mapper":1,"crc":299531845},{"id":"ducktalesru","title":"Утиные истории","subtitle":"DuckTales","cover":"smooth-title-ducktalesru.png","a":"Прыжок","b":"Трость","hint":"Прыжок на трости: нажми A, затем в воздухе нажми ↓ и удерживай B. START — выбор и пауза.","size":131088,"mapper":2,"crc":1916820814},{"id":"ducktales2ru","title":"Утиные истории 2","subtitle":"DuckTales 2","cover":"smooth-title-ducktales2ru.png","a":"Прыжок","b":"Трость","hint":"Прыжок на трости: нажми A, затем в воздухе удерживай B. A — выбор места на карте. START — пауза.","size":131088,"mapper":2,"crc":2659528258},{"id":"bubblebobble","title":"Баббл Боббл","subtitle":"Bubble Bobble","cover":"smooth-title-bubblebobble.png","a":"Прыжок","b":"Пузыри","hint":"Лови врагов в пузыри и лопай их. START — пауза.","size":163856,"mapper":1,"crc":3551075137},{"id":"lolo","title":"Приключения Лоло","subtitle":"Adventures of Lolo","cover":"smooth-title-lolo.png","a":"Выстрел / сила","b":"Не используется","hint":"Собери сердечки и сокровище. Ⅱ — пауза. SELECT — начать комнату заново, потеряв жизнь.","size":65552,"mapper":1,"crc":3653553143,"emulatorPause":true},{"id":"darkwingru","title":"Чёрный Плащ","subtitle":"Darkwing Duck","cover":"smooth-title-darkwingru.png","a":"Прыжок","b":"Выстрел","hint":"Стрелки и A — выбрать миссию. SELECT — сменить газ. START — пауза.","size":262160,"mapper":1,"crc":4047235646},{"id":"talespinru","title":"Чудеса на виражах","subtitle":"TaleSpin","cover":"smooth-title-talespinru.png","a":"Разворот","b":"Выстрел","hint":"Стрелки — полёт. A — развернуть самолёт. START — пауза.","size":262160,"mapper":1,"crc":3878875680},{"id":"tinytoon","title":"Приключения мультяшек","subtitle":"Tiny Toon Adventures","cover":"box-tinytoon.png","a":"Прыжок","b":"Бег / умение","hint":"Удерживай B, чтобы бежать. START — пауза.","size":262160,"mapper":4,"crc":3008287638}].map(game=>Object.freeze(game)));
  const gameRoms=new Map();
  function cartridgeCrc(bytes) {
    let crc=-1;
    for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    return (crc^-1)>>>0;
  }
  async function readGameRom(game) {
    if(gameRoms.has(game.id))return gameRoms.get(game.id);
    const response=await fetch('assets/emulation/nes/'+game.id+'.nes');
    if(!response.ok)throw Error('Не удалось загрузить игру. Проверь соединение и войди в профиль.');
    const bytes=new Uint8Array(await response.arrayBuffer());
    const mapper=(bytes[6]>>4)|(bytes[7]&0xf0);
    if(bytes.length!==game.size||bytes[0]!==0x4e||bytes[1]!==0x45||bytes[2]!==0x53||bytes[3]!==0x1a||mapper!==game.mapper||cartridgeCrc(bytes)!==game.crc)
      throw Error('Игровой файл повреждён. Обнови страницу или сообщи родителю.');
    gameRoms.set(game.id,bytes);return bytes;
  }
  function nativeGamePaused(id,nes) {
    const m=nes.cpu.mem;
    if(id==='darkwingru'||id==='talespinru'){const sp=m[0x82],pc=m[0x103+sp]|m[0x104+sp]<<8;return pc===(id==='darkwingru'?0xf8b0:0xf6d3);}
    // Tiny Toon sets its native START pause flag at $4D.
    if(id==='tinytoon')return m[0x4d]===1;
    if(id==='bubblebobble')return (m[0x16]&2)===0&&m[0xf]===0x11;
    if(id==='chipdale')return m[0x98]===1;
    if(id==='ducktalesru')return m[0xe6]===1;
    // Verified USA DuckTales 2 waits in its item/pause loop at $C325 (JSR $C000).
    if(id==='ducktales2ru')return m[0x1fe]===0x27&&m[0x1ff]===0xc3;
    if(id==='mermaid'){
      // The Capcom coroutine scheduler stores the suspended stack pointer in $82.
      // The live main coroutine waits at $EB79 only inside the native pause menu.
      const sp=m[0x82];return m[0x100+sp+3]===0x7b&&m[0x100+sp+4]===0xeb;
    }
    if(id==='kirby'){
      // Active script 09 is the native pause screen ($38:AFC9-B044).
      // Ignore free slots: their old script pointers remain after resuming.
      const free=new Set();let slot=m[0x6034];
      for(let count=0;slot<32&&count<32&&!free.has(slot);count++){free.add(slot);slot=m[0x6320+slot];}
      for(let i=0;i<32;i++){
        const pc=m[0x6380+i]|(m[0x63a0+i]<<8);
        if(!free.has(i)&&m[0x63c0+i]===0x38&&pc>=0xafc9&&pc<=0xb044)return true;
      }
    }
    return false;
  }

  const genesisGames=Object.freeze([Object.freeze({
    id:'desert-demolition',platform:'sega',title:'Desert Demolition',
    subtitle:'Дорожный Бегун и Койот',cover:'title-desert-demolition.png',
    a:'Трюк',b:'Прыжок',c:'Рывок',hint:'Выбери Дорожного Бегуна или Койота.',
    size:1048576,crc:0xc287343d,
  }),Object.freeze({
    id:'world-of-illusion',platform:'sega',title:'World of Illusion',
    subtitle:'Микки Маус и Дональд Дак',cover:'title-world-of-illusion.png',
    a:'Рывок',b:'Магия',c:'Прыжок',hint:'C — открыть карточку в меню. START — начать игру.',
    size:1048576,crcs:Object.freeze([0x121c6a49,0x921ebd1c]),optionalRom:true,
  }),Object.freeze({
    id:'aladdin',platform:'sega',title:'Disney’s Aladdin',
    subtitle:'Аладдин',cover:'title-aladdin.png',
    a:'Яблоко',b:'Сабля',c:'Прыжок',hint:'A — бросить яблоко. START — начать игру.',
    size:2097152,crcs:Object.freeze([0xd1845e8f,0xed427ea9,0xe4a7aa54]),optionalRom:true,
  }),Object.freeze({
    id:'ultimate-mortal-kombat-3',platform:'sega',title:'Ultimate Mortal Kombat 3',
    subtitle:'Одиночная игра и сетевая дуэль',cover:'title-ultimate-mortal-kombat-3.png',
    a:'Рука ↓',b:'Блок',c:'Нога ↓',x:'Рука ↑',y:'Бег',z:'Нога ↑',
    hint:'Один игрок против компьютера или два игрока по коду комнаты.',duel:true,sixButtonPad:true,
    size:4194304,crc:0x7290770d,
  })]);
  const genesisAssets='./assets/emulation/sega/';
  const genesisCores=new Map();

  async function readGenesisFile(file) {
    const response=await fetch(genesisAssets+file);
    if(!response.ok){
      const error=Error('Не удалось загрузить игру Sega. Проверь соединение и вход.');
      error.status=response.status;
      throw error;
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  function loadGenesisCore(filename) {
    if(!genesisCores.has(filename)){
      genesisCores.set(filename,Promise.all([
        import(genesisAssets+'host/index.js'),
        import(genesisAssets+filename+'.js'),
        readGenesisFile(filename+'.wasm'),
      ]).catch(error=>{genesisCores.delete(filename);throw error;}));
    }
    return genesisCores.get(filename);
  }

  function desertSaveForCore(bytes,wide){
    // The pinned 1.7.7 build adds the 68000 refresh counter before the Z80
    // registers. The older 1.7.6 build otherwise reads the ROM mapper four
    // bytes early and can start executing from the wrong ROM bank.
    const header=String.fromCharCode(...bytes.subarray(0,16));
    if(header!=='GENPLUS-GX 1.7.6'&&header!=='GENPLUS-GX 1.7.7')return bytes;
    const newer=header.endsWith('7');
    const mapper=newer?0x233ce:0x233ca;
    const currentMap=bytes.subarray(mapper,mapper+16);
    const shiftedMap=bytes.subarray(mapper+4,mapper+20);
    const isDesertMap=map=>map.length===16&&map.every((bank,index)=>bank===index);
    if(!isDesertMap(currentMap)&&isDesertMap(shiftedMap)){
      const error=Error('Сохранение создано после сбоя эмулятора.');
      error.restoreFailed=true;
      throw error;
    }
    if(wide||!newer||!isDesertMap(currentMap))return bytes;
    const converted=bytes.slice();
    const refreshCounter=0x2337e;
    converted.copyWithin(refreshCounter,refreshCounter+4);
    converted[15]='6'.charCodeAt(0);
    return converted;
  }

  // The checked Scorpion's Lair tilemap has a lava band and a textured floor.
  // Stop before the spare VDP columns on either side expose a different tile.
  function kombatArenaWindow(host,frame,targetWidth){
    const mode=host.readMemory('system_ram',0x14,2);
    if(frame.width!==512||frame.height!==224||frame.format!==2||mode[0]!==1||mode[1]!==0x6a)return null;
    if(cartridgeCrc(host.readMemory('video_ram',0xce00,32))!==0x77e77c13||
       cartridgeCrc(host.readMemory('video_ram',0xec00,32))!==0x64378f26)return null;
    const red=(x,y)=>frame.pixels[y*frame.pitch+x*2+1]>>3;
    function hasTerrain(x){
      const lava=(red(x,166)>=9)+(red(x,172)>=9)+(red(x,175)>=9)+(red(x,178)>=9);
      const floor=(red(x,198)>=3)+(red(x,203)>=3)+(red(x,208)>=3)+(red(x,211)>=3);
      return lava>=2&&floor>=2;
    }
    const nativeLeft=96,nativeRight=nativeLeft+320;
    let left=nativeLeft,right=nativeRight;
    while(left>=4&&[1,2,3,4].some(dx=>hasTerrain(left-dx)))left-=4;
    while(right+4<=frame.width&&[0,1,2,3].some(dx=>hasTerrain(right+dx)))right+=4;
    // Leave one tile of room before the edge of the verified terrain.
    left=Math.min(nativeLeft,left+8);
    right=Math.max(nativeRight,right-8);
    if(right-left<targetWidth)return null;
    return Math.max(left,Math.min(right-targetWidth,(frame.width-targetWidth)>>1));
  }

  async function manualGenesis(id,canvas,widePhone=false,duelEngine='classic') {
    const game=genesisGames.find(item=>item.id===id);
    if(!game)throw Error('Игра Sega не найдена.');
    const useDesertCore=id==='desert-demolition';
    const useKombatCore=game.duel&&duelEngine==='arena-wide-v1';
    const wantsWide=(useDesertCore||useKombatCore)&&widePhone;
    const stockCore='genesis_plus_gx_libretro';
    const coreName=useDesertCore?'genesis_plus_gx_wide_desert_libretro'
      :useKombatCore?'genesis_plus_gx_wide_kombat_libretro':stockCore;
    const cartridge=readGenesisFile(game.id+'.md').then(bytes=>{
      if(bytes.length!==game.size||!(game.crcs??[game.crc]).includes(cartridgeCrc(bytes)))
        throw Error('Игровой файл Sega повреждён. Сообщи родителю.');
      return bytes;
    });
    const wideOption='genesis_plus_gx_wide_h40_extra_columns';
    const landscape=wantsWide?matchMedia('(orientation: landscape)'):null;
    function chooseColumns(){
      if(!landscape.matches)return 0;
      // Round up in pairs of tile columns. Only these added columns can be clipped.
      const desired=224*innerWidth/innerHeight-320;
      return Math.min(24,Math.max(0,2*Math.ceil(desired/16)));
    }
    async function startCore(wide,bytes,[{LibretroHost,decodePixelsInto},{default:factory},wasmBinary]){
      const host=new LibretroHost({io:false});
      const columns=useKombatCore?24:wide&&wantsWide?chooseColumns():0;
      try {
        await host.loadCore({factory,wasmBinary});
        await host.loadMedia({platform:'genesis',bytes,name:game.id+'.md',
          coreOptions:wide?{[wideOption]:columns,...(useKombatCore?{genesis_plus_gx_wide_h40_extra_columns_alpha:100}:{})}:undefined});
        host.getFramebuffer();
        if(wide&&useDesertCore&&typeof host.mod._bunny_desert_map_ready!=='function')
          throw Error('Не удалось запустить широкий режим Sega.');
        if(game.sixButtonPad){
          const sixButtonPad=0x201; // libretro RETRO_DEVICE_MDPAD_6B
          host.mod._retro_set_controller_port_device(0,sixButtonPad);
          host.mod._retro_set_controller_port_device(1,sixButtonPad);
        }
        return {host,decodePixelsInto,columns,wide};
      }catch(error){host.dispose();throw error;}
    }
    // Prefetch the preferred core alongside the cartridge, but validate a
    // usable frame before committing to that core for the whole session.
    const preferredCore=loadGenesisCore(coreName).then(core=>({core}),error=>({error}));
    const [bytes,preferred]=await Promise.all([cartridge,preferredCore]);
    let active;
    try {
      if(preferred.error)throw preferred.error;
      active=await startCore(useDesertCore||useKombatCore,bytes,preferred.core);
    }
    catch(error){
      if(!useDesertCore||error.status===401)throw error;
      active=await startCore(false,bytes,await loadGenesisCore(stockCore));
    }
    const {host,decodePixelsInto,wide}=active;
    let {columns}=active;

    const {coreFps,audioSampleRate}=host.getStatus();
    const layout=wide&&wantsWide?canvas.closest('.manual-layout'):null;
    function resizeWide(){
      const next=chooseColumns();
      if(next===columns)return;
      columns=next;
      host.state.coreVariables.set(wideOption,{value:String(columns)});
      host.state.variablesUpdated=true;
    }
    if(layout&&useDesertCore)window.addEventListener('resize',resizeWide);
    let pixels,packed,draw,width=0,height=0;
    let introFrames=null;
    const desertMode=()=>host.readMemory('system_ram',0xf173,1)[0];
    function desertIntroStage(){
      const screen=desertMode();
      // The 68000 mode word uses the low byte. Mode 4 is the title, whose
      // controls become active when its initialization sets the input state.
      if(screen===0||screen===1||screen===3)return 'logos';
      if(screen===4&&host.readMemory('system_ram',0xf17b,1)[0]!==2)return 'title-loading';
      return null;
    }
    function port(mask){
      // RetroPad Y/B/A are Genesis A/B/C; L/X/R are Genesis X/Y/Z.
      return {
        right:Boolean(mask&1),left:Boolean(mask&2),down:Boolean(mask&4),up:Boolean(mask&8),
        start:Boolean(mask&16),y:Boolean(mask&128),b:Boolean(mask&64),a:Boolean(mask&256),
        l:Boolean(mask&512),x:Boolean(mask&1024),r:Boolean(mask&2048),
      };
    }
    const releaseInput=()=>host.setInput({ports:[{},{}]});
    const silence=()=>{sampleCount=0;host.state.audioRing.length=0;stopEffectsPlayback();};
    return {
      frameMs:1000/coreFps,
      startAfterResume(){
        // START advances the title, character intros and their instruction screens.
        return useDesertCore&&wantsWide&&[4,12,13,20,46].includes(desertMode());
      },
      skipIntro(){
        if(!useDesertCore||!wantsWide||!desertIntroStage())return false;
        introFrames??=0;
        silence();
        return true;
      },
      step(first,second=0){
        if(introFrames!==null){
          // Use the ROM's own skip input and yield between batches so the
          // browser stays responsive. Stop before choosing a character.
          for(let i=0;i<16;i++){
            const stage=desertIntroStage();
            if(introFrames>=2400||!stage){
              introFrames=null;
              releaseInput();
              break;
            }
            const pulse=introFrames++%45<3;
            host.setInput({ports:[{start:stage==='logos'&&pulse},{}]});
            host.stepFrames(1);
          }
          host.state.audioRing.length=0;
          return;
        }
        host.setInput({ports:[port(first),port(second)]});
        host.stepFrames(1);
      },
      flush(){
        const frame=host.getFramebuffer();
        // Menus and transitions have no gameplay map for the extra columns.
        let visibleWidth=frame.width,sourceLeft=0;
        if(useKombatCore&&frame.width>320){
          const phoneWidth=landscape?.matches?Math.min(416,Math.max(320,2*Math.ceil(112*innerWidth/innerHeight))):320;
          const arenaLeft=phoneWidth>320?kombatArenaWindow(host,frame,phoneWidth):null;
          visibleWidth=arenaLeft===null?320:phoneWidth;
          sourceLeft=arenaLeft??((frame.width-320)>>1);
        }else if(useDesertCore&&wide&&frame.width>320&&!host.mod._bunny_desert_map_ready()){
          visibleWidth=320;
          sourceLeft=(frame.width-320)>>1;
        }
        if(visibleWidth!==width||frame.height!==height){
          width=visibleWidth;
          height=frame.height;
          if(layout){
            layout.toggleAttribute('data-sega-wide',width>320);
            layout.style.setProperty('--wide-ratio',String(width/height));
            layout.style.setProperty('--wide-scale',String(width/320));
          }
          pixels=new Uint8Array(width*height*4);
          packed=new Uint32Array(pixels.buffer);
          draw=createRoundedRenderer(canvas,{width,height});
        }
        // The modified Genesis core outputs 16-bit RGB565 pixels.
        const source=sourceLeft?frame.pixels.subarray(sourceLeft*2):frame.pixels;
        decodePixelsInto(pixels,width,height,source,frame.pitch,frame.format);
        draw(packed);
        sampleCount=0;
        for(const chunk of host.state.audioRing)
          for(let i=0;i<chunk.length;i+=2)recordSample(chunk[i]/32768,chunk[i+1]/32768);
        host.state.audioRing.length=0;
        playEffectSamples(audioSampleRate);
      },
      // Desert Demolition's native START pause flag in Genesis work RAM.
      isPaused:()=>useDesertCore&&host.readMemory('system_ram',0x6f6e,1)[0]===1,
      status:()=>introFrames!==null?'Открываем меню…':'',
      releaseInput,
      snapshot(){releaseInput();return {version:1,bytes:host.serializeState()};},
      restore(state){
        if(state?.version!==1||!(state.bytes instanceof Uint8Array))throw Error('Неподходящее сохранение Sega.');
        host.unserializeState(useDesertCore?desertSaveForCore(state.bytes,wide):state.bytes);
        introFrames=null;
        releaseInput();
      },
      silence,
      dispose(){
        if(layout&&useDesertCore)window.removeEventListener('resize',resizeWide);
        host.dispose();
      },
    };
  }

  window.bunnyReplay={
    createRenderer:createRoundedRenderer,
    genesisGames,
    manualGenesis,
    games,
    async manualGame(id,render) {
      if(id==='mario')return this.manual(null,render);
      const game=games.find(item=>item.id===id);if(!game)throw Error('Игра не найдена.');
      cancelSecret(false);secretDialog.close();manualActive=true;stopPlayback();
      const version=++loadVersion;
      const gameRom=await readGameRom(game),engine=await loadReplayEngine();
      if(version!==loadVersion||!manualActive)return null;
      let runtime;
      const translatedRender=id==='kirby'?buffer=>render(buffer,runtime?kirbyCaption(runtime.nes):null):render;
      runtime=makeSession(engine,gameRom,translatedRender,recordSample,false);
      const needsSpriteFix=['kirby','bubblebobble','lolo','tinytoon'].includes(id);
      if(needsSpriteFix)fixKirbySpriteTiles(runtime.nes);
      return {
        step(buttons){sampleCount=0;runtime.step(buttons);playEffectSamples();},
        isPaused(){return nativeGamePaused(id,runtime.nes);},
        releaseInput(){runtime.release();},
        snapshot(){runtime.release();return runtime.nes.toJSON();},
        restore(state){runtime.restore(state,0);if(needsSpriteFix)fixKirbySpriteTiles(runtime.nes);runtime.release();},
        silence:stopEffectsPlayback,
      };
    },
    setEffectsVolume,
    async manual(level,render) {
      cancelSecret(false);secretDialog.close();
      manualActive=true;stopPlayback();
      const version=++loadVersion;
      const gameRom=rom||new Uint8Array(await readHomeRom());
      validateRomHeader(gameRom);
      const engine=await loadReplayEngine();
      if (version!==loadVersion || !manualActive) return null;
      rom=gameRom;
      // Manual play boots the original ROM and keeps every APU channel. Only
      // the learning-round replay uses prepared levels and music isolation.
      const runtime=makeSession(engine,gameRom,render,recordSample,true);
      if(level!==null&&!await bootManualLevel(runtime,level,version))return null;
      return {
        step(buttons) {sampleCount=0;runtime.step(buttons);playEffectSamples();},
        isPaused() {return Boolean(runtime.nes.cpu.mem[0x0776]&1);},
        releaseInput() {runtime.release();},
        snapshot() {runtime.release();return runtime.nes.toJSON();},
        restore(state) {runtime.restore(state,0);runtime.release();},
        silence:stopEffectsPlayback,
      };
    },
    stopManual() {manualActive=false;loadVersion++;stopEffectsPlayback();updateVisibility();},
    setTheme(value) {
      marioTheme=value;
      updateVisibility();
    },
    setProgress(completed,total) {
      if(completed===0){secretAttempted=false;cancelSecret();}
      else if(completed>=total)cancelSecret();
      currentCompleted=completed;
      currentTotal=total;
      applyProgress();
      refreshSecrets();maybeShowSecret();
    },
    playerChanged(){cancelSecret(false);secretDialog.close();secretAttempted=false;refreshSecrets();},
  };
})();
