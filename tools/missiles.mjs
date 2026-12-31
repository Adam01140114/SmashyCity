// A helicopter's missiles.
//
// Robert: "if you are piloting a helicopter, then you should be able to main and shoot missles".
//
// What was there: `guns()` in air.js, two tracers firing in turn - and they only ever hit AIRCRAFT.
// The loop skips anything that is not `air` or `ufo`, so from a gunship you could shoot down a police
// helicopter and do nothing whatever to the city underneath you.
//
// A helicopter fires missiles now. They borrow the tank shell's flight (chaos.js) rather than growing
// a second physics: a thing with a velocity that falls, and goes off against the first car, wall or
// patch of ground it meets. What makes them missiles and not faster bullets is the rest - alternating
// pods so the airframe rocks between them, a trail the whole way down, a blast half again as big, and
// a fall slow enough that one fired from 25 m up reaches what you aimed at rather than the road short
// of it.
//
// A plane keeps the guns: it is going too fast for a weapon you have to aim and wait for.
import assert from 'assert'
import {readFileSync} from 'fs'
import {MISSILE_RATE} from '../city/air.js'

const air=readFileSync(new URL('../city/air.js',import.meta.url),'utf8')
const chaos=readFileSync(new URL('../city/chaos.js',import.meta.url),'utf8')
const game=readFileSync(new URL('../city/game.js',import.meta.url),'utf8')

// 1. a helicopter fires missiles, a plane does not
{
 const g=air.slice(air.indexOf('export function guns('),air.indexOf('\n}',air.indexOf('export function guns(')))
 // THE CALL, NOT ITS EXACT PUNCTUATION. This asked for the literal `missile(g,a)` and went red the
 // day the rockets learned to follow the crosshair, because the call became `missile(g,a,A)` - the
 // game was right and the check was reading a comma. A test pinned to the spelling of an argument
 // list fails on every improvement to it.
 assert(/a\.p\.cls==='heli'/.test(g)&&/missile\(g,a\b/.test(g),'guns() never fires a missile, so a '
  +'helicopter is still shooting tracers that can only hit other aircraft')
 // ...and the heading goes with it. A helicopter hovers, so its nose and the thing it is pointing at
 // are routinely ninety degrees apart: a missile launched down the airframe rather than down the
 // sight is the fault Robert reported about the crosshair, moved into the pods.
 assert(/missile\(g,a,[A-Za-z]/.test(g),'the helicopter launches its missiles with no heading, so '
  +'they leave down the nose whatever the crosshair is on - city/air.js gunHeading()')
 assert(/a\.gunT=MISSILE_RATE/.test(g),'the missile uses the gun rate, so it is a bullet with a bigger bang')
 assert(MISSILE_RATE>.4,'missiles reload in '+MISSILE_RATE+'s - that is a machine gun')
 assert(MISSILE_RATE<1.6,'missiles reload in '+MISSILE_RATE+'s, which is too long to be worth aiming')
}

// 2. they come out of alternating pods, so the pair reads as one under each side
{
 const m=air.slice(air.indexOf('export function missile('),air.indexOf('\n}',air.indexOf('export function missile(')))
 assert(/a\.pod=1-\(a\.pod\|\|0\)/.test(m),'every missile comes off the same side')
 assert(/g\.shells\.push/.test(m),'the missile does not join the things in flight, so nothing moves it')
 assert(/missile:true/.test(m),'the missile is launched as an ordinary shell, so it falls like one and '
  +'behaves like one when it lands')
}

// 3. the flight: a trail, a slower fall than a shell, and it can hit an aircraft
{
 const f=chaos.slice(chaos.indexOf('export function flying('))
 assert(/s\.missile\?2\.6:9\.8/.test(f),'a missile falls at a shell\u2019s rate, so one fired from height '
  +'lands well short of what you aimed at')
 assert(/if\(s\.missile\)\{/.test(f)&&/g\.spray\(s\.x,s\.y/.test(f),'the missile leaves no trail, which '
  +'is most of what a missile looks like')
 assert(/s\.missile\|\|/.test(f),'a missile cannot hit an aircraft - a gunship that cannot shoot a '
  +'police helicopter is not a gunship')
 const blast=f.match(/boom\(g,s\.x,s\.y,[^\n]*?s\.missile\?([\d.]+):([\d.]+)/)
 assert(blast,'could not find the blast size the missile goes off with')
 assert(+blast[1]>+blast[2],'a missile goes off at '+blast[1]+' against a tank shell\u2019s '+blast[2]
  +' - no harder than a shell')
 // and it burns out sooner than a shell, or you lose track of which salvo is which
 const life=f.match(/s\.age>\([^\n]*?s\.missile\?([\d.]+):([\d.]+)\)/)
 assert(life&&+life[1]<+life[2],'a missile stays in the air at least as long as a tank shell')
}

// 4. and the bug that made all of it invisible. chaos() is SKIPPED in Cruise mode - which is what Free
//    roam is inside the game - so anything stepped in there stops existing in that mode. That was fine
//    while the only thing in flight was a tank's shell, because Free roam has no tanks. It is not fine
//    now the PLAYER fires missiles: they launched, hung in the air, and never came down.
{
 assert(/export function flying\(g,h\)/.test(chaos),'the things in flight are not stepped separately '
  +'from the chaos system')
 assert(/flying\(this,h\)/.test(game),'game.js never steps the things in flight')
 const call=game.slice(game.indexOf('flying(this,h)')-120,game.indexOf('flying(this,h)')+40)
 assert(!/mode!=='Cruise'\)\s*flying/.test(call.replace(/\n/g,' ')),'flying() is gated on the mode '
  +'again, so missiles hang in the air in Free roam')
 // and chaos() must not step them too, or everything in flight moves twice as fast
 const body=chaos.slice(chaos.indexOf('export function chaos('),chaos.indexOf('export function flying('))
 assert(!/for\(const s of g\.shells\)/.test(body),'chaos() still steps the shells as well, so in the '
  +'modes where both run, everything in flight moves at double speed')
}

console.log('missiles: a helicopter fires one every '+MISSILE_RATE+'s from alternating pods, trailing '
 +'smoke, falling at a quarter of a shell\u2019s rate, going off half again as hard - and stepped in '
 +'every mode, not only the ones that spawn tanks')
