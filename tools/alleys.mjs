#!/usr/bin/env node
// CAN A CAR GET BETWEEN TWO BUILDINGS?
//
// Robert: "also make sure the spaces between stores and sruff like that is wider so a car can easily
// drive in between them".
//
// It could not. Measured on seed 413 over the 841 chunks of a +-14 sweep, the gap between two of a
// city block's buildings AS DRAWN ran 1.60 m to 11 m, median 3.60, and 57 of the 413 pairs were
// narrower than the 3.2 m of the widest thing that drives on a road. A row of shops was a wall.
//
// WHAT THIS CHECK IS ABOUT, and it is not a number in city/world.js. The nominal gap was 3.6 m and
// was never what reached the player: a chunk is laid out on the square 48 m grid and then projected
// onto the bent street lattice (city/alignment.js alignBlock), and that projection acts on the
// 8.77 m between two plot CENTRES while the boxes keep their size. At its worst local scale, 0.763,
// 8.77 m of centres becomes 6.69 and a 5.17 m plot leaves 1.52 m of gap. So this check reads the
// chunks THE WORLD ACTUALLY BUILDS - post-projection, through World.at() - and never looks at the
// source of city/world.js at all (tools/spellbound.mjs: a check pinned to the spelling of an
// expression fails on every improvement to the thing it guards).
//
// WHAT IT ASSERTS:
//  1. Every drawn gap clears the widest car in city/physics.js `autos`, read off the table rather
//     than typed, so a wider vehicle added tomorrow makes this check red until the world widens.
//  2. The typical gap clears a full ALLEY - the car plus half its own width - so the world cannot
//     drift back to "it fits if you line it up perfectly".
//  3. And the buildings are still buildings: a block whose plots have been shrunk to nothing would
//     pass 1 and 2 and would not be a city.
//
// THE NARROWEST GAP IN THE WORLD IS THE STARTING CITY'S, at 4.00 m, and it is reported by name below
// rather than asserted away. city/living.js lays out its twelve chunks itself, at a typed 16 and 32 m
// across the chunk, and 4.00 m clears the widest car by 40 cm a side - passable, under the 4.80 m
// alley the rest of the city now keeps. PROGRESS-LOOP.md 2026-12-31 has why it was left: putting it
// through the same door takes its houses from 11 x 10 to 4.57 square.
import assert from 'node:assert/strict'
import {World,B,bldg,ALLEY} from '../city/world.js'
import {autos} from '../city/physics.js'

// the widest thing that drives on a road - a tank is cls 'car', a boat and a helicopter are not
const WIDEST=Math.max(...Object.values(autos).filter(p=>p.cls==='car').map(p=>p.w))
// the types a city block stands on its four plots. Named here rather than "everything solid"
// because a rock pile, a container stack and a row of market stalls are not what Robert asked
// about and each is correct at a spacing a car cannot take.
const BUILT=new Set(['shop','diner','house','office','depot','garage','parkade','firehall'])

const pairs=[],plots=[]
const seeds=[413,7]
for(const seed of seeds){
 const w=new World(seed)
 for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
  let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
  if(!b)continue
  const built=(b.items||[]).filter(o=>o.block&&!o.gone&&!o.pave&&!o.inner&&BUILT.has(o.type))
  for(const o of built)plots.push(Math.min(o.w,o.l))
  for(let a=0;a<built.length;a++)for(let c=a+1;c<built.length;c++){
   const A=built[a],C=built[c]
   // the two axes: a gap along one where the boxes face each other across it on the other
   for(const ax of [0,1]){
    const dc=ax?Math.abs(A.y-C.y):Math.abs(A.x-C.x), sp=ax?(A.l+C.l)/2:(A.w+C.w)/2
    const oc=ax?Math.abs(A.x-C.x):Math.abs(A.y-C.y), os=ax?(A.w+C.w)/2:(A.l+C.l)/2
    if(oc>=os-1)continue                       // not facing each other across this gap
    const gap=dc-sp
    if(gap<0||gap>30)continue                  // a cross street is not an alley
    pairs.push({gap,what:A.type+'/'+C.type,zone:b.zone,at:b.i+','+b.j,seed})
   }
  }
 }
}
assert(pairs.length>400,'only '+pairs.length+' pairs of block buildings found over '+seeds.length
 +' seeds - the sweep is wrong, not the world')
pairs.sort((p,q)=>p.gap-q.gap)
const q=f=>pairs[Math.min(pairs.length-1,Math.floor(f*pairs.length))].gap
const tight=pairs.filter(p=>p.gap<WIDEST)

// --- 1: a car fits, everywhere ---------------------------------------------------------------
assert(!tight.length,tight.length+' of '+pairs.length+' gaps between two of a block\'s buildings are '
 +'narrower than the '+WIDEST.toFixed(2)+' m of the widest car in city/physics.js. The worst: '
 +tight.slice(0,4).map(p=>p.gap.toFixed(2)+' m between '+p.what+' at '+p.at+' ('+p.zone+', seed '
 +p.seed+')').join('; ')+'. A row of shops a car cannot get between is a wall.')

// --- 2: and it fits with room to steer, typically --------------------------------------------
const want=ALLEY()
assert(q(.25)>=want-.1,'a quarter of the gaps are under '+q(.25).toFixed(2)+' m against an alley of '
 +want.toFixed(2)+' m (the widest car plus half its own width). The median is '+q(.5).toFixed(2)
 +'. Fitting is not the same as being able to drive in.')

// --- 3: ...without the buildings having been shrunk to nothing -------------------------------
plots.sort((a,b)=>a-b)
const med=plots[plots.length>>1], small=plots[Math.floor(plots.length*.01)]
assert(med>=4,'the median city building is '+med.toFixed(2)+' m across. The alley cannot be bought '
 +'by thinning the city out - Robert asked for wider gaps between the shops, not for kiosks.')
assert(small>=WIDEST,'one building in a hundred is under '+small.toFixed(2)+' m across, which is '
 +'narrower than the car parked outside it')

console.log('alleys: '+pairs.length+' gaps between a block\'s buildings over '+seeds.length+' seeds · '
 +'narrowest '+q(0).toFixed(2)+' m ('+pairs[0].what+' at '+pairs[0].at+', '+pairs[0].zone+'), p25 '
 +q(.25).toFixed(2)+', median '+q(.5).toFixed(2)+', against a '
 +WIDEST.toFixed(2)+' m widest car and a '+want.toFixed(2)+' m alley · the buildings are '
 +small.toFixed(2)+'-'+plots[plots.length-1].toFixed(2)+' m across, '+med.toFixed(2)+' at the median')
