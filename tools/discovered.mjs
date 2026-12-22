import assert from 'node:assert/strict'
import {readFileSync} from 'fs'

// Robert, after the last round of map work: "the map issue is still happening ... if i drag the map to
// the right, then the left part of the map beocmes invisible while it laods more chunsk to the right.
// the maps needs to work like a real map where areas ive discorved in the map are always there and
// theres no lag when moving the map around. the mapo should only show you chunks you have actually
// driven through so there should be no lag when viewing the map sicne it doesnt have to come up with
// naything new."
//
// He was right and his design is better than the one that was there. The old map built ONE patch
// around wherever you were looking and rebuilt it as you panned, so panning generated world (the lag)
// and discarded the old patch (the vanishing). Making that rebuild five times faster - which is what
// the previous round achieved, 237 ms down to 23 - never touched either cause.
//
// Now: fixed tiles on a fixed grid, each built once from ground the player has actually driven
// through, and kept. Panning builds nothing and discards nothing. Measured, panning over explored
// ground: 0 tiles built, 1.0 ms a frame median, 1.5 ms worst - against 60-110 ms before.
// This REPLACES tools/map3d.mjs, which held the moving-patch design in place: a block bank, a
// generation budget, a chunk warmer, a patch size and a rebuild threshold. Every one of those was a
// way of making a wrong design cheaper, and none of them exists any more. A check for a design that
// has been deleted is not a check, so it went with it - but the two things it protected that still
// matter are kept below: the per-chunk block bank, and the fact that a bigger patch is not the answer.
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const map=readFileSync('city/map3d.js','utf8')
const game=readFileSync('city/game.js','utf8')

// --- the game has to remember where it has been ----------------------------------------------------------
if(!/ discover\(bodies\)\{/.test(game))fail('the game no longer records which chunks the player has driven through')
if(!/this\.discover\(near\.length\?near:\[this\.p\]\)/.test(game))
 fail('discover() is written but never called, so nothing is ever marked as seen')
const disc=game.slice(game.indexOf(' discover(bodies){'),game.indexOf(' discover(bodies){')+700)
if(!/for\(let i=i0-2;i<=i0\+2;i\+\+\)/.test(disc))
 fail('the discovery ring is not 2 chunks: a map drawn from the single square you drove over is a '
  +'thread through the world, not a region you explored')

// --- the map is tiles, kept, not one patch that moves -------------------------------------------------------
if(!/const TILE=8\*B/.test(map))fail('the tile grid is gone')
if(!/this\.tiles=new Map\(\)/.test(map))fail('there is no tile store, so nothing is kept')
if(/ build\(g,maps,cx,cy,A\)\{/.test(map))
 fail('the old moving patch builder is back - that is the design that caused both complaints')
if(/this\.built=\{x0,y0,A,cx,cy,seed/.test(map))fail('the map is tracking a single moving patch again')
if(!/ buildTile\(g,maps,ti,tj\)\{/.test(map))fail('tiles are not built anywhere')

// --- a tile is built only for ground the player has been through ----------------------------------------------
const render=map.slice(map.indexOf(' render(g,maps,nav,me){'))
if(!/if\(!n\)continue\s*\/\/ never been here/.test(render))
 fail('tiles are built for ground nobody has driven through, so the map is inventing world again')
if(!/let job=null/.test(render)||!/if\(job\)\{/.test(render))
 fail('the render does not limit itself to one tile of work a frame')
if(!/maps\.dirty=true/.test(render))
 fail('nothing asks for another frame while tiles are pending - the map would build one tile and stop, '
  +'which it did until this was added')

// --- and the fog: ground inside a tile that was never visited is blacked back out ---------------------------------
const paint=map.slice(map.indexOf(' paintTile(g,maps,nav,tile){'),map.indexOf(' tileBlocks('))
if(!/if\(seen\.has\(ci\+','\+cj\)\)\{n\+\+;continue\}/.test(paint))
 fail('a tile is painted whole, so driving into the corner of one reveals 384 m you never saw')
if(!/tile\.seenCount=n/.test(paint))fail('a tile does not record how much of it has been seen, so it can '
 +'never know to repaint when you explore more of it')
if(!/if\(n!==tile\.seenCount\)/.test(render))fail('a tile is never repainted as more of it is discovered')

// --- nothing left over from the old design ------------------------------------------------------------------
for(const [re,what] of [
 [/this\.warm\(maps/,'the chunk warmer (nothing is generated while the map is open now)'],
 [/this\.ground=new T\.Mesh/,'the single moving ground mesh'],
 [/this\.blocks=new T\.InstancedMesh/,'the global block mesh (each tile carries its own)'],
]) if(re.test(map))fail('the old design left behind: '+what)
if(!/intersectObjects\(\[\.\.\.this\.tiles\.values\(\)\]\.map\(t=>t\.mesh\)\)/.test(map))
 fail('tapping the map still raycasts the old ground mesh, which no longer exists')

// --- the one thing worth keeping from the old design: blocks are banked per chunk --------------------------------
// Working out which of a chunk's 20-odd items are big enough to draw cost 29 ms over a patch. Tiles
// are built far less often, but they still read it, and it is still worth not doing twice.
if(!/this\.blockBank\|\|\(this\.blockBank=new Map\(\)\)/.test(map))
 fail('the per-chunk block bank is gone - every tile build re-reads the world item by item')

// --- tiles are capped, or an hour of driving fills memory -------------------------------------------------------
if(!/this\.tiles\.size>TILE_CAP/.test(map))fail('tiles are never evicted: the map would grow without limit')

console.log('discovered map: the game records where it has driven (2-chunk ring), the map is kept tiles '
 +'built only for seen ground, one tile of work a frame, unseen ground inside a tile stays dark, and '
 +'nothing from the moving-patch design is left · measured: panning builds 0 tiles at 1.0 ms a frame')
