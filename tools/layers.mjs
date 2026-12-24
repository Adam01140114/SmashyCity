// VERTICAL LAYERS: more than one physical surface at one place, and everything agreeing about which one a
// body is on. Run with Node 22+ from the project root. No browser.
//
// The world's ground is one height per point (terrain.js), but several hundred places on seed 413 have a
// second drivable surface over it - and a parking garage has four, stacked on thirty metres of ground. The
// count moves as the world grows, so nothing here is pinned to it. Those are `span`
// items; roads.js deckFloor() picks which one a body stands on, and city/layers.js answers everything
// around it. This check holds the layered world together in six ways:
//
//  1. covers()/spanAt() in layers.js and deckFloor()/deckAt() in roads.js must agree about where a deck is
//     and how high its surface sits. They are two copies of one formula and a point they disagree about is
//     a body standing on a surface that is not there.
//  2. Nothing standing on the lower ground may grow up through a deck over it (layers.js clearUnder).
//  3. A body on a deck finds THAT deck. A body on the road underneath is never lifted further than
//     deckFloor's own step - it does not get snapped up onto the thing overhead. Both tested for a CAR
//     (game.js:572, step .7) and for someone ON FOOT (game.js:721 and foot.js:138, step .6), because a
//     pedestrian and a car at one place must be on the same surface.
//  4. The garage really is four surfaces at one horizontal point, stack() reports all of them in order, and
//     deckFloor() agrees with stack() about every one of them.
//  5. World.place() puts a SHEARED deck into every grid cell its footprint reaches, so near() cannot drop
//     a Skyway span at a cell boundary and leave a car at 90 km/h with no floor.
//  6. Terrain poking up through a deck is counted and held under a ceiling, so it cannot get worse quietly.
//
// MUTATION TESTED, each part on a copy of the tree with the control run green first:
//  - part 1: the shear term dropped from layers.js covers()  =>  62 of 335,342 points disagree
//  - part 2: clearUnder's `o.h=room` -> `o.h=o.h`            =>  10 things left growing through a deck
//  - part 3: deckFloor's `step=.7` -> `step=9`               =>  495 of 5,871 points on a deck lose it to a
//                                                               lower surface in the same stack
//  - part 5: the padX term dropped from World.place()        =>  8 corners of a leaning deck not in the grid
import assert from 'node:assert/strict'
import {World,generate} from '../city/world.js'
import {ground as groundAt,slope} from '../city/terrain.js'
import {deckAt,deckFloor} from '../city/roads.js'
import * as L from '../city/layers.js'

const seed=413,N=20,gnd=(x,y)=>groundAt(seed,x,y)
const pt=(o,u,v)=>o.ax==='y'?[o.x+(o.shear||0)*v+u*o.w,o.y+v*o.l]:[o.x+v*o.w,o.y+(o.shiftY||0)*v+u*o.l]

// ---------------------------------------------------------------------------------- 1, 2, 3 and 6
const trim={},took={};let spans=0,disagree=0,edges=0,pierce=[],lost=0,snapped=0,footLost=0,footSnapped=0,through=0,worst=0,onPts=0,underPts=0,shapes=0
for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){
 const b=generate(seed,i,j)
 const decks=b.items.filter(L.OPEN)
 // 2. nothing grows through a deck - and what clearUnder had to do about it
 if(decks.length)for(const o of b.items){
  const p=L.pierces(o,decks,gnd)
  if(p)pierce.push(o.type+' '+o.id+' through '+p.deck.id)
  if(o.trimmed)trim[o.type]=(trim[o.type]||0)+1
 }
 if(b.cleared)for(const k of b.cleared)took[k]=(took[k]||0)+1
 for(const o of b.items){
  if(o.type!=='span'||o.gone)continue
  spans++
  for(let v=-.46;v<=.47;v+=.23)for(let u=-.46;u<=.47;u+=.23){
   const [x,y]=pt(o,u,v),G=gnd(x,y),s=L.spanAt(o,x,y)
   shapes++
   if(s==null||Math.abs(s-deckAt(o,x,y))>1e-9)disagree++
   if(s==null)continue
   // (the rest is about OPEN AIR under a deck. An inside's floors and a building's roof have a building
   //  under them, not ground, so neither the clearance nor the "under it" case means anything there.)
   if(!L.OPEN(o))continue
   const c=s-G
   // 6. terrain up through the deck
   if(c<-.02){through++;worst=Math.min(worst,c)}
   if(c<1.6)continue
   // 3. on the deck: that deck. under it: no deck.
   onPts++
   const [,d]=deckFloor(b.items,{x,y,z:c},G)
   if(!d||d.id!==o.id)lost++
   // (NOT "finds no deck": a stack can have a deck lying ON the ground under another one - a garage's
   //  entry ramp runs from the street up to the first floor, so a car at street level is legitimately on
   //  it. What must never happen is being lifted onto a surface further up than deckFloor's own step.)
   underPts++
   const [f2,d2]=deckFloor(b.items,{x,y,z:0},G)
   if(d2&&f2>.71)snapped++
   // AND THE SAME FOR SOMEONE ON FOOT. game.js:721 and foot.js:138 make the identical call for a walker
   // with step .6 rather than .7, so a pedestrian is on the same surface the car is - or the game has two
   // answers for one place. Both directions, same points.
   const [wf,wd]=deckFloor(b.items,{x,y,z:c},G,.6)
   if(!wd||wd.id!==o.id)footLost++
   const [wf2,wd2]=deckFloor(b.items,{x,y,z:0},G,.6)
   if(wd2&&wf2>.61)footSnapped++
  }
 }
}
// 1b. THE FOOTPRINT, TOTALLY. The sampling above only visits points that are on a deck, so it barely
// exercises the edges. This walks a grid over each deck's bounding box PLUS two metres and asserts that
// layers.js covers() and roads.js deckFloor() include exactly the same points - deckFloor is handed a list
// of one deck and a body sitting exactly on its surface, so nothing but the footprint decides the answer.
// Every span, an inside's floors included, because deckFloor() drives bodies on those too.
for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++)for(const o of generate(seed,i,j).items){
 if(o.type!=='span'||o.gone)continue
 const bx=o.w/2+Math.abs(o.shear||0)/2+2,by=o.l/2+Math.abs(o.shiftY||0)/2+2
 for(let dx=-bx;dx<=bx;dx+=bx/6)for(let dy=-by;dy<=by;dy+=by/6){
  const x=o.x+dx,y=o.y+dy,G=gnd(x,y),mine=L.covers(o,x,y)
  const s=(mine?L.spanAt(o,x,y):deckAt(o,x,y))
  // (deckFloor answers "no floor" for a deck sitting at or under the ground unless it has a floor colour
  //  of its own - `f>0||deck.floor` - which is about the ground winning, not about the footprint.)
  if(!(s-G>.05||o.floor))continue
  const theirs=deckFloor([o],{x,y,z:s-G},G)[1]===o
  edges++
  if(mine!==theirs)disagree++
 }
}
assert(spans>300,'expected the sweep to find the decks, found '+spans)
assert.equal(disagree,0,'layers.js covers()/spanAt() and roads.js deckFloor()/deckAt() disagree at '+
 disagree+' of '+(shapes+edges)+' points on and around a deck')
assert.equal(pierce.length,0,'things growing up through a deck: '+pierce.length+'\n  '+pierce.slice(0,8).join('\n  '))
assert.equal(lost,0,lost+' of '+onPts+' points ON a deck found no deck under the car')
assert.equal(snapped,0,snapped+' of '+underPts+' points UNDER a deck snapped the car up onto it')
assert.equal(footLost,0,footLost+' of '+onPts+' points ON a deck found no deck under someone ON FOOT')
assert.equal(footSnapped,0,footSnapped+' of '+underPts+' points UNDER a deck snapped a PEDESTRIAN up onto it')

// ---------------------------------------------------------------------------------- 4: four surfaces at one point
// A parking garage is the proof that the engine stacks surfaces rather than holding two: the ground floor,
// two decks and the roof, all at the same thirty metres of land.
let garages=0,best=0
for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){
 const b=generate(seed,i,j)
 const g=b.items.find(o=>o.type==='garage')
 if(!g)continue
 garages++
 const G=gnd(g.x,g.y),st=L.stack(b.items,g.x,g.y,G)
 best=Math.max(best,st.length)
 assert.equal(st[0].deck,null,'the ground is the first surface in a stack')
 for(let k=1;k<st.length;k++)assert(st[k].z>=st[k-1].z,'stack() must come back in order, lowest first')
 if(st.length>=4){
  // every one of them is a real floor you can stand on
  for(const e of st.slice(1)){
   const [f,d]=deckFloor(b.items,{x:g.x,y:g.y,z:e.z-G},G)
   assert(d&&d.id===e.deck.id,'deckFloor disagrees with stack() about the floor at '+e.z.toFixed(2))
  }
 }
}
assert(garages>0,'no parking garage in the sweep')
// (the ground, the first floor, the second and the roof: the roof is cut away over the third ramp, so the
//  middle strip is four surfaces rather than five. Four at one horizontal point is the thing being proved.)
assert(best>=4,'a garage should stack the ground and three floors at one point, the best was '+best)

// ---------------------------------------------------------------------------------- 5: a sheared deck's grid cells
// World.place() spreads an item over the 9 m grid cells its box touches. A Skyway span leans up to a metre
// off its own box (shear), a Sound bridge's spans lean in y (shiftY). Every cell the real footprint reaches
// has to hold it, or near() returns nothing and a car doing 90 has no floor.
const w=new World(seed)
let leaning=0,missing=[];const seenLean=new Set,seenGrade=new Set,gradeDeck=[],gradeLand=[],under={}
for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){
 w.stream(i*48+24,j*48+24,1)
 const b=w.chunks.get(i+','+j);if(!b)continue
 // 5b. REPORTED, NOT ASSERTED (nothing here could fail honestly, and a check that cannot fail is worse
 // than none): the two surfaces at one point really do have their own gradient and their own material.
 for(const o of b.items){
  if(!L.OPEN(o)||o.type!=='span'||o.gone||seenGrade.has(o.id))continue
  seenGrade.add(o.id)
  for(const v of [-.4,0,.4]){
   const [x,y]=pt(o,v===0?0:0,v),G=gnd(x,y),c=L.spanAt(o,x,y)-G
   if(c<1.6)continue
   const [dx,dy]=L.deckGrade(o),[sx,sy]=slope(seed,x,y)
   gradeDeck.push(Math.hypot(dx,dy)*100);gradeLand.push(Math.hypot(sx,sy)*100)
   const m=w.surface(x,y);under[m]=(under[m]||0)+1
  }
 }
 for(const o of b.items){
  if(o.type!=='span'||o.gone||seenLean.has(o.id)||!(Math.abs(o.shear||0)>.2||Math.abs(o.shiftY||0)>.2))continue
  seenLean.add(o.id);leaning++
  for(let v=-.5;v<=.5;v+=.1)for(const u of [-.5,.5]){
   const [x,y]=pt(o,u,v)
   if(!w.near(x,y,0).includes(o))missing.push(o.id+' at '+x.toFixed(1)+','+y.toFixed(1))
  }
 }
}
assert(leaning>20,'expected the sweep to find leaning decks, found '+leaning)
assert.equal(missing.length,0,'a leaning deck is not in the grid cell its own corner falls in: '+
 missing.length+'\n  '+missing.slice(0,6).join('\n  '))

// ---------------------------------------------------------------------------------- 6: the ceiling
// Not a pass/fail on zero: a deck's height is interpolated between samples taken on its CENTRE LINE, and
// the ground under it is a two-dimensional field with its own cross slope, so where a ramp comes down to
// meet the road the land still cuts up through the last metre of it. Fixing that needs an embankment in
// terrain.js. What this holds is that it does not get worse: every one of them is within 1.6 m of grade.
const SEEN=240,DEEP=-1.6
// A type appearing in the trim list that is not scenery means somebody added deck furniture without
// declaring it in layers.js STRUCTURE, and clearUnder is cutting their sign or their lamp post down to
// fit under the deck it belongs to. The ceiling is what makes a new name show up as a jump.
const TRIMS=90
const trimmed=Object.values(trim).reduce((a,b)=>a+b,0)
assert(trimmed<=TRIMS,'clearUnder is cutting '+trimmed+' things down to fit under a deck, was under '+TRIMS+
 ': '+JSON.stringify(trim)+' - is one of those types deck furniture that should be in layers.js STRUCTURE?')
assert(through<=SEEN,'terrain comes up through a deck at '+through+' points, was '+SEEN)
assert(worst>=DEEP,'terrain is '+worst.toFixed(2)+' m up through a deck somewhere, the known worst is '+DEEP)

console.log('Passed: '+spans+' decks, '+(shapes+edges)+' points where layers.js and roads.js agree exactly, 0 things '+
 'growing through a deck, 0 of '+onPts+' lost the deck they were on, 0 of '+underPts+' were snapped up onto one, '+
 garages+' garages stacking '+best+' surfaces at one point, '+leaning+' leaning decks all in their grid cells.')
const med=a=>a.length?[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)]:0
console.log('Two surfaces, not one: over '+gradeDeck.length+' points with a deck more than 1.6 m up, the DECK\'s own '+
 'gradient runs at a median '+med(gradeDeck).toFixed(1)+'% while the LAND under it runs at '+med(gradeLand).toFixed(1)+
 '%, and the ground down there is '+JSON.stringify(under)+' while the deck is always road.')
console.log('clearUnder cut '+trimmed+' things down to fit under a deck '+JSON.stringify(trim)+
 ' and took away '+Object.values(took).reduce((a,b)=>a+b,0)+' with no room to stand '+JSON.stringify(took)+'.')
console.log('Measured, not fixed: terrain comes up through a deck at '+through+' of '+shapes+
 ' deck samples (worst '+worst.toFixed(2)+' m), all of it where a ramp meets grade - see city/layers.js.')
