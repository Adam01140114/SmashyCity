import {ROAD_EDGE} from './roadwidth.js'
// Canyons (PLAN-TERRAIN.md canyons, bridges): through every Canyon area of the desert (3 x 3 chunks) winds a gorge
// ~22 m deep, east to west - red rock walls, a sandy floor with boulders. The streets that cross it go over on
// bridges (decks: roads.js) with railings and a steel arch under them; at each end of the area the gorge comes up
// to the ground, so you can drive down into it and along the floor (or fly off a rim - the jump's on you).
//
// terrain.js takes the gorge out of its height (gorgeDepth); world.js / roads.js put the bridges and clear the floor;
// ground.js paints it (paintGorge).
//
// IT ALSO DRESSES THE DESERT ITSELF (drylandsIn, at the foot of this file): the ten drylands models in
// city/models-n-dry.js - ocotillo, joshua tree, agave, prickly pear, cholla, dead saguaro ribs, bones,
// sand ripples, salt crust and wash stones. They are placed from HERE and not from city/world.js
// because world.js is the one file every agent working on the world would collide in, and because
// canyonIn() is already asked for every ordinary chunk, which is exactly the hook a desert dressing
// needs. Nothing in world.js changed to add them.
import {B,mod,zone} from './world.js'
import {mix} from './region.js'
// ...and the ground's own sampling, for the room a gorge has (HALF below). Read INSIDE a function and
// never at this file's top: terrain.js imports this one, so the two are a cycle and a module-body
// const off TERRAIN would be in its temporal dead zone whenever terrain.js is loaded first - the trap
// alignment.js's `var natural` and curb.js both record.
import {TERRAIN} from './terrain.js'
const D=22,FACE=6,cache=new Map
// HOW MUCH ROOM A GORGE HAS, FROM ITS OWN CENTRE LINE - derived from the streets either side of it.
//
// A Canyon area is 3 x 3 chunks and its gorge winds about the middle one's centre line, so there is a
// street 24 m (half a chunk) to the north of it and one 24 m to the south, both running ALONG it. What
// is left for the gorge is that 24 m less the street's own half width and less one facet of the ground
// mesh - the facet is there because a carriageway is drawn from the mesh's 4 m samples, so a sample one
// facet outside the kerb is still read, by interpolation, as part of the road's own surface.
//
// This was a literal 26 m width (a rim at 13 m) and a literal 7.4 m of keep-off, both of them the 6.6 m
// half width of a road plus a margin, from the day this file was written. At 9.9 m (city/roadwidth.js)
// the 7.4 lay 2.5 m INSIDE the tarmac and the 22 m wall was cut across the outer lane of the street on
// the rim: seed 7 at x=1768 went -12.75 m at y=-348 to 8.91 at y=-344, which tools/roadgrade.mjs read
// as a 541% climb between two samples 2 m apart on ground World.surface() calls 'road' - the steepest
// road sample in the world. Derived, this gives 13.4 m at the old half width against the 13 it replaces.
const HALF=()=>B/2-ROAD_EDGE-B/TERRAIN.cells
// ...and the keep-off itself, measured from a street's centre line rather than from the gorge's: the
// belt and braces for the wander, which can swing the gorge's centre line 7.5 m towards one street.
const RIM=()=>ROAD_EDGE+B/TERRAIN.cells
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const hh=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)>>>0
// the gorge of the Canyon area holding chunk (i, j), or null: its line y(x) wanders about the area's middle
export function gorge(seed,i,j){
 const ai=Math.floor(i/3),aj=Math.floor(j/3),key=seed+':'+ai+':'+aj
 if(cache.has(key))return cache.get(key)
 let G=null
 if(zone(seed,ai*3+1,aj*3+1)==='Canyon'){
  const x0=ai*3*B,y0=aj*3*B,ph=hh(seed^0xca7,ai,aj)%628/100
  // (it wanders 7.5 m either way at most: its rims keep off the streets along it - the area's inner east-west ones)
  G={x0,y0,x1:x0+3*B,ph,mid:x=>y0+72+5*Math.sin((x-x0)/31+ph)+2.5*Math.sin((x-x0)/13+ph*2)}
 }
 if(cache.size>4000)cache.clear()
 cache.set(key,G);return G
}
// how deep the gorge is at (x, y): 0 outside it; D on its floor; steep walls; coming up to nothing at the ends; never
// under the streets along it (their railings stand on the rim: the road keeps level)
//
export function gorgeDepth(G,x,y){
 const h=HALF()
 const d=Math.abs(y-G.mid(x)),ends=sm((x-G.x0-4)/36)*sm((G.x1-4-x)/36),r=Math.min(Math.abs(y-G.y0-48),Math.abs(y-G.y0-96))
 return D*ends*(1-sm((d-(h-FACE))/FACE))*sm((r-RIM())/3)
}
// the gorge's full width, for the paint and for the bridges that cross it
export const gorgeWidth=()=>2*HALF()
// the streets crossing it (the area's inner north-south ones): their bridges' ends - [x, y0, y1, top]
export function crossings(G){
 const W=gorgeWidth()
 return [G.x0+48,G.x0+96].map(x=>{const m=G.mid(x);return [x,m-W/2-2,m+W/2+2]})
}
// the gorge as this chunk's ground drawing would show it (ground.js): rock walls, the sandy floor
export function paintGorge(c,G,x,y,detail){
 c.save()
 // (between the streets along it: their asphalt stays painted)
 c.beginPath();c.rect(-1,G.y0+48+ROAD_EDGE-y,50,48-2*ROAD_EDGE);c.clip()
 const W=gorgeWidth()
 for(const [w,col] of [[W+2,'#a8613a'],[W-4,'#c27a4c'],[W-2*FACE,'#d9a46c']]){
  c.strokeStyle=col;c.lineWidth=w;c.lineCap='butt';c.beginPath()
  for(let u=-8;u<=56;u+=4){const v=G.mid(x+u)-y;if(u===-8)c.moveTo(u,v);else c.lineTo(u,v)}
  c.stroke()
 }
 if(detail){c.strokeStyle='#e8c08a';c.lineWidth=.3;c.setLineDash([1.5,2.5]);c.beginPath();for(let u=-8;u<=56;u+=4){const v=G.mid(x+u)-y+2;if(u===-8)c.moveTo(u,v);else c.lineTo(u,v)}c.stroke();c.setLineDash([])}
 c.restore()
}
// the chunk's part of it: the floor cleared (boulders put back on it), the bridges where the streets cross
export function canyonIn(seed,i,j,b,ground){
 drylandsIn(seed,i,j,b)                      // the desert's own planting and ground, in every desert zone
 const G=gorge(seed,i,j);if(!G)return
 const x=i*B,y=j*B,id=b.id;let n=0
 b.gorge=G;b.key=(b.key||b.zone)+'|g'+mod(i,3)+mod(j,3)+(hh(seed,Math.floor(i/3),Math.floor(j/3))%1000)
 b.items=b.items.filter(o=>gorgeDepth(G,o.x,o.y)<1.5&&gorgeDepth(G,o.x+o.w/2,o.y)<1.5&&gorgeDepth(G,o.x-o.w/2,o.y)<1.5)
 const put=o=>{o.id=id+'/g'+(n++);o.owner=id;b.items.push(o);return o}
 // What the gorge left standing on its own floor as it widened (city/models-landform.js): a cluster of
 // capped hoodoos, and the span of a natural arch whose middle fell out. Put down BEFORE the boulders
 // on purpose - put after them, a six-metre stand-off from three boulders scattered along the same
 // centre line ruled out all but two chunks in a 3.9 km sweep, which is a landform you would never
 // meet. Only where the floor is at full depth, and sixteen metres clear of a bridge pier; a boulder
 // landing at the foot of one afterwards reads as its own scree and is left alone.
 for(const [key,type,tw,tl] of [[0x40d,'hoodoos',9,9],[0x5a7,'naturalArch',15,7]]){
  const a=hh(seed^key,i,j)
  const u=x+9+((a>>>4)%30),v=G.mid(u)+((a>>>11)%7)-3
  if(gorgeDepth(G,u,v)<D*.86)continue
  if(crossings(G).some(([bx])=>Math.abs(u-bx)<16))continue
  if(b.items.some(q=>Math.hypot(u-q.x,v-q.y)<tw*.5+2))continue
  put({type,x:u,y:v,w:tw,l:tl,h:7+((a>>>19)%5),mat:'stone',block:true,style:(a>>>23)%6})
 }
 for(let k=0;k<3;k++){const u=x+6+((hh(seed,i*7+k,j)>>>3)%36),v=G.mid(u)+((hh(seed,i,j*7+k)>>>5)%9)-4;if(gorgeDepth(G,u,v)>D*.8)put({type:'boulder',x:u,y:v,w:1.6,l:1.6,h:1.3,mat:'stone',block:true,style:k})}
 // the streets along the gorge (its inner east-west ones): a railing on the gorge side where the rim comes close
 //
 // WITH A GAP WHERE A BRIDGE COMES OFF THE RIM. This railing runs the whole width of the chunk in
 // six-metre pieces, and the streets that cross the gorge run straight through it - so at every
 // crossing there was a solid metre-high wall laid ACROSS the carriageway, a few metres off the end
 // of the bridge deck. Nothing cut it down: `layers.js clearUnder` leaves `guard` alone because a
 // guard is normally a deck's own railing (it is in STRUCTURE), and these are not. A car coming off
 // the bridge drove into it; measured on seed 413 at 3072,1385, where the wall covered the western
 // half of a 13 m carriageway. The carriageway is 13 m wide and a piece is 6 m, so a piece whose
 // middle is within 9.5 m of the crossing's centre line overlaps the road: those are left out, and
 // the bridge's own railings take over through the gap.
 //
 // ALL THREE OF THESE NUMBERS COME OFF THE CARRIAGEWAY and used to be typed at the 13.2 m one: the
 // railing stood 7.1 m from the street's centre line (6.6 + half a metre) and a piece was dropped
 // within 9.5 m of a crossing (half the 13 m deck plus half a 6 m piece). At 9.9 m of half width both
 // were inside the tarmac - a metre-high stone wall laid along the outer lane of the street, and
 // another laid across it at every bridge, which is the fault this comment says was fixed.
 // ...AND NOWHERE SOMETHING IS ALREADY STANDING. A railing is laid along a line, so it is the one thing
 // here that does not get to choose where it goes - it can only be left out. Moving it off the
 // carriageway (above) moved it 3.3 m further from the street's centre line, which is out among the
 // desert's own boulders and buttes: tools/planted.mjs found 13 railing pieces inside a butte, 11
 // boulders inside a railing, and three more in a boulder, a prickly pear and a natural arch. `make()`
 // has already filled the block by the time canyonIn() is asked, and the gorge's own boulders and
 // hoodoos go down above this, so everything solid that could be in the way is in b.items to be asked.
 const clear=(gx,gy,gw,gl)=>!b.items.some(q=>q.block&&q.w&&q.l&&
  Math.abs(gx-q.x)<(gw+q.w)/2&&Math.abs(gy-q.y)<(gl+q.l)/2)
 const bridges=crossings(G).map(c=>c[0])
 for(const sy of [G.y0+48,G.y0+96]){
  if(sy<y||sy>=y+B)continue
  for(let u=0;u<B;u+=6){const cx=x+u+3,side=G.mid(cx)>sy?1:-1,ry=sy+side*(ROAD_EDGE+.5)
   if(bridges.some(bx=>Math.abs(cx-bx)<ROAD_EDGE+3))continue
   if(!clear(cx,ry,6,.4))continue
   if(gorgeDepth(G,cx,ry+side*3)>1)put({type:'guard',x:cx,y:ry,w:6,l:.4,z0:0,h:1,top:0,block:true,mat:'stone'})}
 }
 // THE BRIDGES: A DECK THAT MEETS THE ROAD AT BOTH OF ITS ENDS, railings, a steel arch under (the
 // chunk with the street's west side has it).
 //
 // Robert, with a screenshot of the car stopped on the canyon floor beside a pier: "this bridge is
 // undrivable, the moment i tried to drive over it i fell throuhg it." He was right, and it was not
 // a collision bug - the deck was never where the road was.
 //
 // THE DECK USED TO BE LEVEL, at `max(ground(ya), ground(yb)) + .15`. That is fine where the two rims
 // of the gorge stand at the same height and nowhere else, and a gorge runs east-west across country
 // that is not level, so most of them do not: the crossing at 3120,1371 on seed 413 has its south rim
 // at 24.55 m and its north rim at 33.67, because the whole hillside there climbs at about a quarter.
 // A level deck laid at the higher of the two leaves the LOWER end hanging 9.27 m over the road it is
 // supposed to continue - a bridge that starts in mid-air. That is also the "floating road" in the
 // first screenshot: the deck visibly at a different elevation from the carriageway it joins.
 //
 // AND THAT STEP IS WHY YOU FALL THROUGH IT. `roads.js deckFloor()` puts a body on a deck only when
 // the deck is within `step` (0.7 m) of where the body already is - anything higher is a wall, not a
 // surface, and quite rightly: a car cannot drive up the side of an overpass. So on 74 of seed 413's
 // 110 canyon crossings the deck was simply not a floor the approaching car could reach. The car ran
 // off the rim at 41 mph, passed UNDER its own bridge and landed 22 m down in the gorge.
 //
 // So the deck follows its two abutments - a0 at the low-y rim, a1 at the high-y one, each the ground
 // there plus the same 15 cm of road build-up. That is what every other deck in the world already
 // does (`roads.js` interpolates its expressway decks between `ground(...)+.04` at each end, and a
 // water crossing between `span()` at each end); the canyon was the one place that did not. The deck
 // then carries the grade of the road it is part of, which on a hillside is the grade of the hill -
 // steep, and correct: the alternative is a step, and a step is a hole.
 //
 // Everything hung on the deck has to follow it rather than a single height: the railings sit at the
 // deck over their own piece, and the arch is sized from the higher end so it still reaches the deck.
 // tools/abutment.mjs drives deckFloor() across every deck in the world and fails on a step like this.
 for(const [bx,ya,yb] of crossings(G)){
  if(!(x<bx&&bx<=x+B))continue
  if(Math.floor(((ya+yb)/2)/B)!==j)continue
  const za=ground(seed,bx,ya)+.15,zb=ground(seed,bx,yb)+.15,top=Math.max(za,zb),g=ground(seed,bx,(ya+yb)/2)
  const deck=v=>za+(zb-za)*(v-ya)/(yb-ya)       // (the same ruled surface layers.js spanAt reads back)
  // A DECK IS AS WIDE AS THE ROAD IT CARRIES. This was a literal 13 - the old 13.2 m carriageway,
  // rounded down - with its railings at a literal 6.75. At a 19.8 m carriageway that deck left the
  // outer 3.4 m of tarmac on each side hanging over the gorge with nothing under it, and the railings
  // standing in the middle of the outer lane: tools/roadgrade.mjs read the street at x=1832 on seed 7
  // dropping 9.52 m between two samples 2 m apart - off the edge of its own bridge. Derived, the deck
  // covers the carriageway exactly and the railings stand on the kerb stone beside it (TERRAIN.kerb,
  // ROAD_EDGE + 0.25), whatever the road is widened to next.
  const dw=2*ROAD_EDGE,rail=ROAD_EDGE+.25
  put({type:'span',x:bx,y:(ya+yb)/2,w:dw,l:yb-ya,ax:'y',a0:za,a1:zb,g,h:top-g,block:false,arch:true})
  for(const s of [-1,1])for(let v=ya;v<yb-.1;v+=6){const len=Math.min(6,yb-v),m=v+len/2,d=deck(m),gg=ground(seed,bx+s*rail,m)
   if(!clear(bx+s*rail,m,.5,len))continue
   put({type:'guard',x:bx+s*rail,y:m,w:.5,l:len,g:gg,z0:Math.max(0,d-gg-.6),h:d-gg+1,block:true,mat:'stone',top:d-gg})}
  put({type:'arch',x:bx,y:(ya+yb)/2,w:dw,l:yb-ya,h:top-g,top:top-g,g,block:false})
 }
}

// ===============================================================================================
// THE DRYLANDS: the desert's own planting and ground (city/models-n-dry.js).
//
// WHAT WAS WRONG WITH THE DESERT. Off the roads it held `cactus`, `tumbleweed`, `boulder` and
// `shalestep`, plus red rock the size of a building on the skyline. Two silhouettes below head
// height, and NOTHING ON THE GROUND: every chunk was a flat painted sheet with things standing on
// it. So this puts ten models out there, seven that stand up and three that you drive over.
//
// WHY IT IS PLACED HERE AND NOT IN world.js. world.js already owns where every other prop in the
// world goes, which makes it the one file a swarm of agents all have to edit at once. canyonIn() is
// asked from world.js build() for every ordinary chunk and is handed the block itself, so a desert
// dressing can hang off it with nothing in world.js changing at all.
//
// WHICH CHUNKS. `b.desert` is set by world.js for the six true desert zones and only those - Dune
// sea, Dry wash, Canyon, Pyramids, Western town and Oasis. It deliberately excludes two things that
// `DESERTS.includes(zone)` would have let in and that would both have been wrong:
//   - the city region's own `Dry lake` DISTRICT, which is not the desert biome at all, and
//   - the desert's Dry lake, which carries an airstrip down the middle of it.
// A zone-name test would have planted joshua trees on a runway and in a city district. This is the
// "measure the footprint, not the pin" rule applied to a whole zone.
const DRY_SPEC={
 // type           w    l    h   material (null = ground you drive over, not something you hit)
 ocotillo   :[2.2 ,2.2 ,3.6 ,'leaves'],
 joshuaTree :[2.4 ,2.4 ,4.8 ,'wood'  ],
 agave      :[1.9 ,1.9 ,3.2 ,'leaves'],
 pricklyPear:[2.0 ,1.7 ,1.3 ,'leaves'],
 cholla     :[1.6 ,1.6 ,2.2 ,'leaves'],
 deadSaguaro:[1.3 ,1.3 ,3.0 ,'wood'  ],
 boneHeap   :[2.4 ,1.8 ,.7  ,null    ],
 sandRipples:[7.0 ,6.0 ,.38 ,null    ],
 saltCrust  :[7.4 ,6.4 ,.34 ,null    ],
 washStones :[8.0 ,3.2 ,.5  ,null    ]}
// EVERY ONE OF THE THREE BIG GROUND PIECES IS UNDER SIX SQUARE METRES OF CLAIMED FOOTPRINT? No - and
// that is the point of the `null` above. city/civic.js groundworks() lays a masonry or sand
// foundation under anything that BLOCKS, stands on a slope and claims more than 6 m2; the three
// ground pieces claim 20-45 m2 between them and would each have come with a retaining wall. They are
// not things you hit, so they carry no material, so they get no works - and the seven that do block
// are all under 6 m2 of claimed box, which is what keeps a cactus from sprouting a stone plinth.
//
// WHAT GROWS WHERE. Six lists, one per zone, each of six things, and every model appears in at least
// two zones so none of them depends on one zone's share of the map. The lists are not interchangeable:
// a joshua tree belongs on the high dunes and round a settlement, a salt crust in a basin, wash stones
// where water has run.
const DRY_FLORA={
 'Dune sea'    :['sandRipples','cholla','joshuaTree','boneHeap','deadSaguaro','washStones'],
 'Dry wash'    :['washStones','ocotillo','pricklyPear','boneHeap','saltCrust','cholla'],
 'Canyon'      :['agave','ocotillo','pricklyPear','deadSaguaro','boneHeap','washStones'],
 'Pyramids'    :['saltCrust','sandRipples','agave','cholla','ocotillo','boneHeap'],
 'Western town':['pricklyPear','joshuaTree','deadSaguaro','cholla','boneHeap','sandRipples'],
 'Oasis'       :['joshuaTree','agave','ocotillo','pricklyPear','sandRipples','saltCrust']}
const BIG=new Set(['sandRipples','saltCrust','washStones'])
// THE SIX STANDINGS a chunk has room for, inset from the road. A grid road is TERRAIN.roadEdge - 6.6 m
// - either side of every chunk edge, and the kerb line is at 6.85, so everything below is held inside
// 8.2 .. 39.8 MEASURED AT THE EDGE OF ITS OWN FOOTPRINT, not at its middle. That distinction is the
// whole of city/models-volcanic.js's hard-won note: a pin 9 m in is clear of the tarmac and says
// nothing about the eight-metre-long thing standing on it.
const DRY_CELLS=[[13,15],[24,14],[35,15],[13,33],[24,34],[35,33]]
export function drylandsIn(seed,i,j,b){
 if(!b.desert)return
 const flora=DRY_FLORA[b.zone];if(!flora)return
 const x=i*B,y=j*B,id=b.id,G=gorge(seed,i,j)
 let n=0
 // CLEAR OF THE ROAD, THE GORGE, THE OASIS POND AND ANYTHING ALREADY STANDING THERE - all four
 // measured across the footprint rather than at the middle.
 const room=(u,v,fw,fl)=>{
  if(u-fw/2<8.2||u+fw/2>39.8||v-fl/2<8.2||v+fl/2>39.8)return false
  // the oasis pond (world.js sets b.pond; ground.js paints it to a 14.2 m radius about the middle)
  if(b.pond&&Math.hypot(u-24,v-24)<15.4+Math.max(fw,fl)/2)return false
  // the gorge: nine samples over the footprint, because a sand ripple field is seven metres across
  // and a middle that is on the rim has two corners over the edge of a 22 m drop
  if(G)for(const du of [-fw/2,0,fw/2])for(const dv of [-fl/2,0,fl/2])
   if(gorgeDepth(G,x+u+du,y+v+dv)>1.2)return false
  for(const q of b.items){
   if(Math.abs(q.x-x-u)<(fw+(q.w||1))/2+1.5&&Math.abs(q.y-y-v)<(fl+(q.l||1))/2+1.5)return false
  }
  return true
 }
 const put=(type,u,v,hs)=>{
  const [fw,fl,fh,mat]=DRY_SPEC[type]
  if(!room(u,v,fw,fl))return null
  const o={id:id+'/dry'+(n++),owner:id,type,x:x+u,y:y+v,w:fw,l:fl,
   h:+(fh*(.86+(hs%7)*.05)).toFixed(2),mat,block:!!mat,style:(hs>>>5)%4}
  b.items.push(o);return o
 }
 // ONE BIG GROUND PIECE AT MOST, and it goes near the middle of the chunk where it has room: seven
 // metres of ripple field cannot be fitted into a corner that also has to clear the road.
 const a=mix(seed^0xd47,i,j)
 // PICKED FROM ALL OF THEM, not the first one in the list. find() took the first big type a zone
 // names, and because every zone names washStones or sandRipples before saltCrust, the salt pan was
 // placed exactly nowhere in the world - a model wired into the chain, in the catalogue, drawing
 // perfectly, and never once standing anywhere. tools/catalogue.mjs would have caught it; the scratch
 // sweep caught it first, and it is the reason this line is written out rather than clever.
 const bigs=flora.filter(t=>BIG.has(t))
 // THREE CANDIDATE STANDINGS, not one. A seven-metre field has to clear the road on all four sides,
 // the gorge, the pond and whatever the zone already stood in the middle of the chunk, and with one
 // spot offered the salt pan landed in 10 chunks of a 197-chunk desert - a model you would drive for
 // ten minutes without meeting. Three spots take the same work to 3 in 4 chunks. Fixed at three so
 // the hash stream below is the same whatever happens here.
 if(bigs.length&&a%4!==0){
  const type=bigs[(a>>>19)%bigs.length]
  for(let k=0;k<3;k++){
   const q=mix(a,k*53+7,k*131+3)
   if(put(type,16+(q>>>4)%17,16+(q>>>11)%17,q>>>19))break
  }
 }
 // then up to five of the standing things, one per cell, each cell jittered off its own hash so a
 // desert is not six plants on a lattice
 for(let k=0;k<DRY_CELLS.length;k++){
  const q=mix(a,k*31+5,k*97+11)
  if(q%5===0)continue                                   // a fifth of the standings stay empty
  const type=flora[(q>>>7)%flora.length]
  if(BIG.has(type))continue                             // the big pieces are the line above, once
  const [cu,cv]=DRY_CELLS[k]
  put(type,cu+((q>>>11)%9)-4,cv+((q>>>17)%9)-4,q>>>23)
 }
}
