// AN EXPLOSION IS BUILT OF CUBES, AND YOU CAN SEE THEIR FACES.
//
// Robert, with four Smashy Road screenshots: "compare these screenshots of how the explosions look in
// smashy road with how our explosions look currently. i want our explosions to look cubey and vibrant
// and charmingly detailed like the ones in my smashy road screenshots."
//
// WHY THIS HAS TO BE A PIXEL CHECK. tools/explosions.mjs reads air.js's source and counts the cubes
// the fireball is made of. It passed, every time, on the build Robert was objecting to - and it was
// RIGHT to: there were fifty cubes in that fireball. They were drawn in the generic particle mesh,
// which is a MeshBasicMaterial with ONE flat colour per instance, so all six faces of a box came out
// the same value and what reached the screen was a tumbling silhouette with no corners in it. Fifty
// cubes, no cubes visible. No amount of reading the source can tell the two apart; the difference
// exists only in the frame.
//
// AND THE TRAP NEXT DOOR. tools/seesolid.mjs's header records two counters that looked right and
// measured nothing - the dither's 2x2 signature, which is also what every colour edge in a low-poly
// scene looks like. The same mistake was available here twice over:
//
//   - "count the distinct colours in the explosion" - a soft glow blended over a street produces
//     hundreds of distinct colours and would have passed on the old build with room to spare.
//   - "count separated luminance bands" - measured, and it is 5 to 11 on the new build and 0 to 11
//     on the old one depending on which frame you happen to catch, because an alpha-blended gradient
//     walks through every band there is. A number that overlaps the thing it is meant to separate is
//     not a measurement.
//
// WHAT IT ACTUALLY ASKS, which no gradient can fake: Mesher shades a box's faces by multiplying its
// colour by .84 and .66 in LINEAR space (city/third.js drawBox, and shadedCubeGeo bakes the same
// factors into the explosion's geometry). So a flat-shaded cube of colour C puts three populations
// on the screen at once: C, and the exact sRGB values of C*.84 and C*.66. A SHADED CUBE TRIPLE. A
// gradient sweeping past C does not leave two isolated piles of pixels at those two particular
// values; a sprite does not; a sphere lit by nothing does not. Measured, after the flash has gone:
//
//     seed 413, orchard road        before  0 triples   after  2 to 4, and they are the palette
//     seed 413, Kestrel Coast road  before  0 triples   after  2 to 4   itself: #f4701a, #dd4a18,
//                                                                       #b82f14
//
// SAMPLED AT PINNED GAME TIMES, not after a sleep. The blast is photographed at fixed offsets from
// the bang measured on g.t, so a loaded machine changes how long the check takes and nothing else.
// The first sample is deliberately inside the flash and the rest deliberately after it: a dissolving
// alpha gradient DOES throw false triples, which is how the first sample catches the second fault -
//
// THE WASH. The old explosion opened with a pair of see-through spheres of radius 11 and 16 metres,
// growing to 1.25x that - a flat gold disc over a quarter of the street for half a second, which is
// what Robert has now called a cheap orange circle twice. So the second question is "how much of the
// street did the explosion paint over", measured a tenth of a second after the bang in the window
// round the blast. Both columns are from this check, same seeds, same places, the `before` from the
// commit this branched from served out of its own worktree:
//
//     seed 413, orchard road           before  118,746 pixels      after  25,700 - 28,000
//     seed 413, Kestrel Coast road     before  104,037 pixels      after  25,700 - 28,000
//
// The ceiling is 60,000: more than twice the worst the cubes have measured and well under either
// disc.
//
// MUTATION TESTED, both assertions, on a copy (AUDIT.md "mutate a copy, never the tree"):
//   CUBE_SHADE flattened to 1 in city/third.js  -> triples 0 at every sample: RED, naming the faces
//   the flash radii put back to 11 and 16       -> 106,151 pixels washed: RED, naming the wash
//   the whole change absent (db71e93, the commit this branched from, in its own detached worktree)
//                                               -> RED on both: 118,746 pixels washed, and 0 triples
//                                                  at every post-flash sample at both places
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import fs from 'node:fs'
import {serve,open,sleep,until} from './cdp.mjs'

const W=1280,H=800
// Two places, because one coordinate somebody tuned against is not evidence. Both are open road with
// the car parked across it, which is the shape of scene a blast has to read against.
//
// NOT A CITY STREET, and that was a deliberate second choice. The first pair included the Old town
// crossroads, and it failed one run in five on the stillness guard below - never on the explosion.
// A market square has a crowd in it, and with the mask below being a difference against a baseline
// frame, a crowd is indistinguishable from an explosion. Twelve to fifteen thousand pixels of that
// window move in half a second with nothing going off. Both assertions are about the explosion and
// neither cares what is behind it, so the right answer was a quieter road and a tight bar, not a
// busier one and a loose bar. tools/look.mjs is how the city street gets looked at.
const SPOTS=[
 {seed:413,x:-400,y:-300,what:'the orchard road at -400,-300'},
 {seed:413,x:2056,y:16,what:'the Kestrel Coast road at 2056,16'}]
// Offsets from the bang, in GAME seconds. The first is inside the 0.17 s flash; the others are after
// every sphere in the explosion has expired (the longest is 0.55 s), so what is on screen then is
// cubes and nothing else - the check proves that rather than assuming it.
//
// NOT LATER THAN THIS, and the reason is worth keeping. The late sample used to be +1.08 s and it
// failed one run in five: by then the fireball is down to its last cohort and sometimes only ONE
// colour still has enough pixels on screen for all three of its faces to clear the floor. The cubes
// were right in every one of those frames - the sample was taken of an explosion that had nearly
// finished. If a cohort's lifetime changes in air.js, these offsets move with it.
const AT=[.10,.68,.95]
// How much of a 1280x800 frame the flash may paint over. Measured: 66,596 / 140,937 before the
// change, 18,453 / 40,446 after. 80,000 is clear of both.
const WASH=60000
// The window round the blast that everything is measured in, and how much of it may differ between
// two still frames before the measurement is noise. A city street is never perfectly still - market
// crowds, swaying trees, shop signs - so this says how still is still enough rather than pretending.
const HW=410,HH=320,DRIFT=6000
// How many of the fireball's colours must show all three of their faces, at a sample after the flash
const TRIPLES=2
// the factors city/third.js shadedCubeGeo bakes into the geometry, in linear space
const SIDE=[.84,.66]
const s2lin=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)
const lin2s=c=>c<=.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055
const shade=(c,k)=>Math.round(lin2s(s2lin(c/255)*k)*255)

function png(file){
 const b=fs.readFileSync(file);let p=8,w=0,h=0,depth=0,type=0;const idat=[]
 while(p<b.length){const len=b.readUInt32BE(p),tag=b.toString('ascii',p+4,p+8)
  if(tag==='IHDR'){w=b.readUInt32BE(p+8);h=b.readUInt32BE(p+12);depth=b[p+16];type=b[p+17]}
  else if(tag==='IDAT')idat.push(b.subarray(p+8,p+8+len))
  else if(tag==='IEND')break
  p+=12+len}
 assert(depth===8&&(type===2||type===6),file+': PNG bit depth '+depth+', colour type '+type
  +' - this reader only does 8-bit RGB/RGBA, and guessing would give numbers that look fine')
 const ch=type===6?4:3,raw=zlib.inflateSync(Buffer.concat(idat)),stride=w*ch,d=Buffer.alloc(h*stride)
 assert(raw.length>=h*(stride+1),file+': PNG data is short')
 for(let y=0;y<h;y++){const ft=raw[y*(stride+1)],row=y*stride
  for(let x=0;x<stride;x++){
   const a=x>=ch?d[row+x-ch]:0,up=y?d[row-stride+x]:0,ul=(x>=ch&&y)?d[row-stride+x-ch]:0
   let v=raw[y*(stride+1)+1+x]
   if(ft===1)v+=a;else if(ft===2)v+=up;else if(ft===3)v+=(a+up)>>1
   else if(ft===4){const q=a+up-ul,pa=Math.abs(q-a),pb=Math.abs(q-up),pc=Math.abs(q-ul);v+=(pa<=pb&&pa<=pc)?a:(pb<=pc?up:ul)}
   else assert(ft===0,file+': unknown PNG row filter '+ft+' on row '+y)
   d[row+x]=v&255}}
 return {w,h,ch,d}
}
// WHAT THE EXPLOSION PUT ON THE SCREEN, and nothing else: the pixels that differ from the same
// frame taken before the bang, with the car parked and the shake held at zero. No region to guess
// at, no assumption about where the blast is - and the player's own red car, which is the one other
// warm thing in the picture, is in the baseline and so never in the mask.
function look(img,base,win){
 const {d,ch,w}=img,bd=base.d,bch=base.ch
 const [x0,y0,x1,y1]=win||[0,0,img.w,img.h]
 const hist=new Map()
 let changed=0,fire=0
 const warm=[]
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const i=(y*w+x)*ch,j=(y*base.w+x)*bch
  const r=d[i],g=d[i+1],b=d[i+2]
  if(Math.abs(r-bd[j])<30&&Math.abs(g-bd[j+1])<30&&Math.abs(b-bd[j+2])<30)continue
  changed++
  const key=(r<<16)|(g<<8)|b
  hist.set(key,(hist.get(key)||0)+1)
  if(r>105&&r>g+34&&g>=b-6){fire++;warm.push(x,y)}
 }
 // the shaded-cube triples: a fire colour that also appears at .84 and .66 of itself
 const near=(r,g,b,floor)=>{
  for(const [k,n] of hist){
   if(n<floor)continue
   const R=(k>>16)&255,G=(k>>8)&255,B=k&255
   if(Math.abs(R-r)<=9&&Math.abs(G-g)<=9&&Math.abs(B-b)<=9)return n
  }
  return 0
 }
 const top=[...hist.entries()].filter(([,n])=>n>=fire*.004).sort((a,c)=>c[1]-a[1]).slice(0,40)
 const floor=Math.max(40,fire*.002)
 const found=[]
 for(const [k] of top){
  const R=(k>>16)&255,G=(k>>8)&255,B=k&255
  if(!(R>105&&R>G+34))continue
  if(SIDE.every(s=>near(shade(R,s),shade(G,s),shade(B,s),floor)))
   found.push('#'+[R,G,B].map(v=>v.toString(16).padStart(2,'0')).join(''))
 }
 let cx=0,cy=0
 for(let i=0;i<warm.length;i+=2){cx+=warm[i];cy+=warm[i+1]}
 if(fire)
  {cx=Math.round(cx/fire);cy=Math.round(cy/fire)}
 return {changed,fire,triples:found.length,found,cx,cy}
}

const {srv,url}=await serve()
const results=[]
try{
 for(const spot of SPOTS){
  const b=await open(url+'/index.html?seed='+spot.seed+'&dev=1&v='+Date.now(),{w:W,h:H})
  try{
   const up=await until(()=>b.probe('!!window.SC'),{ms:40000,what:'window.SC'})
   assert(up.ok,up.explain?.()||'the page never started')
   await b.eval(`if(window.SC&&window.SC.crewGo)window.SC.crewGo()
    else{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play');if(e)e.click()}
    return 1`)
   const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
    {ms:30000,what:'the game clock'})
   assert(ran.ok,(ran.explain?.()||'')+' A paused game photographs perfectly and tells you nothing.')
   await b.eval(`const d=window.__dev;d.clock('noon');d.prefs.view=0
    d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0
    d.g.p.parked=true;d.go(${spot.x},${spot.y});d.g.world.stream(${spot.x},${spot.y},4)
    window.__air=await import('./city/air.js');return 1`)
   await sleep(4000)
   // THE WORLD HELD STILL. The mask below is a difference against a baseline frame, so anything that
   // moves between the two shows up as explosion. The car is parked and the shake is pinned to zero
   // every time; slow motion is on so that three pinned GAME times are three separate pictures
   // rather than three copies of one.
   const where=await b.eval(`const d=window.__dev,p=d.g.p
    p.parked=true;p.v=p.vx=p.vy=0;d.g.shake=0
    // SLOW MOTION IS SET HERE, NOT AT THE BANG. main.js pulls the camera in when g.slowUntil is
    // ahead of g.t, so switching it on after the baseline moved the whole frame and 32% of the
    // picture came back "changed" before a single cube was drawn. It goes on first and the camera
    // is given time to settle into it, and the stillness guard below proves it did.
    d.prefs.crashSlow=true;d.prefs.reduce=false;d.g.slowUntil=d.g.t+600
    // AND THE STREET IS EMPTIED. Everything below is a difference against one baseline frame, so a
    // taxi crossing the junction is indistinguishable from an explosion. Fifty-four moving cars and
    // the tyre marks behind them drifted 19,000 pixels in half a second with nothing going off.
    // Traffic density to zero so none respawns, then the street cleared of everything but the
    // parked player. tools/throughground.mjs hides every mesh but the one under test for the same
    // reason; this is the moving version of it.
    const tune=await import('./city/tune.js');tune.setTune('traffic',0)
    d.g.cars.length=0;d.g.cars.push(d.g.p);d.g.tracks.length=0;d.g.loose.length=0;d.g.fx.length=0
    if(d.g.foot)d.g.foot.length=0
    for(const el of document.querySelectorAll('#hud,#touch'))el.style.display='none'
    window.__bx=p.x+Math.sin(p.a)*11;window.__by=p.y+Math.cos(p.a)*11
    return {at:[Math.round(p.x),Math.round(p.y)],zone:(d.g.world.at(p.x,p.y)||{}).zone,
     blast:[Math.round(window.__bx),Math.round(window.__by)],
     render:[d.third.canvas.width,d.third.canvas.height]}`)
   await sleep(3000)
   // THE WORLD WAS STILL. Everything below is a difference against one baseline frame, so anything
   // that moves between the two counts as explosion - and a camera still easing toward the parked
   // car painted a third of the frame on its own. Two baselines, and they have to agree.
   // RETRIED UNTIL IT IS STILL, not measured once and hoped over. Measured once, this failed about
   // one run in three: a chunk still streaming in, a cloud crossing, the wind in a hedge. The whole
   // frame has to settle under the same bar the window is held to - the window is a subset of it,
   // so once the frame is quiet the window cannot be noisy.
   let base=null,baseB=null,drift=1e9
   for(let i=0;i<14&&drift>DRIFT;i++){
    await b.eval(`const d=window.__dev
     d.g.cars.length=0;d.g.cars.push(d.g.p);d.g.tracks.length=0;d.g.loose.length=0;d.g.fx.length=0
     if(d.g.foot)d.g.foot.length=0
     d.g.p.parked=true;d.g.p.v=d.g.p.vx=d.g.p.vy=0;d.g.shake=0;return 1`)
    const a=png(await b.shot('cubeboom-'+spot.seed+'-'+spot.x+'-base'))
    await sleep(500)
    await b.eval('window.__dev.g.shake=0;return 1')
    const c=png(await b.shot('cubeboom-'+spot.seed+'-'+spot.x+'-base2'))
    drift=look(c,a).changed;base=a;baseB=c
   }
   assert(drift<=DRIFT,'seed '+spot.seed+', '+spot.what+': after fourteen tries, two whole frames '
    +'half a second apart still differ in '+drift+' pixels with the car parked and nothing going '
    +'off. The view never settled - a chunk still streaming, weather, or something moving that this '
    +'does not know to stop. NOTHING is asserted; this is not a finding about the explosion.')
   await b.eval(`const d=window.__dev;window.__t0=d.g.t
    window.__air.boom(d.g,window.__bx,window.__by,0,1,60,'',1);return 1`)
   const shots=[]
   for(const off of AT){
    // pinned on the GAME clock, so a busy machine changes how long this waits and nothing else
    const got=await until(()=>b.probe('window.__dev.g.t-window.__t0>='+off),
     {ms:30000,what:'the blast to reach '+off+'s'})
    assert(got.ok,'seed '+spot.seed+': the game clock never reached '+off+'s after the bang - '
     +(got.explain?.()||'')+' Nothing is asserted.')
    await b.eval('window.__dev.g.shake=0;return 1')
    const age=await b.eval(`const d=window.__dev
     const sph=d.g.fx.filter(f=>f.boom).length
     return {t:+(d.g.t-window.__t0).toFixed(3),spheres:sph,fx:d.g.fx.length}`)
    const f=await b.shot('cubeboom-'+spot.seed+'-'+spot.x+'-'+off)
    shots.push({off,...age,img:png(f),file:f})
   }
   // WHERE THE BLAST IS ON THE SCREEN, taken from the picture rather than assumed. Third.project()
   // cannot answer: the chase view is not drawn with camFor(0), so it returns null here. The centre
   // of the fire-coloured pixels of the middle sample is the blast, and everything is then measured
   // in one window round it - a window the street's last moving things are outside of.
   const mid=look(shots[1].img,base)
   assert(mid.fire>1500,'seed '+spot.seed+', '+spot.what+': '+mid.fire+' fire-coloured pixels at +'
    +shots[1].off+'s. No explosion was photographed, so nothing below is asserted.')
   const win=[Math.max(0,mid.cx-HW),Math.max(0,mid.cy-HH),
    Math.min(W,mid.cx+HW),Math.min(H,mid.cy+HH)]
   const wdrift=look(baseB,base,win).changed
   assert(wdrift<=DRIFT,'seed '+spot.seed+', '+spot.what+': inside the window round the blast, two '
    +'frames half a second apart differ in '+wdrift+' pixels with nothing going off. The view has '
    +'not settled, so the difference mask below is mostly the world moving. NOTHING is asserted.')
   for(const sh of shots){Object.assign(sh,look(sh.img,base,win));delete sh.img}
   for(const e of b.errors.slice(0,2))console.error('PAGE ERROR: '+e)
   assert.equal(b.errors.length,0,b.errors.length+' error(s) on the page - a measurement off a '
    +'broken page is worse than none')
   results.push({...spot,where,shots})
   console.log('cubeboom: seed '+spot.seed+' '+spot.what+', '+where.zone+', blast at '+where.blast
    +' - the still view drifts '+drift+' pixels in half a second')
   for(const s of shots)console.log('  +'+s.off.toFixed(2)+'s  '+s.changed+' pixels painted over, '
    +s.fire+' of them fire, '+s.spheres+' sphere layer(s) left, '+s.triples+' shaded-cube triple(s) '
    +s.found.slice(0,4).join(' ')+'   '+s.file)
  }finally{await b.close()}
 }
}finally{srv.close()}

for(const r of results){
 // 1. THERE WAS AN EXPLOSION. A clean picture of a street where nothing went off would otherwise
 //    pass both tests below for ever.
 for(const s of r.shots)assert(s.fire>1500,'seed '+r.seed+', '+r.what+': at +'+s.off+'s after the '
  +'bang only '+s.fire+' pixels of the frame are fire-coloured. No explosion was photographed, so '
  +'NOTHING below is asserted. Check that boom() still reaches the view.')
 // 2. THE FLASH DOES NOT WASH THE STREET.
 const flash=r.shots[0]
 assert(flash.changed<=WASH,'seed '+r.seed+', '+r.what+': a tenth of a second after the bang the '
  +'explosion has painted over '+flash.changed+' pixels of a '+W+'x'+H+' frame ('
  +(100*flash.changed/(W*H)).toFixed(1)+'% of it), against a ceiling of '+WASH+'. That is the pair '
  +'of see-through spheres back at full size - the flat gold disc over the street that Robert has '
  +'called a cheap orange circle twice. city/air.js boom(), the two g.fx.push({boom:true}) layers '
  +'and their r.')
 // 3. THE CUBES SHOW THEIR FACES. Only the samples after the flash: a dissolving alpha gradient
 //    throws false triples, which is exactly what sample 0 is there to catch in its own right.
 for(const s of r.shots.slice(1)){
  assert(s.spheres===0,'seed '+r.seed+': at +'+s.off+'s there are still '+s.spheres+' sphere layer(s) '
   +'alive, so this sample is not the cubes on their own and the triple count below could be a '
   +'gradient. Lengthening a boom layer past '+s.off+'s means this sample has to move with it.')
  assert(s.triples>=TRIPLES,'seed '+r.seed+', '+r.what+': at +'+s.off+'s after the bang the fireball '
   +'shows '+s.triples+' shaded-cube triple(s), and '+TRIPLES+' are required. A flat-shaded cube of '
   +'colour C puts C, C*.84 and C*.66 on the screen at once, because that is how Mesher shades every '
   +'box in this world and how city/third.js shadedCubeGeo shades these; none of those three is on '
   +'the screen if the explosion is drawn in the generic particle mesh, which gives an instance ONE '
   +'colour for all six of its faces. The cubes are there and you cannot see that they are cubes. '
   +'city/third.js CUBE_SHADE and drawBlast(), city/blast.js FIRE_CUBE.')
 }
}
const all=results.flatMap(r=>r.shots.slice(1))
console.log('cubeboom: '+results.length+' places - the flash paints over at most '
 +Math.max(...results.map(r=>r.shots[0].changed))+' pixels of '+(W*H)+' (ceiling '+WASH+'), and once '
 +'it has gone the fireball shows '+Math.min(...all.map(s=>s.triples))+' to '
 +Math.max(...all.map(s=>s.triples))+' shaded-cube triples per frame - colours that appear at full '
 +'strength and at .84 and .66 of themselves at once, which is a flat-shaded cube and cannot be a '
 +'sprite, a sphere or a gradient')
