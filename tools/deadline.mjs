// TOOL, not a check - the suite does not run this one (it exports a helper and asserts nothing).
//
// A SELF-IMPOSED BUDGET FOR A CHECK THAT NEVER TOUCHES A BROWSER.
//
// tools/cdp.mjs bounds every DevTools call and tools/suite.sh kills a check at SUITE_LIMIT. Neither
// reaches the checks this file is for. The pile of 2026-12-24 - thirty-six processes aged five to
// twenty-three hours - was mostly checks that never open a browser: acoustics six times over,
// discovery at 23 h, midnight at 22 h, metro seven times. None of those imports cdp.mjs, so nothing
// in it could ever have bounded them, and an agent running one by hand gets no SUITE_LIMIT either.
//
// ===================== A setTimeout CANNOT GUARD A SWEEP. MEASURED. =====================
//
// MACHINE.md says to copy the watchdog in tools/thumbreach.mjs. Copy it into acoustics.mjs and it
// will never fire, because
//
//   for(const seed of [7,1,413])for(let i=-34;i<=34;i++)for(let j=-18;j<=400;j++) generate(seed,i,j)
//
// is ONE synchronous stretch of JavaScript. The event loop does not turn until it ends, so the timer
// waits in the queue behind the very thing it was meant to interrupt. A browser check gets away with
// a timer only because it awaits the browser between steps; a sweep awaits nothing.
//
// Measured on this Mac, node v25.6.1: a 10-second setTimeout set before a 60-second synchronous loop
// printed at **60.01 s** - one hundredth of a second after the work it was guarding had finished. A
// watchdog that can only fire once it is no longer needed. That is why no sweep check here has ever
// had one that worked, and why copying thumbreach.mjs into one would have looked right and done
// nothing at all.
//
// ===================== SO THE CHECK RUNS IN A WORKER AND WATCHES ITSELF =====================
//
// `budget()` puts the check's own body on a worker thread and keeps the main thread empty. An empty
// main thread still turns its event loop, so there a setTimeout DOES fire - and `worker.terminate()`
// stops a thread spinning in `for(;;){}`, through the same V8 interrupt that lets DevTools pause an
// infinite loop. Measured here: a worker spinning in `for(;;)` was terminated at **5.00 s** of a
// 5-second budget.
//
// That is the part the obvious design cannot do. A budget checked INSIDE the loop - `if(Date.now()>
// end)` once per iteration - only fires between iterations, so it bounds a sweep that is merely too
// slow and is blind to the one failure that actually cost this project a day: `metro.mjs` spinning on
// `Math.ceil(dist/0)` INSIDE a single iteration, where the loop is never reached again. The worker
// bounds that too, because the clock it answers to is on another thread.
//
// It is still ONE process, not two: worker threads live inside the process that made them. `ps`,
// `tools/reap.mjs` and the cap in `tools/budget.sh` all see exactly what they saw before.
//
//   import {budget} from './deadline.mjs'
//   const clock=await budget('acoustics',1000,'the 86,733-chunk air sweep')
//   for(const seed of SEEDS){ clock.at('seed '+seed); ... }
//
// `clock.at(where)` is not the guard - the clock on the other thread is. It is how the check tells
// that thread HOW FAR IT GOT, so that when the budget fires the message can say so. It writes into a
// SharedArrayBuffer rather than posting a message, for a reason worth keeping: a message is delivered
// by the event loop, and the thread that has to read it is fine but the thread that WROTE it is about
// to stop turning its own loop. The first version throttled messages to one a second and therefore
// reported "world 29 of 64" for a spin that was in world 30 - the last position it had got round to
// announcing, not the position it died at. Shared memory is read straight out from under a spinning
// thread, so the position is exact, and `at()` is then cheap enough to call per chunk.
//
// Everything above the `await budget(...)` line runs on BOTH threads, so put the call as near the top
// as the imports allow.
//
// ===================== WHAT IT SAYS WHEN IT FIRES IS THE POINT =====================
//
// A budget that fires HAS NOT FOUND A BUG. It did not finish looking, so it found nothing either way,
// and it must not read like a verdict on the game (MACHINE.md rule 2). It prints NOTHING WAS
// ASSERTED, names how far it got, and prints the load average - because a budget that ran out at load
// 40 is contention and a budget that ran out at load 5 is a hang, and those are different sentences.
//
// EXIT 3 IS THIS REPO'S "nothing was asserted" CODE. abshot.mjs and stuntshots.mjs already use it for
// their watchdogs. tools/run-one.sh now files a 3 under `timedout` beside the 137 of its own SIGKILL,
// so the suite reports it as TIMED OUT rather than FAILED - because filing a budget as a failure is
// the same conflation, arriving from the other side.
//
// ===================== THE NUMBERS ARE MEASURED, NOT GUESSED =====================
//
// This repo has set a ceiling from a stale comment twice and killed honest checks with it both times.
// Measured 2026-12-25, one check at a time, load average 4.9 to 8.2, each sampled through node's own
// inspector to confirm it was PROGRESSING rather than pinned on one spot:
//
//     midnight    12.2 s     discovery   17.4 s     acoustics  242.2 s
//     kestrel    450.9 s     wildlife   637.4 s
//
// Each budget is about four times its check's honest runtime, floored at 300 s and kept under the 45
// minutes at which tools/reap.mjs would collect it, so the check gets to say what it got through
// before anything kills it silently. Four is not generous against the contention this machine has
// seen - SWARM.md records a 3-5 minute check taking over an hour at load 158, twelve to twenty times
// - and that trade is stated rather than hidden: ANY budget that fires costs a re-run, and a re-run
// started because the last one had not finished is exactly how the pile forms (MACHINE.md rule 3).
// The difference is that a budget EXITS. One extra live process is not an accumulating pile, and
// seventeen minutes ending in an honest "nothing was asserted" beats twenty-three hours ending in
// nothing at all.
//
// On a quiet machine, where a long run is wanted on purpose, raise it rather than removing it:
//   SWEEP_BUDGET=3600 node tools/wildlife.mjs
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {execFileSync} from 'node:child_process'

const WHERE=508          // bytes of "how far it got", in the buffer the two threads share

const loadNow=()=>{
 try{return 'load average'+execFileSync('uptime',{encoding:'utf8'}).split('load average')[1].trim()}
 catch(e){return 'could not read the load average'}
}

export async function budget(name,seconds,what='its sweep'){
 const secs=Number(process.env.SWEEP_BUDGET||seconds)
 if(!Number.isFinite(secs)||secs<=0){
  console.error(name+': SWEEP_BUDGET="'+process.env.SWEEP_BUDGET+'" is not a number of seconds.')
  process.exit(2)
 }
 // ---- on the worker: hand back a recorder and let the check get on with it
 if(!isMainThread&&workerData&&workerData.__deadline===name){
  const bytes=new Uint8Array(workerData.__where),len=new Int32Array(workerData.__where,0,1)
  const enc=new TextEncoder()
  let lastWhere=''
  return {
   at(where){
    const w=typeof where==='function'?where():where
    if(w===undefined||w===lastWhere)return
    lastWhere=w
    // length LAST, so the reader never sees a length that outruns the text
    const {written}=enc.encodeInto(w.slice(0,WHERE-1),bytes.subarray(4))
    Atomics.store(len,0,written)
   },
   budget:secs
  }
 }
 // ---- on the main thread: run the check on a worker and hold a clock over it
 const t0=Date.now()
 let expired=false
 const shared=new SharedArrayBuffer(4+WHERE)
 const len=new Int32Array(shared,0,1),bytes=new Uint8Array(shared)
 const dec=new TextDecoder()
 const where=()=>{
  const n=Atomics.load(len,0)
  return n>0?dec.decode(bytes.subarray(4,4+n)):'(the check never reported where it was)'
 }
 const w=new Worker(new URL(process.argv[1],'file://'),{argv:process.argv.slice(2),
  workerData:{__deadline:name,__where:shared}})
 const timer=setTimeout(()=>{
  expired=true
  const ran=((Date.now()-t0)/1000).toFixed(1)
  console.error('')
  console.error(name+': OUT OF BUDGET after '+ran+' s of a '+secs+' s budget, part way through '+what+'.')
  console.error('NOTHING WAS ASSERTED past this point. This is NOT a failure: the check did not finish')
  console.error('looking, so it found nothing either way, and no line of it is a verdict on the game.')
  console.error('  it got as far as: '+where())
  console.error('  the machine, now: '+loadNow())
  console.error('  High load means contention, not a hang (MACHINE.md rule 7): re-run it quiet, or')
  console.error('  raise the budget on purpose - SWEEP_BUDGET=<seconds> node '+process.argv[1])
  console.error('  LOW load and it still ran out means something is not terminating. Sample it rather')
  console.error('  than running it again and waiting: node --inspect=9229 '+process.argv[1]+', then')
  console.error('  Debugger.pause names the exact line. Waiting is what made the pile of 2026-12-24.')
  w.terminate().then(()=>process.exit(3),()=>process.exit(3))
 },secs*1000)
 w.on('error',e=>{
  clearTimeout(timer)
  // An assertion is an ANSWER, so it must read exactly as it did before this wrapper existed.
  console.error(e&&e.stack||String(e))
  process.exit(1)
 })
 w.on('exit',code=>{clearTimeout(timer);if(!expired)process.exit(code)})
 await new Promise(()=>{})     // the main thread never goes past here
}
