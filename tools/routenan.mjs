// ONE BROKEN CAR MUST NOT END THE GAME.
//
// Traffic.route() works a car's compass direction out of its heading and uses it to index `dirs`,
// which has four entries. If the heading is not a finite number then the index is NaN, dirs[NaN] is
// undefined, and the destructure on the next line throws - out of route(), out of Getaway.step(),
// out of the animation frame. The picture freezes, every following frame throws in the same place,
// and the only sign is a console nobody is reading.
//
// I saw that happen once: a legend car handed back to the traffic by release() in city/legends.js
// after a dev teleport moved the player two kilometres away mid-encounter. Where the NaN came from
// I do not know - three attempts to reproduce it failed, and this check does not pretend to be
// about that. It is about the consequence, which is reproducible in one line and is the part that
// matters: a single car with a bad number in it was able to stop the whole game.
//
// So: hand route() every kind of broken heading and insist it survives and produces a usable
// direction. It fails on the build Robert was playing - there, each of these throws.
import assert from 'node:assert/strict'
import {Traffic} from '../city/traffic.js'
import {World,B} from '../city/world.js'
import {autos,car} from '../city/physics.js'

const w=new World(413)
w.stream(0,0,0)
// Traffic wants a game-ish object; route() only reaches g.world and g.world.seed.
const g={world:w,seed:413,t:0,cars:[],players:[],level:0}
const t=Object.create(Traffic.prototype)
t.g=g

const BAD=[['NaN',NaN],['+Infinity',Infinity],['-Infinity',-Infinity],['undefined',undefined],['null',null]]
let checked=0
for(const [name,heading] of BAD){
 const a=car(1,'traffic','sport',24,24,0,8)
 a.a=heading
 try{
  t.route(a)
 }catch(e){
  assert.fail('a car whose heading is '+name+' threw out of Traffic.route - "'+e.message+'".\n'
   +'That throw leaves Getaway.step() and the animation frame, so the game freezes on the spot and '
   +'every frame after it throws in the same place. One bad car must not be able to do that.')
 }
 assert(Number.isInteger(a.dir)&&a.dir>=0&&a.dir<4,
  'a car whose heading is '+name+' came out of route() with dir='+a.dir+', which is not one of the '
  +'four compass directions - the next thing to index dirs with it throws instead.')
 assert(a.node&&Number.isFinite(a.node.x)&&Number.isFinite(a.node.y),
  'a car whose heading is '+name+' came out of route() with no usable node to drive to')
 checked++
}

// And the ordinary case still works, so the guard has not quietly replaced routing with a default.
const ok=car(2,'traffic','sport',24,24,Math.PI/2,8)
t.route(ok)
assert.equal(ok.dir,1,'a car facing east should route east, and it came out as dir='+ok.dir
 +' - the guard is overwriting good headings as well as bad ones')

console.log('route: '+checked+' kinds of broken heading survive Traffic.route and come out with a real '
 +'direction; an east-facing car still routes east')
