import {leagues,meetLegend,nearLegend,challenge} from './legends.js'
import {TUNE,TUNE_KIND,TUNE_LABEL,TUNE_RANGE,setTune,resetTune,tuneDefaults,SWITCH,SWITCH_LABEL,setSwitch,setSwitches,switchState} from './tune.js'
import {startChop,canSell,match,quote} from './chop.js'
import {CONTACTS as PHONEBOOK,DISCOUNT,quote as callQuote,dial,phone as handset,ringLabel,answer,decline} from './phone.js'
import {cry} from './reactions.js'
import {runs,bigScore,detourLabel} from './errands.js'
import {openAt,closedText} from './shops.js'
import {handlingLabel,tires} from './tires.js'
import {huntLabel,pursuitMusic} from './escape.js'
import {STATIONS,radio,playing,turn,stationOf} from './radio.js'
import {showroom,trophies,earn,acquire,prices as SHOP,milestones as MILES} from './collection.js'
import {bend} from './earth.js'
import {roadLimit} from './physics.js'
import {ambience} from './rhythm.js'
import {accept,offers,mergeRep,prizes,record as careerWin,totals} from './careers.js'
import {workshop,install,combine,finds} from './workshop.js'
import {restore,damageLabel} from './destruction.js'
import {expedition} from './freight.js'
import {lifeHint,browse,useStop} from './living.js'
import {VERSION,RELEASED} from './version.js'
import {startSpot} from './start.js'
import {atmosphere,skyState,mountainMist} from './sky.js'
import {chooseCity,visits} from './metro.js'
import {secrets} from './discovery.js'
import {hideouts,cityDirectory,biomeAt as climateAt,B,World} from './world.js'
import {toggleUnderground} from './underground.js'
import {toggleSeries} from './midnight.js'
import {ridgeI} from './outdoors.js'
import {tripHint} from './roadtrip.js'
import {startTour,TOURS} from './tours.js'
import {roadCard} from './records.js'
import {City,POVS,walkHeading} from './scene.js'
import {walkWorld} from './flatview.js'
import {setTuning,tuningState} from './tuning.js'
import {buddy} from './buddy.js'
import * as cloud from './cloud.js'
import {Model} from './models.js'
import {Getaway} from './game.js'
import {stuntRate,stuntMix} from './stuntcam.js'
import {rockWarning} from './runoff.js'
import {autos,garage,car,step,clamp,distance,setWet} from './physics.js'
import {flyingGun} from './air.js'          // armed and airborne: when the crosshair is real
import {pace,levels,budget,STARS} from './traffic.js'
import {starText} from './wanted.js'
import {Turntable,CHARS} from './crew.js'
import {carNear,carToward,screenDir,moveAxes,SPRINT} from './walker.js'
import {doorNear as _doorNear,exitNear as _exitNear,towerNear as _towerNear} from './inside.js'
import {Net} from './net.js'
import {Third,PMIN,PMAX,LOOK} from './third.js'
import {Nav,MapScreen,dist} from './nav.js'
import {Map3D} from './map3d.js'
import {doorNear,exitNear,towerNear,roomAt} from './inside.js'
import {engine,scene,passing,stereo} from './acoustics.js'
import {wild} from './wildlife.js'
import {drivingSound} from './feel.js'
import {AudioRig} from '../sound.js'
const $=id=>document.getElementById(id),menu=$('menu'),crew=$('crew'),body=document.body
const put=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
// the driving view: 3D (city/third.js drive - PROGRESS-LOOP.md), or the classic 2D painter (Settings, or ?view3d=0)
const VIEW3D=new URLSearchParams(location.search).get('view3d')
// (?seed=N: that world every run, not a new one each time - for sharing a world, and for the tests)
const PIN=Math.floor(+new URLSearchParams(location.search).get('seed'))||0

// ?block=<right>,<ahead> - START THIS SEED'S WORLD A WHOLE BLOCK ALONG, WITHOUT CHANGING THE WORLD.
//
// Asked for as "a seed like 7457997 but the car starts one street block to the right". There is no
// such seed: city/start.js derives the start FROM the seed, so every other seed is a different
// world. What was wanted is the same world from a different spot, and that is an offset, not a seed.
//
// Measured in BLOCKS (B = 48 m, one street block) and in the car's own frame at the moment it
// starts, because "to the right" is what you see out of the window. The start heading is always 0,
// which in this codebase is +y - see main.js's own atan2(dx,dy) - so right is +x and ahead is +y.
// It is written as a frame rather than as east/north so it keeps meaning what it says if the start
// heading ever stops being 0.
//
// It does NOT check that the new spot is road. city/start.js works hard to begin somewhere you can
// drive away from, and stepping a block in a straight line can land in water, in a building, or off
// the map. Nothing can guess which block you meant, so this does what it is told and the status
// strip names the zone it put you in - one block west of seed 7457997 is the open ocean.
const BLOCK=new URLSearchParams(location.search).get('block')
// Takes the seed, not a world, and builds one only when the parameter is actually set - this runs on
// every reset and a World is not free.
const startFor=(seed)=>{
 if(!BLOCK)return null
 const [r=0,f=0]=BLOCK.split(',').map(Number)
 if(!Number.isFinite(r)||!Number.isFinite(f))return null
 const s=startSpot(new World(seed),seed)
 return {...s,x:s.x+r*B,y:s.y+f*B}
}
// (saved settings and best scores: under the game's name - and, the first time, brought over from the key the game
//  kept them under before it was Smashy City)
const key='smashycity.v2',oldKey='slipstream'+'.getaway.v2',prefs={model:'sport',mode:'Classic',seed:413,density:1,view:0,metric:0,muted:false,
 crashSlow:true,stuntSlow:true,assist:false,pinSeed:false,reduce:matchMedia('(prefers-reduced-motion:reduce)').matches,detail:true,graphics:'balanced',dead:.15,sensitivity:1,music:false,radio:'neon',quiet:false,keepWorld:false,tod:'cycle',weather:'changing',best:{},
 chars:[0,3,1,2],players:1,models:['sport','sedan','pickup','van'],zoom:[1,1,1,1],bank:0,owned:null,stats:{runs:0,cash:0,distance:0,smashed:0},updated:0}
try{if(localStorage.getItem(key)==null&&localStorage.getItem(oldKey)!=null){localStorage.setItem(key,localStorage.getItem(oldKey));localStorage.removeItem(oldKey)}Object.assign(prefs,JSON.parse(localStorage.getItem(key)))}catch{}
// THE WORLD-GENERATION KNOBS SURVIVE A RELOAD (city/tune.js). A developer's menu that forgets what it
// was set to the moment the page reloads is a menu you cannot work with - you would set the same four
// sliders again every time you tested anything. They ride in prefs like every other setting, and the
// panel shows all four with their numbers, so a world left tuned says so plainly. Written before the
// first chunk is built, which is the only time it is free: everything after would want a rebuild.
try{const t=prefs.tune;if(t&&typeof t==='object')for(const k in t)setTune(k,t[k])}catch{}
try{setSwitches(prefs.switches)}catch{}
// ...and the per-car stats he dragged (city/tuning.js). Before anything reads a car - the shop's
// pictures, the first chunk of traffic, the police - so there is never a frame where the game is
// driving one car and describing another.
try{setTuning(prefs.cars)}catch{}
if(!garage.includes(prefs.model))prefs.model='sport'
// the car shop: what each car costs in banked cash (the cash you pick up goes in the bank as you go); you start with the
// Comet and the Cruiser - and keep whatever you were driving before there was a shop
let paintGarage=null
if(!Array.isArray(prefs.owned))prefs.owned=[...new Set(['sport','sedan',prefs.model,...(prefs.models||[])])].filter(k=>garage.includes(k))
prefs.bank=Math.max(0,Math.floor(+prefs.bank||0));prefs.stats={runs:0,cash:0,distance:0,smashed:0,...(prefs.stats||{})}
prefs.owned=[...new Set(['sport','sedan',...prefs.owned.filter(k=>garage.includes(k))])]
earn(prefs,0)
const owns=k=>prefs.owned.includes(k)
if(!owns(prefs.model))prefs.model='sport'
if(!Object.hasOwn(pace,prefs.mode))prefs.mode='Classic'
prefs.view=prefs.view%POVS.length
// couch co-op is up to FOUR now. Anything saved from an older build, or nonsense, lands on 1.
prefs.players=Math.min(4,Math.max(1,Math.round(+prefs.players||1)))
// each player's own zoom on the driving camera (the right stick in a vehicle, the mouse wheel; R3 puts it back)
// THE ZOOM A RUN STARTS AT is the developer knob, not a hard 1. Robert: "add a default zoom slider
// in the developer tools, i want to change it so the game starts out being more zoomed out." The
// wheel and the right stick still move you off it whenever you like; this is only where you begin
// and where the pad's reset button puts you back to.
const ZOOM=[.45,1.8];if(!Array.isArray(prefs.zoom))prefs.zoom=[1,1];prefs.zoom=[0,1].map(k=>Math.min(ZOOM[1],Math.max(ZOOM[0],+prefs.zoom[k]||TUNE.startZoom)))
if(!Array.isArray(prefs.models))prefs.models=[prefs.model,'sedan'];prefs.models=prefs.models.map(m=>garage.includes(m)&&prefs.owned.includes(m)?m:'sport').concat('sedan').slice(0,2);prefs.models[0]=prefs.model
const save=()=>{prefs.tune={...TUNE};prefs.switches=switchState();const {online,...keep}=prefs;try{localStorage.setItem(key,JSON.stringify(keep))}catch{};cloud.write(progress())}
// your progress, as the cloud keeps it (city/cloud.js): the bank, the cars, your bests and totals
const progress=()=>({bank:prefs.bank,owned:prefs.owned,model:prefs.model,best:prefs.best,stats:prefs.stats,stamp:prefs.updated||0})
// the cloud's copy against this device's: the newer one's bank, car and totals; every car either owns; the best bests
// Keep the local owner tag out of Firestore. A browser can lose its auth session
// while retaining localStorage, or be used by several players in succession.
function identify(uid){
 if(prefs.account&&prefs.account!==uid){
  try{localStorage.setItem(key+'.'+prefs.account,JSON.stringify(progress()))}catch{}
  guestAgain();prefs.updated=0
 }
 prefs.account=uid
 save()
}
function recover(r){
 const slot=key+'.'+prefs.account
 try{
  const local=JSON.parse(localStorage.getItem(slot))
  if(local&&(local.stamp||0)>(r?.stamp||0))return local
 }catch{}
 return r
}
function mergeCloud(r){
 r=recover(r)
 if(!r)return progress()
 const newer=(r.stamp||0)>(prefs.updated||0)
 const rep=mergeRep(prefs.stats.rep,r.stats?.rep)
 const builds=newer?combine(prefs.stats.builds,r.stats?.builds):combine(r.stats?.builds,prefs.stats.builds)
 // (road records - records.js, kept in stats.roads: the quicker of the two for each road, whichever's newer)
 const roads={...(prefs.stats.roads||{})};for(const [k,v] of Object.entries(r.stats?.roads||{}))if(+v>0&&!(roads[k]<=+v))roads[k]=+v
 if(newer){prefs.bank=Math.max(0,Math.floor(+r.bank||0));if(garage.includes(r.model))prefs.model=r.model;prefs.stats={...prefs.stats,...(r.stats||{})}}
 prefs.stats.rep=rep; prefs.stats.builds=builds; prefs.stats.roads=roads;g.roads=roads
 prefs.owned=[...new Set([...prefs.owned,...(Array.isArray(r.owned)?r.owned:[])])].filter(k=>garage.includes(k))
 for(const [m,v] of Object.entries(r.best||{}))prefs.best[m]=Math.max(prefs.best[m]||0,+v||0)
 earn(prefs,0)
 if(!prefs.owned.includes(prefs.model))prefs.model='sport'
 prefs.models[0]=prefs.model;$('model').value=prefs.model;paintGarage?.(true);prefs.updated=Math.max(prefs.updated||0,r.stamp||0)
 try{const {online,...keep}=prefs;localStorage.setItem(key,JSON.stringify(keep))}catch{}
 dirty=true;return progress()
}
// signing in to an account you already have (another computer, or after signing out): its progress, with what you
// earned here as a guest added to it - the guest's cash on top of the account's, every car either owns, the best bests
function joinAccount(r){
 prefs.account=cloud.status().uid
 r=recover(r)||{}
 const guest=progress(),owned=[...new Set([...(Array.isArray(r.owned)?r.owned:[]),...guest.owned])].filter(k=>garage.includes(k))
 prefs.bank=Math.max(0,Math.floor(+r.bank||0))+(guest.bank||0);prefs.owned=owned.length?owned:['sport','sedan']
 for(const [m,v] of Object.entries(r.best||{}))prefs.best[m]=Math.max(prefs.best[m]||0,+v||0)
 prefs.stats.rep=mergeRep(r.stats?.rep,guest.stats.rep)
 prefs.stats.builds=combine(r.stats?.builds,guest.stats.builds)
 const rs=r.stats||{};for(const k of ['runs','cash','distance','smashed'])prefs.stats[k]=(+rs[k]||0)+(+guest.stats[k]||0)
 const roads={...(guest.stats.roads||{})};for(const [k,v] of Object.entries(rs.roads||{}))if(+v>0&&!(roads[k]<=+v))roads[k]=+v;prefs.stats.roads=roads;g.roads=roads
 earn(prefs,0)
 prefs.model=owned.includes(r.model)?r.model:owned.includes(prefs.model)?prefs.model:'sport';prefs.models[0]=prefs.model
 prefs.updated=Date.now();try{const {online,...keep}=prefs;localStorage.setItem(key,JSON.stringify(keep))}catch{}
 dirty=true;return progress()
}
// signed out: this computer starts again as a guest (your progress is with your account)
function guestAgain(){
 Object.assign(prefs,{account:"",bank:0,owned:['sport','sedan'],stats:{runs:0,cash:0,distance:0,smashed:0,roads:{}},best:{},updated:Date.now()});g.roads=prefs.stats.roads
 prefs.model='sport';prefs.models=['sport','sedan'];save();dirty=true
}
// (the cash you pick up goes in the bank as you get it: banked - how much of this run's is in already)
let banked=0
function bankCash(){
 if(g.coins<banked)banked=0
 if(g.coins>banked){const n=g.coins-banked;banked=g.coins;const won=earn(prefs,n);if(won.length)notice(won.map(k=>autos[k].name).join(' + ')+' unlocked!');prefs.updated=Date.now();save()}
}
// who plays: one fighter for solo, two for split screen or online (player 2 drives the same model, painted blue)
// the build number beside the logo, so there is never a question about which build is running
// The release date in brackets beside the version, because the version is for matching a build and
// the date is for reading. RELEASED may be absent on a build stamped before it existed, so fall back
// to the version alone rather than printing the word "undefined" at somebody.
for(const id of ['verPause','verGarage']){const el=document.getElementById(id)
 if(el)el.textContent='v'+VERSION+(RELEASED?' ('+RELEASED+')':'')}
const seatCount=()=>prefs.online?2:Math.min(4,Math.max(1,prefs.players|0))
const crewOf=()=>Array.from({length:seatCount()},(_,i)=>({ch:prefs.chars[i]??0,model:prefs.models[i]||prefs.model}))
const audio=new AudioRig(),city=new City($('road')),g=new Getaway(events,{...prefs,crew:crewOf()})
// ?dev=1 puts the game on the window so a check, or a person, can look at a given place in the world
// Two things learned using it: look in Cruise, because Classic has police and they will bust you while
// you stand still reading a field, and go() moves g.p, so move g.foot[0] with it or the camera stays
// with the avatar you walked out of the car as.
// without driving to it: `__dev.go(x,y)` moves the car there. Every visual feature before this was
// checked by reading the code and hoping, because nothing could reach the world from outside - and a
// thing that draws correctly and is invisible has cost this project whole sessions. Off unless asked for.
if(new URLSearchParams(location.search).get('dev')==='1')window.__dev={g,city,prefs,audio,get TC(){return TC},get canAct(){return canAct},get third(){return third},
 // the developer switches, so a check can flick one and watch what changes rather than reading the
 // code that reads it - tools/boostoff.mjs does exactly that with the turbo
 setSwitch,get SWITCH(){return SWITCH},setTune,get TUNE(){return TUNE},
 // WHICH CAR THE AUTO-WALK IS AIMED AT, read-only. carToward() may legitimately pick a car that is
 // moving - on an empty road at night the only one in sight is - and when that car drives off, the
 // walk not finishing is the game working, not failing. Nothing outside could tell those two apart,
 // so tools/getin.mjs failed about one run in four and the difference was written off as browser
 // timing for days.
 autoWalk(){return autoWalk?{car:autoWalk.car,at:autoWalk.at,far:autoWalk.far}:null},
 // Put the car (and the avatar, if you got out) at x,y and tell me what country that is.
 go(x,y){
  Object.assign(g.p,{x,y,v:0,vx:0,vy:0})
  if(g.foot&&g.foot[0])Object.assign(g.foot[0],{x,y})
  g.world.stream(x,y,0)
  const b=g.world.at(x,y);return b&&b.zone
 },
 // On foot the camera is NOT the avatar's heading: it is `looks[i].yaw`, the mouse-look. Setting g.p.a
 // or g.foot[0].a does nothing at all, which is what made four iterations of screenshots come back
 // pointed the wrong way. `face(x,y)` turns it; `at(...)` calls it for you.
 // Stand off a named zone and look at it. Checking a feature that only shows in one country at one time
 // of day used to take ten calls of search, teleport, mode and clock - and getting any of them wrong
 // wastes the whole look. `at('Army base',{night:true,back:30})` is the whole thing.
 at(zone,opt={}){
  const {back=26,pick,night}=opt
  // Clear the heat first. The scan takes a few seconds and the police do not stop for a screenshot:
  // they caught the parked car three times over two iterations, costing a run and a restart each.
  g.level=0;g.heat=0;g.chopper=null
  if(night!==undefined)this.clock(night)
  for(let y=-900;y<12000;y+=48)for(let x=-780;x<=780;x+=48){
   if(this.go(x,y)!==zone)continue
   const b=g.world.at(x,y)
   if(!b||(opt.needs&&!b.items.some(o=>o.type===opt.needs)))continue
   const o=opt.needs?b.items.find(q=>q.type===opt.needs):null
   if(pick&&!pick(b))continue
   const tx=o?o.x:b.x+24,ty=o?o.y:b.y+24
   this.go(tx,ty-back);this.face(tx,ty)
   // `clock` is what was ASKED for, not g.hour: skyState reads prefs every frame, so g.hour is still the
   // old value when this returns. The first version reported hour 16 right after pinning night and had
   // me chasing a bug that was not there.
   return {zone,x:Math.round(tx),y:Math.round(ty),from:Math.round(ty-back),clock:prefs.tod}
  }
  return 'no '+zone+(opt.needs?' with a '+opt.needs:'')+' found'
 },
 // Point the camera at a place. On foot that means looks[0].yaw, not the avatar's heading - the two are
 // different dials and only this one moves the view. In a car the camera follows the car, so this sets
 // the car's heading instead.
 face(x,y){
  const a=Math.atan2(x-g.p.x,y-g.p.y)
  g.p.a=a
  const q=g.players&&g.players[0]
  if(q&&q.walker&&looks[0]){looks[0].yaw=-a;looks[0].pitch=-.08;looks[0].blend=0}
  return {yaw:looks[0]&&+looks[0].yaw.toFixed(2),walking:!!(q&&q.walker)}
 },
 // Pin the clock. skyState reads prefs.tod every frame, so this takes hold on the NEXT frame without
 // restarting the run - verified by reading g.hour back a moment after pinning night, which gave 23.
 // The MODE is not like that: it is fixed when the run starts, so changing it still needs a retry.
 clock(on){prefs.tod=on===true?'night':on===false?'noon':on;return prefs.tod},
 // Get into a car. Boarding by teleporting next to one and pressing E does not work: carNear() is
 // picky about height and floor, and the walker's own collision shoves it back between the teleport
 // and the keypress. Going through the game's OWN board() skips all of that.
 drive(cls='car'){
  const q=g.players[0];if(q.car)return {already:q.car.model}
  let best=null,bd=1e9
  for(const c of g.cars){
   if(c.hp<=0||c.who==='legend'||c.p.cls!==cls)continue
   const d=Math.hypot(c.x-q.walker.x,c.y-q.walker.y);if(d<bd){bd=d;best=c}
  }
  if(!best)return {none:cls}
  g.board(q,best)
  return {model:best.model,cls:best.p.cls,turbo:best.turbo,from:Math.round(bd)+'m'}
 }}
g.roads=prefs.stats.roads??={}
const net=new Net(netEvent),third=new Third($('game'))
// each player's on-foot camera: where they look (yaw, pitch) and how far the swoop down behind them has got (blend)
// one per player: a shared look direction would have two people turning each other's heads
const looks=Array.from({length:4},()=>({yaw:0,pitch:-.12,blend:1}))
let dtNow=1/60
// each player's sat-nav (city/nav.js) and the map screen
const navs=Array.from({length:Math.max(2,document.querySelectorAll('.phud').length)},()=>new Nav),maps=new MapScreen($('mapCanvas')),mapDlg=$('mapDlg');let mapFor=0
// (the map as a 3D landscape over the 2D one - city/map3d.js; the 2D map's pan, zoom and taps drive it; "2D map" in
//  the map's buttons switches back: prefs.map2d)
const map3d=new Map3D($('mapCanvas'))
// how many per-player HUD slots the page actually has - read from the page rather than written
// down, so the loops below and the markup can never disagree about how many players fit
const SLOTS=document.querySelectorAll('.phud').length
const shownBoost=[]
let canAct=false
let running=false,gas=prefs.assist,debug=false,modified=false,dirty=true,fleet=false,noticeUntil=0,bonusUntil=0,age=0,picked=false
let sky=null,last=0,acc=0,lastDraw=-1,pads=[],previous=[[],[],[],[]],lastRadar=-1,frames=[],times=[],draws=[],lastProfile=-1,siren,beat=-1
// (taps: a key pressed and let go between two frames still counts once - E, Enter)
let lastForward=-Infinity,runKey=false,jumpUntil=0
const keys=new Set(),taps=new Set(),touches=new Map(),mouse={x:0,y:0,on:false,fire:false,t:-9}
function voice(type,hz){
 let ac=audio.ctx,src=ac.createOscillator(),v=ac.createGain()
 // ...onto audio.bus, not audio.master: every note the game plays - the radio, the chase music, the
 // siren, the wildlife, the thunder, the expansion joints - is the WORLD, and the world is what the
 // stunt cinematic ducks. The engine is the only thing that stays at full level through a jump.
 src.type=type;src.frequency.value=hz;v.gain.value=0;src.connect(v).connect(audio.bus||audio.master);src.start()
 return {src,vol:v.gain}
}
function note(hz,len,gain,delay=0,type='sine',end=hz){
 const {src,vol}=voice(type,hz),t=audio.ctx.currentTime+delay
 src.frequency.setValueAtTime(hz,t);src.frequency.exponentialRampToValueAtTime(end,t+len)
 vol.setValueAtTime(0,t);vol.linearRampToValueAtTime(gain,t+.012);vol.exponentialRampToValueAtTime(.0001,t+len);src.stop(t+len+.02)
}
// whose view the sound and the single HUD follow: this screen's player (online: the joiner is player 2)
const mine=()=>g.players[net.role==='guest'?1:0]||g.players[0]
const focus=q=>q.car||q.walker||g.p
function listenerHeading(q){
 if(!q.car)return -looks[q.idx].yaw
 if(!view3d()||!POVS[prefs.view]?.behind)return null
 const m=third.cams?.[q.idx]?.matrixWorld.elements
 return m?Math.atan2(m[2],m[0]):q.car.a
}
function mix(){
 if(!audio.ctx||!audio.live)return
 const q=mine(),p=focus(q),t=g.t,now=audio.ctx.currentTime,drive=!!q.car
 ambience(g,p,note)
 const dt=Math.min(.1,Math.max(0,t-(g.mixT??t)));g.mixT=t
 // (the sea's sound: how much of the ground round you - 12 and 30 m off, eight ways - is water; a few times a second)
 if(t>(g.surfT||0)){g.surfT=t+.3;let n=0;for(const r of [12,30])for(let k=0;k<8;k++)if(g.world.surface(p.x+Math.sin(k*.785)*r,p.y+Math.cos(k*.785)*r)==='water')n++;g.surfK=n/16}
 const environment=scene(g,p)
 const heading=listenerHeading(q)
 const traffic=[null,null]
 if(!p.inside)for(const a of g.cars){
  if(a===p||a.who!=='traffic'&&a.who!=='police')continue
  const sound=passing(p,a,heading)
  if(!sound)continue
  const side=sound.pan<0?0:1
  if(!traffic[side]||traffic[side].gain<sound.gain)traffic[side]=sound
 }
 if(drive&&!p.air&&!p.flip&&p.surface==='gravel'&&p.v>6&&Math.random()<p.v*dt*.25)
  audio.fx('stone',{v:p.v})
 // Deck expansion joints

 if(drive&&p.deck&&p.v>5&&!p.deck.floor){q.joint=(q.joint||0)+p.v*dt;if(q.joint>12){q.joint=0;note(70,.07,.07,0,'triangle',45);note(70,.07,.06,.06,'triangle',45)}}
 // the controller buzzes as the tyres slide (physics.js a.slip) - not with reduced motion
 const pad0=pads[0];if(drive&&(p.slip||0)>.5&&pad0?.vibrationActuator&&!prefs.reduce&&t>(g.rumbleT||0)){g.rumbleT=t+.12;try{pad0.vibrationActuator.playEffect('dual-rumble',{duration:120,weakMagnitude:p.slip*.35,strongMagnitude:p.slip*.1}).catch(()=>{})}catch{}}
 if(drive&&!p.air&&p.v>10&&t>(g.roadBeat||0)){
  g.roadBeat=t+.19
  if(['gravel','mud','grass','sand'].includes(p.surface))note(95,.075,.034,0,'triangle',46)
  if(p.surface==='bridge')note(127,.08,.028,0,'sine',66)
 }
 // THE STUNT CINEMATIC'S DUCK (city/stuntcam.js stuntMix, sound.js duck). Handed the game's own
 // state every frame rather than told about a launch and a landing, so there is no event anything
 // can miss and no way to leave the mix ducked.
 audio.duck(stuntMix(g))
 audio.update({environment,traffic,walking:!drive,feedback:drive&&['car','bike'].includes(p.p.cls)?drivingSound(p):null,voice:drive&&['car','bike'].includes(p.p.cls)?engine(p.p,p.model):null,turbo:drive&&p.p.cls==='car'&&p.p.speed>=37,rough:drive&&!p.air&&!p.flip&&['grass','mud','gravel','rock','ford','dirt','sand','snow'].includes(p.surface),v:drive?p.v*2:0,gas:drive?p.gas:0,brake:drive?p.brake:0,t,rpm:drive?g.rpm:850,shift:g.shift,lean:0,echo:environment.echo,rain:sky?.rain||0,surf:Math.max(g.surfK||0,Math.abs(p.x-648)<85?.82*Math.max(0,1-Math.hypot(p.x-648,p.y-bend(g.seed,648)-18)/75):0)})
 // (thunder: a while after the flash, a long low roll)
 if(sky?.thunder&&!g.thunderAt)g.thunderAt=t+.6+Math.random()*1.4
 if(g.thunderAt&&t>g.thunderAt){g.thunderAt=0;note(42,2.6,.22,0,'sawtooth',26);note(61,1.8,.12,.15,'triangle',30)}
 siren??=voice('sine',600)
 let d=g.hunt.phase==='free'?68:g.traffic.cops.reduce((d,a)=>Math.min(d,distance(a,p)),68)
 siren.vol.setTargetAtTime(.063*clamp(1-d/62,0,1),now,.13)
 siren.src.frequency.setTargetAtTime(670+225*Math.sin(t*(d<12?7.5:3.8)),now,.05)
 if(beat!==Math.floor(t*4)){
  beat=Math.floor(t*4)
  // The place's own voices (wildlife.js). They play whatever the radio is doing, because they are the
  // window being open rather than the stereo - and they go quiet in a tunnel and as you speed up.
  wild(g.world.at(p.x,p.y)?.zone,g.hour,beat,note,p.v,environment.echo>0,g.seed)
  // What sounds when is radio.js's rule (playing), not a branch of its own here, so the suite covers it.
  const inCar=drive&&['car','bike'].includes(p.p?.cls)
  const on=playing(prefs.radio,inCar,prefs.music)
  if(on==='radio')radio(prefs.radio,beat,note)
  else if(on==='score'){
   if(pursuitMusic(g.hunt,beat,g.level,note))return
   let hz=[82.4,82.4,110,98,65.4,73.4,82.4,123.5][beat%8]
   note(hz,.23,.16,0,'triangle')
   if(!(beat%2))note(105,.19,.23,0,'sine',35)
   if(beat%4===3||g.level>2)note(hz*4,.14,.043,.124,'triangle')
  }
 }
}
function notice(t){put('notice',t);$('notice').hidden=false;noticeUntil=age+1.45}
// Turn the dial and say what you landed on, the way a radio tells you where you are.
function tune(step){
 prefs.radio=turn(prefs.radio,step)
 const st=stationOf(prefs.radio)
 const sel=$('radio');if(sel)sel.value=prefs.radio
 notice(st.tag?st.name+' · '+st.tag:st.name)
 save();init()                               // tuning the dial is a gesture, so it may start the audio too
}
function events(kind,d){
 if(kind==='career'){
  const c=prefs.stats.rep=mergeRep(prefs.stats.rep)
  if(d.legendWins)c[d.kind]=Math.max(c[d.kind],d.legendWins-1)
  const won=careerWin(c,d.kind,d.district).filter(k=>!owns(k))
  prefs.owned.push(...won)
  bankCash();prefs.updated=Date.now();save()
  if(won.length){shopPaint();notice(won.map(k=>autos[k].name).join(' + ')+' unlocked!')}
  return
 }
 if(kind==='pinkSlip'){
  const fresh=!owns(d.model)
  if(fresh){prefs.owned.push(d.model);prefs.updated=Date.now();save();shopPaint()}
  notice('+$'+d.cash+' · '+autos[d.model].name+(fresh?' unlocked!':' already owned'))
  return
 }
 if(kind==='dealership'){
  const a=g.players[0].car
  if(a?.find&&inBay(a)&&a.hp>0&&!owns(a.model)){
   prefs.owned.push(a.model);a.find=false;a.hp=100;restore(a);install(a,prefs.stats.builds?.[a.model])
   g.healed(a,g.players[0]);prefs.updated=Date.now();save();navs[0].clear()
   notice(a.p.name+' restored and saved')
   return
  }
  pause(true);return
 }
 if(kind==='enter'&&d.q?.car&&!d.q.cpu&&(!net.role||d.q===mine())&&acquire(prefs,d.q.car.model)){
  prefs.updated=Date.now();save();notice(d.q.car.p.name+' added to your garage!')
 }
 if(kind==='enter'&&d.q?.car?.find&&g.players.length===1&&!net.role){
  const a=d.q.car
  if(owns(a.model)){a.find=false;install(a,prefs.stats.builds?.[a.model])}
  else if(!g.midnight&&!g.tour&&!g.life.job){pinBay();notice('Bring the '+a.p.name+' into West Motors')}
 }
 if(kind==='local'){
  if(d.point!==undefined){
   navs[0].clear()
   if(d.point)navs[0].add(d.point.x,d.point.y,d.point.name||'Sprint gate')
  }
  if(d.text)notice(d.text)
  return
 }
 if(kind==='midnight'){
  g.life.cityPin=null;g.life.index=-1;g.skyRun.index=0
  navs[0].clear()
  if(d.gate)navs[0].add(...d.gate,g.race.name)
  if(d.text)notice(d.text)
  return
 }
 if(kind==='tour'){
  const nav=navs[0]
  if(d.done){nav.clear();notice(d.tour.name+' complete · $'+d.prize)}
  else{
   nav.add(d.next.x,d.next.y,d.next.name)
   if(d.start)notice(d.tour.name)
  }
  return
 }
 if(kind==='postcard')return
 net.event(kind,d)
 // (through a door: facing the way you went - in, or away from the building)
 if(kind==='door'&&d.q){const LK=looks[d.q.idx],w=d.q.walker;if(LK&&w){LK.yaw=-w.a;LK.pitch=-.12}}
 if((kind==='exit'||kind==='bail')&&d.q){const LK=looks[d.q.idx],w=d.q.walker;if(LK&&w){LK.yaw=-w.a;LK.pitch=-.12;LK.blend=lookCam()?0:1}}
 if(kind==='enter'&&d.q){city.cams[d.q.idx]={};if(document.pointerLockElement)document.exitPointerLock()}
 // a friend down: everyone else gets the way to them on their minimap
 if(kind==='down'&&d.q){for(const o of g.players)if(o!==d.q)navs[o.idx].follow(g,d.q.idx,'P'+(d.q.idx+1)+' (down)',true);notice('P'+(d.q.idx+1)+' is down! Get to them and stay beside them')}
 // healed: the edges of that player's view flash green for a moment (their car or runner glows: scene.js)
 // (online: only your own player's; split screen: whichever player's view)
 if(kind==='heal'&&d.q&&(!net.role||d.q.idx===(net.role==='guest'?1:0))){const i=d.q.idx,v=views().find(v=>v.q.idx===i)||views()[0],el=$('heal'+(net.role?0:i));if(el&&v){
  Object.assign(el.style,{left:v.x0/city.w*100+'%',top:v.y0/city.h*100+'%',width:v.w/city.w*100+'%',height:v.h/city.h*100+'%'})
  el.hidden=false;el.style.animation='none';void el.offsetWidth;el.style.animation='';clearTimeout(el.t);el.t=setTimeout(()=>el.hidden=true,950)}}
 if(kind==='revive'&&d.q){for(const n of navs)for(const p of n.pins.slice())if(p.follow===d.q.idx)n.remove(p);notice('P'+(d.q.idx+1)+' is back up!')}
 if(kind==='award'){
  const el=$('bonus'),label=document.createElement('span'),value=document.createElement('b')
  label.textContent=d.label;value.textContent='+'+d.value+(g.combo>1?'  ×'+g.combo:'')
  el.replaceChildren(label,value);bonusUntil=age+.87
  if(!prefs.reduce)el.animate([{opacity:.4},{opacity:1}],{duration:145})
 }
 const who=d?.q?(g.players.length>1?'P'+(d.q.idx+1)+': ':''):''
 if(kind==='level')notice(['','','SUVs · Late braking','Interceptors · Handbrake turns','Air support · Power slides','Heavy patrols · Watch your rear corners','Maximum heat · Backup takes over'][g.level])
 if(kind==='dispatch')notice(d.text)
 if(kind==='block')notice('Roadblock ahead')
 if(kind==='bail')notice(who+'Wrecked! Run for it, or grab another car')
 if(kind==='out'&&g.players.length>1&&!g.end)notice(who+d.why)
 if(kind==='enter'&&d.was==='police')notice(who+d.q.car.p.name+' · In your garage')
 else if(kind==='enter'&&d.cls==='heli')notice(who+'Helicopter: W takes off and flies · hold S when slow to land')
 else if(kind==='enter'&&d.cls==='plane')notice(who+'Plane: hold W down the strip to take off · land gently')
 // the air war (city/air.js)
 if(kind==='air')notice('Police helicopter! Shoot it down: '+fireKey(0))
 if(kind==='sea')notice('Police boat! Outrun it, or ram it')
 // the last wanted levels (city/chaos.js)
 if(kind==='chaos')notice({mines:'Mines on the road! Watch where you drive',minefield:'Mines ahead!',tanks:'Tanks! Stay out of their line of fire',ufo:'Is that... a UFO?! Shoot it down from the air'}[d.what]||'')
 if(kind==='storm')notice('Sandstorm!')
 if(kind==='engine'&&d.q)notice(who+'Engine gone! Jump out before it hits the ground')
 else if(kind==='enter'&&d.cls==='boat')notice(who+(d.q?.car?.p.kind==='jetski'?'Jet ski: fast and nimble, stay on the water':'Boat: stay on the water (it goes under the bridges)'))
 const pad=pads[d?.who&&g.players.length>1?Math.max(0,g.players.findIndex(q=>q.car===d.who||q.walker===d.who)):0]
 if((kind==='hit'||kind==='boom')&&pad?.vibrationActuator&&!prefs.reduce){
  try{pad.vibrationActuator.playEffect('dual-rumble',{duration:kind==='boom'?420:110,weakMagnitude:d.force,strongMagnitude:d.force*.63}).catch(()=>{})}catch{}
 }
 // (a new road record - records.js: kept straight away, here and in the cloud)
 if(kind==='record'&&net.role!=='guest'){prefs.stats.roads=g.roads;prefs.updated=Date.now();save()}
 if(!audio.live||!audio.ctx)return
 try{
  if(kind==='startle')cry(audio,d,stereo(d.dx,d.dy,listenerHeading(mine())))
  if(kind==='flyby'&&d.dy!=null)d={...d,pan:stereo(d.dx,d.dy,listenerHeading(mine()))}
  if(['hit','shift','flyby'].includes(kind))audio.fx(kind,d)
  if(kind==='coin'){note(880,.12,.112);note(1320,.19,.117,.06)}
  if(kind==='level'||kind==='repair'||kind==='bought')for(let i=0;i<3;i++)note([392,494,659][i],.26,.16,i*.085,'triangle')
  if(kind==='jump')note(180,.4,.08,0,'triangle',850)
  if(kind==='break'){note(165,.21,.21,0,'triangle',70);audio.fx('break',{})}
  if(kind==='shot'){note(520,.07,.07,0,'square',180);note(90,.09,.09,0,'triangle',50)}
  // a police helicopter's gun (quieter, further off); an explosion: a deep boom falling away, and a crackle
  if(kind==='airshot'){note(330,.05,.035,0,'square',140)}
  if(kind==='wasted'){note(110,1.6,.2,0,'sawtooth',40);note(55,2.2,.24,.15,'triangle',28);note(220,.9,.07,.05,'square',90)}
  // busted: not a death knell - two siren notes over the cars pulling up, and the door
  if(kind==='busted'){note(740,.42,.15,0,'square',760);note(600,.42,.15,.4,'square',620);note(740,.42,.13,.84,'square',760);note(90,.7,.2,1.3,'triangle',44)}
  if(kind==='tankfire'){note(60,.55,.22,0,'sawtooth',28);note(150,.2,.12,0,'square',50)}
  if(kind==='splash'){note(150,.45,.2,0,'sine',90);note(520,.7,.07,.03,'triangle',220);audio.fx?.('hit',{force:.3})}
  if(kind==='boom'){const k=.35+.65*(d.force||.5);note(70,1.1,.34*k,0,'sawtooth',24);note(120,.6,.22*k,0,'square',30);note(1900,.35,.05*k,.05,'square',300);audio.fx('hit',{force:k})}
  if(kind==='engine'){note(220,.5,.12,0,'sawtooth',60)}
  // (the ferry leaving - breakwater.js: two deep notes, long)
  if(kind==='record'){note(523,.18,.12,0,'triangle');note(659,.18,.12,.1,'triangle');note(784,.32,.13,.2,'triangle')}
  if(kind==='horn'){note(98,1.6,.07,0,'sawtooth',96);note(131,1.6,.05,0,'sawtooth',128)}
  if(kind==='exit'||kind==='enter'){note(240,.08,.08,0,'square',300);note(160,.1,.07,.07,'square',140)}
 }catch{}
}
function volume(){
 const el=$('audio'),title=prefs.muted?'Enable sound':'Mute sound'
 el.querySelector('use').setAttribute('href',prefs.muted?'#muted':'#sound')
 el.title=title+' (M)';el.setAttribute('aria-label',title)
 audio.volume(!prefs.muted&&!menu.open&&!crew.open&&running)
}
function init(){if(!prefs.muted)try{audio.init()}catch{}}
function mute(){prefs.muted=!prefs.muted;init();volume();save()}
// (the next camera; Behind is the 3D view's own - not in the classic 2D view)
const BEHIND=POVS.findIndex(p=>p.behind)
// Tap for Chase, Behind or Cockpit. Long press or Shift+C for the full list.
function view(){
 if(!view3d())return cycle()              // Behind needs the 3D view; without it, cycle the flat cameras
 prefs.view=POVS[prefs.view]?.cockpit?0:prefs.view===BEHIND?POVS.findIndex(p=>p.cockpit):BEHIND
 dirty=true;notice(POVS[prefs.view].name+' camera');save()
}
function cycle(){
 prefs.view=(prefs.view+1)%POVS.length
 if(POVS[prefs.view].behind&&!view3d())prefs.view=0
 dirty=true;notice(POVS[prefs.view].name+' camera');save()
}
const view3d=()=>VIEW3D==='1'||VIEW3D!=='0'&&!prefs.classic2d
// Getting out of a car used to throw you into the mouse-look camera behind your shoulder, whatever
// view you had been driving in. Robert: "when you exit the car, it trys to stay on the default POV
// AND HAVE IT LOOK NORMAL". The flat cameras already know how to follow someone on foot - scene.js
// zooms in 1.3x for a walker - so only the two over-the-shoulder views take the look camera now. In
// every other view you step out and keep the camera you were driving with.
const lookCam=()=>view3d()&&!!POVS[prefs.view%POVS.length]?.behind

async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
function launch(){
 if(menu.open||crew.open||running)return
 if(!picked){pick();return}
 running=true;body.classList.add('driving');volume();last=performance.now()
 // Build the world round the start before the first frame anybody looks at - see warmUp() below.
 warmUp()
}
function clear(){
 lastForward=-Infinity;runKey=false;jumpUntil=0;taps.clear()
 keys.clear();touches.clear();mouse.fire=false
 for(const b of document.querySelectorAll('.pressed'))b.classList.remove('pressed')
}
// Score-affecting changes take effect at the next restart.
const changed=()=>['mode','model','density','seed'].some(k=>prefs[k]!==g[k])||JSON.stringify(crewOf().map(c=>c.ch))!==JSON.stringify(g.crew.map(c=>c.ch))
function update(){
 $('resetInfo').hidden=!changed()||!running||!!g.end
 $('resume').querySelector('span').textContent=g.end?'New world':!running||changed()?'Start run':'Resume'
 $('retry').hidden=changed()||net.role==='guest'
 $('fresh').hidden=!!g.end||net.role==='guest'
 $('copySeed').textContent='Copy seed '+g.seed
 for(let id of ['metric','density'])Array.from($(id).children).forEach((el,i)=>el.setAttribute('aria-pressed',prefs[id]===i))
 shopPaint()
 put('hint',({Cruise:'Explore without police. Jump ramps and smash fences. Watch your car’s condition and stay out of deep water.',
 Hardcore:'Heat builds quickly. Use side streets and red repair kits to stay ahead of the pack.',
 Mayhem:'Race through all six wanted levels at nearly four times the usual pace.',
 Relaxed:'Longer breaks between wanted levels give you time to learn the streets and grab cash.',
 Classic:'Keep moving to avoid getting busted. Grab stacks of cash and find red repair kits to fix your car.'})[prefs.mode])
 put('miles',(g.s/(prefs.metric?1000:1609.344)).toFixed(2)+(prefs.metric?' km':' mi'))
 put('record',Math.floor(prefs.best[prefs.mode]||0).toLocaleString('en-US'))
}
function bay(){return g.life.sites.find(s=>s.kind==='dealer')}
function inBay(a){return a&&!a.deck&&a.z<1&&Math.abs(a.x-bay().x)<7&&a.y>=17&&a.y<31}
function pinBay(){navs[0].add(bay().x,24,'West Motors')}
function panel(show=false){
 if(show)refreshBuild(owns(g.p?.model)?g.p.model:prefs.model)
 fleet=show;put('title',fleet?'CAR SHOP':g.end?g.end.toUpperCase():'PAUSED')
 $('choices').hidden=fleet;$('fleet').hidden=!fleet;$('results').hidden=!g.end||fleet
 put('results',Math.floor(g.score).toLocaleString('en-US')+' pts  ·  '+fmt(g.t)+'  ·  '+g.coins+' cash'+(g.level?'  ·  '+g.level+' ★':''))
 put('wrecks',g.smashed);put('jumps',g.jumps);update();menu.scrollTop=0
}
function scenicDrive(id){
 if(net.role||g.players.length!==1)return notice('Scenic drives · Solo only')
 if(g.end||g.life.job)return
 if(!running){init();launch()}
 if(g.tour?.id===id){g.tour=null;navs[0].clear();notice('Scenic drive off');return}
 if(g.midnight)toggleSeries(g)
 g.life.cityPin=null;g.life.index=-1;g.skyRun.index=0;navs[0].clear()
 if(!startTour(g,id))notice('Route unavailable in this world')
}
function dispatch(){
 const box=$('contracts'),c=mergeRep(prefs.stats.rep),{jobs,wins}=totals(c)
 box.replaceChildren()
 let section=box
 function group(name){
  section=document.createElement('details')
  const title=document.createElement('summary')
  title.textContent=name;section.name='activities';section.append(title);box.append(section)
 }
 function line(text){
  const e=document.createElement('small');e.textContent=text;section.append(e)
 }
 function button(label,detail,fn){
  const b=document.createElement('button'),s=document.createElement('small')
  b.type='button';b.textContent=label;s.textContent=detail;b.append(s);section.append(b)
  const parent=section
  b.onclick=()=>{if(changed()){section=parent;return line('Resume with your settings first, then open X again.')}
   dismiss();if(!running){init();launch()}fn()}
 }
 if(net.role||g.players.length!==1||g.end)return line('Start a solo drive to choose an activity.')
 line(jobs+' jobs completed · '+wins+' rival wins')
 if(g.life.job)return button('Cancel active job','Return to free driving',()=>browse(g))
 if(g.tour)return button('End '+g.tour.name,'Keep your discoveries',()=>scenicDrive(g.tour.id))
 if(g.midnight)return button('Leave '+g.race.name,'Return to free driving',()=>toggleSeries(g))
 group('Street Legends')
 line('Pull alongside a marked car and press Y. Win twice in a region to take its prize car.')
 leagues.forEach((l,i)=>{
  const n=c[l.key],title=l.area+' · '+l.drivers[Number(n>0)]+' · '+n+' wins'
  const detail=['North from the starter ramp','Heron Summit toward Port Luma','Kestrel Canyon mine trail'][i]+' · '+autos[l.cars[1]].name+(n>=2?' owned':' prize')
  if(g.mode==='Cruise')button(title,detail+' · Rolling meetup',()=>{if(!meetLegend(g,i))notice('Meetup needs a car on the ground and room to start')})
  else line(title+' · '+detail+' · Free roam for meetups')
 })
 group('Backcountry Expeditions')
 button('Mica Mine · Up to $135','Take supplies across Fern Ford. Mud slows road cars. Stop to load and unload.',()=>expedition(g,false))
 button('Cloudcap Freight · Up to $335','Climb the old mine road. Brake before wet rock and protect the cargo. No timer.',()=>expedition(g,true))
 group('Underground Economy')
 button('Chop Shop · Up to $560','Steal marked traffic · Ground floor at Skyline Garage · Damage cuts the offer even after repairs',()=>{
  startChop(g,cityDirectory(g.seed).find(p=>p.kind==='parkade'))
 })
 const scoreJob=bigScore(g,jobs)
 if(scoreJob){
  const j=scoreJob
  button('The Big Score · $'+j.rewards[1]+' to $'+j.rewards[3],
   j.points[0].name+' → '+j.points[3].name+' · '+j.seconds+'s from pickup · Y to risk another bag or head back · Car swaps OK'+(g.level?' · Each bag raises heat':''),()=>{
    g.life.cityPin=null;accept(g,j)
   })
 }else line('The Big Score needs four open shops on different blocks. Try another district.')
 const routesNearby=runs(g,jobs)
 line('Stop for the handoff · Clock starts at pickup · 50% extra from 21:00 to 06:00')
 if(!routesNearby.length)line('Drive closer to open businesses for local jobs.')
 for(const j of routesNearby)button(j.title+' · $'+j.pay,j.points.map(p=>p.name).join(' → ')+' · '+j.seconds+'s · '+j.brief,()=>{
  g.life.cityPin=null;accept(g,j)
 })
 group('Races')
 button('Midnight Series','Neon Loop and Rainline',()=>toggleSeries(g))
 ;['Juno','Volt','Yuki'].forEach((name,i)=>button(name+' · '+c[name]+' wins · $'+([45,60,100][i]+15*Math.min(c[name],4)),['Switchback Club','Overdrive','Cloudcap Drop'][i],()=>toggleUnderground(g,i,c[name])))
 group('Scenic drives')
 const routes={hills:'West past the tram line · Crown Viaduct, Ribbon Street and the lower cut',frontier:'$425 · North past the radio array. Two hidden cars on the side trails.',starfall:'$350 · Beyond Windward Downs through the orchards and red cliffs to the radio array',north:'Cedar Pass to Port Luma · Stay left after the falls for Alder Lake',wild:'Redwoods and Mirror Lake',valley:'River valley',pass:'Mountain pass to the coast',trip:'Across the region',alpine:'Mountain summits'}
 if(g.mode==='Cruise'&&g.p.p?.cls==='car'&&Math.hypot(g.p.x,g.p.y)<130&&!g.p.air&&!g.p.deck)
  button('Beyond Starfall · Start at the gate','Free roam · Skip the approach and take this car to Kestrel Canyon',()=>{
   const a=g.p
   Object.assign(a,{x:2.7,y:3174,a:0,v:0,vx:0,vy:0,vz:0,z:0,forward:0,omega:0,spin:0,gx:undefined})
   g.world.stream(a.x,a.y)
   scenicDrive('frontier')
  })
 for(const route of TOURS)if(routes[route.id]||route.id==='coast')button(route.name,routes[route.id]||'Breakwater at sunset',()=>scenicDrive(route.id))
 group('City stops')
 {
  const sites=cityDirectory(g.seed),count=sites.filter(p=>g.life.discoveries.has('metro:'+p.kind)).length
  line('City circuit · '+count+'/5 · Finish all five for an extra $100')
  for(const p of sites){
   const complete=g.life.discoveries.has('metro:'+p.kind),[hint,cash]=visits[p.kind]
   button((complete?'✓ ':'')+p.name+(complete?'':' · $'+cash),hint+' · '+Math.round(Math.hypot(g.p.x-p.x,g.p.y-p.y))+'m',()=>chooseCity(g,p))
  }
 }
 group('Hidden places')
 for(const site of hideouts(g.seed)){
  const s=secrets[site.n],done=g.found.has('secret'+site.n)
  const dx=site.i*48+24-g.p.x,dy=site.j*48+24-g.p.y
  const dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(Math.atan2(dx,dy)*4/Math.PI+8)%8]
  line(done?'✓ '+s.name+' · '+site.z:dir+' · '+site.z+' · '+s.hint+' · $'+s.cash)
 }
 group('Jobs')
 line('Atlas '+Math.min(c.tow,3)+'/3 tows · Comet GT '+Math.min(jobs,6)+'/6 jobs + '+Math.min(wins,3)+'/3 wins')
 const list=offers(g,c)
 for(const district of ['west','north']){
  line((district==='west'?'West End':'North Avenue')+' · '+c[district]+' rep · '+['Rookie','Trusted','Priority','Elite'][Math.min(3,Math.floor(c[district]/2))])
  for(const j of list.filter(j=>j.district===district))
   button(j.title+' · $'+j.pay+(j.kind==='taxi'?' + tips':''),j.points.map(p=>p.name).join(' → ')+' · '+j.seconds+'s',()=>{
    g.life.cityPin=null;accept(g,j)
   })
 }

 // AND SAY HOW MANY THERE ARE, because the summary shipped reading "Activities · X" - the literal
 // letter X, straight out of index.html, on the pause screen where every player sees it. Nothing
 // had ever replaced it: the only other `dispatch` in this codebase is an unrelated EVENT name, so
 // grepping for it found six honest matches and none of them this. Counted from the panel that was
 // just built, so it cannot drift from what is actually in there - a number written down somewhere
 // else is a number that goes stale, which is half of what this repo fixed today.
 const head=document.querySelector('#dispatch>summary')
 if(head){const n=box.querySelectorAll('button').length
  head.textContent=n?'Activities · '+n:'Activities'}
}
// The phone book. One row per contact: what they do, what they charge right now, and - when they
// will not take the call - the reason in their own words, so you are never left guessing.
function phonebook(){
 const box=$('phonebook')
 box.replaceChildren()
 const say=text=>{const e=document.createElement('small');e.textContent=text;box.append(e)}
 if(net.role||g.players.length!==1||g.end)return say('Start a solo drive to use the phone.')
 say('They ring you when they can help - Y answers, K declines - and picking up costs '+Math.round(DISCOUNT*100)+'% less than calling.')
 for(const c of PHONEBOOK){
  const q=callQuote(g,c.id)
  const b=document.createElement('button'),detail=document.createElement('small')
  b.type='button'
  b.textContent=c.role+' · '+(q.price?'$'+q.price:'free')
  detail.textContent=q.ok?c.does:q.why
  b.append(detail);b.disabled=!q.ok
  b.onclick=()=>{dismiss();if(!running){init();launch()}notice(dial(g,c.id).text)}
  box.append(b)
 }
 for(const line of handset(g).log)say('\u00b7 '+line)
}
// ontoggle covers the player opening the panel by hand. The buttons that open it draw it themselves:
// toggle is fired asynchronously and coalesced, so a panel that was already open never fires one,
// and the rows would still carry the prices from the last time it was drawn.
$('phone').ontoggle=()=>{if($('phone').open)phonebook()}
$('dispatch').ontoggle=()=>{if($('dispatch').open)dispatch()}
// Q: a screenshot of the game as it is right now - on the clipboard, the game paused, and a preview
// of what you grabbed.
//
// Robert: "make it so that pressing q copies a screenshot fo the game at that moment to your
// clipboard, pauses the game, and shows you a preview".
//
// The view is not one canvas. It is a stack: the 2D city, the WebGL city over it, the screen effects
// over that, a colour grade and a veil (plain divs, tinted), and the night lights. A screenshot has to
// composite them in that order or it is a picture of one layer.
//
// The timing matters more than the compositing. A WebGL canvas created without preserveDrawingBuffer -
// which this one is, because preserving it costs frames - is BLANK as soon as its frame is over. Read
// it from a keypress handler and you get the 2D city with a hole punched where the 3D was. So Q only
// raises a flag, and the capture happens at the end of the very next completed draw.
let wantShot=false
function takeShot(copy=true){
 const src=document.getElementById('road')
 if(!src)return
 const w=src.width,h=src.height
 if(!w||!h)return
 const shot=document.createElement('canvas');shot.width=w;shot.height=h
 const c=shot.getContext('2d')
 // the layers, in the order they sit on screen
 for(const id of ['road','road3d','over3d']){
  const el=document.getElementById(id)
  if(el&&!el.hidden&&el.width)c.drawImage(el,0,0,w,h)
 }
 // the colour grade and the veil are tinted divs rather than canvases: take their own background
 for(const id of ['grade3d','veil3d']){
  const el=document.getElementById(id)
  if(!el||el.hidden)continue
  const st=getComputedStyle(el)
  if(st.backgroundColor&&st.backgroundColor!=='rgba(0, 0, 0, 0)'){
   c.save();c.globalCompositeOperation=st.mixBlendMode==='multiply'?'multiply':'source-over'
   c.globalAlpha=+st.opacity||1;c.fillStyle=st.backgroundColor;c.fillRect(0,0,w,h);c.restore()
  }
 }
 const glow=document.getElementById('glow3d')
 if(glow&&!glow.hidden&&glow.width){c.save();c.globalCompositeOperation='lighter';c.drawImage(glow,0,0,w,h);c.restore()}
 shot.toBlob(blob=>{
  if(!blob)return
  showShot(shot,blob,copy)
 },'image/png')
}
// the preview, and the copy. Writing to the clipboard needs the page to be allowed to; if it is not -
// an insecure origin, a browser that refuses, the user saying no - the preview still comes up and says
// so, because losing the screenshot entirely over a permission is worse than not having it copied.
function showShot(shot,blob,copy=true){
 pause()
 let box=document.getElementById('shotBox')
 if(!box){
  box=document.createElement('div');box.id='shotBox'
  box.innerHTML='<img id="shotImg" alt="The screenshot you just took"><p id="shotNote"></p>'
  ;(document.getElementById('menu')||document.body).appendChild(box)
 }
 const img=box.querySelector('#shotImg'),note=box.querySelector('#shotNote')
 if(box.dataset.url)URL.revokeObjectURL(box.dataset.url)
 const url=URL.createObjectURL(blob);box.dataset.url=url;img.src=url
 box.hidden=false
 const done=t=>{note.textContent=t}
 // Q copies the picture as well as showing it. PAUSING only shows it: taking somebody's clipboard
 // off them every time they hit Escape is not what the screenshot is for, and whatever they had
 // copied is gone without their ever asking for a picture.
 if(!copy){done('Press Q for a screenshot you can paste');return}
 note.textContent='Copying...'
 try{
  if(navigator.clipboard&&window.ClipboardItem){
   navigator.clipboard.write([new ClipboardItem({'image/png':blob})])
    .then(()=>done('Copied to your clipboard'))
    .catch(e=>done('On screen, but not copied: '+(e&&e.name==='NotAllowedError'?'the browser would not allow it':'the clipboard refused it')))
  }else done('On screen, but this browser has no image clipboard')
 }catch(e){done('On screen, but the clipboard refused it')}
}

// PAUSING TAKES THE PICTURE. Robert: "the pause button should always have the screenshot as if i
// pressed q." Pausing with the picture of the moment you paused is strictly better than pausing
// without it, and it costs one frame: wantShot is picked up by the render loop, which takes the shot
// and calls showShot, which pauses. So the ONLY difference from pressing Q is what started it.
// (the end screen, an already-open menu, or a dead canvas: pause the plain way, there is nothing to
//  photograph and a missing picture must never cost you the pause)
function pauseShot(show=false){
 if(show||menu.open||crew.open||g.end||!g.t){pause(show);return}
 wantShot='pause';dirty=true
}
function pause(show=false){
 // (already paused, or on the end screen: the car shop button goes straight to the shop)
 if(menu.open&&show){panel(true);return}
 if(menu.open||crew.open)return
 if(net.role==='guest'&&!g.end&&!show){}
 clear();$('dispatch').open=false;$('phone').open=false;$('options').open=false;if(document.pointerLockElement)document.exitPointerLock()
 const shot=document.getElementById('shotBox');if(shot)shot.hidden=true
 bankCash()
 if(g.end&&!modified){prefs.best[g.mode]=Math.max(Math.floor(g.score),prefs.best[g.mode]||0);if(!g.counted){g.counted=true;Object.assign(prefs.stats,{runs:(prefs.stats.runs||0)+1,distance:Math.round((prefs.stats.distance||0)+g.s),smashed:(prefs.stats.smashed||0)+g.smashed})}prefs.updated=Date.now();save()}
 menu.showModal();panel(show);$('resume').focus({preventScroll:true});volume()
}
// (a new world each run - unless you keep the one you're in: Keep this world; the New world button always makes one)
function newWorld(force=false){
 if(net.role==='guest')return
 if(prefs.keepWorld&&!force&&!PIN){prefs.seed=g.seed;$('seed').value=prefs.seed;save();play(true);return}
 // A SEED YOU TYPED IN YOURSELF IS KEPT UNTIL YOU SAY OTHERWISE.
 //
 // The seed box has always been saved with the rest of the settings, so it did survive a reload -
 // and then the next run overwrote it with a random number three lines below, which is why it read
 // as "I set a map seed and when I reloaded the page it was gone". It was gone the moment anything
 // started, reload or not.
 //
 // `pinSeed` is set automatically by typing in the box (nobody types a seven-digit number by
 // accident) and is turned off by its own checkbox, which is what makes it a toggle rather than a
 // trap: switch it off and the next new world is random again, switch it on and you are back on the
 // number still sitting in the box.
 //
 // `keepWorld` above is a different thing and both are kept: that one holds on to whatever world
 // you happen to be IN, without naming it. This one holds on to a world you named.
 if(prefs.pinSeed&&!PIN){
  prefs.seed=Math.floor(prefs.seed)||1
  $('seed').value=prefs.seed
  save();play(true);return
 }
 const draw=crypto.getRandomValues(new Uint32Array(1))[0]
 prefs.seed=1+((g.seed+draw%9999998)%9999999)
 if(prefs.seed===g.seed)prefs.seed=g.seed%9999999+1
 if(PIN)prefs.seed=PIN
 $('seed').value=prefs.seed
 save()
 play(true)
}
function play(restart=false){
 init()
 // (out of the death camera, whatever starts the next run)
 if(wasted){g.cinema=false;third.dead=null;document.body.classList.remove(wasted.kind);wasted=null;$('wastedBox').hidden=true}
 if(net.role==='guest'){menu.close();launch();volume();return}
 if(restart||g.end||changed()){
  for(const n of navs){n.clear();n.gk=null}
  bankCash();banked=0
  g.reset({...prefs,crew:crewOf(),start:startFor(prefs.seed||413)});g.reputation=net.role?null:mergeRep(prefs.stats.rep);applyGarage();g.roads=prefs.stats.roads??={};age=acc=0;lastRadar=lastDraw=lastProfile=-1;frames=[];times=[];draws=[];dirty=true;city.cams=[{},{}]
  modified=false;gas=prefs.assist;bonusUntil=noticeUntil=0;$('bonus').replaceChildren();$('notice').hidden=true
  running=false;clear();net.restart()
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
// ---------------------------------------------------------------- the crew screen: who plays, and as whom
const seats=[0,1,2,3].map(i=>{
 const el=$('seat'+i),spin=new Turntable(el.querySelector('canvas')),roster=el.querySelector('.roster')
 CHARS.forEach((c,k)=>{
  const b=document.createElement('button');b.type='button';b.style.setProperty('--sw',c.sw);b.title=c.name+': '+c.power
  b.innerHTML='<i></i><span></span>';b.querySelector('span').textContent=c.name
  b.onclick=()=>{prefs.chars[i]=k;save();crewPaint();net.pick()};roster.append(b)
 })
 return {el,spin,roster}
})
function crewPaint(){
 const solo=!prefs.online&&prefs.players===1
 crew.classList.toggle('solo',solo)
 if(crew.open){$('startAccount').append($('account'));shopPaint();paintGarage?.(true)}
 setTimeout(padMarks)
 const who=seatCount()
 const last=$('who').children.length-1
 Array.from($('who').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===(prefs.online?last:prefs.players-1)))
 seats.forEach((s,i)=>{
  // online: your own seat is the one you pick in; the other shows what they picked
  const show=i<who,ch=prefs.chars[i]??0
  s.el.hidden=!show;if(!show)return
  s.el.querySelector('h3').textContent=prefs.online?(i===(net.role==='guest'?1:0)?'You':net.peerHere?'Your friend':'Waiting for a friend…'):who>1?'Player '+(i+1)+(i&&prefs.p2cpu?' · computer':''):'Your fighter'
  // (player 2 on the same computer: a person, or the computer playing it - city/buddy.js)
  const kind=s.el.querySelector('.p2kind');if(kind){kind.hidden=!(i===1&&!prefs.online&&who>1);Array.from(kind.children).forEach((b,k)=>b.setAttribute('aria-pressed',(k===1)===!!prefs.p2cpu))}
  s.el.querySelector('.cname').textContent=CHARS[ch].name+' · '+CHARS[ch].kind
  s.el.querySelector('.cpower').textContent=CHARS[ch].power
  s.el.querySelector('.keys').textContent=prefs.online?'':who>1?(i?(prefs.p2cpu?'Plays itself: keeps with you, gets in and out with you, picks you up when you\'re down, shoots at the police':'Arrows / gamepad 2 · Enter: in or out · / or Right Ctrl: shoot'):(prefs.p2cpu?'WASD or arrows / gamepad · E: in or out · Q or mouse: shoot':'WASD / gamepad 1 · E: in or out · Q or mouse: shoot')):'WASD or arrows · E: get in or out · mouse or Q: shoot'
  Array.from(s.roster.children).forEach((b,k)=>{b.setAttribute('aria-pressed',k===ch);b.disabled=prefs.online&&i!==(net.role==='guest'?1:0)})
  // (the ride tiles themselves - state line, lock, focus, enabled - are seatShop()'s, below: a tile you
  //  do NOT own stays pressable so its price and the buy button can appear. Setting `disabled` here as
  //  well would have switched that straight back off, since crewPaint runs after shopPaint.)
  s.spin.show(ch,i)
 })
 $('online').hidden=!prefs.online
 // THE MODE ROW RIDES WITH THE PLAY BUTTON ON A PHONE, and this is a DOM move because it cannot be
 // done in CSS: #who sits inside the scrolling column and .actions is a sibling of that column, so
 // no sticky offset on #who can lift it clear - a sticky element is constrained by its own parent
 // box, and that parent ends just after the row. Measured three wrong fixes before this one:
 // padding under the row does not lift it off the bottom of the viewport; making the row sticky
 // only swapped which of the two covered the other (tools/garagetap.mjs caught that within a run);
 // and dropping the sticky bar into flow put Play below the fold, which is a worse trade for a
 // button Robert presses every time he starts.
 // Below 800px the Play bar is sticky over a single tall column, so whatever sits at the bottom of
 // the viewport is underneath it - and that was the row choosing Solo / 2 players / 3 players /
 // 4 players / Online. Tapping "Online" started a solo game. In the bar, both are always visible
 // and neither can cover the other.
 {const who=$('who'), bar=document.querySelector('#crew .actions'), go=$('crewGo')
  const narrow=matchMedia('(max-width:800px)').matches
  if(bar&&who){
   if(narrow&&who.parentElement!==bar)bar.insertBefore(who,go)
   else if(!narrow&&who.parentElement===bar){
    const home=$('startLayout')&&$('startLayout').querySelector('#whoHome')
    if(home)home.appendChild(who)
   }
  }}
 $('crewGo').querySelector('span').textContent=prefs.online?(net.role==='guest'?'Waiting for the host':'Start online'):'Play'
 $('crewGo').disabled=prefs.online&&(net.role!=='host'||!net.peerHere)
 put('netStatus',net.status)
}
function pick(){
 if(crew.open)return
 if(menu.open)menu.close()
 picked=false;clear();crew.showModal();crewPaint();volume()
}
function crewGo(){
 if(prefs.online&&net.role!=='host')return
 picked=true;crew.close();newWorld()
}
let spinT=0
function crewSpin(now){
 if(!crew.open)return
 const dt=Math.min(.05,(now-(spinT||now))/1000);spinT=now
 seats.forEach((s,i)=>{if(!s.el.hidden)s.spin.draw(dt,now/1000)})
}
// ---------------------------------------------------------------- the map: pins and the way there
function openMap(i=0,pad=null){
 if(mapDlg.open||crew.open||menu.open)return
 mapFor=g.players[i]?i:0;clear();if(document.pointerLockElement)document.exitPointerLock()
 const b=focus(g.players[mapFor]);maps.cx=b.x;maps.cy=b.y
 const friend=g.players.find(q=>q.idx!==mapFor&&!q.out)
 $('mapFriend').hidden=!friend;if(friend)$('mapFriend').textContent='Pin P'+(friend.idx+1)+(friend.down?' (down)':'')
 put('mapFor',g.players.length>1?'P'+(mapFor+1)+"'s map":'Your map')
 // (opened with a controller: its buttons, by the marks on them)
 const k=pad&&padKind(pad.id),[ok,no]=k==='ps'?['✕','○']:k==='nin'?['A','B']:['A','B']
 put('mapHint',pad?'Left stick looks about · right stick zooms · R3 jumps to the next plane, sports car, cruiser or teammate · '+ok+' sets it as your destination · '+no+(k==='ps'?', the touchpad':'')+' or the map button closes':'Tap a plane, sports car, cruiser or teammate to set it as your destination · tap anywhere else to drop a pin · tap a pin to remove it · drag to look about')
 mapDlg.showModal();drawMap()
}
function closeMap(){if(mapDlg.open){mapDlg.close();last=performance.now();dirty=true}}
function drawMap(){
 if(!mapDlg.open)return
 navs[mapFor].update(g,focus(g.players[mapFor]),1);maps.draw(g,navs[mapFor],mapFor)
 map3d.canvas.hidden=!!prefs.map2d;$('map3dBtn').textContent=prefs.map2d?'3D map':'2D map'
 if(!prefs.map2d)map3d.render(g,maps,navs[mapFor],mapFor)
}
maps.on={tap(x,y,X,Y){
 // (on the 3D map: the spot on the ground under the tap)
 if(!prefs.map2d){const p=map3d.pick(X,Y);if(p)[x,y]=p}
 const nav=navs[mapFor]
 // TAPPING A MARKER PICKS IT, rather than dropping a bare pin next to it. Robert: "i should be able
 // to selelect these options to set my destination". A plane, a sports car, a cruiser and your
 // partner are all drawn on this map now, and the obvious thing to do with one is to go to it - so
 // the tap looks for a marker first and only falls through to a plain pin if it missed. The pin it
 // makes CHASES the thing (nav.place), because a car you are driving to does not wait for you.
 //
 // Measured in screen pixels off the marker's own recorded position rather than in world units: the
 // map zooms, and at low zoom a world-unit radius is a hit area you cannot miss with, while at high
 // zoom it is one you cannot hit at all.
 const hit=(maps.marks||[]).find(m=>Math.hypot(m.X-X,m.Y-Y)<26*Math.min(devicePixelRatio||1,2))
 if(hit){
  // A teammate is pinned by INDEX, not by chasing a body: they change body when they get in or out
  // of a car, and a pin chasing the car they just left is a pin to an empty car.
  if(hit.follow!=null)nav.follow(g,hit.follow,hit.label)
  else{const p=nav.add(hit.x,hit.y,hit.label);if(p)p.chase=hit.car||null}
  nav.t=0;drawMap();return
 }
 const near=nav.pins.find(p=>{const [px,py]=maps.toScreen(p.x,p.y);return Math.hypot(px-X,py-Y-12*Math.min(devicePixelRatio||1,2))<22*Math.min(devicePixelRatio||1,2)})
 if(near)nav.remove(near);else nav.add(x,y);nav.t=0;drawMap()
}}
// the shop's cards: what you have in the bank (and whether the cloud keeps it), each car's state - yours and driving,
// yours, or its price (greyed while you can't afford it)
let confirmK='',confirmT=0
function shopPaint(){
 const st=cloud.status()
 if(!crew.open)$('tuning').before($('account'))
 if(crew.open){
  paintGarage?.()
  put('accountLabel',st.state==='starting'?'Connecting to Firebase…':st.guest?'Guest · Sign in or create an account':st.email+(st.state==='on'?(st.pending?' · Saving…':' · Synced'):' · Device only'))
 }
 put('wallet',prefs.bank.toLocaleString('en-US'));put('cloudNote',st.state==='on'?(st.guest?'Saved to the cloud for this browser':'Saved to your account: '+st.email):st.state==='failed'?'Saved on this device ('+st.why+')':st.state==='starting'?'Connecting to the cloud…':'Saved on this device')
 // the account box: a guest - make an account or sign in; signed in - who you are, sign out
 const on=st.state==='on';$('account').hidden=false;$('acctGuest').hidden=!st.guest;$('acctUser').hidden=st.guest
 put('acctWho',st.guest?'Keep your cars and cash across devices.'+(st.state==='failed'?' '+st.why:''):'Signed in as '+st.email+(st.state==='failed'?' · Device only. '+st.why:''))
 Array.from($('cars').children).forEach(el=>{
  const k=el.dataset.k,own=owns(k),price=SHOP[k]??0,on=prefs.model===k,ask=confirmK===k&&performance.now()<confirmT
  const image=el.querySelector('canvas')
  const spec=prefs.stats.builds?.[k],tag=JSON.stringify(spec||{})
  if(image&&image.dataset.build!==tag){
   const c=image.getContext('2d'),a=car(0,'player',k,0,0)
   if(spec)install(a,spec)
   c.resetTransform();c.clearRect(0,0,image.width,image.height);c.setTransform(34,0,0,34,123,109)
   new Model(c).auto(a,0)
   image.dataset.build=tag
  }
  el.setAttribute('aria-pressed',on);el.classList.toggle('locked',!own);el.classList.toggle('dear',!own&&prefs.bank<price)
  el.querySelector('.price').textContent=on?'Driving':own?'Owned · drive it':trophies[k]||(ask?'Press again: buy for '+price:'Buy · '+price.toLocaleString('en-US'))
 })
 for(const o of $('model').options)o.disabled=!owns(o.value)
 seatShop()
}
// THE CAR SHOP INSIDE EACH SEAT - the whole of the collection panel, folded into the row that already
// asks the question. Robert, looking at a two-player start screen: "get rid of the 'CAR COLLECTION ...'
// thing and just integrate it into where we show the cars here".
//
// With two players the catalogue was listed THREE times: once in #collection's grid and once in each
// seat's .rides. The panel goes with 2+ players (city.css: `#crew:not(.solo) #collection{display:none}`)
// and everything it was the only source of moves into the seat:
//   * the per-car state - ✓ Driving / Owned / Legend / the PRICE - is a line on the tile itself
//   * tapping any tile, owned or not, FOCUSES that car in that seat; an owned one is selected too
//   * .ridePick carries the focused car's name, its spec line and the buy control (the old #collect)
//   * .rtip carries what #carHint said: the drift tip on your own RWD car, or how to get this one
//   * #purse carries the two things that belong to the screen and not to one seat - the 21 / 41 count
//     and the next cash reward
// SOLO KEEPS THE PANEL. There is one seat in solo, .rides is display:none there, and the panel is the
// only place in the game to browse and buy; a 41-tile grid beside one character is the same screen
// either way, and the panel's large preview is a better shop than a tile.
//
// ONE PURSE, and the screen says so. prefs.owned and prefs.bank are shared, so a car player 2 buys is
// paid for out of the same bank and appears as Owned in every seat at once - which is why the buy
// control is live in every seat rather than player one's alone. Two seats may hold the SAME car; they
// always could (prefs.models is per seat, player 2's is painted blue) and nothing here changes that.
function seatShop(){
 const solo=!prefs.online&&prefs.players===1,cash=prefs.stats.cash||0
 const next=Object.keys(MILES).find(k=>!owns(k)&&cash<MILES[k])
 $('purse').hidden=solo
 put('purse',prefs.owned.length+' / '+garage.length+' cars · one garage and one bank between you · '
  +(next?'earn $'+(MILES[next]-cash)+' more for the '+autos[next].name:'all cash rewards collected'))
 for(const [i,st] of seats.entries()){
  const mine=!prefs.online||i===(net.role==='guest'?1:0)
  if(!garage.includes(st.focus))st.focus=prefs.models[i]||prefs.model
  const k=st.focus,a=autos[k],has=owns(k),cost=SHOP[k]??0,on=prefs.models[i]===k
  Array.from(st.el.querySelector('.rides').children).forEach((b,j)=>{
   const key=garage[j],own=owns(key)
   b.classList.toggle('locked',!own);b.classList.toggle('focus',key===k)
   b.setAttribute('aria-pressed',String(key===prefs.models[i]))
   // pressable whether or not you own it: pressing it is how you find out what it costs
   b.disabled=!mine
   const tag=b.lastElementChild
   if(tag&&tag.tagName==='SMALL')tag.textContent=prefs.models[i]===key?'✓ Driving':own?'Owned':trophies[key]?'Legend':'$'+(SHOP[key]??0)
   b.title=autos[key].name+' · '+handlingLabel(tires[key])+(own?'':' · '+(trophies[key]||prizes[key]||(finds[key]?'Find at '+finds[key]:key==='aurora'?'Win Cloudcap Drop':'in the car shop for '+SHOP[key])))
  })
  const set=(sel,v)=>{const n=st.el.querySelector(sel);if(n&&n.textContent!==String(v))n.textContent=v}
  set('.rname',a.name)
  set('.rspec',a.label+' · '+handlingLabel(tires[k])+' · '+Math.round(roadLimit(a)*2.237)+' mph')
  let tip=has?'Steal cars to keep them. Cash survives every run.':trophies[k]||(MILES[k]?'Earn $'+MILES[k]+' lifetime, steal it or buy it':'Steal it in the city or buy it here')
  if(has&&on&&tires[k].drive==='RWD')tip='Tap the handbrake while turning. Stay on the gas and tap opposite steer to hold. Lift to straighten.'
  set('.rtip',tip)
  const buy=st.el.querySelector('.rbuy')
  if(buy){
   buy.textContent=has?on?'Selected':'Drive':trophies[k]?'Champion prize':prefs.bank<cost?'Need $'+(cost-prefs.bank):'Buy · $'+cost
   buy.disabled=!mine||(has?on:!!trophies[k]||prefs.bank<cost)
  }
 }
}
// pressing a car in a seat: it becomes that seat's focus (so its price and spec show), and if the
// player owns it, that seat's car as well
function seatFocus(i,k){
 if(!garage.includes(k))return
 seats[i].focus=k
 if(owns(k)){prefs.updated=Date.now();prefs.models[i]=k;if(!i){prefs.model=k;$('model').value=k}save();net.pick()}
 crewPaint();seatShop()
}
// the seat's buy control: drive one you own, buy one you do not out of the shared bank
function seatBuy(i){
 const k=seats[i].focus
 if(!garage.includes(k))return
 if(!owns(k)){
  if(trophies[k])return notice(trophies[k])
  const cost=SHOP[k]??0
  if(prefs.bank<cost)return notice('The '+autos[k].name+' costs '+cost+' - you have '+prefs.bank)
  if(!acquire(prefs,k,true))return
  notice('You bought the '+autos[k].name+'!');events('bought',{})
 }
 prefs.updated=Date.now();prefs.models[i]=k;if(!i){prefs.model=k;$('model').value=k}
 save();update();net.pick();crewPaint();seatShop()
}
function shopPress(k,el){
 if(!garage.includes(k))return
 if(owns(k)){pickCar(k);update();refreshBuild(k);return}

 if(trophies[k])return notice(trophies[k])
 const price=SHOP[k]??0
 if(prefs.bank<price){notice('The '+autos[k].name+' costs '+price+' - you have '+prefs.bank+' (grab more cash)');return}
 if(confirmK!==k||performance.now()>confirmT){confirmK=k;confirmT=performance.now()+4000;shopPaint();setTimeout(shopPaint,4100);return}
 confirmK='';if(!acquire(prefs,k,true))return;prefs.model=k;prefs.models[0]=k;$('model').value=k;prefs.updated=Date.now();save();update()
 refreshBuild(k);notice('You bought the '+autos[k].name+'!');events('bought',{})
}
function setup(){
 $('stars').innerHTML='<svg><use href="#star"/></svg>'.repeat(STARS)
 $('health').innerHTML='<i></i>'.repeat(8)
 // the car shop (the garage button, G): every car - its looks, what it's good at, and what it costs; one you own
 // drives off with you next run, one you don't you buy (press it, then again to be sure) with the cash in the bank
 for(let k of garage){
  $('model').add(new Option(autos[k].name+' · '+autos[k].label,k))
  const btn=document.createElement('button'),img=document.createElement('canvas'),p=autos[k]
  img.width=246;img.height=174;const c=img.getContext('2d')
  c.setTransform(34,0,0,34,123,109);new Model(c).auto(car(0,'player',k,0,0),0)
  btn.append(img,p.name)
  const sub=document.createElement('small');sub.textContent=handlingLabel(tires[k]);btn.append(sub)
  const bars=document.createElement('span');bars.className='bars'
  for(const [t,v] of [['Speed',roadLimit(p)/58],['Launch',p.accel*tires[k].launch/20],['Grip',tires[k].edge/16],['Tough',p.armor/1.8]]){const r=document.createElement('i');r.title=t;r.style.setProperty('--v',Math.min(1,v).toFixed(2));r.dataset.t=t;bars.append(r)}
  btn.append(bars)
  const tag=document.createElement('em');tag.className='price';btn.append(tag)
  btn.dataset.k=k;btn.onclick=()=>shopPress(k,btn)
  $('cars').append(btn)
 }
 {const sel=$('radio')
  if(sel&&!sel.options.length)for(const st of STATIONS){
   const o=document.createElement('option');o.value=st.id;o.textContent=st.tag?st.name+' · '+st.tag:st.name
   sel.append(o)
  }}
 for(let k of ['crashSlow','stuntSlow','reduce','detail','graphics','classic2d','music','radio','assist','quiet','keepWorld','pinSeed','tod','weather','mode','model','sensitivity','dead','seed']){
  const el=$(k),box=el.type==='checkbox',number=['range','number'].includes(el.type)
  el[box?'checked':'value']=prefs[k]
  el.onchange=()=>{
   prefs[k]=box?el.checked:number?clamp(+el.value,+el.min,+el.max):el.value
   if(k==='model'){
    if(!owns(prefs.model))prefs.model=el.value=prefs.models[0]
    // straight into the car you are sitting in, if there is a run to sit in (see swapCar)
    pickCar(prefs.model)
   }
   // Typing a seed pins it, and says so on the checkbox beside it. The alternative - type a number,
   // press New world, get a different number - is the behaviour this replaced.
   if(k==='seed'){el.value=prefs.seed=Math.floor(prefs.seed)||1
    prefs.pinSeed=true; const box=$('pinSeed'); if(box)box.checked=true}
   if(k==='assist')gas=prefs.assist
   save();update();dirty=true
  }
 }
 for(let k of ['metric','density'])Array.from($(k).children).forEach((el,i)=>el.onclick=()=>{prefs[k]=i;save();update();dirty=true})
 menu.oncancel=e=>{e.preventDefault();dismiss()}
 crew.oncancel=e=>{e.preventDefault();if(picked&&!prefs.online){crew.close();volume()}}
 $('fresh').onclick=()=>newWorld(true)
 // THE WORLD-GENERATION KNOBS (city/tune.js). Robert asked for "a menu where i can edit certain
 // things about the worlds generation ... this will give me more control as a developer".
 //
 // The rows are BUILT FROM THE TABLE rather than written out here, so a knob added to tune.js
 // appears without anybody remembering to add a slider - and the reverse, which matters more: a
 // slider cannot outlive the thing it drives.
 //
 // Every change REBUILDS THE WORLD around you. Terrain is cached per chunk and so are a chunk's
 // items, so turning the relief down without dropping them leaves the old ground's trees standing
 // in mid air, and the halves meet at a chunk edge, which is a cliff. Dropping the chunks is
 // cheaper than it sounds - this is the same path a `New world` takes.
 {
  const rows=$('tuneRows')
  const rebuild=()=>{
   if(!g?.world)return
   const me=focus(mine())
   // world.rebuild, not chunks.clear + stream: stream() memoises its last call, so clearing the
   // chunks alone leaves it certain there is nothing to do and the world stays EMPTY - measured,
   // chunks went to 0 and stayed there with the player standing on nothing.
   g.world.rebuild(me.x,me.y,3)
  }
  const draw=()=>{
   rows.innerHTML=''
   for(const k of Object.keys(TUNE)){
    const [name,why]=TUNE_LABEL[k],[lo,hi]=TUNE_RANGE[k]
    const row=document.createElement('div');row.className='setting'
    const lab=document.createElement('label');lab.setAttribute('for','tune_'+k)
    lab.textContent=name;lab.title=why
    const val=document.createElement('b');val.id='tuneVal_'+k;val.textContent=TUNE[k].toFixed(2)
    const sl=document.createElement('input')
    Object.assign(sl,{type:'range',id:'tune_'+k,min:lo,max:hi,step:.05,value:TUNE[k]})
    sl.oninput=()=>{val.textContent=setTune(k,sl.value).toFixed(2)}
    sl.onchange=()=>{
     // A 'view' knob draws the world differently and generates nothing, so it must NOT rebuild the
     // map - a rebuild would throw away every chunk to change a number the shader reads each frame.
     // The starting zoom is also applied to the camera right now, or you would have to start a new
     // run to see what you just set.
     if(TUNE_KIND[k]==='world')rebuild();else{dirty=true;if(k==='startZoom')prefs.zoom=prefs.zoom.map(()=>TUNE.startZoom)}
     save();notice(name+' · '+TUNE[k].toFixed(2))}
    row.append(lab,sl,val);rows.append(row)
   }
   drawSwitches()
  }
  // ...and the switches, under the dials. A dial is "how much of this", a switch is "is this here at
  // all", and the overpasses are the second kind: Robert changed his mind about having them and
  // would rather be able to change it back than have the code deleted.
  const drawSwitches=()=>{
   for(const k of Object.keys(SWITCH)){
    const [name,why]=SWITCH_LABEL[k]
    const row=document.createElement('div');row.className='setting'
    const lab=document.createElement('label');lab.setAttribute('for','sw_'+k)
    lab.textContent=name;lab.title=why
    const box=document.createElement('input')
    Object.assign(box,{type:'checkbox',id:'sw_'+k,checked:SWITCH[k]})
    box.onchange=()=>{setSwitch(k,box.checked);rebuild();save();notice(name+(box.checked?' · on':' · off'))}
    row.append(lab,box);rows.append(row)
   }
  }
  draw()
  $('tuneReset').onclick=()=>{resetTune();draw();rebuild();save();notice('World generation back to default')}
  // HAND THE WHOLE DEVELOPER PANEL BACK AS JSON. Robert: "add a copy developer settings button which
  // copies all my developer settings in the form of a json which i can then give to you incase we
  // wanna make those the default."
  //
  // Every knob and every switch, not only the ones moved off their default, because the point is to
  // paste it to somebody who cannot see your screen: a file that says what the whole panel was set
  // to needs no second question about what was left alone. `changed` lists just the ones that are
  // not at their default, so the first thing read is what is actually different.
  $('copyTune').onclick=async()=>{
   const d=tuneDefaults()
   const out={
    seed:g.seed,
    pinned:!!prefs.pinSeed,
    tune:{...TUNE},
    switches:{...SWITCH},
    changed:[...Object.keys(TUNE).filter(k=>TUNE[k]!==d[k]).map(k=>k+' '+TUNE[k]),
             ...Object.keys(SWITCH).filter(k=>!SWITCH[k]).map(k=>k+' off')],
   }
   const text=JSON.stringify(out,null,1)
   try{await navigator.clipboard.writeText(text);$('copyTune').textContent='Copied '+(out.changed.length||'no')+' change'+(out.changed.length===1?'':'s')}
   catch{
    // No clipboard (an insecure origin, or the tab is not focused): put it on the screen where it
    // can be selected by hand rather than telling the player it worked when it did not.
    const box=document.createElement('textarea')
    Object.assign(box.style,{width:'100%',height:'9em',marginTop:'.4em',fontFamily:'monospace',fontSize:'11px'})
    box.value=text;box.readOnly=true
    $('copyTune').replaceWith(box);box.select()
   }
  }
 }
 $('copySeed').onclick=async()=>{
  try {await navigator.clipboard.writeText(String(g.seed));$('copySeed').textContent='Copied '+g.seed}
  catch { $('seed').select() }
 }
 $('resume').onclick=()=>g.end&&!changed()?newWorld():play();$('retry').onclick=()=>play(true);$('back').onclick=()=>panel()
 $('phoneBtn').onclick=()=>{pause();$('phone').open=true;phonebook()}; $('pauseBtn').onclick=()=>pauseShot();$('garage').onclick=()=>pause(true);$('menuCrew').onclick=()=>pick()
 $('audio').onclick=mute
 // THE CORNER OF THE PAUSE PANEL CLOSES IT. Robert: "turn this fullscreen icon into an X icon to
 // close out of the menu." It was a fullscreen toggle, which is a thing you want once and a thing
 // that sits where every other dialog in the world puts its close button. Fullscreen is still on F,
 // which is where the title said it was all along.
 $('closeBtn').onclick=dismiss
 // The car shop, from the pause menu. It is the same panel the G key has always opened; what was
 // missing was anything on screen that said so.
 $('garageBtn').onclick=()=>panel(!fleet)
 // WHAT THE STARS MEAN, on tapping them. Robert: "if i click on the stars, then a menu pops up
 // explaining the difference between each star level, with icons for each."
 //
 // Built from city/wanted.js's own table, so a level added to the game cannot quietly have no entry
 // here - and every line of it names a thing the game actually does at that star, which
 // tools/wanted.mjs holds against the tables those things come from.
 {
  const dlg=$('wantedDlg'),list=$('wantedList')
  const fill=()=>{
   list.textContent=''
   for(let n=1;n<=STARS;n++){
    const w=starText(n),row=document.createElement('div')
    row.className='wantedRow'+(g.level===n?' now':'')
    row.innerHTML='<i class="wIcon"><svg><use href="#w'+w.icon[0].toUpperCase()+w.icon.slice(1)+'"/></svg></i>'
     +'<div><b></b><small></small></div><span class="wStars"></span>'
    row.querySelector('b').textContent=w.title
    row.querySelector('small').textContent=w.text
    row.querySelector('.wStars').textContent=n+' / '+STARS
    list.append(row)
   }
  }
  $('stars').onclick=()=>{fill();dlg.showModal()}
  $('wantedClose').onclick=()=>dlg.close()
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})
 }
 {const vb=$('view');let held=0
  vb.onclick=()=>{if(held){held=0;return}view()}
  vb.onpointerdown=()=>{held=0;vb._t=setTimeout(()=>{held=1;cycle()},480)}
  vb.onpointerup=vb.onpointercancel=vb.onpointerleave=()=>clearTimeout(vb._t)}
 volume()
 Array.from($('who').children).forEach((b,i)=>b.onclick=()=>{
  // Solo, 2, 3, 4, Online - Online is the LAST button, whatever the count goes up to
  const last=$('who').children.length-1
  if(i===last){prefs.online=true}else{if(prefs.online)net.leave();prefs.online=false;prefs.players=i+1}
  save();crewPaint()
 })
 Array.from(document.querySelectorAll('#seat1 .p2kind button')).forEach((b,k)=>b.onclick=()=>{prefs.p2cpu=k===1;save();crewPaint()})
 $('crewGo').onclick=crewGo
 $('wastedGo').onclick=()=>wastedEnd(true);$('wastedMenu').onclick=()=>wastedEnd(false)
 $('mapBtn').onclick=()=>openMap(0);$('mapClose').onclick=closeMap;mapDlg.oncancel=e=>{e.preventDefault();closeMap()}
 $('mapIn').onclick=()=>{maps.zoom(1.4);drawMap()};$('mapOut').onclick=()=>{maps.zoom(1/1.4);drawMap()}
 $('mapMe').onclick=()=>{const b=focus(g.players[mapFor]);maps.cx=b.x;maps.cy=b.y;drawMap()}
 $('mapClear').onclick=()=>{navs[mapFor].clear();drawMap()}
 $('map3dBtn').onclick=()=>{prefs.map2d=!prefs.map2d;save();drawMap()}
 $('mapFriend').onclick=()=>{const f=g.players.find(q=>q.idx!==mapFor&&!q.out);if(f){navs[mapFor].follow(g,f.idx,'P'+(f.idx+1));drawMap()}}
 // the car each player starts in (the garage's, drawn small). Every tile now carries its own STATE -
 // Driving, Owned, Legend or the price - because with the collection panel gone from the 2+ player
 // screen a bare name cannot tell a player that Thunder costs $220 and they do not own it. A tile you
 // do not own is still pressable: it focuses the car in that seat so its price, spec and the buy
 // button appear, which is the one thing deleting the panel would otherwise have taken away.
 seats.forEach((st,i)=>{
  const row=st.el.querySelector('.rides')
  for(const k of garage){
   const b=document.createElement('button'),img=document.createElement('canvas');b.type='button';b.title=autos[k].name+' · '+handlingLabel(tires[k])
   img.width=140;img.height=96;const c=img.getContext('2d');c.setTransform(19,0,0,19,70,60);new Model(c).auto(car(0,'player',k,0,0,0,0,i?'#31a5ee':undefined),0)
   const tag=document.createElement('small')
   b.append(img,autos[k].name,tag);b.onclick=()=>{seatFocus(i,k)};row.append(b)
  }
  st.el.querySelector('.rbuy').onclick=()=>seatBuy(i)
 })
 $('netHost').onclick=()=>{net.host();crewPaint()}
 $('netJoinForm').onsubmit=e=>{e.preventDefault();net.join($('netCode').value);crewPaint()}
 $('netShare').onclick=()=>{try{navigator.clipboard.writeText(net.link())}catch{};notice('Link copied')}
 const code=new URLSearchParams(location.search).get('room')
 if(code){prefs.online=true;net.join(code)}
}
// ---------------------------------------------------------------- online (city/net.js): the host runs the game
function netEvent(kind,d){
 if(kind==='status'||kind==='peer'){crewPaint();if(kind==='peer'&&!d&&running&&!g.end)notice('Your friend left')}
 if(kind==='pick')crewPaint()
 if(kind==='start'){banked=0;picked=true;if(crew.open)crew.close();if(menu.open)menu.close();running=false;launch();dirty=true}
 if(kind==='events')for(const [k,x] of d){
  if(k==='enter'&&x.q){
   if(x.q.idx===1&&acquire(prefs,x.model)){
    prefs.updated=Date.now();save();notice(autos[x.model].name+' added to your garage!')
   }
   city.cams[x.q.idx]={}
   continue
  }
  events(k,x)
 }
}
// ---------------------------------------------------------------- input
addEventListener('keydown',e=>{
 const code=e.code
 // (wasted: Enter, Space or E - once Continue's up - straight into a new run)
 if(wasted){if(wasted.ready&&['Enter','Space','KeyE','NumpadEnter'].includes(code)){e.preventDefault();wastedEnd(true)}return}
 // (typing in a box - the account's email and password: the letters are for the box, not the car)
 if(['INPUT','TEXTAREA'].includes(e.target?.tagName)&&e.target.type!=='range'&&e.target.type!=='checkbox'&&code!=='Escape')return
 if(mapDlg.open){if(code==='Tab'||code==='KeyM'&&false){e.preventDefault();closeMap()}return}
 if(e.ctrlKey&&code!=='ControlRight'||e.altKey||e.metaKey)return
 if(crew.open){
  if(e.target.closest('#startAccount'))return
  if(['INPUT'].includes(e.target.tagName))return
  const step=d=>{const i=d.p;if(prefs.online&&i!==(net.role==='guest'?1:0))return;prefs.chars[i]=(prefs.chars[i]+d.by+CHARS.length)%CHARS.length;save();crewPaint();net.pick()}
  if(code==='KeyA')step({p:0,by:-1});else if(code==='KeyD')step({p:0,by:1})
  else if(code==='ArrowLeft')step({p:prefs.players===2?1:0,by:-1});else if(code==='ArrowRight')step({p:prefs.players===2?1:0,by:1})
  else if(code==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();crewGo()}
  return
 }
 if(menu.open){
  if(!e.repeat&&!['INPUT','SELECT'].includes(e.target.tagName)){
   if(code==='KeyR')play(true);else if(code==='KeyG')panel(!fleet);else if(code==='KeyP')dismiss()
  }
  return
 }
 if(['Space','Enter'].includes(code)&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return
 if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyE','KeyJ','Enter','ShiftRight','Slash','ControlRight','ShiftLeft','Period'].includes(code)){
  if(!e.repeat&&mine()?.walker){
   const now=performance.now()
   if(code==='KeyW'){runKey=now-lastForward<=320;lastForward=now}
   if(code==='Space')jumpUntil=now+90
  }
  e.preventDefault();keys.add(code);if(!e.repeat){taps.add(code);init();if(code!=='Enter'||!running)launch()}
  // (keys: player 2's own keys in split screen; otherwise this computer's player)
  lastUsed[net.role==='guest'?1:!net.role&&g.players.length>1&&Object.values(KEYMAP[1]).flat().includes(code)?1:0]='key';return
 }
 if(e.repeat)return
 if(code==='Tab'){e.preventDefault();if(mapDlg.open)closeMap();else openMap(0);return}
 if(code==='KeyT'){init();gas=running?!gas:true;launch()}
 else if(code==='KeyC')e.shiftKey?cycle():view()
 else if(code==='KeyM')mute()
 else if(code==='KeyK'||code==='KeyY')localAction(code==='KeyY')
 else if(['KeyL','KeyN','KeyO','KeyU','KeyV','KeyZ'].includes(code)&&g.life.job)notice('Press K to cancel your job first')
 else if(['KeyZ','KeyV','KeyO','KeyN'].includes(code)){
  const id={KeyZ:e.shiftKey?'valley':'pass',KeyV:e.shiftKey?'wild':'trip',KeyO:'alpine',KeyN:'coast'}[code]
  scenicDrive(code==='KeyZ'&&['north','valley'].includes(g.tour?.id)?g.tour.id:id)
 }
 else if(code==='KeyU'||code==='KeyL'){
  if(net.role||g.players.length!==1)return notice('Races · Solo only')
  if(!g.end){
   if(code==='KeyU')toggleUnderground(g)
   else toggleSeries(g)
  }
 }
 else if(code==='BracketLeft'||code==='BracketRight')tune(code==='BracketRight'?1:-1)
 else if(code==='KeyF')full()
 else if(code==='KeyQ'&&!g.end){e.preventDefault();wantShot=true;dirty=true}
 else if(code==='KeyP'||code==='Escape'){e.preventDefault();pauseShot()}
 else if(code==='KeyX'){pause();$('dispatch').open=true;dispatch()}
 else if(code==='KeyG')pause(true)
 else if(code==='KeyR'&&net.role!=='guest')play(true)
 else if(code==='Backquote'||code==='F2'){e.preventDefault();debug=!debug;$('debug').hidden=!debug;dirty=true}
 else if(debug){
  if(/^Digit[1-6]$/.test(code)&&g.mode!=='Cruise'){
   g.level=+code[5];g.heat=levels[g.level];g.spawn=0;g.chopper=null
  }else if(code==='KeyH')g.freeze=!g.freeze
  else if(code==='KeyB')g.event=0
  else if(code==='KeyI')for(const q of g.players){if(q.car){q.car.hp=100;restore(q.car)}if(q.walker)q.walker.hp=q.walker.maxHp}
  else return
  modified=true
 }
})
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyW')runKey=false})
const road=$('road')
road.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;mouse.on=true;mouse.t=age})
road.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse')return;mouse.x=e.clientX;mouse.y=e.clientY;mouse.t=age
 // on foot (3D): the mouse is your head - take it (pointer lock), then click to shoot
 if(e.button===0&&mine().walker&&!document.pointerLockElement&&running){try{road.requestPointerLock()}catch{}}
 if(e.button===0){mouse.fire=true;init();launch()}
})
addEventListener('mousemove',e=>{
 const q=mine();if(!q.walker||!running||menu.open||crew.open)return
 if(document.pointerLockElement!==road&&!(e.buttons&1))return
 const LK=looks[q.idx];LK.yaw-=(e.movementX||0)*LOOK;LK.pitch=clamp(LK.pitch-(e.movementY||0)*LOOK,PMIN,PMAX)
})
addEventListener('pointerup',e=>{if(e.button===0)mouse.fire=false})
road.addEventListener('contextmenu',e=>{e.preventDefault();if(running)view()})
// the mouse wheel zooms the camera (yours: online, the joiner's is player 2's)
road.addEventListener('wheel',e=>{if(menu.open||crew.open||mapDlg.open)return;e.preventDefault();const pi=net.role==='guest'?1:0;zoomCam(pi,Math.exp(-Math.sign(e.deltaY)*Math.min(Math.abs(e.deltaY),120)/120*.12));clearTimeout(wheelSave);wheelSave=setTimeout(()=>{zoomed[pi]=false;save()},400)},{passive:false})
let wheelSave=0
for(let b of document.querySelectorAll('[data-control]')){
 b.onpointerdown=e=>{
  // same guard as the steering zones: capture can refuse, and an uncaught throw here would skip the line
  // below that actually registers the press, leaving the button dead with a thumb on it
  e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){}
  // GET IN: the same button, one step earlier. If a car is in sight but not within reach, this
  // press starts the walk to it instead of trying to open a door that is forty metres away - and
  // the walk ends by calling the ordinary act() the moment you arrive, so there is one way into a
  // car and this only decides WHEN it happens. Next to one already, nothing changes.
  const q=g.players[0]
  if(b.dataset.control==='KeyE'&&q&&q.walker&&!q.car&&!carNear(g,q.walker)){
   const t=carToward(g,q.walker)
   if(t){autoWalk={car:t,at:g.t,far:Math.hypot(t.x-q.walker.x,t.y-q.walker.y)}
    b.classList.add('pressed');init();launch();return}
  }
  touches.set(e.pointerId,b.dataset.control);b.classList.add('pressed');init();launch()
 }
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{touches.delete(e.pointerId);b.classList.remove('pressed')}
}
// ---------------------------------------------------------------- phone controls
// Classic arcade driving: no pedals on screen at all. The car holds the gas for you, the two halves of the
// screen steer, and holding both at once brakes and then reverses - so a thumb on each side is the whole
// vehicle. On foot it becomes a twin stick, the left one walking and the right one aiming and firing while it
// is pushed, which is the scheme that reads best on a phone because neither thumb ever has to find a button.
// A touch-FIRST device: the primary pointer is coarse AND nothing can hover. A finger cannot hover; a
// trackpad can. A laptop with a touchscreen reports fine+hover as its PRIMARY pointer even though it
// has a digitiser, which is why `maxTouchPoints>0` on its own was wrong - as an OR it was enough to
// convince the game a laptop was a phone, and the car drove itself forward.
const isTouch=matchMedia('(pointer:coarse) and (hover:none)').matches&&navigator.maxTouchPoints>0
const TC={l:false,r:false,mx:0,my:0,ax:0,ay:0,fire:false,tap:false,push:false}
if(isTouch){
 document.body.classList.add('touch')
 // Safari raises these for a pinch whatever touch-action says, and a page zoomed mid-chase cannot be reset
 for(const t of ['gesturestart','gesturechange','gestureend'])
  document.addEventListener(t,e=>e.preventDefault(),{passive:false})
 // Belt and braces: on the iPhone the gesture events alone did not hold. A second finger landing is a pinch
 // whatever else is going on, and refusing the move is the one thing Safari always honours. One finger is
 // left alone, so the shop and the settings panel still scroll.
 document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false})
 document.addEventListener('dblclick',e=>e.preventDefault(),{passive:false})
 const steered=()=>{if(++TC.n>=4)$('touch').classList.add('learned')};TC.n=0
 const zones=new Map()
 const sync=()=>{const v=[...zones.values()];TC.l=v.includes('l');TC.r=v.includes('r')}
 // PUSH HARDER, IN A CAR: DOUBLE-TAP AND HOLD A STEERING HALF.
 //
 // The same gesture and the same meaning as on foot (see pad() below), on the control a driver
 // actually has. The pads are not it: #tfoot is hidden while you drive, so binding the turbo only to
 // the move pad would have left it exactly as unreachable as it was - which is the mistake this
 // comment exists to stop the next person making. On a phone the turbo bar filled up and there was
 // no way on earth to spend it, while the HUD read "Hold click to use your TURBO".
 //
 // It steers as well as boosts, which is right: you are pushing harder in the direction you are
 // already going, and a turbo that made you let go of the wheel would be no use at speed.
 let lastHalf=-9e9
 for(const h of document.querySelectorAll('#tsteer .half')){
  // (capture can refuse - a pointer that has already gone, or a synthetic one - and an uncaught throw here
  //  would kill the rest of the handler, leaving a thumb pressed with nothing listening)
  h.onpointerdown=e=>{e.preventDefault();try{h.setPointerCapture(e.pointerId)}catch(_){}zones.set(e.pointerId,h.dataset.side)
   h._was=false
   if(performance.now()-lastHalf<320){TC.push=true;h._was=true;h.classList.add('push')}
   h._t0=performance.now()
   // `.on` is state, not paint: city/city.css draws nothing for it any more (see the comment there).
   // The `--px` write that used to centre a white wash on the thumb went with the wash.
   h.classList.add('on');sync();steered();init();launch()}
  const off=e=>{zones.delete(e.pointerId);if(![...zones.values()].includes(h.dataset.side))h.classList.remove('on');sync()
   if(TC.push&&!zones.size){TC.push=false;document.querySelectorAll('#tsteer .half').forEach(x=>x.classList.remove('push'))}
   // A PUSH DOES NOT ARM THE NEXT ONE. Letting go of a boost used to count as the first tap of a new
   // double, so the very next steer - a single touch - turboed. The check caught it: "every time the
   // player steers they would be spending the turbo bar, which is worse than not being able to spend
   // it at all". Only an ordinary short tap arms.
   if(!h._was&&performance.now()-(h._t0||0)<320)lastHalf=performance.now();h._was=false}
  h.onpointerup=h.onpointercancel=h.onlostpointercapture=off
 }
 // THE TWO FOOT PADS ARE GONE, and with them the only way a phone could ever fire.
 //
 // What stood here was a twin stick that filled the two halves of the screen: the left one walked,
 // and the right one looked while a tap on it shot. It replaced an earlier right stick that fired
 // from how far it was PUSHED, so pointing a camera at something was shooting it - Robert hit that
 // one and said so.
 //
 // Now neither exists. Robert: "lets make it so that you actually can't shoot in mobile mode. The
 // character instead runs by default and pressing on the left side of the screen makes him turn
 // anti clockwise and pressing on the right side of the screen turns their direction clockwise but
 // they continue moving forward automatically". So on foot the screen's two halves TURN you and the
 // running is automatic, exactly as they STEER you in a car and the throttle is automatic - the
 // handler for them is the `#tsteer .half` loop above, which now runs in both modes. One control to
 // learn, and a thumb that never moves when you get out of a car.
 //
 // The pads' own gesture work did not go to waste: the double-tap-and-hold that spent the turbo
 // lives on the halves (above), and the interact a tap used to do is the In/Out button, which was
 // always there and which a pad over that corner of the screen used to swallow.
 //
 // `#tfoot` is still in index.html, emptied, so a selector that outlives this change misses rather
 // than throws.
}
// WHERE THE MINIMAP SITS ON A PHONE, measured rather than guessed.
//
// Robert asked for the map "up to the top left corner of the screen under the text". The text is
// #points - the score, and under it the health bar - and it does not have one height: the bar comes
// and goes, the wanted stars change size between breakpoints, and the safe-area inset differs on
// every handset. A hard-coded gap overlaps the score on one phone and leaves a hole on another, so
// this reads the block's real bottom edge and puts the map a hair below it.
//
// Re-run on resize and on rotate, and once after fonts settle: a web font landing late changes the
// score's height, and a map measured before that lands sits too high for the rest of the session.
function placeMap(){
 const pts=$('points'),wrap=document.querySelector('.radarWrap')
 if(!pts||!wrap)return
 const r=pts.getBoundingClientRect()
 if(!r.height)return
 // THE MAP GOES UNDER WHATEVER IS ABOVE IT, AND THE STAR ROW IS ABOVE IT TOO.
 //
 // This measured the score block alone, and the wanted stars are a separate element (#heat) that is
 // CENTRED while the score is left-aligned - so on a phone the row reaches left across the top and
 // the map was placed under the score and straight through the stars. Robert photographed it: the
 // minimap sitting over the first star. Measuring one of two things that share that corner answers
 // a question nobody asked.
 const heat=$('heat'),hr=heat&&!heat.hidden?heat.getBoundingClientRect():null
 const below=Math.max(r.bottom,hr&&hr.height?hr.bottom:0)
 document.documentElement.style.setProperty('--mapTop',(below+8)+'px')
 layoutHud()
}
// WHERE EACH ROW OF THE PHONE HUD STARTS, measured rather than written in em.
//
// Robert asked for nothing in the bottom 60% of a phone, so everything that used to hang off the
// bottom edge now hangs off one of these. They are stacked by measurement for the same reason the
// map is: the toolbar, the speedometer and the buttons are all different heights at different font
// sizes and safe-area insets, and a constant that fits a 390x844 iPhone puts a button through a
// speedometer on a 375x667 one. Each row is the real bottom of the row above it.
function layoutHud(){
 if(!document.body.classList.contains('touch'))return
 const H=innerHeight,W=innerWidth,R=document.documentElement.style
 // MEASURE HEIGHTS, NEVER POSITIONS. The first version of this stacked each row on the measured
 // BOTTOM EDGE of the row above - which is circular, because that edge is where this function just
 // put it. One row measured before its own move had landed carried the error into every row under
 // it, and In/Out ended up 971 px down an 844 px screen. A box's height does not depend on where
 // you put it; its bottom does.
 // AND MEASURE WHAT IS DRAWN, NOT WHAT THE BOX SAYS. #status reports 549 px tall on foot and draws
 // about a hundred: it holds the fault line, the AUTO GAS flag and the rev counter, which are hidden
 // or empty most of the time but still shape its box. Stacking on that number put the buttons 488 px
 // down an 844 px screen. The union of the children you can actually see is the height a player
 // would point at.
 const tall=sel=>{const e=document.querySelector(sel);if(!e||e.hidden)return 0
  // AND ONLY CHILDREN THAT ARE ACTUALLY INSIDE IT. A <strong> drawn at y=12 was being counted into
  // the height of a strip pinned at y=150, which made it read 163 px tall when it draws about 45 and
  // pushed the hint under it into the middle of the screen. A child that falls outside its own
  // parent's box is positioned against something else and is not part of what this element draws.
  const own=e.getBoundingClientRect()
  let lo=Infinity,hi=-Infinity,any=false
  for(const c of e.querySelectorAll('*')){
   if(c.hidden||c.closest('[hidden]'))continue
   const st=getComputedStyle(c)
   if(st.display==='none'||st.visibility==='hidden'||+st.opacity<.05)continue
   const b=c.getBoundingClientRect()
   if(b.height<4||b.width<4)continue
   if(b.bottom<own.top-2||b.top>own.bottom+2)continue
   any=true;lo=Math.min(lo,b.top);hi=Math.max(hi,b.bottom)
  }
  if(any)return hi-lo
  const b=e.getBoundingClientRect();return b.height||0}
 const tools=document.querySelector('.tools')
 const top=(tools?tools.getBoundingClientRect().bottom:56)+10   // the one position read, and it is
                                                                // not one of the rows being set
 const hStatus=tall('#status'),hAct=tall('#touch .act'),hPhud=tall('.phud:not([hidden])')
 const GAP=10
 let rows=[top,0,0,0]
 rows[1]=rows[0]+(hStatus||64)+GAP
 rows[2]=rows[1]+(hAct||38)+GAP+2
 rows[3]=rows[2]+(hPhud||34)+8
 // AND THE HINT STANDS BESIDE THE MINIMAP, not above or below it. It is centred and 233 px wide on
 // a 390 px phone, so it reaches left across the map's corner - measured overlapping it by 20x23.
 // Clearing it by pushing the hint DOWN worked until the stack had to be squeezed to fit a short
 // screen, and then the squeeze pulled it straight back into the map. Sideways, the two cannot
 // collide at all whatever the rows do.
 const radar=document.querySelector('.radarWrap')
 const rb=radar?radar.getBoundingClientRect():null
 R.setProperty('--hintLeft',(rb&&rb.height?Math.round(rb.right+10):Math.round(W*.5))+'px')
 // AND THE WHOLE STACK STAYS ABOVE THE LINE. Robert asked for nothing in the bottom 60%; if the
 // rows do not fit in the top 40% of a short screen the gaps give way before the rule does, and
 // the last row is clamped so a tall element cannot push itself over it either.
 const floor=H*.40, last=rows[3]+(tall('#tsteerHint')||18)
 // WHEN THE STACK WILL NOT FIT, SPEND WIDTH INSTEAD OF SQUEEZING. A phone on its side has 844 px
 // across and 156 px of top two fifths to put five things in, and shaving the gaps just slid the
 // buttons into the speedometer - measured overlapping it by 40x16. Landscape has room beside the
 // speedometer that portrait does not, so the buttons move LEFT of it and share its row.
 const st=document.querySelector('#status'),stw=st?st.getBoundingClientRect().width:0
 const beside=last>floor&&W>H
 // --hudActRight IS NOW ONLY ABOUT JUMP. In/Out has left this stack: Robert asked for it in the
 // bottom-right corner, so city/city.css pins it to the viewport's bottom right and it no longer
 // shares a row with the speedometer or needs to dodge it. Shifting it left by the speedometer's
 // width in landscape left it 105 px in from the edge - measured, and the corner is the whole point
 // of the instruction. Jump still sits inboard of where In/Out used to be and still uses this, so
 // the variable stays rather than being deleted out from under it.
 R.setProperty('--hudActRight','0px')
 R.setProperty('--hudJumpRight',beside?Math.round(stw+14)+'px':'0px')
 if(beside){rows[1]=rows[0];rows[2]=rows[0]+(hAct||38)+GAP;rows[3]=rows[2]+(hPhud||34)+8}
 else if(last>floor){
  const squeeze=Math.max(0,(last-floor)/3)
  rows[1]-=squeeze;rows[2]-=squeeze*2;rows[3]-=squeeze*3
 }
 for(let i=0;i<4;i++)R.setProperty('--hudRow'+(i+1),Math.max(top,Math.round(rows[i]))+'px')
}
addEventListener('resize',placeMap)
addEventListener('orientationchange',()=>{measureWindow();placeMap()})
// (and the action button's own box is remeasured for the same reason, in hud(): a font landing late
//  changes its width without changing its text, its classes or the window)
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{measureWindow();placeMap()})
// AND WHENEVER THE SCORE BLOCK ITSELF CHANGES HEIGHT, which is the case the list above misses.
//
// Measured at 390x844 and again at 844x390: the map sat at --mapTop 78 px while #points was 98 px
// tall, so the top of the minimap was drawn over the bonus line - "SMASHED +250" behind a circle, in
// BOTH orientations. Nothing was wrong with the measurement; it was just taken at the wrong moment.
// #bonus is empty when the game starts and fills the first time you smash something, and the health
// bar and the wanted stars come and go all game, so the block's height is not a thing you can read
// once. A resize listener never fires for any of that: the window has not changed size.
//
// So ask the browser to tell us instead of guessing when. One observer on the element whose height
// is the input, which is as general as this gets - it covers the bonus line, the health bar, the
// stars, a web font landing late, and anything added under the cash tomorrow.
// THE SCORE BLOCK'S HEIGHT IS NOT A CONSTANT, and two things downstream need to know it: the
// minimap, which parks under it, and the wanted-star row, which on a narrow screen has to clear it.
// It grows when a bonus line lands, which is not a resize, so nothing fired - and `#heat` is centred
// while `#points` is left-aligned, so on a 390 px screen the 252 px star row begins at x 69 and the
// score block runs to x 129. Sixty pixels of stars drawn over the score.
//
// One observer sets one custom property and the stylesheet does the rest, rather than a second copy
// of the arithmetic in CSS that could not see the bonus line anyway.
function hudTop(){
 const pts=$('points');if(!pts)return
 const r=pts.getBoundingClientRect()
 document.documentElement.style.setProperty('--scoreBottom',Math.round(r.bottom)+'px')
 placeMap()
}
if(window.ResizeObserver){
 const pts=$('points')
 if(pts)new ResizeObserver(hudTop).observe(pts)
}
hudTop();setTimeout(()=>{measureWindow();hudTop()},400)
addEventListener('resize',()=>{measureWindow();city.resize();hudTop();dirty=true})
function suspend(){clear();if(running&&!menu.open&&!crew.open&&!g.end&&net.role!=='host'&&net.role!=='guest')pause()}
addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
addEventListener('gamepaddisconnected',()=>{if(pads.length)suspend();previous=[[],[],[],[]]})
// the views on the canvas: one, or two side by side (stacked on a tall screen) for split screen
function views(){
 const W=city.w,H=city.h,split=splitScreen()
 if(!split)return [{i:0,x0:0,y0:0,w:W,h:H,q:mine()}]
 const n=g.players.length
 // TWO: split the long way, so each half is as close to square as the screen allows - across on a
 // tall screen, down the middle on a wide one.
 if(n===2){
  const tall=H>W*1.05
  return g.players.map((q,i)=>tall?{i,x0:0,y0:i*H/2,w:W,h:H/2,q}:{i,x0:i*W/2,y0:0,w:W/2,h:H,q})
 }
 // THREE OR FOUR: quarters. Three players get the top two and the bottom LEFT, and the empty quarter
 // is simply not drawn - stretching one player across the bottom would give them a different field of
 // view from everyone else, which matters in a game where you are racing each other to things.
 return g.players.map((q,i)=>({i,x0:(i%2)*W/2,y0:Math.floor(i/2)*H/2,w:W/2,h:H/2,q}))
}
// WHERE THE MOUSE POINTS, ON THE GROUND (the inverse of City.map for the view it's over).
//
// It is the 2D camera's inverse, and it is right for the 3D view too, which is not a coincidence:
// third.js drive() builds its orthographic camera from this same cam2 "at the same angle - so a
// point lands on the same pixel as in 2D". One inverse therefore serves both, and a second one
// written against the 3D camera could only ever drift away from this one.
//
// `vi` is the VIEW index, not the player index: in split screen the mouse belongs to view 0, and the
// camera it aims through is that view's.
//
// IS THE MOUSE AIMING RIGHT NOW. One answer, asked by both the thing that fires (control) and the
// thing that draws the sight (the crosshair loop), so the picture and the shot cannot disagree -
// which is the whole fault being fixed here. `mouse.on` is set by the first pointermove over the
// view and never cleared, so it means "this machine has a mouse and it has been used", not "the
// mouse moved this frame": a sight that fell back to the nose whenever you stopped moving the mouse
// would be worse than one that never moved at all.
const mouseAim=()=>mouse.on&&!isTouch&&!(view3d()&&POVS[prefs.view%POVS.length]?.cockpit)
function aimAt(vi,b){
 const cam=city.cams[vi];if(!cam||!cam.s)return null
 const r=road.getBoundingClientRect(),X=(mouse.x-r.left)*city.w/r.width,Y=(mouse.y-r.top)*city.h/r.height
 // THE INVERSE HAS TO BE THE INVERSE OF WHATEVER DREW THE FRAME, and for every 3D view that is not
 // the sum below it.
 //
 // The sum below inverts city/scene.js map() - the 2D painter's camera. The driving view has not been
 // painted by that camera since it went 3D: city/third.js drive() builds an ORTHOGRAPHIC camera "at
 // the same angle, so a point lands on the same pixel as in 2D", and chase() a perspective one. "The
 // same pixel" is true of screen X to the last bit and false of screen Y by exactly the terrain height
 // under the point - a 3D camera looks at sea level and draws every point at its own `gnd(x,y)`, while
 // map() can only bake ONE ground height, the camera's, into its origin. Measured at seed 413 with a
 // plane hovering at 16 m over a 9.19 m rise: the target was drawn at y 326 and this sum put it at
 // y 438, 112 px apart, which came out as an aim 0.34 rad - twenty degrees - off the thing the
 // crosshair was sitting on. You shot at what you were not aiming at, in the view the game ships in.
 //
 // That is the SAME FAULT this function was last rewritten to fix, and it came back because the fix
 // treated a symptom: the aircraft's own altitude term was added to a 2D inverse, when what was wrong
 // was the camera. Over flat ground at sea level the two cameras agree for ever and nothing shows; this
 // repository does not build flat worlds (AGENTS.md, "The world is a landscape, not a table"), so the
 // error is the height of whatever you are flying over.
 //
 // So the pointer is now put back into the world by third.unproject(), which is project() run
 // backwards through the camera that view was actually drawn with - the same camera, chosen by the
 // same line, so the two cannot drift apart. The height it solves at is the body's own, exactly as
 // before: exact for anything at your own altitude, near enough for the street when you fly low.
 if(view3d()){
  const at=third.unproject(vi,X,Y,third.gnd(b.x,b.y)+(b.z||0))
  if(at)return Math.atan2(at[0]-b.x,at[1]-b.y)
 }
 // THE CLASSIC 2D VIEW, which really is painted by map(), so its own inverse is the right one.
 // The stunt cinematic widens the orthographic frustum, and third.js drive() cannot write that back into
 // cam.s (it is smoothed from its own last value, so it would compound every frame). It records the
 // factor in cam.cine instead. Without this the mouse aimed through a frame up to 18% narrower than the
 // one on screen for the second or so a shot was running - you would be aiming at a picture nobody drew.
 const S=cam.s*(cam.cine||1)
 // MEASURED FROM THE BODY, NOT FROM THE CAMERA'S ORIGIN, and that is the whole difference between a
 // sight that works in the air and one that does not.
 //
 // A screen point is a LINE through the world, not a place in it, so an inverse has to choose a
 // height to solve at. This used to solve at z = 0 - the ground - which is right for a body standing
 // on it and wrong for anything flying, because `map()` draws a thing at height z a further
 // `z * lift * s` pixels UP the screen. Aiming a helicopter at 16 m at another aircraft beside it
 // came out 0.54 rad off: the pointer was on the target, and the ground directly under the pointer
 // was thirty metres past it.
 //
 // So the pointer is brought back DOWN to the ground plane first, by exactly the amount `map()` took
 // it up: scene.js draws a point at height z at `oy + (dep*k - z*lift)*s`, so adding `z*lift*s` to
 // the screen Y gives the z = 0 point that lands on the same pixel, and the existing inverse then
 // solves in the body's own horizontal plane. `lift` is not stored on the camera state - it is a
 // Model's `sqrt(1 - k*k)` (city/models.js) and k is - so it is taken from k rather than copied as
 // a number that could drift away from the one the picture is drawn with.
 //
 // That makes the aim exact for anything at your own altitude - another helicopter beside you - and,
 // flying low, near enough for the street. On the ground z is 0 and this is the old sum exactly.
 const lift=Math.sqrt(Math.max(0,1-cam.k*cam.k)),Z=(b.z||0)*lift*S
 const a=(X-cam.ox)/S,bb=(Y+Z-cam.oy)/(cam.k*S),U0=Math.cos(.575),V0=Math.sin(.575)
 const u=U0*a+V0*bb,w=V0*a-U0*bb
 return Math.atan2(cam.x+u-b.x,cam.y+w-b.y)
}
// one player's controls: keys (theirs: WASD and E/Q/Space, or arrows and Enter / slash / right shift), their gamepad,
// the touch buttons and the mouse (player 1)
// an empty layout, for a player who has no keys of their own (three and four, who use pads)
const NOKEYS={l:[],r:[],u:[],d:[],hand:[],act:[],fire:[],sprint:[]}
// Player one used to fire on Q as well as J. Q takes a screenshot now (takeShot), so shooting keeps
// J and the mouse.
const KEYMAP=[{l:['KeyA'],r:['KeyD'],u:['KeyW'],d:['KeyS'],hand:['Space'],act:['KeyE'],fire:['KeyJ'],sprint:['ShiftLeft']},
 {l:['ArrowLeft'],r:['ArrowRight'],u:['ArrowUp'],d:['ArrowDown'],hand:['ShiftRight'],act:['Enter'],fire:['Slash','ControlRight'],sprint:['Period']}]
// i: whose keys and gamepad (this computer's 1st or 2nd); pi: which player they steer (online, the joiner is player 2)
function control(i,split,pi=i){
 const pad=pads[i],prev=previous[i]||[],btn=k=>pad?.buttons[k]?.value||0,press=k=>btn(k)>.5&&!prev[k]
 if(pad){
  if(menu.open||crew.open||mapDlg.open)padMenu(i,pad,press,btn)
  else if(press(9))pause()
  else if(press(2))view()
  else if(press(8)||press(17))openMap(pi,pad)
  previous[i]=pad.buttons.map(b=>b.pressed)
 }
 if(menu.open||crew.open||mapDlg.open)return null
 const K=KEYMAP[i]||NOKEYS,solo=!split
 const on=k=>keys.has(k)||[...touches.values()].includes(k),any=list=>list.some(on)
 const L=any(K.l)||solo&&any(KEYMAP[1].l),R=any(K.r)||solo&&any(KEYMAP[1].r),Up=any(K.u)||solo&&any(KEYMAP[1].u),Dn=any(K.d)||solo&&any(KEYMAP[1].d)
 const dz=v=>Math.sign(v)*clamp((Math.abs(v)-prefs.dead)/(1-prefs.dead),0,1)
 let sx=dz(pad?.axes[0]||0),sy=dz(pad?.axes[1]||0),ax=dz(pad?.axes[2]||0),ay=dz(pad?.axes[3]||0)
 const q=g.players[pi],walking=!!q?.walker,LK=looks[pi]
 let steer=Number(R)-Number(L)+sx+btn(15)-btn(14)
 let brake=Dn?1:btn(6),throttle=Up?1:btn(7),hand=any(K.hand)||solo&&on('ShiftRight')||btn(0)>.5
 // The phone: a thumb on one half of the screen steers that way, both halves together brake and then reverse,
 // and nothing is asked of you for the throttle - autoGas below holds it down. Only player one, since a second
 // player on the same phone has nowhere to put their thumbs.
 let autoGas=false,autoBrake=false
 if(isTouch&&i===0&&!g.players[pi]?.walker){
  // both thumbs down means stop, and it has to cut the throttle as well as brake - the assist option below
  // holds the gas at full on its own, so braking against it would only have fought it
  if(TC.l&&TC.r){brake=1;autoBrake=true}
  else{steer+=Number(TC.r)-Number(TC.l);autoGas=true}
 }
 // (get in and out: E (Enter for player 2), or the top face button - triangle, Y, or X on a Nintendo controller)
 // A tap on the right half is an interact when there is something to interact with (see canAct
 // above), and a shot otherwise. TC.tap is a one-frame pulse the pad sets; it is cleared here rather
 // than on a timer so a single tap can never be read twice.
 const padTap=i===0&&TC.tap&&canAct
 if(i===0&&TC.tap&&canAct)TC.tap=false
 const tap=list=>list.some(k=>taps.has(k)),act=any(K.act)||tap(K.act)||solo&&(on('Enter')||taps.has('Enter'))&&running||btn(3)>.5||padTap
 if(pad&&(pad.buttons.some(b=>b.pressed)||pad.axes.some(v=>Math.abs(v)>.45)))lastUsed[pi]='pad'
 // (a held click is the turbo once you are in a car, so it does not also shoot there)
 //
 // BUT AN AIRCRAFT HAS NO TURBO, AND ITS GUNS HAD NOTHING TO FIRE THEM. Robert: "i tried shooting
 // while flying the plane and it doesnt work". The click was gated on `walking`, so in the air it
 // did nothing at all - the only way to fire was the J key, which nothing on screen mentions while
 // a gunsight is being drawn in front of you. The sight was promising a shot the controls could not
 // take. flyingGun() is the same test city/air.js fires under and the same one main.js draws the
 // reticle from, so the click, the sight and the guns now agree by construction rather than by three
 // places being kept in step by hand.
 const airborne=i===0&&!walking&&q?.car&&flyingGun(q.car)
 let fire=any(K.fire)||solo&&any(KEYMAP[1].fire)||(i===0&&mouse.fire&&(walking||airborne))
 // THE CROSSHAIR FOLLOWS THE MOUSE. Robert: "i also tried using a helicopter and the crosshair never
 // moves to where i click. the crosshair should follow the mouse and fire in the direction when they
 // click."
 //
 // It never moved because there was nothing to move: the sight was pinned to the middle of the view
 // because that is exactly where the guns pointed - straight down the nose (city/air.js guns, which
 // searched a cone around `a.a`). So the sight was honest and useless at the same time. You had to
 // fly the whole aircraft to aim it, which in a helicopter - that can hover, and spends its life
 // pointing somewhere other than where it is going - means you could not aim at all.
 //
 // Now the heading goes with the shot instead of the airframe: `aim` is the bearing from the aircraft
 // to the patch of ground under the mouse, and air.js lays its cone along that. The aircraft does not
 // turn - the guns do. Nothing is locked on and nothing is steered: it is still "the search for what
 // the barrel is already pointing at", with the barrel pointing where you are looking.
 //
 // NOT IN THE COCKPIT. From inside, city/cockpit.js draws its own gunsight in the glass with the wing
 // marks beside it, and that sight is the nose by construction - a mouse-aimed shot would make the
 // glass lie. Nose aim there, mouse aim from behind.
 //
 // No mouse (a pad, a phone): `aim` stays null and air.js falls back to `a.a`, so the nose aim and
 // the centred sight are exactly what they always were.
 const airAim=airborne&&mouseAim()?aimAt(0,q.car):null
 if(walking){
  // on foot, behind your shoulder: the mouse (or the right stick) turns your head and aims; WASD (the left stick)
  // moves you the way you face, strafing sideways; the second player on the keyboard turns with left and right
  // the keys and the d-pad, which are on or off, kept apart from the stick, which is not: only the
  // first of the two gets ramped into a virtual stick (walker.js moveAxes)
  let dF=(Up?1:0)-(Dn?1:0)+btn(12)-btn(13),dR=btn(15)-btn(14),aF=-sy,aR=sx
  // null while this is not a phone, so the keyboard and the pad are untouched by any of it
  let touchRun=null
  if(i===0)dR+=Number(R)-Number(L);else LK.yaw-=(Number(R)-Number(L))*2.6*dtNow
  LK.yaw-=ax*3*dtNow;LK.pitch=clamp(LK.pitch-ay*1.8*dtNow,PMIN,PMAX)
  // ON A PHONE YOU RUN, AND EACH HALF OF THE SCREEN TURNS YOU. Robert: "the character instead runs
  // by default and pressing on the left side of the screen makes him turn anti clockwise and
  // pressing on the right side of the screen turns their direction clockwise but they continue
  // moving forward automatically". And: you cannot shoot on a phone at all.
  //
  // IT IS THE SAME CONTROL AS THE CAR, which is the point of it. Driving, the two halves steer and
  // nothing is asked of you for the throttle; on foot the two halves turn you and nothing is asked
  // of you for the running. One thing to learn, and your thumbs never move between getting out of a
  // car and walking away from it - where before they had to leave the halves, find two pads, and
  // learn that one of them shot.
  //
  // What this replaces: a twin stick, where the left pad walked and a tap on the right pad fired.
  // Before that the right stick fired while it was PUSHED, so pointing at something was shooting it.
  // Both are gone - there is no firing from a phone now, so there is nothing to fire by accident.
  if(isTouch&&i===0){
   // both thumbs down is stand still, the same sentence the car's halves make ("hold both to stop")
   if(TC.l&&TC.r)touchRun=0
   else{touchRun=1;LK.yaw-=(Number(TC.r)-Number(TC.l))*TURN*dtNow}
   // and the pitch is left where it is: with no stick there is nothing to aim, and nothing to aim at
  }
  // A KEY IS ON OR OFF; A STICK IS NOT. Forward was 1 or 0 and sideways was 1 or 0, so the pair could
  // only ever name the eight corners of a square, which is exactly what running on foot looked like.
  // The keys now travel toward what is held instead of snapping to it, so W and then A sweeps the
  // vector through every angle between ahead and the diagonal (walker.js moveAxes). `raw` is what
  // still asks whether a key is DOWN rather than how far: launching the game, and holding a sprint.
  const raw=touchRun!=null?touchRun:Math.min(1,Math.hypot(dF+aF,dR+aR))
  const mv=moveAxes(LK.mv||(LK.mv={f:0,r:0}),{f:dF,r:dR},{f:aF,r:aR},Math.min(dtNow,.1))
  let f=mv.f,r=mv.r
  // THE WALK TO THE CAR. Robert: "clicking the big 'get in' icon will auto walk you to it and show
  // an animation of you getting inside that seamlessly transitions into you driving off".
  //
  // It is laid over the movement rather than beside it: whatever the player's own controls asked
  // for this frame is replaced while the walk is running, so there is no second mover to keep in
  // step with the first, and touching a control is what CANCELS it - a walk you cannot interrupt
  // is a cutscene, and this one has traffic in it.
  //
  // It steers toward the car's CURRENT place every frame rather than a point remembered when the
  // button was pressed. Most of the cars worth taking are driving, and a walk to where one used to
  // be is a walk to the middle of the road.
  const walk=i===0?autoWalk:null
  if(walk&&walk.car&&q.walker){
   // THE CANCEL IS ABOUT INPUT, NOT MOTION. This asked "is the player moving?" - and on a phone the
   // player is ALWAYS moving, because the running is automatic now, so the walk was called off on
   // the frame after it started, every time. What has to call it off is the player ASKING for
   // something: a thumb on a steering half, or a key or stick on anything else.
   const asked=touchRun!=null?(TC.l||TC.r):raw>.12
   if(asked)autoWalk=null
   else if(!g.cars.includes(walk.car)&&!walk.car.source)autoWalk=null   // it drove off or was wrecked
   else if(g.t-walk.at>14)autoWalk=null                                  // and it cannot run forever
   else{
    const tx=walk.car.x,ty=walk.car.y,dx=tx-q.walker.x,dy=ty-q.walker.y
    LK.yaw=-Math.atan2(dx,dy)                    // hold the heading the keys would have given
    f=1;r=0;if(LK.mv){LK.mv.f=1;LK.mv.r=0}
    walk.far=Math.hypot(dx,dy)
    // ARRIVED: hand it to the game's own act(), so boarding is the one code path it has always
    // been - the carjack award, the heat, the rider's face, all of it - and not a second copy.
    if(carNear(g,q.walker)){
     // THE MOMENT AT THE DOOR. Robert asked for "an animation of you getting inside that seamlessly
     // transitions into you driving off". The seamless half is already true - the car is the one
     // you were walking at, the camera is already on it, and on a phone the throttle is automatic
     // so it pulls away the instant you are in. What was missing was a BEAT: without one the
     // walker simply stops existing and a car starts moving, which reads as a glitch rather than
     // as getting in.
     //
     // A puff of dust at the door and a small camera settle, borrowed from the two effects the game
     // already has. Deliberately not a scripted cutscene: it costs nothing, cannot desync from the
     // simulation, and is over before the car has left the kerb.
     const door=carNear(g,q.walker)
     g.spray(q.walker.x,q.walker.y,'#efe4c8',9,.17,true)
     g.shake=Math.max(g.shake||0,.09)
     autoWalk=null;q.getIn=g.t;g.act(q)
    }
   }
  }
  // THE PHONE RUNS YOU FORWARD, down the way you are already facing - not down a stick direction,
  // because there is no stick. It goes in AFTER moveAxes so the ramp that smooths a key press has
  // nothing to do here: holding a side of the screen is not a direction being pushed, it is a
  // heading being turned, and the running underneath it is flat out and constant.
  if(touchRun!=null){f=touchRun;r=0;if(LK.mv){LK.mv.f=f;LK.mv.r=0}}
  // In a flat view there is no mouse-look to turn your head with, so the keys themselves point you:
  // push a direction and you face it. NOT ON A PHONE: there the halves ARE the heading, and letting
  // this line run would snap the yaw back to "straight ahead" every frame and the turn would do
  // nothing at all - the control would look bound and be dead.
  if(touchRun==null&&!lookCam()&&(f||r))LK.yaw=-walkHeading(f,r)
  const a=-LK.yaw,n=Math.hypot(f,r)||1,k=Math.min(1,Math.hypot(f,r))
  fire=fire||btn(7)>.4
  // sprint: click the left stick - it stays on while you run, until you stop or you're out of breath (walker.js
  // SPRINT); on the keyboard, hold left Shift (player 2: the full stop)
  if(press(10))sprintOn[pi]=!sprintOn[pi]
  if(raw<.12||q.walker.tired)sprintOn[pi]=false
  if(i===0){
   if(q.walker.tired)runKey=false
   hand=hand||tap(K.hand)||performance.now()<jumpUntil
  }
  const sprint=sprintOn[pi]||any(K.sprint)||(i===0&&runKey&&keys.has('KeyW'))||(i===0&&TC.push)
  if(!running&&(raw>.12||hand)){init();launch()}
  // IN A FLAT VIEW THE ROTATION WAS APPLIED TWICE. Robert: "if i just hold down the D or A button
  // and nothing else, i somehow end up moving down rather than right/left" - and POVS[0], the view
  // he was in, is the one called 'Chase'.
  //
  // With no mouse-look the keys POINT you, so LK.yaw is set from (f, r) by flatview.js walkHeading -
  // and then this line rotates (f, r) by that same angle a second time. Straight ahead survives the
  // double rotation by luck: f=1, r=0 gives (-V, U), which is screen-up and right. Sideways does
  // not. f=0, r=1 gives (V, -U), and through the view's own projection (flatview.js toScreen) that
  // is screen x = U*V - V*U = 0 and screen y = V*V + U*U = 1 - STRAIGHT DOWN THE SCREEN. Measured
  // in the running game before this: D and A both 0.00 right / +1.00 down, W and S both straight up.
  // The two axes had collapsed into one.
  //
  // screenDir is that rotation applied ONCE, and it is what the 2D view has always used for a stick
  // (walker.js passes the phone's left thumbstick through it). The behind-the-shoulder views are
  // left alone: they aim with the mouse, and measured there D is already 1.00 screen-right.
  // IN A FLAT VIEW YOU GO WHERE YOU ARE FACING. Robert: "the charter is supposed to run in the
  // direction they are facing, right now they always go the same direction."
  //
  // This was `walkWorld(f, r)`, which maps a SCREEN direction into the world and never looks at the
  // heading at all. With keys that is right, because the keys are a screen direction. On a phone
  // there are no keys: `touchRun` pins f to 1 and r to 0 every frame and the halves turn `LK.yaw`
  // instead - so walkWorld was handed (1, 0) for ever and returned the same world vector for ever.
  // Turning swung the character round on the spot and changed nothing about where he went.
  //
  // The AUTO-WALK to a car had the identical fault and nobody had noticed: it sets the yaw at the car
  // and f=1, r=0 expecting the movement to follow the heading, so it too walked off in the one fixed
  // direction. On a phone that is the "get in" button taking you somewhere else entirely.
  //
  // THE TWO ARE THE SAME EXPRESSION, which is why this is a deletion rather than a special case.
  // Writing a = walkHeading(f,r) = atan2(r,f) - ISO and h = hypot(f,r):
  //     sin a = sin(atan2(r,f))cos ISO - cos(atan2(r,f))sin ISO = (U*r - V*f)/h
  //     cos a = cos(atan2(r,f))cos ISO + sin(atan2(r,f))sin ISO = (U*f + V*r)/h
  // and walkWorld(f,r) = (U*r - V*f, V*r + U*f), so walkWorld/h IS (sin a, cos a) exactly, given
  // that U,V is a unit basis (models.js: cos .575, sin .575). For keys this changes nothing at all -
  // provably, not approximately. For everything that drives the HEADING rather than the keys, it is
  // the difference between working and not.
  //
  // (What it must NOT become again is `sin(a)*f + cos(a)*r` with `a` derived from f and r: that is
  // the double rotation the comment above describes, where D and A both went straight down the
  // screen. The heading is used ON ITS OWN here, with (f,r) contributing only the speed `k`.)
  const flat=!lookCam()?{x:Math.sin(a),y:Math.cos(a)}:null
  return {turn:0,gas:0,brake:0,hand,act,fire,sprint,aim:a,lift:LK.pitch,face:true,
   mx:flat?flat.x*k:(Math.sin(a)*f+Math.cos(a)*r)/n*k,
   my:flat?flat.y*k:(Math.cos(a)*f-Math.sin(a)*r)/n*k}
 }
 if(i===0){runKey=false;lastForward=-Infinity;jumpUntil=0}
 sprintOn[pi]=false
 // the camera's zoom: the right stick - up closer, down further out (as on the map), about 2.5x a second at full
 // tilt; click it (R3) to put it back
 if(pad){
  if(ay)zoomCam(pi,Math.exp(-ay*.9*Math.min(dtNow,.1)))
  else if(zoomed[pi]){zoomed[pi]=false;save()}
  if(press(11)&&prefs.zoom[pi]!==TUNE.startZoom){prefs.zoom[pi]=TUNE.startZoom;save();notice('Camera zoom reset')}
 }
 // (in a vehicle, R1 / RB fires too: the guns of a plane or a helicopter - city/air.js)
 fire=fire||btn(5)>.5
 if(!running&&(Math.abs(steer)>.13||throttle>.12||brake>.12||hand)){init();launch()}
 // `gas` is the arcade assist, which holds the throttle wide open. It is for a PHONE, where there is no
 // pedal to hold and both thumbs are busy steering. On a keyboard or a pad you have a throttle of your
 // own, and a car that drives off by itself is a car you spend the whole game fighting - so the assist
 // only applies on touch. `autoGas` just above was already touch-only; this was the half that was not.
 const holding=autoGas||(gas&&isTouch)
 // TURBO: forward held hard while you are driving, which is how Robert asked for it - and B / Circle
 // as well, because on a pad the trigger is already pinned for ordinary driving and a boost you
 // cannot choose is not a boost. The bar itself decides whether anything happens; this only asks.
 // TURBO: held click, or B / Circle / A on the pad. NOT the throttle - Robert asked for it off the
 // forward button, and he was right: a boost you cannot help triggering is not a boost.
 //
 // Click is the shoot button on foot, so it only means turbo when you are DRIVING; Q still shoots from
 // a car, and so does RB. One button cannot do both at once and driving is what a turbo is for.
 // THE TURBO SWITCH (tune.js). Gated here, on the command, rather than in the physics: a car that
 // is already boosting when the switch goes off coasts down through its own drain instead of
 // stopping dead in the middle of the street.
 const boost=SWITCH.boost&&((i===0&&mouse.fire&&!walking)||btn(1)>.5||(i===0&&TC.push&&!walking))
 return {turn:clamp(steer*prefs.sensitivity,-1,1),gas:autoBrake?0:holding?1:throttle,brake,hand,act,fire,boost,aim:airAim}
}
// HOW FAST A THUMB TURNS YOU ON FOOT, radians a second. The look stick turned at 3 (TC.ax*3) but that
// was a stick you could push a little; a half of the screen is on or off, so this is the rate for a
// thumb held down. 2.6 is what a second player's left and right keys already turn at two lines above
// the touch block, so a phone and a keyboard sweep a corner at the same speed.
const TURN=2.6
// ---------------------------------------------------------------- the screens with a controller (like the arcade's games)
// Buttons by the letter on them: A says yes and B goes back - on a Nintendo controller A is the right-hand button,
// on the others the bottom one. The d-pad or the stick moves; Start starts (or resumes).
const nintendo=id=>/057e|nintendo|pro controller|joy-?con/i.test(id||'')
const stickRep=[{t:0,dir:''},{t:0,dir:''}],crewRow=[1,1];let padUsed=false
// the button to show a player for getting in and out: their gamepad's top button if that's what they last used
const lastUsed=['key','key','pad','pad'],sprintOn=[false,false,false,false],zoomed=[false,false,false,false]
// HOW FAR THE CAMERA HAS PULLED BACK FOR SPEED, one per player, eased.
//
// Robert: "as you approach top speed, your camera zooms out up to 20% then zooms back in as you
// slow down. Fully stopped means default zoom."
//
// Three things worth saying about it:
//  - It is measured against THE CAR'S OWN top speed (physics.js autos[].speed), so a slow car pulls
//    the camera as far at its flat out as a fast one does at its. An absolute speed would mean the
//    starter car never triggered it and the fastest one sat pinned at the limit.
//  - It EASES. Driven straight off the speed it shivers every time you clip a kerb, and a camera
//    that twitches is worse than one that does not move. About a third of a second either way.
//  - It is a multiplier on the zoom the player chose, not a replacement for it, so the reset button
//    and the starting-zoom knob keep meaning what they mean.
const speedPull=[0,0,0,0]
function speedZoomOf(q,i,dt){
 const want=(()=>{
  const k=TUNE.speedZoom||0
  if(!k||!q||!q.car||q.out)return 0
  const top=q.car.p?.speed||50
  return k*Math.min(1,Math.max(0,(Math.abs(q.car.v||0))/top))
 })()
 const e=Math.min(1,(dt||.016)*3.2)
 speedPull[i]=(speedPull[i]||0)+(want-(speedPull[i]||0))*e
 return 1-speedPull[i]
}
function zoomCam(pi,f){const z=Math.min(ZOOM[1],Math.max(ZOOM[0],prefs.zoom[pi]*f));if(z!==prefs.zoom[pi]){prefs.zoom[pi]=z;zoomed[pi]=true;dirty=true}}
const padKind=id=>/054c|dualshock|dualsense|playstation|wireless controller \(standard/i.test(id||'')&&!/xbox|xinput/i.test(id||'')?'ps':nintendo(id)?'nin':'xbox'
// WHAT CAN I DO RIGHT HERE. The floating prompt used to know about one thing: a car. But E on foot
// also takes you out of a building, up or down a tower, and in through a door - all of them silent,
// so you had to already know they existed. This answers for all four, in the same order game.js
// act() tries them, so the prompt always names the thing the button will actually do.
//
// Returns {x,y,z,what} or null. The caller projects x,y,z to the screen.
// IS THERE ANYTHING TO INTERACT WITH RIGHT NOW. Robert: "tapping anywhere on the right side of the
// phone also counts as the interact button so i can go up to a car and tap on the right side of my
// screen and it will get in". A tap on the right half has to mean two things, and the only rule a
// player could ever predict is PROXIMITY: next to a car the tap gets in, anywhere else it shoots.
//
// It is answered HERE, in the function that already decides whether to float a prompt over the
// thing, rather than in the on-foot hint block where I first put it - that block runs only when no
// prompt has been set yet, so the one case that matters most (standing beside a car, which sets its
// prompt earlier) never reached it and the tap kept firing. The rule the player sees is now exactly
// the rule the code runs: IF IT IS OFFERING, THE TAP TAKES IT. The tap does what the words on the
// screen say and nothing else, and it cannot drift out of step with them because it is the same
// answer.
function actionHere(g,q){
 if(!q||q.down||q.out)return null
 const w=q.walker;if(!w)return null
 const a=carNear(g,w)
 if(a)return {x:a.x,y:a.y,z:(a.z||0)+(a.p.cls==='heli'?3.6:a.p.cls==='plane'?2.6:2.3),
  what:a.who==='police'?'steal the police car':a.p.cls==='car'?'enter':a.p.cls==='bike'?'ride':a.p.cls==='boat'?'board':'fly'}
 const out=_exitNear(g,w)
 if(out)return {x:out.exit.x,y:out.exit.y,z:(w.z||0)+2.1,what:'go outside'}
 const t=_towerNear(g,w)
 if(t)return {x:t[1][t[0]].x,y:t[1][t[0]].y,z:(w.z||0)+2.1,
  what:t[0]==='lift'?'take the lift':t[0]==='up'?'go up':'go down'}
 const d=_doorNear(g,w)
 if(d)return {x:d.x,y:d.y,z:(d.z||0)+2.2,what:'go inside'}
 return null
}
function actKey(pi){
 const local=net.role==='guest'?0:pi,pad=pads[local]
 if(pad&&lastUsed[pi]==='pad')return {ps:'△',nin:'X',xbox:'Y'}[padKind(pad.id)]
 return local===0?'E':'Enter'
}
// THE WHOLE LEAD-IN, NOT THE KEY, BECAUSE ON A PHONE THERE IS NO KEY. Robert: "rename labels for the
// mobile version, like 'press E to steal car' should be 'Tap to steal car'". Every prompt in this
// file was built as 'Press '+actKey(...), which on a touch screen names a key nobody has - and
// telling someone to press E on a phone is worse than saying nothing, because they go looking for it.
// Returning the lead-in rather than the key is what makes the touch case possible at all: "Tap" is
// not "Press"+something, so no amount of changing actKey() could have produced it.
// THE WALK TO A CAR, if one is running. One at a time and player one only: it is the phone's
// control, and a second player on the same screen has their own thumbs.
let autoWalk=null
const touching=()=>document.body.classList.contains('touch')
function actLead(pi){return touching()?'Tap':'Press '+actKey(pi)}
function fireLead(pi){return touching()?'Tap the right side':fireKey(pi)}
// ...and the one for shooting from a plane or a helicopter
// the camera-angle button: X / Square / Y depending on the pad, C on the keyboard
function viewKey(pi){
 const local=net.role==='guest'?0:pi,pad=pads[local]
 if(pad&&lastUsed[pi]==='pad')return {ps:'\u25a1',nin:'Y',xbox:'X'}[padKind(pad.id)]
 return 'C'
}
// the turbo: hold forward, or the pad's second face button
function boostKey(pi){
 const local=net.role==='guest'?0:pi,pad=pads[local]
 if(pad&&lastUsed[pi]==='pad')return {ps:'\u25cb',nin:'A',xbox:'B'}[padKind(pad.id)]
 return local===0?'click':'Up'
}
function fireKey(pi){
 const local=net.role==='guest'?0:pi,pad=pads[local]
 if(pad&&lastUsed[pi]==='pad')return {ps:'R1',nin:'R',xbox:'RB'}[padKind(pad.id)]
 return local===0?'Q (or click)':'/'
}
// ...and the one for sprinting
function sprintKey(pi){
 const local=net.role==='guest'?0:pi,pad=pads[local]
 if(pad&&lastUsed[pi]==='pad')return {ps:'L3',nin:'the left stick',xbox:'LS'}[padKind(pad.id)]
 return local===0?'left Shift':'.'
}
function padMenu(i,pad,press,btn){
 const nin=nintendo(pad.id),e={ok:press(nin?1:0),back:press(nin?0:1),start:press(9),x:press(nin?3:2),y:press(nin?2:3),dx:(press(15)?1:0)-(press(14)?1:0),dy:(press(13)?1:0)-(press(12)?1:0)}
 const ax=pad.axes[0]||0,ay=pad.axes[1]||0,sx=Math.abs(ax)>.6?Math.sign(ax):0,sy=Math.abs(ay)>.6?Math.sign(ay):0,st=stickRep[i]||(stickRep[i]={t:0,dir:''})
 if((sx||sy)&&!mapDlg.open){const d=sx+','+sy;if(st.dir!==d||st.t<=0){if(!e.dx)e.dx=sx;if(!e.dy)e.dy=sy;st.t=st.dir===d?.13:.42;st.dir=d}else st.t-=dtNow}else{st.t=0;st.dir=''}
 if(e.ok||e.back||e.start||e.dx||e.dy||e.x||e.y){padUsed=true;body.classList.add('padnav')}
 if(crew.open)return crewPad(i,e)
 if(mapDlg.open)return mapPad(i,pad,e,press,btn)
 if(menu.open)return menuPad(e)
}
// the crew screen: each controller has its own seat (split screen: its player's; online: yours); rows are who
// plays, the fighter, the car and Play. A second controller pressing A on a solo screen makes it two players.
function crewPad(i,e){
 if(!prefs.online&&prefs.players===1&&i===1){if(e.ok||e.start){prefs.players=2;prefs.p2cpu=false;save();crewPaint();notice('Player 2 joined')}return}
 // (two players on this computer: X / Square switches player 2 between a person and the computer)
 if(!prefs.online&&prefs.players===2&&e.x){prefs.p2cpu=!prefs.p2cpu;save();crewPaint();notice('Player 2: '+(prefs.p2cpu?'computer':'a person'));return}
 if(prefs.p2cpu&&i===1)return
 const seat=prefs.online?(net.role==='guest'?1:0):i;if(seat>1)return
 const top=seat===0?0:1
 if(e.dy)crewRow[i]=Math.max(top,Math.min(3,crewRow[i]+e.dy))
 if(e.dx){
  const row=crewRow[i]
  if(row===0){const m=$('who').children.length,n=prefs.online?m-1:prefs.players-1,k=(n+e.dx+m)%m;$('who').children[k].click()}
  else if(row===1&&!(prefs.online&&seat!==(net.role==='guest'?1:0))){prefs.chars[seat]=(prefs.chars[seat]+e.dx+CHARS.length)%CHARS.length;save();crewPaint();net.pick()}
  else if(row===2){const choices=garage.filter(owns),k=garage.indexOf(choices[(choices.indexOf(prefs.models[seat])+e.dx+choices.length)%choices.length]);seats[seat].el.querySelector('.rides').children[k].click()}
 }
 if(e.ok){if(crewRow[i]===3)crewGo();else crewRow[i]=Math.min(3,crewRow[i]+1)}
 if(e.start)crewGo()
 if(e.back){if(crewRow[i]>top)crewRow[i]--;else if(picked&&!prefs.online){crew.close();volume()}}
 padMarks()
}
function padMarks(){
 for(const el of document.querySelectorAll('.pf0,.pf1'))el.classList.remove('pf0','pf1')
 if(!padUsed||!crew.open)return
 const n=prefs.online?1:prefs.players
 for(let i=0;i<n;i++){
  const seat=prefs.online?(net.role==='guest'?1:0):i,s=seats[seat];if(!s||s.el.hidden)continue
  const el=[$('who'),s.roster,s.el.querySelector('.rides'),$('crewGo')][crewRow[i]];el?.classList.add('pf'+i)
 }
}
// the pause and end screens: move about them, A presses, B (or Start) goes back to the game
function menuPad(e){
 const list=Array.from(menu.querySelectorAll('button,select,input,summary')).filter(el=>el.offsetParent&&!el.disabled)
 let k=list.indexOf(document.activeElement)
 const el=list[k]
 if(e.dx&&el&&el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+e.dx+el.options.length)%el.options.length;el.dispatchEvent(new Event('change'))}
 else if(e.dx&&el&&el.type==='range'){el.value=+el.value+e.dx*(+el.step||.05);el.dispatchEvent(new Event('change'))}
 else if(e.dy||e.dx){k=k<0?0:(k+(e.dy||e.dx)+list.length)%list.length;list[k].focus()}
 if(e.ok)(document.activeElement&&list.includes(document.activeElement)?document.activeElement:$('resume')).click()
 if(e.start)g.end&&!changed()?newWorld():play()
 if(e.back)dismiss()
}
// the map: the left stick looks about, the right stick (or the shoulder buttons) zooms, A drops a pin in the middle
// (or takes it away; one at a time - a new one moves it), Y pins your friend instead, X clears it, B, Back or the
// touchpad (PlayStation) closes it
function mapPad(i,pad,e,press,btn){
 const ax=pad.axes[0]||0,ay=pad.axes[1]||0,dz=v=>Math.abs(v)>.18?v:0,vx=dz(ax)+btn(15)-btn(14),vy=dz(ay)+btn(13)-btn(12)
 if(vx||vy){const k=900*dtNow*maps.ratio(),[u,v]=maps.toWorldDelta(vx*k,vy*k);maps.cx+=u;maps.cy+=v;maps.dirty=true}
 if(press(5)||btn(7)>.6&&!(previous[i]||[])[7])maps.zoom(1.3),maps.dirty=true
 if(press(4)||btn(6)>.6&&!(previous[i]||[])[6])maps.zoom(1/1.3),maps.dirty=true
 // (right stick: up zooms in, down zooms out, faster the further it's pushed - about 3x a second at full tilt)
 const rz=dz(pad.axes[3]||0);if(rz)maps.zoom(Math.exp(-rz*1.1*Math.min(dtNow,.1)))
 maps.cursor=true
 // HOP STRAIGHT TO THE NEXT THING WORTH GOING TO. Robert asked for the map to show planes, exotics,
 // the cops and your partner, to be able to pick one as a destination, and for all of it to work on
 // a controller - he plays on a PlayStation pad. Panning a stick across a city to land a crosshair
 // on a dot is not that, so R3 (press the right stick) jumps the map to the next marker and ✕ takes
 // it. Press R3 again to keep going round them. The markers are ordered by how far they are from
 // you, so the first press goes to the nearest, which is almost always the one you meant.
 //
 // R3 because every other control on this screen is already spoken for - both sticks, both bumpers,
 // both triggers, the d-pad and three face buttons - and a stick click is the one input a player
 // will not hit by accident while panning.
 if(press(11)&&maps.marks&&maps.marks.length){
  const me=focus(g.players[mapFor])
  const list=maps.marks.slice().sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))
  maps.hop=((maps.hop??-1)+1)%list.length
  const m=list[maps.hop]
  maps.cx=m.x;maps.cy=m.y;maps.dirty=true
 }
 if(e.ok){const W=maps.el.width,H=maps.el.height;maps.on.tap(...maps.toWorld(W/2,H/2),W/2,H/2)}
 if(e.y)$('mapFriend').hidden||$('mapFriend').click()
 if(e.x){navs[mapFor].clear();maps.dirty=true}
 if(e.back||e.start||press(8)||press(17))closeMap()
}
addEventListener('gamepadconnected',e=>{const n=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected).length;notice('Controller '+n+' connected'+(n<3?' · Player '+n:''))})
// two on one screen, split - unless player 2 is the computer (city/buddy.js): then it's all player 1's screen
const cpuP2=()=>!!prefs.p2cpu&&!prefs.online&&!net.role&&g.players.length===2
const splitScreen=()=>g.players.length>1&&!net.role&&!cpuP2()
function controls(){
 try{pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected)}catch{pads=[]}
 const split=splitScreen();g.cpu=cpuP2()
 if(net.role==='guest'){const c=control(0,false,1);taps.clear();return [null,c]}
 const out=[control(0,split)]
 if(g.players.length>1)out.push(g.cpu?buddy(g,g.players[1],dtNow):split?control(1,true):net.input())
 // PLAYERS THREE AND FOUR. There are only two keyboard layouts and no room for more on one keyboard,
 // so they play on gamepads - pad 3 and pad 4. control() already reads pads[i], so nothing else here
 // needs to change; a player with no pad plugged in simply sends nothing and stands still, which is
 // better than silently handing them somebody else's controls.
 for(let i=2;i<g.players.length;i++)out.push(split?control(i,true):null)
 taps.clear()
 return out.every(c=>c===null)?null:out.map(c=>c||{})
}
function stats(){
 const p=g.p,w=g.world,a=g.traffic
 function pct(arr){const sorted=arr.slice().sort((a,b)=>a-b);return [.5,.95].map(x=>(sorted[Math.floor(x*sorted.length)]||0).toFixed(1)).join(' / ')}
 put('debug',[
  'Seed '+g.seed+'   '+g.mode+'   '+g.model+'   '+g.t.toFixed(1)+' s'+(net.role?'   online: '+net.role:''),
  'p50 / p95 ms   '+pct(frames)+'   sim '+pct(times),
  'Draw '+pct(draws)+'  '+city.w+'x'+city.h+' (quality '+Math.round((city.quality??1)*100)+'%)   '+frames.length+' samples',
  'Surface '+(p.surface||g.world.surface(p.x,p.y))+'   pos '+[p.x,p.y,p.z].map(v=>v.toFixed(1)).join(', '),
  'Speed '+p.forward.toFixed(2)+'   slip '+(p.v>1?Math.atan2(p.vy*Math.sin(p.a)-p.vx*Math.cos(p.a),p.forward)*180/Math.PI:0).toFixed(1)+'°'+'   HP '+p.hp.toFixed(1)+(p.walker?' (on foot)':''),
  'Chunks '+w.chunks.size+'   generated '+w.generated+'   changes '+w.changes.size,
  'Cars '+g.cars.length+'   contacts '+g.contacts+'   FX '+g.fx.length+'   props '+g.loose.length,
  'Spawns '+a.approved+'   rejected '+a.failed,
  'Level '+g.level+'   heat '+g.heat.toFixed(1)+(g.freeze?' frozen':'')+'   cost '+g.used+'/'+budget[g.level],
  'Pressure '+g.pressure.toFixed(2)+'   next '+Math.max(0,g.spawn).toFixed(2)+'   relief '+Math.max(0,g.breath).toFixed(1),
  ...a.cops.slice(0,5).map(b=>b.id+' '+b.p.name+' '+b.role+' '+b.state),
  '1-6 heat  H freeze  B event  I repair  F2 hide',modified?'Practice run, records disabled':''
 ].join('\n'))
}
// a player's small HUD (split screen: one in each half): who, how fast, how healthy, what E does here
// One radar per view. The first is the one in the page; the rest are clones of it, so they inherit
// every bit of its styling and there is no second copy of it in the CSS to drift out of step.
function radarFor(i){
 if(!i)return $('radarWrap')
 let w=document.getElementById('radarWrap'+i)
 if(!w){
  const base=$('radarWrap');w=base.cloneNode(true);w.id='radarWrap'+i
  const cv=w.firstElementChild;cv.id='radar'+i
  // the clone carries a copy of every id inside it: rename them, or `region` resolves to whichever
  // copy the document happens to reach first and the real one stops updating
  for(const n of w.querySelectorAll('[id]'))if(n!==cv)n.id=n.id+i
  base.parentNode.appendChild(w)
 }
 return w
}
function phud(el,q,v){
 const b=focus(q),walking=!!q.walker,hp=walking?b.hp/b.maxHp*100:b.hp
 el.hidden=false
 // ON A PHONE IT IS PINNED, not parked over the player. This strip - the name, the damage bar, the
 // turbo or stamina gauge - is placed at the player's own position on screen, and the camera puts
 // you most of the way down a phone by design so you can see where you are going. That is how the
 // turbo bar came to be in the bottom fifth of Robert's screenshot. Pinned, it reads the same
 // wherever the car is, and the class is what lets the stylesheet beat the inline left/top below.
 el.classList.toggle('pinned',touching())
 el.style.left=(v.x0+v.w/2)/city.w*100+'%';el.style.top=(v.y0+v.h)/city.h*100+'%'
 const txt=(g.players.length>1?'P'+(q.idx+1)+' · ':'')+(q.out?q.out:q.down?'DOWN · '+Math.ceil(q.down.left)+' s':walking?CHARS[q.ch].name+' on foot':Math.round(b.v*(prefs.metric?3.6:2.23694))+(prefs.metric?' km/h':' mph'))
 const set=(sel,val,prop='textContent')=>{const n=el.querySelector(sel);if(n[prop]!==val)n[prop]=val}
 const fault=walking||q.out?'':damageLabel(b)
 set('b',fault?txt+' · '+fault:txt);el.querySelector('i').style.transform='scaleX('+clamp(hp/100,0,1).toFixed(3)+')'
 el.querySelector('i').style.background=hp>49?'#52eda2':hp>24?'#ffbe36':'#ff5442'
 // what E does here
 let tip=''
 // in a vehicle: the button to get out (at speed or in the air, you jump)
 if(!q.out&&!walking&&((g.t>1&&g.t<5&&!q.boarded)||b.hp<20||b.wet>.03))tip=actLead(q.idx)+(b.v>9.5||b.z>=.3?' to jump out':' to get out')
 // The turbo is new and nothing on screen says it is there, so the first time you are driving with a
 // full bar it tells you once. After that the bar itself is the only reminder you need.
 // (and nothing offers a turbo that is switched off - a prompt for a control that does nothing is
 // the worst of the three places this could have been missed)
 else if(SWITCH.boost&&!q.out&&!walking&&b.turbo>.98&&b.v>6&&g.t<40&&!shownBoost[q.idx]){
  tip=touching()?'Double-tap and hold the left side for TURBO':'Hold '+boostKey(q.idx)+' to use your TURBO'
  if(g.t>6)shownBoost[q.idx]=true
 }
 // flying: how to shoot (once there's something to shoot at); shot down: get out!
 const flies=!walking&&(b.p?.cls==='plane'||b.p?.cls==='heli')
 if(flies&&!q.out&&b.shot&&b.z>.3)tip='Engine gone! '+actLead(q.idx)+' to jump out'
 else if(flies&&!q.out&&b.z>2&&b.p.cls==='heli')tip=fireLead(q.idx)+' fires missiles · '+actLead(q.idx)+' jumps out'
 else if(flies&&!q.out&&b.z>2&&g.cars.some(a=>a.who==='air'&&a.hp>0))tip=fireLead(q.idx)+' shoots · '+actLead(q.idx)+' jumps out'
 // downed, or picking a friend up
 if(q.down)tip='Down! '+(q.down.rev>.05?'Getting back up… '+Math.round(q.down.rev/2.5*100)+'%':'A friend can revive you · '+Math.ceil(q.down.left)+' s')
 const low=g.players.find(o=>o.down&&o!==q)
 if(!q.down&&low&&!q.out){const lb=low.walker,d=lb?Math.hypot(lb.x-b.x,lb.y-b.y):0;tip=low.down.helper===q.idx?'Reviving P'+(low.idx+1)+'… '+Math.round(low.down.rev/2.5*100)+'%':'P'+(low.idx+1)+' is down '+dist(d)+' away: stay beside them to revive'}
 // on foot: sprinting, out of breath, or (the first few seconds out of a car, till you've tried it) how to sprint
 const w=walking&&!q.out&&!q.down?q.walker:null
 // (by a building's door: in; inside, by the way out: out - inside.js)
 if(w&&!tip){
  const r=exitNear(g,w),tn=!r&&towerNear(g,w),d=!r&&!tn&&!carNear(g,w)&&doorNear(g,w),E=actLead(q.idx)
  if(r)tip=E+' to go out'
  // (a skyscraper: the lift, the stairs, the roof - inside.js)
  // (the lift used to teleport you to the top floor or the lobby, and the prompt said so. It picks
  //  the NEXT floor per press now and announces which on the message line - city/interiors.js - so
  //  the prompt has to stop promising the old behaviour)
  else if(tn){const [k,t]=tn,{level,top}=t.tower;tip=E+(k==='lift'?' to call the lift · press again to pick a floor':k==='up'?(level<top?' to go up the stairs':' to go up onto the roof'):' to go down the stairs')}
  else if(d)tip=!openAt(d,g.hour)?closedText(d):d.shop?E+' to enter '+d.shop.name:E+(d.type==='roofdoor'?' to go back inside':' to go in')
 }
 if(w&&!tip){
  if(w!==q.hintW){q.hintW=w;q.hintT=g.t}
  if(w.chute&&w.z>0)tip='Parachute open · steer it down'
  else if(w.sprint){tip='Sprinting';q.sprinted=true}
  else if(w.tired)tip='Out of breath…'
  else if(!q.sprinted&&g.t-q.hintT<5&&(w.stam??SPRINT)>=SPRINT-1)tip=touching()?'Double-tap and hold the left side to sprint':sprintKey(q.idx)==='left Shift'?'Double-tap W to sprint · Space to jump':'Press '+sprintKey(q.idx)+' to sprint'
  else if(w.inside)tip=w.inside.rooms[roomAt(w.inside,w.x,w.y)]?.name||''
 }
 // the stamina bar: always there on foot - draining while you sprint, filling the moment you stop (red when you're
 // out of breath, orange when it's low)
 // One bar, two jobs: STAMINA on foot, TURBO in a car. Same place on the screen either way, so there
 // is nothing new to look for when you get in - and no second element to keep in step with this one.
 // ...and with the turbo switched off there is no second job: the bar shows stamina on foot and
 // nothing at all in a car. A gauge for something that cannot happen is worse than no gauge.
 const drive=SWITCH.boost&&!walking&&!q.out&&b&&b.turbo!=null
 const bar=el.querySelector('u'),show=!!w||drive;if(bar.hidden===show)bar.hidden=!show
 if(show&&w){const i=bar.firstChild,k=clamp((w.stam??SPRINT)/SPRINT,0,1);i.style.transform='scaleX('+k.toFixed(3)+')';i.style.background=w.tired?'#ff5a45':k<.25?'#ff9a3a':'#ffd23a';bar.classList.toggle('full',k>.999&&!w.sprint)}
 else if(show){
  const i=bar.firstChild,k=clamp(b.turbo,0,1)
  i.style.transform='scaleX('+k.toFixed(3)+')'
  bar.dataset.n=(k*10).toFixed(k>.995||k<.005?0:1)
  // blue-white while it is firing, so you can see it going; cyan when there is some; red when spent
  i.style.background=b.boost>.08?'#eaf7ff':k<.2?'#ff5a45':k<.45?'#ffb62d':'#49e0ff'
  bar.classList.toggle('full',k>.999)
 }
 bar.classList.toggle('turbo',show&&!w)
 set('small',tip);el.classList.toggle('down',!!q.down)
 const nv=navs[q.idx];set('strong',!g.midnight&&nv.target&&!q.out&&!q.down?(nv.next||'')+(nv.left>30?' · '+dist(nv.left):''):'')
 const cap=el.querySelector('em');cap.hidden=q.capture<=.03;cap.style.transform='scaleX('+q.capture.toFixed(3)+')'
}
function localAction(use){
 if(g.end||menu.open||mapDlg.open||crew.open)return
 // A ringing phone owns Y and K while it rings: it is the thing in front of you.
 if(!net.role&&g.players.length===1&&handset(g).ring){
  notice(use?answer(g).text:(decline(g),'Declined'))
  return
 }
 if(net.role||g.players.length!==1)return notice('City jobs · Solo only')
 if(g.midnight||g.tour)return notice('Exit your tour or race first')
 if(!running){init();launch()}
 if(use&&challenge(g))return
 if(use&&inBay(g.p)&&!g.life.job){
  if(g.p.v>3)return notice('Stop inside the garage')
  events('dealership',{});return
 }
 if(use)useStop(g);else browse(g)
}
$('localNext').onclick=()=>localAction(false)
$('localUse').onclick=()=>localAction(true)
const wanted=document.createElement('div')
wanted.id='wantedCars';wanted.hidden=true
$('localGuide').prepend(wanted)
function wantedHUD(j,p){
 wanted.hidden=j?.kind!=='chop'
 if(wanted.hidden)return
 const list=j.car?[j.item]:j.list
 if(wanted.items!==list[0]||wanted.children.length!==list.length){
  wanted.items=list[0]
  wanted.replaceChildren(...list.map(item=>{
   const row=document.createElement('div')
   row.style.setProperty('--tag',item.color)
   const label=document.createElement('span')
   label.textContent=item.name
   row.append(label,document.createElement('b'))
   return row
  }))
 }
 for(let i=0;i<list.length;i++){
  const item=list[i],row=wanted.children[i]
  let nearest=null,d=72
  if(!j.car)for(const a of g.cars){
   if(match(j,a)!==item)continue
   const gap=Math.hypot(a.x-p.x,a.y-p.y)
   if(gap<d){nearest=a;d=gap}
  }
  const loss=j.car&&j.flash>g.t
  const value=j.car?j.value:nearest?quote(item,nearest.hp):item.full
  const text=(loss?'−$'+j.loss+'  ':nearest?Math.round(d)+'m  ':'')+'$'+value
  if(row.lastChild.textContent!==text)row.lastChild.textContent=text
  row.classList.toggle('close',!!nearest||!!j.car)
  row.classList.toggle('cut',!!loss)
 }
}
// HOW BIG THE WINDOW IS, READ WHEN IT CHANGES AND NOT SIXTY TIMES A SECOND.
//
// `innerWidth` and `innerHeight` are not free reads. Blink has to have a laid-out view before it can
// answer them, so reading one while anything above it has changed the page FORCES A SYNCHRONOUS
// LAYOUT, exactly as getBoundingClientRect does - measured in this very page: 0.015 ms with the
// clock's text just changed against 0.000 ms with nothing dirty, beside 0.020 ms for a
// getBoundingClientRect on the score block. hud() runs every frame and changes the clock, the speed
// and the score before it gets here, so every read of these was a whole page layout.
//
// It cost this agent a measurement. Gating the button's getBoundingClientRect on a signature that
// itself contained `innerWidth` moved the cost from one call to the other and nothing else:
// `getBoundingClientRect` fell out of the profile's top thirty and `hud`'s own self time went from
// 0.7% to 4.4% of all CPU in the same breath. A forced layout does not care which API asked for it.
//
// The window's size changes on resize and on rotate, and on nothing else, and both already have
// listeners. So it is read there.
let vw=innerWidth,vh=innerHeight
function measureWindow(){vw=innerWidth;vh=innerHeight;actShape=''}
// What the big action button looked like when its box was last measured. '' means "measure it next
// frame", which is what a resize, a rotate and a web font landing late all set it to - a font that
// arrives after the first measurement changes the button's width with nothing else about it moving.
let actShape=''
function hud(){
 const q=mine(),p=focus(q),walking=!!q.walker,hp=walking?p.hp/p.maxHp*100:p.hp,split=splitScreen()
 // (free roam, quiet: no score, clock, cash, prompts or pop-ups - just your speed, the map and the route, the marker
 //  over your car: city.css body.quiet)
 document.body.classList.toggle('quiet',!!prefs.quiet&&g.mode==='Cruise'&&!g.midnight)
 // Quiet free roam means the speed, the map and the route - so nobody rings you either.
 g.quiet=document.body.classList.contains('quiet')
 put('score',String(Math.floor(g.score)).padStart(6,'0'));put('coins',g.coins);put('clock',huntLabel(g.hunt,g.t)||fmt(g.t))
 if($('heat').dataset.phase!==g.hunt.phase)$('heat').dataset.phase=g.hunt.phase
 const local=$('localGuide')
 const find=g.cars.find(a=>a.find&&!owns(a.model)&&a.hp>0&&Math.hypot(a.x-p.x,a.y-p.y)<16)
 const bayMessage=inBay(p)?(p.v>3?'West Motors · Stop inside':p.find&&!owns(p.model)?'West Motors · Y Restore '+p.p.name:'West Motors · Y Customize'):
  find===p?'Bring '+p.p.name+' inside West Motors':find?'Rare '+find.p.name+' · Get in on foot':''
 const selected=g.life.job||g.life.cityPin||g.life.index>=0
 const busy=net.role||g.players.length!==1||g.tour||g.midnight||g.end
 const passing=!g.life.job&&(p.v>8||(!selected&&document.body.classList.contains('quiet')))
 const warning=rockWarning(g,p)
 const rival=nearLegend(g)?g.legend:null
 const ring=busy?'':ringLabel(g)
 const message=busy?'':ring||warning||(rival?rival.name+' · '+rival.l.area+(rival.tier?' champion':' challenger'):'')||(passing?'':(!g.life.job&&bayMessage)||lifeHint(g))
 wantedHUD(g.life.job,p)
 local.hidden=!message
 if(message){
  put('localText',message)
  $('localNext').hidden=ring?false:!selected
  put('localNext',ring?'K Decline':g.life.job?'K Cancel':'K Next')
  const plan=ring?'Y Answer':rival?'Y Race':g.life.job?.kind==='chop'&&canSell(g,g.life.job)&&g.life.job.value?'Y Sell for $'+g.life.job.value:detourLabel(g.life.job)
  put('localUse',plan||'Y Use')
  $('localUse').hidden=!plan&&!message.includes(' · Y ')
 }
 // NO REV COUNTER AND NO DAMAGE REPORT. Robert: "we don't need to see the rpm or vehicle status
 // like 'pulls to the left' you can just get rid of that".
 //
 // Both were readouts about the car rather than about the game, and both were in the top corner he
 // had just asked to be kept clear - the rev strip with its gear letter, and the fault line naming
 // whichever wheel was flat. What the damage actually does to the handling has not changed; you
 // feel it in the steering, which is where a flat tyre belongs. The wrench bar underneath still
 // says how battered the car is, in the one place a glance can take it in.
 //
 // The REVERSE marker stays. It is not a readout about the engine, it is the one thing on screen
 // that tells you which way the car will go when you touch the throttle, and the gear letter used
 // to carry it - so with the strip gone, the speed's own unit does.
 const cabin=!walking&&!split&&view3d()&&POVS[prefs.view]?.cockpit&&p.p.cls==='car'&&!p.flip&&vw>=700&&vh>=450
 $('pace').style.display=cabin&&!(p.z>1.5)?'none':''
 put('speed',walking?'':Math.round(p.v*(prefs.metric?3.6:2.23694)));put('units',walking?'ON FOOT':(p.z>1.5?'▲'+Math.round(p.z)+'M  ':'')+(p.forward<-.3?'R ':'')+(prefs.metric?'KM/H':'MPH'))
 const card=$('circuit')
 // Robert: "get rid of the drift button". One button carries Space, and Space is the handbrake in a vehicle
 // but JUMP on foot - so deleting it would have taken jumping away from every phone player. It is a Jump
 // button only now: there on your feet, gone while you are driving.
 //
 // AND A BUTTON THAT VANISHES UNDER A THUMB NEVER GETS ITS POINTERUP. `hidden` is `display:none!important`
 // (city/city.css), which does NOT release a pointer capture and does NOT fire pointerup or
 // lostpointercapture - so `Space` would stay in `touches` with the handbrake locked on for the rest of the
 // drive. Clear the press by hand whenever it goes away.
 // THE BIG GET IN BUTTON. Robert's reference is Smashy Road's: one large icon that walks you to the
 // car rather than a small label you have to be standing on top of. It is the SAME button that has
 // always been there - growing it and renaming it beats adding a second one that does nearly the
 // same thing, which is how a phone ends up with two buttons a thumb has to choose between.
 //
 // Three things it can say, and they are three different actions: get out (driving), get in (on
 // foot with a car in sight), and the old In/Out (on foot with nothing to walk to - a door, a lift,
 // a boat). The last keeps its name because it is still that button.
 {
  const act=document.querySelector('[data-control=KeyE]')
  if(act){
   const q0=g.players[0]
   const nearB=q0&&q0.walker?carNear(g,q0.walker):null
   const far=!!(q0&&q0.walker&&!q0.car&&!nearB&&carToward(g,q0.walker))
   const near1=nearB?'1':'0',hasW=q0&&q0.walker?'1':'0'
   if(act.dataset.near!==near1)act.dataset.near=near1
   if(act.dataset.hasW!==hasW)act.dataset.hasW=hasW
   const label=q0&&q0.car?'Get out':far?'Get in':'In/Out'
   // THE LABEL GOES IN THE SPAN, NOT OVER THE BUTTON. The button is an icon now (city/city.css draws
   // the glyph with an ::after), and `act.textContent=label` would delete every child including that
   // span - leaving a word in a round button that is also trying to draw a car, and taking the
   // accessible name with it. The span is visually hidden and is what a screen reader, and every
   // check that reads this button, sees.
   const lbl=act.querySelector('.lbl')||act
   if(lbl.textContent!==label)lbl.textContent=label
   if(act.getAttribute('aria-label')!==label)act.setAttribute('aria-label',label)
   // what it decided, readable from a check and from the console without reaching into the module
   const mode=q0&&q0.car?'out':far?'walk':'near'
   if(act.dataset.mode!==mode)act.dataset.mode=mode
   const big=far||!!autoWalk,going=!!autoWalk
   act.classList.toggle('big',big)
   act.classList.toggle('going',going)
   // ...and tell the stylesheet how wide it ended up, so Jump can sit beside it rather than under.
   //
   // READ THE BOX ONLY WHEN SOMETHING THAT SHAPES IT HAS CHANGED. getBoundingClientRect is a
   // SYNCHRONOUS LAYOUT: it makes the browser lay the page out there and then. hud() runs every
   // frame and the lines above it change the clock, the speed and the score, so layout is always
   // dirty by the time this is reached - and phud() and the minimap dirty it again a few lines
   // later, so the page was laid out TWICE a frame, once for this one read. Measured with
   // tools/simcost.mjs at a phone viewport under a 6x CPU throttle, seed 413 at 648,408:
   // getBoundingClientRect was 3.4% of ALL CPU, the fourth most expensive leaf in the game, and
   // `hud` 5.6% - more than the whole street-life sweep spends on pedestrians.
   //
   // The width of a button is a function of its text, its classes and the window, and all four are
   // right here. Nothing else can change it, so nothing else needs a measurement: this is
   // AUDIT.md's "a decision taken per frame, inside a function that is called per frame" in the
   // one place where the decision is not even the game's - it is the browser's layout engine's.
   // The value it writes is identical; only the moment it is read changes.
   // body's classes are in it because the stylesheet reads them (touch, quiet, split): anything
   // that could restyle this button from outside goes in the signature, not in a list of what we
   // think the CSS looks at today.
   const shape=label+'|'+(big?1:0)+(going?1:0)+'|'+near1+hasW+'|'+vw+'x'+vh
    +'|'+(act.hidden?1:0)+'|'+document.body.className
   if(actShape!==shape){
    actShape=shape
    const ab=act.getBoundingClientRect()
    if(ab.width)document.documentElement.style.setProperty('--actW',Math.round(ab.width)+'px')
    if(ab.height)document.documentElement.style.setProperty('--actH',Math.round(ab.height)+'px')
   }
  }
 }
 const touchJump=document.querySelector('[data-control=Space]')
 if(touchJump&&touchJump.hidden!==!walking){
  touchJump.hidden=!walking
  if(!walking){
   for(const [id,c] of touches)if(c==='Space')touches.delete(id)
   touchJump.classList.remove('pressed')
  }
 }
 // The halves are the control on foot as well as in a car, so they are always up on a phone and the
 // foot pads never come back - `#tfoot` is kept in the markup only so the old selectors have
 // something to miss rather than throw. `driving` still tracks the car for everything else that
 // styles off it (the speedometer, the turbo bar, the In/Out label).
 if(isTouch){
  document.body.classList.toggle('driving',!walking)
  const tf=$('tfoot');if(!tf.hidden)tf.hidden=true
  // and the hint says what the halves do HERE. It is one control in two modes, not one sentence:
  // in a car they steer a thing that is already rolling, on foot they turn a person who is already
  // running, and a player told "steer" while walking looks for a vehicle.
  const hint=$('tsteerHint')
  if(hint){const t=walking?'Tap a side to turn · hold both to stand still'
                         :'Tap a side to steer · hold both to stop'
   if(hint.textContent!==t)hint.textContent=t}
 }
 if(g.tour&&g.tour.id!=='trip'&&!g.end){
  const r=g.tour,v=r.views[r.i]
  card.hidden=false
  put('circuit',(r.i+1)+'/'+r.views.length+' · '+v.name+' · '+Math.round(Math.hypot(p.x-v.x,p.y-v.y))+'m')
 }else if(g.tour?.id==='trip'&&!g.end){
  card.hidden=false
  put('circuit',walking?'Return to your ride · V to exit':tripHint(g,p))
 }else if(g.midnight&&!walking&&!g.end){
  const r=g.race
  card.hidden=false
  if(r.ug){
   if(r.done)put('circuit',r.name+' · '+r.time+'s · U next')
   else{
    const [x,y]=r.gates[r.index],angle=Math.atan2(x-p.x,y-p.y)-p.a
    const dir=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)%8+8)%8]
    const left=Math.hypot(x-p.x,y-p.y)
    const delta=r.index?Math.round(r.marks[r.index]-left-r.d):0
    put('circuit',(r.index?r.rival+' · '+(delta>=0?'+':'')+delta+'m · '+r.index+'/'+(r.gates.length-1):r.name+' · '+autos[r.model].name+' · U cycle')+'  '+dir+' '+Math.round(left)+'m')
   }
  }else if(r.done)put('circuit','Rainline · '+r.time+'s · L to exit')
  else{
   const [x,y]=r.gates[r.index],a=Math.atan2(x-p.x,y-p.y)-p.a
   const dir=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(a*4/Math.PI)%8+8)%8]
   put('circuit',r.name+' · '+(r.index?r.index+'/'+r.gates.length+' · '+Math.max(0,r.until-g.t).toFixed(1)+'s':'Start')+'  '+dir+' '+Math.round(Math.hypot(x-p.x,y-p.y))+'m')
  }
 }else{
  const sprint=g.skyRun
  const passive=!g.level&&!g.midnight&&!navs[q.idx].target&&!g.life.job&&!g.life.cityPin&&g.life.index<0
  const timing=sprint.index?'Skyway · '+sprint.index+'/5 · '+Math.max(0,sprint.until-g.t).toFixed(1)+'s':passive?roadCard(g,q):''
  card.hidden=!timing||!!g.end||walking||split||!!g.life.job
  if(!card.hidden)put('circuit',timing)
 }
 put('region',g.region);$('auto').hidden=!gas||walking||!isTouch
 $('status').hidden=split
 if($('stars').dataset.level!==String(g.level)){
  $('stars').dataset.level=g.level;$('stars').setAttribute('aria-label','Wanted level '+g.level+' of '+STARS);$('stars').hidden=!g.level
  for(let i=0;i<STARS;i++)$('stars').children[i].classList.toggle('lit',i<g.level)
 }
 const hv=Math.round(hp)
 if($('health').dataset.value!==String(hv)){
  $('health').dataset.value=hv;$('health').style.setProperty('--health',hp>49?'#52eda2':hp>24?'#ffbe36':'#ff5442')
  for(let i=0;i<8;i++)$('health').children[i].classList.toggle('ok',i<hp*.08)
  $('health').setAttribute('aria-label',(walking?'Health ':'Vehicle condition ')+Math.ceil(hp)+'%')
 }
 const cap=split?0:q.capture
 $('capture').hidden=cap<=.03&&p.wet<=.03
 if(!$('capture').hidden){
  $('capture').querySelector('b').textContent=p.wet>.03?'Deep water!':'Boxed in!'
  $('capture').querySelector('i').style.transform='scaleX('+Math.max(cap,p.wet/(walking?2.6:1.12))+')'
 }
 const vs=views()
 for(let i=0;i<SLOTS;i++){const el=$('phud'+i),v=vs.find(v=>v.q===g.players[i]);if(split&&v)phud(el,g.players[i],v);else if(!split&&i===0)phud(el,q,vs[0]);else el.hidden=true}
 $('phud0').classList.toggle('solo',!split)
 road.classList.toggle('aiming',false)
 if(age>=noticeUntil)$('notice').hidden=true
 if(age>=bonusUntil&&$('bonus').firstChild)$('bonus').replaceChildren()
 if(debug&&age-lastProfile>.3){stats();lastProfile=age}
}
// ================= THE FIRST FRAME A PLAYER SEES IS NOT THE FRAME THAT BUILDS THE WORLD ===========
//
// Robert: "Right now I'm experiencing some game lag especially at the start. It's okay if we need to
// add a loading screen before the game starts or smthn but we can't have the user lagging."
//
// Measured on a phone viewport (844x390 at device pixel ratio 2, touch emulation on), driving away
// from the start spot, seed 413, with the renderer's CPU slowed - the only configuration on this Mac
// in which a one-player frame rate means anything at all (PERFORMANCE.md's headline):
//
//    slowed     first 10 s     worst frame     frames over 100 ms
//      1x        59.9 fps          117 ms              1
//      2x        59.9 fps          233 ms              1
//      3x        59.9 fps          350 ms              3
//      4x        30.0 fps          333 ms              5
//      6x        12.0 fps          517 ms             63
//
// THE HITCH IS IN SECOND ZERO AT EVERY SPEED, this Mac at full tilt included - at 1x and 2x it is the
// only frame over 100 ms in twenty seconds of driving. What happens there is not mysterious: Play
// hands the first frame a district with no chunk meshes in it, so that one frame builds every mesh
// inside the view's reach, builds the distant relief, constructs the street-life batch and compiles
// the shaders. Then the frame clock hands the simulation the quarter of a second it just spent, which
// is thirty steps of physics, in the same frame as all of that.
//
// So the world is built BEFORE the first frame anybody looks at, behind the loading screen that is
// already in the markup. The warm-up calls the game's ORDINARY frame with the clock held still -
// `last` is set to `now` first, so the frame's own `diff` is zero, no simulation step runs and no
// game time passes - as often as it takes for `third.unbuilt()` to say the band this view builds is
// complete. It is the real drawing path, doing the real work, in the real state, with nobody looking:
// not a second code path that might build something subtly different and leave the first real frame
// to discover the difference.
//
// IT IS BOUNDED THREE WAYS, because a loading screen that never lifts is worse than a stutter: the
// count of meshes it is waiting for, a cap on the frames it may spend, and a wall clock. Whichever
// comes first hands the game over.
const WARM_FRAMES=30, WARM_MS=6000
let warming=false,warmN=0,warmT0=0
function warmUp(){
 if(warming||!running||menu.open||crew.open||net.role==='guest'||!third.unbuilt)return
 const f=focus(mine())
 // The chunks have to EXIST before their meshes can be built, and streaming the rings round the start
 // is the other half of what the first frames were paying for. Cached, so this is free on a resume.
 try{g.world.stream(f.x,f.y,3)}catch{}
 if(third.unbuilt(g)<2)return             // resuming a run that is already built: nothing to wait for
 warming=true;warmN=0;warmT0=performance.now()
 body.classList.add('warming')
 const what=$('loadWhat');if(what)what.hidden=false
}
function warmStep(now){
 last=now                                  // diff 0 - the drawing half only, no step, no game time
 frame(now)
 warmN++
 if(third.unbuilt(g)<1||warmN>=WARM_FRAMES||now-warmT0>=WARM_MS)warmEnd()
}
function warmEnd(){
 warming=false;body.classList.remove('warming')
 const what=$('loadWhat');if(what)what.hidden=true
 // The governor was just handed a run of zero-millisecond frames. Left alone it would read the
 // warm-up as the smoothest stretch in the game's life and put the resolution up on the strength of
 // frames that drew with the clock stopped.
 gov.sum=gov.n=gov.good=0
 last=performance.now()
}
let lastRaf=0
function onRefresh(now){
 requestAnimationFrame(onRefresh)
 crewSpin(now)
 now=performance.now()
 lastRaf=now
 if(warming){warmStep(now);return}
 if(!running||now-last>6)frame(now)
}
// THE SAFETY NET MUST NOT BECOME A SECOND RENDERER, and it had.
//
// This interval exists for the case where requestAnimationFrame STOPS - some browsers stall it in a
// background tab or an occluded window, and a game that freezes there and never comes back is worse
// than one that costs a little. But the test was `now - last >= 29`, and `last` is set by every
// frame whoever draws it: on a slow device rAF itself is slower than 29 ms, so the interval fired
// BETWEEN animation frames and drew the world again into a buffer the display never showed.
//
// Measured on a phone viewport under 6x CPU throttling: 1.74 renders per animation frame, and at
// around 12 fps 1.71 to 1.96 - a sixth to a quarter of the wall clock spent drawing frames nobody
// sees, precisely when there was least of it to spare. It made the slowest machines slower, which
// is the opposite of what a safety net is for.
//
// So it watches rAF rather than the frame clock. `lastRaf` moves on every animation frame whether
// that frame drew or not, so "rAF has not run for a quarter of a second" means rAF has genuinely
// stopped - not that it is merely slow. A device at 4 fps has 250 ms between frames and would sit
// exactly on that line, so the gap is 400 ms: well past any frame rate anyone would call playing,
// and far short of a tab being frozen for seconds.
const RAF_STALLED=400
setInterval(()=>{
 const now=performance.now()
 if(!document.hidden&&!menu.open&&running&&now-lastRaf>=RAF_STALLED)frame(now)
},16)
// the frame-rate governor: when frames take too long for a while (a slower computer, a big screen, something else
// busy), draw fewer pixels - in steps of 10%, down to 60% - and go back up once it's been smooth for 5 s
const gov={sum:0,n:0,good:0}
function governor(diff){
 if(diff>1000||!running||menu.open||crew.open||mapDlg.open||document.hidden)return
 gov.sum+=Math.min(diff,100);gov.n++;if(gov.sum<600)return
 const avg=gov.sum/gov.n;gov.sum=gov.n=0;city.quality??=1;gov.avg=+avg.toFixed(1)
 if(avg>24&&city.quality>.6){city.quality=Math.round((city.quality-.1)*10)/10;city.resize();dirty=true;gov.good=0}
 else if(avg<19.5){if(++gov.good>=9&&city.quality<1){city.quality=Math.round((city.quality+.1)*10)/10;city.resize();dirty=true;gov.good=0}}
 else gov.good=0
}
// THE FRAME RATE, MEASURED HONESTLY AND PUT ON THE SCREEN. Robert: "we need a reliable way of
// measuring the game's framerate and showing it onscreen for desktop users, under the amount of
// money theyve collected."
//
// Reliable here means two numbers, not one, and the second is the point. PERFORMANCE.md records that
// on this Mac the frame rate reads 59.9 in every scenario and cannot detect anything - the world got
// several times heavier to generate and the number never moved - so an average alone is exactly the
// statistic that hid the problem. What a player feels as "serious framerate issues" is almost never
// the average; it is the one frame in two seconds that took 120 ms. So:
//
//   the big number is the MEDIAN of the last second, which is steady enough to read while driving;
//   the small number beside it is the WORST frame of the last three seconds, as fps.
//
// A median rather than a mean because one 200 ms hitch drags a mean down for a whole second and then
// the number is lying in the other direction. Worst-frame is kept over three seconds so a hitch stays
// on screen long enough to be read - at one second it can flash past between glances.
//
// Costs nothing: it is the frame deltas the governor is already being handed, kept in a ring buffer
// of 180, and the DOM is written at most five times a second.
const fpsRing=new Array(180).fill(16.7)
let fpsAt=0,fpsShown=0
function fpsMeter(diff,now){
 const el=$('fps');if(!el)return
 // Desktop only, as asked. A phone has no room for it and the governor is already doing the work.
 const want=!document.body.classList.contains('touch')&&running&&!menu.open
 if(el.hidden!==!want)el.hidden=!want
 if(!want)return
 // A frame the game itself paused for - a dialog, a background tab - is not a slow frame, and letting
 // one in would park a 4 fps worst-case on screen for three seconds every time you open the map.
 if(diff<=0||diff>400)return
 fpsRing[fpsAt++%fpsRing.length]=diff
 if(now-fpsShown<200)return
 fpsShown=now
 const n=fpsRing.length
 const recent=fpsRing.slice(0,n)
 const lastSec=[];for(let k=1;k<=60;k++)lastSec.push(fpsRing[(fpsAt-k+n*2)%n])
 const sorted=lastSec.slice().sort((a,b)=>a-b)
 const med=sorted[Math.floor(sorted.length/2)]||16.7
 const worst=Math.max(...recent)
 const fps=Math.round(1000/med),low=Math.round(1000/worst)
 put('fpsNow',fps+' FPS')
 put('fpsLow',low<fps-4?'low '+low:'')
 el.classList.toggle('warn',fps<50&&fps>=28)
 el.classList.toggle('bad',fps<28)
}
// HOW LONG A FRAME USUALLY TAKES, tracked here rather than read off the frame-rate meter, because
// `fpsRing` above is only written on a desktop with the HUD showing and Robert plays on a phone.
//
// It is a MEDIAN tracker, not an average: it steps 3% of its own value towards each frame it sees, so
// sixty ordinary frames pull it and one 250 ms frame moves it by three per cent. An average would be
// dragged by exactly the outliers this is here to measure against. Allocation-free and two
// comparisons a frame, which matters because it runs on every frame on every device.
let steady=16.7
function steadyFrame(diff){
 // A frame the game paused for - a dialog, a background tab, the warm-up's own zero - is not a frame.
 if(!(diff>0)||diff>400)return
 steady+=(diff>steady?1:-1)*Math.max(.25,steady*.03)
 steady=Math.min(200,Math.max(4,steady))
}
function frame(now){
 // HOW MUCH WORLD TIME ONE SLOW FRAME MAY REPLAY - and why it is no longer a flat quarter of a second.
 //
 // The simulation runs off an accumulator at a fixed 1/120 s, so a frame charges its own whole length
 // to `acc` and then steps until it is spent. At a flat 0.25 s cap, ONE 257 ms hitch hands the next
 // frame thirty steps - about 100 ms of them on a phone - which makes that frame slow enough to hand
 // the one after it a dozen more, and so on. Measured driving on a phone viewport under a 6x CPU
 // throttle, 2,543 frames: fifty frames over two and a half times the median, each dragging **4.16
 // frames** of more-than-1.5x-median behind it, and 67 of the 127 frames at or over the 95th
 // percentile were a frame paying for an EARLIER one rather than doing any work of its own. The tail
 // this project is trying to remove was more than half its own echo.
 //
 // So the cap follows the frame rate instead: `catchUp` frames of whatever this device's steady frame
 // time actually is. On a device holding 60 fps that is 50 ms, so a one-off hitch replays three frames
 // of world and the rest of the hitch is simply lost - which is what a hitch already looks like to a
 // player. On a device whose ORDINARY frame is 83 ms or worse the cap clamps at the old 0.25 s and
 // nothing changes, so a genuinely slow phone still keeps real time exactly as it did. The trade is
 // named and it is small: during a hitch the world advances less than the wall clock, by at most the
 // length of the hitch, once. Nothing about the step SIZE changes, so physics, collision and
 // tools/determinism.mjs are untouched.
 const cap=Math.min(.25,Math.max(.05,TUNE.catchUp*steady*.001))
 const diff=Math.max(0,now-last),elapsed=Math.min(cap,diff*.001);last=now
 steadyFrame(diff)
 governor(diff)
 fpsMeter(diff,now)
 dtNow=elapsed
 const input=controls()
 bankCash()
 if(!menu.open)age+=elapsed
 g.weather=(g.midnight?g.race:g.tour||prefs).weather
 net.tick(elapsed,input)
 // (the map: drawn again when it's moved or a pin changes; online the game goes on, so now and then too)
 if(mapDlg.open&&(maps.dirty||net.role&&age-(maps.at||0)>.3)){maps.dirty=false;maps.at=age;drawMap()}
 if(mapDlg.open&&!net.role)return
 if((menu.open||crew.open||!running&&now-lastDraw<60)&&!dirty)return
 const start=performance.now()
 if(net.role==='guest'){net.mirror(g,elapsed)}
 else if(!menu.open&&running&&(!g.end||wasted)&&input){
  // WHO MAY HAVE SLOW MOTION AT ALL. One player, nobody online, and not somebody who has asked the
  // system for less motion: those three are the same for both kinds, and g.stuntOK is read fresh by
  // the game every tick rather than captured when a jump starts, so a second player joining ends one
  // that is already in the air.
  //
  // TWO SETTINGS, NOT ONE. They used to share prefs.crashSlow, whose label is "Near miss slow
  // motion" - so a player who turned off the near miss (which happens TO you, in traffic, when you
  // were not asking for anything) also silently lost the stunt cinematic, which is a reward for
  // doing something well and has nothing to do with near misses. Robert found that. Each has its own
  // box now, both on by default.
  const solo=!prefs.reduce&&!net.role&&g.players.length===1
  const soloSlow=prefs.crashSlow&&solo
  g.stuntOK=prefs.stuntSlow&&solo&&!wasted
  const slow=soloSlow&&g.slowUntil>g.t
  // (the death camera runs the world on at a third of speed; the arrest holds it still - ENDINGS.live)
  const live=!wasted||ENDINGS[wasted.kind].live
  // A STUNT JUMP taken at speed: the world runs at stuntRate() for the length of the arc - .45 at its
  // slowest, eased in and handed back before the wheels touch, with a hard ceiling on both the game
  // time and the wall clock inside that function. It takes REAL seconds, and it is only called from
  // here - which is also why a pause does not burn its ceiling down: this line does not run then.
  acc+=elapsed*(wasted?.3:g.stunt?stuntRate(g,elapsed):slow?.34:1)
  // AN ALLOWANCE IN CHUNKS FOR THIS FRAME, AND ONLY FOR THIS FRAME. world.stream() is called from
  // inside g.step, which runs many times in one frame, so the ration has to be shared across the
  // whole step loop or a catch-up frame with twenty steps would generate twenty chunks. It is put
  // back to null afterwards so that every caller OUTSIDE the frame loop - a teleport, the start
  // screen's probes, a world rebuild from the menu - is generated whole and synchronously, which is
  // what all of them expect.
  // The finally is not decoration: if a step ever throws, a budget left standing would ration the
  // world rebuild the menu does next, and an empty world on top of a thrown step is two faults where
  // there was one.
  g.world.budget=Math.max(1,Math.round(TUNE.chunkRate))
  try{while(acc>=step&&(!g.end||wasted)&&live){g.step(input);acc-=step}}
  finally{g.world.budget=null}
  if(!live)acc=0
  if(diff>=3){frames.push(diff);times.push(performance.now()-start);if(frames.length>300){frames.shift();times.shift()}}
  try{mix()}catch{}
  net.send(g)
 }
 for(const q of g.players){const r=navs[q.idx].update(g,focus(q),elapsed);if(r==='arrived'&&(q===mine()||g.players.length>1&&!net.role))notice((g.players.length>1?'P'+(q.idx+1)+': ':'')+"You've arrived")}
 const begin=performance.now()
 const vs=views(),onFoot=vs.filter(v=>v.q.walker&&!v.q.out)
 // (only the over-the-shoulder views use the look camera; everyone else on foot stays in the view
 //  they were driving with - lookCam)
 const solid=lookCam()?onFoot:[]
 // driving: the 2D view (city/scene.js) - or, with the 3D driving view on (PROGRESS-LOOP.md), the same camera through
 // city/third.js
 const r3=view3d(),behind=r3&&POVS[prefs.view%POVS.length]?.behind
 // (an ending: the death camera or the arrest camera, the whole screen - the 3D view's; the 2D view just stays on
 //  where you fell or where they took you)
 if(wasted&&r3){third.resize(city.w,city.h);third.clear();third.canvas.hidden=third.over.hidden=false;third.deathCam(g,{i:0,x0:0,y0:0,w:city.w,h:city.h},wasted,age,endCam(wasted));wastedTick();draws.push(0);lastDraw=now;dirty=false;return}
 if(wasted)wastedTick()
 // the light and the weather (sky.js): the same for everyone in the world at this moment - more fog on the coast
 {const me=focus(mine()),z=g.world.at(me.x,me.y)?.zone;sky=skyState(g.seed,g.t,g.midnight?g.race:g.tour||{tod:prefs.tod,weather:g.weather},z==='Breakwater'||z==='The Sound',me);
  const cloud=Math.max(0,1-Math.hypot(me.x-ridgeI(g.seed)*48-72,me.y-360)/132)
  if(g.tour?.id==='alpine'||!g.tour&&g.weather!=='clear')sky.fog=Math.max(sky.fog,cloud*mountainMist(g.seed,g.t,me.x,me.y,sky.rain))
  const region=['Bluewater Bay','Breakwater','The Sound','Cypress Cliffs','Port Luma','Windward Downs','Pelican Bluffs','Whale Sound','Driftwood Cove'].includes(z)?'coast':
   ['Cathedral Woods','Glasswater Falls','Heron Summit','Giant Fern Park','Moss Landing','Cedar Pass'].includes(z)?'forest':
   ['Mountain','Snowy pines'].includes(z)?'snow':z==='Pine forest'?'forest':
   ['Ash plains','Lava fields'].includes(z)?'volcano':z==='Dry lake'?'desert':
   climateAt(g.seed,Math.floor(me.x/48),Math.floor(me.y/48))
  sky.air=atmosphere(sky,region,third.st?.air)
  sky.reduce=prefs.reduce;sky.graphics=city.quality<=.7?'low':prefs.graphics
  g.hour=sky.hour;g.night=sky.night;if(prefs.reduce)sky.flash=0;third.atmos(sky);setWet(sky.rain)}
 // Test reinforcements against every local viewport, including the
 // actual lagged chase or on-foot camera. Leave room for a whole truck.
 g.inView=(x,y,z)=>vs.some(v=>{
  const i=v.i||0
  if(solid.includes(v)||behind&&v.q.car&&!v.q.out)
   return !!third.project(i,x,y,z+1)||!!(behind&&POVS[prefs.view].cockpit&&v.q.car?.p.cls==='car'&&third.inMirror(i,x,y,z+1))
  const c=city.cams[i]
  // (c.cine: the stunt cinematic's frustum, as in aimAt above - the drawn frame, not the smoothed one)
  return c?.s&&Math.hypot(x-c.x,y-c.y)<Math.hypot(v.w,v.h)/(2*c.s*(c.cine||1)*city.k)+9
 })
 // Clear additive lights once even when every viewport is on foot.
 if(r3||solid.length){third.resize(city.w,city.h);third.clear()}
 // (the Behind camera: low behind the car, looking up the road - third.js chase)
 for(const v of vs)if(!solid.includes(v)){city.draw(g,prefs,age,debug,{...v,zoom:(prefs.zoom[v.q.idx]??1)*speedZoomOf(v.q,v.q.idx,dtNow),focus:focus(v.q),nav:navs[v.q.idx],camOnly:r3,ground:r3?(x,y)=>third.gnd(x,y):null});if(behind&&v.q.car&&!v.q.out)third.chase(g,{...v,cockpit:POVS[prefs.view].cockpit,metric:prefs.metric,firing:!!v.q.cmd?.fire,nav:navs[v.q.idx],reduce:prefs.reduce},v.q,age,(prefs.zoom[v.q.idx]??1)*speedZoomOf(v.q,v.q.idx,0));else if(r3)third.drive(g,{...v,nav:navs[v.q.idx],reduce:prefs.reduce},city.cams[v.i||0],age)}
 // on foot: the 3D view (city/third.js) in that player's part of the screen, swooping down from the car view
 third.canvas.hidden=third.over.hidden=!solid.length&&!r3
 if(solid.length){
  for(const v of solid){const LK=looks[v.q.idx];LK.blend=Math.min(1,(LK.blend??1)+elapsed/.6);third.render(g,{...v,nav:navs[v.q.idx]},v.q,LK,age,elapsed)}
 }
 for(let i=0;i<SLOTS;i++){
  // the prompt follows whichever camera this player is on: the look camera projects through three.js,
  // the flat one through the painter's own map()
  const v=onFoot.find(v=>v.i===i),el=$('enter'+i),q=v?.q,a=actionHere(g,q),look=solid.includes(v)
  // The tap-to-interact flag, set from the same answer that decides whether to float a prompt, so
  // the two can never disagree. Player one only: a second player is on a keyboard or a pad.
  if(i===0)canAct=!!a
  const at=a&&(!look||(looks[q.idx]?.blend??1)>.9)&&(look?third.project(i,a.x,a.y,a.z):city.map(a.x,a.y,a.z))
  el.hidden=!at
  if(at){
   const txt=(touching()?'<kbd>Tap</kbd> to ':'Press <kbd>'+actKey(q.idx)+'</kbd> to ')+a.what;if(el.innerHTML!==txt)el.innerHTML=txt
   // over the car, but kept inside this player's view (a car at the edge of the screen)
   const half=el.offsetWidth/2/(el.parentElement.clientWidth||1)*100,x0=v.x0/city.w*100,x1=(v.x0+v.w)/city.w*100,y0=v.y0/city.h*100
   el.style.left=clamp(at[0]/city.w*100,x0+half+.8,x1-half-.8)+'%';el.style.top=Math.max(y0+14,at[1]/city.h*100)+'%'}
 }
 // THE DOTTED LINE TO THE NEAREST CAR, drawn between the two points the cameras already give the
 // floating prompts - so it lands correctly in the orthographic driving view and the perspective
 // chase view without knowing which it is in.
 //
 // It is shown only when there is something to say: on foot, with a car in sight that is not already
 // within reach (a line to a car you are touching is clutter), and never while a menu is up.
 {
  const line=$('carLine'),ink=$('carLineInk')
  const v0=onFoot.find(v=>v.i===0),q0=v0?.q
  let a=null,b2=null
  if(line&&q0&&q0.walker&&!q0.down&&!q0.out&&!menu.open&&!crew.open){
   const nearNow=carNear(g,q0.walker)
   const tgt=autoWalk?.car||(!nearNow?carToward(g,q0.walker):null)
   line.dataset.near=nearNow?'1':'0';line.dataset.tgt=tgt?'1':'0'
   if(tgt){
    const look=solid.includes(v0)
    const proj=(x,y,z)=>look?third.project(0,x,y,z):city.map(x,y,z)
    // ALONG THE GROUND, NOT THROUGH THE AIR. Robert, with a screenshot of the game this is copied
    // from: "the green line isn't positioned right at all, it's supposed to come out of the charter
    // and connect to the nearest car."
    //
    // Its ends were geometrically exact - measured at four phone sizes with tools/carline.mjs, 0.0 px
    // from the walker and 0.0 px from the car every time - so this is not a projection fault and
    // chasing one would have found nothing. It was the HEIGHTS. The line ran from the walker's chest
    // (+1.1 m) to the car's roof (+1.3 m, +3.2 on a helicopter), which draws a wire strung through
    // the air above the street. In the picture he sent, the line lies on the ground between the two,
    // and that is what makes it read as a path you could walk rather than as a laser.
    //
    // Just above the surface rather than on it, at both ends, so it is not swallowed by the road it
    // is drawn over. A helicopter no longer gets a special height: the point is its landing skids.
    a=proj(q0.walker.x,q0.walker.y,(q0.walker.z||0)+.25)
    b2=proj(tgt.x,tgt.y,(tgt.z||0)+.35)
   }
  }
  // AN SVG ELEMENT HAS NO `hidden` PROPERTY. `line.hidden` is undefined on an SVGElement, so
  // `line.hidden=false` quietly makes up a JavaScript property and changes nothing on screen - the
  // authored attribute stays and the line is hidden for ever. Worse, a check that reads back
  // `!line.hidden` reads the made-up property and reports the line visible, which is exactly what
  // mine did. The attribute is the thing that decides, so set the attribute.
  const show=!!(a&&b2)
  if(line){
   if(show)line.removeAttribute('hidden');else line.setAttribute('hidden','')
   if(show){
    ink.setAttribute('x1',(a[0]/city.w*100).toFixed(2));ink.setAttribute('y1',(a[1]/city.h*100).toFixed(2))
    ink.setAttribute('x2',(b2[0]/city.w*100).toFixed(2));ink.setAttribute('y2',(b2[1]/city.h*100).toFixed(2))
   }
  }
 }
 // THE CROSSHAIR - on foot, and now in the air. Robert: "Planes and helicopters should have guns on
 // the wings that can be fired, aimed with a crosshair." The guns in city/air.js have always fired
 // straight down the nose; what was missing was any picture of where that is, so you were shooting
 // at a point you had to guess. It is the same element on foot and flying, in the middle of the
 // player's own view, because in both cases that IS where the shot goes.
 //
 // Not while the cockpit view is up: the flight deck draws its own sight, in the glass, with the
 // wing marks beside it (city/cockpit.js flightdeck).
 const inCockpit=r3&&POVS[prefs.view%POVS.length]?.cockpit
 const armed=inCockpit?[]:vs.filter(v=>!v.q.out&&v.q.car&&flyingGun(v.q.car))
 for(let i=0;i<SLOTS;i++){
  const v=solid.find(v=>v.i===i)||armed.find(v=>v.i===i),el=$('cross'+i)
  el.hidden=!v||(solid.includes(v)&&(looks[v?.q.idx]?.blend??1)<.9)
  el.classList.toggle('air',!!v&&!solid.includes(v))
  el.classList.toggle('firing',!!v&&!solid.includes(v)&&!!v.q.cmd?.fire)
  if(v){
   // In the air with a mouse, the sight sits under the POINTER, because that is where the shot now
   // goes (control() hands air.js the same bearing). Everywhere else - on foot, on a pad, on a
   // phone - it stays in the middle of the view, because there the shot really is the centre line.
   //
   // Kept inside this player's own half, the way the interact prompt above is: a sight drawn over
   // the other player's screen would be aiming at a picture that is not yours. The clamp is the
   // reason the mouse is read through the same view rect the crosshair is placed in.
   const air=!solid.includes(v)&&i===0&&mouseAim()&&city.cams[i]?.s
   let X=v.x0+v.w/2,Y=v.y0+v.h/2
   if(air){
    const r=road.getBoundingClientRect()
    X=clamp((mouse.x-r.left)*city.w/r.width,v.x0+6,v.x0+v.w-6)
    Y=clamp((mouse.y-r.top)*city.h/r.height,v.y0+6,v.y0+v.h-6)
   }
   el.style.left=X/city.w*100+'%';el.style.top=Y/city.h*100+'%'}
 }
 if(vs.length>1){const c=city.c;c.resetTransform();c.fillStyle='#101522';if(vs[1].x0)c.fillRect(vs[1].x0-2,0,4,city.h);else c.fillRect(0,vs[1].y0-2,city.w,4)}
 // A MINIMAP EACH. There was one radar, pinned to the corner of the whole window and always drawn for
 // the first view - so in split screen only one player ever had a map, and which player depended on
 // whether the split ran down the middle or across. Everyone gets their own now, parked in the corner
 // of their OWN half, and it is drawn from their own car and their own pins.
 //
 // Built from the view list rather than from a fixed pair, so a third and fourth player get one too.
 // Nothing here asks whether a player is up: a downed player still sees their map, and still sees it
 // the moment they are revived, because it was never taken away.
 if(age-lastRadar>.04||dirty){
  for(let i=0;i<vs.length;i++){
   const v=vs[i],wrap=radarFor(i),cv=wrap.firstElementChild
   wrap.hidden=false
   if(vs.length>1){
    // the corner of this player's half, in the container's own percentages
    wrap.style.left=(v.x0+v.w*.028)/city.w*100+'%'
    wrap.style.bottom=(city.h-(v.y0+v.h)+v.h*.045)/city.h*100+'%'
   }else{wrap.style.left='';wrap.style.bottom=''}
   city.radar(cv,g,age,focus(v.q),navs[v.q.idx])
   const rg=wrap.querySelector('span');if(rg)rg.textContent=g.region||''
  }
  // any left over from a bigger split last frame
  for(let i=vs.length;;i++){const w=document.getElementById(i?'radarWrap'+i:'radarWrap');if(!w)break;w.hidden=true}
  lastRadar=age
 }
 draws.push(performance.now()-begin);if(draws.length>300)draws.shift()
 if(wantShot){const copy=wantShot!=='pause';wantShot=false;takeShot(copy)}
 lastDraw=now;dirty=false;hud()
 if(g.end&&!menu.open&&!wasted){const k=endKind();if(k)startEnd(k);else pause()}
}
// ---------------------------------------------------------------- the two endings: the death camera and the arrest
// A run can end two ways, and they are not the same thing happening twice.
//
// WASTED - you die (shot, blown up, run down on foot): the picture drains to black and white, the world GOES ON in
// slow motion, the camera swings slowly round your body DRAWING BACK and up, and WASTED comes up in red.
//
// BUSTED - they take you. Robert: "getting busted should show an animation similar to how getting wasted works."
// Similar, and clearly a different fate: nobody died, so nothing drains away and nothing keeps moving. The world
// STOPS DEAD - the cruisers hold exactly where they pinned you, which is the whole picture of an arrest - the colour
// goes cold and a blue and red light washes over the frame from the cars around you, and the camera does the
// opposite of the death camera: it starts WIDE and high and CLOSES IN on the car, settling low beside it, while
// BUSTED comes up in police blue.
//
// Both then offer Continue (Enter, Space, E, A or Start, or a click) straight into a new run, and Results for the end
// screen. One state object runs both, so anything either one grows the other can have: `kind` is the only branch.
let wasted=null
const ENDINGS={
 wasted:{word:'WASTED',why:q=>q.out==='Wasted'?'':q.out,show:1.1,ready:2.4,live:true},
 busted:{word:'BUSTED',why:()=>'Arrested',show:1.3,ready:2.9,live:false}
}
const endKind=()=>net.role?'':g.players.some(q=>q.out&&q.out!=='Busted')?'wasted':g.players.some(q=>q.out==='Busted')?'busted':''
// How far round and back the camera is, in the units third.deathCam() reads as seconds since the death: that
// number only ever grows for a death, so the camera eases outward and up. The arrest feeds it the same number
// running BACKWARDS, from wide down to a settled distance, so the same camera closes in instead - and it stops
// at BUST_CLOSE rather than running down to nothing, which would end up inside the car's own bodywork.
const BUST_WIDE=4.2, BUST_CLOSE=1.25
const endCam=e=>e.kind==='busted'?BUST_CLOSE+(BUST_WIDE-BUST_CLOSE)*Math.exp(-(age-e.t)*1.05):age-e.t
function startEnd(kind){
 const E=ENDINGS[kind]
 const q=g.players.find(q=>kind==='busted'?q.out==='Busted':q.out&&q.out!=='Busted')||g.players[0],b=q.walker||q.car||g.p
 if(q.walker&&kind==='wasted'){q.walker.down=Math.max(q.walker.down||0,99);q.walker.vx=q.walker.vy=0}
 // (the arrest looks at the near side of the car rather than over its tail: you are being taken out of it)
 wasted={kind,t:age,x:b.x,y:b.y,z:q.walker?0:(b.z||0),a0:(b.a||0)+(kind==='busted'?Math.PI*.42:Math.PI*.8),
  q,score:g.score,shown:false,ready:false}
 third.dead=q.idx;g.cinema=E.live
 // the stunt cinematic cannot outlive the run. An ARREST holds the world still (ENDINGS.live false),
 // so game.js step() returns before stuntTick() can end one - this is the exit for that case.
 if(g.stunt){g.stunt.over='the run ended';g.stuntOver=g.stunt;g.stunt=null}
 document.body.classList.add(kind);put('wastedWhy',E.why(q));put('wastedWord',E.word)
 $('wastedBox').hidden=false;$('wastedBox').classList.remove('show','ready')
 clear();if(document.pointerLockElement)document.exitPointerLock();events(kind,{})
}
function wastedTick(){
 const k=age-wasted.t,E=ENDINGS[wasted.kind]
 if(k>E.show&&!wasted.shown){wasted.shown=true;$('wastedBox').classList.add('show')}
 if(k>E.ready&&!wasted.ready){wasted.ready=true;$('wastedBox').classList.add('ready');$('wastedGo').focus({preventScroll:true})}
 // (a pad's A or Start continues)
 if(wasted.ready)for(const p of pads)if(p?.buttons[0]?.pressed||p?.buttons[9]?.pressed){wastedEnd(true);break}
}
function wastedEnd(again){
 if(!wasted)return
 g.score=wasted.score;g.cinema=false;third.dead=null
 document.body.classList.remove(wasted.kind);wasted=null
 $('wastedBox').hidden=true
 if(again){if(!modified){prefs.best[g.mode]=Math.max(Math.floor(g.score),prefs.best[g.mode]||0);prefs.updated=Date.now();save()}newWorld()}
 else pause()
}
function applyGarage(){
 if(g.players.length!==1||net.role)return
 const a=g.players[0].car
 if(a&&owns(a.model)&&prefs.stats.builds?.[a.model])install(a,prefs.stats.builds[a.model])
}

// CHANGING CAR WITHOUT LEAVING THE RUN. Robert: "you should be able to access the car garage and
// chnage the car using the pause menu" - and the shop was already there behind the G key, but
// picking a car only said "yours to drive NEXT RUN": `changed()` counts model among the four things
// that force a restart, so the swap cost you the run you were in.
//
// It MUTATES THE EXISTING CAR rather than building a new one and putting it in its place. A car
// object is referenced from several places at once - g.players[q].car, g.cars, the pursuit's
// targets, the camera's follow, a job's trailer - and swapping the reference in one of them leaves
// the rest pointing at a car that is no longer in the game. Mutating is the only version with no
// such list to get wrong.
//
// THE NEW CAR ARRIVES IN THE CONDITION THE OLD ONE WAS IN. Everything else is the same hull: a free
// full-health car on demand would mean five stars, a quick swap and a clean escape, which is not a
// garage, it is a cheat button. The percentage carries over, the per-model damage (a flat tyre, a
// torn-off door, a bent rack) does not - it belonged to a car you are no longer in.
function swapCar(k){
 if(net.role||g.players.length!==1)return false        // co-op and online pick their cars at the start
 const q=g.players[0],a=q.car
 if(!a||q.out||g.end)return false                      // on foot, down, or the run is over
 if(g.life.job?.trailer)return false                   // mid-delivery: the trailer is hitched to THIS car
 if(!owns(k)||!garage.includes(k)||a.model===k)return false
 const p=autos[k],frac=Math.max(0,Math.min(1,a.hp/100))
 a.model=k;a.p=p;a.paint=p.paint
 a.r=p.w*.49;a.ext=p.l*.5-a.r
 a.cop=a.who==='police'                                 // garage holds no police units, so a swap never makes one
 delete a.hd;delete a.trim;delete a.look                // re-derived from the new car's own handling
 delete a.flat;delete a.lostWheel;delete a.lostDoor;delete a.lostBumper;delete a.rackDamage
 a.hp=Math.max(6,frac*100)                              // the hull you had, on the car you now have
 a.turbo=Math.min(a.turbo??1,1);a.boost=0
 if(prefs.stats.builds?.[k])install(a,prefs.stats.builds[k])
 g.model=prefs.model=k                                  // so changed() no longer asks for a restart
 dirty=true
 return true
}
// The one place the shop and the Vehicle dropdown both go through, so they cannot drift apart.
function pickCar(k,{quiet=false}={}){
 if(!owns(k))return
 prefs.model=k;prefs.models[0]=k;prefs.updated=Date.now();$('model').value=k
 const now=running&&swapCar(k)
 save();net.pick()
 if(!quiet)notice(autos[k].name+(now?': you are driving it now':': yours to drive next run'))
 return now
}
const refreshBuild=workshop(prefs,g,k=>{
 prefs.updated=Date.now()
 if(g.p?.model===k&&!g.life.job?.trailer)applyGarage()
 save();shopPaint();dirty=true
})
$('pinBay').onclick=()=>{
 if(net.role||g.players.length!==1||g.tour||g.midnight||g.life.job||g.end){
  $('buildHelp').textContent='Start a solo drive and finish your current activity to route here.'
  return
 }
 pinBay();menu.close();launch();volume();last=performance.now()
 notice('West Motors · Drive inside and stop')
}
applyGarage()
setup()
paintGarage=showroom(prefs,k=>{
 if(!owns(k)&&!acquire(prefs,k,true))return
 if(net.role==='guest')prefs.models[1]=k
 else prefs.models[0]=k
 prefs.model=$('model').value=k
 prefs.updated=Date.now();save();crewPaint();net.pick()
},()=>{
 // A DRAGGED STAT IS SAVED THE SAME WAY EVERYTHING ELSE IS. Robert asked for sliders that "save to
 // your account", so they ride in prefs and go out through save() - the same call that carries the
 // cars he owns and the cash he has, to localStorage and to the cloud profile behind it. Nothing
 // special, which is the point: a tuned car is still tuned after a reload, on this machine or the
 // next one he signs in on.
 prefs.cars=tuningState();prefs.updated=Date.now();save()
})
addEventListener('pagehide',()=>{bankCash();cloud.flush()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){bankCash();cloud.flush()}})
// your progress in the cloud (city/cloud.js) - not in the tests (?nocloud), which mustn't write to it
if(!new URLSearchParams(location.search).has('nocloud')&&!navigator.webdriver)cloud.start({identify,merge:mergeCloud,joined:joinAccount,left:guestAgain,saved:()=>{prefs.account=cloud.status().uid;save();cloud.flush()},changed:()=>{if(menu.open||crew.open)shopPaint()}})
// the account box in the car shop (city/cloud.js): make an account (Google, or email and password), sign in to one,
// sign out, a new password
{
 let waiting=false
 const say=t=>put('acctMsg',t),busy=async(f,ok)=>{
  if(waiting)return
  waiting=true;say('One moment…')
  try{await f();$('acctPass').value='';$('acctEmail').value='';say(ok);$('model').value=prefs.model;if(crew.open)crewPaint();else if(menu.open)update()}
  catch(e){say(e.message)}finally{waiting=false;shopPaint()}
 }
 $('acctForm').onsubmit=e=>e.preventDefault()
 const em=()=>$('acctEmail').value.trim(),pw=()=>$('acctPass').value
 $('acctGoogle').onclick=()=>busy(()=>cloud.status().guest?cloud.makeAccount('google'):cloud.signIn('google'),'Signed in with Google - your progress goes where you go')
 $('acctMake').onclick=e=>{e.preventDefault();busy(()=>cloud.makeAccount('email',em(),pw()),'Account made - sign in with it on any computer')}
 $('acctIn').onclick=e=>{e.preventDefault();busy(()=>cloud.signIn('email',em(),pw()),'Signed in - your account\'s progress is here')}
 $('acctOut').onclick=()=>busy(()=>cloud.signOutNow(),'Signed out - your progress stays with your account')
 $('acctReset').onclick=()=>{if(!em())return say('Type your email first');busy(()=>cloud.resetPassword(em()),'Sent - check your email for a link to a new password')}
}
// (for tests and the console: the game, the renderer, the settings, the network)
window.SC={g,city,prefs,keys,play,pause,view,pick,crewGo,net,wastedState:()=>wasted,wastedEnd,mouse,controls,third,looks,seats,navs,maps,openMap,closeMap,gov,map3d,SHOP,cloud,shopPress,shopPaint,
// The two halves of a frame, read-only, for tools/hotspots.mjs. The game has always kept these - the
// debug overlay prints them - but nothing outside this file could read them, so every performance
// report this project has written had to infer which half of the frame was paying from the whole.
// A FUNCTION, not the arrays: they are reassigned on reset (line 840), so a captured reference goes
// stale at the first new game and reports the previous one's frames for ever.
 perf:()=>({frames:frames.slice(),sim:times.slice(),draw:draws.slice(),quality:city.quality==null?1:city.quality,govAvg:gov.avg}),
// HOW THE SCREEN IS BEING SPLIT, read-only, for tools/sideways.mjs. views() decides whether the two
// players sit side by side or one above the other, off `H>W*1.05` - a test a phone turns over when
// it is rotated, which is precisely why a check has to be able to ask it. Reading the function the
// renderer actually uses is the only way to be sure the check and the game agree; a check with its
// own copy of the rule can only ever drift away from it.
 views}
await Promise.allSettled([document.fonts.load('700 20px Mont'),document.fonts.load('italic 700 40px Barlow')])
requestAnimationFrame(onRefresh);body.classList.remove('loading')
if(!picked)pick()
