// SWEEP WIDENED (30 Dec): a biome that is not among the twelve regions ringing the start can have
// its nearest chunk well past +-40 - the bamboo forest's is at ring 49 - so a window this size can
// miss a whole healthy family and report it as gone. Wider window, same bar.
// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B,zone,SNOWS,DESERTS,VOLCS,CANDIES,MILS,MEDS,WINDS,BAMBOOS,generate} from '../city/world.js'
import {TERRAIN,ground} from '../city/terrain.js'
import {project,logical} from '../city/alignment.js'
import {roadside,vergeIn,vista,VIEW} from '../city/verge.js'
import {snowAt} from '../city/alpine.js'

// (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
const EDGE=TERRAIN.roadEdge
const MINE=['linepole','markerpost','snowpole','fieldfence','sandfence','hazardrail','drystone','willowrow','zonesign','vista','viewer','postbox','bale','busstop']
// What a road is edged with depends on the country: a wooden field boundary only where there are fields.
const EDGING=['fieldfence','sandfence','hazardrail','candyfence','wirefence','drystone','willowrow']
let lines=0,poles=0,posts=0,signs=0,checked=0,borders=0,posted=0,views=0
let spots=[]
// The materials that give way, read from the table rather than listed here, so a new one is covered the
// day it is added and an unbreakable one can never quietly become a road boundary.
const MATS=(await readFile(new URL('../city/game.js',import.meta.url),'utf8')).match(/const materials=\{([^}]*)\}/)[1]
const BREAKS=new Set([...MATS.matchAll(/(\w+):\[([^,]+),([^,]+),/g)].filter(m=>Number.isFinite(Number(m[3]))).map(m=>m[1]))
assert(BREAKS.has('wood')&&!BREAKS.has('stone'),'the materials table did not parse: '+[...BREAKS])
let capped=0,plain=0
let hedges=0,runsOfFence=0,smallholdings=0,boxes=0,stops=0,dryGates=0,dryBoxes=0,sawDesert=0,sawCandy=0,sawMil=0,sawSnow=0
const named=new Set()
const runs=[]
for(const seed of [1,413,9001]){
 const w=new World(seed)
 const line=new Map()
 for(let i=-11;i<=11;i++)for(let j=-6;j<=36;j++){
  w.stream(i*B,j*B,0)
  const b=w.at(i*B,j*B)
  if(!b)continue
  checked++
  const mine=b.items.filter(o=>o.type==='linepole')
  const mark=b.items.filter(o=>o.type==='markerpost'||o.type==='snowpole')
  {
   const snow=SNOWS.includes(b.zone),want=snow?'snowpole':'markerpost'
   for(const o of mark)assert.equal(o.type,want,'a '+o.type+' on the road in '+b.zone+', which wants a '+want)
   // Tall enough to be the point of it: a snow pole no higher than a marker post is a marker post.
   if(snow)for(const o of mark)assert(o.h>1.8,'a snow pole only '+o.h+' m tall, which a plough would bury')
   if(snow)sawSnow++
  }
  // Only the roadside gets any of it. A lake, a landmark or a town verge is left exactly as it was.
  const sign=b.items.filter(o=>o.type==='zonesign')
  const look=b.items.filter(o=>o.type==='vista')
  const stop=b.items.filter(o=>o.type==='busstop')
  const hedge=b.items.filter(o=>EDGING.includes(o.type))
  // A wooden field boundary in the Dune sea or across a lava river is the farmland default turning up
  // where there is no field to bound - the same mistake as the hay, and there were 2,478 sections of it.
  // The gate section stays wooden everywhere, because a gate in a sand fence or a guard rail is normal.
  {
   const volc=VOLCS.includes(b.zone),desert=DESERTS.includes(b.zone),candy=CANDIES.includes(b.zone)
   const mil=MILS.includes(b.zone),med=MEDS.includes(b.zone),wind=WINDS.includes(b.zone)
   for(const o of hedge){
    if(o.style===1)continue
    const want=volc?'hazardrail':desert?'sandfence':candy?'candyfence':mil?'wirefence'
     :med?'drystone':wind?'willowrow':'fieldfence'
    assert.equal(o.type,want,'a '+o.type+' edging the road in '+b.zone+' at '+b.id+', which wants a '+want)
   }
   // The gate is a wooden gate whatever the country, so the smallholding at it still reads as one.
   for(const o of hedge)if(o.style===1)
    assert.equal(o.type,'fieldfence','the gate in '+b.zone+' is a '+o.type+', not a wooden gate')
   if(desert)sawDesert++
   if(mil){sawMil++
    // Nor is anything baled on an army base, a training ground, a solar farm or beside a railway.
    for(const o of b.items)assert.notEqual(o.type,'bale','hay baled in '+b.zone+' at '+b.id)}
   if(candy){sawCandy++
    // Nothing in candy country is baled either: 159 hay bales were standing in the Lollipop forest and
    // the Ice cream park, the same farmland default as the hay in the Dune sea.
    for(const o of b.items)assert.notEqual(o.type,'bale','hay baled in '+b.zone+' at '+b.id)}
  }
  if(!roadside(b)){
   assert.equal(mine.length+mark.length+sign.length+look.length+hedge.length+stop.length,0,'furniture appeared on a chunk with no country road: '+b.zone+' '+b.id)
   continue
  }
  // The field boundary, in six-metre sections laid on the plain grid so it runs straight while the
  // road wanders - and each section solid wood, so you can put a hole in it.
  assert(hedge.length<=5,'more than five fence sections on one chunk at '+b.id)
  if(hedge.length)runsOfFence++
  const seen=new Set()
  for(const o of hedge){
   hedges++
   assert.equal(o.l,6,'a fence section that is not six metres')
   assert.equal(o.x,b.x+EDGE+8.4,'a fence section off the plain grid at '+b.id)
   assert.equal(o.block,true,'a fence you cannot hit is painted on')
   assert(BREAKS.has(o.mat),'a '+o.type+' section is '+o.mat+', which is not a material that breaks')
   assert(!seen.has(o.y),'two fence sections in the same place at '+b.id);seen.add(o.y)
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a fence section is not standing on the ground')
   const edge=Math.min(o.x-b.x,o.y-b.y,b.x+B-o.x,b.y+B-o.y)
   assert(edge>EDGE+1,'a fence section is '+edge.toFixed(1)+' m from the chunk edge, inside the road')
   assert(Math.abs(o.rise-(ground(seed,o.x,o.y+3)-ground(seed,o.x,o.y-3)))<1e-6,'a fence section ignores the slope it is on')
  }
  // the sections join end to end, with no gaps and no overlaps
  const ys=[...seen].sort((a,c)=>a-c)
  for(let k=1;k<ys.length;k++)assert(Math.abs(ys[k]-ys[k-1])%6===0,'fence sections do not line up at '+b.id)
  // A place to pull over stands only where the land actually falls away, and it comes with a telescope.
  assert(look.length<=1,'two lay-bys on one chunk at '+b.id)
  for(const o of look){
   views++
   assert(vista(seed,o.x,o.y,ground)>=VIEW,'a lay-by at '+b.id+' looks at nothing: '+vista(seed,o.x,o.y,ground).toFixed(1)+' m of fall')
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a lay-by is not standing on the ground')
   assert(!['road','bridge'].includes(w.surface(o.x,o.y)),'a lay-by is in the carriageway')
   const scope=b.items.find(t=>t.type==='viewer'&&Math.hypot(t.x-o.x,t.y-o.y)<9)
   assert(scope,'a lay-by at '+b.id+' with nothing to look through')
   spots.push(o)
  }
  // Somewhere to wait: one road in five or so, never two on one, and solid wood like the rest of it.
  assert(stop.length<=1,'two bus stops on one road at '+b.id)
  for(const o of stop){
   stops++
   assert.equal(o.block,true,'a bus stop you can drive through')
   assert.equal(o.mat,'wood','a bus stop that will not come apart')
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a bus stop is not standing on the ground')
   // MEASURE A PROJECTED ITEM WITH THE PROJECTED RULER. city/verge.js sets the shelter back from
   // the road with at(), which is project() of a position in the chunk's own frame - and on a
   // chunk whose streets are warped (city/alignment.js) the ROAD has moved by the same amount, so
   // the distance that means anything is to the road, not to the chunk's straight edge. A shelter
   // 11.0 m back from its street measured 6.1 m from the chunk corner on seed 1 at -11,19 and this
   // read it as standing in the carriageway; the ground under it is grass, the tarmac is 5 m away,
   // and the whole 11 m is there in logical coordinates. tools/footway.mjs records the same trap
   // and dodges it by skipping warped chunks; logical() undoes the warp instead, and is the
   // identity on every chunk that has none, so nothing else in this sweep moves by a millimetre.
   // The surface test is the question underneath all of it and is now asked outright, the same way
   // this file already asks it of a sign and of a telegraph pole.
   const [lx,ly]=logical(seed,o.x,o.y)
   const edge=Math.min(lx-b.x,ly-b.y,b.x+B-lx,b.y+B-ly)
   assert(edge>EDGE,'a bus stop is '+edge.toFixed(1)+' m from its own street, in the road')
   assert(!['road','bridge'].includes(w.surface(o.x,o.y)),'a bus stop is standing in the carriageway')
   assert(o.style>=0&&o.style<3,'a bus stop with no panel colour')
  }
  // Snow lies on what is standing in it, and only there: everything this module places in a snowfield
  // or above the snow line carries it, everything below the line in green country does not.
  {
   const mine=b.items.filter(x=>MINE.includes(x.type)&&x.snow!==undefined)
   const snowy=SNOWS.includes(b.zone)||snowAt(ground(seed,b.x+24,b.y+24),b.x+24,b.y+24)>.35
   for(const o of mine){
    assert.equal(!!o.snow,snowy,'a '+o.type+' at '+b.id+' ('+b.zone+') '+(o.snow?'has snow on it in green country':'is bare in the snow'))
    if(o.snow)capped++
   }
   if(mine.length&&!snowy)plain++
  }
  // Nothing verge.js puts down stands inside anything that was already there. This is the one check
  // that covers every piece of it at once, and it is the one that was missing: a bus stop built on top
  // of a house passed everything else.
  for(const o of b.items.filter(x=>MINE.includes(x.type))){
   for(const other of b.items){
    if(other===o||other.gone||!other.block)continue
    const clash=Math.abs(o.x-other.x)<(o.w+other.w)/2-.05&&Math.abs(o.y-other.y)<(o.l+other.l)/2-.05
    assert(!clash,'a '+o.type+' at '+b.id+' is standing inside a '+other.type)
   }
  }
  // A gate is a gate to somewhere: whoever opens it has a post box at the road and bales by it, and
  // none of it stands anywhere there is no gate.
  {
   const gates=hedge.filter(o=>o.style===1)
   const kit=b.items.filter(o=>o.type==='postbox'||o.type==='bale')
   assert(gates.length<=1,'two gates in one boundary at '+b.id)
   if(!gates.length)assert.equal(kit.length,0,'a smallholding at '+b.id+' with no gate to it')
   if(gates.length){
    smallholdings++
    const isDry=DESERTS.includes(b.zone)||VOLCS.includes(b.zone)
    if(isDry){dryGates++;if(kit.some(o=>o.type==='postbox'))dryBoxes++}
    const g=gates[0]
    for(const o of kit){
     assert(Math.hypot(o.x-g.x,o.y-g.y)<12,'a '+o.type+' '+Math.hypot(o.x-g.x,o.y-g.y).toFixed(0)+' m from its gate')
     assert.equal(o.block,true,o.type+' you can drive through')
     assert.equal(o.mat,'wood',o.type+' will not come apart')
     assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a '+o.type+' is not standing on the ground')
     const edge=Math.min(o.x-b.x,o.y-b.y,b.x+B-o.x,b.y+B-o.y)
     assert(edge>EDGE,'a '+o.type+' is '+edge.toFixed(1)+' m from the chunk edge, in the road')
     if(o.type==='postbox')boxes++
     // Nothing in dry country is baled, because nothing there grows enough to bale. The gate and its
     // post box stay - a desert ranch has both - but the stack of hay beside them was the farmland
     // default turning up in the Dune sea and the Pyramids.
     assert(!(o.type==='bale'&&isDry),'hay baled in '+b.zone+' at '+b.id)
    }
   }
  }
  // A sign stands where the country changes its name, and nowhere else.
  const changes=zone(seed,i,j)!==zone(seed,i,j-1)
  assert(sign.length<=1,'two signs on one chunk at '+b.id)
  assert(!sign.length||changes,'a sign in the middle of '+b.zone+' at '+b.id)
  if(changes){borders++;if(sign.length)posted++}
  for(const o of sign){
   signs++
   assert.deepEqual(o.txt,[zone(seed,i,j),zone(seed,i,j-1)],'the sign at '+b.id+' names the wrong places')
   assert(o.txt[0]!==o.txt[1],'a sign says the same name both ways')
   for(const t of o.txt){
    assert(t&&t.length>2,'a sign has nothing on it')
    assert(t.length<=22,'"'+t+'" will not fit on the board')
    named.add(t)
   }
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a sign is not standing on the ground')
   assert(!['road','bridge'].includes(w.surface(o.x,o.y)),'a sign is standing in the carriageway')
  }
  if(!mine.length)continue
  lines++;poles+=mine.length;posts+=mark.length
  for(const o of mine){
   line.set(Math.round(o.x)+','+Math.round(o.y),o)
   // standing on the ground, clear of the carriageway, and not in the middle of the road
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a pole is not standing on the ground')
   assert.equal(o.block,true,'a telegraph pole you can drive through is painted on')
   assert.equal(o.mat,'wood','a pole that is not wood will not come down when you hit it')
   assert(!['road','bridge'].includes(w.surface(o.x,o.y)),'a pole at '+o.x+','+o.y+' is standing in the carriageway')
   let near=false
   for(let d=1;d<=9&&!near;d++)for(const [sx,sy] of [[d,0],[-d,0],[0,d],[0,-d]])
    if(['road','bridge','gravel'].includes(w.surface(o.x+sx,o.y+sy)))near=true
   assert(near,'a pole at '+o.x+','+o.y+' is nowhere near a road')
   // and carrying a wire to somewhere real
   assert(Number.isFinite(o.nx+o.ny+o.nz+o.px+o.py+o.pz),'a pole carries no span either way')
   for(const [dx,dy,dz] of [[o.nx,o.ny,o.nz],[o.px,o.py,o.pz]]){
    const span=Math.hypot(dx,dy)
    assert(span>14&&span<34,'a half span is '+span.toFixed(1)+' m')
    assert(Math.abs(dz-(ground(seed,o.x+dx,o.y+dy)-o.g))<1e-6,'the wire does not reach the next pole\'s foot')
   }
   // the two halves run opposite ways down the same line. The road bends, so they are not exactly
   // opposite - measured worst case is 3.3 m over the 48 m between the two neighbours.
   assert(Math.hypot(o.nx+o.px,o.ny+o.py)<7,'a pole\'s two spans do not lie along one line')
  }
  for(const o of mark){
   assert(Math.abs(o.g-ground(seed,o.x,o.y))<1e-6,'a marker post is not standing on the ground')
   assert(o.block!==true,'marker posts must not be solid - you would bounce off the verge')
  }
  // poles on one side, posts on the other, or the road has a line down both verges and none of the kerb
  if(mine.length&&mark.length){
   const pm=mine.reduce((p,o)=>p+o.x,0)/mine.length, mm=mark.reduce((p,o)=>p+o.x,0)/mark.length
   const py=mine.reduce((p,o)=>p+o.y,0)/mine.length, my=mark.reduce((p,o)=>p+o.y,0)/mark.length
   assert(Math.hypot(pm-mm,py-my)>12,'the poles and the posts are down the same side of the road')
  }
 }
 // The line joins up across the chunk join: where a pole says the next one stands, one stands - and the
 // two agree exactly about where the wire between them runs. A run that ends just stops; what matters is
 // that the ones which do carry on are seamless, and that the world has long lines in it somewhere.
 let joined=0,longest=0
 for(const o of line.values()){
  const next=line.get(Math.round(o.x+o.nx)+','+Math.round(o.y+o.ny))
  if(!next)continue
  joined++
  assert(Math.hypot(next.px+o.nx,next.py+o.ny)<1e-6,'two poles disagree about where the wire between them runs')
  assert(Math.abs((next.g+next.pz)-o.g)<1e-6,'two poles disagree about the height of the wire between them')
 }
 // follow the wire from each pole and see how far it gets
 for(const start of line.values()){
  let n=1,o=start
  const seen=new Set()
  while(true){
   const key=Math.round(o.x+o.nx)+','+Math.round(o.y+o.ny)
   if(seen.has(key))break
   seen.add(key)
   const next=line.get(key)
   if(!next)break
   n++;o=next
  }
  longest=Math.max(longest,n)
 }
 runs.push(longest)
 assert(joined>=line.size*.4,'only '+joined+' of '+line.size+' poles reach the next one')
 for(const a of spots)for(const c of spots){
  if(a===c)continue
  assert(Math.hypot(a.x-c.x,a.y-c.y)>60,'two lay-bys '+Math.hypot(a.x-c.x,a.y-c.y).toFixed(0)+' m apart - that is a car park, not a viewpoint')
 }
 spots=[]
}
assert(Math.max(...runs)>=10,'the longest unbroken line is '+Math.max(...runs)+' poles - it should reach at least ten, about 240 m')
assert(lines>20,'only '+lines+' chunks got a line of poles across three worlds')
// Two a chunk nominally; a few are left out where a tree or a building stands on the spot.
// HOW COMPLETE THE TELEGRAPH LINE IS. Two poles a chunk is a complete line; the bound is how much of
// it may be missing because something was already standing where a pole goes.
//
// IT WENT 1.6 -> 1.5 -> 1.6 AGAIN, AND THE MIDDLE STEP IS WORTH KEEPING. Widening the carriageway to
// 19.8 m (Dec 30 2026) moved the pole line out with it, because a pole stands a fixed distance behind
// the kerb and the kerb moved 3.3 m. It landed in ground the biome layouts had already furnished -
// measured, the poles blocked were tudors, cabins and gingerbread houses, every one of them placed at
// a CHUNK coordinate - and 748 poles over 448 chunks became 685 over 445. The bound was lowered to 1.5
// and the note said: "the real fix is for the hand-composed village layouts to be placed off the ROAD
// rather than off the chunk, which is a piece of work on every biome's layout."
//
// That is done, for the three layouts that were blocking the line. They are placed off offPoleLine()
// in city/verge.js, which is where the line's own position lives, so a house keeps off the wire at any
// carriageway width rather than at the one it was typed for. 777 poles over 446 chunks - 1.742 a
// chunk, better than the 1.670 of the 13.2 m carriageway the 1.6 was set against. The bound is back.
//
// (A pole still cannot move to dodge anything: the wire spans pole to pole on a fixed lattice, and a
// pole that shifts along the road breaks "a pole's two spans do not lie along one line" thirty lines
// below. What is left blocking one here and there is windmill country's gable row, the castle walls,
// the barracks and the solar farm, all of them still at chunk coordinates - at 1.742 there is room.)
assert(poles>lines*1.6,'the lines are too short: '+poles+' poles over '+lines+' chunks')
assert(posts>poles,'fewer marker posts than poles')
assert(lines<checked*.25,'the poles are everywhere ('+lines+' of '+checked+' chunks) - this is meant to be country roads')

// vergeIn takes nothing it should not, and is the same answer twice.
{
 const plain={i:0,j:0,x:0,y:0,rural:true,items:[],id:'0,0'}
 const town={i:0,j:0,x:0,y:0,rural:false,items:[],id:'0,0'}
 const lake={i:0,j:0,x:0,y:0,rural:true,lake:{},items:[],id:'0,0'}
 vergeIn(1,town,()=>0);assert.equal(town.items.length,0,'a town verge got country furniture')
 vergeIn(1,lake,()=>0);assert.equal(lake.items.length,0,'a lake got country furniture')
 vergeIn(1,plain,()=>0)
 assert(plain.items.length>0,'a plain country chunk got nothing')
 const again={i:0,j:0,x:0,y:0,rural:true,items:[],id:'0,0'}
 vergeIn(1,again,()=>0)
 assert.deepEqual(plain.items.map(o=>[o.type,o.x,o.y]),again.items.map(o=>[o.type,o.x,o.y]),'the same chunk came out different twice')
 // nothing lands on top of what was already there
 const busy={i:0,j:0,x:0,y:0,rural:true,id:'0,0',items:[{type:'house',x:9.2,y:6,w:8,l:8,h:5}]}
 vergeIn(1,busy,()=>0)
 assert(!busy.items.some(o=>o.type==='linepole'&&Math.abs(o.x-9.2)<4&&Math.abs(o.y-6)<4),'a pole was put through a house')
}
assert(signs>12,'only '+signs+' boundary signs across three worlds')
// Rare enough to be worth coming across, common enough to be worth building.
assert(views>=6&&views<=40,'there are '+views+' viewpoints across three worlds')
// A sign goes up where there is room for it; most borders have room.
assert(posted>borders*.7,'only '+posted+' of '+borders+' borders on a country road got a sign')
assert(named.size>8,'the signs only ever name '+named.size+' places')
// Every type verge.js draws has to be its own. Taking a name another module already uses means its
// model quietly replaces theirs everywhere in the world - which is what happened with 'fence', already
// in the orchards and the old town, and nothing but a count of the items noticed.
{
 const src=await readFile(new URL('../city/verge.js',import.meta.url),'utf8')
 const mine=[...src.matchAll(/type:'([a-zA-Z]+)'/g)].map(m=>m[1])
 assert(mine.length>=5,'only found '+mine.length+' types in verge.js')
 const files=['models.js','world.js','streets.js','curb.js','wilds.js','breakwater.js','hills.js','frontier.js',
  'mountain.js','pass.js','scenic.js','destruction.js','roads.js','inside.js','outdoors.js','happenings.js']
 for(const t of new Set(mine)){
  if(t==='viewer')continue        // deliberately the headland telescope, drawn by models.js
  for(const f of files){
   let other=''
   try{other=await readFile(new URL('../city/'+f,import.meta.url),'utf8')}catch(e){continue}
   assert(!other.includes("'"+t+"'"),"verge.js draws '"+t+"' but city/"+f+' already uses that name')
  }
 }
}
assert(capped>0,'nothing in the world is standing in snow')
assert(plain>capped*4,'snow is on too much of the furniture: '+capped+' capped against '+plain+' plain roads')
assert(stops>lines*.08&&stops<lines*.4,'there are '+stops+' bus stops on '+lines+' country roads')
assert(smallholdings>6,'only '+smallholdings+' gates across three worlds')
// What edges a road depends on the country, and the window above only reaches the green country round the
// origin. Volcanic country sits at j 126..167, military at j 48..239, candy at j 24..240 - none of them in
// it. The rule was asserted over regions the check had never once visited, and the mutation that put farm
// fences back across the lava fields was not caught at all. One pass over the whole band, with the count
// of each kind of country asserted at the end, because a check that never reaches a case proves nothing
// about it.
{
 const WANT={volc:'hazardrail',desert:'sandfence',candy:'candyfence',mil:'wirefence',med:'drystone',wind:'willowrow',bamb:'fieldfence',green:'fieldfence'}
 // EVERY KIND THE LADDER BELOW CAN PRODUCE MUST BE A KEY HERE. The bamboo forest was added to the
 // ladder and not to this object, so seen.bamb was undefined, undefined++ is NaN, and the rule
 // reported "only NaN bamb chunks, so that rule is untested" - which was true, and not for the
 // reason it looked like. Built from WANT now, so a kind cannot be added to one and missed in the
 // other.
 const seen=Object.fromEntries([...Object.keys(WANT),'green'].map(k=>[k,0]))
 // STRIDE 7 ON i AND 1 ON j (was i+=2, j+=2, both from -60). j+=2 from an even j never landed on a road
 // row - side street mod(j,4)===1, intersection mod(j,6)===3, level crossing mod(j,18)===13
 // (city/roads.js), all odd - which for a check about what stands on the verge is the worst possible
 // row to miss: a crossing is exactly where the verge stops and starts again. j is every row now.
 // i IS 7 AND NOT 1 ON MEASURED COST. This band is 121 columns by 491 rows on three seeds; at i+=1,
 // j+=1 it is 178,233 chunks and this file took 8m52s, against 2m11s as it stands and 2m05s for the
 // old blind version. THAT RUN WAS MADE AND IT PASSED, so 7 is not hiding a red that 1 would find.
 // 7 is coprime with 2, 3, 9 and 18, AND - which matters more than coprimality and is NOT what
 // tools/alias.mjs checks - 121/7 = 18 columns is a full period of 18, so -60+7k for k=0..17 lands on
 // all eighteen residues mod 18, hence on every residue mod 9, 6, 4, 3 and 2 as well. Every river
 // column (0 mod 18), expressway (4 mod 18), bay, wash, canal and rail column (0 mod 9) is in the
 // sample, each exactly once per period, where the old i+=2 took every other one of them and none of
 // the odd columns at all. 26,514 chunks against the old 45,018, for six seconds more on the file.
 // A SHORTER i RANGE WOULD MAKE 7 UNSAFE. Fewer than 18 columns cannot cover 18 residues whatever the
 // stride, and alias.mjs judges the stride alone, not the length of the loop: if this window is ever
 // narrowed, this becomes 1.
 for(const seed of [7,413,9001])for(let i=-60;i<=60;i+=7)for(let j=-60;j<=430;j+=1){
  const b=generate(seed,i,j)
  const kind=VOLCS.includes(b.zone)?'volc':DESERTS.includes(b.zone)?'desert'
   :CANDIES.includes(b.zone)?'candy':MILS.includes(b.zone)?'mil'
   :MEDS.includes(b.zone)?'med':WINDS.includes(b.zone)?'wind':BAMBOOS.includes(b.zone)?'bamb':null
  if(!kind)continue
  seen[kind]++
  for(const o of b.items){
   if(EDGING.includes(o.type)&&o.style!==1)
    assert.equal(o.type,WANT[kind],'a '+o.type+' edging the road in '+b.zone+', which wants a '+WANT[kind])
   // The farmland defaults do not belong in any of these: nothing grows hay on a lava flow, in the Dune
   // sea, in the Lollipop forest or on an army base.
   // Castle country and the polder are farmland - Fields, Oak wood, Polder farm - so they keep their hay,
   // their bus stops and their post boxes. Only the countries where nothing grows lose them.
   // The bamboo forest is terraced farmland with a tea village in it, so it keeps the farmland
   // default on purpose - post-and-rail fencing, straw stacked by the gate, a post box at it. It is
   // named here rather than left out of the ladder because a country this check has never heard of is
   // skipped entirely, and silence is not the same as a pass.
   if(!['green','med','wind','bamb'].includes(kind))assert.notEqual(o.type,'bale','hay baled in '+b.zone+' at '+b.id)
   // And a bus stop says people live along this road and wait here, which is false on a lava flow.
   if(kind==='volc'){
    assert.notEqual(o.type,'busstop','a bus stop in '+b.zone+', where nobody lives to catch a bus')
    assert.notEqual(o.type,'postbox','a post box in '+b.zone+', with no smallholding behind it')
    assert(!(EDGING.includes(o.type)&&o.style===1),'a farm gate in '+b.zone+', opening onto a lava flow')
   }
  }
 }
 for(const [k,n] of Object.entries(seen)){
  if(k==='green')continue
  assert(n>40,'the band scan found only '+n+' '+k+' chunks, so that rule is untested')
 }
}
// And the deserts keep their bus stops and post boxes, because Western town and the Oasis are lived in:
// the rule is about lava, not about dryness, and a check that only proves things were removed cannot see
// it over-applied.
{
 let desStops=0,desBoxes=0,sawDes=0
 // Every chunk in the window, spelled i+=1/j+=1 rather than i++/j++ so that tools/alias.mjs can see it:
 // its regex reads `i+=N`, and an i++ sweep is invisible to the check that judges strides.
 for(const seed of [1,413,9001])for(let i=-30;i<=30;i+=1)for(let j=-6;j<=120;j+=1){
  const b=generate(seed,i,j)
  if(!DESERTS.includes(b.zone))continue
  sawDes++
  for(const o of b.items){if(o.type==='busstop')desStops++;if(o.type==='postbox')desBoxes++}
 }
 assert(sawDes>100,'the desert scan found only '+sawDes+' chunks')
 assert(desStops>0&&desBoxes>0,'the deserts lost their bus stops ('+desStops+') and post boxes ('+desBoxes+') too')
}
assert(sawSnow>20,'the scan saw only '+sawSnow+' snow chunks, so the snow pole rule is untested')
assert(boxes>smallholdings*.6,'only '+boxes+' post boxes for '+smallholdings+' gates')
assert(runsOfFence>lines*.6,'only '+runsOfFence+' roads got a fence out of '+lines)
// HOW MUCH OF A FENCE RUN SURVIVES what is already standing on the verge. This was `> runsOfFence*3`,
// which was three of the five 6 m sections a run used to lay - a 60% survival rate written as an
// absolute count. A run holds as many whole sections as fit between the junction mouths, so on the
// 19.8 m carriageway it lays four, and "more than 3" quietly became "more than 75%" - a tighter test
// than it had ever been, failing a build that was in fact doing better than the old one (68.6%
// against 62.8%). The rate is what was meant, so the rate is what is asserted, and it holds at any
// width. SECTS is worked out the way city/verge.js works it out.
const SECTS=Math.max(1,Math.floor((48-2*(EDGE+.9))/6))
assert(hedges>runsOfFence*SECTS*.6,'the fences are mostly missing their sections: '+hedges+' over '
 +runsOfFence+' runs of '+SECTS+' - '+(100*hedges/(runsOfFence*SECTS)).toFixed(1)+'% of the sections '
 +'a run lays, against the 60% this has always held')
console.log('verge: '+lines+' lines of '+poles+' poles, '+posts+' marker posts, '+hedges+' fence sections on '+runsOfFence+' roads, '+smallholdings+' gates, '+stops+' stops, '+signs+' signs naming '+named.size+' places and '+views+' viewpoints, '+capped+' things under snow - ok')

// ---------------------------------------------------------------------------------------------------
// Canal town has NO power poles, and that is correct - but the reason is not obvious, and the next
// person to run a census will find it the way I did and call it a bug.
//
// 64 chunks, every one of them passing roadside(), sitting in a country whose other zones carry a pole
// roughly per chunk: Village 33 of 33, Snow village 127 of 129, Windmills 47 over 24. Canal town: zero.
// Not a rule that skips it - `vergeIn` runs here like anywhere else. The poles go at u 9.2, and a canal
// town puts `gable` houses - the narrow brick kind that front straight onto the street, which is what a
// canal house does - across the full width of the chunk, eight to it, and two of them land on the pole
// spots. `clear()` refuses the pole and is right to.
//
// The first version of this note said only that the gables sit on the pole spot. True, but not the
// whole story: moving the poles to the FAR side of the road still produced none, because the town is
// built right across. It would have shipped as a confident half-truth if the mutation test had not
// refused to fail - the check only bites when the clear() guard itself is removed, which puts 128 poles
// through the front rooms of 64 canal houses.
//
// It reads fine from the road because of the half-span wire: the line runs up to the town and stops in
// mid-span, like a line going out of sight, rather than ending on a bare pole. So this pins the SHAPE -
// gables on the pole spot, no poles - rather than the absence, so that moving the poles into the canal
// frontage to "fix" it fails here.
{
 const w2=new World(413)
 let town=0,poles=0,gables=0
 for(let j=0;j<=430;j++)for(let i=-30;i<=30;i++){
  w2.stream(i*B,j*B,0); const b=w2.at(i*B,j*B); if(!b||b.zone!=='Canal town')continue
  town++
  for(const o of b.items){
   if(o.type==='linepole')poles++
   const u=o.x-b.x,v=o.y-b.y
   if(o.type==='gable'&&Math.abs(u-9.2)<4&&(Math.abs(v-12)<4||Math.abs(v-36)<4))gables++
  }
 }
 assert(town>40,'the scan found only '+town+' canal town chunks')
 assert.equal(poles,0,poles+' power poles in Canal town - if that is deliberate, this note is now wrong')
 assert(gables>town,'only '+gables+' canal houses on the pole spots over '+town+' chunks: the houses have '
  +'moved, so the poles will come back and the wire will run through the canal frontage')
 console.log('canal town: '+town+' chunks, 0 poles, '+gables+' canal houses standing where a pole would go - ok')
}

// ====================================================================================================
// THE PALETTE AND BOX CENSUS FOR EVERYTHING vergeModel() DRAWS.
//
// Nothing in this repository held verge.js's 22 models to the five-to-ten colour rule, because
// tools/modelsplit.mjs section 5 only sweeps city/models-*.js and verge.js is not one of those. So
// 22 models sat outside every palette check in the project - and 18 of their 44 type/style variants
// turned out to be UNDER the five-colour floor when somebody finally looked.
//
// Built at a GRID of world positions, never one. A hash field pulled out with a bare `>>` instead of
// `>>>` only goes negative above 2^31, so it loses its colour at SOME positions and not others: a
// census taken at one spot reports a model that is broken a third of the time as perfect.
//
// This is a port of the census the agent who renovated verge.js wrote in its scratchpad - the thing
// that found both of that file's real bugs (a snow pole that was never drawn, and army fence posts
// standing a metre off the ground). It was going to be deleted with the scratchpad.
{
 const Shape=class{scale(){return this}translate(){return this}}
 const prev=globalThis.window
 globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
  Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
 const {prop}=await import('../city/models.js')

 // One real example of each type verge.js draws, taken from the world rather than typed in here, so
 // a type that stops being placed shows up as missing instead of being quietly checked forever.
 const src=await readFile(new URL('../city/verge.js',import.meta.url),'utf8')
 // verge.js spells it `type==='x'`, not `t==='x'`. The first version of this looked for `t===` and
 // found NOTHING, which made WANT empty - and an empty WANT made the sweep's own `eg.size<WANT.length`
 // guard false on the first test, so the loop never ran a single iteration and the check reported
 // "no verge items in 6,561 chunks". Accept both spellings, and never let an empty list look like a
 // completed sweep.
 const WANT=[...new Set([...src.replace(/\/\/[^\n]*/g,'')
  .matchAll(/\b(?:o\.)?(?:type|t)===['"]([a-zA-Z]+)['"]/g)].map(m=>m[1]))]
 assert(WANT.length>5,'only '+WANT.length+' type names were read out of city/verge.js - the pattern '
  +'this census uses to find them no longer matches how that file dispatches, so it would sweep for '
  +'nothing and pass')
 // STOP WHEN EVERY TYPE HAS AN EXAMPLE, NOT WHEN THE MAP IS BIG ENOUGH. The first version of this
 // ran `eg.size<WANT.length`, and eg is keyed by type AND style while WANT counts types - so a few
 // types with several styles each filled the quota and the sweep quit early. It quit before it ever
 // reached a snow pole, and a mutation that made the snow pole's branch unreachable - the real bug
 // this file had - PASSED. The census was green about a model it had never built.
 const w=new World(413),eg=new Map(),seen=new Set()
 for(let i=-40;i<=40&&seen.size<WANT.length;i++)for(let j=-40;j<=40;j++){
  let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
  for(const o of c&&c.items||[]){
   if(!WANT.includes(o.type))continue
   seen.add(o.type)
   const k=o.type+'/'+(o.style||0)
   if(!eg.has(k))eg.set(k,o)}}
 // Finding nothing must never be able to look like finding nothing wrong.
 const missing=WANT.filter(t=>!seen.has(t))
 assert(!missing.length,missing.length+' type(s) that city/verge.js draws were never found in the '
  +'world, so this census silently skipped them: '+missing.join(', ')+'. Either the world stopped '
  +'placing them or the sweep no longer reaches their zones - either way, do not read a pass from a '
  +'run that never built them.')

 const rec=()=>{const m={ox:0,oy:0,oz:0,n:0,cols:new Set(),
  box(x,y,z,bw,bl,bh,c){if(c&&bw>0&&bl>0){m.n++;m.cols.add(String(c).slice(0,7))}},
  line(c){if(c)m.cols.add(String(c).slice(0,7))},
  poly(c){if(c)m.cols.add(String(c).slice(0,7))},
  text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]};return m}

 const PTS=[]
 for(let a=0;a<8;a++)for(let b=0;b<8;b++)PTS.push([a*137.25+.5,b*211.75+.25])

 const bad=[]
 let worstLo=99,worstHi=0
 for(const [key,base] of eg){
  let lo=99,hi=0,snowHi=0,nLo=1e9
  for(const [x,y] of PTS)for(const snow of [false,true]){
   const r=rec()
   prop(r,{...base,x,y,z0:0,g:0,base:0,snow:base.snow===undefined?undefined:snow})
   if(snow){snowHi=Math.max(snowHi,r.cols.size);continue}
   lo=Math.min(lo,r.cols.size);hi=Math.max(hi,r.cols.size);nLo=Math.min(nLo,r.n)
  }
  worstLo=Math.min(worstLo,lo);worstHi=Math.max(worstHi,Math.max(hi,snowHi))
  // A model that falls back to prop()'s generic `else` draws ONE box in two or three colours. That
  // is the signature of a branch the chain can never reach - how the snow pole hid for months.
  if(nLo<=1&&lo<=3)bad.push(key+' draws '+nLo+' box in '+lo+' colours, which is the signature of '
   +'prop()\'s generic fallback - its branch in verge.js is unreachable')
  else if(lo<5)bad.push(key+' is '+lo+' colours at some positions (floor is 5)')
  else if(Math.max(hi,snowHi)>10)bad.push(key+' reaches '+Math.max(hi,snowHi)+' colours'
   +(snowHi>hi?' under snow':'')+' (ceiling is 10)')
 }
 assert(!bad.length,bad.length+' verge model(s) outside five-to-ten:\n  '+bad.join('\n  '))
 console.log('verge palette: '+eg.size+' models verge.js draws, built at '+PTS.length
  +' world positions each with and without snow - every one inside five-to-ten ('
  +worstLo+' at the lowest, '+worstHi+' at the highest)')
 globalThis.window=prev
}
