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
import {World} from '../city/world.js'
import {airport} from '../city/airport.js'

const fail=m=>{console.error('apron: '+m);process.exit(1)}
const B=48, w=new World(413)

let chunks=0, items=0
const kinds=new Map()
const onStrip=[]
for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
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

if(chunks<20)fail('only '+chunks+' airport chunks found, so this proves little')

// 1. Furnished. The old build sat at 4.2; anything near that means the apron is bare again.
const per=items/chunks
if(per<6)fail('the airport is back to '+per.toFixed(1)+' items a chunk, which is a field with a shed in it')

// 2. Furnished with a VARIETY, not one type repeated. Runway lights alone used to make the number
//    look respectable, which is why this counts kinds and not pieces.
const solid=[...kinds].filter(([t,n])=>t!=='rlight'&&n>=5).length
if(solid<6)fail('only '+solid+' kinds of thing on the airfield besides runway lights, wanted a working apron')

// 3. NOTHING SOLID ON THE RUNWAY. This is the one that must never be deleted.
if(onStrip.length)fail('solid things are standing on the runway: '+onStrip.slice(0,4).join(', '))

console.log('apron: '+chunks+' airport chunks at '+per.toFixed(1)+' items each (was 4.2), '+solid
 +' kinds beyond the runway lights, and the strip is clear')
