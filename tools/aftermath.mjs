// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {Traffic} from '../city/traffic.js'
import {car,move} from '../city/physics.js'
import {footPath,drawSites,remains,rollOver} from '../city/aftermath.js'
import {debrisStep} from '../city/destruction.js'
import {generate,B} from '../city/world.js'
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'}),w=g.world
// FIND THE SIGNAL, DO NOT ASSUME WHICH CHUNK HOLDS ONE. This check used to name chunk 6,-4, which held
// the police HQ block on seed 413 and its four signals. Which district stands on which chunk is decided
// by the shape of the land now (world.js suit/HOME), so 6,-4 came out as pine forest and the check died
// on `o.x` of undefined - while the world had MORE signals than before, not fewer (96 against 52 over
// the same 441 chunks). A check pinned to a coordinate is a check with a silent off switch: AUDIT.md.
let at=null
for(let r=0;r<=12&&!at;r++)for(let i=-r;i<=r&&!at;i++)for(let j=-r;j<=r&&!at;j++){
 if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
 if(generate(413,i,j).items.some(o=>o.type==='signal'&&o.dir===0))at={i,j,id:i+','+j}
}
assert(at,'no traffic signal in 625 chunks of seed 413 - signals are gone, not moved')
w.stream(at.i*B+B/2,at.j*B+B/2)
const block=()=>w.chunks.get(at.id)
const pole=()=>block().items.find(o=>o.type==='signal'&&o.dir===0)
const o=pole()
assert(o,'the signal is in generate() but not in the streamed chunk '+at.id)
// the junction the signal stands at, on the 48 m street grid - the check's own anchor, derived from the
// pole rather than typed in, so it follows the pole wherever the districts put it
const JX=Math.round(o.x/B)*B,JY=Math.round(o.y/B)*B
Object.assign(g.p,{x:o.x,y:o.y-g.p.ext-g.p.r+.12,a:0,v:24,vx:0,vy:24,z:0})
g.collide(g.p,o)
assert(o.gone,'a car hit the traffic signal at '+o.x.toFixed(2)+','+o.y.toFixed(2)+' head on at 24 m/s (seed 413, chunk '+at.id+') and the signal is still standing. g.collide() has to knock a fixture down '
 +'before anything below here has wreckage to be about.')
const patch=structuredClone(o.siteDamage)
const render=()=>{const boxes=[];drawSites(w,g.t,o,(...args)=>boxes.push(args));return boxes}
g.t=3
const before=render()
assert(before.length>=12,'the fallen signal draws only '+before.length+' boxes (seed 413, chunk '+at.id+', '
 +'t=3 s, one second after it went over). A knocked-down signal is a pole, a head with three lamps and the '
 +'debris along it - at least 12 boxes. Fewer means drawSites() is drawing a different kind of wreck, or none.')
w.stream(1900,1900)
assert(!block()&&!w.sites.size,'after streaming 1.9 km away the chunk '+at.id+' is '+(block()?'STILL LOADED':'gone')
 +' and world.sites holds '+w.sites.size+' patches. The point of this step is to prove the wreckage survives '
 +'the block being unloaded, so the block has to actually unload first.')
g.t=640;debrisStep(g)
for(let i=0;i<8300;i++)w.update({id:'extra'+i},{gone:true})
w.stream(at.i*B+B/2,at.j*B+B/2)
assert(pole().gone,'the signal at '+o.x.toFixed(2)+','+o.y.toFixed(2)+' came back STANDING when chunk '+at.id
 +' was streamed in again (seed 413, after 8,300 other items were marked gone and the debris aged to t=640). '
 +'What a player broke has to stay broken for the run.')
assert.deepEqual(pole().siteDamage,patch,'the signal in chunk '+at.id+' came back with DIFFERENT damage than '
 +'it was knocked down with (seed 413). The patch is coordinates, not a reference to a streamed object, so it '
 +'must survive the block being unloaded and rebuilt byte for byte.')
assert.deepEqual(render(),before,'the same wreckage drew '+render().length+' boxes before the chunk was '
 +'unloaded and '+before.length+' after it came back (seed 413, chunk '+at.id+'), or drew them somewhere else. '
 +'The debris is painted from the stored patch, so a round trip through streaming must change nothing.')
const a=car(1,'traffic','sedan',JX+2.7,JY-30,0,12)
const ai=Object.create(Traffic.prototype)
ai.r=()=>.5;ai.g={cars:[a],players:[],world:w,t:0}
ai.route(a);a.preferred=13
let min=100,states=new Set()
for(let i=0;i<960&&a.y<JY-3;i++){
 ai.g.t=i/120
 if(i%12===0)ai.decide(a)
 states.add(a.state)
 move(a,a.ctrl,'road')
 if(Math.abs(a.y-o.y)<2.5)min=Math.min(min,o.x+patch.dx-a.x-a.p.w/2-patch.r)
}
assert(states.has('Avoiding debris')&&a.y>JY-3&&min>.2&&min<2,
 'a sedan driving north up '+JX+','+JY+' into the fallen signal (seed 413, chunk '+at.id+') did not get round '
 +'it properly: states seen were ['+[...states].join(', ')+'] (wanted "Avoiding debris"), it reached y='
 +a.y.toFixed(1)+' of '+(JY-3)+' needed, and its closest approach to the debris was '+min.toFixed(2)+' m '
 +'(wanted between 0.2 and 2 - any closer and it clips the wreck, any wider and it is in the oncoming lane).')
// THE WALKER'S DETOUR HAS TO BE CONTINUOUS, and this is the assertion that used to say only "the
// expression evaluated to a falsy value" - which cost whoever met it the whole diagnosis.
//
// city/streets.js person() calls footPath() once per figure per frame and ADDS what comes back to the
// position it draws the figure at. So a step in the offset is not a number being slightly wrong: it is
// a pedestrian teleporting sideways between two frames, in front of the player. The sweep walks the
// pole's own line in 10 cm steps - about one frame of walking - four metres either side of the debris,
// and asks that the offset never change by more than a step's worth.
const STEP=.1,JUMP=.1,SITES=()=>[...w.sites.values()].map(q=>q.type+' at '+q.x.toFixed(1)+','+q.y.toFixed(1)
 +' reaching '+q.dx.toFixed(2)+','+q.dy.toFixed(2)+' r '+q.r).join('; ')
let peak=0,prev=0
for(let k=-40;k<=40;k++){
 const y=o.y+k*STEP
 const d=footPath(w,o.x,y,1)?.dx||0
 assert(Math.abs(d-prev)<JUMP,
  'A PEDESTRIAN TELEPORTS PAST THE WRECKAGE. Walking north along x='+o.x.toFixed(2)+' (the fallen '
  +patch.type+'\'s own line) the sideways offset footPath() gives went '+prev.toFixed(2)+' m -> '
  +d.toFixed(2)+' m between y='+(y-STEP).toFixed(2)+' and y='+y.toFixed(2)+'. That is '
  +Math.abs(d-prev).toFixed(2)+' m of sideways movement in one '+(STEP*100)+' cm step of travel, where '
  +'at most '+JUMP+' m is allowed. city/streets.js person() adds this to the position it DRAWS the '
  +'figure at, every frame, so a step here is a person jumping across the street between two frames.\n'
  +'  seed 413, chunk '+at.id+', junction '+JX+','+JY+', sweep step '+k+' of -40..40\n'
  +'  wreckage in the world: '+SITES()+'\n'
  +'  Look at WHICH WAY ROUND footPath() chose on each side of that step, not at the size of the '
  +'offset: the two decisions are usually both sensible and taken one frame apart.')
 if(!k)assert(d>.85,
  'the detour round the fallen '+patch.type+' is only '+d.toFixed(2)+' m wide where it is widest - '
  +'level with the debris itself, at '+o.x.toFixed(2)+','+o.y.toFixed(2)+' on seed 413, chunk '+at.id
  +'. It has to clear '+.85+' m or a pedestrian walks straight through the wreck. The debris reaches '
  +patch.dx.toFixed(2)+','+patch.dy.toFixed(2)+' m with radius '+patch.r+'.')
 peak=Math.max(peak,d);prev=d
}
assert.equal(prev,0,
 'four metres past the fallen '+patch.type+' a walker is still being pushed '+prev.toFixed(2)+' m to '
 +'the side (seed 413, chunk '+at.id+', x='+o.x.toFixed(2)+', y='+(o.y+4).toFixed(2)+'). The detour has '
 +'to end and hand the route back, or every figure downstream of a wreck walks permanently off its line.')
Object.assign(g.p,{x:o.x+patch.dx,y:o.y,v:9,springV:0,z:0})
rollOver(g,g.p)
const kick=g.p.springV
assert(kick<0,'driving over the debris at 9 m/s gave the suspension a kick of '+kick+' (seed 413, chunk '
 +at.id+', car at '+(o.x+patch.dx).toFixed(2)+','+o.y.toFixed(2)+'). It has to be negative - the wheel is '
 +'pushed UP - or rolling over wreckage is felt as nothing at all.')
rollOver(g,g.p)
assert.equal(kick,g.p.springV,'rolling over the same debris patch a second time without leaving it kicked the '
 +'suspension again ('+kick+' -> '+g.p.springV+', seed 413, chunk '+at.id+'). One kick per wreck per visit: '
 +'repeating it every frame is a car vibrating on the spot and a score paid twice.')
const kinds=new Set()
for(const b of w.chunks.values())for(const item of b.items){
 if(!['lamp','hydrant','stall'].includes(item.type)||kinds.has(item.type))continue
 w.break(item,g.t)
 assert.deepEqual(w.sites.get(item.id),remains(item,g.t),'breaking a '+item.type+' at '+item.x.toFixed(2)+','
 +item.y.toFixed(2)+' (seed 413, chunk '+b.i+','+b.j+') stored a patch that is not the one remains() '
 +'describes for it. world.break() and remains() have to be the same answer, or the debris that is drawn is '
 +'not the debris that is navigated round.')
 kinds.add(item.type)
}
assert(kinds.has('lamp')&&kinds.has('hydrant')&&kinds.has('stall'),'only ['+[...kinds].join(', ')+'] of lamp, '
 +'hydrant and stall were found to break in the streamed blocks round chunk '+at.id+' (seed 413). The three '
 +'leave different wreckage - a fallen length, a spray, a scatter - so a missing one means that kind was '
 +'never asked about, not that it passed.')
const count=w.sites.size
w.stream(0,0);w.stream(at.i*B+B/2,at.j*B+B/2)
assert.equal(w.sites.size,count,'the world held '+count+' wreckage patches, then a trip to 0,0 and back to '
 +'chunk '+at.id+' left '+w.sites.size+' (seed 413). Streaming must neither drop a patch nor duplicate one.')
g.reset({seed:413})
assert.equal(g.world.sites.size,0,'a fresh game on seed 413 starts with '+g.world.sites.size+' wreckage '
 +'patches already in the world. g.reset() has to clear them, or last run\'s broken signals are standing '
 +'smashed in a city nobody has driven through yet.')
console.log({min,peak,kinds})
