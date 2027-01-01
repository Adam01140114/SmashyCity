// SWEEP WIDENED AGAIN (an eighth biome, the bamboo forest, landed on 30 Dec). Adding a biome
// re-indexes BIOMES and re-cycles the twelve regions ringing the start, so the whole near-origin map
// is dealt again - and the Frozen river moved clean out of the window this check was looking in. It
// failed with "no Frozen river chunk found at all", which reads like a zone that has stopped being
// generated and was nothing of the kind: on seed 7 there are 96 Frozen river chunks and the nearest
// is at i=-36, sixteen columns outside the old i in [-20,20]. tools/chocolate.mjs hit the same wall
// the same day and was widened to i in [-45,45], j in [-60,430]; this is the same window, for the
// same reason. THE INSTRUMENT IS WIDER AND EVERY THRESHOLD BELOW IS EXACTLY WHAT IT WAS - the only
// numbers that changed are the two loop bounds.
//
// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// The Frozen river's ice fishing huts.
//
// The last corridor with nothing on it, and the widest: twenty-four metres of ice, with the snow banks
// and the road either side carrying the same furniture as the fields. What is on a frozen river in
// winter is people fishing through it.
//
// Three things worth measuring, learned from the four corridors before this one:
//   - whether the ice the ground lays is wide enough for a hut and its hole, out of `surface()`. This
//     used to be "the ground puts the ice edge at u=12 and icefishing.js says 12" - two copies of one
//     number, and icefishing.js's is read from city/channels.js CH now, so that sentence would be a
//     number agreeing with itself. tools/channel.mjs's head says why that matters;
//   - every corner of a hut on it, not just the point it is pinned to, and the hole beside it as well;
//   - the model built to the size and on the axis the item declares, measured off the box() calls, which
//     is what catches a thing turned ninety degrees - the fault no headless check could see until the
//     stub trick, and the one that put a sign's lettering on a 30 cm edge.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {iceFishingModel,CLEAR,HUT,HOLE,BANKS} from '../city/icefishing.js'
import {TERRAIN} from '../city/terrain.js'
import {fillSpan,edgeFrom,firstChunk} from './channel.mjs'

// No name this file draws may be one the rest of the city already draws.
{
 const src=await readFile(new URL('../city/icefishing.js',import.meta.url),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check can no longer tell which types icefishing.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='icefishing.js'||f==='models.js'||f==='third.js'||f==='catalogue.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of mine)assert(!new RegExp("'"+t+"'").test(other),"icefishing.js draws '"+t+"' and so does "+f)
 }
}

// What the model actually builds, off the box() calls it makes.
{
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 const boxes=[]
 const m={ox:0,oy:0,oz:0,pose(){},poly(){},text(){},line(){},
  box(x,y,z,w,l,h){boxes.push({w,l,h});for(const [a,c,s] of [[0,x,w],[1,y,l],[2,z,h]]){lo[a]=Math.min(lo[a],c-s/2);hi[a]=Math.max(hi[a],c+s/2)}}}
 assert(iceFishingModel(m,{type:'icehut',w:HUT[0],l:HUT[1],h:HUT[2],style:0,face:1}),'the model refused to draw a hut')
 const x=hi[0]-lo[0],y=hi[1]-lo[1],z=hi[2]-lo[2]
 // The hut is deeper than it is wide, and the hole sits off to one side, so the built thing reaches
 // further across than the hut alone. Both still have to be the size the item declares, give or take.
 assert(Math.abs(y-(HUT[1]+.26))<.5,'the hut is built '+y.toFixed(1)+' m along and declares '+HUT[1])
 assert(x>HUT[0]&&x<HUT[0]+HOLE*3.2,'the hut and its hole span '+x.toFixed(1)+' m, which is not a hut with a hole beside it')
 assert(z>HUT[2]&&z<HUT[2]+1.4,'the hut is built '+z.toFixed(1)+' m tall and declares '+HUT[2])
 // Too loose to check only the outer extent - the roof overhangs and the door stands proud, so they
 // define the bounds whatever the walls do, and a body turned ninety degrees slips through. The box list
 // is right there: one of them must be the hut's body, at exactly the size the item declares.
 const body=boxes.find(k=>Math.abs(k.w-HUT[0])<.02&&Math.abs(k.l-HUT[1])<.02&&Math.abs(k.h-HUT[2])<.02)
 assert(body,'no box is built at the hut\'s declared '+HUT[0]+' x '+HUT[1]+' x '+HUT[2]+
  ' - built instead: '+boxes.slice(0,3).map(k=>k.w.toFixed(1)+'x'+k.l.toFixed(1)+'x'+k.h.toFixed(1)).join(', '))
}

// HOW MUCH ICE THE GROUND LAYS, and whether a hut and its hole will stand on it.
{
 const w=new World(7)
 const b=firstChunk(generate,7,'Frozen river',-45,45,-60,430)
 assert(b,'no Frozen river chunk found at all')
 // The two edges are bisected against the ground to a millimetre, so `width` is the distance between
 // the real edges of the ice and not the nearest multiple of a scan step - which is also the end of the
 // `+1e-6` that used to sit on the tolerance here, papering over a sweep that accumulated its own step.
 const ch=fillSpan(w,b,'ice')
 assert(ch,'the Frozen river has no ice across it')
 // A hut set CLEAR inside the bank, half its width wide, with a hole beyond that, must still be on ice.
 // Absolute bounds as well as the relative ones: every assertion above compares the model against HUT,
 // which the check imports, so it moves with the code and cannot see HUT itself become the wrong size.
 // A hut is a thing a person sits inside out of the wind.
 assert(HUT[2]>1.7&&HUT[2]<3,'a '+HUT[2]+' m hut is a kennel or a barn, not something to sit in')
 assert(HUT[0]>1.4&&HUT[0]<4&&HUT[1]>1.4&&HUT[1]<4,'the hut is '+HUT[0]+' x '+HUT[1]+' m on plan')
 assert(HOLE>.5&&HOLE<2,'a '+HOLE+' m hole is not something you cut with an auger')
 assert(CLEAR>HUT[0]/2+HOLE*1.8,'a hut '+CLEAR+' m in from the bank puts its hole over the edge')
 // AND THE ICE THE GROUND LAYS HAS TO HOLD ALL OF THAT, measured. CLEAR, HUT and HOLE are this file's
 // own numbers and none of them can be derived from CH, so this stays a comparison of two independent
 // things: bring the ice in to the other rivers' 18 m and a hut set 4.5 m off each bank has 9 m to
 // stand in, which is still true; bring it to 12 m and it has 3 m, which is less than the hut.
 assert(ch.width>2*CLEAR+HUT[0],'the ground lays '+ch.width.toFixed(2)+' m of ice and a hut '+HUT[0]
  +' m across sits '+CLEAR+' m in from either bank, which leaves '+(ch.width-2*CLEAR).toFixed(2)+' m for it')
 // AND THERE IS SNOW BETWEEN THE ICE AND THE TARMAC, on both sides. This is the other direction, and
 // the one the clearance above cannot see: a channel that GREW reaches the carriageway, and then the
 // ice is something you drive onto off the road rather than something you walk out onto. The road's
 // half width is TERRAIN.roadEdge's business and not CH's, so the two sides of this are independent -
 // widen the lanes or widen the channel and one of them eats the other.
 const banks=ch.runs.filter(r=>r.s==='snow')
 assert.equal(banks.length,2,'the frozen river has '+banks.length+' snow banks, not one each side - the '
  +'cross-section is '+ch.runs.map(r=>r.s+' '+r.a.toFixed(1)+'-'+r.z.toFixed(1)).join(', ')
  +', so the ice and the carriageway are touching')
 // AND ALONG THE CHUNK, WHERE THE ROADS ARE. A road runs down every chunk boundary and is bridged
 // across the river there, so the band a hut may stand in is bounded by the carriageway and not by a
 // number: the hut keeps BANKS metres of ice between its own corner and the tarmac. Asserted here as
 // well as sampled below, because the sweep can only catch a hut in the road once it reaches a chunk
 // that has one - and for two commits it reached none at all.
 assert(BANKS>1,'a hut set '+BANKS+' m off the bridge deck is close enough to be clipped by a car on it')
 assert(B-2*(TERRAIN.roadEdge+HUT[1]/2+BANKS)>6,'with a '+TERRAIN.roadEdge+' m carriageway bridging '
  +'each end of the chunk there is no stretch of ice left in the middle to put a '+HUT[1]+' m hut on')
 console.log('ice channel: the ground lays '+ch.width.toFixed(2)+' m of ice between '
  +Math.min(...banks.map(r=>r.z-r.a)).toFixed(2)+' m snow banks, '+(ch.width-2*CLEAR).toFixed(2)
  +' m of it a hut may stand in at '+CLEAR+' m off each bank, for a '+HUT[0]+' x '+HUT[1]+' m hut and a '
  +HOLE+' m hole')
}

let chunks=0,huts=0,withHut=0,minOff=Infinity
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-45;i<=45;i++)for(let j=-60;j<=430;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='icehut')
  if(b.zone!=='Frozen river'){
   assert.equal(mine.length,0,'an ice hut in '+b.zone+', which is not the frozen river')
   continue
  }
  chunks++
  assert(mine.length<=1,b.id+' has '+mine.length+' huts')
  if(mine.length)withHut++
  for(const o of mine){
   huts++
   assert.equal(o.block,true,'a hut at '+b.id+' you drive straight through')
   // Every corner, not the pin: a hut is 2.3 x 2.8 m and its pin can be on ice while a corner is in snow.
   for(const dx of [-o.w/2,0,o.w/2])for(const dy of [-o.l/2,0,o.l/2])
    assert.equal(w.surface(o.x+dx,o.y+dy),'ice','a hut at '+b.id+' has a corner on '+w.surface(o.x+dx,o.y+dy))
   // And the hole cut beside it.
   assert.equal(w.surface(o.x+o.w/2+HOLE*.8,o.y),'ice','the hole at '+b.id+' is cut in '+w.surface(o.x+o.w/2+HOLE*.8,o.y))
   // AND IT SITS CLEAR IN FROM THE BANK, measured from the ground AT THIS HUT. icefishing.js reads the
   // ice's band out of city/channels.js CH and city/world.js works out where the ice IS by asking
   // channelAt() - two different pieces of code reading one table, so this is still a live assertion
   // about channelAt's arithmetic even though the band itself is no longer written down twice. "Every
   // corner on ice" leaves a hut anywhere in a 24 m river; CLEAR is how far in it is meant to be.
   // (CLEAR IS A FLOOR, NOT A STANDOFF, and the first draft of this asserted it as a standoff and went
   //  red on a correct world at 7.16 m: a hut is pinned anywhere from CLEAR inside one bank to CLEAR
   //  inside the other, so its distance from the nearer bank runs from CLEAR to half the river. The
   //  floor is asserted here and the OTHER end of the band is asserted once at the foot of this file,
   //  where there are 171 huts to take a minimum over.)
   {
    const toBank=o.x<b.x+B/2?-1:1
    const off=edgeFrom(w,o.x,o.y,toBank,'ice',B/2)
    assert(off!==null,'a hut at '+b.id+' has ice all the way to the side of the chunk')
    assert(off>=CLEAR-.05,'a hut at '+b.id+' stands '+off.toFixed(2)+' m in from the edge of the ice '
     +'and icefishing.js keeps them at least '+CLEAR+' m in, so its hole is over the bank')
    if(off<minOff)minOff=off
   }
   // Clear of the roads, which run across the chunk as well as along it.
   for(const d of [-o.l/2,o.l/2]){
    const s=w.surface(o.x,o.y+d)
    assert(s!=='road'&&s!=='bridge','a hut at '+b.id+' is in the road')
   }
  }
 }
}
assert(chunks>60,'only '+chunks+' frozen river chunks were seen, so none of this is really tested')
// About one chunk in three: enough to come across, not so many that the river reads as a village.
assert(withHut>chunks*.2&&withHut<chunks*.5,'huts in '+withHut+' of '+chunks+' chunks')
// AND SOME HUT REALLY DOES SIT AT THE INNER EDGE OF ITS BAND - the other end of the floor above, and
// the half that can see the huts and the ice drift APART rather than just overlap. A hut is pinned
// uniformly across the band, so over this many of them the closest to a bank lands within a few
// centimetres of CLEAR: the arithmetic is min(t, 1-t) over 171 draws, about 1/(2*172) of the 15 m band,
// which is 0.04 m. The bar is 0.5 m, so a false red needs every one of the 171 to miss the outer 3.3%
// of the band - (1 - 0.0667)^171, about one run in ninety thousand. If channelAt() ever put the ice
// somewhere other than where city/channels.js CH says the band is, every hut moves together and this
// is what notices; "every corner on ice" would not.
assert(minOff<CLEAR+.5,'the closest any of '+huts+' huts comes to the edge of the ice is '
 +minOff.toFixed(2)+' m and icefishing.js pins them from '+CLEAR+' m in, so none of them is using the '
 +'outer half-metre of its own band - the huts and the ice the ground lays have come apart')
console.log('ice fishing: '+chunks+' frozen river chunks, '+huts+' huts out on the ice with a hole cut '
 +'beside each, every corner on ice, none closer than '+CLEAR+' m to a bank and the closest at '
 +minOff.toFixed(2)+' m - ok')
