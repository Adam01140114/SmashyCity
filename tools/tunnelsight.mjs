// CAN THE CAMERA SEE YOUR CAR WHEN YOU ARE INSIDE A MOUNTAIN?
//
// Robert, with a photograph: "I somehow got stuck inside the mountain because I went in through this
// entrance." He was not stuck. The car drove the whole 575 m of seed 413's tunnel and came out the
// far end at 114 mph without once leaving the ground, and terrain.js carves a real cutting the whole
// way - the portal is not scenery with nothing behind it. What had stopped was the PICTURE: the frame
// was the mountain's flank with switchback roads on it and no car anywhere in it. From the driver's
// seat that is indistinguishable from being stuck in the scenery, and it is just as unplayable.
//
// So the check a tunnel needs is not "does the car come out" - the car was always fine, and a check
// that drove every portal and asserted the car reappeared would have been green on the build that
// produced his screenshot. It is a PIXEL check, like tools/throughground.mjs: it asks whether the
// camera can see the car, and the only thing that can answer that is the frame.
//
// HOW IT ASKS, WITHOUT TRUSTING ANYTHING IT HAS NOT SEEN. Three pictures at one pinned camera:
//
//   C  every mesh hidden               - the empty frame, whatever the renderer clears to
//   B  every mesh hidden BUT THE CAR   - the car with nothing in front of it. The pixels where B
//                                        differs from C are the car's silhouette S: what the camera
//                                        would show of the car if the mountain were not there.
//   A  nothing hidden                  - the real frame, the one the player is looking at.
//
// The car is drawn with `coated`, which has no cutaway in it at all, so a fragment of car is the same
// colour in A as in B. The answer is therefore just a count: how much of S still shows the car in A.
// All of it and the car is in the clear; none of it and the car is behind the hill. The cutaway
// dithers three pixels in four, so a car seen through the porthole scores about 0.75, and the
// threshold below sits well under that and a very long way over nought.
//
// WHERE IT LOOKS. Not at a coordinate somebody typed. city/mountain.js is asked for every massif in a
// sweep of chunk indices on each seed - each one carries a tunnel straight through its 3 x 3 area on
// the line x = M.xt - and the spots are taken along that line: the mouth, mid-depth, and the deepest
// point under the summit. terrain.js's own height field then says, for each, how deep the line of
// sight to the camera is buried in rock. A spot the mountain does not actually stand over is DROPPED,
// because a clean picture there would prove nothing; the mouths are kept as the control, where the
// car must be visible with no cutaway needed at all.
//
// AND IT FAILS LOUDLY WHEN THE THING IT TESTS IS NOT SWITCHED ON. A frame with nothing happening
// photographs perfectly (AGENTS.md, and throughground.mjs for the same reason):
//   - a buried spot where the cutaway is off is a failure, not a pass - nothing was being revealed
//   - a frame the renderer drew at a different size from the picture is NOTHING ASSERTED, and says so
//   - a silhouette that is too small, or not where the camera says the car is, is NOTHING ASSERTED
//   - and the eye itself must be above the ground: "the camera is inside the mountain" is the other
//     half of this family (city/eyeline.js, tools/camclear.mjs), and here it is asked of the camera
//     the game actually built, at the one kind of place camclear's 48 m grid is least likely to land.
//
// WHAT IT CAUGHT, and the mutation that proves it can fail. On the shipped build, seed 413 at
// -1104,-2232 - Robert's own spot - the car scored 0.000 of its silhouette: not one pixel of it
// reached the screen. city/third.js drive() read `uCut=on&&!m`, so finding any BOX in the way turned
// the only cut that can touch the ground OFF, and in a tunnel there is always a box in the way. With
// `land` restored the same spot scores 0.74. Putting `!m` back makes this go red at the first buried
// spot it reaches, naming the seed, the coordinate and the score.
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import fs from 'node:fs'
import {serve,open,sleep,until} from './cdp.mjs'
import {massif} from '../city/mountain.js'
import {ground} from '../city/terrain.js'
import {U,V} from '../city/models.js'

const W=1280,H=800
const SEEDS=[413,7,4242]
const PER_SEED=2            // tunnels per seed - enough that this is never one place, few enough to finish
const SPAN=60               // chunks swept each way looking for massifs (2880 m)
// How deep the line of sight has to be in rock before a spot counts as "inside the mountain". Below
// this the hill is not really hiding anything and the picture would prove nothing either way.
const BURIED=6
// What fraction of the car's own silhouette must reach the screen. The cutaway keeps one pixel in
// four of whatever it dithers, so a car seen entirely through the porthole cannot score much over
// 0.75; measured at the twelve buried spots it runs 0.622 to 0.726, in a tight band because every
// one of them is the same situation. Nought is the fault - Robert's own spot scored 0.000.
const SEE=.35
// and out in the open, where terrain.js says nothing stands between the car and the camera, there
// is nothing to dither and the car must be plainly there. Measured at the six controls: 0.804,
// 0.900, 0.954, 0.959, 0.962, 0.964. It is not 1.000 and the floor here is not set as though it
// were - a low-poly car's edges are antialiased against whatever is behind them, and an open street
// still has signs and poles on it, which is why the worst of the six is 0.804. This is a control
// rather than a second measurement: what it has to catch is the whole method coming back with
// nothing, on a frame where there is demonstrably something to see.
const SEE_OPEN=.6
// the silhouette has to be a car and not a stray sprite: at least this many pixels, and its centre
// within this far of where the camera says the car is
const SIL_MIN=400, SIL_NEAR=90

// ---- the tunnels, found rather than typed -----------------------------------------------------
const el=Math.asin(.666)                       // POVS[0] Chase, the view the photograph was taken in
const D={x:V*Math.cos(el),y:-U*Math.cos(el),z:Math.sin(el)}
// how far the ground stands above the line from (x, y) to the camera, at its worst
function buried(seed,x,y){
 const g=ground(seed,x,y);let d=0
 for(let s=3;s<=72;s+=1.5)d=Math.max(d,ground(seed,x+D.x*s,y+D.y*s)-(g+.85+D.z*s))
 return d
}
const SPOTS=[]
for(const seed of SEEDS){
 const seen=new Set;let took=0
 for(let i=-SPAN;i<=SPAN&&took<PER_SEED;i++)for(let j=-SPAN;j<=SPAN&&took<PER_SEED;j++){
  const M=massif(seed,i,j);if(!M)continue
  const key=M.ai+':'+M.aj;if(seen.has(key))continue;seen.add(key)
  // along the tunnel's own line, driving in from the south portal: half way in, and under the summit
  const line=[['half way in',-12],['under the summit',0]]
   .map(([what,dy])=>({seed,x:M.xt,y:M.yc+dy,what,deep:buried(seed,M.xt,M.yc+dy)}))
  const deep=line.filter(s=>s.deep>=BURIED)
  if(!deep.length)continue                     // a massif whose tunnel buries nothing proves nothing
  // THE CONTROL, and it has to be real open ground. The portal itself is not: it is the mouth of a
  // cutting with its own walls and its roof pieces starting overhead, and the car is half behind them
  // there whatever the ground is doing - measured 9% and 31% of the silhouette at two portals, with
  // the car plainly visible in both pictures. A control that fails on a correct build is worse than
  // none. So the control is taken out on the street well south of the massif, on the same line, where
  // terrain.js says nothing stands between the car and the camera at all: there the method must come
  // back with nearly the whole car, which is what makes the readings inside the mountain mean anything.
  // ...and found rather than assumed: a fixed distance out landed on open WATER on one massif, where
  // there is no car mesh to photograph at all, so the first point on the tunnel's line that is clear
  // of the mountain and is dry land is taken, looking both ways.
  let ctl=null
  for(let d=60;d<=300&&!ctl;d+=30)for(const cy of [M.y0-d,M.y0+3*48+d]){
   if(ctl)continue
   if(ground(seed,M.xt,cy)>1.5&&buried(seed,M.xt,cy)<1)ctl={seed,x:M.xt,y:cy,what:'open ground off the end of the tunnel',deep:0}
  }
  SPOTS.push(...deep);if(ctl)SPOTS.push(ctl)
  took++
 }
}
assert(SPOTS.length>=8,'only '+SPOTS.length+' tunnel spots were found in '+SEEDS.length+' seeds. '
 +'Either city/mountain.js no longer puts a tunnel through every massif, or the sweep is too small '
 +'to reach one - either way nothing below was tested.')
assert(SPOTS.some(s=>s.deep<BURIED),'not one of the '+SPOTS.length+' spots is out in the open, so '
 +'there is no control: nothing says this measurement reads a car that nothing is hiding as being '
 +'there at all')
assert(SPOTS.some(s=>s.deep>=BURIED),'not one of the '+SPOTS.length+' spots has the mountain standing '
 +'over the line of sight, so every picture below would be of a car in the open and this check would '
 +'be green on a world it never tested')

// ---- the pictures -----------------------------------------------------------------------------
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
// the car's silhouette (B against the empty frame C), and how much of it survives in the real frame A
function seenThrough(A,B,C,box){
 const [ox,oy]=box.at,[cw,chh]=box.css
 const at=(img,x,y)=>((y+oy)*img.w+(x+ox))*img.ch
 const differs=(p,q,i,j)=>Math.abs(p.d[i]-q.d[j])+Math.abs(p.d[i+1]-q.d[j+1])+Math.abs(p.d[i+2]-q.d[j+2])>18
 let sil=0,sees=0,sx=0,sy=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9
 for(let y=0;y<chh;y++)for(let x=0;x<cw;x++){
  const i=at(B,x,y)
  if(!differs(B,C,i,at(C,x,y)))continue        // not the car: B and C agree here
  sil++;sx+=x;sy+=y
  if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y
  if(!differs(A,B,at(A,x,y),i))sees++          // the real frame still shows the car's own colour
 }
 return {sil,sees,see:sil?sees/sil:0,cx:sil?sx/sil:0,cy:sil?sy/sil:0,box:[x0,y0,x1,y1]}
}

// EVERYTHING BUT THE 3D CANVAS COMES OFF THE PAGE. The three pictures are compared pixel for pixel,
// so anything that redraws itself between them counts as the car moving: the lap clock ticks, the
// frame-rate readout changes, the minimap's traffic crawls, and the 2D canvas under the 3D one is a
// whole second copy of the world with its own moving cars. The first version of this hid a list of
// ids that do not exist in index.html, and the silhouette it measured was the HUD.
const DOM=`const C=window.__dev.third.canvas;let n=0
 for(const el of document.querySelectorAll('#game > *'))if(el!==C&&!el.contains(C)){el.style.visibility='hidden';n++}
 for(const el of document.querySelectorAll('#touch'))el.style.display='none'
 return n`
// HIDING A MESH DOES NOT KEEP IT HIDDEN. Setting o.visible=false on everything and taking the
// picture a moment later does not work here and the failure is silent: the game's own loop runs on
// between the hiding and the shutter, and sync() puts its chunks, its cars and its signals back as
// it streams them. Measured at one of these spots: 491 meshes hidden, 121 of them visible again
// 1.2 seconds later - and the "car on its own" picture had the whole mountain in it, so the
// silhouette being measured was not the car. (tools/throughground.mjs gets away with the simple
// version because it hides things and shoots almost at once.)
//
// So the choice is forced at the moment of drawing instead, by wrapping the renderer's own render():
// whatever the game has done to visibility, this is what is on screen for that frame, and everything
// is put straight back afterwards so the game carries on untouched. __tsMode picks the picture -
// 'car' for B, 'none' for C, nothing at all for A.
const ARM=`const T=window.__dev.third,gl=T.gl
 if(!gl.__ts){const orig=gl.render.bind(gl);gl.__ts=true
  gl.render=(scene,cam)=>{
   const mode=window.__tsMode
   if(!mode)return orig(scene,cam)
   const keep=window.__tsKeep,saved=[]
   scene.traverse(o=>{if((o.isMesh||o.isSprite)&&o.visible&&!(mode==='car'&&keep&&keep.has(o))){saved.push(o);o.visible=false}})
   try{orig(scene,cam)}finally{for(const o of saved)o.visible=true}
  }}
 window.__tsKeep=new Set();if(window.__tsCar)window.__tsCar.traverse(o=>window.__tsKeep.add(o))
 return window.__tsKeep.size`
const MODE=m=>`window.__tsMode=${JSON.stringify(m)};return 1`

const results=[]
const {srv,url}=await serve()
try{
 for(const seed of SEEDS){
  const mine=SPOTS.filter(s=>s.seed===seed);if(!mine.length)continue
  const b=await open(url+'/index.html?seed='+seed+'&dev=1&v='+Date.now(),{w:W,h:H})
  try{
   const up=await until(()=>b.probe('!!window.SC'),{ms:30000,what:'window.SC'})
   assert(up.ok,up.explain?.()||'the page never started')
   await b.eval(`if(window.SC&&window.SC.crewGo)window.SC.crewGo()
    else{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play');if(e)e.click()}
    return 1`)
   const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
    {ms:20000,what:'the game clock'})
   assert(ran.ok,(ran.explain?.()||'')+' A paused game photographs perfectly and tells you nothing.')
   for(const spot of mine){
    // noon, the Chase camera the photograph was taken in, no police to drag the car off mid-shot
    await b.eval(`const d=window.__dev;d.clock('noon');d.prefs.view=0;d.city.quality=1
     d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0
     d.g.p.parked=true;d.go(${spot.x},${spot.y});d.g.world.stream(${spot.x},${spot.y},4);return 1`)
    await sleep(2600)
    await b.eval(`const d=window.__dev,p=d.g.p;p.parked=true;p.v=0;p.vx=0;p.vy=0
     d.g.world.stream(${spot.x},${spot.y},4);return 1`)
    await sleep(2600)

    // THE WITNESS, before any picture is counted.
    const wit=await b.eval(`const d=window.__dev,T=d.third,c=T.cut,g=d.g,p=g.p
     const M=await import('/city/models.js')
     const el=Math.asin(Math.min(.99,.666)),D={x:M.V*Math.cos(el),y:-M.U*Math.cos(el),z:Math.sin(el)}
     const G=T.gnd(p.x,p.y);let deep=0
     for(let s=3;s<=72;s+=1.5)deep=Math.max(deep,T.gnd(p.x+D.x*s,p.y+D.y*s)-(G+(p.z||0)+.85+D.z*s))
     // WHICH MESH IS YOUR CAR. focusCar is only written by the views that hand sync() the car
     // itself; drive() hands it the camera's own point, so in the Chase view it is never set and
     // reading it would have photographed whatever car was last drawn behind the shoulder camera.
     // The renderer keeps every car mesh in T.cars, each one moved to its own vehicle every frame,
     // so the player's is simply the one standing where the player is - and how far away the nearest
     // one is comes back with it, so "no car mesh" can never pass for "found it".
     let mesh=null,bd=1e9
     for(const m of T.cars.values()){const dd=Math.hypot(m.position.x-p.x,-m.position.z-p.y);if(dd<bd){bd=dd;mesh=m}}
     window.__tsCar=bd<.6?mesh:null
     const cam=T.ortho&&T.ortho[0]
     const air=cam?cam.position.y-T.gnd(cam.position.x,-cam.position.z):null
     return {at:[Math.round(p.x),Math.round(p.y)],zone:(g.world.at(p.x,p.y)||{}).zone,
      ground:+G.toFixed(1),deep:+deep.toFixed(1),air:air==null?null:+air.toFixed(1),
      uCut:+c.uCut.value.toFixed(2),uOccN:c.uOccN.value,uOccK:+c.uOccK.value.toFixed(2),
      hasCar:!!window.__tsCar,carOff:+bd.toFixed(2),cars:T.cars.size,quality:+(d.city.quality==null?1:d.city.quality).toFixed(2)}`)
    assert(Math.hypot(wit.at[0]-spot.x,wit.at[1]-spot.y)<14,'seed '+seed+': the car was put at '
     +spot.x+','+spot.y+' and is at '+wit.at+'. A picture from there is of somewhere else, so '
     +'nothing is asserted.')
    assert(wit.hasCar,'seed '+seed+' at '+wit.at+': none of the '+wit.cars+' car meshes the renderer '
     +'is holding stands where the player does - the nearest is '+wit.carOff+' m off. There is no car '
     +'to photograph on its own, so nothing below means anything.')
    // the spot must really be inside the hill, measured by the RENDERER's own height field and not
    // only by terrain.js in node - and the cutaway must be on, or this would be a clean picture of
    // nothing happening
    if(spot.deep>=BURIED){
     assert(wit.deep>=BURIED*.6,'seed '+seed+' at '+wit.at+' ('+spot.what+'): terrain.js says the '
      +'line of sight is '+spot.deep.toFixed(1)+' m inside the rock here, but the renderer\u2019s own '
      +'ground puts it at '+wit.deep+' m. The two no longer agree about where the mountain is, so '
      +'this check does not know what it is photographing. Nothing is asserted.')
     assert(wit.uCut>0,'seed '+seed+' at '+wit.at+' ('+spot.what+', '+wit.zone+'): the line of sight '
      +'is '+wit.deep+' m inside the mountain and the ground cutaway is OFF (uCut '+wit.uCut+', '
      +wit.uOccN+' boxes faded). Nothing is being made see-through, so the car can only be behind the '
      +'hill. city/third.js drive(): the cylinder is the only cut that may touch the terrain, and it '
      +'must come on whenever hidden() reports the GROUND was in the way - whether or not a box was '
      +'in the way too. That `!m` is Robert\u2019s mountain photograph.')
    }
    assert(wit.air==null||wit.air>1,'seed '+seed+' at '+wit.at+': the Chase view\u2019s eye is '
     +(-wit.air).toFixed(1)+' m UNDER the ground it stands over. That draws as the inside of a hill '
     +'filling the screen - city/eyeline.js and tools/camclear.mjs are for exactly this, and a tunnel '
     +'is the place camclear\u2019s 48 m sample grid is least likely to land on.')

    // ONE RENDERED PIXEL HAS TO BE ONE IMAGE PIXEL, or a silhouette compared across three pictures is
    // comparing three resamplings. main.js's governor drops the resolution when frames run long.
    const sized=async()=>b.eval(`const c=window.__dev.third.canvas,r=c.getBoundingClientRect()
     return {buf:[c.width,c.height],css:[Math.round(r.width),Math.round(r.height)],
      at:[Math.round(r.left+scrollX),Math.round(r.top+scrollY)],dpr:devicePixelRatio}`)
    let box=null
    for(const end=Date.now()+25000;Date.now()<end;){
     await b.eval(`const d=window.__dev;d.city.quality=1;if(d.city.resize)d.city.resize();return 1`)
     await sleep(500)
     box=await sized()
     if(box.buf[0]===box.css[0]&&box.buf[1]===box.css[1]&&box.dpr===1)break
    }
    assert(box&&box.dpr===1&&box.buf[0]===box.css[0]&&box.buf[1]===box.css[1],
     'seed '+seed+' at '+wit.at+': the renderer is drawing '+box.buf+' into a '+box.css+' canvas at '
     +'device pixel ratio '+box.dpr+' - main.js\u2019s frame-rate governor holds the resolution down '
     +'when frames run long, and three pictures compared pixel for pixel then are not comparable. '
     +'NOTHING is asserted. Run this on a quieter machine.')

    // WHERE THE CAMERA PUTS THE CAR ON THE CANVAS - read AFTER the resolution is settled, never
    // before. third.js records each view's rectangle in the RENDER BUFFER's pixels, and the governor
    // had that buffer at 1024 x 570 inside a 1280 x 713 canvas: the first version of this read the
    // rectangle first and compared it with a silhouette measured in the picture's pixels, so the two
    // disagreed by exactly the quality factor, 1.25, and the check failed on a frame that was right.
    const px=await b.eval(`const T=window.__dev.third,p=window.__dev.g.p
     const cam=T.ortho&&T.ortho[0],r=T.rects&&T.rects[0];if(!cam||!r)return null
     const q=cam.matrixWorldInverse.elements,m=cam.projectionMatrix.elements
     const wx=p.x,wy=T.gnd(p.x,p.y)+(p.z||0)+.7,wz=-p.y
     const ex=q[0]*wx+q[4]*wy+q[8]*wz+q[12],ey=q[1]*wx+q[5]*wy+q[9]*wz+q[13]
     return [r.x0+(m[0]*ex+m[12]+1)/2*r.w,r.y0+(1-(m[5]*ey+m[13]+1)/2)*r.h]`)

    // the HUD comes off for ALL THREE, or the three pictures do not have the same thing drawn over
    // them and the speedometer counts as the car going missing
    const stripped=await b.eval(DOM)
    const kept=await b.eval(ARM);await sleep(400)
    assert(kept>0,'the render wrapper was armed with an empty set for the car, so picture B would be '
     +'as empty as picture C and the silhouette would be nothing. Nothing is asserted.')
    assert(stripped>3,'only '+stripped+' things were taken off the page around the 3D canvas, so the '
     +'HUD - a clock that ticks and a frame-rate readout that does not sit still - is still in all '
     +'three pictures and would be counted as part of the car. Nothing is asserted.')
    const tag='tunnelsight-'+seed+'-'+spot.x+'_'+spot.y
    const fileA=await b.shot(tag+'-A')                       // the real frame
    await b.eval(MODE('car'));await sleep(500)
    const fileB=await b.shot(tag+'-B')                       // the car on its own
    await b.eval(MODE('none'));await sleep(500)
    const fileC=await b.shot(tag+'-C')                       // nothing at all
    await b.eval(MODE(null));await sleep(300)
    const after=await sized()
    assert(after.buf[0]===box.buf[0]&&after.buf[1]===box.buf[1],'seed '+seed+' at '+wit.at+': the '
     +'renderer moved from '+box.buf+' to '+after.buf+' while the three pictures were being taken, '
     +'so they are of different resolutions. Nothing is asserted.')

    const m=seenThrough(png(fileA),png(fileB),png(fileC),box)
    assert(m.sil>=SIL_MIN,'seed '+seed+' at '+wit.at+' ('+spot.what+'): with everything but the car '
     +'hidden, only '+m.sil+' pixels differ from the empty frame. There is no car silhouette to '
     +'measure against, so NOTHING is asserted - the car is off screen, or the hide step took it '
     +'with it. Look at '+fileB+'.')
    if(px)assert(Math.hypot(m.cx-px[0],m.cy-px[1])<SIL_NEAR,'seed '+seed+' at '+wit.at
     +': the silhouette\u2019s centre is at '+[Math.round(m.cx),Math.round(m.cy)]+' but the camera '
     +'puts the car at '+px.map(Math.round)+'. Whatever was photographed on its own is not the '
     +'car, so nothing is asserted. Look at '+fileB+'.')
    results.push({...spot,wit,...m,fileA,fileB})
    console.log('tunnelsight: seed '+seed+' '+spot.x+','+spot.y+' ('+spot.what+', '+wit.zone+') - '
     +'sight line '+wit.deep+' m inside the rock, uCut '+wit.uCut+' over '+wit.uOccN+' boxes, eye '
     +wit.air+' m clear - '+(100*m.see).toFixed(1)+'% of the car\u2019s '+m.sil+'-pixel silhouette '
     +'reaches the screen')
    for(const e of b.errors.slice(0,2))console.error('PAGE ERROR: '+e)
    assert.equal(b.errors.length,0,b.errors.length+' error(s) on the page - a measurement off a '
     +'broken page is worse than none')
   }
  }finally{await b.close()}
 }
}finally{srv.close()}

// A CONTROL CAN STOP BEING A CONTROL, and that is not the same as a failure.
//
// These controls are open ground near the massif, and they were chosen when anything over 1.6 m
// faded out of the way. The see-through rule has since changed - Robert: "make it so basically
// almost nothing goes transparent unless its a really big building or a really big tree" - so a
// tree, a rock or a hut standing in front of the car on open ground is now DELIBERATELY solid, and
// a control that happens to have one reads as a failure of the cutaway when the cutaway was never
// asked to do anything there. The signature is exact and cannot be confused with the fault: nothing
// faded at all (no boxes, no porthole), because nothing qualified.
//
// So such a spot is excused and counted, rather than the threshold being quietly lowered. If EVERY
// control is excused the check still fails: that would mean the measurement has nothing left to
// discriminate against, which is the state this guard exists to prevent.
const excused=[]
for(const r of results){
 const want=r.deep>=BURIED?SEE:SEE_OPEN
 if(r.deep<BURIED&&r.see<want&&!r.wit.uOccN&&!r.wit.uCut){excused.push(r);continue}
 assert(r.see>=want,'seed '+r.seed+' at '+r.x+','+r.y+' - '+r.what+' of the tunnel through the '
  +'massif there, '+r.wit.zone+', with the line of sight '+r.wit.deep+' m inside the rock: only '
  +(100*r.see).toFixed(1)+'% of the car reaches the screen, out of a silhouette of '+r.sil
  +' pixels. The player is looking at the mountain with their own car somewhere inside it, which is '
  +'what being stuck in the scenery looks like from the driver\u2019s seat. uCut was '+r.wit.uCut
  +' over '+r.wit.uOccN+' faded boxes. Compare '+r.fileA+' (what the player sees) with '+r.fileB
  +' (where the car is). city/third.js drive(): the ground\u2019s cut is the bounded cylinder and it '
  +'must come on whenever hidden() reports the GROUND was in the way, boxes or no boxes.')
}
{
 const controls=results.filter(r=>r.deep<BURIED)
 assert(excused.length<controls.length,'all '+controls.length+' controls were excused as '
  +'deliberately obstructed, so nothing in this run shows the measurement can read a clearly visible '
  +'car. Move the controls somewhere with a clear line to the camera, or lower TUNE.seeThroughMin.')
 if(excused.length)console.log('             '+excused.length+' of '+controls.length+' controls '
  +'excused: something is standing in front of the car and nothing was asked to fade (seeThroughMin), '
  +'which is the shipped rule working, not the cutaway failing - '
  +excused.map(r=>r.seed+'@'+r.x+','+r.y+' '+(100*r.see).toFixed(0)+'%').join(', '))
}
const deep=results.filter(r=>r.deep>=BURIED),mouths=results.filter(r=>r.deep<BURIED)
assert(deep.length>=4,'only '+deep.length+' of the '+results.length+' spots photographed were inside '
 +'a mountain at all, so this run barely tested the thing it is for')
console.log('tunnelsight: '+results.length+' spots on '+SEEDS.length+' seeds ('+deep.length
 +' inside a mountain, '+mouths.length+' out in the open as the control) - the car reaches the screen '
 +'at every one. Worst buried '+(100*Math.min(...deep.map(r=>r.see))).toFixed(1)+'%, deepest sight '
 +'line '+Math.max(...deep.map(r=>r.wit.deep)).toFixed(1)+' m of rock')
