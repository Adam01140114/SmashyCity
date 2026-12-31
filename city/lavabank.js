import {ROAD_EDGE} from './roadwidth.js'
// The Lava river's banks
// ---------------------------------------------------------------------------------------------------
// The third corridor with the same story. The Rail line had a ballast bed and no rails; the Grand canal
// had a channel and nothing on it; the Lava river has seventeen metres of lava down the middle of it
// (`surface` gives road out to u 9, stone to u 15, lava to u 33, then stone and road again) and 24
// chunks carrying eight rocks between them. Standing on the bank of a river of molten rock, the only
// thing telling you where you were was the sign.
//
// What is actually at the edge of a flow is crust: the surface chills black against the air and the
// cooling lava underneath cracks it, so you get broken plates of near-black basalt with the glow coming
// up through the gaps. That is the one thing you cannot see anywhere else in this world, so it is what
// goes on the banks.
//
// The slabs do not block. The hazard rail already stands between the road and the bank; a wall of rock
// along a river you are meant to look at would just stop you looking.
import {B,VOLCS} from './world.js'

export const LAVA=[15,33]        // the flow, as surface() draws it (measured: stone banks 6.6..15, 33..41.45)
// the road, at every edge of the chunk - across the chunk AND along it. Read off the one place a road's
// width is decided (city/alignment.js ROAD_EDGE) rather than spelled again here, so the lava flow and the
// stone banks keep clear of the tarmac when the carriageway is widened.
export const VERGE=ROAD_EDGE
export const PLATES=4            // slabs a bank, a chunk
export const EDGE=1.4            // how far the near edge of a slab sits back from the lava
export const SPAN=[3.2,5.4]      // slab size, smallest to largest
export const LIFT=[.22,.62]      // and how far it stands proud of the stone

export const ROCK='#241f22'      // basalt, chilled almost black
export const CHAR='#3a3034'      // the weathered top of an older plate
export const GLOW=['#ff7a1c','#ffb43c','#e8441a']   // what comes up through the cracks

const mix=(s,i,j,k)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)^Math.imul(k+0x51a3,0x7feb)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}
const span=(r,[lo,hi])=>lo+(r%1000)/1000*(hi-lo)

export function lavaBankIn(seed,b,groundAt){
 if(b.zone!=='Lava river')return b
 for(let side=0;side<2;side++)for(let k=0;k<PLATES;k++){
  const r=mix(seed^0x1a7a,b.i,b.j,side*8+k)
  const w=span(r,SPAN),l=span(r>>>10,SPAN),lift=span(r>>>20,LIFT)
  // Along the chunk, spread so the plates do not stack, and jittered so the bank is not a dotted line.
  // Kept a full half-length clear of the road at BOTH ends: the roads run across the chunk as well as
  // along it, and placing only against the one that parallels the river put four plates a chunk in the
  // tarmac at the ends - 4,170 slab corners, found by measuring before looking at it.
  const lo=VERGE+l/2,hi=B-VERGE-l/2
  const v=Math.max(lo,Math.min(hi,lo+k*(hi-lo)/(PLATES-1)+((r>>>7)%700)/700*2.4-1.2))
  // Back from the lava by its own half-width, so the slab's edge - not its middle - is what sits at EDGE.
  const u=side?LAVA[1]+EDGE+w/2:LAVA[0]-EDGE-w/2
  const x=b.x+u,y=b.y+v
  b.items.push({type:'lavacrust',owner:b.id,id:b.id+'/c'+b.items.length,x,y,w,l,h:lift,
   g:groundAt(seed,x,y),block:false,mat:'stone',style:r,face:side})
 }
 return b
}

// THE PLATE'S MODEL HAS MOVED to city/models-volcanic.js, cut out rather than copied: the chain asks
// each model function in turn and the first to say yes wins, so a branch left in two places means one
// of them silently never draws again (tools/modelsplit.mjs). This file still OWNS the plate - it
// decides how many a bank gets, how big they are, how far back from the lava they sit and which side
// each one faces - and the model reads `o.face` exactly as it did. Only the drawing moved, so that the
// crust could be renovated alongside the volcano and the glass flows rather than three files apart.

// The flow itself, after dark.
// ---------------------------------------------------------------------------------------------------
// The lava is painted into the ground tile, so at night it goes down with everything else and the one
// thing in the world that is actually incandescent reads as brown mud. An earlier pass tried to find it
// by colour in the ground shader and failed three ways - the colour at that point is not the colour that
// was painted, and the ground carries other warm paint that is not lava, so a tan chevron on the tarmac
// lit up as molten.
//
// The game already has the right mechanism and it needed no guessing: every chunk builds a second,
// emissive geometry (nightlife.js `facade`) drawn with an additive material whose opacity follows how
// dark it is. Lit windows use it. A sheet of it laid over the flow glows at night, is invisible by day,
// and cannot possibly touch anything that is not the lava river, because it is placed by position rather
// than recognised by colour.
export const HOVER=.24                  // clear of the ground mesh, which is not exactly at gnd()
export const GLOWBAND=[18,'#8e4414']    // the full width of the flow
export const GLOWCORE=[9.4,'#c2651c']   // and its hotter middle, as the ground paints it

export function lavaGlow(lights,b,gnd){
 if(b.zone!=='Lava river')return
 // Not under the bridges at the chunk ends: the surface there is road, not lava.
 const y0=b.y+VERGE,y1=b.y+B-VERGE,n=4
 for(let k=0;k<n;k++){
  const a=y0+(y1-y0)*k/n,c=y0+(y1-y0)*(k+1)/n,mid=(a+c)/2
  lights.ox=b.x+(LAVA[0]+LAVA[1])/2;lights.oy=mid;lights.oz=gnd(lights.ox,mid);lights.pose(0)
  lights.box(0,0,HOVER,GLOWBAND[0],c-a,.02,GLOWBAND[1])
  lights.box(0,0,HOVER+.03,GLOWCORE[0],c-a,.02,GLOWCORE[1])
 }
}

// The lava fields' pools
// ---------------------------------------------------------------------------------------------------
// The same idea as the river, and far more of it: ground.js paints a pool in 162 of the Lava fields
// chunks - concentric circles at the middle of the chunk, crust at 10.5 m, lava at 9, hotter at 6, white
// hot at 3 - and world.js keeps the rocks twelve metres clear of it. The position is exact and written
// down in two places, so there is nothing to guess: the rings go straight into the emissive layer.
//
// Only the volcanic ones. `pond` is also set on the desert chunk that holds the oasis, and an oasis
// glowing orange after dark would be a memorable bug.
export const POOL=[[9,'#854419'],[6,'#973007'],[3,'#ab2603']]
const FAN=14

export function poolGlow(lights,b,gnd){
 if(!b.pond||!VOLCS.includes(b.zone))return
 const cx=b.x+24,cy=b.y+24
 lights.ox=cx;lights.oy=cy;lights.oz=gnd(cx,cy);lights.pose(0)
 for(let ring=0;ring<POOL.length;ring++){
  const [rad,col]=POOL[ring],z=HOVER+ring*.03
  for(let k=0;k<FAN;k++){
   const a=k/FAN*Math.PI*2,c=(k+1)/FAN*Math.PI*2
   // a fan of quads from the middle; the repeated centre point makes the second triangle zero-area,
   // which costs nothing and saves carrying a triangle helper this file would use once.
   lights.poly(col,0,0,z,Math.cos(a)*rad,Math.sin(a)*rad,z,Math.cos(c)*rad,Math.sin(c)*rad,z,0,0,z)
  }
 }
}
