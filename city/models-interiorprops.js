// Inside buildings: furniture, lights, doors and walls - rank 6 in the renovation order (city/catalogue.js, category "interiors").
//
// The models this file is responsible for:
// ifurn iglow idoor iwall iceil
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time - several
// agents in one file is slower than one agent in it, and it can lose work outright. The props are
// moving out one group at a time so the renovation can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now (usually the else-if ladder at
// the end of models.js) and write the better version here. Do NOT copy it: the model chain asks each
// function in turn and the FIRST to say yes wins, so a branch claimed in two places means one of
// them silently never draws again - no error, nothing wrong-looking in the diff - and renovating the
// dead one loses the work. tools/modelsplit.mjs is what catches that; tools/typenames.mjs catches
// two chain functions claiming one name.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// ==================================================================================================
// WHAT IS IN HERE, AND THE ONE THING THAT MAKES THIS CATEGORY UNLIKE EVERY OTHER ONE
//
// Robert: "theres no windows or anything and the staitrs are fake and the elevator is fake."
// The stairs, the lift, the doors and the windows are real now - city/inside.js builds them and
// city/interiors.js moves them. This file draws the FABRIC those rooms are made of: the wall runs
// (iwall), the ceilings (iceil), the door you came in by (idoor), the light each lamp throws
// (iglow), and every stick of furniture in the game (ifurn).
//
// `ifurn` has no shape of its own. It is handed `o.parts` - a list of [x,y,z,w,l,h,colour] boxes -
// by city/inside.js and draws them, so "make the desk more detailed" can be answered in two places,
// and THE PART LISTS ARE NOT IN THIS FILE. They are city/inside.js, which belongs to the agent who
// rebuilt the interiors. So the two things added to ifurn here are the two things a DRAWING can own
// and a data list cannot:
//
//   * per-item variation, because inside.js builds every copy of a piece identically and
//     RENOVATION.md rule 4 says two of the same thing must not be. A hash of the item's own position
//     nudges the WHOLE piece - never a part on its own, or a person comes apart.
//   * legs under anything that floats. A chair in here was a seat and a back with NOTHING under it.
//     Which parts those are is a question about geometry, not about what the piece is called, so the
//     drawing can answer it: a thin slab, off the floor, with a real gap under it, gets four posts.
//
// Anything else - a till on the counter, a pillow on the bed - belongs in the part list, and whoever
// owns city/inside.js should put it there rather than have this file guess at it from the boxes.
//
// A BOX COSTS MORE IN THIS FILE THAN ANYWHERE ELSE IN THE GAME. One office floor of a skyscraper is
// 189 items and every one is rebuilt when the chunk mesh is; 77 of them are wall runs and 74 are
// furniture. So each part below was weighed against how many times it is drawn, and some were taken
// back out after measuring what is actually VISIBLE - see the window pier in wallOf().
import {mix} from './region.js'

// --- the small shared parts ---------------------------------------------------------------------
// (local copies on purpose: models.js exports neither shade nor ring, and adding an export to it
// would be an edit to a file twenty other agents are cutting branches out of right now)
//
// A tint of a colour, CLAMPED. models.js's own shade() multiplies a byte with no ceiling, which is
// harmless on the mid-tones it is used on and produces a THREE-digit byte - '#1141b2' out of
// '#e9eef2' - on anything near white. Every wall and ceiling in here is near white.
const tints=new Map()
function tint(col,k){
 const key=col+'|'+k
 let v=tints.get(key)
 if(v===undefined){
  const n=parseInt(col.slice(1),16)
  v='#'+[16,8,0].map(i=>Math.max(0,Math.min(255,Math.round(((n>>i)&255)*k))).toString(16).padStart(2,'0')).join('')
  tints.set(key,v)
 }
 return v
}
// and a wash of it towards white, for light. Multiplying a colour can only ever make it darker, and
// a pool of lamplight that is darker than the floor it falls on is not light (AUDIT.md: anything
// meant to read at night has to be BRIGHTER than its surroundings, not merely pale).
const washes=new Map()
function wash(col,k){
 const key=col+'|'+k
 let v=washes.get(key)
 if(v===undefined){
  const n=parseInt(col.slice(1),16)
  v='#'+[16,8,0].map(i=>Math.round(((n>>i)&255)+(255-((n>>i)&255))*k).toString(16).padStart(2,'0')).join('')
  washes.set(key,v)
 }
 return v
}
// the hash everything in here varies by: the item's own position, through mix(), because a
// hand-rolled hash ending in a multiply leaves the low bits unmixed and `% 4` reads exactly those
// (AUDIT.md, "Hashing a position"). Masked, never shifted with a bare >>, because mix() hands back
// an unsigned number and >> makes half of them negative.
const spot=o=>mix(0x1f3b,Math.round(o.x*4),Math.round(o.y*4))

export function interiorpropsModel(m,o){
 const {type:t}=o,B=m.box.bind(m)
 if(t==='iwall')return wallOf(m,o,B)
 if(t==='iceil')return ceilingOf(m,o,B)
 if(t==='idoor')return doorOf(m,o,B)
 if(t==='ifurn')return furnitureOf(m,o,B)
 if(t==='iglow')return lightOf(m,o,B)
 return false
}

// ----------------------------------------------------------------------------- iwall: a run of wall
// inside.js cuts every room's four sides into runs and sends them all here as one type with nothing
// but a size, so a run has to say what it is from its own geometry:
//
//   a ROOM wall  stands on the floor and is at least 1.4 m tall - the thing you walk up to
//   a BAND       the spandrel under a window's sill, the band over its head, the lintel over a
//                doorway, the parapet round the stair well: a strip, nothing to lean on
//   a PIER       under 1.05 m along: the slip of wall between two of a window band's lights
//
// WHAT I TOOK BACK OUT AGAIN, AND WHY - the most useful thing on this page. A pier had five boxes
// first: its face, a sill block, a cap, a crown and a cover strip. Then I measured it against what inside.js
// draws AROUND it. Each window's lining puts a 0.26 m jamb hard against the pier on both sides and
// a sill 0.25 m past the opening above and below, and a pier is 0.62 m wide - so TWELVE CENTIMETRES
// of it can be seen, in a vertical strip, and everything else I had put there was behind the
// window's own trim. There are 24 piers on an office floor. A pier now draws its face and one box,
// the mullion cover strip, in the sliver that is actually visible. RENOVATION.md rule 2: every box
// earns its place at the distance it is seen from, and a box nobody can see earns nothing.
//
// The same measurement is why a window band gets one course rather than two: the course on the
// window side is behind the window's own sill trim for all but 12 cm of its length. A parapet is
// thinner than a window band (0.22 against 0.30) and free-standing, so its top IS seen, and it is
// the one low run that gets a coping.
//
// Everything stood proud here is proud on BOTH faces. A partition has a room on each side and the
// model is never told which side you are on.
function wallOf(m,o,B){
 const w=o.w,l=o.l,z0=o.z0||0,top=o.h,base=o.base||0,col=o.col||'#eeeeee'
 const hh=top-z0
 if(hh<=.02||w<=0||l<=0)return true
 const ax=w>=l,len=ax?w:l,th=ax?l:w
 // `a` runs along the wall, `c` across its thickness, `z` up from its foot - so one set of numbers
 // draws a wall on either axis, at any height in the building
 const P=(a,c,z,la,lc,hz,colr)=>B(ax?a:c,ax?c:a,z0+z,ax?la:lc,ax?lc:la,hz,colr)
 const n=spot(o),up=z0-base
 const pier=len<1.05,onFloor=up<.06,room=onFloor&&hh>=1.4

 B(0,0,z0,w,l,hh,col)                                           // the plaster face
 if(pier){
  P(0,0,0,.13,th+.07,hh,tint(col,.78))                          // the mullion cover strip
  return true
 }

 const bh=room?.13+(n&3)*.006:.11                               // the skirting board
 const ch=room?.15:.1                                           // the cornice, or a parapet's coping
 const parapet=onFloor&&th<.27
 if(onFloor)P(0,0,0,len,th+.06,bh,tint(col,.58))
 if(!onFloor||room||parapet)P(0,0,hh-ch,len,th+.05,ch,tint(col,1.09))
 const low=onFloor?bh:0,high=(!onFloor||room||parapet)?hh-ch:hh
 // the bead at each end of the run. At a doorway this is the reveal beside the opening and it is
 // what you look straight at walking through; where two runs meet at a corner inside.js overlaps
 // them by 0.3 m, so that end's bead is buried in the wall next door. Half of them are seen. They
 // stay because the half that is seen is at head height in a doorway, which is the one place
 // indoors you are guaranteed to look at a wall from 30 cm away.
 for(const s of [-1,1])P(s*(len/2-.045),0,0,.09,th+.03,hh,tint(col,1.03))

 if(room){
  const dz=.94+(n&7)*.012                                       // the dado rail, at its own height
  if(dz>low+.16&&dz<high-.12){
   P(0,0,dz,len-.12,th+.1,.075,tint(col,1.17))
   P(0,0,low+.015,len-.42,th+.035,dz-low-.03,tint(col,.9+(n>>>8&3)*.012))   // the wainscot panel
  }
  // a socket on about half of them, in a different place along each wall
  if((n>>>4&1)&&len>1.6)P(((n>>>6&7)/7-.5)*(len-1),0,1.06+(n>>>11&3)*.03,.17,th+.055,.15,'#3b434d')
  // and a framed notice on about half the long ones - the one vibrant thing on a blank wall, a
  // different colour on each, so a corridor of them is not a stencil (RENOVATION.md rule 4)
  if((n>>>5&1)&&len>2.4&&high>2.1){
   const ox=((n>>>9&3)/3-.5)*(len-1.6),oz=1.5+(n>>>13&3)*.04
   P(ox,0,oz,.66,th+.05,.5,'#434d58')
   P(ox,0,oz+.05,.54,th+.08,.4,['#e8473d','#f2af39','#3f6fb0','#4f9a5a','#c74c69'][n%5])
  }
 }else{
  if(len>1.2&&high-low>.2)P(0,0,low+.015,len-.48,th+.03,high-low-.03,tint(col,.91))   // the panel
  // and the thing that breaks the run up: a joint strip down a long band, a keystone on a short one
  if(high-low>.06){
   if(len>3.4)P(((n>>>7&3)/3-.5)*len*.5,0,low,.12,th+.055,high-low,tint(col,.76))
   else P(0,0,Math.max(low,high-.44),.3,th+.055,Math.min(.42,high-low),tint(col,.76))
  }
 }
 return true
}

// --------------------------------------------------------------------------- iceil: a room's ceiling
// One box used to be the whole of it: a slab the size of the room, in one colour, and that is what
// you see when you look up in every room in the game. A ceiling is the biggest unbroken surface
// indoors and there are only TWO of them on an office floor, so it is the cheapest place in this
// file to spend boxes and the easiest place to notice that nothing was spent.
function ceilingOf(m,o,B){
 const w=o.w,l=o.l,z0=o.z0||0,top=o.h,col=o.col||'#dddddd'
 if(w<=0||l<=0)return true
 const n=spot(o),ax=w>=l,lng=ax?w:l,shrt=ax?l:w
 const P=(a,c,z,la,lc,hz,colr)=>B(ax?a:c,ax?c:a,z,ax?la:lc,ax?lc:la,hz,colr)
 B(0,0,z0,w,l,Math.max(.04,top-z0),col)                         // the slab
 // the cornice, inset to land on the inner face of the walls (inside.js oversizes a ceiling by .3
 // on every side, so its own edge is buried in the wall it sits on)
 const cw=Math.max(.6,lng-.6),cl=Math.max(.6,shrt-.6)
 for(const s of [-1,1]){
  P(0,s*(cl/2-.07),z0-.13,cw,.14,.17,tint(col,1.13))
  P(s*(cw/2-.07),0,z0-.13,.14,cl-.28,.17,tint(col,1.13))
 }
 // the beams, across the short way, which is how a floor plate is actually spanned
 const beams=Math.max(2,Math.min(4,Math.round(lng/5.2)))
 for(let k=0;k<beams;k++)P((k+.5)/beams*cw-cw/2+((n>>>3&3)-1.5)*.05,0,z0-.17,.34,cl-.3,.21,tint(col,.82))
 // the tile grid hung under them - T-bars, not a whole ceiling of tiles
 const bars=Math.max(2,Math.min(9,Math.round(shrt/1.45)-1))
 for(let k=1;k<=bars;k++)P(0,k/(bars+1)*cl-cl/2,z0-.06,cw-.1,.07,.08,tint(col,1.06))
 // THE LIGHT PANELS. The only thing up there that is not the colour of the room, and the reason you
 // can tell which way an office floor runs from the ceiling alone. Two rows of them, because one row
 // of three on an 18 m plate read as three stray tiles rather than as lighting - which is what the
 // first version of this looked like when I rendered the ceiling from underneath.
 const lights=Math.max(2,Math.min(4,Math.round(lng/5)))
 for(let k=0;k<lights;k++)for(const s of [-1,1])
  P((k+.5)/lights*cw-cw/2+((n>>>(k+2)&1)-.5)*.3,s*cl*.24,z0-.07,1.35,.7,.09,'#fff3cf')
 // the service duct down one side, and the sprinkler heads on their drops
 P(((n>>>9&3)/3-.5)*cl*.5,0,z0-.26,cw-.5,.46,.22,'#9aa3ad')
 for(let k=0;k<3;k++)P((k+.5)/3*cw-cw/2,((n>>>(k+12)&1)?.3:-.3)*cl,z0-.14,.13,.13,.1,'#c0392b')
 return true
}

// -------------------------------------------------------- idoor: the door you came in by, shut again
// inside.js stands a frame in front of this one - jambs, a head, two sheets of glass and a push bar -
// so what is wanted HERE is the leaf: the thing shut behind you, seen from the room side. It was one
// brown slab 1.9 m wide and 2.6 m tall, which is not a door's proportions at all. A door is 2.1 m
// (RENOVATION.md rule 5, and the player is 1.7 m); the half metre over it is a transom. There is one
// of these per interior, so it can afford to be the most detailed thing in the file.
function doorOf(m,o,B){
 const w=o.w,l=o.l,z0=o.z0||0,H=o.h-z0
 if(H<=.1||w<=0||l<=0)return true
 const ax=w>=l,len=ax?w:l,th=ax?l:w
 const P=(a,c,z,la,lc,hz,colr)=>B(ax?a:c,ax?c:a,z0+z,ax?la:lc,ax?lc:la,hz,colr)
 const wood='#6b4a33',steel='#8d949c',lite='#9fd3e8'
 const leaf=Math.min(2.1,H-.08),half=len/4,wide=(len-.16)/2
 for(const s of [-1,1]){
  P(s*half,0,.04,wide,th,leaf-.04,wood)                         // the two leaves
  P(s*half,0,.04,wide,th+.035,.3,'#b9bfc7')                     // their kick plates
  P(s*half,0,leaf*.5,wide-.26,th+.02,leaf*.4,lite)              // their vision lights
  for(const z of [.44,leaf-.52])P(s*(len/2-.07),0,z,.1,th+.045,.17,steel)   // the hinges
 }
 P(0,0,.04,.14,th+.02,leaf-.04,tint(wood,.72))                   // the meeting stile
 P(0,0,leaf-.2,len,th+.02,.2,tint(wood,1.14))                    // the head rail
 P(0,0,0,len,th+.09,.05,steel)                                   // the threshold plate
 if(H-leaf>.12)P(0,0,leaf+.03,len-.1,th-.05,H-leaf-.06,lite)     // the transom over it
 P(0,.16,1.14,.13,.09,.13,'#e2b13c')                             // the lever, on the room side
 P(.5,.14,leaf-.32,.34,.14,.12,steel)                            // the closer at the head
 // THE EXIT SIGN, and the one measurement worth keeping about it: inside.js stands a frame in front
 // of this door whose head is 0.42 m deep and tops out 0.38 m above the opening, so a sign hung
 // where the old one was is behind it. This one sits above the frame's head and 0.16 m further into
 // the room - a box on the wall with a lit face, not a plate painted on one.
 P(0,.2,H+.52,1.02,.22,.36,'#39404a')
 P(0,.3,H+.56,.88,.09,.26,'#2f9e44')
 m.text('EXIT',0,.36,z0+H+.69,.26,'#fffce9',.8)
 return true
}

// ------------------------------------------------------------------ iglow: the light a lamp throws
// A lamp's BODY is furniture: inside.js draws its post and shade, or a torch's bracket and flame, as
// ifurn at the same spot, and third.js hangs a soft sprite on this item. What was missing is
// everything the light does to the room, which cannot live in the furniture because it does not
// belong to the lamp - it belongs to where the lamp is.
//
// FIVE TO TEN COLOURS, AND WHY THIS ONE IS FIVE OF ONE COLOUR. The palette rule is about a model
// reading as parts rather than as one object with seams. A light IS one colour - that is what a
// light is - so the five here are five steps of its own, the falloff drawn as cubey tiers instead of
// a gradient, which is the answer this game gives everywhere else. A sixth hue would be a worse
// model that passed a better count. (RENOVATION.md asks for the over-ten case to be declared where
// it is written; this is the same declaration pointing the other way.)
//
// The pool is kept to 1.3 m across on purpose. A lamp stands about 0.7 m off a wall and a torch 0.4,
// a wall is 0.3 m thick, and a plate wider than this reaches through one and lights the room next
// door - which is how a mistake in here reads: not as a bad light, as a bright line on a far wall.
function lightOf(m,o,B){
 const base=o.base||0,z=o.z||0,col=o.col||'#ffd78a'
 const n=spot(o),v=(n&7)*.02,dx=((n>>>3&7)/7-.5)*.14,dy=((n>>>6&7)/7-.5)*.14
 B(dx,dy,base+.012,1.3+v,1.3+v,.02,wash(col,.7))                 // the pool on the floor, two tiers
 B(dx*.5,dy*.5,base+.024,.72+v*.5,.72+v*.5,.02,wash(col,.46))
 B(0,0,base+z-.22,.74,.74,.03,wash(col,.3))                      // the lit underside of the shade
 B(0,0,base+z-.06,.2,.2,.12,wash(col,.88))                       // the core
 B(0,0,base+z+.2,.54,.54,.03,wash(col,.58))                      // and the wash up off the top
 return true
}

// --------------------------------------------------------------- ifurn: every stick of furniture
// o.parts is the piece: [x, y, z above this storey's floor, w, l, h, colour]. inside.js writes those
// lists; this draws them. The note at the top of the file says why the two things added here are the
// two a drawing can own and a data list cannot.
//
// 1. THE WHOLE PIECE MOVES, NEVER A PART. A per-part jitter takes a person's head off their
//    shoulders. One offset, hashed off the item's own position, goes on every part of it: the desk
//    moves, the desk stays a desk, and a row of eight of them stops being a stencil.
// 2. LEGS UNDER WHAT FLOATS. A chair here is a seat and a back with nothing underneath. So: a thin
//    slab, between a quarter of a metre and a metre off the floor, wide enough to sit on, with a
//    real gap under it, gets four posts down to whatever IS under it.
//
// AND THE PIECES THIS PASS MUST NOT TOUCH. A window's lining and a doorway's lining are ifurn too,
// and a window sill is a thin slab a metre off the floor - exactly what rule 2 looks for - while a
// lining nudged 2 cm sideways opens a slit of daylight down the edge of its opening. Both are
// skipped by one test: a piece with a part 2.5 m or taller is a lining, because nothing you sit on,
// eat off or sleep in is 2.5 m tall in one box. Measured over every layout in the game, the legs
// pass fires on chairs and on nothing else.
const SLAB=.17,LOW=.24,HIGH=1.02,GAP=.18,LINING=2.5
function furnitureOf(m,o,B){
 const parts=o.parts;if(!parts||!parts.length)return true
 const base=o.base||0,n=spot(o)
 let lining=false
 for(const p of parts)if(p[5]>=LINING){lining=true;break}
 const dx=lining?0:((n&15)/15-.5)*.036,dy=lining?0:(((n>>>4)&15)/15-.5)*.036
 for(const p of parts){
  B(p[0]+dx,p[1]+dy,base+p[2],p[3],p[4],p[5],p[6])
  if(lining||p[5]>SLAB||p[2]<LOW||p[2]>HIGH||p[3]<.22||p[4]<.22)continue
  let under=0                                 // the highest thing standing under this slab
  for(const q of parts){
   if(q===p||q[2]>=p[2]-.05)continue
   if(Math.abs(q[0]-p[0])>(p[3]+q[3])/2-.02||Math.abs(q[1]-p[1])>(p[4]+q[4])/2-.02)continue
   under=Math.max(under,Math.min(q[2]+q[5],p[2]))
  }
  if(p[2]-under<GAP)continue
  const t=Math.min(.1,p[3]*.3,p[4]*.3),ix=p[3]/2-t/2-.04,iy=p[4]/2-t/2-.04,col=tint(p[6],.66)
  for(const sx of [-1,1])for(const sy of [-1,1])
   B(p[0]+dx+sx*ix,p[1]+dy+sy*iy,base+under,t,t,p[2]-under,col)
 }
 return true
}
