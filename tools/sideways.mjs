// A PHONE TURNED ON ITS SIDE, MEASURED IN PIXELS.
//
// Robert: "also ensure that this game still works on mobile even if its rotated horizontally, right
// now it looks kinda gltichy when its horizontal."
//
// WHAT WAS WRONG, measured in the real page at 844x390 before this check existed:
//
//   * THE IN/OUT BUTTON WAS DRAWN INSIDE THE SPEEDOMETER. Not beside it - inside it: the button's
//     whole 54x36 box sat within the status strip's box (status 738,206 92x68 · In/Out 776,238
//     54x36), so the speed, the units and the damage bar were painted over by a button. At 932x430
//     it was the same 54x36 overlap; at 667x375, 54x15.
//   * ON FOOT THE BUTTON ROW CAME APART. In/Out at 776,132 and Jump at 607,232 - a hundred pixels
//     of vertical daylight between two buttons that sit side by side in portrait, both of them
//     marooned in the middle of the right-hand LOOK pad instead of in the corner.
//   * THE STEERING CAPTION SAT DEAD CENTRE OVER THE CAR. "Tap a side to steer - hold both to stop"
//     at 305,228 on a 390 px tall screen: the middle of the screen, on top of the thing you are
//     driving. In portrait the same caption is at the bottom.
//   * THE MINIMAP WAS DRAWN OVER THE SCORE BLOCK, in both orientations, whenever a bonus line
//     appeared under the cash (points 14,9 132x96 · map 14,83 77x106 - 22 px of overlap).
//
// WHY NOTHING CAUGHT IT. Everything in this folder that drives a browser drives it at 1280x800, and
// the two checks that make it a phone - tools/thumbreach.mjs and tools/crewhud.mjs - only ever ask
// for PORTRAIT viewports (390x844, 360x640). A landscape phone is not a narrow screen and it is not
// a desktop; it is the one shape nothing had ever looked at. And it cannot be reasoned about from
// the CSS, because the faults come out of arithmetic the stylesheet does not show you: `11.9vw` is
// 46 px on a phone held upright and 100 px on the same phone held sideways, and the HUD's font-size
// breakpoints are all `max-width`, so turning the phone makes the text BIGGER on a screen with less
// than half the height. The only instrument that answers it is the browser, at the real size, in
// touch mode, with a ruler.
//
// IT MUST FAIL LOUDLY IF THE PAGE IS NOT IN TOUCH MODE. `isTouch` in city/main.js is
// `matchMedia('(pointer:coarse) and (hover:none)').matches && navigator.maxTouchPoints>0`, computed
// once as the module loads. A desktop browser resized to 844x390 does not add `body.touch`, has no
// pads, no steering halves and no In/Out button - so it would pass every assertion below for ever
// and prove nothing at all. Hence: emulation BEFORE the first navigation, and `body.className` read
// back out of the page afterwards. If the game did not decide for itself that it is a phone, this
// check stops; it never forces the class on.
//
// MUTATION TESTED - six faults, each put back on purpose on an rsync'd copy (AUDIT.md "mutate a copy,
// never the tree"), each one red, each one naming the thing. Verbatim first lines:
//
//   1. the vw offset back + the flat `#status{bottom:116px}` back
//      -> at a 2020s phone, sideways (844x390), driving, the speedometer strip (#status) overlaps
//         In/Out (#touch .act) by 54x36 px - #status is at 738,213,92,61 and #touch .act at 776,238
//   2. the steering caption back to `var(--vert) + 11.4em`
//      -> at a 2020s phone (390x844), driving, the speedometer strip overlaps the steering caption
//         by 51x20 px   (it trips on the portrait overlap before it reaches the landscape height)
//   3. `#touch .jump{right:20vw}` back
//      -> at a 2020s phone, sideways (844x390), on foot, Jump is not beside In/Out: there are 115 px
//         between them
//   4. placeMap's ResizeObserver removed
//      -> at an older phone, sideways (667x375), driving, the score block overlaps the minimap by
//         70x22 px
//   5. `#touch button{z-index:5}` back to 2
//      -> at a 2020s phone (390x844), on foot, a tap in the middle of the In/Out button (349,635)
//         does not reach it: elementFromPoint returns div#tAim.pad aim
//   6. views()'s `H>W*1.05` inverted
//      -> on a 2020s phone (390x844) the split screen put the two views side by side:
//         [[0,0,305,1320],[305,0,305,1320]] on a 610x1320 canvas
//
// AND ONE MUTATION THAT PASSED FIRST TIME, which was the check's fault and is worth keeping here:
// with the ResizeObserver removed this check stayed GREEN, because it dispatched its own `resize`
// event at every viewport and placeMap() has always run on resize - the check was doing the job of
// the thing it was meant to be testing. The fixture now grows the score block AFTER the resize has
// settled, so nothing but the observer can rescue the map. A mutation that does not go red is the
// only way to find that out.
import {open,serve,sleep,until} from './cdp.mjs'

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// PHONES, BOTH WAYS UP. Each pair is the same handset turned over, so every fault below is a
// difference between two columns of the same table rather than a number somebody chose.
const PHONES=[
 ['a 2020s phone',390,844],['a 2020s phone, sideways',844,390],
 ['a big phone',430,932],['a big phone, sideways',932,430],
 ['an older phone',375,667],['an older phone, sideways',667,375]]

let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 14 minutes while '+phase+'. NOTHING WAS ASSERTED - read this as '
  +'"could not run", not as "the HUD is wrong". It is usually a machine with too many headless '
  +'browsers on it: `ps -eo pid,ppid,args | grep sc-cdp`.')
 process.exit(1)
},14*60*1000)
watchdog.unref?.()

// EVERY PIECE OF HUD FURNITURE, by the selector a person would point at. They are siblings on the
// screen, so any two of them overlapping is two things drawn on top of each other - which is what
// "glitchy" means when you are looking at it rather than reading the stylesheet.
const CENSUS=`
 const SEL=['#points','#heat','.tools','#radarWrap','#status','#touch .act','#touch .jump',
  '#tsteerHint','#tMove em','#tAim em','.phud.solo strong','#phud0 u','#phud0 small','#notice',
  '#capture','#circuit','#localGuide','#enter0']
 const vis=el=>{if(!el)return false;const r=el.getBoundingClientRect(),c=getComputedStyle(el)
  return r.width>2&&r.height>2&&c.display!=='none'&&c.visibility!=='hidden'&&!el.hidden&&c.opacity!=='0'}
 const box=el=>{const r=el.getBoundingClientRect()
  return {x:r.left,y:r.top,w:r.width,h:r.height,r:r.right,b:r.bottom}}
 // WHAT IS PAINTED THERE, NOT THE BOX IT IS ALLOWED TO USE.
 //
 // The pad captions (#tMove em, #tAim em) is left:0, right:0, text-align:center, so each one's BOX
 // is half the screen wide while the word MOVE is forty pixels of it. Comparing boxes called that an
 // overlap with anything else along the bottom and would have had this check chasing collisions that
 // nobody can see - and a check that cries wolf gets its thresholds loosened until it catches
 // nothing. An element that paints a background, a border or a shadow IS its box; one that paints
 // nothing of its own is the union of the text it draws and of whatever its children paint, which is
 // what a person looking at the screen sees. The minimap is still its box, because the canvas inside
 // it is a replaced element and counts as painted.
 const painted=c=>c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.borderTopWidth!=='0px'
  ||c.borderBottomWidth!=='0px'||c.boxShadow!=='none'
 const ink=el=>{
  if(painted(getComputedStyle(el)))return box(el)
  let u=null
  const add=r=>{if(r.width<1||r.height<1)return
   u=u?{x:Math.min(u.x,r.left),y:Math.min(u.y,r.top),r:Math.max(u.r,r.right),b:Math.max(u.b,r.bottom)}
     :{x:r.left,y:r.top,r:r.right,b:r.bottom}}
  const walk=n=>{for(const k of n.childNodes){
   if(k.nodeType===3){const g=document.createRange();g.selectNodeContents(k);for(const r of g.getClientRects())add(r)}
   else if(k.nodeType===1){
    const kc=getComputedStyle(k)
    if(kc.display==='none'||kc.visibility==='hidden'||k.hidden)continue
    if(/^(canvas|img|svg|video)$/i.test(k.tagName)||painted(kc))add(k.getBoundingClientRect())
    else walk(k)
   }}}
  walk(el)
  if(!u)return box(el)
  // ...and never WIDER than the box it was given. An italic glyph's ink runs a few pixels past its
  // own advance box, and at 375x667 that put the score's ink 5 px under the toolbar when the two are
  // in fact flush - a collision nobody can see, which would have been reported as one. Ink narrows an
  // element to what it draws; it does not widen it past its contract.
  const o=box(el)
  const x=Math.max(u.x,o.x),y=Math.max(u.y,o.y),r=Math.min(u.r,o.r),b=Math.min(u.b,o.b)
  return r>x&&b>y?{x,y,w:r-x,h:b-y,r,b}:o
 }
 const got=[]
 for(const s of SEL){const el=document.querySelector(s);if(vis(el))got.push({s,el,...ink(el)})}
 const overlaps=[]
 for(let i=0;i<got.length;i++)for(let j=i+1;j<got.length;j++){
  const a=got[i],c=got[j]
  if(a.el.contains(c.el)||c.el.contains(a.el))continue
  const ox=Math.min(a.r,c.r)-Math.max(a.x,c.x),oy=Math.min(a.b,c.b)-Math.max(a.y,c.y)
  // A PIXEL OF TOUCHING IS NOT AN OVERLAP. Rounding and a drop shadow put neighbours within a pixel
  // of each other all the time; 3 px is two things genuinely on top of one another.
  if(ox>3&&oy>3)overlaps.push({a:a.s,b:c.s,ox:Math.round(ox),oy:Math.round(oy),
   rects:[[a.x,a.y,a.w,a.h].map(Math.round),[c.x,c.y,c.w,c.h].map(Math.round)]})
 }
 const half=s=>{const el=document.querySelector(s);return vis(el)?box(el):null}
 // AND WHAT A THUMB ACTUALLY HITS THERE. Putting a button in the right place is only half of it: on
 // foot the LOOK pad (#tfoot, z-index:4) painted over the button row (z-index:2) and swallowed every
 // tap, so In/Out and Jump were in the corner and dead. A landscape fix that moves them without
 // asking this question would be a fix you cannot use.
 const name=el=>{if(!el)return 'nothing'
  const cls=String(el.className||'').trim().split(/\s+/).filter(Boolean).map(c=>'.'+c).join('')
  return el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+cls}
 const reach=sel=>{const el=document.querySelector(sel);if(!vis(el))return null
  const r=el.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2)
  const hit=document.elementFromPoint(x,y)
  return {at:[x,y],hit:name(hit),mine:!!hit&&(hit===el||el.contains(hit))}}
 return {
  vw:innerWidth,vh:innerHeight,body:document.body.className,
  font:getComputedStyle(document.getElementById('game')).fontSize,
  seen:got.map(g=>({s:g.s,x:Math.round(g.x),y:Math.round(g.y),w:Math.round(g.w),h:Math.round(g.h),
   off:g.x<-1||g.y<-1||g.r>innerWidth+1||g.b>innerHeight+1})),
  overlaps,
  act:half('#touch .act'),jump:half('#touch .jump'),hint:half('#tsteerHint'),
  reach:{act:reach('#touch .act'),jump:reach('#touch .jump')},
  halves:[...document.querySelectorAll('#tsteer .half')].filter(vis).map(h=>({side:h.dataset.side,...box(h)})),
  pads:[...document.querySelectorAll('#tfoot .pad')].filter(vis).map(p=>({id:p.id,...box(p)}))
 }`

phase='launching a headless browser'
const s=await serve()
const b=await open('about:blank',{w:390,h:844})
const lines=[]
try{
 // A PHONE BEFORE THE FIRST NAVIGATION, NOT AFTER - see the header. Emulation applied to a page that
 // has already run city/main.js is emulation applied too late.
 phase='turning the browser into a phone'
 const metrics=(w,h)=>b.send('Emulation.setDeviceMetricsOverride',
  {width:w,height:h,deviceScaleFactor:2,mobile:true})
 await metrics(390,844)
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 await b.send('Emulation.setUserAgentOverride',{userAgent:
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  +'Version/17.5 Mobile/15E148 Safari/604.1',platform:'iPhone'})
 if(!await b.eval(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  fail('headless Chrome did not take the phone emulation, so every measurement below would be of a '
   +'DESKTOP layout at phone dimensions - a different page with no pads, no steering halves and no '
   +'In/Out button, which would pass this check for ever. NOTHING WAS ASSERTED.')

 phase='loading the page'
 await b.send('Page.navigate',{url:s.url+'/index.html?seed=413&dev=1'})
 const up=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
 if(!up.ok)fail(up.explain()+(up.why==='said no'?' A HUD that is not built yet measures as perfect.':''))
 phase='clicking Play'
 await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 phase='waiting for the game to start'
 const ran=await until(()=>b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
  {ms:60000,what:'the game clock (__dev.g.t)'})
 if(!ran.ok)fail(ran.explain()+(ran.why==='said no'?' A paused game draws a perfect HUD.':''))

 // THE GAME MUST HAVE DECIDED FOR ITSELF THAT THIS IS A PHONE. This check never forces body.touch
 // on: if `isTouch` came out false the layout under the ruler is one no phone has ever seen.
 const cls=await b.eval('return document.body.className')
 if(!/\btouch\b/.test(cls))fail('the page did not set body.touch itself (className "'+cls+'"), so '
  +'`isTouch` in city/main.js came out FALSE and everything below would have measured a desktop '
  +'layout squeezed into a phone-shaped window. A desktop at 844x390 is not a landscape phone. '
  +'NOTHING WAS ASSERTED.')
 const pts=await b.eval('return navigator.maxTouchPoints')
 lines.push('the page put itself in touch mode on its own: body.className "'+cls+'", '
  +'navigator.maxTouchPoints '+pts+', (pointer:coarse) and (hover:none) both match')

 // SOMETHING UNDER THE CASH. The minimap is placed from the score block's REAL bottom edge, and the
 // block grows when a bonus line lands under the cash - which is the state the overlap appeared in.
 // Measuring with the block at its smallest would test the easy case and miss the fault entirely.
 // A MIN-HEIGHT, NOT A LINE OF TEXT. Writing "SMASHED +250" into #bonus works for one frame and
 // then the game's own HUD pass writes it back to empty, so the score block shrinks again and the
 // check races its own fixture. An inline min-height survives `put('bonus','')` - it is the same
 // geometry (a score block taller than it was when the page loaded) held still long enough to
 // measure, which is what a player gets for the second or two a bonus is on screen.
 
 lines.push('measured with a bonus line under the cash and no wanted level, identically at every '
  +'viewport - the point of this check is the difference between upright and sideways, which only '
  +'means anything if nothing else differs')

 const rows=[]
 // THE SAME HUD AT EVERY VIEWPORT, or this is not a comparison. Every fault here is "portrait does
 // X and landscape does Y", which is only an argument if the game is in the same state both times -
 // and it is not, by itself: the wanted-star row appears and grows the moment the police notice you,
 // and a check that happened to be wanted at 390x844 and clear at 844x390 would report the
 // difference as an orientation fault. So the heat is pinned off before every measurement, and the
 // bonus line under the cash is pinned ON (it is the state the minimap overlap appears in).
 //
 // NAMED RATHER THAN HIDDEN: the wanted-star row is therefore NOT in this census. Measured
 // separately, it is centred and it runs under the score block at 390 px wide - in portrait as well
 // as landscape - which is a narrow-screen fault of its own and not one this check is about.
 // ...and the "Boxed in!" / soaked bar is pinned ON for the same reason the bonus line is: it is a
 // bottom-centre alert that shares the corner with the button row, it appears only when the police
 // close in or you drive through water, and a check that happened to catch it at one viewport and
 // not another would read the difference as an orientation fault. Up at every viewport, in both
 // orientations, or the comparison is not one.
 const pin=async()=>b.eval(`const g=__dev.g
  g.level=0;g.heat=0;g.chopper=null;if(g.cops)g.cops.length=0;g.capture=0
  for(const q of g.players)q.capture=.5
  return 1`)
 const run=async(state,label,w,h)=>{
  phase='measuring the HUD at '+w+'x'+h+' '+state
  // THE SCORE BLOCK GROWS AFTER THE RESIZE, NEVER BEFORE IT - and this is the whole fixture.
  // placeMap() has always run on resize, so a check that grows the block and THEN resizes the window
  // proves nothing about the fault: the resize rescues it. Measured - with the ResizeObserver taken
  // back out of city/main.js this check stayed GREEN, because its own `new Event('resize')` was
  // doing the observer's job for it. So: shrink the block, resize, settle, and only then grow it,
  // with nothing following that can re-place the map except the observer itself.
  await metrics(w,h)
  await b.eval(`const el=document.getElementById('bonus');if(el){el.style.minHeight='0px';el.innerHTML=''}
   window.dispatchEvent(new Event('resize'));return 1`)
  await sleep(600)
  await pin()
  await b.eval(`const el=document.getElementById('bonus')
   if(el){el.style.minHeight='28px';el.innerHTML='<span>SMASHED</span><b>+250</b>'}
   return 1`)
  await sleep(600)
  await pin()
  const r=await b.eval(CENSUS)
  const where=label+' ('+w+'x'+h+'), '+state
  if(r.vw!==w||r.vh!==h)fail('asked for a '+w+'x'+h+' viewport and the page reports '+r.vw+'x'+r.vh
   +', so the media queries laying this HUD out are not the ones that phone gets')
  if(!/\btouch\b/.test(r.body))fail('at '+where+' the page has dropped out of touch mode (className "'
   +r.body+'") - nothing below was measured on a phone layout')
  if(r.seen.length<5)fail('at '+where+' the census found only '+r.seen.length+' pieces of HUD. A '
   +'census that finds nothing passes every assertion under it.')

  // 1. NOTHING FALLS OFF THE SCREEN.
  for(const e of r.seen)if(e.off)fail('at '+where+', '+e.s+' is off the edge of the screen: its box '
   +'is '+[e.x,e.y,e.w,e.h]+' on a '+w+'x'+h+' screen. Part of it cannot be seen at all.')

  // 2. NOTHING IS DRAWN ON TOP OF ANYTHING ELSE. This is the assertion that caught the In/Out button
  //    inside the speedometer and the minimap over the score.
  for(const o of r.overlaps){
   const name=x=>({'#status':'the speedometer strip','#touch .act':'In/Out','#touch .jump':'Jump',
    '#radarWrap':'the minimap','#points':'the score block','#tsteerHint':'the steering caption',
    '.tools':'the toolbar','#heat':'the clock and stars'})[x]||x
   fail('at '+where+', '+name(o.a)+' ('+o.a+') overlaps '+name(o.b)+' ('+o.b+') by '+o.ox+'x'+o.oy
    +' px - '+o.a+' is at '+o.rects[0]+' and '+o.b+' is at '+o.rects[1]+'. Two pieces of HUD drawn on '
    +'top of each other is exactly what "it looks glitchy" means when you are looking at the screen.')
  }

  // 3. THE BUTTON ROW STAYS IN THE CORNER YOUR THUMB IS IN, whichever way up the phone is. In
  //    landscape it drifted to the middle of the right-hand look pad.
  for(const [el,nm] of [[r.act,'In/Out'],[r.jump,'Jump']]){
   if(!el)continue
   const cx=(el.x+el.r)/2,cy=(el.y+el.b)/2
   if(cx<w*.5)fail('at '+where+', the '+nm+' button has drifted out of the right-hand corner: its '
    +'centre is at x '+Math.round(cx)+' on a '+w+' px wide screen. It is the button your right thumb '
    +'rests on, in both orientations.')
   // THE BUTTONS LIVE AT THE TOP NOW. This used to insist on the bottom corner, which was right
   // when the bottom of the screen was empty space; it is not any more. Robert: "there should be no
   // UI elements toward the bottom 60% of the screen". So the rule turns over - the top two fifths,
   // where tools/lowhud.mjs keeps everything else - and the x test above is untouched, because the
   // reason for it has not changed: it is still the button your right thumb rests on.
   if(cy>h*.40)fail('at '+where+', the '+nm+' button is '+Math.round(cy/h*100)+'% of the way DOWN '
    +'the screen (centre y '+Math.round(cy)+' of '+h+'). Nothing belongs in the bottom 60% of a '
    +'phone - that is where the thumbs are, and the whole screen is the control now.')
  }
  // ...and a thumb aimed at the middle of either one actually arrives there.
  for(const [k,nm] of [['act','In/Out'],['jump','Jump']]){
   const q=r.reach[k];if(!q)continue
   if(!q.mine)fail('at '+where+', a tap in the middle of the '+nm+' button ('+q.at+') does not reach '
    +'it: document.elementFromPoint returns '+q.hit+', which paints on top. The button is in the '
    +'right place and dead - moving a control somewhere a thumb cannot reach it is not a fix.')
  }
  // ...and BESIDE each other, not at opposite ends of the row. `#touch .jump{right:20vw}` is 78 px
  // from the right on a phone held upright and 169 px on the same phone sideways, which parked Jump
  // in the middle of the look pad with In/Out still in the corner. One button width of gap is the
  // most that is still "the button next to it".
  if(r.act&&r.jump){
   const gap=r.act.x-r.jump.r
   if(gap<0||gap>40)fail('at '+where+', Jump is not beside In/Out: there are '+Math.round(gap)
    +' px between them (Jump ends at x '+Math.round(r.jump.r)+', In/Out starts at '+Math.round(r.act.x)
    +'). They are one row of two buttons under one thumb, not two controls at opposite ends of it.')
  }
  // ...and the two of them stay on the SAME LINE when both are up, as they are in portrait.
  if(r.act&&r.jump&&Math.abs(r.act.b-r.jump.b)>4)
   fail('at '+where+', Jump and In/Out are not on the same line: Jump\'s bottom edge is at '
    +Math.round(r.jump.b)+' and In/Out\'s at '+Math.round(r.act.b)+', '
    +Math.round(Math.abs(r.act.b-r.jump.b))+' px apart. They sit side by side in portrait and must '
    +'not come apart when the phone is turned.')

  // 4. THE STEERING CAPTION IS A CAPTION AT THE BOTTOM, not a sticker over the car. In landscape it
  //    was at 228 of 390 - the exact middle of the screen.
  if(r.hint){
   const cy=(r.hint.y+r.hint.b)/2
   // A QUARTER OF THE WAY UP. Measured: before this work the caption sat 15% up a 390x844 phone and
   // 35% up the same phone turned over - 25% is the line between a caption and a sticker over the
   // car, and the rule that puts it there now reads 6% / 7% / 14% across the three handsets.
   // ...and the caption follows the controls it describes, for the same reason. It was pinned along
   // the bottom so it would not be printed across the car; the top two fifths keep it off the car
   // just as well, and keep it out from under the thumbs.
   if(cy>h*.40)fail('at '+where+', the steering caption is '+Math.round(cy/h*100)+'% of the way '
    +'DOWN the screen (centre y '+Math.round(cy)+' of '+h+'). It belongs with the rest of the HUD '
    +'in the top two fifths, clear of the car and clear of the thumbs.')
  }

  // 5. A FIX THAT MOVES THINGS MUST NOT SHRINK WHAT YOU STEER WITH. Same guard tools/thumbreach.mjs
  //    puts on the portrait layout, asked of both orientations.
  // IT IS THE SAME CONTROL IN BOTH STATES NOW, so there is no longer a branch here. This used to ask
  // for two steering halves while driving and two thumb pads on foot; the pads are gone - a phone
  // runs you and the halves turn you, and there is no firing at all - so both states want the same
  // two halves, as wide and as tall as they ever were.
  if(r.halves.length!==2)fail('at '+where+' there are '+r.halves.length+' steering halves, not 2')
  for(const hf of r.halves){
   if(hf.w<w*.4)fail('at '+where+' the '+hf.side+' half is only '
    +Math.round(hf.w/w*100)+'% of the screen wide')
   if(hf.h<h*.5)fail('at '+where+' the '+hf.side+' half is only '
    +Math.round(hf.h/h*100)+'% of the screen tall ('+Math.round(hf.h)+' px of '+h+')')
  }
  if(r.pads.length)fail('at '+where+' the old thumb pads are back on screen ('+r.pads.length
   +' of them). A pad laid over a screen half swallows its touches, which is the fault that cost a '
   +'session the day the In/Out button stopped working in a boat.')
  rows.push('  '+where+': '+r.seen.length+' pieces of HUD, font '+r.font+', none overlapping, none off the edge')
  return r
 }

 let sawCapture=0
 for(const [label,w,h] of PHONES)sawCapture+=(await run('driving',label,w,h)).seen.some(e=>e.s==='#capture')?1:0

 phase='getting out of the car'
 await metrics(390,844);await sleep(400)
 await b.eval(`for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));return 1`)
 const walking=await until(()=>b.probe('return !!(__dev.g.players[0]&&__dev.g.players[0].walker)'),
  {ms:10000,what:'the player on foot after pressing E'})
 if(!walking.ok)fail(walking.explain()+(walking.why==='said no'
  ? ' The on-foot HUD was never shown, so half of this check did not run.':''))
 await sleep(800)
 for(const [label,w,h] of PHONES)sawCapture+=(await run('on foot',label,w,h)).seen.some(e=>e.s==='#capture')?1:0
 // A FIXTURE THAT STOPPED WORKING IS A CHECK THAT STOPPED CHECKING. If the alert never came up, the
 // assertions about it measured nothing and said so with a pass.
 if(sawCapture<PHONES.length*2)fail('the "Boxed in!" bar was only on screen at '+sawCapture+' of the '
  +(PHONES.length*2)+' measurements, so its position was not tested at the rest. The fixture that '
  +'raises it (q.capture) no longer does - fix the fixture, do not read this as a pass.')

 // 6. THE SPLIT-SCREEN CHOOSER, WHICH A LANDSCAPE PHONE INVERTS. views() in city/main.js splits the
 //    screen the LONG way: across on a tall screen, down the middle on a wide one. Turning the phone
 //    turns `H>W*1.05` over, so this asks the real canvas what it drew rather than reading the test.
 phase='starting a second player'
 await b.eval(`SC.prefs.players=2;SC.prefs.p2cpu=false;SC.pause&&0;return 1`)
 await b.eval(`location.reload();return 1`).catch(()=>{})
 await sleep(1500)
 const up2=await until(()=>b.probe('!!window.SC'),{ms:120000,what:'window.SC after the reload'})
 if(!up2.ok)fail(up2.explain())
 await b.eval(`SC.prefs.players=2;SC.prefs.p2cpu=false;SC.crewGo();return 1`)
 const two=await until(()=>b.probe('return !!(window.__dev&&__dev.g&&__dev.g.players&&__dev.g.players.length===2&&__dev.g.t>0.2)'),
  {ms:60000,what:'two players in the game'})
 if(!two.ok)fail(two.explain()+' The split-screen half of this check did not run.')
 for(const [label,w,h] of [['a 2020s phone',390,844],['a 2020s phone, sideways',844,390]]){
  phase='measuring the split screen at '+w+'x'+h
  await metrics(w,h);await b.eval(`window.dispatchEvent(new Event('resize'));return 1`);await sleep(900)
  // THE GAME'S OWN CHOOSER, not a copy of its rule. city/main.js exports views() on window.SC for
  // exactly this: a check that re-implements `H>W*1.05` can only ever drift away from the thing it
  // is checking. The rectangles are in CANVAS pixels (city.w/city.h include the device ratio), so
  // they are compared against the canvas rather than against the viewport.
  const v=await b.eval(`const c=SC.city,vs=SC.views()
   return {n:vs.length,w:c.w,h:c.h,rects:vs.map(q=>[Math.round(q.x0),Math.round(q.y0),Math.round(q.w),Math.round(q.h)])}`)
  const got=v.rects
  if(!got||got.length!==2)fail('at '+label+' ('+w+'x'+h+') views() reports '+(got?got.length:0)
   +' views, not 2 - nothing was measured about the layout chooser')
  const sideBySide=got.every(q=>Math.abs(q[2]-v.w/2)<=2&&Math.abs(q[3]-v.h)<=2)
  const stacked=got.every(q=>Math.abs(q[3]-v.h/2)<=2&&Math.abs(q[2]-v.w)<=2)
  const wide=w>h
  if(wide&&!sideBySide)fail('on '+label+' ('+w+'x'+h+') the split screen stacked the two views one '
   +'above the other: '+JSON.stringify(got)+' on a '+v.w+'x'+v.h+' canvas. On a screen wider than it '
   +'is tall each half must be half the WIDTH, or both players get a letterbox slot.')
  if(!wide&&!stacked)fail('on '+label+' ('+w+'x'+h+') the split screen put the two views side by '
   +'side: '+JSON.stringify(got)+' on a '+v.w+'x'+v.h+' canvas. On a tall screen they stack.')
  lines.push('  split screen on '+label+' ('+w+'x'+h+'): '+(wide?'side by side':'stacked')
   +', '+JSON.stringify(got)+' - the long way, as it should be')
 }

 // THE WANTED-STAR ROW, MEASURED ON ITS OWN. It is kept out of the census above on purpose - see
 // the note there - because it appears and grows when the police notice you, and a row present at
 // one viewport and absent at another reads as an orientation fault when it is nothing of the kind.
 // But "not part of the comparison" is not the same as "not checked": it is centred while the score
 // block is left-aligned, so on a narrow screen the stars were drawn over the score, in portrait and
 // landscape alike. This pins the police ON at the narrowest handset and asks that one question.
 phase='measuring the wanted-star row against the score block'
 {
  for(const [w,h] of [[390,844],[844,390],[375,667]]){
   await metrics(w,h)
   await b.eval(`const g=__dev.g
    g.level=4;g.heat=70
    for(let n=0;n<6;n++)await new Promise(r=>requestAnimationFrame(r))
    return 1`)
   const hit=await b.eval(`
    const box=i=>{const e=document.querySelector(i);if(!e)return null
     const r=e.getBoundingClientRect();return r.width>1&&r.height>1?{x:r.left,y:r.top,w:r.width,h:r.height}:null}
    const a=box('#heat'),c=box('#points')
    if(!a||!c)return {skip:!a?'no star row on screen':'no score block on screen'}
    const ox=Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x)
    const oy=Math.min(a.y+a.h,c.y+c.h)-Math.max(a.y,c.y)
    return {ox:Math.round(ox),oy:Math.round(oy),heat:[Math.round(a.x),Math.round(a.y),Math.round(a.w),Math.round(a.h)],
     pts:[Math.round(c.x),Math.round(c.y),Math.round(c.w),Math.round(c.h)]}`)
   if(hit.skip){lines.push('  wanted stars at '+w+'x'+h+': '+hit.skip+' - not asked');continue}
   if(hit.ox>0&&hit.oy>0)fail('at '+w+'x'+h+' with four stars up, the wanted-star row overlaps the '
    +'score block by '+hit.ox+'x'+hit.oy+' px (stars '+JSON.stringify(hit.heat)+', score '
    +JSON.stringify(hit.pts)+'). The row is centred and the score block is left-aligned, so on a '
    +'narrow screen they share the top of the picture - it has to clear whatever the score block '
    +'actually is, which main.js hudTop() measures because a bonus line growing is not a resize.')
   lines.push('  wanted stars at '+w+'x'+h+': clear of the score block')
  }
  await b.eval(`const g=__dev.g;g.level=0;g.heat=0;if(g.cops)g.cops.length=0;return 1`)
 }

 if(b.errors.length)fail('the page threw while this ran, so the HUD it measured may not be the one a '
  +'player gets: '+b.errors[0])

 console.log('sideways: '+PHONES.length+' phone viewports - three handsets, each one upright and on '
  +'its side - in both states, measured in pixels in the real page')
 for(const l of lines)console.log('  '+l)
 for(const r of rows)console.log(r)
}catch(e){
 if(e&&e.cdpNoAnswer)console.error('FAIL: '+e.message+' (phase: '+phase+')')
 else console.error('FAIL: '+(e&&e.stack||e))
 process.exitCode=1
}finally{clearTimeout(watchdog);await b.close();s.srv.close()}
