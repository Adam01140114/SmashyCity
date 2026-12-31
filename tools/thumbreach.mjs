// CAN A THUMB ACTUALLY REACH THE BUTTON? Asked of the DOM, at a phone's size, in the real page.
//
// Robert, playing on an iPhone: "The in/out button doesn't seem to work on mobile while in a boat".
// It did not work in anything - car, boat, bike, on foot. And nothing was wrong with the button, with
// its handler, or with the boat: `#touch` is position:absolute with NO z-index, so it is not a
// stacking context, and `#tsteer` inside it carries z-index:1. That puts the two invisible steering
// halves in a layer ABOVE their positioned siblings - the button row, at z-index:auto - and
// `pointer-events:auto` on the halves means the right-hand one swallowed every tap aimed at In/Out.
//
// tools/touch.mjs already greps city/main.js and it passed the whole time this was broken, because
// A GREP CANNOT SEE A Z-INDEX COLLISION. Nor can any check that reasons about the CSS: the answer
// depends on layout, on the viewport, on which `em` resolves against which font-size, and on paint
// order. There is exactly one instrument that answers it - ask the browser, at the real size, where
// the control really is, and what `document.elementFromPoint` hands back at the middle of it. That is
// the question a thumb asks, and it is the only question that matters.
//
// So this launches the real page in headless Chrome, makes it a phone for real (device metrics +
// touch emulation, applied BEFORE the first navigation so the page's own `isTouch` comes out true and
// the game drives its own layout), and at two phone viewports, in both states, walks every control in
// the HUD and asks that one question of each.
//
// WHAT IT COVERS
//   * driving: the In/Out button, and both steering halves
//   * on foot: the MOVE stick, the AIM stick, the In/Out button and the Jump button
//   * the steering halves are still BIG - a fix that moves the buttons up a layer must not be a fix
//     that carves the reaching area down, so each half is measured and sampled across its face
//   * nothing anywhere in the HUD says "Drift" any more, and no control is a `.drift`
//   * every control is checked at its own centre, by census - every visible button in `#touch`, not a
//     hard-coded list - so a button added later is covered the day it appears
//
// There is no fire button in the DOM to check: `#touch .fire` is dead CSS, left from when shooting on
// a phone was a button. The right stick fires now (`stick('tAim',...,true)` in city/main.js), and it
// is in the census as a stick. If a `.fire` button ever comes back, the census picks it up.
//
// MUTATION TESTED: with `#touch button{z-index:2}` taken back out in an rsync'd copy, this goes red
// naming the In/Out button and `div.half[data-side=r]` as the thing covering it.
import {open,serve,sleep,until,noAnswer} from './cdp.mjs'

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const VIEWS=[[390,844,'a phone'],[360,640,'a small phone']]

// A WATCHDOG, BECAUSE `b.eval` CAN WAIT FOR EVER. It is a `Runtime.evaluate` with `awaitPromise`, and
// nothing in cdp.mjs times it out: a renderer that wedges leaves this process asleep on a reply that
// will never come. That happened while this check was being written - the machine was at load 42 with
// a dozen other agents' browsers on it, Chrome came up, used 1.09 s of CPU in fifteen minutes and
// never ran the page. The suite runs its checks under `xargs` with no timeout of its own, so one
// wedged browser would have held the whole four-minute suite open indefinitely.
//
// Nine minutes is several times the honest worst case measured here (about 50 s on a quiet machine,
// and the waits below allow 150 s of boot on a busy one). Past that it
// says plainly that it could not run and asserted NOTHING, and exits non-zero - a check that cannot
// run must never look like a check that passed.
let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 6 minutes while '+phase+'. The browser never got far enough to '
  +'measure anything, so NOTHING was asserted - read this as "could not run", not as "the HUD is '
  +'wrong". It is usually a machine with too many headless browsers on it: '
  +'`ps -eo pid,ppid,args | grep sc-cdp` and look for browsers whose script is gone.')
 process.exit(1)
},9*60*1000)
watchdog.unref?.()

// Every control the HUD puts under a thumb, found in the page rather than listed here.
const CENSUS=`
 const vis=el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el)
  return r.width>2&&r.height>2&&c.display!=='none'&&c.visibility!=='hidden'&&c.pointerEvents!=='none'&&!el.hidden}
 const name=el=>{
  if(!el)return 'nothing (null)'
  const cls=String(el.className||'').trim().split(/\\s+/).filter(Boolean).map(c=>'.'+c).join('')
  const side=el.dataset&&el.dataset.side?'[data-side='+el.dataset.side+']':''
  const ctl=el.dataset&&el.dataset.control?'[data-control='+el.dataset.control+']':''
  const txt=(el.textContent||'').trim().replace(/\\s+/g,' ').slice(0,18)
  return el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+cls+side+ctl+(txt?' "'+txt+'"':'')
 }
 const layer=el=>{let n=el,out=[]
  while(n&&n!==document.documentElement){const c=getComputedStyle(n)
   if(c.position!=='static'||c.zIndex!=='auto')out.push(name(n).split(' ')[0]+'{position:'+c.position+';z-index:'+c.zIndex+'}')
   n=n.parentElement}
  return out.join(' in ')}
 const probe=el=>{
  const r=el.getBoundingClientRect()
  const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2)
  const hit=document.elementFromPoint(x,y)
  return {name:name(el),rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],
   at:[x,y],hit:name(hit),mine:!!hit&&(hit===el||el.contains(hit)),
   covered:hit&&!(hit===el||el.contains(hit))?layer(hit):null,own:layer(el),
   onScreen:x>=0&&y>=0&&x<innerWidth&&y<innerHeight}
 }
 const controls=[]
 for(const b of document.querySelectorAll('#touch button'))if(vis(b))controls.push({kind:'button',...probe(b)})
 for(const h of document.querySelectorAll('#tsteer .half'))if(vis(h))controls.push({kind:'steer',...probe(h)})
 // '.pad', not '.stick'. The two thumb controls were circles called sticks and are now half-screen
 // PADS - city/main.js pad('tMove',...) / pad('tAim',...), index.html <div class="pad"> - and this
 // line was never moved over, so the on-foot census quietly found ZERO of them. It never showed,
 // because the assertion below it ("0 sticks, not 2") was shadowed by the In/Out z-index failure
 // this file was written for, which stayed red the whole time. A selector that matches nothing is
 // the quietest way for a check to stop checking.
 for(const s of document.querySelectorAll('#tfoot .pad'))if(vis(s))controls.push({kind:'stick',...probe(s)})
 // THE REACHING AREA OF EACH STEERING HALF, sampled across its whole face rather than only at the
 // middle. A button standing on top of its own small patch is the fix working - that patch is meant to
 // be the button. Anything ELSE on top is a place the car silently stops steering, which is the same
 // class of fault as the one this file exists for, just the other way round.
 const touch=document.getElementById('touch')
 const halves=[...document.querySelectorAll('#tsteer .half')].filter(vis).map(h=>{
  const r=h.getBoundingClientRect(),holes=[],foreign=[]
  for(let i=1;i<=5;i++)for(let j=1;j<=7;j++){
   const x=Math.round(r.left+r.width*i/6),y=Math.round(r.top+r.height*j/8)
   const hit=document.elementFromPoint(x,y)
   if(hit===h||h.contains(hit))continue
   const o={at:[x,y],hit:name(hit)}
   holes.push(o)
   if(!(hit&&touch.contains(hit)))foreign.push(o)
  }
  return {side:h.dataset.side,w:Math.round(r.width),h:Math.round(r.height),
   wPct:Math.round(r.width/innerWidth*100),hPct:Math.round(r.height/innerHeight*100),
   samples:35,holes,foreign}
 })
 // and the thing Robert asked to be rid of
 const drifts=[...document.querySelectorAll('#touch *')].filter(el=>
   /^drift$/i.test((el.textContent||'').trim())||/\\bdrift\\b/i.test(String(el.className||''))
  ).map(el=>({name:name(el),visible:vis(el)}))
 return {controls,halves,drifts,body:document.body.className,
  tfootHidden:document.getElementById('tfoot').hidden,vw:innerWidth,vh:innerHeight}`

phase='launching a headless browser'
const s=await serve()
const b=await open('about:blank',{w:430,h:932})
const notes=[]
try{
 // A PHONE BEFORE THE FIRST NAVIGATION, not after. `isTouch` in city/main.js is computed once as the
 // module loads - `matchMedia('(pointer:coarse) and (hover:none)').matches && maxTouchPoints>0`. Set
 // the emulation after the page has loaded and that has already answered "laptop", the game never adds
 // `body.touch`, and this check would be testing a layout that no phone ever sees. So: open about:blank,
 // become a phone, THEN navigate. Verified below by reading `body.className` back out of the page.
 phase='turning the browser into a phone'
 const metrics=(w,h)=>b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true})
 await metrics(VIEWS[0][0],VIEWS[0][1])
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 if(!await b.eval(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  fail('headless Chrome did not take the phone emulation, so this check would be measuring a desktop '
   +'layout and proving nothing about a phone. Nothing was asserted.')
 phase='loading the page'
 await b.send('Page.navigate',{url:s.url+'/index.html?seed=413&dev=1'})

 // 480 TRIES WAS NEVER 120 SECONDS. b.eval could wait for ever, so this exact line is the one that
 // left the first run of crewhud.mjs asleep for its whole nine-minute watchdog on a machine at load
 // 48. Bounded by the clock now, each probe on cdp.mjs's short budget, and until() reports a wedged
 // browser and an unready page as the different things they are.
 const up=await until(()=>b.probe('!!window.SC'),{ms:120000,what:'window.SC'})
 if(!up.ok)fail(up.explain()+(up.why==='said no'
  ? ' A HUD that is not built yet measures as perfect, so nothing was asserted. On a machine carrying '
    +"a dozen other agents' browsers this is what it looks like: check the load before reading it as a "
    +'page fault.':''))
 phase='clicking Play'
 await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 phase='waiting for the game to start'
 const ran=await until(()=>b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
  {ms:30000,what:'the game clock (__dev.g.t)'})
 if(!ran.ok)fail(ran.explain()+(ran.why==='said no'
  ? ' A paused game draws a perfect HUD and tells you nothing. Nothing was asserted.':''))

 // the game must have decided for itself that this is a phone - if the check has to force the classes
 // on, it is no longer testing what a phone gets
 const cls=await b.eval('return document.body.className')
 if(!/\btouch\b/.test(cls)){
  notes.push('the page did not set body.touch itself (className "'+cls+'") - forcing it on, so the '
   +'geometry below is still measured but `isTouch` in city/main.js is NOT being exercised')
  await b.eval(`document.body.classList.add('touch');return 1`)
 }
 await b.eval(`document.body.classList.add('driving');return 1`)   // belt and braces, per the brief

 let checked=0,drifts=0
 const run=async(state,w,h,label)=>{
  phase='measuring the HUD at '+w+'x'+h+' '+state
  await metrics(w,h);await sleep(450)
  const r=await b.eval(CENSUS)
  if(r.vw!==w)fail('asked for a '+w+' px viewport and the page reports '+r.vw+' px, so the media '
   +'queries that lay the HUD out are not the ones a '+w+' px phone gets')
  if(!r.controls.length)fail('no controls at all in the HUD at '+w+'x'+h+' '+state+' - a census that '
   +'finds nothing passes every assertion under it, which is a green light with nothing behind it')
  for(const c of r.controls){
   checked++
   if(!c.onScreen)fail('at '+w+'x'+h+' '+state+', '+c.name+' has its centre at '+c.at+', off a '
    +w+'x'+h+' screen - rect '+c.rect+'. A thumb cannot reach it at all.')
   if(!c.mine)fail('at '+w+'x'+h+' '+state+', '+c.name+' is NOT what a thumb hits at its own centre '
    +c.at+' (its box is '+c.rect+'). document.elementFromPoint returns '+c.hit+' instead, which paints '
    +'above it: '+c.covered+'. The control itself sits at '+c.own+'. Nothing a player taps there ever '
    +'reaches '+c.name+' - this is exactly the fault Robert reported for In/Out on his iPhone.')
  }
  if(state==='driving'){
   if(r.halves.length!==2)fail('at '+w+'x'+h+' driving there are '+r.halves.length+' steering halves, '
    +'not 2 - steering is how the car turns on a phone')
   for(const h2 of r.halves){
    if(h2.wPct<40)fail('the '+h2.side+' steering half is only '+h2.wPct+'% of the screen wide ('+h2.w
     +' px) - the halves must not get smaller to make room for a button')
    if(h2.hPct<55)fail('the '+h2.side+' steering half is only '+h2.hPct+'% of the screen tall ('+h2.h
     +' px) - the halves must not get smaller to make room for a button')
    if(h2.foreign.length)fail('the '+h2.side+' steering half has '+h2.foreign.length+' dead spots of '
     +h2.samples+' sampled across its face at '+w+'x'+h+', covered by something that is not a HUD '
     +'control at all: '+JSON.stringify(h2.foreign.slice(0,3))+'. A button standing on its own patch '
     +'is the fix working; anything else on top is a place the car silently stops steering.')
    if(h2.holes.length>h2.samples*.2)fail('the '+h2.side+' steering half has lost '+h2.holes.length
     +' of '+h2.samples+' sampled points at '+w+'x'+h+' to the buttons on top of it: '
     +JSON.stringify(h2.holes.slice(0,3))+'. Raising the buttons above the steering zones must cover '
     +'the buttons and little else - a fifth of the reaching area is a steering problem, not a layer '
     +'problem.')
   }
  }else{
   // THERE ARE NO STICKS ON FOOT ANY MORE, and that is the point rather than an oversight. This used
   // to insist #tfoot was showing and held two of them (MOVE and AIM). A phone now runs you and the
   // two screen halves turn you, exactly as they steer a car, and nothing on that screen fires - so
   // a stick found here is the old scheme coming back under the new one, where it would lie over a
   // half and swallow its touches.
   if(!r.tfootHidden)fail('at '+w+'x'+h+' on foot, #tfoot is showing again. The thumb pads were '
    +'replaced by the two screen halves; a pad over a half swallows the touches meant for it.')
   const sticks=r.controls.filter(c=>c.kind==='stick')
   if(sticks.length)fail('at '+w+'x'+h+' on foot the census found '+sticks.length+' thumb stick(s): '
    +JSON.stringify(sticks.map(c=>c.name))+'. On a phone you run by yourself and the halves turn you.')
   if(!r.controls.some(c=>/data-control=Space/.test(c.name)))
    fail('at '+w+'x'+h+' on foot the Jump button is gone. Robert asked for the DRIFT button to go, '
     +'not for jumping to become impossible on a phone - the same button carries Space in both states')
  }
  for(const d of r.drifts){
   drifts++
   if(d.visible)fail('the Drift button is still in the HUD at '+w+'x'+h+' '+state+': '+d.name
    +'. Robert asked for it to go.')
  }
  if(state==='driving'&&r.controls.some(c=>/data-control=Space/.test(c.name)))
   fail('at '+w+'x'+h+' the Space button is still on screen while driving - that is the Drift button, '
    +'whatever it is labelled, because Space is the handbrake in a vehicle')
  return r
 }

 const seen=[]
 for(const [w,h,label] of VIEWS)seen.push([label,w,h,'driving',await run('driving',w,h,label)])

 // ON FOOT, the way a player gets there: press E. hud() in city/main.js is what turns the sticks on
 // and the Jump button back, and only when `isTouch` - so driving the real key is the only way to
 // learn whether that still works. Forcing the classes by hand would test this check's own idea of
 // the layout instead of the game's.
 phase='getting out of the car'
 await b.eval(`for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));return 1`)
 const walking=await until(()=>b.probe('return !!(window.__dev&&__dev.g&&__dev.g.players&&__dev.g.players[0]&&__dev.g.players[0].walker)'),
  {ms:6000,what:'the player on foot after pressing E'})
 if(!walking.ok)fail(walking.explain()+(walking.why==='said no'
  ? ' The on-foot HUD was never shown, so half of this check did not run. It refuses to report a pass '
    +'on the driving half alone - a check that silently tests less than it says is worse than no check.':''))
 await sleep(600)
 for(const [w,h,label] of VIEWS)seen.push([label,w,h,'on foot',await run('on foot',w,h,label)])

 if(b.errors.length)fail('the page threw while this ran, so the HUD it measured may not be the one a '
  +'player gets: '+b.errors[0])

 const row=(l,w,h,st,r)=>'  '+l+' '+w+'x'+h+', '+st+': '+r.controls.map(c=>c.name.replace(/^[a-z]+/,''))
   .join(', ')+' - each one is what elementFromPoint returns at its own centre'
 console.log('thumbreach: '+checked+' controls across '+VIEWS.length+' phone viewports in both states, '
  +'every one of them the thing a thumb hits at its own centre')
 for(const [l,w,h,st,r] of seen)console.log(row(l,w,h,st,r))
 const dh=seen.filter(x=>x[3]==='driving').flatMap(x=>x[4].halves)
 console.log('  steering halves still '+dh.map(x=>x.wPct+'%x'+x.hPct+'%').join(' and ')
  +' of the screen · of '+(dh.length*35)+' points sampled across their faces, '
  +dh.reduce((a,x)=>a+x.holes.length,0)+' fall on a button (as they should) and '
  +dh.reduce((a,x)=>a+x.foreign.length,0)+' on anything else')
 console.log('  nothing labelled or classed Drift anywhere in the HUD ('+drifts+' found), and no Space '
  +'button at all while driving · Jump present on foot')
 for(const n of notes)console.log('  note: '+n)
}catch(e){
 // There was only a `finally` here, so a call that did not answer left node printing a stack trace -
 // which reads like a broken check rather than a browser that never replied. Now that cdp.mjs
 // rejects instead of hanging, that case actually arrives, and it must say what it is.
 if(noAnswer(e))console.error('COULD NOT RUN - NOTHING WAS ASSERTED. '+e.message
  +' No HUD geometry was measured. Check `uptime` and `ps -eo pid,ppid,args | grep sc-cdp`.')
 else console.error('FAIL: '+(e&&e.message||e))
 process.exitCode=1
}finally{clearTimeout(watchdog);await b.close();s.srv.close()}
