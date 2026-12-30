// The high country - part of the "nature" category in city/catalogue.js (rank 2). Ten NEW models
// rather than a renovation: nothing in here was drawn anywhere before.
//
// The models this file is responsible for:
// krummholz windSlab moraine snowFence rimeBoulder marmotBurrow iceFall snowBridge avalancheCone
// glacierSnout
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so work on the models could only ever be done by one agent at a time. They live one
// group to a file now, and a new group gets a new file for the same reason: the model chain in
// city/models.js asks each function in turn and the FIRST to say yes wins, so two files claiming one
// type name means one of them silently never draws again - no error, nothing wrong-looking in the
// diff. tools/modelsplit.mjs and tools/typenames.mjs are what catch that.
//
// HOW A FILE CLAIMS ITS TYPES. Export one `<name>Model(m,o)`, add it to the CATEGORY list in
// city/models.js (one line, alongside the import), and answer `true` for the types you draw and
// `false` for everything else. A type nobody PLACES is a different failure and tools/catalogue.mjs
// reports it, so a new model is not finished until some generator puts one in the world. These ten
// are placed by city/alpine.js, above the treeline, in every region that has ground that high.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// ---------------------------------------------------------------------------------------------
// WHAT MADE THESE TEN HARD, AND IT IS NOT THE SHAPES.
//
// 1. THE GROUND UP HERE IS WHITE. city/third.js lays the cover on as
//    `mix(colour, vec3(.93,.955,.99)*vColor, snow)`, and vColor carries only the slope shading - so
//    above the snow line the ground a model stands on is a pale blue-white between about #edf4fd lit
//    and #a9afb6 in shadow. RENOVATION.md's coastal lesson in one line: five models dissolved into
//    the sand because they were within a few per cent of it. So NOTHING here is massed in white.
//    Every one of the ten is built out of dark rock, weathered timber, earth, lichen, dirty avalanche
//    snow or saturated ice, and the bright whites (SNOW, RIME) are CAPS and fillets on top of
//    something dark - which is also what snow actually does. The only model whose body is pale is the
//    wind slab, and the thing you read on it is the shadow wall of its own fracture crown.
//
// 2. EIGHT MODELS ALREADY LIVE IN THE SNOW - snowpine, snowDrift, cairn, frozenPool, icerock,
//    woodpile, hut, sled - and the test for an eleventh is whether a player could tell it apart
//    while DRIVING. So each of these ten reads as a different silhouette and a different colour
//    mass: a dark green mat lying down (krummholz), a pale plate with a shadow line across it
//    (windSlab), a brown rubble ridge (moraine), a row of dark verticals (snowFence), a dark rock
//    with a white bristle down one side (rimeBoulder), a fan of brown earth with a black hole in it
//    (marmotBurrow), a blue vertical curtain (iceFall), a white deck with a black hole at one end
//    (snowBridge), a dirty grey heap with timber spars out of it (avalancheCone), and a banded ice
//    cliff with a black arch at its foot (glacierSnout).
//
// 3. A FLAT MODEL IS A DOORMAT. The camera looks down, so what reaches the screen of a low model is
//    its PLAN, and relief is not decoration on these - it IS the model. The wind slab's crown wall
//    stands 0.42 m proud of its own bed; the burrow's lookout slab 0.5 m; the snow bridge's deck
//    0.55 m over the floor of its gully. Anything less and all three are painted rectangles.
import {mix} from './region.js'

// ---------------------------------------------------------------------------------------------
// THE COLOURS. Grouped by what they are rather than by which model uses them, because the thing that
// makes six agents' work look like one game is that the rock in one model is the rock in the next.
// Never shade a face by hand - the Mesher darkens a box's sides for you, which is why a flat-coloured
// box still reads as three dimensional and a hand-shaded one reads as dirty (RENOVATION.md rule 3).
//
// THE ROCK, frost-shattered: up here stone splits along its beds every winter, so it is angular
// blocks with their corners still on and never a rounded lump. Two families, so two of anything on
// one shoulder are not cut out of the same quarry.
const ROCK={
 slate:{body:'#5b5f6b',dark:'#3c3f49',band:'#767b8a',cap:'#8f94a3'},
 grit :{body:'#7a7265',dark:'#554f46',band:'#948a7b',cap:'#a89d8b'},
}
// THE WHITES, and there are four of them on purpose. Snow in sun, snow in its own shadow (blue,
// because the sky is the only thing lighting it), rime frozen onto a windward face (nearly grey),
// and the hard scoured crust the wind leaves.
const SNOW='#f2f7fc',SHADE='#9fb9d2',RIME='#dfe8ef',CRUST='#c3d3e1'
// THE ICE AND WHAT IS UNDER IT. Lake and glacier ice is the one genuinely saturated colour in a snow
// field; the water behind it is nearly black.
const ICE='#6fb0c8',ICEPALE='#c6e2ec',ICEDEEP='#2f7f9e',VOID='#152934'
// THE LIVING AND THE DEAD. Treeline conifer is almost black-green; what the wind kills goes silver.
const NEEDLE='#2f4a33',SPRIG='#5c7a3d',SILVER='#b0a899',BARK='#4a3726',CONE='#6b4455',LICHEN='#9bb04a',
 HERB='#7d8f46',HAY='#b39a5c'
// THE EARTH, which is the thing there is least of up here and so the thing that reads hardest
// against the snow.
const EARTH='#5b4530',SPOIL='#7a6044',TILL='#6e6354',FLOUR='#a79c8a',GRIT='#4d4a44'
// WHAT SOMEBODY BUILT, and what an avalanche carries down with it.
const POST='#6a5338',PALING='#9a8b74',WIRE='#4b4f55',TIMBER='#8a6a46',PEELED='#b9a383',
 DIRTY='#bcbdb6',GREYSNOW='#9aa3a6'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all.
const hashOf=o=>mix(17,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
// A FRESH 32-BIT HASH FOR EVERY PART, and this is the trap RENOVATION.md calls "a hash runs out of
// bits" dealt with by construction rather than by counting. Reading bit k of ONE hash works until a
// model has more nameable parts than a hash has bits - JavaScript shifts modulo 32, so the eleventh
// part asking for bit 35 silently gets bit 3 again and two parts move together for ever. So every
// part index is re-mixed into a hash of its own, and a model may have as many parts as it likes.
const sub=(n,k)=>mix(n,k*7+101,k*13+37)
const vary=(n,k,amp)=>((((sub(n,k)>>>5)&255)/255)-.5)*2*amp      // signed, in [-amp,amp]
const span=(n,k,lo,hi)=>lo+(((sub(n,k)>>>7)&255)/255)*(hi-lo)    // somewhere in [lo,hi]
const pick=(n,k,m)=>(sub(n,k)>>>9)%m                             // one of m

// WHICH SIDE OF THE BODY A PART IS ON. The 2D city paints in call order, so a part on the far side
// has to go down BEFORE the mass that hides it and one on the near side AFTER. (0,0) means "sitting
// on top", which always goes after. In 3D there is no canvas, every part draws once and the depth
// buffer sorts them - which is why this reads `!m.c` first.
const after=(m,nx,ny)=>!m.c||(!nx&&!ny)||nx*m.ax+ny*m.ay>0
const around=(m,core,...parts)=>{
 for(const p of parts)if(!after(m,p[0],p[1]))p[2]()
 core()
 for(const p of parts)if(after(m,p[0],p[1]))p[2]()
}

// FOUR ORIENTATIONS, NOT EIGHT BEARINGS, for anything the wind decides. A bearing between two axes
// is not a FACE: a part placed at the cosine of a diagonal, on a block whose faces are axis aligned,
// lands INSIDE the block - which is the buried-box trap in its quietest form, and it cost this file
// a rewrite. Found by the detector described at the bottom of this header, not by looking. So the
// wind picks one of four faces, and everything standing on the body is placed in that face's own
// coordinates: `along` runs downwind, `across` runs along the face.
const windward=(n,k)=>{const q=pick(n,k,4);return q<2?[q?1:-1,0]:[0,q===2?1:-1]}

// WHERE THE TOP OF A STACK IS AT A GIVEN STATION. A block an avalanche carried, a stone the ice
// dropped, a boulder bedded in a moraine: each one sits ON a heap whose courses are hashed, so each
// has to be placed off the courses that were actually drawn and never off a fraction of h. Pinned to
// a constant it is buried on the tall variants and hovering on the short ones, and a box count
// agrees with either (RENOVATION.md: "a part pinned to a constant, on a thing whose shape varies,
// eventually springs from nothing").
const topAt=(C,x,y)=>{let z=0
 for(const c of C)if(Math.abs(x-c.x)<=c.w/2&&Math.abs(y-c.y)<=c.l/2)z=Math.max(z,c.z+c.th)
 return z}

// HOW A STACK IS SHARED OUT. Courses of unequal thickness that nonetheless add up to EXACTLY the
// height budget. Drawing k courses of a hashed thickness each and hoping is what put a glacier's
// crevasse and a moraine's perched blocks inside the ice above them: the stack overshot h by a fifth
// and swallowed everything that was meant to stand on top of it.
const shareOut=(n,k0,count,budget,lo,hi)=>{
 const fr=[];for(let k=0;k<count;k++)fr.push(span(n,k0+k,lo,hi))
 const sum=fr.reduce((a,b)=>a+b,0)
 return fr.map(f=>budget*f/sum)
}

export function nAlpineModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 if(t==='krummholz'){
  // KRUMMHOLZ is what a conifer becomes in the last twenty metres below the treeline: the leader is
  // killed by the wind every summer, so the tree stops going up and goes along instead, and ends as
  // a dense mat lying in the lee of its own root collar with one surviving branch flagged downwind.
  // It is the opposite silhouette to a snowpine, which is the point of having it.
  //
  // Parts: the wind-scoured earth pad it grows out of, the twisted root collar, three ground-hugging
  // limbs trailing downwind and stepping down as they go, three tiers of needle cushion each
  // narrower and offset further into the lee, two dead silver spars pointing into the wind, the one
  // upright flag leader with its needles on the lee side only, a cone cluster under the flag, the
  // snow caught behind the mat, the scoured crust on the windward edge, the stone the mat has grown
  // around, and the needle litter skirt.
  const n=hashOf(o)
  // THE WIND, as one of four faces, and then everything that depends on the wind is placed in that
  // face's own coordinates rather than at a hand-picked corner - which is what stops two parts
  // landing on top of each other when the hash turns the mat round.
  const [fx,fy]=windward(n,1),L=fx?w:l,C=fx?l:w,sg=fx||fy
  const P=(a,c)=>fx?[sg*a,c]:[c,sg*a]                             // a point: downwind, then across
  const Z=(a,c)=>fx?[a,c]:[c,a]                                   // a size, the same way round
  const matH=h*.56,padTop=.06
  // THE CUSHION IS WORKED OUT BEFORE ANYTHING IS DRAWN, because the limbs, the spars, the litter and
  // the drift are all placed off the mat's own outside. Each tier is narrower AND shorter AND further
  // into the lee than the one under it, so the mat reads as a mat and not as a stack of plates - the
  // mistake the snow drift nearly shipped with (city/models-groundcover.js).
  const T=[0,1,2].map(k=>{
   const [tx,ty]=P(L*(k*.08)+vary(n,k+11,L*.03),vary(n,k+14,C*.03))
   // THE MAT DOES NOT FILL THE BOX, and that is deliberate rather than timid: the drift behind it has
   // to be able to stand OUTSIDE the cushion, and with the tiers at .76 of the length the lee edge of
   // the bottom tier reached .44 of it - so the drift and its snow cap were inside the cushion with
   // two centimetres showing, which the detector called buried and a photograph would not have.
   const [tw,tl]=Z(L*(.68-k*.12),C*(.72-k*.12))
   return {x:tx,y:ty,w:tw,l:tl,z:padTop+k*matH*.25,th:matH*(.52-k*.08)}
  })
  const core=()=>{
   B(0,0,-.16,w*.86,l*.86,.22,EARTH)                              // the wind-scoured earth pad
   const [cx,cy]=P(-L*.3,0),[cw2,cl2]=Z(L*.26,C*.3)
   B(cx,cy,.02,cw2,cl2,h*.5,BARK)                                 // the twisted root collar
   for(let k=0;k<3;k++){const c=T[k];B(c.x,c.y,c.z,c.w,c.l,c.th,k===1?SPRIG:NEEDLE)}
  }
  around(m,core,
   // the three limbs trailing along the ground, each one LONGER than the tiers above it so its ends
   // stand out of the mat instead of inside it, and each a little thicker than the last
   ...[0,1,2].map(k=>{
    const [ex,ey]=P(vary(n,k+17,L*.02),(k-1)*C*.24),[ew,el]=Z(L*.94,C*.2)
    return [fx,fy,()=>B(ex,ey,0,ew,el,.13+k*.025,NEEDLE)]
   }),
   // THE TWO DEAD SPARS, out of the TOP OF THE ROOT COLLAR and pointing into the wind. The first
   // version had them at the top of a cushion tier, which is where a dead branch would be - and the
   // buried-box detector found both of them inside the collar, which is 5 cm thinner than the spar is
   // long. A part belongs to the face it sits on: these sit on the collar, so they are placed off the
   // collar's own top.
   [-fx,-fy,()=>{
    const ct=.02+h*.5
    const [s1x,s1y]=P(-L*.26,vary(n,21,C*.1)),[s1w,s1l]=Z(L*.34,.1)
    B(s1x,s1y,ct-.06,s1w,s1l,.09,SILVER)
    const [s2x,s2y]=P(-L*.2,vary(n,22,C*.14)),[s2w,s2l]=Z(L*.26,.09)
    B(s2x,s2y,ct+.04,s2w,s2l,.08,SILVER)
   }],
   // the one leader that survived, the needles it carries on its lee side only, and the cones - hung
   // off the flag's own side face, because a cone at a fraction of h is a cone inside the foliage
   [0,0,()=>{
    const [stx,sty]=P(L*.04,0)
    B(stx,sty,.2,.16,.16,h*.78-.2,BARK)
    const [gx,gy]=P(L*.14,0),[gw,gl]=Z(L*.3,C*.3)
    B(gx,gy,h*.46,gw,gl,h*.3,NEEDLE)
    const [tx2,ty2]=P(L*.16,0),[tw2,tl2]=Z(L*.2,C*.2)
    B(tx2,ty2,h*.76,tw2,tl2,h*.24,SPRIG)
    const [kx,ky]=P(L*.14,C*.22*(pick(n,23,2)?1:-1))
    B(kx,ky,h*.56,.18,.18,.16,CONE)
   }],
   // the snow caught in the lee of the mat, past the last tier's outside edge, and the cap on top of
   // it placed at the drift's own height rather than at a constant
   [fx,fy,()=>{
    const dh=span(n,31,.26,.38),[dx,dy]=P(L*.42,vary(n,32,C*.04)),[dw,dl]=Z(L*.16,C*.5)
    B(dx,dy,-.05,dw,dl,dh,SHADE)
    const [sx2,sy2]=P(L*.4,0),[sw2,sl2]=Z(L*.12,C*.34)
    B(sx2,sy2,-.05+dh,sw2,sl2,.09,SNOW)
   }],
   // the hard crust the wind leaves on the windward edge, outside the cushion
   [-fx,-fy,()=>{const [cx2,cy2]=P(-L*.4,0),[cw3,cl3]=Z(L*.18,C*.36);B(cx2,cy2,-.07,cw3,cl3,.14,CRUST)}],
   // the stone the mat grew round, standing out of one of its side faces
   [fy,fx,()=>{const [rx,ry]=P(-L*.1,C*.42*sg),[rw,rl]=Z(L*.2,C*.14)
    B(rx,ry,-.02,rw,rl,span(n,34,.22,.34),ROCK[pick(n,2,2)?'slate':'grit'].body)}],
   // and the needle litter, a skirt wider than the mat that drops it
   [0,0,()=>B(0,0,.04,w*.94,l*.9,.06,BARK)])
  return true
 }

 if(t==='windSlab'){
  // A WIND SLAB is a plate of snow the wind packs hard on a lee slope, and what makes one worth
  // driving past is the day it FRACTURES: a clean wall across the slope with the whole winter's
  // layers showing in its face, the plate standing proud behind it, and the block that pulled off
  // lying on the scoured bed below. The thing you read from a car is the shadow line of that crown.
  //
  // Parts: the scoured bed under it, the slab in two steps, the crown wall in three strata bands,
  // the crown's overhanging lip, the two flank walls where the fracture ran round the sides, the
  // block that pulled away and two smaller ones below it, three sastrugi ribs across the slab, the
  // patch where the wind got under it and the gravel shows through, and the rock horn it fractured
  // from.
  const n=hashOf(o)
  const d=pick(n,1,2)?1:-1                                        // which way the slope falls
  const bed=.1,slabH=Math.max(.3,h-bed-.08)                       // the plate's own thickness
  const crownY=d*l*.1
  const core=()=>{
   B(0,0,-.08,w*.94,l*.9,bed+.08,CRUST)                           // the scoured bed
   // the slab, in two steps rather than one plate - a step is a box and a smooth join is a curve
   B(vary(n,2,w*.04),crownY-d*l*.2,bed,w*.82,l*.46,slabH,ICEPALE)
   B(vary(n,3,w*.05),crownY-d*l*.36,bed,w*.66,l*.3,slabH*.78,SNOW)
  }
  around(m,core,
   // THE CROWN WALL, and it is built on the FACE the slab presents rather than at a fraction of l:
   // three strata bands stacked up the face, each one standing a little proud of the slab so the
   // wall is outside the plate and not sealed inside it. The dark band is the dust layer that fell
   // in the autumn and is the reason the whole thing slid.
   [0,d,()=>{
    const fy=crownY+d*.06
    // THE BANDS ARE THICK ENOUGH TO READ. The first version gave the dust layer .16 of the crown
    // and the whole wall came out as a white plate with a grey hairline in the catalogue, which is a
    // doormat with a stripe painted on it. The dark layer that made the slab slide is the thing a
    // player sees, so it gets a quarter of the face and the shadow band under it is deeper.
    B(0,fy,bed,w*.84,.16,slabH*.38,SHADE)                         // the lower band, in its own shadow
    B(vary(n,5,w*.03),fy+d*.03,bed+slabH*.38,w*.86,.2,Math.max(.08,slabH*.26),GRIT)  // the dust layer
    B(0,fy,bed+slabH*.6,w*.82,.14,slabH*.4,CRUST)                 // the hard upper band
    B(vary(n,6,w*.04),fy+d*.08,bed+slabH*.94,w*.72,.26,.08,SNOW)  // and the lip, overhanging it
   }],
   // the flanks, where the fracture ran round the sides of the plate
   ...[-1,1].map(s=>[s,0,()=>B(s*w*.42,crownY-d*l*.14,bed,.13,l*.4,slabH*span(n,s>0?7:8,.7,.95),SHADE)]),
   // the block that pulled off, lying tipped on the bed below the crown, and two smaller ones
   [0,d,()=>{
    B(vary(n,9,w*.14),crownY+d*l*.3,bed*.4,w*.4,l*.22,slabH*.82,ICEPALE)
    B(-w*.3+vary(n,10,w*.1),crownY+d*l*.24,bed*.3,w*.2,l*.14,slabH*.5,CRUST)
    B(w*.31,crownY+d*l*.38,bed*.3,w*.17,l*.12,slabH*.4,SNOW)
   }],
   // three sastrugi ribs on the slab's top, each at its own angle, standing on the plate
   [0,0,()=>{for(let k=0;k<3;k++)
    B(vary(n,k+12,w*.22),crownY-d*l*(.2+k*.08),bed+slabH,w*span(n,k+15,.4,.66),.1,.06+.03*(k&1),SNOW)}],
   // where the wind got under the plate and took it back to the gravel
   [0,-d,()=>B(w*.22+vary(n,18,w*.1),crownY-d*l*.42,bed-.02,w*.3,l*.2,.09,GRIT)],
   // and the rock horn the slab fractured away from
   [-1,-d,()=>B(-w*.34,crownY-d*l*.38,bed-.04,w*.18,l*.14,slabH*1.1,ROCK.slate.dark)])
  return true
 }

 if(t==='moraine'){
  // A LATERAL MORAINE is the bank of rubble a glacier pushes up along its own flank, and the one
  // thing that tells it from any other heap of stone is that it is UNSORTED: boulders, cobbles and
  // grit all mixed together with no bedding and no sorting by size, because ice does not sort what
  // it carries. So the stones on it are deliberately seven different sizes. The crest is blown clear
  // of snow and the outer flank keeps it, which is what gives the ridge its stripe.
  //
  // Parts: three courses of packed till stepping along the ridge, seven stones of seven sizes bedded
  // into it, two perched blocks at the crest, the till matrix showing between them, the scree apron
  // off the steep inner face, the snow lying on the outer flank only, and the smear of glacial flour
  // at the toe.
  const n=hashOf(o)
  const r=ROCK[pick(n,1,2)?'slate':'grit'],d=pick(n,2,2)?1:-1     // which side the ice was on
  // THE RIDGE IS WORKED OUT BEFORE ANYTHING IS DRAWN, and its courses are shared out so they add up
  // to exactly the height the item claims. Drawn as three hashed thicknesses and hoped for, the stack
  // overshot h by a fifth and every stone meant to sit on the crest was inside the course above it -
  // twelve buried boxes, every count green.
  const C=[],th=shareOut(n,3,3,h*.72,.26,.4)
  for(let k=0,z=-.14;k<3;k++){
   const [cx,cy]=[vary(n,k+6,w*.03),d*l*.06*k+vary(n,k+9,l*.06)]
   C.push({x:cx,y:cy,w:w*(.96-k*.13),l:l*(.9-k*.16),z,th:th[k]})
   z+=th[k]
  }
  const crest=C[2].z+C[2].th
  const core=()=>{
   for(let k=0;k<3;k++){const c=C[k];B(c.x,c.y,c.z,c.w,c.l,c.th+.04,k===1?TILL:r.dark)}
   B(vary(n,12,w*.05),d*l*.1,crest-.02,w*.5,l*.5,Math.max(.08,h*.12),TILL)   // the matrix at the crest
  }
  const parts=[]
  // SEVEN STONES, SEVEN SIZES, which is the whole of what makes a moraine a moraine: ice does not
  // sort what it carries. Each one is bedded a quarter of its own depth into whatever course it
  // stands on - read from the courses with topAt() rather than from a fraction of h, so a stone on
  // the flank beds into the flank and a stone on the crest beds into the crest.
  for(let k=0;k<7;k++){
   const sx=(k-3)/3.4*w*.4+vary(n,k+20,w*.05)
   const sy=d*l*(.06+((k*5)%3)*.14)+vary(n,k+30,l*.05)
   const sz=h*(.2+((k*3)%4)*.1)
   const z0=topAt(C,sx,sy)-sz*.24
   parts.push([Math.sign(sx)||1,Math.sign(sy)||d,()=>B(sx,sy,z0,sz*.9,sz*.78,sz,k%3===0?r.band:k%3===1?r.body:r.cap)])
  }
  parts.push(
   // THE TWO PERCHED BLOCKS, one on each shoulder of the ridge rather than both on the crest - and
   // that is the detector's doing, not taste. On the crest they stood exactly where the stones do,
   // and the biggest stone spent five positions in nine inside the block perched over it. The ends
   // of the ridge are the one part of the crest line no stone station reaches.
   ...[-1,1].map(s2=>[s2,0,()=>{
    const bx=s2*w*.44,by=d*l*.1+vary(n,s2>0?40:41,l*.06)
    B(bx,by,topAt(C,bx,by)-.04,w*.12,l*.42,h*(s2>0?.3:.24),s2>0?r.cap:r.band)
   }]),
   // the scree apron off the steep inner face - an ellipse round the real footprint, never one
   // radius off both axes (RENOVATION.md: the lava tube's chips thrown out into the open ash)
   [0,-d,()=>{
    B(vary(n,42,w*.1),-d*l*.46,-.1,w*.76,l*.3,.16,GRIT)
    B(-w*.24,-d*l*.42,-.06,w*.3,l*.22,.22,r.dark)
   }],
   // the snow on the outer flank only, in two depths, the brighter one at the drift's own height -
   // snow on every side of a ridge is snow that has never been blown anywhere
   [0,d,()=>{
    const dh=span(n,44,.2,.34)
    B(vary(n,43,w*.08),d*l*.48,-.09,w*.8,l*.3,dh,SHADE)
    B(vary(n,45,w*.1),d*l*.46,-.09+dh,w*.5,l*.18,.09,SNOW)
   }],
   // and the glacial flour at the toe, which is rock ground to powder and the colour of nothing else
   [0,-d,()=>B(w*.1,-d*l*.56,-.12,w*.6,l*.18,.1,FLOUR)],
   // lichen on the sheltered end of the ridge, standing out past the bottom course
   [1,0,()=>B(w*.5,d*l*.1,.06,w*.12,l*.3,h*.3,LICHEN)])
  around(m,core,...parts)
  return true
 }

 if(t==='snowFence'){
  // A SNOW FENCE is not a fence: it is a machine for making a drift. Slatted, with the gaps as wide
  // as the palings, set well upwind of whatever is being protected, and the whole point of it is the
  // long tail of snow banked in its lee - so the drift is as much a part of this model as the
  // timber. Read from a car it is a row of dark verticals on white ground, which is the most legible
  // thing in this file.
  //
  // Parts: five posts each leaning its own way, a top and a bottom rail, nine palings with gaps
  // between them, the diagonal brace at one end, the wire along the top, the drift banked in the
  // lee, the scoured trough on the windward side, the paling that has come off and is lying in the
  // snow, and the snow sitting on the top rail.
  const n=hashOf(o)
  const d=pick(n,1,2)?1:-1                                        // which side the wind comes from
  // THE DRIFT IS INSIDE THE BOX, and that is the whole reason this item is 1.5 m deep for a fence
  // 14 cm thick. The first version ran the tail out to 1.65 m behind a fence claiming 0.8: measured,
  // it drew 3.9 times its own box at car height, which is past tools/sizes.mjs's ceiling of 3.6 and
  // is a bank you drive through. The drift is the model, so the item claims the drift.
  const line=-d*l*.3                                              // where the fence itself stands
  const railZ=h*.28,topZ=h*.86
  const core=()=>{
   // THE PALINGS, placed along the fence's own line rather than at fractions of w, so the gaps stay
   // gaps whatever width the item is given - and the gaps are half of it, because a solid fence makes
   // a scour and a slatted one makes a drift. Nine of them, none the same height, none upright.
   for(let k=0;k<9;k++){
    const px=(k-4)*w*.106+vary(n,k+10,w*.008)
    B(px,line+vary(n,k+20,.03),.02,w*.052,.07,h*span(n,k+30,.78,.98),k%3===1?SILVER:PALING)
   }
   B(0,line,railZ,w*.97,.1,.1,POST)                               // the bottom rail
   B(vary(n,2,w*.01),line,topZ,w*.97,.11,.11,POST)                // the top rail
  }
  // the drift's own wedges, worked out first because the paling that has come off is lying ON the
  // drift and has to be placed at the drift's height rather than at a constant
  const D=[0,1,2].map(k=>({y:line+d*(.35+k*.3),l:.5-k*.07,h:span(n,k+50,.3,.5)-k*.07}))
  around(m,core,
   // five posts, each leaning its own way - a fence line that is dead straight is a fence nobody built
   ...[0,1,2,3,4].map(k=>{
    const px=(k-2)*w*.23
    return [0,-d,()=>{
     const tilt=vary(n,k+40,.1)
     B(px,line+tilt*.4,-.18,.14,.15,h*span(n,k+45,.88,1)+.18,POST)
     B(px+tilt,line+tilt,h*.96,.17,.18,.07,SNOW)                  // the cap of snow on its top
    }]
   }),
   [0,0,()=>{
    // the brace at one end, and the wire strung along the top
    B(-w*.42,line+d*.14,0,.1,.3,h*.6,POST)
    B(0,line+vary(n,3,.03),topZ+.13,w*.95,.04,.04,WIRE)
   }],
   // THE DRIFT, which is the whole reason the fence is there: a long tail in the lee, deepest a
   // little way back from the palings and tapering away, with the hard crust where the wind rides
   // over the top of it.
   [0,d,()=>{for(let k=0;k<3;k++){const q=D[k]
    B(vary(n,k+4,w*.04),q.y,-.14,w*(.9-k*.14),q.l,q.h,k===0?SHADE:k===1?SNOW:CRUST)}}],
   // and the trough the wind scours out on the windward side of it
   [0,-d,()=>B(vary(n,9,w*.04),line-d*.26,-.16,w*.84,.3,.14,CRUST)],
   // the paling that has come off, lying on the drift where it fell
   [0,d,()=>B(w*(.12+vary(n,50,.1)),D[0].y,-.14+D[0].h,w*.3,.12,.06,SILVER)])
  return true
 }

 if(t==='rimeBoulder'){
  // RIME is not snow and it does not fall: it freezes out of cloud onto whatever the wind drives it
  // against, and it grows INTO the wind in flat feathers, so a rimed boulder has a bristle of plates
  // down one side and bare stone on the other three. That one-sidedness is the whole model, and it
  // is what tells this apart from `icerock` and from `boulder` at any distance.
  //
  // Parts: the scoured bedrock plinth it stands on, three unequal beds of stone, the frost split
  // through it and the half shoved off, the cap, five rime feathers stepping further out as they go
  // up the windward face, two plates curling off the windward edge of the cap, the fringe along the
  // top, the lichen on the sheltered side, the scoured gravel hollow at its foot, and the two chips
  // the frost has already taken off it.
  const n=hashOf(o)
  const r=ROCK[pick(n,1,2)?'slate':'grit']
  // THE WIND AS ONE OF FOUR FACES, for the reason set out at the top of this file: rime grows INTO
  // the wind, so every feather is bolted to one face of an axis-aligned block, and a feather placed
  // at the cosine of a diagonal is a feather inside the rock.
  const [fx,fy]=windward(n,2),L=fx?w:l,C=fx?l:w,sg=fx||fy
  const P=(a,c)=>fx?[sg*a,c]:[c,sg*a]
  const Z=(a,c)=>fx?[a,c]:[c,a]
  // the beds of stone, shared out so the cap lands exactly on h: a stack of three hashed beds plus a
  // cap is a boulder a fifth taller than the box it claims, every time
  const capH=Math.max(.16,h*.2),beds=shareOut(n,3,3,h-capH-.06,.2,.34)
  const shove=vary(n,9,w*.06)                                     // the frost split, and the shove it gave
  // THE BEDS ALTERNATE THEIR LONG AXIS. Three courses each narrower than the last on both axes is a
  // wedding cake, and seen large in the catalogue that is exactly what this was - a brown stepped
  // cone, which is the `boulder` and the `icerock` this file exists not to draw a third time. Stone
  // up here is SHATTERED along its beds, so one course is long one way and the next is long the
  // other, and the silhouette breaks.
  const BED=[]
  for(let k=0,z=.06;k<3;k++){
   const t=1-k*.06
   BED.push({x:shove*k,y:vary(n,k+12,l*.04),w:w*(k&1?.6:.86)*t,l:l*(k&1?.84:.58)*t,z,th:beds[k]})
   z+=beds[k]
  }
  const capZ=BED[2].z+BED[2].th
  const core=()=>{
   B(0,0,-.2,w*.9,l*.86,.3,r.dark)                                // the scoured plinth, bedded in
   for(let k=0;k<3;k++){const c=BED[k];B(c.x,c.y,c.z,c.w,c.l,c.th+.03,k&1?r.body:r.dark)}
   B(shove*3,vary(n,16,l*.04),capZ,w*.6,l*.58,capH,r.cap)
  }
  // THE WHOLE WINDWARD SIDE, bed by bed and then the cap, so a part can ask which course it is
  // bolted to rather than being told.
  const FACE=[...BED,{x:shove*3,y:vary(n,16,l*.04),w:w*.6,l:l*.58,z:capZ,th:capH}]
  // WHERE A PART ON THE WINDWARD FACE SITS: off the face of the course that is actually AT THAT
  // HEIGHT, plus the part's own half-depth so it stands clear of the stone rather than inside it.
  // Pinned to a fraction of w it is a feather on the face of the widest bed and inside every other
  // one; and given a height of its own without a station of its own, the top three feathers came out
  // five centimetres apart with twenty-nine centimetres of depth each - three boxes in the same
  // place, two of them invisible, and a box count of five either way.
  // AND IT TAKES THE COURSE'S OWN CENTRE, not just its width. Every bed here is shoved off the one
  // below it by the frost split, so a part placed at half a bed's width from the MODEL's centre is up
  // to nine centimetres inside the bed it is supposed to be growing on - the same fault RENOVATION.md
  // records about ring(): "if you ring a part, pass the part's centre".
  // AND IT TAKES THE WIDEST COURSE THE PART ACTUALLY CROSSES, not the one its FOOT stands in. A
  // feather is h*.13 tall and the courses are hashed, so a feather whose station lands on a bed
  // boundary is bolted to the bed BELOW it - and the beds alternate their long axis, so one course in
  // two is narrower than the one above. Bolted to the narrow one and crossing into the wide one, the
  // feather is inside the stone: that is exactly what tools/buried.mjs found at one position in
  // sixteen, a box already proud of the course it asked about. So courses() returns every course the
  // part's own BAND touches and onFace() stands off the widest of them, which is the only one that
  // can swallow it. Pass the part's height; a part given none is treated as standing in one course,
  // which is what the old behaviour was.
  const courseAt=z=>FACE.find(c=>z<c.z+c.th)||FACE[FACE.length-1]
  const widest=(z,th)=>{const hit=FACE.filter(c=>z<c.z+c.th&&z+th>c.z)
   return hit.length?hit.reduce((a,b)=>((fx?b.w:b.l)>(fx?a.w:a.l)?b:a)):courseAt(z)}
  const onFace=(z,out,dep,side=1,th=0)=>{const c=widest(z,th),off=sg*side*((fx?c.w:c.l)/2+out+dep/2)
   return fx?[c.x+off,c.y]:[c.x,c.y+off]}
  around(m,core,
   // FIVE RIME FEATHERS, each standing further out than the one below it, because the top of a rock
   // catches far more cloud than its foot does - which is what makes a rimed boulder one-sided.
   ...[0,1,2,3,4].map(k=>{
    const fz=h*(.06+k*.16),dep=.1+k*.03,fh=h*.13                  // its own station up the face
    // BROAD PLATES, not fingers. At .3 of the face they were invisible in the catalogue from any
    // angle but one, and a rimed boulder that reads as a plain stepped block is the `boulder` and the
    // `icerock` this file exists not to repeat. Rime really does grow as flat sheets across a face.
    const [fx2,fy2]=onFace(fz,.01,dep,1,fh),[fw,fl]=Z(dep,C*(.52-.04*k))
    return [fx,fy,()=>B(fx2,fy2,fz,fw,fl,fh,k&1?RIME:CRUST)]
   }),
   // the two plates curling off the windward edge of the cap, where it grows fastest of all
   [fx,fy,()=>{
    const pz=capZ+capH*.35,[px,py]=onFace(pz,.05,.2,1,.1),[pw,pl]=Z(.2,C*.24)
    B(px,py,pz,pw,pl,.1,RIME)
    const qz=capZ+capH*.72,[qx,qy]=onFace(qz,.07,.16,1,.07),[qw,ql]=Z(.16,C*.18)
    B(qx,qy,qz,qw,ql,.07,RIME)
   }],
   // AND THE RIME WRAPS THE SHOULDERS. The wind does not come from exactly one of four points, and
   // a model whose whole signature is on one face is a plain block from the other three - which is
   // what the catalogue showed when it was looked at large. Two plates on each cross face, at the
   // same stations as the feathers on the windward one, put rime on three sides of four.
   ...[-1,1].map(s2=>[fy*s2,fx*s2,()=>{
    const az=h*.3,bz=h*.56
    const ac=courseAt(az),bc=courseAt(bz)
    const ax=fx?ac.x:ac.x+s2*(ac.w/2+.07),ay=fx?ac.y+s2*(ac.l/2+.07):ac.y
    const bx2=fx?bc.x:bc.x+s2*(bc.w/2+.06),by2=fx?bc.y+s2*(bc.l/2+.06):bc.y
    B(ax,ay,az,...(fx?[L*.34,.14]:[.14,L*.34]),h*.1,CRUST)
    B(bx2,by2,bz,...(fx?[L*.26,.12]:[.12,L*.26]),h*.09,RIME)
   }]),
   // the fringe along the top of the cap, set to the windward side of it
   // the crust along the top, right across the cap - the one part of the rime that is seen from
   // above, which is the angle the player's camera actually has
   [0,0,()=>{const [gx,gy]=P(w*.06,0),[gw,gl]=Z(L*.42,C*.5);B(gx,gy,capZ+capH-.05,gw,gl,.08,RIME)}],
   // the lichen, on the SHELTERED face - never the face the rime is on, or it reads as moss on ice
   // THE LICHEN, on the SHELTERED face - never the face the rime is on, or it reads as moss on ice.
   // It is placed at its own station and on the other SIDE rather than by negating a point, because
   // negating ignores the bed's own centre. Written with a constant where the height should have been
   // it spent one position in nine inside the stone; tools/buried.mjs is what found that.
   [-fx,-fy,()=>{const lz=h*.34,[lx,ly]=onFace(lz,.02,.14,-1,.16)
    B(lx,ly,lz,...Z(.14,C*.22),.16,LICHEN)}],
   // the gravel hollow the wind has scoured out round its foot
   [0,0,()=>{const [hx,hy]=P(w*.18,0);B(hx,hy,-.22,w*.6,l*.56,.12,GRIT)}],
   // and the two chips the frost has already split off it
   [-1,-1,()=>B(-w*.42,-l*.36,-.06,w*.24,l*.2,span(n,20,.16,.26),r.band)],
   [1,1,()=>B(w*.4,l*.38,-.04,w*.2,l*.18,span(n,21,.12,.2),r.body)])
  return true
 }

 if(t==='marmotBurrow'){
  // A MARMOT BURROW is the one brown thing above the treeline, and that is why it is here: a fan of
  // excavated earth thrown out downhill, beaten bare, with a black hole under a flat rock at the top
  // of it. Everything else up here is white, grey or dark green.
  //
  // THE HOLE IS A GAP, NOT A BOX. A chunk mesh has no subtraction, so there is no drilling: the
  // throat is drawn UNDER the overhanging lookout slab with open air in front of it, which is the
  // only way a dark box is ever seen (RENOVATION.md: "a box sealed inside a bigger box is a part you
  // paid for and cannot see").
  //
  // Parts: the lookout slab and the block holding it up, the throat under it, the spoil fan in three
  // steps, the bolt hole and its own small fan, the beaten path between the two, three patches of
  // cropped herb, the latrine rock, three scattered stones, the cut stems drying on the slab, and
  // the snow still lying on the side nobody walks on.
  const n=hashOf(o)
  const r=ROCK[pick(n,1,2)?'slate':'grit'],d=pick(n,2,2)?1:-1     // which way the ground falls away
  const padTop=.04,slabX=-w*.26,slabZ=Math.max(.3,h*.56)
  const core=()=>{
   B(0,0,-.14,w*.9,l*.86,.18,EARTH)                               // the trodden ground it is dug in
   B(slabX-w*.06,vary(n,3,l*.04),.02,w*.26,l*.4,slabZ,r.dark)     // the block the slab rests on
   B(slabX,vary(n,4,l*.05),slabZ,w*.44,l*.52,Math.max(.14,h-slabZ-.04),r.cap)  // the lookout slab
  }
  // THE SPOIL FAN, worked out before anything is drawn, because the stones that came out of the hole
  // with the earth are lying ON it. Three steps, each wider and thinner than the last.
  const F=[0,1,2].map(k=>({x:w*(.02+k*.16),y:d*l*(.04+k*.06)+vary(n,k+8,l*.05),
   w:w*(.36+k*.1),l:l*(.4-k*.06),z:-.1+k*.02,th:span(n,k+11,.3,.42)-k*.1}))
  around(m,core,
   // THE THROAT, under the slab's overhang with open air in front of it. A chunk mesh has no
   // subtraction, so a hole is made by NOT DRAWING what is over it: drawn where a hole belongs
   // geometrically, inside the earth, this is a draw call nobody ever sees.
   [1,0,()=>B(slabX+w*.14,vary(n,5,l*.03),0,w*.15,l*.26,slabZ*.74,VOID)],
   // the spoil fan, thrown out downhill
   [1,d,()=>{for(const q of F)B(q.x,q.y,q.z,q.w,q.l,q.th,q===F[1]?SPOIL:EARTH)}],
   // the bolt hole at the far end with its own small fan - a burrow with one way out is a trap
   [1,-d,()=>{
    B(w*.34,-d*l*.26,padTop,w*.2,l*.2,.16,SPOIL)
    B(w*.34,-d*l*.26,padTop+.1,w*.1,l*.1,.1,VOID)
   }],
   // THE PATH beaten between the two holes - on the UPHILL side, clear of the spoil. Run down the
   // middle it was inside the fan at six positions in nine: the fan is thrown downhill and a path
   // through the middle of a spoil heap is a path nobody walks.
   [0,-d,()=>B(w*.1,-d*l*.22+vary(n,14,l*.03),padTop,w*.52,l*.14,.08,EARTH)],
   // the cut stems left drying on the slab, which is what a marmot does with its afternoon
   [0,0,()=>B(slabX+vary(n,15,w*.06),vary(n,16,l*.08),h*.92,w*.26,l*.2,.07,HAY)],
   // three patches of cropped herb round the edge of the workings - the lawn a colony keeps
   ...[0,1,2].map(k=>{const hx=w*(.1+k*.14),hy=(k&1?1:-1)*l*.36
    return [Math.sign(hx),Math.sign(hy),()=>B(hx,hy,padTop-.02,w*.22,l*.18,.12+.03*(k&1),HERB)]}),
   // the latrine rock, out past the workings on the uphill side (in the slab's own stone rather than
   // a fourth tone of it - the palette was at eleven and RENOVATION.md sets it at ten)
   [-1,1,()=>B(-w*.38,l*.3,-.04,w*.16,l*.15,span(n,20,.16,.24),r.cap)],
   // and the stones that came out of the hole with the earth - each one standing on the spoil it was
   // thrown onto, read from the fan with topAt() rather than from a constant, which is what had all
   // three of them inside the heap at every position the detector tried
   ...[0,1,2].map(k=>{const sx=w*(.14+k*.13),sy=d*l*(.12+k*.07)
    const sz=span(n,k+23,.12,.2)
    return [1,d,()=>B(sx,sy,Math.max(padTop,topAt(F,sx,sy))-sz*.2,w*(.1+.02*k),l*.1,sz,k&1?r.body:r.dark)]}),
   // and the snow still lying on the side nothing walks on
   [-1,-d,()=>{
    const dh=span(n,27,.16,.26)
    B(-w*.22,-d*l*.4,-.1,w*.44,l*.24,dh,SHADE)
    B(-w*.3,-d*l*.34,-.1+dh,w*.26,l*.14,.08,SNOW)
   }])
  return true
 }

 if(t==='iceFall'){
  // AN ICE FALL is a cascade caught in the act: the water froze where it was falling, so what stands
  // on the rock step is a curtain of columns of unequal thickness, fused into a bulge where they met
  // half way down, with icicles hanging off the overhang and a cone of broken ice at the foot where
  // the top has been falling off all winter. Behind one gap the water is still running, which is the
  // one dark thing in it.
  //
  // THE WINDOW IS A GAP. The dark water behind the ice is set BACK in the space between two columns
  // rather than inside them - a box at the same place as the ice is a box nobody ever sees.
  //
  // Parts: three dark bedding ledges of the rock step, four ice columns each starting at its own
  // ledge, the bulge where they fuse, four icicle fringes, the running water behind the gap, the
  // cone of broken ice at the foot, the rim of the plunge basin, the frozen spray crust beside it,
  // the dead shrub frozen into the edge, and the snow cap on the top of the step.
  const n=hashOf(o)
  const r=ROCK.slate,d=pick(n,1,2)?1:-1                           // which way the step faces
  // THE ROCK STEP, shared out so the ledges add up to exactly the height they are meant to reach
  // rather than to whatever three hashed thicknesses came to. Unchecked, the step overshot the item
  // by nine per cent and the snow cap meant to sit on top of it was inside the ledge above.
  const stepH=h*.62,th=shareOut(n,2,3,stepH,.26,.38),S=[]
  for(let k=0,z=-.2;k<3;k++){
   S.push({x:vary(n,k+6,w*.05),y:-d*l*(.04+k*.1),w:w*(.9-k*.08),l:l*(.56-k*.06),z,th:th[k]})
   z+=th[k]
  }
  const stepTop=S[2].z+S[2].th
  const core=()=>{
   for(let k=0;k<3;k++){const c=S[k];B(c.x,c.y,c.z,c.w,c.l,c.th+.05,k&1?r.band:r.dark)}
   B(0,-d*l*.3,stepTop-.04,w*.6,l*.3,h-stepTop+.04,r.body)        // the buttress the ice pours over
  }
  // where each column starts: its own ledge, so no two reach the ground together
  const colZ=[0,1,2,3].map(k=>h*span(n,k+10,.02,.16))
  around(m,core,
   // FOUR COLUMNS, each on its own ledge and none the same width - a curtain of equal columns is a
   // picket fence. The third is shoved sideways to open the gap the water runs behind.
   ...[0,1,2,3].map(k=>{
    const cx=(k-1.5)*w*.23+vary(n,k+14,w*.03)+(k===2?w*.07:0)
    return [0,d,()=>B(cx,d*l*.26,colZ[k],w*span(n,k+18,.14,.2),l*.2,h-colZ[k]-h*span(n,k+22,.04,.14),k&1?ICE:ICEPALE)]
   }),
   // the bulge where the columns fused half way down, which is what makes it one curtain and not four
   [0,d,()=>B(vary(n,26,w*.05),d*l*.3,h*.38,w*.74,l*.16,h*.22,ICE)],
   // the water still running behind the gap the third column left, set BACK between the columns
   // where it can actually be seen - drawn inside the ice it is a draw call nobody looks at
   [0,d,()=>B(w*.1,d*l*.14,h*.2,w*.1,l*.1,h*.52,VOID)],
   // four icicle fringes off the overhang at the top, each a different length
   ...[0,1,2,3].map(k=>{
    const ix=(k-1.5)*w*.22
    return [0,d,()=>B(ix,d*l*.36,h*(.62-span(n,k+30,0,.16)),w*.17,l*.1,h*span(n,k+34,.2,.34),ICEPALE)]
   }),
   // the cone of broken ice at the foot, and the dark pane of the basin it has filled
   [0,d,()=>{
    B(vary(n,38,w*.08),d*l*.42,-.14,w*.62,l*.3,h*.17,ICEPALE)
    B(vary(n,39,w*.1),d*l*.38,h*.04,w*.4,l*.2,h*.1,ICEDEEP)
   }],
   [0,d,()=>B(0,d*l*.48,-.18,w*.8,l*.16,.22,r.dark)],             // the rim of the plunge basin
   // the spray frozen onto the rock to one side, and the dead shrub frozen into the edge with the
   // same crust on it (one tone, not two - the palette was at eleven)
   [1,d,()=>B(w*.42,d*l*.2,h*.1,w*.16,l*.26,h*.3,CRUST)],
   [-1,d,()=>{
    B(-w*.44,d*l*.3,h*.02,.1,.1,h*.26,BARK)
    B(-w*.44,d*l*.3,h*.24,w*.2,l*.14,.12,CRUST)
   }],
   // and the snow cap on top of the step, at the step's own height rather than at a fraction of h
   [0,-d,()=>B(vary(n,42,w*.06),-d*l*.34,stepTop,w*.5,l*.24,.08,SNOW)])
  return true
 }

 if(t==='snowBridge'){
  // A SNOW BRIDGE is the roof a winter's drifting builds over a gully, and the reason anybody who
  // walks up here cares about one is that it can be standing or it can be gone. This one is half
  // gone: the deck spans the middle, and at one end it has fallen in, so there is a black hole with
  // the broken rim of it tipped into the gap and the floor of the gully a long way down.
  //
  // THE HOLE IS WHERE THE DECK IS NOT DRAWN. The deck boxes stop short of one end; the dark of the
  // gully sits below the gap with nothing over it.
  //
  // Parts: the two rock lips of the gully, the deck in two spans, the undercut shadow along its
  // edge, three blocks of the broken rim tipped into the hole, the dark of the gully under the gap,
  // the meltwater ice on its floor, the drift fillet on the upwind lip, the rims of displaced snow
  // round three old probe holes, and two stones that have fallen onto the deck.
  const n=hashOf(o)
  const r=ROCK[pick(n,1,2)?'slate':'grit']
  const d=pick(n,2,2)?1:-1                                        // which end has fallen in
  const deckZ=Math.max(.42,h*.52),holeX=d*w*.3
  // THE DECK'S OWN TOP, worked out once. Everything lying on the deck - the probe rings, the two
  // stones off the lip - is placed off this rather than off h, which is what keeps them on the deck
  // instead of floating over it or sunk into it when the gully's lips come out at different heights.
  const deckTh=Math.max(.16,h-deckZ-.14),deckTop=deckZ+deckTh
  const core=()=>{
   // the two lips of the gully, which is what the bridge is bridging - each its own height, so the
   // deck is never level
   for(const s of [-1,1])
    B(vary(n,s>0?3:4,w*.03),s*l*.38,-.2,w*.96,l*.26,deckZ+.2+span(n,s>0?5:6,0,.08),s>0?r.dark:r.body)
   // the deck, in two spans, the second thinner because it is what is left of the part that fell
   B(-d*w*.22,vary(n,7,l*.03),deckZ,w*.56,l*.56,deckTh,SNOW)
   B(-d*w*.44,vary(n,8,l*.04),deckZ,w*.14,l*.44,Math.max(.12,deckTh-.08),CRUST)
  }
  around(m,core,
   // THE DARK OF THE GULLY, under the gap the deck leaves at the collapsed end. Nothing is drawn
   // over it: in a chunk mesh that is the only way a hole is a hole.
   [0,0,()=>B(holeX,vary(n,9,l*.04),-.12,w*.34,l*.42,deckZ*.6,VOID)],
   // and the meltwater ice on the floor, which must sit ABOVE the dark and not at the same height,
   // or it is buried in it (RENOVATION.md: a shallow in a body of water)
   [0,0,()=>B(holeX+vary(n,10,w*.05),0,deckZ*.48,w*.24,l*.3,.07,ICEDEEP)],
   // the broken rim, three blocks of the fallen deck tipped in at the edge of the hole
   [0,0,()=>{
    B(holeX-d*w*.14,l*.16,deckZ*.72,w*.14,l*.18,span(n,11,.2,.3),CRUST)
    B(holeX+d*w*.12,-l*.14,deckZ*.66,w*.12,l*.16,span(n,12,.16,.26),SHADE)
    B(holeX,l*.18,deckZ*.62,w*.16,l*.12,.2,SNOW)
   }],
   // the undercut where the deck has melted back from its own edge, on the gully side
   [0,-1,()=>B(-d*w*.2,-l*.22,deckZ-.1,w*.52,l*.1,.12,SHADE)],
   // the drift fillet welding the deck to the upwind lip, and the crest the wind leaves on it
   [0,1,()=>{
    B(vary(n,13,w*.05),l*.24,deckZ*.5,w*.7,l*.18,deckZ*.56,CRUST)
    B(vary(n,14,w*.07),l*.22,deckZ*.5+deckZ*.56,w*.5,l*.12,.07,SNOW)
   }],
   // three old probe holes, each a ring of snow pushed up out of it - a dent drawn as a box is a box
   // inside the deck, so what stands here is the spoil and not the hole
   [0,0,()=>{for(let k=0;k<3;k++)
    B(-d*w*(.08+k*.14),vary(n,k+16,l*.14),deckTop,w*.1,l*.1,.05+.02*(k&1),CRUST)}],
   // and the two stones that have come off the lip onto the deck
   [0,0,()=>{
    B(-d*w*.3,l*.1,deckTop,w*.12,l*.11,span(n,20,.1,.14),r.band)
    B(-d*w*.12,-l*.08,deckTop,w*.08,l*.08,.1,r.cap)
   }])
  return true
 }

 if(t==='avalancheCone'){
  // AN AVALANCHE DEBRIS CONE is the heap at the bottom of a chute, and what it is NOT is clean: a
  // slide scrapes up everything it crosses, so the snow in it is grey with ground-up rock, there are
  // hard blocks the size of a car sitting on top at their own angles, and there are tree trunks in
  // it with the bark stripped off. Nothing else in the snow is this colour, which is the point - a
  // drift is white and this is the dirtiest thing above the treeline.
  //
  // Parts: four tiers of dirty snow stepping down the fall line, three hard blocks sitting on it,
  // two snapped trunks sticking out, the branch tangle on the flank, the torn rock and gravel in the
  // surface, the dirt stripe down the middle, the slush fan at the toe, the shattered stump, the
  // scoured chute wall behind it, and the clean snow that has fallen on it since.
  const n=hashOf(o)
  const r=ROCK.slate,d=pick(n,1,2)?1:-1                           // which way the chute ran
  // THE CONE, worked out before anything is drawn and shared out to exactly the height the item
  // claims. Everything the slide carried - the hard blocks, the trunks, the torn rock, the dirt
  // stripe - sits ON this heap, so every one of them is placed off topAt() at its own station. The
  // first version pinned them to fractions of h and nineteen of the twenty boxes were inside the
  // tiers above them, with the box count, the colour count and the height all correct.
  const T=[],th=shareOut(n,2,4,h*.84,.2,.32)
  for(let k=0,z=-.16;k<4;k++){
   T.push({x:vary(n,k+6,w*.05),y:d*l*.07*k+vary(n,k+10,l*.05),w:w*(.94-k*.14),l:l*(.9-k*.12),z,th:th[k]})
   z+=th[k]
  }
  const crown=T[3].z+T[3].th
  const core=()=>{for(let k=0;k<4;k++){const c=T[k];B(c.x,c.y,c.z,c.w,c.l,c.th+.05,k&1?GREYSNOW:DIRTY)}}
  const on=(x,y,hgt)=>Math.max(-.1,topAt(T,x,y))-hgt*.18            // bedded a fifth of its own depth in
  around(m,core,
   // the three hard blocks the slide carried down, each one standing on the part of the heap it
   // came to rest on and tipped at its own height
   ...[0,1,2].map(k=>{
    const bx=(k-1)*w*.26+vary(n,k+14,w*.05),by=d*l*(.02+((k*5)%3)*.1)
    const bh=h*span(n,k+22,.2,.3)
    return [Math.sign(bx)||1,d,()=>B(bx,by,on(bx,by,bh),w*span(n,k+18,.2,.3),l*.26,bh,k===1?SNOW:DIRTY)]
   }),
   // two snapped trunks out of the heap, peeled white where the slide took the bark off them
   [1,d,()=>{
    const tx=w*.16,ty=d*l*.22
    B(tx,ty,on(tx,ty,.17)+.1,w*.5,.16,.17,PEELED)
    const ux=w*.3,uy=d*l*.3
    B(ux,uy,on(ux,uy,h*.42),.15,.15,h*.42,TIMBER)
   }],
   // the branch tangle on the flank
   [-1,d,()=>{
    const ax=-w*.3,ay=d*l*.24
    B(ax,ay,on(ax,ay,.1)+.06,w*.34,.12,.1,TIMBER)
    const cx=-w*.24,cy=d*l*.32
    B(cx,cy,on(cx,cy,.09)+.04,.11,l*.3,.09,BARK)
   }],
   // the rock and gravel the slide scraped off its bed and carried, lying through the surface of the
   // snow rather than under it
   [0,0,()=>{
    const gx=vary(n,26,w*.14),gy=d*l*.1
    B(gx,gy,on(gx,gy,.14)+.06,w*.3,l*.2,.14,GRIT)
    const hx=-w*.2+vary(n,27,w*.08),hy=-d*l*.1
    B(hx,hy,on(hx,hy,.12)+.05,w*.2,l*.16,.12,r.dark)
   }],
   // the dirt stripe down the middle of it, which is the whole giveaway at distance
   [0,0,()=>B(vary(n,28,w*.06),d*l*.1,crown-.04,w*.22,l*.5,.1,EARTH)],
   // the slush fan at the toe, and the stump the slide shattered on its way past
   [0,d,()=>B(vary(n,29,w*.07),d*l*.5,-.14,w*.72,l*.2,.18,GREYSNOW)],
   [-1,-d,()=>{
    const sx=-w*.4,sy=-d*l*.4
    B(sx,sy,-.08,w*.18,l*.16,h*.3,BARK)
    B(sx,sy,-.08+h*.3,w*.12,l*.11,.1,PEELED)
   }],
   // the chute's own scoured wall standing behind the heap
   [0,-d,()=>{
    B(w*.1,-d*l*.46,-.2,w*.5,l*.16,h*.56,r.band)
    B(-w*.22,-d*l*.44,-.16,w*.3,l*.12,h*.38,r.dark)
   }],
   // and the clean snow that has fallen on it since the slide, on the crown
   [0,0,()=>B(vary(n,32,w*.08),d*l*.04,crown+.06,w*.4,l*.4,.08,SNOW)])
  return true
 }

 if(t==='glacierSnout'){
  // A GLACIER SNOUT is where the ice ends, and it ends as a WALL, not as a slope: banded, because
  // every summer leaves a dirty layer and every winter a clean one, undercut at the foot by its own
  // meltwater, with a black portal where the stream comes out from under it and a fan of pale ground
  // rock in front. It is the only thing up here that is genuinely blue.
  //
  // THE PORTAL IS A GAP BETWEEN TWO BLOCKS, with the dark of the cave set back behind them. Drawn
  // where it belongs geometrically - inside the wall - it would be four draw calls nobody ever sees,
  // which is exactly what happened to the lava tube's skylight (RENOVATION.md).
  //
  // Parts: five bands of ice alternating clean and debris-laden, the overhanging top lip, the two
  // blocks either side of the portal, the dark of the cave behind it, the meltwater coming out, the
  // outwash fan in two spreads, three boulders dropped on the fan, the grit stripe of the medial
  // moraine on top, and the crevasse lips with the dark slot between them.
  const n=hashOf(o)
  const d=pick(n,1,2)?1:-1                                        // which way the ice is going
  const portalW=w*.22,portalH=h*.26,lipH=Math.max(.14,h*.1)
  // THE BANDS, shared out so the wall plus its overhanging lip comes to exactly h. Drawn as five
  // hashed thicknesses and hoped for, the stack stood up to 7% past the top of the item and the
  // crevasse and the medial moraine - which are the two things that make this read as a GLACIER
  // rather than as a blue rock - were sealed inside the lip above them.
  const th=shareOut(n,2,5,h-portalH-lipH+.04,.7,1.3),W=[]
  for(let k=0,z=portalH-.04;k<5;k++){
   W.push({x:vary(n,k+8,w*.04),y:d*l*.03*k,w:w*(.82+k*.02),l:l*(.7+k*.02),z,th:th[k]})
   z+=th[k]
  }
  const wallTop=W[4].z+W[4].th
  const core=()=>{
   for(let k=0;k<5;k++){const c=W[k];B(c.x,c.y,c.z,c.w,c.l,c.th+.03,k%2?ICE:k===2?GRIT:ICEPALE)}
   B(vary(n,14,w*.05),d*l*.1,wallTop-.02,w*.9,l*.6,h-wallTop+.02,ICEPALE)   // the overhanging lip
  }
  around(m,core,
   // the two blocks either side of the portal, leaving the gap between them
   ...[-1,1].map(s2=>[s2,d,()=>B(s2*(portalW/2+w*.19),d*l*.06,-.1,w*.34,l*.62,portalH+.1,s2>0?ICE:ICEPALE)]),
   // THE DARK OF THE CAVE, set BACK in the gap so its front face is open to the air. Drawn where it
   // belongs geometrically - inside the wall - it is four draw calls nobody ever sees, which is
   // exactly what happened to the lava tube's skylight (RENOVATION.md).
   [0,d,()=>B(0,-d*l*.1,-.06,portalW,l*.3,portalH*.94,VOID)],
   // the meltwater coming out of it, which is the one thing in this model that ever moved
   [0,d,()=>{
    B(0,d*l*.3,-.14,portalW*.8,l*.3,.12,ICEDEEP)
    // the lower reach runs ON the outwash fan rather than inside it - set at the same height as the
    // gravel it crosses, it was buried in the fan at two positions in nine
    B(vary(n,16,w*.06),d*l*.52,-.04,portalW,l*.26,.1,ICEDEEP)
   }],
   // the outwash fan, pale ground rock spread out in front of the snout
   [0,d,()=>{
    B(vary(n,17,w*.06),d*l*.42,-.2,w*.86,l*.3,.16,FLOUR)
    B(vary(n,18,w*.1),d*l*.58,-.18,w*.6,l*.22,.12,GRIT)
   }],
   // the boulders the ice dropped on the fan as it melted back off them, each standing on the fan
   // rather than at a constant height
   ...[0,1,2].map(k=>{
    const bx=(k-1)*w*.26+vary(n,k+20,w*.06),by=d*l*(.36+((k*5)%3)*.08)
    return [Math.sign(bx)||1,d,()=>B(bx,by,-.1,w*span(n,k+24,.12,.2),l*.16,span(n,k+28,.22,.42),k&1?ROCK.slate.body:ROCK.grit.body)]
   }),
   // the medial moraine: the stripe of grit the ice carries on its own back, down the middle
   [0,0,()=>B(vary(n,32,w*.1),d*l*.1,h-.02,w*.2,l*.5,.09,GRIT)],
   // and a crevasse - two lips standing proud of the lip with the dark slot open between them, which
   // is the only way a slot in a chunk mesh is ever a slot rather than a box inside the ice
   [0,0,()=>{
    B(vary(n,33,w*.05),-d*l*.2,h-.02,w*.7,l*.1,.15,ICEPALE)
    B(vary(n,34,w*.05),-d*l*.04,h-.02,w*.7,l*.1,.13,ICE)
    B(vary(n,35,w*.04),-d*l*.12,h-.02,w*.6,l*.06,.07,VOID)
   }])
  return true
 }

 return false
}
