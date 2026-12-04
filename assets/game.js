'use strict';
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const title = document.querySelector('#title'), hint = document.querySelector('#hint');
const home = document.querySelector('#home'), sound = document.querySelector('#sound');
const art = {}, W = 960, H = 640;
let scene = 'room', t = 0, last = 0, muted = false, audio;
let girl, destination, walkAction, facing, ball, shelf, leo, phase, level, camera, catcher, direction, effect;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
let walkTravel = 0, runTravel = 0, carryTravel = 0, carryFace = 1;
// Center, width and cumulative height above the first shelf.
const platforms = [
  [225,235,0], [475,178,90], [746,212,207], [551,148,310], [275,226,447],
  [463,164,533], [738,188,655], [500,241,754], [205,158,882], [417,206,973],
  [712,175,1108], [511,223,1214], [266,149,1307], [457,197,1431], [755,231,1529],
  [528,156,1661], [216,208,1751], [413,181,1869], [689,162,1971], [480,225,2098]
];
const firstShelfY=359, floorLine=431;
// Top centre of the raised pillow relative to the sprite's feet and torso anchor.
const pillowY=444, pillowOffset=50;
let highWater, musicStep, beatLeft;
const phrase=[72,76,79,0,77,76,74,71,72,0,67,69,71,74,72,0];
function pace(){return 1+.34*highWater/goal;}
function playNote(freq,end,duration,volume,type){
  if(!audio || muted || audio.state!=='running')return;
  const now=audio.currentTime, osc=audio.createOscillator(), g=audio.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,now);
  osc.frequency.exponentialRampToValueAtTime(end,now+duration);
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(volume,now+.018);
  g.gain.exponentialRampToValueAtTime(.0001,now+duration);
  osc.connect(g);g.connect(audio.destination);osc.start(now);osc.stop(now+duration);
}
function jumpSound(){playNote(225,820,.23,.085,'sine');}
function music(dt){
  beatLeft-=dt;
  if(beatLeft>0)return;
  const duration=.32/pace(), note=phrase[musicStep%phrase.length];
  if(note){const hz=440*2**((note-69)/12);playNote(hz,hz,duration*.9,.032,'sine');}
  if(musicStep%4===0){const bass=[131,98,110,98][Math.floor(musicStep/4)%4];playNote(bass,bass,.42,.023,'triangle');}
  musicStep++;beatLeft+=duration;
}
const finalPic=document.querySelector('#finalPic'), choices=document.querySelector('#choices');
const goal=platforms.length-1;
const liftDuration=.48, prizeDuration=1.8;
let remaining, started, elapsedEnding, foundMouse;
function clearEnding(){
  choices.hidden=true;finalPic.hidden=true;
  document.querySelector('header').hidden=false;hint.hidden=false;
}
function finishRound(won){
  foundMouse=won;phase='ending';elapsedEnding=0;
  document.querySelector('header').hidden=true;hint.hidden=true;
  finalPic.hidden=!won;choices.hidden=false;purr();
}
document.querySelector('#again').onclick=()=>{wake();enter('shelf');};
document.querySelector('#leave').onclick=()=>resetRoom();
function resetRoom() {
  clearEnding();
  walkTravel = 0;
  scene = 'room'; girl = {x:440,y:529}; destination = {...girl}; walkAction = null; facing = 1;
  home.hidden = true; title.textContent = 'Валерия и котик Лео';
  hint.textContent = 'Коснись пола, книжной полки или корзинки';
}
window.goHome = () => {
  if (scene === 'room') return false;
  resetRoom(); return true;
};
home.onclick = window.goHome;
window.quiet = () => { if (audio) audio.suspend(); };
function wake() {
  if (muted) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if(audio.state !== 'running') audio.resume().catch(()=>{}); } catch(e){}
}
sound.onclick = () => {
  muted = !muted; sound.textContent = muted ? '♫ ×' : '♫';
  sound.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
  if (muted) window.quiet(); else {wake(); tone(500,.12);}
};
function tone(freq,duration) {
  if (!audio || muted) return;
  const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
  osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(freq*1.24,now+duration);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.055,now+.015);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain);gain.connect(audio.destination);
  osc.start(now);osc.stop(now+duration);
}
function purr(){
  if (!audio || muted) return;
  const sr=audio.sampleRate, duration=1.65, buf=audio.createBuffer(1,Math.ceil(sr*duration),sr), data=buf.getChannelData(0);
  let noise=0;
  for(let i=0;i<data.length;i++){
    const s=i/sr, breath=Math.sin(Math.PI*((s/.825)%1))**1.4, pulse=.48+.52*Math.cos(2*Math.PI*24*s);
    noise=.94*noise+.06*(Math.random()*2-1);
    data[i]=breath*(.09*Math.sin(2*Math.PI*96*s)+.15*noise)*pulse;
  }
  const src=audio.createBufferSource();src.buffer=buf;src.connect(audio.destination);src.start();
}
function enter(next) {
  clearEnding();scene=next;home.hidden=false;runTravel=0;carryTravel=0;carryFace=1;
  if(next==='shelf'){
    highWater=0;beatLeft=0;musicStep=0;remaining=60;started=false;foundMouse=false;hint.textContent='Мышка на 20-й полке! Коснись следующей полки';
    level=0;camera=0;catcher=480;direction=1;phase='ready';shelf=shelfX(0);leo={x:shelf,y:firstShelfY,face:1};
  }else{
    title.textContent='Клубок для Лео';hint.textContent='Коснись ковра, чтобы покатить клубок';
    ball={x:275,y:520,goalX:275,goalY:520,roll:0};leo={x:590,y:515,face:-1};phase='rest';effect=0;
  }
}
function shelfX(n){return platforms[n][0];}
function shelfY(n){return firstShelfY-platforms[n][2]+camera;}
function input(x,y){
  wake();
  if(scene==='room'){
    const books=x>599 && y<473 || Math.hypot(x-665,y-473)<64;
    const yarn=x<142 && y>483;
    walkAction=books?'shelf':yarn?'yarn':null;
    destination=books?{x:612,y:492}:yarn?{x:156,y:550}:{x:clamp(x,55,905),y:clamp(y,443,595)};
    if(destination.x!==girl.x)facing=Math.sign(destination.x-girl.x);
  }else if(scene==='shelf' && phase==='ready'){
    started=true;phase='crouch';leo.start=leo.x;leo.end=clamp(x,32,928);leo.face=Math.sign(leo.end-leo.x)||1;
    leo.age=0;
    const above=level+1;
    const onNext=Math.abs(x-shelfX(above))<=platforms[above][1]/2;
    const onCurrent=Math.abs(x-shelfX(level))<=platforms[level][1]/2;
    leo.target=onCurrent && (!onNext || Math.abs(y-shelfY(level))<Math.abs(y-shelfY(above)))?level:above;
    leo.base=platforms[level][2];
  }else if(scene==='shelf' && phase==='hug' && Math.abs(x-catcher)<105 && y>405){
    phase='bounce';effect=0;leo.start=leo.x;camera=Math.min(camera,platforms[level][2]);jumpSound();hint.textContent='Прыгай дальше!';
  }else if(scene==='yarn'){
    ball.goalX=clamp(x,80,885);ball.goalY=clamp(y,460,555);phase='chase';effect=0;
  }
}
canvas.addEventListener('pointerdown',e=>{
  const r=canvas.getBoundingClientRect();input((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height);
});
function move(p,x,y,speed,dt) {
  const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy),step=speed*dt;
  if(d<=step){p.x=x;p.y=y;return true;}
  p.x+=dx/d*step;p.y+=dy/d*step;return false;
}
function update(dt,elapsed=dt){
  t+=dt;
  if(scene==='room'){
    const oldX=girl.x, oldY=girl.y;
    const arrived=move(girl,destination.x,destination.y,250,dt);
    walkTravel+=Math.hypot(girl.x-oldX,girl.y-oldY);
    if(arrived && walkAction) enter(walkAction);
    return;
  }
  if(scene==='yarn'){
    if(phase==='chase'){
      const atGoal=move(ball,ball.goalX,ball.goalY,480,dt);if(!atGoal)ball.roll+=dt*8;
      const dx=ball.x-leo.x;if(Math.abs(dx)>8)leo.face=Math.sign(dx);
      const oldX=leo.x, oldY=leo.y;
      const caught=move(leo,ball.x,ball.y,260,dt);
      runTravel+=Math.hypot(leo.x-oldX,leo.y-oldY);
      if(caught && atGoal){phase='rest';effect=1.5;purr();}
    }else effect=Math.max(0,effect-dt);
    return;
  }
  updateShelves(dt,elapsed);
}
function trackCatcher(target,dt){
  const step=(target-catcher)*Math.min(1,dt*10);
  carryTravel+=Math.abs(step);catcher+=step;
}
function pillowX(){return catcher+carryFace*pillowOffset;}
function startFall(){
  phase='fall';leo.v=110;hint.textContent='Лера, лови!';
}
function updateShelves(dt,elapsed){
  if(phase==='ending'){elapsedEnding+=elapsed;return;}
  music(dt);
  if(phase==='landed'){finishRound(true);return;}
  if(phase==='retrieve'){
    // Walk to the toy so that it enters Leo's mouth at its actual shelf position.
    const target=shelfX(goal)+42;
    const dx=target-leo.x;
    if(Math.abs(dx)>2)leo.face=Math.sign(dx);
    leo.x+=Math.sign(dx)*Math.min(Math.abs(dx),155*dt);
    if(Math.abs(leo.x-target)<1){phase='prize';effect=0;leo.face=1;}
    return;
  }
  if(phase==='prize'){
    effect+=dt;
    if(effect>=prizeDuration){
      phase='return';leo.start=leo.x;leo.base=leo.y;leo.end=pillowX();
      leo.face=Math.sign(leo.end-leo.start)||1;effect=0;jumpSound();
    }
    return;
  }
  if(phase==='return'){
    effect=Math.min(1,effect+dt/.98);
    leo.x=leo.start+(leo.end-leo.start)*effect;
    leo.y=leo.base+(pillowY-leo.base)*effect-105*Math.sin(Math.PI*effect);
    if(effect===1)phase='landed';
    return;
  }
  if(started)remaining=Math.max(0,remaining-elapsed);
  title.textContent='Полка '+(level+1)+' / '+platforms.length+'   ·   '+Math.ceil(remaining)+' с';
  if(remaining===0 && !['jump','crouch','fall'].includes(phase)){finishRound(false);return;}
  if(phase==='hug'){
    effect+=dt;hint.textContent='Коснись подушки — и снова вверх!';return;
  }
  if(phase==='bounce'){
    effect=Math.min(1,effect+dt/.62);
    leo.x=leo.start+(shelfX(level)-leo.start)*effect;
    leo.y=pillowY+(shelfY(level)-pillowY)*effect-90*Math.sin(Math.PI*effect);
    if(effect===1)phase='ready';
    return;
  }
  if(phase==='fall'){
    trackCatcher(leo.x-carryFace*pillowOffset,dt);leo.v+=850*dt;leo.y+=leo.v*dt;
    if(leo.y>=pillowY){
      catcher=leo.x-carryFace*pillowOffset;leo.y=pillowY;phase='hug';effect=0;purr();
    }
    return;
  }
  if(started){
    // Continuous descent; keep the next shelf in view even for a fast climber.
    camera+=(19*pace()+Math.max(0,306-shelfY(level))*3)*dt;
  }
  carryFace=direction;carryTravel+=160*dt;catcher+=direction*160*dt;
  if(catcher>865 || catcher<95){catcher=clamp(catcher,95,865);direction*=-1;}
  if(phase==='ready'||phase==='crouch'){
    leo.y=shelfY(level);
    if(leo.y>=floorLine){startFall();return;}
    if(phase==='ready')return;
    leo.age+=dt;
    if(leo.age>=.12){phase='jump';leo.age=0;jumpSound();}
    return;
  }
  if(phase==='jump'){
    const u=Math.min(1,(leo.age+=dt)/.72);
    const rise=platforms[leo.target][2]-leo.base;
    leo.x=leo.start+(leo.end-leo.start)*u;
    leo.y=firstShelfY+camera-leo.base-rise*u-(rise?105:68)*4*u*(1-u);
    if(u<1)return;
    const dest=leo.target;
    if(shelfY(dest)>=floorLine || Math.abs(leo.x-shelfX(dest))>platforms[dest][1]/2){startFall();return;}
    level=dest;highWater=Math.max(highWater,level);
    phase=level===goal?'retrieve':'ready';
    if(level===goal){title.textContent='Полка '+platforms.length+' / '+platforms.length;hint.textContent='Лео нашёл мышку!';}
  }
}
function sprite(id,x,feet,height,face=1,angle=0){
  const im=art[id],width=height*im.width/im.height;
  ctx.save();ctx.translate(x,feet);ctx.rotate(angle);ctx.scale(face,1);
  ctx.drawImage(im,-width/2,-height,width,height);ctx.restore();
}
// Cells share a scale and a ground anchor so feet meet the same floor line.
const sheets = {
  lera: {name:'lera', cols:4, rows:1},
  catcher: {name:'catcher',cols:3,rows:1},
  cat: {name:'leo-motion', cols:3, rows:3}
};
function pose(sheet, index, x, feet, height, face=1) {
  const {name,cols,rows}=sheets[sheet], im=art[name];
  const sw=im.width/cols, sh=im.height/rows, width=height*sw/sh;
  ctx.save();ctx.translate(x,feet);ctx.scale(face,1);
  ctx.drawImage(im,(index%cols)*sw,Math.floor(index/cols)*sh,sw,sh,-width/2,-height,width,height);
  ctx.restore();
}
function shadow(x,y,w){
  ctx.fillStyle='rgba(68,38,28,.17)';ctx.beginPath();ctx.ellipse(x,y,w,7,0,0,Math.PI*2);ctx.fill();
}
function marker(x,y,symbol){
  const offset=Math.sin(t*3)*3;
  ctx.fillStyle='#fff3de';ctx.strokeStyle='#aa715d';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(x,y+offset,19,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#915865';ctx.font='bold 24px sans-serif';ctx.textAlign='center';ctx.fillText(symbol,x,y+offset+8);
}
function hearts(x,y,age){
  for(let i=0;i<7;i++){
    const u=(age*.65+i/7)%1;
    ctx.save();ctx.globalAlpha=Math.sin(u*Math.PI);ctx.fillStyle=i%2?'#f57187':'#c95071';
    ctx.font='bold '+(18+i%3*6)+'px sans-serif';ctx.textAlign='center';
    ctx.fillText('♥',x+Math.sin(i*2.1)*u*86,y-u*90);ctx.restore();
  }
}
function roomDraw(){
  ctx.drawImage(art.room,0,0,W,H);
  if(scene==='room'){
    marker(807,167,'↑');marker(69,503,'✦');
    shadow(661,486,36);sprite('sit',661,486,92+Math.sin(t*2.4)*.8,-1);
    const walking=Math.hypot(destination.x-girl.x,destination.y-girl.y)>.1;
    const height=208+(girl.y-490)*.25;
    shadow(girl.x,girl.y,42);
    if(walking) pose('lera',[0,1,2,1][Math.floor(walkTravel/18)%4],girl.x,girl.y,height,facing);
    else pose('lera',1,girl.x,girl.y,height+Math.sin(t*2)*.8,facing);
  }else{
    pose('lera',1,125,488,186+Math.sin(t*2)*.7);
    ctx.save();ctx.translate(ball.x,ball.y-15);ctx.rotate(ball.roll);
    ctx.beginPath();ctx.arc(0,0,20,0,Math.PI*2);ctx.fillStyle='#b56591';ctx.fill();
    ctx.save();ctx.clip();ctx.strokeStyle='#efbbd1';ctx.lineWidth=2;
    for(let i=-30;i<=25;i+=6){ctx.beginPath();ctx.ellipse(i,-2,18,34,.5,0,Math.PI*2);ctx.stroke();}ctx.restore();ctx.restore();
    if(phase==='chase') pose('cat',Math.floor(runTravel/18)%6,leo.x,leo.y,112,leo.face);
    else sprite('sit',leo.x,leo.y,102+Math.sin(t*2.3)*.8,leo.face);
    if(effect>0)hearts(leo.x,leo.y-95,1.5-effect);
  }
}
function shelfDraw(){
  if(phase==='ending'){
    if(!foundMouse){ctx.drawImage(art.room,0,0,W,H);sprite('hug',480,605,550);hearts(480,300,elapsedEnding);}
    return;
  }
  ctx.fillStyle=ctx.createPattern(art.paper,'repeat');ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffdfad8c';ctx.fillRect(0,0,W,H);
  for(const x of [0,926]){ctx.fillStyle='#9a5834';ctx.fillRect(x,0,34,H);ctx.fillStyle='#d39857';ctx.fillRect(x+5,0,8,H);}
  for(let n=Math.max(0,level-1);n<=goal;n++){
    const x=shelfX(n),y=shelfY(n);
    if(y< -45 || y>=floorLine) continue;
    const width=platforms[n][1], left=x-width/2;
    ctx.fillStyle='#925c3c35';ctx.fillRect(left,y+9,width,16);
    ctx.drawImage(art.wood,left,y,width,18);
    ctx.drawImage(art.books,left+9,y-35,45,35);
    if(n===goal && !['prize','return','landed'].includes(phase))sprite('mouse',x+61,y,24);
    if(n===level+1 && phase==='ready')marker(x,y-39,'↓');
  }
  ctx.drawImage(art.room,0,785,1536,239,0,529,960,111);
  shadow(catcher,601,42);
  if(phase==='hug'){
    const settle=1-Math.min(1,effect/.35);
    sprite('hug',catcher,601,185-5*settle+Math.sin(effect*3)*.8,1,Math.sin(effect*4)*.013);
    hearts(catcher,491,effect);return;
  }
  const carrySteps=[0,1,2,1];
  pose('catcher',carrySteps[Math.floor(carryTravel/19)%4],catcher,601,185,carryFace);
  if(phase==='return'||phase==='landed'){
    pose('cat',8,leo.x,leo.y,80,leo.face);
    sprite('mouse',leo.x+leo.face*44,leo.y-15,18,leo.face);
    return;
  }
  if(phase==='retrieve'){pose('cat',Math.floor(t*12)%6,leo.x,leo.y,80,leo.face);return;}
  if(phase==='prize'){
    const u=Math.min(1,effect/liftDuration);
    const ease=u*u*(3-2*u);
    const height=46+23*ease+.7*Math.sin(Math.PI*2*effect)*ease;
    sprite('sit',leo.x,leo.y,height,leo.face);
    sprite('mouse',leo.x+19+2*ease,leo.y-(height-26)*ease,24-6*ease,leo.face);
    return;
  }
  if(phase==='jump'){
    const index=leo.age<.18?7:leo.age<.42?2:8;
    pose('cat',index,leo.x,leo.y,80,leo.face);
  }else if(phase==='bounce') pose('cat',7,leo.x,leo.y,80,leo.face);
  else if(phase==='fall') pose('cat',8,leo.x,leo.y,80,leo.face);
  else if(phase==='crouch' || (phase==='scroll' && leo.age<.16)) pose('cat',6,leo.x,leo.y,80,leo.face);
  else sprite('sit',leo.x,leo.y,69+Math.sin(t*2.4)*.6,leo.face);
}
function frame(ms){
  const elapsed=last&&!document.hidden?(ms-last)/1000:0;last=ms;
  update(Math.min(elapsed,.045),elapsed);
  if(scene==='shelf')shelfDraw();else roomDraw();
  requestAnimationFrame(frame);
}
Promise.all(['room','paper','wood','books','hug','sit','lera','leo-motion','catcher','mouse','finale'].map(name=>new Promise((resolve,reject)=>{
  const im=new Image();im.onload=()=>{art[name]=im;resolve();};im.onerror=reject;im.src='art/'+name+'.webp';
}))).then(()=>{finalPic.src=art.finale.src;resetRoom();requestAnimationFrame(frame);}).catch(()=>{hint.textContent='Не удалось открыть картинки. Открой игру заново.';});
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)window.quiet();});
