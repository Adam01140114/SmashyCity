// The Frozen river
// ---------------------------------------------------------------------------------------------------
// The last corridor with nothing on it. The Rail line had a ballast bed and no rails, the Grand canal a
// channel and nothing on it, the Lava river seventeen metres of molten rock and eight rocks - and the
// Frozen river has **twenty-four metres of ice**, wider than any of them, with the snow banks and the
// road either side carrying the same furniture as the fields.
//
// What is on a frozen river in winter is people fishing through it. A hut, a hole cut beside it, a stool
// and a pile of auger spoil - out on the ice, well clear of both banks, because nobody sets up where the
// ice meets the land and nobody wants a shack in the road.
//
// It blocks. A hut is a solid thing and hitting one should take it apart; wood in game.js is 14 points,
// which is a hut-sized amount of strength.
import {B} from './world.js'
// A ROAD'S HALF WIDTH, from the one place it is decided. A road runs along every chunk boundary and
// is bridged across the river there, so where a hut may stand along the chunk is the road's business
// rather than this file's - see BANKS below.
import {ROAD_EDGE} from './roadwidth.js'
import {chanBand} from './channels.js'

// THE CHANNEL, READ FROM THE ONE PLACE THAT STATES IT, never written down a second time. This said
// "measured out of surface()", and nothing could have measured it there: the arithmetic was spelled out
// inside surface(), per zone, where nothing could call it. Somebody looked at that function and wrote the
// two numbers down here, and four other files did the same under the same sentence. city/channels.js CH
// is the statement and this asks it. Its own check no longer compares this line against the ground -
// after this change that comparison is two copies of one number agreeing with itself - and measures
// whether the ice the ground lays is wide enough for a hut and its hole instead, against constants of this file's own that CH cannot produce.
export const ICE=chanBand('Frozen river')
export const CLEAR=4.5           // how far from the bank edge a hut will sit
export const HUT=[2.3,2.8,2.1]   // across, along, tall
export const HOLE=1.05           // the cut, beside the hut
// HOW FAR THE HUT KEEPS OFF THE ROAD AT EACH END OF THE CHUNK - two metres of ice between the hut's
// own corner and the tarmac, which is the only part of this that is a choice. It used to be written
// as a band `v = 10 + rand*28`, and those two numbers were the 6.6 m carriageway: 10 minus half the
// hut's 2.8 m length is 8.6, which cleared a 6.6 m road edge by exactly this two metres. The road
// went to 9.9 and the band did not, so the huts stood in the bridge - tools/icefishing.mjs caught it
// the moment its sweep was widened enough to find the zone at all ("a hut at -36,219 has a corner on
// road"). Derived now, so the band follows the road.
//
// A FUNCTION AND NOT A CONSTANT, and that is not a style choice: `B` comes from city/world.js and
// this file is inside world.js's import cycle, so a module-body `const` that reads B dies on "Cannot
// access 'B' before initialization" depending only on which file node loaded first. Measured: writing
// this as a const took tools/icefishing.mjs down with that exact message. (ROAD_EDGE is safe either
// way - city/roadwidth.js imports nothing, which is the whole reason it exists - but B is not.)
export const BANKS=2
const along=()=>{const m=ROAD_EDGE+HUT[1]/2+BANKS;return [m,B-m]}

export const WALLS=['#9d4b3f','#4a6b7c','#7a6246','#55704f']   // painted boards, which is what they are
export const ROOF='#3b3f46'
export const SPOIL='#dfe9f2'
export const WATER='#1d3b4a'

const mix=(s,i,j)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}

export function iceFishingIn(seed,b,groundAt){
 if(b.zone!=='Frozen river')return b
 const r=mix(seed^0x1ce0,b.i,b.j)
 if(r%3)return b
 // Across the ice: anywhere from CLEAR inside one bank to CLEAR inside the other, so the huts are not
 // all down the middle in a line.
 const span=(ICE[1]-CLEAR)-(ICE[0]+CLEAR)
 const u=ICE[0]+CLEAR+((r>>>5)%1000)/1000*span
 // Along the chunk, clear of the road at both ends - the roads run across the chunk as well as along it.
 const [v0,v1]=along()
 const v=v0+((r>>>15)%1000)/1000*(v1-v0)
 const x=b.x+u,y=b.y+v
 b.items.push({type:'icehut',owner:b.id,id:b.id+'/h'+b.items.length,x,y,w:HUT[0],l:HUT[1],h:HUT[2],
  g:groundAt(seed,x,y),block:true,mat:'wood',style:(r>>>25)%WALLS.length,face:(r>>>11)&1})
 return b
}

export function iceFishingModel(m,o){
 if(o.type!=='icehut')return false
 const wall=WALLS[o.style%WALLS.length]
 const [W,L,H]=HUT
 const side=o.face?1:-1
 // the hut: boards, a shallow roof overhanging a little, a stovepipe and a door on one end
 m.box(0,0,H/2,W,L,H,wall)
 m.box(0,0,H+.06,W+.26,L+.26,.12,ROOF)
 m.box(W*.26,-side*(L/2-.5),H+.44,.17,.17,.62,ROOF)         // the stovepipe
 m.box(0,side*(L/2+.02),H*.42,W*.42,.07,H*.78,'#2f2b28')    // the door
 m.box(-W*.3,side*(L/2+.05),H*.42,.1,.07,.1,'#c9b27a')      // its handle
 // the hole cut in the ice beside it, the spoil piled round it, and a stool
 const hx=side*0+W/2+HOLE*.8
 m.box(hx,0,.02,HOLE,HOLE,.04,WATER)
 for(const [dx,dy] of [[-.72,.1],[.68,-.3],[.1,.74],[-.2,-.7]])
  m.box(hx+dx*HOLE,dy*HOLE,.07,HOLE*.42,HOLE*.42,.14,SPOIL)
 m.box(hx+HOLE*1.2,-HOLE*.6,.22,.42,.42,.44,'#6b5a42')
 return true
}
