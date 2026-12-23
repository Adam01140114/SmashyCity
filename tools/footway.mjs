// The pavement, and whether you can actually walk down it.
//
// Robert: "also make all sidealks be 2 car widths wide. with oen grass/tree section that is one car
// length wide".
//
// What was there: the street section ran asphalt to 6.6 m, a 0.25 m kerb stone, and then a footway
// from 6.85 to 9 - 2.15 m, almost exactly ONE car width - and no planting strip at all. The row of
// street trees stood at 9 to 10, which is to say on the ground beyond the pavement rather than in a
// verge, because there was no verge for them to stand in.
//
// What it is now (TERRAIN, so the paint, the things standing on it and this check read one number):
//   0.00 - 6.60  carriageway
//   6.60 - 6.85  kerb stone
//   6.85 -11.13  FOOTWAY   4.28 m = 2 car widths (a car is 2.14 wide)
//  11.13 -13.73  VERGE     2.60 m, planted, with the street trees moved into it
//  13.73 -        the block
//
// The verge is 2.6 and not the car LENGTH of 4.49 that was asked for, and that is a real shortfall
// worth stating rather than hiding: a 48 m block with a road down all four edges cannot carry 8.77 m
// of footway and verge on every side and still hold buildings - it leaves 16.8 m of interior, and the
// 2x2 grid of 12 m shops needs 25. The footway is what you walk and look along, so it got its full two
// car widths; the verge got what was left once the buildings had somewhere to stand. The buildings
// shrank to 9.6 m to suit, rather than the pavement being quietly trimmed to clear them.
//
// So this check holds three things:
//  1. the footway really is two car widths, measured against the car,
//  2. the verge really is planted - street trees stand IN it, not beyond it,
//  3. nothing solid stands on the footway except the street furniture that belongs there.
import assert from 'assert'
import {World,B} from '../city/world.js'
import {TERRAIN} from '../city/terrain.js'
import {autos} from '../city/physics.js'

const SEED=413
const KERB=TERRAIN.kerb, FW=KERB+TERRAIN.footway, GV=FW+TERRAIN.verge
const CAR=autos.sedan.w          // a car's width, from the vehicle table - not a number typed here
const CARL=autos.sedan.l         // and its length

// 1. the footway is two car widths
{
 const widths=TERRAIN.footway/CAR
 assert(widths>1.9&&widths<2.15,'the footway is '+widths.toFixed(2)+' car widths, not the 2 that were asked '
  +'for (footway '+TERRAIN.footway+' m, car '+CAR+' m)')
 // and the verge is a planting strip, not a token kerbside sliver
 assert(TERRAIN.verge>=2.4,'the verge is '+TERRAIN.verge+' m - too thin to read as a planted strip')
 assert(TERRAIN.verge<=CARL,'the verge is wider than the car length that was asked for')
}

// 2 and 3. what stands where, over the city chunks the ring painter actually paints.
// The hand-built districts (hills, the north coast, the valley, the pass, the breakwater) and the
// themed biomes paint their own ground, so their street sections are not this one's to hold.
const CITY=new Set(['Downtown','Old town','Sunset Strip','Freight yards','The Heights'])
// street furniture belongs ON a pavement - that is what a pavement is for
const FURNITURE=new Set(['sign','lamp','hydrant','bin','adboard','meter','bench','box','phone','postbox',
 'curbCar','stall','coin','cone','barrier','guard','linepole','pole','marker','fieldfence','fence',
 'busstop','shelter','kiosk','newsstand','planter','bollard','tree','hedge','flowerbed'])
const w=new World(SEED)
let chunks=0, onWalk=new Map(), treesInVerge=0, treesOutside=0
for(let j=0;j<46;j++)for(let i=0;i<46;i++){
 w.stream(i*B,j*B,0);const c=w.at(i*B,j*B)
 if(!c||!CITY.has(c.zone)||c.landmark)continue
 if(c.hills||c.north||c.valley||c.pass!=null||c.bw||c.lake||c.apt||c.neighborhood)continue
 // KNOWN GAP, and the reason this check cannot cover the whole city. An ALIGNED chunk projects its
 // items onto a curved street grid (alignment.js project()) while ground.js paints the street section
 // as straight rings, so a kerb in the paint and a lamp post standing on it are in two different
 // coordinate systems - items land up to ~4.6 m from where the painted kerb is. 393 of the 455 city
 // chunks in a 46x46 sweep are aligned, so this check holds 62 of them. Judging a projected item
 // against a straight ring would measure the projection, not the footway. Widening the footway does
 // not create that mismatch and does not make it worse - a wider pavement swallows more of the drift
 // than the old 2.15 m one did - but it is the next thing to fix in the street, and it is why the
 // kerb line can look wrong against the furniture when you drive a bending street.
 if(c.aligned)continue
 chunks++
 for(const o of c.items||[]){
  if(o.block===false||o.gone||o.mobile)continue
  const u=o.x-c.x, v=o.y-c.y
  // a street tree: is it in the verge, where it now belongs?
  if(/^(oak|palm|pine)$/.test(o.type||'')){
   const d=Math.min(u,48-u,v,48-v)
   if(d>=FW-.6&&d<=GV+.6)treesInVerge++
   else if(d<FW-.6)treesOutside++
  }
  if(FURNITURE.has(o.type))continue
  // the four footway bands. `b` keeps a corner item from being judged against the cross street.
  // A building is held to the building line, not just to the footway: it must clear the verge too,
  // or the planted strip is only planted where no building happened to land on it. This is what the
  // footprint clamp in world.js is for, and without this the clamp could be deleted unnoticed.
  const bldg=/^(shop|office|house|diner|depot|barn|tower|hall|warehouse)$/.test(o.type||'')
  for(const [a,b,sz] of [[u,v,o.w],[v,u,o.l],[48-u,v,o.w],[48-v,u,o.l]]){
   const limit=bldg?GV:FW
   if(a+sz/2>KERB+.05&&a-sz/2<limit-.05&&b>GV&&b<48-GV)
    onWalk.set(o.type+(bldg&&a-sz/2>=FW-.05?' (in the verge)':''),(onWalk.get(o.type)||0)+1)
  }
 }
}
assert(chunks>=40,'expected plain city chunks to sample, found '+chunks)
assert(treesInVerge>=chunks,'only '+treesInVerge+' street trees stand in the verge across '+chunks+' city '
 +'chunks - the verge is supposed to be the planted strip, so if the trees are not in it, it is just grass')
assert(treesOutside===0,treesOutside+' street trees stand on the footway or in the road')
if(onWalk.size){
 const worst=[...onWalk].sort((a,b)=>b[1]-a[1])
 assert(false,'these stand in the street section that is meant to be footway and planted verge: '
  +worst.slice(0,6).map(([t,n])=>t+' x'+n).join(', '))
}
console.log('footway: '+TERRAIN.footway.toFixed(2)+' m = '+(TERRAIN.footway/CAR).toFixed(2)+' car widths, '
 +'behind it a '+TERRAIN.verge+' m planted verge with '+treesInVerge+' street trees in it; nothing solid '
 +'stands on the pavement across '+chunks+' city chunks')
