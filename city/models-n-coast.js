// The new coast - models for the beaches and the strand of the Breakwater Run, category "nature" in
// city/catalogue.js (rank 2 in the renovation order).
//
// The models this file is responsible for:
// marramDune saltMarsh shingleBank barnacleRock wrackLine shellMidden timberGroyne musselBed
// seaHolly netFloats
//
// All ten are NEW. They are placed on the west beach of the Breakwater Run (city/breakwater.js): the
// narrow strand between the jetty road and the water from y -545 to -770, and the wide open beach
// south of where the jetty turns out to the lighthouse, y -788 to -977.
//
// WHY A SECOND SHORE FILE. city/models-shore.js already holds island, basin, hillPot, tidePool and
// driftwood, and several agents work this repository at once: one file per agent is the whole reason
// the props were split into city/models-*.js in the first place (tools/modelsplit.mjs). This file is
// the beach ITSELF - what the sand and the shingle are made of - where models-shore.js is the water
// edge and the ornamental water in a town.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHAT MAKES A BEACH READ AS A BEACH AT 40 m/s, which is the whole of this file. The coast already
// has a sea stack, an island, a tide pool, a driftwood pile, a basin and a palm, so an eleventh
// grey-brown lump beside the water buys nothing. What a beach has that none of those are is
// SORTING: the sea grades what it throws up, so a shore reads as BANDS parallel to the water -
// a dark ribbon of weed at the tide line, pale shell above it, a grey ridge of shingle behind that,
// a green dune behind that. So every model here is built to read as one of those bands and to be a
// different VALUE and a different SHAPE from the band next to it:
//   a yellow-green mound          marramDune     (the only mass on the beach)
//   an olive mat cut by dark      saltMarsh      (flat, and the only green that is not a plant)
//   a long grey ridge             shingleBank
//   a banded standing rock        barnacleRock   (white crust between wet black and dry grey)
//   a dark ribbon on pale sand    wrackLine      (the only LINE on the beach)
//   a white heap                  shellMidden    (the brightest thing on the shore)
//   a row of posts into the sea   timberGroyne   (the one vertical rhythm, read from 200 m)
//   a blue-black bed on rock      musselBed
//   a blue-grey spiky clump       seaHolly
//   an orange tangle              netFloats      (the only saturated colour on the shore)
//
// THREE RULES THIS FILE IS BUILT ROUND, all of them RENOVATION.md's, all of them learned by somebody
// else the hard way:
//  - A HOLE IS DUG DOWNWARDS AND A MODEL IS NOT. The dune's blowout, the marsh's creeks and the
//    groyne's scour hollow are all GAPS the courses deliberately leave, with the floor of the gap
//    drawn at a lower level ON TOP of the course beneath it. A shaft drawn inside the mass round it
//    is a draw call nobody will ever see, and no box count can tell you so.
//  - A PART BELONGS TO THE FACE IT SITS ON. Every course here is a named pair of dimensions and
//    every part is placed off those, never off a fraction of w or l - the seabird ledge that stood
//    40 cm clear of a wall that had tapered in was placed off w.
//  - A BOX SEALED INSIDE A BIGGER BOX is a part you paid for and cannot see. The FIRST version of
//    every model in this file had some: 28 of the dune's 43 boxes, the marram tussocks among them,
//    were drawn inside the crest block above them, because a part placed at "a bit off the middle"
//    lands under whatever course is narrower and taller. Nothing catches that - the box count, the
//    colour count, the height and tools/connected.mjs were all green, because a box inside another
//    box is certainly ATTACHED to it. So every course below states its own half-extents as named
//    numbers and every part is placed on the STRIP OF FACE no later course covers, worked out from
//    those numbers: `rx-2.50 .. rx-1.55` is the windward shoulder of the ramp, and that is where
//    the tussocks go.
//  - A FLAT MODEL ON FLAT GROUND IS A DOORMAT, and the only way to find that out is to stand on the
//    beach and look. Driven past, the first version of the salt marsh and the mussel bed were one
//    olive rectangle and one grey rectangle lying on the sand: their hummocks were 24 cm on a six
//    metre slab, their creeks were 60 cm wide, and the player's camera looks DOWN at them, so what
//    reached the screen was the plan and nothing else. Every count was green. Relief on a flat model
//    is not decoration, it is the model - so the turf stands 40 to 54 cm proud of its own mud here
//    and the creeks between the hummocks are 85 cm wide, which is a shadow you can see from a car.
//  - A MODEL THE COLOUR OF THE GROUND IT STANDS ON IS INVISIBLE. The first sands in this file were
//    #ead9ad and #c9b183, which are the beach's own sand to within a few per cent, so five models
//    dissolved into it. They are a clearly darker damp sand and a clearly warmer dry one now, with
//    a bright crest above both: the contrast has to be INSIDE the model and AGAINST the ground.
//  - A BASE COURSE MAY NOT GROW OUT OF THE BOX THE ITEM CLAIMS. The first answer to the hard
//    rectangle these models lie on was a spur drawn off each base - and measured, every one of the
//    ten then drew between 1.5 and 2.4 times the LENGTH the world had been told to reserve for it,
//    which is a thing you drive through and a thing the next item is placed on top of. What breaks
//    the rectangle is what STANDS on the base - the turf, the courses, the crest - and the base
//    itself varies its size and its lie off the position hash instead, inside the claimed box.
//  - A HASH RUNS OUT OF BITS. vary() reads three bits of one 32-bit hash and JavaScript shifts
//    modulo 32, so a model with forty parts asking for bit 35 silently gets bit 3 again and two
//    parts move together for ever. Every group of parts here gets its OWN hash from remix().
import {mix} from './region.js'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(19,Math.round(o.x*4),Math.round(o.y*4))
// ...and a FRESH one per group of parts, which is how a forty-box model stops running out of bits.
const remix=(o,i)=>mix(19^Math.imul(i+1,2654435761),Math.round(o.x*4),Math.round(o.y*4))
// a signed wobble in [-amp,amp] off bit k of a hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp
// an unsigned pick in [0,amp] off bit k, for a size that must stay positive
const lift=(n,k,amp)=>(((n>>>k)&7)/7)*amp
// which of m variants, off bit k
const pick=(n,k,m)=>((n>>>k)&7)%m

// A TUFT OF GRASS: a root pad on the face it grows out of, and its blades standing on the pad. Three
// blades rather than one, because a single box reads as a stick and three at hashed heights read as
// a plant - and all three are inside the pad's own footprint, so the tuft is one solid thing.
const tuft=(B,n,x,y,z,r,c1,c2)=>{
 B(x,y,z,r*2,r*1.86,.09,c1)
 for(let q=0;q<3;q++){const a=q*2.094+.4                        // ...in their own slots on it
  B(x+Math.cos(a)*r*.46+vary(n,6+q*3,r*.12),y+Math.sin(a)*r*.42+vary(n,15+q*3,r*.12),z+.09,
   .11,.11,.30+lift(n,q*4+1,.26),q&1?c2:c1)}
}

export function nCoastModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='marramDune'){
  // A SAND DUNE WITH A BLOWOUT. The only thing on this beach with real mass, so it is the one model
  // here that has to read as a LANDFORM from the coast road - a long yellow-green ridge lying
  // parallel to the water, notched through the middle where the wind has cut the marram open and
  // dragged a fan of bare sand out of the gap onto the beach in front of it.
  // Parts: the apron, the windward ramp, the two crest blocks either side of the blowout, a cap of
  // blown sand on each, the high horn on the longer one, the scar floor in the notch, two lobes of
  // bare sand fanned out of it, six marram tufts, the last three posts and the rail of a sand-trap
  // fence the dune has rolled over, a buried plank, three pockets of shell grit on the fan, and a
  // rabbit scrape on the lee shoulder.
  // THE BLOWOUT IS THE GAP BETWEEN THE TWO CREST BLOCKS, not a box inside them. Its floor sits on
  // the ramp's top, 68 cm below the crest, so the throat and both cut ends are faces you can see.
  const n=hashOf(o),nT=remix(o,1),nF=remix(o,2),nG=remix(o,3)
  // THE SANDS ARE NOT THE BEACH'S SAND. Dune sand is damp and shadowed at the toe, warm in the
  // body and bleached on the crest, and all three have to sit clear of the ground's own colour or
  // the whole dune dissolves into the beach - which is exactly what the first version did.
  const sandS='#b08a5a',sand='#ddbe7e',sandL='#f7eac0',scar='#8f7245'
  const marram='#6f9540',dry='#c4bf5c',wood='#7b7265',shell='#f6f2e0'
  // THE COURSES, each as named half-extents, because every part below is placed off the strip of
  // face they leave rather than off a fraction of w
  // 7.4 m ACROSS, NOT 8.6. The first one was so wide that placing it 9 m up a 12 m beach left no
  // room for the wrack line 6.5 m along the shore from it, and four of the five wrack lines on
  // seed 413 were dropped for want of clearance - a model made bigger is a model that crowds its
  // neighbours off the beach, which only a count of what the world actually placed can tell you.
  const aw=7.40,al=6.00,ah=.42                    // the apron, centred on the item
  const rx=.55+vary(n,6,.20)                      // the ridge sits landward on its own apron...
  const by=vary(n,9,.26)                          // ...and the sand fan takes the seaward side
  const bw=4.30,bl=5.00,bz=ah,bh=.62              // the windward ramp
  const cw=2.70,cz=bz+bh,ch=.78                   // the crest blocks
  const shoulder=(cw+bw)/4                        // the middle of the ramp top the crest leaves bare
  const crestL=bl-.80,c0=by-crestL/2,c1=by+crestL/2
  const gy=1.50                                   // the blowout's throat, across the ridge
  // ...and where it has cut through, kept far enough from each end to leave 1.1 m of crest standing
  const ny=by+vary(n,3,crestL/2-gy/2-1.10)
  const north=c1-(ny+gy/2),south=(ny-gy/2)-c0
  const cnY=ny+gy/2+north/2,csY=ny-gy/2-south/2
  B(vary(n,12,.18),vary(n,15,.18),0,aw-lift(n,18,.30),al-lift(n,21,.30),ah,sandS)   // the apron
  B(rx,by,bz,bw,bl,bh,sand)                                       // the windward ramp
  B(rx,cnY,cz,cw,north,ch,sandL)                                  // the crest, north of the blowout
  B(rx,csY,cz,cw,south,ch,sandL)                                  // the crest, south of it
  B(rx,ny,cz,cw,gy,.10,scar)                                      // the scar floor IN the notch
  // the caps of blown sand, each pinned to the crest block it sits on
  const capN=1.70+lift(nT,0,.40),capS=1.70+lift(nT,3,.40),capZ=cz+ch,capH=.50
  B(rx+vary(nT,6,.20),cnY,capZ,capN,north*.80,capH,sand)
  B(rx+vary(nT,9,.20),csY,capZ,capS,south*.80,capH,sand)
  // the horn on the LONGER cap, and the one marram tuft that has held on, on the shorter
  const tallN=north>=south
  const hornY=tallN?cnY:csY,hornL=(tallN?north:south)*.80
  const hornH=.30+lift(nT,18,.16)
  B(rx+vary(nT,12,.16),hornY+vary(nT,15,.20),capZ+capH,1.10,Math.min(.94,hornL*.86),hornH,sandL)
  tuft(B,remix(o,4),rx+vary(nT,21,.18),tallN?csY:cnY,capZ+capH,.30,marram,dry)
  // THE SAND FAN, on the apron's seaward strip - which runs from the ramp's windward face at
  // rx-2.50 out to the apron's own edge at -4.30, and is 2.3 m wide at its narrowest
  const rampX=rx-bw/2
  const loX=rampX-.85,loW=1.60                                    // the near lobe, against the throat
  B(loX,ny,ah,loW,1.60,.22,sandL)
  B(rampX-1.85,ny+vary(nF,0,.45),ah,.80,1.20,.13,scar)            // the thin tongue beyond it
  // THE GRIT AND THE TUFT GET THEIR OWN STRIPS OF THE LOBE. Both were scattered over the whole of it
  // off two different hashes, so on the positions where the two agreed a 5 cm patch of shell grit was
  // under the tuft's 9 cm mat and gone (tools/buried.mjs). This file already places everything else
  // off "the strip of face they leave" rather than off a fraction of w - the crest, the caps, the
  // shoulder tufts, the fence - and the fan is the one place it did not. The grit now lies in a row
  // along the lobe's SEAWARD half and the tuft stands on the landward half, 23 cm clear of the
  // nearest grit at the worst the two hashes can do.
  for(let k=0;k<3;k++)                                            // shell grit winnowed onto the fan
   B(loX-.52,ny+(k-1)*.50+vary(nG,18+k*3,.18),ah+.22,.30+lift(nG,k*3+2,.16),.26,.05,shell)
  tuft(B,remix(o,5),loX+.40+vary(nF,9,.20),ny+vary(nF,12,.50),ah+.22,.26,marram,dry)
  // THE MARRAM ON THE RAMP'S TWO SHOULDERS - the 95 cm strip of ramp top either side of the crest.
  // This is the part the first version of this model got wrong: at "a bit off the middle" all three
  // tufts were inside the crest block and eight of the twelve boxes were never drawn on screen.
  tuft(B,remix(o,6),rx-shoulder,by+1.45+vary(nF,3,.34),cz,.32,marram,dry)
  tuft(B,remix(o,7),rx-shoulder,by-1.55+vary(nF,6,.34),cz,.32,dry,marram)
  tuft(B,remix(o,8),rx+shoulder,by+1.40+vary(nF,15,.34),cz,.32,marram,dry)
  B(rx+shoulder,by-1.40+vary(nG,24,.34),cz,.72,.70,.06,scar)      // the rabbit scrape beside it
  // the last of the sand-trap fence, out of the apron's LEE strip, which the dune has rolled over
  const fx=rx+bw/2+.50,fy=vary(nG,0,.40)
  for(const d of [-1,1])B(fx,fy+d*1.15,ah,.13,.13,.72+lift(nG,d>0?3:6,.20),wood)
  B(fx,fy,ah+.46,.10,2.40,.09,wood)                               // the rail still on them
  tuft(B,remix(o,9),fx+.16,fy-2.40,ah,.26,dry,marram)             // a tuft in the lee of it
  B(rampX-.30,ny-2.40,ah,.70,.26,.08,wood)                        // the buried plank on the fan side
  return true
 }

 if(t==='saltMarsh'){
  // SALT MARSH TURF in the lee of the dunes: the one green on this beach that is not a plant with a
  // stem, and the only model here that reads as a MAT. What makes a marsh a marsh is that the tide
  // CUTS it, so the turf is five separate hummocks with creeks between them - and the creeks are
  // the GAPS, floored by the mud the turf is standing on.
  // Parts: the mud floor, the undercut bank course the turf overhangs, four quadrant hummocks and
  // the turf islet in the long creek, four pans of standing water in the four creek segments, five
  // salt-plant clumps with their dry grass, the sea aster, the windrow of wrack caught on the turf's
  // seaward edge, three lugworm casts on the open mud, and the channel stake with its painted top.
  // THE PANS SIT ON THE MUD, ON TOP OF IT, and only in the creek segments no turf covers - drawn at
  // the mud's own level, or under a hummock, they are the floor drawn twice.
  const n=hashOf(o),nP=remix(o,1),nW=remix(o,2)
  const mud='#6a5c48',mudD='#473c2d',turf='#5f8f3c',dryturf='#b8ab4e'
  const glass='#c8553a',lav='#8e63d6',pan='#5fb6c6',stake='#7b7265'
  const fw=6.08,fl=6.47,fz=0,fh=.14               // the mud floor
  const bz=fh,bh=.08                              // the bank the turf overhangs
  // THE TURF STANDS 40 TO 54 cm PROUD OF THE MUD, and the creeks are 85 cm across. At 24 cm and
  // 60 cm this model was a flat olive rectangle from every distance a player ever sees it from.
  const tz=bz+bh,th=.40
  const px0=-fw/2+.26,px1=fw/2-.26,py0=-fl/2+.26,py1=fl/2-.26    // where the turf may reach
  const crX=vary(n,0,.45),crY=vary(n,3,.45)       // where the two creeks run
  const cwid=.85,clen=.80                         // ...and how wide each is
  const wx0=px0,wx1=crX-cwid/2,ex0=crX+cwid/2,ex1=px1              // the turf west and east of the creek
  const sy0=py0,sy1=crY-clen/2,ny0=crY+clen/2,ny1=py1              // ...and south and north of it
  const iy=crY+clen/2+(py1-ny0)*.52               // the islet, in the long creek north of the cross
  B(vary(n,12,.16),vary(n,15,.16),fz,fw-lift(n,18,.26),fl-lift(n,21,.26),fh,mudD)   // the mud floor
  B(vary(n,6,.14),vary(n,9,.14),bz,fw-.5,fl-.5,bh,mud)            // the bank
  // the four quadrants of turf, each worked out from the creeks that cut it rather than from l and w
  const quad=[[wx0,wx1,sy0,sy1],[wx0,wx1,ny0,ny1],[ex0,ex1,sy0,sy1],[ex0,ex1,ny0,ny1]]
  const hum=quad.map(([x0,x1,y0,y1],k)=>{
   const nk=remix(o,20+k),cx=(x0+x1)/2,cy=(y0+y1)/2
   const hh2=th+lift(nk,6,.14)
   B(cx,cy,tz,x1-x0,y1-y0,hh2,k===1?dryturf:turf)
   // two of the four carry a second tier, so the platform is never one flat table - and what stands
   // on this hummock is handed the TIER's centre and size, not the hummock's, or a plant placed off
   // the hummock's half width stands at the tier's height over ground 18 cm lower
   if(k&1){
    const tx=cx+vary(nk,21,.30),ty=cy+vary(nk,24,.30),tw=(x1-x0)*.56,tl=(y1-y0)*.56
    B(tx,ty,tz+hh2,tw,tl,.18,k===1?turf:dryturf)
    return [tx,ty,tw,tl,tz+hh2+.18]
   }
   return [cx,cy,x1-x0,y1-y0,tz+hh2]
  })
  B(crX,iy,tz,cwid-.10,.74,th+.06,dryturf)                        // the turf islet in the creek
  hum.push([crX,iy,cwid-.10,.74,tz+th+.06])
  // the pans, one in each creek segment the turf leaves open
  B(crX,(sy0+sy1)/2-.1,tz,cwid-.10,(sy1-sy0)*.8,.04,pan)          // the long creek, south arm
  B(crX,(iy+.37+py1)/2,tz,cwid-.10,Math.max(.3,(py1-iy-.37)*.8),.04,pan)   // ...north of the islet
  B((wx0+wx1)/2,crY,tz,(wx1-wx0)*.8,clen-.10,.04,pan)             // the cross creek, west arm
  B((ex0+ex1)/2,crY,tz,(ex1-ex0)*.8,clen-.10,.04,pan)             // ...and its east arm
  // the salt plants, each standing on the top of the hummock it grows out of
  hum.forEach(([cx,cy,hww,hll,top],k)=>{
   const nk=remix(o,30+k),col=k&1?lav:glass
   // the clump and its dry grass on OPPOSITE sides of the hummock, or the grass is drawn inside it
   B(cx-hww*.20+vary(nk,0,hww*.10),cy+hll*.18+vary(nk,3,hll*.10),top,
    .42+lift(nk,6,.18),.38,.22+lift(nk,9,.14),col)
   B(cx+hww*.22+vary(nk,12,hww*.08),cy-hll*.20+vary(nk,15,hll*.08),top,
    .26,.24,.16+lift(nk,18,.10),dryturf)
  })
  B(hum[3][0]+vary(nW,0,.4),hum[3][1]+vary(nW,3,.4),hum[3][4],.30,.28,.30,lav)   // the sea aster
  B(px0-.30,vary(nW,6,1.3),bz+bh,.56,2.00,.09,mudD)               // the wrack on the seaward edge
  // the lugworm casts, on the open mud of the cross creek's west arm, where no turf is over them
  for(let k=0;k<3;k++)
   B(wx0+(wx1-wx0)*(k+1)/4+vary(nW,9+k*3,(wx1-wx0)*.08),crY+vary(nW,18+k*2,.14),tz,
    .17,.16,.05+lift(nW,k*2+1,.04),mud)
  const stX=hum[3][0]+hum[3][2]/2-.28,stY=hum[3][1]+hum[3][3]/2-.28   // ...on the surface it is in
  B(stX,stY,hum[3][4],.12,.12,.46,stake)                          // the channel stake
  B(stX,stY,hum[3][4]+.46,.20,.20,.06,glass)                      // ...and its painted top
  return true
 }

 if(t==='shingleBank'){
  // A SHINGLE STORM BANK: the ridge the sea throws up and then walks inland one storm at a time, so
  // it reads from the road as a long grey wall lying parallel to the water with a sharp crest. What
  // makes shingle shingle is that it is GRADED - the biggest cobbles at the toe where the backwash
  // drops them, the finest at the crest where only spray reaches - so this is courses that get
  // paler and narrower going up, and the detail is the stones too big for the course they lie in.
  // Parts: the wave-cut step at the toe, three graded courses, the storm crest, the back slope in
  // the lee, five cobbles on the step, four flints proud of the crest, a chalk pebble, three
  // pockets of shell grit in the lee, the tarred baulk half buried in the step, and the thin line
  // of weed the last high water left along it.
  const n=hashOf(o),nC=remix(o,1),nF=remix(o,2)
  const cob='#8f8a7d',pale='#d6d0bc',wet='#56534b',flint='#6e7d8c'
  const warm='#a9794a',chalk='#f0ecdb',timber='#4e4238',weed='#4a7033'
  const sw=5.60,sl=7.06,sz=0,sh=.22               // the wave-cut step: the seaward bench
  const aw=3.60,al=6.60,az=sh,ah=.44              // the coarse course standing on it
  const bw=2.90,bl=6.10,bz=az+ah,bh=.42           // the middle course
  const cw=2.10,cl=5.40,cz=bz+bh,chh=.36          // the fine course
  const kw=1.34,kl=4.70,kz=cz+chh,kh=.26          // the storm crest
  const ax=vary(n,0,.20)                          // how far the whole bank has walked inland
  const bench=sw/2-(aw/2+ax)                      // the strip of step the coarse course leaves bare
  B(vary(n,27,.14),vary(n,25,.16),sz,sw-lift(n,22,.24),sl-lift(n,19,.26),sh,wet)   // the step
  B(ax,vary(n,3,.30),az,aw,al,ah,cob)                             // the coarse course
  B(ax+vary(n,6,.16),vary(n,9,.28),bz,bw,bl,bh,warm)              // the middle course
  B(ax+vary(n,12,.14),vary(n,15,.26),cz,cw,cl,chh,pale)           // the fine course
  B(ax+vary(n,18,.12),vary(n,21,.24),kz,kw,kl,kh,pale)            // the crest
  B(-aw/2+ax-.46,vary(n,24,.40),az,.90,al-1.0,.30,cob)            // the back slope in the lee
  // THE BIG COBBLES, on the bare bench of the step and nowhere else. They used to be placed off half
  // the step's width, which put four of the five inside the coarse course above them; now the bench
  // itself is a named number and the bench's three tenants - cobbles, baulk and weed line - are each
  // given their own share of it, in x and in y, so none of the three can be drawn inside another.
  const faceA=aw/2+ax,cobW=Math.min(bench-.40,.46),cobX=faceA+cobW/2+.04
  for(let k=0;k<5;k++){
   const nk=remix(o,40+k)
   B(cobX,-.60+k*.78+vary(nk,0,.20),sz+sh,cobW,.32+lift(nk,9,.16),.17+lift(nk,12,.11),
    pick(nk,15,3)?wet:flint)
  }
  // the flints proud of the crest, each in its own slot along it so two never land on one spot
  for(let k=0;k<4;k++)
   B(ax+vary(nC,k*3,.30),-kl/2+.6+k*((kl-1.2)/3)+vary(nC,12+k*3,.20),kz+kh,
    .30+lift(nC,k*2+1,.14),.26,.15+lift(nC,k+5,.10),flint)
  B(ax+vary(nC,24,.30),kl/2-.5,kz+kh,.28,.26,.20,chalk)           // the chalk pebble
  for(let k=0;k<3;k++)                                            // shell grit in the lee
   B(-aw/2+ax-.46+vary(nF,k*3,.28),vary(nF,12+k*3,2.20),az+.30,.36,.32,.05,chalk)
  B(faceA+.30,-sl/2+1.30+vary(nF,21,.22),sz+sh,Math.min(bench-.40,.52),2.20,.22,timber)  // the baulk
  B(sw/2-.12,vary(nF,24,1.6),sz+sh,.22,2.60,.06,weed)             // the high-water weed line on the lip
  return true
 }

 if(t==='barnacleRock'){
  // A BARNACLED ROCK standing where the tide covers it twice a day. Everything else on this shore
  // is low and horizontal, so this is the one model built to be read as a VERTICAL - and what tells
  // you it belongs to the sea rather than to a field is the banding: wet black at the foot, a hard
  // white barnacle crust to exactly the level the tide reaches, dry grey stone above that.
  // Parts: the gravel footing, the wet plinth, the barnacle crust band proud of it, two stepped dry
  // courses, two cap blocks with the split in the rock left open between them, a wedge stone fallen
  // into the split, the guano streak on the top, a weed skirt of four fronds one per plinth face,
  // three limpet clusters pinned to the crust's own faces, a flake of the crust lying on the
  // footing, and two chips of the rock on the bare rim of it.
  // THE SPLIT IS THE GAP BETWEEN THE TWO CAP BLOCKS. Drawn as a dark box inside the cap it would be
  // sealed in the stone and seen from no angle, which is the fault that cost the lava tube its
  // whole point. The limpets and the chips are pinned to the FACES they sit on for the same reason:
  // at a radius worked out from the course below they were inside the course above.
  const n=hashOf(o),nW=remix(o,1),nL=remix(o,2)
  const wetr='#4a4a44',crust='#d9d2bd',grey='#86857a',lit='#a9a79a'
  const weed='#3f6b38',limpet='#c0b89d',gravel='#bda77f',guano='#f0eee0'
  const gw=2.54,gl=2.34,gz=0,gh=.14               // the gravel footing
  const pw=1.62,pl=1.50,pz=gh,ph=.50              // the wet plinth
  const kw=1.98,kl=1.84,kz=pz+ph,kh=.26           // the crust band, proud of the plinth
  const dw=1.24,dl=1.16,dz=kz+kh,dh=.42           // the lower dry course
  const ew=1.02,el=.94,ez=dz+dh,eh=.34            // the upper dry course
  const sp=.20                                    // the split between the two cap blocks
  B(vary(n,29,.10),vary(n,26,.10),gz,gw-lift(n,23,.16),gl-lift(n,20,.16),gh,gravel)  // the footing
  B(vary(n,0,.08),vary(n,3,.08),pz,pw,pl,ph,wetr)                 // the wet plinth
  B(vary(n,6,.06),vary(n,9,.06),kz,kw,kl,kh,crust)                // the crust band
  B(vary(n,12,.10),vary(n,15,.10),dz,dw,dl,dh,grey)               // the lower dry course
  B(vary(n,18,.08),vary(n,21,.08),ez,ew,el,eh,lit)                // the upper dry course
  const capL=(el-sp)/2
  for(const d of [-1,1])                                          // the two cap blocks, split open
   B(vary(n,24,.06),d*(sp/2+capL/2),ez+eh,ew-.12,capL,.22+lift(n,d>0?2:5,.14),grey)
  B(vary(n,27,.05),0,ez+eh,.50,sp,.10,wetr)                       // the wedge stone in the split
  B(0,0,ez+eh+.22,.42,.38,.05,guano)                              // the streak on the top
  // THE WEED SKIRT, one frond per plinth face, each set its own half-thickness clear of the face so
  // none of it is inside the plinth and all of it is standing on the footing
  B(pw/2+.21,vary(nW,0,.26),gz+gh,.42,.66,.24+lift(nW,12,.14),weed)
  B(-pw/2-.21,vary(nW,3,.26),gz+gh,.42,.66,.26+lift(nW,15,.14),weed)
  B(vary(nW,6,.26),pl/2+.21,gz+gh,.62,.42,.22+lift(nW,18,.14),weed)
  B(vary(nW,9,.26),-pl/2-.21,gz+gh,.62,.42,.20+lift(nW,21,.14),weed)
  // the limpets, pinned to the crust band's own faces rather than to a radius
  B(kw/2-.13,vary(nL,0,.40),kz+kh,.24,.22,.07+lift(nL,12,.05),limpet)
  B(-kw/2+.13,vary(nL,3,.40),kz+kh,.24,.22,.08+lift(nL,15,.05),limpet)
  B(vary(nL,6,.40),kl/2-.13,kz+kh,.22,.24,.07+lift(nL,18,.05),limpet)
  B(kw/2-.26,-kl/2+.26,kz+kh,.30,.28,.05,crust)                   // a flake off the crust
  // the chips, on the bare rim of the footing the plinth leaves - (gw-pw)/2 is 46 cm of it
  for(const d of [-1,1])
   B(d*(gw/2-.16),vary(nL,d>0?21:24,gl/2-.5),gz+gh,.26,.24,.10+lift(nL,d>0?9:27,.06),grey)
  return true
 }

 if(t==='wrackLine'){
  // THE WRACK LINE: the dark ribbon the last high tide left along the sand, and the only model on
  // this shore that reads as a LINE. At 40 m/s a line parallel to the water does more to say "this
  // is a beach" than any single object can, which is why it is the one here built long and low
  // rather than tall - nothing in it is higher than a boot.
  // Parts: the damp sand strip it lies on, the ripple step along its seaward edge, three lengths of
  // windrow laid end to end with the joints offset, a bladder clump and a stipe with its holdfast
  // on each length, and seven things the tide dropped on the bare sand behind it: two laminaria
  // blades, a pocket of broken shell, two cuttlebones, a crab carapace and the frayed end of a rope.
  // THE SCATTER IS ON THE SAND, NOT IN THE WEED. Placed a little off the middle, every one of them
  // was inside a windrow length instead - thirteen of twenty-two boxes, which the box count, the
  // colour count and tools/connected.mjs all passed because a box inside a box is attached to it.
  const n=hashOf(o),nS=remix(o,1)
  const damp='#ab8b55',palesand='#f0dfaa',kelp='#2d3b1f',olive='#55682a'
  const bladder='#6f4e1f',shell='#eec4a6',crab='#e2552a',bone='#f7f4e4',rope='#bf8231'
  const dw=2.40,dl=5.50,dz=0,dh=.10               // the damp strip
  const rz=dh                                     // ...and its top: everything else stands on this
  const rowW=.80,rowJ=.22                         // the windrow's width, and how far it wanders
  const edge=rowW/2+rowJ+.20                      // where the bare sand starts, either side of it
  B(vary(n,24,.12),vary(n,21,.20),dz,dw-lift(n,18,.20),dl-lift(n,15,.30),dh,damp)   // the damp sand
  B(dw/2-.26,vary(n,0,.40),rz,.46,dl-.5,.05,palesand)             // the ripple step, seaward edge
  // the windrow in three lengths, each with its own wander - a tide line is never straight, and
  // three boxes end to end is how a line bends in a world made of boxes
  const segL=(dl-.40)/3
  for(let k=0;k<3;k++){
   const nk=remix(o,60+k),sx=vary(nk,0,rowJ),sy=-dl/2+.20+segL*(k+.5)
   const sH=.20+lift(nk,6,.07),top=rz+sH
   B(sx,sy,rz,rowW+lift(nk,3,.20),segL-.06,sH,k===1?olive:kelp)   // the length itself
   B(sx+vary(nk,9,.14),sy+.42,top,.30,.28,.16+lift(nk,12,.05),bladder)       // a bladder clump on it
   B(sx+vary(nk,15,.14),sy-.44,top,.22,.20,.08,bladder)                      // a holdfast
   B(sx+.30,sy-.44,top,.44,.12,.06,olive)                                    // ...and its stipe
  }
  // the seven things on the bare sand behind the line, each in its own slot so two never coincide
  const drop=[[.40,.70,kelp],[.34,.34,shell],[.30,.12,bone],[.26,.24,crab],
   [.30,.12,bone],[.34,.56,rope],[.40,.70,kelp]]
  drop.forEach(([dww,dll,col],k)=>
   B(-edge-.20,-2.40+k*.80+vary(nS,k*3,.12),rz,dww,dll,.05,col))
  return true
 }

 if(t==='shellMidden'){
  // A SHELL MIDDEN: the heap of broken shell somebody's dinners left behind, and the brightest thing
  // on this shore. What makes it read as a midden rather than as a pale dune is the DUG FACE - a
  // vertical cut through one side with the layers showing in it, which is also the only way a pile
  // of white tells you it is made of layers at all.
  // Parts: the sand collar, three mound courses each set back from the cut, the charcoal lens, the
  // burnt-sand lens and the crushed-shell lens standing proud of the cut face, the crown, three
  // whole shells on top of it, the spoil heap thrown out of the cut with the charcoal in it and the
  // trowel left in the top, four fire-cracked stones on the collar's four bare edges, and the two
  // survey stakes with the string line between them.
  const n=hashOf(o),nS=remix(o,1),nK=remix(o,2)
  const white='#f4f0e1',pink='#e3bda6',grey='#aaa491',char='#332e28'
  const burnt='#7f6440',sand='#c9a86e',stone='#7b7265',string='#ded2b4'
  const cw=3.80,cl=3.60,cz=0,ch=.16               // the sand collar
  const cut=.34                                   // how far each course is set back from the cut
  const ox=-cut/2                                 // ...so the whole heap sits back off the cut face
  const aw=2.70-cut,al=2.60,az=ch,ah=.40          // the lower course
  const bw=2.14-cut,bl=2.06,bz=az+ah,bh=.34       // the middle course
  const dw=1.50-cut,dl=1.46,dz=bz+bh,dh=.28       // the upper course
  const crH=.22+lift(n,24,.12)                    // the crown's own height, named so what sits on
  const faceA=ox+aw/2,faceB=ox+bw/2               //  top of it is not inside it
  B(vary(n,27,.14),vary(n,25,.14),cz,cw-lift(n,22,.22),cl-lift(n,19,.22),ch,sand)   // the collar
  B(ox+vary(n,0,.08),vary(n,3,.14),az,aw,al,ah,white)             // the lower course
  B(ox+vary(n,6,.08),vary(n,9,.12),bz,bw,bl,bh,pink)              // the middle course
  B(ox+vary(n,12,.08),vary(n,15,.10),dz,dw,dl,dh,white)           // the upper course
  B(ox+vary(n,18,.10),vary(n,21,.14),dz+dh,.94,.88,crH,grey)      // the crown
  for(let k=0;k<3;k++)                                            // whole shells on top of the crown
   B(ox+vary(nK,k*3,.30),vary(nK,12+k*3,.28),dz+dh+crH,.24,.22,.06,pink)
  // THE LENSES ARE ON THE CUT FACE, each pinned to its own course's cut edge - at the course's
  // middle they are boxes sealed inside the heap that nobody will ever see
  B(faceA+.06,vary(nS,0,.20),az+ah-.12,.12,al-.40,.10,char)        // the charcoal lens
  B(faceB+.06,vary(nS,3,.20),bz+bh-.14,.12,bl-.34,.12,burnt)       // the burnt-sand lens
  B(faceB+.06,vary(nS,6,.20),bz+.06,.11,bl-.50,.08,pink)           // the crushed-shell lens
  // the spoil thrown out of the cut, on the bare collar in front of the face
  const spX=(faceA+cw/2)/2,spW=Math.min(cw/2-faceA-.10,.84),spH=.26+lift(nS,12,.14)
  const spY=vary(nS,9,.50)                                         // ...and what is in it goes by ITS
  B(spX,spY,cz+ch,spW,1.50,spH,white)                              //  centre, not by the heap's
  B(spX,spY+.35,cz+ch+spH,spW*.44,.52,.10,char)                    // the charcoal in it
  B(spX,spY-.40,cz+ch+spH,.10,.34,.08,stone)                       // the trowel left in the top
  // the fire-cracked stones, one on each bare edge of the collar rather than on a radius - and NOT
  // on the east edge, which is the spoil heap's
  const stn=[[-cw/2+.24,vary(nK,21,cl/2-.7)],[-cw/2+.24+vary(nK,24,.3),-cl/2+.30],
   [ox-.5+vary(nK,18,.4),cl/2-.22],[ox+.6+vary(nK,27,.4),-cl/2+.22]]
  stn.forEach(([sx,sy],k)=>{const nk=remix(o,90+k)
   B(sx,sy,cz+ch,.30+lift(nk,0,.14),.28,.14+lift(nk,3,.09),stone)})
  const sy2=cl/2-.60                                              // the survey line, across the heap
  for(const d of [-1,1])B(d*(cw/2-.44),sy2,cz+ch,.10,.10,.50,stone)
  B(0,sy2,cz+ch+.40,cw-.88,.06,.05,string)
  return true
 }

 if(t==='timberGroyne'){
  // A TIMBER GROYNE marching down the beach into the water: the one vertical rhythm on this whole
  // shore, and the thing you can read from the far side of the harbour. It is also the only model
  // here that says which way the sand is travelling - the sand has built up against one face and
  // been scoured out of the other, and WHICH face is hashed off the position, so two groynes on one
  // beach are never the same groyne.
  // Parts: the sand wedge piled against the updrift face, the damp floor of the scour hollow on the
  // other side, the pool standing in the deepest of it, the sill plank bedded along the foot, two
  // courses of planking, seven posts at their own heights each with its sawn cap, the barnacle
  // crust on the seaward three and weed on the wettest two, two tie bolts through the planks, and
  // the gull-worn crust on top of the tallest post.
  // THE SCOUR IS A HOLLOW, SO IT IS THE GROUND THE WEDGE DOES NOT COVER, not a box under it, and
  // the pool sits ON that floor rather than at its level.
  const n=hashOf(o),nB=remix(o,1)
  const tar='#3f3630',old='#857a66',bleach='#cdbf9e',sand='#ddbe7e'
  const dampsand='#9c7d4f',crust='#e2dcc6',weed='#3b6b2e',bolt='#59616b',pool='#3fa6c4'
  const run=8.22,ly=1.46                          // how far down the beach it runs, and its width
  const up=pick(n,3,2)?1:-1                       // which face the sand has built against
  const bw=.30,bz=0,bh=.26                        // the sill plank, bedded along the foot
  const step=(run-1.0)/6                          // the post spacing, from which everything follows
  B(vary(n,9,.20),up*(ly/2-.34),bz,run-lift(n,12,.30),.68,.34,sand)   // the sand wedge, updrift
  B(0,-up*(ly/2-.30),bz,run-.30,.60,.10,dampsand)                 // the scour floor, downdrift
  B(run/2-1.6,-up*(ly/2-.30),bz+.10,1.90,.44,.05,pool)            // the pool standing in the scour
  B(0,0,bz,run,bw,bh,tar)                                         // the sill plank
  B(0,0,bz+bh,run-.40,.24,.34,old)                                // the lower planking course
  B(vary(n,6,.10),0,bz+bh+.34,run-1.30,.22,.30,bleach)            // the upper planking course
  // the posts, each at its own height, standing on the sill and sawn off flat - and the crust and
  // the weed only on the ones the water still reaches
  let tallZ=0,tallX=0
  for(let k=0;k<7;k++){
   const nk=remix(o,100+k),px=-run/2+.50+k*step,py=vary(nk,3,.08)
   const ph=.52+k*.11+lift(nk,0,.26)
   B(px,py,bz+bh,.30,.30,ph,k<3?tar:old)
   B(px,py,bz+bh+ph,.38,.38,.09,bleach)                           // the sawn cap on it
   if(k<3)B(px,py+.22,bz+bh,.26,.26,.22+lift(nk,6,.10),crust)     // crust on the seaward three
   if(k<2)B(px,py-.22,bz+bh,.24,.24,.30,weed)                     // and weed on the wettest two
   if(bz+bh+ph+.09>tallZ){tallZ=bz+bh+ph+.09;tallX=px}
  }
  for(const d of [-1,1])                                          // the tie bolts through the planks
   B(d*(run/2-1.90),0,bz+bh+.14,.10,.32,.10,bolt)
  B(tallX+vary(nB,0,.06),vary(nB,3,.06),tallZ,.30,.30,.10,crust)  // the gull-worn top
  return true
 }

 if(t==='musselBed'){
  // A MUSSEL BED on a scoured rock platform: the darkest thing on a pale shore, which is the whole
  // reason it is here. A bed is not a crust painted over a slab - it grows where the water runs, so
  // it is four separate patches set back from the channel edge, with the scour channel between the
  // two slabs left open and the water standing in the bottom of it.
  // Parts: the two platform slabs, the damp channel floor between them, the pool standing in it,
  // two pebbles wedged at the other end of the channel, the rib of harder rock along the north
  // slab's outer edge, two dogwhelks on the rib, four mussel patches, the barnacle fringe on the
  // channel side of two of them, three open valves on the bare rock at the slabs' ends, and the
  // bladder drape over the seaward end.
  // THE POOL SITS ON THE CHANNEL FLOOR, 4 cm of water above it - at the floor's own level it is the
  // floor drawn twice, and nothing in any count can tell you which of the two you are looking at.
  const n=hashOf(o),nM=remix(o,1),nV=remix(o,2)
  const rock='#5e5d53',rpale='#99957f',mus='#1e2440',sheen='#38508c'
  const nacre='#cbd9e2',barn='#e2dcc6',pool='#3fa6c4',weed='#43702a',whelk='#cfa468'
  const px=3.33,gap=.78                           // the platform's length, and the scour channel
  // THE SLABS STAND 30 cm PROUD, and the channel between them is 78 cm wide. At 20 and 52 this was
  // a grey rectangle on the sand: the player's camera looks DOWN at a flat model, so what reaches
  // the screen is its plan and the relief is the whole of what it has to say.
  const sl=(3.20-gap)/2,sz=0,sh=.30               // each slab
  const sN=gap/2+sl/2,sS=-(gap/2+sl/2)            // their centres
  B(vary(n,0,.10),sN,sz,px,sl,sh,rock)                            // the north slab
  B(vary(n,3,.10)-.30,sS,sz,px-.70,sl,sh,rpale)                   // the south slab, the shorter
  B(0,0,sz,px,gap,.11,rpale)                                      // the channel floor
  B(-px/2+.90,0,sz+.11,1.50,gap-.08,.05,pool)                     // the pool standing in it
  for(let k=0;k<2;k++)                                            // pebbles at the channel's dry end
   B(px/2-.50-k*.42,vary(nV,6+k*3,gap/2-.20),sz+.11,.24,.22,.14,rock)
  // the rib along the north slab's OUTER edge, so the channel stays open under nothing
  const ribY=sN+sl/2-.30,ribH=.26
  B(vary(n,6,.40),ribY,sz+sh,.56*4,.52,ribH,rock)
  for(let k=0;k<2;k++)                                            // the dogwhelks on top of the rib
   B((k?.62:-.62)+vary(nV,12+k*3,.30),ribY+vary(nV,21+k*2,.14),sz+sh+ribH,.26,.24,.12,whelk)
  // the four patches, set back from the channel and inboard of the slabs' ends, with their fringe
  // on the channel side where the water actually runs
  const pat=[[-.86,gap/2+.38,1.00,.58],[.70,gap/2+.38,1.10,.58],
   [-.70,-gap/2-.40,.92,.60],[.86,-gap/2-.40,1.14,.60]]
  pat.forEach(([qx,qy,qw,ql],k)=>{
   const nk=remix(o,110+k)
   B(qx+vary(nk,0,.10),qy,sz+sh,qw,ql,.14+lift(nk,6,.07),k&1?mus:sheen)
   if(k<2)B(qx+vary(nk,9,.20),qy-ql/2-.09,sz+sh,qw*.6,.18,.05,barn)
  })
  // the open valves on the bare rock the patches leave at the slabs' ends
  B(px/2-.26,sN+vary(nM,0,.30),sz+sh,.24,.22,.05,nacre)
  B(-px/2+.26,sS+vary(nM,3,.30),sz+sh,.24,.22,.05,nacre)
  // THE THIRD VALVE SITS ON THE SOUTH SLAB'S OWN END, not at half the PLATFORM'S length. The south
  // slab is 70 cm shorter and set 30 cm west, so px/2-.26 was 39 cm past the end of the rock it was
  // supposed to be lying on - out over nothing and under the fourth mussel patch, which stands 14 cm
  // proud of it (tools/buried.mjs). Off the slab's own centre and length, on the outboard strip the
  // patches leave, which is where "the bare rock the patches leave" actually is.
  B(vary(n,3,.10)-.30+(px-.70)/2-.26,sS-sl/2+.22,sz+sh,.22,.24,.05,nacre)
  B(-px/2+.30,sN-sl/2+.26,sz+sh,.44,.40,.14,weed)                 // the bladder drape, seaward end
  return true
 }

 if(t==='seaHolly'){
  // SEA HOLLY on its own sand hummock: the one blue-grey on a yellow beach, and a plant that holds
  // its shape instead of waving - which is exactly what a box can draw and a frond cannot. A single
  // rosette is a dot at speed, so this is a CLUMP: five of them at their own heights on a hummock
  // the plant has itself built by catching sand in its leaves.
  // Parts: the hummock in two courses, the wind-scoured apron the wind has cut round its toe, five
  // rosettes each a crown pad and four spiked leaves, three cone flower heads on their stalks, two
  // seed heads gone brown, last year's dead stem, two marram blades for company, and a shell and a
  // pebble caught on the bare rim of the hummock.
  // EVERY ROSETTE IS ON THE CROWN'S TOP. Two of them used to sit lower on the hummock's shoulder,
  // where their inward leaves were drawn inside the crown beside them - and a leaf cantilevered out
  // past the crown's edge is the other half of the same mistake, so the crown is sized to carry
  // them: a pad within 30 cm of the middle reaches 78 cm, and the crown's own half is 90.
  const n=hashOf(o),nR=remix(o,1),nF=remix(o,2)
  const sand='#ddbe7e',sandD='#ab8b55',holly='#8fb0c4',hpale='#cfe2ea'
  const flower='#6273d6',seed='#9a7b4f',dead='#7b7265',marram='#6f9540'
  const aw=2.50,al=2.30,az=0,ah=.18               // the hummock
  const bw=1.80,bl=1.66,bz=ah,bh=.20              // ...and its crown
  const top=bz+bh
  B(vary(n,27,.10),vary(n,24,.10),az,aw-lift(n,21,.16),al-lift(n,18,.16),ah,sandD)  // the hummock
  B(vary(n,0,.10),vary(n,3,.10),bz,bw,bl,bh,sand)                 // its crown
  B(-aw/2-.22,vary(n,6,.40),az,.44,al-.4,.08,sandD)               // the scoured apron round the toe
  // the five rosettes, in their own slots round the crown so two never land on one spot
  for(let k=0;k<5;k++){
   const nk=remix(o,130+k),a=k*1.2566+.35
   const rx=Math.cos(a)*(.18+lift(nk,21,.12)),ry=Math.sin(a)*(.16+lift(nk,24,.11))
   B(rx,ry,top,.34+lift(nk,0,.12),.32+lift(nk,3,.10),.10,holly)   // the crown pad
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){             // its four spiked leaves
    const reach=.28+lift(nk,6+(dx?0:9),.16)
    B(rx+dx*reach,ry+dy*reach,top+.04,dy?.44:reach*1.6,dx?.44:reach*1.6,.07,k&1?hpale:holly)
   }
  }
  // the flower heads and the seed heads, each in its own slot round the outside of the rosettes
  for(let k=0;k<3;k++){
   const nk=remix(o,140+k),a=k*2.094+.9
   const fx=Math.cos(a)*.56,fy=Math.sin(a)*.52,stH=.20+lift(nk,6,.14)
   B(fx,fy,top+.10,.11,.11,stH,holly)                             // the stalk
   B(fx,fy,top+.10+stH,.22,.20,.17,flower)                        // the cone head on it
  }
  for(let k=0;k<2;k++){
   const nk=remix(o,150+k),a=k*3.14+2.1
   const sx=Math.cos(a)*.62,sy=Math.sin(a)*.58
   B(sx,sy,top+.10,.10,.10,.16,dead)                              // the seed head's stem
   B(sx,sy,top+.26,.20,.18,.14,seed)                              // ...and the head gone over
  }
  B(0,-.68,top+.10,.09,.09,.30,dead)                              // last year's stem
  for(const d of [-1,1])                                          // the marram for company
   B(d*(bw/2-.16),d*.46,top,.10,.10,.28+lift(nF,12,.18),marram)
  B(aw/2-.16,vary(nF,15,.50),az+ah,.26,.24,.05,hpale)             // a shell on the bare rim
  B(-aw/2+.18,vary(nF,18,.50),az+ah,.24,.22,.11,sandD)            // ...and a pebble
  return true
 }

 if(t==='netFloats'){
  // A PILE OF NET FLOATS washed up and left: the only saturated colour on this shore, which is what
  // it is here for. A beach is yellows and greys and olives, and one orange heap two hundred metres
  // off is worth more to a driver than another grey lump at arm's length.
  // Parts: the sand mound it has silted into, the weed drift round it, the net bundle in two
  // courses, five floats each with the becket on its top, the cork line along the front, two coils
  // of rope on the bare mound, the broken crate with three of its slats, the lead line, the torn
  // mesh panel over the top, and the stake it has snagged on.
  // THE ROPE AND THE CRATE ARE ON THE BARE MOUND, not in the bundle. Set "a bit off the middle" all
  // four coil boxes were inside the net they are tangled with - and the floats bolted to a fraction
  // of the bundle's width were half inside the course above them, which is why both the floats and
  // the coils are placed off a named face here.
  const n=hashOf(o),nB=remix(o,1),nR=remix(o,2)
  const sand='#ddbe7e',net='#243c33',orange='#ff6a18',yellow='#ffcc1f',
   buoyred='#e2301f',rope='#bf8231',crate='#1f6fba',weed='#3b6b2e',stake='#7b7265'
  const mw=3.10,ml=2.70,mz=0,mh=.20               // the sand mound
  const jx=vary(n,3,.12),jy=vary(n,6,.12)         // how the bundle lies on it
  const aw=1.60,al=1.40,az=mh,ah=.34              // the net bundle, lower course
  const bw=1.16,bl=1.02,bz=az+ah,bh=.26           // ...and the upper
  const aE=aw/2+Math.abs(jx),aN=al/2+Math.abs(jy) // the bundle's reach, which the bare mound starts past
  const top=bz+bh
  B(vary(n,27,.12),vary(n,24,.12),mz,mw-lift(n,21,.20),ml-lift(n,18,.20),mh,sand)   // the mound
  B(-mw/2+.26,vary(n,0,.50),mz+mh,.44,ml-.5,.08,weed)             // the weed drift round it
  B(jx,jy,az,aw,al,ah,net)                                        // the net bundle
  B(jx+vary(n,9,.10),jy+vary(n,12,.10),bz,bw,bl,bh,net)           // the upper course of it
  // the floats: one on the bundle's top, and four set clear of a NAMED face of it
  const flo=[[jx+vary(n,15,.30),jy+vary(n,18,.30),top,.46,orange],
   [jx+bw/2+.26,jy+vary(nB,0,.30),bz,.40,yellow],
   [jx-bw/2-.28,jy+vary(nB,3,.30),bz,.44,orange],
   [jx+vary(nB,6,.40),jy+bl/2+.26,bz,.38,buoyred],
   [aE+.22,-aN-.20,mz+mh,.34,yellow]]
  flo.forEach(([fx,fy,fz,d,col],k)=>{
   const nk=remix(o,160+k),dd=d+lift(nk,0,.10)
   B(fx,fy,fz,dd,dd*.92,dd*.86,col)
   B(fx,fy,fz+dd*.86,.10,.10,.12,net)                             // the becket on its top
  })
  // the rope coils, on the bare mound past the bundle's east face
  for(let k=0;k<2;k++){
   const cx2=aE+.30,cy2=-ml/2+.70+k*1.00+vary(nR,k*3,.16)
   B(cx2,cy2,mz+mh,.46,.42,.11,rope)
   B(cx2,cy2,mz+mh+.11,.32,.30,.08,rope)                          // its second turn
  }
  const crX=-mw/2+.44,crY=-ml/2+.42                               // the crate, in the mound's corner
  B(crX,crY,mz+mh,.62,.54,.42,crate)
  for(let k=0;k<3;k++)                                            // its slats
   B(crX,crY+(k-1)*.17,mz+mh+.42,.56,.10,.05+lift(nR,12+k*2,.06),crate)
  B(0,-ml/2+.20,mz+mh,mw-.80,.22,.14,rope)                        // the cork line along the front
  B(mw/2-.20,vary(nR,18,.60),mz+mh,.26,.60,.07,stake)             // the lead line
  B(jx+vary(nR,21,.20),jy+vary(nR,24,.20),top,bw-.14,bl-.14,.05,net)   // the torn mesh over the top
  B(aE+.14,aN+.14,az,.12,.12,.78,stake)                           // the stake it snagged on
  return true
 }

 return false
}
