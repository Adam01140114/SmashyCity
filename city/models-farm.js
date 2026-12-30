// Farm and pasture - part of rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file draws, and where each was CUT from:
//   hay cotton cow      <- city/models-planting.js. That file is the planting half of the category
//                          and keeps shrub, cactus, tumbleweed and vergeBloom; the four it leaves
//                          where they are PLACED (bale was one of them) are listed in its header.
//   bale                <- city/verge.js. The roadside kit there still places it and still decides
//                          whether it is snowed on; only the DRAWING moved, and the snow cap moved
//                          with it, because a cap at a fixed 1.34 m with a 1.14 m footprint is a
//                          statement about the bale's shape and goes beside the shape it caps.
//                          Left in verge.js it would also have been dead code: models.js asks the
//                          CATEGORY chain BEFORE vergeModel, so for a bale vergeModel is never
//                          reached at all now.
//   trough scarecrow    <- new, written here. A field with cattle in it had nowhere for them to
//                          drink and nothing standing guard over the crop.
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time. The props
// move out one group at a time so it can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now and write the better version
// here. Do NOT copy it: the model chain asks each function in turn and the FIRST to say yes wins, so
// a branch claimed in two places means one of them silently never draws again - no error, nothing
// wrong-looking in the diff - and renovating the dead one loses the work. tools/modelsplit.mjs is
// what catches that; tools/typenames.mjs catches two chain functions claiming one name.
//
// Read RENOVATION.md before you change a shape. The short version: "more detailed" here means MORE
// BOXES, each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing
// perfectly flat, straight or uniform - vary by a hash of the position, never Math.random(), because
// the chunk mesh is built once and kept, so appearance that depends on WHERE works and appearance
// that depends on WHEN does not.
import {mix} from './region.js'

// THE HASH, AND WHY IT IS mix(). Everything below varies by where the thing stands. World
// coordinates here are multiples of a metre grid, so two of them multiplied by large constants share
// factors, the low bits cancel, and `% 4` reads exactly those bits - a hand-rolled hash that ends in
// a multiply puts a whole grid of cows in one bucket. mix() ends with two xor-shifts, which carry
// the high bits back down. x and y go in at quarter-metre resolution so two props a foot apart
// differ. EVERY field comes out with >>>, never a bare >>: mix() ends in >>>0, so half of all
// positions come back above 2^31 and `n>>3` of those is negative, which indexes a palette as
// undefined and quietly draws nothing at all.
const seedAt=o=>mix(11,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
const wob=(n,k,amp)=>(((n>>>k)%17)/8-1)*amp     // -amp..+amp in sixteenths, for nudging a part off true

// THE PALETTES. Straw is the colour of this file - the stack, the round bale, the scarecrow's hat
// and its stuffing are all cut from the same field - so the three straws and the pale thatch are
// shared, which is also what keeps each model inside the five-to-ten rule while it buys parts.
const STRAW=['#d8aa4e','#f0c969','#c99a44'],PALE='#ffdf8e',TWINE='#e8dcbc'
const WOOD='#8a6a3f',TROD='#c9a95e',GREEN='#8aa845',STEEL='#a9aeb4'
// cotton candy comes in flavours: three shades of each so the floss reads as clumps, not one lump
const FLOSS=[
 ['#ff9ec4','#ffc2da','#f07aa8'],
 ['#a9def9','#cfeeff','#6fbfe6'],
 ['#e4c1f9','#f1dcfd','#c295e8'],
 ['#ffd59e','#ffe8c6','#f0ad62'],
 ['#b7f09a','#d8f8c6','#8ed271']]

export function farmModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 // HAY. A stack rather than a bale, and a PALLET of small bales rather than one lump. Most of them
 // stand in fields you drive past at speed, and a few on the foothill farms you can park on
 // (city/outdoors.js), which is what the near-face detail is for.
 //
 // Parts: the loose straw trodden round the foot, the pallet deck and the slat somebody has kicked
 // out of it, four courses each set back and nudged off square, the cut end of
 // the top bale of each course showing proud on the near face, a two-tier thatched cap and the crown
 // tuft on it, the twine over the top both ways with the run down each side and the knot at the
 // corner, two green stalks that got baled with the rest, three wisps pulled out of the sides, a
 // pitchfork stood against it, and the one bale that fell off, lying on its side at the foot with
 // its cut end showing.
 //
 // THE CUT ENDS HAVE TO STICK OUT. Flush with the course they belong to they are inside it, the
 // renderer never shows them, and "each course shows its bale ends" is true in the source and false
 // on the screen - the same way the cow's spots were, which is exactly what a box count cannot catch.
 if(t==='hay'){
  const n=seedAt(o),step=(h-.62)/4
  // EVERY PART THAT HAS TO STAND PROUD HANGS OFF THE COURSE IT TOUCHES, never off the stack's
  // nominal face, and that is what the comment above was missing. Each course is nudged off square
  // by up to .06 of the stack's width - twice as far as a cut end stood out - so a cut end cut at
  // w/2 was ten centimetres INSIDE a course nudged that way, and the same went for the twine down
  // the side, the knot and a green stalk: eight boxes of this model were drawn and could never be
  // seen from any angle (tools/buried.mjs). The nudges are worked out first, and the outermost face
  // any course reaches is what the proud parts are measured from.
  const cx=[],cy=[],cf=[]
  for(let k=0;k<4;k++){cx.push(wob(n,k*3,.06)*w);cy.push(wob(n,k*3+2,.06)*l);cf.push(1-k*.06)}
  const outX=Math.max(...cf.map((f,k)=>cx[k]+w*f*.5)),inX=Math.min(...cf.map((f,k)=>cx[k]-w*f*.5))
  const outY=Math.max(...cf.map((f,k)=>cy[k]+l*f*.5)),inY=Math.min(...cf.map((f,k)=>cy[k]-l*f*.5))
  B(0,0,-.04,w*1.3,l*1.3,.1,TROD)                                  // loose straw trodden round the foot
  B(0,0,.06,w*.98,l*.98,.09,WOOD)                                  // the pallet deck
  B(w*.5,l*.12+wob(n,2,.2),.03,w*.26,l*.14,.06,WOOD)               //   and the slat kicked out of it
  for(let k=0;k<4;k++){
   const z=.15+k*step
   B(cx[k],cy[k],z,w*cf[k],l*cf[k],step+.02,STRAW[k%3])            // the course
   B(cx[k]+w*cf[k]*.5+.03,cy[k]+wob(n,k*3+4,.2)*l,z+step*.22,.08,l*cf[k]*.42,step*.5,STRAW[(k+2)%3]) // its cut end, proud of that course
  }
  B(wob(n,12,.05)*w,0,h-.42,w*.84,l*.84,.22,PALE)                  // the thatched cap
  B(wob(n,15,.04)*w,0,h-.2,w*.66,l*.66,.14,PALE)                   //   and its second tier
  B(0,0,h-.06,w*.5,l*.46,.12,STRAW[1])                             // the crown tuft on top of it
  B(0,0,.5,w*.99,l*.2,.07,TWINE)                                   // the twine over the top one way
  B(0,0,h*.6,w*.2,l*.95,.07,TWINE)                                 //   and the other way, higher up
  B(outX+.04,0,.2,.05,l*.18,.32,TWINE)                             //   the run down the near side
  B(inX-.04,0,.2,.05,l*.18,.32,TWINE)                              //   and down the far one
  B(outX-.2,outY+.05,.42,.18,.1,.2,TWINE)                          //   knotted off at the corner
  B(w*.3,inY-.04,h*.5,.1,.3,.11,GREEN)                             // one green stalk still in it
  B(-w*.22,outY+.04,h*.3,.26,.08,.09,GREEN)                        //   and another lower down
  for(let k=0;k<3;k++){                                            // wisps pulled out of the sides
   const side=((n>>>(17+k))&1)?1:-1                                //   hung off the course faces too,
   const ex=side>0?outX+.02:inX-.02, ey=side>0?outY+.02:inY-.02    //   for the same reason
   B(k===1?ex:wob(n,20+k,.3)*w,k===1?wob(n,23+k,.3)*l:ey,
     .4+((n>>>(26+k))%4)*step*.7,k===1?.22:.3,k===1?.3:.22,.12,PALE)
  }
  B(-w*.52,-l*.3,0,.09,.09,h*.95,WOOD)                             // the pitchfork stood against it
  B(-w*.52,-l*.3,h*.95,.1,.34,.07,STEEL)                           //   its head
  B(-w*.5,-l*.3,h*.95-.26,.06,.3,.26,STEEL)                        //   and its tines
  B(w*.48,l*.52,.02,w*.42,l*.3,.3,STRAW[2])                        // the bale that fell off the stack
  B(w*.48,l*.52+l*.15,.04,w*.38,.05,.26,PALE)                      //   with its cut end showing
  return true
 }

 // BALE. A round bale, cubey: a stack of squares turned a little against each other so the
 // silhouette rounds off. 223 in a +-40 sweep of seed 413, every one of them put down by the
 // roadside kit in city/verge.js, which also decides whether this one is snowed on.
 //
 // Parts: the stubble crushed flat under it, five courses of straw each a different width, the end
 // of the roll - the dark core, the ring inside it and the hole up the middle, which is what tells
 // you it is a roll and not a cube - two plastic twines over the top with the run down the near side
 // and a cut end hanging off one, the cut top, two wisps pulled out of the side where something has
 // been at it, the mud splashed up its foot, two green sprouts out of the top because it has stood
 // there a season, and the snow cap when the kit says it is winter.
 //
 // THE TWINES ARE DRAWN AS THE STRAND OVER THE TOP AND THE BIT THAT COMES DOWN THE NEAR SIDE, not as
 // a box the size of the bale that is thin in y: viewed from the end that is not a twine, it is a
 // blue plate across the whole bale.
 if(t==='bale'){
  const n=seedAt(o),straw=STRAW[(n>>>3)%3],dark='#c9a654',core='#a98c43',wire='#3f6f96',stub='#9c8a52'
  B(0,0,-.05,1.66,1.62,.08,stub)                                   // the stubble crushed under it
  for(let k=0;k<5;k++){const bw=1.5-Math.abs(k-2)*.19-((n>>>(5+k))&1)*.04
   B(((n>>>(9+k))&1)*.03,0,k*.24,bw,1.46,.24,k%2?straw:dark)}      // five courses, rounding off
  B(.76,0,.26,.04,1.26,.6,core)                                    // the dark core showing in the end
  B(.78,0,.42,.04,.62,.3,dark)                                     //   the ring inside it
  B(.79,0,.52,.04,.2,.1,stub)                                      //   and the hole up the middle
  for(const d of [-1,1]){
   B(0,d*.42,1.18,1.2,.07,.06,wire)                                // the twine over the top
   B(-.73,d*.42,.3,.06,.07,.72,wire)                               //   and down the near side
  }
  B(.7,-.42+wob(n,15,.2),.86,.06,.07,.3,wire)                      //   one cut end hanging off
  B(0,0,1.2,1.1,1.1,.14,'#bb9a4c')                                 // the cut top
  B(-.7,.3+((n>>>13)%3)*.2,.5,.22,.26,.2,PALE)                     // a wisp pulled out of the side
  B(-.62,-.5+wob(n,19,.2),.9,.3,.18,.14,PALE)                      //   and another higher up
  B(wob(n,21,.3),0,-.02,1.44,1.5,.16,stub)                         // the mud splashed up its foot
  for(let k=0;k<2;k++)                                             // sprouts: it has stood a season
   B(wob(n,23+k*3,.5),wob(n,25+k*3,.5),1.3,.1,.1,.18+((n>>>(27+k))%3)*.06,GREEN)
  if(o.snow)B(0,0,1.34,1.14,1.14,.1,'#eef3f8')                     // the cap the roadside kit asks for
  return true
 }

 // COTTON. Candy land's cotton-candy tree: 4.6 m of it on a paper stick, in the lollipop forest you
 // drive through rather than past, so the floss is built as separate lobes that read apart.
 //
 // Parts: the paper plug it is pushed into, two melted sugar drips that have run down into it, the
 // paper stick with three stripes wound round it, six lobes of floss pulled out at different heights
 // and two wisps coming off the sides, a band of sprinkles stuck round the middle of the cloud, four
 // sugar crystals caught in it, and the cherry, its stalk and its leaf on top.
 //
 // NOTHING WIDE GOES BELOW 1.6 m. The item claims half a metre of ground, and tools/sizes.mjs
 // measures what a model draws at CAR HEIGHT against that - which is the right question, because
 // what the car meets is the stick. The cloud is all above two metres and you drive under it.
 if(t==='cotton'){
  const n=seedAt(o),f=FLOSS[(n>>>3)%5],d=wob(n,8,.1)
  const plug='#cdbfae',stick='#fff7f0',crys='#fffbe8',cherry='#e03a5a',leaf='#3f8a4c',spr='#6fd3e8'
  B(0,0,0,w*.9,l*.9,.12,plug)                                      // the paper plug it is pushed into
  for(let k=0;k<2;k++)                                             // melted sugar run down into it
   B((k?.16:-.14)+wob(n,30+k,.06),wob(n,32+k,.1),.1,.17,.15,.1+((n>>>(34+k))%3)*.04,f[k])
  B(0,0,.1,.14,.14,h-1.9,stick)                                    // the paper stick
  for(let k=0;k<3;k++)B(0,0,.6+k*(h-2.7)/3,.17,.17,.09,f[2])       // the stripe wound round it
  B(-.35+d,.25,h-2.55,1.7,1.6,1.15,f[0])                           // the left lobe of the floss
  B(.55+d,-.3,h-2.25,1.5,1.5,1.1,f[1])                             // the right lobe, pulled out higher
  B(-.15,-.55+d,h-1.5,1.3,1.2,.95,f[2])                            // a third lobe at the front
  B(.3-d,.35,h-1.15,1.4,1.3,.85,f[1])                              // the crown of the cloud
  B(-.5,.4-d,h-.75,.9,.85,.5,f[0])                                 // a fifth tucked under the crown
  B(.42+d,-.42,h-.72,.8,.75,.46,f[2])                              //   and a sixth opposite it
  B(-.75+d,-.1,h-1.2,.7,.65,.5,f[0])                               // a wisp coming off the side
  B(.78-d,.22,h-1.85,.6,.55,.42,f[1])                              //   and one off the other
  // THE SPRINKLES SIT ON TOP OF THE LOBES, not in the middle of them. Scattered round the cloud's
  // waist - which is how this was written, and how the old model wrote its four crystals - most of
  // them land INSIDE a lobe, and a box inside a box is never drawn: nine colours in the source,
  // seven on the screen. The tops are also the faces the game's camera looks down on.
  //
  // THE CRYSTALS GO ONE SURFACE FURTHER OUT, onto the lobes' SIDES, and that was the other half of
  // the same fault. A lobe's top is where the next lobe grows out of it, so a crystal standing on
  // the top of the left lobe is inside the lobe at the front: three of these four were sealed in
  // the floss and never visible from any angle (tools/buried.mjs). Each one is now cut against the
  // face of the lobe it is caught on - the lobe's own centre and size, so it follows d - and the
  // hash moves it ALONG that face and up and down it, never back into the cloud.
  // Each row is the lobe it is caught on - centre, width, length - then the height on that lobe,
  // which way it stands proud, and how far up and down the face the hash may move it. The fourth
  // sits on a lobe that is itself mostly inside the crown, so it hangs off the one face of it the
  // crown leaves out in the open and it moves the least.
  const caught=[[-.35+d,.25,1.7,1.6,h-2.0,-1,0,.22],[.55+d,-.3,1.5,1.5,h-1.7,1,0,.22],
   [-.15,-.55+d,1.3,1.2,h-1.05,0,-1,.22],[.42+d,-.42,.8,.75,h-.42,0,-1,.08]]
  caught.forEach(([lx,ly,bw,bl,z,sx,sy,jz],k)=>{                   // sugar crystals caught in the floss
   const along=((n>>>(12+k*2))%3-1)*.3
   B(lx+sx*(bw*.5+.04)+(sy?along:0),ly+sy*(bl*.5+.04)+(sx?along:0),
     z+((n>>>(13+k*2))%3-1)*jz,.13,.13,.13,crys)})
  for(let k=0;k<4;k++)                                             // sprinkles scattered on the crown
   B(.3-d+((n>>>(20+k))%3-1)*.42,.35+((n>>>(23+k))%3-1)*.4,h-.3,.14,.14,.09,spr)
  B(0,0,h-.1,.34,.34,.28,cherry)                                   // the cherry on top
  B(.16,0,h+.14,.2,.08,.08,leaf)                                   //   its stalk
  B(.3,.08,h+.16,.16,.2,.05,leaf)                                  //   and the leaf on it
  return true
 }

 // COW. 1.4 m at the shoulder, which is what h is, so every part is a fraction of it. 213 of them in
 // a +-40 sweep of seed 413, and you walk up to them - they stand in the polder fields and the
 // windmill pasture you can park in, and now beside a trough you can park next to - so the head
 // carries the detail: the jaw it chews with, the nostrils, the brow over each eye, the pink inside
 // of each ear and the yellow tag punched through one of them.
 //
 // Parts: four legs on their hooves with a knee in each, the belly, the barrel, the shoulder hump,
 // the rump and the two hip bones standing out of it, four patches of hide, the neck, head, jaw,
 // muzzle and nostrils, the brows, ears with their pink lining and the ear tag, the horns turning in
 // at the tip, the eyes, the collar and its bell, the tail with its tuft, and the udder and teats.
 //
 // THE SPOTS HAVE TO STICK OUT. Cut flush with the body they are inside it, the renderer never shows
 // them, and "the cow has four patches" is true in the source and false on the screen - which is
 // exactly the kind of thing a box count cannot catch. Each one is a shade proud.
 //
 // AND SO DOES EVERYTHING ON THE HEAD, which is where that rule was not followed and eight boxes of
 // this cow were drawn invisible (tools/buried.mjs): the nostrils and the eyes were inside the
 // muzzle, one ear's pink lining was cut exactly flush with the ear, the patch over the shoulder was
 // inside the shoulder hump, and the collar and its bell were inside the BARREL - a red band and a
 // brass bell nobody has ever seen on any cow in this world. The parts here are cut against the
 // part they sit on, not against the cow's own middle: the nostrils off the muzzle's front face,
 // the eyes out past the cheek, the lining out past the ear's tip, and the collar wide enough to
 // stand clear of the barrel on both sides with the bell hung at the throat in front of it.
 //
 // THE NECK IS NARROWER THAN THE HEAD FOR THE SAME REASON. It stands taller than the head does, so
 // wherever it is wider than the head everything on the head's sides is inside it - and with the
 // head turned the far ear swung back INTO the neck, so one of the two pink linings was visible and
 // the other was not, depending only on which way the hash made the cow look. A model with a turn, a
 // mirrored part or a style has variants, and a fix proved on one of them is not a fix.
 if(t==='cow'){
  const n=seedAt(o),patch=['#2b2b2b','#7a4a2a','#4a3a30','#8a5a34'][(n>>>3)%4]
  const hide='#f4f1ea',sh='#e6e1d6',horn='#e2d2a8',pink='#e9a0a0',ink='#1b2840',brass='#e0b23c'
  // where it is looking, how long the horns came out, which way the tail hangs: all from the hash,
  // because a field of cows all facing one way with the same horns is a herd of one cow
  const turn=wob(n,4,.3)*l,tail=wob(n,19,.5),hl=h*.14+((n>>>25)%4)*.02,hx=w*.42
  let g=0
  for(const x of [-w*.3,w*.26])for(const y of [-l*.32,l*.32]){
   const step=wob(n,g*3,.05)*w; g++                                // each leg planted a little apart
   B(x+step,y,h*.14,.19,.19,h*.44,sh)                              // the legs
   B(x+step,y,0,.23,.23,h*.14,'#3a3330')                           //   on their hooves
   B(x+step+.02,y,h*.34,.21,.21,.12,hide)                          //   with a knee in each
  }
  B(0,0,h*.42,w*.86,l*.92,h*.2,sh)                                 // the belly
  B(-w*.02,0,h*.52,w*.9,l,h*.4,hide)                               // the barrel of the body
  B(w*.2,0,h*.84,w*.4,l*.9,h*.13,hide)                             // the shoulder hump
  B(-w*.38,0,h*.54,w*.2,l*.9,h*.34,sh)                             // the rump
  for(const y of [-1,1])B(-w*.32,y*l*.38,h*.84,w*.12,l*.14,h*.08,sh) // the hip bones standing out of it
  B(-w*.3,0,h*.9,w*.18,l*.5,h*.06,patch)                           // the patch over its back
  B(w*.06,l*.26,h*.6,w*.34,l*.52,h*.26,patch)                      //   the one down one flank
  B(-w*.16,-l*.27,h*.56,w*.2,l*.5,h*.22,patch)                     //   another on the other
  B(w*.24,-l*.24,h*.955,w*.14,l*.4,h*.05,patch)                    //   and one over the shoulder hump
  B(w*.36,turn*.4,h*.68,w*.26,l*.5,h*.28,hide)                     // the neck
  B(hx+.1,turn,h*.64,w*.26,l*.56,h*.26,hide)                       // the head, turned where it looks
  B(hx+.16,turn*1.1,h*.58,w*.2,l*.44,h*.08,sh)                     //   the jaw it chews with
  B(hx+.3,turn*1.2,h*.62,w*.13,l*.44,h*.15,pink)                   //   the muzzle
  for(const y of [-1,1]){
   B(hx+.3+w*.065+.01,turn*1.2+y*l*.1,h*.68,.05,.07,.05,ink)       //   the nostrils, out of the muzzle
   B(hx+.18,turn+y*l*.22,h*.79,w*.08,l*.16,.05,sh)                 // the brow over each eye
   B(hx+.06,turn+y*l*.36,h*.8,w*.1,l*.2,.07,sh)                    // the ears
   B(hx+.07,turn+y*l*.42,h*.8+.02,w*.07,l*.16,.06,pink)            //   pink lining out past the ear's tip
   B(hx+.02,turn+y*l*.2,h*.88,.07,.07,hl,horn)                     // the horns
   B(hx+.04,turn+y*l*.22,h*.88+hl,.09,.14,.07,horn)                //   turning in at the tip
   B(hx+.2,turn+y*l*.29,h*.74,.06,.06,.06,ink)                     // the eyes, out past the cheek
  }
  B(hx+.04,turn-l*.44,h*.76,.06,.09,.09,brass)                     // the tag punched through one ear
  B(w*.36,0,h*.58,w*.3,l*1.06,.08,'#b4402f')                       // the collar, round the barrel
  B(w*.46,turn*.2,h*.5,.13,.13,.14,brass)                          //   with a bell hung at the throat
  B(-w*.46,tail*l*.3,h*.5,.1,.1,h*.32,sh)                          // the tail
  B(-w*.46-tail*.1,tail*l*.5,h*.34,.13,.13,.16,patch)              //   and its tuft
  B(-w*.1,0,h*.3,w*.2,l*.5,h*.12,pink)                             // the udder
  for(const y of [-1,1])B(-w*.1,y*l*.14,h*.24,.06,.06,.08,pink)    //   and its teats
  return true
 }

 // TROUGH. NEW. A stock trough at the field edge - the thing a pasture full of cattle was missing.
 // Knee high, so nothing on it is seen from further than a car's length, and the detail is the
 // plumbing you would look at while standing beside it.
 //
 // Parts: the mud the hooves have churned round it and the puddle off one end, the stone chock under
 // the low corner, the four plank sides with the dark liner inside them and the capping rail along
 // each long side, the water and the algae creeping along one end, the standpipe with its rust
 // streak and the tap on it, the float valve arm and its ball, a plank that has come away and leans
 // against the side, and the bucket turned upside down beside it.
 if(t==='trough'){
  const n=seedAt(o)
  const plank='#7a5c3a',liner='#5e4529',water='#4e86a8',algae='#4c7a46'
  const pipe='#8e9298',mud='#6b6252',stone='#9a948a',rust='#8a6a52',zinc='#b9b2a0'
  const lean=wob(n,3,.04)
  B(wob(n,5,.1),wob(n,7,.1),-.06,w*1.2,l*1.25,.12,mud)             // the mud churned round it
  B(-w*.46+wob(n,9,.2),l*.6,-.03,w*.34,l*.34,.06,water)            //   and the puddle off one end
  B(w*.4,-l*.36,0,w*.2,l*.2,.1,stone)                              // the stone chock under the low corner
  for(const y of [-1,1])B(lean,y*l*.44,.06,w,l*.12,h*.9,plank)      // the long plank sides
  for(const x of [-1,1])B(lean+x*w*.46,0,.06,w*.08,l*.8,h*.9,plank) //   and the ends
  // THE WATER HAS TO SIT ON TOP OF THE LINER, not inside it. Cut flush, or - as this was written
  // first - with the liner standing higher than the water, the surface is INSIDE a solid box, the
  // renderer never shows it, and "the trough has water in it" is true in the source and false on the
  // screen: the catalogue card came back as an empty wooden crate. The liner stops at .42 of the
  // height and the water lies on it, with the plank sides standing clear above both.
  B(lean,0,.08,w*.84,l*.72,h*.5,liner)                             // the dark liner inside them
  B(lean,0,h*.6,w*.82,l*.7,.1,water)                               // the water lying on it
  B(lean-w*.3,0,h*.7,w*.2,l*.62,.06,algae)                         //   with algae creeping along one end
  for(const y of [-1,1])B(lean,y*l*.46,h*.9,w*1.02,l*.1,.07,plank)  // the capping rail along each side
  B(w*.44,-l*.46,.04,.11,.11,h*1.5,pipe)                           // the standpipe
  B(w*.44,-l*.46,h*.6,.14,.14,.2,rust)                             //   its rust streak
  B(w*.44,-l*.34,h*1.3,.1,.16,.1,pipe)                             //   and the tap on it
  B(w*.3,-l*.3,h*.86,.3,.07,.05,pipe)                              // the float valve arm
  B(w*.14,-l*.3,h*.78,.18,.18,.16,zinc)                            //   and its ball
  B(-w*.5-.1,l*.2,.02,.1,l*.4,h*1.1,plank)                         // a plank come away, leaning on it
  B(-w*.34,-l*.5,0,.3,.3,.3,zinc)                                  // the bucket, upside down beside it
  B(-w*.34,-l*.5,.3,.26,.26,.05,zinc)                              //   on its base
  B(-w*.34,-l*.5,.14,.06,.42,.1,pipe)                              //   and its handle, flopped over it
  return true
 }

 // SCARECROW. NEW. 2.4 m of it, which stands a good head over the 1.7 m player, because a scarecrow
 // you look down on is a doll. One per field, so it can carry the boxes a crop row cannot.
 //
 // Parts: the scuffed earth round its foot and the two stones wedging the post in, the post, the
 // cross arm, the shirt with its shoulder yoke and the patch sewn on it, two sleeves with a straw
 // hand out of each, straw bursting out at the collar, the sack head with its two eyes and stitched
 // mouth, the cord tied round its neck, the hat brim and crown, the tin can hung off one arm to
 // rattle in the wind, and the crow that is sitting on the other arm entirely unbothered.
 //
 // The crow is on one arm or the other by the hash and it is INSIDE the arm's span either way: what
 // a model reaches sideways is cached per shape in models.js and the residual that varies with
 // position is held under half of SPREAD_MARGIN by tools/roofcut.mjs, so a part that swings the
 // widest box about by a metre depending on where it stands is a part that breaks that bound.
 if(t==='scarecrow'){
  const n=seedAt(o)
  const post='#6b5238',shirt='#4a7fa8',patch='#b4402f',sack='#d8c49a'
  const ink='#2f3138',hat='#d8aa4e',straw='#f0c969',crow='#2b2b2b',soil='#8d8775'
  const lean=wob(n,3,.05),side=((n>>>7)&1)?1:-1,arm=h*.62,nod=wob(n,11,.08)
  B(lean*.4,0,-.04,w*.92,l*.92,.07,soil)                           // the scuffed earth round its foot
  for(const y of [-1,1])B(w*.2*y,y*l*.3,0,w*.22,l*.2,.14,soil)     //   and the stones wedging it in
  B(lean,0,0,w*.13,w*.13,h*.86,post)                               // the post
  // THE ARMS GO ACROSS THE X AXIS, AND THEY REACH PAST THE ITEM'S OWN BOX. Both of those were
  // learned from the card rather than reasoned about. This projection puts a point at (x,y) on
  // screen at x*0.839 + y*0.544, so an arm laid along y buys only 0.54 of the separation the same
  // arm laid along x buys, and it buys it along the SAME screen diagonal the body already occupies -
  // one arm in front of the chest and the other hidden behind it. Written that way with the sleeves
  // half a metre out, the catalogue card came back as a scarecrow with no arms at all, twice. Along
  // x they separate cleanly, and they reach 0.95 m from the post - past the 1.2 m box the item
  // claims, the way a tree's canopy passes its trunk. The face then has to look along y, which is
  // why the eyes and the mouth are on the +y side of the head and the hash nods it in x.
  B(lean,0,arm,w*1.5,l*.12,.1,post)                                // the cross arm
  B(lean,0,h*.42,w*.38,l*.42,h*.3,shirt)                           // the shirt
  B(lean,0,h*.66,w*.42,l*.46,h*.08,shirt)                          //   its shoulder yoke
  B(lean+w*.1,l*.22,h*.5,w*.12,.04,h*.1,patch)                     //   and the patch sewn on it
  for(const x of [-1,1]){
   B(lean+x*w*.52,0,arm-.04,w*.34,l*.16,.13,shirt)                 // the sleeves
   B(lean+x*w*.72,0,arm-.08,w*.14,l*.12,.15,straw)                 //   with a straw hand out of each
  }
  // THE RUFF AND THE CORD ARE WIDER THAN WHAT THEY ARE TIED ROUND. The shirt's yoke ends exactly
  // where the sack head begins, so there is no gap between them for a part cut to the body's own
  // width to show in: the straw at the collar and the cord round the neck were both sealed between
  // the two and never visible from any angle (tools/buried.mjs). The straw now stands clear of the
  // yoke all round and the cord sits above it, clear of the head.
  B(lean,0,h*.73,w*.5,l*.52,.08,straw)                             // straw bursting out at the collar
  B(lean*1.4+nod,0,h*.74,w*.34,l*.34,h*.2,sack)                    // the sack head
  B(lean*1.4+nod,0,h*.76,w*.38,l*.4,.05,ink)                       //   the cord tied round its neck
  for(const x of [-1,1])B(lean*1.4+nod+x*w*.09,l*.17,h*.84,.06,.04,.06,ink)   // the eyes
  B(lean*1.4+nod,l*.17,h*.79,w*.14,.04,.03,ink)                    //   and the stitched mouth
  B(lean*1.6+nod,0,h*.93,w*.52,l*.52,.05,hat)                      // the hat brim
  B(lean*1.6+nod,0,h*.96,w*.28,l*.28,h*.08,hat)                    //   and its crown
  B(lean-side*w*.6,0,arm-.24,.07,.07,.16,ink)                      // the tin can hung off one arm
  B(lean+side*w*.56,0,arm+.1,w*.18,l*.14,.14,crow)                 // the crow sitting on the other
  B(lean+side*w*.62,0,arm+.2,w*.1,l*.1,.1,crow)                    //   its head
  B(lean+side*w*.67,0,arm+.22,.06,.06,.05,hat)                     //   its beak
  B(lean+side*w*.46,0,arm+.12,w*.12,l*.08,.05,crow)                //   and its tail
  return true
 }

 return false
}
