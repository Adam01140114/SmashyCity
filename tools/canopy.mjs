// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// Trees are not poles.
//
// Robert, with a screenshot of himself buried under Cathedral Woods at night: "why do the headlights
// go through the trees like this its not relaisitc. also the trees dont go fully transparent so i cant
// see myself or the surrounding cops". Two separate faults, both mine, both from trusting a number.
//
// 1. A 13 m pine's ITEM BOX is 0.65 x 0.65 - the trunk. The canopy you actually look at is modelled,
//    not boxed. The glow occluder took the item at its word, so every headlight shone through the
//    foliage: it was only ever blocked by a 65 cm pole.
// 2. The see-through cut skipped itself when the camera was nearly overhead (`reach > .12`), which is
//    exactly what a dense wood does - it pushes the camera straight up. So under a canopy the cut
//    never ran at all. I added that guard myself, for the top-down case.
import {readFileSync} from 'fs'
import {World,B} from '../city/world.js'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const third=readFileSync('city/third.js','utf8')

// --- the real shape of a tree -------------------------------------------------------------------------
const w=new World(413)
let tree=null
for(let j=-60;j<=60;j+=3)for(let i=-30;i<=30;i+=2){
 w.stream(i*B,j*B,0);const c=w.at(i*B,j*B);if(!c)continue
 for(const o of c.items)
  if(/^(tree|pine)$/.test(o.type||'')&&(!tree||o.h>tree.h))tree=o
}
if(!tree)fail('no tree found at all')
if(!(tree.h>6))fail('the tree found is only '+tree.h+' m tall - not representative')
if(!(tree.w<2))fail('a tree item is '+tree.w+' m wide now; this check assumed the box was the trunk')

// --- the occluder has to widen it -----------------------------------------------------------------------
if(!/TREE_CANOPY/.test(third))
 fail('nothing widens a tree for the light occluder, so headlights shine through the foliage again')
const widen=(third.match(/const hw=tree\?Math\.max\(o\.w,Math\.min\(([\d.]+),o\.h\*([\d.]+)\)\)\/2/)||[])
if(!widen.length)fail('the canopy widening is gone or rewritten - re-read this check before changing it')
const cap=+widen[1],frac=+widen[2]
const got=Math.max(tree.w,Math.min(cap,tree.h*frac))
if(!(got>tree.w*3))fail('a '+tree.h.toFixed(0)+' m tree blocks only '+got.toFixed(1)+' m of light, up from '
 +tree.w+' - that is still a pole, not a canopy')
if(got>9)fail('a tree blocks '+got.toFixed(1)+' m of light: that is a wall, and glows will pop out behind it')

// --- the cut must not give up when you are looked at from above --------------------------------------------
const cut=(third.match(/if\(uCut>0\.\)\{[^']*/)||[])[0]||''
if(!cut)fail('cannot find the cut shader')
if(/if\(reach>\.12\)\{[^}]*\}\}/.test(cut)&&!/else\{/.test(cut))
 fail('the cut still skips itself when the camera is overhead - which is exactly what a dense wood does, '
  +'so you cannot see yourself under a canopy')
if(!/else\{hit=length\(d\)<uCut;\}/.test(cut))
 fail('there is no overhead case: looking straight down, the sight column degenerates and the right '
  +'answer is a plain cylinder round you, not "no cut at all"')
if(!/bool over=vWorld\.y>uFocus\.y\+uLift/.test(cut))
 fail('the cut no longer limits itself to things ABOVE you - it would eat the ground')

console.log('canopy: a '+tree.h.toFixed(0)+' m tree claims '+tree.w+' m and blocks light across '
 +got.toFixed(1)+' m · the cut has an overhead case, so a wood cannot hide you from yourself')
