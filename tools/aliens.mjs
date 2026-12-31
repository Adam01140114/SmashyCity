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
import {boom} from '../city/air.js'
import {FIRE_CUBE, ALIEN_CUBE} from '../city/blast.js'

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
//
// THIS USED TO READ air.js's PUNCTUATION AND IT WENT RED ON CORRECT CODE. It asked for a literal
// four-colour array followed by the comment "an alien weapon" inside boom()'s own body, and for the
// cohorts to be spelt `puff(Math.round(N*big),FIRE[k])`. Then the explosion was rebuilt out of cubes
// and the palettes moved to city/blast.js where the rest of the cube language lives - FIRE_CUBE and
// ALIEN_CUBE, four colours each, with boom() picking between them. Nothing about the alien fireball
// was wrong; the array had simply stopped being a literal in the file this grep was pointed at, and
// the check failed every improvement to the thing it guards (AGENTS.md, "never pin a check to the
// spelling of an expression").
//
// WHAT THE FIREBALL HAS TO BE TRUE OF is the thing the old regexes were reaching for, so it is driven
// rather than read: set off one blast with hot='alien' and one without, and compare the cubes that
// come out. Same number of them, same number of colours, and not one colour in common - which is the
// only way a cohort with its colour typed in can be caught, since that cohort would come out orange
// inside the green blast whatever the source says.
{
 // First, so that a palette somebody has shortened is NAMED rather than crashing the green test below
 // on an undefined colour - a check that dies on a TypeError has not told anybody what is wrong.
 assert(ALIEN_CUBE.length===4&&FIRE_CUBE.length===4,'city/blast.js holds an alien palette of '
  +ALIEN_CUBE.length+' colours and a fire palette of '+FIRE_CUBE.length+'; they have to be four each '
  +'or the two blasts cannot have matching cohorts')
 const mk=()=>({fx:[],cars:[],players:[],shake:0,spray(){},emit(){}})
 const fire=g=>g.fx.filter(f=>f.blast&&!f.smoke)
 const ga=mk(),gn=mk()
 boom(ga,0,0,0,1,60,'alien')
 boom(gn,0,0,0,1,60,'')
 const [A,N]=[fire(ga),fire(gn)]
 assert(A.length&&N.length,'boom() drew no fireball cubes at all')
 assert(A.length===N.length,'an alien blast is built of '+A.length+' cubes and an ordinary one of '
  +N.length+', so it is a second explosion bolted on rather than the same one in another colour')
 const [ca,cn]=[new Set(A.map(k=>k.col)),new Set(N.map(k=>k.col))]
 assert(ca.size===cn.size,'the alien palette is '+ca.size+' colours and the ordinary one '+cn.size
  +', so the cohorts will not match')
 assert(ca.size===4,'the fireball draws '+ca.size+' colours, not the four cohorts hottest-first that '
  +'make the eye read fire cooling: '+[...ca].join(' '))
 const shared=[...ca].filter(c=>cn.has(c))
 assert(!shared.length,'the alien fireball and the ordinary one share '+shared.join(' ')+' - that '
  +'cohort has its colour typed in rather than taken from the palette, so it stays orange inside a '
  +'green explosion')
 // ...and green, because "not ours" has to read before you have worked out what hit you.
 for(const c of ca){
  const [r,g,b2]=[1,3,5].map(k=>parseInt(c.slice(k,k+2),16))
  assert(g>r&&g>b2,'an alien weapon burns '+c+', which is not green')
 }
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
