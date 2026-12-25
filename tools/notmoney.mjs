// "THE BUSHES LOOK LIKE STACKS OF MONEY FROM FAR AWAY."
//
// Robert, on a phone, about the planted dividers down the middle of a four-lane road. He was not
// being figurative: the shrub was four WIDE FLAT layers, each about half as tall as it was across,
// piled up the same axis in a tidy gradient of greens with the lightest on top. That is a bundle of
// banknotes, and from a car at 25 m it is the only thing it can be.
//
// WHY A SCREENSHOT CANNOT BE THE CHECK FOR THIS. It is a complaint about a LOOK, so the look has to
// be judged in the game - but the three things that make a bush read as a wad of notes are all
// numbers, and every one of them can creep back in a refactor that looks perfectly sensible in a
// diff. Somebody flattening a clump to make room for a flower, somebody re-ordering the greens so
// they "go dark to light properly", somebody shrinking the bed back to 1.7 m because a check about
// something else complained - any of those puts the money back, and the next person to notice would
// be Robert.
//
// So this measures the model that gets BUILT (not its source: a box with a zero width draws nothing
// and a branch behind a guard that never fires is detail that does not exist), at the sizes the
// world actually places shrubs at, and asks the three questions:
//
//   1. IS IT MADE OF SLABS?      A clump shorter than 0.72 x its own footprint is a layer, not a
//                                lump. A bush may have one - a crown spreading flat on top is a
//                                real shape - but a bush made of them is a pile of paper.
//   2. DOES IT FILL ITS BOX UPWARDS OR OUTWARDS?  Measured as a ratio of the item's own box, so it
//                                means the same thing for a 1.25 m roadside shrub and a 2.6 m wild
//                                one: how much of h it draws, against how much of w it spreads.
//                                The old model drew to the top of h and 1.4 box-widths across.
//   3. DO THE GREENS RUN IN A GRADIENT UP THE BUSH?  This is the tell that survives everything else.
//                                Four slightly different greens getting lighter with height IS the
//                                picture of a wad of notes seen edge on. So read the clumps bottom
//                                to top and count the times the shade goes DOWN again: a real bush
//                                has light on one shoulder and shade on the other, and that number
//                                is not small.
//
// ...and a fourth that belongs here because it is the other half of the same complaint ("the bushes
// should be a bit bigger"): a divider bed is at least as tall as it is wide. Questions 1 and 2 are
// about the model, and the model draws in fractions of w, l and h - so a bed that went back to being
// wider than it is tall would make a flat bush out of a model that is not flat, and 1 would catch it
// with a message about the wrong thing. Stating it here says which is which.
//
// None of this is a rule for the divider: it runs on EVERY size of shrub the world places.
import assert from 'node:assert/strict'
import {plantingModel,shrubPalette} from '../city/models-planting.js'
import {World,B} from '../city/world.js'

// --- what the world actually asks for ------------------------------------------------------------
// Sweeping for the real items rather than naming sizes here: the one thing that would quietly turn
// this check off is the divider bed moving to a size nobody tests it at.
const w=new World(413)
const sizes=new Map(), beds=[]
for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c)continue
 for(const o of c.items||[]){
  if(o.type!=='shrub')continue
  const key=[o.w,o.l,o.h].map(v=>(+v).toFixed(2)).join('x')
  if(!sizes.has(key))sizes.set(key,o)
  if(o.id?.includes('/med'))beds.push(o)
 }
}
assert(sizes.size>=2,'only '+sizes.size+' distinct shrub size(s) found in a 29x29 sweep, so this '
 +'check is reaching almost nothing and would pass by finding nothing')
assert(beds.length>40,'only '+beds.length+' divider beds found in a 29x29 sweep of seed 413 - the '
 +'planted divider this complaint is about is not being reached, so everything below proves little')

// --- build one, honestly --------------------------------------------------------------------------
const build=o=>{const rec=[];plantingModel({box:(x,y,z,bw,bl,bh,c)=>{
 if(bw>0&&bl>0&&bh>0&&c)rec.push({x,y,z,w:bw,l:bl,h:bh,c})}},o);return rec}

const SLAB=.72          // a clump shorter than this x its own footprint is a layer, not a lump
const MAX_SLABS=.4      // at most this share of the clumps may be one
const UP=.95            // how much of h it must draw for every box-width it spreads
const DESCENTS=2        // times the shade must go DOWN as you read the clumps bottom to top

const report=[]
for(const [key,sample] of sizes){
 // three positions, because every offset and every palette in the model is hashed off where the
 // plant stands - a shape that only holds at one spot is not a shape
 for(const [x,y] of [[sample.x,sample.y],[412,-1188],[-96,-37]]){
  const o={...sample,x,y}
  const rec=build(o)
  assert(rec.length>=10,key+' at '+x+','+y+' built only '+rec.length+' boxes')
  const pal=shrubPalette(x,y)

  // 2. upwards, not outwards - as a fraction of the box the item claims, so it reads the same at
  //    every size the world places
  const across=Math.max(Math.max(...rec.map(b=>Math.abs(b.x)+b.w/2))*2/o.w,
                        Math.max(...rec.map(b=>Math.abs(b.y)+b.l/2))*2/o.l)
  const up=Math.max(...rec.map(b=>b.z+b.h))/o.h
  const ratio=up/across
  assert(ratio>=UP,key+' at '+x+','+y+': the bush draws '+across.toFixed(2)+' box-widths across and '
   +up.toFixed(2)+' box-heights up - a ratio of '+ratio.toFixed(2)+' against a floor of '+UP+'. It is '
   +'spreading outwards instead of growing upwards, which is what made it read as a pile of flat '
   +'things from a car rather than as a bush (city/models-planting.js).')

  // 1. and 3. are about the foliage, so take the green boxes that carry the silhouette: anything
  //    whose footprint is at least an eighth of the biggest one. The little sprigs are detail and
  //    are allowed to be any shape they like. An eighth of the biggest, not a quarter: the model
  //    this check was written against has a low side shoot at a seventh, and a filter that drops it
  //    is a filter that decides which boxes get judged on how big the OTHER boxes are.
  const greens=rec.filter(b=>pal.greens.includes(b.c))
  assert(greens.length>=5,key+' at '+x+','+y+' draws only '+greens.length+' boxes in the bush\u2019s '
   +'own greens, so there is no foliage here to judge')
  const biggest=Math.max(...greens.map(b=>b.w*b.l))
  const clumps=greens.filter(b=>b.w*b.l>=biggest*.12).sort((p,q)=>p.z-q.z)
  assert(clumps.length>=4,key+' at '+x+','+y+': only '+clumps.length+' clumps carry the silhouette, '
   +'so there is not enough of a bush here to say what shape it is')

  const slabs=clumps.filter(b=>b.h<SLAB*Math.min(b.w,b.l))
  const share=slabs.length/clumps.length
  assert(share<=MAX_SLABS,key+' at '+x+','+y+': '+slabs.length+' of '+clumps.length+' clumps are '
   +'FLAT LAYERS - shorter than '+SLAB+' x their own footprint - which is '+(share*100).toFixed(0)
   +'% against a ceiling of '+(MAX_SLABS*100)+'%. The flattest is '+slabs[0].w.toFixed(2)+' x '
   +slabs[0].l.toFixed(2)+' x '+slabs[0].h.toFixed(2)+' m, an aspect of '
   +(slabs[0].h/Math.min(slabs[0].w,slabs[0].l)).toFixed(2)+'. A bush made of flat layers piled up '
   +'is what Robert called a stack of money.')

  // 3. the greens must not climb the bush in order
  const seq=clumps.map(b=>pal.greens.indexOf(b.c))
  let desc=0
  for(let k=1;k<seq.length;k++)if(seq[k]<seq[k-1])desc++
  assert(desc>=DESCENTS,key+' at '+x+','+y+': reading the clumps from the ground up the greens go '
   +seq.join(',')+' (0 darkest, 3 lightest) and the shade goes DOWN only '+desc+' time(s), against '
   +DESCENTS+'. Four greens that get lighter all the way up is a gradient, and a gradient over flat '
   +'layers is the picture of a wad of notes seen edge on. Put a light clump low or a dark one high.')

  if(x===sample.x&&y===sample.y)report.push(key+': '+rec.length+' boxes, '+clumps.length+' clumps ('
   +slabs.length+' flat), '+ratio.toFixed(2)+' up/across, '+desc+' descents')
 }
}

// --- and the bed itself is at least as tall as it is wide ----------------------------------------
// LAST, on purpose. The model draws in fractions of w, l and h, so a bed that went back to being
// wider than it is tall would make a pancake out of a model that is not one - and the reader needs
// to be told about the SHAPE first and the bed second, or they go and look in the wrong file.
{
 const flatBed=beds.filter(o=>o.h<Math.max(o.w,o.l)-.01)
 assert.equal(flatBed.length,0,flatBed.length+' of '+beds.length+' divider beds are wider than they '
  +'are tall (worst: '+(flatBed[0]?[flatBed[0].w,flatBed[0].l,flatBed[0].h].join(' x '):'')+'). A bed '
  +'shaped like that makes a flat bush out of a model that is not flat, because every clump is a '
  +'fraction of h. Robert asked for these bigger, and "bigger" meant taller, not a wider pancake - '
  +'city/curb.js BED and BUSH_H.')
 const small=beds.filter(o=>o.h<1.9)
 assert.equal(small.length,0,small.length+' divider beds are under 1.9 m tall (shortest '
  +Math.min(...beds.map(o=>o.h)).toFixed(2)+' m). They were 1.2 m when Robert said they looked like '
  +'stacks of money and asked for them bigger; this is the floor that keeps them there.')
}

console.log('notmoney: '+beds.length+' divider beds, all at least as tall as they are wide; '
 +sizes.size+' shrub sizes the world places, each built at three positions - '+report.join(' · '))
