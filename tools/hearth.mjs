// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {readFileSync,readdirSync} from 'node:fs'
import {World,B} from '../city/world.js'

// 319 log cabins in the snow village, every one modelled with a stone chimney - models.js draws it -
// and not one of them lit. A cabin in the snow means somebody is inside keeping warm, and from a road
// the only way you can tell is the smoke.
//
// This cannot call the smoke code: it lives inside Getaway.step, needs THREE and a running world. So it
// checks the two things that would actually break it, both of which are real failure modes here: the
// rule being deleted or widened, and the cabins losing the chimney the smoke comes out of.
const src=await readFile(new URL('../city/game.js',import.meta.url),'utf8')
// Matched on a live line, not a commented-out one.
assert(/\n *else for\(const o of w\.near\(p\.x,p\.y,85\)\)\{\n *if\(o\.type!=='cabin'/.test(src),
 'the cabins stopped smoking, or the rule stopped being about cabins')
// `else` matters: it hangs off the volcanic branch, so a chunk is either volcano smoke or hearth smoke
// and never both. Drop the else and every lava field gets cosy chimney smoke as well.
assert(!/\n *for\(const o of w\.near\(p\.x,p\.y,85\)\)\{\n *if\(o\.type!=='cabin'/.test(src.replace(/else for/g,'for X')),
 'the cabin smoke is no longer an `else` on the volcanic branch')
// It must be thinner and slower than the volcano's, which sprays at 1.7 and .75.
const m=src.match(/this\.spray\(o\.x-o\.w\*\.28[^)]*'#e4ebf0',1,([\d.]+),true/)
assert(m,'the hearth plume is gone or has changed shape')
assert(+m[1]<.75,'the hearth plume is '+m[1]+' wide, which is a volcano vent not a fire')

const w=new World(413)
let cabins=0,zones=new Set()
for(let j=-240;j<=430;j++)for(let i=-50;i<=50;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b)continue
 for(const o of b.items)if(o.type==='cabin'){
  cabins++;zones.add(b.zone)
  // The plume starts at the back corner of the roof, so the cabin has to have a roof to put it on.
  assert(o.h>2,'a cabin only '+o.h+' m tall, so the smoke would start at head height')
  assert(o.w>2&&o.l>2,'a cabin '+o.w+'x'+o.l+', which is a shed')
 }
}
assert(cabins>200,'only '+cabins+' cabins in the world')
const CABIN_ZONES=new Set([
 'Snow village',      // world.js: two or three facing the roads, with snowmen and a woodpile
 'Snowcap Divide',    // divide.js: one, as a landmark on the mountain route (tent, cabin, ruin)
])
for(const z of zones)assert(CABIN_ZONES.has(z),'cabins have turned up in "'+z+'", which places none on '
 +'purpose - either something is scattering them or a new zone needs adding to this list with its reason')
// And the model still draws the chimney the smoke is meant to come out of.
// THE CABIN HAS A CHIMNEY FOR THE SMOKE TO COME OUT OF - asked of whatever file draws the cabin.
//
// This used to assert that city/models.js contained the COMMENT "a log cabin: log walls ... stone
// chimney". When the homes were renovated the cabin moved to city/models-homes.js and was rewritten,
// so the sentence existed nowhere and this failed - about a chimney that was still there, still
// called, still smoking. A check pinned to a line of prose in a named file has two silent off
// switches in it: somebody moving the code, and somebody rewording the comment.
const cdir=new URL('../city/',import.meta.url)
const owners=readdirSync(cdir).filter(f=>/^models.*\.js$/.test(f))
 .map(f=>[f,readFileSync(new URL(f,cdir),'utf8')])
 .filter(([,src])=>/t===['"]cabin['"]/.test(src.replace(/\/\/[^\n]*/g,'')))
assert(owners.length===1,'the cabin is drawn by '+(owners.length?owners.map(o=>o[0]).join(' and ')
 :'nothing at all')+' - one of them would silently never draw, and the smoke would have no stack')
assert(/chimney\s*\(/.test(owners[0][1]),'the cabin in city/'+owners[0][0]+' no longer builds a '
 +'chimney, so the hearth smoke rises out of a roof with no stack on it')
console.log('hearth: '+cabins+' cabins in the '+[...zones][0]+', all roofed, all with a chimney drawn and now lit - ok')
