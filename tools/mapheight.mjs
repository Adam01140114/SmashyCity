// DOES THE MAP KNOW THE WORLD HAS HEIGHT IN IT?
//
// The world stopped being flat (GEOGRAPHY.md). A map that still draws it as a flat plan is not
// merely out of date, it is actively misleading: you look at the minimap, see a street, drive at it
// and meet a hillside. So city/relief.js turns the height field into map ink, and this check asks
// the four questions that can go wrong without anything looking broken.
//
//  1. THE INK FOLLOWS THE GROUND. A hillside and a plain must not come out as the same picture, and
//     the picture must come from the terrain rather than from the tile's position on the grid.
//  2. THE EDGES AGREE. Two neighbouring tiles share a row of texels. They are built independently,
//     never talk, and must produce the same bytes there - or the map grows a faint grid of lines
//     along every chunk edge, which is AUDIT.md's seam rule applied to a picture instead of a mesh.
//  3. SAME SEED, SAME MAP. Pure in (seed, level, tile indices): the cache key carries all of them,
//     and the AUDIT.md trap this guards is a key that quietly drops the position and hands one
//     hill's shading to another.
//  4. THE MAPS ACTUALLY USE IT. The minimap and the paper map have to paint the thing. A perfect
//     relief module nobody calls is the most convincing kind of nothing.
//
// It runs on the numbers, not on a canvas, because relief.js keeps the texel maths (texels()) apart
// from the canvas it ends up on - a check that needed a browser to ask whether the map knows about a
// hill is a check that never gets run.
import assert from 'node:assert/strict'
import {readFileSync} from 'fs'
import {RELIEF,texels,tintAt,rise,levelFor,spanOf} from '../city/relief.js'
import {height} from '../city/terrain.js'

const SEED=413
const M=RELIEF.n+1
const mode={shade:true,tint:1,k:'s1.00'}
// how much two pictures differ, 0..255 a channel, averaged over every texel
const differ=(a,b)=>{let s=0;for(let i=0;i<a.px.length;i++)s+=Math.abs(a.px[i]-b.px[i]);return s/a.px.length}
// the spread of a picture's own texels: a plain is near-uniform, a hillside is not
const spread=d=>{
 let lo=255,hi=0
 for(let i=0;i<d.px.length;i+=4){const v=(d.px[i]+d.px[i+1]+d.px[i+2])/3*(d.px[i+3]/255)
  if(v<lo)lo=v;if(v>hi)hi=v}
 return hi-lo
}
// Find a tile with real relief in it and one with very little, by asking the terrain rather than by
// naming coordinates - a check pinned to a place stops testing the moment the world moves (AUDIT.md).
let hilly=null,plain=null
for(let ti=-28;ti<=56&&!(hilly&&plain);ti++)for(let tj=-18;tj<=30;tj++){
 const d=texels(SEED,0,ti,tj,mode),range=d.hi-d.lo
 if(!hilly&&range>22)hilly={ti,tj,d,range}
 if(!plain&&range<1.2)plain={ti,tj,d,range}
 if(hilly&&plain)break
}
assert(hilly,'no tile anywhere in the sampled world has more than 22 m of relief across '+spanOf(0)
 +' m. Either the terrain went flat again or the map is reading the wrong field')
assert(plain,'no tile anywhere is within 1.2 m of level - this check cannot tell "the map follows '
 +'the ground" from "the map always draws the same thing" without one')

// --- 1. the ink follows the ground ---------------------------------------------------------------
const sh=spread(hilly.d),sp=spread(plain.d)
assert(sh>26,'a tile with '+hilly.range.toFixed(1)+' m of relief in it comes out almost uniform '
 +'(spread '+sh.toFixed(1)+' of 255). The map is drawing a flat plan over a hill')
assert(sh>sp*3,'the hillside ('+sh.toFixed(1)+') is barely more varied than the plain ('
 +sp.toFixed(1)+'): whatever the map is drawing, it is not the shape of the ground')
// and the colour has to say how HIGH, not only which way the ground tips
const lowT=tintAt(2),highT=tintAt(140)
assert(Math.abs(lowT.r-highT.r)+Math.abs(lowT.g-highT.g)+Math.abs(lowT.b-highT.b)>90,
 'the height ramp gives 2 m and 140 m near enough the same colour, so a low district and a high one '
 +'read the same on the map')
for(const [a,b] of [[0,15],[15,45],[45,120],[120,400]])
 assert(rise(b)-rise(a)>.03,'the ramp is flat between '+a+' m and '+b+' m: everything in that band '
  +'is one colour, which is the whole city if it happens near the bottom')

// --- 2. two neighbouring tiles agree along the edge they share -------------------------------------
// The right-hand column of texels of tile (ti,tj) sits on exactly the same ground as the left-hand
// column of (ti+1,tj). Built apart, never in touch: if these ever differ the map grows a seam.
for(const [ti,tj] of [[hilly.ti,hilly.tj],[plain.ti,plain.tj],[hilly.ti,hilly.tj+1]]){
 const A=texels(SEED,0,ti,tj,mode),Bx=texels(SEED,0,ti+1,tj,mode),By=texels(SEED,0,ti,tj+1,mode)
 for(let a=0;a<M;a++){
  const l=((a*M)+(M-1))*4, r=((a*M)+0)*4
  for(let ch=0;ch<4;ch++)assert.equal(A.px[l+ch],Bx.px[r+ch],
   'tile '+ti+','+tj+' and its neighbour to the east disagree on the row of texels they share '
   +'(texel '+a+', channel '+ch+': '+A.px[l+ch]+' vs '+Bx.px[r+ch]+'). That is a visible line down '
   +'every chunk edge of the map')
 }
 for(let k=0;k<M;k++){
  const t=(((M-1)*M)+k)*4, u=(k)*4
  for(let ch=0;ch<4;ch++)assert.equal(A.px[t+ch],By.px[u+ch],
   'tile '+ti+','+tj+' and its neighbour to the north disagree on the row they share (texel '+k
   +', channel '+ch+')')
 }
}

// --- 3. same seed, same map; different ground, different map ---------------------------------------
assert.equal(differ(texels(SEED,0,hilly.ti,hilly.tj,mode),hilly.d),0,
 'the same tile built twice is not the same picture - the map is not deterministic, so two runs of '
 +'one seed give two different maps')
assert(differ(texels(SEED+1,0,hilly.ti,hilly.tj,mode),hilly.d)>1.5,
 'another seed gives the same picture for this tile: the map is not reading the world at all')
assert(differ(texels(SEED,0,hilly.ti+3,hilly.tj+2,mode),hilly.d)>1.5,
 'a tile 3 x 2 tiles away comes out identical. Somewhere a cache key or a sample has lost its '
 +'position term, which is exactly the trap AUDIT.md "Hashing a position" describes')
// a coarser level of the same ground must still be the same ground, not a different world
const wide=texels(SEED,2,hilly.ti>>2,hilly.tj>>2,mode)
assert(wide.hi>=hilly.d.lo-1&&wide.lo<=hilly.d.hi+1,
 'level 2 over the same ground reports heights that do not overlap level 0 - the levels are not '
 +'sampling one world')
// the level a caller gets has to follow how close they are zoomed in
assert(levelFor(2.2,200,200)<levelFor(.35,3600,2000),
 'zooming out does not pick a coarser tile: the paper map would ask for thousands of fine tiles')
assert.equal(levelFor(2.2,200,200),0,'the minimap is not drawn at the finest level')

// --- 4. the maps actually paint it -----------------------------------------------------------------
// Asked of the behaviour rather than of a spelling: whichever name they import it under, the
// minimap's draw and the paper map's draw have to reach into relief.js.
const names=Object.keys(await import('../city/relief.js'))
const painters=names.filter(n=>/^paint/.test(n))
// the body of a method, bounded by where the NEXT method starts rather than by a character count -
// a fixed window runs off the end into unrelated code and then this is reading somebody else's lines
// (AUDIT.md, "a check pinned to a spelling")
const bodyOf=(src,from,what)=>{
 const a=src.indexOf(from);assert(a>=0,'cannot find '+what+' - this check is reading nothing')
 const rest=src.slice(a+from.length)
 const m=rest.match(/\n [A-Za-z_$][\w$]*\(/)
 return rest.slice(0,m?m.index:rest.length)
}
const paints=(src,from,what)=>{
 assert(/from\s*'\.\/relief\.js'/.test(src),what+' is in a file that does not import '
  +'city/relief.js, so the map cannot be drawing any relief')
 const body=bodyOf(src,from,what)
 assert(painters.some(n=>new RegExp('\\b'+n+'\\s*\\(').test(body)),
  what+' never calls any of relief.js\u2019s painting functions ('+painters.join(', ')+'), so '
  +'whatever else is true it is still drawing the world as a flat plan')
}
paints(readFileSync('city/scene.js','utf8'),' radar(el,g,t,focus,nav){','the minimap (scene.js radar)')
const nav=readFileSync('city/nav.js','utf8')
paints(nav,' paintChunks(','the paper map and the 3D map\u2019s ground (nav.js paintChunks)')
assert(/reliefLegend\s*\(/.test(nav),'the paper map has no height legend, so its colours are '
 +'decoration rather than something a player can read a height off')

console.log('map height: the map reads the ground - a '+hilly.range.toFixed(0)+' m tile paints at '
 +'spread '+sh.toFixed(0)+'/255 against '+sp.toFixed(0)+' for a '+plain.range.toFixed(1)+' m one; '
 +'neighbouring tiles agree byte for byte on the texels they share (no seam at a chunk edge); the '
 +'picture is pure in seed, level and position; the minimap and the paper map both paint it, and the '
 +'paper map carries the ramp\u2019s legend')
