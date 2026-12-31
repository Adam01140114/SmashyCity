// THE CAMERA PULLS BACK AS YOU GO FASTER.
//
// Robert: "as you approach top speed, your camera zooms out up to 20% then zooms back in as you
// slow down. Fully stopped means default zoom. Also add this as a slider in dev tools, default will
// be a 20% zoom out effect for approaching top speed."
//
// Three things, and the third is the one that would quietly not work:
//   1. standing still is the zoom the player chose - no pull at all
//   2. flat out is about a fifth further out, measured against the CAR'S OWN top speed
//   3. the slider actually drives it: 0 holds the camera still, and a bigger number pulls harder
//
// It is checked on the zoom the renderer is HANDED, not on a number in tune.js. A knob that is read
// and then dropped on the floor reads correctly from the console and does nothing on screen, which
// is the way a camera feature fails - and the way the turbo switch would have failed if nobody had
// driven it (tools/boostoff.mjs).
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 1100, h: 760})
const shut = async () => { await b.close(); srv.close() }
try {
 await sleep(2500)
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 const r = await b.eval(`
  const {g}=__dev
  const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
  const q=g.players[0]
  if(!q.car)return {bad:'the player is not in a car'}
  // Watch the zoom the painter is actually given. city.draw() is handed it every frame, so wrapping
  // it reads the number that reaches the camera rather than the one in the knob.
  const seen=[]
  const real=__dev.city.draw.bind(__dev.city)
  __dev.city.draw=(gg,prefs,age,debug,v)=>{if(v&&v.q===q)seen.push(v.zoom);return real(gg,prefs,age,debug,v)}
  // HOLD IT AT A SPEED, CONSISTENTLY. Two earlier versions of this got it wrong in opposite ways.
  // The first assigned {v, vx:0, vy:0} - a car doing 39 m/s with no velocity vector, which is not a
  // state the physics can be in, and the game threw the player OUT of the car. The second held the
  // throttle like a person, which is honest and also drives straight into the traffic at full
  // speed, so it crashed before it ever reached top speed. Both reported the camera broken when
  // what had actually happened is that the test had no driver.
  //
  // city/physics.js: v is hypot(vx,vy) and the pair is rebuilt from the heading each step, so a
  // consistent state is vx = sin(a)*v, vy = cos(a)*v. Set that and the car simply IS doing that
  // speed, on the road, with a driver in it.
  const key=(code,down)=>{for(const t of [window,document])
   t.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))}
  const avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1)
  // ...and PINNED, so it cannot drive into anything while being held at speed. A car genuinely
  // doing 39 m/s reaches the traffic in about two seconds, and a crash ejects the player - which is
  // the one state the zoom ignores on purpose, so the measurement came out short and blamed the
  // feature. Held in place it is doing the speed as far as every reader of it is concerned, and the
  // camera is the thing under test, not the collision model.
  const home={x:q.car.x,y:q.car.y}
  const at=async(v,n=90)=>{
   seen.length=0
   for(let i=0;i<n;i++){
    await new Promise(r=>requestAnimationFrame(r))
    const c=q.car;if(!c)break
    c.x=home.x;c.y=home.y
    c.vx=Math.sin(c.a)*v;c.vy=Math.cos(c.a)*v;c.v=v
   }
   return {zoom:+avg(seen.slice(-25)).toFixed(4),v:+Math.abs(q.car?.v||0).toFixed(1),out:!!q.out}}

  const top=q.car.p.speed
  const still=await at(0)
  const halfWay=await at(top*.5)
  const flat=await at(top)
  const backDown=await at(0)

  // the slider
  __dev.setTune('speedZoom',0)
  const offFlat=await at(top)
  __dev.setTune('speedZoom',.5)
  const bigFlat=await at(top)
  __dev.setTune('speedZoom',.2)
  __dev.city.draw=real
  return {top,still:still.zoom,flat:flat&&flat.zoom,flatV:flat&&flat.v,
   halfWay:halfWay&&halfWay.zoom,halfV:halfWay&&halfWay.v,backDown:backDown.zoom,
   offFlat:offFlat&&offFlat.zoom,bigFlat:bigFlat&&bigFlat.zoom,hasSetTune:!!__dev.setTune,
   why:{tune:__dev.TUNE&&__dev.TUNE.speedZoom,carV:q.car&&q.car.v,out:!!q.out,
    pSpeed:q.car&&q.car.p&&q.car.p.speed,frames:seen.length}}
 `, {timeoutMs: 180000})

 if (r.bad) fail(r.bad + ', so nothing about the camera was proved')
 if (!r.hasSetTune) fail('the dev surface does not expose setTune, so the slider could not be driven')

 // 1. STOPPED IS THE ZOOM YOU CHOSE
 if (Math.abs(r.still - 1) > .02) fail('standing still the camera is at ' + r.still + ' rather than '
  + 'the zoom the player chose. "Fully stopped means default zoom."')

 // 2. FLAT OUT IS A FIFTH FURTHER OUT (below 1 is further out - city/tune.js startZoom)
 const pull = 1 - r.flat
 if (!(pull > .15 && pull < .25)) fail('at ' + r.top + ' m/s the camera is at ' + r.flat
  + ', which is ' + (pull * 100).toFixed(1) + '% out against the 20% asked for')
 if (!(r.halfWay < r.still - .04 && r.halfWay > r.flat + .04))
  fail('half speed gives ' + r.halfWay + ', which is not between standing still (' + r.still
   + ') and flat out (' + r.flat + ') - it is a step, not a pull')
 if (Math.abs(r.backDown - 1) > .02) fail('after slowing back to a stop the camera stayed at '
  + r.backDown + '. It has to come back in, not just go out.')

 // 3. AND THE SLIDER DRIVES IT
 if (Math.abs(r.offFlat - 1) > .02) fail('with the slider at 0 the camera still moved to '
  + r.offFlat + ' at top speed - the knob is read and then ignored')
 if (!(1 - r.bigFlat > .4)) fail('with the slider at 0.5 the camera only pulled to ' + r.bigFlat
  + '; it should be about half again out. The slider is wired to something, but not to this.')

 console.log('speed zoom: stopped ' + r.still + ', half speed ' + r.halfWay + ', flat out '
  + r.flat + ' (' + ((1 - r.flat) * 100).toFixed(0) + '% out at ' + r.top + ' m/s), back to '
  + r.backDown + ' when stopped · slider 0 holds it at ' + r.offFlat + ' and 0.5 pulls to '
  + r.bigFlat)
 await shut()
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}
