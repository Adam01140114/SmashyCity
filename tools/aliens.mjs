// The aliens.
//
// Robert: "the aliens need an overhaul".
//
// What was there was a saucer that hovered over you, lifted a car now and then, and shot a green LINE
// at the nearest police car. Read that again: everything it did, it did to somebody else. You could
// park underneath it and watch. It was scenery with a beam.
//
// Three things changed and the first is the only one that really matters: **it shoots at you.** Not a
// hitscan line either - green plasma, lobbed on an arc, slow enough to see coming and drive out from
// under. It is the one weapon in the game you out-drive rather than out-run, which is a different
// thing to do with a car and the reason for making it slow.
//
// It also rides the same `flying()` list as a tank's shell and a helicopter's missile. Three weapons,
// one thing in the game that flies and lands - not three.
//
// And it burns the wrong colour. An alien blast is the same fireball through the same code with a
// green palette (air.js FIRE), because "not ours" should read before you have worked out what hit you.
import assert from 'assert'
import {readFileSync} from 'fs'
import {CHAOS, PLASMA} from '../city/chaos.js'

const chaos=readFileSync(new URL('../city/chaos.js',import.meta.url),'utf8')
const air=readFileSync(new URL('../city/air.js',import.meta.url),'utf8')

// 1. it shoots at YOU, not only at the police
{
 const zap=chaos.slice(chaos.indexOf('// the plasma:'),chaos.indexOf('// One bolt of plasma'))
 assert(/bodies\.reduce/.test(zap),'the saucer never looks for the player, so everything it does is '
  +'still to somebody else')
 const target=zap.match(/const t=([^\n]+)/)
 assert(target,'could not find what the saucer decides to shoot at')
 assert(/prey/.test(target[1]),'the saucer works out where you are and then shoots at something else: '
  +target[1].trim())
 assert(target[1].indexOf('prey')<target[1].indexOf('cop'),'the police come before you in the saucer\u2019s '
  +'choice of target, so it will mostly ignore you again: '+target[1].trim())
 assert(/plasma\(g,u,t\)/.test(zap),'the saucer does not fire plasma')
 assert(!/tracer:true/.test(zap),'the saucer still fires a hitscan line - there is nothing to see '
  +'coming and nothing to drive out from under')
 // the police are still fair game, so the street is not simply all about you
 assert(/who==='police'/.test(zap),'the saucer no longer bothers the police at all')
}

// 2. the plasma is slow enough to drive away from, and leads you rather than aiming where you were
{
 assert(PLASMA>20,'plasma at '+PLASMA+' m/s is slower than a car - it would never arrive')
 assert(PLASMA<70,'plasma at '+PLASMA+' m/s cannot be out-driven, which is the whole point of it')
 const p=chaos.slice(chaos.indexOf('function plasma(g,u,t)'),chaos.indexOf('\n}',chaos.indexOf('function plasma(g,u,t)')))
 assert(/t\.vx\|\|0/.test(p)&&/t\.vy\|\|0/.test(p),'the plasma aims where you ARE, so driving in a '
  +'straight line is enough to be missed forever')
 assert(/plasma:true/.test(p),'the bolt is launched as something else, so it will not look or land '
  +'like plasma')
 assert(/g\.shells\.push/.test(p),'the plasma does not join the things in flight, so nothing moves it')
}

// 3. it flies as its own thing: glowing rather than smoking, and it goes off green
{
 const f=chaos.slice(chaos.indexOf('export function flying('))
 assert(/if\(s\.plasma\)\{/.test(f),'the plasma has no look of its own in flight')
 assert(/'#9bff6e'/.test(f),'the plasma does not glow green on its way down')
 const hot=f.match(/boom\([^\n]*?s\.plasma\?'alien':''/)
 assert(hot,'an alien weapon goes off in orange fire like everything else')
 // and softer than a missile, because it arrives far more often
 const hurt=f.match(/s\.plasma\?(\d+):(\d+)/)
 assert(hurt&&+hurt[1]<+hurt[2],'plasma hits as hard as a tank shell, and it arrives every two seconds')
}

// 4. the green fireball is the SAME explosion, not a second one bolted on
{
 const b=air.slice(air.indexOf('export function boom('))
 assert(/hot==='alien'/.test(b),'boom() has no alien palette')
 const fire=b.match(/\['#[0-9a-f]+','#[0-9a-f]+','#[0-9a-f]+','#[0-9a-f]+'\]\s*\/\/ an alien weapon/)
 assert(fire,'the alien palette is not four colours like the ordinary one, so the cohorts will not match')
 const puffs=[...b.matchAll(/puff\(Math\.round\((\d+)\*big\),FIRE\[(\d)\]/g)]
 assert(puffs.length===4,'the fireball draws '+puffs.length+' cohorts from the palette, not 4 - one of '
  +'them still has its colour typed in, so it will stay orange inside a green explosion')
}

// 5. and the saucer still only turns up at the top of the heat, or it is not an event
{
 assert(CHAOS.ufo.from>=5,'the saucer appears at '+CHAOS.ufo.from+' stars - it is meant to be the thing '
  +'that happens when it could not get worse')
 assert(CHAOS.ufo.zap&&CHAOS.ufo.zap[0]>=1,'the saucer fires faster than once a second')
}

console.log('aliens: the saucer lobs green plasma at YOU at '+PLASMA+' m/s, leading where you are going, '
 +'glowing down and going off in a green fireball through the same explosion as everything else - and '
 +'it still shoots at the police too')
