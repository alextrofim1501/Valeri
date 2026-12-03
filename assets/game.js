'use strict';
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const title = document.querySelector('#title'), hint = document.querySelector('#hint');
const home = document.querySelector('#home'), sound = document.querySelector('#sound');
const art = {}, W = 960, H = 640;
let scene = 'room', t = 0, last = 0, muted = false, audio;
let girl, destination, walkAction, facing, ball, shelf, leo, phase, level, camera, catcher, direction, effect;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const platforms = [235, 505, 740, 470, 210, 435, 700, 450];
function resetRoom() {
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
  scene=next;home.hidden=false;
  if(next==='shelf'){
    title.textContent='Книжные полки · 0';hint.textContent='Коснись следующей полки — Лео прыгнет туда';
    level=0;camera=0;catcher=480;direction=1;phase='ready';shelf=platforms[0];leo={x:shelf,y:405,face:1};
  }else{
    title.textContent='Клубок для Лео';hint.textContent='Коснись ковра, чтобы покатить клубок';
    ball={x:275,y:520,goalX:275,goalY:520,roll:0};leo={x:590,y:515,face:-1};phase='rest';effect=0;
  }
}
function shelfX(n){return platforms[n%platforms.length];}
function shelfY(n){return 405-n*113+camera;}
function input(x,y){
  wake();
  if(scene==='room'){
    const books=x>599 && y<473 || Math.hypot(x-665,y-473)<64;
    const yarn=x<142 && y>483;
    walkAction=books?'shelf':yarn?'yarn':null;
    destination=books?{x:612,y:492}:yarn?{x:156,y:550}:{x:clamp(x,55,905),y:clamp(y,443,595)};
    if(destination.x!==girl.x)facing=Math.sign(destination.x-girl.x);
  }else if(scene==='shelf' && phase==='ready'){
    phase='jump';leo.start=leo.x;leo.end=clamp(x,32,928);leo.face=Math.sign(leo.end-leo.x)||1;
    leo.age=0;leo.base=shelfY(level);tone(360,.12);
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
function update(dt){
  t+=dt;
  if(scene==='room'){
    if(move(girl,destination.x,destination.y,250,dt) && walkAction) enter(walkAction);
    return;
  }
  if(scene==='yarn'){
    if(phase==='chase'){
      const atGoal=move(ball,ball.goalX,ball.goalY,480,dt);if(!atGoal)ball.roll+=dt*8;
      const dx=ball.x-leo.x;if(Math.abs(dx)>8)leo.face=Math.sign(dx);
      if(move(leo,ball.x,ball.y,260,dt) && atGoal){phase='rest';effect=1.5;purr();}
    }else effect=Math.max(0,effect-dt);
    return;
  }
  if(phase==='fall'){
    catcher+=(leo.x-catcher)*Math.min(1,dt*12);
    leo.v+=850*dt;leo.y+=leo.v*dt;
    if(leo.y>=511){catcher=leo.x;phase='hug';effect=0;purr();hint.textContent='Мур-мур…';}
    return;
  }
  if(phase==='hug'){
    effect+=dt;
    if(effect>2.5) enter('shelf');
    return;
  }
  catcher+=direction*160*dt;
  if(catcher>885 || catcher<75){catcher=clamp(catcher,75,885);direction*=-1;}
  if(phase==='scroll'){
    camera=Math.min(level*113,camera+300*dt);leo.y=shelfY(level);
    if(camera===level*113)phase='ready';
  }
  if(phase==='jump'){
    const endTime=.72;
    leo.age=Math.min(endTime,leo.age+dt);
    const u=leo.age/endTime;
    leo.x=leo.start+(leo.end-leo.start)*u;
    leo.y=leo.base-113*u-122*4*u*(1-u);
    if(u===1){
      if(Math.abs(leo.x-shelfX(level+1))<=106){
        level++;phase='scroll';title.textContent='Книжные полки · '+level;tone(460+level%8*40,.16);
      }else{phase='fall';leo.v=160;hint.textContent='Лера, лови!';}
    }
  }
}
function sprite(id,x,feet,height,face=1,angle=0){
  const im=art[id],width=height*im.width/im.height;
  ctx.save();ctx.translate(x,feet);ctx.rotate(angle);ctx.scale(face,1);
  ctx.drawImage(im,-width/2,-height,width,height);ctx.restore();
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
    shadow(661,486,36);sprite('sit',661,486,101,-1);
    const walking=Math.hypot(destination.x-girl.x,destination.y-girl.y)>2;
    const step=walking?Math.sin(t*15):0;
    shadow(girl.x,girl.y,42);sprite('walk',girl.x,girl.y-Math.abs(step)*5,208+(girl.y-490)*.25,facing,step*.025);
  }else{
    sprite('walk',125,488,186);
    ctx.save();ctx.translate(ball.x,ball.y-15);ctx.rotate(ball.roll);
    ctx.beginPath();ctx.arc(0,0,20,0,Math.PI*2);ctx.fillStyle='#b56591';ctx.fill();
    ctx.save();ctx.clip();ctx.strokeStyle='#efbbd1';ctx.lineWidth=2;
    for(let i=-30;i<=25;i+=6){ctx.beginPath();ctx.ellipse(i,-2,18,34,.5,0,Math.PI*2);ctx.stroke();}ctx.restore();ctx.restore();
    sprite(phase==='chase'?'jump':'sit',leo.x,leo.y+(phase==='chase'?Math.sin(t*18)*5:0),phase==='chase'?72:112,leo.face);
    if(effect>0)hearts(leo.x,leo.y-95,1.5-effect);
  }
}
function shelfDraw(){
  ctx.fillStyle=ctx.createPattern(art.paper,'repeat');ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffdfad8c';ctx.fillRect(0,0,W,H);
  for(const x of [0,926]){ctx.fillStyle='#9a5834';ctx.fillRect(x,0,34,H);ctx.fillStyle='#d39857';ctx.fillRect(x+5,0,8,H);}
  for(let n=Math.max(0,level-1);n<=level+4;n++){
    const x=shelfX(n),y=shelfY(n);
    if(y< -45 || y>460) continue;
    ctx.fillStyle='#925c3c35';ctx.fillRect(x-108,y+9,216,16);
    ctx.drawImage(art.wood,x-108,y,216,18);
    ctx.drawImage(art.books,x-99,y-35,45,35);
    if(n===level+1 && phase==='ready')marker(x,y-39,'↓');
  }
  ctx.drawImage(art.room,0,785,1536,239,0,529,960,111);
  shadow(catcher,601,42);sprite(phase==='hug'?'hug':'pillow',catcher,601,185);
  if(phase==='hug'){hearts(catcher,491,effect);return;}
  const flying=phase==='jump'||phase==='fall';
  sprite(flying?'jump':'sit',leo.x,leo.y,flying?55:76,leo.face);
}
function frame(ms){
  const dt=last?Math.min((ms-last)/1000,.045):0;last=ms;
  update(dt);
  if(scene==='shelf')shelfDraw();else roomDraw();
  requestAnimationFrame(frame);
}
Promise.all(['room','paper','wood','books','walk','pillow','hug','sit','jump'].map(name=>new Promise((resolve,reject)=>{
  const im=new Image();im.onload=()=>{art[name]=im;resolve();};im.onerror=reject;im.src='art/'+name+'.webp';
}))).then(()=>{resetRoom();requestAnimationFrame(frame);}).catch(()=>{hint.textContent='Не удалось открыть картинки. Открой игру заново.';});
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)window.quiet();});
