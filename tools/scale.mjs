// EVERYTHING IS MEASURED AGAINST THE PLAYER, BECAUSE THE PLAYER IS THE ONLY YARDSTICK ON SCREEN.
//
// Robert: "also make sure veerything is proopeortionall to the player, some things are way too small
// like some buildings for example are just like miniuture compared ot the player. look at my
// screenshot of these tiny men in green, they are super tiny as well."
//
// He was right twice over, and the two faults were different:
//   - the training-ground soldiers were 1.43 m to the top of the helmet AND hovering, because the
//     lowest box in the figure started .16 m up, so what you saw was 1.27 m of man with no feet;
//   - a hut had 1.7 m walls and a 1.5 m door, which the 1.7 m player could not have walked through.
// Nothing in the project could notice either, because every model was only ever checked against OTHER
// models - a world can be uniformly wrong and every ratio in it still agree. So this file compares
// against ONE number, the player's height, and nothing else.
//
// THE YARDSTICK. The player is 1.7 m: city/walker.js collides a body from w.z to w.z+1.7, and
// city/third.js scales the drawn fighter (about 1.5 units tall) by 1.15, which lands in the same
// place. walker.js is not this agent's file to edit, so instead of copying the number and hoping, the
// first assertion below READS it back out of walker.js. If somebody changes the player's size, this
// check fails and says so, rather than quietly measuring the world against a stale number.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.window={THREE:{}}
const {World,B}=await import('../city/world.js')
const {prop,Model}=await import('../city/models.js')
const {CATEGORIES}=await import('../city/catalogue.js')
const {eventArt,SOLDIER_H}=await import('../city/happenings.js')
const {Streets}=await import('../city/streets.js')
const {ground}=await import('../city/terrain.js')

const PLAYER=1.7

// ---------------------------------------------------------------- 0. the yardstick is still 1.7 m
{
 const src=await readFile(new URL('../city/walker.js',import.meta.url),'utf8')
 // IT LOOKED FOR ONE SPELLING, AND THE SPELLING CHANGED. This asserted the file contained the text
 // `w.z+1.7`. The player is still 1.7 m, but the collision was rewritten to go through
 // world.inWay(o, w.z, w.G, 1.7) when the two-grounds bug was fixed, and the literal went with it -
 // so this check failed for everyone while measuring nothing, about a player whose height had not
 // moved a centimetre.
 //
 // Same lesson as the bike locator in tools/knockdown.mjs: a check that greps for one arrangement
 // of characters has a silent off switch in it, and the switch gets thrown by somebody refactoring
 // in good faith. Accept either way of saying it, and say in the failure what the check is really
 // asking, so the next person fixes the right thing.
 const says=new RegExp('w\\.z\\s*\\+\\s*'+PLAYER+'\\b|inWay\\([^)]*w\\.z[^)]*,\\s*'+PLAYER+'\\s*\\)')
 assert(says.test(src),
  'city/walker.js no longer collides the player as a body '+PLAYER+' m tall - this check looked for '
  +'`w.z+'+PLAYER+'` or an inWay(..., '+PLAYER+') and found neither. If the player really has '
  +'changed height, find the new one and update PLAYER here. If it has only been written a THIRD '
  +'way, widen this pattern - every threshold in this file is measured against that number, and a '
  +'check that cannot find it is a check measuring nothing.')
}

// ---------------------------------------------------------------- the measuring tape
// A Model that writes every box down instead of drawing it. c=null is the 3D path, which is the one
// third.js builds the world's chunk meshes with, so this measures what the game actually puts on
// screen - not what a size table claims. (The two disagree constantly: a house claims 6.8 and draws
// to 10.0, because the pitched roof and the chimney sit on top of the 6.8 m wall.)
class Tape extends Model{
 constructor(){super(null,.666);this.rec=[]}
 box(x,y,z,w,l,h,color){if(!color||w<=0||l<=0)return;this.rec.push({x,y,z:z||0,w,l,h:h||0})}
 poly(c,...p){for(let k=0;k<p.length;k+=3)this.rec.push({x:p[k],y:p[k+1],z:p[k+2]||0,w:0,l:0,h:0})}
 text(){} line(){}
}
const tape=o=>{const m=new Tape();m.noSails=true;m.ox=m.oy=m.oz=0;m.pose(0);prop(m,o);return m.rec}
const top=rec=>Math.max(...rec.map(k=>(k.z||0)+(k.h||0)))
const foot=rec=>Math.min(...rec.map(k=>k.z||0))

// ---------------------------------------------------------------- 1. a person is person-sized
//
// THE THRESHOLDS, and why these and not others. A person in this game may be 0.9 to 1.25 of the
// player: 1.53 m is a short adult and 2.13 m is a tall one, and the whole cast is meant to read as
// grown-ups standing next to each other. The old soldier at 1.43 m is 0.84 - outside it, which is
// the point. The band is deliberately wide: it is not there to make everyone the same height, it is
// there to catch a figure that is a different KIND of thing from the player, which is what "super
// tiny" means. Half the player is a child; a third is a toy.
//
// And the feet: the lowest box of a figure must be within .06 m of the ground it stands on. The old
// soldier passed every height test anyone might have written and still looked wrong, because its
// legs started .16 m up and the whole squad floated. .06 is a boot sole's worth of slack.
const WHO_MIN=.9,WHO_MAX=1.25,FEET=.06
const who=(name,rec,ground=0)=>{
 const h=top(rec)-ground,low=foot(rec)-ground
 assert(rec.length>3,name+': only '+rec.length+' boxes drawn, so this measures nothing')
 assert(h>=PLAYER*WHO_MIN&&h<=PLAYER*WHO_MAX,
  name+' is '+h.toFixed(2)+' m, which is '+(h/PLAYER).toFixed(2)+' times the '+PLAYER+' m player. A '
  +'person in this game stands between '+(PLAYER*WHO_MIN).toFixed(2)+' and '+(PLAYER*WHO_MAX).toFixed(2)
  +' m. Robert on the old 1.43 m soldiers: "these tiny men in green, they are super tiny as well."')
 assert(Math.abs(low)<=FEET,
  name+"'s lowest box is "+low.toFixed(2)+' m off the ground, so the figure floats. Feet go on the '
  +'ground, within '+FEET+' m.')
 return h
}

// The training-ground squad, drawn by happenings.js eventArt() straight from boxes (not s.person -
// see tools/squad.mjs for why). Caught in one frame, at a time in the lap when the file is out.
let soldier=null
{
 const b={zone:'Training ground',x:0,y:0,items:[],id:'0,0',court:{x:0,y:0}}
 for(let q=0;q<40&&!soldier;q++){
  const rec=[]
  eventArt({box:(...a)=>rec.push(a),person:()=>{},sky:{reduce:false,graphics:'high'}},
   {t:3+q*2.7,seed:413,night:0,cards:new Set(),players:[{}],world:{surface:()=>'dirt'}},b,7,()=>0)
  // one man: everything within .6 m of the leading figure's own x/y, so a lap's worth of file does
  // not get measured as one very tall person
  const men=rec.map(([x,y,z,w,l,h])=>({x,y,z,w,l,h:h||0}))
  if(men.length<6)continue
  const first=men.reduce((p,k)=>k.y<p.y?k:p,men[0])
  const one=men.filter(k=>Math.abs(k.x-first.x)<.6&&Math.abs(k.y-first.y)<.6)
  if(one.length>=6)soldier=one
 }
 assert(soldier,'no squad was drawn in any of 40 sampled frames, so the soldier was never measured')
}
const soldierH=who('the training-ground soldier',soldier)
assert(Math.abs(soldierH-SOLDIER_H)<.01,
 'happenings.js exports SOLDIER_H='+SOLDIER_H+' but the soldier it draws is '+soldierH.toFixed(2)
 +' m. tools/squad.mjs trusts those exports; keep them in step with the boxes.')

// The street pedestrian, which is the other human in the game and the one the soldier stands beside.
//
// MEASURED FROM THE GROUND IT IS STANDING ON, WHICH IS NOT ZERO ANY MORE. city/streets.js person()
// draws every box at ground(seed, x, y) plus its height up the body, so the heights that come back
// are world heights. This took its datum as `Math.min(0, the lowest box)` - which is zero wherever
// the land is above sea level - and the geography overhaul put 0.34 m of hillside under the origin.
// The figure was then reported as 2.18 m, 1.28 times the player, and the failure read as a model
// three times too big when the model had not changed by a millimetre: it is 1.84 m from its own
// feet, which is 1.08 players and well inside the band. Ask the ground where the figure stands, the
// same way the thing that drew it did. The feet clause below still means something because this
// datum does not come from the figure - taking the lowest box as the datum would make it zero by
// construction, which is the one thing that must not happen to a check about floating soldiers.
{
 const s=Object.create(Streets.prototype)
 const rec=[]
 s.box=(x,y,z,w,l,h,c)=>{if(c===undefined||w<=0||l<=0)return;rec.push({x,y,z:z||0,w,l,h:h||0})}
 s.focus={x:0,y:0}; s.sky={rain:0}; s.wearZone=()=>null
 // inside:true keeps footPath/react/struck out of it - this is a measurement, not a simulation
 s.person({seed:413,t:0,world:null},0,0,0,7,0,0,0,0,true)
 who('the street pedestrian',rec,ground(413,0,0))
}

// ---------------------------------------------------------------- the world's buildings, measured
// The catalogue's `buildings` category is the scope, and tools/catalogue.mjs already guarantees that
// every type the world places is in SOME category - so a new building cannot dodge this by not being
// listed, only by being filed under the wrong heading, which that check would make somebody argue for.
const BUILDINGS=new Set(CATEGORIES.find(c=>c.id==='buildings').types)
const world=new World(413),seen=new Map()
for(let j=-40;j<=430&&seen.size<56;j++)for(let i=-30;i<=30;i++){
 let b;try{world.stream(i*B,j*B,0);b=world.at(i*B,j*B)}catch(e){continue}
 if(!b)continue
 for(const o of b.items){
  if(!o.type||!BUILDINGS.has(o.type)||seen.has(o.type))continue
  let rec;try{rec=tape(o)}catch(e){continue}
  if(!rec.length)continue
  seen.set(o.type,{o,rec})
 }
}
assert(seen.size>40,'only '+seen.size+' building types were reached by the sweep, so everything below '
 +'would pass by finding nothing')

// ---------------------------------------------------------------- 2. wide and short is impossible
//
// THE THRESHOLD: a building whose footprint is wider than 8 m must draw at least two players tall.
//
// 8 m is where a thing stops being a shed and becomes a building people go inside - the game's own
// sheds (hut 2.6, well 2.4, playset 4.0) sit well under it and the smallest real building (tudor,
// 8.0) sits on it. Two players is 3.4 m, and that is not a taste call: a storey needs a 2.1 m door,
// a lintel over it and a roof edge above that, and you cannot do those three things in less. So a
// footprint over 8 m with under 3.4 m of building on it is not short, it is impossible.
//
// Said plainly: this one catches nothing in today's world (the tightest is a pier at 4.2 m). It is a
// floor under the next model somebody adds, not a description of what was wrong - what was wrong is
// check 3 and the soldier above.
const WIDE=8,FLOOR=PLAYER*2
{
 const bad=[]
 for(const [t,{o,rec}] of seen){
  const wide=Math.max(o.w||0,o.l||0)
  if(wide<=WIDE)continue
  const h=top(rec)-Math.min(0,foot(rec))
  if(h<FLOOR)bad.push(t+' '+wide.toFixed(1)+' m wide and '+h.toFixed(1)+' m tall ('
   +(h/PLAYER).toFixed(1)+' players)')
 }
 assert.equal(bad.length,0,'wider than '+WIDE+' m and shorter than two '+PLAYER+' m players, which '
  +'no building can be: '+bad.join(', '))
}

// ---------------------------------------------------------------- 3. walls clear a door
//
// THE THRESHOLD: if a model has WALLS, they are at least 2.5 m tall.
//
// 2.5 m is a 2.1 m doorway with .4 m of wall over it - the least a wall can be and still have a
// full-height opening in it. This is the check that fails on the old build: the hut's walls were
// h*.68 of a 2.5 m box, so 1.7 m - exactly the player's own height, with a 1.5 m door in it. You
// could not have walked through that door.
//
// What counts as a WALL, so that bridges and jetties are not measured as buildings: a box that
// covers at least 60% of the footprint in BOTH directions, and the stack of such boxes that STARTS
// on the ground. The stack matters - a windmill is a tapering tower drawn as four tiers, 0-2.4,
// 2.4-5.6, 5.65-8.6, 8.6-11, and the first version of this read only the box sitting on the ground
// and reported a 13 m mill with 2.4 m walls. Walking up the stack gives 11 m, which is the wall you
// actually stand next to. A tier is part of the wall while it starts at or below the top of the one
// under it (.05 of slack for the trim that laps over a joint).
//
// The whole stack must also come to at least 1 m before it counts as a wall at all: that is the line
// between a wall and a slab - a dock deck is .32, a footbridge .5, a set of girders .7, an interior
// floor span .3; none of them is a wall and none of them has a door.
//
// And it must be most of the MODEL - at least BODY of its drawn height. A wall is the body of the
// thing; a plinth under a tower is not. A tower crane is 30.8 m of lattice standing on a 1.1 m
// ballast block that happens to cover the footprint, and without this line it was reported as a
// building with 1.1 m walls. By the same measure a hut is 68% wall, a silo 97% and a windmill 85%,
// so the ones that really are buildings stay in - including the 1.7 m hut this check was written to
// catch, which was 68% wall and fails on the height, as it should.
//
// A model with no wall is skipped, and the count of skips is printed, so this cannot one day pass by
// quietly measuring nothing.
const SLAB=1,BODY=.4,DOORWAY=2.1,LINTEL=.4,WALL_MIN=DOORWAY+LINTEL
const wallOf=(o,rec)=>{
 const tiers=rec.filter(k=>k.h>0&&k.w>=(o.w||0)*.6&&k.l>=(o.l||0)*.6).sort((a,b)=>a.z-b.z)
 let wall=0
 for(const k of tiers){ if(k.z>wall+.05)break; wall=Math.max(wall,k.z+k.h) }
 return wall
}
{
 const bad=[];let walled=0,slabs=0
 for(const [t,{o,rec}] of seen){
  const wall=wallOf(o,rec),whole=top(rec)-Math.min(0,foot(rec))
  if(wall<SLAB||wall<whole*BODY){slabs++;continue}
  walled++
  if(wall<WALL_MIN)bad.push(t+' has '+wall.toFixed(1)+' m walls')
 }
 assert(walled>20,'only '+walled+' models had walls at all, so this check is not reaching the game')
 assert.equal(bad.length,0,'walls under '+WALL_MIN+' m, which cannot hold a '+DOORWAY+' m doorway '
  +'with a lintel over it: '+bad.join(', '))
 console.log('scale: player '+PLAYER+' m · soldier '+soldierH.toFixed(2)+' m ('
  +(soldierH/PLAYER).toFixed(2)+'x) · '+seen.size+' building types, '+walled+' with walls (thinnest '
  +'clears a '+DOORWAY+' m door), '+slabs+' slabs and frames skipped - ok')
}
