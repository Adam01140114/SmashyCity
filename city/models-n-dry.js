// Drylands - the desert's own planting and ground, rank 2 in the renovation order
// (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// ocotillo joshuaTree agave pricklyPear cholla deadSaguaro boneHeap sandRipples saltCrust washStones
//
// ALL TEN ARE NEW, and they exist because of what the desert WAS. Off the roads out there the whole
// of it was `cactus`, `tumbleweed`, `boulder` and `shalestep`, with `mesa`, `butte`, `spike`,
// `hoodoos` and `naturalArch` on the skyline. Four of those are one green column with arms, a brown
// ball, a lump of rock and a staircase of rock; the other five are all red rock the size of a
// building. So a desert chunk had exactly two silhouettes below head height and nothing at all on
// the GROUND - which is why it read as empty while the item count said otherwise.
//
// THE TEST EACH ONE HAD TO PASS to go in: could a player tell it apart from the cactus, the
// tumbleweed and the rock while driving past at 40 m/s? That ruled out several obvious suggestions.
// A creosote bush and a mesquite are both "a green bush", which is `shrub`; a yucca is the same
// rosette an agave is, so only one rosette went in; a wind-carved rock is a lump of rock a metre
// from `boulder` and reads as `hoodoos` the moment it gets a cap. What went in instead is ten
// things each of which is a DIFFERENT SHAPE from everything already standing out there:
//
//   ocotillo     a fan of bare whippy canes out of one crown - verticals that SPLAY, where a cactus
//                is one thick column that does not
//   joshuaTree   a branching shaggy trunk with spiked balls on the ends of its limbs: the only tree
//                shape in the game whose canopy is lumps on sticks rather than a mass
//   agave        a low star of thick blades with ONE four-metre flower pole out of the middle - the
//                silhouette is a dot with a mast, which nothing else here is
//   pricklyPear  a knee-high cluster of flat pads on edge, wider than it is tall, scarlet fruit
//                along the top - the only plant out there that is broad rather than upright
//   cholla       a mass of short knobbly joints with a pale spine halo and its own dropped joints
//                littering the sand round it: blonde, not green, and lumpy, not smooth
//   deadSaguaro  the ring of bleached ribs a saguaro leaves when the flesh rots off it. Standing in
//                the same places as the live cactus and the opposite colour: white, hollow, see-through
//   boneHeap     a bleached skull and ribcage half drifted over. White on sand at bonnet height
//   sandRipples  the wind's own corrugation, with the gravel pavement showing where it has scoured
//   saltCrust    a cracked salt pan: white plates with their edges pushed up, dark mud in the cracks
//   washStones   the cobble bed of a watercourse that is dry eleven months a year, sorted by size
//
// The last three are GROUND, which the desert had none of, and they are the half of this work that
// changes what the place feels like most: something to drive over rather than round.
//
// They are placed by city/canyon.js (drylandsIn), which is asked for every ordinary chunk and keys
// off `b.desert` - the six true desert zones, Dune sea, Dry wash, Canyon, Pyramids, Western town and
// Oasis. city/world.js is untouched.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHICH INSTRUMENTS CAN SEE THESE MODELS IN SEED 413, because it is not all of them and the next
// person should not have to find that out twice. tools/connected.mjs and tools/modelsplit.mjs both
// take their example of each model from a sweep of -20..20 in steps of TWO, and seed 413 has no true
// desert chunk anywhere in that window - the nearest are the Western town at i -26 and the Oasis at
// i 24, and that was still true after the world was re-dealt for the new biome, which moved every
// desert in the world and changed nothing about this. So both of them SKIP all ten of these: they do
// not fail, they find no placed example and say nothing, which is the quietest way a check can stop
// covering something. tools/catalogue.mjs (-40..40, step one), tools/modelcards.mjs
// (the same) and tools/sizes.mjs (j 0..430) do reach them.
//
// So the connectivity, the palette, the height each one reaches and the "is any box sealed inside
// another" question were all measured by running connected.mjs's own union-find against items pulled
// out of real desert chunks by hand - which is exactly how the lava crust's floating plate was found
// and is written up in that file's own note about widening the sweep. It found six real defects that
// every green check above agreed was fine: a joshua tree whose four fibre skirts were inside a trunk
// the hash had shoved off centre, six cholla joints dropped inside the trunk, a prickly pear in two
// objects because its outer tier of pads had no neighbour within reach, a bone heap whose last rib
// stood outside the sand it is drifted into, fourteen sand-ripple tracks sealed inside a ripple, and
// a salt pan that was placed in ten chunks of a 197-chunk desert because the placement took the first
// big ground piece a zone names and no zone names the salt pan first.
//
// HOW TO ADD ONE HERE. Claim the name in this file and NOWHERE ELSE: the model chain asks each
// function in turn and the first to say yes wins, so a name claimed twice means one of the two
// silently never draws again - no error and nothing wrong-looking in the diff. tools/modelsplit.mjs
// and tools/typenames.mjs are what catch that.
import {mix} from './region.js'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work. It has to go through mix(): world coordinates here are multiples
// of a metre grid, so two of them multiplied by large constants share factors, the low bits cancel,
// and `% 4` reads exactly those bits (AUDIT.md, "Hashing a position"). Quarter-metre resolution so
// two plants a foot apart differ.
const seedAt=o=>mix(7,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
// a signed wobble in [-amp,amp] read off bit k of one hash
const vary=(n,k,amp)=>((((n>>>k)&15)/15)-.5)*2*amp
// A HASH RUNS OUT OF BITS, and these models have more parts than a 32-bit hash has slices: a cane
// asking for bit 35 silently gets bit 3 again and two canes move together for ever (RENOVATION.md).
// So anything built in a loop re-mixes with the part's OWN index rather than shifting further.
const part=(n,k)=>mix(n,k*7919+13,k*104729+29)

// WHAT COLOUR THE SAND IS UNDER THE PLANT, and why it is not one colour. city/ground.js paints a
// canyon's ground redder than the dune sea's (#e9b07a against #f1d18f), so a plant that carries the
// same pale grit apron in both stands on a saucer of the wrong colour in one of them. The apron is
// picked off the hash rather than the zone on purpose - the model is not told which zone it is in,
// and a desert has both colours of grit in it anyway.
const GRIT=['#e3c089','#d9ae74','#e9cf9c']

export function drylandsModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // ===========================================================================================
 // OCOTILLO. A crown of bare canes that splay out of one woody base, leafless most of the year,
 // each cane tipped with a scarlet flower spike.
 //
 // WHY IT READS AT 40 m/s AND THE CACTUS DOES NOT TAKE ITS PLACE: a cactus is one thick column, so
 // its silhouette is a post. This is six thin ones LEANING APART, so the silhouette is a fan - and
 // the thing that makes a fan is that the canes are not the same length, which is where the hash
 // goes. The red tips are the second half of it: a flash of scarlet four metres up, against sand.
 //
 // A CANE CANNOT LEAN. A box is axis-aligned, so a cane is four stacked boxes each shoved further
 // out than the one below, which is the cubey answer to a curve (RENOVATION.md: more boxes, never a
 // smoother shape). The step out is 22 cm against segments 11-16 cm thick, so each segment still
 // overlaps the one under it - a 36 cm step looks better in a drawing and leaves the cane in four
 // pieces, which is what tools/connected.mjs is for.
 //
 // 8 colours: grit, the bark of the crown and the dead wood, two greens for the canes (they
 // alternate, so no two neighbours are the same cane), leaf, two reds for the bloom, spine.
 if(t==='ocotillo'){
  const n=seedAt(o)
  const grit=GRIT[n%3],bark='#6b5536',cane='#5d6b3c',caneD='#47552f'
  const leaf='#86ad3e',bloom='#dc2f24',blomP='#f2793c',spine='#ded0a8'
  B(0,0,-.08,w*1.36,l*1.36,.16,grit)                               // the grit pan it stands in
  B(-w*.5,l*.46,-.02,w*.26,l*.24,.12,bark)                         // a stone half buried at its foot
  B(0,0,0,w*.34,l*.32,.34,bark)                                    // the woody crown the canes come out of
  B(vary(n,2,.06)*w,vary(n,5,.06)*l,.3,w*.22,l*.2,.12,bark)        //   and the knuckle on top of it
  const CANES=6
  for(let k=0;k<CANES;k++){
   const q=part(n,k),a=k*1.047+vary(q,1,.18)
   const co=Math.cos(a),si=Math.sin(a)
   // the tall cane is always one of them, so the fan has a leader rather than six equals
   const len=h*(k===(n%CANES)?.86:.52+((q>>>4)&7)*.04)
   const fr=[.34,.29,.24,.19],wd=[.17,.15,.13,.11]
   let z=.18
   let tipx=0,tipy=0,tipz=0
   for(let seg=0;seg<4;seg++){
    const rad=.16+seg*.22,sh=len*fr[seg]
    const cx=co*rad,cy=si*rad
    B(cx,cy,z,wd[seg],wd[seg],sh,seg&1?caneD:cane)                 // one joint of the cane
    tipx=cx;tipy=cy;tipz=z+sh
    z+=sh-.06
   }
   // the leaves come out ALONG the cane, not at the end of it - a cane in leaf is green its whole
   // length - so they sit on the second joint, off that joint's own position
   if(k%2===0)B(co*.38,si*.38,.18+len*.3,.26,.26,len*.2,leaf)
   B(co*.75,si*.75,.18+len*.56,.1,.1,.08,spine)                     // a spine clear of the third joint
   // and the flower spike ON the tip, worked out from where the tip actually ended up
   B(tipx,tipy,tipz-.1,wd[3]+.05,wd[3]+.05,.26,bloom)
   if(k%2===0)B(tipx,tipy,tipz+.14,wd[3]+.02,wd[3]+.02,.16,blomP)  //   the half of them still opening
  }
  B(w*.3,-l*.3,.1,.12,.12,h*.22,bark)                              // the stub of a cane that snapped off
  B(-w*.34,-l*.4,0,w*.72,.1,.1,bark)                               // a dead cane lying where it fell
  B(-w*.08,-l*.44,0,.1,l*.4,.1,bark)                               //   and the fork off it
  B(w*.42,l*.2,0,.14,.14,.1,spine)                                 // a shed spine in the grit
  return true
 }

 // ===========================================================================================
 // JOSHUA TREE. A shaggy fibre-covered trunk that forks into limbs, each limb ending in a tight
 // ball of stiff blades.
 //
 // THE ONE CANOPY SHAPE THE GAME DID NOT HAVE. Every other tree here is a trunk with a mass on top -
 // a pine, an oak, a palm's fronds. This is lumps on the ENDS OF STICKS, with sky between them, and
 // that is the whole reason it reads as something new from a car: the gaps are the shape.
 //
 // THE LIMBS ARE PLACED OFF THE TRUNK THEY LEAVE, not off a fraction of h. The trunk narrows course
 // by course and the fork height moves with the hash, so a limb pinned at a constant height springs
 // out of thin air on the tall variants (RENOVATION.md: "a part pinned to a constant, on a thing
 // whose shape varies, eventually springs from nothing"). `forkZ` and `tw` are worked out once and
 // the limbs, the skirt and the heads all read them.
 //
 // 9 colours: grit, trunk bark, bark shadow, the dead fibre skirt, three greens for the blades,
 // the dry blade thatch under each head, and the cream bloom on one of them.
 if(t==='joshuaTree'){
  const n=seedAt(o)
  const grit=GRIT[(n>>>2)%3],bark='#6b4a2e',barkD='#4e3421',fibre='#8a6b3f'
  const bladeD='#2f5a35',blade='#43773c',bladeL='#5f9544',thatch='#a9823f',cream='#efe6c0'
  B(0,0,-.08,w*1.3,l*1.3,.16,grit)                                 // the pan of grit round the trunk
  B(w*.5,-l*.44,0,w*.24,l*.22,.14,barkD)                           // a slab of bark that has fallen off
  B(-w*.48,l*.42,0,w*.2,l*.18,.13,barkD)                           //   and another the far side
  // THE TRUNK, three courses narrowing as they rise. Nothing is drawn to the same width twice: the
  // taper comes off the hash, so two trees on one ridge are not the same tree.
  const tw=[w*.3,w*.26,w*.22].map((v,k)=>v*(.92+((n>>>(k*3+3))&3)*.05))
  const cz=[0,h*.24,h*.42],ch=[h*.26,h*.2,h*.18],tcx=[],tcy=[]
  for(let k=0;k<3;k++){
   tcx.push(vary(n,k*4+2,.04)*w);tcy.push(vary(n,k*4+6,.04)*l)
   B(tcx[k],tcy[k],cz[k],tw[k],tw[k],ch[k],k&1?barkD:bark)                 // one course of the trunk
  }
  // THE DEAD FIBRE SKIRT HANGS ON THE COURSE'S OWN FACE. Rung at tw[k]*.5 from the MODEL's centre -
  // which is what this was - it lands inside a course the hash has shoved 10 cm off centre, and is a
  // box sealed in a box: four of them, on every tree (RENOVATION.md). Off the course's centre, and
  // 10 cm proud of its face.
  for(const [dx,dy,k] of [[1,0,0],[-1,0,1],[0,1,0],[0,-1,1]])
   B(tcx[k]+dx*(tw[k]*.5+.04),tcy[k]+dy*(tw[k]*.5+.04),cz[k]+.1,
     dx?.12:tw[k]*.86,dy?.12:tw[k]*.86,ch[k]*.74,fibre)
  const forkZ=cz[2]+ch[2]-.08,fw=tw[2]
  B(0,0,forkZ,fw*1.18,fw*1.18,.22,bark)                            // the knuckle the limbs fork from
  // THE LIMBS. Each one goes out, then up, then carries a head - three boxes and a ball, which is
  // how an arm bends without a curve in it. Which way they point comes off the hash.
  const arms=[[1,0],[0,1],[-1,0],[0,-1]]
  const lift=(n>>>11)&1?1:-1
  for(let k=0;k<3;k++){
   const q=part(n,k+7),[ax,ay]=arms[(k+((n>>>13)&3))%4]
   const reach=fw*.5+.42+((q>>>3)&3)*.1                            // how far out this limb goes
   const rise=h*(.16+((q>>>7)&7)*.018)                             //   and how far up after the elbow
   const ex=ax*reach*.55,ey=ay*reach*.55
   B(ex,ey,forkZ+.04,ax?reach:.24,ay?reach:.24,.24,bark)           // the elbow, out of the knuckle
   B(ax*reach,ay*reach,forkZ+.1,.22,.22,rise,k&1?barkD:bark)       //   and the limb standing up off it
   const hz=forkZ+.1+rise-.06,hx=ax*reach,hy=ay*reach
   B(hx,hy,hz,.46,.46,.3,bladeD)                                   // the dark heart of the head
   B(hx,hy,hz+.16,.78,.3,.26,blade)                                //   the blades across it one way
   B(hx,hy,hz+.16,.3,.78,.26,bladeL)                               //   and across it the other
   B(hx,hy,hz+.38,.34,.34,.18,bladeL)                              //   the crown of it, standing up
   B(hx,hy,hz-.14,.56,.56,.18,thatch)                              // last year's blades, dead and hanging
   if(k===((n>>>17)&1))B(hx+.1*lift,hy,hz+.54,.22,.22,.22,cream)   // the flower spike, on one head only
  }
  B(fw*.5,0,forkZ-h*.1,.18,.18,h*.12,barkD)                        // a limb that died and snapped short
  B(tcx[1],tcy[1]-(tw[1]*.5+.04),cz[1]+ch[1]*.3,tw[1]*.5,.14,.3,thatch)   // dead blades caught on the trunk
  return true
 }

 // ===========================================================================================
 // AGAVE. A low rosette of thick blades with one enormous flower pole out of the middle.
 //
 // The silhouette is a DOT WITH A MAST, and nothing else in this game is that. It is also the plant
 // that dies when it flowers, which is why the pole gets to be four times the height of the rosette
 // and why there is a dead blade lying beside it: a flowering agave is on its way out.
 //
 // THE BLADES ARE PLACED ROUND A RADIUS, AND THE RADIUS IS WHAT CONNECTS THEM. Each blade is a thick
 // base and a raised tip, and the step from one to the other is 30 cm against blades 16-22 cm thick,
 // so the tip still overlaps its own base. A rosette drawn with a handsome 45 cm step is eight
 // separate blades and a heart, which is nine pieces (tools/connected.mjs).
 //
 // 8 colours: grit, three blue-greens for the blades, the dark spine on every tip, the pole, the
 // yellow flower, and the sun-dried blade on the ground.
 if(t==='agave'){
  const n=seedAt(o)
  const grit=GRIT[(n>>>4)%3],bl='#7d9d8a',blP='#9cb8a2',blD='#5b7a69'
  const spine='#5c3f30',pole='#a89156',flower='#f2d24a',dead='#b89a62'
  B(0,0,-.08,w*1.06,l*1.06,.16,grit)                               // the grit the rosette sits on
  B(-w*.42,l*.3,-.06,w*.4,l*.34,.13,grit)                          //   running out one side, so it is not a tray
  B(0,0,0,w*.38,l*.38,.26,blD)                                     // the heart the blades come out of
  // THE BLADES ARE THREE BOXES, NOT TWO, and that is the whole difference between a rosette and a
  // stump. A blade leaves the heart standing up, carries on out, and drops its tip - drawn as a base
  // and a tip it reads as a thick lump with a dot on it, which is what this was in the catalogue.
  // The spine goes ON THE TIP, worked out from where the tip ended up, not at a radius of its own.
  const BLADES=9
  for(let k=0;k<BLADES;k++){
   const q=part(n,k+3),a=k*.698+vary(q,2,.12)
   const co=Math.cos(a),si=Math.sin(a)
   const up=h*(.1+((q>>>5)&7)*.016)                                // no two blades stand at one height
   B(co*.22,si*.22,.04,.26,.26,up*.9,k%3===0?blD:bl)               // the thick base, standing out of the heart
   B(co*.48,si*.48,up*.52,.21,.21,up*.86,k%3===1?blP:bl)           //   the body of the blade, out and up
   B(co*.74,si*.74,up*.92,.15,.15,up*.5,k%3===2?blD:blP)           //   and the tip, falling away again
   B(co*.88,si*.88,up*1.3,.09,.09,.12,spine)                       // the black spine on the end of it
  }
  // THE POLE. Four joints so it can lean, and the lean is worth having: a dead straight mast with
  // evenly spaced arms is a traffic signal, which is exactly what the first version looked like.
  const po=vary(n,9,.12)
  const segs=[h*.28,h*.24,h*.21,h*.18]
  const SIDE=[[1,0],[0,1],[-1,0],[0,-1]]
  let z=.2
  for(let k=0;k<4;k++){
   const px=po*k*1.6,py=po*k,q=part(n,k+23)
   B(px,py,z,.19-k*.02,.19-k*.02,segs[k],k&1?pole:dead)            // one joint of the flower pole
   if(k>0)for(let s2=0;s2<2;s2++){                                 // the flower arms out of the joint
    // every arm a different length, at a different height up its joint, with a different sized head
    // on it, and pointing a different way round the compass - RENOVATION.md rule 4, on the part of
    // this model you see from furthest away
    const r2=part(q,s2+1),[ax,ay]=SIDE[(k+s2*2+((n>>>19)&1))%4]
    const len=.34+((r2>>>4)&3)*.07,up=segs[k]*(.22+((r2>>>8)&3)*.17)
    const ball=.2+((r2>>>12)&3)*.035
    B(px+ax*len*.55,py+ay*len*.55,z+up,ax?len:.11,ay?len:.11,.1,pole)
    B(px+ax*(len+ball*.4),py+ay*(len+ball*.4),z+up-ball*.4,ball,ball,ball*.8,flower)
   }
   z+=segs[k]-.07
  }
  B(po*4.8,po*3,z,.24,.24,.2,flower)                               // the head of flower on the very top
  B(-w*.4,-l*.3,0,w*.36,.16,.1,dead)                               // a blade that has dried and fallen off
  B(-w*.28,-l*.36,0,.16,l*.26,.09,dead)                            //   and another across it
  B(w*.36,l*.32,0,w*.22,l*.2,.2,blD)                               // a pup coming up beside the parent
  B(w*.36,l*.32,.18,.14,.14,.16,blP)                               //   with the first of its own blades
  return true
 }

 // ===========================================================================================
 // PRICKLY PEAR. A cluster of flat pads standing on edge, waist high and wider than it is tall,
 // with scarlet fruit along the top edges.
 //
 // THE ONLY BROAD PLANT OUT THERE. Everything else in the desert is a vertical, which is why a
 // player can tell this one from fifty metres without seeing a single pad: the silhouette is a low
 // wide clump. A pad is already a box, so this is the one model in the file that wants no trickery -
 // the work is in turning the pads so no two face the same way, which is what stops a cluster of
 // flat boxes reading as a stack of books.
 //
 // 9 colours: grit, three greens for the pads, the dry grey pad low down, the woody trunk, the
 // fruit, the flower, and the pale areoles the spines come out of.
 if(t==='pricklyPear'){
  const n=seedAt(o)
  const grit=GRIT[(n>>>6)%3],pad='#4b8a46',padL='#66a850',padD='#376b3b'
  const dry='#9a8f63',wood='#6e5436',fruit='#c8324a',flower='#f5d23f',areole='#e6dfb8'
  B(0,0,-.08,w*1.3,l*1.4,.16,grit)                                 // the grit pan under it
  B(0,0,0,w*.24,l*.26,h*.52,wood)                                  // the woody trunk the pads grow off
  // THE PADS GROW OUT OF THE PAD BELOW, which is how a prickly pear actually builds itself and also
  // the only arrangement that holds together: three chains, each starting on the trunk, each pad
  // sitting on the top edge of the one under it and stepped 20 cm further out. Drawn as three TIERS
  // on three radii instead - which is what this was - the outermost tier has no neighbour within
  // reach and the plant comes apart into two objects, which no box count, colour count or photograph
  // would ever show (tools/connected.mjs).
  for(let c=0;c<3;c++){
   const q0=part(n,c+11),a=c*2.094+vary(q0,2,.3)
   const co=Math.cos(a),si=Math.sin(a)
   let rad=w*.16,z=h*.05
   for(let seg=0;seg<3;seg++){
    const q=part(q0,seg+2)
    const ph=h*(.36-seg*.06)*(.88+((q>>>6)&3)*.08)
    const flat=((q>>>9)&1)===0                                     // on edge across x, or across y
    const pw=flat?w*.46:.14,pl=flat?.14:l*.52
    const px=co*rad,py=si*rad
    const k=c*3+seg
    B(px,py,z,pw,pl,ph,k%3===0?padD:k%3===1?padL:pad)              // the pad itself
    // the areoles run along the pad's TOP EDGE, standing proud of both its faces - drawn at the
    // pad's own centre and narrower than the pad they are a box inside a box
    B(px,py,z+ph-.04,flat?pw*.62:pl*.0+.22,flat?.22:pl*.62,.07,areole)
    if(seg===2){
     B(px,py,z+ph+.02,pw*.42,pl*.42,.16,fruit)                     // a tuna sitting on the top edge
     if(c===((n>>>5)&1))B(px,py,z+ph+.16,.14,.14,.12,flower)       //   and the one still in flower
    }
    rad+=.2;z+=ph*.62
   }
  }
  B(-w*.36,-l*.3,0,w*.46,.12,h*.26,dry)                            // the pad that has dried out, low down
  B(w*.38,l*.3,0,w*.38,.11,.1,dry)                                 // a pad that fell off and lies flat
  B(w*.3,-l*.36,0,.12,l*.3,.1,dry)                                 //   and one more beside it
  B(-w*.2,l*.38,0,.16,.16,.14,fruit)                               // a fruit the birds knocked down
  return true
 }

 // ===========================================================================================
 // CHOLLA. A mass of short knobbly joints, pale with spines rather than green, and the litter of
 // joints it has dropped round its own feet.
 //
 // WHAT MAKES IT NOT A CACTUS AT DISTANCE: colour and texture. A saguaro is a smooth dark green
 // column; a cholla is blonde, because the spines are so dense you see them and not the plant. So
 // the palette is sand-coloured and every joint carries a pale cap - which from a car is a halo. The
 // dropped joints on the ground are the other half: nothing else in the desert litters.
 //
 // THE JOINTS ARE A CHAIN, which is why each one is placed off WHERE THE LAST ONE ENDED rather than
 // off a fraction of h. Three branches, each walking upwards and outwards from the trunk.
 //
 // 8 colours: grit, the woody trunk, three greens for the joints, the pale spine cap, the dried
 // brown joint, and the bud.
 if(t==='cholla'){
  const n=seedAt(o)
  const grit=GRIT[(n>>>8)%3],wood='#584331',jt='#a3a471',jtL='#cdc595',jtD='#7c8456'
  const spine='#f0e4b4',driedJ='#a5793f',bud='#d8b43c'
  B(0,0,-.08,w*1.4,l*1.4,.16,grit)                                 // the grit it stands in
  B(0,0,0,w*.26,l*.26,h*.26,wood)                                  // the bare woody trunk
  B(0,0,h*.24,w*.3,l*.3,.14,wood)                                  //   and the collar the branches leave
  for(let br=0;br<3;br++){
   const q=part(n,br+17),a=br*2.094+vary(q,2,.3)
   const co=Math.cos(a),si=Math.sin(a)
   let jx=0,jy=0,jz=h*.28
   const count=br===0?5:4+((q>>>5)&1)                              // one long branch, the others four or five
   // MORE JOINTS, SMALLER, AND CAPPED PALE. Drawn as three fat green blocks a cholla is a saguaro,
   // which is the one model in the desert it must not look like. What tells them apart from a car is
   // that a cholla is BLONDE - the spines are so dense you see them and not the plant - and that its
   // outline is knobbly rather than smooth. So each joint is short, shoved sideways off the one
   // under it, and wearing a spine cap nearly its own width.
   for(let k=0;k<count;k++){
    const r2=part(q,k+1)
    const step=.15+((r2>>>4)&3)*.025
    jx+=co*step+((r2>>>9)&3)*.03-.045;jy+=si*step+((r2>>>13)&3)*.03-.045
    const jh=h*(.17-k*.014)
    B(jx,jy,jz,.23,.23,jh,k%3===0?jtD:k%3===1?jtL:jt)              // one joint of the branch
    B(jx,jy,jz+jh-.08,.26,.26,.14,spine)                           //   the spine cap over the end of it
    B(jx+co*.15,jy+si*.15,jz+jh*.35,.14,.14,.13,spine)             //   a spine clump off one side
    B(jx-si*.14,jy+co*.14,jz+jh*.6,.12,.12,.11,spine)              //   and one off the other
    jz+=jh-.07
   }
   B(jx,jy,jz,.16,.16,.14,bud)                                     // the bud on the end of the branch
   if(br===0)B(jx,jy+.14,jz-.2,.2,.2,.16,driedJ)                   // a joint that died on the plant
  }
  // THE DROPPED JOINTS. They lie on the grit, inside the pan, which is what keeps them attached to
  // the model: a joint tossed out past the apron is a separate piece and nothing but
  // tools/connected.mjs would ever say so.
  for(let k=0;k<4;k++){
   const q=part(n,k+31),a=k*1.571+vary(q,2,.5)
   // ON A RING, not on a free jitter. A jitter about the middle drops half of them INSIDE the trunk,
   // where they are boxes nobody sees from any angle - six of them per plant, measured.
   const dx=Math.cos(a)*w*(.36+((q>>>9)&3)*.04),dy=Math.sin(a)*l*(.36+((q>>>13)&3)*.04)
   B(dx,dy,0,.24,.2,.16,k&1?driedJ:jtL)                            // a joint that fell off and rooted
   B(dx,dy,.14,.16,.14,.07,spine)                                  //   still carrying its spines
  }
  return true
 }

 // ===========================================================================================
 // DEAD SAGUARO. The ring of bleached wooden ribs a cactus leaves behind when the flesh rots off it,
 // the collapsed boot at the foot, and a rib or two lying in the sand.
 //
 // WHY THIS AND NOT ANOTHER PLANT. The desert's one tall thing was a green cactus, in quantity. This
 // stands in the same places and is its exact negative: white instead of green, hollow instead of
 // solid, and you can SEE THROUGH IT, which no other model out there does. Driving past a stand of
 // cacti with one dead one among them is the single cheapest way to make the stand look old.
 //
 // THE RIBS STAND IN A RING AND THE STUMP IS WHAT HOLDS THEM. Eight ribs 10 cm thick on a 30 cm ring
 // are 23 cm apart, which is further than two boxes that thin can reach each other; they are one
 // object because every one of them starts inside the collapsed stump at the base. Take the stump
 // out and this model is nine pieces.
 //
 // 8 colours: sand, three tones of bleached rib, the stump, the rotted mush inside it, the woodpecker
 // boot, and the lichen on the weather side.
 if(t==='deadSaguaro'){
  const n=seedAt(o)
  const sand=GRIT[(n>>>10)%3],rib='#e0d6b8',ribG='#bdb193',ribD='#9a8d72'
  const stump='#6b5a42',rot='#4e4335',boot='#c9a86a',lich='#8b9a52'
  B(0,0,-.08,w*1.5,l*1.5,.16,sand)                                 // the sand round it
  B(0,0,.04,w*.9,l*.9,.09,rot)                                     // the dark ring the flesh rotted into
  B(0,0,0,w*.62,l*.62,.4,stump)                                    // the collapsed stump at the foot
  B(vary(n,3,.1)*w,vary(n,7,.1)*l,.36,w*.44,l*.44,.14,rot)         //   and the mush left standing in it
  const RIBS=8
  let tall=0,tx=0,ty=0
  for(let k=0;k<RIBS;k++){
   const q=part(n,k+41),a=k*.785
   const co=Math.cos(a),si=Math.sin(a)
   const len=h*(k===(n%RIBS)?.94:.52+((q>>>4)&7)*.055)             // no two ribs the same length
   B(co*.3*w*.5,si*.3*w*.5,.04,.11,.11,len*.62,k%3===0?ribD:rib)   // the rib, out of the stump
   B(co*.46*w*.5,si*.46*w*.5,len*.56,.1,.1,len*.46,k%3===1?ribG:rib)  //   splaying out near the top
   if(len>tall){tall=len;tx=co*.46*w*.5;ty=si*.46*w*.5}
  }
  B(tx,ty,tall*.98,.14,.14,.1,ribG)                                // the weathered cap on the tallest rib
  B(0,0,h*.4,w*.5,.1,.1,ribD)                                      // a broken rib wedged across the others
  B(0,0,h*.42,.1,l*.5,.1,ribG)                                     //   and another across those
  B(w*.2,l*.1,h*.52,.3,.26,.3,boot)                                // the woodpecker boot lodged in the ribs
  B(w*.2+.17,l*.1,h*.6,.1,.14,.14,rot)                             //   with the hole in the face of it
  B(-w*.34,0,.1,.1,.1,h*.3,lich)                                   // lichen up the weather side
  B(w*.46,-l*.4,0,w*.7,.1,.1,ribD)                                 // a rib lying in the sand where it fell
  B(w*.2,-l*.5,0,.1,l*.5,.1,rib)                                   //   and one across it
  B(-w*.44,l*.4,0,.14,.14,.2,ribG)                                 // the stub of one snapped off short
  return true
 }

 // ===========================================================================================
 // BONE HEAP. A bleached skull and part of a ribcage, half drifted over with sand.
 //
 // It is small and it is WHITE, which is the point: at bonnet height, on sand, white is the one
 // colour that reads instantly, and the desert had nothing of it. It also says something no plant
 // can - that this is a place things do not get out of - which is worth a model on its own.
 //
 // THE EYE SOCKETS STAND PROUD OF THE SKULL, they are not sunk into it. A chunk mesh has no
 // subtraction, so a dark box set inside the cranium is a box you paid for and cannot see
 // (RENOVATION.md). They sit ON the front face, which reads as a socket because the face round them
 // is lighter.
 //
 // 8 colours: the scuffed sand, drift sand banked against the ribs, three tones of bone, the dark of
 // the sockets, the horn, and the dry stalk growing up through it.
 if(t==='boneHeap'){
  const n=seedAt(o)
  const scuff=GRIT[(n>>>12)%3],drift='#e8cb95'
  const bone='#efe7d2',boneS='#d6cbb0',boneD='#b5a98c',socket='#3b352c',horn='#c9b48a',stalk='#a8914f'
  B(0,0,-.06,w*1.1,l*1.2,.12,scuff)                                // the sand scuffed up round it
  B(-w*.3,0,0,w*.5,l*.6,.1,drift)                                  // the drift banked up one side
  // THE SKULL, lying on its side at one end
  const sx=-w*.26,sy=vary(n,2,.12)*l
  B(sx,sy,.04,.44,.38,.3,bone)                                     // the cranium
  B(sx+.3,sy,.04,.3,.24,.22,boneS)                                 //   the muzzle off the front of it
  B(sx+.46,sy,.04,.14,.18,.16,bone)                                //   and the nose on the end
  B(sx+.1,sy+.2,.14,.12,.08,.12,socket)                            // the eye socket, proud of the face
  B(sx+.1,sy-.2,.14,.12,.08,.12,socket)                            //   and the other one
  B(sx-.04,sy+.26,.3,.16,.16,.16,horn)                             // the horn base
  B(sx-.04,sy+.34,.42,.1,.3,.1,horn)                               //   and the horn curving off it
  B(sx-.04,sy-.26,.3,.16,.16,.14,horn)                             // the horn the other side, broken short
  B(sx+.26,sy-.1,.06,.34,.14,.11,boneD)                            // the jawbone, dropped on the drift
  // THE RIBCAGE, a curved row standing out of the sand. Each rib is placed off the row's own line,
  // and the row is drawn from the spine outwards, so the sand banked against it has something to
  // bank against.
  for(let k=0;k<6;k++){
   const q=part(n,k+53)
   const rx=-w*.06+k*w*.11+vary(q,2,.018)*w
   const rh=h*(.55+((q>>>4)&7)*.055)
   B(rx,vary(q,8,.1)*l+l*.1,.02,.1,.3,rh,k%3===0?boneD:bone)       // a rib standing out of the sand
   B(rx,-l*.14,.02,.1,.26,rh*.72,k%3===1?boneS:bone)               //   and its pair the other side
   B(rx,0,rh*.86,.12,.2,.1,boneS)                                  //   joined over the top
  }
  B(w*.22,0,0,w*.66,.14,.12,boneD)                                 // the spine along the bottom of them
  B(w*.52,0,0,.2,.26,.2,boneS)                                     // the pelvis at the end of it
  B(w*.46,l*.3,0,w*.34,.1,.09,bone)                                // a leg bone lying away from the body
  B(w*.6,l*.36,0,.14,.14,.1,boneD)                                //   with the hoof still on it
  B(-w*.06,-l*.3,0,.09,.09,h*.9,stalk)                             // a dry stalk come up through the ribs
  B(-w*.06,-l*.24,h*.7,.2,.14,.07,stalk)                           //   and the dead head on it
  return true
 }

 // ===========================================================================================
 // SAND RIPPLES. The corrugation the wind leaves across open sand, with the gravel pavement showing
 // through where it has scoured down to it.
 //
 // THE DESERT HAD NOTHING ON THE GROUND. Everything in it stood up off a flat sheet of painted sand,
 // so driving across country was driving across a page. This is the first thing out there you go
 // OVER rather than round, and it is seven metres across on purpose - a ripple field you can see one
 // of is not a ripple field.
 //
 // THE RIPPLES RUN ONE WAY, picked once per field off the hash. Wind-formed ripples are parallel -
 // that is what distinguishes them from a lumpy ground texture - so the whole field is either combed
 // along x or along y and never both. Nothing is drawn below the sheet: the scour is where the sheet
 // is ABSENT, because a chunk mesh cannot dig a hole and a hollow drawn inside the sheet would be a
 // box nobody ever sees (RENOVATION.md).
 //
 // 8 colours: two sands for the sheet, the shade in the troughs, the bleached crest, the gravel
 // pavement, a pebble, the dry grass tuft, and the pale animal tracks across it.
 if(t==='sandRipples'){
  const n=seedAt(o)
  const sand='#efd298',sandL='#fbe6b4',shade='#d9b376',crest='#fdf2cf'
  const grav='#b09468',peb='#8e7a5c',grass='#a89050',track='#c9a870'
  const ew=((n>>>3)&1)===0                                         // combed along x, or along y
  // THE SHEET, two overlapping plates so its outline is ragged rather than a rectangle - a square of
  // sand in the middle of open sand is the one thing that would give this away as a decal.
  B(0,0,-.06,w*.94,l*.9,.16,sand)
  B(vary(n,5,.1)*w,vary(n,9,.1)*l,-.04,w*.78,l*.98,.16,sandL)
  B(-w*.3,l*.32,.1,w*.3,l*.26,.07,shade)                           // the corner the wind has packed hard
  // THE GRAVEL PAVEMENT, standing on top of the sheet where the wind has stripped it. On top, not
  // inside: a patch drawn at the sheet's own level is buried in it.
  B(w*.24,-l*.22,.1,w*.3,l*.3,.08,grav)
  B(-w*.18,-l*.3,.1,w*.2,l*.18,.07,grav)
  for(let k=0;k<3;k++){
   const q=part(n,k+59)
   B(w*.24+vary(q,2,.22)*w,-l*.22+vary(q,7,.22)*l,.16,.18,.16,.12,peb)  // a pebble left on the pavement
  }
  // THE RIPPLES. Ten crests, none the same length, none evenly spaced, each with a bleached top.
  for(let k=0;k<10;k++){
   const q=part(n,k+71)
   const along=-.42+k*.094+vary(q,2,.02)
   const run=.5+((q>>>6)&7)*.055                                   // how far this crest reaches across
   const hgt=.1+((q>>>10)&3)*.035
   const cx=ew?vary(q,14,.1)*w:along*w
   const cy=ew?along*l:vary(q,14,.1)*l
   B(cx,cy,.08,ew?w*run:.2,ew?.2:l*run,hgt,shade)                  // the ripple itself
   B(cx,cy,.08+hgt-.03,ew?w*run*.8:.12,ew?.12:l*run*.8,.06,crest)  //   and the bleached crest of it
  }
  // A LINE OF TRACKS, and they go in the TROUGHS between the crests. Laid across the field at a
  // height of their own they land inside a ripple, which is twenty centimetres thick and a metre
  // longer than the track - fourteen boxes sealed inside the sand, measured (RENOVATION.md).
  for(let k=0;k<4;k++){
   const q=part(n,k+83),gap=-.37+k*.188                            // halfway between two crests
   // across the crests: when they are combed along x the prints step in y, and the other way round.
   // They also keep off the gravel pavement, which is the other thing on this field tall enough to
   // swallow them.
   const tx=ew?-w*.38:gap*w+vary(q,2,.02)*w
   const ty=ew?gap*l+vary(q,2,.02)*l:l*.34
   B(tx,ty,.12,.15,.13,.07,track)                                  // one print in the trough
  }
  B(w*.34,l*.3,.06,.22,.2,.34,grass)                             // a tuft of dry grass at one end
  B(w*.34,l*.3,.34,.4,.1,.05,grass)                                //   with one blade bent over by the wind
  B(w*.3,l*.3,.13,.5,.1,.04,track)                                 // the arc it has scribed in the sand
  return true
 }

 // ===========================================================================================
 // SALT CRUST. A cracked pan of salt: white plates with their edges pushed up against each other,
 // dark mud showing in the cracks between them, and brine still standing in one of them.
 //
 // THE CRACKS ARE GAPS, NOT BOXES. This is the fault RENOVATION.md spends a paragraph on and it is
 // the whole design of this model: the mud is the floor, the plates stand ON the floor with real
 // space between them, and the mud shows through because nothing is drawn over it. A dark box laid
 // into the plates at the same height would be invisible from every angle - eight draw calls for a
 // crack nobody sees.
 //
 // 9 colours: two muds, three tones of crust, the bright pushed-up rim, the brine, a pebble and a
 // bleached stick. (It is the one model here that wants nine: a salt pan is monochrome and the only
 // thing that stops it reading as one white sheet is having three whites and two browns in it.)
 if(t==='saltCrust'){
  const n=seedAt(o)
  const mud='#8a7554',mudD='#6b5a40',cr='#f5f1e2',crC='#e4dcc4',crG='#cdc4ad'
  const rim='#fffdf4',brine='#9fd4d8',peb='#8e7a5c',stick='#b9a479'
  B(0,0,-.05,w*.96,l*.92,.13,mud)                                  // the mud floor the crust lies on
  B(vary(n,4,.08)*w,vary(n,8,.08)*l,-.04,w*.8,l*.98,.12,mudD)      //   wetter and darker to one side
  // THE PLATES. A loose three-by-three, each one shrunk off its cell so the cracks between them are
  // real space, each shoved a little off centre and none the same size.
  let bx=0,by=0,bz=0
  for(let k=0;k<9;k++){
   const q=part(n,k+97)
   const cu=(k%3-1)*w*.28,cv=(Math.floor(k/3)-1)*l*.28
   const px=cu+vary(q,2,.05)*w,py=cv+vary(q,6,.05)*l
   const pw=w*(.19+((q>>>10)&3)*.013),pl=l*(.19+((q>>>13)&3)*.013)
   const ph=.08+((q>>>16)&3)*.02
   if(k===4){bx=px;by=py;bz=ph}                                    // the middle plate is the wet one
   B(px,py,.07,pw,pl,ph,k%3===0?crG:k%3===1?crC:cr)                // the plate
   // THE RIM, pushed up where this plate meets the next. On the plate's own edge, off the plate's
   // own width - a rim rung at a fraction of w stands clear of a plate that came out narrow.
   const side=((q>>>19)&1)?1:-1
   B(px+side*pw*.5,py,.07+ph-.02,.1,pl*.9,.13,rim)
   B(px,py+side*pl*.5,.07+ph-.02,pw*.9,.1,.11,rim)
   if(k===2||k===6)B(px+pw*.3,py,.07+ph,pw*.4,pl*.4,.16,crG)       // a shard tipped up on its neighbour
  }
  // THE BRINE GOES IN A CRACK, standing on the mud between two plates - the one place on a salt pan
  // where water is. Drawn at a plate's own level it is a box inside that plate; drawn on top of one
  // it is a puddle on a hill. The gap between the middle column and the next is 8 cm of mud wide.
  B(w*.15,by*.2,.08,w*.06,l*.46,.035,brine)                        // brine standing in the crack
  B(-w*.14,-l*.14,.08,w*.46,l*.05,.03,brine)                       //   and the last of it in the cross crack
  // and the loose things, out in the margin between the plates and the edge of the pan
  B(-w*.43,-l*.12,.06,.2,.18,.12,peb)                              // a pebble the crust has grown round
  B(w*.42,l*.2,.06,.16,.14,.1,peb)                                 //   and another
  B(w*.04,-l*.45,.06,w*.3,.09,.07,stick)                           // a bleached stick lying across the pan
  B(w*.2,-l*.42,.06,.09,l*.12,.06,stick)                           //   snapped, with the end turned up
  B(-w*.2,l*.45,.06,w*.16,l*.08,.1,crC)                            // a curl of dried mud off the edge
  return true
 }

 // ===========================================================================================
 // WASH STONES. The cobble bed of a watercourse that is dry eleven months a year - stones sorted by
 // size, gravel banks either side, and a sand bar on the inside of the bend.
 //
 // A LINE ACROSS THE GROUND, which is a shape the desert did not have: everything else out there is
 // a dot (a plant, a rock) or a field. Driving along one of these is following something.
 //
 // THE CHANNEL IS NOT DUG, IT IS THE GAP BETWEEN THE BANKS. The banks stand 22 cm above the ground
 // and the bed sits at ground level, so the channel reads as lower without a single box below the
 // surface - which is the only way a chunk mesh can do it (RENOVATION.md: "a hole is dug downwards
 // and a model is not").
 //
 // THE STONES ARE SORTED, which is the thing that makes a dry riverbed read as water-worked rather
 // than as scattered rubble: the big ones sit against the outside of the bend where the current
 // dropped them, the small ones down the middle.
 //
 // 9 colours: the bed gravel, three cobbles (grey, dark and bleached), the red cobble that came from
 // the canyon upstream, the sand bar, the driftwood, the dry grass in its lee, and the water stain
 // along the bank. (Nine, because a bed of stones that is three greys is a bed of gravel.)
 if(t==='washStones'){
  const n=seedAt(o)
  const bed='#9c8a6c',cob='#8d8679',cobD='#6d6659',cobP='#cfc6ae',cobR='#a8653f'
  const bar='#efd298',drift='#b09e7e',grass='#9c8a48',stain='#6a5a46'
  const bend=((n>>>5)&1)?1:-1                                      // which way the channel swings
  B(0,0,-.04,w*.96,l*.62,.1,bed)                                   // the bed itself, down the middle
  B(vary(n,3,.1)*w,bend*l*.1,-.03,w*.78,l*.5,.1,bed)               //   and the deeper part of it, offset
  // THE BANKS. Two each side so the line is not straight - a dead straight watercourse is a ditch.
  for(const side of [-1,1])for(let k=0;k<2;k++){
   const q=part(n,k*2+side+107)
   B((-.24+k*.48)*w,side*l*(.36+vary(q,2,.05)),0,w*.5,l*.18,.16+((q>>>8)&3)*.03,bed)
  }
  B(0,bend*l*.27,.02,w*.8,.09,.11,stain)                           // the waterline stain along the cut bank
  // THE COBBLES, sorted: k counts up and the stones get smaller as it does, and the big ones are
  // pushed out to the outside of the bend.
  for(let k=0;k<9;k++){
   const q=part(n,k+113)
   const big=1-k/11
   const cw=.3+big*.42,cl=cw*(.76+((q>>>4)&3)*.07),ch=h*(.36+big*.58)
   const cx=(-.42+k*.1)*w+vary(q,8,.04)*w
   const cy=bend*l*(.26*big)+vary(q,12,.14)*l
   B(cx,cy,0,cw,cl,ch,k%4===0?cobD:k%4===1?cobP:k%4===2?cobR:cob)  // a water-rounded cobble
   B(cx,cy,ch-.05,cw*.7,cl*.7,.08,k%3===0?cobP:cob)                //   with its top worn flat
  }
  B(-w*.14,-bend*l*.16,.04,w*.3,l*.24,.07,bar)                     // the sand bar on the inside of the bend
  B(w*.1,-bend*l*.2,.04,w*.2,l*.16,.06,bar)                        //   and the tail of it downstream
  B(w*.06,bend*l*.06,.32,w*.34,.12,.1,drift)                       // a log lodged across two stones
  B(w*.2,bend*l*.1,.3,.12,l*.14,.09,drift)                         //   with the branch still on it
  B(-w*.42,-bend*l*.2,.06,.2,.18,.28,grass)                        // dry grass in the lee of the bank
  B(-w*.42,-bend*l*.2,.3,.34,.1,.05,grass)                         //   bent downstream by the last flood
  return true
 }

 return false
}
