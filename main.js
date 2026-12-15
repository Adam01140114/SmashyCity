import {Drive,clamp,mph} from './drive.js';
import {AudioRig} from './sound.js';
import {Scene,region} from './scene.js';
import {drawDial} from './dial.js';

const $=id=>document.getElementById(id);
const storage={
  // (under the game's name; settings kept under the old one before it was Smashy City are read from there till saved)
  read(key,initial){try{return JSON.parse(localStorage.getItem('smashycity-'+key)??localStorage.getItem('slip'+'stream-'+key))??initial}catch{return initial}},
  put(key,val){try{localStorage.setItem('smashycity-'+key,JSON.stringify(val))}catch{}}
}
let muted=storage.read('muted',false),metric=storage.read('metric',0),view=storage.read('cam',0),high=storage.read('best',0),density=storage.read('traffic',1);
let auto=false,scene,started=false,paused=false,dirty=true,ready=false;
let key=new Set(),pointers=new Map(),controller={},padLast=[];
const audio=new AudioRig(),game=new Drive(event,density);
const fmt=v=>Math.round(v).toString().padStart(6,'0');
const unit=()=>metric?'KM/H':'MPH',convert=v=>Math.round(v*(metric?3.6:mph));
const update=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value};
let noticeTimer,bonusAnim,lastDial=-1;
function notify(s){
  clearTimeout(noticeTimer);$('notice').hidden=false;update('notice',s);noticeTimer=setTimeout(()=>$('notice').hidden=true,1480)
}
function bonus(line,large,time=900){
  const area=$('bonus');
  if(bonusAnim)bonusAnim.cancel();
  area.replaceChildren();
  const span=document.createElement('span');span.textContent=line;area.appendChild(span);
  const pts=document.createElement('b');pts.textContent=large;area.appendChild(pts);
  bonusAnim=area.animate([{opacity:0,transform:'translate(-50%,10px) scale(.82)'},{opacity:1,transform:'translate(-50%,0) scale(1.06)',offset:.13},{opacity:1,transform:'translate(-50%,0) scale(1)',offset:.67},{opacity:0,transform:'translate(-50%,-22px)'}],{duration:time,easing:'ease-out',fill:'forwards'})
}
function event(type,obj){
  audio.fx(type,obj);
  if(type==='pass'){
    if(obj.close)bonus((obj.razor?'Threaded gap':'Near miss')+' · '+(metric?obj.gap.toFixed(2)+' m':(obj.gap*3.28084).toFixed(1)+' ft'),'+'+obj.pts,1150);
    else if(!bonusAnim||bonusAnim.playState==='finished')bonus('Pass','+'+obj.pts,615);
    if(game.score>high){high=game.score;storage.put('best',high)}
  }
  if(type==='hit'){
    bonus(obj.side?'Scrape':'Impact',obj.loss?'−'+obj.loss:'Combo reset',920)
    try{let pad=navigator.getGamepads?.()?.[0];pad?.vibrationActuator?.playEffect('dual-rumble',{duration:150,weakMagnitude:.55,strongMagnitude:obj.force}).catch(()=>{})}catch{}
  }
}
function display(){
  update('score',fmt(game.score));update('record',fmt(high));update('multiplier','x'+game.combo.toFixed(1));
  $('combo').style.transform='scaleX('+(game.timer/5.5)+')';
  update('speed',convert(game.v));update('gear',game.gear);update('units',unit());
  $('auto').hidden=!auto;
  if(Math.abs(lastDial-game.rpm)>24||dirty){drawDial($('dial'),game.rpm);lastDial=game.rpm}
  for(let side of [-1,1]){
    const near=game.cars.some(a=>a.s>game.s-4.8-a.l*.5&&a.s<game.s+1.1&&(a.x-game.x)*side>0&&(a.x-game.x)*side<3.25);
    $(side===1?'warnR':'warnL').style.opacity=near?1:0
  }
}
function setSound(){
  $('audio').querySelector('use').setAttribute('href',muted?'#muted':'#sound');
  const label=muted?'Enable sound':'Mute sound';
  $('audio').setAttribute('aria-label',label);$('audio').title=label+' (M)';
  audio.volume(!muted&&started&&!paused)
}
function changeSound(){if(!muted)audio.volume(false);else audio.init();muted=!muted;storage.put('muted',muted);setSound()}
function camera(){
  view=(view+1)%3;storage.put('cam',view);dirty=true;
  notify(['Chase camera','High chase camera','Hood camera'][view]);
}
function begin(){
  if(started||paused||!ready)return;
  started=true;document.body.classList.add('driving');
  if(!muted)audio.init();setSound();previous=performance.now();
}
function releaseAll(){
  key.clear();pointers.clear();document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))
}
function choice(id,num){Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===num)))}
function menuStats(){
  document.querySelector('.hint').textContent='Pass within '+(metric?'1.2 m':'4 ft')+' to build a combo. Chain close passes within 5.5 seconds to keep it going.';
  update('zone',region(game.s));update('miles',(game.s/(metric?1000:1609.344)).toFixed(2)+(metric?' km':' mi'));
  update('topSpeed',convert(game.peak)+' '+unit().toLowerCase());
  update('misses',game.near);
  choice('density',density);choice('metric',metric);
  $('resetInfo').hidden=game.density===density;
  $('resume').querySelector('span').textContent=density===game.density?'Resume':'New run'
}
function pause(){
  if(!ready||paused)return;
  releaseAll();paused=true;audio.volume(false);
  if(bonusAnim?.playState==='running')bonusAnim.pause();
  menuStats();$('menu').showModal();$('resume').focus()
}
function closeMenu(reset=false){
  paused=false;$('menu').close();
  if(reset||density!==game.density){
    auto=false;started=false;game.reset(density);document.body.classList.remove('driving');releaseAll();$('notice').hidden=true;
    if(bonusAnim)bonusAnim.finish();
    storage.put('traffic',density)
  }else if(bonusAnim?.playState==='paused')bonusAnim.play();
  previous=performance.now();accumulator=0;dirty=true;setSound();
}
function togglePause(){paused?closeMenu():pause()}
function cruise(){
  if(paused)return;begin();auto=!auto;notify(auto?'Auto throttle on':'Auto throttle off')
}
async function fullscreen(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{if(!paused)notify('Fullscreen unavailable')}
}
$('audio').onclick=changeSound;$('view').onclick=camera;$('pauseBtn').onclick=togglePause;
$('retry').onclick=()=>closeMenu(true);$('resume').onclick=()=>closeMenu();$('fullBtn').onclick=fullscreen;
if(!document.fullscreenEnabled)$('fullBtn').style.display='none';
$('menu').addEventListener('cancel',e=>{e.preventDefault();closeMenu()});
for(const k of ['density','metric'])Array.from($(k).children).forEach((b,i)=>b.onclick=()=>{
  if(k==='density')density=i;else{metric=i;storage.put('metric',metric)}
  menuStats();dirty=true;
});
const driveKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Space'];
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||!ready)return;
  let k=e.code;
  if(k==='Space'&&document.activeElement.tagName==='BUTTON')return;
  if(['Escape','KeyP','KeyM','KeyC','KeyE','KeyF','KeyR',...driveKeys].includes(k))e.preventDefault();
  if(e.repeat)return;
  if(k==='Escape'||k==='KeyP'){togglePause();return}
  if(k==='KeyR'){closeMenu(true);return}
  if(k==='KeyF'){fullscreen();return}
  if(k==='KeyM'){changeSound();return}
  if(paused)return;
  if(k==='KeyC'){camera();return}
  if(k==='KeyE'){cruise();return}
  if(driveKeys.includes(k)){begin();key.add(k)}
});
window.addEventListener('keyup',e=>key.delete(e.code));
window.addEventListener('blur',()=>{releaseAll();if(started&&!paused)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)pause()});
window.addEventListener('resize',()=>{if(scene){scene.resize();dirty=true}});
for(let b of document.querySelectorAll('[data-control]')){
  b.onpointerdown=e=>{
    if(paused)return;e.preventDefault();b.setPointerCapture(e.pointerId);
    b.classList.add('pressed');pointers.set(e.pointerId,b.dataset.control);begin()
  };
  b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{
    pointers.delete(e.pointerId);b.classList.remove('pressed')
  };
  b.oncontextmenu=e=>e.preventDefault()
}
document.querySelectorAll('.tool').forEach(b=>b.addEventListener('pointerup',()=>b.blur()));
function gamepad(){
  let p;
  try{p=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{}
  if(!p){controller={gas:0,brake:0,turn:0};padLast=[];return}
  const down=i=>p.buttons[i]?.pressed||false,edge=i=>down(i)&&!padLast[i];
  if(edge(9))togglePause();
  if(!paused&&edge(3))camera();
  if(paused&&edge(0))closeMenu();
  if(edge(2))closeMenu(true);
  if(!paused&&edge(4))cruise();
  const axis=p.axes[0]||0;
  controller={turn:down(14)?-1:down(15)?1:Math.abs(axis)>.1?(axis-.1*Math.sign(axis))/.9:0,
    gas:down(0)?1:p.buttons[7]?.value||0,brake:down(1)?1:p.buttons[6]?.value||0};
  padLast=p.buttons.map(x=>x.pressed);
  if(!paused&&(controller.gas>.1||Math.abs(controller.turn)>.2||controller.brake>.1))begin()
}
function controls(){
  const touch=Array.from(pointers.values()),held=(k,alt)=>key.has(k)||key.has(alt)||touch.includes(k);
  const brake=held('KeyS','ArrowDown')||key.has('Space')?1:controller.brake;
  const gas=auto||held('KeyW','ArrowUp')?1:controller.gas;
  return {turn:(Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft')))||controller.turn,gas,brake}
}
let previous=performance.now(),accumulator=0,step=1/120;
function frame(t){
  let elapsed=clamp((t-previous)*.001,0,.15);previous=t;
  gamepad();
  if(started&&!paused){
    let inp=controls();
    for(accumulator+=elapsed;accumulator>=step;accumulator-=step)game.step(step,inp);
    audio.update(game)
  }
  if(dirty||started&&!paused){
    scene.draw(game,view,!started);display();dirty=false;
  }
  requestAnimationFrame(frame)
}
async function load(){
  // (your car's drawn, not a picture: scene.js player)
  let sky=new Image();sky.src='assets/pacific.webp';
  await Promise.all([sky.decode(),document.fonts.load('700 20px Mont')]);
  scene=new Scene($('road'),sky);
  window.HW={game,scene};      // (for the tests: tools/game.test.js)
  ready=true;setSound();frame(performance.now());
  document.body.classList.remove('loading')
}
load().catch(e=>{console.error(e);$('load').textContent='Could not load the road. Refresh to try again.'});
