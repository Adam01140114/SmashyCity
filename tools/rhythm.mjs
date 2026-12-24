import assert from 'node:assert/strict'
import {flow,schedule,streetGoal,respond,ambulance,blockArt,wildlife,ambience,emergencyArt} from '../city/rhythm.js'
import {generate} from '../city/world.js'
assert(flow(8)>flow(13)&&flow(17.5)>flow(13)&&flow(23,1)<flow(13))
const world={near:()=>[],surface:()=> 'road'}
const g={world,seed:1,t:0,hour:16,cars:[]}
const sink={box(...args){assert(args.every(Number.isFinite))},person(_, ...args){assert(args.every(Number.isFinite))}}
// ambience() draws nothing: it SOUNDS, through main.js note(hz,len,gain,delay,type,end), whose fifth
// argument is an oscillator waveform - a string. Handing it sink.box asserted every argument of a tone
// was a finite number, so the first tone the check ever heard failed on the word 'triangle'. Which tone
// that was depended on which block happened to be the first `crossing` one (the loop leaves g.t at
// 36 - phase, which is inside the ambulance's siren window for most phases) and on how far that block
// sat from the ambulance - so the check passed on luck, and the geography overhaul moved the districts
// and took the luck away. A tone gets its own sink: every NUMBER in it finite, and the waveform a
// waveform. A NaN here is a real fault - WebAudio throws on a non-finite frequency or time.
const WAVES=new Set(['sine','triangle','square','sawtooth'])
let tones=0
const tone=(hz,len,gain,delay=0,type='sine',end=hz)=>{
 assert([hz,len,gain,delay,end].every(Number.isFinite),'a tone with a non-finite number: '+[hz,len,gain,delay,end])
 assert(WAVES.has(type),'not a waveform: '+type)
 assert(hz>0&&end>0&&len>0&&gain>=0,'a tone outside the audible range: '+[hz,len,gain])
 tones++
}
const p={x:24,y:0,z:0}
respond(g,p)
assert(!ambulance(g))
g.t=4
assert(ambulance(g).x<24)
g.t=11
assert(ambulance(g).parked)
emergencyArt(sink,g,()=>0)
g.t=26
assert(ambulance(g).x>24)
g.t=60
assert(!ambulance(g))
let works=0,walks=0
for(let seed=1;seed<=64;seed++){
 g.seed=seed
 for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
  const b=generate(seed,i,j)
  world.at=()=>b
  g.t=0
  const e=schedule(g,b)
  if(!e){wildlife(sink,g,b,seed,()=>0,p);continue}
  const a={x:e.x+4,y:e.y+2.7,a:-Math.PI/2}
  const goal={speed:14}
  if(e.works){
   works++;streetGoal(g,a,goal);assert.equal(goal.speed,6)
   assert(!schedule({...g,t:64},b).works)
  }else if(e.crossing){
   walks++;g.t=36-e.phase;streetGoal(g,a,goal);assert.equal(goal.speed,0)
  }
  assert(!schedule({...g,hour:23},b).crossing)
  blockArt(sink,g,b,()=>0,a)
  ambience(g,a,tone)
 }
}
assert(works>0&&walks>0)
assert(tones>0,'ambience never made a sound, so nothing was checked')
console.log({works,walks,tones})
