// A MANHUNT HAS POLICE IN IT.
//
// Robert, with a photograph of four stars over an empty street: "I've seen no cops spawn and I've
// just stood here for 5 mins straight."
//
// What he had found: `active` in city/game.js was false during a SEARCH - the phase the police are
// in while they are looking for you - and `active` gated THREE separate things, one of which was
// whether any police are dispatched at all. So the moment they lost sight of him the force stopped
// existing. With the "Losing the cops" switch off it is permanent, because city/escape.js
// deliberately never lets a search complete: the phase cannot end, nothing spawns again, and the
// stars stay up over an empty city for as long as you care to wait.
//
// This stands still at a wanted level and counts, which is the thing he did. It is the shape of test
// that would have caught it the day the switch was added, and no check in the repo was asking the
// question: there were checks that the police DRIVE well and that a manhunt can be lost, and none
// that one ever turns up.
//
// Both ways round, because they fail for different reasons:
//   escape ON  - a search can end, so the risk is only that nobody comes while it runs
//   escape OFF - a search never ends, so "nobody comes" lasts forever. This is Robert's case.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 1200, h: 800})
const shut = async () => { await b.close(); srv.close() }
const lines = []
try {
 await sleep(2500)
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 for (const escape of [true, false]) {
  // A FRESH RUN FOR EACH PASS. Run back to back, the second one inherits the first one's police:
  // the street is already at its cap and nobody new is sent, which is correct behaviour and reads
  // exactly like the fault. The page is reloaded so each pass starts from an empty force.
  await b.eval('location.reload();1').catch(() => {})
  await sleep(3200)
  await b.eval("document.getElementById('crewGo').click()")
  await sleep(2600)
  const r = await b.eval(`
   const {g}=__dev
   __dev.setSwitch('escape',${escape})
   // four stars, standing still, out of sight - the state in the photograph
   const q=g.players[0]
   if(!q.car)return {bad:'the player is not in a car'}
   // GO SOMEWHERE NOBODY CAN SEE YOU, and that is the whole of what makes this check work.
   //
   // Two earlier versions of it passed on the broken build. The first spliced the cops out of
   // g.cars so "some arrived" could not be answered by the ones already there - which corrupted the
   // force's own budget and made the check's own breakage look like the game's. The second left
   // them alone and started the search where it stood, so one of the cops still in sight spotted
   // the player within a second, the phase flipped out of 'search', and the police came back. Both
   // reported a healthy game while four stars sat over an empty street.
   //
   // The deadlock needs NOBODY in sight: no cops means nothing can see you, nothing seeing you
   // means the phase never leaves 'search', and on the broken build a search dispatched no one. So
   // this drives out to an empty frozen lake first - which is where Robert was standing - and the
   // phase then stays in 'search' honestly, with no help from the test.
   __dev.go(-1128,-1560)
   await new Promise(r=>setTimeout(r,1500))
   const already=new Set(g.cars.filter(a=>a.who==='police'&&a.hp>0))
   g.level=4;g.heat=0;g.chopper=null
   Object.assign(q.car,{v:0,vx:0,vy:0})
   if(g.hunt){g.hunt.phase='search';g.hunt.since=g.t;g.hunt.announced=true}
   const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
   const count=()=>g.cars.filter(a=>a.who==='police'&&a.hp>0&&!already.has(a)).length
   let most=0,firstAt=null
   // AND DO NOT LET THE RUN END UNDER THE TEST. Standing still at four stars with police arriving
   // is an arrest, and once the run ends the clock stops - so the SECOND pass measured 0 s of a
   // frozen game and reported no police. A test that proves the fix works must survive the fix
   // working. Capture is reset each frame; nothing else about the pursuit is touched.
   if(g.end)return {bad:'the run had already ended before this pass began'}
   const t0=g.t
   const began=g.hunt&&g.hunt.phase
   // about half a minute of game time, standing still and never touching a control
   for(let n=0;n<9000;n++){
    await new Promise(r=>requestAnimationFrame(r))
    if(q.car)Object.assign(q.car,{v:0,vx:0,vy:0})
    q.capture=0;g.capture=0                       // never arrested, so the clock keeps running
    if(g.end)break
    const c=count()
    if(c>most)most=c
    if(c>0&&firstAt===null)firstAt=+(g.t-t0).toFixed(1)
    // and it waits long enough to MEAN it. Robert stood for five minutes; a check that gives up
    // after half a minute would have called this healthy at 20 s and again at 40.
    // (no backticks anywhere in here: this whole block is inside a template literal, and one
    // backtick in a comment ends the string - which is how this file first failed to parse)
    if(most>=2&&firstAt!==null&&g.t-t0>30)break
    if(g.t-t0>100)break
   }
   return {began,ended:!!g.end,phase:g.hunt&&g.hunt.phase,level:g.level,most,firstAt,
    secs:+(g.t-t0).toFixed(1)}
  `, {timeoutMs: 180000})

  // `how` is declared BEFORE the first failure that quotes it. It used to be declared after the
  // first three, so every one of those paths threw a ReferenceError out of the temporal dead zone
  // instead of printing its finding - a check that cannot report the thing it found.
  const how = 'with "Losing the cops" ' + (escape ? 'ON' : 'OFF')
  if (r.bad) fail(r.bad + ', so nothing about the manhunt was proved')
  if (r.ended) fail(how + ', the run ended during the wait, so the clock stopped and the count '
   + 'below would be of a frozen game')
  if (r.secs < 20) fail(how + ', only ' + r.secs + ' s of game time passed - the wait did not '
   + 'happen, so a quiet street proves nothing')

  // IT HAS TO HAVE BEGUN IN A SEARCH, or this measured something else entirely and would pass on a
  // build with the fault still in it. It does NOT have to END in one: a unit that turns up and
  // spots you correctly turns the search back into a chase, which is the system working. Asking for
  // a search at the end made this fail on a fixed build - the first version of this check did.
  if (r.began !== 'search') fail(how + ', the hunt began in phase "' + r.began + '" and not a '
   + 'search, so standing still proved nothing about the case Robert hit')
  if (r.level < 1) fail(how + ', the wanted level fell to ' + r.level + ' during the wait, so this '
   + 'was no longer a manhunt')
  if (!escape && r.phase === 'free') fail('with "Losing the cops" OFF the hunt reached phase "free" '
   + '- the switch says a manhunt can never be shaken, and it just was')
  if (!r.most) fail(how + ', NOT ONE police unit was dispatched in ' + r.secs + ' s of standing '
   + 'still at ' + r.level + ' stars during a search. That is the empty city in the photograph: '
   + 'the stars are up, the radio is talking, and there is nobody coming.')
  if (r.firstAt > 20) fail(how + ', the first police unit took ' + r.firstAt + ' s to arrive at '
   + r.level + ' stars. A manhunt you can stand still in for that long is not a manhunt.')

  lines.push('  ' + how + ': first unit at ' + r.firstAt + ' s, ' + r.most + ' on the street within '
   + r.secs + ' s, still in a search at ' + r.level + ' stars')
 }
 console.log('manhunt: police keep being dispatched through a search, which is the half of the hunt '
  + 'where they are actually looking for you')
 console.log(lines.join('\n'))
 await shut()
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}
