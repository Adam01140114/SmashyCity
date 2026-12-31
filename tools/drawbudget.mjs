// WHAT ONE FRAME COSTS TO HAND TO THE GPU, AND HOW MUCH WORLD IT ASKS FOR.
//
// Robert plays on a phone and was getting about twelve frames a second. PERFORMANCE.md's whole first
// half is the record of this project being unable to see that: the frame rate on this Mac is pinned
// to the refresh and reads 59.9 whatever happens, so a check pinned to a frame rate would pass today
// and pass after a regression. tools/boxbudget.mjs answered that for the WORLD by counting boxes, a
// property of the world that reads the same on a loaded Mac, a quiet one and a phone. This does the
// same for the FRAME, with three numbers that are properties of the code rather than of the machine:
//
//  1. BYTES UPLOADED PER RENDERED FRAME. Every `bufferSubData` the renderer issues, summed between
//     two animation frames. three.js sends a buffer attribute WHOLE unless `updateRange` says
//     otherwise, so a batch with 5,200 slots and 3,600 of them in use used to send all 5,200 - and a
//     second batch of 6,400 far lots sent all of those, every frame, however few were in shot. That
//     is 881 KB a frame of bus traffic for about 180 KB of boxes, on a device whose memory bandwidth
//     is the thing it has least of. The number is exact and does not move with the machine.
//
//  2. HOW MANY CHUNK MESHES THE DEFAULT DRIVING VIEW KEEPS. `third.sync` builds chunk meshes out to
//     `R`, whose floor was a flat 150 m. That view sees 43 m of ground - its `reach` is 72 m, the
//     corners of the picture plus six tenths of a chunk - so the floor built, kept, traversed and
//     drew four times the area the player can see, in the view the game starts in. A count of meshes
//     is deterministic given a seed, a place and a camera (PERFORMANCE.md: "triangles, standing at a
//     fixed point - good").
//
//  3. THAT THE HAND-WRITTEN INSTANCE MATRIX IS BIT FOR BIT WHAT THREE.JS WOULD HAVE MADE.
//     city/streets.js stopped posing an Object3D per box and now writes the sixteen floats itself.
//     That is only safe while the sixteen floats are IDENTICAL, so this writes several thousand real
//     boxes both ways and compares them with Object.is - a picture that differs by a float is a
//     picture nobody would notice until it mattered.
//
// Mutation tested, which is the rule for anything that reports a fault - see the table at the end.
//
//   node tools/drawbudget.mjs            the check
//   node tools/drawbudget.mjs --report   the same, with the numbers and no ceilings
import {open,serve,sleep,until,noAnswer} from './cdp.mjs'

const args=process.argv.slice(2)
const report=args.includes('--report')
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// THE CEILINGS. Each is the measured value with headroom, and headroom is stated rather than guessed:
// the upload figure is exact arithmetic over the instance counts, so 15% covers a district with more
// street life in it than Downtown; the mesh count is a disc of 48 m chunks round a point, so one more
// ring is 30%.
// 383 KB measured, of which 122 KB is city/rubber.js sending its whole 650-segment tyre-mark buffer
// and 18 KB is the explosion pool sending all 240 of its slots - neither file was this agent's, and
// both are one line each. 450 covers a district with more street life than this one; it was 526 KB
// before updateRange and would be 648 KB if the far lots were in shot as well.
const MAX_UPLOAD_KB=450
// 19 measured here, 21-23 at a phone viewport (a phone's ortho frustum reaches slightly further on a
// 844-wide screen). 36-39 before. A disc of 48 m chunks, so one more ring is about 30%.
const MAX_DRIVE_MESHES=28
const PLACE=[648,408]        // Downtown, seed 413 - the densest district anybody measures

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 9 minutes while '+phase+'. NOTHING WAS ASSERTED - read this as '
  +'"could not run", not as "the frame is too dear". It is usually a Mac with too many headless '
  +'browsers on it: `ps -eo pid,ppid,args | grep sc-cdp` and look for browsers whose script is gone.')
 process.exit(1)
},9*60*1000)
watchdog.unref?.()

const {srv,url}=await serve()
const b=await open(url+'/index.html?seed=413&dev=1&nocloud=1&cb='+Date.now(),{w:1280,h:800})
let bad=0
try{
 phase='waiting for window.SC'
 const ready=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
 if(!ready.ok)fail(ready.explain()+' NOTHING WAS ASSERTED.')
 phase='starting the game'
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),
  {ms:120000,what:'the game clock'})
 if(!ran.ok)fail(ran.explain()+' A paused game measures perfectly and tells you nothing. NOTHING WAS ASSERTED.')

 // ---- 3. the hand-written matrix against three.js's own, before anything else ----
 phase='comparing the instance matrix against Object3D'
 const exact=await b.eval(`
  const T=window.THREE,S=window.__dev.third.streets
  if(!S)return {ran:false,why:'the street batch does not exist yet'}
  const obj=new T.Object3D(),col=new T.Color()
  const scratch=new Float32Array(16),scratchC=new Float32Array(3)
  const a=S.mesh.instanceMatrix.array,c=S.mesh.instanceColor&&S.mesh.instanceColor.array
  if(!c)return {ran:false,why:'the street batch has no instanceColor'}
  const COLS=[0xff3438,0xffaf16,0x9bb7c7,0x33253e,0xffad26,0x125070,0x36f9ff,0xff3a92,0xb3b6bc,'#40495b','#ffd23f']
  let n=0,wrong=0,first=null,zeroSign=false
  // a spread of real arguments: zero yaw (most boxes), small yaw, large yaw, negative yaw, and the
  // sizes street life actually uses
  for(let k=0;k<4000;k++){
   const x=(k*7.31)%360-180,y=(k*3.17)%360-180,z=(k%41)*.3
   const w=.02+(k%13)*.21,l=.02+(k%7)*.37,h=.01+(k%17)*.19
   const yaw=k%4===0?0:k%4===1?(k*.0137)%6.2832:k%4===2?-((k*.0211)%6.2832):(k*.9)%1e-6
   const color=COLS[k%COLS.length]
   S.count=0;S.box(x,y,z,w,l,h,color,yaw)
   const mine=Array.from(a.slice(0,16)),mineC=Array.from(c.slice(0,3))
   // THROUGH THE SAME FLOAT32 ARRAY, which is the only comparison that means anything. The instance
   // buffer is a Float32Array and the old code reached it through setMatrixAt -> Matrix4.toArray, so
   // 0.02 is stored as 0.019999999552965164 either way. Comparing the written float32 against
   // Matrix4.elements (float64) says every one of four thousand differs and says nothing at all.
   obj.position.set(x,z,-y);obj.scale.set(w,h,l);obj.rotation.y=yaw;obj.updateMatrix()
   obj.matrix.toArray(scratch,0)
   const theirs=Array.from(scratch)
   col.set(color).convertSRGBToLinear()
   scratchC[0]=col.r;scratchC[1]=col.g;scratchC[2]=col.b
   const theirsC=Array.from(scratchC)
   n++
   // SAME VALUE, not same bits. The four matrix slots that are always zero come out as -0 from
   // three.js whenever the yaw is negative - (0*negative - 0) is -0 in IEEE - and as +0 from the
   // hand-written form. Object.is tells those two apart and nothing else does: -0 and +0 multiply,
   // add and rasterise identically, so a negative zero in a slot that is always zero is not a
   // difference in the picture. Everything else must match exactly, NaN included, because
   // city/reactions.js relies on a NaN matrix rasterising nothing.
   const same=(v,w)=>v===w||(Number.isNaN(v)&&Number.isNaN(w))
   const okM=mine.every((v,i)=>same(v,theirs[i])),okC=mineC.every((v,i)=>same(v,theirsC[i]))
   if(!okM||!okC){wrong++;if(!first){
    const idx=[];for(let i=0;i<16;i++)if(!same(mine[i],theirs[i]))idx.push([i,mine[i],theirs[i]])
    for(let i=0;i<3;i++)if(!same(mineC[i],theirsC[i]))idx.push(['colour '+i,mineC[i],theirsC[i]])
    first={k,yaw,color,mine,theirs,mineC,theirsC,idx}}}
   if(!zeroSign&&mine.some((v,i)=>Object.is(v,theirs[i])===false&&same(v,theirs[i])))zeroSign=true
  }
  S.count=0
  return {ran:true,n,wrong,first,zeroSign}
 `)
 if(!exact.ran)fail(exact.why+'. NOTHING WAS ASSERTED about the instance matrix.')
 if(exact.wrong){
  console.error('the hand-written instance write in city/streets.js box() no longer matches what\n'
   +'  Object3D.updateMatrix and Color.convertSRGBToLinear produce: '+exact.wrong+' of '+exact.n+' differ.')
  console.error('  first: yaw '+exact.first.yaw+'  colour '+exact.first.color+'  differing slots '+JSON.stringify(exact.first.idx))
  console.error('    written  '+JSON.stringify(exact.first.mine))
  console.error('    three.js '+JSON.stringify(exact.first.theirs))
  console.error('    colour written  '+JSON.stringify(exact.first.mineC)+'  three.js '+JSON.stringify(exact.first.theirsC))
  bad++
 }

 // ---- stand the car in Downtown, in the view the game starts in ----
 phase='teleporting to Downtown'
 let at=null
 for(let t=1;t<=3&&!at;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0
   d.prefs.view=0;return 1`)
  await b.eval(`window.__dev.go(${PLACE[0]},${PLACE[1]});window.__dev.g.world.stream(${PLACE[0]},${PLACE[1]},3);return 1`)
  await sleep(1600)
  const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  if(Math.hypot(p[0]-PLACE[0],p[1]-PLACE[1])<=12)at=p
 }
 if(!at)fail('the teleport to '+PLACE+' never took, so the frame measured would have been of somewhere '
  +'else. NOTHING WAS ASSERTED.')
 await sleep(2500)

 // ---- 1 & 2. the bytes and the meshes ----
 phase='counting the bytes a frame hands to the GPU'
 const m=await b.eval(`
  const d=window.__dev,th=d.third,ctx=th.gl.getContext()
  const real=ctx.bufferSubData.bind(ctx)
  let bytes=0
  // Which buffer, so a report names the offender rather than just the total. An attribute is known
  // by the array it owns, which is the same object every frame.
  const owner=new Map()
  const name=(n,attr)=>{if(attr&&attr.array)owner.set(attr.array,n)}
  const S=th.streets,H=th.horizon,R=th.rubber
  if(S){name('streets.matrix',S.mesh.instanceMatrix);name('streets.colour',S.mesh.instanceColor)}
  if(H){name('horizon.lots.matrix',H.lots.instanceMatrix);name('horizon.lots.colour',H.lots.instanceColor)
   name('horizon.landPos',H.landPos);name('horizon.landCol',H.landCol)}
  if(R){name('rubber.position',R.xyz);name('rubber.strength',R.alpha)}
  if(th.parts){name('fx.parts.matrix',th.parts.instanceMatrix);name('fx.parts.colour',th.parts.instanceColor)}
  const tally=new Map()
  ctx.bufferSubData=function(target,offset,src,srcOffset,length){
   let n=0
   if(src&&src.BYTES_PER_ELEMENT)n=(length!==undefined?length:src.length)*src.BYTES_PER_ELEMENT
   else if(src&&src.byteLength!==undefined)n=src.byteLength
   bytes+=n
   const who=owner.get(src&&src.buffer?src:src)||owner.get(src)||('other '+n+' B')
   tally.set(who,(tally.get(who)||0)+n)
   return length!==undefined?real(target,offset,src,srcOffset,length):real(target,offset,src)
  }
  // PER RENDER, NOT PER ANIMATION FRAME. city/main.js has a setInterval that calls frame() again
  // whenever the last one took 29 ms or more, so a slow machine renders this scene one and three
  // quarter times per animation frame and a per-frame figure would carry that factor as noise. What
  // the code decides is the bytes ONE render costs; how many renders a frame does is somebody else's
  // number (and is reported separately).
  const per=[],meshes=[]
  const realRender=th.gl.render.bind(th.gl)
  let renders=0,raf=0
  th.gl.render=(sc,cam)=>{const before=bytes;const r=realRender(sc,cam);per.push(bytes-before);renders++;return r}
  await new Promise(res=>{
   let n=0
   const tick=()=>{
    raf++
    meshes.push(th.chunks.size)
    if(++n<70)requestAnimationFrame(tick);else res()}
   requestAnimationFrame(tick)})
  ctx.bufferSubData=real;th.gl.render=realRender
  const med=a=>{const s=a.slice().sort((p,q)=>p-q);return s.length?s[Math.floor(s.length/2)]:0}
  const drawn=per.slice(6)                       // the first few carry the buffers being created
  const frames=Math.max(1,renders)
  return {by:[...tally].map(([k,v])=>[k,+(v/1024/frames).toFixed(1)]).sort((a,b)=>b[1]-a[1]),
   uploadKB:+(med(drawn)/1024).toFixed(1),
   uploadMaxKB:+(Math.max(...drawn)/1024).toFixed(1),
   renders,raf,rendersPerFrame:+(renders/Math.max(1,raf)).toFixed(2),
   meshes:med(meshes.slice(6)),meshMax:Math.max(...meshes.slice(6)),
   reach:+(d.g.viewReach||0).toFixed(1),
   streetBoxes:th.streets?th.streets.mesh.count:0,
   lots:th.horizon?th.horizon.lots.count:0,
   calls:th.gl.info.render.calls,tris:th.gl.info.render.triangles,
   zone:(d.g.world.at(d.g.p.x,d.g.p.y)||{}).zone,quality:d.city.quality==null?1:d.city.quality,
   canvas:[th.canvas.width,th.canvas.height],
   samples:ctx.getParameter(ctx.SAMPLES)}
 `,{timeoutMs:180000})

 console.log('drawbudget: seed 413, '+m.zone+' at '+PLACE+', view 0 (the one the game starts in),'
  +' quality '+m.quality+', canvas '+m.canvas.join('x')+', '+m.samples+'x multisampling')
 console.log('  bytes handed to the GPU per render             '+m.uploadKB+' KB   (worst: '+m.uploadMaxKB+' KB, over '+m.renders+' renders)')
 for(const [k,v] of m.by)if(v>=1)console.log('      '+String(v).padStart(7)+' KB  '+k)
 console.log('  chunk meshes kept by this view                '+m.meshes+'   (worst '+m.meshMax+')   its own reach is '+m.reach+' m')
 console.log('  street-life boxes in the batch                '+m.streetBoxes)
 console.log('  far lots in the batch                         '+m.lots)
 console.log('  draw calls / triangles                        '+m.calls+' / '+m.tris)
 console.log('  renders per animation frame                   '+m.rendersPerFrame+'   ('+m.renders+' renders in '+m.raf+' frames)')
 console.log('  instance writes checked against three.js      '+exact.n+', '+exact.wrong+' different')

 if(!report){
  if(m.uploadKB>MAX_UPLOAD_KB){
   console.error('one render hands the GPU '+m.uploadKB+' KB, over the '+MAX_UPLOAD_KB+' KB ceiling. An instanced\n'
    +'  batch is being uploaded whole: three.js sends an attribute entire unless updateRange names the\n'
    +'  part in use, and the renderer resets updateRange to -1 after every upload, so it has to be set\n'
    +'  on every sweep. See city/streets.js draw() and city/horizon.js.')
   bad++
  }
  if(m.meshes>MAX_DRIVE_MESHES){
   console.error('the default driving view is keeping '+m.meshes+' chunk meshes, over the ceiling of '
    +MAX_DRIVE_MESHES+'.\n  It sees '+m.reach+' m (city/third.js drive works that out from its own frustum) and city/third.js\n'
    +'  sync() should not build past reach + a chunk\'s half-diagonal. A flat floor there builds,\n'
    +'  keeps and draws several times the area the player can see.')
   bad++
  }
 }
}catch(e){
 if(noAnswer(e))fail(e.message)
 throw e
}finally{clearTimeout(watchdog);await b.close();try{srv.close()}catch{}}

if(bad)process.exit(1)
console.log(report?'drawbudget: report only, no ceiling applied':'drawbudget: within budget')

// MUTATION TESTED, 2026-12-30, seed 413, Old town at 648,408, view 0, one at a time, reverted between:
//
//  | mutation                                                      | what this said                    |
//  |---------------------------------------------------------------|-----------------------------------|
//  | updateRange taken back off the street batch                     | 383 -> 525.6 KB a render, RED     |
//  | sync()'s R floor put back to a flat 150 m                       | 19 -> 36 chunk meshes, RED        |
//  | box()'s off-diagonal sign flipped (every rotated box turns the  | 3,000 of 4,000 writes differ, RED,|
//  | other way)                                                      | naming slot 2 and both values     |
//  | box() taking the depth scale from the height                    | 2,975 of 4,000 differ, RED        |
//  | everything reverted                                             | GREEN                             |
//
// AND ONE MUTATION THAT CORRECTLY STAYED GREEN, which is worth more than the four above. Replacing
// the half-angle form in box() with Math.cos(yaw) and Math.sin(yaw) changes the double but NOT the
// float32 the instance buffer holds, so it changes no pixel - and this check said so. A check that
// reddens on a change that cannot be seen is a check that will be switched off.
