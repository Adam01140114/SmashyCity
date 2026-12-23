// GROUND COVER.
//
// Robert, with a screenshot of the city beside one of Cedar Pass: "you see how colorful and vibrant
// and filled the world looks? ... now compare this to the second screenshot of the forrest, you see
// how much emptier it looks? ... ideally id expect grass and flowers instead of flat monogreen ground".
//
// He is right, and the reason is structural rather than artistic. A city chunk is full of things that
// were each worth modelling - signs, stalls, parked cars, markings, awnings - while a rural chunk gets
// a 4x4 grid of trees with a third of them skipped, on one flat colour. The trees are fine. What is
// missing is everything UNDER them.
//
// This draws straight into the chunk's mesh, the way the roadside walls and the masonry do, rather
// than adding items: it is built once when the chunk is built and costs nothing per frame, and it
// stays out of `b.items` so the loops that walk items every frame do not grow.
//
// Everything here asks the world what the ground is before it draws. A tuft of grass on the tarmac
// would be worse than bare ground.

// Greens that are near each other but not the same: the point is to break up one flat colour, so the
// spread matters more than any single value.
const BLADES=['#3f7a3e','#4b8c45','#356b38','#56994d','#2f6033']
const DRY=['#8a8a4a','#9c9455','#7a7a44']
const SAND_SCRUB=['#8c8358','#9a9065','#7d7550']
const SNOW_SCRUB=['#5e7a6a','#6d8a78']
const PETALS=['#e8e2a0','#e6b8d6','#f0d68a','#dcdcee','#f2a0a0','#c8b0e0']
const MUSH=['#c86a52','#e0d8c4']
const LOG='#6b543c', MOSS='#4a7a46', STONE='#8d8d92'

// a tiny deterministic generator: the same chunk always grows the same plants
// mix() comes from region.js because the undergrowth below keys on a tree's position, and a
// hand-rolled hash on world coordinates read with % does not mix its high bits down - that cost a
// whole session once, with cabins coming out 0 of 76 because they sit on a grid.
import {mix} from './region.js'
const rnd=s=>{let t=s+0x6D2B79F5;return()=>{t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

// Which plants a zone grows. The ground type decides whether anything grows at all; this decides what
// it looks like when it does, so a desert gets scrub and a wood gets ferns without either needing a
// list of zone names.
// THE STREET'S OWN NEAR LAYER.
//
// The city has the best middle layer in the game - signs, stalls, awnings, parked cars - and the
// worst near layer: bare tarmac from kerb to kerb, the same shade for miles. Everything below is
// flat (a few centimetres at most, so nothing to drive over) and most of it is barely a shade off
// the asphalt, because a road reads as worn, not as decorated. The bright things - litter, a drifted
// leaf - are small, rare, and kept in the gutter where they would actually collect.
const TARMAC=['#3b3b40','#36363b','#414147','#333338']     // patches, a shade either side of the road
const STAIN=['#2e2e32','#2a2a2d']                          // oil, down the middle of a lane
const IRON='#4a4a4e', IRON_DARK='#3a3a3d'                  // drain covers and manholes
const LITTER=['#d8d2c4','#c4b9a6','#9fb0c0','#c08a6a']     // paper, card, a cup
const LEAVES=['#9a7a3c','#8a6a34','#a88a46','#7c6a3a']     // what gathers along a kerb
const PAINT='#d8d2b8'                                      // a worn-off patch of old marking

const HARD=new Set(['road','bridge','stone','gravel','ballast','concrete'])

// Industrial ground - a freight yard, an airfield apron, a depot - is a large flat expanse that was
// getting the same marks as a high street. It is not a street: it is painted into bays, things are
// stacked on it, and it holds water where it has settled.
const INDUSTRIAL=/freight|yard|airport|airfield|army|base|training|depot|industr|works|quarry|docks/i
const BAY=['#c8b43c','#d8c850','#b8a434']                  // the yellow bay markings, faded unevenly
const PALLET=['#9a7a4c','#8a6c42','#a8865a']
const PUDDLE=['#3a4248','#333a40']
const CRATE=['#7a6a52','#6a5c48','#8a7a60']

// Ice and lava were the last two ground types in the world with nothing on them at all.
const ICE_CRACK=['#bcd8e4','#a8c8d8','#cfe4ee']
const ICE_SNOW=['#eef4f8','#e2ecf2']
const ICE_THIN=['#5c7a88','#4e6c7a']
const CRUST=['#2a2226','#201a1e','#332a2e']                 // cooled lava, which is nearly black
const GLOW=['#ff7a28','#ff9c3c','#e85a18']

function palette(ground,zone){
// Density, which is the whole argument here. The first attempt used n:1, the same as open grass, and
// the street came out BLOTCHY - about 190 placements in a 48 m chunk, half of them patches, which
// reads as a rash rather than as worn tarmac. A real street has a handful of repairs and a drain or
// two, so this is a tenth of the vegetation rate: roughly 22 things per chunk, of which about seven
// are patches. Looked at before and after; the number came from the screenshot, not from taste.
 if(ground==='ice')return {ice:true,n:.1}
 if(ground==='lava')return {lava:true,n:.16}
 if(HARD.has(ground)){
  const yard=INDUSTRIAL.test(zone||'')&&ground!=='road'&&ground!=='bridge'
  return {hard:true,yard,n:yard?.14:ground==='road'||ground==='bridge'?.12:.07}
 }
 if(ground==='sand')return {blade:SAND_SCRUB,n:.5,flower:.04,fern:0,log:.1,rock:.5}
 if(ground==='snow')return {blade:SNOW_SCRUB,n:.55,flower:.02,fern:.1,log:.3,rock:.4}
 if(ground==='dirt'||ground==='mud')return {blade:DRY,n:.7,flower:.06,fern:.1,log:.4,rock:.5}
 if(ground!=='grass')return null
 const wood=/forest|wood|pines|cedar|redwood|cypress|hollow/i.test(zone||'')
 return wood
  ? {blade:BLADES,n:1.25,flower:.1,fern:.5,log:.7,rock:.45,mush:.3}   // under trees: ferns, logs, moss
  : {blade:BLADES,n:1,flower:.3,fern:.08,log:.2,rock:.3}              // open ground: flowers
}

// THE SCENIC DISTRICTS, which are the emptiest places in the game and the best-looking.
//
// Measured: Glasswater Falls, Heron Summit and Twin Forks are 94%, 94% and 87% GRASS, with 5-7% road
// threading through, and 1.2 to 6.0 items in a whole chunk - against 30 in an Old town chunk. They
// are also excluded from the roadside furniture (every one of the ten thinnest zones is 0%
// roadside), because they are hand-built landscapes where the road wanders rather than running down
// a chunk edge, so the verge machinery has nothing to attach to.
//
// What they have is a near layer and nothing at EYE HEIGHT. So the open ones get what open upland
// actually has standing in it: boulders the size of a car, low rock outcrops, and the odd leaning
// slab. Drawn into the chunk mesh like the rest of the ground cover, so it costs nothing per frame,
// and keyed on the chunk's own flags rather than on a list of names - a district added later is
// covered without anyone remembering to add it.
const BOULDER=['#7d7a82','#6e6b74','#8b8790','#656069']
const LICHEN=['#8a9a72','#9aa884']
// The undergrowth greens, a little darker and bluer than open grass so a ring reads as shade.
// Fallen needles and leaves: duller and browner than any living green, so it never reads as a
// plant drawn too flat. NOT called LITTER - that name is taken, forty lines up, by street litter
// (paper, card, a cup). The file would not even load with two of them, which is the cheap version
// of this mistake; the expensive version is a name that collides silently.
const LEAFFALL=['#5d5438','#6b5f3c','#4f4a31','#6f6442','#58502f']
export const BUSH=['#3c7049','#45804d','#599444','#4a7a52','#6a9f4a']
export const wildChunk=b=>!!(b&&(b.hills||b.north||b.valley||b.pass!=null||b.bw||b.landmark))

// B is the chunk size; surface(x,y) tells us what the ground is at a point.
export function groundCover(m,b,G,B,surface,reduce){
 const zone=b.zone||''
 const r=rnd((b.i*73856093^b.j*19349663)>>>0)
 // How many clumps to try. A clump is a few blades together - scattering single blades reads as noise,
 // and a clump reads as a plant. Halved when the player has asked for less detail.
 const tries=reduce?90:240
 const wild=wildChunk(b)
 const wood=/forest|wood|pines|cedar|redwood|cypress|hollow/i.test(zone||'')
 const place=(x,y)=>{m.ox=x;m.oy=y;m.oz=G(x,y);m.pose(0)}
 for(let k=0;k<tries;k++){
  const x=b.x+r()*B,y=b.y+r()*B
  const g=surface(x,y)
  const pal=palette(g,zone)
  if(!pal)continue
  if(r()>pal.n*.78)continue
  place(x,y)
  const pick=a=>a[(r()*a.length)|0]
  const roll=r()
  // HIGH SNOW COUNTRY. Snowcap Divide is 84% snow with 1.9 items in a whole chunk, and snow has the
  // thinnest near layer of any surface in the game (n .35, against 1 for open grass) - because what
  // grows in snow is almost nothing, which is true and still leaves a white sheet with a road on it.
  // What high ground actually has is ROCK coming through the snow, and the snow itself carved into
  // ridges by wind. Neither of them grows, so neither was there.
  if(wild&&g==='snow'){
   if(roll<.09){
    // a boulder standing out of the drift, snow lying on its top
    const w2=.9+r()*1.9, l2=w2*(.7+r()*.6), h2=w2*(.55+r()*.5)
    m.box(0,0,0,w2,l2,h2,pick(BOULDER))
    m.box(0,0,h2,w2*.8,l2*.8,.12+r()*.1,'#f4f8fb')
    continue
   }
   if(roll<.2){
    // a wind ridge: snow scoured into a long low bank, which is what a snowfield looks like close up
    const l3=2.6+r()*4.2, a2=r()*Math.PI
    m.box(Math.cos(a2)*.2,Math.sin(a2)*.2,0,.7+r()*1.1,l3,.18+r()*.26,'#eef4f8')
    m.box(0,0,0,.5+r()*.8,l3*.7,.1+r()*.16,'#e2ecf2')
    continue
   }
   if(roll<.26){
    // dark rock scoured bare where the wind keeps the snow off it
    m.box(0,0,0,1+r()*2.2,.9+r()*1.8,.07,'#5a5560')
    continue
   }
  }
  // a boulder field in open upland: big enough to read from the road, and lichened on top
  if(wild&&!wood&&g==='grass'&&roll<.055){
   const w2=1.1+r()*2.1, l2=w2*(.7+r()*.6), h2=w2*(.5+r()*.5)
   m.box(0,0,0,w2,l2,h2,pick(BOULDER))
   m.box(0,0,h2,w2*.72,l2*.72,h2*.3,pick(BOULDER))
   if(r()<.5)m.box(0,0,h2*1.22,w2*.5,l2*.5,.1,pick(LICHEN))
   // a couple of smaller ones at its foot, which is how boulders actually sit
   for(let i=0;i<2;i++){const o=(r()-.5)*w2*1.9
    m.box(o,(r()-.5)*l2*1.9,0,.3+r()*.5,.28+r()*.45,.24+r()*.4,pick(BOULDER))}
   continue
  }
  // a low outcrop breaking the turf - a long slab rather than a lump
  if(wild&&!wood&&g==='grass'&&roll<.085){
   const l3=2.4+r()*3.6
   m.box(0,0,0,.7+r()*1.1,l3,.3+r()*.45,pick(BOULDER))
   m.box(0,l3*.3,.3,.5+r()*.8,l3*.5,.2+r()*.3,pick(BOULDER))
   continue
  }
  if(pal.ice){
   // A frozen lake was flat white from shore to shore. Pressure cracks run across it in long lines,
   // snow drifts where the wind left it, and the thin dark patches are the ones worth avoiding.
   if(roll<.4){
    const a2=r()*Math.PI
    for(let i=0;i<3;i++)m.box(Math.cos(a2)*(i-1)*1.3,Math.sin(a2)*(i-1)*1.3,0,.1,1.1+r()*1.4,.012,pick(ICE_CRACK))
   }else if(roll<.72){
    m.box(0,0,0,1.1+r()*2.2,.9+r()*1.8,.03,pick(ICE_SNOW))   // a drift, slightly proud of the ice
   }else if(roll<.88){
    m.box(0,0,0,.8+r()*1.6,.7+r()*1.4,.01,pick(ICE_THIN))    // thin ice, darker
   }else{
    m.box(0,0,0,.3+r()*.4,.28+r()*.4,.07,pick(ICE_SNOW))     // a lump of broken ice
   }
   continue
  }
  if(pal.lava){
   // Lava was one flat orange. What it should be is mostly black crust with the heat showing
   // through the cracks between the plates.
   if(roll<.58){
    m.box(0,0,0,1.2+r()*2.4,1+r()*2,.05,pick(CRUST))         // a cooled plate
   }else if(roll<.86){
    const a2=r()*Math.PI
    for(const t of [-1,1])m.box(Math.cos(a2)*t*.7,Math.sin(a2)*t*.7,.01,.14,.8+r()*1.3,.02,pick(GLOW))
   }else{
    m.box(0,0,0,.26+r()*.4,.24+r()*.36,.12,pick(CRUST))      // a clinker standing proud
   }
   continue
  }
  if(pal.yard){
   // A yard, not a street: painted bays, things stacked on the ground, and water where it settled.
   if(roll<.26){
    // bay markings, in a long straight line rather than scattered
    const across=r()<.5
    m.box(0,0,0,across?3.4+r()*2.2:.16,across?.16:3.4+r()*2.2,.012,pick(BAY))
   }else if(roll<.44){
    // a stack of pallets, low enough to be scenery rather than an obstacle
    const n=1+((r()*3)|0)
    for(let i=0;i<n;i++)m.box(0,0,i*.14,1.1,.9,.12,pick(PALLET))
   }else if(roll<.56){
    m.box(0,0,0,1.3+r()*2.4,1+r()*1.8,.01,pick(PUDDLE))      // standing water on a flat apron
   }else if(roll<.68){
    m.box(0,0,0,.7+r()*.5,.6+r()*.4,.5+r()*.4,pick(CRATE))   // a crate left out
   }else if(roll<.8){
    m.box(0,0,0,.9+r()*1.4,.8+r()*1.2,.015,pick(TARMAC))     // a patched apron
   }else{
    m.box(0,0,0,.4+r()*.9,1.1+r()*1.8,.012,pick(STAIN))      // oil, which a yard has plenty of
   }
   continue
  }
  if(pal.hard){
   // how far this point is from the nearest kerb line: litter and leaves collect in the gutter, oil
   // runs down the middle of a lane, and a drain cover sits at the edge where one actually is
   const u=((x%B)+B)%B, v=((y%B)+B)%B, edge=Math.min(u,v,B-u,B-v)
   const gutter=edge>4.9&&edge<6.7
   if(gutter&&roll<.3){
    // leaves and grit banked against the kerb, in a short drift rather than one at a time
    const n=2+((r()*4)|0)
    for(let i=0;i<n;i++)m.box((r()-.5)*1.1,(r()-.5)*2.2,0,.12+r()*.16,.1+r()*.14,.02,pick(LEAVES))
   }else if(gutter&&roll<.36){
    m.box(0,0,0,.16+r()*.12,.12+r()*.1,.025,pick(LITTER))      // a cup, a flattened carton
   }else if(gutter&&roll<.42){
    // a drain cover against the kerb, its iron frame a touch darker
    m.box(0,0,0,.62,.46,.03,IRON_DARK);m.box(0,0,.03,.5,.34,.02,IRON)
   }else if(roll<.62){
    // a patch where the road was dug up and filled in - the commonest thing on any street, and
    // smaller than the first attempt made it: a repair is the size of a trench, not of a lane
    m.box(0,0,0,.7+r()*1.1,.6+r()*1.4,.015,pick(TARMAC))
   }else if(roll<.74){
    m.box(0,0,0,.4+r()*.7,1.2+r()*2.2,.012,pick(STAIN))        // oil, long and thin down a lane
   }else if(roll<.8){
    // a manhole: a square of iron with a lighter ring, which is what reads at this scale
    m.box(0,0,0,.74,.74,.035,IRON_DARK);m.box(0,0,.035,.56,.56,.02,IRON)
   }else if(roll<.86){
    m.box(0,0,0,.22+r()*.5,.1,.012,PAINT)                      // the ghost of an old marking
   }else{
    // a crack, as two thin dark lines that do not quite meet
    const a2=r()*Math.PI
    for(const t of [-1,1])m.box(Math.cos(a2)*t*.5,Math.sin(a2)*t*.5,0,.07,.5+r()*.9,.012,STAIN[0])
   }
   continue
  }
  if(roll<pal.rock*.1){
   // a stone, half sunk
   const w=.3+r()*.55
   m.box(0,0,0,w,w*.8,.14+r()*.16,STONE)
  }else if(pal.mush&&roll<pal.rock*.1+pal.mush*.06){
   // toadstools, in twos and threes
   const n=1+((r()*3)|0)
   for(let i=0;i<n;i++){const o=(i-1)*.22
    m.box(o,o*.6,0,.07,.07,.16,'#e8e2d2');m.box(o,o*.6,.16,.26,.26,.1,pick(MUSH))}
  }else if(roll<pal.rock*.1+(pal.mush||0)*.06+pal.log*.05){
   // a fallen log, mossed on top
   const len=1.8+r()*2.4, a=r()*Math.PI
   m.box(0,0,0,.42,len,.4,LOG,a)
   m.box(0,0,.33,.3,len*.86,.1,MOSS,a)
  }else if(roll<pal.rock*.1+(pal.mush||0)*.06+pal.log*.05+pal.fern*.2){
   // a fern: fronds leaning out from a centre
   const col=pick(pal.blade)
   for(let i=0;i<5;i++){const a=i/5*Math.PI*2
    m.box(Math.sin(a)*.22,Math.cos(a)*.22,.12,.16,.62,.1,col,a)}
   m.box(0,0,0,.2,.2,.3,col)
  }else{
   // a clump of blades, and sometimes a flower standing in it
   const col=pick(pal.blade), n=3+((r()*4)|0)
   for(let i=0;i<n;i++){
    const o=(r()-.5)*.8, p=(r()-.5)*.8, h=.3+r()*.55
    m.box(o,p,0,.13,.13,h,col)
   }
   if(r()<pal.flower){
    const o=(r()-.5)*.5, p=(r()-.5)*.5, h=.4+r()*.3
    m.box(o,p,0,.07,.07,h,'#4b7a3a')
    m.box(o,p,h,.26,.26,.12,pick(PETALS))
   }
  }
 }

 // UNDERGROWTH ROUND THE TREES.
 //
 // CORRECTION, and it matters because the wrong version is in this repo's history. This code used
 // to live in models.js inside the tree's own model, and I moved it here saying the position hash
 // was "dead in the cache" - that third.js builds a tree once at x:0,y:0 so o.x and o.y are always
 // zero. **That was wrong.** The cache I cited (looseGeo) is only for g.loose, things knocked
 // flying. Static chunk items go through a different path that passes the real item:
 //   m.ox=o.x; m.oy=o.y; m.oz=z; m.pose(0); prop(m,o)
 // so o.x and o.y inside prop() are true world coordinates, and the hash worked all along.
 //
 // The REAL reason the undergrowth was never seen is the second thing I found and then buried
 // under the wrong first one: a bush .75 m from the trunk sits under a 9 m pine's skirt, which
 // reaches about 2.4 m, and this camera looks down. It was drawn and hidden, not never drawn.
 //
 // The move here is still right, for the reason that survives: at the drip line, where it can be
 // seen, a bush inside the tree's own model fails tools/sizes.mjs - a pine's item box is
 // trunk-sized and the check rightly objects to a model drawn far wider at car height than the
 // thing you can hit. Ground cover is decoration that never claimed to be solid, so it has room.
 //
 // Radius comes from the same expression the pine canopy uses, so the ring lands just outside the
 // foliage rather than at a number guessed per species.
 for(const o of b.items||[]){
  if(o.gone)continue
  if(o.type!=='pine'&&o.type!=='oak'&&o.type!=='palm')continue
  // Three in four, so a wood has clearings in it. Keyed on the item's own grid position through
  // mix(), never a hand-rolled hash on metres - see the cabin smoke in happenings.js for why.
  const seed=mix(b.i*2654435761^b.j,Math.round(o.x/3),Math.round(o.y/3))
  if(seed%4===0)continue
  const R=Math.max(1.7,(3.1+(o.h||8)*.18)*.5+.6)
  const n=3+seed%3
  for(let k=0;k<n;k++){
   const a=seed*.7+k*(6.283/n)+(seed>>>5&7)*.19
   const x=o.x+Math.cos(a)*R,y=o.y+Math.sin(a)*R
   const g=surface(x,y)
   // Only on ground that would grow something. A bush on tarmac or sand is worse than no bush.
   const pal=palette(g,zone)
   if(!pal||pal.n<.3)continue
   place(x,y)
   // LITTER FIRST, then the bush. Flat patches of fallen needles and leaves, spread wider than the
   // bushes and lying on the ground rather than standing on it. A forest floor is mostly litter;
   // the bushes are the exception. Being flat, these read from above where anything upright at
   // this radius would be hidden under the canopy, and they cost one box each.
   // Four small scatters rather than two big ones. The first attempt used 1.5-2.7 m patches and
   // they read as door mats - rectangles that size, laid flat on open grass, look tilled rather
   // than fallen. Smaller and more numerous reads as litter, and overlapping pairs break the
   // rectangle, which is what stops a cubey game's flat quad from looking like a placed object.
   for(let q=0;q<4;q++){
    const a2=a+(q-1.5)*.84, r2=R*(.68+q*.23)
    const lx=o.x+Math.cos(a2)*r2, ly=o.y+Math.sin(a2)*r2
    if(!palette(surface(lx,ly),zone))continue
    const lit=LEAFFALL[(seed+k*3+q)%LEAFFALL.length]
    place(lx,ly)
    m.box(0,0,.02,.6+((seed>>>q)&3)*.22,.5+((seed>>>(q+4))&3)*.2,.05,lit)
    // A second, offset square on top of the first: two overlapping quads read as a drift of
    // leaves, where one reads as a tile.
    if((seed>>>(q+2)&1))m.box(.34,.28,.03,.5+((seed>>>q)&1)*.3,.42,.05,lit)
   }
   place(x,y)
   const tall=.42+((seed>>>(k+2))&3)*.14
   m.box(0,0,0,.62,.58,tall,BUSH[(seed+k)%BUSH.length])
   m.box(0,0,tall,.42,.4,.16,BUSH[(seed+k+1)%BUSH.length])
   if((seed>>>k&3)===0)m.box(.1,.1,tall+.16,.17,.16,.15,(seed+k)%2?'#ffe28b':'#ff9268')
  }
 }
}
