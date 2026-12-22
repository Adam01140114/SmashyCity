// Glasswater Falls
// ---------------------------------------------------------------------------------------------------
// A named stop on the north coast scenic drive, with a viewpoint, a directory and a trail post - and no
// water falling anywhere in it. Checked both ways before building this, because the last two attempts at
// "this region is missing its thing" were wrong: there are no falls items in it and no module draws one.
// (Amber Falls, by contrast, does have its cascade - earth.js draws it at x=648 - which an item census
// cannot see. A region whose signature is drawn rather than placed looks empty to a count of its items.)
//
// The site picked itself. The scenic district is a pure function of j, so this stretch is always at
// y 1152..1248, and the ground there rises from 6 m at the coast road to 125 m in the 48 m east of it -
// a wall, not a slope. Measured along the whole stretch, the tallest, most even part of the face is
// around y 1180:
//
//     x     -284  -276  -268  -260  -252  -244  -236
//     h        6    14    44    83   107   122   127
//
// So the water runs down the fall line, west, from the top of the face to the road at the foot of it -
// about 120 m of drop, which is the one thing on this coast you would stop the car for.
import {ground} from './terrain.js'

export const FALLX=[-238,-286]   // from the top of the face down to the road at its foot
export const FALLY=1180
export const STRANDS=5
export const SPREAD=1.3          // between strands
export const STEP=3              // along the fall line; the water follows the ground at each one
export const REACH=[190,180]     // how far away it is still drawn, in x and y

const SKIN=[0x52bace,0x72d5da,0x61c8d6]
const FOAM=0xe0faf4

export function glasswaterFalls(s,g,focus,G){
 if(Math.abs(focus.x-(FALLX[0]+FALLX[1])/2)>REACH[0]||Math.abs(focus.y-FALLY)>REACH[1])return
 const t=s.sky.reduce?0:g.t
 const n=Math.round((FALLX[0]-FALLX[1])/STEP)
 for(let k=-(STRANDS>>1);k<=STRANDS>>1;k++){
  const y=FALLY+k*SPREAD
  let z=G(g.seed,FALLX[0],y)
  for(let j=0;j<n;j++){
   const x=FALLX[0]-j*STEP,h=G(g.seed,x-STEP,y),dh=Math.abs(h-z)
   // the sheet itself, one box a step, spanning whatever the ground drops across it
   s.box(x-STEP/2,y,(h+z)*.5+.16,STEP*1.04,SPREAD*1.02,dh+.3,SKIN[(j+k+9)%SKIN.length])
   // and something falling down it, so it is water and not a painted ribbon
   const u=(t*1.7+j*.29+k*.13+1)%1
   s.box(x-STEP/2,y,z-u*dh+.3,.86,.3,.42,FOAM)
   z=h
  }
  // spray where it lands, by the road
  for(let i=0;i<4;i++){
   const u=(t*1.4+i*.25+k*.17+2)%1
   const x=FALLX[1]+2+u*5
   s.box(x,y+Math.sin(i+u*3)*1.1,G(g.seed,x,y)+.3+Math.sin(u*Math.PI)*2.4,.34,.33,.34,0xcdf6f7,t+i)
  }
 }
}

// What the falls hang on. If the coast stops being a cliff here the water would pour down thin air, and
// nothing on screen would say so until somebody drove past, so the check measures the face instead.
export function faceDrop(seed=1){
 return ground(seed,FALLX[0],FALLY)-ground(seed,FALLX[1],FALLY)
}
