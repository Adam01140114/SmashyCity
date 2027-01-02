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
globalThis.window=globalThis.window||{THREE:{}}
const {drawnSpread}=await import('../city/models.js')
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const third=readFileSync('city/third.js','utf8')

// --- the real shape of a tree -------------------------------------------------------------------------
const w=new World(413)
let tree=null
// STRIDE 1 ON BOTH AXES (was j+=3 from -60, i+=2 from -30). j+=3 from a multiple of 3 could never land
// on j = 1 (mod 3) - an oasis or a volcano centre (city/world.js, city/horizon.js) - nor on a level
// crossing at mod(j,18)===13 (city/roads.js), so the tallest tree in the world was picked from a sample
// that left out whole rows of it.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let j=-60;j<=60;j+=1)for(let i=-30;i<=30;i+=1){
 w.stream(i*B,j*B,0);const c=w.at(i*B,j*B);if(!c)continue
 for(const o of c.items)
  if(/^(tree|pine)$/.test(o.type||'')&&(!tree||o.h>tree.h))tree=o
}
if(!tree)fail('no tree found at all')
if(!(tree.h>6))fail('the tree found is only '+tree.h+' m tall - not representative')
if(!(tree.w<2))fail('a tree item is '+tree.w+' m wide now; this check assumed the box was the trunk')

// --- the occluder has to widen it -----------------------------------------------------------------------
// This used to read the widening out of city/third.js as a LITERAL - `Math.max(o.w, Math.min(6, o.h*.38))`
// - and check the arithmetic of that guess. The guess is gone: third.js now asks models.js how wide the
// tree it is about to draw ACTUALLY comes out, by drawing it into a recorder and measuring
// (drawnSpread). Measured beats guessed - a pine declares a 0.65 m box and draws 7.55 m of canopy, and
// the old formula would have called it 2.66 - so this checks the PROPERTY the guess was standing in
// for, against the real number, and tools/roofcut.mjs holds the measuring itself.
// (the EXPRESSION, not the word. The word TREE_CANOPY still appears in third.js in the comment that
//  explains why it went - and a check that greps for a word finds its own explanation. That has cost
//  this project a red run twice now: tools/roofcut.mjs made the same mistake in the same week.)
if(/Math\.min\(6,o\.h\*/.test(third))
 fail('the guessed canopy width is back in city/third.js. It is measured now (models.js drawnSpread); '
  +'a guess that reads 2.66 m for a tree that draws 7.55 is how headlights got through foliage.')
if(!/drawnSpread/.test(third))
 fail('nothing widens a tree for the light occluder, so headlights shine through the foliage again')
const [sw,sl]=drawnSpread(tree)
const got=Math.max(sw,sl)*2
if(!(got>tree.w*3))fail('a '+tree.h.toFixed(0)+' m tree blocks only '+got.toFixed(1)+' m of light, up from '
 +tree.w+' - that is still a pole, not a canopy')
if(got>22)fail('a tree blocks '+got.toFixed(1)+' m of light: that is a wall, and glows will pop out behind it')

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
