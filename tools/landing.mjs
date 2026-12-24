// A car that gets flung should land, settle, and let you drive again.
//
// Robert: "when the car bounces it's hard to control it and it sometimes bounces way too many times in
// a row which makes it unrealistic". Two separate faults behind that, and this holds both shut.
//
// 1. Nothing stopped a kerb flinging the car straight back up the instant it landed, so down a street
//    full of them you never got a wheel down long enough to steer. A landing now buys a `settle`
//    window, and ramp() in game.js will not re-launch inside it.
// 2. The grip block only runs with the wheels down, so IN THE AIR there was no steering at all - the
//    car kept whatever spin it left with and you watched it land however it liked.
import {car,move,autos} from '../city/physics.js'
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const H=1/120
const run=(a,cmd,secs)=>{for(let i=0;i<secs/H;i++)move(a,cmd,'road',H)}
const DRIVE={turn:0,gas:1,brake:0}

// --- a landing leaves a settle window ------------------------------------------------------------
const a=car(1,'player','sedan',0,0,0,24)
run(a,DRIVE,.4)
a.vz=7.5; a.z=.1                       // flung, as a mine does it
run(a,DRIVE,.05)
if(!(a.air>0))fail('the car never left the ground when given 7.5 m/s upward')
for(let i=0;i<4/H&&a.air>0;i++)move(a,DRIVE,'road',H)
if(a.air>0)fail('the car never came back down')
if(!(a.settle>0))fail('landing left no settle window, so a kerb can fling the car straight back up')
if(a.settle>.6)fail('the settle window is '+a.settle.toFixed(2)+'s - long enough to feel like a stall')

// --- and it runs out ------------------------------------------------------------------------------
run(a,DRIVE,.7)
if(a.settle>0)fail('the settle window never expires: the car would be immune to ramps for good')

// --- a hard landing costs more than a gentle one ---------------------------------------------------
const soft=car(2,'player','sedan',0,0,0,24),hard=car(3,'player','sedan',0,0,0,24)
run(soft,DRIVE,.4);run(hard,DRIVE,.4)
soft.vz=3;soft.z=.1;hard.vz=11;hard.z=.1
for(const c of [soft,hard])for(let i=0;i<4/H&&(c.air>0||c.z>.05);i++)move(c,DRIVE,'road',H)
if(!(hard.settle>soft.settle))fail('an 11 m/s drop settles no slower than a 3 m/s one ('+hard.settle.toFixed(2)+' vs '+soft.settle.toFixed(2)+')')

// --- there IS steering in the air, and it is not full authority -------------------------------------
const drift=car(4,'player','sedan',0,0,0,26),turn=car(5,'player','sedan',0,0,0,26)
run(drift,DRIVE,.3);run(turn,DRIVE,.3)
for(const c of [drift,turn])  {c.vz=9;c.z=.1}
const hold=.75
for(let i=0;i<hold/H;i++){move(drift,{...DRIVE,turn:0},'road',H);move(turn,{...DRIVE,turn:1},'road',H)}
const swing=Math.abs(turn.a-drift.a)
if(swing<.02)fail('full steering lock in the air for '+hold+'s turned the car '+swing.toFixed(3)+' rad: there is no air control at all')
if(swing>.9)fail('the car swung '+swing.toFixed(2)+' rad in the air - that is flying it, not straightening it')

// --- a car flung sideways must stop spinning on its own ---------------------------------------------
// Half of "hard to control" is not steering at all: a car that gets clipped into the air keeps its
// spin the whole way down, because the grip block that would have bled it only runs with the wheels
// on the road. With no hands on the wheel the rotation has to decay.
const spun=car(7,'player','sedan',0,0,0,24)
run(spun,DRIVE,.3)
spun.vz=9;spun.z=.1;spun.omega=3
const w0=spun.omega
for(let i=0;i<.67/H;i++)move(spun,{...DRIVE,turn:0},'road',H)
if(Math.abs(spun.omega)>Math.abs(w0)*.33)
 fail('a car flung spinning at '+w0+' rad/s is still at '+spun.omega.toFixed(2)+' after a second in the '
  +'air - the game\u2019s own decay alone leaves 1.20; nothing extra bleeds the spin, so you ride it out however it lands')

// --- air steering is a PLAYER assist, not a gift to the AI ------------------------------------------
// `driver` in physics.js is not "the human": it is player, legend AND police, because they share the
// good handling model. Handing air steering to all of them gave the legend racers a wobble - the race
// check measures the RIVAL's line, and it went from 6 m off centre to 11 before this was gated.
const phys=readFileSync('city/physics.js','utf8')
if(!/a\.who==='player'&&a\.air>[\d.]+\)a\.omega\+=/.test(phys))
 fail('air steering is not gated to the player, so legend racers and police get it too and wander')
const legend=car(6,'legend','sedan',0,0,0,26)
run(legend,DRIVE,.3);legend.vz=9;legend.z=.1
const a0=legend.a
for(let i=0;i<hold/H;i++)move(legend,{...DRIVE,turn:1},'road',H)
if(Math.abs(legend.a-a0)>Math.abs(turn.a-drift.a)*.5)
 fail('a legend racer steers in the air nearly as much as the player does')

// --- the kerb must honour the window ----------------------------------------------------------------
// Asked of WHICHEVER file applies the ramp's climb, not of a named one. This used to grep
// city/game.js; the ramp code then moved to city/physics.js rampRide() with the guard intact, and
// this failed about a pogo that could not happen - a check pinned to a file somebody is free to
// refactor. Find the line that applies climb, wherever it lives, and insist the window guards it.
{
 const {readdirSync}=await import('node:fs')
 const files=readdirSync('city').filter(f=>f.endsWith('.js'))
  .map(f=>['city/'+f,readFileSync('city/'+f,'utf8')])
 const appliers=files.filter(([,src])=>/a\.vz\s*=\s*Math\.max\(a\.vz\s*,\s*climb\)/.test(src))
 if(appliers.length!==1)
  fail('the ramp climb is applied in '+(appliers.length?appliers.map(a=>a[0]).join(' and ')
   :'no file at all')+' - this check can only guard one of them')
 if(!/if\(climb>0&&!\(a\.settle>0\)\)\s*a\.vz\s*=\s*Math\.max\(a\.vz\s*,\s*climb\)/
   .test(appliers[0][1]))
  fail('the ramp climb in '+appliers[0][0]+' is applied without the settle window guarding it, so '
   +'landing on a ramp flings you again the same frame - the pogo')
}

// --- explosions: bigger, and a mine is not the smallest one in the game ------------------------------
const air=readFileSync('city/air.js','utf8')
const puffs=[...air.matchAll(/ puff\(Math\.round\(\d+\*big\),(?:FIRE\[\d\]|'#[0-9a-f]+'),([\d.]+)\*big,[\d.]+\*big,([\d.]+)/g)]
if(!puffs.length)fail('the fireball has no cubes at all')
const r=Math.max(...puffs.map(m=>+m[1])),dur=Math.max(...puffs.map(m=>+m[2]))
if(!(r>=8))fail('the fastest cubes leave at only '+r+' m/s at scale 1 - the fireball would barely spread')
if(!(dur>=1.4))fail('every cube is gone within '+dur+'s')
const mine=+(readFileSync('city/chaos.js','utf8').match(/boom\(g,m\.x,m\.y,0,([\d.]+)[,)]/)||[])[1]
if(!(mine>1))fail('a mine detonating under your car is scale '+mine+' - smaller than an ordinary explosion')

console.log('landing: settle '+ (a.settle===0?'expires':'') +' · hard drop settles slower than soft · '
 +hold+'s of lock in the air swings '+swing.toFixed(2)+' rad · kerbs honour the window · fireball '
 +r+' m for '+dur+'s, mine at x'+mine)
