// UNDERGROWTH ROUND THE TREES.
//
// It lives in groundcover.js, not in the tree's model. The reason recorded when it moved was WRONG
// and is corrected here: I claimed the renderer zeroes a tree's position so a position hash could
// never fire. The cache that does that (looseGeo) is only for debris knocked flying; static items
// reach prop() with their real coordinates. The hash worked all along.
//
// What was actually true: a bush .75 m from the trunk sits under a 9 m pine's skirt and this camera
// looks down, so it was drawn and hidden rather than never drawn. Moving it to the drip line then
// failed tools/sizes.mjs, because a pine's item box is trunk-sized. Ground cover solves both - real
// positions, and nothing there ever claimed to be solid.
//
// So this check asks what matters either way: does a wooded chunk emit bushes round its trees, are
// they outside the canopy, and does the choice vary rather than being all or none?
import {groundCover,BUSH} from '../city/groundcover.js'
import {World} from '../city/world.js'

const fail=m=>{console.error('undergrowth: '+m);process.exit(1)}
const B=48, w=new World(413)

// Record what groundCover draws, with the origin it places each piece at - that origin is the world
// position, which is exactly what was zeroed in the old home.
const run=b=>{
 const out=[]
 const m={ox:0,oy:0,oz:0,pose(){},text(){},line(){},lift(){},building(){},
  box(x,y,z,ww,l,h,c){out.push({x:m.ox+x,y:m.oy+y,z,w:ww,l,h,c})}}
 groundCover(m,b,()=>0,B,()=>'grass',false)
 return out
}

// Find wooded chunks with trees in them.
let chunks=0, treesSeen=0, eligible=0, ringed=0, offsets=[]
for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
 let b; try{ w.stream(i*B,j*B,0); b=w.at(i*B,j*B) }catch(e){ continue }
 if(!b||!b.items)continue
 const trees=b.items.filter(o=>['pine','oak','palm'].includes(o.type)&&!o.gone)
 if(!trees.length)continue
 chunks++; treesSeen+=trees.length
 if(chunks>40)break
 const drawn=run(b)
 for(const t of trees){
  // Anything drawn in a ring round this trunk, at ground level.
  // IDENTIFY THE BUSHES, do not just take whatever is near a tree.
  //
  // The first version of this filter asked only "drawn within 6 m of a trunk at ground level", and
  // was blind to three of four mutations - including deleting the undergrowth outright - because
  // the ordinary grass and flowers of the ground cover are also near trees. That is the SAME
  // mistake as reading green tufts in a screenshot and calling them the new bushes: a thing in the
  // right place is not the thing you added. So match the undergrowth's own palette and its own
  // size - grass blades are .07 wide, these are .62.
  // ...AND THE BUSH HAS TO BE THIS TREE'S. "A bush within 6 m" counts a NEIGHBOUR'S undergrowth
  // for a tree the code deliberately left bare, so as the woods got denser the share of ringed
  // trees climbed to 92% and the check failed saying "a wood has no clearings in it" about a wood
  // whose clearings were exactly where they were put. A clearing round a tree that has a ringed
  // tree four metres away is not a clearing - but it is not THIS tree's bush either, and only the
  // second question has an answer that does not move when somebody plants more trees. So a bush
  // belongs to whichever tree is nearest to it.
  const isBush=p=>BUSH.includes(p.c)&&p.w>.5
  const mine=p=>{
   let best=t,bd=Math.hypot(p.x-t.x,p.y-t.y)
   for(const o of trees){const d=Math.hypot(p.x-o.x,p.y-o.y);if(d<bd){bd=d;best=o}}
   return best===t
  }
  const near=drawn.filter(p=>{
   if(!isBush(p))return false
   const d=Math.hypot(p.x-t.x,p.y-t.y)
   return d>.1&&d<6&&(p.z||0)<1.2&&mine(p)
  })
  // ELIGIBLE means the ground round this tree can grow something. Without this the numbers are a
  // poor instrument: "share of all trees" mixes up a tree the code CHOSE to leave bare with one
  // whose drip line is tarmac or sand, and the two cases differed by only 51% against 63% - too
  // close to tell a deliberate clearing from a car park. A tree with ordinary grass drawn near it
  // is on ground that would take a bush, so that is the denominator.
  const grassNear=drawn.some(p=>!isBush(p)&&Math.hypot(p.x-t.x,p.y-t.y)<6)
  if(!grassNear)continue
  eligible++
  if(!near.length)continue
  ringed++
  for(const p of near)offsets.push(Math.hypot(p.x-t.x,p.y-t.y)/Math.max(1,(3.1+(t.h||8)*.18)*.5))
 }
}

if(chunks<5)fail('only '+chunks+' wooded chunks found, so this proves little')
if(!ringed)fail('not one tree in '+treesSeen+' has anything drawn round it - the undergrowth is not reaching the ground cover')
if(eligible<40)fail('only '+eligible+' trees stand on ground that would grow anything, so this proves little')
const share=ringed/eligible
if(share<.5)fail('only '+Math.round(share*100)+'% of trees on plantable ground have undergrowth, wanted about three in four')
if(share>.9)fail(Math.round(share*100)+'% of trees on plantable ground have undergrowth, so a wood has no clearings in it')

// The second death: a bush inside the canopy is invisible from above. Measured against the tree's
// own drawn canopy radius, not an absolute number, because a palm and a pine are nothing alike.
const inside=offsets.filter(o=>o<1).length
if(inside>offsets.length*.25)fail(inside+' of '+offsets.length+' bushes sit inside the canopy radius, where this camera cannot see them')

// And it must never go back into the tree model, where neither problem is fixable.
const src=await (await import('node:fs/promises')).readFile(new URL('../city/models.js',import.meta.url),'utf8')
const code=src.split('\n').filter(l=>!l.trim().startsWith('//')).join('\n')
if(/t==='pine'\|\|t==='oak'\|\|t==='palm'/.test(code))fail('undergrowth is back inside the tree model in models.js, where the cache zeroes its position')

console.log('undergrowth: '+ringed+' of '+eligible+' trees on plantable ground ringed, across '+chunks+' wooded chunks, '
 +Math.round((1-inside/offsets.length)*100)+'% of it outside the canopy where it can be seen')
