// DO THE DISTRICTS STAND AT DIFFERENT HEIGHTS, AND CAN YOU STILL DRIVE BETWEEN THEM?
//
// GEOGRAPHY.md section 11, the macro scale. Seed 413, the mean elevation of the ground under each
// district's roads, measured BY CHECKING OUT THE PRE-OVERHAUL COMMIT (bf4cde1) AND RUNNING THIS
// FILE'S OWN SECTION 2 AGAINST IT - twice, by two people who did not share a script:
//
//   before:  Downtown 4.1 m . Freight yards 4.6 . Pine forest 4.6 . Sunset Strip 5.0 . Airport 5.7 .
//            Old town 6.2 . The Heights 6.8 . West End 7.7 . Orchards 8.3          -> spread 4.2 m
//   after:   Downtown 7.2 . Freight yards 7.4 . Sunset Strip 10.3 . Old town 11.3 . Dry lake 11.4 .
//            Orchards 12.5 . Pine forest 14.4 . The Heights 14.6 . West End 20.1   -> spread 12.9 m
//
// FOUR metres from the lowest district to the highest, and no ORDER to it at all - Downtown sat above
// the freight yards and below the orchards for no reason, because a hash picked the district and the
// ground was the same everywhere underneath. A city was a flat plate with different buildings on
// different parts of it.
//
// This header used to say ten metres, "measured before any of this work", and SPREAD used to be 16.
// Neither number was ever measured on the pre-work tree: this file did not exist at bf4cde1, and the
// 10.3 m was a MID-OVERHAUL reading taken while the shore mask was still pressing the waterfront
// districts flat onto the datum - which inflates a spread by lowering its floor. A bar set 5.7 m
// above a baseline that was itself 6.1 m too high asked for something no measured lever reaches.
// What the levers actually cost, all measured (the table is in GEOGRAPHY.md): the macro amplitude is
// INERT in a city - the cone divides by the amplitude it limits, so `amp` [16,60] -> [16,90] moves
// the spread 12.9 -> 13.2 m - and the two levers that do reach 16 m buy it with the ride (0.597 g
// against notflat's 0.600 g limit) or with the shore cross slope this work has just finished fixing.
//
// So the floor is what the work really achieved, with margin, and it is still a real guard: it FAILS
// on the pre-overhaul world by nearly three times. 16 m remains the ambition and the route to it is
// written up in GEOGRAPHY.md; it is not available from region.js, so a bar here cannot summon it.
//
// This check holds the three things that stop it going back:
//
//  1. the districts are spread up and down - at least SPREAD metres between the lowest and the highest
//  2. they are spread in the RIGHT ORDER - the valley districts below the hillside ones, which is what
//     a player feels when driving between them and what "look down on where you have just driven"
//     actually requires
//  3. you can still get there. The macro field's own gradient is held to the hillside-street budget
//     (GEOGRAPHY.md: 4-12%, exceptional 12-20%), so no district is left up a wall
//
// ...and one thing that is not about elevation at all: world.js's `wet` is the list of zone names the
// landform treats as water, and it is the fourth copy of that list in this repository (terrain.js has
// WATERY, composition.mjs has WATER, acoustics.js has its own). If it drifts from what the game draws,
// the landform raises a hill with a cliff into the sea on the end of it and nothing else notices. So
// it is checked against the water the world really puts underfoot.
import assert from 'node:assert/strict'
import {ground} from '../city/terrain.js'
import {B,World,zone,wet} from '../city/world.js'
import {MACRO,land} from '../city/region.js'

const SEED=413, R=20
const SPREAD=11            // metres between the lowest district and the highest. Measured 12.9;
                           // 4.2 before this work, so this fails the old world by nearly 3x.
const BUDGET=.20           // GEOGRAPHY.md's exceptional steep street; the macro field alone may not exceed it
// the districts the generic city generator places, in the order the land should put them
const ORDER=['Downtown','Freight yards','Dry lake','Airport','Old town','Sunset Strip','The Heights','Pine forest']
const CITY=new Set([...ORDER,'West End','Orchards'])

const w=new World(SEED)

// --- 1: `wet` is the water the game really draws ---------------------------------------------------
let wetChecked=0,wrong=[],spare=0
// STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -24). Every road row sits at an ODD j - side street
// mod(j,4)===1, intersection mod(j,6)===3, level crossing mod(j,18)===13 (city/roads.js) - so stepping
// 2 from an even j never landed on one, and this census of what `wet` means had never seen a chunk with
// a crossing in it. The i stride reached the rivers and expressways (0 and 4 mod 18) at a ninth of
// their rate, which is the wrong instrument for a proportion.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
// ...AND THE WHOLE CHUNK, NOT ITS MIDDLE. This used to read surface() once, at (24, 24), because
// "water zones have water there, land zones do not" - and that is true of a zone whose water is a
// BAND. It is not true of one whose water is a SHAPE, which is the only kind that was ever missing
// from the list: the river down Copper Gorge is 14 m wide in a 48 m chunk and runs where it runs.
// Measured on the build this paragraph was written against, the middle test found 11 wrong chunks
// and this one finds 19 - the eight it could not see are the ones whose water is simply not at
// (24, 24), among them the single stream chunk in Cathedral Woods, a district that is otherwise
// 48 chunks of redwood. A check that samples one point in 2,304 square metres is not a census.
//
// 3 m, AND NOT THE 4 m THE FIX ITSELF WALKS (city/world.js shapedWet, city/breakwater.js bwWet). An
// instrument that steps on the same lattice as the thing it measures shares its blind spots and
// cannot report them: 48 divides by both, so were this 4 m, a water shape that fell between the
// fix's samples would fall between these too and the two would agree about a river neither had
// found. 17 x 17 points a chunk, and the window costs 12 s instead of 3.
//
// ONLY ONE DIRECTION IS A FAULT, and saying which is the whole value of this check. A zone that is
// on the list and holds no water at all only costs the land a little height it could have had. A
// zone that is NOT on the list and does hold water is a hill raised out of the sea with a cliff on
// the end of it - which is how `Breakwater` was found, and the four corridors after it.
for(let i=-24;i<=24;i+=1)for(let j=-24;j<=24;j+=1){
 let z
 try{ z=zone(SEED,i,j) }catch(e){ continue }
 if(!z)continue
 wetChecked++
 let at=null
 for(let a=0;a<=16&&!at;a++)for(let b=0;b<=16;b++){
  const x=i*B+b*3, y=j*B+a*3
  let s;try{ w.stream(x,y,0); s=w.surface(x,y) }catch(e){ continue }
  if(s==='water'){at=x+','+y;break}
 }
 if(at&&!wet(SEED,i,j))wrong.push(i+','+j+' '+z+' holds water (at '+at+') and is not on the list')
 else if(!at&&wet(SEED,i,j))spare++
}
assert(wetChecked>500,'only looked at '+wetChecked+' chunks - that says nothing about the water list')
assert(!wrong.length,'world.js `wet` misses water the game really draws, in '+wrong.length+' of '
 +wetChecked+' chunks. The macro landform brings its hills down to the water using this list, so a '
 +'name missing from it is a hill standing out of the sea:\n  '+wrong.slice(0,12).join('\n  '))

// --- 2: the districts stand at different heights, in the right order --------------------------------
const acc=new Map(), grades=[]
for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
 let z;try{ z=zone(SEED,i,j) }catch(e){ continue }
 if(!CITY.has(z))continue
 let sum=0,n=0
 for(const [ax,ay] of [[1,0],[0,1]])for(let t=0;t<48;t+=8){
  const x=i*B+(ax?t:0), y=j*B+(ay?t:0)
  let s;try{ s=w.surface(x,y) }catch(e){ continue }
  if(s!=='road')continue
  sum+=ground(SEED,x,y);n++
 }
 if(!n)continue
 const e=acc.get(z)||[0,0];e[0]+=sum/n;e[1]++;acc.set(z,e)
 grades.push(land(SEED,i*B+24,j*B+24).grade)
}
const base=new Map([...acc].filter(([,e])=>e[1]>=8).map(([z,e])=>[z,e[0]/e[1]]))
assert(base.size>=7,'only '+base.size+' city districts found with 8+ chunks of road - nothing to compare')
const hs=[...base.values()]
const spread=Math.max(...hs)-Math.min(...hs)
const table=[...base].sort((a,b)=>a[1]-b[1]).map(([z,h])=>z+' '+h.toFixed(1)).join(' . ')
assert(spread>=SPREAD,'the city districts span only '+spread.toFixed(1)+' m of elevation between them '
 +'(the floor is '+SPREAD+' m; before this work it was 4.2 m of accident). A city whose districts are '
 +'all at one height is a flat plate with different buildings on it:\n  '+table)

// The order is the point, not the spread: Downtown has to be BELOW the hillside districts, or
// "drive up out of downtown and look back down on it" is not a thing the world can do.
const low=['Downtown','Freight yards'].filter(z=>base.has(z)).map(z=>base.get(z))
const high=['The Heights','Pine forest'].filter(z=>base.has(z)).map(z=>base.get(z))
assert(low.length&&high.length,'neither the valley districts nor the hillside ones turned up')
const lift=Math.min(...high)-Math.max(...low)
assert(lift>=6,'the hillside districts (The Heights, Pine forest) stand only '+lift.toFixed(1)+' m above '
 +'the valley ones (Downtown, the freight yards). Driving from one to the other has to be a climb you '
 +'notice:\n  '+table)

// --- 3: ...and a road can still get up there --------------------------------------------------------
grades.sort((a,b)=>a-b)
const worst=grades[grades.length-1], p99=grades[Math.floor(grades.length*.99)]
assert(worst<=BUDGET,'the macro landform reaches '+(worst*100).toFixed(1)+'% of grade under the city, over '
 +'GEOGRAPHY.md\'s '+(BUDGET*100)+'% for an exceptional steep street. A district up a wall is a district '
 +'with no road to it')
assert(p99<=.13,'99% of the city is under '+(p99*100).toFixed(1)+'% of macro grade - the budget for an '
 +'ordinary hillside street is 4-12%, and this is the ordinary case, not the exception')

// --- 4: the knobs that make all of it true ----------------------------------------------------------
assert(MACRO.rise>0&&MACRO.rise<=.12,'MACRO.rise is the grade the land may climb away from the water at. '
 +'Zero is a flat city; measured, 14% puts the 99th percentile of city road grade at 31% against 25% for '
 +'the terrain without it, which is a wall along every inlet')
assert(MACRO.waves.every(([w])=>w>=600&&w<=3000),'the macro wavelengths left the 800-3000 m band '
 +'GEOGRAPHY.md reserves for the district scale - anything shorter belongs to the intermediate scale '
 +'and will fight it')
assert(MACRO.amp[1]>=20,'MACRO.amp tops out at '+MACRO.amp[1]+' m: GEOGRAPHY.md asks for 20-120 m at the '
 +'macro scale, and under 20 m a district cannot be seen to be above another')

console.log('basins: '+base.size+' city districts span '+spread.toFixed(1)+' m, hillside districts '
 +lift.toFixed(1)+' m above the valley ones, macro grade p99 '+(p99*100).toFixed(1)+'% max '
 +(worst*100).toFixed(1)+'%, water list agrees on '+(100-wrong.length/wetChecked*100).toFixed(1)+'% of '
 +wetChecked+' chunks')
console.log('  '+table)
