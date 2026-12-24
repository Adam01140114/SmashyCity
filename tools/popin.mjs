// CARS OUT OF THIN AIR.
//
// Robert: "also increase the render distance, i never wanna see cars spawning out of thin air right
// in front of me, that takes away from the realism".
//
// Two files had to agree and nothing made them. third.js washes the world out to nothing at its fog's
// far edge; traffic.js decides where a car is born and where it is recycled. They were set years
// apart and were flatly inconsistent: born at 117 m, invisible only past 150, recycled at 198 - so a
// car appeared in plain sight ahead of you, and the SAME car could be deleted behind you at a
// distance it had been perfectly willing to be created at. Every traffic check passed throughout,
// because each file was self-consistent and nothing ever read the two together.
//
// This is that missing read. It is deliberately a check across files rather than within one.
import assert from 'node:assert/strict'
import {readFileSync} from 'fs'
import {SPAWN_NEAR,SPAWN_FAR,KEEP,TRAFFIC_CAP} from '../city/traffic.js'

// (third.js cannot be imported here - it reaches for THREE on window - so its numbers are read out
//  of the source. If it stops declaring them this way the check fails loudly rather than silently.)
const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
const m=third.match(/export const FOG_NEAR=([\d.]+),FOG_FAR=([\d.]+)/)
assert(m,'third.js no longer declares FOG_NEAR/FOG_FAR as a pair of plain numbers, so nothing can '
 +'hold the spawn distances to how far the player can actually see')
const FOG_NEAR=+m[1],FOG_FAR=+m[2]
// and they have to be the numbers the fog is actually built and updated with, not decoration
assert(/new T\.Fog\([^)]*FOG_NEAR,FOG_FAR\)/.test(third),'the fog is built with literals again')
assert(/f\.near=FOG_NEAR-|f\.far=FOG_FAR-/.test(third),'the fog is updated with literals again, so '
 +'the exported numbers are a comment and the real draw distance is something else')

// 1. THE COMPLAINT. A car must not be able to be born anywhere the player can see.
assert(SPAWN_NEAR>FOG_FAR,'traffic is born as close as '+SPAWN_NEAR+' m and the world is still '
 +'visible out to '+FOG_FAR+' m. That is a car appearing out of nothing in front of the player, '
 +'which is the thing Robert was looking at')
assert(SPAWN_NEAR-FOG_FAR<60,'traffic is born '+(SPAWN_NEAR-FOG_FAR)+' m beyond anything you can '
 +'see. That is further than it needs to be and every metre of it is simulated')

// 2. AND IT MUST NOT BE DELETED WHERE IT COULD BE CREATED. The old rule culled at 198 m and spawned
//    out to 183 - a 15 m band where a car was alive, and a car 10 m further out was impossible.
assert(KEEP>SPAWN_FAR,'traffic is recycled at '+KEEP+' m and born as far out as '+SPAWN_FAR+' m, so a '
 +'car can be deleted the frame after it is created - and the spawner will try again, forever')
assert(KEEP>FOG_FAR+20,'traffic is recycled at '+KEEP+' m while the player can see to '+FOG_FAR
 +' m - cars would wink out at the edge of sight, which is the same fault at the other end')
assert(SPAWN_FAR>SPAWN_NEAR+20,'the spawn ring is only '+(SPAWN_FAR-SPAWN_NEAR)+' m deep: too thin '
 +'to place a car on a road that happens to run the right way, and the spawner will fail and retry')

// 3. THE COST OF THE ROOM. Pushing the ring out makes the simulated circle bigger, and the same
//    number of cars over a bigger circle is a THINNER city - which is the opposite of the ask. The
//    cap has to have moved with it. (198 m and 52 cars was the state this was measured from.)
{
 const was={keep:198,cap:52}
 const area=KEEP*KEEP/(was.keep*was.keep)
 assert(TRAFFIC_CAP>=was.cap*area*.92,'the simulated circle is '+area.toFixed(2)+' times the area it '
  +'was and the cap went from '+was.cap+' to '+TRAFFIC_CAP+'. That is '
  +(TRAFFIC_CAP/area).toFixed(0)+' cars\u2019 worth of density where there used to be '+was.cap
  +' - the streets would read as emptier, which is not what was asked for')
 assert(TRAFFIC_CAP<=was.cap*area*1.25,'the cap is '+TRAFFIC_CAP+' for a circle '+area.toFixed(2)
  +' times the old one. Every car is a full physics body and an AI - this is a frame-rate decision '
  +'being made as a side effect of a draw-distance one')
}

// 4. The constants are the ones traffic.js actually uses, not a second set beside the literals.
{
 const src=readFileSync(new URL('../city/traffic.js',import.meta.url),'utf8')
 const body=src.slice(src.indexOf(' spawn(kind){'))
 for(const [lit,name] of [['117','SPAWN_NEAR'],['183','SPAWN_FAR'],['125+r()*46','the spawn radius'],
  ['>=52','the cap']])
  assert(!body.includes(lit),'traffic.js still has the old literal '+lit+' in it, so '+name+' is '
   +'exported and ignored')
 assert(/distance\(a,g\.nearest\(a\)\)<\([^)]*KEEP\)/.test(src)||src.includes(':KEEP)'),
  'the recycle radius is a literal again')
}

console.log('pop-in: the world washes out at '+FOG_FAR+' m (from '+FOG_NEAR+'), traffic is born at '
 +SPAWN_NEAR+'-'+SPAWN_FAR+' m - '+(SPAWN_NEAR-FOG_FAR)+' m beyond anything you can see, where it '
 +'used to be born 33 m INSIDE it - and kept to '+KEEP+' m, with the cap at '+TRAFFIC_CAP+' to hold '
 +'the density over a circle '+(KEEP*KEEP/(198*198)).toFixed(2)+' times the old one')
