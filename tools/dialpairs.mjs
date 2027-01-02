#!/usr/bin/env node
// TOOL, not a check - what a TUNE dial is worth, measured INSIDE ONE PAGE by flicking it.
//
// WHY IT EXISTS BESIDE tools/simpairs.mjs. simpairs compares two worktrees in one browser, and that
// is the right instrument when the two halves are two different builds. But every smoothness dial in
// city/tune.js has the OLD BEHAVIOUR AT THE TOP OF ITS RANGE, by a rule this project keeps on
// purpose - so for anything behind a dial the two halves can be the same page, the same world, the
// same fleet and the same second, and PERFORMANCE.md's trap 13 ("two page loads are two different
// worlds - the fleet is spawned with Math.random()") does not apply at all.
//
// Measured the night farCoast landed, ten reps each, same Mac, same minute:
//
//   simpairs, two worktrees   null 1.023x, 6 of 8, spread 0.883-1.109
//   this, one page            null 0.980x, 2 of 10, spread 0.907-1.019
//
// THREE TIMES TIGHTER, and that is the whole argument for it.
//
// IT IS NOT A REPLACEMENT. It can only measure what a dial can turn off, it measures g.step and
// nothing else, and it cannot see a change that is not behind a dial. Use simpairs for a build.
//
// ALWAYS RUN THE NULL FIRST: --hi 1 sets both halves to 1 and measures nothing but the machine's own
// drift over four seconds. If the null moves as far as the real run, the real run said nothing.
//
// AND READ THE POPULATION, NOT JUST THE MEDIAN. The row prints bodies/step for both halves because
// it changes UNDER the run: parked cars accumulate while the car stands still (47 bodies a step at
// the start of a two-minute run, 73 at the end) and for farCoast none of them is ever far, so the
// share of the fleet the dial can reach falls as the run goes on. A run long enough for the
// population to change is measuring two populations.
//
//   node tools/dialpairs.mjs --hi 1                 the NULL - run this first
//   node tools/dialpairs.mjs --hi 8 --reps 10       farCoast's top against its default
//   node tools/dialpairs.mjs --knob catchUp --hi 15
//
// A THROTTLED NUMBER IS NOT A NUMBER ABOUT THIS MAC. The rate and the load are printed on every run.
import {open,sleep,until,serve,noAnswer} from './cdp.mjs'
import os from 'os'
const args=process.argv.slice(2)
const arg=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1]}
const throttle=+(arg('throttle',6)),win=+(arg('window',4)),reps=+(arg('reps',10))
const at=arg('at','648,408'),seed=arg('seed','413'),view=+(arg('view',0))
const HI=+(arg('hi',8))          // --hi 1 makes this the NULL: the default against itself
const KNOB=arg('knob','farCoast')
const LO=+(arg('lo',1))
const drive=args.includes('--drive')
const [x0,y0]=String(at).split(',').map(Number)
const srv=await serve()
const b=await open('about:blank',{w:1280,h:800})
try{
 await b.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true})
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5}).catch(()=>{})
 await b.send('Page.navigate',{url:srv.url+'/index.html?dev=1&seed='+seed+'&cb='+Date.now()})
 const ready=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
 if(!ready.ok)throw new Error(ready.explain())
 await b.eval(`if(window.SC&&typeof window.SC.crewGo==='function'){window.SC.crewGo();return true}
  const el=document.getElementById('crewGo');if(el)el.click();return !!el`)
 const ran=await until(()=>b.probe('!!(window.__dev&&window.__dev.g&&window.__dev.g.t>0.2)'),{ms:120000,what:'the game clock'})
 if(!ran.ok)throw new Error(ran.explain())
 await b.eval('window.__dev.prefs.view='+view)
 let stood=false
 for(let t=1;t<=3&&!stood;t++){
  await b.eval(`const d=window.__dev;d.g.level=0;d.g.heat=0;d.g.chopper=null;if(d.g.cops)d.g.cops.length=0;d.g.capture=0;return 1`)
  await b.eval(`window.__dev.go(${x0},${y0});window.__dev.g.world.stream(${x0},${y0},3);return 1`)
  await sleep(1500)
  const p=await b.eval(`const q=window.__dev.g.p;return [q.x,q.y]`)
  if(Math.hypot(p[0]-x0,p[1]-y0)<=12)stood=true
 }
 if(!stood)throw new Error('the teleport never took')
 await sleep(2000)
 if(throttle>1)await b.send('Emulation.setCPUThrottlingRate',{rate:throttle})
 await sleep(3000)
 const r=await b.eval(`
  const d=window.__dev,g=d.g
  d.city.quality=.6;d.city.resize()
  const KNOB='${KNOB}'
  if(!(KNOB in d.TUNE))throw new Error('this build has no '+KNOB+' dial, so there is nothing to flick')
  // time g.step, and count the bodies it was handed, per window
  let ms=0,bodies=0,steps=0
  const step0=g.step
  g.step=function(){
   let n=0
   for(let i=0;i<g.cars.length;i++){const a=g.cars[i];if(a.who!=='air'&&a.who!=='ufo')n++}
   const t=performance.now();try{return step0.apply(this,arguments)}finally{ms+=performance.now()-t;bodies+=n;steps++}
  }
  const sleepF=k=>new Promise(r=>setTimeout(r,k))
  const pin=()=>{const q=g.p;q.x=${x0};q.y=${y0};q.a=0;q.v=0;q.vx=0;q.vy=0}
  const hold=setInterval(()=>{pin();if(d.city.quality!==.6){d.city.quality=.6;d.city.resize()}},16)
  const sample=async setting=>{
   d.setTune(KNOB,setting)
   if(d.TUNE[KNOB]!==setting)throw new Error(KNOB+' was clamped to '+d.TUNE[KNOB]+' instead of '
    +setting+', so one half of every pair was not the setting asked for')
   await sleepF(800)                      // let the flag settle over the whole fleet
   ms=0;bodies=0;steps=0
   await sleepF(${win*1000})
   return {setting,usPerBody:bodies?+(ms*1000/bodies).toFixed(2):null,steps,bodies,cars:g.cars.length,
    msPerSec:+(ms/${win}).toFixed(1)}
  }
  // ONE PAIR THROWN AWAY BEFORE ANY IS COUNTED, and the order ALTERNATED after that. Both were
  // learnt from this tool's own null, which is the only reason to believe anything it says:
  //
  //  * THE FIRST WINDOWS ARE DEARER. g.step has just been wrapped and V8 has not optimised the
  //    wrapper, and the parked fleet is still filling in (parkTick brings in every vehicle item
  //    within 211 m over the first minute). Three reps of three seconds with no warm-up read
  //    1.146x, 3 OF 3, on a null where both halves were the same setting.
  //  * A FIXED ORDER TURNS A TREND INTO AN EFFECT. Whatever is still drifting - the fleet, the JIT,
  //    the machine - always falls on whichever half goes first, in the same direction, every rep.
  //    Alternating makes the drift fall on both halves equally instead of on one, which is the same
  //    argument simpairs makes for interleaving two worktrees rather than running them in turn.
  await sample(${HI});await sample(${LO})
  const rows=[]
  for(let k=0;k<${reps};k++){
   let off,on
   if(k%2===0){off=await sample(${HI});on=await sample(${LO})}
   else       {on=await sample(${LO});off=await sample(${HI})}
   rows.push([off,on])
  }
  clearInterval(hold)
  d.setTune(KNOB,${LO})
  g.step=step0
  return {rows,quality:d.city.quality,pixels:d.third.canvas.width*d.third.canvas.height}
 `,{timeoutMs:((reps+1)*2*(win+2)+240)*1000})
 const load=os.loadavg().map(v=>v.toFixed(1)).join(' ')
 console.log('dialpairs'+(HI===LO?' [NULL: '+LO+' against '+LO+', the machine on its own]':'')
  +': seed '+seed+' at '+at+' view '+view
  +'  '+reps+' x ('+KNOB+' '+HI+' and '+LO+', order alternating, one pair thrown away first), '
  +win+' s each, ONE page  CPU SLOWED '+throttle+'x  load '+load)
 console.log(' rep   '+KNOB+' '+String(HI).padEnd(2)+'        '+KNOB+' '+String(LO).padEnd(2)
  +'        ratio   bodies/step off,on')
 let wins=0;const ratios=[]
 for(const [off,on] of r.rows){
  const ratio=off.usPerBody/on.usPerBody;ratios.push(ratio);if(ratio>1)wins++
  console.log('  '+String(ratios.length).padStart(3)+'   '
   +String(off.usPerBody).padStart(7)+' us/body   '+String(on.usPerBody).padStart(7)+' us/body   '
   +ratio.toFixed(3)+'x   '+(off.bodies/off.steps).toFixed(1)+', '+(on.bodies/on.steps).toFixed(1))
 }
 const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)]}
 const offs=r.rows.map(p=>p[0].usPerBody),ons=r.rows.map(p=>p[1].usPerBody)
 console.log('  median  '+med(offs).toFixed(2)+' us/body (dial at '+HI+')   '+med(ons).toFixed(2)
  +' us/body (dial at '+LO+')   '+(med(offs)/med(ons)).toFixed(3)+'x')
 console.log('  reps where '+LO+' was the cheaper setting: '+wins+' of '+r.rows.length
  +'   smallest '+Math.min(...ratios).toFixed(3)+'x  largest '+Math.max(...ratios).toFixed(3)+'x')
}catch(e){if(noAnswer(e)){console.error('FAIL: '+e.message);process.exit(1)}throw e}
finally{await b.close();try{srv.srv.close()}catch{}}
