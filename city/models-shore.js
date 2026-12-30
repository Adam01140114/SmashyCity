// Shore and water edge - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// island basin hillPot tidePool driftwood
//
// island was CUT out of city/models-rock.js, basin out of city/civic.js furnishing(), hillPot out of
// the switch in city/hills.js prop(). tidePool and driftwood are new, and they are placed on the
// strand of the Breakwater Run's west beach (city/breakwater.js).
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time - several agents
// in one file is slower than one agent in it, and it can lose work outright. The props are moving out
// one group at a time so the renovation can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now and write the better version
// here. Do NOT copy it: the model chain asks each function in turn and the FIRST to say yes wins, so
// a branch claimed in two places means one of them silently never draws again - no error, nothing
// wrong-looking in the diff - and renovating the dead one loses the work. tools/modelsplit.mjs is
// what catches that; tools/typenames.mjs catches two chain functions claiming one name. hillPot was
// the dangerous one of the three: city/hills.js prop() is asked BEFORE this chain, so had its case
// been left in the switch, everything below would have been dead code from the first line.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHAT MAKES A WATER EDGE READ AS A WATER EDGE, which is the whole of this category: water is FLAT
// and everything round it is not, so the reading comes from the step down to it - a coping course, a
// shallow shelf a shade lighter than the deep middle, a rim of stones the water has left bare. So
// every pool in here is built as floor, shallows, deep and coping rather than as one blue square,
// and everything standing in it (a plinth, a pedestal, a log) is given the stone or sand it sits on.
import {mix} from './region.js'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(11,Math.round(o.x*4),Math.round(o.y*4))
// a signed wobble in [-amp,amp] off bit k of that hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp
// an unsigned pick in [0,amp] off bit k, for a size that must stay positive
const lift=(n,k,amp)=>(((n>>>k)&7)/7)*amp

// WHICH SIDE OF THE BODY A PART IS ON. The 2D city paints in call order, so a part on the far side
// has to go down BEFORE the mass that hides it and one on the near side AFTER. (0,0) means "sitting
// on top", which always goes after. In 3D there is no canvas, every part draws once, and the depth
// buffer sorts them - which is why this reads `!m.c` first.
const after=(m,nx,ny)=>!m.c||(!nx&&!ny)||nx*m.ax+ny*m.ay>0
const around=(m,core,...parts)=>{
 for(const p of parts)if(!after(m,p[0],p[1]))p[2]()
 core()
 for(const p of parts)if(after(m,p[0],p[1]))p[2]()
}

// A CIRCLE BUILT OUT OF THREE BLOCKS - an axis-aligned octagon inscribed in radius R: the wide band,
// the tall band, and the square that fills the four diagonals. A pool used to be drawn as a polygon,
// which is the one thing RENOVATION.md says never to do; this is the cubey answer to the same shape
// and it costs three boxes.
const octa=(B,x,y,z,R,hgt,col)=>{
 B(x,y,z,R*1.848,R*.765,hgt,col);B(x,y,z,R*.765,R*1.848,hgt,col);B(x,y,z,R*1.306,R*1.306,hgt,col)
}

// THE COPING ROUND A POOL, as separate stones rather than as one ring. A ring of trim is one box
// that reads as a lip; a course of stones each as long as the arc it covers reads as masonry when
// you are stopped a metre from it, which is exactly where the player meets all of these. Each stone
// is set its own fraction of a centimetre proud of its neighbour, off the parent's hash - two
// adjacent stones at the same height is what makes a kerb look extruded.
const coping=(B,n,count,R,arc,hgt,col,alt,z=0)=>{
 const out=[]
 for(let k=0;k<count;k++){
  const a=k/count*6.2832,cx=Math.cos(a)*R,cy=Math.sin(a)*R
  const sw=.26+arc*Math.abs(Math.sin(a)),sl=.26+arc*Math.abs(Math.cos(a))
  const zz=z+((n>>>(k%13))&1)*.022,c=((n>>>(k%11))&3)?col:alt
  out.push([cx,cy,()=>B(cx,cy,zz,sw,sl,hgt,c)])
 }
 return out
}

export function shoreModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='island'){
  // A ROUNDABOUT ISLAND, BUILT OUT OF BLOCKS. It used to be a sixteen-sided polygon; it is now six
  // octagonal courses that STEP up to a crown, twenty separate kerbstones each as long as the arc it
  // covers, and a centrepiece with parts you can name.
  // Parts: the paved pad, the pale apron setts inside the kerb, the lawn, two terraces and the mown
  // crown, twenty kerbstones (one dropped where people cross, with two tactile slabs behind it),
  // eight flower beds each with its own stone edging, and whichever centrepiece this junction got -
  // an avenue tree in a stone collar with its tie stakes, a two-bowl fountain (its jets are animated
  // in city/neighborhood.js, which starts them at 2.51 m and 1.35 m out, so the nozzle is put there),
  // or a bronze figure on a plinth inside its chain rail.
  const n=hashOf(o),R=5.72
  const kerb='#c7bdab',kerbTop='#e3d9c6',lawn='#6fb84f',mound='#8ccb5e',soil='#8a6b4a'
  const flA='#f45546',flB='#ffd23f',bark='#8b5a36',leaf='#4e9a3e'
  const water='#5fc9e0',foam='#c9f4ff',bronze='#c9a24a',bronzeD='#8c6a2a'
  const drop=(n>>>5)&19
  const core=()=>{
   octa(B,0,0,0,5.5,.30,kerb)                                     // the paved pad inside the kerb
   octa(B,0,0,.30,5.26,.07,kerbTop)                               // the pale apron setts
   octa(B,0,0,.30,5.12,.16,lawn)                                  // the lawn
   octa(B,0,0,.46,4.32,.12,mound)                                 // the lower terrace
   octa(B,0,0,.56,3.40,.18,lawn)                                  // the crown of the mound
   octa(B,0,0,.70,2.46,.08,mound)                                 // the mown cap it all stands on
   if(s===0){
    // THE AVENUE TREE: a mulch collar, four stone collar slabs round it, a root flare, a trunk in
    // three lengths with a kink in it, two boughs and a sawn stub, five tiers of canopy, and the two
    // stakes and the tie rail every young street tree in the world is planted with.
    B(0,0,.78,2.46,2.46,.08,soil)                                 // the mulch collar
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
     B(dx*1.0,dy*1.0,.78,dy?2.3:.62,dx?2.3:.62,.10,kerbTop)       // the four collar slabs
    B(0,0,.86,.88,.88,.22,bark)                                   // the root flare
    B(0,0,1.08,.56,.56,.96,bark)                                  // the trunk
    const kx=vary(n,9,.17),ky=vary(n,12,.17)
    B(kx,ky,2.04,.48,.48,.70,bark)                                // the kink in it
    B(kx*1.6,ky*1.6,2.74,.40,.40,.46,bark)                        // the trunk above the kink
    B(.62,0,2.40,1.10,.22,.20,bark)                               // the east bough
    B(0,-.56,2.80,.20,1.02,.18,bark)                              // the north bough
    B(-.50,.30,2.18,.52,.18,.16,bark)                             // the sawn stub
    B(0,0,3.00,3.40,3.40,1.10,leaf)                               // the canopy, five tiers
    B(vary(n,15,.30),vary(n,18,.30),4.10,2.56,2.56,.88,lawn)
    B(vary(n,21,.26),vary(n,24,.26),4.98,1.80,1.80,.66,leaf)
    B(vary(n,3,.22),vary(n,6,.22),5.64,1.08,1.08,.46,mound)
    B(vary(n,10,.18),vary(n,13,.18),6.10,.52,.52,.28,lawn)
    for(const d of [-1,1])B(d*.68,.1,.86,.14,.14,1.5,bark)        // the two tie stakes
    B(0,.1,2.22,1.5,.1,.09,bark)                                  // the tie rail across them
   }else if(s===1){
    // THE FOUNTAIN: a plinth with its coping, the pool inside it, a column in three pieces, an upper
    // bowl with its own water, the spout, four rim jets and the pebbles on the pool floor - plus the
    // two steps up to the rim, because a fountain nobody can reach reads as scenery.
    // A POOL IS A HOLE, AND A SOLID BLOCK CANNOT BE ONE. The coping used to be a seventh octagon
    // laid over the plinth at the same radius, so it roofed the pool it was supposed to ring and the
    // water - drawn 10 cm lower, inside the plinth - was never visible at all. Rendered and looked
    // at, the fountain was a blank stone table. So the water now sits ON TOP of the plinth and the
    // coping is twelve separate stones round its edge, which is what a coping is anyway.
    octa(B,0,0,.74,1.95,.42,kerb)                                 // the plinth
    octa(B,0,0,1.16,1.78,.10,water)                               // the pool, on top of it
    for(const q of coping(B,n,12,1.92,.92,.20,kerb,kerbTop,1.16))q[2]()   // the coping round it
    B(0,0,1.26,.90,.90,.10,kerbTop)                               // the column base
    B(0,0,1.36,.66,.66,.78,kerb)                                  // the shaft
    B(0,0,2.14,.84,.84,.12,kerbTop)                               // the collar under the bowl
    B(0,0,2.26,1.42,1.42,.14,kerb)                                // the upper bowl
    B(0,0,2.38,1.06,1.06,.08,water)                               // the water in it
    B(0,0,2.44,.36,.36,.26,kerbTop)                               // the spout boss
    B(0,0,2.70,.18,.18,.24,foam)                                  // the nozzle
    for(let k=0;k<4;k++){const a=k*1.5708+.3
     B(Math.cos(a)*1.35,Math.sin(a)*1.35,2.30,.16,.16,.22+lift(n,k*3,.12),foam)}   // the rim jets
    for(let k=0;k<4;k++){const a=k*1.9+.7,rr=1.1+lift(n,k*2+4,.34)
     B(Math.cos(a)*rr,Math.sin(a)*rr,1.10,.24+lift(n,k+9,.12),.22,.09,mound)}      // pebbles
    B(0,-2.02,.56,1.30,.44,.30,kerb);B(0,-1.72,.86,1.05,.40,.30,kerb)              // the two steps
   }else{
    // THE STATUE: a three-course plinth, a figure built as boots, legs, coat, shoulders, head and
    // hat, one arm raised with a torch and one holding a scroll, the plaque in its frame, a wreath
    // at the foot, and the four chain posts with their swags.
    B(0,0,.74,2.10,2.10,.30,kerb)                                 // the plinth base
    B(0,0,1.04,1.72,1.72,.44,kerbTop)                             // the dado
    B(0,0,1.48,1.92,1.92,.14,kerb)                                // the cap
    B(0,0,1.62,.62,.46,.18,bronzeD)                               // the boots
    B(0,0,1.80,.54,.42,.56,bronze)                                // the legs
    B(0,0,2.36,.70,.52,.62,bronze)                                // the coat
    B(0,0,2.98,.78,.50,.16,bronze)                                // the shoulders
    B(0,0,3.14,.40,.38,.36,bronze)                                // the head
    B(0,0,3.50,.56,.52,.10,bronzeD)                               // the hat
    B(-.40,0,2.80,.20,.20,.92,bronze)                             // the raised arm
    B(-.40,0,3.72,.26,.26,.22,bronzeD)                            // the torch in its hand
    B(.42,0,2.56,.56,.20,.20,bronze)                              // the lowered arm
    B(.70,0,2.40,.18,.18,.34,bronzeD)                             // the scroll it holds
    B(0,-.97,1.08,1.04,.06,.50,kerbTop)                           // the plaque frame
    B(0,-.99,1.12,.88,.05,.40,bronzeD)                            // the plaque
    B(0,-.80,1.62,.50,.30,.12,lawn)                               // the wreath at the foot
    for(let k=0;k<4;k++){const a=k*1.5708+.785
     B(Math.cos(a)*1.62,Math.sin(a)*1.62,.78,.16,.16,.62,bronzeD)}                 // the chain posts
    for(let k=0;k<4;k++){const a=k*1.5708,c=Math.cos(a)*1.15,v=Math.sin(a)*1.15
     B(c,v,1.22,Math.abs(Math.sin(a))*2.1+.1,Math.abs(Math.cos(a))*2.1+.1,.07,bronzeD)}  // the swags
   }
  }
  const parts=coping(B,n,20,R,2.0,.36,kerb,kerbTop)
  // the dropped kerb where people cross, and the two tactile slabs set behind it
  const da=(drop%20)/20*6.2832,dx=Math.cos(da)*R,dy=Math.sin(da)*R
  parts[drop%20]=[dx,dy,()=>B(dx,dy,0,.26+2.0*Math.abs(Math.sin(da)),.26+2.0*Math.abs(Math.cos(da)),.24,kerbTop)]
  // ON the surface each one is laid in, which is not the same height for both: the island is a
  // stepped mound and at .86 of the kerb's radius the top is the lawn's (.46), at .74 the lower
  // terrace's (.58). Both were drawn at .30 - the height of the paving at the kerb - so both were
  // inside the courses above them, at nine of the sixteen positions tried.
  for(const [q,qz] of [[.86,.46],[.74,.58]])parts.push([dx*q,dy*q,()=>
   B(dx*q,dy*q,qz,.62+Math.abs(Math.sin(da))*.7,.62+Math.abs(Math.cos(da))*.7,.06,kerbTop)])
  for(let k=0;k<8;k++){
   const a=k/8*6.2832+.39,bx=Math.cos(a)*4.3,by=Math.sin(a)*4.3
   parts.push([bx,by,()=>{
    B(bx,by,.44,1.30,1.30,.08,kerbTop)                            // the bed's stone edging
    B(bx,by,.50,1.12,1.12,.14,soil)                               // the soil in it
    B(bx+vary(n,k*2+3,.18),by+vary(n,k*2+7,.18),.64,.74,.74,.28+lift(n,k,.18),k&1?flA:flB)
   }])
  }
  around(m,core,...parts)
  return true
 }

 if(t==='basin'){
  // THE ORNAMENTAL BASIN in a town square. It was four boxes - a block, a blue lid, a post and a
  // disc - and it read as a birdbath made of Lego. It is now built the way a water edge reads: a sunk
  // foundation course, the bowl wall, twelve coping stones round the rim, the deep water, a lighter
  // shallow shelf inside it, and a pedestal with a collar, an upper bowl, its own water and a jet.
  // Parts: foundation, bowl wall, coping, water, shallows, lily pads, pebbles on the floor, moss at
  // the waterline, pedestal base, shaft, collar, upper bowl, its water, the spout boss and the jet,
  // and the two step slabs up to the rim.
  // The water surface stays at 0.59 m and about 2.9 m across because city/nightlife.js paints the
  // night shimmer on it at exactly 0.66 m and 2.88 m - a basin whose rim moved would wear its own
  // reflection as a hat.
  const n=hashOf(o)
  const stone='#e1cfad',stoneL='#f3e8cd',stoneD='#b9a683'
  const water='#31bfd7',shallow='#6fe0e8',foam='#d6f7ff',weed='#4d8a4a'
  octa(B,0,0,-.08,1.62,.16,stoneD)                                // the sunk foundation course
  octa(B,0,0,.02,1.58,.50,stone)                                  // the bowl wall
  // THE SHALLOWS GO ON TOP OF THE WATER, NOT INSIDE IT. Drawn at the same z as the deep water they
  // were simply buried in it - 3 of the 42 boxes doing nothing, which no box count and no palette
  // count can see. The same mistake put the pebbles under the surface. Rendered and looked at.
  octa(B,0,0,.46,1.42,.13,water)                                  // the deep water
  octa(B,0,0,.59,1.00,.03,shallow)                                // the sunlit shallows over the footing
  B(0,0,.59,.74,.74,.14,stoneL)                                   // the pedestal base
  B(0,0,.73,.46,.46,.52,stone)                                    // the shaft
  B(0,0,1.25,.60,.60,.10,stoneL)                                  // the collar
  B(0,0,1.35,1.30,1.30,.12,stone)                                 // the upper bowl
  B(0,0,1.44,.96,.96,.07,water)                                   // the water in it
  B(0,0,1.51,.30,.30,.20,stoneL)                                  // the spout boss
  B(0,0,1.71,.16,.16,.14+lift(n,2,.1),foam)                       // the jet
  for(let k=0;k<4;k++){const a=k*1.7+.5,rr=.82+lift(n,k*2,.46)
   B(Math.cos(a)*rr,Math.sin(a)*rr,.59,.30+lift(n,k+7,.14),.26,.04,weed)}          // the lily pads
  // pebbles standing proud - in off the rim, because the twelve coping stones ring it at 1.55 and a
  // pebble thrown out to 1.2 plus its own width was under one of them
  for(let k=0;k<3;k++){const a=k*2.2+1.3,rr=.58+lift(n,k*3+1,.34)
   B(Math.cos(a)*rr,Math.sin(a)*rr,.54,.20+lift(n,k+11,.1),.18,.09,stoneD)}
  for(const d of [-1,1])B(d*1.3,d*.5,.44,.46,.40,.08,weed)                         // moss at the line
  B(0,-1.74,.02,1.30,.38,.25,stoneL);B(0,-1.50,.27,1.04,.34,.25,stoneL)            // the two steps
  const C=coping(B,n,12,1.55,.84,.18,stone,stoneL,.52)
  for(const p of C)p[2]()
  return true
 }

 if(t==='hillPot'){
  // THE TERRACE PLANTER on the hill roads. It was a brick block, a cream lid, a green lid and five
  // identical blobs. A terracotta pot is a SHAPE - it steps out to a belly and out again to a rim -
  // so this one is built as courses, and the planting is leaves and blooms at hashed heights rather
  // than one ring of cubes.
  // Parts: the saucer it stands in, the lower pot, the belly, the bead course, the rim, the rim lip,
  // four painted tiles round the belly, the soil, the mulch ring on it, five leaf clumps, six blooms,
  // two trailing vines over one side, and the label stake.
  const n=hashOf(o)
  const clay='#b4552f',clayD='#8c3d21',cream='#f4e4c2',tile='#3f7fa8'
  const soil='#5d4430',soilD='#44301f',foliage='#3f6a34',leaf2='#5d8f3f'
  const bloom=['#fd7b57','#ef5278','#ffd957','#c184ed'][s%4]
  B(0,0,-.46,1.28,1.28,.18,clayD)                                 // the saucer
  B(0,0,-.28,1.12,1.12,.50,clay)                                  // the lower pot
  B(0,0,.22,1.26,1.26,.26,clay)                                   // the belly
  B(0,0,.48,1.34,1.34,.07,clayD)                                  // the bead course
  B(0,0,.55,1.46,1.46,.18,cream)                                  // the rim
  B(0,0,.73,1.38,1.38,.05,clayD)                                  // the lip over it
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
   B(dx*.65,dy*.65,.26,dy?.62:.12,dx?.62:.12,.20,tile)            // the four painted tiles
  // THE SOIL IS FILLED TO THE BRIM, which is where soil in a pot is. At .66 it was inside the rim
  // (.55 to .73) and under the lip over it (.73 to .78, and wider than the soil), so the one box that
  // says this is a planter and not an urn could not be seen from any angle at any position - and
  // raising it means raising everything standing in it, or they are inside the soil instead.
  B(0,0,.73,1.30,1.26,.10,soil)                                   // the soil
  B(vary(n,2,.06),vary(n,5,.06),.83,1.06,1.02,.06,soilD)          // the mulch ring
  for(let k=0;k<5;k++){const a=k*1.4+.4,rr=.3+lift(n,k*2,.22)
   B(Math.cos(a)*rr,Math.sin(a)*rr,.89,.36+lift(n,k+8,.16),.34,.22+lift(n,k*3+1,.16),k&1?foliage:leaf2)}
  for(let k=0;k<6;k++){const a=k*1.05+.9,rr=.26+lift(n,k*2+3,.3)
   B(Math.cos(a)*rr,Math.sin(a)*rr,1.03+lift(n,k*3+2,.3),.22,.22,.18+lift(n,k+4,.14),bloom)}
  for(const d of [-1,1])B(d*.72,vary(n,7,.3),.30+lift(n,9,.14),.14,.3,.42,foliage)  // the vines
  B(.44,-.5,.83,.08,.08,.4,cream)                                 // the label stake, in the soil
  return true
 }

 if(t==='tidePool'){
  // A TIDE POOL in the rock shelf at the top of the beach - the one piece of the shore that rewards
  // stopping and looking at it, which is why it is the most detailed thing in this file per square
  // metre and why nothing in it is more than half a metre tall.
  // Parts: two shelf slabs, a tilted ledge, the split in the shelf, the basin floor, the deep water,
  // the shallow shelf a shade lighter, five rim stones the tide left bare, four barnacle crusts,
  // three mussel clusters, three anemones, three kelp fronds, a starfish, pebbles and two wrack
  // drapes. It is the lighter shallows that make it read as water rather than as a blue hole.
  const n=hashOf(o)
  const rock='#79786b',rockD='#55554b',pale='#c9c3ad'
  const water='#2b93ad',shallow='#59cdd4',weed='#3f6b38',mussel='#2e3350',anem='#e2566f'
  const hw=Math.max(.9,w/2),hl=Math.max(.75,l/2)
  B(0,0,-.30,hw*1.96,hl*1.94,.36,rockD)                           // the shelf, lower slab
  B(vary(n,2,.1),vary(n,5,.1),.06,hw*1.74,hl*1.70,.16,rock)       // the upper slab
  // THE LEDGE SITS BESIDE THE POOL, NOT OVER IT. At half the half-width it reached back across the
  // basin and roofed a third of the water, which is the same fault the basin's coping had.
  B(vary(n,8,.2)+hw*.84,vary(n,11,.2),.20,hw*.52,hl*.62,.26,rock)  // the tilted ledge, the high corner
  B(vary(n,14,.3),hl*.62,.08,hw*1.2,.14,.14,rockD)                // the split in the shelf
  // (THE BASIN FLOOR IS GONE. A slab hw*1.1 by hl*1.0 at z .10, drawn under the water, inside an
  //  upper slab that is hw*1.74 wide and runs from .06 to .22 - the same rock, in the same place,
  //  twice. The upper slab IS the floor of the pool, and the water sits on it.)
  B(0,0,.14,hw*1.08,hl*.98,.11,water)                             // the deep water
  B(vary(n,17,.2),vary(n,20,.16),.25,hw*.56,hl*.46,.03,shallow)   // the sunlit shallows on top of it
  // EVERYTHING ROUND THE RIM IS LAID BY BEARING, AND THE LEDGE ROOFS ONE SIDE. The tilted ledge sits
  // on the +x corner, hw*.52 across and .26 deep, so whatever the bearing put under it was drawn
  // inside it: a barnacle patch, a mussel cluster, an anemone, a frond of kelp and a pebble, six of
  // this model's thirty-five boxes between them. clear() turns a bearing that points at the ledge
  // round to the open side rather than dropping the part, so the pool keeps all of its life.
  const clear=a=>Math.cos(a)>.3?Math.PI-a:a
  for(let k=0;k<5;k++){const a=clear(k*1.3+.5)
   const sx=Math.cos(a)*hw*.96,sy=Math.sin(a)*hl*.9
   B(sx,sy,.14,.3+lift(n,k*2,.18),.28,.12+lift(n,k*3+1,.12),(n>>>k)&1?rockD:rock)} // the rim stones
  for(let k=0;k<4;k++){const a=clear(k*1.8+1.1)
   B(Math.cos(a)*hw*.78,Math.sin(a)*hl*.74,.21,.28,.24,.05,pale)}                  // barnacle crust
  for(let k=0;k<3;k++){const a=clear(k*2.1+.2)
   B(Math.cos(a)*hw*.86,Math.sin(a)*hl*.8,.21,.22+lift(n,k+6,.12),.20,.1,mussel)}  // mussel clusters
  for(let k=0;k<3;k++){const a=clear(k*2.4+1.6)
   B(Math.cos(a)*hw*.5,Math.sin(a)*hl*.44,.22,.16,.16,.08+lift(n,k*2+9,.07),anem)} // the anemones
  for(let k=0;k<3;k++){const a=clear(k*1.9+2.4)
   B(Math.cos(a)*hw*.66,Math.sin(a)*hl*.6,.22,.12,.44+lift(n,k+3,.3),.05,weed)}    // the kelp
  // the starfish, up on the water's own surface: at .21 its body and all four arms were inside the
  // deep water, which runs to .25, and the sunlit shallows lie over the top of that
  B(-hw*.4,-hl*.3,.25,.22,.22,.05,anem)                           // the starfish, body
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
   B(-hw*.4+dx*.22,-hl*.3+dy*.22,.25,dy?.1:.26,dx?.1:.26,.04,anem)                 // its four arms
  // THE PEBBLES HAVE TO TOUCH THE SHELF THEY CAME OFF. At 1.3x the half width they landed 1.66 m
  // out with the slab's own edge at 1.27 - three pebbles hanging in the air a hand's breadth from the
  // rock, which is what tools/connected.mjs reported as "tidePool is 2 separate pieces".
  // ...and they have to be OUTSIDE it as well as touching it. At a flat radius they were inside the
  // upper slab on every diagonal - a circle of pebbles round a square shelf - so the radius is the
  // slab's own reach along each pebble's bearing, which is the honest way to ring a box.
  for(let k=0;k<3;k++){const a=clear(k*2.6+.9)
   const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
   const edge=Math.min(ca>1e-4?hw*.88/ca:1e9,sa>1e-4?hl*.86/sa:1e9)+.08
   B(Math.cos(a)*edge,Math.sin(a)*edge,.06,.2+lift(n,k*2+5,.1),.18,.1,rockD)}      // pebbles
  for(const d of [-1,1])B(d*hw*1.1,d*hl*.55,.18,.36,.3,.05,weed)                   // the wrack drapes
  return true
 }

 if(t==='driftwood'){
  // A DRIFTWOOD PILE washed up above the tide line: what the sea leaves, stacked the way it leaves
  // it. Boxes are axis aligned, so "a tangle" is logs along x crossed by logs along y at different
  // heights rather than a heap of rotated sticks - which is both cubey and what a pile actually
  // looks like from a car window.
  // Parts: the sand mound it has silted into and the lip in front of it, four logs with their end
  // grain showing, four branch stubs, a split plank with three nail heads, a rope coil, a net float
  // on its cord, two seaweed drapes, wood chips, and the stone the pile is wedged against.
  const n=hashOf(o)
  // THE TONES ARE SPREAD ON PURPOSE. Rendered and looked at, the first version was four beiges
  // within a few per cent of each other and of the sand under them: the plank, the logs, the end
  // grain and the rope all read as one pale mass. Driftwood IS bleached, but what makes a pile read
  // as a pile is the gap between sun-bleached wood, the grey weathered side and the wet dark heart
  // wood - so those are three clearly separate values now, and the rope is tarred.
  const sand='#e0cba2',bleach='#d8cbae',grey='#8a8070',pale='#f4e8c8'
  const darkw='#55493c',rope='#b07f3c',float='#e8763f',weed='#3f6b38'
  const hw=Math.max(1.1,w/2),hl=Math.max(.6,l/2)
  B(0,0,-.18,hw*1.62,hl*1.7,.24,sand)                             // the sand mound
  B(vary(n,3,.2),-hl*.5,.06,hw*1.2,hl*.8,.08,sand)                // the lip in front of it
  B(vary(n,6,.12),-hl*.3,.10,hw*1.8,.46,.44,bleach)               // the long log
  B(hw*.92,-hl*.3,.10,.11,.46,.44,pale)                           //   its end grain
  B(vary(n,9,.2),hl*.26,.42,hw*1.46,.40,.38,grey)                 // the second log
  B(-hw*.74,hl*.26,.42,.11,.40,.38,pale)                          //   its end grain
  B(hw*.42,vary(n,12,.1),.54,.42,hl*1.5,.34,darkw)                // the log laid across them
  B(-hw*.56,hl*.2,.76,.74,.34,.30,bleach)                         // the stub on top
  // THE BRANCH STUBS COME OUT OF THE TOP OF A LOG, each out of a named one, jittered along that log's
  // own length. Scattered at a hashed x, y and height over the whole pile instead, one of the four
  // landed inside one of the logs at a quarter of the positions tried - a stub drawn inside the
  // branch it is meant to be sticking out of, which no box count and no photograph can see.
  // (the third runs across the pile, so it is jittered along y - and only to .3 of the half depth,
  //  because at .5 it reached the split plank's nail heads and swallowed one)
  const LOGTOP=[[0,-hl*.3,.54,hw*.5,0],[0,hl*.26,.80,hw*.4,0],[hw*.42,0,.88,hl*.3,1],
   [-hw*.56,hl*.2,1.06,.2,0]]
  for(let k=0;k<4;k++){const [lx,ly,lz,amp,ax]=LOGTOP[k],j=vary(n,k*3+2,amp)
   B(lx+(ax?0:j),ly+(ax?j:0),lz,.16+lift(n,k+7,.4),.14,.13,k&1?grey:darkw)}        // the branch stubs
  B(vary(n,15,.2),-hl*.52,.80,hw*1.1,.30,.10,grey)                // the split plank
  for(let k=-1;k<=1;k++)B(k*hw*.42,-hl*.52,.90,.09,.09,.04,darkw) //   its three nail heads
  // the coil clear of the logs: tucked under the second one it was drawn and then hidden, which a
  // box count cannot see either
  B(-hw*.56,hl*.6,.14,.42,.38,.12,rope)                           // the rope coil
  B(-hw*.56,hl*.6,.26,.3,.26,.07,rope)                            //   a second turn of it
  B(hw*.68,hl*.5,.18,.34,.34,.32,float)                           // the net float
  B(hw*.42,hl*.44,.26,.5,.1,.05,rope)                             //   its cord back to the pile
  for(const d of [-1,1])B(d*hw*.52,d*hl*.4,.60+lift(n,18,.14),.52,.34,.08,weed)    // seaweed drapes
  // ...and the chips on the sand the pile silted into, for the same reason the tide pool's pebbles
  // are: scattered at 1.2x the half width they left the mound's edge behind and the pile measured as
  // two separate things.
  // ...and ON the sand rather than in it, behind the lip in front of the pile: at z .04 they were
  // inside the mound, which runs to .06, and anywhere forward of the middle they were inside the lip
  // (.06 to .14) or under the long log as well.
  for(let k=0;k<3;k++)B(vary(n,k*4+1,hw*.95),hl*.3+vary(n,k*4+8,hl*.45),.06,.18,.16,.1,k&1?bleach:grey)
  B(-hw*.95,-hl*.35,.0,.46,.42,.3,grey)                           // the stone it is wedged against
  return true
 }

 return false
}
