import {tires,contact} from './tires.js'
import {profile,body} from './feel.js'
import {smooth,clamp} from '../drive.js'
export {smooth,clamp}
export const step=1/120, tau=Math.PI*2, distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const types={
 pulse:['Pulse RS',2.18,4.66,1.42,51,18.6,24,2.74,10.3,.32,1.14,'#fe3969','Boulevard champion'],
 kite:['Kite S',1.94,3.83,1.02,45,16.7,27,3.25,11.8,.56,1,'#28cee4','Downhill champion'],
 badlands:['Badlands',2.36,4.76,1.9,41,16,21,2.57,9.7,1.32,1.4,'#ffa82d','Rally champion'],
 finch:['Finch RS',1.79,3.54,.88,39,16.4,23,3.45,10.2,.73,1,'#ffbf32','Hillclimb hatch'],
 dune:['Jackal',2.35,4.55,1.78,38,15.2,19,2.55,8.6,1.35,1.36,'#de5a32','Desert raid'],
 sable:['Sable V8',2.16,5.18,1.83,45,17,20,2.3,7.7,.45,1.1,'#69365c','Tail happy coupe'],
 arrow:['Arrow LM',2.12,4.59,1.31,53,20.5,26,2.68,11.7,.35,.92,'#19bfb4','Endurance racer'],
summit:['Summit',2.35,4.74,2.12,36,12,21,2.46,9.7,1,1.4,'#769344','Expedition SUV'],
bolt:['Bolt',1.93,3.52,.88,39,16,23,3.35,11,.6,.95,'#21d3df','Hot hatch'],
tidal:['Tidal',2.36,5.2,2.45,33,11,19,2.21,9,.83,1.4,'#ff835c','Surf camper'],
rocket:['Rocket',2.18,4.74,1.52,45,16,20,2.65,8.7,.36,1.2,'#ed315c','Street rod'],
estate:['Nomad',2.21,5,1.72,39,14,21,2.48,10,.8,1.25,'#267bb6','Touring wagon'],
nova:['Nova',2.14,4.4,1.1,51,17.5,25,3,11.5,.23,1,'#995eff','Track special'],
// TEN MORE SPORTS CARS. Robert: "add 10 sports cars to the game."
//
// Each one has a reason to exist (driving.md), because ten cars that differ only in their paint is
// one car with ten prices on it. They are spread across what a sports car can BE rather than along a
// single fast-to-faster line: a featherweight that carries speed through corners it has no business
// carrying, a turbo that is slow until it is not, an electric with everything at zero revs, a heavy
// grand tourer that is stable and hates direction changes, a rally-bred one that is the only quick
// car with any use off the tarmac, a widebody that breaks away on purpose, and a track car that
// out-corners everything and runs out of top end.
//
// Each one's defining number is set so that nothing cheaper beats it at everything - the Falcon has
// the best grip under $400, the Talon is the fastest thing under $600, bought with the worst acceleration of any quick car, the Onyx stops from speed
// harder than anything that costs less. tools/roster.mjs is what holds that, and it caught three of
// these ten being worse-for-more before they ever reached the shop.
//
// None of them is faster flat out than the Arrow: it is the halo car and stays
// that way, and tools/pursuit.mjs reads the fastest car in the roster rather than a name, so the
// police ladder keeps its meaning whatever is added here.
falcon:   ['Falcon',2.12,4.42,1.24,45,14.8,23.5,2.85,11.3,.2,.95,'#2ec4b6','Mid-engine'],
talon:    ['Talon',2.16,4.55,1.33,51,13.2,23,2.6,9.8,.18,.98,'#f26419','Turbo rush'],
vesper:   ['Vesper',2.02,4.12,1.02,43,16.2,26,3.15,10.8,.22,.88,'#8ac926','Featherweight'],
onyx:     ['Onyx',2.24,4.78,1.62,47,13.6,26.8,2.35,10.6,.19,1.08,'#1f2041','Grand tourer'],
volt:     ['Volt',2.1,4.4,1.45,44,18.5,25,2.8,10.4,.21,1,'#00d1ff','Instant torque'],
scout:    ['Scout RS',2.2,4.5,1.3,42,14.4,23,2.9,9.4,.62,1.02,'#c77dff','All-surface'],
banshee:  ['Banshee',2.3,4.6,1.4,45,14,22,2.95,9.2,.2,1,'#ff006e','Drift'],
zenith:   ['Zenith',2.14,4.5,1.18,50,17.2,26.5,3.05,11.8,.16,.9,'#ffd60a','Everything'],
riviera:  ['Riviera',2.08,4.3,1.12,40,13.4,21,2.95,9.6,.24,.9,'#ef476f','Classic'],
apex:     ['Apex',2.18,4.46,1.15,49,16.8,27,3.1,12.2,.15,.88,'#06d6a0','Downforce'],

bus:['Metro',2.55,7.45,3.7,24,7,14,1.6,8,.38,1.7,'#26bdae','van'],
taxi:['Cab',2.14,4.49,1.5,35,12,20,2.45,9,.51,1.04,'#ffba19','sedan'],
sport:['Comet',2.18,4.5,1.3,39,13,22,2.7,9,.25,1,'#ff5418','Top speed'],
mini:['Pip',1.95,3.35,.86,32,14,25,3.35,11,.37,.82,'#ffdf32','Agile'],
pickup:['Badger',2.34,4.86,2.2,33,10.2,18,2.25,8,.92,1.36,'#15b587','Off-road'],
sedan:['Cruiser',2.14,4.49,1.47,35,11.9,20,2.45,9,.51,1.02,'#31a5ee','Balanced'],
van:['Boxcar',2.48,5.41,2.8,28,9,15,1.92,7.4,.6,1.56,'#ffba30','Heavy'],
truck:['Bigfoot',2.68,4.96,3.26,29,10,16,2.06,6.7,1,1.7,'#ad6bf1','Tough'],
tanker:['Fuelcarrier',2.72,8.2,5.4,24,6.6,12,1.5,6.2,.5,1.9,'#e6e2d8','Volatile'],
// a long low grand tourer, and a hand-built saloon: the two kinds of expensive
viscount:['Viscount',2.26,5.42,2.1,41,12.4,22,2.2,9.6,.3,1.1,'#15304a','Stately'],
sprint:['Sprint GT',2.08,4.38,1.22,47,15.6,24,2.9,10.4,.14,.92,'#d8222f','Quick'],
patrol:['Patrol',2.17,4.61,1.48,35,12.5,21,2.6,9,.44,1,'#243248','sedan'],
ranger:['Ranger',2.38,4.94,2.3,34,11.6,18,2.34,8,.96,1.27,'#244063','suv'],
chase:['Interceptor',2.15,4.56,1.36,42,14,23,2.75,10,.16,1,'#193665','sport'],
armor:['Sentinel',2.54,5.54,3.32,30,9.6,17,2,8,.8,1.8,'#465573','van'],
titan:['Titan',2.78,5.22,3.92,31,11.5,16,2.17,7.5,.99,1.68,'#354564','truck'],
disco:['Disco',1.91,3.4,.9,40,15,23,3.35,11,.68,1,'#db3ec6','mini'],
// the rest of the city's vehicles - all of them stealable (city/game.js board): a motorcycle (in traffic, parked at
// the kerb, and in the garage), boats at the bay's docks, helicopters on helipads, planes on the dry lake's airstrip
moto:['Zipper',.86,2.25,.3,45,17,26,3.6,12,.42,.62,'#ff3b5c','Motorcycle'],
// the car shop's own (main.js SHOP: bought with the cash you bank): a dune buggy, a muscle car, a hypercar and a gold
// limited edition - models.js gives each its own touches
hopper:['Sandhopper',2.05,3.7,.95,37,15.5,22,3.3,10.5,1,.95,'#ff9f1c','Dune buggy'],
thunder:['Thunder',2.26,4.85,1.65,42,14.5,20,2.5,8.8,.35,1.3,'#c8102e','Muscle car'],
viper:['Viper',2.2,4.6,1.2,47,16,24,2.9,10.5,.2,.95,'#b6ff1c','Hypercar'],
wrecker:['Atlas',2.49,5.04,2.9,34,11,19,2.35,9,.98,1.53,'#ff9825','Recovery'],
cometGT:['Comet GT',2.19,4.56,1.28,48,17,25,3,10.2,.36,1.16,'#25ddaf','Career champion'],
lynx:['Lynx',2.24,4.25,1.15,41,16,24,3.12,11,.92,1.18,'#f2ab27','Barn rally'],
marlin:['Marlin',2.15,4.83,1.28,46,16,23,2.88,10,.39,1.2,'#1bb5af','Market classic'],
aurora:['Aurora',2.12,4.32,1.16,44,17,26,3.28,12,.55,1.15,'#994cff','Cloudcap exclusive'],
phantom:['Phantom',2.2,4.7,1.3,49,16.5,24,3,11,.3,1.15,'#ffcc33','Gold edition'],
boat:['Sea Ray',3.2,8.6,2.4,31,9.5,9,1.7,3.2,0,1.2,'#f4f1ea','Boat'],
// (the police boats - city/sea.js: a little quicker than the Sea Ray, not than a jet ski)
// (the last wanted levels - city/chaos.js: a tank that joins the chase, and the UFO)
tank:['Tank',3.2,6.2,6,21,7,14,1.25,9,1,4.5,'#55603e','Tank'],
ufo:['Visitor',7,7,3,34,10,10,2,5,0,3,'#c9d2dc','UFO'],
copboat:['Harbor Patrol',3.3,9,2.6,34,11,10,1.9,3.6,0,1.5,'#f4f1ea','Police boat'],
jetski:['Wave Jet',1.15,2.8,.38,40,16,13,3.3,6.5,0,.6,'#ff3b5c','Jet ski'],
heli:['Buzzard',2.4,7,2.2,34,11,12,1.9,4,1,1.25,'#3a6fd8','Helicopter'],
plane:['Skylark',1.9,7.4,1.5,54,11,10,1.5,6,1,1,'#f2c94a','Plane']}
export const garage=['sport','mini','pickup','sedan','van','truck','moto','hopper','thunder','viper','phantom','aurora','lynx','marlin','wrecker','cometGT','summit','bolt','tidal','rocket','estate','nova','tanker','viscount','sprint','taxi','bus','patrol','ranger','chase','armor','titan','disco','tank','finch','dune','sable','arrow','pulse','kite','badlands',
 'falcon','talon','vesper','onyx','volt','scout','banshee','zenith','riviera','apex'],units=['patrol','ranger','chase','armor','titan','disco'],autos={}
const classes={moto:'bike',boat:'boat',copboat:'boat',jetski:'boat',heli:'heli',plane:'plane',ufo:'ufo'},kinds={pulse:'sport',kite:'mini',badlands:'pickup',finch:'mini',dune:'pickup',sable:'muscle',arrow:'sport',summit:'suv',bolt:'mini',tidal:'van',rocket:'muscle',estate:'suv',nova:'sport',wrecker:'pickup',cometGT:'sport',jetski:'jetski',tank:'tank',hopper:'buggy',thunder:'muscle',viper:'sport',phantom:'sport',aurora:'sport',lynx:'sport',marlin:'muscle',
 falcon:'sport',talon:'sport',vesper:'sport',onyx:'viscount',volt:'sport',scout:'sport',
 banshee:'muscle',zenith:'sprint',riviera:'sport',apex:'sprint'}
for(let [id,[name,w,l,mass,speed,accel,brake,yaw,grip,offroad,armor,paint,label]] of Object.entries(types))
  autos[id]={name,w,l,mass,speed,accel,brake,yaw,grip,offroad,armor,paint,label,tanker:id==='tanker',cls:classes[id]||'car',kind:kinds[id]||classes[id]||(units.includes(id)||id==='taxi'||id==='bus'?label:id)}
// How each kind of car handles (driving.md: "give each car a reason to exist"), on top of its numbers above:
//   limit  how fast it can slide sideways (m/s) before the tyres start to let go
//   slide  how much grip is left past that (1: none lost - forgiving; low: a sharp breakaway)
//   turn   its turning circle at low speed (over 1: tighter)
//   sway   its suspension: how far it leans and pitches, and how slowly it settles (over 1: softer)
//   dirt   its grip off the tarmac (gravel, grass, sand, mud), over what its off-road number gives it
export const HANDLING={
 sport:{limit:5.5,slide:.82},mini:{limit:4.6,slide:.78,turn:1.3},pickup:{limit:4.2,slide:.8,sway:1.8,dirt:1.3},
 sedan:{limit:5,slide:.78},van:{limit:4,slide:.82,sway:1.45},truck:{limit:4.2,slide:.8,sway:1.6,dirt:1.25},
 buggy:{limit:4.4,slide:.75,turn:1.15,sway:1.5,dirt:1.35},
 tanker:{limit:3.4,slide:.86,sway:1.9,dirt:1.1},viscount:{limit:5.6,slide:.6},sprint:{limit:6.8,slide:.44},muscle:{limit:4.6,slide:.52},hypercar:{limit:7.6,slide:.42},
 // TRACKS, not tyres. Six tonnes on steel: it will not slide at all (a very low limit with nothing left past
 // it), the hull barely leans, and the ground makes no difference to it - the dirt figure is what lets it go
 // over country at the same speed it does a road, which is the whole point of the thing.
 tank:{limit:2.2,slide:.1,turn:.72,sway:.55,dirt:1.6,top:17},
 'gold edition':{limit:7.2,slide:.48}}
// THINGS ON THE MAP THAT ARE VEHICLES, drawn as scenery. Robert's rule: "we need to give the user the ability to
// interact with any vehicles or planes on the map" - so a world item that DEPICTS a vehicle is one, and game.js
// parkTick() puts the real thing where the prop stood. The key is the world item's type, the value the model it
// is; add a line here and that piece of scenery becomes a vehicle everywhere it is placed, with no other change.
export const PROP_VEHICLES={tank:'tank'}
const handling=p=>HANDLING[p.label?.toLowerCase()]||HANDLING[p.kind]||{}
// Seconds to empty the turbo bar flat out, and seconds to fill it from empty - Robert's numbers: ten
// seconds of boost, twenty to earn it back. The gap between them is the whole feel of it. The bar is
// shown as 0-10, which is why the drain is ten: one second of holding it is one off the gauge.
export const TURBO_DRAIN=10, TURBO_FILL=20
export function car(id,who,model,x,y,a=0,v=0,paint){
 const p=autos[model],r=p.w*.49
 return {id,who,model,p,x,y,a,v,r,ext:p.l*.5-r,paint:paint||p.paint,vx:v*Math.sin(a),vy:v*Math.cos(a),z:0,vz:0,
 forward:v,gas:0,brake:0,steer:0,omega:0,spin:0,lean:0,pitch:0,drift:0,hp:100,hit:0,flip:0,wet:0,air:0,
 stuck:0,reverse:0,think:0,age:0,nextJump:0,ctrl:{turn:0,gas:0,brake:0},state:'Driving',cop:who==='police'||units.includes(model),
 // turbo: `turbo` is the bar, 0..1, and `boost` is how hard it is firing right now (eased, so the
 // thrust and the flames come up and die away instead of snapping). Every car has one.
 turbo:1,boost:0,
 // counts down from a landing: while it runs, nothing flings the car again (see ramp() in game.js)
 settle:0}
}
// ================================================================================ THE SUSPENSION RIG
// HOW FAR A CAR LEANS, written once for every vehicle in the world so the player's car and the police
// car beside it obey the same law.
//
// Robert's reference, off a video of what makes a blocky driving game look real: "the car leans into
// every drift". It did not. Two separate things were stopping it:
//
//  1. The roll was driven by -omega*f - the CENTRIPETAL term alone. That is the whole cornering force
//     only while the tyres are gripping. In a slide the rear axle is scrubbing several tonnes of
//     lateral speed away and the nose is usually pointing back out of the corner under countersteer,
//     so omega FALLS while the force RISES. `a.latAcc` (above, in move) is the force the tyres are
//     really making, measured rather than modelled.
//  2. ...and then a slide was explicitly damped OUT of the picture: the old line multiplied the whole
//     thing by (1 - .27*slideMix), so going sideways took a QUARTER OFF the lean. Measured on seed
//     413, a 42 mph handbrake drift leaned 3.79 degrees and was drawn at 3.0 (feel.js suspension()
//     scales it by .8). That is a cube sitting flat on the road.
//
// ROLL_GAIN is radians of body roll per m/s^2 of lateral acceleration. 0.0048 is 4.6 degrees per g,
// which is an ordinary road car on its springs - real ones run 3 to 7 - against the 1.5 degrees per g
// the old centripetal line worked out to. It is deliberately not the 8 or 10 a game showing off would
// use, because this car has to stay inside its own wheel arches (see ROLL_MAX).
export const ROLL_GAIN=.0048
// AND THE CEILING, which is not a matter of taste. three.js draws the body banked about its own
// centre and lifts each wheel back onto the road by bank*trackHalf (third.js), so the OUTER SILL
// drops by about half the track times the angle. The lowest body in the game floats 0.26 m over the
// road on a 0.42 m tyre with a 0.93 m half-track, so 0.20 rad of roll puts the sill 0.096 m clear and
// anything much past 0.25 has the car grinding its own door along the tarmac. tools/feel.mjs holds
// 0.25 as the hard limit; the spring in feel.js body() overshoots a step by about 13%, so the TARGET
// may not pass 0.22. A softly sprung van still leans further than a sports car - `sw` is its own sway
// - it simply may not lean through the floor.
export const ROLL_MAX=.2
// HOW FAR THIS PARTICULAR CAR MAY LEAN. ROLL_MAX is the ceiling over the whole fleet; this is the
// one that stops a given body touching down, and it is worked out from the car rather than written
// per vehicle (AGENTS.md: never write a rule for one thing).
//
// three.js banks the body about its own centre and lifts each wheel back onto the road, so the
// OUTER SILL drops by about half the track times the angle. The floor of a body sits at r - .16
// over the tarmac, on the same wheel radius third.js carMesh and models-v-cars carShape both work
// out; keep 2 cm of that and the rest is how far the sill may fall. Two things then stand between
// this number and what is drawn, and both are undone here rather than hoped about: feel.js adds up
// to .031 rad of tyre cue on top, and the spring in feel.js body() overshoots a step by about 13%.
//
// It matters for exactly one shape and that is why it is not a constant: the tanker is as wide as a
// truck and as low as a saloon, so a ceiling that keeps a sports car clear puts the tanker's sill
// 3 cm INTO the road. It leans 9.5 degrees where a truck leans 11.5.
export function rollCeiling(p){
 const r=p.kind==='truck'?.61:p.kind==='van'?.48:.42
 const drop=Math.max(0,r-.16-.02)
 const reach=Math.max(.3,p.w*.47)
 return Math.min(ROLL_MAX,Math.max(.06,(Math.asin(Math.min(1,drop/reach))-.031)/1.13))
}
export const rollTarget=(a,sw)=>{
 const cap=a.rollCap??=rollCeiling(a.p)
 return clamp(-(a.latAcc||0)*ROLL_GAIN*sw,-cap,cap)
}
// ================================================================================== THE CRASH RIG
// HOW HARD A CAR HAS TO BE HIT IN THE SIDE BEFORE IT GOES OVER, in metres per second of the change
// in ITS OWN sideways speed - divided by the square root of its sway, so a soft-sprung van tips
// before a go-kart does.
//
// Robert's reference again: "hit a cop car and it flips". It never did, and nothing was broken - the
// number was simply out of reach. Measured on the machinery as it stood, a player's car hitting a
// stationary patrol car square on the flank:
//
//    18 mph -> 4.2 m/s      45 mph -> 10.8      72 mph -> 17.7      89 mph -> 22.1
//
// against a threshold of 24. 89 mph is past what any road car in the game will do, so the whole
// rig - the launch, the barrel roll, the landing on the roof - was unreachable in a car-to-car
// crash and only ever fired off a mine (tools/mines.mjs). 11 puts it at about 50 mph square on,
// which is a SMASH and not a shunt: the figure is multiplied by how square the hit was, so a
// glancing blow at any speed and a nose-to-tail shunt at every speed still leave it on its wheels.
// tools/carflip.mjs holds both ends of that.
export const ROLL_OVER=11
// How fast a car has to be sliding ALONG whatever it is touching before the metal throws sparks, in
// m/s. 4 is a fast walk: below it you are parking against a kerb, above it you are grinding.
export const SCRAPE_FLOOR=4
// (rain - sky.js, set each frame by main.js: the tarmac's a little slippery when it's wet; grass and dirt no worse)
export let WET=0
export const setWet=k=>{WET=k}
export const traction={road:1,bridge:1,stone:.93,grass:.63,gravel:.76,dirt:.67,rock:.34,ford:.48,sand:.5,mud:.41,water:.27,snow:.56,ice:.19,lava:.45}
// Dry road target in m/s. Everything on four wheels is brought up to at least 44 - the game is a chase and a
// saloon that cannot keep up is no fun - unless its handling declares a `top` of its own. The tank does: six
// tonnes on tracks does about sixty on a road and nothing is gained by letting it do a hundred and sixty.
export const roadLimit=p=>(HANDLING[p.label?.toLowerCase()]||HANDLING[p.kind])?.top
 ?? (p.cls==='car'?Math.max(44,44+(p.speed-24)*.47+(p.accel-7)*.12):p.speed)
// Signed bias at road speed, shared with the damage readout.
export function steeringBias(a){
 const wheel=a.lostWheel||a.flat
 return (a.rackDamage||0)*.081+(wheel?(wheel[0]==='L'?-1:1)*(wheel[1]==='F'?.046:.022):0)
}
export function move(a,cmd,ground,h=step){
 a.age+=h;a.hit=Math.max(0,a.hit-h)
 let {p}=a,s=Math.sin(a.a),c=Math.cos(a.a),f=a.vx*s+a.vy*c,l=a.vx*c-a.vy*s
 // (a.floor: the height of what's under it - a deck up in the air (roads.js, set by game.js) - or 0, the ground)
 const soil=ground==='dirt'?clamp(((a.soak||0)-.14)/.72,0,1):0
 const flood=ground==='ford'?clamp(((a.soak||0)-.28)/.72,0,1):0
 // Match the reflections on the asphalt (third.js uses world x and -y).
 let pool=0
 if(ground==='road'&&a.soak>.08){
  const x=a.x,y=-a.y
  const depth=Math.sin(x*1.7+Math.sin(y*1.2))+Math.sin(y*.79+x*.56)+.34*Math.sin(x*4.7+y*2)
  pool=a.soak*clamp((depth-2.04+.86*a.soak)/.32,0,1)
 }
 const base=traction[ground]-.26*soil-.17*flood-.17*pool*clamp(Math.abs(f)/24,0,1)
 const H=a.hd??=handling(p),fl=a.floor||0,flat=a.z-fl<.04,grip=base*(1-.14*(a.rainGrip??WET)*(ground==='road'||ground==='bridge'?1:ground==='stone'?.6:0)),k=grip+(1-grip)*Math.min(1,p.offroad*(ground==='rock'?.36:ground==='ford'?.55:.72)*(ground!=='road'&&ground!=='bridge'&&ground!=='stone'?H.dirt||1:1))
 a.surface=soil>.66?'mud':ground
 if(a.hp<=0||a.flip>0)cmd={turn:0,gas:0,brake:1,lock:true}
 const hb=cmd.hand&&flat&&Math.abs(f)>2
 const driver=(a.who==='player'||a.who==='legend'||a.who==='police')&&(p.cls==='car'||p.cls==='bike')
 const wheel=a.lostWheel||a.flat,bend=a.rackDamage||0
 const frontFlat=wheel?.[1]==='F',rearFlat=wheel?.[1]==='B'
 const pull=steeringBias(a)*clamp(Math.abs(f)/12,0,1)
 const rubber=driver?tires[a.model]||tires.sedan:null
 let top=driver?roadLimit(p):p.speed
 // TURBO. Held forward while already moving, it empties the bar over about four seconds and gives you
 // a quarter again of top speed and nearly twice the shove to get there; off the throttle it fills
 // back over about fourteen, so it is a thing you spend rather than a thing you hold.
 //
 // It will not re-light under a fifth of a bar. Without that the last drops come back one frame at a
 // time and the car stutters between boosting and not, which feels broken rather than empty.
 if(driver){
  const can=a.hp>0&&!a.flip&&(a.forward??a.v)>4.5
  const want=can&&!!cmd.boost&&(a.boost>.05?a.turbo>.004:a.turbo>.2)
  a.turbo=clamp((a.turbo??1)+(want?-h/TURBO_DRAIN:h/TURBO_FILL),0,1)
  a.boost=smooth(a.boost||0,want?1:0,h*(want?9:4.5))
  top*=1+.26*a.boost
 }else a.boost=0
 const tune=driver?profile(p):null
 const counter=driver&&f>0&&l*cmd.turn>0&&Math.abs(l)>1.7
 const fast=clamp((Math.abs(f)-19)/22,0,1)
 // Roll the tires back into grip after releasing the handbrake.
 if(driver)a.slideMix=smooth(a.slideMix||0,hb?1:0,h*(hb?18:counter?15:8))
 const feel=driver?clamp(1.15-p.mass*.1,.72,1.12):1
 const input=driver?cmd.turn*(1-.25*fast*(1-Math.abs(cmd.turn))):cmd.turn
 const rack=driver?(counter?29:cmd.turn?16*feel*tune.rack*(1-.24*fast):22):cmd.turn?13:18
 a.steer=smooth(a.steer,clamp(input*(1-.12*Math.abs(bend))+pull,-1,1),h*rack)
 a.gas=smooth(a.gas,cmd.brake>0?0:cmd.gas,h*13);a.brake=smooth(a.brake,cmd.brake,h*20)
 let acc=0
 if(flat){
  if(cmd.brake>.02){
   if(f>.28||cmd.lock)acc=-Math.sign(f)*Math.min(Math.abs(f)/h,p.brake*cmd.brake*(wheel?.77:1))
   else acc=-p.accel*.75*cmd.brake*clamp(1+f/11,0,1)
  }else if(a.gas>.015)acc=a.gas*(f<-.25?p.brake:p.accel*(1-(f/top)**2)+(driver?(.56+.00165*f*f)*clamp(f/18,0,1):0))
  const patch=driver?contact(a,rubber,f,l,k,hb,cmd.turn,h):null
  if(driver&&acc>0&&f>=0)acc*=patch.power*(1-.56*a.loose)
  if(driver&&a.clutch>0&&acc>0&&f>0)acc*=1-.36*Math.sin(Math.PI*a.clutch/a.shiftLength)
  if(driver&&a.tunedUntil>a.age&&acc>0)acc*=1.2
  if(driver&&a.boost>.01&&acc>0&&f>=0)acc*=1+.92*a.boost
  if(hb)acc=driver?acc*.65-Math.sign(f)*3.8:acc*.51-Math.sign(f)*5
  // Loose stones roll under braking. Wet slabs coast, while mud and water
  // resist motion even with the throttle closed. All forces oppose travel.
  const roadTyre=1-Math.min(1,p.offroad)
  if(ground==='gravel'&&acc*f<0)acc*=.63+.17*p.offroad
  const sink=ground==='mud'?.95:ground==='rock'?.055:ground==='ford'?1.12+flood*.95:
   ground==='gravel'?.27:ground==='dirt'?.46+.49*soil:.65
  const drag=(wheel?Math.min(Math.abs(f)*.14,a.lostWheel?3.6:2.1):0)+.56+.00165*f*f+(1-k)*Math.abs(f)*sink
  f+=acc*h*k;f-=Math.sign(f)*Math.min(Math.abs(f),drag*h)
  const aim=(frontFlat?.73:1)*a.steer*p.yaw*Math.sign(f)*clamp(Math.abs(f)/5,0,1)*(1-.51*clamp(Math.abs(f)/39,0,1))*(hb?(driver?1.39*tune.yaw:1.59):1)*(.82+.18*k)*(1+((H.turn||1)-1)*(1-clamp(Math.abs(f)/22,0,1)))
  const response=driver?(counter?19:hb?9.5:13*tune.rack):hb?8:11
  // Bleed yaw when the wheel is released or the car starts to rotate
  // beyond its travel direction. Leave the steering in the driver's hands.
  const angle=Math.atan2(Math.abs(l),Math.max(1,Math.abs(f)))
  // Rear lock removes the stabilizing force. With enough lateral speed
  // the chassis keeps rotating while the tires regain grip. Same law for
  // either driver, with no scripted heading change or random spin impulse.
  const lock=driver&&hb&&!counter?clamp((angle-.35)/.28,0,1)*clamp((a.v-13)/9,0,1)*Math.abs(a.steer):0
  const skid=a.rearLock=driver?smooth(a.rearLock||0,lock,h*(lock>(a.rearLock||0)?9:counter?9:3)):0
  const limit=driver&&!counter?1-.64*(1-skid)*clamp((angle-.48)/.68,0,1):1
  const yaw=driver?aim*patch.nose*(1-.32*a.loose)+(!hb?patch.rot:0):aim
  a.omega=smooth(a.omega,yaw*limit,h*response*(1-.94*skid))
  const d=(a.omega+a.spin)*h,f0=f
  a.a+=d
  f=f*Math.cos(d)+l*Math.sin(d);l=l*Math.cos(d)-f0*Math.sin(d)
  // WHAT THE BODY ACTUALLY FEELS SIDEWAYS, and it is one subtraction rather than a second model of
  // the cornering force. In the body frame a_y = dl/dt + omega*f; the two lines above are exactly
  // the -omega*f of a frame turning under the velocity, so everything the TYRES do to `l` from here
  // on IS the lateral acceleration, in m/s^2, with its own sign. `lRot` is l the instant before they
  // act (physics.js rollTarget below reads the result).
  //
  // Why it matters: the body roll used to be -omega*f, the centripetal term alone. That is right for
  // a car going round a corner on its tyres and WRONG for one that is sliding, where most of the
  // force is the rear axle scrubbing its lateral speed away and omega has usually fallen back under
  // countersteer. Measured in the running game on seed 413, a handbrake drift at 42 mph: -omega*f
  // said 32.9 m/s^2 and the tyres were making 56.1. The car leaned a third of what it was doing.
  const lRot=l
  // (sideways: the tyres hold it in - past the car's limit they let go, by how much its handling says)
  const over=H.limit?1-(1-H.slide)*clamp((Math.abs(l)-H.limit)/2.5,0,1):1
  const bite=driver?(counter?(hb?.53:1.1+.89*patch.release):1-(1-.205*tune.rear)*a.slideMix):hb?.185:1
  if(driver&&f>3){
   // Turn the velocity vector back toward the nose. Scrub only part
   // of its lateral energy on a balanced slide, more beyond the peak.
   const slip=Math.atan2(l,f),loose=a.loose
   // On dry loose soil the rear digs out under power. Lift to hook up.
   const dig=ground==='dirt'&&!counter?a.gas*(.24+.44*roadTyre)*(1-soil):0
   const rate=p.grip*k*bite*over*(1-dig)
   const restore=(rearFlat?.62:1)*(hb?rate:rate+(2.22*rubber.bite*k-rate)*loose)*(1-.97*skid)
   const next=slip*Math.exp(-restore*h)
   const loss=.42-.28*loose+.58*clamp((Math.abs(slip)-.49)/.45,0,1)
   const speed=Math.hypot(f,l)*Math.exp(-h*(loss*restore*Math.sin(slip)**2+(hb?.22:0)))
   f=speed*Math.cos(next);l=speed*Math.sin(next)
  }else l*=Math.exp(-p.grip*k*bite*over*h*(1-.9*skid))
  // Smoothed at about a twentieth of a second: a per-step figure off a 120 Hz integrator steps
  // around by a few m/s^2 and a spring fed the raw number buzzes. Every vehicle keeps it, so a
  // police car leans into its corners by the same law the player's does.
  a.latAcc=smooth(a.latAcc||0,(l-lRot)/h,h*22)
  a.drift=smooth(a.drift,Math.abs(l),h*(driver?12+9*patch.release:12));a.spin*=Math.exp(-4*h)
  s=Math.sin(a.a);c=Math.cos(a.a)
  a.vx=f*s+l*c;a.vy=f*c-l*s
 }else{
  // off the ground there is no tyre making a sideways force, so the body comes back to level
  a.latAcc=(a.latAcc||0)*Math.exp(-h*6)
  if(driver){a.rearLock=0;a.catchTime=0;a.loose=(a.loose||0)*Math.exp(-h*6)}
  a.a+=h*(a.omega+a.spin);a.omega*=Math.exp(-h*1.36);a.spin*=Math.exp(-h*1.2)}
 a.v=Math.hypot(a.vx,a.vy)
 const cap=driver?Math.max(46,top+2):46
 if(a.v>cap){a.vx*=cap/a.v;a.vy*=cap/a.v;a.v=cap}
 // (how much it's sliding, 0..1 - filtered for smoke, skid marks and the
 //  controller's buzz: main.js, game.js, rubber.js)
 a.slip=flat?clamp((a.drift-1.3)/3.6,0,1)*clamp(a.v/8,0,1):0
 const sw=(H.sway||1)*(driver?rubber.travel:1)
 a.forward=f
 // WEIGHT ON A HILL, on top of the weight under acceleration. Standing on a grade the car's own weight
 // sits on the downhill springs: nose up on a climb, nose down on a descent. `tgrade` is the smoothed
 // grade under the wheels (crestLift keeps it), so this is the hill and never a bump. It is a degree or
 // so at 10% - small on purpose, because the car is ALREADY tilted with the road by tpitch and this is
 // only the suspension's share of it - and feel.js drivingSound reads the same angle, so the engine
 // sounds like it is working on the way up without a line anywhere that knows about hills.
 const sag=flat?clamp((a.tgrade||0)*.18*sw,-.05,.05):0
 if(driver){
  body(a,flat?rollTarget(a,sw):0,sag+(flat?clamp(acc*.0048*sw,-.115,.09):0),tune.hz/Math.sqrt(sw),h)
 }else{
 a.lean=smooth(a.lean,flat?rollTarget(a,sw):0,h*7/sw)
 a.pitch=smooth(a.pitch,sag+clamp(acc*.0048*sw,-.12*sw,.09*sw),h*8/sw)
 }
 // IN THE AIR you had no steering at all: the grip block above only runs when the wheels are down, so
 // a car that got flung kept whatever spin it left with and you watched it land however it liked.
 // That is most of why a bounce felt uncontrollable. A quarter of the authority you have on the road
 // is enough to straighten up for the landing without letting anyone fly the car.
 // IN THE AIR you had no steering at all: the grip block above only runs with the wheels down, so a
 // car that got flung kept whatever spin it left with and you watched it land however it liked. That
 // is most of why a bounce felt uncontrollable.
 //
 // Two separate things, and they are gated differently on purpose. The SPIN DAMPING always applies -
 // it only ever bleeds rotation you did not ask for, and it leaves the racing line untouched (the
 // legend races deviate 6/3/2 m with it, exactly as without). The STEERING waits until you have been
 // off the ground a quarter of a second, so the constant small hops of a bumpy course are unchanged
 // and the line through a race is the line it always was - but a mine or a ramp, which puts you up
 // for most of a second, hands you the car back.
 if(driver&&!flat&&a.hp>0&&!a.flip){
  a.omega*=1-.55*h
  if(a.who==='player'&&a.air>.25)a.omega+=cmd.turn*1.4*h
 }
 a.x+=a.vx*h;a.y+=a.vy*h;a.vz-=18*h;a.z+=a.vz*h
 if(a.settle>0)a.settle=Math.max(0,a.settle-h)
 if(a.flip>0&&(a.flip+=h*(a.flipRate||6.8))>=tau)a.flip=0
 if(a.z<=fl||a.deck&&a.z<=fl+.45&&a.vz<.5){
  a.z=fl;const drop=-Math.min(0,a.vz);a.vz=0;let t=a.air;a.air=0
  // LANDING. `settle` counts down from the moment the wheels are back on, and two things read it:
  // a kerb or a ramp will not fling you again while it runs (game.js), which is what stopped the car
  // pogoing down a street, and the suspension is still compressed, which is what makes it look like
  // a landing rather than a car teleporting onto the road.
  //
  // A hard landing also scrubs a little speed - the wheels take that hit, not the road - and the
  // harder it was, the longer it takes to gather yourself.
  if(t>.08){
   a.settle=Math.min(.55,.16+drop*.028)
   if(drop>6)a.v*=1-Math.min(.14,(drop-6)*.012)
   a.pitch=(a.pitch||0)-Math.min(.1,drop*.009)
  }
  return t>.1?t:0
 }
 a.air+=h;return 0
}
// ---------------------------------------------------------------- flight
// A helicopter: W lifts off and flies it forward (it climbs to 14 m, over every roof); S slows it, and held when
// slow it comes down to land. A/D turn it. Wrecked, it falls.
export const CRUISE=14
export function heli(a,cmd,h){
 a.age+=h;a.hit=Math.max(0,a.hit-h);const p=a.p
 // (shot down - city/air.js - it spins down at about 7 m/s: time to jump; otherwise it drops)
 if(a.hp<=0){a.alt=0;if(a.shot){a.vz=smooth(a.vz,-7,h*1.5);a.a+=2.2*h}else a.vz-=18*h}
 else{
  // (a.floor: a roof or a deck it's over - it takes off from there, and lands back on it)
  if(cmd.gas>.1)a.alt=Math.max(CRUISE,(a.floor||0)+8);else if(cmd.brake>.1&&a.v<5)a.alt=0
  a.vz=smooth(a.vz,clamp(((a.alt||0)-a.z)*1.3,-6,6),h*3)
 }
 const fl=a.floor||0
 a.z+=a.vz*h;if(a.z<=fl){a.z=fl;if(a.vz<-9&&a.hp>0)a.hp=0;a.vz=Math.max(0,a.vz)}
 const air=a.z>fl+1.2,s=Math.sin(a.a),c=Math.cos(a.a)
 a.omega=smooth(a.omega,cmd.turn*p.yaw*(air?1:.35),h*5);a.a+=a.omega*h
 const thrust=air&&a.hp>0?cmd.gas*p.accel-cmd.brake*p.accel*.9:0
 a.vx+=s*thrust*h;a.vy+=c*thrust*h
 const k=Math.exp(-(air?.55:5)*h);a.vx*=k;a.vy*=k
 a.v=Math.hypot(a.vx,a.vy);if(a.v>p.speed){a.vx*=p.speed/a.v;a.vy*=p.speed/a.v;a.v=p.speed}
 a.forward=a.vx*s+a.vy*c;a.gas=cmd.gas;a.brake=cmd.brake;a.drift=0
 a.lean=smooth(a.lean,clamp(-a.omega*.06,-.2,.2),h*5);a.pitch=smooth(a.pitch,clamp(thrust*.006,-.1,.12),h*4)
 a.rotor=(a.rotor||0)+h*(a.z>fl+.05||cmd.gas>.1?32:a.rotor>0?6:0)
 a.x+=a.vx*h;a.y+=a.vy*h
 return 0
}
// A plane: W opens the throttle, S closes it (and brakes on the ground). Past 26 m/s it lifts and climbs to 22 m;
// below 18 it sinks. A/D bank it round. Touch down gently or it's a wreck.
export function plane(a,cmd,h){
 a.age+=h;a.hit=Math.max(0,a.hit-h);const p=a.p
 a.thr=a.hp>0?clamp((a.thr||0)+(cmd.gas-cmd.brake*1.2)*.9*h,0,1):0
 const ground=a.z<=.02
 let f=a.forward||0
 f+=(a.thr*p.accel*(1-(f/p.speed)**2)-(.4+.0011*f*f))*h
 if(ground&&cmd.brake>.1)f-=p.brake*cmd.brake*h
 f=Math.max(0,f)
 // (throttle back and it comes down at a gentle 3 m/s or so, whatever its speed: land it with S held)
 if(a.hp<=0){if(a.shot)a.vz=smooth(a.vz,-7,h*1.5);else a.vz-=18*h}     // (shot down: it glides down, city/air.js)
 else if(f>26&&a.thr>.4)a.vz=smooth(a.vz,clamp((f-26)*.5,0,7)-(a.z>22?(a.z-22)*.8:0),h*2)
 else if(!ground)a.vz=smooth(a.vz,f>26?-(.4-a.thr)*8:-(26-f)*.55-1.5,h*2)
 else a.vz=0
 if(!ground&&cmd.brake>.1)f-=3*cmd.brake*h
 a.z+=a.vz*h
 if(a.z<=0){if(a.vz<-7||a.hp<=0&&!ground){a.hp=0;f*=.3}a.z=0;a.vz=0}
 const air=a.z>.6
 a.omega=smooth(a.omega,cmd.turn*(air?p.yaw:p.yaw*.7*clamp(f/6,0,1)),h*(air?2.5:6));a.a+=a.omega*h
 a.forward=f;a.vx=f*Math.sin(a.a);a.vy=f*Math.cos(a.a);a.v=f;a.gas=a.thr;a.brake=cmd.brake;a.drift=0
 a.lean=smooth(a.lean,air?clamp(-a.omega*.35,-.5,.5):0,h*3);a.pitch=smooth(a.pitch,air?clamp(a.vz*.03,-.15,.2):0,h*3)
 a.prop=(a.prop||0)+h*(4+a.thr*40)
 a.x+=a.vx*h;a.y+=a.vy*h
 return 0
}
// Three overlapping discs per body, resolved against vehicles or solid footprints.
export function resolve(a,b){
 const dyn=!!b.p,s=Math.sin(a.a)*a.ext,c=Math.cos(a.a)*a.ext,r=a.r+(dyn?b.r:0)
 let depth=0,nx,ny,px,py
 for(let i=-1;i<=1;i++){
  let x=a.x+s*i-b.x,y=a.y+c*i-b.y
  for(let j=dyn?-1:0;j<=(dyn?1:0);j++){
   let dx=x-(dyn?Math.sin(b.a)*b.ext*j:clamp(x,-b.w/2,b.w/2)),dy=y-(dyn?Math.cos(b.a)*b.ext*j:clamp(y,-b.l/2,b.l/2))
   let len=Math.hypot(dx,dy),d=r-len
   if(len<.00001){
    if(dyn||b.w*.5-Math.abs(x)<b.l*.5-Math.abs(y)){dx=Math.sign(x)||1;dy=0;if(!dyn)d+=b.w*.5-Math.abs(x)}
    else{dy=Math.sign(y)||1;dx=0;d+=b.l*.5-Math.abs(y)}
    len=1
   }
   if(d>depth){depth=d;nx=dx/len;ny=dy/len;px=x+b.x-a.r*nx;py=y+b.y-a.r*ny}
  }
 }
 if(!depth)return
 const arm=v=>(py-v.y)*nx-(px-v.x)*ny
 const rotation=dyn?a.spin*arm(a)-b.spin*arm(b):0
 const speed=Math.max(0,-((a.vx-(b.vx||0))*nx+(a.vy-(b.vy||0))*ny+rotation))
 return {speed,nx,ny,x:px,y:py,depth}
}
export function impulse(a,b,n,mass=b.p?.mass||Infinity,smash=false){
 const player=!smash&&(a.who==='player'&&a.p.cls==='car'||b.who==='player'&&b.p?.cls==='car')
 const bounce=player?.08+.1*clamp(n.speed/25,0,1):.23
 // At an offset contact some of the impulse turns the bodies. Include
 // the same moment arms in the closing speed, effective mass and yaw.
 const arm=v=>(n.y-v.y)*n.nx-(n.x-v.x)*n.ny
 const invI=v=>12/(v.p.mass*(v.p.w**2+v.p.l**2))
 const angular=b.p?arm(a)**2*invI(a)+arm(b)**2*invI(b):0
 const k=1/(1/a.p.mass+1/mass),j=n.speed*(1+bounce)/(1/k+angular)
 function apply(v,sign){
  let x=n.nx*sign,y=n.ny*sign,m=v.p.mass
  if(!smash){v.x+=x*n.depth*k/m;v.y+=y*n.depth*k/m}
  v.vx+=j*x/m;v.vy+=j*y/m
  v.spin=clamp(v.spin+sign*arm(v)*j*(b.p?invI(v):.079/m),-3.4,3.4)
  if(player&&v.who==='player'&&n.speed>3){
   const kick=Math.min(1.5,j/m*.09)
   v.rollV=clamp((v.rollV||0)+kick*(x*Math.cos(v.a)-y*Math.sin(v.a)),-2,2)
   v.pitchV=clamp((v.pitchV||0)+kick*(x*Math.sin(v.a)+y*Math.cos(v.a)),-2,2)
   v.springV=Math.max(-2,(v.springV||0)-kick*.6)
  }
  // METAL GRINDING ALONG SOMETHING, which is a different event from hitting it and the game had no
  // record of either. A crash is the CLOSING speed, and game.js damage() ignores anything under
  // 7.25 m/s of it - so scraping a wall, a barrier or another car's flank threw nothing at all, at
  // any speed, because a scrape has almost no closing speed by definition. What it has is speed
  // ALONG the contact: the normal is (x,y), so (-y,x) is the face being rubbed.
  //
  // Nothing is drawn here - physics draws nothing. This leaves the rub where whatever is running
  // the effects can find it, and dynamics.js scrape() takes it, empties it and makes the sparks.
  const rub=Math.abs(v.vx*-y+v.vy*x)
  if(v.p.cls==='car'&&rub>SCRAPE_FLOOR&&!v.air)
   v.rub={x:n.x,y:n.y,z:v.z||0,k:Math.min(1,(rub-SCRAPE_FLOOR)/14)}
  const lateral=j/m*Math.abs(x*Math.cos(v.a)-y*Math.sin(v.a))
  const threshold=ROLL_OVER/Math.sqrt(v.hd?.sway||1)
  if(v.p.cls==='car'&&lateral>threshold&&v.z===(v.floor||0)&&!v.flip){
   v.flip=.001;v.z+=.07;v.vz=clamp(6.6+(lateral-threshold)*.15,6.6,9)
   v.flipDir=x*Math.cos(v.a)-y*Math.sin(v.a)<0?-1:1
   v.flipRate=tau*9/v.vz
  }
 }
 apply(a,1);if(b.p)apply(b,-1)
 return j
}

// ---------------------------------------------------------------- ramps
// A ramp is a low FOUR-SIDED mound: it slopes up from every edge to a small flat lip on top, so you
// can take it head on, from behind, or from either side.
//
// It used to be a tent - sloped along y, with two sheer triangular walls along x. Driving at one of
// those walls did not stop you (a ramp is not a solid block): it snapped the car a metre and a half
// into the air with no climb at all, which is a wall dressed up as a ramp. Robert: "lets make the
// ramps have diagnol walls on all 4 sides not just the 2."
//
// city/models.js DRAWS this surface and game.js RIDES it, so the formula lives here once and both
// read it. tools/ramps.mjs samples the triangles models.js paints against rampTop() and fails if the
// two ever part company, which is the only way a ramp can lie to the player about where its sides are.
export const RAMP_LIP=.18                      // the flat top, as a fraction of each half-extent
// TWO SIDES SLANTED, TWO ENDS STEEP. Robert, a third time: "bring back the old ramp design where its
// two sides slanted not 4."
//
// The two-sided tent is the shape he wants and it is also the shape this file threw away, because its
// ends were SHEER: a ramp is not a solid block, so driving at one did not stop the car, it snapped it
// a metre and a half into the air with no climb at all. Handing that back would be handing back the
// bug with the shape.
//
// So the tent is a tent to look at and continuous to drive on. The two faces along the jump's own axis
// are the long slopes you take it on, at 0.61 m per metre on a 5.9 m ramp. The two across it rise over
// the last 42% of their half-extent - about twice the gradient, which from the car reads as an upright
// end - and are still a SURFACE, not a step. The rule that made the four-sided mound safe is the one
// rule that does not change, and tools/ramps.mjs still holds it: no vertical step anywhere round the
// rim. That rule was never about how many sides slope. It was about not promising a wall and
// delivering a teleport.
export const RAMP_CHEEK=.58                    // the steep ends: twice the slope of the sides, measured
const rampFace=(d,half,flat)=>Math.max(0,Math.min(1,(half-Math.abs(d))/(half-flat)))
// which way a jump is taken: the axis it was laid along, or its longer side when nobody said
export const rampAxis=o=>o.ax||(Math.abs(o.jx||0)>Math.abs(o.jy||0)?'x':Math.abs(o.jy||0)>0?'y':(o.w>=o.l?'x':'y'))
// the flat-top fraction for each axis of one ramp: gentle along it, steep across it
export function rampLips(o){
 const ax=rampAxis(o)==='x'
 return [ax?RAMP_LIP:RAMP_CHEEK, ax?RAMP_CHEEK:RAMP_LIP]
}
// the height of a ramp's surface at (dx, dy) from its centre - 0 at every edge, o.h on the lip
export function rampTop(o,dx,dy){
 const hw=o.w/2,hl=o.l/2
 const [lx,ly]=rampLips(o)
 return o.h*Math.min(rampFace(dx,hw,lx*hw),rampFace(dy,hl,ly*hl))
}
// How fast that surface rises under something crossing it: the gradient of whichever face it is on
// times its speed along that face's axis. Flat on the lip, and negative on the way down - which is
// how a ramp lets go of you.
export function rampClimb(o,dx,dy,vx,vy){
 const hw=o.w/2,hl=o.l/2,[lx,ly]=rampLips(o),fx=lx*hw,fy=ly*hl
 const kx=rampFace(dx,hw,fx),ky=rampFace(dy,hl,fy)
 if(kx>=1&&ky>=1)return 0
 return kx<ky?-Math.sign(dx)*vx*o.h/(hw-fx):-Math.sign(dy)*vy*o.h/(hl-fy)
}
// Ride one. Called for each ramp near the car: it plants the car on the surface and gives it the lift
// the slope under its nose is worth. The nose is whichever end of the car meets the slope first, which
// is the back of it when you are reversing up one.
export function rampRide(a,o){
 const hw=o.w/2,hl=o.l/2,dx=a.x-o.x,dy=a.y-o.y
 if(Math.abs(dx)>hw+a.ext||Math.abs(dy)>hl+a.ext)return
 const fwd=Math.sign(a.vx*Math.sin(a.a)+a.vy*Math.cos(a.a)||1),lead=a.p.l*.32*fwd
 const nx=Math.max(-hw,Math.min(hw,dx+Math.sin(a.a)*lead)),ny=Math.max(-hl,Math.min(hl,dy+Math.cos(a.a)*lead))
 const surf=rampTop(o,nx,ny)
 if(surf<=0)return                              // the nose is past a corner, alongside it, not on it
 if(a.z>surf+.6)return                          // flying over it
 a.z=Math.max(a.z,surf)
 a.ramped=o
 const climb=rampClimb(o,nx,ny,a.vx,a.vy)
 if(climb>0&&!(a.settle>0))a.vz=Math.max(a.vz,climb)
}
// Has the car just gone off one of the four lips? OUTWARD only: arriving at a lip is not leaving by
// it, and the old y-only test could not tell the difference - touching the north edge of a ramp handed
// you 3 m/s of lift for nothing. It also forgets a ramp the car merely drove past, so nothing
// downstream (dynamics.js) goes on thinking the car is still on one.
export function rampOff(a){
 const o=a.ramped;if(!o)return false
 const dx=a.x-o.x,dy=a.y-o.y,hw=o.w/2,hl=o.l/2
 if(Math.abs(dx)>hw&&Math.sign(dx)*a.vx>0||Math.abs(dy)>hl&&Math.sign(dy)*a.vy>0)return true
 if(Math.abs(dx)>hw+a.ext+a.r||Math.abs(dy)>hl+a.ext+a.r)a.ramped=null
 return false
}

// ---------------------------------------------------------------- the ground under the wheels
// WHAT THE CAR RIDES ON. Three things decide whether the geography is FELT rather than merely seen,
// and all three used to be worked out from ONE terrain sample taken under the middle of the car:
//
//   the way it sits      pitch and roll on the slope (third.js draws it, cockpit.js looks through it)
//   gravity              downhill it gathers speed, uphill it loses it, across a camber it drifts
//   leaving the ground   a crest taken fast enough that gravity cannot hold the wheels on it
//
// One sample under the middle is the wrong place to take any of them. The ground is drawn and driven
// on as 4 m triangles (terrain.js ground(): each cell split corner to corner), so its HEIGHT is
// continuous but its SLOPE steps at every triangle edge - seven and a half of them a second at 30 m/s.
// A real car cannot feel that step: it stands on two axles about 2.8 m apart and a track about 1.7 m
// wide, and that span averages the facets out before the body ever hears about them. Four samples
// under the WHEELS cost exactly what slope() cost (it is four samples of its own) and they are the
// difference between a road with hills on it and a road paved with facets.
//
// GEOGRAPHY.md's rule - elevation is not roughness - is enforced right here. Every one of these three
// reads a span, not a point, so making the world hillier adds elevation to all three and roughness to
// none of them.
export const GROUND_PULL=9   // gravity along the surface, ACROSS the car: the camber drift. Unchanged.
export const CLIMB_PULL=14   // ...and ALONG it. A hill you can see has to be a hill you feel in the
                             // throttle, and this is the component that costs nothing to steer
                             // against - so it is the one that grew. The cross component is what you
                             // fight at the wheel, and a road you have to fight is the one thing
                             // ordinary driving must never become.
export const SEPARATE=18     // the fall rate move() integrates: what a crest has to beat to throw you
export const CHORD=6         // metres of travel the grade is smoothed over before curvature is read

// Where the wheels are and what the ground does under them. `gnd` is the height field and `G` the
// height under the middle, which the caller has already sampled. A body with no `p` (a walker) gets
// the 1.5 m span slope() used to use, so nothing about it changes.
//
//   pitch, roll   the contact plane, in radians, in the same sense game.js has always used
//   grade, cross  its gradient along the car and across it
//   lift          how far the axles sit ABOVE the point under the middle. Positive in a dip, zero
//                 over a crest. This is what a crowned, rutted, rolling road gives the suspension to
//                 breathe on, and dynamics.js ride() is the only thing that reads it.
// THE POSE IS WRITTEN INTO ONE SHARED OBJECT, NOT A FRESH ONE PER CALL, and the object version is
// kept because four checks read it.
//
// This is called once per body per step - 120 times a second for every car in the world - and its
// four ground samples are the most expensive four questions the simulation asks (tools/simbudget.mjs
// holds the count). The object it used to build was thrown away by the next line in every case: in a
// running game at a phone viewport that is about 6,000 five-field objects a second, on the one path
// `alignment.js` already records a hard-won lesson about. Its note is worth repeating because the
// first version of its memo was SLOWER for exactly this reason: "before adding a cache to a function
// called 90,000 times a second, ask what it will ALLOCATE, not what it will save."
//
// `POSE` is the same trick `alignment.js shiftTo`/`shift` uses - the work writes scalars, and the
// wrapper hands back the pair for callers who want one. The arithmetic below is character for
// character what it was. `axlePose` still returns a fresh object, so tools/ridefeel.mjs,
// tools/notflat.mjs, tools/stuntcam.mjs and tools/rail.mjs are untouched; the game calls
// `axlePoseTo` and reads POSE.
export const POSE={pitch:0,roll:0,grade:0,cross:0,lift:0}
export function axlePoseTo(a,gnd,G){
 const s=Math.sin(a.a),c=Math.cos(a.a)
 const half=a.p?Math.max(.9,a.p.l*.31):.75,wide=a.p?Math.max(.55,a.p.w*.37):.75
 const gf=gnd(a.x+s*half,a.y+c*half),gb=gnd(a.x-s*half,a.y-c*half)
 const gr=gnd(a.x+c*wide,a.y-s*wide),gl=gnd(a.x-c*wide,a.y+s*wide)
 const grade=(gf-gb)/(2*half),cross=(gr-gl)/(2*wide)
 POSE.grade=grade;POSE.cross=cross
 POSE.pitch=Math.atan(grade);POSE.roll=Math.atan(cross)
 POSE.lift=Math.max(0,Math.max((gf+gb)*.5,(gr+gl)*.5)-G)
}
export function axlePose(a,gnd,G){
 axlePoseTo(a,gnd,G)
 return {pitch:POSE.pitch,roll:POSE.roll,grade:POSE.grade,cross:POSE.cross,lift:POSE.lift}
}
// Gravity along the surface, resolved in the car's own frame so the two components can differ.
// Identical to the old `vx -= sx*9*h` when both constants are 9.
export function slopePush(a,grade,cross,h){
 const s=Math.sin(a.a),c=Math.cos(a.a)
 const along=-CLIMB_PULL*grade*h,side=-GROUND_PULL*cross*h
 a.vx+=along*s+side*c
 a.vy+=along*c-side*s
}
// LEAVING THE GROUND. A car stops following the ground when the ground curves away from under it
// faster than gravity can pull it down - v squared over the radius of the crest, against gravity - and
// when it goes it keeps the vertical speed it already had, v times the grade, and arcs.
//
// The rule this replaces asked whether the ground's RATE of climb had dropped by more than 1 m/s since
// the previous frame, which is the speed times the STEP IN SLOPE at a triangle edge: a quantity the
// terrain does not have and the facets do. Measured over 34 straight roads at 30 m/s it threw the car
// off the ground 4.3 times per kilometre, every one of them at a facet edge - while a genuine 150 m
// hill crest, the shape this whole update is built out of, needed a radius under 8 m before the rule
// noticed it. Wrong in both directions at once: it flew the car off the flat and drove it through the
// hills. And it left the ground with the SIZE of that step as its upward speed, so a crest punched the
// car into the air instead of letting it fly off the top.
//
// `grade` is the axle grade from axlePose, already averaged across the wheelbase; this filters it
// again over CHORD metres of travel and reads the curvature off the lag, which for a steady crest is
// exactly 1/R and for a single facet edge is almost nothing. Returns the vertical speed to leave with,
// or null to stay on the ground. The filter re-seeds itself after a quarter of a second off the
// ground rule (a teleport, a deck, a spell indoors), so no caller has to remember to clear it.
export function crestLift(a,grade,v,h){
 const ds=v*h
 if(!(ds>1e-4)){a.tgrade=grade;a.tgradeAt=a.age;return null}
 if(a.tgrade===undefined||a.age-(a.tgradeAt??-9)>.25)a.tgrade=grade
 a.tgradeAt=a.age
 const prev=a.tgrade
 a.tgrade=prev+(grade-prev)*Math.min(1,ds/CHORD)
 const curve=(a.tgrade-prev)/ds                       // 1/R: negative over a crest
 if(v<7||curve>=0||v*v*-curve<SEPARATE)return null
 return Math.max(0,Math.min(v*a.tgrade,v*.6))
}
