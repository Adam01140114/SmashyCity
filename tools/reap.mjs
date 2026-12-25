#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one as a check (it takes arguments and kills
// processes). suite.sh calls it deliberately, with --kill, before it starts.
//
// ORPHANED CHECKS, AND WHY THEY ARE THE REAL TAX ON A SWARM.
//
// On 2026-12-24 this Mac reached a load average of 42, three agents stalled in a row at their
// 600-second watchdogs, and Chrome stopped launching at all (busted.mjs: "chrome did not start").
// The cause was not the work in flight. It was THIRTY-SIX check processes that had been hung for
// between five and twenty-three hours, orphaned by agents that had finished long before -
// acoustics.mjs six times over, discovery.mjs at 23 h, midnight.mjs at 22 h, a perf.mjs at 20 h.
// Half of every node process on the machine was dead work. Killing those 36 by PID took the load
// from 24 to 13.6.
//
// THE ROOT CAUSE IS NOT ONE SENTENCE, and this header used to say it was. "cdp.mjs times nothing
// out" cannot explain any of the four named above: only perf.mjs drives a browser. acoustics,
// discovery and midnight never import cdp.mjs. Measured on 2026-12-25, the duplicates are honest
// work the harness backgrounds before it finishes (acoustics takes 4 minutes, so the agent that
// started it never sees it end and starts it again), and the two long singletons - discovery at 23 h
// with 1,133 minutes of CPU burnt, midnight at 22 h - were a TWO-second and a THREE-second check on
// the tree of that night. Nothing within four orders of magnitude of contention explains those, and
// the working tree that produced them is unrecoverable. MACHINE.md § "What the 36 actually were"
// has the numbers and says plainly which part is still unexplained.
//
// What IS one sentence: `timeout` does not exist on this Mac (nor gtimeout), so nothing can be
// wrapped from outside, and a check that waits burns a core until a human happens to look.
//
// SELECTION IS BY AGE AND ONLY BY AGE. Killing by name pattern has already been done here once and
// it killed live agents' checks mid-run, producing a page of "FAILED with no assertion text"
// reports that read exactly like real failures and cost a round to untangle. So this tool never
// matches on what a check is called or who started it - only on how long it has been running.
//
// THE THRESHOLD IS SET BY MEASUREMENT, and the first one was set by a stale comment. suite.sh's
// header claimed the slowest check was 43 seconds; wildlife.mjs actually takes 12 min 57 s alone on
// a quiet machine (604 s of CPU) and kestrel 7 min 08 s. A 25-minute threshold is therefore only
// twice wildlife's honest runtime, and under contention - at a cap of 3 with other work about -
// wildlife can exceed it. 45 minutes keeps a margin over the slowest real check while still being
// far under the 5-to-23-hour orphans this exists to clear. Pair it with the duplicate signature
// below: a check running once may be honest, a check running six times is contention.
//
//   node tools/reap.mjs                 list what is hung, change nothing
//   node tools/reap.mjs --kill          stop them
//   node tools/reap.mjs --minutes 60    a different threshold
//   node tools/reap.mjs --duplicates --kill  only checks running more than once (contention)
//   node tools/reap.mjs --kill --json   for a script
import {execFileSync} from 'child_process'

const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1]}
const has=name=>process.argv.includes('--'+name)
const MINUTES=Number(arg('minutes',45))
const KILL=has('kill'), JSON_OUT=has('json')

if(!Number.isFinite(MINUTES)||MINUTES<5){
 console.error('reap: --minutes must be at least 5. The threshold exists to make reaping safe to '
  +'automate; a tight one turns it back into a judgement call and will eventually kill live work.')
 process.exit(2)
}

// `ps` elapsed time is [[dd-]hh:]mm:ss
function minutesOf(etime){
 let days=0,rest=etime
 if(rest.includes('-')){const [d,r]=rest.split('-');days=Number(d);rest=r}
 const parts=rest.split(':').map(Number)
 const [h,m,s]=parts.length===3?parts:[0,parts[0],parts[1]]
 return days*1440+h*60+m+s/60
}

let out=''
try{out=execFileSync('ps',['-eo','pid=,etime=,args='],{encoding:'utf8',maxBuffer:8<<20})}
catch(e){console.error('reap: could not read the process table: '+e.message);process.exit(2)}

const mine=process.pid
const found=[]
for(const line of out.split('\n')){
 const m=/^\s*(\d+)\s+(\S+)\s+(.*)$/.exec(line)
 if(!m)continue
 const [,pid,etime,args]=m
 if(Number(pid)===mine)continue
 // ONLY a node process running a check out of tools/, and never this file, never the long-lived
 // servers (serve.py, serve-live.js, the preview on 5502), never an editor or a shell that merely
 // mentions one in its command line.
 if(!/(^|\/)node\s/.test(args))continue
 const hit=/\btools\/([a-z0-9][a-z0-9-]*)\.mjs\b/.exec(args)
 if(!hit)continue
 if(hit[1]==='reap')continue
 // a shell wrapper whose eval string merely CONTAINS the command is not the node process itself
 if(/\b(zsh|bash|sh)\b\s+-c/.test(args))continue
 const age=minutesOf(etime)
 if(age<MINUTES)continue
 found.push({pid:Number(pid),check:hit[1],minutes:Math.round(age),etime})
}
found.sort((a,b)=>b.minutes-a.minutes)

if(JSON_OUT){console.log(JSON.stringify({threshold:MINUTES,killed:KILL,found},null,1));if(!KILL)process.exit(0)}

if(!found.length){
 if(!JSON_OUT)console.log('reap: nothing has been running longer than '+MINUTES+' minutes · the '
  +'slowest honest check in this repo is wildlife.mjs at 12 min 57 s, so this is the healthy answer')
 process.exit(0)
}

// THE DUPLICATE SIGNATURE, which is the only reliable way to tell contention from honest slowness.
//
// The age threshold alone is not enough and it nearly cost something: with notflat.mjs legitimately
// running at 27 minutes - starved, not hung, at load 38 - the 25-minute default would have killed
// it and the coordinator would have had to start it again, which is precisely the loop that creates
// the pile. An agent's census put it best: five copies of one check, started 55 minutes apart, all
// still running. NOBODY CHOSE to run it five times. Each was started because the previous had not
// finished, and it had not finished because of the others. CONTENTION IS INDISTINGUISHABLE FROM A
// HANG, AND THE NATURAL RESPONSE TO A HANG MAKES IT WORSE.
//
// So: a check running more than once is contention and safe to thin. A lone old check may be a real
// run being starved, and killing it is how the pile starts. `--duplicates` acts only on the former.
const tally=new Map()
for(const f of found)tally.set(f.check,(tally.get(f.check)||0)+1)
for(const f of found)f.copies=tally.get(f.check)
const DUPES_ONLY=has('duplicates')
const targets=DUPES_ONLY?found.filter(f=>f.copies>1):found

if(!JSON_OUT){
 const repeats=[...tally].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1])
 const singles=found.filter(f=>f.copies===1)
 if(singles.length&&!DUPES_ONLY)
  console.log('reap: NOTE - '+singles.length+' of these is the only copy of its check ('
   +singles.slice(0,6).map(f=>f.check).join(', ')+(singles.length>6?', ...':'')+'). A lone old check '
   +'may be a real run being STARVED rather than hung - at load 38 a 43-second check can take half '
   +'an hour. Killing it means someone starts it again, which is how the pile forms. Use '
   +'--duplicates to act only on checks running more than once.')
 console.log('reap: '+targets.length+' check process'+(targets.length===1?'':'es')+(DUPES_ONLY?' running more than once and':'')+' running longer than '
  +MINUTES+' minutes'+(KILL?' - stopping them':' - none stopped, pass --kill'))
 for(const f of targets.slice(0,20))console.log('  '+String(f.pid).padStart(7)+'  '+f.etime.padStart(11)+'  tools/'+f.check+'.mjs'+(f.copies>1?'   ('+f.copies+' copies - contention)':'   (only copy - may be starved, not hung)'))
 if(targets.length>20)console.log('  ... and '+(targets.length-20)+' more')
 if(repeats.length)console.log('  the same check is hung more than once: '
  +repeats.map(([n,c])=>n+' x'+c).join(', ')+' - that check hangs rather than failing, which is '
  +'worse than a red: fix it or give it a watchdog (MACHINE.md)')
}

if(!KILL)process.exit(1)

let stopped=0
for(const f of targets){
 try{process.kill(f.pid,'SIGKILL');stopped++}
 catch(e){if(e.code!=='ESRCH')console.error('  could not stop '+f.pid+': '+e.message)}
}
if(!JSON_OUT)console.log('reap: stopped '+stopped+' of '+targets.length
 +(DUPES_ONLY?' (duplicates only; '+(found.length-targets.length)+' lone runs left alone)':'')
 +' · check `uptime` - the load average follows a minute or two behind')
