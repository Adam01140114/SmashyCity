// TAXIS AND LANE CHANGES - the one of the video's ten that was already here.
//
// Robert sent a TikTok of ten ideas for making a blocky driving game look real, and card 4 was
// "Traffic paths · taxis and lane changes". Seven of the others were built. This one was not needed:
// `streetLane()` already moves a car between the inner and kerb lanes with an indicator and a dwell
// time, and a taxi already exists in `physics.js autos` - drawn with a roof sign and a chequer
// stripe - and is already in `traffic.js LOCAL.city` for downtown and midtown.
//
// SO WHY A CHECK, IF NOTHING NEEDED CHANGING. Because the first measurement I took said there were
// no taxis in the world at all. It was taken at the starting position, which is not a city zone, and
// a cab that only exists downtown is invisible from anywhere else - which is exactly how three
// OTHER features spent weeks switched off tonight without anybody noticing:
//   - the helicopter, drawn and flown and networked, whose only gameplay path was unreachable code
//   - the roll-over rig, behind a 24 m/s threshold no road car in the game can reach
//   - the beach crowd, gated on "is this chunk urban" when a beach never is
// Each was built, correct, and met by nobody. A taxi that stops being drawn would look exactly like
// a taxi that is simply not on this street, and nothing in the repo would say otherwise.
//
// It drives the real game in a real browser and counts what reaches the street.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 1100, h: 720})
const shut = async () => { await b.close(); srv.close() }
try {
 await sleep(2600)
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 // A CITY-SIDE SPOT, and the check PRINTS the zone it actually arrived in rather than the one I
 // meant. This coordinate was chosen as Downtown and lands in Bluewater Bay - close enough that the
 // city traffic mix reaches it, far enough that a comment claiming Downtown would be a lie. Taxis
 // turn up here; the first measurement I took found none at all, and that was at the STARTING
 // position, which is not a city zone - a cab that only exists in town is invisible from anywhere
 // else, and that is the mistake this file exists to stop somebody repeating.
 await b.eval("__dev.go(-1224,168);1")
 await sleep(2600)

 const r = await b.eval(`
  const {g}=__dev
  const seen=new Map(),taxis=new Set(),all=new Set()
  let changes=0,indicating=0,samples=0
  const t0=g.t
  for(let n=0;n<2600;n++){
   await new Promise(r=>requestAnimationFrame(r))
   for(const a of g.cars){
    if(a.who!=='traffic')continue
    const was=seen.get(a.id)
    if(was!==undefined&&a.laneIx!==was)changes++
    seen.set(a.id,a.laneIx)
    if(a.blinkUntil>g.t)indicating++
    if(/taxi/.test(a.model||''))taxis.add(a.id)
    all.add(a.id);samples++
   }
   if(g.t-t0>30)break
  }
  const secs=g.t-t0
  const here=g.world.at(g.p.x,g.p.y)
  return {secs:+secs.toFixed(1),zone:here&&here.zone,cars:all.size,taxis:taxis.size,
   changes,perCarPerMin:+(changes/Math.max(1,all.size)/(secs/60)).toFixed(2),
   indicatingPct:+(100*indicating/Math.max(1,samples)).toFixed(1),
   kinds:[...new Set([...g.cars].filter(a=>a.who==='traffic').map(a=>a.model))].length}
 `, {timeoutMs: 180000})

 // the sample has to be worth reading before anything is concluded from it
 if (!(r.secs > 20)) fail('only ' + r.secs + ' s of traffic was watched')
 if (!(r.cars >= 20)) fail('only ' + r.cars + ' cars passed in ' + r.secs + ' s - there is not '
  + 'enough traffic here to say anything about it')

 // 1. TAXIS REACH THE STREET
 if (!r.taxis) fail('not one taxi in ' + r.cars + ' cars over ' + r.secs + ' s of ' + r.zone
  + '. A cab is in physics.js autos, it is drawn with a roof sign and a chequer, and it is in '
  + 'traffic.js LOCAL.city - so it exists and nobody ever sees it, which is how the helicopter, the '
  + 'roll-over rig and the beach crowd all spent weeks switched off.')

 // 2. AND THE TRAFFIC CHANGES LANES, with its indicator on
 if (!(r.perCarPerMin > .5)) fail('traffic changed lanes ' + r.perCarPerMin + ' times a car a '
  + 'minute. streetLane() moves a car between the inner and kerb lanes; at this rate it is not '
  + 'moving, and the street is two parallel queues.')
 if (!(r.indicatingPct > 5)) fail('only ' + r.indicatingPct + '% of car-frames had an indicator on. '
  + 'A lane change nobody signals reads as a car twitching sideways.')

 console.log('traffic paths: in ' + r.zone + ', ' + r.taxis + ' taxi(s) among ' + r.cars + ' cars '
  + 'over ' + r.secs + ' s, across ' + r.kinds + ' models · lane changes ' + r.perCarPerMin
  + ' a car a minute with ' + r.indicatingPct + '% of car-frames indicating')
 await shut()
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}
