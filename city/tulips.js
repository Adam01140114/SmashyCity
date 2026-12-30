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

export const FIRST=19          // the first bed, clear of the roads at the chunk edges and the fence at u=15
export const BEDS=5
export const PITCH=4.4         // from one bed to the next
export const WIDE=3.8          // the bed itself, so a strip of grass shows between
export const LONG=33           // down the chunk, leaving the verge at each end alone
export const TALL=.34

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
