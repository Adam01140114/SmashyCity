// HOLES IN THE GROUND THAT NOTHING ASKED FOR.
//
// Robert, with a Canyon screenshot: "why do we get gltichy terrain like this" - a hard-edged region
// of stipple over a canyon wall, about a fifth of the frame, that he read as holes through the world.
// It is a fifth of the frame and it had shipped, which means nothing in this folder could see it.
// tools/seethrough.mjs reads the shader's SOURCE and tools/roofcut.mjs reads the occluder scan's
// arithmetic; both pass on a build that paints out a hillside, because neither of them has ever
// looked at a pixel. This one looks at pixels, because there is nothing else that can.
//
// WHAT IT PHOTOGRAPHS. The real game, headless, at a pinned seed and a pinned place: the car on the
// floor of a canyon gorge, under the bridge that crosses it, in the isometric Chase camera. The
// bridge IS over the car, so `third.js hidden()` is right to report it, and the see-through cutaway
// is right to come on - this check does not argue with any of that, and it fails loudly if the
// cutaway is NOT on, because a photograph of a frame with nothing faded proves nothing at all.
//
// It then hides every mesh in the scene that is not the terrain and takes the picture. Whatever
// stipple is left in that picture is a hole in the GROUND. The world's own things - the deck, the
// arch, the railings - are supposed to be dithered here, and they are not in the shot.
//
// HOW A HOLE IS RECOGNISED, WITHOUT DECIDING IN ADVANCE WHICH ONE TO LOOK FOR. The cutaway discards
// three pixels of every four on a fixed 2 x 2 grid of gl_FragCoord, so a dithered surface leaves one
// pixel of each 2 x 2 block standing and three showing what is behind. That is a signature no
// ordinary picture has: three pixels EXACTLY equal and the fourth different, over and over, always
// in the same corner of the block. So all four corners are counted separately, and the check is that
// no corner runs away from the other three. The two cuts in city/third.js sit in different corners
// (the box cut keeps x and y both odd, the cylinder keeps both even), so this does not have to be
// told which one it is hunting - and it would catch a third one added tomorrow.
//
// Silhouettes against the cleared background throw a few of these blocks in every corner, which is
// why the test is one corner against the others rather than against zero.
//
// WHAT IT CAUGHT. `if(uOccN>.5&&(uLift<1.||vWorld.y>uFocus.y+1.))` - the second arm let an
// OCCLUDER'S BOUNDING BOX hole the terrain. A box is a fine stand-in for the thing that fills it and
// a terrible one for the ground: the canyon bridge's arch measures 17.2 m by 35.7 m by 26.3 m tall,
// and every scrap of gorge wall and rim inside that, from the car's height up to 35 m, was dithered
// away - twenty-five metres of hillside that nothing had tested and that was never between the car
// and the camera. Numbers from this check, same seed, same place, same camera:
//
//     seed 413   before  5,727 blocks in that corner, 179 / 218 / 180 in the other three
//                after     190 blocks,                 232 / 221 / 175 in the other three
//     seed 7     before 10,090 blocks,                 212 / 303 / 261 in the other three
//                after     286 blocks,                 192 / 269 / 182 in the other three
//
// The "before" column is the untouched tree at 8dcf103, run from a detached worktree of it - which
// is the mutation that matters, because it is the shipped build. Two more, mutated on a copy
// (AUDIT.md "mutate a copy, never the tree"), the control green on the copy first:
//   OCC_FADE dropped to 0, so nothing fades at all -> red, and on the RIGHT assertion: the cutaway
//                                                     is not on, so the picture proves nothing
//   the hide step skipped, so the whole scene is in the shot
//                                                  -> red on the FIXED tree too, 9,627 blocks: the
//                                                     deck and the arch over the car are supposed to
//                                                     be dithered, and they fill the same corner of
//                                                     the grid. That false alarm is the whole reason
//                                                     the terrain is photographed on its own.
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'
import {serve,open,sleep,until} from './cdp.mjs'

// WHERE. Two canyon crossings on two seeds, so this is not one coordinate that somebody tuned
// against. Both are the same KIND of place - a car under a deck with a hillside round it - because
// that is the shape of ground the fault needs, not because canyons are special.
const SPOTS=[
 {seed:413,x:3072,y:1373,what:'under the gorge bridge at 3072,1373'},
 {seed:7,  x:1824,y:-501,what:'under the gorge bridge at 1824,-501'}]
const W=1280,H=800
// How far one corner of the dither grid may run ahead of the others before it is a pattern and not
// an edge. Measured above: the three innocent corners sit near a hundred, so three times the biggest
// of them, with a floor of 400, is a long way from both the noise and the fault.
const RUNAWAY=3, FLOOR=400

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
// For each corner of the 2 x 2 grid, how many blocks have that corner differing from the other
// three, which are identical to each other. [dx + 2*dy] -> count.
function dither(img,origin,size){
 const {ch,d}=img,w=img.w
 // only the 3D canvas, and in its own pixel grid: the shot is of the whole page, and the dither's
 // 2 x 2 grid is anchored to the canvas, not to the page.
 const [ox,oy]=origin,[cw,chh]=size
 const at=(x,y)=>(((y+oy)*w+(x+ox))*ch)
 const h=chh
 const same=(a,b)=>d[a]===d[b]&&d[a+1]===d[b+1]&&d[a+2]===d[b+2]
 const far=(a,b)=>Math.abs(d[a]-d[b])+Math.abs(d[a+1]-d[b+1])+Math.abs(d[a+2]-d[b+2])>24
 const n=[0,0,0,0]
 for(let y=0;y+1<h;y+=2)for(let x=0;x+1<cw;x+=2){
  const q=[at(x,y),at(x+1,y),at(x,y+1),at(x+1,y+1)]
  for(let k=0;k<4;k++){
   const o=[0,1,2,3].filter(i=>i!==k)
   if(same(q[o[0]],q[o[1]])&&same(q[o[1]],q[o[2]])&&far(q[k],q[o[0]]))n[k]++
  }
 }
 return n
}

const {srv,url}=await serve()
const results=[]
try{
 for(const spot of SPOTS){
  const b=await open(url+'/index.html?seed='+spot.seed+'&dev=1&v='+Date.now(),{w:W,h:H})
  try{
   const up=await until(()=>b.probe('!!window.SC'),{ms:30000,what:'window.SC'})
   assert(up.ok,up.explain?.()||'the page never started')
   await b.eval(`if(window.SC&&window.SC.crewGo)window.SC.crewGo()
    else{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play');if(e)e.click()}
    return 1`)
   const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
    {ms:20000,what:'the game clock'})
   assert(ran.ok,(ran.explain?.()||'')+' A paused game photographs perfectly and tells you nothing.')
   // noon, the isometric Chase camera, no police to drag the car away mid-measurement
   await b.eval(`const d=window.__dev;d.clock('noon');d.prefs.view=0
    d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0
    d.g.p.parked=true;d.go(${spot.x},${spot.y});d.g.world.stream(${spot.x},${spot.y},4);return 1`)
   await sleep(2600)
   await b.eval(`const d=window.__dev,p=d.g.p;p.parked=true;p.v=0;p.vx=0;p.vy=0;return 1`)
   await sleep(2600)

   // THE WITNESS. Without this the picture below could be of a frame with nothing faded at all,
   // which would pass for ever and mean nothing.
   const wit=await b.eval(`const d=window.__dev,T=d.third,c=T.cut,p=d.g.p
    return {uOccN:c.uOccN.value,uOccK:+c.uOccK.value.toFixed(3),uCut:+c.uCut.value.toFixed(2),
     at:[Math.round(p.x),Math.round(p.y)],zone:(d.g.world.at(p.x,p.y)||{}).zone,
     focusY:+c.uFocus.value.y.toFixed(1),ground:+T.gnd(p.x,p.y).toFixed(1),
     render:[T.canvas.width,T.canvas.height],quality:+(d.city.quality==null?1:d.city.quality).toFixed(2)}`)
   assert(wit.uOccN>0&&wit.uOccK>.5,'seed '+spot.seed+' '+spot.what+': the cutaway is not on '
    +'(uOccN '+wit.uOccN+', uOccK '+wit.uOccK+'), so nothing is being faded and a clean picture here '
    +'would prove nothing. Either the car is not where it was put ('+wit.at+', '+wit.zone+') or '
    +'hidden() no longer finds the bridge over it.')
   // the terrain, on its own: the world's things are SUPPOSED to be dithered here
   const hidden=await b.eval(`const T=window.__dev.third
    const off=[];T.scene.traverse(o=>{if(!o.isMesh&&!o.isSprite)return
     const k=o.material&&o.material.customProgramCacheKey?o.material.customProgramCacheKey():''
     if(k!=='cut-ground'&&o.visible){o.visible=false;off.push(o)}})
    window.__tgOff=off
    for(const el of document.querySelectorAll('#hud,#over3d,#glow3d,#grade3d,#veil3d,#touch'))el.style.display='none'
    return off.length`)
   assert(hidden>50,'only '+hidden+' meshes were hidden, so this is probably not the game')
   await sleep(900)
   // ONE DITHER PIXEL HAS TO BE ONE IMAGE PIXEL. main.js's frame-rate governor draws fewer pixels
   // than the page is wide when frames run long - it had this at 1152x642 inside a 1280x800 page -
   // and a 2 x 2 pattern resampled by 1.11 is a moire, not a pattern. With everything but the
   // terrain hidden the frame is cheap, so the governor gives the resolution straight back; this
   // asks for it and then checks, rather than assuming either way.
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
    'seed '+spot.seed+': the renderer is drawing '+box.buf+' into a '+box.css+' canvas at device '
    +'pixel ratio '+box.dpr+' - main.js\u2019s frame-rate governor holds the resolution down when '
    +'frames run long. One dither pixel is then not one image pixel and the pattern below cannot be '
    +'counted, so NOTHING is asserted. Run this on a quieter machine.')
   // TWO CUTS, PHOTOGRAPHED APART. There are two things that can dither a fragment away and only one
   // of them is allowed anywhere near the terrain: the occluder BOX (uOccN), which is the fault this
   // check was written for, and the bounded cylinder (uCut), which is the ground's own cut and which
   // hidden() earns by walking the line to the camera. Until recently the two never ran at once here,
   // so one picture could be read as "any dither on the ground at all is the box", and the comment
   // above says as much. That stopped being true when city/third.js was fixed to let the cylinder
   // come on alongside a box - without that, driving into a mountain tunnel finds a rock in the way,
   // fades the rock, and leaves fifty metres of mountain standing over the car (Robert's photograph;
   // tools/tunnelsight.mjs). At both of these spots the gorge wall genuinely stands between the car
   // and the camera, so the cylinder is now correctly on here too, and a single picture cannot tell
   // the earned cut from the fault.
   //
   // So each is switched off in turn, at the moment of drawing, and photographed on its own. The
   // wrapper puts the uniform straight back, so nothing else in the frame changes and the game
   // carries on. A uniform zeroed between frames would simply be written again by drive().
   await b.eval(`const T=window.__dev.third,gl=T.gl
    if(!gl.__tg){const orig=gl.render.bind(gl);gl.__tg=true
     gl.render=(sc,cam)=>{const c=T.cut,uc=c.uCut.value,un=c.uOccN.value
      if(window.__tgOnly==='box')c.uCut.value=0
      if(window.__tgOnly==='cyl')c.uOccN.value=0
      try{orig(sc,cam)}finally{c.uCut.value=uc;c.uOccN.value=un}}}
    return 1`)
   const shot=async only=>{
    await b.eval('window.__tgOnly='+JSON.stringify(only)+';return 1');await sleep(500)
    const f=await b.shot('throughground-'+spot.seed+'-'+only)
    const a=await sized()
    assert(a.buf[0]===box.buf[0]&&a.buf[1]===box.buf[1],'seed '+spot.seed+': the renderer moved from '
     +box.buf+' to '+a.buf+' while the pictures were being taken, so they are of two resolutions. '
     +'Nothing is asserted.')
    return {file:f,n:dither(png(f),box.at,box.css)}
   }
   const boxOnly=await shot('box'), cylOnly=await shot('cyl')
   await b.eval('window.__tgOnly=null;return 1')
   const topOf=n=>({top:Math.max(...n),rest:n.slice().sort((a,c)=>c-a)[1]})
   results.push({...spot,wit,box:{...boxOnly,...topOf(boxOnly.n)},cyl:{...cylOnly,...topOf(cylOnly.n)}})
   console.log('throughground: seed '+spot.seed+' '+spot.what+', '+wit.zone+', ground '+wit.ground
    +' m, '+wit.uOccN+' occluders at '+wit.uOccK+', cylinder '+wit.uCut+' m - dither blocks by '
    +'corner with ONLY THE BOXES '+JSON.stringify(boxOnly.n)+', with ONLY THE CYLINDER '
    +JSON.stringify(cylOnly.n))
   console.log('  pictures: '+boxOnly.file+'  '+cylOnly.file)
   for(const e of b.errors.slice(0,2))console.error('PAGE ERROR: '+e)
   assert.equal(b.errors.length,0,b.errors.length+' error(s) on the page - a measurement off a broken page is worse than none')
  }finally{await b.close()}
 }
}finally{srv.close()}

for(const r of results){
 // 1. THE FAULT. With the ground's own cut switched off, nothing may be stippled out of the terrain
 //    at all: whatever is left is an occluder's BOX holing the ground, which is the canyon-wall
 //    report and the whole reason for this file.
 const ceiling=Math.max(FLOOR,r.box.rest*RUNAWAY)
 assert(r.box.top<=ceiling,'seed '+r.seed+', '+r.what+': with every mesh but the TERRAIN hidden and '
  +'the ground\u2019s own cylinder switched off, '+r.box.top+' two-by-two blocks of the picture carry '
  +'the cutaway\u2019s dither in one corner of the grid, against '+r.box.rest+' in the next busiest '
  +'corner. That is the ground being stippled out by an occluder\u2019s BOX - holes in a hillside '
  +'that was never between the car and the camera. Look at '+r.box.file+'. city/third.js: a box is a '
  +'fine stand-in for the thing that fills it and a terrible one for the ground; the ground has its '
  +'own cut, the bounded cylinder uCut, and that is the one hidden() earns by walking the line to '
  +'the camera.')
 // 2. AND THE EARNED CUT MUST STAY A WINDOW. The cylinder is allowed to hole the terrain - that is
 //    what lets you see your own car through a hillside or a mountain - but it is a corridor a few
 //    metres wide running at most CUT_REACH metres toward the camera, and it is bounded ABOVE by the
 //    line of sight as well. Without that last bound it takes the whole column of hillside above the
 //    corridor, most of which was never between the car and the camera; at the gorge crossing below
 //    that is a stipple band up the screen rather than a window beside the car.
 //
 //    THE CEILING IS MEASURED, NOT GUESSED, and it is mutation tested, which is how it got its value.
 //    Same spots, same camera, cylinder photographed on its own:
 //        seed 413   bounded by the line of sight   2,922 blocks      unbounded   5,130
 //        seed 7     bounded by the line of sight   1,998 blocks      unbounded   2,441
 //    The first version of this line read 9,000 and the unbounded build sailed under it - a ceiling
 //    no mutation can reach is a check that cannot fail, which is worse than no check. 4,000 sits
 //    between the two, and the bounded figure is steady to a third of a per cent across runs
 //    (2,913 and 2,922 on two of them), because the picture is one parked car on a pinned seed.
 const WINDOW=4000
 assert(r.cyl.top<=WINDOW,'seed '+r.seed+', '+r.what+': the ground\u2019s own cylinder is stippling '
  +r.cyl.top+' two-by-two blocks of the terrain, against a ceiling of '+WINDOW+'. It is meant to be a '
  +'window about the size of the car punched along the line to the camera, not a band up the screen. '
  +'Look at '+r.cyl.file+'. city/third.js cutShader(): the corridor is bounded by uReach along the '
  +'ground and by the line of sight above it, and one of those two is no longer holding.')
}
console.log('throughground: at '+results.length+' places where the cutaway is fully on, no '
 +'occluder\u2019s box holes the terrain (worst corner '+Math.max(...results.map(r=>r.box.top))
 +' blocks against '+Math.max(...results.map(r=>r.box.rest))+' in the next busiest), and the '
 +'ground\u2019s own cylinder stays a window (worst '+Math.max(...results.map(r=>r.cyl.top))+' blocks)')
