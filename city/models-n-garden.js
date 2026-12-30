// Cultivated and garden planting - rank 2 in the renovation order (city/catalogue.js, category
// "nature"). Ten models, all of them NEW, placed by city/gardens.js in the four zones of this world
// where somebody tends the ground: the Orchards above the starting city, the hillside smallholdings
// of The Heights, the medieval Fields and the Polder farms of windmill country.
//
//   vineRow pleachedLimes nurseryRows   PLANTED IN ROWS. Dead straight lines of identical plants,
//                                       which is the one thing nothing else in this game is - and
//                                       they are at their best where the row is straight and the
//                                       GROUND is not, so each of the three is cut in courses that
//                                       meet the field at both ends of every course.
//   laidHedge topiaryYew espalierWall   CLIPPED TO SHAPE. A hedgerow laid over at an angle between
//                                       stakes, a yew cut into stepped tiers, an apple trained flat
//                                       against a wall: three silhouettes you only get with shears.
//   formalBed                           ARRANGED BY COLOUR. Four quarters of bedding, one solid
//                                       colour each, divided by a gravel cross.
//   allotmentPlot glassHouse polyTunnel WORKED UNDER COVER. Bean canes and netting, a greenhouse,
//                                       and a polytunnel - the three places the planting is kept.
//
// WHY ORDER IS THE WHOLE POINT. Every other plant in this game is a mound, a tuft or a mass: the
// shrub, the gorse, the bramble, the fern, the heather, the reed bed. Order is the one reading none
// of them can give, and it is also what makes THEM read - a vineyard is interesting because it is
// dead straight across a curved hill, and the hill is more obviously a hill for having a straight
// line laid over it. So nothing in this file wanders. What varies is which row, how tall this
// plant, where the gap is, which post leans - never the line itself.
//
// WHY THESE TEN AND NOT THE OBVIOUS ONES. The nature category already holds tulipbed, vergeBloom,
// gardenBed, roseArch, planterRow, hay, bale, cotton, cutMeadow, bluebellCarpet and toadstoolRing,
// and the street category owns drystone, fieldfence, fence and hedgewreck. So: no second flower
// border, no second bed of one crop, no second length of walling, no second wreck in a hedge. Each
// of the ten below had to be a silhouette none of those already has at 40 m/s.
//
// WHY THIS FILE EXISTS AT ALL. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the renovation could only ever be worked by one agent at a time. The props live one
// category per file now and join the same dispatch chain; a model written in the file that PLACES it
// is outside tools/connected.mjs and outside tools/modelsplit.mjs's palette census, both of which
// read city/models-*.js BY FILENAME. In here it is measured.
//
// Read RENOVATION.md before you change a shape. The short version: "more detailed" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept, so appearance that depends on WHERE works and appearance that depends on
// WHEN does not.
//
// THE FOUR FAULTS THAT WERE IN THE FIRST DRAFT OF THIS FILE, every one of them found by an
// instrument rather than by reading:
//
//  1. A ROW THAT CAME APART ON A SLOPE. The Heights falls 0.42 m in six metres on average and 3.9 m
//     at its worst, so a row laid in flat courses floats at one end and buries at the other - the
//     exact fault tulipbed had down a 33 m bulb bed. Every course in here is drawn from the LOWEST
//     ground along its own span up to its own top (`bed()` below), so it meets the field at both
//     ends and overlaps its neighbour whatever the hill does. city/gardens.js refuses a spot that
//     falls more than about one in five across the item as well, because a vineyard on a cliff is
//     not a vineyard.
//  2. WHAT IS UNDER THE GLASS IS NOT DRAWN AT ALL. A greenhouse and a polytunnel are the two shapes
//     in this game that hide things inside themselves, and the first draft put staging, pots,
//     tomatoes and three rows of lettuce inside a continuous skin - every box counted, none of them
//     visible from any angle. Both are drawn as a FRAME now, with the panes only where you cannot
//     see through them anyway (below the staging, on the gable ends) and the tunnel's side vent
//     rolled up on its eaves, which is how a grower leaves one in summer and the honest way to see
//     a crop under cover. `node tools/buried.mjs glassHouse polyTunnel` is the instrument.
//  3. A CANE DRAWN INSIDE ITS OWN TREE SHELTER. Twenty young trees in twenty plastic tubes, and the
//     whip and the cane in each one were sealed inside the tube. They start at the tube's TOP now,
//     which is also what you actually see in a nursery: a field of tubes with a tuft out of each.
//  4. A PART HUNG OFF A FRACTION OF w RATHER THAN OFF THE PART IT BELONGS TO. Every course of the
//     vine row's foliage curtain is a different width and nudged by its own hash, so a bunch of
//     grapes hung at w*.25 was on the face of the course it was written for and inside the one next
//     to it. The courses record their own centres and widths and the fruit hangs off those.
import {mix} from './region.js'

// THE HASH. World coordinates are multiples of a metre grid, so two of them multiplied by large
// constants share factors, the low bits cancel, and `% 4` reads exactly those bits - a hand-rolled
// hash ending in a multiply puts a whole field in one bucket. mix() ends in two xor-shifts, which
// carry the high bits back down. x and y go in at eighth-metre resolution so two plants a hand apart
// differ.
//
// A HASH RUNS OUT OF BITS, and these models have more nameable parts than a 32-bit word has bits:
// JavaScript shifts modulo 32, so a sixth course asking for bit 34 silently gets bit 2 again and two
// courses move together for ever. So every part takes its OWN hash, re-mixed with its own index -
// H(o,k) - rather than shifting further along one.
//
// EVERY FIELD COMES OUT WITH >>>, never a bare >>: mix() ends in >>>0, so half of all positions come
// back above 2^31 and `n>>3` of those is negative, which indexes a palette as undefined and quietly
// draws nothing at all.
const H=(o,k)=>mix(Math.imul(k||1,2654435761)|0,Math.round((o.x||0)*8),Math.round((o.y||0)*8))
const wob=(n,k,amp)=>(((n>>>k)%17)/8-1)*amp     // -amp..+amp in sixteenths, for nudging a part off true

// THE GROUND UNDER A ROW, as the placer measured it. city/gardens.js samples the real ground at five
// points along the item's own long axis and hands them over in o.fall, as metres above or below the
// ground at the item's middle - which is the height the renderer stands the item at. fa(u) reads the
// fall at any point, u running 0 at the near end to 1 at the far end.
//
// A model built by a check is handed a real placed item, so o.fall comes with it; a model built with
// no fall at all reads a flat field, which is the right answer for one.
const faller=o=>{
 const f=o.fall&&o.fall.length===5?o.fall:[0,0,0,0,0]
 return u=>{const g=Math.min(3.999,Math.max(0,u*4)),k=g|0;return f[k]+(f[k+1]-f[k])*(g-k)}
}
// ONE COURSE OF A ROW, MEETING THE FIELD AT BOTH OF ITS OWN ENDS. Returns [z, height] for a box
// spanning u0..u1: its top sits `thick` above the mean ground of that span, and its underside digs
// down past the LOWER of its two ends. That is what keeps a row on a hill from floating, and it is
// also the only reason the courses stay connected to each other - two flat slabs 30 cm apart in z
// are two objects, which is tools/connected.mjs's whole subject.
const bed=(fa,u0,u1,thick,dig)=>{
 const a=fa(u0),b=fa(u1),lo=Math.min(a,b)-(dig===undefined?.08:dig)
 return [lo,(a+b)/2+thick-lo]
}

export function nGardenModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // ------------------------------------------------------------------------------------------
 // VINE ROW. 5.9 m of vineyard on a wire trellis, 1.8 m to the top wire, and the only thing in this
 // game laid out dead straight across ground that is not. It is a 'leaves' item, so you can push
 // through it and it throws foliage when you do.
 //
 // Parts: four courses of worked earth under the row, the cultivator's wheel marks down the grassed
 // alley either side, four line posts each a different height, the strainer post at the end of the
 // row with the diagonal brace that stops the wires pulling it over, three wire strands running
 // post to post and following the fall, a gnarled stock at each post with its cordon arm trained
 // along the fruiting wire, five courses of foliage curtain in two greens, the CLIPPED CREST along
 // the top of it - the part that says somebody was here with shears - four bunches of fruit hanging
 // under the curtain in the fruiting zone, two leaves gone over to autumn, a sucker nobody rubbed
 // off at the foot of one stock, and the bare headland the tractor turns on at the end.
 if(t==='vineRow'){
  const n=H(o,0x101),fa=faller(o),LN=l||5.9,WD=w||2.2,half=LN/2
  const WORK='#7d6442',SOIL='#52402a',POST='#83643c',WIRE='#9ba3aa',STOCK='#6a5744'
  const LEAF='#3d6d31',LEAFL='#74a63f',FRUIT='#5d3a74',AUTUMN='#caa134'
  const CO=4
  for(let k=0;k<CO;k++){                                  // the worked strip, course by course
   const q=H(o,0x111+k),u0=k/CO,u1=(k+1)/CO
   const [z,hh]=bed(fa,u0,u1,.1)
   B(wob(q,3,.03)*WD,-half+(u0+u1)/2*LN,z,WD*(.6+((q>>>9)%3)*.03),LN/CO,hh,WORK)
  }
  // THE WHEEL MARKS RUN ALONG THE EDGE OF THE WORKED STRIP, NOT OUT IN THE GRASS. Set at w*.42
  // against a strip only w*.54 wide and nudged by its own hash, the mark on the far side cleared the
  // strip altogether at some positions and the row came back as TWO OBJECTS (tools/connected.mjs) -
  // a box count and a photograph both agree with a model in pieces.
  for(const sd of [-1,1])for(let k=0;k<2;k++){
   const u0=k/2,u1=(k+1)/2,[z,hh]=bed(fa,u0,u1,.05,.05)
   B(sd*WD*.36,-half+(u0+u1)/2*LN,z,.3,LN/2-.4,hh,SOIL)
  }
  // THE POSTS RECORD WHERE THEY ARE. Everything above the ground in this model hangs off the posts,
  // and every post is nudged off true and stands on its own patch of hill, so nothing is hung off a
  // fraction of w (RENOVATION.md: a part pinned to the claimed box rather than to what it sits on).
  const PH=1.68,px=[]
  for(let k=0;k<4;k++){
   const q=H(o,0x121+k),u=.12+k*.254,y=-half+u*LN,g=fa(u),ph=PH+((q>>>5)%4)*.025
   const x=wob(q,3,.03)*WD
   B(x,y,g-.1,.13,.13,ph+.1,POST)
   px.push({x,y,g,ph})
  }
  {const g=fa(0),x=wob(n,7,.03)*WD                        // the strainer post at the end of the row
   B(x,-half+.1,g-.14,.18,.18,1.84,POST)
   B(x,-half+.4,g+.92,.13,.62,.14,POST)                   //   and the brace that stops it pulling over
   B(x,-half+.74,g+.5,.13,.5,.15,POST)
   B(0,-half+.22,g-.06,WD*.84,.42,.14,SOIL)}              // the headland the tractor turns on
  // TWO WIRE HEIGHTS, AND BOTH OF THEM CAN BE SEEN. Three strands is what a trellis really carries
  // and the middle one is INSIDE the foliage curtain - a box drawn, paid for and invisible, which is
  // RENOVATION.md's standing fault and tools/buried.mjs's whole subject. So: the fruiting wire runs
  // under the canopy where the fruit hangs off it, and the pair of catch wires runs over the top of
  // the clipped crest, which is exactly what you see of a vineyard from a road.
  for(let k=0;k<3;k++){
   const a=px[k],b2=px[k+1],mid=(a.y+b2.y)/2,span=b2.y-a.y
   const za=a.g+.7,zb=b2.g+.7
   B((a.x+b2.x)/2,mid,Math.min(za,zb),.05,span,.05+Math.abs(za-zb),WIRE)
   for(const sd of [-1,1]){
    const ta=a.g+a.ph-.06,tb=b2.g+b2.ph-.06
    B((a.x+b2.x)/2+sd*.1,mid,Math.min(ta,tb),.05,span,.05+Math.abs(ta-tb),WIRE)
   }
  }
  for(let k=0;k<4;k++){                                   // the stock at each post, and its cordon arm
   const a=px[k],q=H(o,0x131+k)
   B(a.x,a.y+.34,a.g-.04,.18,.18,.6+((q>>>5)%3)*.04,STOCK)
   B(a.x,a.y+.1,a.g+.52,.11,1.04,.11,STOCK)
  }
  // THE CURTAIN RECORDS ITS OWN COURSES, for the same reason the posts do: each is a different width
  // and nudged by its own hash, and the fruit and the autumn leaves hang off the course they belong
  // to rather than off w. Written off w, four of the six hung inside the course next door.
  // AND IT STOPS SHORT OF THE END ASSEMBLY. Run the whole length of the item, the curtain swallowed
  // the strainer brace whole - the first vine in a row stands clear of the end post, which is why
  // there is room for a brace there at all.
  const cu=[],CU=5
  for(let k=0;k<CU;k++){
   const q=H(o,0x141+k),u0=.1+k*.18,u1=u0+.18
   const cx=wob(q,3,.05)*WD,yc=-half+(u0+u1)/2*LN
   const base=(fa(u0)+fa(u1))/2+.8,bw=WD*(.44+((q>>>11)%3)*.025),hh=.56+((q>>>7)%3)*.02
   B(cx,yc,base,bw,LN/CU-.05,hh,k%2?LEAF:LEAFL)
   cu.push({cx,yc,base,bw,hh})
  }
  for(let k=0;k<3;k++){                                   // the clipped crest along the top of it
   const c=cu[k*2]
   B(c.cx,c.yc,c.base+c.hh,c.bw*.82,LN/CU-.12,.1,LEAFL)
  }
  // The fruit hangs in the fruiting zone BELOW the curtain, straddling the course's own side face -
  // drawn in the middle of the curtain it is four bunches of grapes nobody will ever see.
  for(let k=0;k<4;k++){
   const c=cu[k%CU],q=H(o,0x151+k),sd=(k&1)?1:-1
   B(c.cx+sd*c.bw*.5,c.yc+wob(q,3,.26)*(LN/CU),c.base-.3,.22,.26,.3,FRUIT)
  }
  for(const sd of [-1,1]){                                // two leaves gone over, on a course with
   const c=cu[sd>0?1:3]                                   //   nothing standing above it
   B(c.cx+sd*c.bw*.4,c.yc,c.base+c.hh,.2,.26,.1,AUTUMN)
  }
  B(px[1].x+.7,px[1].y+.2,px[1].g,.2,.22,.4,LEAFL)        // a sucker nobody rubbed off the foot
  return true
 }

 // ------------------------------------------------------------------------------------------
 // LAID HEDGE. 5.8 m of hedgerow that has been laid - the stems cut most of the way through and
 // bent over at an angle between upright stakes, with hazel binders twisted along the top. That is a
 // real silhouette and nothing else in this game has it: a hedge in this world is either a green
 // block or a wreck with a car in it, and a laid hedge reads as a WOVEN DIAGONAL at any speed.
 // 'leaves', like every hedge here.
 //
 // Parts: the bank of soil it grows out of, cut in courses that follow the field; the cut stools at
 // the foot of it with the sawn faces showing; five pleachers, each bent over as three stepped
 // boxes climbing along the row; five upright stakes driven between them; two binders woven along
 // the tops of the stakes; the brush of new growth in two greens; the gap somebody has patched with
 // a hurdle; a bramble that has got in through the gap; haws on the top where it has been left to
 // flower; and the dead wood raked out at the foot.
 if(t==='laidHedge'){
  const n=H(o,0x201),fa=faller(o),LN=l||5.8,WD=w||1.4,half=LN/2
  const BANK='#6a5438',STOOL='#b59a63',STAKE='#8a6c3e',BIND='#c3a469'
  const DARK='#2f5e31',LIGHT='#5d9440',BRAMBLE='#6f4a6b',HAW='#c8402f',DEAD='#8d8378'
  for(let k=0;k<4;k++){                                   // the bank, course by course
   const q=H(o,0x211+k),u0=k/4,u1=(k+1)/4,[z,hh]=bed(fa,u0,u1,.17)
   B(wob(q,3,.05)*WD,-half+(u0+u1)/2*LN,z,WD*(.82+((q>>>9)%3)*.04),LN/4,hh,BANK)
  }
  const st=[]
  for(let k=0;k<5;k++){                                   // the stakes, each on its own bit of hill
   const q=H(o,0x221+k),u=.1+k*.2,y=-half+u*LN,g=fa(u)+.1
   const sh=1.3+((q>>>5)%4)*.05,x=wob(q,3,.1)*WD
   B(x,y,g-.12,.11,.11,sh+.12,STAKE)
   B(x,y,g+sh,.13,.13,.07,STAKE)                          //   with the axe-cut top on each
   st.push({x,y,g,sh})
  }
  // THE PLEACHERS SHOW ON THE FACE OF THE HEDGE, which is where you see them in a real one and the
  // only place they can be seen in this one: run up the middle they climbed straight into the brush
  // and the top step of each was sealed inside it (tools/buried.mjs). They straddle alternate faces
  // now, so a laid hedge reads as what it is - cut stems lying along the line at an angle, showing
  // through the growth - rather than as a green block with a stake in it.
  for(let k=0;k<5;k++){
   const q=H(o,0x231+k),a=st[k],sd=(k&1)?1:-1
   B(a.x,a.y-.1,a.g,.14,.3,.26,STOOL)                     //   the cut stool at the foot
   for(let p=0;p<3;p++)
    B(a.x+sd*WD*.28,a.y+.34+p*.42,a.g+.2+p*.26,.12,.5,.14+((q>>>(9+p))&1)*.03,STOOL)
  }
  // THE BINDERS RUN OVER THE TOP OF THE BRUSH, NOT THROUGH IT. Drawn at the stake tops with the
  // brush standing as high as a hedge usually does, the lower binder ran the whole length of the row
  // inside the new growth: one of the longest invisible boxes in the file. A laid hedge is LOW - it
  // is cut to about a metre so stock cannot push through it - and the binders show on top of it,
  // which is the thing that makes one recognisable at all.
  const br=[]
  for(let k=0;k<5;k++){                                   // the brush of new growth, course by course
   const q=H(o,0x251+k),u0=k/5,u1=(k+1)/5
   const cx=wob(q,3,.08)*WD,yc=-half+(u0+u1)/2*LN
   const base=(fa(u0)+fa(u1))/2+.26,bw=WD*(.56+((q>>>11)%3)*.04)
   const hh=(k===2?.44:.66)+((q>>>7)%3)*.03                // the laid gap, where it was patched
   B(cx,yc,base,bw,LN/5-.06,hh,k%2?DARK:LIGHT)
   br.push({cx,yc,base,bw,hh})
  }
  // AND THEY REST ON THE BRUSH, NOT ON THE STAKE TOPS. Hung off the stakes they floated a quarter of
  // a metre over the hedge at every position the stakes rolled tall - two planks in the air, which is
  // a post and rail fence and not a hedge at all. A binder is woven down ON the growth; it is read
  // off the brush's own top, which is also what makes it follow the fall of the field.
  // IN TWO LENGTHS EACH, because one binder spanning the whole row has to be as tall as the row's
  // whole fall to stay in contact with the brush at both ends - and on a hill that put its top over
  // the stake caps and sealed one of them inside it. Half the length is half the fall.
  {for(let k=0;k<2;k++)for(let e=0;e<2;e++){
    const q=H(o,0x241+k*2+e)
    const za=br[e*2].base+br[e*2].hh,zb=br[e*2+2].base+br[e*2+2].hh
    B(wob(q,3,.08)*WD,(e-.5)*LN*.45,Math.min(za,zb)+.02+k*.13,.09,LN*.46,.11+Math.abs(za-zb),BIND)
   }}
  {const c=br[2]                                          // the hurdle in the gap, and what got in
   B(c.cx,c.yc,c.base+c.hh,c.bw*.9,LN/5-.1,.1,STAKE)
   B(c.cx,c.yc-.2,c.base+c.hh+.1,.12,.12,.34,STAKE)
   B(c.cx+c.bw*.5,c.yc+.1,c.base+c.hh*.4,.26,.5,.5,BRAMBLE)}
  for(let k=0;k<3;k++){                                   // haws on the courses nothing stands over
   const c=br[k===0?0:k===1?3:4],q=H(o,0x261+k)
   B(c.cx+wob(q,3,.3)*c.bw,c.yc+wob(q,9,.3)*(LN/5),c.base+c.hh,.2,.22,.1,HAW)
  }
  // RAKED OUT TO THE FOOT OF THE BANK, which is as far as it goes. At w*.62 it lay in the grass
  // beyond the bank's own edge and was a separate object at every position the bank's hash narrowed
  // it (tools/connected.mjs).
  for(let k=0;k<2;k++)
   B((k?.46:-.45)*WD,wob(H(o,0x271+k),3,.3)*LN,fa(k?.3:.7),.16,.8,.14,DEAD)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // TOPIARY YEW. 2.7 m of clipped yew on a stone standing - a stepped cone, perfectly concentric,
 // which is the whole point of it: this is the only plant in the game whose shape was decided by a
 // person. It stands over the 1.7 m player by a metre, so it is a thing you look UP at.
 //
 // Parts: four kerb stones round the standing with a corner block at each end, the gravel collar
 // inside them, the bare clipped leg you can see between the gravel and the lowest tier - a clipped
 // yew stands ON a leg and sealing that gap is what makes one read as a bush - seven tiers stepping
 // in as they rise, each one nudged a centimetre off true by its own hash, a two-step ball finial on
 // the crown, three patches of this year's lighter growth straddling the tiers' own faces, two
 // berries, the clippings somebody left on the gravel, and the cane a branch is still tied in to.
 if(t==='topiaryYew'){
  const n=H(o,0x301),WD=w||1.7,HT=h||2.7
  const KERB='#b4ab96',GRAVEL='#cfc7b2',LEG='#6b5942'
  const DARK='#24482b',MID='#2f5e33',NEW='#6aa348',BERRY='#cf3a4a',CANE='#c0a06a'
  // THE KERB IS LAID IN STONES, two to a side, each a different height off its own bit of the hash -
  // four long slabs read as a moulded tray and a garden standing is a thing somebody laid.
  for(const sd of [-1,1])for(const e of [-1,1]){
   B(sd*WD*.44,e*WD*.22,-.02,.16,WD*.44,.17+((n>>>(3+sd+e*2))&1)*.025,KERB)
   B(e*WD*.22,sd*WD*.44,-.02,WD*.44,.16,.17+((n>>>(9+sd+e*2))&1)*.025,KERB)
  }
  for(const a of [-1,1])for(const b2 of [-1,1])           // a corner block at each corner of it
   B(a*WD*.44,b2*WD*.44,-.02,.2,.2,.21,KERB)
  B(0,0,.02,WD*.78,WD*.78,.1,GRAVEL)                      // the gravel collar
  B(wob(n,7,.04)*WD,wob(n,11,.04)*WD,.08,.3,.3,.36,LEG)   // the bare clipped leg, showing
  // THE TIERS ARE CONCENTRIC AND THE HASH ONLY MOVES THEM A CENTIMETRE. Nudged any further the cone
  // stops being a cone, and the cone is the model: a clipped yew that wanders is a shrub.
  const tier=[]
  let z=.34
  for(let k=0;k<7;k++){
   const q=H(o,0x311+k),f=1-k*.115,th=.3+((q>>>7)%3)*.012
   const cx=wob(q,3,.018)*WD,cy=wob(q,9,.018)*WD,bw=WD*.86*f
   B(cx,cy,z,bw,bw,th,k%2?MID:DARK)
   tier.push({cx,cy,z,bw,th})
   z+=th-.035                                             // the tiers overlap, so it reads as one mass
  }
  const top=tier[6]
  B(top.cx,top.cy,top.z+top.th,.34,.34,.16,MID)           // the ball finial, stepped twice
  B(top.cx,top.cy,top.z+top.th+.16,.22,.22,HT-(top.z+top.th+.16),NEW)
  for(let k=0;k<3;k++){                                   // this year's lighter growth, on a face
   const T=tier[k*2+1],q=H(o,0x321+k),sd=(k&1)?1:-1
   B(T.cx+sd*T.bw*.5,T.cy+wob(q,3,.3)*T.bw,T.z+T.th*.2,.2,.26,.22,NEW)
  }
  for(let k=0;k<2;k++){                                   // the berries, out on a face as well
   const T=tier[k?2:4],q=H(o,0x331+k)
   B(T.cx+wob(q,3,.3)*T.bw,T.cy+(k?1:-1)*T.bw*.5,T.z+T.th*.5,.14,.14,.12,BERRY)
  }
  for(let k=0;k<2;k++){                                   // the brown faces last year's cut left,
   const T=tier[k?1:3],q=H(o,0x341+k),sd=k?1:-1            //   straddling the tier's own side face
   B(T.cx+wob(q,3,.2)*T.bw,T.cy+sd*T.bw*.5,T.z+T.th*.3,.22,.1,.18,LEG)
  }
  B(wob(n,13,.3)*WD,wob(n,17,.3)*WD,.12,.3,.24,.05,NEW)   // the clippings left on the gravel
  // THE CANE STANDS ON THE KERB, NOT IN THE BUSH. At WD*.3 from the middle it was inside the lowest
  // four tiers for its whole length: a metre of cane nobody can see. A tie-in cane leans against the
  // outside of a clipped tree, which is also where you would actually put one.
  B(wob(n,19,.1)*WD,WD*.44,.14,.05,.05,1.14,CANE)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // FORMAL BED. 4.2 x 3.8 m of bedding laid out in four quarters, one solid colour to a quarter,
 // divided by a gravel cross. This is the "arranged by colour" model, and it is the one in this file
 // that had to be fought hardest for RELIEF: the player's camera looks DOWN, so what reaches the
 // screen of a low model is its PLAN, and a bed read as coloured rectangles on the grass is a
 // doormat (RENOVATION.md - the salt marsh and the mussel bed both went in that way). So the box
 // edging stands 42 cm, the planting 30, the paths are at ground level and the two dot plants reach
 // 60: half a metre of shadow between the parts, from a car.
 //
 // Parts: a brick kerb round all four sides in courses that follow the ground, the clipped box
 // edging inside it, the gravel cross between the quarters, four quarters of bedding each cut into
 // two courses so the bed follows the fall, a lighter crest along the sunny side of each quarter,
 // two clipped dot plants standing over the middle of two of them, the corner of one quarter where
 // the planting failed and the soil shows, and the grower's label stake at the near corner.
 if(t==='formalBed'){
  const n=H(o,0x401),fa=faller(o),WD=w||4.2,LN=l||3.8,half=LN/2
  const BRICK='#9c5b40',GRAVEL='#c8bfa6',BOX='#3b6b33',SOIL='#4e3a27'
  const COL=['#d8484f','#efc234','#e0729f','#f0ece2','#8a4fa8','#f0801f','#7fb0e4']
  const c0=COL[(s|0)%COL.length],c1=COL[((s|0)+2)%COL.length]
  const c2=COL[((s|0)+4)%COL.length],c3=COL[((s|0)+5)%COL.length]
  const quarter=[c0,c1,c2,c3]
  for(let k=0;k<3;k++){                                   // the brick kerb, along both long sides
   const u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.2)
   for(const sd of [-1,1])B(sd*(WD/2-.1),-half+(u0+u1)/2*LN,z,.2,LN/3,hh,BRICK)
  }
  for(const sd of [-1,1]){                                //   and across both ends
   const [z,hh]=bed(fa,sd<0?.02:.98,sd<0?.02:.98,.2)
   B(0,sd*(half-.1),z,WD-.1,.2,hh,BRICK)
  }
  // THE CROSS GOES IN THE GAP BETWEEN THE QUARTERS AND THE GAP HAS TO BE WIDE ENOUGH FOR IT. Laid
  // half a metre wide between quarters a quarter of a metre apart, the whole middle of both arms was
  // drawn under the bedding (tools/buried.mjs). The quarters are set out first, the gap between them
  // is measured, and the arm is narrower than the gap even after both quarters have been nudged off
  // true by their own hashes.
  B(0,0,fa(.5)+.02,WD-.44,.34,.07,GRAVEL)                 // the gravel cross between the quarters
  for(let k=0;k<3;k++){
   const u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.06,.04)
   B(0,-half+(u0+u1)/2*LN,z,.36,LN/3,hh,GRAVEL)
  }
  for(const sd of [-1,1])for(let k=0;k<3;k++){            // the clipped box edging inside the kerb
   const u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.42)
   B(sd*(WD/2-.4),-half+(u0+u1)/2*LN,z,.26,LN/3-.04,hh,BOX)
  }
  const qr=[]
  for(let k=0;k<4;k++){                                   // four quarters, one solid colour each
   const sx=(k&1)?1:-1,sy=(k&2)?1:-1
   for(let p=0;p<2;p++){
    const q=H(o,0x411+k*2+p),u0=(sy<0?0:.54)+p*.23,u1=u0+.23
    const [z,hh]=bed(fa,u0,u1,.3)
    const cx=sx*(WD*.27+wob(q,3,.02)*WD),yc=-half+(u0+u1)/2*LN
    const bw=WD*(.3+((q>>>9)%3)*.012)
    B(cx,yc,z,bw,LN*.2,hh,quarter[k])
    if(p===0)qr.push({cx,yc,top:z+hh,bw,sx,k})
   }
  }
  for(const Q of qr)                                      // a lighter crest along the sunny side
   B(Q.cx,Q.yc+LN*.07,Q.top,Q.bw*.74,LN*.06,.08,'#f7f0d8')
  for(let k=0;k<2;k++){                                   // the clipped dot plants over two of them
   const Q=qr[k*2+1],q=H(o,0x421+k)
   B(Q.cx,Q.yc-LN*.05,Q.top,.3,.3,.18+((q>>>5)%3)*.02,BOX)
   B(Q.cx,Q.yc-LN*.05,Q.top+.18+((q>>>5)%3)*.02,.46,.46,.16,BOX)
  }
  {const Q=qr[(n>>>13)%4]                                 // the corner where the planting failed
   B(Q.cx+Q.sx*Q.bw*.44,Q.yc-LN*.06,Q.top-.24,.44,LN*.09,.22,SOIL)}
  B(-WD*.42,-half+.3,fa(.08)+.04,.06,.06,.5,'#f7f0d8')    // the grower's label stake
  B(-WD*.42,-half+.3,fa(.08)+.5,.26,.04,.16,'#f7f0d8')
  return true
 }

 // ------------------------------------------------------------------------------------------
 // ALLOTMENT PLOT. 4.6 x 4.2 m of somebody's vegetable plot. You drive through it - a rented plot
 // is forty boxes of thin cane and netting and nothing in it would stop a car.
 //
 // Parts: the dug beds in courses with the trodden path of scaffold boards between them, an A-frame
 // of eight bean canes crossing at the top with a ridge cane laid along it, runner beans climbing
 // the frame with their red flowers, a brassica cage of four corner canes carrying a net laid as
 // STRIPS rather than as a sheet - the cabbages under a solid net roof were four boxes nobody could
 // ever see - four cabbages showing between the strips, a water butt with its lid and tap, a rhubarb
 // forcer, the compost bay made of pallets, a row of onions put out to dry, and the fork left stuck
 // in the ground.
 if(t==='allotmentPlot'){
  const n=H(o,0x501),fa=faller(o),WD=w||4.6,LN=l||4.2,half=LN/2
  const DUG='#5a4229',BOARD='#9a9184',CANE='#cdb176',BEAN='#3f7a35'
  const FLOWER='#d8362c',NET='#e2e6dd',CROP='#6f9a74',BUTT='#39414a',TERRA='#b4603a'
  for(let k=0;k<4;k++){                                   // the dug beds
   const q=H(o,0x511+k),u0=k/4,u1=(k+1)/4,[z,hh]=bed(fa,u0,u1,.13)
   B(wob(q,3,.04)*WD-WD*.02,-half+(u0+u1)/2*LN,z,WD*(.86+((q>>>9)%3)*.03),LN/4-.22,hh,DUG)
  }
  // THE BOARDS STAND PROUD OF THE BEDS THEY RUN BETWEEN. Laid 11 cm above the ground beside beds dug
  // up 13 cm, the whole path was drawn inside the soil - and a path is the one part of an allotment
  // you can see from above, which is the only angle the player's camera has on a model this low.
  for(let k=0;k<3;k++){
   const u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.19,.05)
   B(WD*.12,-half+(u0+u1)/2*LN,z,.42,LN/3-.1,hh,BOARD)
  }
  // THE BEAN FRAME IS EIGHT CANES CROSSING AT THE TOP, which is how one is actually built and also
  // eight boxes you can count at thirty metres. Each pair leans in as three stepped boxes.
  const bx=-WD*.3,bg=fa(.5)
  for(const sd of [-1,1])for(let k=0;k<4;k++){
   const q=H(o,0x521+k),y=(k-1.5)*.52
   for(let p=0;p<3;p++)
    B(bx+sd*(.46-p*.15),y+wob(q,3+p,.04)*LN,bg+p*.56,.07,.07,.62,CANE)
  }
  B(bx,0,bg+1.66,.08,2.5,.08,CANE)                        // the ridge cane laid along the top
  // THE BEANS STRADDLE THE CANES, THEY DO NOT SWALLOW THEM. Drawn on the same line as the middle
  // step of each pair, a 20 cm bean exactly enclosed the 7 cm cane inside it: four canes drawn and
  // four canes invisible (tools/buried.mjs). Set outboard they cover half of one and the inside face
  // of every cane still shows, which is also what a bean looks like on a frame.
  for(let k=0;k<4;k++){
   const q=H(o,0x531+k),sd=(k&1)?1:-1,y=(k-1.5)*.52
   B(bx+sd*.44,y,bg+.3,.22,.4,.9,BEAN)
   B(bx+sd*.56,y+wob(q,3,.035)*LN,bg+.6+((q>>>7)%3)*.2,.14,.16,.14,FLOWER)
  }
  // THE NET IS STRIPS, NOT A SHEET. Laid as one panel the four cabbages under it were drawn, paid
  // for and invisible from every angle (tools/buried.mjs). Five strips on 24 cm centres over a
  // 1.1 m cage leave the crop showing between them, which is also what a net looks like.
  const cx2=WD*.3,cg=fa(.3),cy=-LN*.14
  for(const a of [-1,1])for(const b2 of [-1,1])
   B(cx2+a*.55,cy+b2*.55,cg,.07,.07,.86,CANE)
  B(cx2,cy,cg+.84,1.24,.1,.06,NET)                        //   the string along the ridge of the net
  for(let k=0;k<5;k++)                                    //   and the strips laid over it
   B(cx2+(k-2)*.22,cy,cg+.86,.12,1.2,.05,NET)
  for(let k=0;k<4;k++){                                   // the cabbages, showing between the strips
   const q=H(o,0x541+k)
   B(cx2+(k-1.5)*.36,cy+wob(q,3,.08)*LN,cg+.02,.3,.3,.28+((q>>>7)%3)*.03,CROP)
  }
  {const g=fa(.88)                                        // the water butt at the head of the plot
   B(WD*.34,half-.5,g,.62,.62,.9,BUTT)
   B(WD*.34,half-.5,g+.9,.68,.68,.08,BUTT)
   B(WD*.34,half-.84,g+.14,.1,.12,.1,BUTT)}               //   with the tap at the bottom of it
  B(-WD*.38,half-.6,fa(.86),.44,.44,.62,TERRA)            // the rhubarb forcer
  B(-WD*.38,half-.6,fa(.86)+.62,.26,.26,.12,TERRA)        //   and its lid
  for(const sd of [-1,1])                                 // the compost bay, made of pallets
   B(-WD*.34+sd*.5,-half+.6,fa(.12),.1,.94,.7,BOARD)
  B(-WD*.34,-half+.14,fa(.1),1.1,.1,.7,BOARD)
  B(-WD*.34,-half+.6,fa(.12),.9,.86,.5,DUG)               //   with the heap in it, standing proud
  for(let k=0;k<3;k++)                                    // the onions put out to dry on a board
   B(WD*.12,-half+1.1+k*.3,fa(.26)+.19,.22,.24,.14,TERRA)
  B(-WD*.08,half-1.2,fa(.78),.07,.07,1.02,BOARD)          // the fork left stuck in the ground
  B(-WD*.08,half-1.2,fa(.78)+1.02,.16,.06,.14,BOARD)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // GLASS HOUSE. A 3.0 x 4.6 m greenhouse on a brick dwarf wall, 2.8 m to the ridge. It blocks, and
 // it is a 'glass' item, so it comes apart in glass when you hit it.
 //
 // THIS IS THE SHAPE THAT HIDES THINGS INSIDE ITSELF, and it is why tools/buried.mjs exists. The
 // first draft glazed it all over and put staging, pots and tomatoes inside: eighteen boxes, every
 // count green, not one of them visible from any angle. A greenhouse in a cubey game does not need
 // panes to read as a greenhouse - it needs the FRAME, which is a white grid of thin boxes and
 // exactly the kind of detail RENOVATION.md asks for. So the glazing is drawn only where you could
 // not see through it anyway: the two gable ends and the lower course on the long sides, behind the
 // staging. Everything from the staging up is open frame and you look straight in at the tomatoes.
 //
 // Parts: three courses of brick dwarf wall following the ground, the timber sill plate on top of
 // it, four corner posts, the glazing bars up both long sides, the eaves plate, the ridge, six roof
 // rafters, the roof vent propped open on its stay, the door slid back in its runner, the staging
 // with four pots on it, three tomato plants with fruit standing above the staging where you can
 // see them, the water butt under the downpipe, and the pane somebody replaced with a board.
 if(t==='glassHouse'){
  const n=H(o,0x601),fa=faller(o),WD=w||3,LN=l||4.6,HT=h||2.8,half=LN/2
  const BRICK='#9a5c42',FRAME='#eef1ee',GLASS='#bcd6dd',TIMBER='#9a7c4e'
  const POT='#b4603a',VINE='#3f7a35',TOM='#d8362c',BUTT='#39414a'
  const EAVE=1.72,hw=WD/2,hl=LN/2
  for(let k=0;k<3;k++){                                   // the brick dwarf wall, course by course
   const q=H(o,0x611+k),u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.52)
   for(const sd of [-1,1])B(sd*(hw-.1),-half+(u0+u1)/2*LN,z,.2,LN/3,hh+((q>>>9)&1)*.02,BRICK)
  }
  for(const sd of [-1,1]){
   const [z,hh]=bed(fa,sd<0?.02:.98,sd<0?.02:.98,.52)
   B(0,sd*(hl-.1),z,WD-.2,.2,hh,BRICK)
  }
  for(const sd of [-1,1]){                                // the timber sill plate the frame sits on
   B(sd*(hw-.09),0,.52,.18,LN-.1,.08,TIMBER)
   B(0,sd*(hl-.09),.52,WD-.36,.18,.08,TIMBER)
  }
  for(const a of [-1,1])for(const b2 of [-1,1])           // the four corner posts
   B(a*(hw-.06),b2*(hl-.06),.58,.12,.12,EAVE-.58,FRAME)
  for(const sd of [-1,1])for(let k=0;k<5;k++)             // the glazing bars up the long sides
   B(sd*(hw-.06),(k-2)*(LN/5.6),.6,.1,.08,EAVE-.6,FRAME)
  for(const sd of [-1,1]){                                // the eaves plate
   B(sd*(hw-.06),0,EAVE,.14,LN-.1,.1,FRAME)
   B(0,sd*(hl-.06),EAVE,WD-.24,.14,.1,FRAME)
  }
  // The panes, and only where the staging is in the way of seeing through them: the lower course of
  // the long sides, and the two gable ends above the eaves.
  for(const sd of [-1,1])B(sd*(hw-.05),0,.62,.06,LN-.5,.6,GLASS)
  for(const sd of [-1,1])for(let k=0;k<3;k++)
   B((k-1)*(WD*.28),sd*(hl-.05),EAVE+.1,WD*.24,.06,(HT-EAVE-.18)*(k===1?1:.56),GLASS)
  B(0,0,HT-.12,.14,LN-.1,.12,FRAME)                       // the ridge
  // THE ROOF IS A STAIRCASE OF PURLINS, which is what a pitched roof is in a game with no slanted
  // boxes (RENOVATION.md rule 1: more boxes, never a smoother curve). It was drawn as twelve
  // separate glazing bars first, on the reasoning that an open roof lets you see the tomatoes from
  // above - and tools/connected.mjs reported the greenhouse as FIFTEEN SEPARATE OBJECTS, because a
  // bar 10 cm wide 26 cm from the next one is bolted to nothing at all. A greenhouse has a roof. You
  // see in through the SIDES, which is where the player's camera is and which is why everything
  // above the staging on the long walls is open frame.
  const RUN=5
  for(let k=0;k<RUN;k++)for(const sd of [-1,1])
   B(sd*(hw-.16-k*.26),0,EAVE+.08+k*.17,.26,LN-.14,.14,FRAME)
  {const vy=((n>>>5)&1)?-LN*.26:LN*.26                    // the roof vent, propped open on its stay
   B(WD*.14,vy,HT-.3,WD*.3,LN*.2,.08,GLASS)
   B(WD*.26,vy,HT-.2,WD*.22,LN*.16,.08,GLASS)
   B(WD*.04,vy,HT-.44,.06,.06,.16,FRAME)}
  {const dy=-(hl-.06)                                     // the door, slid back in its runner
   B(WD*.3,dy-.1,.6,WD*.36,.1,EAVE-.6,GLASS)
   B(WD*.3,dy-.16,.6,WD*.4,.06,.1,FRAME)
   B(WD*.3,dy-.16,EAVE-.12,WD*.4,.06,.1,FRAME)}
  for(const sd of [-1,1]){                                // the staging down each side
   B(sd*(hw-.34),0,.68,.5,LN-.6,.08,TIMBER)
   B(sd*(hw-.34),0,.52,.4,LN-1.2,.16,TIMBER)
  }
  for(let k=0;k<4;k++){                                   // the pots on it
   const q=H(o,0x631+k),sd=(k&1)?1:-1
   B(sd*(hw-.34),(k-1.5)*(LN/4.4)+wob(q,3,.04)*LN,.76,.3,.3,.24+((q>>>7)%3)*.02,POT)
  }
  for(let k=0;k<3;k++){                                   // the tomatoes, standing up where you see them
   const q=H(o,0x641+k),sd=k===1?1:-1,y=(k-1)*(LN/3.4)
   B(sd*(hw-.34),y,1.0,.26,.3,.62+((q>>>7)%3)*.04,VINE)
   B(sd*(hw-.34)-sd*.16,y+wob(q,11,.06)*LN,1.2,.18,.2,.18,TOM)
   B(sd*(hw-.34),y,1.62+((q>>>7)%3)*.04,.2,.22,.14,VINE)
  }
  {const g=fa(.96)                                        // the butt under the downpipe
   B(-(hw+.34),hl-.5,g,.56,.56,.84,BUTT)
   B(-(hw+.34),hl-.5,g+.84,.6,.6,.07,BUTT)
   B(-(hw-.02),hl-.5,.62,.09,.09,EAVE-.62,BUTT)}
  B(hw-.05,LN*.24,1.16,.07,LN*.22,.5,TIMBER)              // the pane replaced with a board
  return true
 }

 // ------------------------------------------------------------------------------------------
 // POLY TUNNEL. 3.6 x 6.6 m and 2.5 m to the crown. The hoops are stepped boxes, five to an arch,
 // which is a cubey arch and not a smooth one - RENOVATION.md rule 1 in one part.
 //
 // THE SIDE VENT IS ROLLED UP, which is the honest way to see a crop under cover and also what every
 // grower does with a tunnel in summer. The skin covers the crown and the shoulders and stops at
 // the eaves; below that there is open air, the rolled bundle of plastic lying along the eaves rail,
 // and three rows of lettuce you can see straight in at. The skin also stops short of the open end,
 // so the end rows stand in daylight.
 //
 // Parts: the timber baseboard on both sides, the trench of soil the skirt is buried in, four hoops
 // of five boxes each, the ridge purlin and two side rails, four panels of skin over the crown with
 // the weathered one among them, the vent rolled up on each eaves rail, the sandbags holding the
 // skirt down, the end frame with the door standing open, three rows of lettuce in two greens, and
 // the hose coiled at the door.
 if(t==='polyTunnel'){
  const n=H(o,0x701),fa=faller(o),WD=w||3.6,LN=l||6.6,HT=h||2.5,half=LN/2
  const HOOP='#9aa3a8',SKIN='#eef2ee',DULL='#c7cbc0',TIMBER='#8c7149'
  const SOIL='#53402a',CROP='#79ad4c',CROPD='#4a7a3a',SAND='#bba878',HOSE='#2f4a3a'
  const hw=WD/2,EAVE=1.3
  for(const sd of [-1,1])for(let k=0;k<3;k++){            // the baseboard, and the trench either side
   const u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.3)
   B(sd*(hw-.08),-half+(u0+u1)/2*LN,z,.16,LN/3,hh,TIMBER)
   const [z2,hh2]=bed(fa,u0,u1,.08,.06)
   B(sd*(hw+.16),-half+(u0+u1)/2*LN,z2,.34,LN/3-.1,hh2,SOIL)
  }
  // FOUR HOOPS, FIVE BOXES EACH, stepping in and up. The step is the arch: a smooth tube is not what
  // this game draws.
  // THE STEPS OF THE ARCH HAVE TO TOUCH EACH OTHER. Written with the fourth step 28 cm inboard of
  // the third and both of them 12 cm wide, every hoop in the tunnel came apart in the middle -
  // twenty-five separate objects (tools/connected.mjs), with the box count, the colour count and the
  // silhouette all exactly right. The steps move 10 to 24 cm now against a width of 18, so no two
  // consecutive ones can be more than the connectivity pad apart whatever the hill does.
  const step=[[.00,.00,.56],[.10,.52,.50],[.26,.96,.44],[.46,1.34,.40],[.70,1.66,.30]]
  for(let k=0;k<4;k++){
   const q=H(o,0x711+k),y=(k-1.5)*(LN/4.3)+wob(q,3,.01)*LN,g=fa(.12+k*.254)
   for(const sd of [-1,1])for(let p=0;p<5;p++)
    B(sd*(hw-.08-step[p][0]),y,g+step[p][1],.18,.13,step[p][2],HOOP)
   B(0,y,g+1.9,WD*.5,.13,HT-1.9-.08,HOOP)                //   and the crown piece joining them
  }
  // THE BED THE CROP IS GROWN IN. Without it the lettuce stood on bare ground in the middle of a
  // tunnel with nothing within half a metre of it - twelve more separate objects - and a polytunnel
  // is put up over worked soil in the first place.
  for(let k=0;k<3;k++){
   const q=H(o,0x751+k),u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.12)
   B(wob(q,3,.02)*WD,-half+(u0+u1)/2*LN,z,WD-.5,LN/3,hh,SOIL)
  }
  B(0,0,HT-.14,.16,LN-.2,.12,HOOP)                        // the ridge purlin
  for(const sd of [-1,1])B(sd*(hw-.2),0,EAVE,.14,LN-.2,.12,HOOP)   // the eaves rails
  for(let k=0;k<4;k++){                                   // the skin over the crown, panel by panel
   const q=H(o,0x721+k),y=-half+.5+(k+.5)*((LN-1.3)/4)
   B(0,y,HT-.1,WD*.52,(LN-1.3)/4-.05,.1,k===((n>>>7)%4)?DULL:SKIN)
   for(const sd of [-1,1])                                //   and down over the shoulders
    B(sd*(hw-.3),y,EAVE+.16,.14,(LN-1.3)/4-.05,HT-EAVE-.28,k%2?SKIN:DULL)
  }
  for(const sd of [-1,1])                                 // the vent rolled up on the eaves rail
   B(sd*(hw-.2),0,EAVE-.2,.3,LN-.4,.3,SKIN)
  for(let k=0;k<4;k++){                                   // the sandbags holding the skirt down
   const q=H(o,0x731+k),sd=(k&1)?1:-1,u=.14+k*.24
   B(sd*(hw+.14),-half+u*LN,fa(u)+.02,.4,.42,.2+((q>>>7)%3)*.02,SAND)
  }
  {const dy=half-.1,g=fa(.98)                             // the end frame, with the door standing open
   for(const sd of [-1,1])B(sd*WD*.26,dy,g+.1,.12,.14,1.7,TIMBER)
   B(0,dy,g+1.8,WD*.6,.14,.12,TIMBER)
   B(WD*.3,dy-.22,g+.1,.1,.5,1.8,SKIN)}                  //   the leaf swung back against the side
  for(let k=0;k<3;k++){                                   // three rows of lettuce, in the open end
   const q=H(o,0x741+k),x=(k-1)*(WD*.26)
   for(let p=0;p<4;p++){
    const u=.2+p*.22
    B(x+wob(q,3+p,.03)*WD,-half+u*LN,fa(u)+.1,.36,.34,.26+((q>>>(9+p))%3)*.03,p%2?CROP:CROPD)
   }
  }
  B(WD*.2,half-.7,fa(.9)+.12,.46,.46,.12,HOSE)            // the hose coiled ON the bed, not in it
  return true
 }

 // ------------------------------------------------------------------------------------------
 // ESPALIER WALL. 4.6 m of brick garden wall with an apple trained flat against it - three tiers of
 // horizontal arms on wires, which is a plant that has been made into a GRID. Nothing else here is
 // two-dimensional on purpose.
 //
 // EVERYTHING TRAINED ON THE WALL IS PLACED OFF THE WALL'S OWN FACE, not off a fraction of w. The
 // wall is 34 cm thick inside a 80 cm box, so a wire hung at w*.3 stands 10 cm clear of nothing at
 // all - the seabird ledge fault in RENOVATION.md, which is the commonest way a part in this
 // repository ends up floating.
 //
 // Parts: four courses of brickwork in two bonds following the ground, the coping of bricks on edge
 // along the top, three wires on their vine eyes, the central stem, six arms trained out along the
 // wires, ten fruiting spurs standing off the arms, six apples, the leaves clipped flat to the wall,
 // the gravel strip at its foot, the brick that has spalled out of the face, and the label.
 if(t==='espalierWall'){
  const n=H(o,0x801),fa=faller(o),WD=w||.8,LN=l||4.6,HT=h||2.4,half=LN/2
  const BRICK='#9c5b40',BRICKD='#7d4632',COPE='#b9a98f',WIRE='#9ba3aa'
  const STEM='#6a5744',LEAF='#3f7a35',LEAFL='#79ad4c',APPLE='#cf3a4a',GRAVEL='#c8bfa6'
  const TH=.34,face=TH/2
  for(let c=0;c<4;c++)for(let k=0;k<3;k++){               // the brickwork, four courses in two bonds
   const q=H(o,0x811+c*3+k),u0=k/3,u1=(k+1)/3
   const [z,hh]=bed(fa,u0,u1,.52+c*.46)
   const zz=c===0?z:(fa(u0)+fa(u1))/2+.06+c*.46
   const hgt=c===0?hh:.5
   B(wob(q,3,.012),-half+(u0+u1)/2*LN,zz,TH-((q>>>9)&1)*.02,LN/3,hgt,(c+k)%2?BRICK:BRICKD)
  }
  for(let k=0;k<3;k++){                                   // the coping, bricks on edge
   const q=H(o,0x821+k),u0=k/3,u1=(k+1)/3
   B(0,-half+(u0+u1)/2*LN,(fa(u0)+fa(u1))/2+1.9,TH+.12,LN/3,.14+((q>>>5)&1)*.015,COPE)
  }
  for(let k=0;k<3;k++)                                    // the wires on their vine eyes
   B(face+.05,0,fa(.5)+.62+k*.58,.05,LN-.3,.05,WIRE)
  B(face+.07,wob(n,3,.06)*LN,fa(.5),.12,.16,1.78,STEM)    // the central stem
  const arm=[]
  for(let k=0;k<3;k++)for(const sd of [-1,1]){            // six arms trained out along the wires
   const q=H(o,0x831+k*2+(sd>0?1:0)),z=fa(.5)+.62+k*.58
   const reach=LN*(.42-k*.045)
   B(face+.08,sd*reach/2,z,.1,reach,.11,STEM)
   arm.push({z,sd,reach,q})
  }
  for(let k=0;k<10;k++){                                  // the fruiting spurs standing off the arms
   const A=arm[k%6],q=H(o,0x841+k)
   B(face+.1,A.sd*(.3+((q>>>7)%5)*(A.reach/7)),A.z+.11,.09,.1,.2+((q>>>11)%3)*.03,STEM)
  }
  for(let k=0;k<6;k++){                                   // the leaves, clipped flat to the wall
   const A=arm[k],q=H(o,0x851+k)
   B(face+.14,A.sd*(A.reach*.4)+wob(q,3,.1)*LN,A.z-.08,.14,A.reach*.5,.3,k%2?LEAF:LEAFL)
  }
  for(let k=0;k<6;k++){                                   // the apples hanging off the spurs
   const A=arm[k],q=H(o,0x861+k)
   B(face+.18,A.sd*(.4+((q>>>9)%4)*(A.reach/6)),A.z+.14,.2,.2,.2,APPLE)
  }
  for(let k=0;k<3;k++){                                   // the gravel strip at the foot
   const u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.06,.05)
   B(face+.3,-half+(u0+u1)/2*LN,z,.4,LN/3-.08,hh,GRAVEL)
  }
  B(-face,wob(n,7,.3)*LN,fa(.5)+.8,.06,.3,.24,BRICKD)     // the brick spalled out of the back face
  B(face+.06,-half+.4,fa(.1)+.3,.05,.22,.14,COPE)         // the label wired to the bottom wire
  return true
 }

 // ------------------------------------------------------------------------------------------
 // PLEACHED LIMES. Two limes of an avenue, 4.2 m tall: bare straight trunks to 2.5 m, then a clipped
 // rectangular head joining them into a hedge standing in the air. That is the strangest silhouette
 // in this game - a green bar with daylight under it - and it is entirely a thing somebody made.
 // It blocks, on 'wood': you hit the trunk, not the head.
 //
 // Parts: the mown strip under them, a mulch ring at the foot of each tree, two trunks with the
 // bark showing a lighter patch, a stake and a rubber tie on each, the bamboo frame the heads are
 // trained to standing out at both ends, five courses of clipped head in two greens, the crest
 // clipped flat along the top of it, three whips of this year's growth sticking out of the clipped
 // line - because an avenue is clipped once a year and this is the month before - and the blossom.
 if(t==='pleachedLimes'){
  const n=H(o,0x901),fa=faller(o),WD=w||1.6,LN=l||3.6,HT=h||4.2,half=LN/2
  const GRASS='#6f9a46',MULCH='#4a3a2a',BARK='#6e6359',BARKL='#948a7c'
  const STAKE='#9a7c4e',TIE='#3a3a3c',DARK='#2f5e31',LIGHT='#6a9e3c',BLOSSOM='#e8e2b6'
  for(let k=0;k<3;k++){                                   // the mown strip under the avenue
   const q=H(o,0x911+k),u0=k/3,u1=(k+1)/3,[z,hh]=bed(fa,u0,u1,.1,.06)
   B(wob(q,3,.04)*WD,-half+(u0+u1)/2*LN,z,WD*(.88+((q>>>9)%3)*.03),LN/3,hh,GRASS)
  }
  // THE HEAD IS A LEVEL BAR AND THE TRUNKS REACH UP TO IT, which is the right way round and was the
  // wrong way round first: every trunk drawn to the same length off its own patch of ground put the
  // two heads a metre apart in height on a hill, and a pleached avenue whose heads are not level is
  // not a pleached avenue. So ZF is a constant above the item's standing and each trunk is drawn
  // from its own ground up to it - the opposite of the barn's hoist beam in RENOVATION.md, where a
  // part was pinned to a constant and the thing it stood on varied.
  const ZF=2.4
  const tr=[]
  for(let k=0;k<2;k++){                                   // the trunks, dead straight and bare
   const q=H(o,0x921+k),u=.26+k*.48,y=-half+u*LN,g=fa(u),x=wob(q,3,.02)*WD
   B(x,y,g,.76,.76,.1,MULCH)                              //   with a mulch ring at the foot
   B(x,y,g+.04,.24,.24,Math.max(.5,ZF+.16-(g+.04)),BARK)
   B(x+.12,y,g+1.1,.06,.2,.5,BARKL)                       //   and a lighter patch on the bark
   B(x+.2,y,g,.09,.09,Math.max(.5,ZF-.8-g),STAKE)         // the stake
   B(x+.12,y,g+1.3,.22,.09,.08,TIE)                       //   and the two rubber ties on it
   B(x+.12,y,g+.56,.22,.09,.08,TIE)
   B(x-.16,y+.2,g+.06,.16,.18,.34,LIGHT)                  //   with a sucker nobody rubbed off the foot
   tr.push({x,y,g})
  }
  for(const sd of [-1,1]){                                // the bamboo canes the heads are tied to,
   const u=.5+sd*.34,g=fa(u)                              //   standing in the daylight under the bar
   B(wob(n,sd>0?5:9,.1)*WD,sd*LN*.34,g,.08,.08,Math.max(.4,ZF-.02-g),STAKE)
  }
  B(0,0,ZF-.14,.09,LN-.3,.12,STAKE)                       // and the rail along them, under the head
  const zf=ZF
  const hd=[]
  for(let k=0;k<5;k++){                                   // the clipped head, course by course
   const q=H(o,0x931+k),u0=k/5,u1=(k+1)/5
   const cx=wob(q,3,.03)*WD,yc=-half+(u0+u1)/2*LN
   const base=zf+wob(q,9,.03),bw=WD*(.9+((q>>>13)%3)*.02),hh=1.46+((q>>>7)%4)*.03
   B(cx,yc,base,bw,LN/5-.04,hh,k%2?DARK:LIGHT)
   hd.push({cx,yc,base,bw,hh})
  }
  for(let k=0;k<3;k++){                                   // the crest, clipped flat along the top
   const c=hd[k*2]
   B(c.cx,c.yc,c.base+c.hh,c.bw*.84,LN/5-.1,.12,LIGHT)
  }
  for(let k=0;k<3;k++){                                   // the whips sticking out of the clipped line
   const c=hd[k===0?1:k===1?3:4],q=H(o,0x941+k)
   B(c.cx+wob(q,3,.3)*c.bw,c.yc,c.base+c.hh,.08,.08,HT-(c.base+c.hh)-.04,LIGHT)
  }
  for(let k=0;k<5;k++){                                   // and the blossom, out on a side face
   const c=hd[k],q=H(o,0x951+k),sd=(k&1)?1:-1
   B(c.cx+sd*c.bw*.5,c.yc+wob(q,3,.2)*(LN/5),c.base+c.hh*.5,.2,.26,.26,BLOSSOM)
  }
  return true
 }

 // ------------------------------------------------------------------------------------------
 // NURSERY ROWS. 4.4 x 4.0 m of young trees in spiral guards, four dead-straight rows of four, and
 // the most ORDERED thing in the game: sixteen identical pale tubes in a grid, on worked earth. You
 // drive through it.
 //
 // THE WHIP STARTS AT THE TOP OF ITS TUBE. Drawn from the ground up, every leader and every cane
 // was sealed inside its own shelter - sixteen boxes paid for and invisible (tools/buried.mjs) - and
 // a tuft out of the top of each tube is also exactly what a nursery looks like.
 //
 // Parts: four courses of worked earth, a mulch strip down each row, sixteen shelters in two batches
 // of plastic, the cane out of the top of each one, a leader of leaves above twelve of them, the
 // tube that has blown over lying on its side with its cane beside it, the stub a hare has had, the
 // label board at the head of the field, and the spare canes bundled at the end of a row.
 if(t==='nurseryRows'){
  const n=H(o,0xa01),fa=faller(o),WD=w||4.4,LN=l||4,half=LN/2
  const WORK='#7d6442',MULCH='#3e3328',TUBE='#cfd6c4',TUBE2='#e4e0cc'
  const CANE='#c0a06a',LEAF='#4e8f45',LEAFL='#7cbb55',LABEL='#f0ece2',STUB='#8d7a5e'
  for(let k=0;k<4;k++){                                   // the worked earth
   const q=H(o,0xa11+k),u0=k/4,u1=(k+1)/4,[z,hh]=bed(fa,u0,u1,.1)
   B(wob(q,3,.04)*WD,-half+(u0+u1)/2*LN,z,WD*(.94+((q>>>9)%3)*.02),LN/4,hh,WORK)
  }
  for(let r=0;r<4;r++){                                   // a mulch strip down each row
   const q=H(o,0xa21+r),x=(r-1.5)*(WD/4.4)
   B(x+wob(q,3,.02)*WD,0,fa(.5)+.08,.42,LN*.9,.06,MULCH)
  }
  // SIXTEEN TUBES, AND THE GRID IS THE MODEL. The hash gives each one its own height and its own
  // half-centimetre of lean; it never moves one out of its row, because the rows are the point.
  for(let r=0;r<4;r++)for(let k=0;k<4;k++){
   const q=H(o,0xa31+r*4+k),x=(r-1.5)*(WD/4.4),u=.16+k*.23,y=-half+u*LN,g=fa(u)
   const th=1.06+((q>>>7)%4)*.035
   if(r===1&&k===2){                                      // the one that blew over
    B(x,y,g+.02,.2,.9,.2,TUBE2)
    B(x+.26,y+.1,g+.11,.05,.7,.05,CANE)                   //   its cane lying ON the worked earth, not
    continue                                              //   in it - the earth is dug up 10 cm
   }
   B(x+wob(q,3,.012)*WD,y,g+.04,.2,.2,th,(r+k)%2?TUBE:TUBE2)
   B(x,y,g+th,.06,.06,.3,CANE)                            //   the cane out of the top of it
   if(r===3&&k===1){B(x,y,g+th+.3,.08,.08,.1,STUB);continue}   // the stub a hare has had
   B(x+wob(q,11,.05)*WD,y,g+th+.12,.26,.24,.2,(r+k)%2?LEAF:LEAFL)
   B(x,y,g+th+.3,.14,.14,.14,LEAFL)                       //   and the leader above that
  }
  B(-WD*.44,-half+.4,fa(.1)+.06,.07,.07,.62,CANE)         // the label board at the head of the field
  B(-WD*.44,-half+.4,fa(.1)+.62,.34,.05,.2,LABEL)
  for(let k=0;k<3;k++)                                    // the spare canes bundled at the end of a row
   B(WD*.42,half-.5+wob(H(o,0xa41+k),3,.08)*LN,fa(.9)+.06+k*.05,.06,.9,.06,CANE)
  return true
 }

 return false
}
