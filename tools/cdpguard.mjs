#!/usr/bin/env node
// NOTHING WAITS FOR EVER - the guard in tools/cdp.mjs, held shut.
//
// THIS CHECK EXISTS BECAUSE OF 2026-12-24. Thirty-six `node tools/*.mjs` processes were found hung on
// this Mac, between five and twenty-three hours old - half of every node process running. Load average
// 42, three agents stalled in a row at their watchdogs, headless Chrome refusing to start at all, and
// a nine-hour-forty-one-minute orphaned suite run. The cause was one line of library code and one
// habit built on top of it:
//
//   `b.eval` is a Runtime.evaluate with awaitPromise. A wedged renderer never resolves it AND never
//   rejects it. So `for(let i=0;i<480;i++){await b.eval(...).catch(()=>false)}` is not a 120-second
//   poll - it is stuck on iteration one, for ever.
//
// Both halves are asserted here, because fixing either alone leaves the hole open:
//   PART ONE  - the shape. No count-bounded loop in tools/ may poll the page through an evaluate.
//               This is the part that fails on the old build, and it fails for every tool at once.
//   PART TWO  - the behaviour, on a renderer that is genuinely wedged: the call must REJECT in a
//               stated time, and the rejection must be distinguishable from the page answering no.
//               A timeout ASSERTED NOTHING; a false is a verdict. Conflating them is how a check
//               starts lying, and this repo has a long incident log of exactly that.
//
// It runs in about forty seconds because it shrinks cdp.mjs's own ceilings through the environment
// rather than waiting out the real 120 s - which is also an assertion that those ceilings are
// configurable rather than baked in.
process.env.CDP_TIMEOUT_MS=process.env.CDP_TIMEOUT_MS||'8000'
process.env.CDP_PROBE_MS=process.env.CDP_PROBE_MS||'2000'
import fs from 'node:fs'
import path from 'node:path'
const TOOLS=path.dirname(new URL(import.meta.url).pathname)
const {open,sleep,until,noAnswer,CALL_MS,PROBE_MS}=await import('./cdp.mjs')

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
let phase='starting up'
// A WATCHDOG, because this check drives a browser like every other. Five minutes is seven times the
// honest worst case measured for it. Past that it says it could not run and asserted NOTHING - which
// is not the same sentence as a failure, and must never be printed as one.
const watchdog=setTimeout(()=>{
 console.error('COULD NOT RUN - NOTHING WAS ASSERTED. Gave up after 5 minutes while '+phase+'. The '
  +'browser never got far enough to test the guard, so read this as "could not run", not as a guard '
  +'that is broken. Check `uptime` and `ps -eo pid,ppid,args | grep sc-cdp`.')
 process.exit(1)
},5*60*1000)
watchdog.unref?.()

// ───────────────────────── PART ONE: the shape, across every tool ─────────────────────────
//
// A count of tries is only a timeout if every try costs what you assumed. Now that an evaluate can
// reject after PROBE_MS, 480 tries is eighty minutes - so a count-bounded poll no longer hangs, it
// merely lies about its own deadline and reaches the watchdog's vague message instead of the exact
// one the loop was written to print. Either way it must not come back.
phase='scanning tools/ for count-bounded evaluate polls'
const strip=s=>s.replace(/^\s*\/\/.*$/gm,'')            // comments: cdp.mjs documents the old shape on purpose
const offenders=[]
for(const f of fs.readdirSync(TOOLS).filter(f=>f.endsWith('.mjs')).sort()){
 const src=strip(fs.readFileSync(path.join(TOOLS,f),'utf8'))
 // a for-loop bounded by a LITERAL COUNT whose body drives the page through an evaluate and leaves
 // on a break or a swallowed rejection: that is the polling shape, and the only shape flagged. A
 // count of real work steps is fine, and so is an in-page rAF loop inside a template literal.
 const re=/for\s*\(\s*(?:let|var)\s+\w+\s*=\s*0\s*;\s*\w+\s*<\s*\d+\s*;[^)]*\)\s*\{(?<body>[\s\S]{0,400}?)\}/g
 for(const m of src.matchAll(re)){
  const body=m.groups.body
  if(!/\b(?:b\.eval|b\.probe|await\s+ev)\s*\(/.test(body))continue
  if(!/break|catch\s*\(\s*\(\)\s*=>\s*false\s*\)/.test(body))continue
  offenders.push(f+': '+m[0].split('\n')[0].trim().slice(0,110))
 }
}
if(offenders.length)fail('a count-bounded loop is polling the page through an evaluate again, in '
 +offenders.length+' place(s). That is not a poll with a deadline - a count of tries assumes each try '
 +'costs what you think it does, and an evaluate can now take up to PROBE_MS. Bound it by the CLOCK '
 +'instead, with cdp.mjs\'s until():\n  '+offenders.join('\n  ')
 +'\n(MACHINE.md: "a polling loop must be bounded by the CLOCK, not by a count of tries".)')
const scanned=fs.readdirSync(TOOLS).filter(f=>f.endsWith('.mjs')).length

// ───────────────────────── PART TWO: the behaviour, on a real wedge ─────────────────────────
phase='launching a headless browser'
const b=await open('about:blank',{w:400,h:300})
const checks=[]
try{
 phase='checking the browser answers at all'
 if(await b.eval('1+1')!==2)fail('a fresh browser did not answer 1+1, so nothing below would mean '
  +'anything. Nothing was asserted about the guard.')
 checks.push('a healthy renderer answers')

 // A PAGE THAT THROWS IS AN ANSWER. This is the distinction the whole exercise turns on, and it is
 // asserted in the direction people get wrong: a page exception must NOT look like a non-answer, or
 // a real fault in the game would be excused as "the machine was busy".
 phase='checking a page exception is NOT read as a non-answer'
 let threw=null
 try{await b.eval('throw new Error("the page says no");')}catch(e){threw=e}
 if(!threw)fail('an evaluate that throws in the page resolved instead of rejecting')
 if(noAnswer(threw))fail('a page that THREW was classified as "chrome did not answer". A page '
  +'exception is an ANSWER - the renderer ran the code and reported a fault. Reading it as a '
  +'non-answer would excuse a real bug in the game as a busy machine.')
 checks.push('a page exception stays a verdict, not a non-answer')

 // THE PAGE SAYING NO, on a healthy renderer: until() must call this a verdict and say the page was
 // observed, because it was.
 phase='checking a healthy page that answers false reads as a verdict'
 const saidNo=await until(()=>b.probe('!!window.SC'),{ms:2000,what:'window.SC on a blank page'})
 if(saidNo.ok)fail('window.SC exists on about:blank, so this check cannot tell a verdict from a '
  +'non-answer and asserted nothing')
 if(saidNo.why!=='said no')fail('a healthy renderer answering false was classified as "'+saidNo.why
  +'" instead of "said no"')
 if(!(saidNo.answers>0))fail('a healthy renderer answered false repeatedly and until() counted '
  +saidNo.answers+' answers')
 if(/NOTHING WAS ASSERTED/.test(saidNo.explain()))fail('until() said NOTHING WAS ASSERTED about a page '
  +'that answered '+saidNo.answers+' times. It WAS observed, and claiming otherwise would hide a real '
  +'verdict behind a machine excuse.')
 checks.push('a page answering false reads as a verdict ('+saidNo.answers+' answers in 2 s)')

 // ───── the wedge. for(;;){} blocks the renderer's main thread, so Chrome genuinely cannot answer:
 // not slow, GONE. cdp.mjs only wraps an expression in `return (...)` when it has no `;`, so this
 // goes in as a statement body and really does block. Deliberately not awaited - it cannot resolve.
 phase='wedging the renderer'
 b.eval('for(;;){}').catch(()=>{})
 await sleep(1200)

 phase='checking a wedged renderer REJECTS instead of hanging'
 const t0=Date.now()
 let wedged=null
 try{await b.eval('1+1');}catch(e){wedged=e}
 const waited=Date.now()-t0
 if(!wedged)fail('an evaluate on a renderer blocked in for(;;){} came back with an answer, so the '
  +'wedge did not take and nothing was asserted about the guard')
 if(!noAnswer(wedged))fail('a wedged renderer rejected with something noAnswer() does not recognise ('
  +wedged.name+'). A caller cannot then tell "chrome did not answer" from "the page said no", which '
  +'is the entire point: a timeout ASSERTED NOTHING and must never read as a failure.')
 if(!/NOTHING WAS ASSERTED/.test(wedged.message))fail('the rejection does not say that nothing was '
  +'asserted; it said: '+wedged.message)
 if(!/Runtime\.evaluate/.test(wedged.message))fail('the rejection does not name the call that failed '
  +'to answer, so a report built from it cannot say what died: '+wedged.message)
 if(waited>CALL_MS*2)fail('a wedged renderer took '+waited+' ms to reject against a ceiling of '
  +CALL_MS+' ms, so the guard is not bounding the call')
 if(waited<CALL_MS/4)fail('the rejection came back in '+waited+' ms, far under the '+CALL_MS
  +' ms ceiling - that is not the guard firing, so this run proved nothing about it')
 checks.push('a wedged renderer rejects in '+waited+' ms against a '+CALL_MS+' ms ceiling, naming Runtime.evaluate')

 // ───── and the loop around it: bounded by the clock, and it must call this what it is.
 phase='checking a clock-bounded poll gives up and says nothing was asserted'
 const t1=Date.now()
 const none=await until(()=>b.probe('!!window.SC'),{ms:6000,what:'window.SC after a wedge'})
 const spent=Date.now()-t1
 if(none.ok)fail('a wedged renderer answered a poll')
 if(none.why!=='no answer')fail('a WEDGED renderer was classified as "'+none.why+'". That is the '
  +'failure this check exists to stop: a saturated machine reported as a fault in the game.')
 if(none.answers!==0)fail('until() counted '+none.answers+' answers from a renderer that answered nothing')
 if(!(none.noAnswers>0))fail('until() counted no non-answers from a wedged renderer')
 if(!/NOTHING WAS ASSERTED/.test(none.explain()))fail('the explanation for a wedged renderer does not '
  +'say that nothing was asserted: '+none.explain())
 if(spent>6000*3)fail('a 6-second clock-bounded poll ran for '+spent+' ms, so it is not bounded by the clock')
 checks.push('a 6 s clock-bounded poll gave up in '+spent+' ms with "no answer" after '+none.noAnswers+' unanswered probes')

 // ───── the other way to wait for ever: the socket dies and every pending id is a promise nobody
 // will ever settle. Closing is the cheapest way to make that happen on purpose.
 phase='checking a dead socket rejects rather than hanging'
 await b.close()
 let afterClose=null
 try{await b.eval('1+1')}catch(e){afterClose=e}
 if(!afterClose)fail('an evaluate on a closed connection resolved')
 if(!noAnswer(afterClose))fail('a call on a dead socket rejected with something noAnswer() does not '
  +'recognise ('+afterClose.name+'), so a check cannot tell it from a page fault')
 checks.push('a call on a dead socket rejects as a non-answer, not a hang')

 clearTimeout(watchdog)
 console.log('cdpguard: nothing in tools/ waits for ever - '+scanned+' tools scanned for count-bounded '
  +'evaluate polls (none), and '+checks.length+' properties of the guard asserted against a renderer '
  +'genuinely blocked in for(;;){}')
 for(const c of checks)console.log('  '+c)
}catch(e){
 clearTimeout(watchdog)
 if(noAnswer(e)){
  console.error('COULD NOT RUN - NOTHING WAS ASSERTED while '+phase+'. '+e.message
   +' Ironically this is the guard working on the check that tests it: read it as a busy machine, '
   +'not as a broken guard.')
  process.exit(1)
 }
 console.error('FAIL: '+(e&&e.message||e))
 process.exit(1)
}finally{try{await b.close()}catch{}}
