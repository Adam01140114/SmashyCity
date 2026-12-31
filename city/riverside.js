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
import {B,lakeSurface} from './world.js'
import {stepAt,waterZ} from './hydrology.js'

export const WATER=[15,33]       // measured out of surface(); tools/riverside.mjs pins it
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
// either end (the item band is 6.6 to 41.4 across a chunk) or its neighbour: 10, 18, 30, 38, which also
// leaves the middle of the chunk - where the landing, its boat and the weir all stand - between two of
// them rather than under one.
export const SPOTS=[10,18,30,38]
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
 // a Lake block is three chunks by three and holds a 13 m beach inside its own edge (city/world.js
 // SHORE), so the shore runs along whichever of this chunk's sides face dry land.
 const ci=((b.i%3)+3)%3,cj=((b.j%3)+3)%3
 if(ci===0)out.push({line:b.x+13,axis:1,face:0,from:b.y})
 if(ci===2)out.push({line:b.x+35,axis:1,face:1,from:b.y})
 if(cj===0)out.push({line:b.y+13,axis:0,face:0,from:b.x})
 if(cj===2)out.push({line:b.y+35,axis:0,face:1,from:b.x})
 return out
}

export function marshIn(seed,b,groundAt){
 const shores=shoresOf(b)
 if(!shores.length)return
 // The river's bank is 48 m of continuous margin and gets four stations along it, one dropped per chunk
 // so no two reaches read the same; a lake shore has the beach's palms and its dock in the middle of it,
 // so it gets three that stay out of their way.
 const river=b.zone==='River'
 const SLOT=river?[11,18,32,38]:[9,18,38]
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
   let ok=true
   for(const [off,ao] of probe){
    const p=at(off,ao),g=shoreSurface(seed,b,p[0],p[1])
    const want=stand?(stand>0?'water':'land'):(off<0?'land':'water')
    if(want==='water'?g!=='water':(g!=='grass'&&g!=='sand'&&g!=='mud')){ok=false;break}
   }
   if(!ok)continue
   const here=at(out,0)
   // A STRADDLER TAKES ITS LEVEL FROM THE BANK, not from the water its far end hangs over - the same
   // thing the staithe does, and for the same reason: a deck set at the waterline is a deck you step
   // DOWN onto off the grass.
   const foot=stand?here:at(-(bl/2-.4),0)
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
function riverNature(seed,b,groundAt){
 const turn=mix(seed^0x5e11,b.i*3+1,b.j*5+2)>>>0
 // which way the water is going, once for the chunk, read off the ground the same way the weir reads it
 const mid=b.x+(WATER[0]+WATER[1])/2
 const down=groundAt(seed,mid,b.y+31)<groundAt(seed,mid,b.y+17)?1:-1
 for(let k=0;k<SPOTS.length;k++){
  const n=mix(seed^0x7a10^(k*7),b.i,b.j)>>>0
  const [type,where,at,w,l,hh,mir]=RIVER[(k+(turn>>>5))%RIVER.length]
  const flip=mir&&((turn>>>(11+k))&1)
  // u off WATER, never off a literal. 'bank' measures outward from the bank edge; the rest measure
  // across the channel, and a mirrored one is reflected about the middle of it.
  const span=WATER[1]-WATER[0]
  const u=where==='bank'?(flip?WATER[0]-at:WATER[1]+at)
   :WATER[0]+(flip?1-at:at)*span
  const x=b.x+u+((n>>>13)%5-2)*.25
  // AND IT LOOKS ALONG THE RIVER FOR ROOM, which is the same move the lay-by's telescope makes in
  // city/verge.js and for the same reason. Everything here is positioned ACROSS the chunk off the WATER
  // and ALONG it at one of four fixed spots, and the marker posts that edge a country road are
  // positioned across the chunk off the KERB - 1.5 m behind it, which was 39.9 m on a 13.2 m
  // carriageway and is 36.6 m on a 19.8 m one. The mill race stands at 36.2 m, on the far bank, and it
  // is the one feature of the ten that is not mirrored, so it has only that bank to stand on: the post
  // line walked into it and `clear` below refused ALL FOUR of its spots, because the posts are at 10,
  // 17, 24, 31 and 38 along and the spots are at 10, 18, 30 and 38. A mill race is a stone leat on a
  // bank and a few metres up or down that bank is still the same bank, so it moves rather than not
  // being built - tools/catalogue.mjs had it as a model the world never places.
  const spot=b.y+SPOTS[k]+((n>>>17)%5-2)*.15
  let y=null
  for(const d of [0,-3,3,-5.5,5.5]){
   const cand=spot+d
   if(cand-b.y-l/2<7||cand-b.y+l/2>41)continue    // off the junction mouths at either end
   // AND THE SURFACE IT ASKED FOR, or the spot is skipped. A weir in a car park is worse than no weir.
   if(where==='bank'){
    if(!dryAt(seed,x,cand,groundAt))continue
    if(u-w/2<7||u+w/2>41)continue                 // and off the road verge at either edge
   }else{
    if(!wetAt(seed,x,cand,groundAt))continue
    // a model that spans the channel has to span water all the way across it, not just at its middle
    if(!(wetAt(seed,x-w/2+.3,cand,groundAt)&&wetAt(seed,x+w/2-.3,cand,groundAt)))continue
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
