// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {line,bypass,name,start,end} from '../city/mesa.js'
import {TERRAIN} from '../city/terrain.js'

// The mesa is the one piece of country the standard verge never reaches: `block()` in mesa.js builds its
// own items and nothing in verge.js runs here. So until the delineators there was nothing at all marking
// the edge of either road - no marker post, no fence, no rail - and at night, which is when this country
// looks its best, the tarmac simply ended in the dark.
//
// The numbers below are deliberately NOT imported from mesa.js. A check that reads the constant it is
// asserting against passes whatever that constant becomes, which has cost this project an afternoon more
// than once. A post belongs just past the edge of the road and well short of the rocks.
//
// THE EDGE OF THE ROAD IS THE EXCEPTION, and it is not the same kind of number. mesa.js's constants are
// what this check is JUDGING; the road's half width is the ruler it judges them against, and a ruler
// has to be the one everybody else is using. It used to be a literal 6.6 here and in eight other
// checks - tools/divide, hills, kestrel, obsidian, squad, starfall, verge and wildlife - which is how
// every one of them would have stayed green through a widening of the road, with the sheep, the
// soldiers, the fence posts and these marker posts all standing in the new asphalt. They read
// TERRAIN.roadEdge now, so a widening turns them red, which is the only thing that would ever have
// told anybody. (city/alignment.js cannot read it - it is imported BY terrain.js - so it keeps a
// literal of its own, and tools/cutfill.mjs now asserts the two agree.)
const CLEAR=TERRAIN.roadEdge
let posts=0,amber=0,white=0,offs=[],zones=new Set(),chunks=0

const src=await readFile(new URL('../city/mesa.js',import.meta.url),'utf8')
// Matched on a live line, not a commented-out one.
assert(/\n *add\('mesaPost',u,v,[\d.]+,[\d.]+,[\d.]+,'plastic'/.test(src),'the delineators are gone, or are no longer plastic')

const MATS=(await readFile(new URL('../city/game.js',import.meta.url),'utf8')).match(/const materials=\{([^}]*)\}/)[1]
const BREAKS=new Set([...MATS.matchAll(/(\w+):\[([^,]+),([^,]+),/g)].filter(m=>Number.isFinite(Number(m[3]))).map(m=>m[1]))
assert(BREAKS.has('plastic')&&!BREAKS.has('stone'),'the materials table did not parse: '+[...BREAKS])

for(const seed of [413,9001,7]){
 const w=new World(seed)
 for(let j=40;j<=70;j++)for(let i=-30;i<=30;i++){
  w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b)continue
  const mine=b.items.filter(o=>o.type==='mesaPost')
  if(!mine.length)continue
  chunks++;zones.add(b.zone)
  for(const o of mine){
   posts++;o.style?amber++:white++
   // It has to be a thing you can flatten. A delineator you bounce off is a bollard.
   assert(BREAKS.has(o.mat),'a delineator made of '+o.mat+', which does not break')
   assert(o.block,'a delineator you cannot hit is painted on')
   assert(o.h>.8&&o.h<1.4,'a delineator '+o.h+' m tall, which is a bollard or a kerb stone')
   // Against whichever road it belongs to - the nearer one, since both run through these chunks.
   const dr=Math.abs(o.x-line(seed,o.y)),db=Math.abs(o.x-bypass(seed,o.y))
   const [d,half]=[Math.min(dr,db),CLEAR]
   offs.push(d-half)
   // In the carriageway is worse than nowhere: you would hit them driving normally.
   assert(d>half,'a delineator '+d.toFixed(1)+' m from the middle of a road whose edge is at '+half)
   // And out in the rocks it is not marking anything.
   assert(d<half+4,'a delineator '+(d-half).toFixed(1)+' m beyond the edge, which marks nothing')
   assert(o.y>=start-48&&o.y<=end+48,'a delineator at y '+o.y+', outside the mesa')
  }
 }
}
assert(zones.size===3,'delineators in only '+zones.size+' of the three mesa zones: '+[...zones])
assert(posts>400,'only '+posts+' delineators over the whole mesa')
// Amber one side, white the other. One colour is decoration; two are information.
assert(amber>0&&white>0,'the delineators are all one colour ('+amber+' amber, '+white+' white)')
const skew=Math.abs(amber-white)/posts
assert(skew<.2,'the delineators are '+amber+' amber to '+white+' white, which is not a side-by-side rule')
console.log('mesa: '+posts+' delineators over '+chunks+' chunks of '+[...zones].join(', ')+', '
 +amber+' amber / '+white+' white, '+(offs.reduce((a,b)=>a+b,0)/offs.length).toFixed(2)+' m past the edge - ok')
