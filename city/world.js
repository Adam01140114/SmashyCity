import * as heights from './hills.js'
import {switchOf} from './tune.js'
import {alpineIn} from './alpine.js'
import {vergeIn,offPoleLine} from './verge.js'
import {parapetIn} from './parapet.js'
import {railIn} from './rail.js'
import {canalIn} from './canal.js'
import {tulipsIn} from './tulips.js'
import {gardensIn} from './gardens.js'
import {lavaBankIn} from './lavabank.js'
import {riversideIn} from './riverside.js'
import {iceFishingIn} from './icefishing.js'
import {chocolateIn} from './chocolate.js'
import {obsidianIn} from './obsidian.js'
import {volcanicIn} from './models-volcanic.js'
import {remains} from './aftermath.js'
import {tenants} from './shops.js'
import {curbside} from './curb.js'
import {furnish} from './discovery.js'
import {closed} from './network.js'
import {alignBlock,logical,project} from './alignment.js'
import * as northCoast from './scenic.js'
import {civicPlan} from './civic.js'
import {valley,valleyName,valleyBlock,valleySurface,valleyWater} from './earth.js'
import {inPass,passBlock,passName,passSurface,passWater} from './pass.js'
import {soundRoad} from './roadtrip.js'
import {west,districtLot,viaduct} from './living.js'
import {preserve,ridgeI,foothills,trailSurface} from './outdoors.js'
import {district,tutorial,skyBlock,bypass,region,mix,land,probing,useSuit,useWater,useEdge} from './region.js'
import {rng,autos} from './physics.js'
import {berth,hull} from './berth.js'
import {countryOf} from './groundcover.js'
import {roadsIn,overAt,raceTrack} from './roads.js'
import {roofOf,stoopsIn} from './inside.js'
import {mountainIn,massif,mtnRoad} from './mountain.js'
import {canyonIn} from './canyon.js'
import {garageIn} from './garage.js'
import {coastIn} from './coast.js'
import {airportIn,aptRoad} from './airport.js'
import {ground as groundAt,under,TERRAIN,baseHeight,shoreLay} from './terrain.js'
import {channelAt} from './hydrology.js'
import {clearUnder,OPEN,spanAt,ATGRADE} from './layers.js'
import {stuntsIn} from './stunts.js'
// A CAR MUST FIT BETWEEN THE BUILDINGS, AND THAT IS WHAT DECIDES HOW BIG A BUILDING IS.
//
// Robert: "also make sure the spaces between stores and sruff like that is wider so a car can easily
// drive in between them".
//
// `ALLEY` is the clear width the gap between two buildings has to give, and it is READ OFF THE CARS
// rather than typed: the widest thing in city/physics.js that drives on a road, plus half its own
// width of room to steer. A tank is 3.2 m across, so an alley is 4.80 m - not "a car plus a
// centimetre", which is a gap you can only take at walking pace and dead straight. Add a wider
// vehicle to `autos` tomorrow and every alley in the world widens with it.
//
// WHAT IT WAS, MEASURED, AND WHY THE OLD NUMBER WAS NOT THE FAULT. The gap was a flat 3.6 m and the
// buildings 5.17 m square. Over the 841 chunks of seed 413 (+-14) the gap between two shops as DRAWN
// ran 1.60 m to 11 m with a mean of 3.73 - a third of the city's shop pairs were under 3.2 m, which
// is to say a tank, a Fuelcarrier or a Titan could not get between them at all and a Cruiser had
// 35 cm either side. 3.6 was never the number that reached the player, because of this:
//
// THE PROJECTION SQUEEZES THE CENTRES, NOT THE GAP. An aligned chunk is laid out on the square 48 m
// grid and then projected onto the bent street lattice (city/alignment.js alignBlock). Over four
// seeds and 43,808 samples the local scale of that projection runs 0.763 to 1.237, and it acts on the
// 8.77 m between two plot CENTRES while the boxes keep their size - so a chunk at k = 0.763 draws
// 0.763 x 8.77 - 5.17 = 1.52 m of gap out of a nominal 3.6. Widening the nominal gap alone is a
// losing trade at that leverage: every metre of gap costs half a metre off each building and buys
// only (1 + k)/2 of a metre back.
//
// SO THE GAP IS MEASURED WHERE IT IS DRAWN, chunk by chunk and axis by axis - `plotRoom` below. The
// nominal plot is what an un-bent chunk can afford at a full ALLEY, and a bent one shrinks its plots
// by exactly as much as the bend took and no more. Three quarters of the city is at k >= 1 and keeps
// the full plot; 6% of block axes on seed 413 shrink past 4 m, the worst to 3.4. A city shop goes
// 5.17 -> 4.57 m across for an alley that goes 1.60 -> 4.80 m at its worst, everywhere, in every zone.
//
// `face` is the building line - kerb, planted verge, footway - measured from the chunk edge; `room` is
// one building's footprint once the pair and the alley between them have shared what is left;
// `at`/`step` place the 2x2 symmetrically, so the near faces of all four land exactly on the building
// line on every side (and `plotRoom` keeps them there when it shrinks one).
let _bldg=null
export const ALLEY=()=>{
 let w=0
 for(const p of Object.values(autos))if(p.cls==='car'&&p.w>w)w=p.w
 return w*1.5
}
export const bldg=()=>{
 if(!_bldg){
  const face=TERRAIN.kerb+TERRAIN.footway+TERRAIN.verge, gap=ALLEY()
  const room=(48-2*face-gap)/2
  _bldg={face,room,at:face+room/2,step:48-2*(face+room/2)}
 }
 return _bldg
}
// HOW BIG A PLOT MAY BE ON THIS CHUNK, ON THIS AXIS, so that the alley beside it is still ALLEY()
// metres wide once city/alignment.js has bent the block.
//
// `project` is asked where the two plot centres on this axis actually land, which gives the bend's
// local scale `k` along it; the plot that leaves a full alley at that scale follows from
// k(interior - room) - room >= gap. Twice round, because moving a centre moves where it projects to.
// Never below the widest car's own width - a building narrower than the car you park outside it is
// not a building - and a chunk that hits that floor is reported by tools/storefronts.mjs rather than
// quietly accepted.
//
// It is general by construction: nothing here names a zone, a district or a building type. Every
// shop, diner, house, office and freight shed in the world goes through the same two lines.
export function plotRoom(seed,bx,by,axis,cross,inset=bldg().face){
 const gap=ALLEY(), I=48-2*inset, floor=gap/1.5
 let room=(I-gap)/2
 for(let n=0;n<3;n++){
  const c0=inset+room/2, c1=48-inset-room/2
  const [x0,y0]=project(seed,axis?bx+cross:bx+c0,axis?by+c0:by+cross)
  const [x1,y1]=project(seed,axis?bx+cross:bx+c1,axis?by+c1:by+cross)
  const k=Math.hypot(x1-x0,y1-y0)/(c1-c0)
  room=Math.max(floor,Math.min((I-gap)/2,(k*I-gap)/(1+k)))
 }
 return room
}
import {coastChunk,soundChunk,bwIn,bwSurface,bwShore,bwWet,SEA} from './breakwater.js'
export const B=48,nearest=x=>B*Math.round(x/B),mod=(x,n)=>(x%n+n)%n
// THE BAY'S CHANNEL, across its chunk. A Bluewater Bay chunk is 48 m wide and the water in it is an 11 m
// band down the middle, with a beach either side and a street along each chunk edge - which is why
// city/terrain.js's shore mask has to know it: the land comes down to the WATER, not to the chunk the
// water is in. Hoisted out of surface() below, which is still the only thing that paints it, so there is
// one set of numbers rather than two. (city/ground.js's painted bands and city/nav.js's minimap keep
// their own copies of the same shoreline - they are drawing, not deciding, but they are the two places
// to keep in step if this ever moves.)
export const BAY={water:[18.5,29.5],sand:[12,36],bridge:[17,31]}
// HOW FAR INSIDE ITS OWN CHUNK EACH KIND OF STILL WATER STARTS, in metres, and which way to measure it.
// Every number here is read off surface() below - the one place that decides what is water - and not
// guessed: a bay's channel is the 11 m band above, so the land either side of it has 18.5 m of chunk to
// itself; a lake and the ocean hold a 13 m beach inside the edge of their BLOCK (lakeSurface,
// oceanSurface), which is why those are measured 'block' - from whichever sides of the chunk face dry
// land. city/terrain.js's shore mask reads this because the land has to come down to THE WATER, not to
// the chunk the water happens to be in. A flowing watercourse declares the same thing as a band in
// city/channels.js CH, and that is where terrain.js gets it from.
// Left at nothing on purpose, so the mask treats them exactly as it did: The Sound (all water, and
// terrain.js answers 0 for it before any of this), a frozen lake (its ice stops 8.6 m from every road,
// INCLUDING the ones inside it, so it is not a shrunken block), and an oasis (a pond in the middle of
// one chunk in nine, which holdWater already holds).
// A free SHAPE instead of an inset (`at`): the harbour south of the start is not a band in a chunk.
// It is a bay with a headland, a cove, a breakwater across its mouth and - on the seeds whose region
// kind is 0 - a channel running north into the town, so no single number says how far inside its chunk
// the water starts. city/breakwater.js works that shoreline out from the seed BEFORE any land exists
// (`shores`), so it can answer the distance itself, and bwShore is that answer in metres. Whatever has
// to bring the land down to the water reads it from here, so there is one shoreline and not two:
// city/terrain.js's shore mask and city/region.js's cone both do, through waterNear() below.
// `has` is the other half of the same idea, one scale up: WHICH OF A DISTRICT'S CHUNKS HOLD ANY WATER.
// The oasis is the case that needed it. Its pool is a disc of OASIS_POOL metres in the MIDDLE chunk of
// each 3 x 3 oasis area (surface() below), so eight chunks in nine of an Oasis district are dry sand -
// and city/terrain.js's shore mask, which went by the district's NAME, pulled the land down to the
// water's level across all nine of them and out over the ramp beyond. That is a 144 m tabletop with a
// street down each side of it: tools/geography.mjs measured 424 m of road on seed 413 (1200,1154 to
// 1200,1578) that never changes height by half a metre, against a limit of 300. Same fault as the band
// inset below it and the same remedy - ask the water where it is, rather than taking a district's name
// for it.
//
// READ BY THE SHORE MASK, AND DELIBERATELY NOT (YET) BY `wet` BELOW - which now has a table of its own
// for exactly this (`PART`), and the oasis is not in it. `wet` is city/region.js's macro
// landform asking where the water is, and it still takes the oasis district as a whole. Making it ask
// `has` too was built and measured: the land round every oasis comes up another 3.8 m on top of the
// 7.3 m the mask alone gives back, and with it tools/roadgrade.mjs's share of over-ceiling road samples
// went 0.1308% -> 0.2258% and one of tools/abutment.mjs's 24,812 deck ends stood 0.79 m proud. The mask
// is where the fault tools/geography.mjs found actually lives; the cone is a second, larger question and
// belongs with whoever takes on the district seams (PROGRESS-LOOP.md, "What is still open").
export const OASIS_POOL=11
// A STILL WATER MAY NOT START INSIDE THE STREET BESIDE IT, and until this was derived it did.
//
// A lake and the ocean held a 13 m beach inside their block, and 13 was the right number when the
// carriageway's half width was 6.6: the tarmac stopped at 6.6 and 6.4 m of sand ran out to the water.
// Robert's wider lanes took the half width to 9.9 on Dec 30 2026 and left this at 13, so the sea came
// to within 3.1 m of the tarmac and the whole street section - the kerb, the footway, everything
// city/alignment.js calls the built platform - was standing in it. Measured on seed 413 at the ocean
// frontage y=3456: the water's edge is 13 m from the centre line, the platform is 14.5, and
// city/terrain.js's "THE BUILT PLATFORM STOPS AT THE WATER" guard - which exists so that a benched
// platform cannot build a retaining wall out of a channel - then handed the seaward half of the
// carriageway back to the beach. The street came out 1.14 m above the sea with a 12% cross fall into
// it and 446 m of it never changed height by half a metre, which is what tools/geography.mjs calls a
// tabletop. It was not the land that was missing: a beach is level because a beach is level, and the
// street was on the beach.
//
// So the water starts a BEACH past the back of the built platform, and `platform` is alignment.js's
// own number read through TERRAIN - the same one place that decides how wide a road is. BEACH is the
// 6.4 m of sand this world has always had between its tarmac and its sea; the only thing that has
// changed is where it starts. With it, the same frontage measures 260 m. The ocean's own ring road
// and the sand are painted off this too (oceanSurface, lakeSurface and the sound, below), so the
// water the mask brings the land down to and the water the game draws cannot disagree - which is the
// fault this file's note on the bay's channel and the oasis's pool both record.
export const BEACH=6.4
export const shoreIn=()=>TERRAIN.platform+BEACH
export const SHORE={'Bluewater Bay':{in:B/2-(BAY.water[1]-BAY.water[0])/2,axis:'u'},
 // (getters: `platform` comes from city/alignment.js through terrain.js, and this file is inside that
 //  cycle - a value read at module-body time would be in its temporal dead zone, the same trap
 //  alignment.js's own `var natural` records.)
 Lake:{get in(){return shoreIn()},axis:'block'},'Open ocean':{get in(){return shoreIn()},axis:'block'},
 // ...and the oasis's pool is OASIS_POOL metres across in the middle of its chunk, so the water starts
 // half a chunk less half a pool in from that chunk's edge - exactly the form the bay's channel above
 // uses. `in: 0` said the pool filled all 48 m of it, which is the same quantisation fault `has` was
 // added to fix one scale up, and it is read off surface() below rather than guessed.
 Oasis:{in:B/2-OASIS_POOL/2,axis:'block',has:(seed,i,j)=>mod(i,3)===1&&mod(j,3)===1},
 Breakwater:{at:bwShore,has:bwWet}}
// METRES TO THE NEAREST WATER THAT DECLARES ITS OWN SHAPE, or Infinity where there is none near. The
// ring fields in city/terrain.js and city/region.js both count WHOLE CHUNKS and then correct by the
// inset the chunk's water declares - which is exact for a band and says nothing at all about a shape.
// This is the same correction for the other kind, and it is read at chunk corners only, so it is
// exactly as smooth as the ring field it refines: the creases in a minimum-of-distances fall between
// lattice points and are interpolated away, as they are for every other water in the world.
export function waterNear(seed,x,y){
 let d=Infinity
 for(const k in SHORE){const S=SHORE[k];if(S.at){const q=S.at(seed,x,y);if(q<d)d=q}}
 return d
}
// WHAT THE OUTER WORLD IS MADE OF - and at what GRAIN, which is the part that matters.
//
// Robert: "prioritize adding in large open relatively flat nature areas with lots of wild life and
// trees to make escaping cops easier once you get outside the city".
//
// These eight have been picked one 3 x 3 BLOCK at a time - 144 m square - since the day the outer
// world was written, so two of the eight being country meant the countryside came in 144 m patches
// with a city block on either side of each. Measured on seed 413 outside the city box (i, j +-24,
// 2,077 chunks): a quarter of it was open country and you could drive 292 m across it at the median
// before water, a rock or ground too steep stopped you. There was nowhere to lose a pursuit because
// there was nowhere BIG.
//
// So the country is picked at a coarser grain than the city: `COUNTRY_CELL` blocks square, which is
// 432 m, nine times the area. THE SHARE DOES NOT MOVE, and that is the whole reason it is built this
// way rather than by adding country to the list. Robert's other standing instruction is that the
// city is the main environment and the country is the break from it ("lets ensure most of the
// procedurely generated chunks are cities", tools/composition.mjs: cities >= 48% and at least 12
// points clear of the countryside, which they clear today by 2.8). The coarse cell asks the SAME
// eight-entry picker about its own middle, so country wins it exactly as often as Pine forest and
// Dry lake won a block - and inside a city cell the remaining six share out what they always had:
// Downtown 2 of 6 of 75% = 25%, each of the others 12.5%, to the figure. Nothing is weighted, moved
// or added. The countryside is the same size and in one piece.
const areas=['Downtown','Downtown','Pine forest','Dry lake','Freight yards','The Heights','Old town','Sunset Strip']
// ...and WHICH of the eight are country. Read off the list rather than typed beside it, so a zone
// added to `areas` is sorted by what it IS - `rural` in make() below is the same question the chunk
// itself answers, and city/distance.js RURAL is the same list again for the distant land.
const COUNTRY=['Pine forest','Dry lake']
const URBAN_AREAS=areas.filter(a=>!COUNTRY.includes(a))
// THE WOODED COUNTRY, and why there are two of them. 'Orchards' has existed since the first version of
// this game and has never been allowed outside the starting region's own layouts and the nature
// preserve - 18 chunks of a 2,000-chunk sweep - while every file in the world already knows what it is:
// city/groundcover.js calls its ground open, city/distance.js grows it five trees a chunk, city/gardens.js
// plants it, and eight of the fauna files place a goat, a tortoise, a shrike, a butterfly or a glow-worm
// in it by name. Giving it the flat half of the wooded country is giving an existing zone more room,
// which costs nothing and nobody has to learn a new biome. Pine forest keeps the high ground: HOME
// below puts it at 8 m of hill against Orchards' 0, so inside one country cell the woods climb the
// slopes and the orchards hold the flat - which is what Robert asked for, decided by the land.
const WOODED=['Pine forest','Orchards']
export const COUNTRY_CELL=3
const hash=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)
export function zone(seed,i,j){
 if(heights.inside(i,j))return heights.name(i,j)
 if(northCoast.north(i,j))return northCoast.district(j)
 if(valley(i,j))return valleyName(i)
 if(inPass(i,j))return passName(j)
 // (the coast south of the start, and the sound beyond it - breakwater.js)
 if(soundChunk(i,j))return 'The Sound'
 if(coastChunk(i,j))return 'Breakwater'
 if(ocean(seed,Math.floor(i/OC),Math.floor(j/OC)))return 'Open ocean'
 const bio=biomeAt(seed,i,j)
 if(bio==='desert')return desertZone(seed,i,j)
 if(bio==='snow')return snowZone(seed,i,j)
 if(bio==='windmill')return windZone(seed,i,j)
 if(bio==='volcano')return volcZone(seed,i,j)
 if(bio==='candy')return candyZone(seed,i,j)
 if(bio==='military')return milZone(seed,i,j)
 if(bio==='medieval')return medZone(seed,i,j)
 if(bio==='bamboo')return bambooZone(seed,i,j)
 if(preserve(seed,i,j))return j>=6?'Mountain':j===3?'Orchards':'Pine forest'
 if(west(i,j))return 'West End'
 const nearby=district(seed,i,j)
 if(nearby)return nearby
 // Every ninth column. This was briefly every seventeenth, to cut water - but the bay columns also
 // carve CHANNELS in the terrain, and moving them put a cliff under the Snowcap Divide road: its
 // steepest grade went from 0.24 to 4.0, which is a wall, not a road. Bisecting the four composition
 // changes found it; the other three were innocent. Reverted - it was the smallest of them by value
 // and the only one coupled to a hand-placed route. Cutting it properly means decoupling the bay's
 // channel from the terrain that route runs on, which is a job of its own.
 if(mod(i,9)===0)return 'Bluewater Bay'
 if(lake(seed,Math.floor(i/3),Math.floor(j/3)))return 'Lake'
 // THE LAND FIRST, THEN WHAT IS BUILT ON IT. This used to be `areas[hash % 8]` - a coin toss, and the
 // reason a city read as a flat plate with different buildings on different parts of it: the district
 // was decided before anybody asked what shape the ground was. `suit` below scores the eight against
 // the hill this 3 x 3 block sits on, so a valley floor gets Downtown and a hillside gets The Heights.
 const a=pickArea(seed,Math.floor(i/3),Math.floor(j/3))
 // (a dry lake with a whole site under it is an airfield - airport.js, and `airfieldSite` below)
 if(a==='Dry lake'&&airfieldSite(seed,Math.floor(i/3),Math.floor(j/3)))return 'Airport'
 return a
}
// AN AIRFIELD NEEDS ITS WHOLE SITE, AND A THIRD OF THE WORLD'S AREAS CANNOT GIVE IT ONE.
//
// An airfield is laid out over a 3 x 3 area (city/airport.js airport()): a 124 m runway down the
// middle of 144 m, a taxiway, an apron, hangars, and a perimeter street round all four sides. The
// earthworks that make it flat are laid by aptGround() through `fieldOf`, and `fieldOf` returns
// NOTHING unless all nine chunks of the area are the airfield's - which is right, because an
// earthwork that stops at a district boundary IS a step, and airport.js records the 3.7 m one that
// taught it so.
//
// Nothing ever asked the same question BEFORE siting the field. So `zone()` named an airfield, world.js
// built it - runway paint, apron, terminal, tower, hangars, parked planes, perimeter streets - and
// aptGround() then declined to move a single cubic metre of earth under any of it. The result is a
// part-built airfield: an aerodrome painted straight up a hillside with no formation at all.
//
// WHAT TAKES THE NINTH CHUNK, measured on seed 413 over the 1,223 airfield areas of the composition
// sweep: 466 of them are part-taken, and **all 466 are taken by the bay, always the area's west
// column, always all three rows of it.** It is not bad luck, it is two lattices that were never
// aligned: the bay runs down every ninth chunk column (`mod(i,9)===0`, above) and an area is
// `floor(i/3)`, so EVERY area whose index is a multiple of three has a sea-level channel down its
// west edge and can never hold an airfield. A third of the world's areas, structurally, for ever;
// 38% of the airfields, because the flattest district also likes the low ground beside the water.
//
// WHAT IT COSTS THE PLAYER. Longitudinal road gradient over every Airport chunk of tools/roadgrade's
// boxes on seeds 413, 7 and 4242, against the Dry lake blocks - which are the SAME population of
// ground, split off by a hash that knows nothing about the land, so the comparison isolates what an
// airfield does to a site:
//
//                                      chunks   road samples   over 40%    rate
//     Airport, part-taken, relief>cap      36          4,542        298   6.561%
//     Airport, part-taken, relief<=cap     68          8,930        184   2.060%
//     Airport, whole site, relief>cap      78         11,526        108   0.937%
//     Airport, whole site, relief<=cap     81         11,736         50   0.426%
//     Dry lake (no airfield at all)       111         22,734         35   0.154%
//
// A part-built airfield is 13 to 43 TIMES the cliff rate of the same ground with no airfield on it,
// and 482 of the 640 Airport samples over the ceiling - three quarters - are on one. The earthwork is
// not the fault: where it runs, it makes the site three to seven times better, which is why weakening
// it was measured and rejected (see below).
//
// SO THE FIELD IS SITED WHERE IT CAN BE BUILT. Nine chunks asked, once per area, cached - no ground
// probe at all, which is the cheap half of this: the expensive criterion (block relief against
// FIELD.cap) was measured and does NOT pay, see the note after next.
//
// `siting` is the same device region.js `probing` is: asking whether the other eight chunks are the
// airfield's asks zone(), and zone() is what is asking. Inside the question every area answers as if
// the gate did not exist, which is exactly the answer wanted - "would these nine be an airfield but
// for this test" - and it terminates at once because the inner answer never re-enters. Nothing is
// remembered while any picker is answering blind (`blind`, region.js `probing()`), for the reason
// pickArea's own comment gives: a blind answer cached is the wrong world for the rest of the session.
let siting=0
const siteCache=new Map()
function airfieldSite(seed,bi,bj){
 if(siting||blind||probing())return true
 const k=seed+':'+bi+','+bj
 let v=siteCache.get(k)
 if(v!==undefined)return v
 siting++
 try{
  v=true
  for(let a=0;a<3&&v;a++)for(let b=0;b<3;b++)if(zone(seed,bi*3+b,bj*3+a)!=='Airport'){v=false;break}
 }finally{siting--}
 if(siteCache.size>40000)siteCache.clear()
 siteCache.set(k,v)
 return v
}
// AND THERE IS NO SECOND TEST ON HOW STEEP THE SITE IS, WHICH IS THE PART THAT WAS MEASURED AND NOT
// GUESSED. The obvious companion to the rule above is the one the earthwork's own ceiling invites -
// refuse a site whose 3 x 3 block has more relief than `FIELD.cap`, the most earth a field will move
// (27% of whole sites are over it, measured on 85 fields over three seeds). Costed both ways, over
// every road sample in and around the airfields of tools/roadgrade's boxes, with the refused ground
// handed back to the Dry lake it came from:
//
//                                                 Airport   Dry lake   NEIGHBOURHOOD, any zone
//     as it shipped                                   640         35       785
//     whole site required                             214         86       402
//     whole site AND relief <= FIELD.cap               57        211       363   (composition RED)
//
// The relief test takes 157 more cliffs off the airfields and puts 125 back on the dry lakes that
// replace them, because an over-cap site is steep whatever is built on it and a dry lake's streets
// cross the same ground. It buys 39 samples in 785 for a fifth of the world's airfields, and it takes
// tools/composition.mjs red (49.0% cities against 37.7% countryside, where the rule is a 12-point
// margin). A district refused is not a fault removed - it is a fault handed to whoever gets the
// ground. **Measure the neighbourhood, not the district.**
//
// WHAT THE HASH COST, AND WHY IT IS GONE. Three dry-lake areas in four used to become an airfield
// (`mod(hash(seed^0xa1a7,...)>>>9,4)!==0`). Refusing the 38% that cannot hold a field and keeping that
// three-in-four would move 1.2% of the world from cities to countryside - 2.4 points off a margin with
// 2.2 to give - so tools/composition.mjs fails. The share that keeps it green is all of them: every
// dry-lake area that can hold a field is one, which is 62% of the dry lakes against 75% before, and
// the margin lands at 12.8 against its 12. The arithmetic leaves no room for a coin toss on top, and
// saying so is better than a number chosen to look like a choice. What is left over - the dry lakes
// that are NOT airfields - is now the ones with the bay through them and the ones out in the desert,
// which is a playa down by the water and a playa in the sand: both of them lakebeds, which is what a
// dry lake is.
const pickAreaCache=new Map(),countryCache=new Map()
// Is this COUNTRY_CELL-blocks-square cell of the map countryside, and which? The same eight-entry
// picker, asked about the middle block of the cell - so it says country exactly as often as it said
// it block by block, and the cell's answer is the whole cell's.
function countryCell(seed,ci,cj){
 const k=seed+':'+ci+','+cj;let v=countryCache.get(k)
 if(v!==undefined)return v
 // WHICH BLOCK OF THE CELL IS ASKED IS ITSELF DRAWN, and that is not decoration - it is the whole
 // difference between this being share-neutral and not. The bay runs down every ninth chunk column,
 // which is every third BLOCK, so the three residues of a block index are three systematically
 // different kinds of ground: one holds the water, and of the other two the middle one is four chunks
 // from the nearest inlet where the others are one and two. Asking the cell's MIDDLE block - the
 // obvious thing, and what this did first - therefore asks the driest, highest block of every cell in
 // the world, where Pine forest (HOME: 8 m of hill) wins far more often than it does on average.
 // Measured: country came out at 27.7% of the blocks that reach this picker against 24.7% before,
 // three points of city turned into countryside by a choice of sample point, which took
 // tools/composition.mjs red at 47.9% cities. Drawing the block covers all three residues evenly and
 // the share comes back to where it was.
 const n=hash(seed^0xc0117,ci,cj)>>>9
 const bi=ci*COUNTRY_CELL+n%COUNTRY_CELL, bj=cj*COUNTRY_CELL+((n/COUNTRY_CELL)|0)%COUNTRY_CELL
 const a=suit(areas,seed,bi*3+1,bj*3+1,hash(seed,bi,bj)>>>12)
 v=COUNTRY.includes(a)?a:null
 // ...and NEVER remembered while the pickers are answering blind (`blind` above, region.js
 // `probing`): a blind answer cached is the wrong country for that cell for the rest of the session,
 // which is the fault pickArea's own comment records.
 if(blind||probing())return v
 if(countryCache.size>40000)countryCache.clear();countryCache.set(k,v)
 return v
}
function pickArea(seed,bi,bj){
 const k=seed+':'+bi+','+bj;let v=pickAreaCache.get(k)
 if(v!==undefined)return v
 // (region.js probing(): we are inside the question "is this chunk water", which no district answer
 //  can be. Hand back the blind pick and DO NOT remember it, or the wrong district is cached for good)
 if(probing())return areas[mod(hash(seed,bi,bj)>>>12,8)]
 const c=countryCell(seed,Math.floor(bi/COUNTRY_CELL),Math.floor(bj/COUNTRY_CELL))
 // A country cell is country all the way across. The dry lake is one zone and stays one - half of
 // every one of them is an airfield, which is the city's share and not the countryside's. The woods
 // choose between themselves off the ground, block by block, so a 432 m stretch of country is pine on
 // its shoulders and orchard on its floor rather than 81 chunks of the same tree.
 v=c==='Pine forest'?suit(WOODED,seed,bi*3+1,bj*3+1,hash(seed,bi,bj)>>>12)
  :c?c:suit(URBAN_AREAS,seed,bi*3+1,bj*3+1,hash(seed,bi,bj)>>>12)
 if(pickAreaCache.size>40000)pickAreaCache.clear();pickAreaCache.set(k,v)
 return v
}

// WHERE THE WATER IS, for anything that has to keep away from it or come down to it. One test, used
// by region.js's macro landform (via useWater) so the hills it raises are brought down to the water
// on the landform's own schedule rather than being multiplied to nothing over 144 m by terrain.js's
// shore mask - which is a wall, measured: p90 of city road grade went 10.9% -> 24.0% without it.
// tools/basins.mjs checks this list against the water the game really draws, so it cannot drift.
const WET=new Set(['The Sound','Bluewater Bay','Lake','Open ocean','Grand canal','Canal town',
 'Lava river','Chocolate river','River','Frozen river','Frozen lake','Oasis','Alder Lake','Whale Sound',
 // the bamboo forest's channel: a real river between stone quays, so the hills either side of it are
 // brought down to the water the same way every other watercourse's are
 'Stone bridge river',
 // Breakwater is the coast town south of the start: terrain.js leaves it out of WATERY because it
 // shapes that town itself, but there really is harbour water in the middle of those chunks and a
 // landform that does not know it raises a hill out of the sea. tools/basins.mjs found it.
 'Breakwater'])
// ...and a zone that declares its water as a SHAPE is asked WHICH OF ITS CHUNKS HOLD ANY. Saying "all
// of them" is the same quantisation fault the inset was added to fix, one scale up: the coast town is
// 17 x 12 chunks of harbour, quay, beach, town and headland, and calling the whole of it water put
// city/region.js's cone at zero - a dead level foreshore - across every street for a block inland of
// it, however far from the water those streets really were. A TABLE AND NOT AN `if`: this was
// `if(z==='Breakwater')` in the line below, which is a rule for one place, and the four corridors
// below needed the same thing at once.
// (The oasis is NOT here, and that is the deferral recorded at SHORE above, with its measurement: its
//  `has` is the right answer to the same question, and handing it to the landform raises the land round
//  every oasis 3.8 m, takes tools/roadgrade.mjs's over-ceiling share 0.1308% -> 0.2258% and stands one
//  of tools/abutment.mjs's deck ends 0.79 m proud. The shore mask is where that fault really lives.)
// (a Map and not an object literal: `PART[z]` on a plain object answers for every name on
//  Object.prototype, so a district called "constructor" would be handed a function and called.)
const PART=new Map([['Breakwater',bwWet]])
// ...AND THE WATER NO NAME CAN ANSWER FOR. The four hand-authored regions - the pass, the north coast
// corridor, the valley and the divide - draw their water as a shape that runs straight across district
// boundaries: the river down Copper Gorge is 14 m wide and crosses seven districts' worth of chunks, so
// a district there is neither water nor dry land, it is a gorge with a river in the bottom of it. Put a
// name like that in WET and the landform is told the whole 48 m chunk is water; leave it out and the
// macro term stands tens of metres proud of the water all across those districts - measured against the
// build before this one, the ground over the pass came down by 2.34 m on average and 16.0 m at its
// worst, and over the divide by 33.5 m (AUDIT.md, "The water the names could not describe"). NOT at the
// water's own edge in the pass, which pass.js already carves to nothing itself; the cliff is up on the
// hillsides, which is a different place from where this fault was first described.
//
// So the REGION answers, not the district: each is asked by the SAME `in` test groundSurface() below
// dispatches on, and answers out of the same expression it paints its water from (city/pass.js
// `passWater` carries the note). Nothing here names a zone, a seed or a coordinate, and a district added
// inside one of these corridors is covered the day it is added. (city/hills.js draws no water, so the
// heights are not in this list - if they ever grow a tarn, they join it by exporting a water predicate
// of their own and adding one entry here.)
const SHAPED=[[inPass,passWater],[northCoast.north,northCoast.coastWater],[valley,valleyWater]]
// DOES THIS CHUNK HOLD ANY WATER AT ALL - the same question city/region.js `wetBlock` asks one scale
// up, and answered the same way on purpose: "one chunk of water makes its block count as water ...
// erring that way is free; erring the other way is a cliff". Walked 4 m apart, the step
// city/breakwater.js bwWet walks its own chunks at, and cached the same way for the same reason - the
// ground is sampled a few hundred thousand times while the world streams and region.js's own cache
// sits in front of this one.
const shapedChunks=new Map()
function shapedWet(seed,i,j){
 let at=null
 for(const [inside,water] of SHAPED)if(inside(i,j)){at=water;break}
 if(!at)return false
 const k=seed+':'+i+','+j;let v=shapedChunks.get(k)
 if(v===undefined){
  v=false
  for(let a=0;a<=12&&!v;a++)for(let b=0;b<=12;b++)if(at(seed,i*B+b*4,j*B+a*4)){v=true;break}
  if(shapedChunks.size>8000)shapedChunks.clear()
  shapedChunks.set(k,v)
 }
 return v
}
// IT ONLY EVER ADDS, and that is measured rather than tidy. Over the 1,692 chunks of the three
// corridors that hold any water on seed 413, the shape finds water in 184 that no name covers - 14
// districts, not the 4 a 48 x 48 window showed - and it finds LESS than the name does in exactly one
// place: 52 of Whale Sound's 144 chunks are headland and open hillside with no water in them. Letting
// the shape overrule the name there would take water away from the landform, which is the one
// direction that costs: it is what the oasis note above measured at 3.8 m of extra height and a red
// tools/abutment.mjs. A name says a district is water; a shape can only say that a chunk ALSO is.
export const wet=(seed,i,j)=>{
 const z=zone(seed,i,j)
 const part=PART.get(z)
 if(WET.has(z)&&(!part||part(seed,i,j)))return true
 return shapedWet(seed,i,j)
}
useWater(wet)
useEdge(waterNear)

// WHAT BELONGS ON WHAT SHAPE OF GROUND (GEOGRAPHY.md section 11, the macro scale). Each district has
// a home on the land: how high it likes to stand between the valley floors (t=0) and the ridge tops
// (t=1), and how much of a hillside it likes (s=0 level, s=1 a street you change down for).
//
//   Downtown        the valley floor, and gentle - a downtown grade is 0.5-4%
//   Freight yards   broad, flatter ground, low: the one district GEOGRAPHY.md lets off being varied
//   Dry lake        flatter still, at any height - it is a lake bed, and half of them are an airport
//   Old town        the lower slopes, where a town starts by the water and grows uphill
//   Sunset Strip    commercial, along a gradual slope
//   The Heights     houses climbing the hillside - the steepest thing a street network can take
//   Pine forest     the high ground: the park that overlooks the city
//   Orchards        mid slopes, gentle - fruit grows on a hillside, not on a cliff
//
// SCORED, NOT SWITCHED, and that is deliberate twice over. A hard rule would make a district vanish
// wherever the land did not suit it, and the rule of this repository is that nothing is ever lost -
// tools/composition.mjs fails if a zone stops appearing. And a hard rule would also put a visible
// straight edge in the map wherever a threshold was crossed. A score leaves every district possible
// everywhere, just much more likely where it belongs, so neighbourhoods settle into the landscape in
// patches that follow the contours.
//              potential  +-     s    +-        mean macro hill it ends up on, and the share it gets
const HOME={
 'Downtown':      [-9,6.26,.00,.56],   // 0.0 m  24.6% - the waterfront and the valley floor
 'Freight yards': [-7,6.60,.00,.40],   // 0.0 m  12.4% - broad flat ground by the water: docks and yards
 'Dry lake':      [-4,5.03,.00,.13],   // 0.0 m  12.6% - flattest of all; half of them are an airport
 'Old town':      [-4,5.40,.25,.54],   // 0.3 m  12.6% - the first streets back from the quay
 'Sunset Strip':  [-1,2.87,.40,.32],   // 0.5 m  12.6% - commercial, along a gradual slope
 'Orchards':      [ 0,5.00,.30,.45],   //              - (only in the starting region's layouts)
 'The Heights':   [ 6,4.51,.80,.41],   // 1.7 m  12.6% - houses climbing the hillside
 'Pine forest':   [ 8,7.21,.40,.81],   // 1.8 m  12.6% - the park that overlooks the city
}
// `potential` is `land().t`: metres of macro hill, going NEGATIVE out over the level foreshore so the
// flats can still be sorted (region.js `slant`). `s` is how much of a hillside the ground is.
//
// THE TOLERANCES WERE FITTED, NOT CHOSEN, and they were fitted on the population
// tools/composition.mjs judges - all 521 x 521 chunks of it, three seeds, 17,630 blocks that reach
// this picker - so that every district keeps the share of the world a blind hash gave it: Downtown
// 24.6% against 25%, the other six 12.4-12.6% against 12.5%.
//
// THAT COST A RED CHECK AND IT IS WORTH WRITING DOWN. The first fit was done on a window round the
// start instead, where the land is drier and stands higher; carried out to the whole map it put
// Downtown and Sunset Strip at about 19% of the WORLD each and the other districts at 5%, and
// composition.mjs fails any zone over 22%. Rearranging a city by the shape of its ground must not
// quietly rewrite what the city is MADE of - two fifths of the world being one district would undo
// the variety this whole update exists to serve, however good the elevation underneath it was. A
// sample taken near the start is not the world.
//
// The mean hill heights above look small, and they are honest: four city blocks in five sit on the
// level foreshore at 0 m, because the bay runs down every ninth column (see GEOGRAPHY.md for the
// measurement and the ceiling it imposes). What this table does is make sure that where there IS
// high ground, the hillside districts get it - The Heights and Pine forest average 1.7-1.8 m against
// 0.0 for the three waterfront districts over the whole map, and 6.2 m against 0.0 in the starting
// city, where the land is wide enough to stand up.
//
// Scored, never switched: a hard rule would make a district vanish where the land did not suit it,
// and would draw a straight edge across the map at every threshold. The score leaves every district
// possible anywhere, just far more likely where it belongs. The exponent is the sharpness; 4.5 is
// where separation stops improving for more selectivity.
const SUIT_SHARPNESS=4.5
// The tolerances were not chosen by eye: they were FITTED, so that over six seeds and 29,000 blocks
// each district gets the same share of the city it had when a hash picked it blind (Downtown 24.8%
// against 25% before, the other six 12.4-12.8% against 12.5%). Rearranging the city must not quietly
// rewrite what it is made of - tools/composition.mjs is the check that would catch it, and the fit is
// what stops it ever having to. The exponent below is the sharpness: 4.5 is where the separation
// between the lowest district and the highest stops improving (20.8 m; 2.2 gave 17.2, 9 gives 22.8).
// how well this district suits this ground, always > 0 (see above: nothing is ever impossible)
function fit(name,t,s){
 const h=HOME[name];if(!h)return 1
 const dt=(t-h[0])/h[1],ds=(s-h[2])/h[3]
 return 1/(1+dt*dt+ds*ds)
}
// WHAT THE LAND NEARBY IS LIKE, AND WHY THE SCORES ABOVE ARE NOT READ RAW
//
// `fit` answers "how well does this district suit this ground" on a WORLD-WIDE absolute scale, and
// the share a district ends up with is decided by the WIDTH of its tolerances against the SPREAD of
// the ground it is scored over. So the table above is a fit to ONE population and ONE option list,
// and measuring it found that it is exactly that. Two faults out of the same arithmetic:
//
//  1. A FIT FOR ONE LIST IS NOT A FIT FOR ANOTHER. `areas` has eight entries and the tolerances were
//     fitted on it; over the world's own population it comes out at 10.1-15.0% a district against
//     the 12.5% a blind pick gave (Downtown 25%, because it is in the list twice). But THE STARTING
//     CITY DOES NOT USE THAT LIST. region.js `layouts` hands these same scores five districts, and
//     over the same world population that list comes out Sunset Strip 4.5% / Old town 50.7%
//     (layout 0) and Sunset Strip 4.8% / Downtown 33.2% (layout 1), against 20% each. Nothing about
//     the land causes that: the narrowest tolerances in the table lose whenever the field changes.
//  2. A FIT OVER THE WORLD IS NOT A FIT FOR THE START. Scored over the land round the origin rather
//     than the world's, layout 0 on seed 413 gave Sunset Strip 0.8%, and layout 1 on seed 77 gave
//     The Heights 59.6%. The start stands higher and steeper than the map's average - the hill's own
//     gradient at p85 is 0.083 there against 0.050 world-wide - and the tightest tolerances fall off
//     fastest. So the start lost half its shops (Sunset Strip carries 57% of the city's shops and
//     the districts that replaced it are in the `rural` list, which has none) and most of its
//     airfields (`Dry lake` has the tightest slope tolerance of the eight, and three quarters of its
//     blocks become an airfield).
//
// So the scores are BALANCED AGAINST THE LAND NEARBY before they are used. For whatever list it is
// handed, the picker works out the multipliers that make that list come out, over the 81 blocks
// round this one, in THE SHARES A BLIND PICK WOULD HAVE GIVEN IT - one share per entry, so a
// district named twice gets twice as much - and then lets the land decide WHICH of those blocks each
// district gets. It is one loop over the one table; no district is named anywhere in it.
//
// Three things follow, and they are the point:
//
//  - EVERY district turns up everywhere in its own proportion, however the ground falls. A hilly
//    region's flattest blocks become its airfield and its strip; a flat region's steepest blocks
//    become its Heights. That is "nothing is ever lost" made arithmetic instead of hoped for, and it
//    holds for an option list the table was never fitted on.
//  - THE ARRANGEMENT IS STILL THE LAND'S. Inside the window the ordering by `t` and by slope is
//    untouched, so Downtown still takes the valley floor and The Heights still takes the hillside.
//    Measured, tools/basins.mjs: the spread between the districts' elevations went 12.8 -> 13.6 m
//    and the order is unchanged, because each district now concentrates on the ground it likes
//    instead of several piling onto the same band.
//  - IT CANNOT REWRITE WHAT THE WORLD IS MADE OF, which is the thing the fit was there to protect.
//    tools/composition.mjs's biggest single zone went 15.2% -> 13.9% against its 22% ceiling, TOWARDS
//    the 12.5% a blind pick gives rather than away from it.
//
// THE WINDOW IS 81 BLOCK CENTRES ON THE BLOCK PITCH - +-576 m - AND EVERY NUMBER IN IT IS MEASURED.
// `step` is 3 chunks because that is the lattice the generic picker decides a district on, so for
// that path the sample IS the population the list governs - and it keeps the bay out of it for
// free, because a block centre is 3k+1 chunks and the bay runs down every ninth column, which a
// 3k+1 column never is. (An earlier 5-chunk step did sample it, and a ninth of the window being
// water that no picker is ever asked about inflated the narrow districts: Sunset Strip came out at
// 31% of the city. The starting region picks per CHUNK and so samples its own chunk lattice; there
// is one bay column in it and region.js answers for that one itself.)
// `reach` was chosen by measuring the fixed window that found the fault - 13 seeds x +-10 chunks,
// 5,733 chunks - and the errand contacts at the 33 starts tools/bigscore.mjs reads:
//
//      +-432 m   2,055 shop items   182 contacts        before the overhaul   2,347   195
//      +-576 m   2,066              228                scores read raw       1,125   241
//      +-864 m   1,944              230
//
// `rounds` is where the balance stops moving: 24 rounds still leaves a point of error, 60 and 200
// give the same world to the chunk.
const NEAR={step:3,reach:4,rounds:60,least:24}
// the land at a block centre, kept because every window within +-576 m of it asks for the same one
const landCache=new Map()
function landAt(seed,i,j){
 const k=seed+':'+i+','+j;let v=landCache.get(k)
 if(v===undefined){v=land(seed,i*B+24,j*B+24);if(landCache.size>300000)landCache.clear();landCache.set(k,v)}
 return v
}
// The multipliers that make `options` come out, over the land round this block, in the shares a
// blind pick would have given them. Worked out by repeated proportional fitting: ask what share each
// entry gets as things stand, scale it by how far short of its own share it is, and go round again.
// It converges because `fit` is 1/(1+...) and so never zero - "nothing is ever impossible" above is
// what makes this arithmetic possible as well as what makes the world varied.
const balanceCache=new Map()
// ...and the window only counts the land THIS LIST IS ASKED ABOUT. The starting region and the rest
// of the world are two populations with two different option lists (region.js `district` answers for
// one and `pickArea` for the other), and a window that straddles the boundary spends a district's
// share on blocks its own list never decides: with the boundary ignored, Downtown came out at 4.2%
// of a starting city whose blind share is 15.8%, because the lower ground just outside suits it
// better and the balance gave it that instead. The test is region.js's own - it is the function that
// draws the boundary - and `inside` is read once for this block and compared, so no coordinate is
// copied into this file. A window with too little of its own kind in it falls back to all of it.
let blind=false
const sameSide=(seed,i,j,inside)=>(district(seed,i,j)!==null)===inside
function balance(seed,i,j,options,key){
 const k=seed+':'+i+','+j+':'+key;let v=balanceCache.get(k)
 if(v!==undefined)return v
 const pts=[],all=[]
 blind=true
 try{
  const inside=district(seed,i,j)!==null
  for(let a=-NEAR.reach;a<=NEAR.reach;a++)for(let b=-NEAR.reach;b<=NEAR.reach;b++){
   const u=i+a*NEAR.step,w=j+b*NEAR.step
   all.push([u,w]);if(sameSide(seed,u,w,inside))pts.push([u,w])
  }
 }finally{blind=false}
 const use=pts.length>=NEAR.least?pts:all
 const N=options.length,rows=use.map(([u,w])=>{
  const {t,s}=landAt(seed,u,w)
  return options.map(o=>fit(o,t,s)**SUIT_SHARPNESS)
 })
 const lam=new Array(N).fill(1),want=rows.length/N
 for(let it=0;it<NEAR.rounds;it++){
  const got=new Array(N).fill(0)
  for(const r of rows){let tot=0;for(let o=0;o<N;o++)tot+=r[o]*lam[o]
   if(tot>0)for(let o=0;o<N;o++)got[o]+=r[o]*lam[o]/tot}
  for(let o=0;o<N;o++)lam[o]*=want/Math.max(got[o],1e-300)
 }
 if(balanceCache.size>100000)balanceCache.clear();balanceCache.set(k,lam)
 return lam
}
// Pick one of `options` for the block at (i, j), weighted by how well each suits the land there.
// `h` is the same hash the unweighted pick used, so a different seed still gives a different city -
// tools/freshstart.mjs exists because the world used to look the same on every run.
function suit(options,seed,i,j,h){
 // (while the window above is deciding which land is its own, every picker answers blind: asking
 //  region.js where the starting region ends asks the picker, and the picker is what is asking)
 if(blind)return options[h%options.length]
 const {t,s}=landAt(seed,i,j),lam=balance(seed,i,j,options,options.join('|'))
 let total=0;const w=options.map((o,k)=>{const f=fit(o,t,s)**SUIT_SHARPNESS*lam[k];total+=f;return f})
 let r=((h>>>0)%1048576)/1048576*total
 for(let k=0;k<options.length;k++){r-=w[k];if(r<=0)return options[k]}
 return options[options.length-1]
}
useSuit(suit)

// HOW BIG A BLOCK EACH DISTRICT MAKES - the street GRAIN, and the plan's Stage D ("each district
// needs a distinct ROAD signature, not just distinct buildings ... block size, junction spacing").
//
// One number per district, 0 to 1: how coarse its street grain is - how much of it is built as
// blocks JOINED to the next one along, with the cross street between them never cut. Towards 0 is a
// junction on every side of every block, 48 m of frontage and a turning every two seconds; towards 1
// is whole blocks run together into something you can see to the end of. It is the same idea as HOME
// above - a property of the district, declared in one place and read by whatever needs it - except
// that HOME says what ground a district likes to sit on and this says what street pattern it is
// built to. `city/network.js` is the only reader: it works its own three levers out of this number,
// so nothing downstream carries a district name.
//
//   Old town        small irregular blocks: the oldest streets, laid out before anybody planned them
//   Downtown        a tight dense grid - the most junctions per kilometre in the city
//   Sunset Strip    commercial frontage, a little longer between the lights
//   The Heights     suburban, long lazy blocks that follow the contour
//   Freight yards   huge: a yard is one block, and a block is most of a quarter kilometre
//   Pine forest / Orchards / Dry lake - what little street there is out there runs a long way
//
// WHAT THESE NUMBERS COME OUT AS, measured over six seeds and 6,400 city blocks - and asserted, so
// they cannot quietly drift: tools/districts.mjs is what holds them. The share of a district's
// blocks that are joined follows the grain along one line, rate = 14 + 59 x grain -
//
//   Old town  16%, 61 m mean block | Downtown 30%, 82 m | Sunset Strip 34%, 81 m |
//   The Heights 50%, 124 m | Freight yards 54%, 115 m
//
// The grain is NOT equal to that share, and saying it was would be a lie the next agent would have
// to discover: a district's blocks also have to fit between the water, the highway rows and the
// landmarks, so the same grain buys a different number of joined blocks in each district (the
// freight yards are cut up by the bay; The Heights has the most unbroken ground in the city). The
// grain is the intent, the line is what the ground does with it, and the check asserts both the
// line and - what a player actually reads - that the districts come out in this order.
//
// A DISTRICT WITH NO GRAIN OF ITS OWN gets 0.35, which comes out at about the 34% the whole city
// merged at before any of this existed - so adding a district never silently changes its streets,
// and the rule stays general: the planner reads this table, it does not know any district's name.
const GRAIN={
 'Old town':      .12,
 'Downtown':      .22,
 'Sunset Strip':  .38,
 'Pine forest':   .44,
 'The Heights':   .47,
 'Orchards':      .50,
 'Dry lake':      .60,
 'Freight yards': .76,
}
export const GRAIN_DEFAULT=.35
// The declared grain of a district, by name. Written as a function declaration on purpose: world.js
// and network.js import from each other, so a `const` here would be in the temporal dead zone for
// whichever of the two is evaluated second (AGENTS.md: define before the call site).
export function grain(name){
 const g=GRAIN[name]
 return g===undefined?GRAIN_DEFAULT:g
}
// Biomes (PLAN-WORLD.md): the world is cut into regions 24 x 24 chunks (~1.15 km), each one kind of place. Where you
// start is always the city; the regions round it take turns with the other biomes, so they're close; further out, the
// seed picks. (A biome not built yet is city for now: READY lists the ones that are.)
export const REG=24
const RING=[];for(let a=-2;a<=1;a++)for(let b=-2;b<=1;b++)if(!(a>=-1&&a<=0&&b>=-1&&b<=0))RING.push(a+','+b)
// THE LENGTH OF THIS ARRAY IS LOAD-BEARING. A region's biome is BIOMES[hash % BIOMES.length], so
// changing the length re-deals every region in the world - not a few of them, all of them. The
// bamboo forest was appended, 23 entries became 24, and seed 413 became a different city: the Grand
// canal, the Chocolate river and the Western town moved clean out of the windows a dozen checks
// sample, and each failed with 'not found at all' while the zone was perfectly healthy elsewhere.
//
// So bamboo takes one of the sixteen city fillers rather than a twenty-fourth slot. The length is
// 23 either way, every other region keeps the biome it had, and the only regions that change are
// the ones that were city at that index. THE NEXT BIOME GOES IN THE SAME WAY: take a filler, do not
// append, or you re-deal the world and spend a day finding out why.
const RING_BIOMES=['desert','snow','windmill','volcano','candy','military','medieval']
const BIOMES=[...Array(14).fill('city'),'desert','snow','windmill','volcano','candy','military','medieval','bamboo','bamboo'],READY=['city','desert','snow','windmill','volcano','candy','military','medieval','bamboo']
export function biome(seed,ri,rj){
 if(ri>=-1&&ri<=0&&rj>=-1&&rj<=0)return 'city'
 // THE RING KEEPS THE SEVEN IT HAD. These twelve regions ring the start, and each is dealt the next
 // biome in order - so the length of this list sets the cycle, and adding a biome to READY re-deals
 // every one of them. That is half the near world, and it is the half every screenshot, every
 // 'N chunks of zone X' figure and a dozen check windows in this repository were taken in.
 //
 // A new biome therefore does NOT join the ring. It appears in the wider world (BIOMES above, by
 // taking a city filler so the length never moves) and the twelve regions you start among stay the
 // ones they have always been. If you ever want a new biome close to the start, swap it for one of
 // these by name and accept that you are re-dealing the ring deliberately.
 const others=RING_BIOMES
 // (the 12 regions round the start, in order, each the next biome: every one of them is close by)
 const k=RING.indexOf(ri+','+rj);if(k>=0)return [...others,'city'][mod(k+(seed&7),others.length+1)]
 const b=BIOMES[mod(hash(seed^0xb10e,ri,rj)>>>13,BIOMES.length)]
 return READY.includes(b)?b:'city'
}
export const biomeAt=(seed,i,j)=>biome(seed,Math.floor(i/REG),Math.floor(j/REG))
// The desert: by 3 x 3 areas, dune sea, a pyramid field (the great pyramid in the middle chunk, smaller ones, obelisks
// and ruins round it), a western town, an oasis (a pond in the middle chunk), canyons of red mesas, a dry lake with its
// airstrip; where the city has the bay's channel, a dry wash. Off the roads it's all sand.
const DESERT=['Dune sea','Dune sea','Pyramids','Western town','Oasis','Canyon','Dry lake']
export const DESERTS=[...DESERT,'Dry wash']
function desertZone(seed,i,j){
 if(mod(i,9)===0)return 'Dry wash'
 return DESERT[mod(hash(seed^0xde5e,Math.floor(i/3),Math.floor(j/3))>>>12,DESERT.length)]
}
// Snow: a snow village (log cabins, snowmen, woodpiles), snowy pine forest, a frozen lake (ice you can drive on - it's
// slippery - with ice-fishing huts), a ski hill (lift towers, ski-jump ramps); the bay's channel is a frozen river.
// Off the roads it's snow (slower) or ice (slides).
const SNOW=['Snow village','Snow village','Snowy pines','Snowy pines','Frozen lake','Ski hill']
export const SNOWS=[...SNOW,'Frozen river','Mountain']
// (the hilly biomes' rivers run every 18 chunks, not 9: room for valleys between them - terrain.js)
function snowZone(seed,i,j){
 if(mod(i,18)===0)return 'Frozen river'
 const ai=Math.floor(i/3),aj=Math.floor(j/3),z=SNOW[mod(hash(seed^0x5a0e,ai,aj)>>>12,SNOW.length)]
 // (half the pine forests are a mountain - mountain.js; never beside the frozen river's column)
 if(z==='Snowy pines'&&mod(hash(seed^0x3a07,ai,aj)>>>9,2)===0&&mod(ai*3,18)!==0)return 'Mountain'
 return z
}
// Windmill country: tulip fields in colored stripes, windmills (their sails turn), canal towns (narrow brick houses
// with stepped gables both sides of a canal, footbridges over it), polder farms (farmhouses, haystacks, cows); the
// bay's channel is a grand canal with brick quays.
const WIND=['Tulip fields','Tulip fields','Windmills','Canal town','Canal town','Polder farm']
export const WINDS=[...WIND,'Grand canal']
function windZone(seed,i,j){
 if(mod(i,9)===0)return 'Grand canal'
 return WIND[mod(hash(seed^0x3d11,Math.floor(i/3),Math.floor(j/3))>>>12,WIND.length)]
}
// Volcano land: a volcano (a big smoking cone with a glowing crater, in the middle chunk of its area, ash and rocks
// round it), lava fields (black basalt with glowing cracks, lava pools), ash plains (dead trees, steam vents), an
// obsidian field (black glass spikes); the bay's channel is a river of lava. Lava burns: cars catch fire, people die.
const VOLC=['Volcano','Lava fields','Lava fields','Ash plains','Ash plains','Obsidian field']
export const VOLCS=[...VOLC,'Lava river']
function volcZone(seed,i,j){
 if(mod(i,18)===0)return 'Lava river'
 return VOLC[mod(hash(seed^0x7a1a,Math.floor(i/3),Math.floor(j/3))>>>12,VOLC.length)]
}
// Candy land: gingerbread towns (icing-trimmed houses, gumdrops), lollipop forests (lollipops, candy canes,
// cotton-candy trees), cupcake hills (giant frosted cupcakes), an ice cream park; the bay's channel is a chocolate
// river (it's water to swim and sail in - just brown).
const CANDY=['Gingerbread town','Gingerbread town','Lollipop forest','Lollipop forest','Cupcake hills','Ice cream park']
export const CANDIES=[...CANDY,'Chocolate river']
function candyZone(seed,i,j){
 if(mod(i,18)===0)return 'Chocolate river'
 return CANDY[mod(hash(seed^0xca4d,Math.floor(i/3),Math.floor(j/3))>>>12,CANDY.length)]
}
// The military: army bases (barracks, hangars, watchtowers, chain-link fences, parked tanks), solar farms (rows of
// panels you can smash), training grounds (sandbag walls, target boards); the bay's channel is a rail line with a
// passing freight train.
const MIL=['Army base','Army base','Solar farm','Training ground','Training ground','Army base']
export const MILS=[...MIL,'Rail line']
function milZone(seed,i,j){
 if(mod(i,9)===0)return 'Rail line'
 return MIL[mod(hash(seed^0x4a7f,Math.floor(i/3),Math.floor(j/3))>>>12,MIL.length)]
}
// Medieval: a castle (a keep with battlements and corner turrets in the middle chunk, curtain walls and turrets round
// it), villages (half-timbered houses, market stalls, a well, banners), farm fields, oak woods; the bay's channel is a
// moat-like river.
const MED=['Castle','Village','Village','Fields','Oak wood','Fields']
export const MEDS=[...MED,'River']
function medZone(seed,i,j){
 if(mod(i,18)===0)return 'River'
 return MED[mod(hash(seed^0x3ed1,Math.floor(i/3),Math.floor(j/3))>>>12,MED.length)]
}
// THE BAMBOO FOREST. Robert asked for it by name: "if one needs a biome then add it. For example if
// the animal is a panda then have it add a bamboo forrest biome." So this is where the giant panda
// and the red panda live (city/fauna-bamboo.js), and it is monsoon hill country - cane, terraced
// water, limestone and a river.
//
// FOUR PLACES AND A CHANNEL, AND EACH ONE IS A DIFFERENT PLACE RATHER THAN THE SAME PLACE TWICE.
// That is the test every zone list here has to pass, and the reason it is written out: a family of
// six whose zones differ only in which prop is scattered on them is one zone with six names on the
// HUD, and the minimap then lies about how varied the world is.
//
//   Bamboo grove     WILD CANE, and the only zone of the five that is a wood. Dense stands either
//                    side of the road with gaps you cannot see through, so the road is a corridor -
//                    the one place in this biome where you cannot see where you are going. Darkest
//                    ground in the family, because a closed canopy is what makes it.
//   Misty terraces   WORKED WATER CUT INTO A SLOPE. Flooded paddy steps, each one level and the
//                    next one a riser above it - the opposite of the grove in every way that reads:
//                    open to the horizon, pale with standing water, and the only soft ground here
//                    with sky reflected in it. Two entries in the list because the terraces and the
//                    grove are what the biome IS, and the other two are what you find in it.
//   Tea village      WHERE PEOPLE LIVE. Tea houses with deep eaves round a rammed-earth yard, stone
//                    lanterns along the road, clipped tea rows behind them. A settlement, so it is
//                    the zone with buildings, a courtyard and furniture rather than plants - and
//                    tools/composition.mjs counts it as urban, which is honest.
//   Karst pillars    BARE ROCK ABOVE THE CANE. Limestone towers standing straight out of the valley
//                    floor with pines on their shoulders - the thing you steer AROUND rather than
//                    drive through, and the only zone of the five with relief you can see from the
//                    next one. Pale scree instead of green.
//   Stone bridge     THE BAY'S CHANNEL, which every family in this world reserves a column for. A
//     river         river between stone quays with the road arching over it; moored skiffs, cane on
//                    the banks. Every 18 chunks and not every 9, like the other hilly families
//                    (snow, volcano, candy, medieval): the terraces and the pillars need valleys
//                    between the channels to stand in, and a 9-column river leaves them none.
const BAMBOO=['Bamboo grove','Bamboo grove','Misty terraces','Misty terraces','Tea village','Karst pillars']
export const BAMBOOS=[...BAMBOO,'Stone bridge river']
function bambooZone(seed,i,j){
 if(mod(i,18)===0)return 'Stone bridge river'
 return BAMBOO[mod(hash(seed^0xba46,Math.floor(i/3),Math.floor(j/3))>>>12,BAMBOO.length)]
}
// City landmarks (PLAN-WORLD.md): about one city block in nine is a police station, a fire station, a hospital (heal
// kits out front), a school, a gas station (smash a pump and it blows), a construction site (a tower crane,
// scaffolding, dirt jumps) or a parking garage; downtown, a block in three is a skyscraper. Out in the hills and the
// pine forest, now and then, a haunted house. (Never right by the start.)
const LANDMARKS=['policehq','firehall','hospital','school','gas','construction','parkade']
// Reserve a small selection of accessible city lots in each world. Consult
// the underlying zone only, before roads decide which blocks can be cut.
const directories=new Map()
export function cityDirectory(seed){
 if(directories.has(seed))return directories.get(seed)
 const lots=[]
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
  const d=Math.hypot(i+.5,j+.5)
  if(d<2.6||i===4||j===-5||skyBlock(seed,i,j)||bypass(seed,i,j)||west(i,j)||preserve(seed,i,j))continue
  const z=zone(seed,i,j)
  if(!['Old town','Downtown','Sunset Strip','Freight yards'].includes(z))continue
  lots.push({i,j,z,rank:d+mix(seed,i,j)%300/100})
 }
 lots.sort((a,b)=>a.rank-b.rank)
 const sites=[]
 for(const [kind,name,dx,dy] of [['parkade','Skyline Garage',36,5],['gas','Corner Mart',20,12],['alley','Lantern Alley',24,6],['construction','Foundry Works',29,7],['skyscraper','Meridian Tower',16,6]]){
  if(!lots.length)break
  let n=0
  if(kind==='parkade'){
   const flat=lots.findIndex(({i,j})=>{
    // Survey the unbent site before reserving it. Calling ground here
    // would need the street plan, which itself needs these reservations.
    const x=i*48+24,y=j*48+24,z=under(seed,x,y,24)
    return [-14,0,14].every(u=>[-14,0,14].every(v=>Math.abs(under(seed,x+u,y+v,24-Math.max(Math.abs(u),Math.abs(v)))-z)<1.15))
   })
   if(flat>=0)n=flat
  }
  const [{i,j}]=lots.splice(n,1)
  sites.push({kind,name,i,j,x:i*48+dx,y:j*48+dy})
 }
 if(directories.size>=32)directories.clear()
 directories.set(seed,sites)
 return sites
}
const hidden=new Map()
export function hideouts(seed){
 if(hidden.has(seed))return hidden.get(seed)
 const lots=[]
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
  if(Math.hypot(i+.5,j+.5)<3||i===4||j===-5||skyBlock(seed,i,j)||bypass(seed,i,j)||preserve(seed,i,j)||west(i,j))continue
  const z=zone(seed,i,j)
  if(!areas.includes(z)||ordinary(seed,i,j,z))continue
  const x=i*48+24,y=j*48+24,h=under(seed,x,y,24)
  const slope=Math.max(...[-16,-8,8,16].map(v=>Math.abs(under(seed,x,y+v,24-Math.abs(v))-h)))
  lots.push({i,j,z,h,slope,r:mix(seed^751,i,j)%1000/1000})
 }
 const out=[]
 for(const n of [2,3,4,0,1]){
  const score=a=>(n===2?-a.h:n>2?a.slope*3:0)+a.r*3+Math.hypot(a.i,a.j)*.24+
   (out.some(b=>Math.hypot(a.i-b.i,a.j-b.j)<3)?10:0)
  lots.sort((a,b)=>score(a)-score(b))
  if(lots.length)out.push({...lots.shift(),n})
 }
 if(hidden.size>=32)hidden.clear()
 hidden.set(seed,out)
 return out
}
const hiddenAt=(seed,i,j)=>Math.abs(i)<=8&&Math.abs(j)<=8&&hideouts(seed).find(s=>s.i===i&&s.j===j)
export function landmark(seed,i,j,z){
 const k=hiddenAt(seed,i,j)?'discovery':ordinary(seed,i,j,z)
 // SWITCHED OFF MEANS NOT BUILT, not hidden - the same rule the overpass and the aliens follow.
 // Robert: "make sky scrapers a checkbox so i can disable them in the world generation if i wanted
 // too." A tower that is merely not drawn leaves its forecourt, its kerb rule (curb.js parks no
 // cars on a 'skyscraper' block), its ground paint and its horizon silhouette behind - a hole in
 // Downtown with a tower's shadow. Answering null here makes the block an ordinary city block, and
 // every one of those callers follows without being told.
 return k==='skyscraper'&&!switchOf('skyscrapers')?null:k
}
function ordinary(seed,i,j,z){
 if(Math.abs(i)<=8&&Math.abs(j)<=8){
  const reserved=cityDirectory(seed).find(p=>p.i===i&&p.j===j)
  if(reserved)return reserved.kind
 }
 if(skyBlock(seed,i,j)||bypass(seed,i,j))return null
 if(j===2 && i===-1 && region(seed).kind===0)return 'lighthouse'
 if(j===2 && (i===0||i===-1)&&region(seed).kind===1)return 'market'
 if(z==='Freight yards'&&(j===1||mix(seed,i,j)%3!==0)&&mod(i,18)!==4&&mod(j,18)!==13)return 'terminal'
 if(z==='Old town'&&mix(seed,i,j)%5===0)return 'market'
 if(Math.abs(i+.5)<2.5&&Math.abs(j+.5)<2.5||!areas.includes(z))return null     // (the city's own areas only)
 const h=hash(seed^0x1a4d,i,j)>>>8
 if(z==='Downtown'&&mod(h,3)===0)return 'skyscraper'
 if((z==='The Heights'||z==='Pine forest')&&mod(h,13)===0)return 'haunted'
 // (out on a dry lake, now and then, a kart race track)
 if(z==='Dry lake'&&mod(h,7)===0)return 'racetrack'
 if(z==='The Heights'||z==='Pine forest'||z==='Orchards'||z==='Dry lake'||mod(h,9)!==0)return null
 return LANDMARKS[mod(h>>>5,LANDMARKS.length)]
}
// Lakes: about one 3 x 3 area in nine (never by the start, never across the bay) is open water ~120 m across:
// a road all the way round its edge, a beach inside that, docks with boats and jet skis, sometimes an island.
export const LAKE=3*B
export function lake(seed,bi,bj){
 if(mod(bi,3)===0||bi>=-3&&bi<3&&bj>=-3&&bj<3)return false
 // (none where the coast south of the start and its sound are - breakwater.js)
 if(bi*3+2>=SEA.i0&&bi*3<=SEA.i1&&bj*3+2>=SEA.j0&&bj*3<=-10)return false
 return mod(hash(seed^0x51ed,bi,bj)>>>7,9)===0
}
export const island=(seed,bi,bj)=>mod(hash(seed^0x1a7d,bi,bj)>>>9,2)===0
// Oceans: about one 18 x 18 area in three (never where you start: the four areas round the start are always land) is
// open sea, ~770 m across - a road and a beach all round its edge like a lake's, little islands here and there, and
// boats and jet skis scattered out over the water (swim to one, or sail out from a dock on the shore)
export const OC=18,OCEAN=OC*B
export function ocean(seed,oi,oj){
 // (nor where the coast south of the start and its sound are - breakwater.js: that's the sea there)
 if(oi>=-1&&oi<=0&&oj>=-3&&oj<=0)return false
 // One region in ELEVEN. It was one in THREE, and a region is 18x18 chunks, so a third of the world
 // was open sea - more than every city district put together.
 //
 // Thinning it broke Glasswater Falls on some seeds: the falls sit at fixed coordinates and only READ
 // the ground beneath them, so the water ended 16 m above the road it is meant to reach. Which
 // frequencies broke it was chaotic (1-in-5 and 1-in-11 did; 3, 4, 6 and 7 did not), so picking one
 // that happened to pass would have been fitting noise. The fault was the landmark depending on luck,
 // and terrain.js now guarantees its foot - which is what let this number be chosen for the world
 // rather than for the landmark.
 return mod(hash(seed^0x0cea,oi,oj)>>>11,11)===0
}
// (an island: one chunk in fourteen out on the water, two chunks or more from the shore - sand 15 m round its middle)
export const oceanIsland=(seed,i,j)=>{const ci=mod(i,OC),cj=mod(j,OC);return ci>1&&ci<OC-2&&cj>1&&cj<OC-2&&mod(hash(seed^0x15e7,i,j)>>>9,14)===0}
export function oceanSurface(seed,x,y){
 const oi=Math.floor(x/OCEAN),oj=Math.floor(y/OCEAN),lx=x-oi*OCEAN,ly=y-oj*OCEAN,d=Math.min(lx,ly,OCEAN-lx,OCEAN-ly)
 if(d<TERRAIN.roadEdge)return 'road'
 if(d<shoreIn())return 'sand'
 const i=Math.floor(x/B),j=Math.floor(y/B)
 if(oceanIsland(seed,i,j)&&Math.hypot(x-i*B-24,y-j*B-24)<15)return 'sand'
 return 'water'
}
// what's underfoot at (x, y) in a lake area (block-local: the road round it, the beach, the island, the water)
export function lakeSurface(seed,x,y){
 const bi=Math.floor(x/LAKE),bj=Math.floor(y/LAKE),lx=x-bi*LAKE,ly=y-bj*LAKE,d=Math.min(lx,ly,LAKE-lx,LAKE-ly)
 if(d<TERRAIN.roadEdge)return 'road'
 if(d<shoreIn())return 'sand'
 if(island(seed,bi,bj)&&Math.hypot(lx-LAKE/2,ly-LAKE/2)<15)return 'sand'
 return 'water'
}
// HOW TALL A BUILDING IS, AND WHY (tools/scale.mjs keeps it honest)
//
// Robert: "some buildings for example are just like miniuture compared ot the player." The player is
// 1.7 m (walker.js collides a body from w.z to w.z+1.7), and the façade models.js building() draws is
// on a 3.34 m storey pitch - one row of windows at .74 to 3.05, the next 3.34 m above it. So the only
// heights that read as a whole number of floors are multiples of that pitch plus a parapet:
//
//     one storey   3.5      two storeys  6.8      three storeys 10.2
//
// `h` here is the EAVES, not the ridge: a house adds about 2.5 m of pitched roof and a chimney on top
// of it, so 6.8 draws to 9.3 at the ridge. The footprint says how many floors a thing should have -
// nobody builds an eleven-metre-wide house one storey high - and these were the ones that did not:
//
//     house     11 x 10   5.1 -> 6.8   one window row and two metres of blank wall over it
//     shop      12 x 11   5.7 -> 6.8   a shopfront with a flat above it, which is what a shop is
//     barracks  15 x 8    4.4 -> 6.8   a barrack block sleeps two floors; 4.4 was a garden shed 15 m long
//     hut        2.6 x 2.2 2.5 -> 3.9  its walls are h*.68, so 2.5 gave 1.7 m walls and a 1.5 m door
//                                      the 1.7 m player could not have walked through
//
// Left alone on purpose, because they measure right for what they are: mart 4.6 (one tall retail
// storey, 2.6 m glass front), canopy 5.0 (a forecourt roof you drive under, 4.4 m clear), cabin 6.2
// and tudor 7.5 (3.1 and 4.1 m walls under a steep roof), saloon 7.5 (5.3 m body, false front over
// it), ruin 1.2 (rubble, not a building). Height is also the safe axis to change: widening a building
// can push it into a road or a neighbour, raising it cannot.
const sizes={
 kiln:[6,6,27,'stone'],receiver:[6,6,19,'stone'],windflag:[.3,.3,11,'metal'],scope:[.8,1.8,2,'metal'],jumpPost:[1,1,9,'stone'],
 terminal:[40,13,7,'stone'],atctower:[5,5,17,'stone'],windsock:[.4,.4,5,null],rlight:[.3,.3,.4,null],
 grandstand:[20,4,4.2,'stone'],tires:[.9,.9,.8,'metal'],startline:[1,10,5,null],
 house:[11,10,6.8,'stone'],shop:[12,11,6.8,'stone'],diner:[13.2,10.8,5.4,'stone'],office:[12,11,11,'stone'],barn:[13,11,7,'stone'],depot:[14,12,7.2,'stone'],tower:[5,5,12,'stone'],
 palm:[.6,.6,6,'wood'],oak:[.86,.86,5.5,'wood'],pine:[.65,.65,6,'wood'],shrub:[1.25,1.05,1.1,'leaves'],
 lamp:[.4,.4,4.7,'metal'],bin:[.79,.79,1.06,'plastic',1],crate:[1.38,1.38,1.3,'wood'],cone:[.62,.62,.87,'plastic',1],
 sign:[.58,.58,2.7,'wood'],hydrant:[.56,.56,1,'metal'],fence:[3,.22,1.24,'wood'],dumpster:[2.2,1.54,1.6,'metal',1],
 glass:[2.55,.28,2.2,'glass'],umbrella:[.32,.32,2.85,'wood'],cactus:[1,.8,2.84,'leaves'],boulder:[2.7,2.34,1.9,'stone'],hay:[2,1.58,1.65,'wood',1],
 beacon:[5,5,17,'stone'],container:[8,3.6,3.6,'stone'],
 // a ramp is square because it now slopes up all four sides: the same gradient whichever way you come at it
 ramp:[5.9,5.9,1.55],coin:[1,1,1],repair:[1,1,1],rail:[4.6,.36,1.08,'metal'],
 // the desert's
 pyramid:[33,33,22,'stone'],minipyramid:[17,17,11,'stone'],obelisk:[1.7,1.7,9.5,'stone'],column:[1.3,1.3,5.2,'stone'],ruin:[3.2,1.6,1.2,'stone'],
 roadsideInn:[21,10,6,'stone'],mesa:[16,13,9.5,'stone'],butte:[7,7,13,'stone'],saloon:[14,10,7.5,'stone'],watertower:[4.2,4.2,10,'wood'],barrel:[.9,.9,1.1,'wood',1],
 tent:[4.6,3.6,2.7,'leaves'],tumbleweed:[1.1,1.1,1,'leaves',1],deck:[14,2.6,.3],hitch:[3,.3,1,'wood'],well:[2.4,2.4,1.6,'stone'],
 // the city's landmarks
 policehq:[22,14,8,'stone'],firehall:[24,13,8.5,'stone'],hospital:[24,16,13,'stone'],school:[26,14,7.5,'stone'],canopy:[14,9,5],pump:[1,1.8,1.9,'plastic'],
 mart:[10,9,4.6,'stone'],pricesign:[2.2,.5,7,'metal'],crane:[3,3,26,'metal'],scaffold:[14,10,12,'metal'],girders:[6,2,1,'metal'],parkade:[30,30,10,'stone'],
 skyscraper:[22,22,60,'stone'],haunted:[16,12,11,'stone'],grave:[1,.4,1.1,'stone'],ironfence:[3,.15,1.8,'metal'],flag:[.3,.3,8,'metal'],
 // the military's
 barracks:[15,8,6.8,'stone'],hangar:[18,14,8,'stone'],watchtower:[3.2,3.2,8,'wood'],tank:[7.4,3.8,2.8,'metal'],solar:[6.4,2.4,1.5,'glass'],sandbag:[3.2,1.1,1.1,'leaves'],target:[1.6,.4,2.2,'wood'],mesh:[3,.15,2.3,'metal'],loco:[3.6,14,4.4,'metal'],flatcar:[3.2,12,2.4,'metal'],
 // the bamboo forest's (city/models-bamboo.js). A stand of cane is one clump, not one cane: it claims
 // a 2.2 m footprint because that is what the clump of culms and the litter round its foot really
 // covers at car height, and 7.2 m is honest for moso bamboo - taller than the oak beside it and half
 // the trunk. The tea house is 6.8 m to the eaves, which is the two-storey number the table's own
 // note derives from the 3.34 m storey pitch; the lantern is chest height on the 1.7 m player, which
 // is what a stone lantern is.
 bambooStand:[2.2,2,7.2,'wood'],teaHouse:[11,9,6.8,'stone'],stoneLantern:[.9,.9,2.1,'stone'],
 // ...and the limestone tower the Karst pillars stand up. 7 m across and 19 m high is a tower you
 // steer round rather than one you drive past: taller than the `butte` it replaced (13) because a
 // karst pillar's whole character is being far taller than it is wide. Only its HEIGHT is varied at
 // the placer (city/world.js), never its footprint, so models.js measured() keeps a small cache.
 karstTower:[7,6.6,19,'stone'],
 // the medieval's
 keep:[16,16,15,'stone'],turret:[5,5,12,'stone'],wall:[12,2.4,6.5,'stone'],tudor:[8,7,7.5,'stone'],stall:[3.6,2.6,2.8,'wood'],banner:[.3,.3,5.4,'wood'],
 // candy land's
 ginger:[10,8,6.5,'stone'],lollipop:[.5,.5,5.2,'plastic'],candycane:[.5,.5,3.8,'plastic'],gumdrop:[1.5,1.5,1.3,'leaves',1],cupcake:[7,7,5.6,'stone'],icecream:[1.7,1.7,4.2,'plastic'],cotton:[.5,.5,4.6,'leaves'],
 // volcano land's
 crag:[5,5,10,'stone'],volcano:[32,32,26,'stone'],basalt:[2.7,2.34,1.9,'stone'],deadtree:[.6,.6,4.6,'wood'],vent:[1.4,1.4,.35],spike:[1.8,1.8,4.2,'stone'],
 // windmill country's
 windmill:[6,6,13,'stone'],gable:[5.4,7,9,'stone'],farmhouse:[12,9,9.8,'stone'],cow:[2.2,.9,1.4,'leaves',1],footbridge:[3,7.6,.5],mudWallow:[3.6,3,.3],
 // the two rocks the nature category gained (city/models-rock.js): a split glacial erratic, which
 // stands where the ice came through, and a bedded shale shelf, which stands in the dry country
 erratic:[3.4,3,2.4,'stone'],shalestep:[5,3.2,2.2,'stone'],
 // what a field of cattle was missing: somewhere to drink and something standing over the crop
 // (city/models-farm.js). Knee-high trough; the scarecrow is 2.4 m so it stands over the 1.7 m player
 trough:[2.2,1,.8,'wood'],scarecrow:[1.2,1,2.4,'wood'],
 // the grassland and the farmland (city/models-n-grass.js), placed on the foothill farms and the open
 // country above them by city/outdoors.js foothills(). Pitched at four different heights ON PURPOSE,
 // because four plants of one height in one field read as one plant: the thistle is head high on the
 // 1.7 m player at 1.45, the gorse stands over it at 1.7, the meadow grass is thigh high at 1.1 and
 // the heather is ankle high at 0.45. Only the gorse and the two pieces of boundary furniture are
 // solid - you drive through grass, over a molehill and over an ant hill, which is what they are.
 // EVERY FOOTPRINT HERE IS UNDER 6 m2, which is the line city/civic.js groundworks() draws: past it a
 // thing standing on falling ground gets masonry courses built under it, and a grey plinth under a
 // tuft of grass is worse than no plinth at all.
 thistleClump:[1.4,1.3,1.45],gorseBush:[2,1.8,1.7,'leaves'],heatherPatch:[2.6,2.2,.45],
 meadowGrass:[2.2,2,1.1],antHill:[1.6,1.4,.7],moleRun:[3.4,1.2,.4],rabbitWarren:[3,1.9,.85],
 fieldGate:[3.2,.6,1.35,'wood'],stile:[1.6,1.1,1.5,'wood'],cutMeadow:[3.4,1.7,.5],
 // the snow's
 cabin:[10,8,6.2,'stone'],snowpine:[.7,.7,6.4,'wood'],frozenPool:[7,6,.6],snowman:[1.3,1.3,2.3,'leaves'],skilift:[.9,4,9,'metal'],woodpile:[2.4,1.3,1.1,'wood',1],hut:[2.6,2.2,3.9,'wood'],sled:[1.7,.8,.5,'wood',1],snowDrift:[3.2,2.4,.45],
 // where the other vehicles wait (city/game.js parks one on each 'vehicle'), and what they wait on
 workbay:[16,14,6],bayWall:[.45,14,5.8,"stone"],shuttered:[14,12,7,'stone'],premiumPump:[1.2,1,2.25,'metal'],railPier:[1.8,2,10,'stone'],directory:[.38,.38,4,'metal'],vehicle:[1,1,0],dock:[6.4,2.6,.32],helipad:[8,8,.05],strip:[3,40,.02]}
// A ramp is a thing you drive AT, now from any of its four sides, so nothing solid stands in it. A
// pine or a bollard whose centre is inside a ramp's footprint is a post you hit halfway up the climb,
// and it was happening before the ramp was squared off - 17 of 106 ramps in a 17 x 44 chunk sweep of
// seed 413 had one, 14 of them pines. Only things that FIT inside the ramp go: a 6 m guard rail that
// merely crosses one is a railing along a drop and it stays.
//
// ...AND IT SAYS WHAT IT TOOK, in `b.ate`. That is not bookkeeping for its own sake. A ramp dropped
// on top of a watchtower or a lay-by telescope removes it and leaves NO TRACE: the ramp measures
// perfectly from every angle, and the chunk simply no longer contains the thing its builder put
// there. `tools/searchlight.mjs` and `tools/verge.mjs` each went red over exactly that - and they are
// only the two that happened to be looking, so anything else a ramp can swallow goes in silence.
// `tools/stuntspots.mjs` asserts that nothing city/stunts.js placed is ever in this list, which is
// the only way that class of fault can be seen from outside at all.
// ONE SPACING RULE, AND EVERY PLACER OBEYS IT. city/stunts.js keeps jumps a hash-neighbourhood apart,
// but it is not the only thing that puts a ramp down: outdoors.js lays one on a trail and discovery.js
// lays one in its trial, and neither asks stunts.js anything. So on a trail chunk a scripted ramp and
// a stunt ramp landed 9.6 m apart - and 9.6 m was the closest pair in the world, measured over 2,304
// chunks of seed 413, out of 1,131 ramps. Robert: "im noticing there are areas that are packed with
// ramps, we cant have that ramps should be rare and spaced apart."
//
// Within a chunk it is a plain distance. ACROSS a chunk edge it cannot be - a chunk that generated its
// eight neighbours to place one prop is a chunk that does not stream - so instead no ramp may stand
// within RAMP_EDGE of the boundary, which is what spaces them across one without any chunk ever
// having to look. tools/ramps.mjs measures both.
const RAMP_MIN=34, RAMP_EDGE=11
// A HAND-PLACED RAMP IS NOT THE PROBLEM AND IS NOT TOUCHED. There are about ten of them in the world
// - the one by the start at 2.72,24, the one on the mountain trail, the one in the discovery trial -
// and they are where they are on purpose. The flood this exists to stop is the PROCEDURAL one, which
// is the stunt sites city/stunts.js scores. Applying the edge rule to everything deleted the starting
// ramp (it sits 2.72 m from its chunk's west edge) and took three checks with it, which is what a
// spacing rule looks like when it cannot tell deliberate from automatic.
//
// So: the scripted ones are kept first and unconditionally, and the stunt ones have to find room
// around them - RAMP_MIN from anything already standing, and RAMP_EDGE clear of the boundary, which
// is what spaces them ACROSS a chunk edge without any chunk having to generate its neighbours.
function spaceRamps(b){
 // The scripted ones go down first and keep their places: the starting ramp at 2.72,24, the trail
 // ramp, the training ground's, the discovery trial's. They are where they are on purpose, and an
 // earlier version of this applied the edge rule to them too - which deleted the starting ramp,
 // because it stands 2.72 m from its chunk's west edge, and took three checks down with it.
 const kept=[]
 for(const o of b.items)if(o.type==='ramp'&&!o.stunt)kept.push([o.x,o.y])
 b.items=b.items.filter(o=>{
  if(o.type!=='ramp')return true
  // ...but NOTHING stands on top of anything else, scripted or not
  if(kept.some(([x,y])=>(x!==o.x||y!==o.y)&&Math.hypot(o.x-x,o.y-y)<RAMP_MIN))return false
  if(!o.stunt)return true
  // and a stunt site keeps clear of the boundary, which is what spaces them ACROSS a chunk edge
  // without any chunk having to generate its neighbours to find out
  const u=o.x-b.i*B,v=o.y-b.j*B
  if(u<RAMP_EDGE||u>B-RAMP_EDGE||v<RAMP_EDGE||v>B-RAMP_EDGE)return false
  kept.push([o.x,o.y]);return true
 })
 return b
}
function clearRamps(b){
 spaceRamps(b)
 const ramps=b.items.filter(o=>o.type==='ramp')
 if(!ramps.length)return b
 const ate=[]
 b.items=b.items.filter(o=>{
  if(o.type==='ramp'||!o.block)return true
  const r=ramps.find(r=>o.w<=r.w&&o.l<=r.l&&Math.abs(o.x-r.x)<r.w/2&&Math.abs(o.y-r.y)<r.l/2)
  if(!r)return true
  ate.push({type:o.type,x:o.x,y:o.y,ramp:r.id,stunt:!!r.stunt})
  return false
 })
 if(ate.length)b.ate=ate
 return b
}
// WHERE a jump goes is city/stunts.js's question; WHAT a ramp is stays here, in the size table
// above, so the two cannot drift apart. stuntsIn gets this to build with, and nothing else.
const stuntItem=(b,type,x,y,style=0)=>{
 const [w,l,h,mat,mobile]=sizes[type]
 const o={id:b.id+'/j'+b.items.length,owner:b.id,type,x,y,w,l,h,mat,mobile,block:!!mat,style}
 b.items.push(o)
 return o
}
// a chunk, with the stacked roads through it (roads.js: expressways, ocean bridges)
// Every chunk, however it was built, then has the treeline applied (city/alpine.js), and then anything
// that was growing up through a deck over it is cut down to fit under it (city/layers.js clearUnder).
// (stuntsIn where the land will carry a jump - city/stunts.js - LAST of the things that add items and
//  just inside clearRamps, so it can see everything already standing before it picks a site, and so
//  anything solid that ends up inside one of its ramps is still cleared out of it.)
// (stoopsIn LAST: every enterable building gets the steps, landing or ramp the ground in front of its
//  door demands - city/inside.js. After clearUnder, because a doorstep is not a bridge and nothing
//  standing in a front garden should be cleared away under one.)
// ...and a rail wherever a road stands above the land beside it (parapet.js). It goes on LAST, after
// every feature that edges its own geometry - canyon.js, coast.js, breakwater.js - so it fills the
// gaps they leave rather than doubling what they already put down.
// THE BIG TREES, AS ONE RULE RATHER THAN FORTY. Robert: "make the really big trees have a checkbox
// in the developer menu too so i can disable their generation too. i wanna mess around and see what
// the play might feel like without being obstructed by things that need to be transparent."
//
// Trees are planted from a dozen files - hills.js, wilds.js, outdoors.js, breakwater.js, the orchard,
// the woods, the verges - so a switch at each planting site would be a dozen places to keep in step
// and one of them would be forgotten. This is the single door every chunk's items come through, so
// the switch is asked once, here, and nothing that plants a tree has to know the switch exists.
//
// It drops them rather than shrinking them: "disable their generation" is what was asked, and a
// half-height oak is still something to drive into.
//
// TALL IS ITS OWN NUMBER AND NOT THE SEE-THROUGH SLIDER, though 12 m is deliberately the same mark.
// Tying them would make WHICH TREES EXIST depend on a camera setting - move a slider about how the
// world is drawn and the world is generated differently, which is precisely what tools/tune.mjs's
// view-knob law exists to forbid. A world knob and a view knob may agree on a number; they may not
// be the same number.
const CANOPY=new Set(['oak','pine','snowpine','palm','redwood','cypressHill','willowrow','birchstand','ivyTrunk','splitTrunk'])
const TALL=12
const bigTree=o=>CANOPY.has(o.type)&&(o.h||0)>=TALL
function withoutBigTrees(b){
 if(switchOf('bigTrees')||!b||!b.items)return b
 b.items=b.items.filter(o=>!bigTree(o))
 return b
}
export function generate(seed,i,j){return withoutBigTrees(stoopsIn(seed,clearUnder(clearRamps(stuntsIn(seed,volcanicIn(seed,obsidianIn(seed,chocolateIn(seed,iceFishingIn(seed,riversideIn(seed,lavaBankIn(seed,tulipsIn(seed,canalIn(seed,railIn(seed,gardensIn(seed,vergeIn(seed,alpineIn(seed,build(seed,i,j),groundAt),groundAt,zone),groundAt),groundAt,baseHeight,shoreLay),groundAt),groundAt),groundAt),groundAt),groundAt),groundAt),groundAt),groundAt,overAt),groundAt,stuntItem)),(x,y)=>groundAt(seed,x,y))))}
function build(seed,i,j){if(heights.inside(i,j))return heights.block(seed,i,j,groundAt);if(northCoast.north(i,j))return northCoast.block(seed,i,j);if(valley(i,j))return valleyBlock(seed,i,j);if(inPass(i,j))return passBlock(seed,i,j,groundAt);if(coastChunk(i,j)||soundChunk(i,j))return make(seed,i,j);const b=make(seed,i,j);mountainIn(seed,i,j,b,groundAt);canyonIn(seed,i,j,b,groundAt);garageIn(seed,i,j,b,groundAt);coastIn(seed,i,j,b);if(!west(i,j)&&!preserve(seed,i,j))roadsIn(seed,i,j,b);civicPlan(seed,b);alignBlock(seed,b);curbside(seed,b);tenants(seed,b,zone);return b}
// A THING THAT STANDS AT THE KERB STANDS AT THE KERB, NOT AT A NUMBER. Every hand-placed piece of
// street furniture below was written as a chunk coordinate just outside the old 6.85 m kerb line - a
// lamp at 8.07, a bin at 8.18, a sign at 7.85, a hydrant at 39.9 - and every one of them was inside
// the tarmac the moment the carriageway was widened on Dec 30 2026. Nothing would have failed: a bin
// standing in the kerb lane is a bin, and the only way to find it is to count solid items whose box
// overlaps the carriageway, which went from 16.6% to 39.5% of them before these were converted.
// nearKerb(c) is c metres behind the kerb on the low side of the chunk, farKerb(c) on the high side.
const nearKerb=c=>TERRAIN.kerb+c, farKerb=c=>48-TERRAIN.kerb-c
function make(seed,i,j){
 const x=i*B,y=j*B,id=i+','+j,z=zone(seed,i,j),r=rng(hash(tutorial(i,j)?413:seed,i,j)),coast=z==='Bluewater Bay',desert=DESERTS.includes(z),snow=SNOWS.includes(z),wind=WINDS.includes(z),volc=VOLCS.includes(z),candy=CANDIES.includes(z),mil=MILS.includes(z),med=MEDS.includes(z),bamb=BAMBOOS.includes(z),rural=desert||snow||wind||volc||candy||mil||med||bamb||['Orchards','Pine forest','Dry lake','The Heights'].includes(z),items=[]
 function add(type,u,v,style=Math.floor(r()*11)){
  const [w,l,h,mat,mobile]=sizes[type]
  items.push({id:id+'/'+items.length,owner:id,type,x:x+u,y:y+v,w,l,h,mat,mobile,block:!!mat,style})
  return items[items.length-1]
 }
 // A PIECE OF STREET FURNITURE STANDS WHERE THERE IS ROOM FOR IT.
 //
 // Everything that dresses a street here is positioned as "so far BACK from the kerb, so far ALONG the
 // block", and until the carriageway was widened on Dec 30 2026 only the first half of that was ever
 // questioned. Widening moved the whole furniture line 3.3 m back into the block, where the chunk's own
 // landmark was already standing at CHUNK coordinates: a 26 m school spans 11 to 37 m of a 48 m chunk,
 // so the hydrant at 36.6 and the bin at 11.1 both ended up inside it, and a 22 m skyscraper, an 8 m
 // shipping container and a 3 m crane did the same to the sign, the lamp and the street trees.
 // TWENTY-SIX of the thirty-six new faults tools/planted.mjs found were exactly this.
 //
 // No number fixes it: the landmark is as wide as it is and the kerb is where the kerb is. But a bin has
 // nowhere it MUST be - only a distance back from the kerb, which is the whole of what makes it street
 // furniture - so it KEEPS THAT DISTANCE AND SLIDES ALONG THE STREET until it is clear.
 //
 //  - ALONG, never across. Across is the one thing the position means (tools/kerbline.mjs measures a
 //    hydrant's distance from the kerb, and a lamp moved into the block is not a street lamp).
 //  - It steps off the BOX IT IS ACTUALLY INSIDE, by naming both exits from every solid thing already
 //    in the chunk and taking the nearest that is free - never a fixed number of fixed steps, which is
 //    the mistake tools/planted.mjs records as having "walked ten steps into the barn".
 //  - Where a landmark fills the whole frontage there is nowhere to stand and NOTHING IS PLACED. A
 //    missing bin is a missing bin; a bin inside a wall is a thing you walk through to reach.
 //
 // The axis it may slide down is worked out rather than declared: a spot measured off the kerb sits
 // nearer the chunk edge on that axis than on the other one, so the nearer axis is the one it keeps.
 // A corner sign, whose both coordinates are kerb-relative, keeps whichever is nearer and slides down
 // the other kerb, which is still a kerb.
 // AND IT IS CLEAR IN BOTH FRAMES. A chunk is laid out on a square 48 m grid and then PROJECTED onto
 // the bent street lattice (city/alignment.js alignBlock), and the projection squeezes as well as
 // shifts - bldg() above records 2.65 m eaten out of a nominal 12 m gap over 60 seeds. So a clearance
 // worked out on the square grid is a clearance worked out in the wrong place: the first version of
 // this slid a street sign to 0.37 m outside a shipping container and the projection put it 0.37 m
 // inside. Every candidate is therefore tested where the chunk is drawn as well as where it is built,
 // through alignment.js's own project() rather than a second guess at what it does - and testing BOTH
 // also covers the items alignBlock leaves unprojected, which it does for most types on a skyscraper,
 // racetrack or haunted-house chunk.
 function dress(type,u,v,style=Math.floor(r()*11)){
  const [w,l]=sizes[type]
  const acrossU=Math.min(u,48-u)<=Math.min(v,48-v)      // u is the across-the-road axis, v the along
  const span=acrossU?l:w, t0=acrossU?v:u
  const lo=TERRAIN.kerb+span/2, hi=48-TERRAIN.kerb-span/2
  const solid=items.filter(o=>o.block&&!o.gone&&o.type!==type)
  // engulfment, both ways round: neither this thing's middle inside a solid box already here, nor a
  // solid thing's middle inside this one. Same type is a RUN (a line of fence sections, a row of
  // crates) and overlaps by construction, the same exemption tools/planted.mjs makes.
  const engulfs=(px,py,o)=>(Math.abs(px-o.x)<o.w/2&&Math.abs(py-o.y)<o.l/2)||
   (Math.abs(px-o.x)<w/2&&Math.abs(py-o.y)<l/2)
  // ALL FOUR FRAMES. alignBlock projects only a NAMED LIST of types on a skyscraper, racetrack or
  // haunted-house chunk - lamp, hydrant, sign, signal, streetsign, oak, palm, bin, coin, marker - and
  // leaves everything else, the landmark and a kerbside crate alike, where it was built. So on those
  // chunks any two things may end up in the same frame or in different ones, EITHER WAY ROUND, and
  // which is which is a list in another file that would go stale if this one kept a copy. Both
  // mismatches were real: a street sign bent 3.6 m along the lattice while a 22 m tower stayed at the
  // middle of the chunk landed 2.05 m inside it (32 times), and a kerbside crate that was NOT bent slid
  // to 0.97 m clear of a lamp that WAS, which the projection closed to 0.12 m (28 times). Asking all
  // four comparisons costs three extra tests on a candidate and needs no exemption list at all.
  const clash=t=>{
   const px=x+(acrossU?u:t),py=y+(acrossU?t:v),[qx,qy]=project(seed,px,py)
   return solid.some(o=>{
    if(engulfs(px,py,o))return true                                 // both as built
    if(engulfs(qx,qy,o))return true                                 // this one drawn, that one as built
    const [ox,oy]=project(seed,o.x,o.y),O={...o,x:ox,y:oy}
    return engulfs(qx,qy,O)||engulfs(px,py,O)                       // both drawn; this one as built
   })
  }
  let put=t0
  if(clash(t0)){
   // every exit from every solid thing in the chunk, nearest first, with a ladder of margins behind
   // each so a spot the projection closes up is followed by one further out rather than by nothing
   const outs=[]
   for(const o of solid){
    const c=(acrossU?o.y-y:o.x-x), reach=(acrossU?o.l:o.w)/2+span/2+.08
    for(const m of [0,.7,1.6,2.8])outs.push(c-reach-m,c+reach+m)
   }
   const room=outs.filter(t=>t>=lo&&t<=hi).sort((p,q)=>Math.abs(p-t0)-Math.abs(q-t0))
   put=room.find(t=>!clash(t))
   if(put==null)return null                             // the frontage is full: it does not stand here
  }
  return add(type,acrossU?u:put,acrossU?put:v,style)
 }
 // STANDING A BUILDING ON ONE OF A BLOCK'S FOUR PLOTS - the one door, and the reason it exists is
 // the alley between them. `k` and `m` are which plot (0 or 1 on each axis); the plot is sized by
 // plotRoom so the gap beside it is still a car's width once the lattice has bent the block, and then
 // pushed back out so its near face sits exactly on the building line and the whole of the shrink
 // comes off the alley.
 //
 // THE STARTING CITY IS NOT PUT THROUGH THIS, AND THAT WAS A DECISION RATHER THAN AN OVERSIGHT.
 // city/living.js districtLot stands its own shops, offices and houses at a typed 16 and 32 m across
 // the chunk, which is a street section ago: a 12 m shop at 16 m spans 10 to 22, so it covers the
 // whole 4.28 m footway and stops 15 cm short of the tarmac (tools/footway.mjs has never sampled
 // those twelve chunks), and it leaves 4.0 m between the pair against this file's 4.80. Routed
 // through lot() both faults go - and the houses go from 11 x 10 to 4.57 square, because two
 // buildings and a car cannot share 13.94 m of block any other way. Photographed: the Garden Hills
 // block becomes two cottages in a large empty yard. 4.0 m still clears the widest car by 40 cm a
 // side, so the starting city is passable as it stands and the trade is not worth taking; what it
 // wants is FEWER, BIGGER buildings on those twelve chunks, which is a design decision and Robert's.
 const lot=(type,k,m,style)=>{
  const u=bldg().at+k*bldg().step, v=bldg().at+m*bldg().step
  const o=add(type,u,v,style)
  // A PLOT IS SQUARE, and that is not tidiness. plotRoom answers per axis, and sizing the two
  // independently was the first version: it makes a shop a RECTANGLE for the first time in this
  // game's life, and tools/doorway.mjs went red because the models were built on the quiet
  // assumption that they are not - a shop painted its only person-sized opening on the +y wall
  // while city/inside.js still walked you in at the middle of -y, so the painted door and the
  // walkable door were different doors. The tighter of the two axes decides both; the looser alley
  // simply comes out wider than it had to be, which costs nothing.
  const room=Math.min(plotRoom(seed,x,y,0,v),plotRoom(seed,x,y,1,u))
  o.w=Math.min(o.w,room);o.l=Math.min(o.l,room)
  o.x+=(k?1:-1)*(bldg().room-o.w)/2;o.y+=(m?1:-1)*(bldg().room-o.l)/2
  return o
 }
 const site=hiddenAt(seed,i,j)
 if(site){
  furnish(site,add)
  return {x,y,i,j,id,zone:z,rural,items,landmark:'discovery',key:'secret'+site.n+z,secret:{n:site.n,x:x+24,y:y+24}}
 }
 if(west(i,j)){
  const block=districtLot(seed,i,j,add)
  if(!j)items.find(o=>o.type==='railPier').h=viaduct(seed,groundAt)-groundAt(seed,x+24,37)
  return {x,y,i,j,id,zone:block.neighborhood||z,rural:false,items,...block,key:'west'+(block.site?.kind??block.theme),map:j?'#a0a9b8':'#dbb578',radar:j?'#586575':'#87634c'}
 }
 if(j<6&&preserve(seed,i,j)){
  foothills(seed,i,j,add,r)
  const middle=i===ridgeI(seed)+1,vines=middle&&j===3,trail=j===3?null:middle?'fern':'grove'
  return {x,y,i,j,id,zone:z,items,rural:true,vines,trail,col:i-ridgeI(seed),key:'wild'+j+':'+(i-ridgeI(seed))}
 }
 // an airport (airport.js): its pavements, terminal, tower, hangars, planes - and nothing else
 if(z==='Airport'){const b={x,y,i,j,id,coast:false,rural:true,zone:z,items,map:'#9fc07a',radar:'#7d9a5f'};airportIn(i,j,b,add);return b}
 // A BERTH IS MEASURED FROM THE WATER, NEVER WRITTEN DOWN AS A SPOT.
 //
 // Every moored boat in this world is placed by a hand-written chunk offset, and nothing ever asked
 // the world whether there was water under it. Those offsets were right when a boat was 5.6 m long and
 // a carriageway's half width was 6.6 m. Both changed. The Sea Ray is 8.6 m now - tools/moorings.mjs
 // exists because of that change - and the 30 December widening took TERRAIN.platform to 14.5, which
 // moved every waterline in the world 3.3 m inland with it, because shoreIn() IS platform + BEACH and
 // a lake's and an ocean's water starts there. The offsets did not move. Measured over three seeds
 // before this line existed: 212 of the world's 626 boat-class hulls had a corner on dry land -
 // including EVERY ONE of the 109 boats in Canal town, whose 6 m canal a 8.6 m hull moored across, and
 // 41 of the 72 Lake jet skis, which sat on the beach with all four corners on sand. The check saw 42
 // corners of it, because it looked at one seed, one quadrant, and only two of the three boat models.
 //
 // So a boat is given WHERE THE WATER IS, as a predicate on chunk-local coordinates, and park() finds
 // it a berth: it reads the hull from physics.js, turns it by its heading, and slides it to the nearest
 // place in its own chunk where the whole hull is afloat. A boat that cannot find one is not there - a
 // missing boat is a smaller fault than a boat in a car park, and it does not happen on any seed tested.
 // A hull that grows, or a road that widens again, now moves every berth in the world with it.
 //
 // THE PREDICATES ARE NOT A SECOND SHORELINE, AND THE CHANNEL ONES ARE NO LONGER EVEN A SECOND COPY.
 // Lake and Open ocean call lakeSurface and oceanSurface, the very functions surface() answers with. The
 // channel zones get `wetChan` below, which calls hydrology.js channelAt() - the same call surface()
 // makes, on the same table - so the two cannot drift apart by construction rather than by agreement,
 // and tools/moorings.mjs holds the rest together: it asks World.surface() about every hull in the
 // world, so if a predicate here ever disagrees with surface() the check names the boat and the place.
 // The rule itself is city/berth.js, shared with city/breakwater.js, which moors the coast town's
 // marina and cove the same way and cannot import this file.
 const park=(model,u,v,dir=0,wet=null)=>{
  const q=autos[model]
  if(wet&&q&&q.cls==='boat'){
   const [hw,hl]=hull(q,dir)
   // it stays in its own chunk: a chunk's items belong to the chunk that made them
   const got=berth(hw,hl,u,v,wet,16,(a,b)=>a>=1&&a<=B-1&&b>=1&&b<=B-1)
   if(!got)return null
   u=got[0];v=got[1]
  }
  return Object.assign(add('vehicle',u,v),{model,dir})
 }
 // WHERE THIS CHUNK'S CHANNEL WATER IS, in chunk-local coordinates - the same statement groundSurface()
 // answers with further down this file, because it is now literally the same function.
 //
 // This was two predicates and the caller had to pick the right one: `chanU` for the four column rivers
 // (u 15..33) and `chanV` for a canal town's ditch (v 21..27, and a hand-written `Math.abs(u-24)>=1.5`
 // to keep a hull out from under the footbridge). Both spelled out a band that surface() also spelled
 // out, so there were three copies of the medieval river's channel inside one file - and a boat moored
 // by one of them while the ground was painted by another. There is one predicate now and THE ZONE
 // PICKS IT, which is the half that was really wrong: a call site that names the axis is a call site
 // that can name the wrong axis.
 //
 // The carriageway round the chunk edge still comes first, and that part stays here because the road's
 // own width belongs to this file (TERRAIN.roadEdge) rather than to hydrology's table.
 const wetChan=(u,v)=>Math.min(u,v,B-u,B-v)>=TERRAIN.roadEdge&&channelAt(z,u,v)==='water'
 if(z==='Lake'){
  // which part of the lake this chunk is: its outer sides have the shore (road, beach); the rest is water
  const ci=mod(i,3),cj=mod(j,3),bi=Math.floor(i/3),bj=Math.floor(j/3),isl=island(seed,bi,bj),sides=[]
  if(ci===0)sides.push('w');if(ci===2)sides.push('e');if(cj===0)sides.push('s');if(cj===2)sides.push('n')
  const at=(side,t,d)=>side==='w'?[d,t]:side==='e'?[48-d,t]:side==='s'?[t,d]:[t,48-d]
  for(const side of sides)for(let n=0;n<4;n++){const [u,v]=at(side,8+n*10.5+r()*2.5,9.6+r()*1.6);add(r()<.55?'palm':'umbrella',u,v,n%4)}
  // the middle of each shore: a dock out into the water, a boat at it, a jet ski or two
  if(sides.length===1){
   const s=sides[0],[du,dv]=at(s,24,15.4),[bu,bv]=at(s,24,23.5),[ju,jv]=at(s,30,18.5),dir={w:Math.PI/2,e:-Math.PI/2,s:0,n:Math.PI}[s]
   const d=add('dock',du,dv);if(s==='s'||s==='n'){d.w=2.6;d.l=6.4}
   const wetL=(a,b)=>lakeSurface(seed,x+a,y+b)==='water'
   park(r()<.5?'boat':'jetski',bu,bv,dir,wetL);if(r()<.7)park('jetski',ju,jv,dir,wetL)
  }
  if(isl&&ci===1&&cj===1){for(let n=0;n<5;n++){const a=n*1.26+r()*.4;add(n%2?'palm':'umbrella',24+Math.cos(a)*7.5,24+Math.sin(a)*7.5,n)}add('palm',24,24)}
  return {x,y,i,j,id,coast:false,rural:false,zone:z,items,lake:{ci,cj,island:isl&&ci===1&&cj===1},key:'Lake'+ci+cj+(isl&&ci===1&&cj===1?'i':'')}
 }
 // the coast south of the start (breakwater.js): all its own - its roads, its shore, its things
 if(z==='Breakwater'){
  const b={x,y,i,j,id,seed,coast:false,rural:true,zone:z,items,bw:true,key:'BW'+seed+'/'+id,map:'#8fbf6a',radar:'#6d9455'}
  bwIn(seed,i,j,b,(px,py)=>groundAt(seed,px,py));return b
 }
 // the sound beyond it: open water, a road and a beach round its other three sides (like an ocean's)
 if(z==='The Sound'){
  const ci=i===SEA.i0?0:i===SEA.i1?2:1,cj=j===SEA.j0?0:1,sides=[]
  if(ci===0)sides.push('w');if(ci===2)sides.push('e');if(cj===0)sides.push('s')
  const at=(side,t,d)=>side==='w'?[d,t]:side==='e'?[48-d,t]:[t,d]
  for(const side of sides)for(let n=0;n<4;n++){const [u,v]=at(side,8+n*10.5+r()*2.5,9.6+r()*1.6);add(r()<.6?'palm':'umbrella',u,v,n%4)}
  // the sound's own water, by the same three terms surface() uses for it below: the road round the
  // outside, a beach shoreIn() further in, and water past that
  const wetS=(a,b)=>Math.min(x+a-SEA.i0*B,(SEA.i1+1)*B-(x+a),y+b-SEA.j0*B)>=shoreIn()
  if(!sides.length&&r()<.3)park(r()<.7?'boat':'jetski',9+r()*30,9+r()*30,r()*Math.PI*2,wetS)
  const b={x,y,i,j,id,coast:false,rural:false,zone:z,items,lake:{ci,cj,ocean:true},key:'Ocean'+ci+cj}
  soundRoad(seed,b)
  return b
 }
 if(z==='Open ocean'){
  // the shore round the edge (like a lake's: ground.js draws both), or open water
  const oi=mod(i,OC),oj=mod(j,OC),ci=oi===0?0:oi===OC-1?2:1,cj=oj===0?0:oj===OC-1?2:1,isl=oceanIsland(seed,i,j),sides=[]
  if(ci===0)sides.push('w');if(ci===2)sides.push('e');if(cj===0)sides.push('s');if(cj===2)sides.push('n')
  const at=(side,t,d)=>side==='w'?[d,t]:side==='e'?[48-d,t]:side==='s'?[t,d]:[t,48-d]
  for(const side of sides)for(let n=0;n<4;n++){const [u,v]=at(side,8+n*10.5+r()*2.5,9.6+r()*1.6);add(r()<.6?'palm':'umbrella',u,v,n%4)}
  if(sides.length===1&&r()<.4){
   const s=sides[0],[du,dv]=at(s,24,15.4),[bu,bv]=at(s,24,23.5),dir={w:Math.PI/2,e:-Math.PI/2,s:0,n:Math.PI}[s]
   const d=add('dock',du,dv);if(s==='s'||s==='n'){d.w=2.6;d.l=6.4}
   park(r()<.6?'boat':'jetski',bu,bv,dir,(a,b)=>oceanSurface(seed,x+a,y+b)==='water')
  }
  // out on the water: about one chunk in four has a boat or a jet ski drifting at anchor, any way round
  if(!sides.length&&!isl&&r()<.27)park(r()<.62?'boat':'jetski',9+r()*30,9+r()*30,r()*Math.PI*2,
   (a,b)=>oceanSurface(seed,x+a,y+b)==='water')
  if(isl){
   for(let n=0;n<5;n++){const a=n*1.26+r()*.4;add(n%2?'palm':'umbrella',24+Math.cos(a)*7.5,24+Math.sin(a)*7.5,n)}
   add('palm',24,24);if(r()<.6)park('boat',24+19.5,24,Math.PI/2,
    (a,b)=>oceanSurface(seed,x+a,y+b)==='water')
  }
  return {x,y,i,j,id,coast:false,rural:false,zone:z,items,lake:{ci,cj,island:isl,ocean:true},key:'Ocean'+ci+cj+(isl?'i':'')}
 }
 let pond=false,canal=false
 if(mil){
  const spot=()=>[9+r()*30,9+r()*30]
  if(z==='Army base'){
   if(r()<.4){add('hangar',22,24,0);add('tank',36,13).dir=0}
   else{add('barracks',16,14);add('barracks',16,34);add('tank',34,22+r()*4);if(r()<.5)add('tank',34,34)}
   add('watchtower',38,38);for(let k=0;k<4;k++)add('mesh',9.5+k*3.05,8.6)
   if(r()<.3)park('heli',24,40,0)
  }else if(z==='Solar farm'){
   for(let row=0;row<6;row++)for(let col=0;col<4;col++)add('solar',11+col*8.6,10.5+row*5.4)
  }else if(z==='Training ground'){
   for(let k=0;k<5;k++)add('sandbag',...spot());for(let k=0;k<3;k++)add('target',36+r()*3,10+k*8)
   if(r()<.5)add('ramp',20,30)
  } // Moving trains are rendered by happenings.js.
 }else if(med){
  const ci=mod(i,3),cj=mod(j,3),mid=ci===1&&cj===1,spot=()=>[9+r()*30,9+r()*30]
  if(z==='Castle'){
   if(mid){add('keep',24,24);for(const [u,v] of [[13,13],[35,13],[13,35],[35,35]])add('turret',u,v);add('banner',24,nearKerb(2.65),Math.floor(r()*4))}
   else{
    // the curtain wall along the area's outside, two lengths a side (the roads go through its gaps), a turret at
    // each outer corner; a wall running north-south is the same wall turned (its footprint too)
    const vw=u=>{for(const v of [16,32]){const o=add('wall',u,v);o.w=2.4;o.l=12}},hw=v=>{for(const u of [16,32])add('wall',u,v)}
    if(ci===0)vw(10);if(ci===2)vw(38);if(cj===0)hw(10);if(cj===2)hw(38)
    if(ci!==1&&cj!==1)add('turret',ci===0?10:38,cj===0?10:38)
    if(r()<.5)add('banner',24+(r()-.5)*10,24+(r()-.5)*10,Math.floor(r()*4))
   }
  }else if(z==='Village'){
   // A VILLAGE STANDS BACK FROM THE ROAD, and how far back is measured from the kerb. These were at a
   // literal 14, 34 and 33 - 7.15 and 8.15 m behind the kerb of a 13.2 m carriageway - and the 19.8 m
   // one left them where they were, on top of the telegraph line city/verge.js runs 2.6 m behind the
   // kerb. tools/verge.mjs had to lower its bound on how complete that line is from 1.6 poles a chunk
   // to 1.5 because of this and the two layouts below, and wrote down that "the real fix is for the
   // hand-composed village layouts to be placed off the ROAD rather than off the chunk". This is that.
   {const o=offPoleLine(8);for(let k=0;k<2;k++)add('tudor',k?48-o:o,15,Math.floor(r()*4)).dir=0
    add('tudor',48-o,33,Math.floor(r()*4)).dir=1}
   for(let k=0;k<2;k++)add('stall',12+k*5,31,Math.floor(r()*4));add('well',20,38);add('banner',nearKerb(2.15),24,Math.floor(r()*4))
  }else if(z==='Fields'){
   for(let k=0;k<3;k++)if(r()<.6)add('hay',...spot());for(let n=0;n<5;n++)add('fence',10+n*3.1,40)
  }else if(z==='Oak wood'){
   for(let k=0;k<9;k++)add(r()<.12?'boulder':'oak',...spot())
  }else{
   if(r()<.5)park('boat',24,12+r()*24,r()<.5?0:Math.PI,wetChan)
  }
 }else if(bamb){
  // THE BAMBOO FOREST. What stands in each of the five places, and why it is not the same thing five
  // times over - the zone list above says what each place IS; this is what you actually drive past.
  const ci=mod(i,3),cj=mod(j,3),spot=()=>[9+r()*30,9+r()*30]
  if(z==='Bamboo grove'){
   // A CORRIDOR. Nine stands, and they are pushed out to the sides rather than scattered over the
   // whole chunk, so the road reads as a cut through a wood instead of a clearing with canes in it:
   // two ranks either side of the carriageway at 9-19 m and 29-39 m, which is clear of the 6.6 m
   // verge and never in the middle 10 m. The shrubs are forest-floor planting and the woodpile is cut
   // cane stacked where somebody felled it - the things that tell you a wood is worked and old.
   for(let k=0;k<9;k++){
    const near=k%2===0, u=near?9+r()*10:29+r()*10, v=8+k*3.8+r()*2
    add('bambooStand',u,v,Math.floor(r()*4))
   }
   for(let k=0;k<2;k++)if(r()<.7)add('shrub',...spot())
   if(r()<.45)add('woodpile',...spot())
   if(r()<.3)add('boulder',...spot())
  }else if(z==='Misty terraces'){
   // WORKED WATER. The steps themselves are ground (ground.js paints the risers and the flooded
   // treads), so what stands here is what a worked terrace has standing on it and a wood does not:
   // somebody's scarecrow over the crop, a lantern at the head of the path, and cane only along the
   // top edge where the slope is too steep to flood. Deliberately the emptiest zone of the five -
   // the terraces are meant to be something you SEE ACROSS, and a prop every ten metres closes that.
   add('scarecrow',13+r()*8,30+r()*8)
   if(r()<.55)add('scarecrow',30+r()*6,15+r()*6)
   add('stoneLantern',farKerb(0.95),24+(r()-.5)*8)
   for(let k=0;k<3;k++)add('bambooStand',10+k*13+r()*3,41,Math.floor(r()*4))
   if(r()<.35)add('trough',27,20)
  }else if(z==='Tea village'){
   // WHERE PEOPLE LIVE. Two tea houses facing the road and a third across the yard, the way the
   // village zones in every other family here are laid out (Gingerbread town, Snow village, Village)
   // - that similarity is the point: a settlement reads as a settlement. What makes it THIS one is
   // the lantern-lit approach and the clipped tea rows behind the houses rather than fields. A tea
   // bush IS a clipped shrub, so the row is `shrub` and not a model of its own.
   for(let k=0;k<2;k++)add('teaHouse',15+k*19,16,Math.floor(r()*4)).dir=0
   add('teaHouse',25,34,Math.floor(r()*4)).dir=1
   for(const v of [14,24,34])add('stoneLantern',8.4,v)
   for(let k=0;k<4;k++)add('shrub',11+k*7.4,42)
   if(r()<.6)add('bambooStand',farKerb(1.15),38,Math.floor(r()*4))
   add('well',38,16)
  }else if(z==='Karst pillars'){
   // BARE ROCK. One tower in the middle chunk of each 3 x 3 area and smaller ones round it - the
   // same arrangement the Volcano and the Castle use for their one big thing, so the area has a
   // centre you drive towards. The pines on their shoulders are real pines, which is what makes this
   // zone read as wooded from the next valley (city/distance.js TREED).
   //
   // IT USED `crag` AND `butte` AND THAT WAS WRONG ON SCREEN. Both are the right SHAPE and both are
   // coloured for the biome they were drawn for - crag is the ash plain's black rock, butte is the
   // desert's red mesa - so the valley came out full of black and orange towers with every check in
   // this repository green, because none of them looks at colour in context. Reuse is still the rule;
   // this is the exception the rule allows for, and it was only ever going to be found by looking.
   if(ci===1&&cj===1){const t=add('karstTower',24,24);t.h=22+r()*9}
   for(let k=0;k<3;k++){const o=add('karstTower',...spot());o.h=13+r()*8}
   for(let k=0;k<3;k++)add('pine',...spot())
   for(let k=0;k<2;k++)if(r()<.6)add('boulder',...spot())
   if(r()<.5)add('bambooStand',...spot(),Math.floor(r()*4))
  }else{
   // THE CHANNEL. Cane down both banks, a skiff moored at one of them, a lantern at the bridgehead
   // where the road goes over - the same job the staithes do on the medieval river and the quays on
   // the Grand canal: something standing AT the water, so a river chunk is not two roads and a gap.
   for(let k=0;k<4;k++)add(k%2?'bambooStand':'shrub',k%2?9+r()*4:35+r()*4,10+k*9,Math.floor(r()*4))
   if(r()<.65)park('boat',r()<.5?14:34,14+r()*20,r()<.5?0:Math.PI,wetChan)
   add('stoneLantern',r()<.5?10.4:37.6,7.4)
  }
 }else if(candy){
  const spot=()=>[9+r()*30,9+r()*30]
  if(z==='Gingerbread town'){
   {const o=offPoleLine(10);for(let k=0;k<2;k++)add('ginger',k?48-o:o,16,Math.floor(r()*4)).dir=0}
   add('ginger',24,33,Math.floor(r()*4)).dir=1
   for(let k=0;k<3;k++)add('gumdrop',...spot(),Math.floor(r()*5));add('candycane',nearKerb(1.75),24);add('candycane',farKerb(1.75),24)
  }else if(z==='Lollipop forest'){
   for(let k=0;k<8;k++){const t=r();add(t<.45?'lollipop':t<.75?'cotton':'candycane',...spot(),Math.floor(r()*5))}
   if(r()<.5)add('gumdrop',...spot(),Math.floor(r()*5))
  }else if(z==='Cupcake hills'){
   add('cupcake',20+r()*6,20+r()*6,Math.floor(r()*4));if(r()<.5)add('cupcake',35,35,Math.floor(r()*4))
   for(let k=0;k<2;k++)add('gumdrop',...spot(),Math.floor(r()*5));if(r()<.3)add('ramp',10,32)
  }else if(z==='Ice cream park'){
   for(let k=0;k<4;k++)add('icecream',...spot(),Math.floor(r()*5));for(let k=0;k<2;k++)add('lollipop',...spot(),Math.floor(r()*5))
  }else{
   if(r()<.5)park('boat',24,12+r()*24,r()<.5?0:Math.PI,wetChan)
   for(let k=0;k<2;k++){const [u,v]=spot();if(u>12&&u<36)continue;add('candycane',u,v)}
  }
 }else if(volc){
  const ci=mod(i,3),cj=mod(j,3),mid=ci===1&&cj===1,spot=()=>[9+r()*30,9+r()*30]
  if(z==='Volcano'){
   if(mid)add('volcano',24,24,0)
   else{for(let k=0;k<3;k++)add(r()<.5?'basalt':'spike',...spot());if(r()<.5)add('vent',...spot())}
  }else if(z==='Lava fields'){
   pond=r()<.45
   for(let k=0;k<3;k++){const [u,v]=spot();if(pond&&Math.hypot(u-24,v-24)<12)continue;add(r()<.6?'basalt':'spike',u,v)}
   if(r()<.6)add('vent',...spot())
  }else if(z==='Ash plains'){
   // A weathered escarpment on one side, a driveable gap through the middle.
   const layout=mix(seed,i,j),side=layout%2?1:-1
   const ridge=7+mix(seed,Math.floor(i/2),Math.floor(j/2))%13
   for(let k=0;k<5;k++){
    if(k===2&&(layout&4)||k===0&&(layout&8)||k===4&&(layout&16))continue
    const u=24+side*(7+r()*4),v=11+k*6.5
    const rock=add('crag',u,v)
    rock.h=ridge*(.38+.62*Math.sin(k*.74+r()*.5))*(.78+r()*.33)
    rock.w=5+r()*2;rock.l=5.8
   }
   for(let k=0;k<6;k++){
    const u=24-side*(6+r()*8),v=10+k*5.5
    add(k%3?'basalt':'deadtree',u,v,Math.floor(r()*4))
   }
   if(layout%5===0)add('sign',24+side*15.6,11)
   if(r()<.5)for(let k=0;k<4;k++)add('coin',23,12+k*5)
   for(let k=0;k<2;k++)if(r()<.6)add('vent',...spot())
   if(r()<.25)add('ramp',23,25)
  }else if(z==='Obsidian field'){
   for(let k=0;k<6;k++)add('spike',...spot(),Math.floor(r()*4))
   // Volcanic glass is lava that cooled fast, and this was the only zone of the six volcanic ones with
   // no steam in it at all. The vent and its plume already existed - game.js sprays off any 'vent' -
   // and were simply never placed here. Fewer than the ash plains get: a glass field is older ground.
   if(r()<.55)add('vent',...spot())
  }else{
   for(let k=0;k<2;k++){const [u,v]=spot();if(u>11&&u<37)continue;add('basalt',u,v)}
  }
 }else if(wind){
  const spot=()=>[9+r()*30,9+r()*30]
  if(z==='Canal town'){
   // a canal across the middle (east-west), a footbridge over it, narrow gabled houses both sides facing the water
   canal=true;add('footbridge',24,24)
   for(let k=0;k<5;k++){if(k===2)continue;const u=10+k*7;add('gable',u,14.5,Math.floor(r()*6)).dir=1;add('gable',u,33.5,Math.floor(r()*6)).dir=0}
   if(r()<.5)park('boat',13,24,Math.PI/2,wetChan)
  }else if(z==='Windmills'){
   add('windmill',18+r()*4,18+r()*4,Math.floor(r()*4));if(r()<.45)add('windmill',34,34,Math.floor(r()*4))
   for(let k=0;k<2;k++)if(r()<.6)add('cow',...spot(),Math.floor(r()*4))
  }else if(z==='Polder farm'){
   add('farmhouse',20,17,Math.floor(r()*4)).dir=0
   for(let n=0;n<4;n++)add('hay',33+n%2*3,30+n*1.9);for(let n=0;n<6;n++)add('fence',9.5+n*3.1,28)
   for(let k=0;k<3;k++)add('cow',10+r()*14,31+r()*8,Math.floor(r()*4))
   add('trough',27,28);add('scarecrow',11,22)
  }else if(z==='Tulip fields'){
   if(r()<.25)add('windmill',36,12,Math.floor(r()*4))
  }else{
   // the grand canal: boats moored along it
   if(r()<.6)park(r()<.7?'boat':'jetski',24,12+r()*24,r()<.5?0:Math.PI,wetChan)
  }
  // Mud wallows, where the polder's cattle have stood in the same wet hollow until the grass gave up
  // (city/models-groundcover.js). Only in the two zones that actually keep cattle - a wallow in a
  // tulip field is a hole in a flower bed - and placed AFTER everything above so the rng stream the
  // rest of this zone was built from is untouched.
  if(z==='Windmills'||z==='Polder farm')for(let k=0;k<2;k++)if(r()<.7)add('mudWallow',...spot())
 }else if(snow){
  const spot=()=>[9+r()*30,9+r()*30]
  if(z==='Snow village'){
   // two or three log cabins facing the roads, snowmen, a woodpile, a lamp
   const n=r()<.5?2:3
   for(let k=0;k<n;k++){const o=offPoleLine(10),u=k===2?24:k?48-o:o,v=k===2?33:16
    add('cabin',u,v,Math.floor(r()*4)).dir=k===2?1:0}
   add('snowman',...spot(),Math.floor(r()*4));if(r()<.6)add('snowman',...spot(),Math.floor(r()*4))
   add('woodpile',38,26).snow=true;dress('lamp',23.6,nearKerb(1.22));if(r()<.4)add('sled',...spot())
  }else if(z==='Frozen lake'){
   // ice in the middle of each chunk (a snowy bank round it), huts out on it, a snowman on the shore
   for(let k=0;k<1+Math.floor(r()*2);k++)add('hut',14+r()*20,14+r()*20,Math.floor(r()*4))
   if(r()<.5)dress('snowman',nearKerb(1.65),nearKerb(1.65)+r()*30,Math.floor(r()*4))
  }else if(z==='Ski hill'){
   // a ski lift up the middle, snowy pines either side, a ski jump
   for(const v of [10,24,38])add('skilift',24,v)
   for(let k=0;k<4;k++)add('snowpine',r()<.5?10+r()*6:32+r()*6,9+r()*30)
   add('ramp',36,22)
  }else{
   // snowy pines (and the frozen river's banks)
   const n=z==='Frozen river'?3:9
   for(let k=0;k<n;k++){const [u,v]=spot();if(z==='Frozen river'&&u>11&&u<37)continue;add(r()<.12?'boulder':'snowpine',u,v)}
   // the split erratic: a block the ice carried here and dropped on ground it does not match, so it
   // belongs in the country the ice came through and nowhere else
   if(r()<.3){const [u,v]=spot();if(!(z==='Frozen river'&&u>11&&u<37))add('erratic',u,v)}
   // a frozen tarn among them - a pool in a rock bowl, iced over (city/models-alpine.js). Low enough
   // to drive across, which is why it is placed with no `mat` and so is not something you hit.
   // WATER ONLY LIES WHERE THE GROUND HOLDS IT. An item sits at the ground height under its own
   // middle, so a 7 m plate of ice dealt onto a hillside is a shelf hanging off the slope - and
   // 'Mountain' is one of the zones this branch dresses, where the ground can fall away faster than
   // the plate is wide. So four spots are drawn and the tarn takes the first one that is a hollow,
   // measured across its own footprint. Four rather than one so a steep chunk can still have a tarn
   // on the one flat bench in it, and a fixed four so the chunk's random stream does not shift.
   const tarn=[0,1,2,3].map(()=>[13+r()*22,13+r()*22]),G=(a,b)=>groundAt(seed,x+a,y+b)
   const hollow=tarn.find(([u,v])=>Math.abs(G(u-4,v)-G(u+4,v))<1.1&&Math.abs(G(u,v-4)-G(u,v+4))<1.1)
   if(hollow&&r()<.7)add('frozenPool',hollow[0],hollow[1])
   if(r()<.3)add('snowman',...spot(),Math.floor(r()*4))
  }
  // Snow drifts, in every snow zone - what the wind banks against whatever is standing in its way
  // (city/models-groundcover.js). Not on the ice: a drift needs something to pile against, and a
  // frozen lake is the one place in the snow with nothing standing on it. Placed AFTER everything
  // above so the rng stream the rest of this zone was built from is untouched.
  if(z!=='Frozen lake')for(let k=0;k<3;k++)if(r()<.7)add('snowDrift',...spot())
 }else if(desert&&z!=='Dry lake'){
  const ci=mod(i,3),cj=mod(j,3),mid=ci===1&&cj===1,spot=()=>[9+r()*30,9+r()*30]
  if(z==='Pyramids'){
   // the great pyramid in the middle; round it smaller ones, or obelisks in pairs, columns and fallen blocks
   if(mid)add('pyramid',24,24,0)
   else if(r()<.5){add('minipyramid',24+(r()-.5)*5,24+(r()-.5)*5,0);for(let n=0;n<2;n++)add('ruin',...spot())}
   else{for(const s of [-1,1])add('obelisk',24+s*6,24);for(let n=0;n<4;n++)add(r()<.5?'column':'ruin',...spot())}
   if(r()<.5)add('cactus',...spot())
  }else if(z==='Western town'){
   // a street of false-fronted buildings facing the road, boardwalks in front, a water tower, barrels, a well
   const face=r()<.5
   for(const k of [0,1]){
    const u=16+k*16,v=face?15:33
    add('saloon',u,v,Math.floor(r()*4)).dir=face?0:1;add('deck',u,face?v-6.2:v+6.2);add('hitch',u,face?v-7.9:v+7.9)
   }
   if(r()<.5)add('watertower',38,face?36:12);else add('well',38,face?36:12)
   for(let n=0;n<3;n++)add('barrel',10+r()*3,face?33+n*1.2:12+n*1.2)
   if(r()<.35)park('moto',30,face?38:9,Math.PI/2)
  }else if(z==='Oasis'){
   // the pond in the middle chunk, palms round it, tents and a well about
   if(mid){pond=true;for(let n=0;n<9;n++){const a=n*.7+r()*.3;add('palm',24+Math.cos(a)*14.5,24+Math.sin(a)*14.5,n)}}
   else{for(let n=0;n<4;n++)add('palm',...spot(),n);add('tent',...spot(),Math.floor(r()*4));if(r()<.5)add('tent',...spot(),Math.floor(r()*4));if(r()<.4)add('well',...spot())}
  }else if(z==='Canyon'){
   // red rock: a mesa or two, a tall butte, boulders
   if(r()<.7)add('mesa',20+r()*6,19+r()*8);if(r()<.5)add('butte',35,34);else add('boulder',35,34)
   for(let n=0;n<2;n++)add('boulder',...spot())
  }else{
   if(z==='Dry wash'&&mix(seed,i,j)%5===0){
    add('roadsideInn',24,29)
    add('cactus',11,16);add('barrel',32,21);add('tumbleweed',20,16)
   }else{
   // dune sea and dry wash: cacti, rocks, tumbleweeds rolling about
   const n=z==='Dry wash'?2:4
   for(let k=0;k<n;k++)add(r()<.6?'cactus':'boulder',...spot())
   // the shale shelf: bedded rock the weather has cut back into a staircase, which is what the dry
   // washes are full of and what the dune sea shows wherever the sand has blown off it
   if(r()<.45)add('shalestep',...spot())
   for(let k=0;k<2;k++)if(r()<.6)add('tumbleweed',...spot())
   if(z==='Dune sea'&&r()<.3)add('ramp',26,25)
   }
  }
 }else if(coast){
  for(let n=0;n<4;n++){
   add('palm',10.1+n%2*1.1,10+n*8.74);add('shrub',11+n%2,11.6+n*8.74);add('palm',37.4,12+n*7.3)
   for(let yy of [6.44,41.56])add('rail',17.3+4.6*n,yy)
  }
  for(let n=0;n<3;n++){add('umbrella',15+r()*1.8,12+n*10,(n+Math.abs(j))%4);add('umbrella',32-r(),16+n*9.4)}
  dress('bin',nearKerb(1.33),20)
  if(r()<.6){add('dock',16.6,27);park('boat',23.2,27,r()<.5?0:Math.PI);if(r()<.6)park('jetski',20.6,31.5,r()<.5?0:Math.PI)}
  else if(r()<.55)park('jetski',20.4,12+r()*22,r()<.5?0:Math.PI)
 }else if(landmark(seed,i,j,z)==='market'){
  // THE TWO ROWS OF STALLS STAND BEHIND THE KERB. They were at a literal 13 and 35, which is 6.15 m
  // behind the kerb of a 13.2 m carriageway - the same line the market's own street trees take, which
  // are measured off the building line and so moved when the carriageway did. The stalls did not, and
  // a 19.8 m carriageway puts the traffic signal pole (city/roads.js, kerb + 1.45) 1.4 m INSIDE the
  // first stall of each row: 185 of them. Off the kerb they keep the trees' company at any width.
  for(const u of [nearKerb(6.15),farKerb(6.15)]){
   for(let k=0;k<4;k++)add('stall',u,12+k*6.5)
   add('banner',u,37)
   for(const v of [14,33])add('oak',u<24?bldg().face-.8:48-bldg().face+.8,v)
  }
  for(let k=0;k<5;k++)add('coin',24,14+k*5)
  add('ramp',24,31)
 }else if(z==='Orchards'){
  add('barn',18,18);add('tower',35,31)
  for(let n=0;n<5;n++){add('fence',12+n*3.1,26);add('hay',34.7,12+n*2.26)}
  // THE TROUGH IS OFF THE TELEGRAPH LINE. At u=10 it sat on the pole spot city/verge.js takes at
  // u=EDGE+2.6=9.2, v=36 - and verge.js skips a pole whose footprint is occupied, so seventeen
  // Orchards chunks lost one and the line went short (tools/verge.mjs: "the lines are too short").
  // A pole missing out of a run is the one thing that check exists to catch, and a cattle trough is
  // not worth a gap in the wire. Moved in to the field, which is where cattle drink anyway.
  add('scarecrow',28,19);add('trough',16,33)
  for(let k=0;k<3;k++)for(let m=0;m<2;m++)add('oak',bldg().face+1+k*5,31+m*5)
 }else if(rural&&landmark(seed,i,j,z)==='racetrack'){
  // a kart track (roads.js raceTrack: the oval as a road): tyre walls round its infield, a grandstand along the far
  // straight, the start gantry over the near one, flags (game.js times your laps)
  for(const [u,v] of raceTrack(3.9).filter((p,k)=>k%2===0))add('tires',u,v,0)
  const gs=add('grandstand',24,farKerb(2.25),0);gs.dir=0
  add('startline',24,17,0);for(const u of [9,39])add('flag',u,37,Math.floor(r()*4))
 }else if(rural&&landmark(seed,i,j,z)==='haunted'){
  // the haunted house: the dark mansion, a graveyard out front behind an iron fence, dead trees
  add('haunted',24,28);for(let k=0;k<5;k++)add('grave',11+k*2.3,15.5+(k%2)*1.5);for(let k=0;k<3;k++)add('grave',31+k*2.4,15+(k%2)*1.4)
  for(const u of [12,18,30,36])add('ironfence',u,10);add('deadtree',10,37);add('deadtree',38,38)
 }else if(rural){
  // (the dry lake keeps a strip down the middle clear: its airstrip, a plane parked on it now and then)
  const strip=z==='Dry lake',pad=!strip&&r()<.3
  // WHAT STANDS IN OPEN COUNTRY, AND WHETHER A CAR CAN GET PAST IT.
  //
  // Robert: "prioritize adding in large open relatively flat nature areas with lots of wild life and
  // trees to make escaping cops easier once you get outside the city".
  //
  // A pine is wood and city/game.js's material table lets a car through it. A boulder is stone, which
  // that table makes UNSHIFTABLE: it stops a cruiser dead at any speed. One draw in six here was a
  // boulder, in every rural zone there is, and measured over seed 413 outside the city box a boulder
  // was the second commonest thing that ended a straight drive across country - 254 of about 1,800
  // stops, behind only ground too steep to climb and ahead of water.
  //
  // `rough` is read off WHAT KIND OF COUNTRY THIS IS rather than off its name, and the classification
  // already exists: city/groundcover.js countryOf() is the table the ground under the wheels is
  // painted from, and it knows every zone in the world. Bare rock and lava keep their boulders,
  // because a boulder field is what that country IS. Grass and woodland get an erratic now and then,
  // and the draws that were boulders become trees - the same number of things standing in the same
  // places, with the one difference that you can drive through them.
  //
  // AND IN REAL COUNTRY THE TREES GET THE WHOLE BLOCK, not the middle of it. The scatter started at
  // the building line
  // (face + 1.2 = 18.2 m in) because it shares its door with the street furniture, which leaves an
  // 11.5 m square of plantable ground in the middle of a 48 m chunk - everything else is carriageway,
  // kerb, pavement and verge. In open country there is no shopfront for the pavement to serve: the
  // trees stand right up to the back of it, 19.1 m across instead of 11.5, which is 2.75 times the
  // ground. That is what pays for a 5 x 5 scatter instead of 4 x 4 - 25 spots over 19.1 m are 4.4 m
  // apart where 16 over 11.5 m were 3.5 - so the country gets about six more trees a chunk AND stops
  // crowding its own scatter. The pavement itself stays clear (tools/footway.mjs) and so does
  // city/verge.js's telegraph line, whose poles stand at ROAD_EDGE + 2.6 = 12.5 m, in front of this.
  //
  // `wild` is woodland and grazing - countryOf's own two words for country that grows things - and
  // NOT every zone this branch dresses. 'The Heights' is rural to the generator and a hillside of
  // houses to countryOf, so it keeps the 4 x 4 inside its building line: a housing district does not
  // want pines in its verge, and it is 1,566 chunks of the tree census, where every extra tree is
  // also an extra one on the horizon (city/horizon.js stands 2 + round(grows*0.55) of them per
  // distant chunk off city/distance.js TREED).
  const cover=countryOf(z), rough=cover==='rock'||cover==='volcanic', wild=cover==='wood'||cover==='open'
  const rocks=rough?.17:.028
  const grid=wild?5:4, GROW=wild?TERRAIN.kerb+TERRAIN.footway:bldg().face+1.2
  for(let k=0;k<grid;k++)for(let m=0;m<grid;m++){
   const mid=k===(grid>>1)&&m===(grid>>1)
   if(r()<.35||mid||strip&&k===(grid>>1)||pad&&(k===(grid>>1)||k===(grid>>1)-1)&&(m===(grid>>1)||m===(grid>>1)-1))continue
   // THE OPEN-COUNTRY SCATTER GOES THROUGH THE SAME DOOR AS THE STREET FURNITURE. Four by four points
   // across the block, each jittered, and nothing ever asked whether two of them had landed on each
   // other. That was survivable while the block was 18.1 m across and the points 5.43 m apart; the
   // 19.8 m carriageway leaves 11.5 m and puts them 3.46 m apart, which is less than the 2.7 m width of
   // a boulder plus the jitter, so pines started standing inside boulders SEVENTEEN TIMES as often -
   // 7 of them in this window before the widening and 124 after, and cacti 10 and 23. dress() moves
   // the one that landed off the box it is in, and drops it where there is nowhere to stand, so the
   // scatter thins where the block is tight instead of piling up.
   const sp=(n,f)=>GROW+n*((48-2*GROW)/(grid-1+.34))+f*2.8
   const tree=dress(r()<rocks?'boulder':z==='Dry lake'?'cactus':'pine',sp(k,r()),sp(m,r()))
   if(!tree)continue
   if(tree.type==='pine'){
    tree.h=5.4+tree.style*(z==='Pine forest'?.78:.36)
    if(z==='Pine forest'&&!tutorial(i,j)){
     const grove=hash(seed,Math.floor(i/3),Math.floor(j/3))>>>8
     if(grove%3===1){tree.grove='redwood';tree.h=19+tree.style*1.3}
     if(grove%3===2){tree.grove='amber';tree.style%=6;tree.h=8+tree.style}
    }
   }
  }
  // (a plane only where it can take off: the strip faces north, so two more chunks of the dry lake ahead of it - one
  //  parked by the lake's top edge flew into whatever stood beyond, a haunted house, the forest)
  if(strip){add('strip',26,24);if(r()<.5&&zone(seed,i,j+1)==='Dry lake'&&zone(seed,i,j+2)==='Dry lake')park('plane',26,12,0)}
  else if(pad){add('helipad',24,24);park('heli',24,24,r()*6.283)}
  else add('ramp',26,25)
 }else{
  const lm=landmark(seed,i,j,z)
  if(lm==='alley'){
   // clear of the footway, but no further in: the alley down the middle is the whole point of this
   // landmark, and metro.mjs walks it. The pair stands FORWARD of the building line, so plotRoom is
   // told where their near faces are rather than assuming the usual one - the same two lines, no
   // second copy of the arithmetic, and this landmark's alley is held to ALLEY() like every other.
   const ain=TERRAIN.kerb+TERRAIN.footway, al=ain+bldg().room/2
   for(const u of [al,48-al])for(const v of [al,48-al]){
    const o=add(v<24?'shop':'office',u,v,Math.floor(r()*8))
    // ...and the plot is still the ORDINARY plot. plotRoom says the most this chunk can afford,
    // which out here - the pair stands 2.6 m further forward than usual, so there is 19.1 m between
    // the building lines instead of 13.9 - is 7.17 m. Taking it would grow the shop and close this
    // landmark's alley from 9.4 m to the 4.8 m minimum, and the alley down the middle is the whole
    // point of the thing. The two clamps together: never bigger than a city plot, never so big that
    // the alley beside it closes.
    const ar=Math.min(plotRoom(seed,x,y,0,v,ain),plotRoom(seed,x,y,1,u,ain))
    o.w=Math.min(o.w,bldg().room,ar);o.l=Math.min(o.l,bldg().room,ar)
    o.x+=(u<24?-1:1)*(bldg().room-o.w)/2;o.y+=(v<24?-1:1)*(bldg().room-o.l)/2
    dress('bin',u,24)
   }
   for(const v of [12,24,36])add('coin',24,v)
  }else if(lm==='terminal'){
   for(const v of [12,18,32,38]){
    add('container',14,v)
    if(v!==32)add('container',34,v)
   }
   add('crane',36,32)
   for(let k=0;k<4;k++)add('crate',11+k*1.5,28)
   add('ramp',24,27)
   for(let k=0;k<3;k++)add('coin',24,12+4*k)
  }else if(lm==='lighthouse'){
   add('beacon',31,29)
   add('diner',16,16)
   for(const u of [12,37])for(const v of [9,38])add('palm',u,v)
   for(let k=0;k<4;k++)add('umbrella',12+3*k,34)
   park('moto',29,12)
  }else if(lm==='policehq'){add('policehq',24,30);park('patrol',13,14,0);park('patrol',19,14,0);add('flag',37,13)}
  // A fire station and a hospital both fly a flag, and until now only the police station and the
  // school did - which is why a sweep found 10 flags in 3721 chunks, one every 372. The cloth
  // ripples now (happenings.js), so it is worth being somewhere you will actually pass.
  else if(lm==='firehall'){add('firehall',24,30);park('truck',16,14,0);add('flag',37,13)}
  else if(lm==='hospital'){add('hospital',24,30);for(const u of [14,24,34])add('repair',u,13.5);park('van',36,17,0);add('flag',38,14)}
  else if(lm==='school'){add('school',24,30);park('van',14,14,0);add('flag',37,13)}
  else if(lm==='gas'){add('canopy',20,18);for(const u of [15,20,25])add('pump',u,18);add('mart',33,32);add('pricesign',37,12)}
  else if(lm==='construction'){add('crane',35,14);add('scaffold',20,30);add('girders',36,33);add('ramp',29,15);for(let k=0;k<3;k++)add('cone',10+k*1.6,22)}
  else if(lm==='parkade')add('parkade',24,24)
  // A TOWER STANDS ON ITS OWN BLOCK, which on a bent block is not the middle of the chunk.
  //
  // alignBlock (city/alignment.js) projects a chunk's items onto the curved street lattice, and on a
  // skyscraper, racetrack or haunted-house chunk it deliberately leaves everything but the street
  // furniture where it was built - "keep structures with their own local floor system rigid", which a
  // tower with a lift, a stairwell and a roof deck inside it certainly is. So the tower stayed at the
  // middle of the chunk while its own junction's traffic signals, street signs and trees were bent up
  // to 3.6 m along the lattice, and the two ended up in different places. On a 13.2 m carriageway the
  // signal poles stood 12.4 m from the chunk centre against the tower's 11 m half width and the 1.4 m
  // of slack absorbed it; on a 19.8 m one they stand at 11.6 m, and 50 signs and signal poles ended up
  // INSIDE THE TOWER, up to 2.05 m in (tools/planted.mjs). The signals come from city/roads.js and the
  // exemption from city/alignment.js, so neither end of that is this file's to change - but WHERE THE
  // TOWER STANDS is, and the answer is not to bend it: it is TRANSLATED, rigidly, by what the
  // projection does to its own centre, exactly as alignBlock itself translates a secret launch lane as
  // a unit. Nothing inside it moves relative to anything else inside it, and it now stands on the block
  // its own street corners are on. (roofOf's items carry `roof`, which alignBlock skips for the same
  // reason, so they are translated with it here.)
  else if(lm==='skyscraper'){const o=add('skyscraper',24,24,Math.floor(r()*4));o.h=44+mix(seed,i,j)%13*4
   const roof=roofOf(seed,o);items.push(...roof)
   // ONE SHIFT, TAKEN AT THE TOWER'S OWN MIDDLE. Averaging it over the footprint's four corners and
   // its centre was tried and is not the lever: the worst residual moved from 0.19 m to 0.16 m, because
   // what is left is not an error in the shift - it is that a 22 m square cannot agree with four
   // junctions that the lattice bends by four different amounts. One chunk in the 54,723 this is swept
   // over still has a pole 0.19 m inside a tower, recorded in tools/planted.mjs with its reason.
   const [px,py]=project(seed,o.x,o.y),dx=px-o.x,dy=py-o.y
   for(const q of [o,...roof]){q.x+=dx;q.y+=dy}
   // A third of the towers fly one in the plaza. A third rather than all of them: a flag on every
   // single office block is a parade, and the skyscraper is the commonest landmark in the game
   // (141 of them in a 3721-chunk sweep) so all of them would be a flag every 26 chunks.
   // (and the flag stands in the tower's own plaza, so it is translated with it - left behind, 8 of
   //  them ended up inside the tower that had moved out from under them)
   if(mix(seed^0xf1a9,i,j)%3===0){const f=add('flag',38,12);f.x+=dx;f.y+=dy}}
  // THE YARD FURNITURE GOES IN AFTER ALL FOUR PLOTS, not between them. A garden fence and a yard's
  // dumpster stand in the GAP between the rows, so the thing they most need to miss is the building in
  // the next row - and placed inside the k/m loop the back row did not exist yet when the front row's
  // were put down. Three dumpsters ended up inside the depot behind them that way, and dress() could
  // not see it coming because the depot was not there to see.
  else{const yard=[]
  for(let k=0;k<2;k++)for(let m=0;m<2;m++){
   // Where the street-facing 2x2 stands is worked out from the street section (terrain.js) instead of
   // being typed in, so widening the footway moves the BUILDINGS back rather than the pavement being
   // quietly trimmed to clear them. The block gets what the pavement leaves, and each building is
   // clamped to it below - which is why a city shop is 9.6 m across now and not 12.
   const u=bldg().at+k*bldg().step,v=bldg().at+m*bldg().step,first=i===-1&&j===-1&&k&&m,second=i===-1&&j===0&&k&&!m
   let type=first?'diner':second?'shop':z==='Freight yards'?'depot':z==='Downtown'&&r()<.69?'office':z==='Old town'?'house':'shop'
   // A VACANT LOT IS DRESSED OFF THE LOT. The broken shop window, the dumpster and the two crates were
   // at a typed -4, +3, +3 from the plot centre, which fitted inside the 8.47 m plot of a 13.2 m
   // carriageway and hangs out of the 5.17 m plot of a 19.8 m one - the pane ended up 1.4 m out in the
   // planted verge, where the street tree stands, which is 1,121 of the trees tools/planted.mjs found
   // standing inside something. Off `room` they stay on their own lot at any width.
   // AND THE FOUR PIECES SAY WHICH LOT THEY ARE ON. city/civic.js turns a vacant lot into a courtyard
   // and used to recognise one by counting the solid items within 6 m by 5 m of a point 4 m behind the
   // broken pane: a box of numbers, which is only a lot while the lot is 8.47 m square. At 5.17 m the
   // street tree in the verge falls inside that box too, so the count came to five instead of four and
   // EVERY court in the world stopped being built - 0 of the 4 kinds, and six models (basin, gardenBed,
   // parasol, planterRow, playset, roseArch) that the catalogue names and the world never placed.
   // The lot tag names the plot, so civic.js asks WHICH LOT instead of WHAT IS NEARBY.
   if(!first&&!second&&r()<.22){const q=bldg().room/2,lot=u+','+v
    for(const o of [add('glass',u,v-q+.2),add('dumpster',u+q-1.2,v),
     add('crate',u-q+.8,v+q-.8),add('crate',u-q+2.3,v+q-.8)]){o.lot=lot;o.lotU=u;o.lotV=v}
    continue}
   // Retain the back row of homes, with family businesses on the street.
   if(!first&&!second&&!tutorial(i,j)&&!lm&&m===0){
    const lot=mix(seed^0x51,i,j)
    if(z==='Old town'&&(k===lot%2||lot%4===0)||z==='Freight yards'&&k===lot%2||z==='Downtown'&&k===lot%2)type='shop'
   }
   // nothing stands on the footway, whatever the size table says - and nothing fills the alley either
   lot(type,k,m,first?0:second?2:Math.floor(r()*11))
   // THE GARDEN FENCE AND THE YARD'S DUMPSTER STAND IN THE GAP BETWEEN THE ROWS, which is where a
   // front fence and a back-yard bin are. They were at a typed 6.3 m and 6.94 m in front of and behind
   // the plot - half of the 12.07 m row spacing a 13.2 m carriageway gave, give or take. The 19.8 m
   // carriageway spaces the rows 8.77 m, so both offsets reached straight through the gap and into the
   // building in the next row: 989 fences inside a shop, 587 inside a house, 183 dumpsters inside a
   // depot. Half the row spacing is the middle of the gap, and it is the middle of the gap at any width.
   // (the style each one would have drawn is drawn HERE, in the order it always was, and carried to the
   //  second pass: deferring the draw as well as the placement would shift every r() after it and deal
   //  the rest of the chunk a different hand, which is a different world for no reason)
   if(type==='house')for(let n=-1;n<=1;n++)yard.push(['fence',u+3.1*n,v-bldg().step/2,Math.floor(r()*11)])
   // A DEPOT'S DUMPSTER STANDS IN THE SERVICE ALLEY, on the depot's inward side, and that side is
   // chosen rather than typed. city/alignment.js alignBlock gives a depot - and nothing else in the
   // world - an extra clamp AFTER it projects it: "the two freight sheds share a narrow service alley,
   // preserve its clearance", which pushes the shed to at least 7.4 m from the chunk's centre line,
   // outward, by as much as 3 m. So a dumpster on the shed's OUTWARD side has the shed walk into it
   // after everything that could have seen it coming has run - six of them ended up inside their own
   // depot that way, and dress() below cannot catch it because the clamp happens later and is another
   // file's. On the inward side the clamp can only ever open the gap.
   if(type==='depot')yard.push(['dumpster',u+(u<24?3:-3),v+bldg().step/2,Math.floor(r()*11)])
  }
  for(const [t,u,v,st] of yard)dress(t,u,v,st)
  }
  {const t=TERRAIN.kerb+TERRAIN.footway+TERRAIN.verge*.5
   // mid-block, not on the corners: a tree at a corner stands in the cross street's footway
   for(let [u,v] of [[t,19],[48-t,29],[19,48-t],[29,t]])dress(z==='Sunset Strip'?'palm':'oak',u,v)}
  dress('bin',nearKerb(0.99),29);dress('hydrant',farKerb(1.25),31.6);dress('lamp',lm==='alley'||lm==='skyscraper'?18.5:23.6,nearKerb(1.22));dress('lamp',farKerb(1.38),21.1);dress('crate',bldg().at-1.1,24.1)
  if(r()<.3)park('moto',5.5,33,0)
  if(i===-1&&j===-1)for(let k=0;k<3;k++)dress('cone',farKerb(0.3),26.4+k*1.4)
  // the tutorial's three crates stand BEHIND THE FOOTWAY, not on it: 1.65 m behind the kerb was the
  // back of a 2.4 m pavement and is a third of the way across a 4.28 m one (tools/footway.mjs found
  // three crates standing on it). Off the footway's own width they are in the verge at any width.
  if(i===-1&&j===0)for(let k=0;k<3;k++)dress('crate',farKerb(TERRAIN.footway+0.75),14.8+k*1.52)
 }
 if(!rural){dress('sign',farKerb(0.7),farKerb(0.95));dress('sign',nearKerb(1.0),nearKerb(0.83))}
 if(i===0&&j===0||r()<.115&&j!==-1)add('ramp',2.72,24)
 const intro=i===0&&(j===0||j===-1)
 if(intro||r()<.56){
  const vertical=intro||r()<.5
  for(let k=0;k<3;k++){
   let along=intro?(j===0?11.5+k*3.55:46-k*3.35):10.6+k*3.24
   add('coin',vertical?2.72:along,vertical?along:-2.72)
  }
 }
 if(i===-1&&j===0||r()<.29)add('repair',32,2.74)
 if(i===0&&j===1||r()<.12)for(let k=0;k<3;k++)add('cone',5.64,17+k*1.8)
 // (desert chunks: their own ground tile - ground.js desertGround - and map colors)
 if(desert&&z!=='Dry lake')return {x,y,i,j,id,coast,rural,zone:z,items,desert:true,pond,key:z+(pond?'-pond':''),map:z==='Canyon'?'#c98b5a':'#d9b878',radar:z==='Canyon'?'#9a6a48':'#a98d5c'}
 if(mil)return {x,y,i,j,id,coast,rural,zone:z,items,mil:true,key:z,map:z==='Rail line'?'#8d8270':z==='Solar farm'?'#5d7896':'#9a9a6a',radar:z==='Rail line'?'#6e6658':'#707550'}
 if(med)return {x,y,i,j,id,coast,rural,zone:z,items,med:true,key:z+(z==='Fields'?mod(i+j,2):z==='Castle'&&mod(i,3)===1&&mod(j,3)===1?'m':''),map:z==='River'?'#2fa8cc':z==='Fields'?'#b8a35a':z==='Castle'?'#9c9686':'#6fa84e',radar:z==='River'?'#3996bd':'#5a7a48'}
 // (the bamboo forest: its own ground tile - ground.js bambooGround - and its own map colours. The
 //  terraces carry mod(i+j,2) in the key so two neighbouring terrace chunks get different painted
 //  tiles, the same trick the Tulip fields and the medieval Fields use to stop a worked slope tiling
 //  visibly. It changes only WHICH tread is the deep one - never where the water is. A terrace runs
 //  along the contour and the contour here runs with the river, so the steps are always across u, and
 //  groundSurface() and bambooGround() state those same two flooded bands rather than two of them.)
 if(bamb)return {x,y,i,j,id,coast,rural,zone:z,items,bamb:true,key:z+(z==='Misty terraces'?mod(i+j,2):''),map:z==='Stone bridge river'?'#2fa8cc':z==='Misty terraces'?'#8fc9a8':z==='Karst pillars'?'#b9bda8':z==='Tea village'?'#6b9a52':'#3f7a44',radar:z==='Stone bridge river'?'#3996bd':z==='Misty terraces'?'#6fa888':z==='Karst pillars'?'#8d9180':z==='Tea village'?'#4f7540':'#2f5c34'}
 if(candy)return {x,y,i,j,id,coast,rural,zone:z,items,candy:true,key:z+mod(i*3+j,3),map:z==='Chocolate river'?'#7a4a2a':'#ffb8d2',radar:z==='Chocolate river'?'#6b3f24':'#d98fb0'}
 if(volc)return {x,y,i,j,id,coast,rural,zone:z,items,volc:true,pond,key:z+(pond?'-pool':''),map:z==='Lava river'?'#ff7a2a':z==='Ash plains'?'#8a8686':'#4a4040',radar:z==='Lava river'?'#d8622a':z==='Ash plains'?'#6e6a6a':'#3b3232'}
 if(wind)return {x,y,i,j,id,coast,rural,zone:z,items,wind:true,canal,key:z+(z==='Tulip fields'?mod(i+j,2):''),map:z==='Grand canal'?'#2fa8cc':z==='Tulip fields'?'#d65a7e':'#7fb35b',radar:z==='Grand canal'?'#3996bd':z==='Tulip fields'?'#a8506c':'#4d7a52'}
 if(snow)return {x,y,i,j,id,coast,rural,zone:z,items,snow:true,key:z,map:z==='Frozen lake'||z==='Frozen river'?'#b9dcef':'#eef2f7',radar:z==='Frozen lake'||z==='Frozen river'?'#8fb7cc':'#c9d3de'}
 // (a landmark's block: its own ground - ground.js - and its own tile)
 const lmk=!coast&&landmark(seed,i,j,z)
 if(lmk==='racetrack')return {x,y,i,j,id,coast,rural,zone:z,items,landmark:lmk,key:z+'-'+lmk,over:{lines:[{pts:raceTrack(0),w:6.5,track:true}],rb:[],sig:'|rt'}}
 if(lmk==='market')return {x,y,i,j,id,coast,rural,zone:z,items,landmark:lmk,key:z+'-market'}
 if(lmk&&(!rural||lmk==='haunted'))return {x,y,i,j,id,coast,rural,zone:z,items,landmark:lmk,key:z+'-'+lmk}
 return {x,y,i,j,id,coast,rural,zone:z,items}
}
const floor=Math.floor
export class World{
 constructor(seed){this.seed=seed;this.chunks=new Map;this.grid=new Map;this.sites=new Map;this.scars=new Map;this.changes=new Map;this.dirty=[];this.generated=0;this.stream(0,-12)}
 at(x,y){return this.chunks.get(floor(x/B)+','+floor(y/B))}
 place(o,remove=false){
  // A sheared deck leans off its own box: a Sound bridge's spans carry shiftY (y, over their length in x)
  // and a Skyway's carry shear (x, over their length in y). BOTH have to pad the cells this item goes in,
  // or near() drops the deck at a grid boundary and deckFloor() finds no floor under a car doing 90.
  const pad=Math.abs(o.shiftY||0)/2,padX=Math.abs(o.shear||0)/2
  for(let u=floor((o.x-o.w/2-padX)/9);u<=floor((o.x+o.w/2+padX)/9);u++)for(let v=floor((o.y-o.l/2-pad)/9);v<=floor((o.y+o.l/2+pad)/9);v++){
   let k=u*1000003+v,b=this.grid.get(k)
   if(remove){b?.delete(o);if(!b?.size)this.grid.delete(k)}
   else if(b)b.add(o);else this.grid.set(k,new Set([o]))
  }
 }
 // the chunks round one point, or round each of several (co-op: every player's surroundings)
 // R: how many chunks out from each of them to keep loaded - 3 (7 x 7) driving about; more when the view takes in
 // more (zoomed right out, high up in a plane: game.js viewReach)
 // THROW EVERYTHING AWAY AND BUILD IT AGAIN. The world-generation knobs (city/tune.js) change what
 // the ground IS, so the chunks already built are of a different world - and a chunk of the old one
 // beside a chunk of the new one meets at a cliff. This is also why it is a method here rather than
 // three lines in the menu: stream() MEMOISES its last call (`this.key`), so clearing the chunks
 // without clearing that leaves it certain there is nothing to do, and the world stays empty - a
 // player standing on nothing. Measured exactly that way: chunks 0 after the slider moved.
 rebuild(x,y,R=3){
  for(const b of this.chunks.values())for(const o of b.items)if(!o.gone)this.place(o,true)
  this.chunks.clear();this.grid.clear();this.key=null
  this.stream(x,y,R)
 }
 // A ROW OF SEVEN CHUNKS IS NOT A FRAME'S WORK, AND IT USED TO BE DONE IN ONE.
 //
 // Crossing a chunk boundary brings a whole row into range at once, and every one of them was
 // generated inside the step that noticed - measured on a phone viewport under a 6x CPU throttle,
 // driving: 45 to 101 ms in a single frame, every 48 m, which at 18 m/s is every 2.7 seconds. It was
 // 22 of the 127 frames at or over the 95th percentile, at an average of 68 ms.
 //
 // `budget` is an allowance in CHUNKS, set by city/main.js round the frame's step loop and cleared
 // afterwards, so only the per-frame streaming is rationed: every other caller - the World's own
 // constructor, a teleport, city/start.js's probes, the developer handles - sets no budget and is
 // generated whole, synchronously, exactly as before. When the allowance runs out the rest is left
 // PENDING and the next call picks it up where this one stopped. Nothing is skipped and nothing is
 // reordered: the loop below runs in the same order either way, so the order items reach the grid in
 // - which decides what near() hands back first - cannot change.
 //
 // THE SLACK IS MEASURED, NOT ASSUMED. The row that arrives is 144-192 m ahead (R=3, a 48 m chunk)
 // and the furthest any view builds a chunk mesh is 150 m, so a chunk has at least 38 m of travel -
 // about a hundred frames at 18 m/s - between being generated and being wanted. A whole row at two a
 // frame is four frames.
 stream(x,y,R=3){
  if(Array.isArray(x)){R=y??3}     // (stream([bodies], R) or stream(x, y, R))
  const pts=Array.isArray(x)?x:[{x,y}],cells=pts.map(p=>[floor(p.x/B),floor(p.y/B)]),key=cells.join(';')+'|'+R
  if(this.key===key&&!this.pending)return
  const resuming=this.key===key
  this.key=key;[this.i,this.j]=cells[0]
  let allow=this.budget==null?Infinity:this.budget
  this.pending=false
  // What to DROP depends on the cells and the radius and on nothing else - which is the key - so a
  // call that is only here to finish a pending row has nothing to drop. Without this, resuming walks
  // every chunk in the world again, and stream() is called once per simulation STEP, so a frame
  // catching up eight steps walked it eight times for nothing.
  if(!resuming)for(let [k,b] of this.chunks)if(cells.every(([i,j])=>Math.abs(b.i-i)>R||Math.abs(b.j-j)>R)){
   for(let o of b.items){if(!o.gone)this.place(o,true);if(o.siteDamage)this.sites.delete(o.id)}
   this.chunks.delete(k)
   if(b.insides)for(const [id,r] of this.insides)if(r.o.owner===b.id)this.insides.delete(id)
  }
  for(const [i,j] of cells)for(let u=i-R;u<=i+R;u++)for(let v=j-R;v<=j+R;v++){
   if(this.chunks.has(u+','+v))continue
   if(allow<=0){this.pending=true;continue}
   allow--
   let b=generate(this.seed,u,v);this.generated++
   this.chunks.set(b.id,b)
   for(let o of b.items){Object.assign(o,this.scars.get(o.id)||this.changes.get(o.id));if(o.siteDamage)this.sites.set(o.id,o.siteDamage);if(!o.gone)this.place(o)}
  }
  if(this.budget!=null)this.budget=Math.max(0,allow===Infinity?0:allow)
  this.parapets()
 }
 // A RAIL WHEREVER A ROAD STANDS ABOVE THE LAND BESIDE IT (parapet.js).
 //
 // AFTER the streaming loop, and that is the whole of why this is a method rather than two lines
 // inside it. The rail has to ask what is actually ROAD, and only surface() knows - the grid lines
 // are not an answer, because an overlay road, an avenue or the coast road is a carriageway nowhere
 // near a chunk edge (a rail judged clear at 827,345 turned out to be standing in one). But
 // surface() asked while a chunk is still being built reaches into NEIGHBOURS THAT DO NOT EXIST
 // YET and gives a different answer once they arrive. So it runs when the batch is complete and
 // every neighbour is there.
 //
 // Adding items later is safe and costs one mesh: third.js keeps a chunk's mesh until ver(b)
 // changes, and ver() counts b.items.length - so a chunk that grows a rail is rebuilt with it.
 parapets(){
  for(const b of this.chunks.values()){
   if(b.parapets!==undefined)continue
   // all four neighbours present, or surface() is answering about ground nobody has built
   if(!this.chunks.has((b.i+1)+','+b.j)||!this.chunks.has((b.i-1)+','+b.j)
    ||!this.chunks.has(b.i+','+(b.j+1))||!this.chunks.has(b.i+','+(b.j-1)))continue
   const before=b.items.length
   parapetIn(this.seed,b,groundAt,(x,y)=>this.surface(x,y))
   b.parapets=b.parapets||0
   for(let k=before;k<b.items.length;k++)this.place(b.items[k])
  }
 }
 near(x,y,r){
  let out=[]
  for(let u=floor((x-r)/9);u<=floor((x+r)/9);u++)for(let v=floor((y-r)/9);v<=floor((y+r)/9);v++){
   let b=this.grid.get(u*1000003+v)
   if(b)for(let o of b)if(!o.gone&&!out.includes(o))out.push(o)
  }
  return out
 }
 // WHERE A THING REALLY STANDS, and whether it is in your way.
 //
 // Robert, with a screenshot: "theres a gltich where the users car can just go throuhg objects like rocks."
 //
 // An item's `h` and `z0` are heights ABOVE THE GROUND UNDER ITS OWN MIDDLE - that is what third.js draws from
 // (`base=gnd(o.x,o.y)+(o.z||0)`). A car's `z` is its height above the ground under IT. Those are two different
 // grounds, and the collision test used to compare them as if they were one, because the ground under an item
 // (`o.g`) is recorded by only a handful of the generators - decks, piers, the breakwater, interiors - and is
 // missing from boulders, crags, trees, walls and nearly everything else. On the flat the two grounds are equal
 // and nothing shows. In the hills, which is exactly where the rocks are, they differ by metres: a car with any
 // air under it sails through a rock standing on higher ground (its own 2 m of air "clears" the rock's 1.9 m of
 // height), and a car on the flat below a rock is stopped by a box floating in the air above it.
 //
 // So nothing asks for `o.g` any more. This does, for everything, and caches the answer on the item - items do
 // not move, so one terrain sample each is the whole cost. `o.g` is still believed where a generator set it.
 base(o){return (o.g??(o.gz??=groundAt(this.seed,o.x,o.y)))+(o.z||0)}
 // z: how far the body is above the ground under IT. G: that ground. tall: how tall the body is.
 inWay(o,z,G,tall=1.5){
  const dz=G==null?0:this.base(o)-G
  return z<o.h+dz&&z+tall>(o.z0||0)+dz
 }
 update(o,patch,remote=false){
  Object.assign(o,patch);this.changes.set(o.id,{...this.changes.get(o.id),...patch})
  if(o.siteDamage){this.sites.set(o.id,o.siteDamage);this.scars.set(o.id,this.changes.get(o.id))}
  if(!remote&&this.dirty&&this.dirty.length<400)this.dirty.push(o.id)     // (online: the host sends what changed, city/net.js)
  if(this.changes.size>8192)this.changes.delete(this.changes.keys().next().value)
 }
 break(o,t=0){
  this.place(o,true)
  const siteDamage=remains(o,t)
  this.update(o,siteDamage?{gone:true,siteDamage}:{gone:true})
 }
 // IS THE ROAD HERE CARRIED ON A DECK? One question, asked of city/layers.js, instead of every
 // generator that builds a span having to remember to say so in surface() below.
 //
 // Five of them did remember and one did not. A medieval river, a chocolate river, the Grand canal, a
 // canal town's ditch and Bluewater Bay each have their own hand-written `z==='River'&&u>15&&u<33 ?
 // 'bridge' : 'road'` inside surface(); city/canyon.js crossings(), which throws a 30 m span across
 // every gorge, has none - so a canyon bridge came back as 'road' and everything downstream believed
 // the gorge floor under it was the road. tools/geography.mjs has an exemption for exactly that case -
 // "a deck is a structure, not terrain" - keyed on surface()==='bridge', and it could never fire at a
 // canyon: it reported the ground dropping 355.98% between two road samples 2 m apart at 672,2678 on
 // seed 4242, which is the gorge wall, 30 m under a deck that is level to the centimetre.
 //
 // So the question is asked generally, of the one file that owns vertical layers, and it upgrades
 // nothing but a 'road': a span's own footprint, its shear and its shiftY are layers.js covers(), and
 // `ATGRADE` is layers.js's own rule for when a deck is a second surface at all rather than the last
 // half-metre of road coming down to grade. Every span-carrying generator in the world is covered by
 // it at once - the expressway's decks and ramps, the Skyway, the piers, the arch over Copper Gorge,
 // the canyon crossings - and a generator added tomorrow needs no line here.
 spanOver(x,y){
  const near=this.near(x,y,0)
  if(!near.length)return false
  let g=null
  for(const o of near){
   if(!OPEN(o))continue
   const z=spanAt(o,x,y)
   if(z==null)continue
   if(g===null)g=groundAt(this.seed,x,y)
   if(z-g>=ATGRADE)return true
  }
  return false
 }
 surface(x,y){
  const s=this.groundSurface(x,y)
  return s==='road'&&this.spanOver(x,y)?'bridge':s
 }
 groundSurface(x,y){
  if(heights.inside(floor(x/B),floor(y/B)))return heights.surface(this.seed,x,y)
  if(northCoast.north(floor(x/B),floor(y/B)))return northCoast.surface(this.seed,x,y)
  if(valley(floor(x/B),floor(y/B)))return valleySurface(this.seed,x,y)
  if(inPass(floor(x/B),floor(y/B)))return passSurface(this.seed,x,y)
  const chunk=this.at(x,y)
  const [sx,sy]=chunk&&!chunk.aligned?[x,y]:logical(this.seed,x,y)
  // WHERE THE ROAD ENDS AND THE GRASS BEGINS, read off city/terrain.js rather than written out. This
  // is the gameplay number, not a cosmetic one: every test below decides whether a wheel at this point
  // has road grip or grass grip, so the width the car can feel and the width the ground is painted and
  // kerbed to have to be one width. Counted before this line was written: sixteen comparisons in this
  // one function - fourteen spelled 6.6 and two spelled 41.4, which is the same number measured from
  // the far side of a 48 m chunk - and two more in oceanSurface and lakeSurface, which are the ring
  // road round the water and the same road. All eighteen read the module now, so widening the
  // road anywhere else in the codebase would have left a strip of new asphalt that still drove like a
  // lawn - and nothing would have looked wrong in a screenshot, because the paint would have been
  // right and only the grip would have been stale.
  const u=mod(sx,B),v=mod(sy,B),e=Math.min(u,v,B-u,B-v),ch=this.at(sx,sy),z=ch?.zone??zone(this.seed,floor(sx/B),floor(sy/B)),E=TERRAIN.roadEdge,FAR=B-TERRAIN.roadEdge
  // (the coast - breakwater.js; the sound: its shore road and beach on three sides, water)
  if(z==='Breakwater')return bwSurface(this.seed,x,y,groundAt(this.seed,x,y))
  if(z==='The Sound'){const d=Math.min(x-SEA.i0*B,(SEA.i1+1)*B-x,y-SEA.j0*B);return d<E?'road':d<shoreIn()?'sand':'water'}
  // Both parcels agree on the former cross street, even before streaming.
  if(u>=E&&u<=FAR&&(v<E||v>FAR)){
   const cut=ch?(ch.merge&(v<E?1:2)):closed(this.seed,floor(sx/B),Math.round(sy/B))
   if(cut)return 'grass'
  }
  // (a town's roundabouts, avenues, crescents - roads.js)
  if(ch?.site&&e>=E)return 'stone'
  if(ch?.trail||ch?.vines){const s=trailSurface(ch,u,v,this.runoff);if(s)return s}
  if(ch?.over){const s=overAt(ch.over,u,v);if(s)return s}
  // the military: roads, dry dirt (gravel), the rail line's ballast
  if(MILS.includes(z))return e<E?'road':z==='Rail line'&&u>16&&u<32?'gravel':z==='Solar farm'?'grass':'gravel'
  // WHERE THE WATER IS IN A CHANNEL ZONE, ASKED OF THE ONE PLACE THAT STATES IT, AND IT USED TO BE
  // SPELLED OUT SIX TIMES IN THE SIX BLOCKS BELOW. `u>15&&u<33` appeared eleven times in this
  // function - twice for each of the four column rivers (once to make the rim road a bridge, once to
  // make the middle water), once for the lava flow, once more for the frozen river at its own width -
  // and a twelfth and thirteenth time thirty lines into build() above as `chanU` and `chanV`, which is
  // what tells a moored boat where to float. Seven more copies of the same two numbers sat in the CH
  // table, canal.js WATER, chocolate.js WATER, riverside.js WATER, lavabank.js LAVA, icefishing.js ICE
  // and ground.js, five of them under a comment saying they were "measured out of surface()" - which
  // nothing could do, because the measurement was inside this function where nothing could call it.
  // Five of those five are gone too now: they read the band from city/channels.js. The one that is
  // left standing on purpose is ground.js's, because the PAINTER holding its own statement of where a
  // channel is is the last independent opinion there is, and tools/groundpaint.mjs compares the two.
  //
  // That is the shape of fault this repository has already paid for twice over: TERRAIN.roadEdge was
  // eighteen copies of 6.6 until somebody widened the road and left a strip of new asphalt that still
  // drove like a lawn, and shoreIn() was a literal 13 until the same widening put the sea inside the
  // street. Nothing is wrong with these numbers today. The point is that the next person to move a
  // channel would have moved one of thirteen.
  //
  // So hydrology.js channelAt() is the statement now - the file that already owned what a channel IS,
  // its band, its axis, its fall and which watercourse it belongs to - and this asks it. (The TABLE
  // behind it moved to city/channels.js, a leaf module, once five files started reading it at
  // module-body time; the head of that file says what happened when it was still in this cycle.) `e<E` goes in
  // as `edge`, because this is the function that knows how wide the carriageway is; what comes back is
  // 'bridge' where the rim road crosses a channel that has a bridge, the channel's own fill where it is
  // open, and null on the banks and in every zone with no channel. Each block below is then exactly
  // what it always was: the rim first, the channel, then that family's own dry ground.
  // medieval: roads (the river's bridged), grass, farm fields (mud), the river
  if(MEDS.includes(z)){
   const chan=channelAt(z,u,v,e<E)
   if(e<E)return chan||'road'
   if(chan)return chan
   return z==='Fields'?'mud':'grass'
  }
  // the bamboo forest: roads (the river's bridged), soft ground (grass), the river, and the flooded
  // treads of a terrace, which really are standing water you can drive into. The terrace water is
  // held to the two bands ground.js paints, so what you see and what you drive on are one statement:
  // 15-21 m and 27-33 m across the chunk, leaving dry ground down the middle and at both edges.
  // Karst pillars are stone, because what is underfoot between limestone towers is limestone.
  //
  // (THE TERRACES ARE NOT IN CH AND MUST NOT BE PUT THERE. A flooded tread is standing water on a
  //  hillside, not a watercourse: it has no reach, no mouth and no fall, and terrain.js builds its
  //  WATERY set out of `Object.keys(CH)`, so an entry here would pull the land down to still-water
  //  level across every terrace chunk in the world. That is a different piece of work and a visible
  //  change to the ground, not a refactor. The two bands are still written twice - here and in
  //  ground.js bambooGround - and that is the one copy this change leaves standing.)
  if(BAMBOOS.includes(z)){
   const chan=channelAt(z,u,v,e<E)
   if(e<E)return chan||'road'
   if(chan)return chan
   if(z==='Misty terraces'&&(u>15&&u<21||u>27&&u<33))return 'water'
   return z==='Karst pillars'?'stone':'grass'
  }
  // candy land: roads (the chocolate river's bridged), soft candy ground (grass), the chocolate river (water)
  if(CANDIES.includes(z)){
   const chan=channelAt(z,u,v,e<E)
   if(e<E)return chan||'road'
   if(chan)return chan
   return 'grass'
  }
  // volcano land: roads (the lava river is NOT bridged - `span` is off for it), basalt (stone), ash
  // (gravel), lava
  if(VOLCS.includes(z)){
   const chan=channelAt(z,u,v,e<E)
   if(e<E)return chan||'road'
   if(chan)return chan
   if(z==='Lava fields'){const c=this.at(x,y);if((c?c.pond:generate(this.seed,floor(x/B),floor(y/B)).pond)&&Math.hypot(u-24,v-24)<9)return 'lava'}
   return z==='Ash plains'?'gravel':'stone'
  }
  // windmill country: roads, grass (the tulips grow on it), the canals' water - and the footbridge over
  // a canal town's ditch, which is CH's `foot` rather than a second 24 written down here
  if(WINDS.includes(z)){
   const chan=channelAt(z,u,v,e<E)
   if(e<E)return chan||'road'
   if(chan)return chan
   return 'grass'
  }
  // the snow: roads (ploughed), snow, ice on the frozen lake and river
  if(SNOWS.includes(z)){
   // (a mountain: only the streets round its foot, and the tunnel's - mountain.js)
   if(z==='Mountain'){const i=floor(x/B),j=floor(y/B),M=massif(this.seed,i,j);return M&&mtnRoad(M,i,j,u,v)?'road':'snow'}
   const chan=channelAt(z,u,v,e<E)
   if(e<E)return chan||'road'
   if(chan)return chan
   // (a frozen LAKE is not a channel: its ice stops 8.6 m from every road, including the ones inside
   //  it, so it is an inset rather than a band and has no entry in CH)
   if(z==='Frozen lake'&&e>8.6)return 'ice'
   return 'snow'
  }
  // the desert: roads, sand (and the oasis pond)
  if(z!=='Dry lake'&&DESERTS.includes(z)){
   if(e<E)return 'road'
   if(z==='Oasis'&&SHORE.Oasis.has(this.seed,floor(x/B),floor(y/B))&&Math.hypot(u-B/2,v-B/2)<OASIS_POOL)return 'water'
   return 'sand'
  }
  if(z==='Open ocean')return oceanSurface(this.seed,x,y)
  if(z==='Lake')return lakeSurface(this.seed,x,y)
  if(z==='Airport')return aptRoad(floor(x/B),floor(y/B),u,v)?'road':'grass'
  if(e<E)return z==='Bluewater Bay'&&u>BAY.bridge[0]&&u<BAY.bridge[1]?'bridge':'road'
  if(z==='Bluewater Bay'&&u>BAY.sand[0]&&u<BAY.sand[1])return u>BAY.water[0]&&u<BAY.water[1]?'water':'sand'
  if(ch?.secret){const n=ch.secret.n;if(n>2&&Math.abs(u-24)<5)return 'road';if(n<2)return 'gravel';if(n===2&&Math.abs(u-24)<5)return 'stone'}
  // THE PAVEMENT DRIVES LIKE PAVEMENT, AND IT IS AS WIDE AS THE PAVEMENT IS. This was a literal 9 - the
  // only one of the eighteen road-edge comparisons in this function that was never converted to read
  // city/terrain.js, because it is not the road edge: it is the kerb stone and the footway behind it, a
  // band that ran from 6.6 m to 9 m while the carriageway was 13.2 m wide. On a 19.8 m carriageway the
  // road reaches 9.9 m, so the test `e<9` can no longer be true anywhere the road is not, and THE
  // PAVED BAND DISAPPEARED FROM THE WHOLE WORLD - every street went straight from asphalt to grass.
  // Nothing was drawn differently (city/ground.js paints its own section), so it was invisible: what
  // found it was tools/nightlife.mjs, because the basking lizards look for 1.6 m of stone or gravel to
  // lie on and the sunny kerb band was where they found it. Measured over a 121 x 121 chunk sweep of
  // seed 413: 4,483 stone samples in The Heights and 2,605 in the Dry lake became 0 and 0, and
  // 'hotSkinks' drew at none of the 24 hours. Off the street section it is the footway at any width -
  // and it is now the FULL footway (kerb + 4.28 m) rather than the 2.4 m the literal had been left at
  // when the pavement was widened to two car widths, so the grip and the paint finally agree.
  if(e<TERRAIN.kerb+TERRAIN.footway)return 'stone'
  if(z==='Dry lake')return 'sand'
  if(z==='Freight yards'||!this.at(x,y)?.rural&&z!=='Bluewater Bay'&&Math.min(Math.abs(u-24),Math.abs(v-24))<1.9)return 'gravel'
  if(z==='Orchards'&&v<11.6)return 'mud'
  return 'grass'
 }
 // (at a's height: up on a deck - roads.js - the water below doesn't matter, nor railings on the ground's level; down
 //  on the ground, a deck's railings up over it don't)
 clear(a,b,r=.82){
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.min(40,Math.ceil(Math.hypot(dx,dy)/1.6)),z=a.z||0
  for(let i=1;i<=n;i++){
   let x=a.x+dx*i/n,y=a.y+dy*i/n
   if(z<2&&!a.inside&&this.surface(x,y)==='water')return false
   // (the same "is it in my way" as the collisions use - inWay() - so a route is blocked by exactly the things
   //  that would stop the car, and not by a box floating over a rock further down the hill)
   for(let o of this.near(x,y,r))if(o.block&&(o.mat==='stone'||o.mat==='metal')&&this.inWay(o,z,a.G)&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(y-o.y)<o.l/2+r)return false
  }
  return true
 }
}
