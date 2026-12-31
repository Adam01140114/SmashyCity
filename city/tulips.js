// The Tulip fields
// ---------------------------------------------------------------------------------------------------
// 45 chunks called 'Tulip fields' and not one tulip in them: the only things standing there were the
// farm fence, the marker posts and the telegraph line that every other field in the country has, and a
// windmill every third chunk. The ground is plain grass from the road out.
//
// What a bulb field actually looks like from a road is not flowers - at any distance you never see a
// flower. It is long parallel strips of flat, solid colour, one colour to a strip, running away to the
// far hedge. So that is what this draws: five beds a chunk, each one block of colour with its leaves
// showing at the edges, and the colours picked per bed so no two chunks repeat.
//
// They do not block. Plouging through a bulb field at seventy is the entire point of driving past one.
import {B} from './world.js'
// A ROAD'S HALF WIDTH, from the one place it is decided (city/roadwidth.js imports nothing, which is
// why every file may read it at its top). A bulb field is the ground a chunk has left once the roads
// down its four edges and the verge's own furniture have taken theirs, so how big it is is the road's
// business and not this file's.
import {ROAD_EDGE} from './roadwidth.js'

// WHERE THE BEDS GO IS DERIVED, AND IT USED TO BE FOUR TYPED NUMBERS. FIRST was 19, BEDS 5, LONG 33,
// and together they laid five 3.8 x 33 m strips from u 17.1 to 38.5 and v 7.5 to 40.5. Every one of
// those figures is the 6.6 m carriageway in disguise: the roads reached 6.6 and 41.4, and the verge
// stood its field boundary at 15 and its far marker posts at 39.9, so the strips sat 2.1 m inside the
// boundary and 1.4 m short of the posts with 0.9 m of grass at each end.
//
// The carriageway went to 9.9. city/verge.js moved with it - the boundary to 18.3 and the posts to
// 36.6, both measured off the same ROAD_EDGE - and the beds did not. The field that had been 24.9 m
// wide became 18.3 m while the beds still occupied 21.4, so every bed in every tulip chunk had BOTH
// its ends in the road and the outermost had its long edge there too. tools/tulips.mjs counts corners
// rather than beds, which is why it reported the biggest number in the sweep: 29,016 is 936 chunks x
// 31 samples, one layout fault counted thirty-one times a chunk, not 29,016 separate faults.
//
// So nothing below is a chosen number except the two margins, and the derivations are checked against
// the world they replace: fed ROAD_EDGE = 6.6 they give LONG 32.6 against the shipped 33, and five
// beds starting at u 18.7 against the shipped 19. Fed 9.9 they give LONG 26 and four beds from 19.0
// to 36.0 - a narrower field holding one strip fewer, which is what a narrower field does.
const ENDS=1.1                 // grass between a bed's end and the road across the chunk
const SIDES=.4                 // grass between the outermost bed and the verge's own furniture
// city/verge.js stands the field boundary at ROAD_EDGE + 8.4 and the far marker posts at
// B - (ROAD_EDGE + 2.6) + 1.1, both off the same ROAD_EDGE this file reads. tools/tulips.mjs asserts
// no bed overlaps either of them by reading the items out of the chunk, so if verge.js moves a line
// the check goes red here rather than the two drifting apart in silence.
const BOUND=()=>ROAD_EDGE+8.4, POSTS=()=>B-(ROAD_EDGE+2.6)+1.1

export const PITCH=4.4         // from one bed to the next
export const WIDE=3.8          // the bed itself, so a strip of grass shows between
export const TALL=.34
// A FUNCTION AND NOT THREE CONSTANTS, and that is not a style choice. `B` comes from city/world.js
// and this file is inside world.js's import cycle, so a module-body const that reads it dies on
// "Cannot access 'B' before initialization" depending only on which file node loaded first - measured
// here, and in city/icefishing.js the same afternoon. ROAD_EDGE is safe either way (city/roadwidth.js
// imports nothing, which is the whole reason it exists); B is not. So the row is worked out when a
// chunk asks for it. tools/tulips.mjs calls this too, rather than keeping its own copy of the sums.
//
// The row is CENTRED in the field and holds as many whole beds as fit - the same construction
// city/verge.js now uses for its fence sections - so a field that grows or shrinks gains or loses a
// strip at both edges instead of being packed from one end.
export function bedRow(){
 const lo=BOUND()+SIDES, hi=POSTS()-SIDES
 const beds=Math.max(1,Math.floor((hi-lo-WIDE)/PITCH)+1)
 return {beds, first:(lo+hi)/2-(beds-1)*PITCH/2, long:B-2*(ROAD_EDGE+ENDS),
  // what the beds have to stay clear of, so the check can assert it rather than re-derive it
  bound:BOUND(), posts:POSTS()}
}

// Bulb fields are sold by colour, and the growers plant one block of each. Bloom over leaf, both given
// here, because a bed read as one flat colour looks painted on rather than grown.
export const SORTS=[
 ['#d8352a','#2f6b38'],  // red
 ['#efc022','#357040'],  // yellow
 ['#e0729f','#2f6b38'],  // pink
 ['#f0ece2','#357040'],  // white
 ['#8a4fa8','#2f6b38'],  // purple
 ['#e8741f','#357040'],  // orange
]

const mix=(s,i,j)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}

export function tulipsIn(seed,b,groundAt){
 if(b.zone!=='Tulip fields')return b
 const r=mix(seed^0x7b1,b.i,b.j)
 const {beds:BEDS,first:FIRST,long:LONG}=bedRow()
 // Worked out in order, each against the colour the bed beside it actually ended up, not against the raw
 // roll it started from. Comparing the rolls leaves pairs that both got bumped onto the same colour.
 const styles=[]
 for(let k=0;k<BEDS;k++){
  let s=(r>>>(k*3))%SORTS.length
  if(k&&s===styles[k-1])s=(s+1)%SORTS.length
  styles.push(s)
 }
 for(let k=0;k<BEDS;k++){
  const x=b.x+FIRST+k*PITCH,y=b.y+24
  b.items.push({type:'tulipbed',owner:b.id,id:b.id+'/t'+b.items.length,x,y,w:WIDE,l:LONG,h:TALL,
   g:groundAt(seed,x,y),block:false,mat:'leaves',
   // Neighbouring beds are never the same colour, which is how a grower plants them and also the only
   // way the stripes read as stripes rather than as one wide block.
   style:styles[k],
   // The ground is not flat, so each bed carries the fall along its own length.
   fall:[0,1,2,3,4].map(t=>+(groundAt(seed,x,b.y+24+(t-2)*(LONG/4))-groundAt(seed,x,y)).toFixed(3))})
 }
 return b
}

// THE BED IS NOT DRAWN HERE ANY MORE. tulipsModel() moved to city/models-garden.js, where the rest
// of the flower beds are, and the branch was CUT rather than copied: the model chain asks each
// function in turn and the FIRST to say yes wins, so a copy left behind means one of the two
// silently never draws again and renovating the dead one loses the work (tools/modelsplit.mjs,
// tools/typenames.mjs). SORTS above is still the grower's colour list and models-garden.js imports
// it, so the colours a bed is PLANTED in and the colours it is DRAWN in cannot drift apart.
