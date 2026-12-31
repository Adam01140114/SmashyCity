// Police roadblocks.
//
// Robert: "make sure we have police bacracades too where like 3-4 cop cars park in a way to try and
// block a road."
//
// There was already a `gate()` - two wooden rails thrown across the road ahead - but a pair of rails
// is a hazard, not a roadblock. What makes one read as POLICE is the shape: cars stopped nose-out
// across the carriageway, angled rather than square on, close enough to be a wall and with a gap you
// can see and have to decide about at speed. And they are real police units with the brakes on, so you
// can shunt one aside, wreck it, or take the gap - and once you are through they are already police
// cars sitting on the road behind you, which is the point of them being cars instead of rails.
//
// This checks the GEOMETRY the builder lays out, which is what the two bugs were both in:
//  1. the cars rejected each other. Placing one put it in g.cars, and the next was inside the 4.4 m
//     "is something already here" test, so the block never reached three and silently returned false
//     every single time. Only cars that were ALREADY on the road count as being in the way.
//  2. and the spacing was too tight to survive anyway. A patrol car angled 0.45 rad sweeps
//     2.14*cos + 4.49*sin = 3.88 m of the road's width; at 4.3 m apart that is 0.42 m of clearance and
//     they get shoved apart by anything that touches them.
import assert from 'assert'
import {autos} from '../city/physics.js'
import {TERRAIN} from '../city/terrain.js'
import {readFileSync} from 'fs'

const src=readFileSync(new URL('../city/traffic.js',import.meta.url),'utf8')
const at=src.indexOf('export function roadblock(g){')
assert(at>=0,'there is no roadblock builder in traffic.js')
const body=src.slice(at,src.indexOf('\nexport function gate',at))

// the numbers the builder actually uses, read from it rather than repeated here
const span=+(body.match(/const SPAN=([\d.]+)/)||[])[1]
const ang=+(body.match(/\(i%2\?1:-1\)\*\.(\d+)\)/)||[])[1]/100
assert(span>0&&ang>0,'could not read the spacing and angle out of roadblock()')

const car=autos.patrol||autos.sedan
const ROAD=TERRAIN.roadEdge*2

// 1. the cars clear each other. This is the bug that made the whole feature return false.
{
 const swept=Math.abs(car.w*Math.cos(ang))+Math.abs(car.l*Math.sin(ang))
 const clear=span-swept
 assert(clear>.6,'a patrol car angled '+ang+' rad sweeps '+swept.toFixed(2)+' m across the road, so at '
  +span+' m apart there is only '+clear.toFixed(2)+' m between them - they interpenetrate and get '
  +'shoved apart by the first thing that touches them')
 assert(clear<2.6,'at '+clear.toFixed(2)+' m apart you can drive between two of them without touching '
  +'anything, which is a line of parked cars rather than a roadblock')
}

// 2. the line actually blocks the road, and one more across would spill onto the pavements
//
// THIS USED TO SAY "three". Three cars at 4.9 m apart span 13.8 m, which blocked the 13.2 m carriageway
// the game had when this check was written, and the check said so in those words - so when the
// carriageway was widened to 19.8 m on Dec 30 2026 it went red with "three cars span 13.8 m of a
// 19.8 m road", which is exactly the sentence somebody needed to read. The fix was in the builder, not
// here: it works the count out from the carriageway now. What this asserts is the property rather than
// the number - the line spans the road, and ONE MORE than the builder places would overhang the kerbs.
// It stays a real test at any width, and it is the test that caught this one.
{
 // how many the builder actually puts across, read from it: either a plain number or the carriageway
 // over SPAN. Read rather than assumed, so hard-coding a count here is caught by the span test below
 // and not by this line failing to parse.
 const decl=(body.match(/const ACROSS=(.+)/)||[])[1]||''
 const across=/^\d+$/.test(decl.trim()) ? +decl.trim()
  : /Math\.max\(3,Math\.round\(TERRAIN\.roadEdge\*2\/SPAN\)\)/.test(decl) ? Math.max(3,Math.round(ROAD/span)) : 0
 assert(across>=3,'could not read how many cars the builder puts across the road, or it is fewer than '
  +'the three Robert asked for: got '+across+' from `'+decl.trim()+'`')
 const swept=Math.abs(car.w*Math.cos(ang))+Math.abs(car.l*Math.sin(ang))
 const line=span*(across-1)+swept
 assert(line>ROAD*.92,across+' cars span '+line.toFixed(1)+' m of a '+ROAD.toFixed(1)+' m road - you '
  +'can drive round the end of it')
 assert(line<ROAD*1.25,across+' cars span '+line.toFixed(1)+' m of a '+ROAD.toFixed(1)+' m road, so the '
  +'outer two are parked on the pavement')
 // ...AND IT IS THE FEWEST THAT DOES. A roadblock is cars taken off the chase, so using five where
 // four blocks the road is a worse roadblock, not a better one. This pins the count exactly - without
 // naming it - at any width: three on a 13.2 m carriageway, four on a 19.8 m one.
 let fewest=2
 while(span*(fewest-1)+swept<=ROAD*.92)fewest++
 assert(across===Math.max(3,fewest),'the builder puts '+across+' cars across a '+ROAD.toFixed(1)
  +' m road when '+Math.max(3,fewest)+' is the fewest that spans it')
 // the cars are spread about the centre line, whatever the count
 assert(/\(i-\(ACROSS-1\)\/2\)\*SPAN/.test(body),'the line is not centred on the road')
 // and the EXTRA one is behind the line rather than on the kerb
 assert(/second\?-6\.4/.test(body)||/second\?-[\d.]+/.test(body),'the extra car is not placed behind the line')
 assert(/const second=i===ACROSS/.test(body),'the extra car is not the one past the end of the line')
}

// 3. it is built out of real police units, held in place, and faces the way you are coming
{
 assert(/g\.traffic\.add\('patrol'/.test(body),'the block is not made of police cars')
 assert(/a\.blocking=g\.t/.test(body),'the cars are not marked as blocking, so they will drive off to '
  +'chase you and there will be no block left')
 assert(/const face=/.test(body)&&/p\.vy>=0/.test(body),'the cars are not turned to face the way you '
  +'are travelling')
 // the hold has to be honoured somewhere, or `blocking` is just a label
 assert(/a\.blocking!==undefined/.test(src),'nothing in traffic.js holds a blocking car still')
 const hold=src.slice(src.indexOf('a.blocking!==undefined'),src.indexOf('a.blocking!==undefined')+420)
 assert(/brake:1/.test(hold),'a blocking car does not hold the brake')
 const release=hold.match(/if\(([^)]*)\)delete a\.blocking/)
 assert(release,'a blocking car is never released, so it sits there for the rest of the run instead '
  +'of joining the chase once you are through')
 assert(/\bd\b/.test(release[1]),'the release does not look at how close you are: '+release[1])
 assert(/g\.t-a\.blocking/.test(release[1]),'the release does not time out, so a block you never '
  +'reached holds those cars out of the chase forever: '+release[1])
}

// 4. the block cannot reject its own cars - the bug that produced no roadblock at all, ever
{
 assert(/const already=g\.cars\.slice\(\)/.test(body),'the builder tests each new car against g.cars '
  +'as it grows, so every car it places rejects the next one and the block never reaches three')
 assert(/already\.some/.test(body),'the proximity test does not use the cars that were already there')
 assert(!/g\.cars\.some\(a=>Math\.hypot\(x-a\.x/.test(body),'still testing against the live car list')
}

// 5. and it is far enough ahead to be a decision rather than an ambush
{
 const d=+(body.match(/tip\(p,(\d+)\)/)||[])[1]
 assert(d>=90,'the block appears '+d+' m ahead - at 30 m/s that is under three seconds, which is not a '
  +'roadblock, it is a wall')
 assert(d<=170,'the block appears '+d+' m ahead, which is further than you can see it')
}

const swept=Math.abs(car.w*Math.cos(ang))+Math.abs(car.l*Math.sin(ang))
// AND YOU ACTUALLY MEET ONE. The shape above was right the first time it was built; what was wrong
// is that it was gated behind FOUR stars and a coin flip, so Robert asked for police barricades a
// second time having never once seen one. A feature nobody meets is a feature nobody has.
{
 const game=readFileSync(new URL('../city/game.js',import.meta.url),'utf8').replace(/\s+/g,'')
 const m=/constblock=n>=(\d)&&r\(\)</.exec(game)
 assert(m,'cannot find the stars at which a roadblock is thrown')
 assert(+m[1]<=3,'police roadblocks start at '+m[1]+' stars. Past three a player meets one rarely '
  +'enough that it reads as a feature that is not there - which is how this one got asked for twice.')
}

const nAcross=Math.max(3,Math.round(ROAD/span))
console.log('roadblock: '+nAcross+' patrol cars '+span+' m apart at '+ang+' rad, each sweeping '
 +swept.toFixed(2)+' m, spanning '+(span*(nAcross-1)+swept).toFixed(1)+' m of a '+ROAD.toFixed(1)
 +' m road with '+(span-swept).toFixed(2)+' m between them, one more behind the line, '
 +(body.match(/tip\(p,(\d+)\)/)||[])[1]+' m ahead of you')
