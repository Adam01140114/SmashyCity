// TWO THINGS ROBERT ASKED FOR ON THE SAME SCREEN, BOTH MEASURED IN THE REAL PAGE.
//
// 1. THE START SCREEN WITH TWO OR MORE PLAYERS. "when playing with 2 or more players, get rid of the
//    'CAR COLLECTION ...' thing and just integrate it into where we show the cars here". With two
//    players every car was listed THREE times - once in #collection's grid and once in each seat's
//    .rides - which is the busy screen he was looking at. So the panel goes with 2+ players and
//    everything it was the ONLY source of moves into the seat. Deleting a panel is easy; the failure
//    mode is deleting the information with it, so this asks, of the live DOM, whether each of those
//    four things is still reachable from a seat: the PRICE of a car you do not own, the BUY control,
//    the SPEC line, and WHICH car this player is driving.
//
// 2. THE REGION NAME UNDER THE MINIMAP. "put the name of the location fully below the minimap instead
//    of clipping the bottom of it." The label was position:absolute at bottom:-.94em, hanging outside
//    the wrap's own box: the wrap's height was the circle's height, the wrap is pinned by `bottom`, so
//    the pill stuck out past the bottom of the screen and the screen edge cut it off.
//
// WHY THIS IS A BROWSER CHECK AND NOT A GREP. Both faults ARE correct-looking CSS. `bottom:-.94em`
// reads perfectly well; whether it puts the pill on screen depends on layout, on which `em` resolves
// against which font-size, on four media queries and on a body class. `display:none` on a panel reads
// perfectly well too; whether the information survived depends on what the other elements now say.
// There is one instrument for either question - ask the browser for the rendered rectangle and the
// rendered text - so every assertion below is getBoundingClientRect() or textContent, never CSS text.
//
// MUTATION TESTED (AUDIT.md "Mutate a copy, never the tree"), in an rsync'd copy:
//   * `bottom:-.94em` put back on `.radarWrap span`  -> the label half goes red naming the overflow in px
//   * `#crew:not(.solo) #collection{display:none}` taken back out -> the merge half goes red naming
//     the panel that is on screen next to the seats
import {open,serve,sleep,until,noAnswer} from './cdp.mjs'

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
// the longest name the game ever puts in that pill (game.js sets 'Twin Tides Bridge' on the sound
// crossing; breakwater.js 'Headland tunnel'; world.js 'Chocolate river'). A label check that only ever
// sees 'Lake' is a label check that has not been run.
const LONGEST='Twin Tides Bridge'

// A WATCHDOG, BECAUSE `b.eval` CAN WAIT FOR EVER. It is a Runtime.evaluate with awaitPromise and
// nothing in cdp.mjs times it out; suite.sh runs its checks under xargs with no timeout either, so one
// wedged renderer holds everything open. `timeout` does not exist on this Mac, so the check carries its
// own. When it fires it says NOTHING WAS ASSERTED - that is a different sentence from "the screen is
// wrong", and conflating the two is how a check starts lying.
let phase='starting up'
const watchdog=setTimeout(()=>{
 console.error('FAIL: gave up after 9 minutes while '+phase+'. The browser never got far enough to '
  +'measure anything, so NOTHING was asserted - read this as "could not run", not as "the start screen '
  +'or the HUD is wrong". It is usually a machine with too many headless browsers on it: '
  +'`ps -eo pid,ppid,args | grep sc-cdp` and look for browsers whose script is gone.')
 process.exit(1)
},9*60*1000)
watchdog.unref?.()

// ---------------------------------------------------------------- what the start screen is showing
// Rendered geometry and rendered text, per seat. `shown` is deliberately about the BOX and not about
// the style: an element is on screen if it has area and an offsetParent, which is true however it was
// hidden - display:none, visibility, hidden, a zero-height parent, or being scrolled out of a clipped
// ancestor. A check that asked `getComputedStyle(x).display` would pass on a panel pushed off screen.
const SCREEN=`
 const area=el=>{if(!el)return null
  const r=el.getBoundingClientRect()
  return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),
   shown:r.width>1&&r.height>1&&!!el.offsetParent}}
 const txt=el=>el?(el.textContent||'').replace(/\\s+/g,' ').trim():null
 const seat=s=>{
  const tiles=[...s.querySelectorAll('.rides button')].map(b=>({
   name:(b.childNodes[1]&&b.childNodes[1].textContent||'').trim(),
   state:txt(b.querySelector('small')),
   pressed:b.getAttribute('aria-pressed')==='true',
   locked:b.classList.contains('locked'),disabled:!!b.disabled,area:area(b)}))
  const buy=s.querySelector('.rbuy')
  return {id:s.id,shown:!s.hidden&&!!s.offsetParent,
   ridesShown:!!area(s.querySelector('.rides'))&&area(s.querySelector('.rides')).shown,
   tiles,name:txt(s.querySelector('.rname')),spec:txt(s.querySelector('.rspec')),
   tip:txt(s.querySelector('.rtip')),buy:txt(buy),buyDisabled:!!(buy&&buy.disabled),buyArea:area(buy)}
 }
 const coll=document.getElementById('collection')
 return {
  collection:area(coll),collectionText:txt(coll&&coll.querySelector('.collectionTop')),
  catalogTiles:document.querySelectorAll('#catalog button').length,
  collectShown:(a=>a&&a.shown)(area(document.getElementById('collect'))),
  purse:(()=>{const p=document.getElementById('purse');return {text:txt(p),area:area(p)}})(),
  seats:[...document.querySelectorAll('#seats .seat')].map(seat),
  solo:document.getElementById('crew').classList.contains('solo'),
  players:window.SC?SC.prefs.players:null,vw:innerWidth,vh:innerHeight}`

// ---------------------------------------------------------------- where the region label really is
// Every radar on screen (split screen clones the wrap, so there can be four), each with the circle's
// rectangle and the label's, and whether the label's own text fits inside its own box.
const LABEL=`
 const out=[]
 for(const w of document.querySelectorAll('.radarWrap')){
  if(w.hidden||!w.offsetParent)continue
  const cv=w.querySelector('canvas'),sp=w.querySelector('span')
  if(!cv||!sp)continue
  const c=cv.getBoundingClientRect(),s=sp.getBoundingClientRect()
  const cs=getComputedStyle(sp)
  out.push({id:w.id,text:(sp.textContent||'').trim(),
   canvas:{x:Math.round(c.left),y:Math.round(c.top),w:Math.round(c.width),h:Math.round(c.height),bottom:Math.round(c.bottom)},
   label:{x:Math.round(s.left),y:Math.round(s.top),w:Math.round(s.width),h:Math.round(s.height),
    right:Math.round(s.right),bottom:Math.round(s.bottom)},
   clipped:sp.scrollWidth>sp.clientWidth+1,
   scroll:[sp.scrollWidth,sp.clientWidth],
   position:cs.position,
   wrap:(r=>({x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),bottom:Math.round(r.bottom)}))(w.getBoundingClientRect())})
 }
 return {wraps:out,vw:innerWidth,vh:innerHeight,body:document.body.className}`

phase='launching a headless browser'
const s=await serve()
const b=await open('about:blank',{w:430,h:932})
const notes=[],lines=[]
// EVERY EVALUATE GETS ITS OWN GUARD, not just the whole run. The watchdog above is the backstop, but
// the first run of this check on a machine at load 48 spent the entire nine minutes asleep inside ONE
// `b.eval('!!window.SC')`: cdp.mjs's eval is a Runtime.evaluate with awaitPromise, so a renderer that
// wedges never resolves AND never rejects, and the `for(...){await ev(...).catch(...)}` polling
// loop every check in here uses cannot poll - it is stuck on iteration one. A guard turns that into a
// rejection the loop can retry, so a browser that is merely slow recovers in seconds and only a
// browser that is truly gone reaches the nine-minute watchdog.
// THE GUARD NOW LIVES IN cdp.mjs, where every call gets it - this local race only ever covered
// b.eval, which left Page.navigate, Emulation.setDeviceMetricsOverride and Page.captureScreenshot
// (all of them used below) free to hang. Kept as a one-liner so the twenty-odd call sites and their
// explicit budgets read exactly as before, and so a timeout here is now a CdpTimeout that
// noAnswer() recognises rather than a plain Error indistinguishable from a page fault.
const ev=(expr,ms=60000)=>b.eval(expr,{timeoutMs:ms})
try{
 // A PHONE BEFORE THE FIRST NAVIGATION. `isTouch` in city/main.js is computed once as the module
 // loads, so emulation applied after the page is up has already answered "laptop" and the game never
 // chooses its own phone layout. (tools/thumbreach.mjs learned this the hard way; same method here.)
 phase='turning the browser into a phone'
 const metrics=(w,h,mobile=true)=>b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile})
 await metrics(390,844)
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 if(!await ev(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  fail('headless Chrome did not take the phone emulation, so every phone measurement below would have '
   +'been of a desktop layout. Nothing was asserted.')
 phase='loading the page'
 await b.send('Page.navigate',{url:s.url+'/index.html?seed=413&dev=1&nocloud=1'})
 let up=false
 // bounded by the CLOCK, not by a count of tries: with a guard on each eval a wedged renderer rejects
 // every 10 s instead of hanging, so a loop of 480 tries would run for an hour and reach the watchdog
 // with its vaguer message rather than the exact one below.
 const upR=await until(()=>b.probe('!!window.SC'),{ms:150000,what:'window.SC'})
 up=upR.ok
 if(!up)fail(upR.explain()+(upR.why==='said no'
  ? ' A start screen that is not built yet measures as perfect, so nothing was asserted. On a machine '
    +"carrying other agents' browsers this is what it looks like: check the load before reading it as "
    +'a page fault.':''))

 // the crew screen opens itself at load (main.js: `if(!picked)pick()`); make sure it really is open,
 // because every assertion in part one is about what that dialog is showing
 phase='opening the crew screen'
 await until(()=>b.probe("return document.getElementById('crew').open"),{ms:10000,what:'the crew screen'})
 if(!await ev(`return document.getElementById('crew').open`))
  fail('the crew screen never opened, so nothing about the start screen was measured at all.')

 const who=async label=>{
  const ok=await ev(`const b=[...document.querySelectorAll('#who button')].find(x=>x.textContent.trim()==='${label}')
   if(!b)return 0
   b.click();return 1`)
  if(!ok)fail('there is no "'+label+'" button in #who, so this check could not reach that mode and '
   +'asserted nothing about it')
  await sleep(350)
 }

 // ============================================================ PART ONE: the merge
 let checked=0
 const merge=async(w,h,label)=>{
  phase='measuring the start screen at '+w+'x'+h
  await metrics(w,h);await sleep(350)

  // --- SOLO keeps the panel, and the seat's own list is what hides there ------------------------
  await who('Solo')
  let r=await ev(SCREEN)
  if(r.vw!==w)fail('asked for a '+w+' px viewport and the page reports '+r.vw+' px, so the media '
   +'queries laying this screen out are not the ones a '+w+' px screen gets')
  if(!r.solo)fail('clicking Solo did not put #crew into the solo state ('+r.players+' players) - the '
   +'two halves of this check would then both be measuring the same mode')
  if(!r.collection||!r.collection.shown)
   fail('at '+w+'x'+h+' SOLO the CAR COLLECTION panel is NOT on screen (rect '+JSON.stringify(r.collection)
    +'). Solo has one seat and its .rides row is hidden there, so the panel is the only place in the '
    +'whole game to browse the catalogue and buy a car. Robert asked for it gone from the 2+ player '
    +'screen, not from the game.')
  if(!r.catalogTiles)fail('at '+w+'x'+h+' SOLO the catalogue grid has no tiles in it, so "the panel is '
   +'shown" was asserted against an empty box')
  if(r.seats[0].ridesShown)fail('at '+w+'x'+h+' SOLO the seat is ALSO showing its own 41-car list next '
   +'to the panel - that is the duplication this change exists to remove, in the one mode that is '
   +'supposed to keep the panel')
  checked++

  // --- TWO PLAYERS: the panel goes, and every piece of it is reachable from a seat -------------
  await who('2 players')
  r=await ev(SCREEN)
  if(r.solo||r.players!==2)fail('clicking "2 players" did not get to two players (solo='+r.solo+', '
   +'players='+r.players+'), so nothing below was measured in the mode Robert is describing')
  if(r.collection&&r.collection.shown)
   fail('at '+w+'x'+h+' with TWO PLAYERS the CAR COLLECTION panel is still on screen - rect '
    +JSON.stringify(r.collection)+', heading "'+r.collectionText+'". Robert: "get rid of the CAR '
    +'COLLECTION thing and just integrate it into where we show the cars here". With it on screen the '
    +'catalogue is listed three times: once here and once in each seat.')
  const seats=r.seats.filter(x=>x.shown)
  if(seats.length!==2)fail('at '+w+'x'+h+' with two players '+seats.length+' seats are on screen, not 2 '
   +'- the assertions below would be about the wrong number of players')

  for(const st of seats){
   if(!st.ridesShown||!st.tiles.length)
    fail('at '+w+'x'+h+', '+st.id+' has no visible car list of its own ('+st.tiles.length+' tiles). The '
     +'panel has been taken away and nothing replaced it: this player cannot choose a car at all.')
   // WHICH CAR IS THIS PLAYER DRIVING - exactly one tile, and it says so in words as well as colour
   const driving=st.tiles.filter(t=>t.pressed)
   if(driving.length!==1)fail('at '+w+'x'+h+', '+st.id+' marks '+driving.length+' cars as the one it is '
    +'driving, not 1. The panel used to be the only thing that said "✓ Driving"; if a seat cannot show '
    +'which car it has, the merge lost it.')
   if(!/driving/i.test(driving[0].state||''))
    fail('at '+w+'x'+h+', '+st.id+'\'s selected car "'+driving[0].name+'" is marked only by a border, '
     +'its state line reads "'+driving[0].state+'". "✓ Driving" was words in the panel and must stay '
     +'words - a border colour is not readable information.')
   // OWNED vs LEGEND vs A PRICE, on the tile, because a bare name cannot tell you Thunder costs $220
   const unowned=st.tiles.filter(t=>t.locked)
   if(!unowned.length)fail('at '+w+'x'+h+', '+st.id+' shows every car as owned, so the price and buy '
    +'assertions below had nothing to test. A profile that owns the whole garage cannot check this.')
   const priced=unowned.filter(t=>/^\$\d/.test(t.state||'')||/legend/i.test(t.state||''))
   if(priced.length!==unowned.length)
    fail('at '+w+'x'+h+', '+(unowned.length-priced.length)+' of '+unowned.length+' cars this player does '
     +'NOT own carry no price and no "Legend" on the tile - e.g. "'+(unowned.find(t=>!/^\$\d/.test(t.state||'')&&!/legend/i.test(t.state||''))||{}).name
     +'" reads "'+(unowned.find(t=>!/^\$\d/.test(t.state||'')&&!/legend/i.test(t.state||''))||{}).state+'". '
     +'The panel showed the price of every car; a seat list of bare names has lost it.')
   // THE SPEC LINE and the hint
   if(!st.spec||!/mph/.test(st.spec))
    fail('at '+w+'x'+h+', '+st.id+' has no spec line for the car it is showing (got "'+st.spec+'"). The '
     +'panel\'s was "Top speed · RWD · Playful · 116 mph" and nothing else in the game says it.')
   if(!st.name)fail('at '+w+'x'+h+', '+st.id+' does not name the car it is showing the spec for')
   if(!st.tip)fail('at '+w+'x'+h+', '+st.id+' has no hint line - the panel\'s #carHint is where the '
    +'handbrake tip and "how to get this car" lived')
   checked++
  }

  // --- THE PRICE AND THE BUY CONTROL, by pressing a car this player does not own ----------------
  // Pressing an unowned tile was a dead action while the panel existed, because the panel was where
  // you looked at a car you could not afford. If it is still dead, the buy control is unreachable.
  for(const idx of [0,1]){
   const target=r.seats[idx].tiles.find(t=>t.locked&&/^\$\d/.test(t.state||''))
   if(!target){notes.push('seat '+idx+' had no unowned, priced car to press');continue}
   phase='pressing an unowned car in seat '+idx+' at '+w+'x'+h
   const pressed=await ev(`const s=document.getElementById('seat${idx}')
    const b=[...s.querySelectorAll('.rides button')].find(x=>(x.childNodes[1]&&x.childNodes[1].textContent||'').trim()===${JSON.stringify(target.name)})
    if(!b)return 'no such tile'
    if(b.disabled)return 'the tile is disabled'
    b.click();return 'ok'`)
   if(pressed!=='ok')
    fail('at '+w+'x'+h+', pressing "'+target.name+'" (a car seat'+idx+' does not own, '+target.state+') '
     +'did nothing: '+pressed+'. Pressing a car you do not own is the only way left to see its price, '
     +'its spec and the Buy button now the panel is gone - a dead tile means player '+(idx+1)+' cannot '
     +'find out what it costs or buy it.')
   await sleep(250)
   const after=(await ev(SCREEN)).seats[idx]
   if(after.name!==target.name)
    fail('at '+w+'x'+h+', pressing "'+target.name+'" in seat'+idx+' left the seat showing "'+after.name
     +'" instead, so a player cannot inspect a car they do not own')
   if(!after.spec||!/mph/.test(after.spec))
    fail('at '+w+'x'+h+', seat'+idx+' shows no spec for "'+target.name+'" after pressing it (got "'
     +after.spec+'")')
   if(!after.buy||!/\$\d/.test(after.buy))
    fail('at '+w+'x'+h+', seat'+idx+'\'s buy control reads "'+after.buy+'" for a car this player does '
     +'not own - it must carry the price ("Buy · $220" or "Need $N"). The panel\'s #collect did, and '
     +'without it the price is nowhere on the screen.')
   if(!after.buyArea||!after.buyArea.shown)
    fail('at '+w+'x'+h+', seat'+idx+'\'s buy control is not on screen at all (rect '
     +JSON.stringify(after.buyArea)+'), so there is no way to buy a car with two players')
   if(after.buyArea.x<0||after.buyArea.y<0||after.buyArea.x+after.buyArea.w>w)
    fail('at '+w+'x'+h+', seat'+idx+'\'s buy control is off the side of the screen: rect '
     +JSON.stringify(after.buyArea)+' on a '+w+'x'+h+' viewport')
   checked++
   lines.push('  '+w+'x'+h+' seat'+idx+': pressed "'+target.name+'" ('+target.state+') -> "'+after.name
    +'", "'+after.spec+'", button "'+after.buy+'"')
  }

  // --- THE COUNT AND THE NEXT REWARD, which belong to the screen and not to one seat ------------
  const p=(await ev(SCREEN)).purse
  if(!p.area||!p.area.shown)fail('at '+w+'x'+h+' with two players nothing on screen carries the "21 / 41" '
   +'count the panel\'s header carried, or the next cash reward #nextRide carried (#purse rect '
   +JSON.stringify(p.area)+')')
  if(!/\d+\s*\/\s*\d+/.test(p.text||''))
   fail('at '+w+'x'+h+' the shared line reads "'+p.text+'", with no "N / M" car count in it')
  if(!/reward|earn/i.test(p.text||''))
   fail('at '+w+'x'+h+' the shared line reads "'+p.text+'", with nothing about the next cash reward - '
    +'"Earn $X more for the Nova" / "all cash rewards collected" was #nextRide and lived only there')
  checked++
  lines.push('  '+w+'x'+h+' shared line: "'+p.text+'"')
  return p
 }

 await merge(390,844,'a phone')
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:false})
 await metrics(1280,800,false)
 await merge(1280,800,'desktop')

 // ============================================================ PART TWO: the region label
 // Back to a phone, then start the game the way a player does.
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 await metrics(390,844)
 phase='clicking Play'
 await ev(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 phase='waiting for the game to start'
 let ran=false
 for(const end=Date.now()+60000;Date.now()<end;){await sleep(250);if(await ev('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)',10000).catch(()=>false)){ran=true;break}}
 if(!ran)fail('the game never started: __dev.g.t stayed at 0 after 60 s, so the HUD was never drawn and '
  +'the region label was never measured. Nothing was asserted about it.')
 await sleep(800)

 let labels=0
 const region=async(w,h,state)=>{
  phase='measuring the region label at '+w+'x'+h+' '+state
  await metrics(w,h);await sleep(500)
  // the game's own current region first, then the longest name it can ever put there. Both are set and
  // measured inside one evaluate so no frame of the HUD loop can overwrite the text between the two.
  for(const [nameFor,force] of [['the game\'s own region',null],['the longest region name there is',LONGEST]]){
   const r=await ev((force?`for(const sp of document.querySelectorAll('.radarWrap span'))sp.textContent=${JSON.stringify(force)}\n`:'')+LABEL)
   if(!r.wraps.length)fail('at '+w+'x'+h+' '+state+' there is no radar on screen at all, so every '
    +'assertion about the label under it measured nothing')
   for(const x of r.wraps){
    labels++
    if(!x.text)fail('at '+w+'x'+h+' '+state+', '+(x.id||'the radar')+' has an EMPTY region label. An '
     +'empty pill is a zero-size box that sits inside the viewport and above nothing - it passes every '
     +'assertion below while telling the player nothing.')
    // FULLY ON SCREEN. This is the bug: the pill hung below the wrap's own box and the screen edge
    // cut it off. `bottom` is the number Robert could see was wrong.
    if(x.label.bottom>h)fail('at '+w+'x'+h+' '+state+' the region label "'+x.text+'" runs '
     +(x.label.bottom-h)+' px off the BOTTOM of the screen (its box is '+JSON.stringify(x.label)
     +' on a '+w+'x'+h+' viewport, position:'+x.position+'). That is exactly what Robert reported: '
     +'"put the name of the location fully below the minimap instead of clipping the bottom of it".')
    if(x.label.y<0)fail('at '+w+'x'+h+' '+state+' the region label "'+x.text+'" runs '+(-x.label.y)
     +' px off the TOP of the screen: '+JSON.stringify(x.label))
    if(x.label.x<0)fail('at '+w+'x'+h+' '+state+' the region label "'+x.text+'" runs '+(-x.label.x)
     +' px off the LEFT of the screen: '+JSON.stringify(x.label)+'. The pill is centred under a narrow '
     +'circle sitting near the left edge, so a long name is the case that goes off the side.')
    if(x.label.right>w)fail('at '+w+'x'+h+' '+state+' the region label "'+x.text+'" runs '
     +(x.label.right-w)+' px off the RIGHT of the screen: '+JSON.stringify(x.label))
    // FULLY BELOW THE CIRCLE, not over it. A flex column cannot overlap itself, which is the point of
    // making the label a flow item - so this going red means it has been taken out of flow again.
    if(x.label.y<x.canvas.bottom-1)fail('at '+w+'x'+h+' '+state+' the region label "'+x.text+'" overlaps '
     +'the radar circle by '+(x.canvas.bottom-x.label.y)+' px: the label starts at y='+x.label.y
     +' and the circle ends at y='+x.canvas.bottom+'. Robert asked for the name to be fully BELOW the '
     +'minimap.')
    // and the label is part of the wrap's box, which is what keeps it on screen in the first place
    if(x.label.bottom>x.wrap.bottom+1)fail('at '+w+'x'+h+' '+state+' the region label hangs '
     +(x.label.bottom-x.wrap.bottom)+' px below .radarWrap\'s own box (label '+JSON.stringify(x.label)
     +', wrap '+JSON.stringify(x.wrap)+'). The wrap is pinned by `bottom`, so anything outside its box '
     +'is positioned relative to nothing the layout knows about - put it back in the flex column.')
    // not clipped, which would be "on screen" in the letter and not in the spirit
    if(x.clipped)fail('at '+w+'x'+h+' '+state+' the region label "'+x.text+'" is cut off inside its own '
     +'pill: it needs '+x.scroll[0]+' px and has '+x.scroll[1]+'. '+nameFor+' does not fit - a place '
     +'name with an ellipsis through it is not "fully below the minimap" either.')
   }
   if(force&&!r.wraps.every(x=>x.text===force))
    notes.push('the HUD loop rewrote the forced label during the '+w+'x'+h+' '+state+' measurement, so '
     +'the long-name case was measured on "'+r.wraps[0].text+'"')
   // body.className goes in the line because `body.touch:not(.driving)` is what lifts the radar clear
   // of the on-foot sticks: without it in the output, two identical rectangles for "driving" and "on
   // foot" look like a measurement and might only mean the state never changed.
   lines.push('  '+w+'x'+h+' '+state+' [body: '+(r.body||'(none)')+'], '+nameFor+': "'+r.wraps[0].text
    +'" at '+JSON.stringify(r.wraps[0].label)+', circle ends y='+r.wraps[0].canvas.bottom+', '
    +r.wraps.length+' radar(s), screen '+w+'x'+h)
  }
 }

 const cls=await ev('return document.body.className')
 if(!/\btouch\b/.test(cls))notes.push('the page did not set body.touch itself (className "'+cls+'") - '
  +'the phone geometry below is still measured, but `isTouch` in city/main.js is not being exercised')
 await region(390,844,'driving')

 // ON FOOT: body.touch:not(.driving) lifts the whole radar above the on-screen sticks, which is a
 // different `bottom` and therefore a different answer. Press E, the way a player does.
 phase='getting out of the car'
 await ev(`for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));return 1`)
 const walkR=await until(()=>b.probe('return !!(window.__dev&&__dev.g&&__dev.g.players&&__dev.g.players[0]&&__dev.g.players[0].walker)'),
  {ms:6000,what:'the player on foot after pressing E'})
 const walking=walkR.ok
 if(!walking)fail((walkR.why==='no answer'?walkR.explain()+' ':'')
  +'pressing E did not get the player out of the car in 6 s, so the on-foot HUD - where '
  +'the radar is lifted clear of the sticks, a different `bottom` and a different answer - was never '
  +'measured. This check refuses to report a pass on the driving layout alone.')
 await sleep(700)
 await region(390,844,'on foot')
 // landscape: the one breakpoint where the circle is narrowest relative to the label
 await region(844,390,'on foot, landscape')

 // AND DESKTOP, FROM A FRESH LOAD. Turning the emulation off is not enough: `isTouch` in city/main.js
 // is computed once as the module loads, so `body.touch` stays on the <body> for the life of the page
 // and `body.touch:not(.driving) .radarWrap{bottom:...}` keeps applying. The first version of this
 // check measured "desktop" on a page that still carried it - a real measurement of a layout no
 // desktop player ever gets, which is the kind of green light this file exists to prevent. So reload
 // with the emulation off and start the game again. (The profile keeps prefs, so the player count and
 // the cars carry over.)
 phase='reloading as a desktop'
 await b.send('Emulation.setTouchEmulationEnabled',{enabled:false})
 await metrics(1280,800,false)
 await b.send('Page.navigate',{url:s.url+'/index.html?seed=413&dev=1&nocloud=1&desk=1'})
 let up2=false
 for(const end=Date.now()+150000;Date.now()<end;){if(await ev('!!window.SC',10000).catch(()=>false)){up2=true;break}await sleep(250)}
 if(!up2)fail('the page never came back after reloading as a desktop, so the desktop region label was '
  +'never measured. Nothing was asserted about it.')
 await ev(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 let ran2=false
 for(const end=Date.now()+60000;Date.now()<end;){await sleep(250);if(await ev('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)',10000).catch(()=>false)){ran2=true;break}}
 if(!ran2)fail('the game never started after the desktop reload, so the desktop region label was never '
  +'measured. Nothing was asserted about it.')
 const dcls=await ev('return document.body.className')
 if(/\btouch\b/.test(dcls))fail('after reloading with touch emulation off the page STILL set body.touch '
  +'("'+dcls+'"), so the "desktop" rows below would be measuring the phone\'s radar rule again')
 await sleep(800)
 await region(1280,800,'desktop')

 if(b.errors.length)fail('the page threw while this ran, so the screens it measured may not be the ones '
  +'a player gets: '+b.errors[0])

 console.log('crewhud: '+checked+' start-screen assertions at a phone and at desktop, and '+labels
  +' region labels measured by rendered rectangle across five layouts, the desktop one from a fresh load with no touch emulation')
 console.log('  2+ players: no CAR COLLECTION panel on screen · every seat carries its own car list, '
  +'the price of every car it does not own, a spec line, a hint and a live buy control')
 console.log('  solo: the panel stays and the seat\'s own list is the thing that hides')
 for(const l of lines)console.log(l)
 for(const n of notes)console.log('  note: '+n)
}catch(e){
 // There was only a `finally` here, so a call that did not answer left node printing a stack trace -
 // which reads like a broken check rather than a browser that never replied.
 if(noAnswer(e))console.error('COULD NOT RUN - NOTHING WAS ASSERTED. '+e.message
  +' No start-screen or HUD geometry was measured. Check `uptime` and the headless browsers up.')
 else console.error('FAIL: '+(e&&e.message||e))
 process.exitCode=1
}finally{clearTimeout(watchdog);await b.close();s.srv.close()}
