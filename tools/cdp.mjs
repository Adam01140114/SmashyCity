// A browser for the checks, with no dependencies: launch Chrome with the DevTools
// protocol open and talk to it over node's own WebSocket. tools/harness.js needs
// puppeteer-core, which is not installed on this machine; this needs nothing.
//
//   const b=await open('http://127.0.0.1:5502/index.html?seed=413&dev=1')
//   await b.eval('window.__dev.g.p.x')      // in the page
//   await b.shot('name')                    // tools/.out/name.png
//   await b.close()
import {spawn} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const OUT=path.join(path.dirname(new URL(import.meta.url).pathname),'.out')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
export async function open(url,{w=1280,h=800,headless=true}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sc-cdp-'))
 const args=['--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','--no-default-browser-check',
  '--window-size='+w+','+h,'--autoplay-policy=no-user-gesture-required','--mute-audio','--use-angle=metal',
  '--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows','--hide-scrollbars','about:blank']
 if(headless)args.unshift('--headless=new')
 const proc=spawn(CHROME,args,{stdio:['ignore','ignore','pipe']})
 let port=''
 await new Promise((res,rej)=>{
  const t=setTimeout(()=>rej(new Error('chrome did not start')),20000)
  proc.stderr.on('data',d=>{const m=/ws:\/\/127\.0\.0\.1:(\d+)\//.exec(d.toString());if(m){port=m[1];clearTimeout(t);res()}})
  proc.on('exit',c=>{clearTimeout(t);rej(new Error('chrome exited '+c))})
 })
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
   const r=await send('Runtime.evaluate',{expression:'(async()=>{'+(expr.includes('return')?expr:'return ('+expr+')')+'})()',awaitPromise:true,returnByValue:true})
   if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
   return r.result.value
  },
  async shot(name){
   fs.mkdirSync(OUT,{recursive:true})
   const r=await send('Page.captureScreenshot',{format:'png'})
   const f=path.join(OUT,name+'.png');fs.writeFileSync(f,Buffer.from(r.data,'base64'));return f
  },
  async close(){try{ws.close()}catch{};proc.kill();await sleep(120);try{fs.rmSync(dir,{recursive:true,force:true})}catch{}}}
 await send('Page.navigate',{url})
 await sleep(400)
 for(let i=0;i<120;i++){if(await b.eval('!!window.SC&&!document.body.classList.contains("loading")').catch(()=>false))break;await sleep(250)}
 return b
}
export {sleep}
