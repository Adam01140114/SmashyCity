// Wetland - part of rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// reedBed cattails bogPool sphagnumMound waterLilies duckweedMat willowStump boardwalk sluiceGate heronPole
//
// All ten are NEW, so nothing was cut out of city/models.js for them - but the rule that matters is
// the same one every category file's header states: the model chain asks each function in turn and
// the FIRST to say yes wins, so a name claimed in two places means one of them silently never draws
// again, with no error anywhere. tools/modelsplit.mjs and tools/typenames.mjs are what catch that.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHERE THEY STAND. city/riverside.js places them, along the river's two banks and round the lake
// shore, and it asks the ground whether a point is water before it puts anything afloat there (the
// lake through lakeSurface(), the river through the WATER band that tools/riverside.mjs pins against
// surface()). A reed bed in a car park is worse than no reed bed.
//
// WHAT MAKES A MARSH READ AS A MARSH, which is the whole of this category. Water is FLAT, and at
// 40 m/s a flat thing is nothing at all: what you actually see going past is the LINE OF STANDING
// STEMS against the sky, the colour mass under it, and the one hard vertical that says a person has
// been here. So every model in here is built as
//     a base that touches the water  ->  a mass of colour  ->  a silhouette above it
// and the three are deliberately different values. The flattest two - the duckweed mat and the lily
// pads - are the ones that needed the most help, and they get it from a half-sunk branch and a
// curled pad edge standing proud of the film, because a green rectangle lying on blue water reads as
// a texture bug.
//
// THREE TRAPS, AND THE THIRD IS NOT IN RENOVATION.md YET.
//
//  1. A HOLE IS DUG DOWNWARDS AND A MODEL IS NOT. The bog pool is the one model here that is a
//     hollow, and a hollow has to be built the way it is SEEN rather than the way it is dug: the rim
//     is thrown up high round a floor left at ground level, and the peat water sits ON TOP of that
//     floor rather than at the same z. Drawn at the same z it is simply buried in the floor, which no
//     box count and no palette count can see - the same fault that made the basin a blank stone table
//     and put the tide pool's shallows inside its own water (city/models-shore.js says it at length).
//
//  2. A PART BELONGS TO THE FACE IT SITS ON. Every stem, plume, bracket fungus and rim stone below is
//     placed off the half-extent of the thing it is bolted to, worked out first, and never off a
//     fraction of w. tools/connected.mjs is what finds the difference, and it found it four times
//     last round in models whose box counts were perfect.
//
//  3. AN OCCLUDER'S DRAWN TOP AND WIDTH MUST NOT DEPEND ON WHERE IT STANDS. This one cost an hour
//     here and is worth writing down. city/models.js drawnTop()/drawnSpread() measure a model ONCE
//     per shape and cache it keyed on the type, its size, style and facing - position is deliberately
//     not in the key, because that would be one cache entry per item. So for anything the cutaway
//     treats as an occluder (city/third.js: h > 1.6 m) a hashed tallest box means the first one
//     measured speaks for all of them, and every item whose hash came out taller is drawn above the
//     box that fades - which is exactly the complaint drawnTop exists to answer. The two models here
//     that break 1.6 m, sluiceGate and heronPole, therefore have a FIXED tallest part and a FIXED
//     widest part, and only the detail below them is hashed. tools/roofcut.mjs fails on the other
//     choice.
// THE BOX AND COLOUR COUNTS in the comment above each model are what tools/modelsplit.mjs measured
// by BUILDING it at the size and style the world actually gives it, not what the source looks like
// it should draw - a box with a zero width draws nothing and a branch that never fires is a colour
// that does not exist. Read them off that check rather than counting by eye.
import {mix} from './region.js'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(23,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
// a signed wobble in [-amp,amp] off bit k of one hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp
// an unsigned pick in [0,amp] off bit k, for a size or a height that must stay positive
const lift=(n,k,amp)=>(((n>>>k)&7)/7)*amp
// A HASH RUNS OUT OF BITS. vary() and lift() read three bits at a time and JavaScript shifts modulo
// 32, so the ninth part asking for bit 33 silently gets bit 1 again and two parts move together for
// ever. Every repeated part below takes its OWN hash, re-mixed with its own index, rather than
// shifting further along one (RENOVATION.md, "A hash runs out of bits").
const part=(n,k)=>mix(29,n>>>5,k*7919+1)

// THE PALETTE, shared across the file so a reed bed and a bulrush clump standing ten metres apart are
// the same marsh. Each model picks five to eight of these; the counts are in the comment above each.
const SILT='#48513c',MUD='#6a5c3f',PEAT='#5b462e',PEATD='#2b2016'
const REED='#b79a4e',REEDPALE='#e0c878',DEADREED='#8a7246',PLUME='#eaddc2'
const BLADE='#6f9a45',CATTAIL='#5a3a22'
const BOGWATER='#27403a',RUST='#b05a2a',COTTON='#f2efe2'
const MOSSR='#c25a4a',MOSSG='#5aa04a',MOSSPALE='#a8d070',LICHEN='#c3cdb0'
const BILBERRY='#2f5c33',BERRY='#7b2f63'
const LILYPAD='#4e9a52',LILYDARK='#2f6b3a',PETAL='#f7eef2',CENTRE='#ffd23f'
const DUCKWEED='#86cf43',DUCKDARK='#4f8f2c',FROGBIT='#c6e673',ALGAE='#4a7a3a'
const BARK='#6d5338',BARKD='#45341f',HEART='#c8a97a',WILLOW='#7cae4a',FUNGUS='#d8b24a'
const TIMBER='#6f5538',TIMBERD='#4e3b26',PLANK='#8a6e49',PLANKP='#b39668',PAINT='#e8763f'
const BRICK='#a4553a',STONE='#b9b0a0',IRON='#454c55',IRONP='#8d949c',WASH='#eef1f4'

// THE NAMES THIS FILE CLAIMS, as a set, so an item that belongs to somebody else is rejected on one
// hash lookup rather than ten string compares - prop() asks this function about every item in the
// world. The `t==='...'` tests below are the real claim; this is only the door.
const MINE=new Set(['reedBed','cattails','bogPool','sphagnumMound','waterLilies','duckweedMat',
 'willowStump','boardwalk','sluiceGate','heronPole'])

export function wetlandModel(m,o){
 const t=o.type
 if(!MINE.has(t))return false
 // WHICH WAY THE SHORE RUNS, and which side of it the water is on. Every model below is written in
 // one local frame - +x ALONG the shore, +y TOWARD THE WATER - because a marsh model only makes
 // sense relative to the waterline: a boardwalk goes out over it, a sluice's mouth faces it, a reed
 // bed fringes along it. The river's banks run north-south and the lake's run both ways, so the
 // item says which: o.axis turns the whole model a quarter turn and o.face mirrors it, and the
 // model itself never has to know. This is the alternative to writing each model twice, which is
 // what the canal's barge had to do before `along` existed.
 // The item's own w and l are WORLD extents, so they come back out of that turn here.
 const ax=o.axis?1:0, fc=o.face?-1:1
 const B=ax?((x,y,z,bw,bl,bh,c)=>m.box(fc*y,x,z,bl,bw,bh,c))
           :((x,y,z,bw,bl,bh,c)=>m.box(x,fc*y,z,bw,bl,bh,c))
 const w=(ax?o.l:o.w)||2, l=(ax?o.w:o.l)||2, h=o.h||1, s=o.style||0

 // REED BED. A raft of common reed standing in the shallows - the commonest thing in this file and
 // the one that does most of the work, because it is what turns a bank into a margin. What reads at
 // speed is the pale gold mass with the white seed plumes over it, so the stems are in five separate
 // CLUMPS at hashed heights rather than one block: a reed bed is never one height, and the gaps
 // between the clumps are what stop it reading as a hedge standing in water.
 // 7 colours: wet silt, the mud lip, last year's dead stems, this year's gold, the pale tips, the
 // seed plumes, and the strap leaves. 25 boxes.
 if(t==='reedBed'){
  const n=hashOf(o),hw=Math.max(1.1,w/2),hl=Math.max(.8,l/2)
  B(0,0,0,hw*1.9,hl*1.9,.05,SILT)                                  // the silt bar it grows out of
  B(vary(n,2,.1)*hw,hl*.64,.03,hw*1.3,hl*.5,.07,MUD)               // the mud lip on the open side
  B(vary(n,5,.16)*hw,-hl*.58,.05,hw*1.2,hl*.5,.06,DEADREED)        // the litter raft of last year
  // FIVE CLUMPS, each off its own re-mixed hash, each inside the silt bar it stands on: the centre
  // never leaves 0.64 of the bar's half-extent and the clump itself is 0.17 m across, so the widest
  // it can reach is still well inside hw*.95. That arithmetic is the whole of trap 2.
  for(let k=0;k<5;k++){
   const q=part(n,k)
   const cx=(((k%3)-1)*.5+vary(q,1,.14))*hw, cy=((k<3?-.42:.46)+vary(q,4,.14))*hl
   const lo=.70+lift(q,7,.45), up=.40+lift(q,10,.40)
   B(cx,cy,.03,.34,.30,lo,REED)                                    //   the dense lower stems
   B(cx+vary(q,13,.07),cy+vary(q,16,.07),.03+lo,.24,.22,up,REEDPALE) //  the thin sunlit tips
   B(cx+vary(q,19,.05),cy+vary(q,22,.05),.03+lo+up,.17,.16,.18,PLUME) //  the seed plume on top
  }
  // THE BROKEN STEMS LIE IN THE LANE BETWEEN THE TWO ROWS OF CLUMPS. Spread over the whole bar at
  // vary(.66) they landed under a clump as often as not - and a clump is 70 cm of dense stem over a
  // 9 cm stub, so the stub was a box inside it (tools/buried.mjs). The clumps stand in two rows, at
  // -.42 and +.46 of the bar's half-length, so the strip down the middle is the one place on this
  // model where something lying on the silt can be seen; .22 keeps every stub inside it.
  for(let k=0;k<3;k++){                                            // bent and broken stems
   const q=part(n,k+9)
   B(vary(q,2,.66)*hw,vary(q,6,.22)*hl,.07,.13+lift(q,10,.46),.11,.09,DEADREED)
  }
  // AND THE STRAP LEAVES STAY AT THE MARGIN, which is what they are called. Spread over the whole bar
  // they came down the middle too, on top of the broken stems that had just been moved there - the
  // second thing tools/buried.mjs said about this model after the first fix. A leaf is 46 to 82 cm
  // long in y, so it belongs on the outer edge rather than across the lane.
  for(let k=0;k<4;k++){                                            // the strap leaves at the margin
   const q=part(n,k+21)
   B(vary(q,3,.66)*hw,(k&1?1:-1)*(.56+lift(q,11,.2))*hl,.05,.17,.46+lift(q,15,.36),.26,BLADE)
  }
  return true
 }

 // CATTAILS, which is the bulrush clump as well - a narrower stand with the brown sausage heads that
 // nothing else in the game has. The reed bed is a MASS; this is a SILHOUETTE, and the two are placed
 // along the same water so the margin has both. Six stems at six heights, each with its head and the
 // thin spike above it, is what makes it read going past at speed; one of the heads has burst, which
 // is a part you can name and costs one box.
 // 7 colours: silt, mud, the green stem, the strap leaves, the brown head, the pale spike, the fluff.
 // 25 boxes.
 if(t==='cattails'){
  const n=hashOf(o),hw=Math.max(.75,w/2),hl=Math.max(.7,l/2)
  B(0,0,0,hw*1.8,hl*1.8,.06,SILT)                                  // the silt it is rooted in
  B(vary(n,3,.2)*hw,vary(n,6,.2)*hl,.05,hw*1.1,hl*1.0,.08,MUD)     // the hummock in the middle of it
  const burst=(n>>>9)%6
  for(let k=0;k<6;k++){
   const q=part(n,k)
   const a=k/6*6.2832+vary(n,12,.4)
   const sx=Math.cos(a)*hw*.56, sy=Math.sin(a)*hl*.54
   const st=.95+lift(q,2,.62)
   B(sx,sy,.05,.085,.085,st,BLADE)                                 //   the stem
   B(sx,sy,.05+st,.19,.19,.24+lift(q,6,.1),CATTAIL)                //   the brown head
   B(sx,sy,.05+st+.24,.07,.07,.20+lift(q,10,.14),REEDPALE)         //   the spike above it
   if(k===burst)B(sx+vary(q,14,.1),sy+vary(q,17,.1),.05+st+.1,.30,.28,.16,PLUME)   // the burst head
  }
  for(let k=0;k<4;k++){                                            // the strap leaves round the foot
   const q=part(n,k+11)
   B(vary(q,2,.6)*hw,vary(q,6,.6)*hl,.06,.11,.40+lift(q,10,.34),.08,REED)
  }
  return true
 }

 // BOG POOL. A peat pool on the wet ground behind the waterline - black water in a raised rim, which
 // is the one thing in the whole wetland that is DARKER than the water round it, so it reads as a
 // hole punched in the ground from a long way off.
 // THE RIM CARRIES THE RELIEF AND THE CONTENTS STACK UPWARDS (trap 1 at the top of this file). The
 // apron is at z 0, the floor sits ON the apron, the water sits ON the floor and the scum ON the
 // water, and the four rim banks stand high round all of it. Nothing is drawn inside anything.
 // 9 colours: peat, dark peat, bog water, the iron scum, two sphagnums, the cotton heads, their
 // stems, and the bleached bog oak. 20 boxes.
 if(t==='bogPool'){
  const n=hashOf(o),hw=Math.max(.95,w/2),hl=Math.max(.85,l/2)
  const turn=vary(n,2,.14)
  B(turn*hw*.1,turn*hl*.1,0,hw*1.94,hl*1.9,.05,PEATD)              // 1. the wet peat apron
  // 2. THE RIM, four unequal banks rather than one ring, so the gap in it is a place you could walk
  //    in. Each bank's height is off its own re-mixed hash and one of them is the black cut face.
  //    Every bank's top is remembered, because everything that sits ON a bank is placed off it.
  const dark=(n>>>17)%4, top=[], cen=[]
  for(let k=0;k<4;k++){
   const q=part(n,k)
   const tall=.30+lift(q,3,.20)
   const dx=k<2?(k?1:-1)*hw*.74:turn*hw*.12, dy=k<2?turn*hl*.1:(k===2?1:-1)*hl*.72
   B(dx,dy,.05,k<2?hw*.46:hw*1.56,k<2?hl*1.46:hl*.44,tall,k===dark?PEATD:PEAT)
   top.push(.05+tall); cen.push([dx,dy])
  }
  B(turn*hw*.08,turn*hl*.08,.05,hw*1.0,hl*.96,.03,PEATD)           // 3. the pool floor, on the apron
  B(turn*hw*.08,turn*hl*.08,.08,hw*.96,hl*.92,.07,BOGWATER)        // 4. the black water, on the floor
  for(let k=0;k<2;k++){                                            // 5. the iron scum, on the water
   const q=part(n,k+5)
   B(turn*hw*.08+vary(q,2,.4)*hw,turn*hl*.08+vary(q,6,.4)*hl,.15,hw*(.3+lift(q,10,.2)),hl*.3,.015,RUST)
  }
  // 6. A SPHAGNUM CUSHION ON EACH BANK, at that bank's own centre and that bank's own top. Hung off
  //    a radius of its own they were drawn at z .10 inside banks standing .24 to .40 - four boxes
  //    paid for and sealed in peat, which is the one fault no box count and no palette count can see
  //    (RENOVATION.md, the lava tube's skylight).
  for(let k=0;k<4;k++){
   const q=part(n,k+9)
   B(cen[k][0]+vary(q,2,.3)*hw*.3,cen[k][1]+vary(q,6,.3)*hl*.3,top[k],
     .34+lift(q,10,.16),.30,.10+lift(q,14,.1),k&1?MOSSR:MOSSG)
  }
  for(let k=0;k<3;k++){                                            // 7. cotton grass over the rim
   const q=part(n,k+15)
   const cx=cen[k][0]+vary(q,2,.26)*hw*.4, cy=cen[k][1]+vary(q,6,.26)*hl*.4, st=.30+lift(q,10,.22)
   B(cx,cy,top[k],.06,.06,st,REED)
   B(cx,cy,top[k]+st,.12,.11,.08,COTTON)                           //   the white head on it
  }
  B(cen[3][0]+vary(n,23,.3)*hw*.3,cen[3][1],top[3],hw*1.0,.16,.12,DEADREED)   // 8. the bog oak on the rim
  return true
 }

 // SPHAGNUM MOUND. A bog hummock, and the most VIBRANT thing in this file by a long way: sphagnum
 // really does come in red, ochre and green within one cushion, and there is nothing else that
 // colour anywhere in the game. At 40 m/s the shape says nothing and the colour says everything, so
 // the model is three stepped domed courses - each narrower AND shorter AND offset from the one
 // under it, which is the drift's lesson in city/models-groundcover.js - and the plants on top are
 // what stop it reading as a pile of plates.
 // 8 colours: wet peat, red moss, green moss, the pale crown, bilberry, its berries, lichen crust,
 // and the dead heather stem. 16 boxes.
 if(t==='sphagnumMound'){
  const n=hashOf(o),hw=Math.max(.6,w/2),hl=Math.max(.55,l/2)
  B(0,0,0,hw*1.9,hl*1.86,.05,PEAT)                                 // the wet peat collar it sits in
  const o1=vary(n,2,.1),o2=vary(n,6,.14),o3=vary(n,10,.16)
  B(o1*hw,o1*hl,.04,hw*1.62,hl*1.56,.14,MOSSR)                     // the lower course, red
  B(o2*hw,o2*hl,.18,hw*1.20,hl*1.16,.12,MOSSG)                     // the middle course, green
  B(o3*hw,o3*hl,.30,hw*.78,hl*.74,.10,MOSSPALE)                    // the crown cushion, bleached
  // WHAT GROWS OUT OF THE MOSS GROWS OUT OF ITS SHOULDER, NOT ITS CROWN. The three courses above are
  // a stack of domes - the lower reaches .81 of the mound's half-extent and stops at 18 cm, the
  // middle .60 and stops at 30, the crown .39 and stops at 40 - so anything standing near the MIDDLE
  // is inside all three of them. Five of this model's sixteen boxes were (tools/buried.mjs): a
  // bilberry's berry, a lichen crust, and three of the four boxes of dead heather, which between them
  // are three of its nine colours. A hash spread over the whole mound puts a part in the middle as
  // often as not, so each one is now pinned to ONE SIDE at a fixed stand-off clear of the middle
  // course, with the hash free to slide it along that side: on the shoulder, where there is bare
  // moss to stand on and nothing above it.
  const shoulder=(q,k)=>k&1?[vary(q,2,.5)*hw,(k&2?1:-1)*.74*hl]:[(k&2?1:-1)*.74*hw,vary(q,2,.5)*hl]
  for(let k=0;k<3;k++){                                            // bilberry sprigs out of the moss
   const q=part(n,k)
   const [cx,cy]=shoulder(q,k)
   B(cx,cy,.16,.16,.15,.14+lift(q,10,.12),BILBERRY)
   //  two berries on it, off the SIDE of the sprig: at vary(.05) on a sprig 16 cm across the berry
   //  was inside the sprig it hangs from, which is the same fault one layer in (tools/buried.mjs)
   if(k<2)B(cx+(k&1?.1:0),cy+(k&1?0:.1),.30+lift(q,18,.06),.075,.07,.07,BERRY)
  }
  for(let k=0;k<3;k++){                                            // lichen crusts on the lower step
   const q=part(n,k+7)
   const [cx,cy]=shoulder(q,k+1)
   B(cx,cy,.18,.20+lift(q,10,.12),.17,.035,LICHEN)                 //   ON the step, not sunk in it
  }
  for(let k=0;k<2;k++){                                            // the dead heather, still standing
   const q=part(n,k+13)
   const [cx,cy]=shoulder(q,k+2)
   B(cx,cy,.1,.055,.055,.24+lift(q,10,.2),DEADREED)
   B(cx+vary(q,14,.08),cy,.1+.24,.13,.11,.045,DEADREED)            //   the sprig at its top
  }
  return true
 }

 // WATER LILIES. Pads on the open water with the flowers over them - the one model here whose whole
 // job is COLOUR ON A FLAT SURFACE, which is the hardest thing to make read. Two answers to that, and
 // both are boxes: the pads are seven separate plates at different sizes and headings rather than one
 // green rectangle, and one of them has CURLED, standing twelve centimetres proud of the water, which
 // is the only part of a lily bed you can actually see edge-on from a car.
 // 8 colours: the silt shelf, the rhizome ridge, two greens of pad, the stalk, the bud, the petals,
 // and the yellow centre.
 // 26 boxes.
 if(t==='waterLilies'){
  const n=hashOf(o),hw=Math.max(1.0,w/2),hl=Math.max(.85,l/2)
  // THE WHOLE POINT OF THIS MODEL IS WHAT ORDER THE FLAT THINGS ARE IN, so here is the order, in
  // centimetres, and nothing may be drawn at the same level as the thing it is supposed to be on
  // top of: silt bed 0-4, rhizome ridge 3-8, PADS 6-9.5, notches 9.5-11.5, curled plate 11.5-15,
  // lifted edge 14.5-26.5, flowers 9.5 up. A PAD FLOATS, SO IT IS ABOVE THE MUD. Drawn at 3 cm, the
  // same level as the ridge it roots in, a pad with the ridge across it was sealed under 5 cm of mud
  // - this file's own trap, "a shallow drawn at the same z as the water", one model along
  // (tools/buried.mjs found it on three of sixteen positions).
  B(0,0,0,hw*1.74,hl*1.72,.04,SILT)                                // the silt shelf they root in
  B(vary(n,2,.2)*hw,vary(n,6,.2)*hl,.03,hw*1.1,hl*.44,.05,MUD)     // the rhizome ridge across it
  for(let k=0;k<7;k++){                                            // the pads, floating over the mud
   const q=part(n,k)
   const px=vary(q,2,.66)*hw, py=vary(q,6,.64)*hl
   const r=.46+lift(q,10,.34)
   B(px,py,.06,r,r*(.8+lift(q,14,.4)),.035,k%3?LILYPAD:LILYDARK)
   if(k<3)B(px+vary(q,18,.1),py+vary(q,22,.1),.095,r*.44,r*.4,.02,LILYDARK) // the notch in three
  }
  // THE CURLED PAD, pinned to the pad it curled off rather than to a fraction of w: it stands at that
  // pad's own centre, so it cannot leave the bed however the hash falls.
  //
  // AND IT RIDES OVER WHAT IS ALREADY THERE. Drawn at z .03, the same level as the seven pads and the
  // rhizome ridge, its plate was under the ridge (5 cm of mud at the same z) or under a pad wherever
  // the two hashes agreed - which is this file's own trap, "a shallow drawn at the same z as the
  // water", one model along (tools/buried.mjs). A pad that has curled has ridden UP over its
  // neighbour, so the plate sits above every other flat thing here, and the lifted edge on it.
  const cq=part(n,11),cx=vary(cq,2,.5)*hw,cy=vary(cq,6,.5)*hl
  B(cx,cy,.115,.30,.28,.035,LILYPAD)
  B(cx,cy,.145,.26,.09,.12,LILYDARK)                               // the lifted edge of it
  for(let k=0;k<3;k++){                                            // the buds on their stalks
   const q=part(n,k+13)
   const bx=vary(q,2,.6)*hw, by=vary(q,6,.58)*hl
   B(bx,by,.04,.07,.07,.10+lift(q,10,.08),BLADE)
   B(bx,by,.14+lift(q,10,.08),.13,.12,.13,FROGBIT)                 //   the green bud on top
  }
  for(let k=0;k<2;k++){                                            // the open flowers
   const q=part(n,k+17)
   const fx=vary(q,2,.56)*hw, fy=vary(q,6,.54)*hl
   B(fx,fy,.095,.30,.28,.05,PETAL)                                 //   the outer petals, on the pads
   B(fx,fy,.145,.17,.16,.06,PETAL)                                 //   the inner cup
   B(fx,fy,.205,.09,.09,.045,CENTRE)                               //   the yellow middle
  }
  return true
 }

 // DUCKWEED MAT. The green film on dead-still water, which on paper is the least promising model in
 // the game: it is by definition flat, two centimetres thick, and one colour. What makes it worth
 // building is that it is the most VIVID green anywhere in the world and it tells you the water is
 // not moving - so it is built as four overlapping PLATES with a lane of clear water left between two
 // of them, a thick windrow heaped along the downwind edge, and a half-sunk willow branch holding the
 // whole raft against the bank. The branch is the silhouette; the lane is the thing a flat texture
 // could never have.
 // 7 colours: silt, mud, the bright weed, the heaped weed, the frogbit rosettes, the algae flecks,
 // and the bleached branch. 17 boxes.
 if(t==='duckweedMat'){
  const n=hashOf(o),hw=Math.max(1.2,w/2),hl=Math.max(.9,l/2)
  B(0,0,0,hw*1.9,hl*1.88,.035,SILT)                                // the shoal under it
  B(vary(n,2,.3)*hw,vary(n,6,.3)*hl,.02,hw*.7,hl*.6,.045,MUD)      // the mud bar that caught it
  // THE PLATES, and the LANE. The lane is not a hole cut in anything - it is the gap left between
  // plate 1 and plate 2, which is the only way a chunk mesh can have a hole at all (RENOVATION.md:
  // "a hole is made by NOT DRAWING the roof where the hole is").
  const lane=.18+lift(n,9,.12)
  for(let k=0;k<4;k++){
   const q=part(n,k)
   const side=k<2?-1:1
   const px=side*(lane+.36+lift(q,2,.2))*hw, py=((k%2)?-.38:.4)*hl+vary(q,6,.16)*hl
   B(px,py,.035,hw*(.86+lift(q,10,.3)),hl*(.84+lift(q,14,.36)),.03,k===1?DUCKDARK:DUCKWEED)
  }
  B(vary(n,13,.2)*hw,hl*.78,.035,hw*1.5,hl*.3,.055,DUCKDARK)       // the windrow on the downwind edge
  // THE BRANCH, laid across the mat along x with two twigs off it - placed off the branch's own
  // centre and length, not off hw, so a twig cannot end up out in open water on its own.
  const bz=.06,bx=vary(n,17,.2)*hw,by=vary(n,20,.4)*hl
  B(bx,by,bz,hw*1.5,.22,.14,DEADREED)
  B(bx+hw*.5,by,bz,.18,.18,.16,DEADREED)                           //   the stub where it snapped
  B(bx-hw*.34,by+.3,bz+.02,.5,.4,.1,DEADREED)                      //   a twig off the near side
  B(bx+hw*.1,by-.34,bz+.02,.44,.42,.09,DEADREED)                   //   and one off the far side
  for(let k=0;k<3;k++){                                            // frogbit rosettes in the weed
   const q=part(n,k+5)
   B(vary(q,2,.68)*hw,vary(q,6,.66)*hl,.055,.20+lift(q,10,.1),.18,.055,FROGBIT)
  }
  // THE FLECKS ARE ALONG THE LANE, which runs down the middle: spread to .8 of the mat's half-length
  // two of the three landed in the windrow heaped along the downwind edge at .78, which stands 5.5 cm
  // proud of a 3 cm fleck and so swallowed it (tools/buried.mjs) - and the half-sunk branch crosses
  // the lane as well, 14 cm of bleached timber over the same 3 cm of green. So the flecks are placed
  // off the BRANCH'S own line, on the side of it the windrow is not: 20 to 46 cm clear of the timber,
  // which is on the mat, in the lane, and under nothing. The lane is the one place on a flat green
  // mat where a second green reads at all, so it is worth placing them properly rather than losing them.
  for(let k=0;k<3;k++){                                            // algae flecks along the lane
   const q=part(n,k+11)
   B(vary(q,2,.2)*hw,by-(.2+lift(q,6,.26))*hl,.055,.16,.14+lift(q,10,.2),.03,ALGAE)
  }
  return true
 }

 // DROWNED WILLOW STUMP. A willow that was pollarded, then flooded, and died standing - which is the
 // one HARD DARK VERTICAL in a wetland and so the thing the eye lands on. Four root buttresses out of
 // the silt, a trunk with a kink in it, the sawn-off crown broken open to the pale heartwood, a
 // bracket fungus on the shaded side, and two regrowth whips that say it is not quite dead.
 // THE WATERLINE COLLAR RINGS THE TRUNK IT IS ON. RENOVATION.md: "if you ring a box, ring the box" -
 // a band laid round w+.24 on a w trunk stands 12 cm clear of it and the model comes apart. This one
 // is the trunk's own width plus eight centimetres, drawn at the trunk's own centre.
 // 8 colours: silt, bark, dark bark, the stain at the waterline, the heartwood, the regrowth, the
 // bracket, the algae skirt. 20 boxes.
 if(t==='willowStump'){
  const n=hashOf(o),hw=Math.max(.6,w/2)
  const tw=Math.max(.52,hw*1.0)                                    // the trunk's own width - every
  const th=tw/2                                                    // part below is placed off this
  B(0,0,0,hw*1.8,hw*1.74,.07,SILT)                                 // the silt mound it stands in
  for(let k=0;k<4;k++){                                            // the root buttresses
   const q=part(n,k)
   const a=k*1.5708+.3
   const rx=Math.cos(a)*(th+.14), ry=Math.sin(a)*(th+.14)
   B(rx,ry,.04,.28+lift(q,2,.14),.26,.14+lift(q,6,.1),BARKD)
  }
  B(0,0,.06,tw,tw*.94,.22,BARKD)                                   // the root flare
  B(0,0,.14,tw+.08,tw*.94+.08,.1,ALGAE)                            // the algae skirt at the waterline
  B(0,0,.28,tw*.88,tw*.84,.60,BARK)                                // the trunk
  B(0,0,.36,tw*.88+.08,tw*.84+.08,.09,BARKD)                       // the stain band, on the trunk
  const kx=vary(n,14,.1),ky=vary(n,17,.1)
  B(kx,ky,.88,tw*.78,tw*.74,.45,BARK)                              // the kink above it
  B(kx+vary(n,20,.07),ky,1.33,tw*.6,tw*.58,.2,HEART)               // the sawn crown, pale inside
  B(kx-tw*.3,ky+vary(n,23,.08),1.33,tw*.34,tw*.3,.34,BARKD)        // the splinter still standing
  B(th*.9,vary(n,26,.1),.74,.26,.22,.09,FUNGUS)                    // the bracket fungus on the side
  B(th*.9,vary(n,26,.1)+.2,.86,.2,.18,.07,FUNGUS)                  //   and a second shelf above it
  for(let k=0;k<2;k++){                                            // the regrowth whips
   const q=part(n,k+5)
   const wx=(k?1:-1)*th*.8, wy=vary(q,2,.3)
   B(wx,wy,1.1,.09,.09,.42+lift(q,6,.3),WILLOW)
   B(wx+vary(q,10,.12),wy+vary(q,14,.12),1.5,.3,.28,.22,WILLOW)    //   the leaf spray on it
  }
  // THE REED COMES UP AGAINST THE ROOTS, so it has to be OUTSIDE them. Spread over the silt mound at
  // vary(.7) both stems landed under the root flare and the trunk - which is 52 cm across against a
  // 10 cm stem - so the two boxes that say this stump is standing in water were inside the stump
  // (tools/buried.mjs). They stand on the diagonals between the four root buttresses now, at the
  // buttresses' own radius, which is where a reed actually gets light at the foot of a tree.
  for(let k=0;k<2;k++){                                            // reed coming up against the roots
   const q=part(n,k+9)
   const a=k*3.1416+.785
   B(Math.cos(a)*(th+.34),Math.sin(a)*(th+.34)+vary(q,2,.12),.06,.1,.1,.4+lift(q,10,.3),REED)
  }
  return true
 }

 // BOARDWALK SECTION. The one thing in a marsh that says a person has been here, and the reason it
 // is in this file rather than among the spans: at 40 m/s a horizontal line laid across reeds is
 // read instantly, and it gives everything else here a scale to be measured against.
 // Parts: six trestle posts in three bays, two bearers along the walk, seven deck planks ACROSS it
 // with a plank missing near one end, a mossy plank, the handrail on one side with its three
 // uprights, the wider passing place at the landward end, and the marker post with a painted band.
 // THE PLANKS SIT ON THE BEARERS AND THE BEARERS ON THE POSTS, each worked out off the one below it.
 // The missing plank is a plank NOT DRAWN, which is the only hole a chunk mesh can have.
 // 7 colours: silt, timber, dark timber, the deck, the sun-bleached planks, the moss, the paint.
 // 23 boxes.
 if(t==='boardwalk'){
  const n=hashOf(o)
  const wide=Math.max(1.4,w),len=Math.max(4.6,l)      // across the walk, and out over the water
  const hx=wide/2,hy=len/2
  const deck=.52
  B(0,0,0,wide*1.05,len*.5,.05,SILT)                               // the silt it is driven into
  for(let k=-1;k<=1;k++){                                          // the trestle posts, in pairs
   const q=part(n,k+4)
   const py=k*(len/2-.7)
   for(const sd of [-1,1])B(sd*(hx-.26),py,.02,.18,.18,deck-.08+lift(q,2,.05),TIMBER)
  }
  for(const sd of [-1,1])B(sd*(hx-.26),0,deck-.1,.22,len-.9,.1,TIMBERD)   // the two bearers
  // THE DECK: seven planks laid ACROSS the bearers, one of them missing and one of them under moss.
  // The missing plank is a plank NOT DRAWN, which is the only hole a chunk mesh can have.
  const gone=2+((n>>>7)%3), mossy=((n>>>11)%7)
  for(let p=0;p<7;p++){
   if(p===gone)continue
   const q=part(n,p+11)
   B(vary(q,2,.04),-hy+.7+p*(len-1.4)/6,deck,wide*.92,.46,.09,p===mossy?MOSSG:(p&1?PLANK:PLANKP))
  }
  // THE HANDRAIL, on one side only, and bolted to THAT side's bearer - the uprights stand at the
  // bearer's own x, not at a fraction of w, which is what put a seabird ledge 40 cm off its wall.
  const side=(n>>>13)&1?1:-1
  for(let k=-1;k<=1;k++)B(side*(hx-.26),k*(len/2-.7),deck+.09,.14,.14,.78,TIMBER)
  B(side*(hx-.26),0,deck+.75,.12,len-1.2,.12,TIMBERD)              // the rail along them
  B(side*(hx-.26),0,deck+.52,.08,len-1.4,.08,TIMBER)               // the mid rail under it
  // the passing place: a wider platform off the landward end, on the deck's own level
  B(-side*(hx*.5),-hy+.55,deck,wide*.6,1.0,.09,PLANKP)
  B(-side*(hx-.3),hy-.3,.02,.14,.14,1.26,TIMBER)                   // the marker post at the far end
  B(-side*(hx-.3),hy-.3,1.0,.17,.17,.22,PAINT)                     //   its painted band
  return true
 }

 // SLUICE GATE. Where a field ditch meets the water, and the only piece of ENGINEERING in the marsh:
 // brickwork, iron and a handwheel against reeds and peat. It is a landmark rather than scenery,
 // which is why it is the tallest thing here.
 // THE OPENING IS NOT DRAWN. A chunk mesh cannot subtract, so the gap between the two cheek walls IS
 // the culvert mouth, and the paddle stands proud in front of it - drawn inside the headwall it would
 // have been four boxes nobody can see (RENOVATION.md, the lava tube).
 // ITS TALLEST AND WIDEST BOXES ARE FIXED, not hashed - see trap 3 at the top of this file. The
 // cutaway measures a shape once and caches it, so a hashed head beam on a 2.3 m occluder means half
 // of them are drawn above the box that fades.
 // 8 colours: brick, the stone coping, iron, bright iron, the plank walkway, timber, rust, algae.
 // 26 boxes.
 if(t==='sluiceGate'){
  const n=hashOf(o)
  const wd=Math.max(1.9,w),hwx=wd/2
  B(0,0,0,wd+.5,Math.max(1.2,l)*1.0,.12,STONE)                     // the footing it is built off
  B(0,0,.12,wd,.55,1.22,BRICK)                                     // the headwall
  B(0,0,1.34,wd+.16,.66,.14,STONE)                                 // the coping course on it
  for(const sd of [-1,1]){                                         // the two cheek walls, and the
   B(sd*(hwx-.22),.52,.12,.44,.62,1.0,BRICK)                       //   culvert mouth is the gap
   B(sd*(hwx-.22),.52,1.12,.5,.68,.1,STONE)                        //   between them
   B(sd*(hwx+.1),-.1,.12,.3,.5,.78,BRICK)                          //   the buttress behind each
  }
  B(0,.5,.12,wd*.5,.14,.95,IRON)                                   // the paddle, proud of the mouth
  B(0,.5,1.07,wd*.5+.08,.18,.08,IRONP)                             //   its lifting lug
  for(const sd of [-1,1])B(sd*wd*.2,.42,.12,.11,.11,1.86,IRON)     // the two standards of the frame
  B(0,.42,1.98,wd*.44,.16,.14,IRON)                                // the head beam across them
  B(0,.42,1.3,.1,.1,.72,IRONP)                                     // the screw spindle
  B(0,.42,2.12,.3,.14,.14,IRONP)                                   // the handwheel hub
  for(const sd of [-1,1])B(sd*.22,.42,2.12,.16,.1,.3,IRONP)        //   its two spokes
  B(0,-.4,1.48,wd*.9,.9,.1,PLANK)                                  // the walkway behind the wall
  for(const sd of [-1,1])B(sd*(wd*.45-.08),-.4,1.58,.1,.1,.6,TIMBER)   // the handrail posts
  B(0,-.4,2.12,wd*.9,.09,.09,TIMBER)                               //   the rail between them
  B(vary(n,2,.3)*wd*.3,.82,0,wd*.8,.5,.09,STONE)                   // the scour apron the water lands on
  for(let k=0;k<2;k++){                                            // rust streaks down the brickwork
   const q=part(n,k)
   B(vary(q,2,.3)*wd,-.28,.4+lift(q,6,.5),.14,.12,.4,RUST)
  }
  B(vary(n,9,.3)*wd*.4,.78,.06,wd*.6,.34,.08,ALGAE)                // the weed collar at the waterline
  return true
 }

 // HERON POLE. A stake driven into the shallows that a heron has made its own - a thing you only
 // understand on the second look, which is why it is worth a model: a bare post, a crossbar, a
 // platform of sticks, and the whitewash down one side that explains all three. city/fauna.js puts
 // the bird in the air; this is where it stands.
 // Its tallest and widest boxes are FIXED for the same reason the sluice gate's are (trap 3).
 // 9 colours: silt, the mud it has pushed up, timber, dark timber, the algae at the waterline,
 // bleached sticks, the whitewash, the reed at its foot, and the plume on it. 20 boxes.
 if(t==='heronPole'){
  const n=hashOf(o)
  const hw=Math.max(.55,w/2)
  B(0,0,0,hw*1.8,hw*1.74,.08,SILT)                                 // the silt it is driven into
  B(0,0,.04,.26,.26,1.5,TIMBER)                                    // the post, lower length
  B(0,0,.1,.34,.34,.14,ALGAE)                                      // the weed collar at the waterline
  B(0,0,1.54,.22,.22,1.2,TIMBERD)                                  // the post above the collar
  B(0,0,2.5,.74,.16,.12,TIMBERD)                                   // the bolted crossbar
  B(.2,0,2.3,.12,.12,.26,TIMBER)                                   // the brace up to it
  B(0,0,2.62,.62,.58,.08,DEADREED)                                 // the platform of sticks
  for(let k=0;k<3;k++){                                            //   the sticks across it
   const q=part(n,k)
   B(vary(q,2,.18),vary(q,6,.18),2.68,.5+lift(q,10,.16),.11,.07,DEADREED)
  }
  B(vary(n,13,.1),.2,2.7,.3,.26,.06,WASH)                          // the whitewash on the platform
  B(.14,.14,1.9,.1,.1,.6,WASH)                                     //   and the streak down the post
  B(-.12,-.1,2.74,.16,.14,.1,DEADREED)                             // the fish bones left on it
  // THE REED ROUND THE FOOT STANDS CLEAR OF THE POST. The post is 26 cm square with a 34 cm weed
  // collar on it, so a stem the hash dropped within 17 cm of the middle was inside the post it was
  // meant to be growing against (tools/buried.mjs). Each stem is on a circle of the collar's own
  // radius plus its own width now, with the hash turning it round that circle rather than sliding it
  // across the post - the rule this file keeps everywhere else: a hash may pick which way, not how far.
  for(let k=0;k<3;k++){                                            // the reed grown up round its foot
   const q=part(n,k+5)
   const a=k*2.094+vary(q,2,.5), rr=.24+lift(q,14,.12)*hw
   const rx=Math.cos(a)*rr, ry=Math.sin(a)*rr
   const st=.5+lift(q,10,.4)
   B(rx,ry,.06,.1,.1,st,REED)
   B(rx,ry,.06+st,.14,.13,.14,PLUME)                               //   with its plume
  }
  B(vary(n,17,.6)*hw,vary(n,20,.6)*hw,.07,.3,.26,.1,MUD)           // the mud it has pushed up
  return true
 }

 return false
}