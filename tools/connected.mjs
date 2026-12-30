#!/usr/bin/env node
// EXAMPLE SWEEP WIDENED to +-56 (30 Dec). This gathers one placed example of each model, and at
// +-20 it reached neither the desert nor the valley woods of seed 413 - so every model in those
// places was SKIPPED. Not failed: skipped, silently, with the run green and the only trace being a
// name absent from a list. Two agents hit it on the same afternoon and both correctly declined to
// widen a shared instrument mid-flight, so it is done here, once.
//
// The step stays 2. It is the REACH that was wrong, not the resolution.
// IS THE MODEL ONE OBJECT, AND DOES IT REACH ITS OWN HEIGHT?
//
// Built by the agent that renovated the street furniture, AFTER it had already handed back a report
// saying its work was done. It went back, built this, and found that its own solar array was SEVEN
// DISCONNECTED PIECES: 50 boxes, 8 colours, right height, photographed perfectly from overhead - and
// a pile of parts floating near each other. The cell rows were one piece; two legs and the top row a
// second; the junction box and its cable a third, hanging in mid air; the footings sat BETWEEN the
// legs rather than under either; the top rail floated 13 cm above the panel. The gaps are 13 cm on a
// 6.4 m object, which is exactly why the distant shot looked right.
//
// WHY NOTHING ELSE COULD SEE IT. tools/modelsplit.mjs asks how many boxes and how many colours. It
// cannot ask whether those boxes are ATTACHED TO EACH OTHER - and a renovated model is dozens of
// boxes placed by arithmetic on w, l and h, which is precisely where a part ends up 13 cm from the
// thing it is bolted to. The renovation turned every model from six boxes into fifty, so this class
// of defect went from impossible to likely in one afternoon.
//
// TWO TRAPS IN WRITING IT, both found the hard way by its author:
//  1. NOT a pairwise "does this box touch any other" test. That passes a whole detached CLUSTER - a
//     junction box with a cable off it is three boxes that touch each other and nothing else, and
//     each one looks fine alone. Union-find, and count the islands.
//  2. poly() and line() CARRY GEOMETRY TOO. Walking box() alone calls every model that joins its
//     parts with a quad or a stroke - a palm's fronds, a bridge's cables, a rail between two posts -
//     disconnected. Folding them in as the bounding box of their own points cleared five false
//     alarms at once and halved the crane's count.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'fs'
import {SWEEP} from './sweep.mjs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}

// SCATTERED ON PURPOSE. Read this list as the argument it is, not as a list of exceptions: some
// things genuinely are several objects, and a check that calls them broken teaches people to ignore
// it. Flowers, bushes and fronds are meant to be separate clumps; a suspension bridge spans gaps by
// definition; a cone built lying down is "short" because it has been knocked flat on purpose.
// ITEMS WHOSE DECLARED HEIGHT IS NOT THEIR OWN. A roofdoor is the little hut that caps a tower: the
// world gives it the TOWER's height - 70.6 m on the one measured here - and it draws a 7.4 m hut on
// top. Reporting that as "reaches 11% of its height" is the check misreading what h means, not the
// model being wrong, so these are exempt from the height half and still held to the connectivity
// half, which is the half that matters for them.
const CAPS=new Set(['roofdoor','troof'])
// 'lavacrust' AND 'glassflow' CAME OFF THIS LIST and the reason is worth keeping, because the
// exemption hid a real fault for as long as it stood. They were put here when a crust plate was a
// slab plus two loose glow strips and a glass flow was a slab plus three facets - genuinely several
// pieces. Both are renovated models now (city/models-volcanic.js, 24 and 30 boxes) and both are one
// solid thing, so the exemption had stopped describing them. It was ALSO the only thing standing
// between this check and the plate's own box, which was drawn with its base at h/2 and so hovered up
// to 31 cm above the stone on every plate on both banks of the lava river - invisible from a car,
// invisible to the box count, the colour count, the height and the photograph, and exempted here.
//
// NOTE FOR WHOEVER WIDENS THE SWEEP: taking them off does not by itself guard them. The sweep below
// is +-20 chunks of seed 413 and never reaches a volcanic region, so all five volcanic models are
// skipped for want of a placed example rather than by exemption. The fault above was found by
// running this file's own union-find against items pulled from a real volcano region by hand.
// workbay IS SCATTERED BY ITS OWN DESIGN, and its source says so: its boxes are non-blocking
// scenery the car drives straight through, so "the clutter can stand where it reads best instead of
// where it would be safe". Five shelf boards hanging at even spacings are a rack on the venue's own
// wall, and the wall is not part of this item. That is a group of objects, not a part that drifted.
//
// Two others found the same day WERE faults and were fixed rather than listed here, which is the
// distinction this set exists to protect: bambooStand's dry cane stepped sideways 26 cm between
// segments 16 cm wide and floated in three pieces, and tor's peeling flake was hung off a fraction
// of w instead of off the hashed centre of the slab it peels from, so it stood in mid-air on one
// hash in sixteen. A model that depicts several things belongs here. A model that came apart does not.
const SCATTERED=new Set(['workbay','vergeBloom','shrub','palm','suspension','hay','tulipbed','gardenBed',
 'scraps','cotton','basin','island','helipad','tumbleweed','cone','deck',
 'sandbag','logstack','woodpile','grave','mesh','crail','target','vista','marker'])

const dir=new URL('../city/',import.meta.url)
const FILES=readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f)&&!/^models-v-/.test(f))
const owner=new Map()
for(const f of FILES)for(const m of readFileSync(new URL(f,dir),'utf8')
 .replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
 .matchAll(/t===['"]([a-zA-Z]+)['"]/g))if(!owner.has(m[1]))owner.set(m[1],f)
assert(owner.size>80,'only '+owner.size+' claimed types found - the sweep is not reading the category '
 +'files, and a check that looks at nothing passes at nothing')

const {prop}=await import('../city/models.js')
const {World}=await import('../city/world.js')
const B=48,w=new World(413),eg=new Map()
// STEP 1, NOT 2 - A TYPE THIS SWEEP NEVER MEETS IS A TYPE THIS CHECK SILENTLY SKIPS.
// The ten river models land in columns the even/even sweep stepped straight over: cascadeStep is
// placed 21 times in seed 413 and appeared in NONE of the sampled chunks, so this check and
// modelsplit.mjs both passed on it by never seeing it. tools/rivermodels.mjs is what noticed, by
// asserting that its own types are reachable BY THE SHARED INSTRUMENTS - which is a pattern worth
// copying. Stepping 1 finds all ten. Four times the chunks, and worth it: a check that quietly
// omits a type is worse than no check, because it reports green over the gap.
for(let i=SWEEP.lo;i<=SWEEP.hi;i+=SWEEP.step)for(let j=SWEEP.lo;j<=SWEEP.hi;j+=SWEEP.step){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c)for(const o of c.items||[])if(o.type&&!eg.has(o.type))eg.set(o.type,{...o})
}
const span=pts=>{const xs=[],ys=[],zs=[]
 for(let i=0;i<pts.length;i+=3){xs.push(pts[i]);ys.push(pts[i+1]);zs.push(pts[i+2])}
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const z0=Math.min(...zs),z1=Math.max(...zs)
 return [(x0+x1)/2,(y0+y1)/2,z0,Math.max(x1-x0,.02),Math.max(y1-y0,.02),Math.max(z1-z0,.02)]}
const rec=()=>({ox:0,oy:0,oz:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh])},
 line(col,wd,x,y,z,a,b,c){if(col)this.out.push(span([x,y,z,a,b,c]))},
 poly(col,...pts){if(col&&pts.length>=9)this.out.push(span(pts))},
 text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})

// FOUND THE DAY THE EXAMPLE SWEEP WAS WIDENED, AND NOT FIXED THE SAME DAY.
//
// Widening the sweep from +-20 to +-56 reached the desert, the valleys, the rail country and the
// candy land for the first time, and twelve models in there came back in pieces. Every one of them
// predates the widening by weeks or months: they were never passing, they were never being LOOKED
// at, which is a different and worse thing.
//
// They are recorded here rather than added to SCATTERED, because SCATTERED means "this is several
// objects on purpose" and I do not know that about these. Some plainly are - a willowrow is a ROW of
// willows and a ruin is broken walls - and some plainly are not. Deciding which is which needs each
// one looked at in the game, and that is a piece of work of its own.
//
// What this list buys in the meantime is the thing that was missing: any model NOT on it that comes
// apart fails, and any model ON it whose count CHANGES fails. So the debt is frozen and visible
// rather than invisible, and nothing new can hide behind it.
// cupcake came OFF this list on 30 December, which is what the list is for. Its four pieces were the
// cupcake and three rafts of sprinkles floating clear of the frosting: eighteen sprinkles dropped at
// a radius that knew nothing about which course of the swirl they were on, so twelve of them were
// sealed inside the frosting and the rest hung in the air off the edge of it. Anchoring every
// sprinkle to the ring its own course leaves showing (city/models-sweets.js) made the model one
// solid piece, and this check asked for the entry back the moment it did.
const KNOWN=new Map([['pylon',16],['barracks',3],['skilift',3],['mast',16],['mart',3],
 ['minipyramid',2],['ruin',2],['willowrow',5],['canopy',2],['roadsideInn',4],['pyramid',16]])

const broken=[],short=[],drifted=[]
let swept=0
for(const [t,f] of owner){
 const o=eg.get(t);if(!o||SCATTERED.has(t))continue
 let pieces=0,lack=0
 for(let gx=0;gx<4;gx++)for(let gy=0;gy<4;gy++){
  const r=rec();try{prop(r,{...o,x:gx*3+.25,y:gy*5+.5,z0:0,g:0,base:0})}catch(e){continue}
  if(!r.out.length)continue
  const z1=Math.max(...r.out.map(b=>b[2]+b[5]))
  if(o.h>.4&&!CAPS.has(t)&&z1<o.h*.85)lack=Math.max(lack,1-z1/o.h)
  const par=r.out.map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i},pad=.12
  for(let a=0;a<r.out.length;a++)for(let b=a+1;b<r.out.length;b++){
   const A=r.out[a],C=r.out[b]
   if(Math.abs(A[0]-C[0])<=(A[3]+C[3])/2+pad&&Math.abs(A[1]-C[1])<=(A[4]+C[4])/2+pad
    &&A[2]<=C[2]+C[5]+pad&&C[2]<=A[2]+A[5]+pad){const ra=find(a),rb=find(b);if(ra!==rb)par[ra]=rb}
  }
  const roots=new Set();for(let i=0;i<r.out.length;i++)roots.add(find(i))
  pieces=Math.max(pieces,roots.size)
 }
 swept++
 if(pieces>1){
  if(!KNOWN.has(t))broken.push(t+' is '+pieces+' separate pieces ('+f+')')
  else if(KNOWN.get(t)!==pieces)drifted.push(t+' was '+KNOWN.get(t)+' pieces when it was recorded and is now '+pieces+' ('+f+')')
 }else if(KNOWN.has(t))drifted.push(t+' is whole now - take it off the KNOWN list in tools/connected.mjs')
 if(lack>0)short.push(t+' reaches only '+Math.round((1-lack)*100)+'% of its own height ('+f+')')
}
assert(swept>40,'only '+swept+' models actually built - the sweep found no placed examples, so this '
 +'check would pass by measuring nothing')
if(broken.length||short.length||drifted.length)assert.fail((broken.length+short.length+drifted.length)+' model(s) are not one solid thing:\n  '
 +broken.concat(short,drifted).join('\n  ')
 +'\n\nA model made of dozens of boxes placed by arithmetic ends up with a part 13 cm from what it is '
 +'bolted to, and nothing else here can see that: box and colour counts are right, the height is '
 +'right, and from any distance it photographs perfectly. If a model is MEANT to be scattered - '
 +'flowers, fronds, a bridge spanning a gap, a cone knocked flat - add it to SCATTERED at the top '
 +'with the reason, rather than loosening the test.')
console.log('connected: '+swept+' models built at 16 positions each. Every one is a single solid piece '
 +'that reaches its own height EXCEPT '+KNOWN.size+' recorded as already broken before the sweep was '
 +'wide enough to reach them - '+[...KNOWN.keys()].join(', ')+' - which are frozen at their current '
 +'piece counts so nothing new can hide behind them. '+SCATTERED.size+' more are scattered by design.')
