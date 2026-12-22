// This sweep was widened when the world became city-first: the same window now holds more city and
// fewer of the places this check is about. Checked before widening - Training ground, Rail line and
// Army base all still occur in quantity (2455, 939 and 3724 chunks in a 600x300 sweep), so this is a
// wider instrument, not a lowered bar. Every threshold below is exactly what it was.
// The Rail line's track.
//
// The region was named 'Rail line', the ground returned gravel across a sixteen-metre bed down the middle
// of it, happenings.js ran a freight train along that bed and made it solid enough to shove a car off the
// crossing - and there was no rail anywhere in it. The train ran on bare gravel through 114 chunks.
//
// The one thing here that must never drift: the track and the train have to be on the same line. The train
// is drawn and collided at `b.x+24` in happenings.js; the track is laid at `b.x+CENTRE`. If either moves
// without the other, the freight runs beside its own rails and nothing in the game will complain.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {CENTRE,BED,TIES,GAUGE,SPANS,RAILTOP} from '../city/rail.js'

// Where happenings.js puts the train, read out of the file rather than copied into this one.
const hap=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
const drawn=hap.match(/const t=g\.t,x=b\.x\+(\d+)/)
assert(drawn,'happenings.js no longer draws the train at a fixed offset across the chunk')
assert.equal(+drawn[1],CENTRE,'the train is drawn at b.x+'+drawn[1]+' and the track is laid at b.x+'+CENTRE)
const hit=hap.match(/id:'freight'\+b\.i,x:b\.x\+(\d+)/)
assert(hit,'happenings.js no longer collides the train at a fixed offset')
assert.equal(+hit[1],CENTRE,'the train collides at b.x+'+hit[1]+' and the track is laid at b.x+'+CENTRE)
assert(CENTRE>BED[0]&&CENTRE<BED[1],'the track is laid outside its own ballast bed')
// Absolute bounds, from mutating every exported constant and seeing which no check noticed: GAUGE,
// SPANS and RAILTOP could all be tripled without a murmur, because every assertion about them compared
// them to themselves.
assert(GAUGE>1.2&&GAUGE<2,'a '+GAUGE+' m gauge is not a railway')
assert(RAILTOP>.08&&RAILTOP<.4,'a rail standing '+RAILTOP+' m proud of the sleepers is a wall')
assert(SPANS>=4&&SPANS<=24,SPANS+' pieces to a 48 m rail is a staircase or a straight line')

// TIES is a free choice - sleepers every 2.4 m rather than every 3 - and a check that imports the constant
// it asserts against cannot see it change. What it can see is the two users falling out of step: the array
// of ground heights and the loop that lays sleepers on them must both count by TIES. Hardcode 21 in either
// and the model reads past the end of the array, silently laying the last sleepers flat at zero.
{
 const src=await readFile(new URL('../city/rail.js',import.meta.url),'utf8')
 const body=src.slice(src.indexOf('export function railModel'))
 assert(/for\(let k=0;k<TIES;k\+\+\)/.test(body),'the model no longer counts its sleepers by TIES')
 assert(!/\b2[01]\b/.test(body),'the model has a sleeper count written into it instead of using TIES')
 assert(/n=TIES/.test(src),'fallAlong no longer defaults to TIES heights')
const PITCH=48/(TIES-1)
assert(PITCH>1.2&&PITCH<4,'a sleeper every '+PITCH.toFixed(1)+' m, which is not track. '
 +'TIES is a free choice but not a free-for-all: real sleepers are under a metre apart and this world '
 +'lays them every 2.4, so anything past 4 m is a ladder lying in the gravel.')
}

let chunks=0,tracks=0,offBed=0,sampled=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-32;i<=32;i++)for(let j=-40;j<=400;j++){
  const b=generate(seed,i,j)
  const rails=b.items.filter(o=>o.type==='railtrack')
  if(b.zone!=='Rail line'){
   assert.equal(rails.length,0,'a railtrack in '+b.zone+', which is not the rail line')
   continue
  }
  chunks++
  assert.equal(rails.length,1,'the rail line chunk '+b.id+' has '+rails.length+' tracks, not one')
  const r=rails[0]
  assert.equal(r.x,b.x+CENTRE,'the track at '+b.id+' is off the line the train runs on')
  assert.equal(r.l,B,'the track at '+b.id+' does not span its chunk, so there is a gap at the join')
  // A track you cannot cross would cut the world in half down every ninth column.
  assert.equal(r.block,false,'the track at '+b.id+' blocks, so a level crossing is a wall')
  assert.equal(r.fall.length,TIES,'the track at '+b.id+' has '+r.fall.length+' sleeper heights, not '+TIES)
  // Each sleeper sits on the ground under it, not on the height of the chunk's middle.
  const mid=ground(seed,r.x,b.y+CENTRE)
  for(let k=0;k<TIES;k++){
   const want=ground(seed,r.x,b.y+k*(B/(TIES-1)))-mid
   assert(Math.abs(r.fall[k]-want)<.002,'sleeper '+k+' at '+b.id+' is '+(r.fall[k]-want).toFixed(2)+' m off the ground')
  }
  // The rails must stand on the ballast the ground already draws, not out on the grass beside it.
  for(const s of [-1,1]){
   const sx=r.x+s*GAUGE/2
   sampled++
   if(w.surface(sx,b.y+CENTRE)!=='gravel')offBed++
  }
  tracks++
 }
}
assert(chunks>20,'only '+chunks+' rail line chunks were seen, so none of this is really tested')
assert.equal(tracks,chunks,'some rail line chunks have no track')
// The bed is 16 m wide and the rails are 1.5 m apart down the middle of it, so every sample should land on
// gravel. A few may not where a road crosses and takes the surface back - that is the crossing, not a fault.
assert(offBed<sampled*.25,offBed+' of '+sampled+' rail samples are off the ballast bed')
console.log('rail: '+chunks+' rail line chunks, a '+B+' m track in each on the line the freight runs, '+(sampled-offBed)+' of '+sampled+' rail samples on ballast - ok')

// ---------------------------------------------------------------------------------------------------
// The level crossing. It had no test at all, and that is how I came to spend half an iteration building
// a second one: the signals, the lamps and the barrier are DRAWN every frame in happenings.js, not
// placed as items, so grepping rail.js for what it makes shows a track and nothing else. A drawn feature
// with no test is a feature the next agent cannot find. The recording stub below is the same one the
// camels and the reindeer use.
{
 const {eventArt}=await import('../city/happenings.js')
 const {mix}=await import('../city/region.js')
 const POST=0x454451, LIT=0xff4335, DARK=0x472e32
 // train(g,b) = mod(g.t*15 + g.seed%360 - b.y + 60, 360) - 60, and warn is -42 < u < 54. Solved for t
 // rather than searched for, so the check says which moment it is looking at.
 const when=(seed,b,u)=>(((u-seed%360+b.y)%360)+360)%360/15
 const draw=(seed,b,n,t)=>{
  const out=[]
  const s={box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  eventArt(s,{t,seed,cards:new Set(),players:[{}],world:{surface:()=>'gravel'}},b,n,()=>0)
  return out
 }
 let crossings=0
 for(const seed of [7,413,9001]){
  let b=null
  for(let i=-32;i<=32&&!b;i++)for(let j=-40;j<=400;j++){
   const c=generate(seed,i,j); if(c.zone==='Rail line'){b=c;break}
  }
  assert(b,'no Rail line chunk for seed '+seed)
  crossings++
  const n=mix(seed,b.i,b.j)
  // Far away: the signals stand there, dark, and nothing is across the road.
  const quiet=draw(seed,b,n,when(seed,b,200))
  assert(quiet.filter(k=>k.c===POST).length===2,'a crossing without its two posts')
  assert(quiet.some(k=>k.c===DARK),'the lamp heads vanish when no train is coming')
  assert(!quiet.some(k=>k.c===LIT),'a crossing lamp lit with the train 200 m away')
  // A barrier across the road when nothing is coming would stop the traffic for good.
  assert(!quiet.some(k=>k.c===0xd94436),'the barrier is down with no train coming')
  // Near: lit, and the barrier across.
  const near=draw(seed,b,n,when(seed,b,10))
  assert(near.some(k=>k.c===LIT),'the train is at the crossing and no lamp is lit')
  assert(near.some(k=>k.c===0xd94436),'the train is at the crossing and the barrier is up')
  // The pair ALTERNATE. Lit together they read as the hazards on a stalled lorry, not as a railway - so
  // at any moment exactly one of the two is lit, and which one changes with the quarter-second.
  const t0=when(seed,b,10)
  const sides=new Set()
  for(let k=0;k<4;k++){
   const got=draw(seed,b,n,t0+k*.25).filter(q=>q.c===LIT)
   assert.equal(got.length,1,got.length+' of the two heads lit at once, which is not a crossing')
   sides.add(Math.sign(got[0].x-(b.x+24)))
  }
  assert.equal(sides.size,2,'the same head lights every time, so the pair does not alternate')
 }
 console.log('crossing: '+crossings+' checked - two posts, dark when clear, alternating and barred when the train is near - ok')
}
