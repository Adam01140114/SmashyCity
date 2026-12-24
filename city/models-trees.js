// Trees - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// oak pine palm snowpine willowrow deadtree cypressHill canopy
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
// TWO OF THESE STAYED WHERE THEY WERE, on purpose:
//   willowrow   - city/verge.js, inside vergeModel(). It is a roadside planting that follows the
//                 verge's own rise along its six-metre run, and it is already written there as two
//                 pollarded willows.
//   cypressHill - city/hills.js, inside heights.prop(). heights.prop() is asked BEFORE this chain,
//                 so a claim here would be dead code that never draws a thing.
// Claiming either name in this file would not move it, it would break it. Leave them.
import {mix} from './region.js'

// A TREE'S OWN NUMBER, steady for the life of the world. The chunk mesh is built once and kept, so
// anything that varies has to vary by WHERE a tree is and never by when it is drawn (AUDIT.md, "What
// a chunk mesh can and cannot do"); and a position in metres has to go through mix() or the low bits
// never move, which is exactly what `&1` and `%3` read (AUDIT.md, "Hashing a position"). The style is
// folded in so the catalogue page - which builds every model at x:0, y:0 - still shows the varieties
// apart from each other.
const seedOf=(o,s)=>(mix(0,Math.round(o.x),Math.round(o.y))+(s|0)*7919)>>>0

// NOTHING WIDE BELOW CAR HEIGHT. tools/sizes.mjs measures what a model draws under 1.6 m against the
// box its item claims, and a tree claims its TRUNK - 0.65 m for a 13 m pine. So every skirt, bough
// and leaf mass in this file starts at or above SKIRT, and the only things below it are the trunk and
// its root flare, both sized from the claimed box rather than from a constant. That last part
// matters: near the treeline alpine.js shrinks a tree to 45% of its height and 60% of its width, so a
// hard-coded "1.8 m up" is not safe and a hard-coded "1 m wide" is not either.
const SKIRT=1.66

export function treesModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='oak'){
  // A broadleaf in four canopy tiers with three lobes pushed out of the silhouette, on a trunk that
  // kinks where it forks. Parts you can name: two root flares, the lower trunk, the upper trunk, the
  // main bough, the stub of one that broke, four canopy tiers, three outer lobes, two clumps hanging
  // under the skirt, the sunlit cap on the crown. 1,013 of these in the world, so the boxes go on the
  // silhouette and the tiers, which is what reads at distance - no bark detail nobody gets close to.
  const n=seedOf(o,s),j=n&2?1:-1
  const LEAF=n&1?['#4e8a39','#6faa3e','#83be42','#a3d34a','#bfe063']
                :['#44803a','#639f3d','#7cb641','#9ccb47','#b9de5c']
  const bk='#9a6343',dk='#7a4d31',lm='#8a5a3c'
  const fw=Math.max(.5,w*1.3),tw=Math.max(.38,w*.92)
  B(j*.14*w,-.1*w,-.24,fw,fw*.78,.5,dk)                        // root flare, one slab across the other
  B(-j*.1*w,.16*w,-.2,fw*.74,fw,.42,bk)
  B(0,0,.18,tw,tw*1.03,h*.36,bk)                               // the trunk up to the fork
  B(j*.13,-.07,h*.33,tw*.8,tw*.82,h*.3,dk)                     // and on past it, kinked
  const base=Math.max(SKIRT,h*.28),top=h*.97,sp=Math.max(1.4,top-base),th=sp*.37,gap=(sp-th)/3
  const R=Math.min(2.5,.9+h*.19)
  B(j*.72,.12,Math.max(SKIRT,h*.4),R*1.3,.3,.26,lm)            // the main bough out of the fork
  B(-j*.3,-.5,Math.max(SKIRT,h*.52),.24,.8,.22,lm)             // the stub of one that broke off
  for(let i=0;i<4;i++){
   const d=2*R*[1,.93,.74,.48][i]
   B(j*i*.07,-i*.05,base+i*gap,d,d*.95,th,LEAF[i])             // four tiers, each set off the last
  }
  // Three lobes pushed out of the silhouette, each on its own side and in its own order - this is the
  // part that tells two oaks on one street apart from twenty metres away.
  const dirs=[[1,.35],[-.5,-.9],[.2,.95]]
  for(let i=0;i<3;i++){
   const [ax,ay]=dirs[(i+(n>>>3&3))%3]
   B(j*ax*R*.62,ay*R*.62,base+(i+.4)*gap,R*.95,R*.9,th*.8,LEAF[(i+1)%5])
  }
  B(j*R*.44,-R*.3,Math.max(SKIRT,base-.36),R*.8,R*.75,.5,LEAF[0])  // clumps under the skirt, so the
  B(-j*R*.32,R*.4,Math.max(SKIRT,base-.3),R*.7,R*.7,.46,LEAF[1])   // underside is not a flat disc
  B(j*.18,-.14,Math.max(SKIRT,top-.2),R*.8,R*.75,.42,LEAF[4])      // the sunlit cap on the crown
  return true
 }

 if(t==='pine'&&o.grove==='redwood'){
  // The giants - 12 to 50 m, and the one tree in the game you have to look up at. Parts: three
  // buttress slabs at the foot, three trunk segments tapering to the crown, two strips of the fibrous
  // bark a redwood is known for, seven foliage tiers, two boughs held out of the column, a crown cap.
  const n=seedOf(o,s),j=n&2?1:-1
  const NDL=n&1?['#17463f','#1d5345','#205e4b','#307655','#508c55']
                :['#154840','#1b5748','#24654e','#347a57','#558f58']
  const bk='#733f30',dk='#59352c',lt='#8a4d38'
  // The buttress is the one thing here that is wide at car height, so it is sized from the box the
  // item claims and from the tree's height, never from a constant: alpine.js stunts a redwood to 45%
  // of its height and 60% of its width, and a flat 1.3 m slab on a 0.37 m box is the kind of overhang
  // tools/sizes.mjs is there to catch.
  const bw=Math.min(1.9,Math.max(w*1.6,Math.min(1.28,h*.045,w*2.1)))
  B(0,0,-.6,bw,bw,2.2,dk)                                      // the buttress, three slabs of it
  B(j*bw*.21,-bw*.14,-.5,bw*.72,bw*.8,3.3,bk)
  B(-j*bw*.18,bw*.21,-.4,bw*.66,bw*.6,2.6,lt)
  B(0,0,1.4,bw*.62,bw*.64,h*.42,bk)                            // the trunk, three tapering segments
  B(j*.1,-.06,h*.4,bw*.5,bw*.52,h*.3,dk)
  B(0,0,h*.68,bw*.36,bw*.38,h*.3,bk)
  B(j*bw*.3,0,2.2,.14,bw*.5,h*.3,lt)                           // two strips of the fibrous bark
  B(-j*bw*.28,.1,3.1,.14,bw*.44,h*.24,dk)
  const base=Math.max(2.6,h*.3),top=h*.95,sp=top-base,sh=sp*.22,gap=(sp-sh)/6
  const rd=Math.min(6.4,2*(1.4+h*.055))
  for(let i=0;i<7;i++)
   B(j*(i%2?.5:-.4),(i%3-1)*.4,base+i*gap,rd*(1-i*.1),rd*(1-i*.1)*.95,sh,NDL[i%5])
  B(j*rd*.34,.4,base+gap*1.4,rd*.5,rd*.17,sh*.7,NDL[1])        // two boughs out of the lower tiers
  B(-j*rd*.3,-rd*.19,base+gap*3.2,rd*.4,rd*.18,sh*.6,NDL[3])
  B(0,0,top,rd*.3,rd*.29,sp*.1,NDL[4])                         // the cap on the crown
  return true
 }

 if(t==='pine'&&o.grove==='amber'){
  // The autumn grove - a broad crown in five staggered masses rather than a cone, because what makes
  // an amber grove read is the colour and the mass, not the conifer shape. Parts: two root flares, two
  // trunk segments, three bare boughs showing through the leaves, five leaf masses, two sunlit caps
  // and the drift of fallen leaves round the foot.
  const n=seedOf(o,s),j=n&2?1:-1
  const L=[['#9b3a2b','#c0452a','#e0652c','#ff8440','#ffb45e'],
           ['#8d4a1c','#c66a1c','#ec9821','#ffce43','#ffe69a'],
           ['#8a2f2c','#b23a28','#d9512c','#f65d31','#ff9a5c']][n%3]
  const bk='#643e31',dk='#4d3027'
  const fw=Math.max(.5,w*1.34),tw=Math.max(.4,w)
  B(j*.14*w,-.1*w,-.22,fw,fw*.8,.48,dk)
  B(-j*.1*w,.16*w,-.18,fw*.76,fw,.4,bk)
  B(0,0,.2,tw,tw*1.04,h*.4,bk)
  B(j*.16,-.08,h*.37,tw*.8,tw*.8,h*.3,dk)
  const base=Math.max(SKIRT,h*.3),top=h*.96,sp=Math.max(1.5,top-base),mh=sp*.4,gap=(sp-mh)/4
  const R=Math.min(2.4,.95+h*.2)
  B(j*R*.52,.25,Math.max(SKIRT,h*.42),R*1.1,.32,.28,dk)        // three bare boughs through the leaves
  B(-j*R*.36,-.5,Math.max(SKIRT,h*.55),.26,R*.75,.24,dk)
  B(j*R*.3,-R*.34,Math.max(SKIRT,h*.66),R*.7,.24,.22,bk)
  B(-j*.3*w,-.34*w,-.12,fw*.9,fw*.86,.16,L[1])                 // the leaves that have come down already
  B(j*.5*w,.3*w,-.1,fw*.6,fw*.7,.14,L[3])
  for(let i=0;i<5;i++){
   const a=i*1.8+(n>>>4&3)*.5,d=2*R*(1-i*.14)
   B(Math.cos(a)*R*.28,Math.sin(a)*R*.28,base+i*gap,d,d*.95,mh,L[i])
  }
  B(j*.3,-.2,Math.max(SKIRT,top-.3),R*.9,R*.85,.5,L[4])        // the two masses the sun gets to
  B(-j*.4,.3,Math.max(SKIRT,top-.7),R*.7,R*.66,.44,L[3])
  return true
 }

 if(t==='pine'){
  // The ordinary conifer, and the 'fir' grove with it: five needle skirts narrowing to a bare leader
  // with a lit tip. Parts: two root flares, two trunk segments, five skirts, two boughs pushed out of
  // the lower ones, the leader, its tip, a cluster of cones. 848 in the world - the skirts and the
  // leader are the silhouette, and that is where the boxes went.
  const n=seedOf(o,s),j=n&2?1:-1
  const NDL=n&1?['#1f5a46','#235549','#276c51','#348359','#5da65d']
                :['#1d5750','#225857','#277163','#368c71','#63a878']
  const bk='#795441',dk='#5b3e2f',cone='#6b4a2f'
  const fw=Math.max(.46,w*1.32),tw=Math.max(.34,w*.95)
  B(j*.13*w,-.1*w,-.22,fw,fw*.8,.46,dk)
  B(-j*.12*w,.14*w,-.18,fw*.78,fw,.38,bk)
  B(0,0,.16,tw,tw*1.04,h*.46,bk)
  B(j*.05,-.03,h*.44,tw*.78,tw*.8,h*.34,dk)
  const base=Math.max(SKIRT,h*.24),top=h*.93,sp=Math.max(1.6,top-base),sh=sp*.3,gap=(sp-sh)/4
  const R=Math.min(2.45,.6+h*.19)
  for(let i=0;i<5;i++)B(j*i*.04,-i*.03,base+i*gap,2*R*(1-i*.175),2*R*(1-i*.175)*.96,sh,NDL[i])
  B(j*R*.6,.2,Math.max(SKIRT,base+gap*.5),R*1.15,R*.5,sh*.6,NDL[1])      // a bough out of the second
  B(-j*R*.5,-R*.55,Math.max(SKIRT,base+gap*1.6),R*.8,R*.7,sh*.55,NDL[2]) // skirt, one out of the third
  B(j*.04,-.02,top,tw*.62,tw*.6,h*.05,dk)                      // the bare leader
  B(j*.04,-.02,top+h*.045,R*.3,R*.3,h*.05,NDL[4])              // and the lit tip on it
  B(j*R*.4,R*.3,base+gap*2.2,.3,.3,.34,cone)                   // a cluster of cones
  B(j*R*.3,R*.42,base+gap*2.2+.1,.24,.24,.26,cone)
  return true
 }

 if(t==='palm'){
  // A fan palm: a leaning trunk of stacked ring segments, a fibrous boot at the foot, eight fronds
  // that each step out and DOWN in three cubes, two dead fronds still hanging, the coconuts. The
  // fronds used to be 48 quads and 48 strokes - eight stepped chains of cubes are 24 boxes, so this
  // is both FEWER draws and more cubey (RENOVATION.md). The trunk follows the item's own height now:
  // it was fixed at 5.7 m whatever the item claimed, so a 12 m palm on the Strip drew six.
  const n=seedOf(o,s),j=n&2?1:-1
  const FR=n&1?['#2c935d','#36ab64','#76c747','#a8d14a']
               :['#27865a','#2f9d60','#69bd43','#9ac948']
  const tl='#ad7751',td='#986343',bo='#7c5234',dead='#9c7a3e',nut='#5e421f'
  const H=Math.max(2.2,h-1.4),segs=Math.max(5,Math.min(13,Math.round(H/.76))),sg=H/segs
  const lean=((n>>>3)%3-1)*.4,tw=Math.max(.34,w*.82)
  B(lean*.1,0,-.2,w*1.35,w*1.3,.5,bo)                          // the fibrous boot round the foot
  B(lean*.2,0,.28,w*1.1,w*1.05,.44,td)
  for(let i=0;i<segs;i++)
   B(lean*i*.14,0,.6+i*sg,tw*(1-i*.012),tw*1.04*(1-i*.012),sg,i%2?td:tl)  // ring segments, two tones
  const cx=lean*segs*.14,cz=.6+segs*sg
  B(cx,0,cz,tw*1.3,tw*1.25,.4,bo)                              // the crown boss they all come out of
  for(let f=0;f<8;f++){
   const a=f*Math.PI/4+((n>>>5)&7)*.19,dx=Math.cos(a),dy=Math.sin(a)
   for(let k=0;k<3;k++){
    const r=.62+k*.74,d=.74-k*.2
    B(cx+dx*r,dy*r,cz+.5-k*k*.26,d,d,d*.52,FR[(f+k)%4])        // out and down: the droop, in steps
   }
  }
  B(cx+j,-.5,cz-.5,.5,.5,.8,dead)                              // two dead fronds, not yet fallen
  B(cx-j*.8,.6,cz-.7,.46,.46,.9,dead)
  B(cx+.34,.2,cz-.1,.34,.34,.3,nut)                            // the coconuts under the crown
  B(cx-.3,-.26,cz-.12,.3,.3,.28,nut)
  return true
 }

 if(t==='snowpine'){
  // A conifer under snow load. Parts: two root flares and the drift round them, two trunk segments,
  // four needle skirts each with its own cap of snow, a bough bent down with the weight and the snow
  // sitting on it, the bare leader, its lit tip, the cap of snow on that. It follows the item's own
  // height now too - every snowpine used to draw 6.4 m tall, so a 13 m one up the mountain was half
  // the size of the box it claimed.
  const n=seedOf(o,s),j=n&2?1:-1
  const NDL=n&1?['#17564a','#1f6b50','#2a7a55','#3a8c5e']
                :['#1a5244','#24684e','#307f58','#429162']
  const bk='#7b5236',dk='#5e3d26',sn='#f4f8fc',sh='#dbe8f5'
  const fw=Math.max(.5,w*1.35),tw=Math.max(.36,w*.95)
  B(j*.13*w,-.1*w,-.2,fw,fw*.8,.42,dk)
  B(-j*.12*w,.15*w,-.16,fw*.76,fw,.34,bk)
  B(j*.04*w,0,.2,fw*.8,fw*.78,.14,sn)                          // the drift settled round the foot
  B(0,0,.24,tw,tw*1.04,h*.4,bk)
  B(j*.07,-.04,h*.38,tw*.8,tw*.82,h*.3,dk)
  const base=Math.max(SKIRT,h*.22),top=h*.86,sp=Math.max(1.7,top-base),sk=sp*.34,gap=(sp-sk)/3
  const R=Math.min(2.3,.55+h*.2)
  for(let i=0;i<4;i++){
   const d=2*R*(1-i*.2)
   B(j*i*.05,-i*.04,base+i*gap,d,d*.96,sk,NDL[i])
   B(j*i*.05,-i*.04,base+i*gap+sk,d*.84,d*.8,.2+(3-i)*.04,i%2?sn:sh)   // and the snow lying on it
  }
  const bz=Math.max(SKIRT,base+gap*.6)
  B(j*R*.6,.22,bz,R*1.1,R*.5,sk*.5,NDL[1])                     // the bough the load has bent down
  B(j*R*.6,.22,bz+sk*.5,R*.95,R*.44,.16,sn)
  B(j*.03,0,top,tw*.6,tw*.6,h*.07,dk)                          // the bare leader
  B(j*.03,0,top+h*.06,R*.34,R*.34,h*.05,NDL[3])
  B(j*.03,0,top+h*.11,R*.26,R*.26,.22,sn)                      // the snow that caps it
  return true
 }

 if(t==='deadtree'){
  // a weathered trunk with the few limbs left on it, bark peeling to pale wood, a bracket fungus
  B(0,0,0,.45,.45,h,'#6b6461')
  B(.08,.08,h*.2,.3,.3,h*.46,'#7c736d')                       // the pale strip where the bark has gone
  B(.6,0,h*.55,1.2,.18,.18,'#6b6461');B(1.1,0,h*.55,.18,.18,1.2,'#625b58')
  B(-.4,0,h*.75,.18,1,.18,'#625b58');B(-.4,-.4,h*.75,.16,.16,.9,'#6b6461')
  B(1.1,0,h*.55+1.2,.22,.22,.14,'#575049')                    // the splintered end of the broken limb
  B(.26,.2,h*.34,.34,.26,.07,'#b9a882');B(.26,.2,h*.34+.07,.26,.2,.05,'#8f8468')   // bracket fungus
  B(-.2,.22,.06,.5,.4,.12,'#5a6b4a')                          // moss at the foot
  return true
 }

 if(t==='canopy'){
  // The forecourt roof over the pumps - 14 x 9 and 5 m to the deck, and the one model in this file
  // you drive UNDER, so nothing on it hangs below 4.2 m. Parts: four base plates, four columns each
  // with the red guard sleeve a car bumps, the soffit, a fascia band and a white stripe on all four
  // sides, the cap on the roof edge, six light panels recessed under the deck, the board hung off
  // the front.
  const n=seedOf(o,s)
  const pale='#d8d4ca',grey='#b0aa9e',cream='#f2efe6',red='#e03a3a',dred='#b8291f',cap='#3a4a66',lit='#fff6cf'
  const px=w/2-1.2,py=l/2-1.2,deck=h-.7
  for(const x of [-px,px])for(const y of [-py,py]){
   B(x,y,0,.9,.9,.18,grey)                                     // the plate it is bolted down to
   B(x,y,.18,.5,.5,deck-.18,pale)                              // the column
   B(x,y,.18,.62,.62,1.1,red)                                  // and the guard sleeve round its foot
  }
  B(0,0,deck,w,l,.46,cream)                                    // the soffit
  for(const d of [-1,1]){
   B(0,d*(l/2-.14),deck,w,.28,.62,red)                         // the fascia, on all four sides
   B(d*(w/2-.14),0,deck,.28,l,.62,red)
   B(0,d*(l/2-.17),deck+.2,w*.99,.28,.16,cream)                // and the stripe round it
   B(d*(w/2-.17),0,deck+.2,.28,l*.99,.16,cream)
  }
  B(0,0,deck+.62,w+.2,l+.2,.22,cap)                            // the cap on the roof edge
  for(const y of [-l*.22,l*.22])for(const x of [-w*.26,0,w*.26])
   B(x,y,deck-.1,2.2,1.1,.12,lit)                              // six light panels under the deck
  B(n&1?2.2:-2.2,-l/2-.2,deck-1.5,3.4,.2,1.1,dred)             // the board, on whichever side faces out
  B(n&1?2.2:-2.2,-l/2-.2,deck-1.62,3.6,.26,.14,grey)
  return true
 }
 return false
}
