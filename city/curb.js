import {signal,light} from './roads.js'
import {TUNE} from './tune.js'
import {ground,TERRAIN} from './terrain.js'
import {openAt} from './shops.js'
import {mix,tutorial} from './region.js'
import {project} from './alignment.js'
import {median} from './network.js'
import {MEDIAN,markRun} from './roads.js'
import {autos,rng} from './physics.js'
import {overAt,overlays} from './roads.js'
import {course} from './midnight.js'
import {route} from './underground.js'
import {cityDirectory} from './world.js'

const occupancy={'Old town':.82,Downtown:.78,'Sunset Strip':.72,'Freight yards':.45,'The Heights':.55,Orchards:.27,'Pine forest':.14,'Bluewater Bay':.5,'West End':.72}
const paint=['#f1f0e8','#c0c7d0','#425063','#932e40','#325e72','#273044','#dcac48','#8dc4be','#e66645','#627856','#616074','#f6f0d8']
const city=['mini','sedan','sport','estate','finch','bolt','sedan','taxi','van']
const country=['pickup','estate','summit','mini','van','sedan','pickup']
const pick=(r,list)=>list[Math.floor(r()*list.length)]
// (`pave` is the kerb, its gutter and the roadside retaining wall - kerbLine below. They are long
//  thin strips laid along a road, and this test is axis-aligned, so one of them refuses everything
//  in a band as wide as the run is long: on city/verge.js's copy of this test that cost 13 of 14
//  district zone signs. kerbLine runs LAST on purpose so nothing here has to care, and this guard is
//  what keeps that from being a trap for whoever moves the call.)
const free=(b,x,y,w,l,pad)=>!b.items.some(o=>!o.gone&&!o.pave&&Math.abs(x-o.x)<(w+(o.type==='vehicle'?5.4:o.w))/2+pad&&Math.abs(y-o.y)<(l+(o.type==='vehicle'?6:o.l))/2+pad)
const at=(seed,b,u,v)=>b.aligned?project(seed,b.x+u,b.y+v):[b.x+u,b.y+v]

// THE MIDDLE OF A ROAD IS NOT ALWAYS SPARE.
//
// A divider is a wall down the centre line, and the game lays its own set pieces down centre lines too:
// the five city stops (world.js cityDirectory - Lantern Alley is DRIVEN down the middle of its chunk and
// out over the road at each end, metro.js) and the night routes (midnight.js course, underground.js
// route), which are polylines along the grid and whose rival cars run 1.55 m off the middle - inside a
// bed that is BED/2 either side of it. A hedge planted there is a wall across a way the game itself
// tells the player to drive, which is what tools/metro.mjs, tools/midnight.mjs and tools/underground.mjs
// were all reporting: the same shrub, from here, on three different ways.
//
// This is settled per CHUNK rather than per bed, and that is the whole point. The mask has to be a pure
// function of the two chunks either side of a road, or one of them paints half a kerbed strip and leaves
// the rest to a neighbour that has decided differently (see the note at the top of curbside). So a chunk
// a way runs through loses the divider on all four of its edges and goes back to being an ordinary
// four-lane road - the same all-or-nothing an avenue crossing gets, for the same reason.
//
// The chunk a way passes through is the ONLY one that has to be named, and it is worth knowing why,
// because the obvious belt-and-braces version is dead weight. A road belongs to the two chunks either
// side of it and needs open() to be true of BOTH, so reserving either one turns it off - and reserving
// a chunk turns off all four of its edges. A margin round each sample, reserving the neighbours too,
// therefore only reaches roads one chunk further out, where no bed can be within a divider's width of
// the way. It was written that way first; collapsing the margin to zero left all three checks green,
// which is the definition of a line nothing is testing, so it came out.
//
// A way is walked in strides of STRIDE (see walk(), below), far shorter than a 48 m chunk, so no
// chunk a way crosses is missed.
//
// SINCE THEN THE BEDS STOPPED BLOCKING (see planting below), so a bed on a way is no longer a wall -
// it is a bush the rival car drives through. This mask stays, and should: a way the game tells you to
// drive is a racing line, and a racing line planted with shrubs is one the player cannot read. What
// it is NOT any more is the thing keeping tools/metro.mjs, tools/midnight.mjs and tools/underground.mjs
// green, so do not expect those to fail if it is taken out - look at the route instead.
// HOW BIG A DIVIDER BUSH IS. Robert, on the phone: "the bushes should be a bit bigger".
//
// BED is the bush's footprint and BUSH_H its height, and the two are equal on purpose: a bush that is
// as tall as it is wide is the proportion that stops the thing reading as a stack of flat layers from
// a car (city/models-planting.js, and tools/notmoney.mjs holds it). It used to be 1.7 across and 1.2
// tall - wider than it was high, which is a pancake.
//
// 2.05 is not a round number pulled out of the air, it is the widest the strip will take. A divided
// road's planted middle is MEDIAN = 1.1 m either side of the centre line (city/roads.js), the shrub
// model reaches w/2 to either side, and 2.05/2 = 1.025 keeps every leaf inside the kerb that holds the
// bed off the carriageway. The old 1.7 m bed drew 1.2 m to each side and hung OVER that kerb.
//
// THE THING THAT COULD HAVE GONE WRONG HERE AND DID NOT, because a bigger bed is also a bigger
// footprint for free() to refuse, and planting is ALL OR NOTHING down a chunk edge (see planting
// below): one bed that will not fit takes a whole 30 m stretch of divider with it and the road
// quietly goes back to being an undivided one. Nobody would see that as a bug; they would see a city
// with less divider in it than it used to have.
//
// So it was measured rather than argued, over 8,000 chunks on five seeds (413, 7, 1234, 99991, 55):
//
//              planted stretches   beds
//   1.7 m bed        405           5,301
//   2.05 m bed       405           5,301
//
// Not one stretch lost, because the middle of a road where a divider gets planted is empty anyway.
// A separate smaller footprint for the free() test was written first and taken out again for exactly
// the reason AUDIT.md gives for the wayChunks margin: it changed nothing anywhere, which is the
// definition of a line nothing is testing. The test IS live - widened to 6 m it costs 75 of 188
// stretches over 2,880 chunks - it simply does not bite until about 2.6 m, where it costs 1.
const BED=2.05, BUSH_H=2.05
const wayCache=new Map()
function wayChunks(seed){
 let set=wayCache.get(seed)
 if(set)return set
 set=new Set()
 const mark=(x,y)=>set.add(Math.floor(x/48)+','+Math.floor(y/48))
 // HOW FINELY A WAY IS WALKED. This used to be BED, on the reasoning that a way is walked "a bed at
 // a time" - and that quietly tied which CHUNKS a way reserves to how big a bush is. Making the bush
 // bigger made the stride longer, and a longer stride can step straight over the corner of a chunk a
 // way clips through, which un-reserves it and lets a divider be planted across a line the game
 // itself tells somebody to drive. Nothing would have reported that: the beds do not block, so no
 // route check would have gone red, and the only symptom is a racing line with shrubs on it.
 // It is a sampling step, it has nothing to do with planting, and it gets a number of its own.
 const STRIDE=1.2
 const walk=pts=>{
  for(let k=1;k<pts.length;k++){
   const [x,y]=pts[k-1],[u,v]=pts[k],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/STRIDE))
   for(let s=0;s<=n;s++)mark(x+(u-x)*s/n,y+(v-y)*s/n)
  }
 }
 for(const stage of [0,1])walk(course(seed,stage).gates)
 for(let id=0;id<3;id++)walk(route(seed,id).path)
 for(const p of cityDirectory(seed))set.add(p.i+','+p.j)
 if(wayCache.size>=32)wayCache.clear()
 wayCache.set(seed,set)
 return set
}

// Each parcel owns only its side of each road. Work in street coordinates,
// then use the local tangent so cars follow bends without entering a lane.
export function curbside(seed,b){
 // THE PLANTED DIVIDER down the middle of some roads - Robert: "with an occasional nature divider like
 // bushes or flowers or smthn". Which roads have one is network.js median(), a pure function of the road,
 // so the two chunks either side of a road always agree and so does the traffic driving down it.
 //
 // The mask is worked out for all four of this chunk's edges FIRST, before any of the reasons a chunk
 // might not get parked cars, because the ground painting (city/ground.js, city/roads.js laneMarks) reads
 // it and the chunk across the road paints the other half of the same strip. A chunk that bailed out
 // early here would paint half a divider and leave the other half to its neighbour.
 //
 // A road with a crescent, an avenue or a cul-de-sac running into it is NOT divided, and the test is a
 // pure function of the two chunks either side so both of them reach the same answer. This is the whole
 // reason the rule is here rather than "plant it and skip the beds that do not fit": skipping leaves a
 // 13.6 m hole where the overlay crosses, and a divider with a car-sized hole in it is a worse thing
 // than a road with no divider. tools/lanes.mjs measures the widest hole in the world and fails on one
 // a vehicle could fit through.
 // ...nor on a chunk one of the game's own ways runs through - see wayChunks above.
 const ways=wayChunks(seed)
 const open=(i,j)=>!overlays(seed,i,j)&&!ways.has(i+','+j)
 const divided=[0,1,2,3].map(side=>side<2
  ?median(seed,b.i+side,b.j,true)&&open(b.i+side-1,b.j)&&open(b.i+side,b.j)
  :median(seed,b.i,b.j+side-2,false)&&open(b.i,b.j+side-3)&&open(b.i,b.j+side-2))
 // (the painter walks its sides in the order south, east, north, west; the loop below in west, east,
 //  south, north - hence the shuffle rather than a straight bitmask)
 // ...and nowhere a chunk has no ordinary road down its edges at all: a highway deck, a lake, a
 // breakwater, an airport, a roundabout, a block the boulevard planner merged, the tutorial streets.
 const roadless=!!(b.hw||b.hw2||b.bw||b.lake||b.apt||b.coast||b.merge||b.secret||b.site||b.trail||b.vines||
  b.over?.rb?.length||tutorial(b.i,b.j))
 b.median=roadless?0:(divided[2]?1:0)|(divided[1]?2:0)|(divided[3]?4:0)|(divided[0]?8:0)
 // WHAT THE PLANTER GAVE UP ON IS RECORDED, NOT JUST SUBTRACTED (2026-12-31).
 //
 // An edge the planting cannot fill is taken off the painted mask on purpose - see planting() below,
 // "ALL OR NOTHING down one edge is the point" - and until now that was the end of it: the road came
 // out as an ordinary one and nothing anywhere could tell that a divider had been asked for and
 // abandoned. Which made "every painted divider is planted" TRUE BY CONSTRUCTION, so tools/lanes.mjs
 // could not fail on a planter that gave up on every edge in a zone; mutation-tested, refusing to
 // plant Old town left the check perfectly green. The mask the ROAD LAYOUT asked for is b.median |
 // b.medianDropped, and the share of it the planter actually filled is a number about the planter.
 b.medianDropped=roadless?0:planting(seed,b,divided)
 b.median&=~b.medianDropped
 const rate=b.neighborhood?.58:occupancy[b.zone]
 // A STREET WITH NOBODY PARKED ON IT STILL HAS A KERB. This used to `return`, which was right while
 // the only thing below was parked cars and bins - but the kerb, the gutter and the crossing ramps
 // (kerbLine, at the bottom) belong to every street the ring painter paints, a skyscraper's and a
 // tutorial's included. So the quiet blocks skip the parking and keep their kerbs.
 const quiet=!rate||['alley','parkade','gas','construction','racetrack','skyscraper'].includes(b.landmark)||tutorial(b.i,b.j)||b.hw||b.hw2||b.bw||b.lake||b.merge||b.secret||b.site||b.trail||b.vines||b.over?.rb?.length
 const r=rng(mix(seed^0x5eed,b.i,b.j))
 if(!quiet)for(let side=0;side<4;side++){
  const vertical=side<2,far=side%2
  if(b.coast&&!vertical)continue
  // No kerb parking on a divided road: its kerb lane sits 5.23 m out and a parked car's flank is at
  // 4.32, so one would be stood in the moving lane rather than beside it.
  if(divided[side])continue
  const point=(t,d)=>vertical?[far?48-d:d,t]:[t,far?48-d:d]
  // THE PARKED-CAR KNOB (tune.js): how thickly the kerbs are lined. It scales the RATE a space is
  // taken, not the geometry - every other test below still applies, so turning it up cannot park a
  // car in a junction or on top of another one, it only stops fewer of them being skipped.
  const busy=rate*(.64+r()*.72)*TUNE.props
  for(let t=11.5+r()*3;t<37;t+=5.6+r()*2.25){
   if(r()>busy||Math.abs(t-24)<3.4)continue
   // HOW FAR OUT A PARKED CAR STANDS, measured off the kerb rather than typed.
   // A kerb car parks AGAINST the kerb: its outer flank a hand's width inside the kerb stone, its
   // body overlapping the kerb lane, which is what parking at a kerb looks like and why a divided
   // road is skipped above. 5.39 was that distance written down as its answer, for a 13.2 m
   // carriageway: flank at 6.46 against a 6.6 m edge, a 0.14 m gap. At 19.8 m the same 5.39 leaves
   // the car stranded 3.44 m short of the kerb in the middle of the road - it did not follow the
   // road out. Derived, it gives back exactly 5.39 at 6.6, so nothing moves at the old width.
   // (The flank allowance is the 1.07 m half-width the original number was set against; `free()`
   // below still rejects any car that cannot fit where this puts it.)
   const d=TERRAIN.roadEdge-1.21+r()*.19,[u,v]=point(t,d)
   if(b.over&&overAt(b.over,u,v,3))continue
   const [x,y]=at(seed,b,u,v),[x1,y1]=at(seed,b,...point(t+2,d))
   const model=pick(r,b.rural?country:city),p=autos[model]
   const dir=Math.atan2(x1-x,y1-y)+(vertical?far:!far)*Math.PI+(r()-.5)*.078
   const w=vertical?p.w:p.l,l=vertical?p.l:p.w
   if(!free(b,x,y,w,l,.72))continue
   b.items.push({type:'curbCar',owner:b.id,id:b.id+'/park'+b.items.length,x,y,w,l,h:1.48,block:true,mat:'stone',model,dir,paint:pick(r,paint),style:Math.floor(r()*12)})
  }
 }
 if(!quiet)streetFurniture(seed,b)
 // LAST, and that is load-bearing: a kerb run claims a box on the kerb line, and free() would refuse
 // every parked car and every bin beside it if it went in first.
 kerbLine(seed,b)
}

// The divider itself: a line of bushes down the middle of the road, with flowers between them, standing
// in the strip the ground paints under them (city/roads.js laneMarks).
//
// YOU DRIVE STRAIGHT THROUGH IT, and that is the one thing about it that is deliberate rather than
// inherited. Robert: "the green nature road dividers should be bushes that you can drive through and
// it would have a cool visual effect as you drive through it showing that the bush went everywhere
// after being collided". So a bed does not block: game.js only resolves a contact against an item
// whose `block` is set, which is what makes going through one cost no speed, no yaw and no shake -
// there is no collision to soften, there is none at all. What you get instead is the bush bursting
// into its own leaves (city/happenings.js brushThrough, city/destruction.js leafBurst).
//
// It was 'stone' and blocking until then, on the argument that a divider you can smash through in a
// hatchback is a painted line with twigs on it. What that cost was worth knowing: world.clear() -
// how the traffic decides whether a path exists - only counts stone and metal, so the divider was
// also a wall across three of the game's own ways, which is why wayChunks() above exists.
//
// The beds are still set STEP apart - 2.3 m centre to centre, so 0.25 m of daylight between a 2.05 m
// bed and the next one - and tools/lanes.mjs still fails on a hole a vehicle could fit through, the
// narrowest being a 0.86 m motorbike. That is no longer about stopping a car: it is what makes the
// planting read as a continuous strip of green down the middle of the road from a distance, and it
// is what guarantees that crossing the divider anywhere crosses a bush rather than a gap in one.
// (Widening the bed from 1.7 to 2.05 narrowed that daylight from 0.6 m to 0.25 m, which is the one
// place a bigger bush makes this SAFER rather than riskier.)
//
// AND IT HAS TO OPEN AT THE JUNCTIONS, or nothing could ever turn. The run is exactly the span the
// markings use - city/roads.js markRun(), which is 2.1 m clear of a junction mouth as deep as the road
// is wide - so the opening at every crossroads is as wide as the crossroads.
//
// It was written out here as [8.7, 39.3], the run of a 13.2 m carriageway. Read off roads.js it follows
// the road: on the 19.8 m carriageway it is 12.0 to 36.0 and the bushes stop at the junction instead of
// standing 1.1 m inside it.
//
// Only the chunk's west and south edges are planted, so each stretch of road is planted once: the road
// along a chunk's east edge is the west edge of the chunk beyond it.
const STEP=2.3
// It returns the edges it could NOT plant, and the caller takes those off the chunk's painted mask. ALL
// OR NOTHING down one edge is the point: a bed that cannot go down because a guard post or an avenue is
// standing there leaves a 3.4 m hole, which is a gap a car drives straight through, so the stretch is
// abandoned instead and the road is left as an ordinary one. tools/lanes.mjs measures the widest hole in
// the world and fails on any a vehicle could fit through, which is how the first version was caught
// putting a 13.6 m opening in a mountain road.
function planting(seed,b,divided){
 const at=(u,v)=>b.aligned?project(seed,b.x+u,b.y+v):[b.x+u,b.y+v]
 let failed=0
 for(const [side,vertical,bit] of [[0,true,8],[2,false,1]]){
  if(!divided[side])continue
  // STEP is a distance ON THE GROUND, not along the chunk's own ruler. Where the street lattice bends a
  // road (city/alignment.js project), stepping by t stretched the beds to 1.43 m apart - and the
  // narrowest thing in the game is a 0.86 m motorbike, so that was a hole somebody could ride through.
  const PLANT=markRun()
  const beds=[]
  let n=0,ok=true,last=null
  for(let t=PLANT[0]+STEP*.5;t<PLANT[1];t+=.05){
   const u=vertical?0:t,v=vertical?t:0
   const [x,y]=at(u,v)
   if(last&&Math.hypot(x-last[0],y-last[1])<STEP)continue
   if(b.over&&overAt(b.over,u,v,3)){ok=false;break}  // an avenue or a crescent crosses here
   if(!free(b,x,y,BED,BED,.1)){ok=false;break}
   beds.push({x,y,n,t});last=[x,y];n++
  }
  if(!ok){failed|=bit;continue}
  for(const {x,y,n,t} of beds){
   b.items.push({type:'shrub',owner:b.id,id:b.id+'/med'+b.items.length,x,y,w:BED,l:BED,h:BUSH_H,
    block:false,mat:'leaves',style:n%4})
   // A bed of flowers between every third pair of bushes, so the strip reads as planting and not as a
   // hedge. Only on the east-west ones: vergeBloom spreads 1.5 m along its own x and 0.7 across, which
   // lies along an east-west road and sticks out of a north-south one into the traffic. It draws
   // without posing itself and models.js is not this task's file to change.
   if(vertical||n%3!==1)continue
   const [fx,fy]=at(t+STEP*.5,0)
   if(free(b,fx,fy,.5,.5,.02))
    b.items.push({type:'vergeBloom',owner:b.id,id:b.id+'/mef'+b.items.length,x:fx,y:fy,w:.5,l:.5,h:.5,
     block:false,style:n%5,field:true})
  }
 }
 return failed
}

// ---------------------------------------------------------------------------------------------
// THE KERB LINE: WHAT RUNS BESIDE THE ROAD, AND WHY IT IS NOT A SLAB
//
// Until the world got real elevation the pavement was PAINT. city/ground.js lays five bands round
// every chunk - a dark gutter 0.13 m inside the carriageway edge, a cream kerb stone on it, the footway
// verge at 11.13 - and that is all there was: a kerb you could see and could not stand on, with no
// thickness anywhere in it. Flat ground hid that. Sloping ground does not.
//
// The temptation here is a pavement slab: one big flat rectangle per block at one height. That is
// the exact failure GEOGRAPHY.md names, and on seed 413 you can put a number on it - the street down
// the Heights at y=144 falls 10.2 m across one 48 m chunk, so a slab laid at the middle's height
// would float 5 m at the top and be buried 5 m at the bottom. There is no height in this file at all
// for that reason. Everything below is drawn relative to ground(), sampled where the thing stands.
//
// THE RULE IS "ABOVE THE ROAD", NOT "ABOVE SEA LEVEL". The kerb's top is ground at the road's EDGE
// (TERRAIN.roadEdge, where the crown has already shed to nothing) plus a constant reveal, at every
// station along the run. Drive up a 21% street and the kerb stays 14 cm above the tarmac the whole
// way, because that is what it is measured from.
//
// THE CROSS SECTION, out from the chunk edge, and where each number comes from:
//   roadEdge-.3 .. roadEdge   the gutter channel - 300 mm, as a real one is, falling INTO the kerb
//   roadEdge                  the kerb's face. ROAD.crown is a parabola that reaches zero here, so
//                             this is precisely where the carriageway sheds its water
//   roadEdge .. kerb          the kerb stone's top, the 0.25 m the paint already draws cream
//   kerb .. kerb+footway*.41  the pavement's edge course, falling to the kerb at about 7%
// Behind that the footway is the ground itself, which is the point: nobody walks on anything this
// file draws except the 1.75 m beside the kerb, so city/walker.js and city/foot.js are untouched and
// a pedestrian stands on the same ground they always did.
//
// AND IT HAS TO COME DOWN AT A CROSSING. The ring painter draws its zebra just past the junction mouth
// on every side (city/roads.js ZEBRA, which is roadEdge + 0.06 and 1.88 m deep) and signalWalk below
// walks people across from WAIT - so the reveal ramps down to 18 mm there and the edge course turns
// into a tactile panel. A kerb that did not would be a 14 cm step in the middle of a marked crossing.
// Both ends of that are measured off TERRAIN.kerb and TERRAIN.roadEdge rather than written out, so the
// drop stays on the crossing when the carriageway is widened.
// (`flat` and `bays` are the edge course's cross-section: how far the pavement should stand above
//  the ground under it before the strip is split again, and the bay counts tried in order - see
//  kerbRun. One bay is the slab this file drew before, so a level street is unchanged and costs
//  exactly what it did: 1,846 of 1,992 runs on seed 413 take one, 44 take two and 102 take four.
//  Four is where the ladder stops on purpose. Measured over the same sweep, eight bays bought 11.2
//  cm down to 10.1 and cost a fifth more pavement polygons in the whole world, because what is left
//  at that point is not the width of a bay: the edge course STARTS at the kerb's top, 15 cm above
//  the road, and where the land behind the kerb has already fallen that far the pavement's inner
//  edge stands above its own ground by the height of the kerb. That is a kerb, not a floating slab,
//  and no amount of subdivision takes it away.)
const KERB={reveal:.142,drop:.018,lip:.010,shed:.034,pave:.012,flare:1.3,tol:.045,min:2.1,cap:15,run:18,
 flat:.05,bays:[1,2,4]}
// A chunk only gets a kerb where city/ground.js paints one: the hand-built districts and the themed
// biomes paint their own ground and their streets are not this file's to dress. Read as the mirror
// of the dispatch at the top of ground.js, because that is what it is.
//
// A MERGED BLOCK IS NOT A BLOCK WITHOUT KERBS, and leaving it out was the first version's worst
// mistake. The boulevard planner merges about half of Downtown and the Heights (232 of 480 city
// chunks on seed 413) and ground.js goes on painting the ring round all of them - it only redraws
// the two sides whose crossing it removed. Skipping the whole chunk therefore gave every other
// street in those districts a kerb and its neighbour none, which reads far worse than no kerbs at
// all. The merged SIDES are skipped instead, below, exactly the two ground.js repaints.
//
// AND `b.rural` IS NOT A TEST FOR A COUNTRY LANE. It reads like one and it is not: world.js sets it
// for the desert, the snow, the candy land AND for `['Orchards','Pine forest','Dry lake',
// 'The Heights']` - so The Heights, a city district of steep streets and the single place in the
// world this work matters most, is flagged rural. Excluding it took the kerb off 69 of 181 painted
// city chunks and tools/kerbline.mjs went red on the coverage clause, which is exactly what that
// clause is for. The themed biomes are already out above, by their own flags.
// EXPORTED, because other files need to know whether a street has a kerb on it and there must be
// one answer to that. city/verge.js asks before it puts a lay-by on what it takes to be a country
// road: `b.rural` is true of The Heights, the Orchards, the Pine forest and the Dry lake, which all
// have a kerbed street grid, and a lay-by on one of them lands on the pavement (tools/footway.mjs).
// Measured over a 23x43 sweep of seed 413: this predicate and "the chunk has a kerbRun in it" agree
// on every chunk, in every zone, which is what makes it safe to ask instead of looking for the item
// - and the item is only there at all if this said yes.
export const kerbed=b=>!(b.hills||b.north||b.valley||b.pass!=null||b.bw||b.lake||b.apt||b.desert||b.snow||
 b.wind||b.volc||b.candy||b.mil||b.med||b.coast||b.secret||b.site||b.trail||b.vines)
// What a kerb gets cut for. These are the buildings a vehicle is driven up to - 'gable' is the
// neighbourhood's house (city/neighborhood.js) and is the commonest of them by a long way. A shop,
// an office or a diner fronts straight onto the pavement and has no drive to cross.
const FRONTAGE=['gable','house','depot','barn','warehouse']
// WHERE A PEDESTRIAN STANDS TO CROSS, AND HOW FAR THEY HAVE TO WALK - both measured from the chunk edge
// that the road runs down, so both follow the carriageway when it is widened. They were a literal 8.35
// and a literal 8.1, which were roadEdge + 1.75 and roadEdge + 1.5 back when the road was 6.6 m: far
// enough past the kerb to be standing on the pavement, and far enough out on the other side to have
// finished crossing. Left as literals on a 19.8 m carriageway they would have had people waiting in the
// kerb lane and stepping off the far kerb into the middle of the road, and `signalWalk` would have
// marched them 16.2 m across a 19.8 m carriageway - stopping on the tarmac, three metres short of the
// pavement, every time. Nothing in a screenshot of an empty street would have shown it.
const WAIT=()=>TERRAIN.roadEdge+1.75   // on the pavement, waiting for the green
const CROSS=()=>TERRAIN.roadEdge+1.5   // and how far out from the middle each end of the walk is
function kerbLine(seed,b){
 if(!kerbed(b))return
 const EDGE=TERRAIN.roadEdge, BACK=TERRAIN.kerb, GUT=EDGE-.3, APR=BACK+TERRAIN.footway*.41
 const T0=BACK, T1=48-BACK                     // corner to corner: the kerb lines of the two streets meet there
 const rd=rng(mix(seed^0x7ca9,b.i,b.j))
 for(let side=0;side<4;side++){
  const vertical=side<2,far=side%2
  // the two sides a boulevard merge turns into pavement: bit 1 the south edge, bit 2 the north, the
  // same two city/ground.js repaints over. There is no road down them to kerb.
  if(!vertical&&(b.merge&(far?2:1)))continue
  const point=(t,d)=>vertical?[far?48-d:d,t]:[t,far?48-d:d]
  // Where the kerb has to come down: the junction mouths, wide enough to take the zebra the ring
  // painter draws just past the mouth on this side. Both are off TERRAIN.kerb, so they widen together.
  // A kerb cannot cross a road anyway.
  const drops=[[T0-.5,1.75,0],[T1+.5,1.75,0]]
  // A DRIVEWAY IS A KERB CUT. One vehicle crossing per side where the block behind is detached
  // houses or depots rather than a continuous frontage - a shop parade has no drives. The house's
  // position is read off the chunk's own edges, which on a warped block is a couple of metres out;
  // that is fine for deciding which street a house faces and is not a measurement of anything.
  for(const o of b.items){
   if(o.gone||!FRONTAGE.includes(o.type)||o.w*o.l<18)continue
   const u=o.x-b.x,v=o.y-b.y,d=vertical?(far?48-u:u):(far?48-v:v),t=vertical?v:u
   if(d>Math.min(u,48-u,v,48-v)+.01||t<T0+7||t>T1-7)continue
   if(rd()<.62)drops.push([t,1.5,1])
   break
  }
  // (the stations the marks below put down land EXACTLY on c-half and c+half, and a station on the
  //  edge of a cut is part of the cut: with a bare d<half the two end stations of every crossing
  //  came back "not a cut", neither interval had a cut at both ends, and not one tactile panel was
  //  drawn in the whole world. It photographs as a kerb that simply never changes colour.)
  const reveal=t=>{
   let r=KERB.reveal,kind=-1
   for(const [c,half,k] of drops){
    const d=Math.abs(t-c),inside=d<=half+1e-6
    const v=inside?KERB.drop:d<half+KERB.flare?KERB.drop+(KERB.reveal-KERB.drop)*(d-half)/KERB.flare:KERB.reveal
    if(v<r||inside&&v===r){r=v;kind=inside?k:kind}
   }
   return [r,kind]
  }
  // An avenue, a crescent or a cul-de-sac crossing the kerb line takes the kerb with it, the same
  // way it takes the painted bands (ground.js paintOver). Walk the side and keep the open spans.
  const spans=[];let open=null
  for(let t=T0;t<=T1+.001;t+=.5){
   const [u,v]=point(Math.min(t,T1),BACK)
   const shut=b.over&&overAt(b.over,u,v,2.2)
   if(shut){if(open&&t-open>5)spans.push([open,t-.5]);open=null}
   else if(open==null)open=t
  }
  if(open!=null&&T1-open>5)spans.push([open,T1])
  for(const [a,z] of spans){
   const n=Math.max(1,Math.ceil((z-a)/KERB.run))
   for(let k=0;k<n;k++){
    const t0=a+(z-a)*k/n,t1=a+(z-a)*(k+1)/n
    kerbRun(seed,b,point,t0,t1,reveal,drops,EDGE,GUT,BACK,APR,side)
    bankRun(seed,b,point,t0,t1,side)
   }
  }
 }
}
// WHERE THE GROUND BEHIND THE PAVEMENT IS NOT THE PAVEMENT'S GROUND.
//
// Measured over 710 painted chunks on seed 413: a fifth of the street section's cross-sections climb
// or fall more than a metre between the kerb line and the back of the verge, and the worst of them
// 3.5 m - which is a 50% bank, not a lawn. Left alone, that is a street whose plots simply ramp into
// it, and it is the single thing that still reads as "buildings dropped on a hillside" once the kerb
// itself is right.
//
// So where the plot behind stands clear of the verge, it gets BENCHED and the difference is taken up
// in a wall at the back of the verge - which is what a hillside street actually looks like. Only the
// uphill case: where the land falls away behind the pavement it is already doing the right thing on
// its own, and a wall there would be retaining nothing. Nothing is drawn at all below a 35 cm step,
// so the level city pays nothing for this.
const BANK={step:.35,back:1.5,toe:.3,cope:.1,tol:.07,cap:7}
const BANK_WALL='#8f8a7e',BANK_COPE='#b5ad9c',BANK_EARTH='#7aa551',BANK_DRY='#9c9382'
function bankRun(seed,b,point,t0,t1,side){
 const GV=TERRAIN.kerb+TERRAIN.footway+TERRAIN.verge
 if(t1-t0<3)return
 const sample=t=>{
  const F=at(seed,b,...point(t,GV-BANK.toe)),R=at(seed,b,...point(t,GV+BANK.back))
  return {t,F,R,zf:ground(seed,F[0],F[1]),zr:ground(seed,R[0],R[1])}
 }
 const st=[sample(t0),sample(t1),sample((t0+t1)*.5)]
 st.sort((p,q)=>p.t-q.t)
 // nothing to retain: the plot is level with the verge, or it falls away behind it
 if(!st.some(s=>s.zr-s.zf>BANK.step))return
 for(let guard=0;guard<BANK.cap&&st.length<BANK.cap;guard++){
  let worst=0,k0=-1
  for(let k=0;k+1<st.length;k++){
   if(st[k+1].t-st[k].t<2.4)continue
   const m=sample((st[k].t+st[k+1].t)*.5)
   const e=Math.abs(m.zr-(st[k].zr+st[k+1].zr)*.5)+Math.abs(m.zf-(st[k].zf+st[k+1].zf)*.5)
   if(e>worst){worst=e;k0=k}
  }
  if(k0<0||worst<=BANK.tol)break
  st.splice(k0+1,0,sample((st[k0].t+st[k0+1].t)*.5))
 }
 const mid=st[st.length>>1],out=at(seed,b,...point(mid.t,GV+BANK.back+1))
 let nx=out[0]-mid.R[0],ny=out[1]-mid.R[1];const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl
 const dir=Math.atan2(-ny,nx)
 const ox=(st[0].F[0]+st[st.length-1].F[0])*.5,oy=(st[0].F[1]+st[st.length-1].F[1])*.5
 const gz0=ground(seed,ox,oy)
 const loc=P=>{const dx=P[0]-ox,dy=P[1]-oy;return [dx*nx+dy*ny,-dx*ny+dy*nx]}
 const rows=[],xs=[],ys=[]
 for(const s of st){
  const [fx,fy]=loc(s.F),[rx,ry]=loc(s.R)
  // The bench is level with the plot behind; the wall's foot is the verge's own ground, so a stretch
  // where the step runs out has a wall of no height rather than a wall standing in mid air.
  const topZ=Math.max(s.zr,s.zf+.02)+BANK.cope
  // the benched plot runs back from the coping to its own ground, 2 cm clear of it: level with the
  // land it stands on at the back, and held up by the wall at the front
  rows.push([fy,fx,s.zf-gz0,topZ-gz0,ry,rx,s.zr+.02-gz0])
  xs.push(s.F[0]);ys.push(s.F[1])
 }
 // THE BOX IS THE WALL, not the benched plot behind it, for the reason the kerb's box is the kerb.
 // These tests are axis-aligned and they measure half of one box against half of the other, so a
 // long thin thing beside a road refuses everything in a band as wide as it is. Claiming the bench
 // as well - 1.8 m rather than 0.6 - cost city/verge.js 66 field fences, 30 line poles and a dozen
 // other roadside props on the rural blocks, measured on two copies of the tree differing only in
 // this call. The wall is a real obstruction and keeps its own; the lawn behind it is not.
 b.items.push({type:'vergeBank',owner:b.id,id:b.id+'/bank'+b.items.length,x:ox,y:oy,
  w:Math.max(.6,2*Math.max(...xs.map(x=>Math.abs(x-ox)))),
  l:Math.max(.6,2*Math.max(...ys.map(y=>Math.abs(y-oy)))),
  h:.6,block:false,pave:true,dir,st:rows,side,dry:(mix(seed,Math.round(ox),Math.round(oy))>>>2&3)===0})
}
// One run of kerb, as a short polyline that follows the street in all three dimensions.
//
// SUBDIVISION IS DRIVEN BY THE ERROR, not by a fixed step, and that is what keeps it affordable. A
// level Downtown street needs the two ends and nothing between them; the street down the Heights
// bisects until no sample is more than 45 mm off the chord. The flat city pays almost nothing for a
// hillside that is drawn properly.
function kerbRun(seed,b,point,t0,t1,reveal,drops,EDGE,GUT,BACK,APR,side){
 if(t1-t0<1.2)return
 // the two cross-section points at t that the kerb stone itself stands on, in the world. The edge
 // course behind it is sampled separately (crossAt, below), because how many points it needs is
 // decided by the ground rather than fixed at one.
 const sample=t=>{
  const F=at(seed,b,...point(t,EDGE)),G=at(seed,b,...point(t,GUT))
  return {t,F,G,zf:ground(seed,F[0],F[1]),zg:ground(seed,G[0],G[1])}
 }
 const st=[sample(t0),sample(t1)]
 // THE BREAKPOINTS OF EVERY KERB CUT GO IN FIRST, and they are taken from the cuts themselves
 // rather than read back off the reveal. Sampling the reveal every 40 cm and splitting where it
 // CHANGED put stations all over the flare and not one in the flat bottom of a drive - which is
 // 1,500 driveway crossings in the world that drew as an ordinary kerb, because the thing that
 // decides a drive's colour is the station inside it. A ramp is a shape; place its corners.
 const marks=[]
 for(const [c,half] of drops)for(const t of [c-half-KERB.flare,c-half,c,c+half,c+half+KERB.flare])marks.push(t)
 for(const t of marks)if(t>t0+.5&&t<t1-.5&&!st.some(s=>Math.abs(s.t-t)<.45))st.push(sample(t))
 st.sort((p,q)=>p.t-q.t)
 // and then bisect whatever is still too far off its own chord
 for(let guard=0;guard<KERB.cap&&st.length<KERB.cap;guard++){
  let worst=0,at2=-1
  for(let k=0;k+1<st.length;k++){
   const p=st[k],q=st[k+1]
   if(q.t-p.t<KERB.min)continue
   const m=sample((p.t+q.t)*.5)
   const e=Math.hypot(m.F[0]-(p.F[0]+q.F[0])*.5,m.F[1]-(p.F[1]+q.F[1])*.5,m.zf-(p.zf+q.zf)*.5)
   if(e>worst){worst=e;at2=k}
  }
  if(at2<0||worst<=KERB.tol)break
  st.splice(at2+1,0,sample((st[at2].t+st[at2+1].t)*.5))
 }
 // the frame: local +x is the outward normal (road to pavement), local +y a tangent along the run
 const mid=sample((t0+t1)*.5),out=at(seed,b,...point(mid.t,EDGE+1))
 let nx=out[0]-mid.F[0],ny=out[1]-mid.F[1];const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl
 const dir=Math.atan2(-ny,nx)
 const ox=(st[0].F[0]+st[st.length-1].F[0])*.5,oy=(st[0].F[1]+st[st.length-1].F[1])*.5
 const gz0=ground(seed,ox,oy)
 const loc=(P)=>{const dx=P[0]-ox,dy=P[1]-oy;return [dx*nx+dy*ny,-dx*ny+dy*nx]}
 // Every height a row carries is the FINAL drawn one, already relative to the ground under the
 // item's own middle. The model does no arithmetic on them at all, which is the point: the only
 // place in this file that can get a height wrong is here, where the ground was sampled.
 // A PAVEMENT FOLLOWS THE GROUND ACROSS ITS WIDTH, NOT ONLY ALONG ITS LENGTH.
 //
 // The edge course falls from the kerb's top to its own ground 1.76 m back, and it used to be ONE
 // chord between those two heights. On a level street that is exactly right. On a street where the
 // land behind the kerb drops away - which is most of the Heights and a good deal of Old town since
 // the ground under the city got its relief - the ground under that chord KINKS: ground() reads the
 // 4 m sample grid as triangles, so its slope steps at every grid line, and a street section 1.76 m
 // wide straddles one. A straight slab laid across a kink is buried at the middle, and the old fix -
 // lift the outer edge until the slab clears the midpoint it spans - bought that at the price of
 // FLOATING the outer edge instead. Measured over 1,900 kerb runs on seed 413: the pavement stood up
 // to 29.3 cm above its own ground, worst of all at a dropped kerb, because a drive or a crossing
 // starts the chord 12 cm lower and the lift is twice the difference. tools/kerbline.mjs §3.
 //
 // So the strip is subdivided ACROSS, by the same error-driven rule the run already uses along its
 // length, and for the same reason: a level Downtown street gets one bay and pays nothing, a street
 // falling away down the Heights gets two or four and is drawn on the land it is built on. The
 // clearance rule stays - it is what keeps the slab out of the ground where a bay still spans a kink
 // - but over a bay a quarter as wide it has a quarter as much to lift.
 const span=APR-BACK
 // the cross stations of one row at n bays: station k stands at BACK + span*k/n, and `zm` is the
 // ground at the middle of the bay that ENDS there, which is what the clearance test reads
 const crossAt=(t,n)=>{
  const out=[]
  for(let k=1;k<=n;k++){
   const d=BACK+span*k/n,P=at(seed,b,...point(t,d)),M=at(seed,b,...point(t,d-span*.5/n))
   out.push({P,z:ground(seed,P[0],P[1]),zm:ground(seed,M[0],M[1])})
  }
  return out
 }
 // the heights of one row's cross stations, inner to outer, given the kerb's top to start from
 const lay=(cross,top)=>{
  const hs=[];let prev=top
  for(const c of cross){prev=Math.max(c.z+KERB.pave,2*(c.zm+KERB.pave)-prev);hs.push(prev)}
  return hs
 }
 // how many bays this run needs: the fewest at which nothing it draws stands more than KERB.flat
 // above the ground under it. Tried in order, so the flat city never pays for the hillside.
 let bays=KERB.bays[KERB.bays.length-1],cross=null
 for(const n of KERB.bays){
  const trial=st.map(s=>crossAt(s.t,n))
  let worst=0
  for(let k=0;k<st.length;k++){
   const hs=lay(trial[k],st[k].zf+KERB.lip+reveal(st[k].t)[0])
   for(let q=0;q<hs.length;q++)worst=Math.max(worst,hs[q]-trial[k][q].z)
  }
  if(worst<=KERB.flat||n===KERB.bays[KERB.bays.length-1]){bays=n;cross=trial;break}
 }
 const rows=[],xs=[],ys=[]
 for(let k=0;k<st.length;k++){
  const s=st[k]
  const [fx,fy]=loc(s.F),[gx,gy]=loc(s.G),[rv,kind]=reveal(s.t)
  const foot=s.zf+KERB.lip,top=foot+rv
  const hs=lay(cross[k],top)
  // the outermost station is the edge course's outer edge - rows 7,8,9, where it has always been.
  // The ones between it and the kerb go in a list of their own at 11, so a row of a flat street is
  // exactly the row it always was and the model draws one quad for it.
  const [ax,ay]=loc(cross[k][bays-1].P)
  const mids=[]
  for(let q=0;q+1<bays;q++){const [mx,my]=loc(cross[k][q].P);mids.push(my,mx,hs[q]-gz0)}
  rows.push([fy,fx,foot-gz0,top-gz0,gy,gx,s.zg+KERB.shed-gz0,ay,ax,hs[bays-1]-gz0,kind,mids])
  xs.push(s.F[0]);ys.push(s.F[1])
 }
 // The claimed box is the KERB, not everything the run draws - the edge course behind it is the
 // pavement's dressing, the way a tree's canopy is wider than the trunk you hit. Kept narrow on
 // purpose: it is what free() refuses other things inside, and what the flat view lays a shadow
 // under, and a 2.3 m shadow strip down every street would be a stain on the pavement.
 // (measured FROM the item's own origin, because that is where third.js stands it: the ground under
 //  o.x, o.y is the height every row above is relative to, and an AABB centre on a bent street is
 //  not the same point)
 const w=Math.max(.56,2*Math.max(...xs.map(x=>Math.abs(x-ox))))+(Math.abs(nx)>.5?0:2.4)
 const l=Math.max(.56,2*Math.max(...ys.map(y=>Math.abs(y-oy))))+(Math.abs(nx)>.5?2.4:0)
 b.items.push({type:'kerbRun',owner:b.id,id:b.id+'/kerb'+b.items.length,
  x:ox,y:oy,w,l,h:KERB.reveal,block:false,pave:true,dir,st:rows,side})
}
// Low-poly cars are baked into the parcel mesh. The full physics model
// takes over only on contact or boarding.
export function parkedModel(m,o){
 const p=autos[o.model],w=p.w,l=p.l,c=o.paint,ink='#202534',glass='#32465a'
 const truck=o.model==='pickup',van=o.model==='van',long=van||o.model==='estate'||o.model==='summit'
 const roof=van?1.98:truck||long?1.67:o.model==='sport'?1.17:1.44
 const cabin=truck?l*.34:long?l*.74:l*.52,mid=truck?.39:-.18
 const B=m.box.bind(m)
 m.pose(o.dir)
 B(0,0,.22,w,l,.65,c)
 B(0,mid,.85,w*.88,cabin,roof-.86,glass)
 B(0,mid,roof-.06,w*.9,cabin+.03,.12,o.style===2?'#f5f3e9':c)
 B(0,mid,.86,w*.9,.13,roof-.86,c)
 if(truck)B(0,-l*.3,.87,w*.8,l*.34,.06,ink)
 if(van)B(0,-.77,.87,w*.91,1.8,1.1,c)
 if(o.model==='taxi')B(0,0,roof,.72,.32,.21,'#ffd854')
 for(const d of [-1,1]){
  B(0,d*l*.5,.29,w,.09,.16,ink)
  B(0,d*l*.51,.48,.47,.07,.17,'#f0e9cb')
  for(const j of [-1,1]){
   B(j*w*.46,d*l*.31,-.08,.25,.68,.65,ink)
   B(j*w*.47,d*l*.31,.07,.26,.37,.37,'#94a0ad')
   B(j*w*.34,d*l*.5,.61,.46,.08,.16,d>0?'#fff6cf':'#ed4249')
  }
 }
 m.pose(0)
}

// Reserve the nearest storefronts and corners before the rest of the city's
// shared instance budget is consumed. Stable offsets keep groups together.
// Keep the corners populated before spending the remaining instances on shops.
// A MERGED BLOCK IS NOT A BLOCK WITH NO PAVEMENTS, and this bailed out on the whole chunk for one.
// It is the same mistake kerbLine above records and corrects: the boulevard planner merges a block
// by taking out the crossing on its south or north edge (bit 1 and bit 2), and city/ground.js goes
// on painting the ring round all four sides. A merged chunk therefore keeps the pavements down both
// its other streets and loses only the corner at the merged end - so skipping the chunk emptied two
// Old town blocks of every pedestrian on seed 413 while their kerbs, bins and shopfronts stayed
// exactly where they were (tools/economy.mjs). The merged END is skipped instead, and the walk down
// the outside pavement below runs on a merged block like any other, because a merge never touches
// the east or west street.
export function sidewalks(s,g,b,d){
 if(!urban(b)||b.coast||b.lake||b.bw||d>86)return
 const h=g.hour??13,n=mix(g.seed,b.i,b.j),t=s.sky.reduce?0:g.t
 const late=h<6||h>=23
 if(late&&n%4)return
 const rush=h>=16&&h<21||h>=7&&h<10
 const spot=(u,v)=>at(g.seed,b,u,v)
 const clear=(x,y)=>free(b,x,y,.46,.46,.05)
 for(const end of [0,1]){
  if(b.merge&(end?2:1))continue
  const I=b.i+end,J=b.j+end
  const lit=signal(g.seed,I,J),wait=lit&&light(I,J,0,t)!=='green'
  const size=late?1:wait?4:rush?2+(n+end)%2:1+(n+end)%2
  for(let i=0;i<size;i++){
   const q=mix(n,i,end),a=WAIT()+(i%2)*.89,bend=CROSS()+Math.floor(i/2)*1.04+.15*Math.sin(t+q)
   const [x,y]=spot(end?48-a:a,end?48-bend:bend)
   if(!clear(x,y))continue
   if(!i&&lit&&!s.sky.reduce&&g.cars){
    const walk=signalWalk(g,b,I,J,end,x,y,q)
    s.person(g,walk.x,walk.y,t*.21+q%13,q,walk.pace,1)
   }else s.person(g,x,y,t*.12+q%13,q,end?.05:-.05,1)
  }
 }
 if(d>64||late)return
 // Walk the outside pavement, pausing to turn back at the junction.
 const u=(t*1.32+n%52)%52,dir=u<26?1:-1,v=11+Math.min(u,52-u)
 const lane=n%2?8.05:39.95
 let [x,y]=spot(lane,v)
 if(!clear(x,y))return
 const fear=s.person(g,x,y,t*.19,n,dir,1)
 if(n%3===0||!s.box)return
 let [dx,dy]=spot(lane+(n%2?.83:-.83),v+dir*1.17)
 if(!clear(dx,dy))return
 if(fear){x+=fear.dx;y+=fear.dy;dx+=fear.dx;dy+=fear.dy}
 const z=ground(g.seed,dx,dy),coat=n%5?0xba733e:0x453537
 const part=(a,b,h,w,l,k,c)=>s.box(dx+a,dy+dir*b,z+h,w,l,k,c)
 part(0,0,.39,.34,.67,.32,coat)
 for(const k of [-1,1]){
  for(const j of [-1,1])part(k*.105,j*.21+j*k*.09*Math.sin(t*10),.16,.1,.12,.31,coat)
  part(k*.18,.31,.59,.09,.18,.23,0x493029)
 }
 part(0,.31,.59,.34,.34,.32,coat)
 part(0,.51,.55,.22,.15,.13,0xf5dbb8)
 part(0,.61,.59,.11,.07,.09,0x24212a)
 part(.12*Math.sin(t*9),-.38,.55,.11,.19,.31,coat)
 part(0,.23,.48,.38,.11,.09,0xf23547)
 const gz=ground(g.seed,x,y)
 for(let i=0;i<10;i++){
  const f=i/10
  s.box(x+(dx-x)*f,y+(dy+dir*.23-y)*f,(gz+.78)*(1-f)+(z+.49)*f-.11*Math.sin(f*Math.PI),.09,.16,.045,0x533736)
 }
}
// Only start on a fresh green parallel to the walk, and wait a cycle
// if a turning vehicle or red-light runner still occupies the crossing.
const crossings=new WeakMap()
export function signalWalk(g,b,I,J,end,x,y,q){
 let pair=crossings.get(b)
 if(!pair){pair=[];crossings.set(b,pair)}
 const p=pair[end]??={far:false}
 const sign=end?1:-1
 const pos=k=>b.aligned?project(g.seed,I*48-sign*WAIT(),J*48-sign*CROSS()*(1-2*k)):[x,y+sign*2*CROSS()*k]
 const t=g.t
 if(p.start==null&&light(I,J,0,t)==='green'&&light(I,J,0,t+3.55)==='green'){
  const [cx,cy]=pos(.5)
  if(!g.cars.some(a=>!a.deck&&a.z<2&&Math.abs(a.y-cy)<7&&Math.abs(a.x-cx)<3.4+Math.abs(a.vx||0)*.75))p.start=t
 }
 const progress=p.start==null?0:Math.min(1,(t-p.start)/4.35)
 const [u,v]=pos(p.far?1-progress:progress)
 const pace=sign*(p.far?-1:1)*(progress>0?1.34:.04)
 if(progress===1){p.far=!p.far;p.start=null}
 return {x:u,y:v,pace}
}
// A DISCOVERY SITE IS SOMETHING HIDDEN IN A DISTRICT, NOT A DISTRICT OF ITS OWN. `b.secret` says
// what is INSIDE the block - a stunt park, a kiln yard - and says nothing about the streets round
// it, which are the district's streets, with the district's signals and street signs on them. Two
// Old town blocks on seed 413 (3,-4 and 3,1) had roads down all four edges, a signal at each corner
// and not one person anywhere on them, because of this clause (tools/economy.mjs). The test that
// was really wanted is the one already at the front of this line: `occupancy[b.zone]` is a built-up
// district and nothing else is, so a secret site out in the Dune sea or the Pine forest is still
// quiet - it is quiet because of where it is, not because of what is buried in it.
const urban=b=>(occupancy[b.zone]||b.neighborhood)&&!b.hw&&!b.hw2&&!b.rural

// ============================================================================ PEOPLE ON THE BEACH
//
// Robert's reference, off a video of what makes a blocky driving game look real, calls this one the
// crowd system and gives it a subtitle: "people walk the beach". They did not. `crowds()` below is
// gated on `urban(b)` and a coast chunk is not urban, so the whole seafront - the one place in the
// world a crowd would actually BE - got the two people walking the pavement that every block gets
// (city/streets.js) and nobody at all on the sand.
//
// WHERE THEY STAND IS ASKED OF THE GROUND, not written down. A coast chunk is not a rectangle of
// beach: the sand is a band between the road and the water and it runs a different way in every
// chunk. So this throws hashed darts at the chunk, keeps the ones that land on sand with nothing
// already standing there, and then asks the ground which WAY the beach runs at that spot by probing
// eight metres along each axis - the axis that is still sand both ways is the one to stroll along.
// A dart that is sand in neither direction is a scrap of beach too small to walk on and is dropped.
//
// Worked out ONCE per chunk and kept in a WeakMap, because `crowds()` runs every frame for every
// chunk on screen and `world.surface()` is not free. The chunk goes, the entry goes with it.
const beaches=new WeakMap()
// How far away a beach crowd is drawn at all, and the most people one chunk may put on the sand.
// Tighter than the 96 m the city crowds use: a beach has nothing standing on it to hide anybody, so
// every figure is drawn in full, and there is no point spending the shared figure budget on people
// who are a speck on the horizon.
export const BEACH_REACH=62, BEACH_MOST=7
function beachSpots(g,b){
 const out=[]
 const sandy=(x,y)=>{try{return g.world.surface(x,y)==='sand'}catch(e){return false}}
 // HOW FAR THE SAND RUNS either side of a spot, along one axis, in metres - 0 if there is not even
 // four metres of it. Probed rather than assumed, because a beach is a BAND and the band runs a
 // different way in every chunk; the axis with the longer run is the shore, and the shorter one is
 // the walk from the road to the water. It also sets how far somebody may stroll, so nobody paces
 // off the end of their own beach into the sea.
 const run=(x,y,ax)=>{
  let far=0
  for(const r of [4,8,14])if(sandy(x+(ax?0:r),y+(ax?r:0))&&sandy(x-(ax?0:r),y-(ax?r:0)))far=r;else break
  return far
 }
 // FIND THE BEACH ONCE, THEN WALK ALONG IT. Scattering independent darts over the chunk puts one
 // person here and one forty metres away, which is not a crowd - and most of them land on the road,
 // in the sea, or on a parasol. So the darts only look for the FIRST foothold; from there the group
 // is laid out in a line down the shore, which is what a seafront looks like and what the subtitle
 // asks for.
 let seed=null
 for(let k=0;k<14&&!seed;k++){
  const q=mix(g.seed^0x8ea,b.i*53+k,b.j)
  const x=b.x+5+q%38,y=b.y+5+(q>>>9)%38
  if(!sandy(x,y))continue
  const alongX=run(x,y,0),alongY=run(x,y,1)
  if(!alongX&&!alongY)continue
  seed={x,y,q,axis:alongY>alongX?1:alongX>alongY?0:q&1,far:Math.max(alongX,alongY)}
 }
 if(!seed)return out
 const {axis,far}=seed
 for(let i=0;i<BEACH_MOST;i++){
  const q=mix(g.seed^0x8ea,b.i*97+i,b.j*13+5)
  // spread down the shore either side of the foothold, nudged across it so they are not in a queue
  const step=(i%2?1:-1)*(1+(i>>1))*(1.9+(q%5)*.35)
  const over=((q>>>5)%7-3)*.6
  const x=seed.x+(axis?over:step),y=seed.y+(axis?step:over)
  if(!sandy(x,y)||!free(b,x,y,.7,.7,.3))continue
  // one in seven is not walking anywhere: somebody has to be standing looking at the sea
  out.push({x,y,q,axis,reach:far*(.3+.04*(q%8)),still:q%7===0})
 }
 return out
}
function beach(s,g,b,d,hour,t){
 if(!b.coast||d>BEACH_REACH)return
 // A beach empties after dark and in the rain, which is both what a beach does and the cheapest
 // thing this feature can do for the frame rate on the night the weather turns.
 if(hour<7||hour>=20||(s.sky.rain||0)>.35)return
 let spots=beaches.get(b)
 if(!spots)beaches.set(b,spots=beachSpots(g,b))
 const want=Math.min(spots.length,d<34?BEACH_MOST:3)
 for(let i=0;i<want;i++){
  const p=spots[i]
  const phase=t*(.088+.012*(p.q%5))+p.q%23
  const swing=p.still?0:Math.sin(phase)
  const x=p.x+(p.axis?0:swing*p.reach),y=p.y+(p.axis?swing*p.reach:0)
  if(!free(b,x,y,.5,.5,.1))continue
  s.person(g,x,y,phase,p.q,p.still?0:Math.cos(phase),p.axis)
 }
}
// WHEN THE PAVEMENTS ARE BUSY, AND HOW LONG THE QUEUE AT A LATE COUNTER IS.
//
// Exported because something has to COUNT that queue, and a check that restates its geometry is a
// check that is wrong the moment the geometry moves. tools/economy.mjs counted it in a window of
// +-5 m, typed - against a line whose sixth place stands at QUEUE_FIRST + 5*QUEUE_PITCH + QUEUE_SWAY
// = 5.24 m from the counter. The last person in the line was outside the box that was counting the
// line, worth half a head a counter, and nothing said so (2026-12-31).
export const rushHour=hour=>hour>=7&&hour<10||hour>=16&&hour<21
export const QUEUE_FIRST=.82, QUEUE_PITCH=.86, QUEUE_SWAY=.12
export const queuePlaces=hour=>hour>=21||hour<5?6:rushHour(hour)?5:3
export const queueReach=hour=>QUEUE_FIRST+(queuePlaces(hour)-1)*QUEUE_PITCH+QUEUE_SWAY
export function crowds(s,g,b,d){
 const hour=g.hour??13
 beach(s,g,b,d,hour,s.sky.reduce?0:g.t)
 if(!urban(b)||d>96)return
 const busy=rushHour(hour)
 const n=mix(g.seed,b.i,b.j),t=s.sky.reduce?0:g.t
 const group=(x,y,key,size,axis)=>{
  for(let i=0;i<size;i++){
   const q=mix(key,i,37),phase=t*(.13+.01*(q%4))+q%83
   const along=(i-(size-1)*.5)*1.02+.19*Math.sin(phase*2),across=(q%11-5)*.125
   const u=x+(axis?across:along),v=y+(axis?along:across)
   if(!free(b,u,v,.45,.45,.07))continue
   const talk=Math.max(0,Math.sin(t*2.7+(i%2)*Math.PI+key%13))
   s.person(g,u,v,phase,q,i%2?-.04:.04,axis,0,talk)
  }
 }
 for(const o of b.items){
  if(!o.gone&&!o.wreck&&openAt(o,hour)&&['shop','diner','office','stall'].includes(o.type)){
   if(!o.shop&&(hour<7||hour>=(o.type==='office'?19:22)))continue
   const q=mix(n,o.style,Math.round(o.x))
   if(o.shop&&['food','coffee','bread'].includes(o.shop.kind)){
    const size=queuePlaces(hour)
    const side=o.shop.trim%2?1:-1
    for(let k=0;k<size;k++){
     const phase=t*.12+q%12
     const x=o.x+side*(QUEUE_FIRST+k*QUEUE_PITCH+QUEUE_SWAY*Math.sin(phase*5-k)),y=o.y-o.l/2-.89-.33*k+.11*Math.cos(phase+k)
     if(free(b,x,y,.44,.44,.04))s.person(g,x,y,phase+k,q+k,-side*.09)
    }
    continue
   }
   group(o.x+(q%2?1:-1)*1.6,o.y-o.l/2-1.1,q,(busy?4:2)+q%3,0)
  }
 }

}

function streetFurniture(seed,b){
 if(b.landmark||b.over||b.coast||b.neighborhood)return
 const r=rng(mix(seed^0x594,b.i,b.j))
 const put=(type,u,v,w,l,h,mat,style)=>{
  const [x,y]=at(seed,b,u,v)
  if(!free(b,x,y,w,l,.38))return
  const o={type,x,y,w,l,h,style,mat,block:!!mat,owner:b.id,id:b.id+'/f'+b.items.length}
  b.items.push(o)
  return o
 }
 if(!b.rural){
  for(let j=0;j<2;j++){
   const t=11+r()*26
   if(Math.abs(t-24)<3)continue
   const u=j?t:7.8,v=j?40.25:t
   if(r()<.76)put('bin',u,v,.79,.79,1.06,'plastic',j)
   if(r()<.73)put('scraps',u+1,v-1,.35,.35,.08,null,Math.floor(r()*6))
  }
  for(const o of b.items){
   if(['depot','office','shop','house'].includes(o.type)&&r()<.32){
    o.tag=1+Math.floor(r()*5)
    break
   }
  }
 }
 if((b.zone==='Orchards'||b.zone==='Old town'||b.zone==='Sunset Strip')&&r()<.58){
  for(const [u,v] of [[35,12],[13,35],[35,35],[13,12]]){
   if(put('stall',u,v,3.6,2.6,3,'wood',Math.floor(r()*4)))break
  }
 }
 if(r()<(b.rural?.14:.31)){
  for(const [u,v] of [[34,38],[14,10],[34,10],[14,38]]){
   const board=put('adboard',u,v,6.8,1,8.2,'metal',Math.floor(r()*5))
   if(board){board.w=.68;break}
  }
 }
}

const ads=[['LUNA FM','#612e90','#ff96ba'],['PIT STOP','#075562','#fdba24'],['SODA!','#c13845','#ffc998'],['COVE SURF','#225186','#44e2c2'],['ORBIT','#29334a','#ff835b']]
// The kerb, its gutter, its ramps and the pavement's edge course, drawn as a strip of quads between
// the stations kerbLine sampled. Quads rather than boxes on purpose: a box has a level top, so a
// kerb made of boxes on a 21% street is a staircase, and hiding the staircase costs a box every
// 20 cm. Two quads carry any gradient at all for the same money.
//
// Eight colours, and every one of them is a different material rather than a shade of the same one:
// the kerb's top is clean, its face is weathered where the wheels wash it, the channel is the wet
// dark the gutter always is, the edge course is pavement, a crossing's panel is the buff-red tactile
// one and a drive's is poured concrete, and a gully is iron in an iron frame.
const KERB_TOP='#cfc8b8',KERB_FACE='#968f82',KERB_CHANNEL='#4f5360',KERB_APRON='#c6bfae',
 KERB_TACTILE='#c4643a',KERB_DRIVE='#b2ac9e',KERB_IRON='#3a3d49',KERB_RIM='#6f7686'
function kerbModel(m,o){
 const S=o.st,n=S.length,KW=TERRAIN.kerb-TERRAIN.roadEdge
 if(n<2)return
 m.pose(o.dir)
 // A row is one station across the street, all of it already in the item's own frame:
 //  0,1 the kerb face line's y and x   2 the kerb's foot   3 the kerb's top
 //  4,5 the channel's outer edge y,x   6 its height
 //  7,8 the edge course's outer edge y,x   9 its height
 //  10 what kind of kerb cut this is: -1 none, 0 a crossing, 1 a drive
 //  11 the edge course's INTERMEDIATE stations, inner to outer, as y,x,z triples - empty on a
 //     street level enough to be drawn in one bay, which is most of them (kerbRun)
 let low=0
 for(let k=1;k<n;k++)if(S[k][2]<S[low][2])low=k
 // PAINTER'S ORDER, because the flat view has no depth buffer and these four surfaces are 15 cm
 // apart. m.ax is how far a metre of local +x (which is the outward normal, road to pavement) moves
 // a point DOWN the screen, so ax>0 means the pavement is the near side and the road has to go down
 // first. Got this the wrong way round and two of the four kerbs in every junction lose their face
 // under the gutter they shed into - and only two, which reads as a bug in the geometry.
 const near=(m.ax||0)>0
 // The edge course, bay by bay out from the back of the kerb. The stations are the row's own, so
 // every corner of every bay sits where kerbRun put it on the ground: there is no arithmetic here,
 // which is the whole reason the rows carry finished heights.
 const course=(A,Z,col)=>{
  const ai=A[11],zi=Z[11],bays=ai?ai.length/3:0
  let px=A[1]+KW,py=A[0],pz=A[3],qx=Z[1]+KW,qy=Z[0],qz=Z[3]
  for(let q=0;q<bays;q++){
   const vx=ai[q*3+1],vy=ai[q*3],vz=ai[q*3+2],wx=zi[q*3+1],wy=zi[q*3],wz=zi[q*3+2]
   m.poly(col,px,py,pz,vx,vy,vz,wx,wy,wz,qx,qy,qz)
   px=vx;py=vy;pz=vz;qx=wx;qy=wy;qz=wz
  }
  m.poly(col,px,py,pz,A[8],A[7],A[9],Z[8],Z[7],Z[9],qx,qy,qz)
 }
 for(let k=0;k+1<n;k++){
  const A=S[k],Z=S[k+1]
  const cut=A[10]>=0&&Z[10]>=0,apron=cut?(A[10]?KERB_DRIVE:KERB_TACTILE):KERB_APRON
  if(near){
   m.poly(KERB_CHANNEL,A[5],A[4],A[6],A[1],A[0],A[2],Z[1],Z[0],Z[2],Z[5],Z[4],Z[6])
   m.poly(KERB_FACE,A[1],A[0],A[2],A[1],A[0],A[3],Z[1],Z[0],Z[3],Z[1],Z[0],Z[2])
   m.poly(KERB_TOP,A[1],A[0],A[3],A[1]+KW,A[0],A[3],Z[1]+KW,Z[0],Z[3],Z[1],Z[0],Z[3])
   course(A,Z,apron)
  }else{
   course(A,Z,apron)
   m.poly(KERB_TOP,A[1],A[0],A[3],A[1]+KW,A[0],A[3],Z[1]+KW,Z[0],Z[3],Z[1],Z[0],Z[3])
   m.poly(KERB_FACE,A[1],A[0],A[2],A[1],A[0],A[3],Z[1],Z[0],Z[3],Z[1],Z[0],Z[2])
   m.poly(KERB_CHANNEL,A[5],A[4],A[6],A[1],A[0],A[2],Z[1],Z[0],Z[2],Z[5],Z[4],Z[6])
  }
 }
 // a gully at the run's low point, which is where the channel it sits in actually drains to
 const L=S[low],lz=L[2]
 m.box(L[1]-.26,L[0],lz-.016,.5,.66,.028,KERB_RIM)
 m.box(L[1]-.26,L[0],lz-.004,.38,.52,.022,KERB_IRON)
 m.pose(0)
}
// The wall at the back of the verge, the coping on it, and the benched plot it holds up. Five
// colours: a rendered wall or a dry-stone one (two of them on one street are not the same wall), the
// coping, the plot's turf, the weep course at the wall's foot and the kerbstone set against it.
function bankModel(m,o){
 const S=o.st,n=S.length
 if(n<2)return
 m.pose(o.dir)
 const face=o.dry?BANK_DRY:BANK_WALL,near=(m.ax||0)>0
 for(let k=0;k+1<n;k++){
  const A=S[k],Z=S[k+1],at2=A[1]+BANK.toe,zt2=Z[1]+BANK.toe
  const wall=()=>m.poly(face,A[1],A[0],A[2],A[1],A[0],A[3]-BANK.cope,Z[1],Z[0],Z[3]-BANK.cope,Z[1],Z[0],Z[2])
  const cope=()=>m.poly(BANK_COPE,A[1],A[0],A[3],at2,A[0],A[3],zt2,Z[0],Z[3],Z[1],Z[0],Z[3])
  const turf=()=>m.poly(BANK_EARTH,at2,A[0],A[3],A[5],A[4],A[6],Z[5],Z[4],Z[6],zt2,Z[0],Z[3])
  if(near){wall();cope();turf()}else{turf();cope();wall()}
 }
 // the weep course and a kerbstone at the wall's foot, at the middle of the run
 const M=S[n>>1]
 m.box(M[1]+.04,M[0],M[2]+.06,.1,.22,.12,'#4e4a44')
 m.box(M[1]-.12,M[0]+1.1,M[2],.34,.74,.16,'#a09686')
 m.pose(0)
}
export function streetProp(m,o){
 if(o.type==='kerbRun'){kerbModel(m,o);return true}
 if(o.type==='vergeBank'){bankModel(m,o);return true}
 if(o.type==='adboard'){
  const [txt,col,trim]=ads[o.style]
  m.box(0,0,-.6,.68,.62,6.3,'#434251')
  m.box(0,0,4.94,5.7,.46,.27,'#434251')
  m.box(0,0,5.2,6.8,.4,3,col)
  for(const z of [5.2,8])m.box(0,0,z,6.88,.45,.2,trim)
  for(const d of [-1,1]){
   m.box(d*2.5,0,6.12,.38,.45,1.14,trim)
   m.text(txt,0,d*.245,6.72,.82,'#fff4cd',4.38)
  }
  return true
 }
 if(o.type==='scraps'){
  for(let k=0;k<4;k++)m.box(Math.sin(k*4+o.style)*.42,k*.21,.035,.15+k*.024,.12,k===1?.19:.03,k===1?'#ea5d4f':'#f5e6c8')
  return true
 }
 if(o.tag&&!o.wreck){
  // A small pixel-art mural on the blank side wall.
  const x=(o.tag%2?1:-1)*(o.w/2+.045),ink=ads[o.tag-1][2]
  for(let k=-3;k<=3;k++){
   const z=.75+Math.sin(o.tag+k*2.4)*.33
   m.box(x,k*.49,z,.12,.54,1.21,'#363049')
   m.box(x,k*.49,z+.15,.14,.42,.9,ink)
   if(k%2)m.box(x,k*.49,z+.85,.16,.31,.12,'#fff3d2')
  }
 }
 return false
}
