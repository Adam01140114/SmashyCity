import assert from 'node:assert/strict'
import {readdir,readFile} from 'node:fs/promises'

// ---------------------------------------------------------------------------------------------------
// Everything the world DRAWS, as opposed to everything it places.
//
// Why this file exists: four times in two iterations I went looking for a feature, found nothing in the
// module that owns the region, and started building a second copy of something that was already there.
// Aerial perspective, the windmill sails, the wet-road reflections and the level crossing - every one of
// them drawn every frame by a function with a name like `life` or `eventArt`, in a module I had no
// reason to open, and so invisible to any search for item types or `add(...)` calls. It is the same trap
// already written down after Amber Falls, and writing it down was not enough: what was missing was a
// list you can grep.
//
// So: this is the list, and the check below fails when it goes stale. A new drawing function has to be
// registered here, which is the point - the register is the thing the next agent will find.
//
// Read it as: module:function, how many boxes it draws, and the zones and item types it keys on, all
// pulled out of the code itself rather than described by hand.
const DRAWN = `
 alder.js:life                 8  lodge bivouac landing beaconHouse
 fauna-bamboo.js:bambooFauna   4  giant pandas in the Bamboo grove, red pandas there and on the Karst pillars
  fauna-birds.js:birdsFauna  71  ten wild birds: a skein of geese in a V 55 m up, a starling murmuration that pulses, swallows cutting low over a field, a stork on a stick nest on a roof, a woodpecker clinging upright to a trunk, a barn owl on a fence post that quarters the field after dark, a cock pheasant that flushes straight up, a pair of hopping magpies, a kingfisher that dives off a stake, and a golden eagle mantled on a crag
 fauna-city.js:cityFauna       3  the pigeon flock that bursts when a car comes near, and the stray cat
 fauna-coast.js:coastFauna    18  pelicans in a line over the water, harbour seals hauled out on the rocks
 fauna-desert.js:desertFauna   1  the coyote and the roadrunner
 fauna-sea.js:seaFauna        69  the ten of the salt water: a whale blowing and sounding, a line of orcas with their fins up, a manta under the surface, a smack of jellyfish, one shark fin and its wake, a cormorant drying its wings on a post, oystercatchers lifting off the tide line, a turtle basking and swimming, a row of puffins on a ledge, and a gannet dropping vertically into the sea
 fauna-sky.js:skyFauna        15  bats after dark, and the mob of crows that lifts off a field by day
 fauna-volcanic.js:volcanicFauna 3  vultures circling over the lava, lizards basking on the hot rock
 careers.js:visuals            1  -
 chop.js:chopArt               3  -
 civic.js:cityLife            13  parasol playset crane
 curb.js:sidewalks             2  -
 discovery.js:signalLights     1  kiln receiver
 earth.js:cascade              3  -
 earth.js:fieldLife           14  Ash plains / Lava fields / Open ocean / campfire
 errands.js:advance            8  -
 finish.js:verge               2  -
 frontier.js:life              7  ribbon tower / Kestrel Canyon - the hovering kestrels
 glasswater.js:glasswaterFalls 3  -
 interiors.js:insideStep      17  everything inside a building that MOVES: the lift cab and its doors travelling between floors, the front doors sliding apart as you walk up, and the people walking room to room. Drawn per frame on purpose - the rooms themselves are placed items (inside.js) and a chunk mesh is built once, so nothing that depends on WHEN can live there
 happenings.js:eventArt       50  (THE LAND HERDS MOVED OUT to city/fauna-herds.js and the rest of the animals to city/fauna-*.js, asked by the chain in city/fauna.js before this ladder runs; the files that draw through the handed-in plain/put rather than calling s.box directly are not found by the scan above, which is this register's blind spot) Rail line - the train and the LEVEL CROSSING; Army base - the watchtower SEARCHLIGHTS; deer, reindeer, cattle, sheep, camels, gummy bears, festivals, treasure
 happenings.js:knocked         1  wildlife that has been run over: one animal's boxes pivoted about its feet so it topples, keyed off reactions.js struck (deer and sheep so far)
 happenings.js:skyScene        3  -
 living.js:streetLife          4  -
 living.js:transit            13  -
 mesa.js:life                  2  bloom dish
 metro.js:cityDetails          1  garage
 neighborhood.js:blockLife     1  crane island stall house
 nightlife.js:nightCrowd      10  stall
 outdoors.js:outdoors          1  -
 rhythm.js:blockArt            1  office
 rhythm.js:emergencyArt        1  -
 rhythm.js:wildlife            8  -
 runoff.js:drawRocks           3  -
 scenic.js:life                9  millWheel northShop beaconHouse seaStack
 shops.js:shopLife             9  -
 wilds.js:life                 8  trailCache ridgeCafe beacon
`
// Other things that are drawn rather than placed and do NOT show up above, because they are not
// `s.box` at all. Listed so the register is honest about its own blind spot:
//   - third.js lights()      the glows at night, and their reflections streaking down a WET ROAD
//   - third.js ground/item shaders   the sun rule, contact shade, AERIAL PERSPECTIVE (scene.fog)
//   - third.js `turning`     the WINDMILL SAILS, built as their own mesh and spun every frame
//   - horizon.js             the far hills, the clouds and the haze beyond the streamed chunks
//   - lavabank.js glow       the emissive layer over a lava river, by position not by colour

const registered=new Map(DRAWN.trim().split('\n').map(l=>{
 const m=l.trim().match(/^(\S+)\s+(\d+)\s+(.*)$/)
 assert(m,'the register has a line that does not parse: '+l)
 return [m[1],+m[2]]
}))

const base=new URL('../city/',import.meta.url)
const found=new Map()
for(const f of (await readdir(base)).filter(n=>n.endsWith('.js'))){
 const src=await readFile(new URL(f,base),'utf8')
 const parts=src.split(/\nexport function /)
 for(let i=1;i<parts.length;i++){
  const name=parts[i].match(/^(\w+)/)?.[1]
  const body=parts[i].split(/\nexport (function|const|class) /)[0]
  // ...and in the fauna family, `scene()` as well: city/fauna.js hands every painter a door for the
  // mark an animal leaves on the world (a wake, a ripple, a dust plume) alongside plain and put, and
  // a box drawn through it is every bit as drawn-rather-than-placed as one through s.box. Scoped to
  // fauna*.js on purpose - city/acoustics.js exports a function called `scene` and city/main.js calls
  // it, so counting that name everywhere would register a function that draws nothing.
  const doors=f.startsWith('fauna')?/\b(s\.box|scene)\(/g:/\bs\.box\(/g
  const n=(body.match(doors)||[]).length
  if(name&&n)found.set(f+':'+name,n)
 }
}

for(const [k,n] of found){
 assert(registered.has(k),k+' draws '+n+' boxes every frame and is not in the register at the top of '
  +'tools/drawn.mjs. Add it - the register is how the next agent finds a feature that is drawn rather '
  +'than placed, which is the thing that has caused four near-duplicate builds here.')
}
for(const k of registered.keys())
 assert(found.has(k),k+' is in the register but no longer draws anything. Remove it, or the register '
  +'stops being worth trusting.')
// The box counts are in the register because a feature quietly losing most of its geometry is exactly
// the kind of thing nothing else here would notice. Drift of a couple is editing; half is a loss.
for(const [k,n] of found){
 const was=registered.get(k)
 assert(n>=was*.5&&n<=was*2+4,k+' drew '+was+' boxes when it was registered and now draws '+n
  +'. If that is deliberate, update the register.')
}
const total=[...found.values()].reduce((a,b)=>a+b,0)
console.log('drawn: '+found.size+' per-frame drawing functions over '+new Set([...found.keys()].map(k=>k.split(':')[0])).size
 +' modules, '+total+' drawing calls (s.box, and scene() in the fauna family), all registered - ok')
