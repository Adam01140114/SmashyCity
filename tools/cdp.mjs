// TOOL, not a check - the suite does not run this one (it takes arguments and does work).
// A browser for the checks, with no dependencies: launch Chrome with the DevTools
// protocol open and talk to it over node's own WebSocket. tools/harness.js needs
// puppeteer-core, which is not installed on this machine; this needs nothing.
//
//   const b=await open('http://127.0.0.1:5502/index.html?seed=413&dev=1')
//   await b.eval('window.__dev.g.p.x')      // in the page
//   await b.shot('name')                    // tools/.out/name.png
//   await b.close()
import {spawn,spawnSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'
const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..')
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff':'font/woff','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.avif':'image/avif','.jpg':'image/jpeg'}
// The repo on a port of its own, so a check does not depend on somebody's editor still serving it. Never cached:
// a stale module cost two wrong diagnoses in one session.
export function serve(){
 return new Promise(res=>{
  const srv=http.createServer((req,r)=>{
   let u=decodeURIComponent(req.url.split('?')[0]);if(u.endsWith('/'))u+='index.html'
   const f=path.join(ROOT,u)
   if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
   r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'})
   fs.createReadStream(f).pipe(r)
  })
  srv.listen(0,'127.0.0.1',()=>res({srv,port:srv.address().port,url:'http://127.0.0.1:'+srv.address().port}))
 })
}
const CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const OUT=path.join(path.dirname(new URL(import.meta.url).pathname),'.out')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

// ========================= NOTHING HERE WAITS FOR EVER =========================
//
// Every call in this file goes through `send`, and `send` used to wait on a reply that might never
// come. `b.eval` is a Runtime.evaluate with awaitPromise, so a renderer that wedges never resolves it
// AND never rejects it - which means the
//   for(let i=0;i<480;i++){if(await b.eval('!!window.SC').catch(()=>false))break;await sleep(250)}
// pattern that every browser check in tools/ used is NOT a 120-second poll. It is stuck on iteration
// one, for ever. Measured against this file as it was, on a wedged renderer: ninety seconds in, the
// loop was still on ITERATION 1 of 480.
//
// It did NOT cost the thirty-six hung checks of 2026-12-24, which this comment used to claim and
// which was wrong. Of the processes anybody named in that pile, exactly one - a perf.mjs - drives a
// browser; acoustics, discovery, midnight and metro never import this file. This guard would have
// bounded one of thirty-six. MACHINE.md § "What the 36 actually were" has what the rest were, and
// which part of it is still unexplained. The hole below is real and worth closing on its own terms.
//
// The guard is on `send`, NOT on `eval`. Guarding eval alone leaves Page.navigate,
// Page.captureScreenshot, Emulation.setDeviceMetricsOverride and Runtime.enable free to hang, and the
// checks in here use all of them.
//
// A TIMEOUT ASSERTS NOTHING, and must never read like a verdict. "Chrome did not answer" and "the
// page said false" are different sentences, and conflating them is how a check starts lying
// (MACHINE.md). So a non-answer is its own error type, and `noAnswer(e)` tells the two apart. A page
// that throws is a plain Error, because that IS an answer.
export class CdpTimeout extends Error{
 constructor(method,ms,detail){
  super('chrome did not answer '+method+' in '+(ms/1000)+' s'+(detail?' - '+detail:'')
   +'. NOTHING WAS ASSERTED: the renderer is wedged or this machine is saturated.')
  this.name='CdpTimeout';this.cdpNoAnswer=true;this.method=method;this.ms=ms
 }
}
export class CdpGone extends Error{
 constructor(why){
  super('chrome stopped answering: '+why+'. NOTHING WAS ASSERTED.')
  this.name='CdpGone';this.cdpNoAnswer=true
 }
}
// "chrome failed to answer" as opposed to "the page answered - with false, or by throwing".
export const noAnswer=e=>!!(e&&e.cdpNoAnswer)

// THE CEILING IS MEASURED, NOT GUESSED. This repo has already killed two honest checks with a number
// taken from a comment: a 600 s watchdog set against a header claiming the slowest check was 43 s,
// when wildlife.mjs actually takes 12 min 57 s (MACHINE.md). So, measured on 2026-12-25 at load 7.7
// to 22.1 with three headless browsers on this Mac - worst of every sample:
//
//   trivial eval 1+1 ............... 115 ms      Page.captureScreenshot ......... 1499 ms
//   small DOM/state read .......... 134 ms      world.stream(r=7), virgin ground  591 ms
//   chrome launch + nav + ready ... 3714 ms
//   busted.mjs's 600 animation frames IN ONE eval ................ 10165 ms
//   perf.mjs's 6-second frame probe ............................... 6194 ms
//
// The last two are calls that deliberately ask the PAGE to wait, and they are the real ceiling: a
// round trip is milliseconds, a deliberate wait is seconds. 120 s is eighty times the worst honest
// round trip and twelve times the worst honest wait, so it cannot fire on honest work even if this
// Mac becomes ten times slower than it was measured. What that costs, named rather than hidden: a
// genuinely wedged renderer now burns a core for up to 120 s per call instead of for ever - and
// because the loops below are bounded by the clock, the check as a whole now ends at its own
// deadline rather than at a human noticing tomorrow.
//
// A caller that knowingly asks the page for more than this passes its own budget - see perf.mjs
// (its sample length plus the standard slack) and busted.mjs (600 frames at two frames a second).
export const CALL_MS=Number(process.env.CDP_TIMEOUT_MS||120000)
// A POLL PROBE is a different number, and a short one: the loop around it wants to RETRY, not to sit
// through the full ceiling once. 10 s is eighty-seven times the worst measured '!!window.SC'.
export const PROBE_MS=Number(process.env.CDP_PROBE_MS||10000)

// A POLLING LOOP IS BOUNDED BY THE CLOCK, NEVER BY A COUNT OF TRIES (MACHINE.md). A count of tries
// assumes each try costs roughly what you think it does; now that a call can reject after PROBE_MS,
// 480 tries is eighty minutes, which reaches the check's watchdog and its vague message instead of
// the exact one the loop was written to print.
//
// It also keeps the distinction this whole exercise is about, because `ok:false` is not one thing:
//   why:'said no'    - chrome answered every time and the page never became ready. A VERDICT.
//   why:'no answer'  - chrome never answered at all. NOTHING WAS ASSERTED.
// `explain()` writes the right sentence for each, so a check cannot accidentally report a saturated
// machine as a fault in the game.
export async function until(fn,{ms=150000,every=250,what='the page'}={}){
 const t0=Date.now(),end=t0+ms
 let answers=0,noAnswers=0,last=null
 for(;;){
  try{
   const v=await fn()
   answers++
   if(v)return {ok:true,value:v,answers,noAnswers,elapsedMs:Date.now()-t0,what,explain:()=>''}
  }catch(e){last=e;noAnswer(e)?noAnswers++:answers++}
  if(Date.now()>=end)break
  await sleep(every)
 }
 const elapsedMs=Date.now()-t0,secs=Math.round(elapsedMs/1000)
 const why=answers===0&&noAnswers>0?'no answer':'said no'
 const explain=()=>why==='no answer'
  ? 'chrome never answered while waiting for '+what+': '+noAnswers+' calls in '+secs
    +' s and not one of them came back'+(last?' ('+last.message+')':'')+'. NOTHING WAS ASSERTED - read '
    +'this as "could not run", not as a fault in the game. Check the machine first: "uptime" and '
    +'"ps -eo pid,ppid,args | grep sc-cdp" for browsers whose script is gone.'
  : what+' never became ready in '+secs+' s. chrome answered '+answers+' time'+(answers===1?'':'s')
    +(noAnswers?' and failed to answer '+noAnswers+' time'+(noAnswers===1?'':'s'):'')
    +', so the page WAS observed and this is a measurement of it.'
 return {ok:false,why,answers,noAnswers,last,elapsedMs,what,explain}
}

// Every sc-cdp Chrome on the machine, with its parent. Counted by ps rather than in this process,
// because the agents are separate processes and share nothing else.
const cdpChromes=()=>{
 try{
  return (spawnSync('/bin/sh',['-c',"ps -eo pid,ppid,args | grep sc-cdp | grep -v grep"],{encoding:'utf8'}).stdout||'')
   .split('\n').filter(Boolean).map(l=>{
    const t=l.trim(),m=/^(\d+)\s+(\d+)\s+(.*)$/.exec(t);if(!m)return null
    // the PROFILE DIRECTORY is the browser's identity. One browser is one directory and a whole
    // family of processes - renderers, GPU, network, utility - and every one of them inherits the
    // --user-data-dir argument, so counting PROCESSES counts a browser six or more times over.
    const d=/sc-cdp-[A-Za-z0-9]+/.exec(m[3])
    return {pid:+m[1],ppid:+m[2],dir:d?d[0]:null}
   }).filter(Boolean)
 }catch{return []}
}
// HOW MANY BROWSERS ARE ACTUALLY UP - distinct profile directories, not processes.
//
// This counted processes at first and it deadlocked the entire swarm. Measured on this machine while
// it was happening: 18 matching processes for 3 real browsers, so three browsers counted as eighteen
// against a cap of six and nobody could ever start one. An agent lost forty minutes to it and had to
// go round the tool with its own launcher to get a single screenshot.
//
// The irony is worth keeping: a cap written to stop the swarm eating the machine instead stopped the
// swarm doing anything, and it did it silently - every call just sat in the wait loop. A limit you
// cannot measure correctly is worse than no limit, because no limit at least fails loudly.
const browserCount=live=>new Set(cdpChromes().filter(c=>c.dir&&(!live||c.ppid!==1)).map(c=>c.dir)).size
// A Chrome whose parent is launchd (ppid 1) is one whose script is gone - crashed, timed out or
// killed before its handler could run. Nothing will ever close it, so anyone starting one may.
function sweepOrphans(){
 let n=0
 for(const c of cdpChromes())if(c.ppid===1){try{process.kill(c.pid,'SIGKILL');n++}catch{}}
 return n
}
// The user watches films on this machine. While one is PLAYING leave it room - three browsers, not
// ten. The question costs one request with a one-second timeout; getting it wrong costs him the film.
function filmPlaying(){
 try{
  const out=spawnSync('/usr/bin/curl',['-s','--max-time','1','localhost:7777/api/players'],{encoding:'utf8'}).stdout
  const j=JSON.parse(out)
  return (Array.isArray(j)?j:j.players||[]).some(p=>p&&p.itemId&&p.paused===false)
 }catch{return false}
}
async function claimSlot(){
 sweepOrphans()
 const cap=filmPlaying()?3:6
 // five minutes by the CLOCK. 150 turns of a 2 s sleep is five minutes only if nothing else on this
 // Mac delays a timer, and the machine this runs on is the one case where that is not true.
 let said=false
 for(const end=Date.now()+300000;Date.now()<end;){
  const n=browserCount(true)
  if(n<cap)return
  if(!said&&(said=true))console.error('cdp: '+n+' headless browsers already up (cap '+cap
   +(cap===3?', a film is playing on this machine':'')+') - waiting for one to finish')
  sweepOrphans()
  await new Promise(r=>setTimeout(r,2000))
 }
 throw new Error('waited five minutes for a browser slot. Something is not closing its browser: '
  +'`ps -eo pid,ppid,args | grep sc-cdp` and look for a parent that is gone')
}

export async function open(url,{w=1280,h=800,headless=true}={}){
 // NOT EATING THE MACHINE. With thirty agents each calling tools/look.mjs there were 372 of these
 // alive at once: 16.7 GB on a 16 GB Mac, 189 MB free, swapping 300 MB/s both ways. The thing that
 // noticed was not a check in this repository - it was another session saying the user's film had
 // started stuttering on his phone, because the media server's memory had been swapped out.
 //
 // The signal handling below already stops a browser when its script ends properly. These two cover
 // what it cannot: a browser whose script died anyway, and thirty scripts that are all behaving.
 await claimSlot()
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sc-cdp-'))
 const args=['--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','--no-default-browser-check',
  '--window-size='+w+','+h,'--autoplay-policy=no-user-gesture-required','--mute-audio','--use-angle=metal',
  '--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows','--hide-scrollbars','about:blank']
 if(headless)args.unshift('--headless=new')
 // detached, so the whole tree can be stopped at once: Chrome forks a renderer, a GPU process and more, and
 // killing only the one we spawned leaves them behind. Several hundred of them once filled this machine up.
 const proc=spawn(CHROME,args,{stdio:['ignore','ignore','pipe'],detached:true})
 // Chrome's helpers (renderer, GPU, network) are re-parented away from the group we spawned, so killing the
 // group is not enough - they are swept up by the profile directory, which is this instance's and nothing else's.
 const stop=()=>{
  try{process.kill(-proc.pid)}catch{try{proc.kill()}catch{}}
  try{spawnSync('/usr/bin/pkill',['-f','user-data-dir='+dir])}catch{}
 }
 // ('exit' and the signals only - a listener on uncaughtException would stop node crashing on a real error,
 //  and a check that cannot fail is worse than no check)
 for(const sig of ['exit','SIGINT','SIGTERM'])process.once(sig,stop)
 // Chrome announces its port on stderr, and also writes it to DevToolsActivePort in the profile. Watch both:
 // on a busy machine the stderr line can arrive before the listener is attached, and then the wait never ends.
 let port='',dead=null
 proc.stderr.on('data',d=>{const m=/ws:\/\/127\.0\.0\.1:(\d+)\//.exec(d.toString());if(m&&!port)port=m[1]})
 proc.on('exit',c=>{dead='chrome exited '+c})
 const f=path.join(dir,'DevToolsActivePort')
 // 90 s, not 30: with a dozen agents' browsers on this machine Chrome has taken over a minute to open its
 // port, and the shorter wait failed as "chrome did not start", which reads like a broken check.
 // 90 s by the CLOCK rather than 900 turns of a 100 ms sleep - under load those are not the same
 // ninety seconds, and this wait is the one that reports "chrome did not start".
 for(const end=Date.now()+90000;!port&&Date.now()<end;){
  if(dead)throw new Error(dead)
  try{const t=fs.readFileSync(f,'utf8').split('\n')[0].trim();if(t)port=t}catch{}
  if(!port)await sleep(100)
 }
 if(!port)throw new Error('chrome did not start')
 const list=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 const page=list.find(t=>t.type==='page')
 const ws=new WebSocket(page.webSocketDebuggerUrl)
 await new Promise(r=>ws.addEventListener('open',r,{once:true}))
 let id=0;const waiting=new Map(),logs=[],errors=[]
 // A DEAD SOCKET IS THE OTHER WAY TO WAIT FOR EVER. Every id left in `waiting` when the connection
 // goes is a promise nobody will ever settle, so a closed socket hung a check in exactly the same way
 // a wedged renderer did, and just as silently - no error, anywhere.
 let gone=null
 const flush=why=>{
  if(!gone)gone=why
  for(const [n,w] of [...waiting]){waiting.delete(n);w.rej(new CdpGone(why))}
 }
 ws.addEventListener('message',e=>{
  const m=JSON.parse(e.data)
  if(m.id&&waiting.has(m.id)){const{res,rej}=waiting.get(m.id);waiting.delete(m.id);m.error?rej(new Error(m.error.message)):res(m.result)}
  if(m.method==='Runtime.consoleAPICalled')logs.push(m.params.args.map(a=>a.value??a.description??'').join(' '))
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)
 })
 ws.addEventListener('close',()=>flush('the devtools socket closed'))
 ws.addEventListener('error',()=>flush('the devtools socket errored'))
 proc.on('exit',c=>flush('chrome exited '+c))
 // EVERY DevTools call, guarded - not just eval. `timeoutMs` lets a caller that deliberately asks the
 // page to wait pass its own budget; everything else gets the measured ceiling.
 const send=(method,params={},{timeoutMs=CALL_MS,detail=''}={})=>new Promise((res,rej)=>{
  if(gone)return rej(new CdpGone(gone))
  const n=++id
  // unref'd: a guard still pending must never be the reason node stays alive once a check is done.
  // Map.delete returns false if the reply already arrived, which is what stops a double settle.
  const t=setTimeout(()=>{if(waiting.delete(n))rej(new CdpTimeout(method,timeoutMs,detail))},timeoutMs)
  t.unref?.()
  waiting.set(n,{res:v=>{clearTimeout(t);res(v)},rej:e=>{clearTimeout(t);rej(e)}})
  try{ws.send(JSON.stringify({id:n,method,params}))}
  catch(e){waiting.delete(n);clearTimeout(t);rej(new CdpGone('could not send '+method+' - '+e.message))}
 })
 await send('Runtime.enable');await send('Page.enable')
 const b={logs,errors,send,proc,
  async eval(expr,{timeoutMs=CALL_MS}={}){
   // a bare expression gets a `return`; anything with a statement in it (a `;` or a `return`) is a body already
   const body=/return|;/.test(expr)?expr:'return ('+expr+')'
   const r=await send('Runtime.evaluate',{expression:'(async()=>{'+body+'})()',awaitPromise:true,returnByValue:true},
    {timeoutMs,detail:'evaluating '+JSON.stringify(expr.replace(/\s+/g,' ').trim().slice(0,80))})
   if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
   return r.result.value
  },
  // the SHORT budget, for the inside of an `until` loop: a probe wants to retry, not to sit out the
  // full ceiling once. Anything that is not a poll should use eval() and the measured ceiling.
  probe(expr,ms=PROBE_MS){return b.eval(expr,{timeoutMs:ms})},
  async shot(name,{timeoutMs=CALL_MS}={}){
   fs.mkdirSync(OUT,{recursive:true})
   const r=await send('Page.captureScreenshot',{format:'png'},{timeoutMs,detail:'screenshot '+name})
   const f=path.join(OUT,name+'.png');fs.writeFileSync(f,Buffer.from(r.data,'base64'));return f
  },
  async close(){try{ws.close()}catch{};stop();await sleep(150);try{fs.rmSync(dir,{recursive:true,force:true})}catch{}}}
 await send('Page.navigate',{url})
 await sleep(400)
 // THIS LINE WAS THE HANG. Clock-bounded now, each probe on the short budget, so a wedged renderer
 // rejects every PROBE_MS instead of parking open() here for the rest of the day.
 //
 // Its RESULT IS DELIBERATELY IGNORED, exactly as the old loop ignored it: several checks poll for
 // the page again themselves and print their own precise message about it, and throwing here would
 // replace that message with this one. open() has never promised a loaded page.
 await until(()=>b.probe('!!window.SC&&!document.body.classList.contains("loading")'),
  {ms:30000,what:'window.SC after '+url})
 return b
}
export {sleep}
