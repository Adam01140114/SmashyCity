import {City} from './scene.js'
import {Model} from './models.js'
import {Getaway} from './game.js'
import {autos,garage,car,step,clamp,distance} from './physics.js'
import {pace,levels,budget} from './traffic.js'
import {AudioRig} from '../sound.js'
const $=id=>document.getElementById(id),menu=$('menu'),body=document.body
const put=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const key='slipstream.getaway.v2',prefs={model:'sport',mode:'Classic',seed:413,density:1,view:0,metric:0,muted:false,
 assist:false,reduce:matchMedia('(prefers-reduced-motion:reduce)').matches,detail:true,dead:.15,sensitivity:1,music:false,best:{}}
try{Object.assign(prefs,JSON.parse(localStorage.getItem(key)))}catch{}
if(!garage.includes(prefs.model))prefs.model='sport'
if(!Object.hasOwn(pace,prefs.mode))prefs.mode='Classic'
const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}}
const audio=new AudioRig(),city=new City($('road')),g=new Getaway(events,prefs)
let running=false,gas=prefs.assist,debug=false,modified=false,dirty=true,fleet=false,noticeUntil=0,bonusUntil=0,age=0
let last=0,acc=0,lastDraw=-1,pad,previous=[],lastRadar=-1,frames=[],times=[],draws=[],lastProfile=-1,siren,beat=-1
const keys=new Set(),touches=new Map()
function voice(type,hz){
 let ac=audio.ctx,src=ac.createOscillator(),v=ac.createGain()
 src.type=type;src.frequency.value=hz;v.gain.value=0;src.connect(v).connect(audio.master);src.start()
 return {src,vol:v.gain}
}
function note(hz,len,gain,delay=0,type='sine',end=hz){
 const {src,vol}=voice(type,hz),t=audio.ctx.currentTime+delay
 src.frequency.setValueAtTime(hz,t);src.frequency.exponentialRampToValueAtTime(end,t+len)
 vol.setValueAtTime(0,t);vol.linearRampToValueAtTime(gain,t+.012);vol.exponentialRampToValueAtTime(.0001,t+len);src.stop(t+len+.02)
}
function mix(){
 if(!audio.ctx||!audio.live)return
 const p=g.p,t=g.t,now=audio.ctx.currentTime
 audio.update({v:p.v*2,gas:p.gas,brake:p.brake,t,rpm:g.rpm,shift:g.shift,lean:Math.min(p.drift/4,1.95)})
 siren??=voice('sine',600)
 let d=g.traffic.cops.reduce((d,a)=>Math.min(d,distance(a,p)),68)
 siren.vol.setTargetAtTime(.063*clamp(1-d/62,0,1),now,.13)
 siren.src.frequency.setTargetAtTime(670+225*Math.sin(t*(d<12?7.5:3.8)),now,.05)
 if(prefs.music&&beat!==Math.floor(t*4)){
  beat=Math.floor(t*4);let hz=[82.4,82.4,110,98,65.4,73.4,82.4,123.5][beat%8]
  note(hz,.23,.16,0,'triangle')
  if(!(beat%2))note(105,.19,.23,0,'sine',35)
  if(beat%4===3||g.level>2)note(hz*4,.14,.043,.124,'triangle')
 }
}
function notice(t){put('notice',t);$('notice').hidden=false;noticeUntil=age+1.45}
function events(kind,d){
 if(kind==='award'){
  const el=$('bonus'),label=document.createElement('span'),value=document.createElement('b')
  label.textContent=d.label;value.textContent='+'+d.value+(g.combo>1?'  ×'+g.combo:'')
  el.replaceChildren(label,value);bonusUntil=age+.87
  if(!prefs.reduce)el.animate([{opacity:.4},{opacity:1}],{duration:145})
 }
 if(kind==='level')notice(['','','SUVs inbound','Interceptors inbound','Air support','Heavy patrols','Maximum heat'][g.level])
 if(kind==='block')notice('Roadblock ahead')
 if(kind==='hit'&&pad?.vibrationActuator&&!prefs.reduce){
  try{pad.vibrationActuator.playEffect('dual-rumble',{duration:110,weakMagnitude:d.force,strongMagnitude:d.force*.63}).catch(()=>{})}catch{}
 }
 if(!audio.live||!audio.ctx)return
 try{
  if(['hit','shift','flyby'].includes(kind))audio.fx(kind,d)
  if(kind==='coin'){note(880,.12,.112);note(1320,.19,.117,.06)}
  if(kind==='level'||kind==='repair')for(let i=0;i<3;i++)note([392,494,659][i],.26,.16,i*.085,'triangle')
  if(kind==='jump')note(180,.4,.08,0,'triangle',850)
  if(kind==='break'){note(165,.21,.21,0,'triangle',70);audio.fx('shift',{up:false})}
 }catch{}
}
function volume(){
 const el=$('audio'),title=prefs.muted?'Enable sound':'Mute sound'
 el.querySelector('use').setAttribute('href',prefs.muted?'#muted':'#sound')
 el.title=title+' (M)';el.setAttribute('aria-label',title)
 audio.volume(!prefs.muted&&!menu.open&&running)
}
function init(){if(!prefs.muted)try{audio.init()}catch{}}
function mute(){prefs.muted=!prefs.muted;init();volume();save()}
function view(){prefs.view=(prefs.view+1)%3;dirty=true;notice(['Chase','Wide','Overhead'][prefs.view]);save()}
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('fullBtn').hidden=true}}
function launch(){
 if(menu.open||running)return
 running=true;body.classList.add('driving');volume();last=performance.now()
}
function clear(){
 keys.clear();touches.clear()
 for(const b of document.querySelectorAll('.pressed'))b.classList.remove('pressed')
}
// Score-affecting changes take effect at the next restart.
const changed=()=>['mode','model','density','seed'].some(k=>prefs[k]!==g[k])
function update(){
 $('resetInfo').hidden=!changed()||!running||!!g.end
 $('resume').querySelector('span').textContent=g.end?'Play again':!running||changed()?'Start run':'Resume'
 $('retry').hidden=!!g.end||changed()||!running
 for(let id of ['metric','density'])Array.from($(id).children).forEach((el,i)=>el.setAttribute('aria-pressed',prefs[id]===i))
 Array.from($('cars').children).forEach((el,i)=>el.setAttribute('aria-pressed',prefs.model===garage[i]))
 put('hint',({Cruise:'Explore without police. Jump ramps and smash fences. Watch your car’s condition and stay out of deep water.',
 Hardcore:'Heat builds quickly. Use side streets and red repair kits to stay ahead of the pack.',
 Mayhem:'Race through all six wanted levels at nearly four times the usual pace.',
 Relaxed:'Longer breaks between wanted levels give you time to learn the streets and collect coins.',
 Classic:'Keep moving to avoid getting busted. Collect gold coins and find red repair kits to fix your car.'})[prefs.mode])
 put('miles',(g.s/(prefs.metric?1000:1609.344)).toFixed(2)+(prefs.metric?' km':' mi'))
 put('record',Math.floor(prefs.best[prefs.mode]||0).toLocaleString('en-US'))
}
function panel(show=false){
 fleet=show;put('title',fleet?'GARAGE':g.end?g.end.toUpperCase():'PAUSED')
 $('choices').hidden=fleet;$('fleet').hidden=!fleet;$('results').hidden=!g.end||fleet
 put('results',Math.floor(g.score).toLocaleString('en-US')+' pts  ·  '+fmt(g.t)+'  ·  '+g.coins+' coins'+(g.level?'  ·  '+g.level+' ★':''))
 put('wrecks',g.smashed);put('jumps',g.jumps);update();menu.scrollTop=0
}
function pause(show=false){
 if(menu.open)return
 clear();$('options').open=false
 if(g.end&&!modified){prefs.best[g.mode]=Math.max(Math.floor(g.score),prefs.best[g.mode]||0);save()}
 menu.showModal();panel(show);$('resume').focus({preventScroll:true});volume()
}
function play(restart=false){
 init()
 if(restart||g.end||changed()){
  g.reset(prefs);age=acc=0;lastRadar=lastDraw=lastProfile=-1;frames=[];times=[];draws=[];dirty=true;city.x=null
  modified=false;gas=prefs.assist;bonusUntil=noticeUntil=0;$('bonus').replaceChildren();$('notice').hidden=true
  running=false;clear()
 }
 menu.close();document.activeElement?.blur();launch();volume();last=performance.now()
}
function dismiss(){
 if(fleet){panel();return}
 if(g.end)return
 if(changed()){
  for(let k of ['mode','model','density','seed']){prefs[k]=g[k];if(k!=='density')$(k).value=prefs[k]}
  save()
 }
 menu.close();document.activeElement?.blur();last=performance.now();dirty=true;volume()
}
function setup(){
 $('stars').innerHTML='<svg><use href="#star"/></svg>'.repeat(6)
 $('health').innerHTML='<i></i>'.repeat(8)
 for(let k of garage){
  $('model').add(new Option(autos[k].name+' · '+autos[k].label,k))
  const btn=document.createElement('button'),img=document.createElement('canvas')
  img.width=246;img.height=174;const c=img.getContext('2d')
  c.setTransform(34,0,0,34,123,109);new Model(c).auto(car(0,'player',k,0,0),0)
  btn.append(img,autos[k].name)
  const sub=document.createElement('small');sub.textContent=autos[k].label;btn.append(sub)
  btn.onclick=()=>{$('model').value=prefs.model=k;save();update()}
  $('cars').append(btn)
 }
 for(let k of ['reduce','detail','music','assist','mode','model','sensitivity','dead','seed']){
  const el=$(k),box=el.type==='checkbox',number=['range','number'].includes(el.type)
  el[box?'checked':'value']=prefs[k]
  el.onchange=()=>{
   prefs[k]=box?el.checked:number?clamp(+el.value,+el.min,+el.max):el.value
   if(k==='seed')el.value=prefs.seed=Math.floor(prefs.seed)
   if(k==='assist')gas=prefs.assist
   save();update();dirty=true
  }
 }
 for(let k of ['metric','density'])Array.from($(k).children).forEach((el,i)=>el.onclick=()=>{prefs[k]=i;save();update();dirty=true})
 menu.oncancel=e=>{e.preventDefault();dismiss()}
 $('resume').onclick=()=>play();$('retry').onclick=()=>play(true);$('back').onclick=()=>panel()
 $('pauseBtn').onclick=()=>pause();$('garage').onclick=()=>pause(true)
 $('audio').onclick=mute;$('view').onclick=view;$('fullBtn').onclick=full
 $('fullBtn').hidden=!document.fullscreenEnabled;volume()
}
addEventListener('keydown',e=>{
 const code=e.code
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(menu.open){
  if(!e.repeat&&!['INPUT','SELECT'].includes(e.target.tagName)){
   if(code==='KeyR')play(true);else if(code==='KeyG')panel(!fleet);else if(code==='KeyP')dismiss()
  }
  return
 }
 if(['Space','Enter'].includes(code)&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return
 if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space'].includes(code)){
  e.preventDefault();keys.add(code);if(!e.repeat){init();launch()}return
 }
 if(e.repeat)return
 if(code==='KeyE'){init();gas=running?!gas:true;launch()}
 else if(code==='KeyC')view()
 else if(code==='KeyM')mute()
 else if(code==='KeyF')full()
 else if(code==='KeyP'||code==='Escape'){e.preventDefault();pause()}
 else if(code==='KeyG')pause(true)
 else if(code==='KeyR')play(true)
 else if(code==='Enter'){init();launch()}
 else if(code==='Backquote'||code==='F2'){e.preventDefault();debug=!debug;$('debug').hidden=!debug;dirty=true}
 else if(debug){
  if(/^Digit[1-6]$/.test(code)&&g.mode!=='Cruise'){
   g.level=+code[5];g.heat=levels[g.level];g.spawn=0;g.chopper=null
  }else if(code==='KeyH')g.freeze=!g.freeze
  else if(code==='KeyB')g.event=0
  else if(code==='KeyI')g.p.hp=100
  else return
  modified=true
 }
})
addEventListener('keyup',e=>keys.delete(e.code))
for(let b of document.querySelectorAll('[data-control]')){
 b.onpointerdown=e=>{
  e.preventDefault();b.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,b.dataset.control);b.classList.add('pressed');init();launch()
 }
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{touches.delete(e.pointerId);b.classList.remove('pressed')}
}
addEventListener('resize',()=>{city.resize();dirty=true})
function suspend(){clear();if(running&&!menu.open&&!g.end)pause()}
addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
addEventListener('gamepaddisconnected',()=>{if(pad)suspend();previous=[]})
function control(){
 try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected)}catch{pad=null}
 const btn=i=>pad?.buttons[i]?.value||0
 if(pad){
  const press=i=>btn(i)>.5&&!previous[i]
  if(press(9))menu.open?play():pause()
  else if(menu.open&&press(0))play()
  else if(press(3))play(true)
  else if(press(2)&&!menu.open)view()
  previous=pad.buttons.map(b=>b.pressed)
 }
 if(menu.open)return
 const on=k=>keys.has(k)||[...touches.values()].includes(k)
 let x=pad?.axes[0]||0,xStick=Math.sign(x)*clamp((Math.abs(x)-prefs.dead)/(1-prefs.dead),0,1)
 let steer=Number(on('ArrowRight')||on('KeyD'))-Number(on('ArrowLeft')||on('KeyA'))+xStick+btn(15)-btn(14)
 let brake=on('ArrowDown')||on('KeyS')?1:btn(6),throttle=on('ArrowUp')||on('KeyW')?1:btn(7),hand=on('Space')||btn(0)>.5
 if(!running&&(Math.abs(steer)>.13||throttle>.12||brake>.12||hand)){init();launch()}
 return {turn:clamp(steer*prefs.sensitivity,-1,1),gas:gas?1:throttle,brake,hand}
}
function stats(){
 const p=g.p,w=g.world,a=g.traffic
 function pct(arr){const sorted=arr.slice().sort((a,b)=>a-b);return [.5,.95].map(x=>(sorted[Math.floor(x*sorted.length)]||0).toFixed(1)).join(' / ')}
 put('debug',[
  'Seed '+g.seed+'   '+g.mode+'   '+g.model+'   '+g.t.toFixed(1)+' s',
  'p50 / p95 ms   '+pct(frames)+'   sim '+pct(times),
  'Draw '+pct(draws)+'  '+city.w+'x'+city.h+'   '+frames.length+' samples',
  'Surface '+(p.surface||g.world.surface(p.x,p.y))+'   pos '+[p.x,p.y,p.z].map(v=>v.toFixed(1)).join(', '),
  'Speed '+p.forward.toFixed(2)+'   slide '+p.drift.toFixed(2)+'   HP '+p.hp.toFixed(1),
  'Chunks '+w.chunks.size+'   generated '+w.generated+'   changes '+w.changes.size,
  'Cars '+g.cars.length+'   contacts '+g.contacts+'   FX '+g.fx.length+'   props '+g.loose.length,
  'Spawns '+a.approved+'   rejected '+a.failed,
  'Level '+g.level+'   heat '+g.heat.toFixed(1)+(g.freeze?' frozen':'')+'   cost '+g.used+'/'+budget[g.level],
  'Pressure '+g.pressure.toFixed(2)+'   next '+Math.max(0,g.spawn).toFixed(2)+'   relief '+Math.max(0,g.breath).toFixed(1),
  ...a.cops.slice(0,5).map(b=>b.id+' '+b.p.name+' '+b.role+' '+b.state),
  '1-6 heat  H freeze  B event  I repair  F2 hide',modified?'Practice run, records disabled':''
 ].join('\n'))
}
function hud(){
 const p=g.p,hp=p.hp
 put('score',String(Math.floor(g.score)).padStart(6,'0'));put('coins',g.coins);put('clock',fmt(g.t))
 put('speed',Math.round(p.v*(prefs.metric?3.6:2.23694)));put('units',(p.forward<-.3?'R ':'')+(prefs.metric?'KM/H':'MPH'))
 put('region',g.region);$('auto').hidden=!gas
 if($('stars').dataset.level!==String(g.level)){
  $('stars').dataset.level=g.level;$('stars').setAttribute('aria-label','Wanted level '+g.level+' of 6');$('stars').hidden=!g.level
  for(let i=0;i<6;i++)$('stars').children[i].classList.toggle('lit',i<g.level)
 }
 if($('health').dataset.value!==String(hp)){
  $('health').dataset.value=hp;$('health').style.setProperty('--health',hp>49?'#52eda2':hp>24?'#ffbe36':'#ff5442')
  for(let i=0;i<8;i++)$('health').children[i].classList.toggle('ok',i<hp*.08)
  $('health').setAttribute('aria-label','Vehicle condition '+Math.ceil(hp)+'%')
 }
 $('capture').hidden=g.capture<=.03&&p.wet<=.03
 if(!$('capture').hidden){
  $('capture').querySelector('b').textContent=p.wet>.03?'Deep water!':'Boxed in!'
  $('capture').querySelector('i').style.transform='scaleX('+Math.max(g.capture,p.wet/1.12)+')'
 }
 if(age>=noticeUntil)$('notice').hidden=true
 if(age>=bonusUntil&&$('bonus').firstChild)$('bonus').replaceChildren()
 if(debug&&age-lastProfile>.3){stats();lastProfile=age}
}
function onRefresh(){
 requestAnimationFrame(onRefresh)
 let now=performance.now()
 if(!running||now-last>6)frame(now)
}
setInterval(()=>{
 const now=performance.now()
 if(!document.hidden&&!menu.open&&running&&now-last>=29)frame(now)
},16)
function frame(now){
 const diff=Math.max(0,now-last),elapsed=Math.min(.1,diff*.001);last=now
 const input=control()
 if(!menu.open)age+=elapsed
 if((menu.open||!running&&now-lastDraw<60)&&!dirty)return
 const start=performance.now()
 if(!menu.open&&running&&!g.end&&input){
  acc+=elapsed
  while(acc>=step&&!g.end){g.step(input);acc-=step}
  if(diff>=3){frames.push(diff);times.push(performance.now()-start);if(frames.length>300){frames.shift();times.shift()}}
  try{mix()}catch{}
 }
 const begin=performance.now()
 city.draw(g,prefs,age,debug)
 if(age-lastRadar>.062||dirty){city.radar($('radar'),g,age);lastRadar=age}
 draws.push(performance.now()-begin);if(draws.length>300)draws.shift()
 lastDraw=now;dirty=false;hud()
 if(g.end&&!menu.open)pause()
}
setup()
await Promise.allSettled([document.fonts.load('700 20px Mont'),document.fonts.load('italic 700 40px Barlow')])
onRefresh();body.classList.remove('loading')
