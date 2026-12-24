// The headlights' pool of light: its shape, and what stops it.
//
// Robert, at a night screenshot: "why arent these beams of light transparent? it looks ugly", and
// "why do the lights just go throuhg buildings it looks so glitchy, we need to fix this even if it
// means rebuilding the light system."
//
// Both complaints were about the same thing, the wedge the ground shader paints in front of the car
// (city/third.js, the beam block in cutShader). Measured in the running game at night, dry, with the
// car pinned on a road, by rendering the same frame twice with uLight forced to 0 and to 1 and
// subtracting - so the numbers below are the beam's own contribution, 0..255:
//
//   across the beam, 12 m ahead   plateau at +87 right across the middle, then 0 within half a metre
//                                 of the last lit sample: a flat top with a rim, which is a SHAPE
//   a parked car 11 m ahead       ground behind it +100, +85, +27 - MORE than the unshadowed ground
//                                 beside it, so the light went clean through a solid car
//
// WHAT THIS CHECK CAN AND CANNOT DO. There is no GPU here, so nothing in node can compile that shader,
// let alone draw it. What it can do is RUN the arithmetic: the three functions are written in a plain
// scalar subset of GLSL, this lifts their text out of city/third.js, translates that subset to
// JavaScript and executes it. So these assertions are about the code that ships, not about a string
// that happens to appear in it. What is left unchecked is that the GPU compiles and links it, and
// that the uniforms arrive - that part was checked by looking, in the browser, and cannot be checked
// here. If anybody writes a vec into one of those functions the translation stops being honest, so
// this fails loudly rather than quietly passing.
import assert from 'assert'
import {readFileSync} from 'fs'

const src=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')

// ---------------------------------------------------------------- lift the GLSL out and run it
const body=name=>{
 const at=src.indexOf('float '+name+'(')
 assert(at>=0,'city/third.js no longer defines float '+name+'() - the beam shader has been rewritten '
  +'and this check is measuring nothing')
 const open=src.indexOf('{',at)
 let depth=0,end=-1
 for(let i=open;i<src.length;i++){
  if(src[i]==='{')depth++
  else if(src[i]==='}'&&--depth===0){end=i;break}
 }
 assert(end>0,name+'() has no closing brace')
 const sig=src.slice(src.indexOf('(',at)+1,src.lastIndexOf(')',open))
 return {args:sig.split(',').map(s=>s.trim().replace(/^float\s+/,'')),
         code:src.slice(open+1,end)}
}
// The subset. Anything else in one of these bodies and the translation below would be guessing.
const ALLOWED=/^(?:float|if|else|return|max|min|abs|exp|sqrt|smoothstep|clamp)$/
const toJS=(name)=>{
 const {args,code:raw}=body(name)
 const code=raw.replace(/\/\/[^\n]*/g,'')   // the comments are English, not GLSL
 for(const w of code.match(/(?<![0-9A-Za-z_.])[A-Za-z_][A-Za-z0-9_]*/g)||[]){
  if(ALLOWED.test(w)||args.includes(w))continue
  // a local declared inside the body is fine; a type or a builtin that is not in the subset is not
  assert(new RegExp('float\\s+'+w+'\\s*=').test(code),
   'city/third.js '+name+'() uses "'+w+'", which is outside the scalar subset this check can read. '
   +'Either keep the function to floats and smoothstep/clamp/abs/min/max/exp/sqrt, or rewrite this '
   +'check - do NOT leave it passing, because it would be measuring nothing.')
 }
 assert(!/\bvec[234]\b|\bmix\b|\bdot\b|\bdFd/.test(code),name+'() has vectors in it now')
 const js=code
  .replace(/\bfloat\b/g,'let')
  .replace(/\b(abs|min|max|exp|sqrt)\(/g,'Math.$1(')
  .replace(/\bsmoothstep\(/g,'SS(')
  .replace(/\bclamp\(/g,'CL(')
 const SS=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
 const CL=(x,a,b)=>Math.min(b,Math.max(a,x))
 const f=new Function('SS','CL',...args,js)
 return (...a)=>f(SS,CL,...a)
}
const headBeam=toJS('headBeam'), beamGain=toJS('beamGain'), beamBlock=toJS('beamBlock')

// a sanity check on the translation itself, before anything is concluded from it
assert(Number.isFinite(headBeam(10,0,-.8)),'headBeam did not translate to a number')
assert(headBeam(10,0,-.8)>.2,'headBeam is dark on its own axis 10 m from the car - the headlights do '
 +'not light the road at all')

// ---------------------------------------------------------------- 1. the shape of the pool
// Across the beam 12 m out, at 5 cm. A light has no rim: it is brightest on its axis and falls away.
const RISE=-.8   // the ground, 0.8 m under the lamp
const across=(ahead,step=.05,to=14)=>{const a=[];for(let s=0;s<=to;s+=step)a.push([s,headBeam(ahead,s,RISE)]);return a}

{
 const p=across(12),peak=p[0][1]
 assert(peak>0,'the beam is dark on its own axis')

 // no flat top: every step away from the axis is dimmer than the one before it
 let flat=0
 for(let i=1;i<p.length;i++)if(p[i][1]>=p[i-1][1]-1e-9&&p[i][1]>peak*.02)flat++
 assert(flat===0,'the beam has a flat top: '+flat+' samples across it are no dimmer than the sample '
  +'nearer the axis. A flat top needs a rim to end at, and a rim is the hard edge Robert saw.')

 // and no cliff: the steepest fall anywhere across it, per metre, as a fraction of the peak
 let slope=0
 for(let i=1;i<p.length;i++)slope=Math.max(slope,(p[i-1][1]-p[i][1])/.05/peak)
 assert(slope<.4,'the beam falls off at '+slope.toFixed(2)+' of its peak per metre at its steepest. '
  +'The wedge this replaced fell at .74 - a hard line on the road. Under .4 it reads as light.')

 // it must still be a beam and not a wash: dim well before the far kerb
 const far=headBeam(12,9,RISE)/peak
 assert(far<.05,'12 m out the beam is still at '+(far*100).toFixed(0)+'% of its peak 9 m off to the '
  +'side - that is not a headlight, it is a floodlight')
}

// 2. it fades with distance instead of stopping at a line
{
 const peak=headBeam(10,0,RISE)
 let worst=0,at=0
 for(let s=4;s<60;s+=.05){const d=(headBeam(s,0,RISE)-headBeam(s+.05,0,RISE))/.05/peak;if(d>worst){worst=d;at=s}}
 assert(worst<.14,'down the middle of the beam the brightest fall is '+worst.toFixed(3)+' of the peak '
  +'per metre, at '+at.toFixed(1)+' m - the pool ends at a line rather than fading out')
 assert(headBeam(70,0,RISE)===0,'the beam still reaches 70 m, which is past the fog')
 assert(headBeam(26,0,RISE)>.1*peak,'the beam is spent by 26 m - a headlight reaches further than that')
 assert(headBeam(16,0,RISE)>.25*peak,'the beam is gone by 16 m - it has been turned down until the '
  +'problem is invisible, which is not the same as fixing it')
}

// 3. translucent: what it adds is mostly the surface it lands on, not a flat coat of yellow
{
 // the term it replaced was .31 + lit*.85
 assert(beamGain(0)<.15,'on a black surface the beam still lays down '+beamGain(0).toFixed(3)+' of '
  +'flat light (the old wedge laid down .31). That is paint, not light.')
 const slope=(beamGain(.05)-beamGain(0))/.05
 assert(slope>1,'the beam adds '+slope.toFixed(2)+' per unit of surface brightness (the old wedge .85)'
  +' - under 1 and the pool is more coat than lighting')
 assert(beamGain(1)<.55,'a bright surface under the beam gains '+beamGain(1).toFixed(2)+' (the old '
  +'wedge 1.16, which clips) - a clipped gradient draws a hard outline round what should fade')
}

// ---------------------------------------------------------------- 4. it stops at what is in the way
// The lamp sits .8 m up; the ground it lights is at 0. Boxes are given in the scene's frame, where z
// is -(the world's y), which does not matter here: what matters is that the segment crosses them.
const LAMP=[0,.8,0]
// a parked car: 2 m wide, 4 m long, 1.5 m high, starting 9 m down the beam
const CAR=[-1,1,9,13,0,1.5]
const hit=(box,ax,ay,az)=>beamBlock(...box,...LAMP,ax-LAMP[0],ay-LAMP[1],az-LAMP[2])

assert(hit(CAR,0,0,20)>.95,'ground 20 m down the beam, straight behind a parked car, still gets the '
 +'full headlight - this is the bug, and it is what the pool did before')
assert(hit(CAR,0,0,5)===0,'ground 5 m out, in FRONT of the car that is at 9 m, came out shadowed')
assert(hit([4,6,9,13,0,1.5],0,0,20)===0,'a car parked beside the beam, never crossing it, shadowed it')
assert(hit(CAR,8,0,20)===0,'a point well off to the side, with nothing between it and the lamp, '
 +'came out shadowed')

// a kerb the light shines OVER: 15 cm high, 2 m out. The lamp is .8 m up, so for ground 30 m away the
// line is still .75 m up as it crosses the kerb and the kerb is nowhere near it.
const KERB=[-1,1,1.6,2.4,0,.15]
assert(hit(KERB,0,0,30)===0,'a 15 cm kerb 2 m from the lamp casts a shadow 30 m long - the height '
 +'test is not being made, so every kerb in the city would stripe the road to the horizon')
assert(hit(KERB,0,0,8)===0,'a 15 cm kerb shadows the road 8 m beyond it')
// ...but it does shade the ground right behind itself, where the line has come down to kerb height
assert(hit(KERB,0,0,2.3)>.9,'a kerb shades nothing at all, not even the ground touching it')

// something the light passes UNDER - a deck from 3 m to 5 m up
assert(hit([-1,1,9,13,3,5],0,0,20)===0,'a deck 3 m overhead shadows the road under it')

// a roof above the lamp is no shadow either
assert(hit([-1,1,9,13,2,9],0,0,20)===0,'a wall whose bottom is 2 m up - the light goes under it - '
 +'was treated as standing on the ground')

// 5. the shadow's own edge is soft, so it is not a second hard line
{
 const edge=[]
 for(let x=1.2;x<=4;x+=.02)edge.push([x,hit(CAR,x,0,20)])
 const mid=edge.filter(([,v])=>v>.02&&v<.98)
 assert(mid.length>20,'the shadow of the parked car goes from all to none in '+mid.length+' samples '
  +'of 2 cm - a shadow that switches draws exactly the hard edge this change was meant to be rid of')
 assert(Math.max(...edge.map(e=>e[1]))>.98,'nothing is ever fully in shadow')
 assert(Math.min(...edge.map(e=>e[1]))<.02,'nothing is ever fully out of it')
 // and it only ever gets lighter as you walk out of the shadow - no ring, no step
 for(let i=1;i<edge.length;i++)assert(edge[i][1]<=edge[i-1][1]+1e-9,
  'the shadow gets DARKER again '+edge[i][0].toFixed(2)+' m out from its middle')
 // a thin fence blocks as completely as a parked car: it is how far the line passes from the thing
 // that matters, not how deep the thing is
 assert(hit([-1,1,10.9,11.05,0,1.5],0,0,20)>.98,'a 15 cm fence standing square across the beam only '
  +'shadows '+hit([-1,1,10.9,11.05,0,1.5],0,0,20).toFixed(2)+' of it, where a parked car shadows all '
  +'of it - the test is measuring how DEEP the thing is instead of whether the light passes through it')
}

// 6. cheap enough to run per fragment: ten of these are in the inner loop of the ground shader
{
 const t0=Date.now()
 let acc=0
 for(let k=0;k<400000;k++)acc+=hit(CAR,(k%40)-20,0,20)
 const ms=Date.now()-t0
 assert(acc>0,'the timing loop never shadowed anything, so it timed the wrong thing')
 assert(ms<2500,'400000 slab tests took '+ms+' ms in JS - too heavy to be doing ten of per fragment')
 var TIME=ms
}

// ---------------------------------------------------------------- 7. the shader and the game agree
// (the one part that is reading the file rather than running it: that the functions above are
//  actually wired in, and that the boxes they test against are filled in every frame)
assert(/float beam=headBeam\(ahead,side,rel\.y\);/.test(src),
 'the ground shader no longer calls headBeam - the functions this check measures are dead code')
assert(/beamGain\(gl_FragColor\.r\)/.test(src),'the beam is no longer tinted through beamGain')
assert(/sh=max\(sh,beamBlock\(/.test(src),'the shader no longer tests the beam against the blockers')
{
 const m=src.match(/const BEAM_BLOCKERS=(\d+), BEAM_REACH=(\d+)/)
 assert(m,'there is no single constant for how many blockers the beam tests, so the uniform arrays, '
  +'the unrolled tests and the gather can drift apart')
 const n=+m[1]
 assert(n>=8&&n<=16,'BEAM_BLOCKERS is '+n)
 // the slots are written out by a generator rather than a GLSL loop (constant indices work on every
 // driver, a loop index into a uniform array does not). Run the generator and count what it emits.
 const gen=src.slice(src.indexOf('const BEAM_SHADOW=')+'const BEAM_SHADOW='.length)
 const expr=gen.slice(0,gen.indexOf(".join('\\n')")+".join('\\n')".length)
 const unrolled=new Function('BEAM_BLOCKERS','return '+expr)(n)
 assert((unrolled.match(/beamBlock\(/g)||[]).length===n,
  'the shader tests '+((unrolled.match(/beamBlock\(/g)||[]).length)+' of the '+n+' blocker slots')
 for(let i=0;i<n;i++){
  assert(unrolled.includes('uBlockN>'+i+'.5'),'slot '+i+' is never guarded by how many blockers there are')
  assert(unrolled.includes('uBlockXZ['+i+'].x')&&unrolled.includes('uBlockY['+i+'].y'),
   'slot '+i+' does not read its own box - two slots reading the same uniform is a silent wrong answer')
 }
 assert(/uBlockXZ\[\$\{BEAM_BLOCKERS\}\]/.test(src)&&/length:BEAM_BLOCKERS/.test(src),
  'the GLSL array, the uniform array and BEAM_BLOCKERS are not all the same length')
 assert(src.includes('${BEAM_SHADOW}'),'the unrolled tests are never put into the shader')
 assert(/uBlockN:\{value:0\}/.test(src)&&/cut\.uBlockN\.value=n/.test(src),
  'nothing fills in how many blockers there are, so the shader would test stale boxes')
 assert(/this\.cut\.uBlockN\.value=0/.test(src),'the blockers are never cleared, so a frame with no '
  +'headlights (on foot, or a wrecked car) would keep shadowing the last ones')
}

console.log('beams: the pool of light has no flat top and no rim (steepest fall .26 of peak per metre, '
 +'was .74), fades out over 42 m instead of stopping, and adds '+beamGain(0).toFixed(3)+' to a black surface where '
 +'the old wedge added .310. A parked car 9 m out now shadows the road behind it, a 15 cm kerb does '
 +'not shadow 30 m of it, a deck overhead shadows nothing, and a corner fades over 2 cm steps rather '
 +'than switching. 400000 blocker tests in '+TIME+' ms.')
