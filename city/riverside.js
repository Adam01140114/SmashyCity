import {ROAD_EDGE} from './roadwidth.js'
// The River
// ---------------------------------------------------------------------------------------------------
// The medieval country's river: 192 chunks, and the only things in them were the farm fence and marker
// posts of the fields either side. Its cross-section is the Grand canal's exactly - road out to 6.65,
// grass bank to 15, eighteen metres of water, grass and road again - so the shape of the answer is the
// same and the furniture is not. A canal gets iron bollards and painted narrowboats; a river running
// past a castle, a village and an oak wood gets timber.
//
// A staithe (a plank landing on posts, reaching out over the water) with a rowing boat tied alongside,
// in about one chunk in three. Mid-chunk, which is as far as the corridor gets from the bridges that
// cross it at the chunk ends.
//
// 'jetty' is breakwater.js's and 'skiff' belongs to alder.js and scenic.js, so these are 'staithe' and
// 'rowboat'; the check refuses any name the rest of the city already draws.
//
// THE WEIRS. The river runs downhill now (city/hydrology.js), and about one chunk in seven takes its fall
// all at once instead of spread along the reach - a drop of two thirds of a metre over eleven metres. A
// step in open water with nothing standing in it is the same unexplained thing as a flat plain, so every
// one of those chunks gets a weir: a timber sill across the channel with a breast of boards, a walkway on
// the crest, and a stone apron below it where the water lands. It is also the one place on the river where
// you can hear it from the road, and the one landmark on a corridor that is otherwise 192 identical
// chunks. Nothing is moored in a weir chunk - a rowing boat tied across a drop is a rowing boat going over
// it - and the landing goes with the boat.
import {B,lakeSurface,shoreIn} from './world.js'
import {stepAt,waterZ} from './hydrology.js'
import {chanBand} from './channels.js'

// THE CHANNEL, READ FROM THE ONE PLACE THAT STATES IT, never written down a second time. This said
// "measured out of surface()", and nothing could have measured it there: the arithmetic was spelled out
// inside surface(), per zone, where nothing could call it. Somebody looked at that function and wrote the
// two numbers down here, and four other files did the same under the same sentence. city/channels.js CH
// is the statement and this asks it. Its own check no longer compares this line against the ground -
// after this change that comparison is two copies of one number agreeing with itself - and measures
// how far a landing really overhangs the water it was built to reach over instead, against constants of this file's own that CH cannot produce.
export const WATER=chanBand('River')
export const DECK=[2.2,5.6]      // the landing: across the bank, and out over the water
export const REACH=3.1           // how far past the bank edge the planks go
export const BOAT=[1.5,4.2]      // beam and length
export const BERTH=2.4           // from the bank edge to the middle of a moored boat

// THE RIVER'S OWN TEN (city/models-n-river.js). A landing, a boat and a weir are three MAN-MADE things,
// and across 192 chunks there was nothing the river itself does: no fall, no white water, no bank being
// eaten, no timber piled against a snag. These place the ten, each on the surface it belongs to:
//
//   'water'  across the open channel, the whole footprint over water
//   'edge'   at one waterline or the other - its centre on the water and its landward half on the bank,
//            which is the point of a cut bank and a spit. `side` tells the model which way the land is.
//   'bank'   out on the grass, clear of the water altogether.
//
// u IS DERIVED FROM WATER AND NEVER WRITTEN DOWN TWICE. WATER is this file's one statement of where the
// channel is, and tools/riverside.mjs pins it against world.surface() to 5 cm; a literal 24 in here
// would be a second opinion waiting to drift. For 'water' and 'edge' the third column is the fraction
// ACROSS the channel from WATER[0]; for 'bank' it is metres OUTSIDE the bank edge.
//
// THE MILL RACE IS ALWAYS ON THE EAST BANK, and that is a measurement rather than a preference: the west
// bank carries the fields' drystone wall at u=15 and the line of poles at u=9.2, which leaves 5.3 m of
// clear grass between them - too narrow for a 4.8 m sluice and its wing walls. Everything else that
// stands on a bank is mirrored by a per-chunk bit.
//
// WHY THE KIND CYCLES WITH THE SLOT RATHER THAN BEING DRAWN PER SLOT. RENOVATION.md, "A model placed
// too thinly is a model no check ever measures": ten woodland kinds drawn independently at about 2%
// each put a ford in the game and outside every instrument - no example in the chunks
// tools/connected.mjs and tools/modelsplit.mjs sample, both of which SKIP a type they cannot find, and
// the run green with nothing in any log to say so. Stepping through the ten from a per-chunk offset
// gives a chunk three DIFFERENT kinds instead of a random handful of one, so no kind can be
// systematically absent from a sample. Counted on the sweep those checks really walk - i,j -56..56
// step 2 - all ten are present on seeds 413, 7 and 2.
// FOUR SPOTS, NOT THREE, and the reason is the trap above rather than density. With three the kind at a
// chunk is one of ten taken three at a time, and on seed 2 - which has only 31 river chunks inside the
// sweep - the mill race drew three attempts and none of them landed in the chunks tools/connected.mjs
// samples. Four spots is four kinds a chunk, and measured over the sweep those checks really walk all
// ten turn up on every seed tried. The spots are spaced so nothing at l=5 can reach the road verge at
// either end or its neighbour, which also leaves the middle of the chunk - where the landing, its boat
// and the weir all stand - between two of them rather than under one. SPOTS is worked out from
// ROAD_EDGE below, under RIVER, because the longest l in RIVER is one of the two numbers that decide it.
export const RIVER=[
 //  type            where     across/out   w     l     h    mirrored?
 ['cascadeStep',    'water',   .5,         15,   4.6,  1.55, false],
 ['plungePool',     'water',   .5,         10,   4.8,  1.50, false],
 ['riverRapids',    'water',   .5,         15,   4.8,  1.00, false],
 ['beaverDam',      'water',   .5,         15,   4.6,  1.80, false],
 ['logJam',         'water',   .444,       12,   4.6,  2.20, true ],
 ['eddyPool',       'edge',    .267,        6.8, 4.8,   .90, true ],
 ['cutBank',        'edge',    .2,          4.4, 5.0,  2.20, true ],
 ['gravelSpit',     'edge',    .3,          8,   5.0,   .90, true ],
 ['millRace',       'bank',   3.2,          4.8, 4.4,  2.70, false],
 ['floodWrack',     'bank',   3.2,          2.2, 2.2,  5.40, true ],
]

// WHERE ALONG THE CHUNK THE FOUR SPOTS SIT - DERIVED FROM THE ROAD'S HALF WIDTH, NOT WRITTEN DOWN.
//
// This used to read `[10,18,30,38]`, and those were the right numbers for a 13.2 m carriageway: the road
// reached 6.6 m in from each end of the chunk, so the band an item may stand in was 6.6 to 41.4 and a spot
// 3.4 m inside that held the longest model in RIVER (l = 5) and its 0.3 m of jitter clear of the asphalt
// with 0.6 m to spare. The carriageway is 19.8 m now (city/roadwidth.js, Dec 30 2026): ROAD_EDGE went
// 6.6 -> 9.9, the bridge deck at each end of a river chunk grew with it, and 10 and 38 ended up UNDER IT.
// Measured on seed 413 at that point, every one of the 24 misplaced models in the sweep was at v = 10 or
// v = 38 and none anywhere else, and over three seeds 257 of 323 were standing on a bridge or a road
// (tools/rivermodels.mjs). Nothing about the spots was ever wrong; they were a distance from a road,
// written as a chunk coordinate, and the road moved.
//
// So it is a derivation now and the next widening carries it: the two outer spots stand CLEAR off each
// end of the item band, and the two inner ones two sevenths and five sevenths along it - which is where
// 18 and 30 sat in the 28 m band a 6.6 m road left, so the river that shipped comes back exactly at the
// old width. At 9.9 they are 13.3, 19.41, 28.59 and 34.7, still more than 5.3 m apart (what two l = 5
// models and clear()'s own pad need) and still with the middle of the chunk between the inner two.
const LONGEST=Math.max(...RIVER.map(r=>r[4]))   // the longest model on the list, down the chunk
const JITTER_Y=.3                               // and the y jitter riverNature() gives it, below
const CLEAR=LONGEST/2+JITTER_Y+.6               // 3.4 m at l = 5, which is what 10 and 38 were
const ALONG=[0,2/7,5/7,1]
// AND IT IS WORKED OUT ON FIRST USE RATHER THAN AT MODULE LEVEL, which is forced and not a preference:
// it needs B, and city/world.js is inside the import cycle this file is inside (world -> riverside ->
// world), so a module-body constant that reads B gets "Cannot access 'B' before initialization"
// depending only on which file node happened to load first - measured, not guessed, the first draft of
// this line died that way. city/roadwidth.js is the write-up of the trap, and the reason ROAD_EDGE is
// safe to read here while B is not: roadwidth.js imports nothing, so it is always loaded first.
let _spots=null
export const spotsAlong=()=>_spots||(_spots=ALONG.map(f=>ROAD_EDGE+CLEAR+f*(B-2*(ROAD_EDGE+CLEAR))))

export const SILL=[1.2,3.4]      // the weir: how far it stands proud, and how far it reaches downstream
export const TIMBER='#6f5538'
export const PLANK='#8a6e49'
export const HULL=['#7a5a37','#6b4d30','#86643c']

// ---------------------------------------------------------------------------------------------------
// THE MARSH (city/models-n-wetland.js)
//
// The river had a landing, a boat and a weir, and between them 192 chunks of mown grass running down to
// a hard blue edge. A river does not meet grass; it meets a MARGIN - reeds standing in the shallows,
// lilies on the slack water, peat and moss on the wet ground behind the line - and that margin is the
// thing that makes the water look like water rather than like a trench full of paint.
//
// So the same ten models furnish both kinds of still-water edge this file can reach: the river's two
// banks, and the shore round every Lake block. They are placed per SHORE rather than per zone, which is
// why one list of slots serves a bank running north-south and a beach running east-west: the shore knows
// its own line, which way the water is, and which axis it runs along, and the model is written in that
// frame (city/models-n-wetland.js says it at length). A rule for one zone would have meant writing every
// model twice, which is what the canal's barge had to do before `along` existed.
//
// NOTHING GOES AFLOAT WITHOUT ASKING THE GROUND FIRST. A reed bed in a car park is worse than no reed
// bed, and the corners of a lake block, the beach road and the bridge decks at the chunk ends are all
// places where the obvious arithmetic puts one. Every candidate is probed at all four corners of its own
// box and at its centre - not just at the point it is pinned to, which is the fault that moored a
// thirteen metre boat inside a seven metre box - and anything that does not come back with water under
// the wet half and land under the dry half is simply not placed. tools/riverside.mjs walks the result and
// asks World.surface() the same question, so the shortcut below cannot drift away from the authority.
export const MARSH=['reedBed','cattails','bogPool','sphagnumMound','waterLilies','duckweedMat',
 'willowStump','boardwalk','sluiceGate','heronPole']
// Where each one stands relative to the waterline: +1 out in the shallows, -1 back on the wet ground,
// 0 straddling it. The boardwalk is the only straddler, for the same reason the staithe is one.
const STAND={reedBed:1,cattails:1,waterLilies:1,duckweedMat:1,willowStump:1,heronPole:1,
 bogPool:-1,sphagnumMound:-1,sluiceGate:-1,boardwalk:0}
// The box each declares, IN THE MODEL'S OWN FRAME: along the shore, out toward the water, and how tall.
// Fixed per type on purpose - city/models.js drawnTop() caches a shape keyed on its size, so a hashed box
// is a cache entry per item and a hashed TALLEST BOX on anything over 1.6 m is a roof the cutaway misses.
const BOX={reedBed:[3.0,2.2,1.2],cattails:[1.8,1.5,1.2],bogPool:[2.0,1.8,.6],
 sphagnumMound:[1.3,1.2,.42],waterLilies:[2.6,2.2,.26],duckweedMat:[3.0,2.6,.22],
 willowStump:[1.3,1.3,1.3],boardwalk:[1.8,5.2,1.3],sluiceGate:[2.4,1.6,2.3],heronPole:[1.2,1.2,2.9]}
// Which of them you cannot drive through. The vegetation is soft - you plough through reeds, as you do
// through a mudWallow's rushes - and the two built things are not.
const SOLID={boardwalk:'wood',sluiceGate:'stone'}
// HOW OFTEN EACH TURNS UP, as a bag of twenty-four rather than a one-in-ten draw. Reeds are what a
// margin is mostly made of; a sluice is an engineering landmark and there should not be one every
// hundred metres.
//
// AND WHAT GROWS HERE FOLLOWS WHAT THE GROUND IS MADE OF, which is the one rule and not a list of
// zones. Looked at in the game: the lake's shore is 13 m of SAND with palms and sun umbrellas on it,
// and one draw in five there was coming up peat bog - a black pool and a red sphagnum hummock on a
// beach, which is the same complaint as a reed bed in a car park. The dry side of the line is probed
// anyway (nothing goes down without it), so the bag is chosen off what comes back: sand gets the
// open-water planting and the built things, soft ground gets the peat and the moss. Both bags hold
// all ten, because a lake does have a boggy corner and a river does have lilies - what changes is how
// often, which is what the eye actually reads.
const BAGS={
 // a sandy lake beach: open water planting, and the built things people put on a shore they use
 sand:['reedBed','reedBed','reedBed','reedBed','reedBed','cattails','cattails','cattails','cattails',
  'waterLilies','waterLilies','waterLilies','waterLilies','duckweedMat','duckweedMat','duckweedMat',
  'willowStump','willowStump','heronPole','heronPole','boardwalk','boardwalk','sluiceGate','sluiceGate',
  'bogPool','bogPool','sphagnumMound','sphagnumMound'],
 // soft ground behind the line - the river's grass banks: the same margin, but peat and moss in it
 soft:['reedBed','reedBed','reedBed','reedBed','reedBed','cattails','cattails','cattails','cattails',
  'bogPool','bogPool','bogPool','bogPool','sphagnumMound','sphagnumMound','sphagnumMound','sphagnumMound',
  'waterLilies','waterLilies','waterLilies','duckweedMat','duckweedMat','duckweedMat',
  'willowStump','willowStump','boardwalk','heronPole','sluiceGate']}
// NOTHING IN EITHER BAG IS RARER THAN ONE IN FOURTEEN ON THE SHORE IT SUITS, and that is deliberate
// rather than tidy: a model that turns up in one shore station in twenty-eight is a model that can be
// absent from a whole region by luck, which is how tools/connected.mjs and tools/modelsplit.mjs end up
// measuring nine of ten and reporting a pass. Weighting is for how often the EYE meets a thing; it is
// not a place to put a number so small that the instruments stop seeing it.

// WHAT THE GROUND IS AT A POINT, for the two zones this file furnishes. city/world.js surface() is the
// authority and generate() cannot call it - a chunk has no neighbours yet while it is being built - so
// the lake asks the very function surface() delegates to, and the river uses the WATER band that the
// block at the top of tools/riverside.mjs already pins against surface() to a twentieth of a metre.
function shoreSurface(seed,b,x,y){
 if(b.zone==='Lake')return lakeSurface(seed,x,y)
 const u=x-b.x,v=y-b.y
 if(Math.min(v,B-v)<ROAD_EDGE)return 'road'            // the bridge decks at the chunk ends
 if(u>WATER[0]&&u<WATER[1])return 'water'
 if(Math.min(u,B-u)<ROAD_EDGE)return 'road'            // the lanes down either side
 return 'grass'
}

// The shores this chunk has: the line itself, which axis it runs along, which way the water is, and
// where the along-axis is measured from. The river has two, a lake block's corner chunk has two, its
// side chunks one and the middle of it none.
function shoresOf(b){
 const out=[]
 if(b.zone==='River'){
  // an eighteen metre channel: the water is EAST of the west bank and WEST of the east one. Getting
  // that round the wrong way is the sign error tools/riverside.mjs was written for on the landing.
  out.push({line:b.x+WATER[0],axis:1,face:0,from:b.y})
  out.push({line:b.x+WATER[1],axis:1,face:1,from:b.y})
  return out
 }
 // A Lake block is three chunks by three and its water starts a beach inside its own edge, so the shore
 // runs along whichever of this chunk's sides face dry land. READ FROM world.js, not written down: this
 // said 13 and 35, which was a copy of SHORE's own number and stopped being right the moment that
 // number followed the carriageway (world.js shoreIn - the built platform plus the beach). Measured on
 // seed 413 with 13 left behind: the stations stood 7.9 m out in the lake, `wetAt` refused them, and
 // the marsh went from 310 items to 119 - tools/riverside.mjs's "none of this is really tested".
 const IN=shoreIn()
 const ci=((b.i%3)+3)%3,cj=((b.j%3)+3)%3
 if(ci===0)out.push({line:b.x+IN,axis:1,face:0,from:b.y})
 if(ci===2)out.push({line:b.x+B-IN,axis:1,face:1,from:b.y})
 if(cj===0)out.push({line:b.y+IN,axis:0,face:0,from:b.x})
 if(cj===2)out.push({line:b.y+B-IN,axis:0,face:1,from:b.x})
 return out
}

// WHERE ALONG A RIVER BANK THE FOUR STATIONS SIT - off ROAD_EDGE, for the same reason SPOTS is.
//
// This read [11,18,32,38], and those were a 6.6 m road's numbers: the bridge deck at each end of a river
// chunk reached 6.6 m in, and a station at 11 held its own box (up to 1.5 m of it along the shore) and
// its 1.5 m of along jitter clear of it. ROAD_EDGE is 9.9 now, the decks reach 9.9 m in, and the probe
// at a station of 11 or 38 comes back ROAD - so nothing is placed there. It fails SAFE, which is why
// nothing went red and why it had to be measured to be seen: counted on seed 413, 257 marsh items over
// 60 river chunks where the same sweep used to find 360 - 4.28 a chunk against 6, a margin missing
// nearly a third of its reeds with no check anywhere saying so.
//
// The stations are the shipped pattern re-measured into the band the road now leaves: 5%, 29%, 78% and
// 99% of it, which is where 11, 18, 32 and 38 stood in the band a 6.6 m road left - so the river that
// shipped comes back to the metre at the old width, and the next widening carries itself.
const ALONG_JITTER=1.5           // the along jitter marshIn() gives a station, below
// half the longest box ALONG a shore (BOX[0]) and that jitter - read off BOX rather than typed, the
// same way SPOTS reads the longest l off RIVER
const MARSH_CLEAR=Math.max(...Object.values(BOX).map(k=>k[0]))/2+ALONG_JITTER
const STATION=[.05,.29,.78,.99]
let _stations=null
const riverStations=()=>_stations||(_stations=STATION.map(f=>
 ROAD_EDGE+MARSH_CLEAR+f*(B-2*(ROAD_EDGE+MARSH_CLEAR))))

export function marshIn(seed,b,groundAt){
 const shores=shoresOf(b)
 if(!shores.length)return
 // The river's bank is 48 m of continuous margin and gets four stations along it, one dropped per chunk
 // so no two reaches read the same; a lake shore has the beach's palms and its dock in the middle of it,
 // so it gets three that stay out of their way.
 const river=b.zone==='River'
 // THE LAKE KEEPS [9,18,38] AND THAT IS A DECISION, NOT AN OVERSIGHT. Its three are a BEACH pattern,
 // not a distance from a road: a Lake block is three chunks square and its road is a ring round the
 // whole block, so the only stations the widening reached are the first one in a block's two low corner
 // chunks. Measured on seed 413 over 482 lake chunks, 1,526 marsh items against 1,613 before the road
 // widened - 87 stations, 0.18 a chunk, and every one of them refused by the probe rather than placed
 // wrong. Clamping all three into the band would move a THIRD of every lake shore 3.9 m along itself to
 // recover two corners per block, which is a worse world than the one it fixes. The river's four are a
 // different case and that is why they are derived: all four of those were laid out against a road.
 const SLOT=river?riverStations():[9,18,38]
 for(let e=0;e<shores.length;e++){
  const sh=shores[e]
  const drop=river?(mix(seed^0x5ea1,b.i*4+e,b.j)>>>3)%4:-1
  for(let k=0;k<SLOT.length;k++){
   if(k===drop)continue
   const q=mix(seed^0x7a3d,b.i*64+e*8+k,b.j)
   // what the dry side of this shore is made of, two metres back from the line
   const dryAt=sh.axis?[sh.line+(sh.face?2:-2),sh.from+SLOT[k]]:[sh.from+SLOT[k],sh.line+(sh.face?2:-2)]
   const bag=BAGS[shoreSurface(seed,b,dryAt[0],dryAt[1])==='sand'?'sand':'soft']
   const type=bag[(q>>>5)%bag.length]
   const bw=BOX[type][0],bl=BOX[type][1],bh=BOX[type][2],stand=STAND[type]
   // How far the middle of it sits from the line, worked out off ITS OWN across-extent rather than off
   // a constant: 0.4 m of clear water behind an afloat one, 0.3 m of dry ground in front of a landward
   // one, and a straddler pinned so 1.6 m of it is ashore - which is what makes the boardwalk's
   // landward trestle stand on the bank and its far one in the water.
   const out=stand>0?bl/2+.4:stand<0?-(bl/2+.3):bl/2-1.6
   const along=sh.from+SLOT[k]+(((q>>>11)%7)-3)*.5
   // a point `off` metres toward the water from the line and `ao` along it, in world coordinates
   const at=(off,ao)=>{const d=sh.face?-off:off
    return sh.axis?[sh.line+d,along+ao]:[along+ao,sh.line+d]}
   // every corner of the box and its centre, because a box whose middle is in the water can still have
   // a third of itself up the beach
   const probe=[[out,0]]
   for(const dq of [-1,1])for(const dp of [-1,1])probe.push([out+dq*(bl/2-.15),dp*(bw/2-.15)])
   // ...AND IT IS ASKED WHERE THE THING ACTUALLY GOES. This probe used to run once, at ds = 0, and then
   // the slide below moved the station up to 3.2 m along the shore to get clear of whatever was already
   // standing there - and nothing asked the ground again at the place it landed. On seed 413 at chunk
   // 21,21 that walked a sphagnumMound onto the lake's own ring road: the station at SLOT 9 is inside
   // the 9.9 m carriageway and had only ever been saved by this probe at ds = 0.
   // (It did not show while the water's edge was a typed 13 m, because the probe at ds = 0 refused the
   //  station outright then. The moment the edge was derived from the built platform - world.js
   //  shoreIn - the station became placeable and the slide put it on the tarmac. A probe that is not
   //  re-asked after a move is a probe about a position nothing is at.)
   const fits=ds=>{
    for(const [off,ao] of probe){
     const p=at(off,ao+ds),g=shoreSurface(seed,b,p[0],p[1])
     const want=stand?(stand>0?'water':'land'):(off<0?'land':'water')
     if(want==='water'?g!=='water':(g!=='grass'&&g!=='sand'&&g!=='mud'))return false
    }
    return true
   }
   if(!fits(0)&&!fits(-1.6)&&!fits(1.6)&&!fits(-3.2)&&!fits(3.2))continue
   // AND NOTHING SOLID IS ALREADY STANDING THERE. The probes above ask what the GROUND is and nothing
   // asked what was ON it, so a station could be laid straight through a bus stop - the shore was
   // water or grass at all five points, which is all this ever checked. It did not show while the
   // stations sat where they had always sat; the moment they were derived off the road's half width
   // one of them moved into the shelter on the verge at chunk 0,206 and tools/planted.mjs said so.
   // Shifted ALONG the shore, which is the one direction a shore feature can move and still mean
   // what it meant - the same move riverNature() makes below, and not a fixed nudge, because a fixed
   // nudge is how the last one walked into the barn.
   let slide=null
   for(const ds of [0,-1.6,1.6,-3.2,3.2]){
    if(!fits(ds))continue
    const c=at(out,ds)
    if(!clear(b.items,c[0],c[1],sh.axis?bl:bw,sh.axis?bw:bl,.25))continue
    slide=ds;break
   }
   if(slide===null)continue
   const here=at(out,slide)
   // A STRADDLER TAKES ITS LEVEL FROM THE BANK, not from the water its far end hangs over - the same
   // thing the staithe does, and for the same reason: a deck set at the waterline is a deck you step
   // DOWN onto off the grass.
   const foot=stand?here:at(-(bl/2-.4),slide)
   b.items.push({type,owner:b.id,id:b.id+'/m'+b.items.length,x:here[0],y:here[1],
    w:sh.axis?bl:bw,l:sh.axis?bw:bl,h:bh,g:groundAt(seed,foot[0],foot[1]),
    axis:sh.axis,face:sh.face,style:(q>>>17)%4,wet:stand>0?1:0,
    block:!!SOLID[type],mat:SOLID[type]||undefined})
  }
 }
}

const mix=(s,i,j)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}

// IS THIS POINT UNDER WATER? Asked of the two sources that DECIDE it and not of a band in the source:
// city/hydrology.js puts the surface of the reach at waterZ and city/terrain.js brings the land down to
// meet it, so ground <= waterZ is "the river is here" and nothing else is. Measured on seed 413 at chunk
// -36,-20 the two agree to three decimals at every u from 16 to 32 across the channel, and the grass
// stands 0.30 m above the water at u=15, 0.57 at 14 and 1.09 at 12.
//
// IT IS NOT world.surface(). Not from preference - surface() is the one place that decides what is water
// and everything here is pinned to it - but because surface() CANNOT be asked from inside generate():
// city/world.js says so in the comment over parapets(), and means it, "surface() asked while a chunk is
// still being built reaches into NEIGHBOURS THAT DO NOT EXIST YET and gives a different answer once they
// arrive", which is why the parapets are a second pass. So the generator asks the water itself, and
// tools/riverside.mjs then asks world.surface() of every item this file placed, in a built world, where
// the answer is final. A guard that silently drops an item is worse than none, so the check also counts
// what was placed per kind and fails if a kind stops turning up.
const wetAt=(seed,x,y,groundAt)=>groundAt(seed,x,y)<=waterZ(seed,x,y)+.02
const dryAt=(seed,x,y,groundAt)=>groundAt(seed,x,y)>waterZ(seed,x,y)+.15
// nothing may be placed on top of what is already in the chunk - the fields' wall, the line of poles, the
// marker posts, the landing, the boat, the weir, or another of these
const clear=(items,x,y,w,l,pad)=>!items.some(o=>
 Math.abs(o.x-x)<(o.w+w)/2+pad&&Math.abs(o.y-y)<(o.l+l)/2+pad)

// THE RIVER'S OWN FEATURES, three to a chunk. Run AFTER the landing, the boat and the weir are in the
// chunk, so `clear` can see them: a cascade through a weir, or a log jam across a moored boat, is what
// placing these first would have produced.
//
// IF THE WIDE ONES GO THIN, LOOK FOR A WALL IN THE WATER BEFORE YOU LOOK HERE. Three of these span the
// channel - cascadeStep, riverRapids and beaverDam are 15 m across an 18 m river - so they overlap in x
// with EVERYTHING and `clear` can only ever give them room along y. city/verge.js lays the fields'
// boundary at `EDGE+8.4`, which at a 6.6 m road half width was u = 15.0, exactly the river's west
// waterline, and at 9.9 is u = 18.3, which is three and a bit metres INTO the channel. Measured on seed
// 413 over 121x181 chunks: 329 sections of the fields' boundary standing in the river, 321 of them dry
// stone wall, four 6 m sections a chunk running v = 9 to 33 - and NONE AT ALL on the same sweep before
// the road widened. It is not a river problem either: 2,068 sections of road edging across nine zones
// are in water or lava where 377 were, among them 442 pollarded willows in the Grand canal and 166 guard
// rails in a lava pool. A wall down two thirds of the water leaves a 15 m model exactly one spot in four
// to stand in. Counted over three seeds,
// cascadeStep and riverRapids fell to NONE PLACED ANYWHERE and beaverDam to one. Put the wall back on
// the bank and the same sweep, with the spots below unchanged, places 480 models over 262 river chunks
// with all ten kinds present. The number here is right; the wall is in the wrong place, and the fix
// belongs in city/verge.js, not in another guard here.
function riverNature(seed,b,groundAt){
 const turn=mix(seed^0x5e11,b.i*3+1,b.j*5+2)>>>0
 // which way the water is going, once for the chunk, read off the ground the same way the weir reads it
 const mid=b.x+(WATER[0]+WATER[1])/2
 const down=groundAt(seed,mid,b.y+31)<groundAt(seed,mid,b.y+17)?1:-1
 const SPOTS=spotsAlong()
 for(let k=0;k<SPOTS.length;k++){
  const n=mix(seed^0x7a10^(k*7),b.i,b.j)>>>0
  const [type,where,at,w,l,hh,mir]=RIVER[(k+(turn>>>5))%RIVER.length]
  const flip=mir&&((turn>>>(11+k))&1)
  // u off WATER, never off a literal. 'bank' measures outward from the bank edge; the rest measure
  // across the channel, and a mirrored one is reflected about the middle of it.
  const span=WATER[1]-WATER[0]
  let u=where==='bank'?(flip?WATER[0]-at:WATER[1]+at)
   :WATER[0]+(flip?1-at:at)*span
  // THE BANK MODEL IS HELD INSIDE THE GRASS THE ROAD ACTUALLY LEAVES (across the chunk), AND THEN
  // LOOKS ALONG THE RIVER FOR ROOM (down the chunk). Two different squeezes, so two different moves.
  //
  // ACROSS: `at` says where it WANTS to stand - so many metres out from the bank edge - and the strip
  // it has to stand in is a width the world changes: 8.4 m of east bank at ROAD_EDGE 6.6, 5.1 m at
  // 9.9. The old guard read `u-w/2<7||u+w/2>41`, which is 6.6 plus a margin and 41.4 less one,
  // spelled out; at 9.9 it let a 4.8 m mill race stand with 0.5 m of itself in the carriageway and
  // said nothing. Clamping instead of refusing is deliberate: a bank that can hold the model at all
  // should get it, and the clamp is a no-op at any width where `at` already fits.
  //
  // ALONG: the marker posts that edge a country road sit 1.5 m behind the KERB - 39.9 m on a 13.2 m
  // carriageway, 36.6 m on a 19.8 m one. The mill race stands at 36.2 m on the far bank and is the
  // one feature of the ten that is not mirrored, so it has only that bank: the post line walked into
  // it and `clear` refused ALL FOUR of its spots. A mill race is a stone leat on a bank and a few
  // metres up or down that bank is still the same bank, so it moves rather than not being built.
  let jx=((n>>>13)%5-2)*.25
  if(where==='bank'){
   const lo=flip?ROAD_EDGE+w/2+.05:WATER[1]+w/2+.05        // off the carriageway, and off the water
   const hi=flip?WATER[0]-w/2-.05:B-ROAD_EDGE-w/2-.05
   if(hi<lo)continue                               // this bank is narrower than the model; no spot here
   u=Math.min(hi,Math.max(lo,u))
   jx=Math.max(lo-u,Math.min(hi-u,jx))             // and the jitter is only ever what is left over
  }
  const x=b.x+u+jx
  const spot=b.y+SPOTS[k]+((n>>>17)%5-2)*.15
  let y=null
  for(const d of [0,-3,3,-5.5,5.5]){
   const cand=spot+d
   // OFF THE JUNCTION MOUTHS AT EITHER END, which are as wide as the road is. 7 and 41 were
   // ROAD_EDGE+.4 and B-ROAD_EDGE-.4 for a 13.2 m carriageway, typed as their answers; at 19.8 m
   // the mouth reaches 9.9 and this let a flood wrack sit with a corner at 9.2 - inside the
   // junction, past a test that only ever asked for 7. Eighteen of them, on four seeds.
   if(cand-b.y-l/2<ROAD_EDGE+.4||cand-b.y+l/2>B-ROAD_EDGE-.4)continue
   // AND THE SURFACE IT ASKED FOR, or the spot is skipped. A weir in a car park is worse than no weir.
   if(where==='bank'){
    if(!dryAt(seed,x,cand,groundAt))continue      // (the carriageway is kept off by the clamp above)
   }else{
    if(!wetAt(seed,x,cand,groundAt))continue
    // a model that spans the channel has to span water all the way across it, not just at its middle
    if(where==='water'&&!(wetAt(seed,x-w/2+.3,cand,groundAt)&&wetAt(seed,x+w/2-.3,cand,groundAt)))continue
   }
   if(!clear(b.items,x,cand,w,l,.3))continue
   y=cand;break
  }
  if(y==null)continue
  b.items.push({type,owner:b.id,id:b.id+'/n'+b.items.length,x,y,w,l,h:hh,
   g:groundAt(seed,x,y),block:type==='floodWrack',mat:type==='floodWrack'?'wood':undefined,
   style:(n>>>21)%6,face:down>0?1:0,side:u<(WATER[0]+WATER[1])/2?-1:1})
 }
 return b
}

export function riversideIn(seed,b,groundAt){
 // The marsh goes in on every still-water edge this file reaches, the lake's included, and BEFORE the
 // weir's early return - a weir chunk has two banks like every other and there is no reason its margin
 // should be bare grass.
 if(b.zone==='Lake'){marshIn(seed,b,groundAt);return b}
 if(b.zone!=='River')return b
 marshIn(seed,b,groundAt)
 // a weir, where hydrology says this chunk takes its fall all at once
 const head=stepAt(seed,b.i,b.j)
 if(head){
  const x=b.x+(WATER[0]+WATER[1])/2, y=b.y+24
  // The weir stands on the POOL BELOW it. Taking the ground at the middle of the step - which is where
  // the item is - puts the sill half a weir out, standing proud of the water above and short of the water
  // below. Which side is below is read off the ground rather than passed in.
  const down=groundAt(seed,x,y+7)<groundAt(seed,x,y-7)?1:-1
  b.items.push({type:'weir',owner:b.id,id:b.id+'/w'+b.items.length,x,y,w:WATER[1]-WATER[0],l:SILL[1],
   h:head+.5,g:groundAt(seed,x,y+down*7),block:true,mat:'wood',head,face:down>0?1:0})
  return riverNature(seed,b,groundAt)
 }
 const r=mix(seed^0x14e2,b.i,b.j)
 if(r%3)return riverNature(seed,b,groundAt)
 const east=(r>>>5)&1
 // The landing straddles the bank edge: half on the grass, half out over the water.
 const edge=east?WATER[1]:WATER[0]
 // Toward the water: the river is below the east bank's edge and above the west's. Getting this backwards
 // does not put the landing on the grass - the deck is 5.6 m long and only offset .3 m, so it straddles
 // either way - it swaps which side gets REACH: 2.5 m over the water and 3.1 m on land instead of the
 // other way round. The check measures the overhang, because nothing else would notice.
 const out=east?-1:1
 const x=b.x+edge+out*(REACH-DECK[1]/2),y=b.y+24
 b.items.push({type:'staithe',owner:b.id,id:b.id+'/s'+b.items.length,x,y,w:DECK[1],l:DECK[0],h:.9,
  g:groundAt(seed,b.x+edge-out*1.2,y),block:true,mat:'wood',face:east?1:0})
 // and something tied to it, most of the time
 if((r>>>9)%4){
  const bx=b.x+(east?WATER[1]-BERTH:WATER[0]+BERTH),by=y+DECK[0]/2+BOAT[0]/2+.5
  b.items.push({type:'rowboat',owner:b.id,id:b.id+'/r'+b.items.length,x:bx,y:by,w:BOAT[0],l:BOAT[1],h:.6,
   g:groundAt(seed,bx,by),block:true,mat:'wood',style:(r>>>13)%HULL.length})
 }
 return riverNature(seed,b,groundAt)
}

export function riversideModel(m,o){
 if(o.type==='weir'){
  // Looking down the river: a line of posts driven across the channel, boards across their upstream face
  // holding the water back, a plank walkway along the crest, and a stone apron downstream where the water
  // lands. Everything is measured off the box the item declares, so the weir is as wide as the channel is.
  const half=o.w/2, up=o.head, back=o.face?-1:1
  for(let k=-4;k<=4;k++)m.box(k*(o.w/9),back*-.5,up*.3,.22,.22,up+1.1,TIMBER)
  m.box(0,back*-.78,up*.4,o.w,.26,up+.85,PLANK)            // the breast: the boards the water stands against
  m.box(0,back*-.5,up+.5,o.w,1.1,.12,PLANK)                // the walkway along the crest
  for(const s of [-1,1])m.box(s*half,back*-.5,up+.72,.3,1.3,.5,TIMBER)  // the abutments at each bank
  m.box(0,back*1.1,-.34,o.w,2.2,.5,'#7b7a73')              // the apron the water falls onto
  m.box(0,back*.3,up+.78,o.w-.6,.14,.16,TIMBER)            // the handrail
  return true
 }
 if(o.type==='staithe'){
  // planks across posts, reaching out over the water. The posts are what you see from a car; the deck
  // is what you see from the bridge.
  const out=o.face?1:-1
  for(let k=-2;k<=2;k++){
   const u=k*(DECK[1]/5)
   for(const s of [-1,1])m.box(u,s*(DECK[0]/2-.2),.3,.17,.17,.72,TIMBER)
  }
  for(let p=0;p<5;p++)m.box(-DECK[1]/2+.6+p*(DECK[1]-1.2)/4,0,.72,.52,DECK[0],.1,PLANK)
  m.box(-out*(DECK[1]/2-.25),0,.86,.14,DECK[0],.22,TIMBER)   // the end board
  return true
 }
 if(o.type!=='rowboat')return false
 // a clinker-built rowing boat: a hull that narrows at both ends, two thwarts and a pair of oars shipped
 const hull=HULL[o.style%HULL.length]
 m.box(0,0,-.1,BOAT[0],BOAT[1]-1.1,.44,hull)
 for(const e of [-1,1])m.box(0,e*(BOAT[1]/2-.45),-.06,BOAT[0]*.56,.9,.38,hull)
 m.box(0,0,.16,BOAT[0]+.09,BOAT[1]-1,.08,PLANK)             // the gunwale
 for(const t of [-.9,.9])m.box(0,t,.18,BOAT[0]-.22,.2,.07,PLANK)
 for(const s of [-1,1])m.box(s*.3,-.3,.26,.08,2.6,.07,TIMBER)
 return true
}
