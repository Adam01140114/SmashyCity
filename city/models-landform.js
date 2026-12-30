// Big landform - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// mesa butte spike seaStack naturalArch hoodoos
//
// WHERE THEY CAME FROM. mesa, butte and spike were CUT out of city/models-rock.js and seaStack out
// of city/scenic.js prop(); naturalArch and hoodoos are new. Cut, not copied: the model chain asks
// each function in turn and the FIRST to say yes wins, so a branch claimed in two places means one of
// them silently never draws again - no error, nothing wrong-looking in the diff - and renovating the
// dead copy loses the work. tools/modelsplit.mjs catches a branch left behind in the else-if ladder
// at the end of city/models.js; tools/typenames.mjs catches two chain functions claiming one name.
//
// WHERE THEY ARE PUT ON THE GROUND, because a model nobody places is a model nobody sees and
// tools/catalogue.mjs fails on it: mesa and butte in the desert Canyon zone (city/world.js), butte
// again stacked and outcropped by city/divide.js and city/wilds.js, spike through the volcanic
// zones (city/world.js), seaStack along the north coast (city/scenic.js) and the frontier shore
// (city/frontier.js), and naturalArch and hoodoos on the floor of a desert gorge
// (city/canyon.js canyonIn).
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHAT THESE SIX HAVE IN COMMON, AND WHY THEY ARE TOGETHER. They are the SKYLINE rock: a mesa is
// 16 m across and a sea stack 30 m tall, and you see both of them from a kilometre away long before
// you ever stand next to one. So RENOVATION.md rule 2 decides every box in here. What earns its
// place on a thing that size is what changes the SILHOUETTE or the horizontal banding - strata beds
// of unequal thickness, a caprock standing proud of the bed under it, a talus skirt banked round the
// feet, a gully cut down one face, a shoulder that has already collapsed, a buttress rib standing
// out of the wall. A pebble on top of a mesa is invisible from the only place anybody looks at it.
//
// The one relationship that IS the shape of a mesa and a butte: one hard slab outlasts the soft beds
// under it, so the cap is drawn WIDER than the bed below it and the undercut beneath is in shadow.
// Lose that and the model is a wedding cake. Everything else here is weather acting on that.
import {mix} from './region.js'

// THE STONE. Every colour is a different ROCK, not a shade of one: the Mesher already darkens a
// box's sides for us, so hand-shading a face only makes it look dirty (RENOVATION.md rule 3). Seven
// named beds per family, and a model draws all seven, which is how each one lands inside Robert's
// five-to-ten without anybody counting by hand. `sea` is the family city/scenic.js had inline for
// the sea stack, kept so the north coast still looks like itself.
const ROCK={
 red  :{body:'#b05f38',dark:'#8c4830',band:'#c97a4a',cap:'#e09a67',crack:'#5a3026',scree:'#9c5c3e',moss:'#8c9a4e'},
 clay :{body:'#a8562f',dark:'#833f27',band:'#c0703d',cap:'#d98f55',crack:'#52291f',scree:'#92512f',moss:'#7f8f46'},
 grey :{body:'#8b8375',dark:'#6d675d',band:'#a0968a',cap:'#b6ac9c',crack:'#474440',scree:'#7e7669',moss:'#788b4a'},
 ash  :{body:'#4a4244',dark:'#372f33',band:'#5c5256',cap:'#6e6367',crack:'#231f22',scree:'#403a3d',moss:'#a8a152'},
 sea  :{body:'#775b4f',dark:'#55484a',band:'#876d61',cap:'#a48b72',crack:'#39302f',scree:'#6c5b53',moss:'#838c57'},
}
// Obsidian is hot rock, and a sea stack is wet rock: the two families that need a colour the beds
// cannot give them. EMBER and GLOW are the heat in a fissure; TIDE is the weed on the splash zone
// and GUANO the white the birds leave on a cap, which is what names a sea stack from two miles off.
const EMBER='#ff7a2a',GLOW='#ffb152'
const TIDE='#2f3a2c',GUANO='#e8e4d6'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(7,Math.round(o.x*4),Math.round(o.y*4))
// A SECOND MIX PER PART, rather than a different slice of one hash - and this is a real bug fixed on
// the way in, not a flourish. Reading bit k of one 32-bit number runs out at bit 31, and JavaScript
// shifts modulo 32, so a nine-bed stack asking for bit 35 silently gets bit 3 again and two beds
// move together for ever. These models have more nameable parts than a hash has bits, so every part
// re-mixes the hash with its own index: it cannot run out and it cannot alias.
const bits=(n,k)=>(Math.imul(n^Math.imul(k+1,0x9e3779b1),0x85ebca6b)>>>13)>>>0
// a signed wobble in [-amp,amp] - the thing that stops anything being uniform (rule 4)
const vary=(n,k,amp)=>(((bits(n,k)&7)/7)-.5)*2*amp
const pick=(n,k,m)=>bits(n,k+777)%m

// WHICH SIDE OF THE BODY A PART IS ON. The 2D city paints in call order, so a ledge on the far side
// has to go down BEFORE the mass that hides it and one on the near side AFTER. (0,0) means "sitting
// on top", which always goes after. In 3D there is no canvas, every part draws once, and the depth
// buffer sorts them - which is why this reads `!m.c` first.
const after=(m,nx,ny)=>!m.c||(!nx&&!ny)||nx*m.ax+ny*m.ay>0
const around=(m,core,...parts)=>{
 for(const p of parts)if(!after(m,p[0],p[1]))p[2]()
 core()
 for(const p of parts)if(after(m,p[0],p[1]))p[2]()
}

// SCREE: a rock's own debris at its foot, returned as parts so each chip is ordered against the body
// by which side of it the chip is on. A CHIP HAS TO TOUCH THE ROCK IT FELL OFF, so the radius is
// clamped to the body's edge along the chip's own bearing - scree piles AGAINST a rock, and a pebble
// hanging a hand's breadth clear of one is how tools/connected.mjs reports a model in two pieces.
const screeParts=(B,n,count,R,s,cols,z=0,hw=R,hl=R,cx=0,cy=0)=>{
 const out=[]
 for(let k=0;k<count;k++){
  const a=k*2.399+(bits(n,k*3+40)&15)/16*1.45
  const c=s*(.42+(bits(n,k*3+41)&3)*.2)
  const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
  const edge=Math.min(ca>1e-4?hw/ca:1e9,sa>1e-4?hl/sa:1e9)
  const rr=Math.min(R*(.78+(bits(n,k*3+42)&7)/22),edge+c*.4)
  const x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr
  out.push([x-cx,y-cy,()=>B(x,y,z,c,c*.82,c*.62,cols[k%cols.length])])
 }
 return out
}

// THE STRATA, bottom to top. Each entry is [how thick, which rock, how far it is weathered BACK] as
// fractions, and the soft partings are the point: a thin bed drawn NARROWER than the hard beds either
// side of it is a shadow line you can read across a whole valley, which is what makes layered rock
// look layered rather than striped. Each bed is also nudged off centre by the hash, so the wall steps
// instead of sloping, and no two of them step by the same amount.
//
// Kept as data rather than as a second `t===` test on the type: tools/modelsplit.mjs reads this file
// for the names it claims, and one name appearing once is how it tells a COPIED branch from a cut one.
const MESA_BEDS =[[.15,'body',0],[.05,'crack',.08],[.14,'dark',0],[.05,'crack',.07],[.16,'band',0],[.04,'crack',.08],[.16,'body',0],[.09,'dark',0],[.16,'band',0]]
const BUTTE_BEDS=[[.17,'body',0],[.05,'crack',.08],[.13,'dark',0],[.04,'crack',.07],[.15,'band',0],[.05,'crack',.08],[.14,'body',0],[.11,'dark',0],[.16,'band',0]]
const STACK_BEDS=[[.16,'body',0],[.05,'crack',.07],[.15,'band',0],[.12,'dark',0],[.05,'crack',.08],[.17,'body',0],[.14,'band',0],[.16,'dark',0]]
const narrowest=(spec,taper)=>spec.reduce((m,[,,inset],k)=>Math.min(m,1-k*taper-inset-.025),1)
const bedStack=(B,n,r,w,l,z0,H,spec,taper,lean=0)=>{
 let z=z0
 spec.forEach(([f,kind,inset],k)=>{
  const nar=1-k*taper-inset-Math.abs(vary(n,k+3,.02))
  B(lean*k+vary(n,k+21,w*.015),vary(n,k+37,l*.015),z,w*nar,l*nar,H*f+.05,r[kind])
  z+=H*f
 })
 return z
}
// BUTTRESS RIBS: a column of harder rock left standing out of the wall, with its own weathered cap.
// Two of them on opposite faces read from a long way off because they break the wall's straight edge
// - which is rule 4 applied to a silhouette rather than to a size. Placed off the wall's own
// half-width so they touch the rock they came out of whatever the beds did above.
const ribs=(B,n,r,w,l,z0,H,count,key)=>{
 const out=[]
 for(let k=0;k<count;k++){
  const [nx,ny]=[[1,0],[0,1],[-1,0],[0,-1]][(k+pick(n,key,4))%4]
  const off=vary(n,key+k*2+1,.22)                       // never on the middle of a face
  const rw=(ny?w*.2:w*.07)+.12,rl=(nx?l*.2:l*.07)+.12
  const rh=H*(.52+(bits(n,key+k*2+2)&7)/14)             // and never the same height twice
  const x=nx*(w*.5-rw*.22)+ny*w*off,y=ny*(l*.5-rl*.22)+nx*l*off
  out.push([nx,ny,()=>{
   B(x,y,z0,rw,rl,rh,r.body)
   B(x,y,z0+rh,rw*1.12,rl*1.12,Math.max(.25,H*.035),r.cap)
  }])
 }
 return out
}
// THE TALUS SKIRT: what has already come off, banked against all four feet, a different depth each.
// Kept kerb-low and close in on purpose - it reaches outside the box the item claims, and anything
// TALL out there is something you drive straight through (tools/sizes.mjs).
const talus=(B,n,r,w,l,z0,sc,key)=>
 [[1,0],[-1,0],[0,1],[0,-1]].map(([nx,ny],k)=>[nx,ny,()=>{
  const dep=sc*(.7+(bits(n,key+k)&3)*.22)
  B(nx*(w/2+dep*.3),ny*(l/2+dep*.3),Math.max(z0,-.4),ny?w*.86:dep,nx?l*.86:dep,Math.max(.3,sc*.3),r.scree)
 }])

export function landformModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='mesa'){
  // A TABLE OF RED ROCK. Parts: the footslope plinth, nine beds of which three are soft partings
  // weathered back into shadow, the undercut, THE CAPROCK standing proud of it, the hard skin on top,
  // a dry scrub crown, a talus apron on each of the four feet and a wedge in each corner, four
  // buttress ribs, a gully cut down one face with its debris fan, a wind-cut alcove in another, the
  // shoulder that has already collapsed with the block of it lying at the foot, a rubble bench part
  // way up with the recess behind it, a chimney crack on the far side, scrub on the bench, and scree.
  const n=hashOf(o)^Math.imul(s|0,668265263),r=ROCK[(n&1)?'red':'clay']
  const T=h,capH=Math.max(.5,T*.07),brim=T-capH*2
  const sc=Math.max(.5,Math.min(2.2,Math.min(w,l)/6))
  const gx=pick(n,13,2)?1:-1,gy=pick(n,14,2)?1:-1
  const core=()=>{
   B(0,0,-.4,w*1.09,l*1.09,Math.max(.45,T*.055),r.scree)                 // the footslope it stands on
   bedStack(B,n,r,w,l,0,brim,MESA_BEDS,.022)
   B(vary(n,61,w*.02),0,brim,w*.84,l*.84,capH,r.dark)                    // the undercut, in shadow
   B(0,0,brim+capH,w*.95,l*.95,capH,r.cap)                               // THE CAPROCK, standing proud
   B(0,0,brim+capH*2,w*.88,l*.88,.1,r.band)                              // the hard skin on top of it
   B(vary(n,63,w*.16),vary(n,64,l*.16),brim+capH*2+.1,w*.2,l*.26,.16,r.moss)   // dry scrub, in two
   B(vary(n,65,w*.22),vary(n,66,l*.22),brim+capH*2+.1,w*.14,l*.16,.12,r.moss)   // patches, never centred
  }
  const benchZ=brim*(.38+pick(n,71,3)*.08)
  around(m,core,
   ...talus(B,n,r,w,l,0,sc,80),
   // the corner wedges, so the skirt goes right round instead of stopping at four pads
   ...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([nx,ny],k)=>[nx,ny,()=>{
    const d=sc*(.5+(bits(n,90+k)&3)*.18)
    B(nx*(w/2-d*.1),ny*(l/2-d*.1),-.4,d*1.5,d*1.5,Math.max(.3,sc*.26),r.scree)
   }]),
   ...ribs(B,n,r,w,l,0,brim,4,101),
   [gx,0,()=>{                                                           // the gully, and what it dumped
    B(gx*w*.47,vary(n,17,l*.22),brim*.1,Math.max(.22,w*.07),l*.2,brim*.88,r.crack)
    B(gx*w*.51,vary(n,17,l*.22),brim*.1,Math.max(.16,w*.04),l*.1,brim*.62,r.dark)
    B(gx*(w*.5+sc*.5),vary(n,17,l*.22),-.3,sc*1.5,l*.3,Math.max(.35,sc*.4),r.scree)}],
   [0,gy,()=>{                                                           // the wind-cut alcove
    B(0,gy*l*.45,brim*.66,w*.36,Math.max(.22,l*.08),capH*1.5,r.crack)
    B(0,gy*l*.41,brim*.7,w*.26,Math.max(.16,l*.06),capH*1.1,r.dark)}],
   [-gx,gy,()=>{                                                         // the collapsed shoulder, and
    B(-gx*w*.44,gy*l*.3,brim*.72,w*.2,l*.2,capH*2.1,r.dark)              // the scar it left in the cap
    const bx=-gx*(w*.5-sc*.2),bz=-.3                                     // with its block at the foot
    B(bx,gy*l*.2,bz,sc*1.2,sc*1.1,sc*1,r.body)
    B(bx,gy*l*.2,bz+sc,sc*.84,sc*.76,sc*.3,r.cap)}],
   [-gx,-gy,()=>{                                                        // the rubble bench, and its recess
    B(-gx*(w*.5-w*.03),-gy*l*.18,benchZ,w*.1,l*.44,Math.max(.3,sc*.3),r.scree)
    B(-gx*w*.46,-gy*l*.18,benchZ+Math.max(.3,sc*.3),Math.max(.18,w*.05),l*.36,brim*.14,r.crack)
    B(-gx*(w*.5-w*.02),-gy*l*.3,benchZ+Math.max(.3,sc*.3),w*.07,l*.12,.3,r.moss)}],
   [0,-gy,()=>B(vary(n,121,w*.2),-gy*l*.48,brim*.2,Math.max(.2,w*.05),Math.max(.18,l*.05),brim*.7,r.crack)],
   ...screeParts(B,n,6,Math.min(w,l)*.78,sc*.8,[r.scree,r.dark],0,w*.5,l*.5))
  return true
 }

 if(t==='butte'){
  // THE SAME ROCK LEFT AS A TOWER, so the beds are cut thinner and the whole thing reads as height.
  // Parts: a neck of soft rock at the foot, nine beds with three soft partings, the undercut, the
  // caprock, its hard skin, a scrub crown, four talus aprons, four buttress ribs, a chimney crack
  // the full height with the shadow inside it, a visor of harder rock overhanging one face, the
  // sister pinnacle that split off and still leans on it, the block already down at the foot, a
  // gully with its fan, scrub, and scree.
  // A `stack` butte sits almost on the ground with scrub grown right over its top; an `outcrop`
  // butte is the same rock pushed a full height into the slope it stands in.
  const n=hashOf(o)^Math.imul(s|0,668265263),r=ROCK[(n&1)?'red':'clay']
  const out=!!o.outcrop,z0=out?-h:o.stack?-.3:0,T=h-z0
  const capH=Math.max(.5,T*.07),brim=T-capH*2
  const sc=Math.max(.5,Math.min(2.2,Math.min(w,l)/6))
  const nar=narrowest(BUTTE_BEDS,.026)                                   // how far the wall steps in
  const gx=pick(n,13,2)?1:-1,gy=pick(n,14,2)?1:-1
  const core=()=>{
   B(0,0,Math.max(z0,-.5),w*1.14,l*1.14,Math.max(.5,T*.05),r.scree)      // the neck of softer rock
   bedStack(B,n,r,w,l,z0,brim,BUTTE_BEDS,.026)
   B(vary(n,61,w*.02),0,z0+brim,w*.82,l*.82,capH,r.dark)                 // the undercut
   B(0,0,z0+brim+capH,w*.96,l*.96,capH,r.cap)                            // THE CAPROCK
   B(0,0,z0+brim+capH*2,w*.88,l*.88,.1,r.band)                           // its hard skin
   const sw=o.stack?.64:.32                                              // a whole crown if it is a stack
   B(vary(n,63,w*.1),vary(n,64,l*.1),z0+T+.1,w*sw,l*sw,o.stack?.66:.14,r.moss)
  }
  around(m,core,
   ...talus(B,n,r,w,l,z0,sc,80),
   ...ribs(B,n,r,w,l,z0,brim,4,101),
   [gx,0,()=>{                                                           // the chimney, full height
    B(gx*w*.47,vary(n,17,l*.2),z0+brim*.06,Math.max(.2,w*.08),l*.22,brim*.9,r.crack)
    B(gx*w*.43,vary(n,17,l*.2),z0+brim*.06,Math.max(.14,w*.05),l*.14,brim*.8,r.dark)}],
   [0,gy,()=>B(0,gy*l*nar*.5,z0+brim*.78,w*.5,l*.18,Math.max(.3,capH*.6),r.cap)],       // the visor
   [-gx,0,()=>{                                                          // the sister pinnacle, leaning
    const px=-gx*w*.54,ph=brim*(.42+pick(n,131,4)*.07)                   // on the rock it split from
    B(px,gy*l*.12,Math.max(z0,-.4),w*.3,l*.3,ph,r.body)
    B(px,gy*l*.12,Math.max(z0,-.4)+ph,w*.34,l*.34,Math.max(.22,capH*.5),r.band)
    B(px,gy*l*.12,Math.max(z0,-.4)+ph+Math.max(.22,capH*.5),w*.26,l*.26,Math.max(.25,capH*.6),r.cap)}],
   [-gx,-gy,()=>{                                                        // the block already down
    const bx=-gx*(w*.5-sc*.18)
    B(bx,-gy*l*.26,Math.max(z0,-.3),sc*1.1,sc*1,sc*.9,r.body)
    B(bx,-gy*l*.26,Math.max(z0,-.3)+sc*.9,sc*.78,sc*.7,sc*.28,r.cap)}],
   [0,-gy,()=>{                                                          // the gully and its fan
    B(vary(n,121,w*.16),-gy*l*.47,z0+brim*.12,Math.max(.18,w*.07),Math.max(.18,l*.06),brim*.74,r.crack)
    B(vary(n,121,w*.16),-gy*(l*.5+sc*.45),Math.max(z0,-.3),w*.3,sc*1.4,Math.max(.32,sc*.34),r.scree)
    B(vary(n,121,w*.16),-gy*(l*.5+sc*.2),Math.max(z0,-.3)+Math.max(.32,sc*.34),w*.14,sc*.5,.26,r.moss)}],
   ...screeParts(B,n,5,Math.min(w,l)*.8,sc*.8,[r.scree,r.dark],Math.max(z0,-.2),w*.5,l*.5))
  return true
 }

 if(t==='spike'){
  // AN OBSIDIAN SPIKE: stepped blocks that narrow AND lean as they go up, so the thing is a crooked
  // stack and not a cone. Parts: the rubble collar it stands in, seven steps, two ash beds through
  // it, the tip as its own block tilted off the stack with a flake broken off it, the fissure down
  // one face with a seam of heat and a white core in it, a splinter leaning on the far flank with
  // its own cap, a second small spike pushing up at the foot, a glassy flake pane on one face with
  // the bright edge the light catches, the hot fracture at the base, sulphur on the tip, shattered
  // glass round the foot, and scree.
  //
  // PALETTE spike 9 - obsidian is hot rock: the seven beds plus EMBER and GLOW for the heat in it
  const n=hashOf(o)^Math.imul(s|0,374761393),r=ROCK.ash
  const steps=7,tipH=Math.max(.3,h*.17),bodyH=Math.max(.5,h-tipH)
  const lean=vary(n,2,1)*w*.09
  const core=()=>{
   B(0,0,0,w*1.12,l*1.12,Math.max(.14,h*.06),r.dark)                     // the rubble collar
   for(let k=0;k<steps;k++){
    const f=1-k*.11-Math.abs(vary(n,k+5,.03))
    B(lean*k+vary(n,k+19,w*.05),vary(n,k+31,l*.05),bodyH*k/steps,w*f*.86,l*f*.86,bodyH/steps+.04,k&1?r.body:r.dark)
   }
   B(lean*1.6,0,bodyH*.34,w*.92,l*.92,Math.max(.06,h*.03),r.band)        // two ash beds through it
   B(lean*3.4,0,bodyH*.68,w*.74,l*.74,Math.max(.06,h*.028),r.band)
   B(lean*steps+w*.06,vary(n,47,l*.06),bodyH-.02,w*.3,l*.32,tipH+.04,r.cap)   // the tip, tilted off
   B(lean*steps+w*.16,vary(n,47,l*.06),bodyH+tipH*.3,w*.12,l*.2,tipH*.6,r.crack)  // a flake off the tip
  }
  const sx=pick(n,19,2)?1:-1,sy=pick(n,23,2)?1:-1
  around(m,core,
   [sx,0,()=>{                                                           // the fissure, and the heat in it
    B(sx*w*.34,0,bodyH*.14,Math.max(.07,w*.08),l*.3,bodyH*.66,r.crack)
    B(sx*w*.38,0,bodyH*.18,Math.max(.05,w*.05),l*.16,bodyH*.5,EMBER)
    B(sx*w*.39,0,bodyH*.3,Math.max(.04,w*.03),l*.08,bodyH*.24,GLOW)}],
   [-sx,0,()=>{                                                          // the splinter leaning on it
    B(-sx*w*.42,l*.1,.03,w*.26,l*.3,h*.32,r.dark)
    B(-sx*w*.42,l*.1,.03+h*.32,w*.2,l*.22,h*.07,r.cap)}],
   [0,sy,()=>{                                                           // the glassy flake pane
    B(vary(n,53,w*.1),sy*l*.42,bodyH*.1,w*.34,Math.max(.06,l*.07),bodyH*.56,r.crack)
    B(vary(n,53,w*.1),sy*l*.46,bodyH*.22,w*.14,Math.max(.04,l*.04),bodyH*.3,GLOW)}],
   [0,-sy,()=>{                                                          // a second spike at the foot
    B(vary(n,59,w*.2),-sy*l*.4,0,w*.3,l*.26,bodyH*.34,r.body)
    B(vary(n,59,w*.2),-sy*l*.4,bodyH*.34,w*.2,l*.17,bodyH*.16,r.cap)}],
   [-sx,-sy,()=>{                                                        // the hot fracture at the base
    B(-sx*w*.3,-sy*l*.3,.02,w*.2,l*.2,Math.max(.08,h*.05),EMBER)
    B(-sx*w*.36,-sy*l*.36,.02,w*.16,l*.16,Math.max(.1,h*.07),r.crack)}],
   [0,0,()=>B(lean*steps+w*.1,l*.04,bodyH+tipH,w*.12,l*.12,.05,r.moss)], // sulphur on the tip
   ...screeParts(B,n,5,w*.74,.42,[r.scree,r.band],0,w*.5,l*.5),
   ...screeParts(B,n^0x5bf03635,3,w*1,.3,[r.crack],0,w*.56,l*.56))       // shattered glass round it
  return true
 }

 if(t==='seaStack'){
  // A SEA STACK: the last of a headland, standing in water, so the sea has done all the work and the
  // shape has to show it. Parts: the wave-cut platform it stands on with four reef teeth off it, the
  // notch the sea has cut round the waterline, the weed of the splash zone, eight leaning beds with
  // two soft partings, the undercut, the cap, the white of the birds on it, a grass tuft, a sea-cave
  // mouth driven into one side, three seabird ledges, two guano streaks down the face, the shoulder
  // that has collapsed with its block in the water, two buttress ribs, the needle that broke away
  // and still stands beside it, and the splash rocks.
  //
  // It leans. The whole stack is drawn off plumb, because a column of rock the sea has undercut on
  // one side always is, and that lean is the thing that reads from the coast road two miles away.
  //
  // PALETTE seaStack 9 - wet rock: the seven beds, plus the weed of the splash zone and the white the
  // birds leave on the cap, which is what names one from a distance
  const n=hashOf(o)^Math.imul(s|0,2246822519),r=ROCK.sea
  const T=h,capH=Math.max(.45,T*.06),brim=T-capH*2
  const nar=narrowest(STACK_BEDS,.03)                                    // how far the wall steps in
  const lean=vary(n,2,1)*w*.035
  const sc=Math.max(.6,Math.min(2.4,Math.min(w,l)/5))
  const cx=pick(n,13,2)?1:-1,cy=pick(n,14,2)?1:-1
  const core=()=>{
   B(0,0,-1.1,w*1.52,l*1.52,1.1,r.scree)                                 // the wave-cut platform
   B(0,0,0,w*1.02,l*1.02,Math.max(.4,T*.035),TIDE)                       // the weed of the splash zone
   B(0,0,Math.max(.4,T*.035),w*.86,l*.86,Math.max(.35,T*.03),r.crack)    // the notch the sea has cut
   const z=Math.max(.4,T*.035)+Math.max(.35,T*.03)
   bedStack(B,n,r,w,l,z,brim-z,STACK_BEDS,.03,lean)
   B(lean*7,0,brim,w*.78,l*.78,capH,r.dark)                              // the undercut below the cap
   B(lean*7,0,brim+capH,w*.9,l*.9,capH,r.cap)                            // the cap
   B(lean*7,0,brim+capH*2,w*.7,l*.7,.12,GUANO)                           // what the birds leave on it
   B(lean*7+vary(n,63,w*.1),vary(n,64,l*.1),brim+capH*2+.12,w*.3,l*.3,.3,r.moss)   // a grass tuft
  }
  around(m,core,
   // the reef teeth: the rest of the headland, still just under the surface
   ...[[1,0],[-1,0],[0,1],[0,-1]].map(([nx,ny],k)=>[nx,ny,()=>{
    const d=sc*(.6+(bits(n,80+k)&3)*.2)
    B(nx*(w*.62+d*.2),ny*(l*.62+d*.2),-1,d*1.4,d*1.4,1+Math.max(.2,sc*.2),r.scree)
   }]),
   ...ribs(B,n,r,w,l,Math.max(.6,T*.07),brim*.86,2,101),
   [cx,0,()=>{                                                           // the sea-cave mouth
    B(cx*w*.45,vary(n,17,l*.18),Math.max(.6,T*.07),Math.max(.3,w*.1),l*.3,brim*.22,r.crack)
    B(cx*w*.39,vary(n,17,l*.18),Math.max(.6,T*.07),Math.max(.22,w*.07),l*.22,brim*.18,r.dark)}],
   [0,cy,()=>{                                                           // three seabird ledges
    for(let k=0;k<3;k++){
     const z=brim*(.34+k*.19)+vary(n,110+k,brim*.03)
     B(lean*5,cy*l*nar*.5,z,w*(.5-k*.08),l*.16,Math.max(.16,T*.016),r.band)
    }}],
   [0,-cy,()=>{                                                          // guano streaks down the face
    B(lean*5+vary(n,117,w*.2),-cy*l*nar*.5,brim*.5,w*.1,Math.max(.1,l*.06),brim*.44,GUANO)
    B(lean*5+vary(n,119,w*.24),-cy*l*nar*.5,brim*.62,w*.06,Math.max(.1,l*.06),brim*.3,GUANO)}],
   [-cx,cy,()=>{                                                         // the collapsed shoulder, and
    B(lean*6-cx*w*nar*.5,cy*l*.28,brim*.76,w*.26,l*.2,capH*2,r.dark)      // its block out in the water
    B(-cx*(w*.5+sc*.3),cy*l*.22,-.9,sc*1.5,sc*1.3,sc*1.5,r.body)}],
   [-cx,-cy,()=>{                                                        // the needle that broke away
    const px=-cx*w*.56,ph=brim*(.4+pick(n,131,4)*.08)
    B(px,-cy*l*.1,-.9,w*.26,l*.26,ph+.9,r.body)
    B(px,-cy*l*.1,ph,w*.3,l*.3,Math.max(.2,capH*.5),r.band)
    B(px,-cy*l*.1,ph+Math.max(.2,capH*.5),w*.22,l*.22,Math.max(.2,capH*.5),GUANO)}],
   ...screeParts(B,n,4,w*.96,sc*.8,[r.scree,r.dark],-.6,w*.76,l*.76))
  return true
 }

 if(t==='naturalArch'){
  // A NATURAL ARCH: two piers of banded rock with the span the weather left bridging them. The arch
  // is not a curve - it is the soffit stepping in from each haunch until the two meet, which is the
  // cubey answer to the same shape and the only one RENOVATION.md allows. Parts: two piers of four
  // beds each, their haunch blocks, three span segments, the stepped soffit under it, the keystone,
  // the hard skin along the top, a flake hanging off the underside, buttress wedges at the four pier
  // feet, a talus apron at each outer foot, a band of strata carried across both piers, a crack
  // through one haunch, scrub on the span and at a foot, and scree.
  const n=hashOf(o)^Math.imul(s|0,2654435761),r=ROCK[(n&1)?'red':'clay']
  const sc=Math.max(.5,Math.min(2,Math.min(w,l)/8))
  const pw=w*.26,px=w*.34                                                // the piers
  const spZ=h*(.54+pick(n,41,3)*.04),spT=h-spZ                           // the span and how deep it is
  const PIER=[[.3,'body',0],[.08,'crack',.1],[.34,'dark',0],[.28,'band',0]]
  // TWO STACKS, NOT ONE, so bedStack is not used here: it centres on the origin and the piers do not.
  // Written out with the pier's own centre passed in, because a helper that quietly draws at the
  // origin is the exact fault RENOVATION.md records about ring() - a cornice hovering four metres
  // above the roof it was meant to ring. If you band a part, pass the part's centre.
  const pier=(d)=>{
   let z=0
   PIER.forEach(([f,kind,inset],k)=>{
    const nar=1-k*.03-inset-Math.abs(vary(n,k+(d>0?3:9),.02))
    B(d*px+vary(n,k+(d>0?21:27),w*.01),vary(n,k+(d>0?37:43),l*.012),z,pw*nar,l*.82*nar,spZ*f+.05,r[kind])
    z+=spZ*f
   })
   B(d*px,0,spZ,pw*1.1,l*.86,spT*.34,r.dark)                             // the haunch block
  }
  const body=()=>{
   pier(-1);pier(1)
   B(0,0,spZ+spT*.3,w*.9,l*.78,spT*.3,r.body)                            // the span, in three segments
   B(0,0,spZ+spT*.6,w*.76,l*.72,spT*.22,r.band)
   B(vary(n,71,w*.03),0,spZ+spT*.82,w*.5,l*.66,spT*.2,r.cap)             // the keystone
   for(const d of [-1,1]){                                               // the soffit: the opening
    B(d*(px-pw*.35),0,spZ*.7,pw*.46,l*.74,spZ*.17,r.dark)                 // narrowing toward the top,
    B(d*(px-pw*.62),0,spZ*.85,pw*.4,l*.7,spZ*.16,r.crack)                 // one step in from each haunch
   }
   B(0,0,h-.1,w*.66,l*.6,.12,r.band)                                     // the hard skin along the top
   for(const d of [-1,1])B(d*px,0,spZ*(.52+(bits(n,90+(d>0?1:0))&3)*.04),pw*1.06,l*.86,Math.max(.22,h*.025),r.band)
  }
  const fx=pick(n,61,2)?1:-1,fy=pick(n,62,2)?1:-1
  around(m,body,
   [0,0,()=>B(vary(n,73,w*.2),vary(n,74,l*.2),spZ+spT*.04,w*.1,l*.2,spT*.26,r.crack)],   // a hanging flake
   ...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([nx,ny],k)=>[nx,ny,()=>{        // buttress wedges at the feet
    const d=sc*(.6+(bits(n,100+k)&3)*.2)
    B(nx*px+nx*pw*.4,ny*(l*.41-d*.2),0,pw*.5,d*1.3,Math.max(.4,spZ*.2),r.dark)
   }]),
   [fx,0,()=>B(fx*(px+pw*.5+sc*.3),vary(n,111,l*.1),-.3,sc*1.4,l*.8,Math.max(.35,sc*.35),r.scree)],
   [-fx,0,()=>B(-fx*(px+pw*.5+sc*.25),vary(n,112,l*.1),-.3,sc*1.2,l*.76,Math.max(.32,sc*.3),r.scree)],
   [fx,fy,()=>B(fx*px,fy*(l*.41),spZ+spT*.1,pw*.3,l*.1,spT*.5,r.crack)], // a crack through one haunch
   [0,0,()=>B(vary(n,121,w*.2),vary(n,122,l*.14),h+.02,w*.16,l*.2,.3,r.moss)],      // scrub on the span
   [-fx,-fy,()=>B(-fx*(px+pw*.4),-fy*l*.3,0,pw*.4,l*.16,.4,r.moss)],     // and a tuft at a foot
   ...screeParts(B,n,3,pw*.8,sc*.7,[r.scree,r.dark],0,pw*.38,l*.34,-px,0),
   ...screeParts(B,n^0x27d4eb2d,3,pw*.8,sc*.7,[r.dark,r.scree],0,pw*.38,l*.34,px,0))
  return true
 }

 if(t==='hoodoos'){
  // A HOODOO CLUSTER: five columns of soft rock, each still wearing the hard stone that stopped the
  // rain taking it, standing on the pedestal they were all cut out of. The caprock is the whole
  // point - it is drawn WIDER than the neck under it, which is the same relationship as a mesa's and
  // is what tells you at a glance why the column is still there. Parts: the pedestal and its skirt,
  // five columns of three segments with a narrow neck and a caprock each, shadow seams where three
  // of them meet the pedestal, two stumps of columns that have already gone, scrub tufts, and scree.
  const n=hashOf(o)^Math.imul(s|0,1013904223),r=ROCK[pick(n,2,2)?'red':'grey']
  const sc=Math.max(.5,Math.min(2,Math.min(w,l)/6))
  const SPOT=[[0,0],[.3,.26],[-.28,.3],[.26,-.3],[-.3,-.24]]
  const core=()=>{
   B(0,0,-.3,w*1.04,l*1.04,Math.max(.5,h*.07),r.scree)                   // the skirt of its own waste
   B(0,0,.1,w*.9,l*.9,Math.max(.4,h*.06),r.band)                         // the pedestal they stand on,
   B(vary(n,5,w*.03),vary(n,7,l*.03),.1+Math.max(.4,h*.06),w*.8,l*.8,Math.max(.4,h*.07),r.body)  // two tiers
   const top=.1+Math.max(.4,h*.06)+Math.max(.4,h*.07)
   SPOT.forEach(([fx,fy],k)=>{
    const cw=w*(.15+(bits(n,10+k)&3)*.012),cl=l*(.15+(bits(n,20+k)&3)*.012)
    const ch=(h-top)*(.52+(bits(n,30+k)&7)/11)                           // no two the same height
    const x=fx*w+vary(n,40+k,w*.03),y=fy*l+vary(n,50+k,l*.03)
    const seg=ch/3
    for(let j=0;j<3;j++)
     B(x+vary(n,60+k*4+j,cw*.14),y+vary(n,80+k*4+j,cl*.14),top+seg*j,cw*(1-j*.07),cl*(1-j*.07),seg+.04,
      j===1?r.dark:j===2?r.band:r.body)
    B(x,y,top+ch,cw*.6,cl*.6,Math.max(.2,ch*.07),r.crack)                // the neck, eaten away
    B(x,y,top+ch+Math.max(.2,ch*.07),cw*1.22,cl*1.22,Math.max(.3,ch*.1),r.cap)   // THE CAPROCK on top
   })
  }
  around(m,core,
   ...[0,1,2].map(k=>{                                                   // shadow seams at three feet
    const [fx,fy]=SPOT[k+1]
    return [fx,fy,()=>B(fx*w*1.06,fy*l*1.06,.1,w*.1,l*.1,Math.max(.4,h*.06),r.crack)]
   }),
   ...[[1,-1],[-1,1]].map(([nx,ny],k)=>[nx,ny,()=>{                      // the two that have gone over
    const x=nx*w*.42,y=ny*l*.42
    B(x,y,-.2,sc*1.5,sc*.9,sc*.6,r.body)
    B(x+nx*sc*.7,y,-.2,sc*.5,sc*.8,sc*.5,r.cap)
   }]),
   [0,0,()=>B(vary(n,151,w*.3),vary(n,152,l*.3),.1+Math.max(.6,h*.1),w*.12,l*.14,.35,r.moss)],
   [0,-1,()=>B(vary(n,153,w*.2),-l*.46,-.2,w*.14,l*.08,.4,r.moss)],
   ...screeParts(B,n,5,Math.min(w,l)*.6,sc*.75,[r.scree,r.dark],0,w*.46,l*.46))
  return true
 }

 return false
}
