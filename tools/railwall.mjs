#!/usr/bin/env node
// THE RAILWAY'S FILL-SIDE RETAINING WALL: the ground knows it is there, and the model draws it.
//
// ====================== THE FAULT ======================
//
// `city/rail.js batterOf` has named this situation in its own comment since the day it was written:
// "where the land falls faster than 1 in CORR.batter, no bank at that slope ever reaches it, which is
// a retaining-wall or a viaduct question". What the code DID there was tip the whole face steeper and
// say nothing: `faceSlope` is the larger of the declared batter and the slope the room forces, so on
// the hillsides where the corridor runs out the constant that reads "loose stone will not stand
// steeper than about this" was quietly building 1 in 2.40.
//
// Measured, it is a population and not a site: tools/railbatter.mjs reports 55 of the 1,054 fill faces
// standing proud of the ground they are built on as having no room for the declared batter inside the
// corridor - 5.2% - and the worst of them needing 1 in 2.40 for a 12.7 m drop. Driven across one of
// them (seed 413, the line at x=-1272, y=-1560, where the land beside the formation is almost level),
// the railway's OWN contribution to the ground fell at 31-41.5% all the way from the edge of the bed
// to the far side of the corridor, against the 35.7% it declares.
//
// Robert's decision, which is not this file's to take: a fill-side retaining wall. So the excess now
// stands in one place - 2.18 m of concrete at the edge of the formation - and the face below it runs
// at 27.8-35.4%, which is the constant.
//
// ====================== WHY IT NEEDED A CHECK OF ITS OWN ======================
//
// `tools/railbatter.mjs` measures the FINISHED cross-slope and allows a face to be as steep as the
// steepest of three things, one of which is "the slope the room forces". That allowance is exactly
// this fault's exemption: a bank with no room was permitted to be as steep as it liked, counted
// separately and never asserted on. It is the right bound for the question that file asks - is this
// bank steeper than anything that could explain it - and it cannot be the bound for this one.
// `tools/rail.mjs` measures the line: gradient along the track, earthwork depths, crossings, the
// model's connectivity. A cross-section is at right angles to all of it, and that file passes on the
// world that carried this fault. `tools/railshore.mjs` measures the formation against the sea and says
// in its own closing note that the steepest figure it finds is usually this one, inland, by name.
//
// ====================== WHAT IT MEASURES, AND WHERE ======================
//
// THE FINISHED GROUND, AND ONLY WHERE THE FACE IS A FACE. The first version of this check measured the
// railway's own contribution - `railGround(...) - base(...)` - on the argument that the land cancels
// out of it. IT IS THE OTHER WAY ROUND, and the arithmetic says so in one line: the bank is written as
// the fill that is LEFT, so railGround hands back `h + (|D| - lean*out)` and `D` is `formation - h`.
// The `h` cancels from the FINISHED surface, which is therefore a plane at the declared slope whatever
// the hill does - and it is the DIFFERENCE that carries `-h`, so the difference's gradient is the
// face's plus the hill's. Measured, that version read 48.66% off a bank at seed 413 -1263.4,-1364 whose
// finished face is exactly 1 in 2.8 and whose batter reaches the country with four metres to spare.
// That is the first two ways a check goes blind at once - the wrong quantity, and a failure message
// that confidently explained a fault which was not there (AUDIT.md, "THE SIX WAYS A CHECK GOES BLIND").
//
// So: the finished cross-slope, sampled only where BOTH ENDS of the facet window stand on the straight
// part of the bank. A facet that straddles the crest has flat formation in one half, and one that
// straddles the toe has open country in the other; either way the average is a mixture of the face and
// something else, which is exactly the mixing tools/railbatter.mjs has to carry an allowance for. Where
// both ends are on the plane there is no mixture and no allowance is needed: the facet average IS the
// face's own slope, to the bit, whatever the land beneath it is doing.
//
// "On the straight part" is asked of the world, not assumed: the fill at both ends of the window must
// be deeper than the rounding at the crest and the toe can account for - CORR.round at the declared
// slope, 1.07 m - and the sample must be a whole facet clear of where `out` stops being hinged,
// 2*CORR.round from the edge of the bed. Both are read out of what city/rail.js declares.
//
// The one thing allowed on top is the cess drain, because railGround subtracts it from the same
// surface: a CORR.ditch-deep ditch cannot change the height across a facet by more than its own depth,
// so CORR.ditch/(2*FACET) is what it can add to a facet gradient. Derived from the ditch city/rail.js
// declares, exactly as tools/railbatter.mjs derives it. It is 4.25 points, and it hides nothing here:
// the drain sits at the foot of the bank, where the fill is nothing and no sample below is taken.
//
// Nothing below invents a number. The only things read out of city/rail.js are what it DECLARES -
// CORR.batter, CORR.halfBed, CORR.round, CORR.ramp, CORR.ditch, CORR.wallFace - and the one function
// both the model and this file read the per-station arrays through, `atStation`.
import assert from 'node:assert/strict'
import {B,zone,generate,World} from '../city/world.js'
import {TERRAIN,baseHeight} from '../city/terrain.js'
// A NAMESPACE IMPORT, so that this file can be run against a build of city/rail.js that has no
// retaining wall in it at all and REPORT that, rather than failing to link with a message about an
// export. A check you have never watched fail is not a check (AUDIT.md), and the build worth watching
// it fail on is the one from before the feature existed.
import * as rail from '../city/rail.js'
const {railGround,railLine,railEarth,CORR}=rail
const atStation=rail.atStation??((a,v)=>0)
const spanMids=rail.spanMids??(()=>[])

const SEEDS=[413,7,4242,32]
const FACET=B/TERRAIN.cells               // 4 m, the mesh the ground is drawn and driven on
const DECL=1/CORR.batter                  // the constant, as a gradient
const DRAIN=CORR.ditch/(2*FACET)          // what a cess drain can add to one facet gradient
const base=(s,x,y)=>baseHeight(s,x,y)
const railAt=(s,x,y)=>railGround(s,x,y,base(s,x,y),base,1)
// the railway's own contribution, and its gradient across one facet. The land cancels: this is the
// earthwork's face and nothing else.
const fillAt=(s,x,y)=>railAt(s,x,y)-base(s,x,y)                  // how much fill stands here
const faceFall=(s,x,y)=>Math.abs(railAt(s,x+FACET,y)-railAt(s,x-FACET,y))/(2*FACET)
// the rounding at the crest and the toe, as a HEIGHT: dip() rounds over CORR.round of run, so a face
// at the declared slope is within this of the straight plane for that far at each end of it
const ROUND=CORR.round*DECL

// ---------------------------------------------------------------------------------------------
// 1. THE GROUND. The earthwork's own face is no steeper than the batter it declares, anywhere outside
//    the crest's own rounding - which is where the wall stands and the only place it may be.
let sides=0,proud=0,noRoom=0,walls=0,wallM=[],bad=[],worst={g:0},worstWall={h:0}
let atCross=[],crossWorst={g:0},onFace=0
for(const seed of SEEDS){
 for(let c=-36;c<=36;c+=9)for(let j=-60;j<=120;j++){
  if(zone(seed,c,j)!=='Rail line')continue
  const L=railLine(seed,c,j);if(!L)continue
  for(let st=0;st<B;st+=FACET){
   const y=j*B+st
   const E=railEarth(seed,y,L,base)
   if(!E.taper)continue
   for(const sgn of [-1,1]){
    sides++
    const s=sgn<0?0:1
    const dv=Math.abs(y-B*Math.round(y/B))
    const crest=railAt(seed,L.x+sgn*CORR.halfBed,y)
    const land=base(seed,L.x+sgn*(CORR.halfBed+CORR.ramp),y)
    if(crest-land>.5)proud++
    // the slope the room forces, measured off the world exactly as tools/railbatter.mjs measures it
    if(crest-land>.5&&(crest-land)/(CORR.ramp-CORR.toe)>DECL)noRoom++

    const w=E.wall?E.wall[s]:0
    if(w>0){walls++;wallM.push(w);if(w>worstWall.h)worstWall={h:w,seed,x:L.x+sgn*CORR.halfBed,y}}
    // THE FILL SIDE ONLY. A cutting declares 1 in CORR.batterCut, steeper on purpose - "you are
    // digging, not tipping" - and a first run of this check held both sides to the FILL batter and
    // went red at 59.70% on a cutting at seed 7 469.1,-1272, where 66.67% is the declared face: a
    // check accusing the world of a fault in its own definition. The cut side never reaches the
    // sampling test below in any case, because nothing stands proud of the land in a cutting.
    // AND WHERE A WALL IS ALLOWED TO STAND AT ALL. The formation IS the road surface at a level
    // crossing, so city/rail.js gates the wall off the carriageway - a wall six metres from the centre
    // line would otherwise be a step in a road. Across a crossing the corridor spreads the fill over
    // its whole width instead (railGround's `climb`), and what it does there is tools/railbatter.mjs's
    // subject, not this file's: measured, 295 facets across crossings are over the declared batter and
    // the worst is 54.1% at seed 413 -1243.9,-1488, on land falling 30% under it. They are COUNTED AND
    // PRINTED below rather than dropped, because a check that quietly narrows to the part its own fix
    // reaches is the fifth way one goes blind. The boundary is the gate's own, not a number chosen here.
    const clear=dv>=CORR.roadHalf+CORR.roadRun
    const fill=E.drop[s]>=0
    for(let t=2*CORR.round+FACET;t<=CORR.ramp;t+=.5){
     const x=L.x+sgn*(CORR.halfBed+t)
     // both ends of the facet on the straight part of the bank, asked of the world
     if(fillAt(seed,x-FACET,y)<ROUND||fillAt(seed,x+FACET,y)<ROUND)continue
     onFace++
     const g=faceFall(seed,x,y)
     if(fill&&clear&&g>worst.g)worst={g,seed,x,y,wall:w}
     if(fill&&g>DECL+DRAIN+1e-6)(clear?bad:atCross).push([g,seed,x,y,t,w])
     if(fill&&!clear&&g>crossWorst.g)crossWorst={g,seed,x,y}
    }
   }
  }
 }
}
wallM.sort((a,b)=>a-b)
const q=p=>wallM.length?wallM[Math.min(wallM.length-1,Math.floor(p*wallM.length))]:0
console.log('railwall: '+sides.toLocaleString()+' station-sides on '+SEEDS.length+' seeds, '
 +proud.toLocaleString()+' of them standing more than 0.5 m proud at the edge of the bed, '
 +noRoom.toLocaleString()+' of those with no room for 1 in '+CORR.batter+' inside the corridor')
console.log('  retaining walls built: '+walls.toLocaleString()+' station-sides, median '
 +q(.5).toFixed(2)+' m, p90 '+q(.9).toFixed(2)+' m, tallest '+worstWall.h.toFixed(2)+' m'
 +(worstWall.seed?' at seed '+worstWall.seed+' '+worstWall.x.toFixed(1)+','+worstWall.y:''))
console.log('  across the level crossings, where no wall may stand: '+atCross.length.toLocaleString()
 +' facets over the declared batter, worst '+(100*crossWorst.g).toFixed(2)+'%'
 +(crossWorst.seed?' at seed '+crossWorst.seed+' '+crossWorst.x.toFixed(1)+','+crossWorst.y:'')
 +' (the crossing\'s own ramp of fill - reported, and tools/railbatter.mjs\'s subject)')
console.log('  facets landing wholly on the straight part of a bank: '+onFace.toLocaleString())
console.log('  steepest of them on the FILL side: '+(100*worst.g).toFixed(2)+'% against '
 +(100*(DECL+DRAIN)).toFixed(2)+'% allowed'+(worst.seed?' at seed '+worst.seed+' '+worst.x.toFixed(1)
 +','+worst.y+(worst.wall?' (a '+worst.wall.toFixed(2)+' m wall stands at that station)':'')
 :''))

assert(sides>5000,'only '+sides+' station-sides swept; that asserts next to nothing')
assert(onFace>5000,'only '+onFace+' facets landed wholly on the straight part of a bank. That window '
 +'is derived from CORR.round and CORR.batter, so if one of those moved it may have closed on nothing '
 +'- and "no X found at all" is usually "no X looked for" (AUDIT.md)')
assert(proud>sides/6,'only '+proud+' of '+sides+' station-sides stand clear of the ground they are '
 +'built on, which is not a survey of the railway\'s banks - widen the sweep rather than believing it')
// THE PREMISE, CHECKED, which is the half that gets dropped (AUDIT.md, "the sixth way a check goes
// blind"). This file only says something if the world still contains hillsides the declared batter
// cannot follow. If it does not, the wall is dead scenery and the assertion below is vacuous.
assert(noRoom>0,'no fill face in the world has a corridor too narrow for a bank at 1 in '+CORR.batter
 +', so there is nothing for a retaining wall to do and nothing below is testing anything. Either the '
 +'land got gentler or this sweep stopped reaching the hillsides the line runs down.')
assert(walls>0,'the railway builds no retaining wall anywhere in the world, and '+noRoom+' of its '
 +proud+' fill faces have no room for the declared batter inside the corridor. Where the batter cannot '
 +'reach, city/rail.js used to simply tip the face steeper than the constant beside it declares '
 +'(batterOf\'s own note: "a retaining wall or a viaduct is the real answer there"). CORR.wallFace and '
 +'wallOf are what build one; railEarth hands its height out as `wall`, per side, per station.')
if(bad.length){
 bad.sort((p,q)=>q[0]-p[0])
 const [g,seed,x,y,t,w]=bad[0]
 assert(false,'the railway puts a face of its own making at '+(100*g).toFixed(2)+'% on the ground at '
  +'seed '+seed+' '+x.toFixed(1)+','+y+' - '+(CORR.halfBed+t).toFixed(1)+' m out from its centre line, '
  +'with a whole facet of bank at each end of the window - and '+bad.length+' samples in all are over. The most it may '
  +'be there is '+(100*(DECL+DRAIN)).toFixed(2)+'%: city/rail.js CORR.batter, 1 in '+CORR.batter+' = '
  +(100*DECL).toFixed(2)+'%, plus what a CORR.ditch-deep cess drain can add across one '+FACET+' m '
  +'facet ('+(100*DRAIN).toFixed(2)+'%). Both ends of the window stand on the straight part of this '
  +'bank, where the face is a plane at the declared slope and the land beneath has cancelled out of '
  +'it, so none of this figure is the hill. A face over the constant here means the fill the batter cannot shed is being spread '
  +'across the whole corridor instead of held at the crest: '
  +(w>0?'a '+w.toFixed(2)+' m wall stands at this station and is not taking enough of it - check that '
   +'faceSlope and the landing floor are both sized from the drop LESS the wall.'
   :'no wall stands at this station - check wallOf against the run the face really has, '
   +'CORR.ramp - 2*CORR.round, and that the crossing gate has not switched it off everywhere.'))
}

// ---------------------------------------------------------------------------------------------
// 2. THE MODEL. The wall the model draws is the wall the ground built - the same number, to the bit.
//
// This is the half that makes the feature real rather than a shape in the height field, and it is the
// half with two famous ways of being wrong, one of which this very file has already committed: the
// cutting wall in railModel was once drawn "in the air on every slope in the world" (its own note),
// and ground shaped for a wall with nothing drawn on it is a bare cliff. Both are the same bug and
// only the number decides, so the number is compared and not the intention.
//
// HOW IT IS COMPARED WITH NO TOLERANCE AT ALL. railModel draws the courses down from the formation
// edge with a footing under the last one, so the TOPS of the concrete span exactly the height the
// ground built. The datum is the item's own `fall` read through atStation - the one function the model
// reads its three per-station arrays through - so there is no second opinion here about where a
// station is. A cutting wall stands ABOVE that datum and a fill wall at or below it, which is how the
// two are told apart without naming a coordinate in the model.
{
 globalThis.window??={THREE:{}}
 const {prop}=await import('../city/models.js')
 const rec=()=>({ox:0,oy:0,oz:0,out:[],pose(){},
  box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh,col])},
  line(){},poly(){},person(){}})
 let chunks=0,drew=0,held=0,air=[],shortfall=[],tallest=0
 for(const seed of SEEDS){
  new World(seed)
  for(let i=-36;i<=36;i+=9)for(let j=-60;j<=120;j++){
   if(zone(seed,i,j)!=='Rail line')continue
   const b=generate(seed,i,j)
   const o=b.items.find(k=>k.type==='railtrack');if(!o)continue
   chunks++
   const m=rec();m.ox=o.x;m.oy=o.y
   prop(m,o)
   // every course of wall, by the side it is on and the length of formation it belongs to
   const courses=new Map()
   for(const r of m.out){
    if(Math.abs(r[0])<=CORR.halfBed)continue          // only the walls stand outside the formation
    const k=(r[0]<0?'-':'+')+':'+r[1].toFixed(3)
    if(!courses.has(k))courses.set(k,[])
    courses.get(k).push(r[2]+r[5])                      // its TOP: Model.box takes the underside
   }
   // ...and the lengths are walked FROM THE MODEL'S OWN STATIONS, not from the boxes it drew. Walking
   // the boxes was this check's first blind spot and it was found by mutation, not by reading: with
   // railModel's wall switched off there are no concrete groups at all, so there was nothing to
   // compare and the comparison stayed silent about every one of them.
   for(const v of spanMids())for(const s of [0,1]){
    const tops=courses.get((s?'+':'-')+':'+v.toFixed(3))||[]
    const want=atStation(o.wall?.[s],v),datum=atStation(o.fall,v)
    // A FILL WALL IS THE ONE WHOSE TOP COURSE STANDS AT THE FORMATION EDGE, and that is how it is told
    // from the cutting wall without naming a colour or a coordinate: railModel lays the top course's
    // top exactly at fz(vm), which is this datum, and builds down. A cutting wall starts a course
    // ABOVE it. Asking instead for "any course below the datum" looked equivalent and is not - the
    // cutting wall is laid off the span's MEAN height, which on the one-in-one chunks at the ends of
    // a run sits a good way under the station at the span's middle, so its lowest course can fall
    // below this datum and read as a wall in the air that is not there.
    const got=tops.some(t=>Math.abs(t-datum)<1e-6)
     ?datum-Math.min(...tops.filter(t=>t<datum+1e-6)):0
    if(want>0)held++
    if(got>0)drew++
    if(got>tallest)tallest=got
    // a wall in the air: concrete under the formation edge where the ground builds no wall
    if(want<=0&&got>0)air.push('seed '+seed+' chunk '+i+','+j+' at v='+v.toFixed(1)+', side '+(s?'+':'-')
     +': '+got.toFixed(3)+' m of course drawn where the ground builds none')
    // ...and a cliff: a wall in the ground with nothing, or not enough, drawn on it
    if(want>0&&Math.abs(got-want)>1e-6)shortfall.push('seed '+seed+' chunk '+i+','+j+' at v='+v.toFixed(1)
     +', side '+(s?'+':'-')+': the ground holds '+want.toFixed(3)+' m of fill behind a wall and the '
     +'model draws '+got.toFixed(3)+' m of course')
   }
  }
 }
 console.log('  model: '+chunks+' rail chunks built, '+held+' lengths of formation where the ground '
  +'holds fill behind a wall, '+drew+' where the model draws courses of one, tallest '
  +tallest.toFixed(2)+' m')
 assert(chunks>=300,'only built '+chunks+' track models; the wall stands on a handful of chunks in the '
  +'world, so a sweep that skips chunks is a sweep that never builds one')
 assert(held>0,'not one length of formation in '+chunks+' rail chunks has fill held behind a wall, so '
  +'nothing below compares anything. Either the world lost its steep hillsides or railIn has stopped '
  +'being handed the base height and the shore mask it needs to ask railEarth for the wall at all.')
 assert(!air.length,air.length+' length(s) of retaining wall are drawn with no wall in the ground '
  +'under them - a row of concrete in mid-air, which is what railModel\'s cutting wall did before it '
  +'was moved to the toe of the slope it holds up:\n   '+air.slice(0,6).join('\n   ')
  +'\n  The model must draw the height railEarth hands it in `wall`, never one guessed off `side`.')
 assert(!shortfall.length,shortfall.length+' length(s) of bank are shaped for a wall the model does '
  +'not draw, or does not draw to its full height - which is a bare cliff at the edge of the '
  +'formation:\n   '+shortfall.slice(0,6).join('\n   ')
  +'\n  railModel draws `courses`+1 courses of held/courses down from fz(vm), so the tops span exactly '
  +'`held`. If these two numbers have drifted apart, the datum or the footing course has moved.')
}

console.log('railwall: OK')
