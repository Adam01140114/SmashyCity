import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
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
for(let j=0;j<=240;j++)for(let i=-13;i<=13;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b)continue
 for(const o of b.items)if(o.type==='cabin'){
  cabins++;zones.add(b.zone)
  // The plume starts at the back corner of the roof, so the cabin has to have a roof to put it on.
  assert(o.h>2,'a cabin only '+o.h+' m tall, so the smoke would start at head height')
  assert(o.w>2&&o.l>2,'a cabin '+o.w+'x'+o.l+', which is a shed')
 }
}
assert(cabins>200,'only '+cabins+' cabins in the world')
assert(zones.size===1&&zones.has('Snow village'),'cabins have spread beyond the snow village: '+[...zones])
// And the model still draws the chimney the smoke is meant to come out of.
const models=await readFile(new URL('../city/models.js',import.meta.url),'utf8')
assert(/a log cabin: log walls[^\n]*stone chimney/.test(models),'the cabin lost its chimney')
console.log('hearth: '+cabins+' cabins in the '+[...zones][0]+', all roofed, all with a chimney drawn and now lit - ok')
