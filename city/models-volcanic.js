// Volcanic rock - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// volcano lavacrust glassflow lavaTube sulphurCrust
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time - several
// agents in one file is slower than one agent in it, and it can lose work outright. The props are
// moving out one group at a time so the renovation can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now and write the better version
// here. Do NOT copy it: the model chain asks each function in turn and the FIRST to say yes wins, so
// a branch claimed in two places means one of them silently never draws again - no error, nothing
// wrong-looking in the diff - and renovating the dead one loses the work. tools/modelsplit.mjs is
// what catches that; tools/typenames.mjs catches two chain functions claiming one name.
//
// WHERE THESE THREE CAME FROM, because two of them were not in the ladder at the end of models.js:
//   volcano    was in city/models-rock.js, cut out of it
//   lavacrust  was drawn by city/lavabank.js lavaBankModel(), cut out of it
//   glassflow  was drawn by city/obsidian.js obsidianModel(), cut out of it
// Both of those files still PLACE their item and still own every constant describing it - the bank's
// plate count and setback, the field's span and rise - and this file imports those constants rather
// than restating them, so there is still one authority on how big a thing is and where it goes. Only
// the DRAWING moved. tools/lavabank.mjs and tools/obsidian.mjs follow the drawing to its new address.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// RULE 2 SPLITS THIS FILE DOWN THE MIDDLE, and it is the whole reason these five sit together rather
// than with the rest of the rock. The volcano is 32 x 32 x 26 m and the only time you ever see it is
// from across the map, so every box it gained is a box that changes the SILHOUETTE - buttress spurs
// down the flanks, terraces that step the cone, a crater you can see into, a landslide that takes a
// bite out of one side. Nothing was added that you would only notice standing on it, because you
// never stand on it. The crust plates, the glass flows, the tube and the sulphur crust are the exact
// opposite: they are ankle-high and you drive over them with the camera a metre off the deck, so
// they got what only reads from there - a tilted plate, a pressure ridge, the glow leaking out from
// under an edge, a fresh break in glass catching the light, chips of clinker.
import {mix} from './region.js'
import {GLASS,BRIGHT,FACETS,SPAN as GSPAN,RISE as GRISE} from './obsidian.js'
import {B as CHUNK} from './world.js'

// THE ROCK. Every colour is a different MATERIAL, not a shade of one: the Mesher already darkens a
// box's sides for us, so hand-shading a face only makes it look dirty (RENOVATION.md rule 3).
// Andesite and ash for the mountain, chilled crust for the ground cover, and the three heats of
// molten rock that every one of them is lit by.
const BODY='#4a4244'      // andesite, the mass of the cone
const DARK='#372f33'      // the older bed between two flows
const BAND='#5c5256'      // the lighter tuff band a tier weathers to
const CAP='#6e6367'       // the harder rock the crater rim is left standing in
const CRACK='#231f22'     // a fissure, a gully, the inside of the vent
const SCREE='#403a3d'     // what has already fallen off, heaped at the foot
const SULPH='#d8c24a'     // sulphur, which stains everything a volcano breathes on
const EMBER='#ff7a2a'     // lava, as it looks running
const GLOW='#ffb152'      // lava where it is thinner and hotter
const CORE='#fff0a0'      // and the white of the throat

// The ground cover's own blacks: crust chills nearly black against the air, and the whole reason a
// plate reads at all is the glow coming up from under it.
const CRUST='#241f22'     // basalt, chilled almost black
const CHAR='#3a3034'      // the weathered top of an older plate
const SKIN='#2e2730'      // ropy pahoehoe skin, where the flow wrinkled as it stopped
const DUST='#5c5256'      // ash fallen on top of all of it
const HOT=['#ff7a1c','#ffb43c','#e8441a']   // what comes up through the cracks

// Sulphur does not weather to one yellow: a fumarole deposits bright needles at the hole, a rusted
// orange crust a step out from it, and a bleached white ring where the steam has killed everything.
const SULPH_HOT='#f2d84e',SULPH_RUST='#c97a1e',BLEACH='#ddd6b4'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(11,Math.round(o.x*4),Math.round(o.y*4))
// a second, independent hash of the same place - a volcano has more parts than one 32-bit word has
// bits to vary them by, and reusing a bit twice couples two parts that should be free of each other
const hashOf2=o=>mix(0x5e11,Math.round(o.y*4),Math.round(o.x*4))
// a signed wobble in [-amp,amp] off bit k of a hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp

// WHICH SIDE OF THE BODY A PART IS ON. The 2D city paints in call order, so a spur on the far side
// has to go down BEFORE the mass that hides it and one on the near side AFTER. (0,0) means "sitting
// on top", which always goes after. In 3D there is no canvas, every part draws once, and the depth
// buffer sorts them - which is why this reads `!m.c` first.
const after=(m,nx,ny)=>!m.c||(!nx&&!ny)||nx*m.ax+ny*m.ay>0
const around=(m,core,...parts)=>{
 for(const p of parts)if(!after(m,p[0],p[1]))p[2]()
 core()
 for(const p of parts)if(after(m,p[0],p[1]))p[2]()
}

export function volcanicModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 if(t==='volcano'){
  // A VOLCANO SEEN FROM ACROSS THE MAP. Every part below is in the SILHOUETTE or in the one hole you
  // can see into; nothing here is trim, because at this distance trim is noise that costs frames
  // (RENOVATION.md rule 2).
  //
  // Parts: a two-tier ash apron with four lobes where the last fall reached furthest; eleven stepped
  // tiers; three bench terraces cut across them; four buttress spurs running down the flanks, three
  // blocks each, which is what makes a cone read as a mountain rather than a pyramid; a dyke of
  // harder rock standing proud of two faces; four lava channels in bending segments, each with a
  // levee along one side and a delta fanned out at the foot; the landslide scar, its headwall and
  // its debris fan; a parasitic cone with its own glowing throat and a tongue of lava off it; a
  // sulphur-stained fumarole shelf high on one flank; eight rim blocks with a notch blown out of
  // one; the crater's inner terrace, its floor, the white of the throat and a spatter cone standing
  // in it; and obsidian thrown out round the foot. (Its smoke: city/game.js.)
  const n=hashOf(o),n2=hashOf2(o)
  const steps=11,rimH=Math.max(.9,h*.05),coneH=h-rimH
  const top=1-.8*(steps-1)/steps
  const sx=((n>>>17)&1)?1:-1                     // which flank the landslide took
  const dx0=((n2>>>5)&1)?1:-1                    // and which one the dyke stands on
  // WHERE THE TIERS SIT, worked out once: the spurs, benches, channels and shelf all have to be
  // placed off the tier they are bolted to, not off a constant that happened to be right for a
  // 26 m cone (RENOVATION.md: "a part pinned to a constant, on a thing whose shape varies,
  // eventually springs from nothing").
  const tierF=k=>1-k/steps*.8                    // how wide tier k is, as a fraction of the brim
  const tierZ=k=>coneH*k/steps                   // and where its foot sits
  // AND WHERE THE HASH SHOVED IT. Knowing how wide a tier is is not enough to bolt a part to its
  // face: every tier is also pushed off centre by up to w*.012, which on a 32 m cone is 38 cm, and a
  // channel laid 5 cm proud of a face that may have moved 38 cm is a channel inside the mountain
  // three times in four (tools/buried.mjs read 16 of this model's 36 channel segments as sealed).
  // So the wobble is a function too, and anything placed against tier k adds it.
  const tierX=k=>vary(n,k*2+3,w*.012)
  const tierY=k=>vary(n,k*2+5,l*.012)
  const lap=.07                                  // how far a tier is drawn up into the one above it
  // where the two ash aprons' tops are, for everything that stands ON them rather than in them
  const apronZ=-.3+Math.max(.3,h*.014),apron2Z=-.12+Math.max(.4,h*.022)
  const core=()=>{
   // THE ASH APRON. One flat disc read as a mat the mountain had been stood on; two tiers with the
   // outer one lower give the foot a step, which is what an ash fall actually leaves.
   B(0,0,-.3,w*1.34,l*1.34,apronZ+.3,SCREE)
   B(0,0,-.12,w*1.12,l*1.12,apron2Z+.12,DARK)
   for(let k=0;k<4;k++){                         // the four lobes, where the fall ran furthest
    const a=k*1.5708+.785,lx=Math.cos(a)*w*.64,ly=Math.sin(a)*l*.64
    B(lx,ly,-.26,w*.3,l*.3,Math.max(.26,h*.012)+Math.abs(vary(n2,k*3+3,.18)),SCREE)
   }
   for(let k=0;k<steps;k++){
    const f=tierF(k)
    B(tierX(k),tierY(k),tierZ(k),w*f,l*f,coneH/steps+lap,[BODY,DARK,BAND,BODY,DARK][k%5])
   }
   // THE BENCH TERRACES: three steps cut right across the cone, each a little wider than the tier it
   // caps. A cone of eleven even tiers still reads as a cone; three benches break it into thirds,
   // which is the single thing that makes this read as a mountain from two kilometres away.
   for(const k of [2,5,8]){
    const f=tierF(k),th=Math.max(.3,coneH*.02)
    B(vary(n2,k*2+7,w*.02),vary(n2,k*2+9,l*.02),tierZ(k+1)-th,w*(f+.045),l*(f+.045),th,BAND)
   }
   // THE DYKE: a wall of harder rock the cone was split by, left standing proud of two faces as the
   // ash round it washed away. Dark, narrow, and it climbs the whole flank - the one vertical in a
   // shape that is otherwise all horizontals.
   //
   // IT CLIMBS IN STEPS WITH THE CONE, which it did not at first. Drawn as one tall slab at a fixed
   // x it stood 8.3 m out from the middle all the way up, and by two thirds of the height the cone
   // has drawn in to 5.5 - so the top three metres of both dykes hung in the air beside the summit.
   // This is the trap RENOVATION.md names outright: a part bolted to a constant, on a shape that
   // varies, eventually springs from nothing. Every block is placed off tierF() now, so the dyke
   // cannot leave the mountain however the cone is proportioned.
   // Two tiers to a block, and the block set OUTSIDE the face of the LOWER of the two, which is the
   // wider. It used to be set just INSIDE the face of the upper one, to stop the top of a block
   // hanging in the air - and that bought the opposite fault at the bottom, where the lower tier is
   // 2.3 m wider: all sixteen blocks of both dykes were sealed in the mountain, every build, at every
   // position tried. A dyke is a wall of harder rock the ash has washed off, so standing proud is the
   // whole of what it is; it is attached along its full height either way, and above the tier it
   // starts on it juts, which is correct. tierX()/tierY() keep it on the face the hash actually drew.
   //
   // TWO THINGS HAD TO MOVE OUT OF ITS WAY, and both only showed up once it was visible at all -
   // which is the lesson: a buried part is not costing nothing, it is HIDING what it would collide
   // with. It stands on the Y faces, because the landslide always tears its wedge out of an X one
   // (sx*w*.3, 7 m deep) and swallowed the top half of whichever dyke shared that flank. And it is
   // set to ONE SIDE of the face rather than across the middle, because a lava channel runs down the
   // middle of every face: a 12 m wall and a 1.3 m channel on the same centre line is the wall drawn
   // over the channel, and making the dyke proud buried eleven channel segments that had been fine.
   // The offset is a fraction of the tier, and the channel's wander is in metres, so the narrowest
   // tier the dyke reaches (.56 of the brim) is what the .19 below has to clear.
   const dyS=((n2>>>9)&1)?1:-1                                          // which side of the face it cuts
   for(const sgn of [1,-1])for(let k=0;k<4;k++){
    const tk=k*2,f=tierF(tk),th=Math.max(.5,w*.026)
    const e=f*l*.5+th*.5                                                // just outside that tier's face
    const dxk=dyS*w*f*.34+tierX(tk)                                     // and clear of the channel
    B(dxk,dx0*sgn*e+tierY(tk),tierZ(tk),w*f*.3,th,coneH*2/steps+.1,CRACK)
    B(dxk,dx0*sgn*(e+th*.45)+tierY(tk),tierZ(tk),w*f*.2,th*.6,coneH*1.6/steps,CAP)
   }
   // THE RIM: eight blocks of lighter rock round the crater instead of four, so the lip is an
   // octagon rather than a square box, and one of them is low - the notch it blew out.
   const rw=w*top,rl=l*top,nx0=((n>>>21)&1)?1:-1
   for(const [nx,ny] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const notch=nx===nx0&&!ny
    B(nx*rw*.42,ny*rl*.42,coneH-.04,ny?rw*.98:rw*.2,nx?rl*.98:rl*.2,notch?rimH*.45:rimH,CAP)
   }
   // the four corners of the lip, at the same radius as the four faces, which is what makes the lip
   // an octagon with a HOLE in it. At .3 they reached .13 of the way in from the rim - a quarter of
   // the crater each - and between them, the throat and the spatter cone, 98% of the crater floor was
   // covered from every angle: a lit floor drawn inside the thing that was meant to be a hole.
   for(const [nx,ny] of [[1,1],[1,-1],[-1,1],[-1,-1]])
    B(nx*rw*.42,ny*rl*.42,coneH-.04,rw*.34,rl*.34,rimH*(.72+((n2>>>(nx>0?11:14))&3)*.08),CAP)
   // THE CRATER FLOOR SITS ON TOP OF THE CONE, NOT INSIDE IT. A chunk mesh cannot subtract, so the
   // hole is whatever the rim blocks stand around: the topmost tier is solid to coneH+lap, and the
   // floor, the throat and the spatter cone were all drawn below that line - the glow was inside the
   // mountain and only the white of the throat ever showed. They start at the tier's own top now, so
   // the rim still stands 0.8 m or more above the floor and the crater still reads as a bowl.
   // The inner terrace that used to ring the floor is GONE rather than lifted: at .43 of the rim's
   // width it lay under either the floor (.35) or the rim blocks (.32 inwards) from every angle
   // there is, so it was a ring of shadow nothing could ever see - one box off 284 placements each.
   const cfZ=coneH+lap
   B(0,0,cfZ,rw*.7,rl*.7,.16,EMBER)                                     // the crater floor
   B(0,0,cfZ+.12,rw*.42,rl*.42,.14,CORE)                                // and the white of the throat
   // the spatter cone standing in the crater - the thing that makes the hole read as a hole with
   // something alive in it rather than a lit square. Clear of the rim's corner blocks, which reach
   // .13 to .47 of the rim across both axes and were swallowing its glowing tip whenever the hash
   // dealt one of them a tall corner.
   B(rw*.2,rl*.04,cfZ+.1,rw*.22,rl*.22,rimH*.8,DARK)
   B(rw*.2,rl*.04,cfZ+.1+rimH*.8,rw*.1,rl*.1,.12,GLOW)
  }
  const parts=[]
  // THE BUTTRESS SPURS. A ridge running down each flank, three blocks, each shorter and thinner than
  // the one above, so the spur tapers in STEPS. This is the part that costs the most and earns it:
  // four of them turn a stack of squares into a mountain with ridges and valleys between them.
  for(const [dx,dy] of [[1,1],[1,-1],[-1,1],[-1,-1]])parts.push([dx,dy,()=>{
   for(let k=0;k<3;k++){
    const tk=1+k*3,f=tierF(tk),e=f*.5*.84
    const sw=w*(.2-k*.04),sl=l*(.2-k*.04),hgt=coneH*(.3-k*.07)
    B(dx*w*e+vary(n2,k*3+3,w*.012),dy*l*e+vary(n2,k*3+5,l*.012),tierZ(tk),sw,sl,hgt,k&1?BODY:BAND)
   }
  }])
  // THE LAVA. Channels down each face, in segments, shifted left and right as they go so a channel
  // BENDS instead of running straight (RENOVATION.md rule 4: nothing perfectly straight). Each one
  // has a levee of cooled rock along one side - which is how a channel stays a channel - and spreads
  // into a delta where it reaches the apron.
  for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1]])parts.push([dx,dy,()=>{
   // THE FLANK THE LANDSLIDE TOOK HAS NO CHANNEL ABOVE THE HEADWALL, and no delta at the bottom of
   // one. There is a wedge of rock seven metres deep missing where that stretch of channel would run
   // (the scar, below), so every segment from the slide's foot upwards, its two levees and the delta
   // the channel fed were drawn inside the slide - twelve boxes, on every build, at every position.
   // A channel that stops at a headwall is also the truer picture of what a landslide does to one.
   const slid=dx===sx&&!dy
   let a=0
   for(let k=0;k<steps-2;k++){
    if(slid&&k>1)break
    const f=tierF(k),e=f*w/2+.05
    a=(k%2?1.5:-1.2)+vary(n,k*2+9,1.4)
    B(dx*e+dy*a+tierX(k),dy*e+dx*a+tierY(k),tierZ(k),dx?.1:1.3,dy?.1:1.3,coneH/steps+.04,
     k%3?EMBER:GLOW)
    if(k%3===1)B(dx*(e+.1)+dy*(a+1.1)+tierX(k),dy*(e+.1)+dx*(a+1.1)+tierY(k),tierZ(k),
     dx?.34:.9,dy?.9:.34,coneH/steps+.2,DARK)                          // the levee alongside it
   }
   // the delta, OUT ON the apron and not in it: at z -.1 both of its blocks were inside the inner
   // ash apron, which stands .57 m proud of them, so four channels ran down the mountain and stopped
   // at the foot with nothing at the end of them. Lava runs OVER an ash fall.
   if(slid)return
   const e0=tierF(0)*w/2+.4
   B(dx*e0+dy*a,dy*e0+dx*a,apron2Z,dx?1.1:3.4,dy?3.4:1.1,.34,EMBER)
   B(dx*(e0+1.3)+dy*a,dy*(e0+1.3)+dx*a,apron2Z,dx?.9:4.6,dy?4.6:.9,.24,CRACK)
  }])
  // THE LANDSLIDE: a wedge torn out of one flank, the headwall it tore back to, and the rubble
  // fanned out below. A cone with a bite out of it is a cone you can tell from the other cone.
  parts.push([sx,0,()=>{
   B(sx*w*.3,vary(n,19,l*.1),coneH*.18,w*.22,l*.32,coneH*.62,CRACK)
   B(sx*w*.24,vary(n,19,l*.1),coneH*.76,w*.2,l*.3,coneH*.12,CAP)       // the headwall at the top of it
   B(sx*w*.42,vary(n,19,l*.1),0,w*.28,l*.42,Math.max(.6,h*.05),SCREE)
   // and the fan it ran out into. Kept inside the ash apron's own edge (w*1.34/2 = w*.67): past that
   // the rubble is standing on bare terrain the apron never levelled, which on a slope either floats
   // or buries - the trap RENOVATION.md states as "pinned to a constant, on a thing whose shape varies".
   B(sx*w*.52,vary(n,22,l*.14),-.16,w*.3,l*.52,Math.max(.4,h*.028),SCREE)
  }])
  // the parasitic cone: a second, much smaller vent that opened on the far flank, with a tongue of
  // lava run out of it
  // ...AND IT HAS TO BE ON THE OUTSIDE OF THE MOUNTAIN. Drawn at .34 of the width and a tenth of the
  // height up, all five of its boxes were inside the cone: at tier 1 the mountain is .93 of the brim
  // wide, so .34 is deep in the rock. It stands on the ash apron at the foot now, straddling tier 0's
  // face, which is where a flank vent actually opens - a third of it in the mountain, the rest proud.
  parts.push([-sx,1,()=>{
   const cw=w*.17,cz=apronZ,px=-sx*tierF(0)*w*.5
   B(px,l*.2,cz,cw,cw,h*.1,DARK)
   B(px,l*.2,cz+h*.1,cw*.72,cw*.72,h*.06,BODY)
   B(px,l*.2,cz+h*.16,cw*.4,cw*.4,.13,EMBER)
   B(px,l*.2,cz+h*.16+.13,cw*.2,cw*.2,.11,GLOW)   // ON the ember, not .13 above it: out at the foot
                                                  // of the mountain that gap is not bridged by a tier
                                                  // any more, and tools/connected.mjs saw the tip adrift
   B(px+(-sx)*cw*.7,l*.2+cw*.6,cz-.2,cw*.8,cw*1.3,.3,EMBER)            // the tongue off its foot
  }])
  // THE FUMARELE SHELF: a ledge high on one flank where the gas comes out and has stained the rock
  // yellow. It is the only warm colour on the mountain that is not molten, and from a distance it is
  // what tells you the thing is breathing rather than extinct.
  parts.push([-sx,-1,()=>{
   const tk=7,f=tierF(tk),e=f*.5*.92
   B(-sx*w*e,-l*e*.5,tierZ(tk),w*.16,l*.2,Math.max(.3,coneH*.022),CAP)
   B(-sx*w*e,-l*e*.5,tierZ(tk)+Math.max(.3,coneH*.022),w*.11,l*.14,.22,SULPH)
  }])
  // obsidian thrown out round the foot: on the OUTER apron, outside the inner one, standing on top
  // of what it landed on. Two faults in one line before this. It was placed on a CIRCLE of radius
  // w*.62 while the mountain and both its aprons are SQUARES, so every chip on a diagonal - r*.707
  // from each axis - sat deep inside the cone itself; and at z -.1 even the ones on an axis were
  // sunk in an apron standing .57 m proud of them. Four of the six, every build. ray() is how far
  // the square of side w*f reaches along this chip's own bearing, which is the only honest way to
  // put a round scatter round a square thing.
  const R=w*.62
  for(let k=0;k<6;k++){
   const a=k*2.399+((n2>>>(k*3))&15)/16*1.45
   const c=w*.055*(.42+((n2>>>(k*2+1))&3)*.2)
   // and nothing is thrown onto the flank that slid: that quarter of the apron is under the slide's
   // own debris fan, which stands .57 m proud of the ash, so a chip landing there is inside it.
   if(Math.cos(a)*sx>.72)continue
   const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
   const ray=f=>Math.min(ca>1e-4?w*f/ca:1e9,sa>1e-4?l*f/sa:1e9)
   const rr=Math.min(Math.max(R*(.78+((n2>>>(k*2+5))&7)/22),ray(.57)+c*.6),ray(.66)-c*.6)
   const bx=Math.cos(a)*rr,by=Math.sin(a)*rr
   parts.push([bx,by,()=>{
    B(bx,by,apronZ,c,c*.82,c*.62,k&1?CRACK:SCREE)
    if(k<3)B(bx,by,apronZ+c*.62,c*.6,c*.5,c*.3,CAP)
   }])
  }
  around(m,core,...parts)
  return true
 }

 if(t==='lavacrust'){
  // A CRUST PLATE ON THE BANK OF THE LAVA RIVER. Ankle-high, and you drive over it with the camera a
  // metre off the deck, so this is the opposite job from the volcano: everything here is something
  // you can only see from down there (RENOVATION.md rule 2).
  //
  // Parts: the plate; a slab upheaved off one edge and the dark gap under it; a pressure ridge
  // across the middle in two leaning halves; three wrinkles of ropy skin; two broken-off corners;
  // the glow at the foot of the side facing the flow, and a second, brighter leak above it; a
  // fissure across the top with lava in it and white at the bottom of it; a sulphur bloom at one
  // edge; a dusting of ash; and four chips of clinker lying against the plate they came off.
  const r=(o.style>>>0)||hashOf(o)
  const bit=k=>(r>>>k)&7
  const sgn=k=>((r>>>k)&1)?1:-1
  // the plate itself, a touch smaller than its footprint so neighbouring slabs do not weld into a kerb
  const pw=w-.24,pl=l-.24
  // IT SITS ON THE GROUND. This box was drawn with its BASE at h/2 - carried over from the five-box
  // version - so every plate on both banks hovered 11 to 31 cm over the stone with nothing under it,
  // and `h` is the height the plate stands PROUD of that stone, which is base 0 and height h. It was
  // invisible from a car and invisible to every check: lavacrust is on tools/connected.mjs's
  // SCATTERED list, written when the model was a slab and two loose glows, so the one check that
  // measures whether a model is in one piece was never asked about it. Found by running that check's
  // union-find on these five by hand, because its own sweep is +-20 chunks and never reaches a
  // volcanic region at all. Everything else here is placed off the plate's top, which is now h.
  B(0,0,0,pw,pl,h,(r>>>3)%3?CRUST:CHAR)
  // THE UPHEAVED SLAB. Crust does not lie flat - the flow underneath shoves a plate up at one edge
  // and it stays there. Drawn as a stepped wedge, two blocks, with the dark of the gap beneath it,
  // because a gap you can see into is what tells you the thing is a broken crust and not a paving slab.
  const ux=sgn(2)*(pw/2-pw*.16)
  B(ux,0,h-.02,pw*.3,pl*.74,h*.5+.1,CHAR)
  B(ux+sgn(2)*pw*.07,0,h*1.5+.08,pw*.17,pl*.6,h*.44+.08,CRUST)
  // the gap under the lifted edge, on the OUTSIDE face of the plate. Drawn where it belongs
  // geometrically - tucked under the slab, inside the plate's own footprint - it was a black box
  // sealed inside a bigger black box, which is a part that costs a draw call and cannot be seen.
  B(sgn(2)*(w/2-.04),0,h*.1,.1,pl*.56,h*.75,CRACK)
  // THE PRESSURE RIDGE: two halves leaning into each other, which is how a crust fails when the flow
  // under it is still moving. Never one box - one box is a kerb.
  const ry=((r>>>7)%100)/100*pl*.3-pl*.15
  B(-pw*.12,ry,h-.01,pw*.26,pl*.2,h*.5,SKIN)
  B(pw*.1,ry+pl*.04,h-.01,pw*.22,pl*.17,h*.62,SKIN)
  // the crest where the two halves meet, placed off the TALLER half rather than off a multiple of h:
  // at h*1.3 it cleared the taller half by six millimetres on a 32 cm plate and would have been
  // buried outright by a 62 cm one
  B(-pw*.01,ry+pl*.02,h-.01+h*.62,pw*.12,pl*.1,h*.3,CHAR)
  // three wrinkles of ropy skin, no two the same length, lying across the plate
  for(let k=0;k<3;k++){
   const wy=-pl*.3+k*pl*.3+bit(k*3+11)/7*pl*.06
   B(bit(k*3+13)/7*pw*.12-pw*.06,wy,h-.01,pw*(.5+bit(k*2+5)/7*.3),pl*.07,.07+bit(k+9)/7*.05,SKIN)
  }
  // two broken-off corners, which is what keeps a field of these from reading as paving
  for(let k=0;k<2;k++){
   const cw=pw*(.2+bit(k*4+3)/7*.14),cl=pl*(.18+bit(k*4+5)/7*.12)
   B(sgn(k*5+1)*(pw/2-cw/2-.1),sgn(k*5+4)*(pl/2-cl/2-.1),h+.08,cw,cl,.16+bit(k+2)/7*.08,
    k?CHAR:CRUST)
  }
  // THE GLOW. It goes at the foot of the side facing the flow - light leaking out from under the
  // crust. The first version had fissures across the top of the plate, which is what you would
  // photograph standing over it and nothing at all from a car, where the top is a sliver and the
  // side is the whole rock.
  const toward=o.face?-1:1
  // ONE hot colour per plate, used for both leaks rather than one each. Three warm oranges on a plate
  // that already carries EMBER and CORE in its fissure put it at ten of its own, and the second leak
  // is the same lava as the first - different light, not a different material (RENOVATION.md rule 3).
  const hot=HOT[(r>>>5)%HOT.length]
  B(toward*(w/2-.02),0,.07,.1,l-.5,.14,hot)
  B(toward*(w/2-.06),((r>>>11)%100)/100*l*.4-l*.2,.2,.08,l*.26,.1,hot)
  B(toward*(w/2-.09),((r>>>17)%100)/100*l*.3-l*.15,h*.6,.07,l*.14,.08,CORE)   // the brightest leak
  // and the fissure over the top, for when you do come to a stop beside one: the crack, the lava in
  // it, and the white at the bottom of it
  const fy=((r>>>15)%100)/100*l*.4-l*.2
  B(0,fy,h-.05,pw-.16,.24,.1,CRACK)
  B(0,fy,h-.02,pw-.3,.14,.08,EMBER)
  B(bit(19)/7*pw*.2-pw*.1,fy,h+.01,pw*.2,.08,.06,CORE)
  // the sulphur bloom at one edge, and ash fallen over the middle of the plate
  B(-toward*(pw/2-pw*.1),sgn(21)*pl*.26,h-.01,pw*.18,pl*.18,.1,SULPH)
  B(bit(23)/7*pw*.16-pw*.08,-fy*.6,h+.03,pw*.42,pl*.3,.05,DUST)
  // four chips of clinker, each one pushed up against the plate it fell off - a chip that does not
  // touch its parent is what tools/connected.mjs reports as "two separate pieces"
  for(let k=0;k<4;k++){
   const a=k*1.7+bit(k*3+2)/7*.8,c=.18+bit(k*3+4)/7*.16
   const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
   const edge=Math.min(ca>1e-4?(pw/2)/ca:1e9,sa>1e-4?(pl/2)/sa:1e9)
   const rr=Math.min(edge+c*.4,Math.max(pw,pl)*.6)
   B(Math.cos(a)*rr,Math.sin(a)*rr,0,c,c*.8,c*.6,k&1?CHAR:CRUST)
  }
  return true
 }

 if(t==='glassflow'){
  // A SHEET OF VOLCANIC GLASS LYING IN THE STONE. Obsidian is lava that chilled too fast to
  // crystallise: it breaks in curved shells, and a fresh break is a mirror. The edges are the entire
  // reason this is worth drawing - the spikes in the same field are already black and already
  // vertical, so a second black vertical thing would read as more of the same (city/obsidian.js).
  //
  // Parts: the sheet; three stepped facets broken out of it, each with two pale break edges; a
  // ripple of three pressure ridges where the flow wrinkled; a shelf of glass rubble along one side
  // with four shards in it; a patch of pumice crust that never glassed; a hairline of red where the
  // sheet is thin enough to see light through; and a dusting of ash.
  const r=o.style>>>0
  const pick=(k,arr)=>arr[(r>>>k)%arr.length]
  const bit=k=>(r>>>k)&7
  const base=(r>>>3)%GLASS.length
  // the flow itself, a shade under its footprint so neighbouring sheets do not weld into a pavement.
  // Its size is tools/obsidian.mjs's handle on this model - it looks for a box at exactly w-.3 by h.
  //
  // IT STARTS ON THE GROUND, AND IT USED TO START HALF WAY UP ITSELF. box()'s z is the BOTTOM of a box
  // (third.js drawBox: z1 = z + h), not its middle, so `h/2` drew the sheet from h/2 to 3h/2 - the slab
  // floated half its own thickness clear of the stone, and, far worse, every part laid on top of it is
  // placed at `h + something`, which was then INSIDE it. That was sixteen of this model's thirty boxes,
  // over half, and no box count, no colour count and no photograph taken from above could say so
  // (tools/buried.mjs finds it; tools/buriedrock.mjs names the line that drew it).
  m.box(0,0,0,w-.3,l-.3,h,GLASS[base])
  // BROKEN ACROSS IN STEPS, each a little lower than the last, which is how a glass flow actually
  // fails. The facets step through all three glasses rather than one picked at random, so a sheet
  // reads as shells of different age instead of one slab with lines scratched on it.
  for(let f=0;f<FACETS;f++){
   const q=(r>>>(f*5+7))%1000/1000
   const fw=(w-.3)*(.26+q*.3),fl=(l-.3)*(.22+q*.26)
   const fx=((r>>>(f*7+11))%1000/1000-.5)*(w-fw-.4)
   const fy=((r>>>(f*7+17))%1000/1000-.5)*(l-fl-.4)
   m.box(fx,fy,h+.03+f*.02,fw,fl,.06,GLASS[(base+f+1)%GLASS.length])
   // the break itself, pale, along the edge of the facet - this is the whole point of the thing
   m.box(fx,fy+fl/2,h+.07+f*.02,fw*.92,.07,.05,BRIGHT[(base+f)%BRIGHT.length])
   m.box(fx+fw/2,fy,h+.07+f*.02,.07,fl*.88,.05,BRIGHT[(base+f+2)%BRIGHT.length])
   // and the conchoidal step DOWN off the far corner of it - a shell break is a curve in real glass,
   // so cubed it is two narrow treads, and that is what makes the facet read as scooped out rather
   // than stuck on.
   // A TREAD HAS TO START OUTSIDE THE FACET IT STEPS OFF. At fw*.34 the upper tread sat wholly inside
   // the facet's own footprint and a shade below its underside, so the thing it was stepping off was
   // drawn over the top of it - invisible at every one of sixteen positions. It straddles the corner
   // now: a third of it is proud, which is what a step looks like. Held on to the sheet, because a
   // tread hanging off the edge of the flow is the opposite fault.
   m.box(Math.max(-(w-.3)/2+fw*.2,fx-fw*.56),Math.max(-(l-.3)/2+fl*.2,fy-fl*.52),
    h+.01+f*.02,fw*.3,fl*.26,.05,GLASS[(base+f+2)%GLASS.length])
   m.box(fx-fw*.5,fy-fl*.44,h-.01+f*.02,fw*.2,fl*.18,.05,GLASS[base])
  }
  // THE RIPPLE. A flow stops by wrinkling, and three low ridges across the sheet are what say which
  // way it was going. Not evenly spaced, and no two the same length.
  for(let k=0;k<3;k++){
   const ry=-(l-.3)*.3+k*(l-.3)*.3+bit(k*3+5)/7*(l*.05)
   m.box(bit(k*3+9)/7*w*.1-w*.05,ry,h-.01,(w-.3)*(.44+bit(k*2+4)/7*.28),.14,.06,
    GLASS[(base+k)%GLASS.length])
   m.box(bit(k*3+13)/7*w*.08-w*.04,ry+.09,h+.03,(w-.3)*(.3+bit(k+6)/7*.2),.06,.04,
    BRIGHT[(base+k+1)%BRIGHT.length])
  }
  // THE RUBBLE SHELF along one side: glass that has already broken off, four shards of it lying in a
  // row against the sheet. A fresh break at ankle height with the sun on it is the one thing in this
  // region that is not matte, and four of them is the difference between a slab and a flow.
  const side=((r>>>23)&1)?1:-1
  m.box(0,side*((l-.3)/2-.1),h*.4,(w-.3)*.8,(l-.3)*.18,h*.8,GLASS[(base+1)%GLASS.length])
  for(let k=0;k<4;k++){
   const sxp=(-1.5+k)*(w-.3)*.2+bit(k*3+7)/7*.14
   // KEPT THIN, and tools/obsidian.mjs is why: anything drawn in BRIGHT is a fresh break in glass,
   // and it holds every one of them under 10 cm because past that it is a wall rather than an edge.
   // The first version of these shards was 15 cm and the check named it. It is right - a splinter
   // off a chilled sheet is a sliver, and a thick one would read as a brick painted pale.
   m.box(sxp,side*((l-.3)/2-.14),h*.86,(w-.3)*.13,(l-.3)*.1,.05+bit(k+3)/7*.04,
    pick(k*4+5,BRIGHT))
  }
  // the patch of pumice that never glassed - pale, dull, and the only thing here that is not black or
  // mirror, so it is what gives the sheet a middle
  m.box(bit(11)/7*w*.2-w*.1,-side*(l-.3)*.22,h+.02,(w-.3)*.22,(l-.3)*.2,.07,'#6b6370')
  // a hairline of red where the sheet is thin enough to see the heat through it
  m.box(bit(15)/7*w*.18-w*.09,-side*(l-.3)*.05,h+.02,(w-.3)*.3,.06,.04,'#7a1e18')
  // and ash fallen over one end of it
  m.box(side*(w-.3)*.26,bit(19)/7*l*.12-l*.06,h+.05,(w-.3)*.26,(l-.3)*.3,.04,DUST)
  return true
 }

 if(t==='lavaTube'){
  // A COOLED LAVA TUBE. When a flow crusts over, the lava under the crust keeps running and leaves a
  // pipe behind; the roof of it falls in here and there and you get a skylight down into the dark,
  // with whatever is left at the bottom still glowing. It is the one thing in volcano land you can
  // see INSIDE, and that is the whole reason it was worth adding.
  //
  // Parts: a stepped barrel in three courses with a crested ridge along the top; a levee of spatter
  // down each side; the collapsed skylight - two broken lip blocks, the dark of the shaft and the
  // glowing floor at the bottom of it; three stalactite nubs hanging off the lip; the open mouth at
  // one end with its throat; a rubble pile where the roof came down; a crack along the crest with
  // lava in it; a sulphur ring round the skylight; and ash over the whole thing.
  const n=hashOf(o),n2=hashOf2(o)
  const bit=k=>(n>>>k)&7
  const tw=w*.86,tl=l-.3                       // the barrel, inside the box the item claims
  const sgn=((n>>>9)&1)?1:-1                   // which end the mouth is at
  // THE BARREL, three courses stepping in as they rise. A tube drawn as one block is a wall; drawn
  // as courses it reads as something with a roof on it, which is what a skylight needs to cut into.
  // THE SKYLIGHT IS A REAL GAP IN THE ROOF, and getting that wrong is what this model taught. The
  // first version drew the shaft and the glowing floor as boxes at the right place geometrically -
  // and they were sealed inside the courses around them, so the whole point of the thing cost four
  // draw calls and could not be seen from any angle. A chunk mesh has no subtraction: a hole is made
  // by NOT DRAWING the roof there. So the two upper courses and the crest are each drawn as two
  // segments with the gap between them, and the glow sits on the floor course in the open.
  //
  // Measured along the barrel in `u`, where u=-tl/2 is the mouth end whichever way the tube faces.
  const ky=tl*(.04+bit(13)/7*.18)                // where the roof fell in
  const kw=tw*.46,kl=tl*.2                       // and how big the hole is
  const Y=u=>sgn*u                               // u, in the item's own y
  const spans=[[ky+kl/2,tl/2],[-tl/2,ky-kl/2]]   // the roof either side of it
  B(0,0,0,tw,tl,h*.42,CRUST)                                          // the floor course, unbroken
  for(const [a0,a1] of spans){
   const c=(a0+a1)/2,len=a1-a0
   B(vary(n,3,w*.03),Y(c),h*.42,tw*.84,len*.98,h*.34,CHAR)
   B(vary(n,6,w*.03),Y(c),h*.76,tw*.6,len*.94,h*.26,SKIN)
   // the crest along the top, in ASH rather than in more basalt: looked at from a car the tube is a
   // black thing on black ground, and the one face you always see is the top of it
   B(0,Y(c)+vary(n2,3,l*.02),h*1.02,tw*.3,len*.86,h*.1,DUST)
  }
  // the levees: spatter thrown up along each side as the flow ran, which is what pins the barrel to
  // the ground instead of letting it sit on it
  for(const s of [1,-1])for(let k=0;k<3;k++){
   const ly=-tl*.3+k*tl*.3+bit(k*3+11)/7*l*.04
   B(s*tw*.52,ly,0,tw*.16,tl*(.2+bit(k*2+4)/7*.1),h*(.24+bit(k+7)/7*.06),CRUST)
  }
  // what the hole shows: the two walls of the shaft standing in the open, the glowing floor between
  // them, and the white of what has not finished cooling
  for(const s of [1,-1])B(s*kw*.46,Y(ky),h*.42,kw*.12,kl*.96,h*.56,CRACK)
  B(0,Y(ky),h*.42,kw*.78,kl*.9,.09,EMBER)
  B(bit(17)/7*kw*.2-kw*.1,Y(ky),h*.42,kw*.36,kl*.4,.14,CORE)
  // the broken lip, two blocks of different length overhanging the gap from either end, and three
  // nubs hanging off them into it - which is what makes the hole read as collapsed rather than cut
  B(0,Y(ky-kl*.62),h*.76,kw*1.04,kl*.4,h*.3,CHAR)
  B(bit(19)/7*kw*.12,Y(ky+kl*.6),h*.76,kw*.8,kl*.44,h*.3,CRUST)
  for(let k=0;k<3;k++){
   const nx=-kw*.3+k*kw*.3
   B(nx,Y(ky+(k&1?kl*.3:-kl*.34)),h*.62,kw*.13,kl*.16,h*.2,CHAR)
  }
  B(0,Y(ky),h*1.06,kw*1.22,kl*1.5,.06,SULPH)                          // the sulphur ring round the lip
  // THE MOUTH at the far end. Drawn PROUD of the barrel's end face by half its own depth, for the
  // same reason the skylight is a gap: a dark panel flush inside the end is a dark panel nobody can
  // see. Standing a finger's breadth out, it reads as looking down the pipe.
  const my=-sgn*(tl/2+.05)
  B(0,my,h*.1,tw*.54,.1,h*.56,CRACK)
  B(0,my-sgn*.03,h*.14,tw*.32,.1,h*.3,EMBER)
  B(0,my-sgn*.05,h*.18,tw*.16,.1,h*.16,GLOW)
  // the rubble where the roof came down, heaped against the barrel at the collapsed end - OUTSIDE
  // its end face, which is the whole of what "against" means. `my+sgn*(...)` walked the heap back the
  // other way, into the barrel, so three of the four blocks were inside the tube at fifteen of
  // sixteen positions: a heap of rubble drawn in the middle of the pipe it fell off.
  for(let k=0;k<4;k++){
   const c=.26+bit(k*3+5)/7*.22
   // out by less than its own half-depth, so the heap stands against the end face and still touches it
   B((-1.5+k)*tw*.26,my-sgn*Math.max(0,(c*.45-.08)*(.35+bit(k+2)/7*.65)),0,c,c*.9,c*.7,k&1?CHAR:CRUST)
  }
  // a crack along the crest with lava still in it, bending as it goes so it is not a drawn line
  for(let k=0;k<3;k++){
   const cy=-tl*.26+k*tl*.26
   B(vary(n2,k*3+5,tw*.1),cy,h*1.11,tw*.1,tl*.2,.05,k&1?EMBER:GLOW)
  }
  B(vary(n,21,tw*.1),vary(n2,11,tl*.12),h*1.12,tw*.3,tl*.34,.05,DUST)  // ash over the top of it
  return true
 }

 if(t==='sulphurCrust'){
  // A SULPHUR CRUST round a gas seep. Where a fumarole breathes through flat ground it builds a low
  // terrace of mineral out of nothing: bright needles at the hole, a rusted orange crust a step out
  // from that, and a bleached ring where the steam has killed the ash itself. Ankle-high and you
  // drive straight over it, so every part is something that reads with the camera a metre up.
  //
  // Parts: two terraces of crust with a lobed edge; the bleached ring; the dark gas hole and the
  // glow at the bottom of it; four needle clusters round the lip; three mineral bands across the
  // terrace; a cracked plate lifted off one side; a blister where the crust has domed and split; and
  // chips of crust lying against the terrace they broke off.
  const n=hashOf(o),n2=hashOf2(o)
  const bit=k=>(n>>>k)&7
  const pw=w-.2,pl=l-.2
  // THE BLEACHED RING first and widest - the ground the steam has killed, which is what makes the
  // crust read as something growing out of the ash rather than dropped on it.
  B(0,0,0,pw,pl,.07,BLEACH)
  // two terraces, the upper one smaller and offset, with a lobed edge so neither is a disc
  const t1=.05+.1+bit(9)/7*.05                                          // the lower terrace's own top
  B(vary(n,3,pw*.04),vary(n,6,pl*.04),.05,pw*.74,pl*.74,t1-.05,SULPH_RUST)
  const t2=t1+.1+bit(12)/7*.06                                          // and the upper one's
  B(vary(n2,3,pw*.05),vary(n2,6,pl*.05),t1,pw*.5,pl*.5,t2-t1,SULPH_HOT)
  for(let k=0;k<4;k++){                                                 // the lobes off the lower terrace
   const a=k*1.5708+.5+bit(k*3+15)/7*.3
   B(Math.cos(a)*pw*.4,Math.sin(a)*pl*.4,.04,pw*.22,pl*.22,.08+bit(k+4)/7*.04,SULPH_RUST)
  }
  // THE HOLE, and the heat in it. A yellow mound with no hole in it is a heap of sand - and a hole
  // drawn as a dark box sunk INSIDE the terrace is a box nobody can see, which is what this was: a
  // chunk mesh cannot subtract, so what you look down into has to be drawn ON the terrace's own top.
  B(0,0,t2,pw*.22,pl*.22,.05,CRACK)
  B(0,0,t2+.05,pw*.13,pl*.13,.04,EMBER)
  B(0,0,t2+.09,pw*.06,pl*.06,.03,CORE)
  // four needle clusters round the lip - sulphur crystallises out as spines, and three blocks of
  // different height per cluster is what makes them read as spines rather than as a kerb
  for(let k=0;k<4;k++){
   const a=k*1.5708+.78+bit(k*2+5)/7*.4
   const nx=Math.cos(a)*pw*.19,ny=Math.sin(a)*pl*.19
   for(let q=0;q<3;q++)
    B(nx+(q-1)*pw*.05,ny+((q&1)?pl*.04:-pl*.03),t2,pw*.05,pl*.045,
     .1+bit(k*3+q+2)/7*.14,q===1?BLEACH:SULPH_HOT)
   // and one spine taller than the rest, measured to the item's OWN declared height rather than to a
   // constant: the clusters are varied by hash and on an unlucky seep the tallest came to 89% of h,
   // which leaves the thing shorter than the box the game thinks it is.
   if(!k)B(nx,ny,t2,pw*.055,pl*.05,Math.max(.14,h-t2),SULPH_HOT)
  }
  // three mineral bands across the terrace, no two the same width - the crust does not deposit evenly
  for(let k=0;k<3;k++){
   const by=-pl*.26+k*pl*.26+bit(k*3+17)/7*pl*.04
   B(vary(n,k*3+9,pw*.06),by,t2,pw*(.3+bit(k*2+6)/7*.2),pl*.07,.05,k&1?SULPH_RUST:CHAR)
  }
  // a plate of crust lifted and cracked off one side, with the dark along its lifted edge. BESIDE the
  // plate, not under it: a chunk mesh has no shadows and no gaps, so a sliver tucked inside the plate
  // and a shade below its underside is a sliver inside the terrace as well - buried at fourteen
  // positions of sixteen. Standing just clear of the plate's inner face it reads as the shadow line
  // the lifted edge throws, which is what it was drawn for.
  const s=((n>>>19)&1)?1:-1
  B(s*pw*.3,-pl*.26,t1,pw*.26,pl*.2,.1,SULPH_RUST)
  B(s*pw*.37,-pl*.26,t1+.08,pw*.14,pl*.16,.1,SULPH_HOT)
  B(s*pw*.155,-pl*.26,t1,pw*.06,pl*.16,.1,CRACK)
  // the blister: crust domed up by gas underneath and split across the top
  B(-s*pw*.26,pl*.24,t1-.01,pw*.2,pl*.18,.12,BLEACH)
  B(-s*pw*.26,pl*.24,t1+.11,pw*.08,pl*.14,.05,CRACK)
  // and chips of crust lying against the terrace, each one touching what it broke off
  for(let k=0;k<4;k++){
   const a=k*1.9+bit(k*3+11)/7*.7,c=.16+bit(k*3+13)/7*.12
   const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
   const edge=Math.min(ca>1e-4?(pw/2)/ca:1e9,sa>1e-4?(pl/2)/sa:1e9)
   const rr=Math.min(edge+c*.3,Math.max(pw,pl)*.56)
   B(Math.cos(a)*rr,Math.sin(a)*rr,0,c,c*.85,c*.5,k&1?SULPH_RUST:DUST)
  }
  return true
 }

 return false
}

// WHERE THE TWO NEW ONES GO ON THE GROUND.
// ---------------------------------------------------------------------------------------------------
// A model nobody places is a model nobody sees, and tools/catalogue.mjs fails on one. The volcanic
// zones already had the vents, the spikes, the basalt and the dead trees that city/world.js puts
// down; what they had nothing of was anything you could see INTO (the tube) and anything that was
// not black, grey or molten (the sulphur). So both go in here rather than in world.js: the hook is
// one line in generate() and everything volcanic about them stays in this file.
//
// Kept clear of the roads, which run along the chunk AND across it - placing against only the one
// that parallels your feature is the mistake that put 4,170 crust-plate corners in the tarmac
// (city/lavabank.js) - and clear of the lava pool that city/ground.js paints at the middle of a
// Lava fields chunk, which city/world.js keeps its own rocks twelve metres away from.
// How far off every chunk edge, which is where the roads are. NOT called VERGE: city/lavabank.js
// already exports a VERGE of its own, and two files in city/ exporting one name means that the
// moment something imports both, every module dies with "Identifier has already been declared" -
// a blank page and no useful stack (tools/exports.mjs).
export const VENT_EDGE=9
export const POOL_CLEAR=11       // and off the middle of a chunk carrying a lava pool (the ground paints crust to 10.5)
const vmix=(s,i,j,k)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)^Math.imul(k+0x3b9d,0x7feb)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}

// How many of each a chunk of a given zone gets. Volcano land is six zones and they are not the same
// place: the tube belongs where a flow actually ran, the sulphur where the ground is still breathing.
// NOT the Lava river: that corridor has seventeen metres of molten rock down the middle of it
// (city/lavabank.js LAVA = u 15..33 across the chunk) and the banks either side are already carrying
// four crust plates each. Anything dropped by the rule below would land in the flow.
const PLAN={
 'Volcano':        {tube:1,crust:2},
 'Lava fields':    {tube:2,crust:1},
 'Ash plains':     {tube:0,crust:2},
 'Obsidian field': {tube:1,crust:1},
}
// `over` is city/roads.js overAt, handed in by city/world.js rather than imported here: world.js
// already has it, and roads.js imports world.js, so importing it here would close a three-file
// cycle for the sake of one call.
export function volcanicIn(seed,b,groundAt,over){
 const plan=PLAN[b.zone]
 if(!plan)return b
 // and not in the chunk the volcano itself stands in: it is 32 m across in a 48 m chunk, so there is
 // no room left between its apron and the roads, and anything placed there would be inside it
 if(b.items.some(o=>o.type==='volcano'))return b
 let k=0
 const put=(type,w,l,h,block)=>{
  const r=vmix(seed^0x7a1c,b.i,b.j,k++)
  const span=Math.max(w,l)
  const lo=VENT_EDGE+span/2,hi=CHUNK-VENT_EDGE-span/2
  if(hi<=lo)return
  const W=w*(.82+((r>>>20)%1000)/1000*.36),L=l*(.82+((r>>>24)%250)/250*.36)
  let x=b.x+lo+(r%1000)/1000*(hi-lo),y=b.y+lo+((r>>>10)%1000)/1000*(hi-lo)
  // OFF THE POOL at the middle of the chunk: pushed out along its own bearing, so a chunk with a
  // pool still gets its item instead of silently getting none.
  if(b.pond){
   const dx=x-(b.x+24),dy=y-(b.y+24),d=Math.hypot(dx,dy)||1
   const want=POOL_CLEAR+span/2
   if(d<want){
    x=Math.max(b.x+lo,Math.min(b.x+hi,b.x+24+dx/d*want))
    y=Math.max(b.y+lo,Math.min(b.y+hi,b.y+24+dy/d*want))
   }
   // AND THEN MEASURED AGAIN, ON THE BOX RATHER THAN ON THE PIN. The push above is clamped back
   // inside the chunk's own usable square, and when the bearing runs nearly along one axis the clamp
   // undoes most of it: a tube pushed due north came back to 10.9 m from the middle with 4.1 m of
   // itself reaching further in, and thirty corners of these were standing in molten rock. A pin
   // that is clear says nothing about a box that is 8 m long - the same lesson city/lavabank.js
   // records about plates in the tarmac. So this asks the real question, the nearest point of the
   // FOOTPRINT to the middle of the pool, and where the chunk cannot answer it the item is simply
   // not placed: there are five other volcanic zones putting these down.
   const gx=Math.max(0,Math.abs(x-(b.x+24))-W/2),gy=Math.max(0,Math.abs(y-(b.y+24))-L/2)
   if(Math.hypot(gx,gy)<POOL_CLEAR)return
  }
  // AND OFF THE OVERPASS'S GROUND APPROACH. The roads at the chunk edges are what VENT_EDGE keeps
  // clear of; an expressway coming down to grade runs THROUGH the middle of a chunk, and in
  // Obsidian field it put 110 lava tubes squarely in the carriageway - a solid thing standing in a
  // road you are meant to drive at speed. tools/skyway.mjs is what found it, and it only asks about
  // items that BLOCK, which is why the sulphur crust (you drive over it) is not tested here either.
  if(block&&over&&b.over){
   const u=x-b.x,v=y-b.y,span=Math.max(W,L)/2+1.6
   for(const du of [-span,0,span])for(const dv of [-span,0,span])
    if(over(b.over,u+du,v+dv))return
  }
  // AND NOT ON TOP OF WHAT IS ALREADY HERE. vergeIn runs BEFORE this in the generate chain
  // (city/world.js), so the roadside kit - hazard rails, marker posts, fences - is already in
  // b.items by the time a tube is placed, and nothing here was looking. A 3.1 x 7.8 m lava tube
  // went down over a 0.3 x 6 m hazard rail in Volcano chunk 6,34 and tools/verge.mjs found it.
  // Measured on the FOOTPRINTS, not the pins: that is the same lesson this file already records
  // about the lava pool, and a pin that is clear says nothing about a box eight metres long.
  for(const o of b.items){
   if(o.gone||o.pave)continue
   if(Math.abs(x-o.x)<(W+o.w)/2+.4&&Math.abs(y-o.y)<(L+o.l)/2+.4)return
  }
  b.items.push({type,owner:b.id,id:b.id+'/v'+b.items.length,x,y,w:W,l:L,h,
   g:groundAt(seed,x,y),block,mat:'stone',style:r})
 }
 // the tube is a solid thing you drive round; the crust is ground cover you drive over, exactly as
 // the plates and the glass flows are
 for(let i=0;i<plan.tube;i++)put('lavaTube',3.1,8.2,1.5,true)
 for(let i=0;i<plan.crust;i++)put('sulphurCrust',4.2,4.2,.5,false)
 return b
}
