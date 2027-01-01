// The Chocolate river
// ---------------------------------------------------------------------------------------------------
// The last of the five corridors to get anything on the water itself. The Rail line got its track, the
// Grand canal its moorings and narrowboats, the River its staithes and rowing boats, the Lava river its
// crust, the Frozen river its fishing huts - and the Chocolate river got a candy fence on the bank and
// nothing between the banks at all.
//
// What floats on a river of chocolate is marshmallows, in drifts, the way foam collects on real water.
// They sit low, they bob, and they are white and pink against brown, which is the whole point: this is
// the one corridor whose water is dark, so what goes on it has to be pale to be seen at all.
import {B} from './world.js'
import {TERRAIN} from './terrain.js'
import {chanBand} from './channels.js'

// THE CHANNEL, READ FROM THE ONE PLACE THAT STATES IT, never written down a second time. This said
// "measured out of surface()", and nothing could have measured it there: the arithmetic was spelled out
// inside surface(), per zone, where nothing could call it. Somebody looked at that function and wrote the
// two numbers down here, and four other files did the same under the same sentence. city/channels.js CH
// is the statement and this asks it. Its own check no longer compares this line against the ground -
// after this change that comparison is two copies of one number agreeing with itself - and measures
// how much river a drift of marshmallows has to float in instead, against constants of this file's own that CH cannot produce.
export const WATER=chanBand('Chocolate river')
export const DRIFTS=3            // clusters a chunk
export const PER=4               // marshmallows in a cluster
export const FLOAT_SPREAD=3.4          // how far a cluster scatters its floats, corner to corner
export const SIZE=[.95,1.5]      // smallest to largest
export const RISE=.26            // how far it stands out of the chocolate
// HOW FAR ANY PART OF A DRIFT CAN BE FROM THE POINT THE DRIFT IS PINNED TO. A cluster is a centre
// with PER floats scattered FLOAT_SPREAD across it, and the biggest float is SIZE[1] wide - so the
// furthest its paint ever reaches is half the scatter plus half the float. Every clearance below is
// measured off THIS rather than off the centre, because the thing that has to stay on the chocolate
// is the marshmallow, not the pin: tools/chocolate.mjs tests every corner of every float and the two
// faults it has caught were both a centre that cleared something its floats did not.
export const FLOAT_REACH=FLOAT_SPREAD/2+SIZE[1]/2
// A drift keeps this far off both banks. DERIVED, and it used to be a literal 2.2 - which cleared
// the bank for the pin and left the outer corner of the biggest float 0.25 m over it ("a marshmallow
// at 0,302 aground on grass", the day an eighth biome re-dealt the world and the sweep found banks
// the old window never looked at). The 0.35 is the margin this file gets to choose; the rest is the
// drift's own geometry.
export const EDGE=FLOAT_REACH+.35

export const SWEETS=['#f6efe6','#f3cdd6','#efe3c4']   // white, pink, toasted

const mix=(s,i,j,k)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)^Math.imul(k+0x31f7,0x7feb)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}
const span=(r,[lo,hi])=>lo+(r%1000)/1000*(hi-lo)

export function chocolateIn(seed,b,groundAt){
 if(b.zone!=='Chocolate river')return b
 for(let d=0;d<DRIFTS;d++){
  const r=mix(seed^0x0c0a,b.i,b.j,d)
  if(r%3===0)continue      // not every drift in every chunk, so the river is not evenly dotted
  // Along the chunk, clear of the bridges at both ends; across it, clear of both banks.
  //
  // THE CLEAR BAND IS THE ROAD'S OWN WIDTH PLUS THE DRIFT'S OWN REACH, and getting only the first
  // half of that right is what left this red. A road runs along each chunk boundary and its bridge
  // decks the river there, so a drift has to start past the carriageway - and the carriageway went
  // from 13.2 m to 19.8 m, which put its half width at 9.9. The first repair read TERRAIN.roadEdge
  // and gave the CENTRE a metre of margin, which is right about the road and wrong about the drift:
  // the centre cleared the deck by 1 m while a float scattered 1.7 m back off it and 0.75 m wide
  // still had 1.45 m of itself on the bridge. Measured over 317 chunks, the closest a float's own
  // paint came to the chunk edge was 8.75 m against a deck edge at 9.9. So the band is the road's
  // half width, plus everything a drift reaches, plus the margin - and FLOAT_REACH is read from the drift
  // rather than typed, so changing the scatter or the biggest float moves this with it.
  const CLEAR=TERRAIN.roadEdge+FLOAT_REACH+.35
  const cy=b.y+CLEAR+((r>>>7)%1000)/1000*(B-2*CLEAR)
  const cx=b.x+WATER[0]+EDGE+((r>>>17)%1000)/1000*(WATER[1]-WATER[0]-2*EDGE)
  for(let k=0;k<PER;k++){
   const q=mix(seed^0x0c0a,b.i,b.j,d*8+k+1)
   const w=span(q,SIZE)
   const x=cx+(((q>>>5)%1000)/1000-.5)*FLOAT_SPREAD,y=cy+(((q>>>13)%1000)/1000-.5)*FLOAT_SPREAD
   b.items.push({type:'marshmallow',owner:b.id,id:b.id+'/m'+b.items.length,x,y,w,l:w*.92,h:RISE,
    g:groundAt(seed,x,y),block:false,mat:'plastic',style:(q>>>23)%SWEETS.length,
    // a slow bob, so a drift is not a set of blocks nailed to the surface
    bob:((q>>>27)%100)/100})
  }
 }
 return b
}

export function chocolateModel(m,o){
 if(o.type!=='marshmallow')return false
 const col=SWEETS[o.style%SWEETS.length]
 // A marshmallow is a squat cylinder, which in this world is a box with its corners knocked off: the
 // body, and a slightly smaller cap on top so the silhouette is not a plain brick.
 m.box(0,0,RISE/2,o.w,o.l,RISE,col)
 m.box(0,0,RISE*.92,o.w*.82,o.l*.82,RISE*.34,col)
 // the waterline, a touch darker, where the chocolate has soaked up it
 m.box(0,0,.03,o.w*1.02,o.l*1.02,.06,'#6b4a33')
 return true
}
