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
 for(let i=0;i<150;i++){
  const n=browserCount(true)
  if(n<cap)return
  if(i===0)console.error('cdp: '+n+' headless browsers already up (cap '+cap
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
 for(let i=0;i<900&&!port;i++){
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
 ws.addEventListener('message',e=>{
  const m=JSON.parse(e.data)
  if(m.id&&waiting.has(m.id)){const{res,rej}=waiting.get(m.id);waiting.delete(m.id);m.error?rej(new Error(m.error.message)):res(m.result)}
  if(m.method==='Runtime.consoleAPICalled')logs.push(m.params.args.map(a=>a.value??a.description??'').join(' '))
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)
 })
 const send=(method,params={})=>new Promise((res,rej)=>{const n=++id;waiting.set(n,{res,rej});ws.send(JSON.stringify({id:n,method,params}))})
 await send('Runtime.enable');await send('Page.enable')
 const b={logs,errors,send,proc,
  async eval(expr){
   // a bare expression gets a `return`; anything with a statement in it (a `;` or a `return`) is a body already
   const body=/return|;/.test(expr)?expr:'return ('+expr+')'
   const r=await send('Runtime.evaluate',{expression:'(async()=>{'+body+'})()',awaitPromise:true,returnByValue:true})
   if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
   return r.result.value
  },
  async shot(name){
   fs.mkdirSync(OUT,{recursive:true})
   const r=await send('Page.captureScreenshot',{format:'png'})
   const f=path.join(OUT,name+'.png');fs.writeFileSync(f,Buffer.from(r.data,'base64'));return f
  },
  async close(){try{ws.close()}catch{};stop();await sleep(150);try{fs.rmSync(dir,{recursive:true,force:true})}catch{}}}
 await send('Page.navigate',{url})
 await sleep(400)
 for(let i=0;i<120;i++){if(await b.eval('!!window.SC&&!document.body.classList.contains("loading")').catch(()=>false))break;await sleep(250)}
 return b
}
export {sleep}
