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
import {chanBand} from './channels.js'

// THE CHANNEL, READ FROM THE ONE PLACE THAT STATES IT, never written down a second time. This said
// "measured out of surface()", and nothing could have measured it there: the arithmetic was spelled out
// inside surface(), per zone, where nothing could call it. Somebody looked at that function and wrote the
// two numbers down here, and four other files did the same under the same sentence. city/channels.js CH
// is the statement and this asks it. Its own check no longer compares this line against the ground -
// after this change that comparison is two copies of one number agreeing with itself - and measures
// the stone bank the ground really leaves between the flow and the road instead, against constants of this file's own that CH cannot produce.
// (the stone banks are ROAD_EDGE..band[0] and band[1]..48-ROAD_EDGE)
export const LAVA=chanBand('Lava river')
// the road, at every edge of the chunk - across the chunk AND along it. Read off the one place a road's
// width is decided (city/roadwidth.js ROAD_EDGE) rather than spelled again here, so the lava flow and the
// stone banks keep clear of the tarmac when the carriageway is widened.
//
// (Reading it into a module-body constant is safe, and deliberately so: ROAD_EDGE is a plain `const` in
// a LEAF module that imports nothing, which is the entire reason city/roadwidth.js exists - see the note
// at the top of it. It can never be reassigned, so capturing it here at module load is the same number
// as reading it on every call would be. If the road's width ever becomes something a player can turn -
// a dial in city/tune.js - this line and the two below it stop being constants and have to become
// functions, and tools/lavabank.mjs measures the bank off the ground rather than off this file, so it
// would say so.)
export const VERGE=ROAD_EDGE
// HOW MUCH STONE THERE ACTUALLY IS between the carriageway and the flow. Not a constant: the ground
// paints lava from u 15 to u 33 and road out to the road's own half width, so the bank is whatever is
// left in between - and it is the thing the road widening ate. At the 6.6 m road this file was written
// against it was 8.4 m; at 9.9 m it is 5.1 m. Everything below that has to fit on the bank is measured
// off this, so widening the road again shrinks the plates instead of standing them in the tarmac.
// NOT EXPORTED, and that is a rule rather than a preference: city/canal.js already exports a BANK of
// its own (how far back from the water a canal bollard stands) and tools/exports.mjs's rule is that no
// name may JOIN a list of two city files exporting the same thing. Nothing outside this file needs it -
// tools/lavabank.mjs measures the bank off the GROUND, which is the right place to measure it from.
const BANK=LAVA[0]-ROAD_EDGE
export const PLATES=4            // slabs a bank, a chunk
// How far a slab's near edge sits back from the lava - AND, now, from the road as well. A plate
// belongs ON the bank, not against either edge of it: one standing in the flow is in the flow, and one
// standing on the white line is street furniture. One number for both, because there is no reason for
// them to differ and two numbers would be two things to get wrong.
export const EDGE=1.4
// SLAB SIZE, smallest to largest, DERIVED FROM THE BANK and no longer written out. It used to be
// [3.2, 5.4], and 5.4 was a number that only ever made sense on an 8.4 m bank: a plate set back EDGE
// from the lava needs EDGE + its own width of stone to stand on, which is 6.8 m, and after the
// widening there were 5.1 m. tools/lavabank.mjs says exactly that arithmetic and went red on it.
//
// So the widest plate is WHAT IS LEFT OF THE BANK once both set-backs are taken off it, and the
// smallest keeps the proportion the hand-written pair had (3.2 of 5.4 is 0.59) - because what that
// pair was really saying is that no two plates on a bank are the same size. At the 6.6 m road this
// file was written against that would have been 3.3 m to 5.6 m, which is the plate it had; at 9.9 m
// it is 1.36 m to 2.30 m. The plates really are smaller than they were, and that is not a check being
// talked round: 5.1 m of stone cannot hold a 5.4 m slab at all, however the number is written. What
// the derivation buys is that the next change to the road's width moves the plates instead of
// standing them in the tarmac - and that tools/lavabank.mjs is then measuring the bank the ground
// actually draws against a plate size that came from the same place.
const NARROW=.59
export const SPAN=[(BANK-2*EDGE)*NARROW,BANK-2*EDGE]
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
