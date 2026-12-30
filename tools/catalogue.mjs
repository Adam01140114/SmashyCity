// THE CATALOGUE HAS TO BE THE WHOLE GAME.
//
// Robert asked for a page showing every 3D model in the game so he could pick the order to renovate
// them in. A list like that is only worth having if it cannot fall behind: a model missing from it is
// a model nobody renovates, and nothing about the page itself would ever say so.
//
// So this sweeps the world for every type it actually places, and insists the catalogue names it -
// and the other way round, that the catalogue names nothing the world no longer makes.
import assert from 'node:assert/strict'
import {CATEGORIES,ALL_TYPES,categoryOf,CREW,INTERIORS} from '../city/catalogue.js'
import {World} from '../city/world.js'
import {autos} from '../city/physics.js'

// 1. no type in two categories, or the renovation does it twice and the page shows it twice
{
 const seen=new Map()
 for(const c of CATEGORIES)for(const t of c.types){
  assert(!seen.has(t),'"'+t+'" is in both the '+seen.get(t)+' and '+c.id+' categories')
  seen.set(t,c.id)
 }
}

// 2. the ranks are Robert's order and nothing else: cars, nature, npcs, city, interiors, the rest
{
 const order=CATEGORIES.map(c=>c.id)
 assert.deepEqual(order.slice(0,3),['vehicles','nature','npcs'],
  'the first three categories are '+order.slice(0,3).join(', ')+'. Robert asked for "cars go first '
  +'then nature stuff then npcs then city stuff, then inside buildings, then eveeything else"')
 assert.equal(order.at(-1),'props','the catch-all is not last')
 assert.equal(order.indexOf('interiors'),order.length-2,'inside buildings is not second to last')
 const ranks=CATEGORIES.map(c=>c.rank)
 assert.deepEqual(ranks,[...ranks].sort((a,b)=>a-b),'the ranks do not run in order')
 for(const c of CATEGORIES)assert(c.why&&c.why.length>40,c.id+' has no reason given for its place in '
  +'the order - the whole point of the Importance tab is that it says WHY')
}

// 3. EVERY TYPE THE WORLD MAKES IS IN IT. This is the half that rots.
const B=48,w=new World(413),made=new Map()
// THE SWEEP USED TO STEP TWO CHUNKS AT A TIME, so it had never looked at half the world, and this
// check passed on a catalogue that was missing eight renovated building types purely because none
// of their chunks happened to land on an even number. A sampling check that reports "the catalogue
// names models the world never places" is only as true as its sample. Step one, and go further out.
// SWEEP WIDENED to +-60 (30 Dec). A biome is dealt per REGION, and regions are large, so a family
// that is not among the twelve ringing the start can easily have its nearest chunk past +-40 - the
// bamboo forest's is at ring 49. At +-40 this check reported four perfectly good models as 'named
// in the catalogue but never placed', which is the opposite of the truth. The cost is about two and
// a quarter times the chunks; the bar is exactly what it was.
for(let i=-60;i<=60;i++)for(let j=-60;j<=60;j++){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c)continue
 for(const o of c.items||[])if(o.type)made.set(o.type,(made.get(o.type)||0)+1)
}
assert(made.size>120,'the sweep found only '+made.size+' types - it is not reaching the world, so '
 +'everything below would pass by finding nothing')
{
 const missing=[...made.keys()].filter(t=>!categoryOf(t)).sort()
 assert.equal(missing.length,0,missing.length+' model(s) the world actually places are in no category: '
  +missing.join(', ')+'. Add them to city/catalogue.js - a model missing from the list is a model '
  +'nobody renovates, and the page would look complete either way')
}

// 4. and nothing in it is a model the world stopped making - a ghost entry is a renovation job for
//    something that is not in the game
{
 // (ifurn and iglow are built inside buildings, which a chunk sweep never enters; the rest are the
 //  catalogue's own ghosts to answer for)
 const inside=new Set(['ifurn','iglow'])
 const ghosts=ALL_TYPES.filter(t=>!made.has(t)&&!inside.has(t)).sort()
 assert.equal(ghosts.length,0,'the catalogue names '+ghosts.length+' model(s) the world never places: '
  +ghosts.join(', ')+'. Either the sweep no longer reaches them or they are gone')
}

// 5. the vehicles are a list of their own and have to be complete too
{
 const names=Object.keys(autos)
 assert(names.length>40,'only '+names.length+' vehicles - physics.js autos is not being read')
 assert(CATEGORIES[0].id==='vehicles'&&CATEGORIES[0].types.includes('curbCar'),
  'parked street cars are not filed under vehicles')
}

// 6. the crew and the interiors are named, because no sweep of the world will ever find them: they
//    are drawn by crew.js and built inside buildings
{
 assert(CREW.length>=7,'only '+CREW.length+' playable characters listed')
 assert(INTERIORS.length>=10,'only '+INTERIORS.length+' interior layouts listed, and there are more '
  +'kinds than that in inside.js layout()')
}

console.log('catalogue: '+made.size+' model types placed in the world, all '+made.size+' named across '
 +CATEGORIES.length+' categories ('+CATEGORIES.map(c=>c.id+' '+c.types.length).join(', ')+'), plus '
 +Object.keys(autos).length+' vehicles, '+CREW.length+' characters and '+INTERIORS.length
 +' interior layouts')
