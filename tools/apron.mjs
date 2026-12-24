// THE AIRPORT, AND THE RUNWAY NOBODY MUST PARK ON.
//
// Ranking every zone by items per chunk put the airport third from the bottom: 57 chunks - one of
// the largest driveable areas in the game - at 4.2 items each, and 166 of those were runway edge
// lights. A terminal, a tower, two hangars, a windsock and two planes spread over 140 by 100 metres
// is a field with a shed in it. It is now furnished out of types that already existed.
//
// The half of this check that will still matter in a year is the SECOND half. An airport's whole
// point is a long clear strip, and it is the one place in the game where "put something here" and
// "do not put anything here" sit ten metres apart. A container dropped on the centreline is a wall
// you meet at full speed, and nothing else in the suite knows the runway is special.
import {World,zone} from '../city/world.js'
import {airport} from '../city/airport.js'

const fail=m=>{console.error('apron: '+m);process.exit(1)}
const B=48, w=new World(413)

// WHERE THE AIRFIELDS ARE IS ASKED, NOT ASSUMED. This used to walk a fixed 37 x 37 chunk box round
// the origin, which is a pinned place - AUDIT.md, "A check that pins a PLACE, or a tick budget, stops
// testing when the game grows past it". world.js now chooses a district from the SHAPE OF THE GROUND
// it sits on rather than from a blind hash, and 'Dry lake' - the flattest of the eight, and the zone
// half of whose blocks are an airfield - is the one that loses wherever the land is hilly. The land
// round the start is hillier than the map's average, so the airfields inside that box went from 57
// chunks to 9 and this check said, correctly, that it was proving nothing. The box was never the
// question: the question is whether the airfields the world DOES have are furnished and their strips
// clear. zone() is pure and costs nothing to ask, so find them - and then stream only their chunks,
// which is also a fortieth of the work the box did (1,369 chunks streamed to look at 57).
const SEARCH=60       // chunks out from the start to look for them
const WANT=7          // airfields to examine - 63 chunks, the size of the sample this check had
const fields=[]
for(let i=-SEARCH;i<=SEARCH;i++)for(let j=-SEARCH;j<=SEARCH;j++){
 if(zone(413,i,j)!=='Airport')continue
 const bi=Math.floor(i/3),bj=Math.floor(j/3),k=bi+','+bj
 if(!fields.some(f=>f.k===k))fields.push({k,bi,bj,d:Math.hypot(bi*3+1.5,bj*3+1.5)})
}
// nearest the start first, so the sample is the same every run and is the part of the world a player
// actually reaches (and a tie between two equidistant fields is broken by name, not by loop order)
fields.sort((a,b)=>a.d-b.d||a.k.localeCompare(b.k))
const take=fields.slice(0,WANT)
if(!take.length)fail('no airfield anywhere within '+SEARCH+' chunks of the start')

let chunks=0, items=0
const kinds=new Map()
const onStrip=[]
for(const F of take)for(let a=0;a<3;a++)for(let b2=0;b2<3;b2++){
 const i=F.bi*3+a, j=F.bj*3+b2
 let b; try{ w.stream(i*B,j*B,0); b=w.at(i*B,j*B) }catch(e){ continue }
 if(!b||!/airport|airfield/i.test(b.zone||''))continue
 chunks++; items+=(b.items||[]).length
 const A=airport(i,j)
 for(const o of b.items||[]){
  kinds.set(o.type,(kinds.get(o.type)||0)+1)
  // o.y is ALREADY a world coordinate - put() hands add() a chunk-relative offset and add()
  // converts. The first version of this check wrote b.y+o.y, double-counting the chunk origin, so
  // every distance it computed was nonsense and the runway guard matched nothing. It passed with
  // containers sitting on the centreline. Mutation testing is the only reason that is not still
  // true: three of four mutations went straight through, including both runway ones.
  const wy=o.y
  // The strip and its lights live at A.y0+80, lights at +-8.6. Anything solid inside the band is a
  // hazard. The lights themselves and the surface markings are meant to be there.
  if(o.type==='rlight'||o.type==='cone'||!o.block)continue
  const d=Math.abs(wy-(A.y0+80))
  if(d<13)onStrip.push(o.type+' at '+Math.round(d)+' m from the centreline')
 }
}

// Still a guard against proving nothing - but now it can only fire if the world really has no
// airfields near the start, rather than if they have merely moved. (Seven fields is 63 chunks; this
// trips below two.)
if(chunks<20)fail('only '+chunks+' airport chunks found across '+take.length+' airfields ('+fields.length
 +' within '+SEARCH+' chunks of the start), so this proves little')

// 1. Furnished. The old build sat at 4.2; anything near that means the apron is bare again.
const per=items/chunks
if(per<6)fail('the airport is back to '+per.toFixed(1)+' items a chunk, which is a field with a shed in it')

// 2. Furnished with a VARIETY, not one type repeated. Runway lights alone used to make the number
//    look respectable, which is why this counts kinds and not pieces.
const solid=[...kinds].filter(([t,n])=>t!=='rlight'&&n>=5).length
if(solid<6)fail('only '+solid+' kinds of thing on the airfield besides runway lights, wanted a working apron')

// 3. NOTHING SOLID ON THE RUNWAY. This is the one that must never be deleted.
if(onStrip.length)fail('solid things are standing on the runway: '+onStrip.slice(0,4).join(', '))

console.log('apron: '+chunks+' airport chunks over the '+take.length+' airfields nearest the start (of '
 +fields.length+' within '+SEARCH+' chunks) at '+per.toFixed(1)+' items each (was 4.2), '+solid
 +' kinds beyond the runway lights, and the strip is clear')
