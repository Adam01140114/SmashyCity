import assert from 'node:assert/strict'
import {readFileSync} from 'fs'
import {autos} from '../city/physics.js'

// Robert: "make the explosions more visually robust right now its just like some cheap orangle circle
// effect, i want real detailed explosisons and make them happen more often like when you wreck a car
// for example. also add more vehicles like sports cars and bentlys and stuff like that. also add like
// big gasoline trucks which make huge explosions when shot at or run into at high speed."
//
// "A cheap orange circle" was literally what it was: two spheres, a fixed yellow one inside a fixed
// orange one, growing and fading TOGETHER. However large you make that, it is one orange circle.
//
// What makes an explosion read is that its parts run on different clocks and do different things. So
// this check is not "is there an explosion" - it is "do its parts actually differ".
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const air=readFileSync('city/air.js','utf8')
const third=readFileSync('city/third.js','utf8')
const game=readFileSync('city/game.js','utf8')
const walker=readFileSync('city/walker.js','utf8')
const traffic=readFileSync('city/traffic.js','utf8')
const destr=readFileSync('city/destruction.js','utf8')

// --- the explosion is layers that differ ------------------------------------------------------------------
const body=air.slice(air.indexOf('export function boom('),air.indexOf('const near=g.players.map'))
// Robert again, on the first rebuild: "i dont like hwo the explosions are just like 2d circles, it
// should be a real 3d cubey explosion". Right about the cause as well as the look - a sphere seen from
// a camera that never changes angle IS a circle, and stacking more spheres makes a bigger circle. The
// fireball is boxes now, like everything else in this world.
// the colours live in a table now (air.js FIRE), so an alien weapon can burn green through this same
// code - the cohorts and their numbers are unchanged, so this accepts a name where a literal was
const puffs=[...body.matchAll(/ puff\(Math\.round\((\d+)\*big\),(FIRE\[\d\]|'#[0-9a-f]+'),([\d.]+)\*big,([\d.]+)\*big,([\d.]+)/g)]
if(puffs.length<4)fail('the fireball is '+puffs.length+' cohort(s) of cubes: white heart, fire, the far '
 +'edge and smoke are four, and fewer reads as one colour of confetti')
const pcols=new Set(puffs.map(m=>m[2]))
if(pcols.size<4)fail('the cubes come in '+pcols.size+' colour(s): fire cools as it goes')
const pdurs=new Set(puffs.map(m=>m[5]))
if(pdurs.size<4)fail('the cohorts share lifetimes ('+[...pdurs].join(', ')+'s): they would appear and '
 +'vanish together, which is what made it read as one object')
if(!/shape:\[d,d\*/.test(body))fail('the fireball particles carry no shape, so they draw as flat specks '
 +'rather than tumbling boxes')
const cubes=puffs.reduce((n,m)=>n+ +m[1],0)
if(cubes<40)fail('only '+cubes+' cubes in the whole fireball at scale 1 - that is a handful of confetti')
// a sphere is still right for the flash and the ring: light has no corners, and a shockwave is a ring
const layers=[...body.matchAll(/g\.fx\.push\(\{boom:true[^}]*\}\)/g)].map(m=>m[0])
if(layers.length>2)fail('there are still '+layers.length+' sphere shells: the fireball is meant to be '
 +'cubes, with a sphere only for the flash and the ground ring')
if(!layers.some(l=>/flat:true/.test(l)))fail('there is no shockwave running along the ground - that is what '
 +'gives an explosion its scale')
if(!layers.some(l=>/dur:\.17/.test(l)))fail('the white flash is gone')
if(!/debris/i.test(body)||!/k<Math\.round\(14\*big\)/.test(body))fail('no debris is thrown')

// --- and the renderer has to honour the layers ---------------------------------------------------------------
if(/const core=new T\.Mesh\(this\.boomGeo,new T\.MeshBasicMaterial\(\{color:0xffd46a/.test(third))
 fail('the renderer still hard-codes one yellow core and one orange glow, so every layer looks the same')
if(!/b\.core\.material\.color\.setHex\(f\.core/.test(third))fail('a layer\u2019s own colour is ignored')
if(!/if\(f\.flat\)/.test(third))fail('the renderer cannot draw a flat shockwave')
if(!/\(f\.rise\|\|0\)\*k\*k/.test(third))fail('the renderer ignores a layer\u2019s rise')
if(/f\.boom&&nb<6/.test(third))fail('only 6 explosion layers can be drawn at once - one explosion is 5, so '
 +'two at once would lose most of the second')

// --- explosions happen when you wreck a car -------------------------------------------------------------------
// The fuse itself now lives in destruction.js ignite(), because three paths light the same one: a
// crash (game.js damage), sustained gunfire (walker.js shoot - it did NOT, which was Robert's "if you
// shoot at a car for long enought then it should explode") and a blast going off alongside (air.js
// boom, which is the chain). tools/carboom.mjs fires real shots at real vehicles and watches it.
if(!/if\(!a\.hp&&hp>0\)ignite\(this,a\)/.test(game))
 fail('wrecking a car no longer sets it on fire - explosions would be back to mines and aircraft only')
if(!/\n[ \t]*ignite\(g,a\)/.test(walker))fail('shooting a vehicle to pieces no longer lights its fuse')
if(!/ fuses\(h\)\{/.test(game))fail('nothing ever lights the fuses')
if(!/this\.fuses\(h\)/.test(game))fail('fuses() is written and never called')
if(!/\n[ \t]*burning\(this,h\)/.test(game))fail('nothing draws the smoke and fire that warn one is coming')
if(!/a\.p\.tanker\?FUSE\.tanker/.test(destr))fail('a tanker goes up on the same fuse as a hatchback')

// --- the tanker ---------------------------------------------------------------------------------------------
if(!autos.tanker)fail('there is no tanker')
if(!autos.tanker.tanker)fail('the tanker is not flagged as one, so nothing treats it differently')
if(!(autos.tanker.l>7))fail('the tanker is '+autos.tanker.l+' m long - that is a van')
if(!(autos.tanker.speed<28))fail('the tanker tops '+autos.tanker.speed+' m/s: it should be slow enough that '
 +'meeting one is a decision, not a surprise')
if(!/a\.p\.tanker&&!a\.blowAt/.test(walker))fail('shooting a tanker does nothing')
if(!/if\(v>13\)ignite\(this,a,\.45\)/.test(game))fail('ramming a tanker at speed does nothing')
if(!/a\.leak=\(a\.leak\|\|0\)\+1/.test(game)||!/a\.leak=\(a\.leak\|\|0\)\+1/.test(walker))
 fail('there is no leak before the bang - a tanker that goes up with no warning is just unfair')
if(!/'tanker'/.test(traffic))fail('tankers never appear in traffic, so nobody will ever meet one')

// --- and the cars he asked for ---------------------------------------------------------------------------------
for(const id of ['viscount','sprint']){
 if(!autos[id])fail('the new car "'+id+'" is gone')
 if(!/'+id+'/.test(traffic)&&!traffic.includes("'"+id+"'"))fail(id+' never appears in traffic')
}
if(!(autos.sprint.speed>autos.sedan.speed))fail('the sports car is no faster than a saloon')

console.log('explosions: '+cubes+' cubes in '+puffs.length+' cohorts across '+pcols.size+' colours, '
 +'with a ground shockwave, rising smoke and debris · wrecked cars catch fire · the tanker is '
 +autos.tanker.l+' m, leaks before it goes, and is set off by a shot or a ram over 13 m/s')

// --- the helicopter: hit it, see it, then watch it come down ------------------------------------------------
// Robert: "im shooting right at the helicopter but i see no visual indication on the helicopter that its
// been hit. i should be able to shoot it a few times, see sparks come offf of it as the bullets hit it,
// then it should start smoking and gracefgully fall out of the sky and crash land on the ground with a
// big explosion."
//
// The cause of "no visual indication" was not the damage - it was the SPARKS. `spray` takes a height
// and the hit code did not pass one, so every hit threw its sparks at ground level. Shooting a
// helicopter put sparks on the road forty feet below it.
if(!/g\.spray\(x1,y1,'#ffcb3c',air\?9:4,air\?\.2:\.12,false,z1\)/.test(walker))
 fail('hit sparks are not placed at the height of the hit, so shooting anything above you shows nothing')
if(!/if\(air\)\{/.test(walker))fail('an aircraft hit looks exactly like a hit on a parked car')
const airsrc=readFileSync('city/air.js','utf8')
if(!/a\.hp>0&&a\.hp<68&&!a\.shot/.test(airsrc))
 fail('a damaged helicopter shows nothing until the moment it dies, so there is no way to tell you are '
  +'getting anywhere')
if(!/hurt>\.72&&Math\.random\(\)<h\*16/.test(airsrc))fail('a nearly-dead helicopter shows no fire')
if(!/a\.fallT=\(a\.fallT\|\|0\)\+h/.test(airsrc))fail('the fall has no clock, so it cannot build')
if(/a\.vz-=13\*h/.test(airsrc))fail('a downed helicopter drops like a stone again instead of sinking')
if(!/a\.a\+=\(a\.spin\|\|5\)\*Math\.min\(1,a\.fallT\*\.7\)\*h/.test(airsrc))
 fail('the spin starts at full tilt rather than winding up - that reads as a switch, not a failure')
if(!/boom\(g,a\.x,a\.y,0,2\.1\)/.test(airsrc))fail('the crash is no bigger than a car going up')

console.log('helicopter: sparks at the height of the hit, smoke from two thirds health and fire near the '
 +'end, a fall that sinks and winds up rather than dropping, and a 2.1x explosion where it lands')
