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
const rnd=s=>{let t=s+0x6D2B79F5;return()=>{t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

// Which plants a zone grows. The ground type decides whether anything grows at all; this decides what
// it looks like when it does, so a desert gets scrub and a wood gets ferns without either needing a
// list of zone names.
function palette(ground,zone){
 if(ground==='sand')return {blade:SAND_SCRUB,n:.5,flower:.04,fern:0,log:.1,rock:.5}
 if(ground==='snow')return {blade:SNOW_SCRUB,n:.35,flower:.02,fern:.1,log:.3,rock:.4}
 if(ground==='dirt'||ground==='mud')return {blade:DRY,n:.7,flower:.06,fern:.1,log:.4,rock:.5}
 if(ground!=='grass')return null
 const wood=/forest|wood|pines|cedar|redwood|cypress|hollow/i.test(zone||'')
 return wood
  ? {blade:BLADES,n:1.25,flower:.1,fern:.5,log:.7,rock:.45,mush:.3}   // under trees: ferns, logs, moss
  : {blade:BLADES,n:1,flower:.3,fern:.08,log:.2,rock:.3}              // open ground: flowers
}

// B is the chunk size; surface(x,y) tells us what the ground is at a point.
export function groundCover(m,b,G,B,surface,reduce){
 const zone=b.zone||''
 const r=rnd((b.i*73856093^b.j*19349663)>>>0)
 // How many clumps to try. A clump is a few blades together - scattering single blades reads as noise,
 // and a clump reads as a plant. Halved when the player has asked for less detail.
 const tries=reduce?90:240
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
}
