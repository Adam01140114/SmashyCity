// Glasswater Falls.
//
// A named stop on the north coast scenic drive with a viewpoint, a directory and a trail post, and no
// water falling in it. Two checks had to pass before building anything, because the two attempts before
// this at "that region is missing its thing" were both wrong: no falls items anywhere in it, and no
// module drawing one. Amber Falls fails the first and passes the second - earth.js draws its cascade at
// a fixed place - which is why a census of a region's ITEMS is not a census of what is in it.
//
// The water hangs on the terrain, so the terrain is what this measures. If the coast stops being a cliff
// here the fall would pour down thin air and nothing would say so until somebody drove past.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {ground} from '../city/terrain.js'
import {FALLX,FALLY,STRANDS,SPREAD,STEP,REACH,faceDrop} from '../city/glasswater.js'

// Wired into the per-frame scene draw, beside the valley's cascade, which gates itself the same way.
{
 const streets=await readFile(new URL('../city/streets.js',import.meta.url),'utf8')
 const live=streets.split('\n').filter(l=>!l.trim().startsWith('//'))
 const call=live.find(l=>l.trim().startsWith('glasswaterFalls(this,g,focus,ground)'))
 assert(call,'the falls are never drawn - no live call, only the words')
 const after=live.findIndex(l=>l.trim().startsWith('glasswaterFalls('))
 const before=live.findIndex(l=>l.trim().startsWith('cascade(this,g,focus,ground)'))
 assert(before>=0&&after>before,'the falls should be drawn with the other water, after the valley cascade')
 // And the thing I nearly built twice: Amber Falls already has one. If this ever stops being true the
 // region loses its name's meaning, and nothing else in the suite would notice.
 const earth=await readFile(new URL('../city/earth.js',import.meta.url),'utf8')
 assert(/export function cascade\(/.test(earth),'Amber Falls lost the cascade that gives it its name')
}

// The face, measured on every seed. A fall needs a cliff, and this one is 120 m of it.
let worst=Infinity
for(const seed of [1,7,413,9001,2,11]){
 const drop=faceDrop(seed)
 worst=Math.min(worst,drop)
 assert(drop>70,'the coast at Glasswater Falls drops only '+drop.toFixed(1)+' m on seed '+seed+', which is a slope not a fall')
 // And it has to be AT Glasswater Falls. faceDrop measures the ground wherever FALLY happens to be, so
 // moving the fall 2.4 km up the coast passed every assertion here - it simply found another cliff.
 {
  const {generate}=await import('../city/world.js')
  const z=generate(seed,Math.floor(FALLX[1]/48),Math.floor(FALLY/48)).zone
  const z2=generate(seed,Math.floor(FALLX[0]/48),Math.floor(FALLY/48)).zone
  assert(z==='Glasswater Falls'||z2==='Glasswater Falls',
   'the fall is at '+z+'/'+z2+', not Glasswater Falls - it has been moved off the region it is named for')
 }
 // Monotonic down the fall line: water does not run uphill, and a bump partway would leave the sheet
 // buried in the hillside for a step and sticking out of it for the next.
 let last=Infinity
 for(let x=FALLX[0];x>=FALLX[1];x-=STEP){
  const h=ground(seed,x,FALLY)
  assert(h<=last+.6,'the fall line rises again at x='+x+' on seed '+seed+', so the water would run uphill')
  last=h
 }
 // It has to end at the bottom, by the road, not on a ledge above it.
 assert(ground(seed,FALLX[1],FALLY)<14,'the foot of the fall is '+ground(seed,FALLX[1],FALLY).toFixed(1)+' m up on seed '+seed)
}

// The strands have to cover the fall line without gaps between them, and the draw gate has to reach far
// enough back that you see the whole thing rather than coming upon it.
assert(SPREAD<=1.6,'the strands are '+SPREAD+' m apart, which leaves daylight between them')
assert(STRANDS>=3,'a '+STRANDS+'-strand fall is a trickle on a 120 m face')
assert(STRANDS<=9,STRANDS+' strands at '+SPREAD+' m apart is a curtain '+(STRANDS*SPREAD).toFixed(1)+' m wide')
assert(STEP<=4,'a '+STEP+' m step down a cliff this steep will stair-step visibly')
assert(REACH[0]>=FALLX[0]-FALLX[1]&&REACH[1]>120,'the falls stop being drawn before you can see all of them')

console.log('glasswater: a '+worst.toFixed(0)+'-'+faceDrop(7).toFixed(0)+' m face on every seed, the fall line falling all the way to the road, '+STRANDS+' strands - ok')
