// GETTING BUSTED HAS AN ENDING OF ITS OWN. Robert: "getting busted should show an animation similar to how
// getting wasted works."
//
// Before this, dying ran the death camera and being arrested just stopped: g.end was set and main.js went
// straight to pause(), so the whole thing was a menu appearing. The two endings now share one state object and
// one camera, and differ in every way that says which fate it was - the word, the colour, whether the world
// keeps moving, and which way the camera travels. This check runs a real arrest in a real browser (the capture
// bar filled by two cruisers alongside a stopped car, exactly as game.js pursuit() does it) and then runs a real
// death in the same run, and compares them.
//
// MUTATION TESTED, one at a time, each on a fresh copy of the tree - never on the shared one. A half-finished
// mutation script left two of these applied to the real city/ for a while in the session that wrote this, and a
// mutation baked into a copy's "pristine" made its control run fail too, which is a convincing way to fool
// yourself twice. Copy the tree, mutate the copy, run the copy, throw the copy away.
//   endKind() routing an arrest to the death ending -> 'the arrest screen reads "WASTED"'
//   ENDINGS.busted.live = true, so the world runs on -> 'the arrest camera went from 5.49 m to 7.49 m - it is
//                                                       not closing in'
//   endCam() fed the death camera's own number       -> 'the arrest camera went from 6.22 m to 7.89 m - it is
//                                                       not closing in'
//   the body class left as the death's               -> 'the page is dressed as "driving wasted" - an arrest
//                                                       must not wear the death grade'
import assert from 'node:assert/strict'
import {open,serve,sleep,noAnswer} from './cdp.mjs'

const {srv,url}=await serve()
const b=await open(url+'/index.html?seed=413&dev=1&nocloud=1&cb='+Date.now())
const done=async(code)=>{await b.close();srv.close();if(code)process.exit(code)}
try{
 assert(await b.eval('!!window.__dev&&!!window.SC'),'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 await b.eval("__dev.prefs.view=4;__dev.clock('noon');__dev.g.level=3;")
 await sleep(1200)

 // 1. THE ARREST ITSELF, through the game's own bar: two cruisers pulled up beside a stopped car.
 const taken=await b.eval(`
  const g=__dev.g,q=g.players[0]
  q.lives=0;g.p.v=0;g.p.vx=0;g.p.vy=0
  g.traffic.spawn('patrol');g.traffic.spawn('patrol')
  const cops=g.cars.filter(a=>a.who==='police')
  const hold=setInterval(()=>{g.p.v=0;g.p.vx=0;g.p.vy=0
   cops.forEach((a,i)=>{a.x=g.p.x+(i?3.2:-3.2);a.y=g.p.y;a.z=0;a.v=0;a.vx=0;a.vy=0;a.a=g.p.a})},16)
  let peak=0
  for(let i=0;i<600;i++){await new Promise(r=>requestAnimationFrame(r));peak=Math.max(peak,q.capture);if(q.out)break}
  clearInterval(hold)
  return {out:q.out,peak:+peak.toFixed(2),cops:cops.length}
 `,
 // ITS OWN BUDGET: this is the longest single evaluate in the repo - six hundred animation frames,
 // measured at 10.2 s on this Mac at load 22 with three browsers on it. 300 s is the same six hundred
 // frames at two frames a second, so the guard cannot fire on an honest arrest even on a machine far
 // worse than any yet measured here. cdp.mjs's ceiling covers a round trip, not a wait the caller
 // deliberately asked the page for.
 {timeoutMs:300000})
 assert.equal(taken.out,'Busted','two cruisers beside a stopped car never made an arrest (the bar peaked at '
  +taken.peak+') - the rest of this check has nothing to look at')
 await sleep(400)

 // 2. IT SAYS WHAT HAPPENED, and it does not say the other thing.
 const look=await b.eval("({word:document.getElementById('wastedWord').textContent,why:document.getElementById('wastedWhy').textContent,body:document.body.className,kind:SC.wastedState()&&SC.wastedState().kind,boxShown:!document.getElementById('wastedBox').hidden})")
 assert.equal(look.word,'BUSTED','the arrest screen reads "'+look.word+'"')
 assert(/arrest/i.test(look.why),'the arrest screen says "'+look.why+'" under the word')
 assert(look.boxShown,'nothing is shown at all when you are taken')
 assert(/\bbusted\b/.test(look.body)&&!/\bwasted\b/.test(look.body),
  'the page is dressed as "'+look.body+'" - an arrest must not wear the death grade')
 const grade=await b.eval("getComputedStyle(document.querySelector('#game canvas')).filter")
 assert(grade!=='none','the picture is not graded at all during an arrest')
 assert(!/grayscale\(1\)/.test(grade),'the picture drains to black and white for an arrest too ('+grade+') - '
  +'nobody died, and the two endings then look the same')

 // 3. YOU ARE NOT STILL DRIVING. A player's car keeps the controls it was last handed, so without lose()
 //    standing it down the throttle stays open under the ending's camera.
 const ctrl=await b.eval("({brake:__dev.g.p.ctrl.brake,gas:__dev.g.p.ctrl.gas,lock:!!__dev.g.p.ctrl.lock})")
 assert(ctrl.brake===1&&ctrl.gas===0,'the car is still being driven during the arrest (gas '+ctrl.gas+')')

 // 4. AND THE CAMERA CLOSES IN. The death camera draws back off the body; this one comes in on the car.
 const near=await b.eval(`
  const g=__dev.g,c=__dev.third.camFor(0),p=SC.wastedState()
  const d=()=>Math.hypot(c.position.x-p.x,-c.position.z-p.y)
  const first=d()
  await new Promise(r=>setTimeout(r,1100))
  return {first:+first.toFixed(2),then:+d().toFixed(2),up:+c.position.y.toFixed(2)}
 `)
 assert(near.then<near.first-.4,'the arrest camera went from '+near.first+' m to '+near.then+' m - it is not '
  +'closing in, which is the one thing that makes it read differently from the death camera')
 assert(near.then>4,'the camera ends '+near.then+' m from the car, which is inside its own bodywork')

 // 5. THE WORLD HOLDS STILL. This is the difference you feel: a death runs on in slow motion, an arrest stops.
 const t0=await b.eval("__dev.g.t")
 await sleep(900)
 const t1=await b.eval("__dev.g.t")
 assert.equal(t1,t0,'the world kept running for '+(t1-t0).toFixed(2)+' s of the arrest - that is the death '
  +'camera\'s slow motion, not an arrest')

 // 6. CONTINUE STARTS A NEW RUN, the same as it does after a death.
 await sleep(1800)
 assert(/ready/.test(await b.eval("document.getElementById('wastedBox').className")),'Continue never becomes live')
 await b.eval("document.getElementById('wastedGo').click()")
 await sleep(2200)
 const fresh=await b.eval("({end:__dev.g.end,out:__dev.g.players[0].out,body:document.body.className,hidden:document.getElementById('wastedBox').hidden})")
 assert.equal(fresh.out,'','Continue after an arrest leaves you arrested')
 assert(fresh.hidden&&!/busted/.test(fresh.body),'the arrest screen is still up after Continue')

 // 7. AND DYING IS STILL A DEATH - same run, so this cannot pass by the two having been merged into one thing.
 await b.eval("__dev.prefs.view=4;__dev.g.level=0;__dev.g.heat=0;")
 await sleep(900)
 await b.eval("const g=__dev.g;g.players[0].lives=0;g.p.hp=0;g.lose(g.players[0],'Wasted');")
 await sleep(1500)
 const died=await b.eval("({word:document.getElementById('wastedWord').textContent,body:document.body.className,kind:SC.wastedState()&&SC.wastedState().kind})")
 assert.equal(died.word,'WASTED','dying now reads "'+died.word+'"')
 assert(/\bwasted\b/.test(died.body)&&!/\bbusted\b/.test(died.body),'dying is dressed as "'+died.body+'"')
 const wt0=await b.eval("__dev.g.t");await sleep(800);const wt1=await b.eval("__dev.g.t")
 assert(wt1>wt0,'the world stopped dead for a death too - the slow motion the death camera is built on is gone')
 const far=await b.eval(`
  const c=__dev.third.camFor(0),p=SC.wastedState()
  const d=()=>Math.hypot(c.position.x-p.x,-c.position.z-p.y)
  const first=d();await new Promise(r=>setTimeout(r,900));return {first:+first.toFixed(2),then:+d().toFixed(2)}
 `)
 assert(far.then>far.first,'the death camera stopped drawing back ('+far.first+' m to '+far.then+' m)')

 console.log('busted: an arrest is its own ending - BUSTED / '+look.why.toUpperCase()+' in blue over a cold frame, '
  +'the world held still, and the camera closing from '+near.first+' m to '+near.then+' m · a death is still a '
  +'death: WASTED in red, the world running on, the camera drawing back from '+far.first+' m to '+far.then+' m')
 await done(0)
}catch(e){
 // A NON-ANSWER IS NOT A FAILURE (AGENTS.md: never let a watchdog report a failure). If chrome never
 // replied, this check asserted NOTHING about the arrest screen, and printing it like a failed
 // assertion sends the next agent hunting a bug that no evidence points at. Every call in this file
 // goes through cdp.mjs's guard now, so that case arrives here as a CdpTimeout or a CdpGone rather
 // than as a process that never returns - which is what it used to be.
 if(noAnswer(e)){
  console.error('COULD NOT RUN - NOTHING WAS ASSERTED. '+e.message
   +' This is the machine or a wedged renderer, not the game: check `uptime` and '
   +'`ps -eo pid,ppid,args | grep sc-cdp` for browsers whose script is gone.')
  await done(3)
 }
 console.error(e.message||e);await done(1)
}
