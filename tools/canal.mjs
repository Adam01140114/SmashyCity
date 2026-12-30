// SWEEP WIDENED AGAIN (an eighth biome, the bamboo forest, landed on 30 Dec). Adding a biome
// re-indexes BIOMES and re-cycles the twelve regions ringing the start, so the whole near-origin
// map is dealt again - this check's zone moved clean out of the window it was looking in and it
// failed with 'not found at all' while the zone was perfectly healthy a few regions further out.
// The window is wider; every threshold below is exactly what it was.
// The Grand canal's moorings and moored boats.
//
// Like the Rail line, the corridor was a name over nothing: 96 chunks whose only furniture was the same
// farm fence and marker posts as the fields either side, while the ground had already cut an eighteen
// metre channel through the middle of it and boats already ran on it.
//
// The invariant that matters here is the one the rail check has for the train: the furniture and the
// ground must agree about where the water is. `surface` is the authority, so this measures the channel
// out of the ground itself rather than trusting the constants, and fails if WATER has drifted off it.
// Get that wrong and the boats moor on the grass while nothing in the game complains.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {WATER,BANK,POSTS,BARGE,BERTH} from '../city/canal.js'

// No name this file draws may be a name the rest of the city already uses. Taking 'fence' for the field
// boundary silently replaced every fence in the orchards and the old town; taking 'bollard' here would
// have replaced every one in Port Luma, because canalModel sits in the same dispatch chain. Third time
// tonight, so it is a check now and not a thing to remember.
// (A NAME IS ONLY TAKEN WHEN SOMETHING ELSE DRAWS IT. This used to grep the other files for the bare
// string, and that goes wrong as soon as a file simply NAMES a type without drawing it: civic.js keeps a
// NOWORKS set of the things that need no groundworks, 'mooring' is in it because a mooring post has none,
// and this check called that a stolen name and failed. What matters is the dispatch chain - two model
// functions answering to one name - so what is looked for in the other files is the test a model function
// makes, o.type==='x', and not a mention.)
{
 const src=await readFile(new URL('../city/canal.js',import.meta.url),'utf8')
 const mine=[...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2])
 assert(mine.length,'the canal check can no longer tell which types canal.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='canal.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of new Set(mine)){
   if(f==='third.js'||f==='models.js'||f==='catalogue.js')continue
   assert(!new RegExp("o\\.type===?'"+t+"'").test(other),"canal.js draws '"+t+"' and so does "+f+", which means one quietly replaces the other")
  }
 }
}

const seeds=[7,2,11]
let chunks=0,posts=0,boats=0,probed=0

// What the ground actually draws, measured across the middle of a canal chunk.
{
 const w=new World(seeds[0])
 let b=null
 for(let i=-20;i<=20&&!b;i++)for(let j=-60;j<=200;j++){const c=generate(seeds[0],i,j);if(c.zone==='Grand canal'){b=c;break}}
 assert(b,'no Grand canal chunk found at all')
 // Sampled across the middle of the chunk: at the ends the surface is 'bridge', not water, because that
 // is where the roads cross - which is also why nothing is moored there.
 const STEP=.05
 let lo=null,hi=null
 for(let u=0;u<B;u+=STEP){
  if(w.surface(b.x+u,b.y+24)==='water'){if(lo===null)lo=u;hi=u}
 }
 assert(lo!==null,'the Grand canal has no water across it')
 assert(Math.abs(lo-WATER[0])<=STEP,'the ground puts the water edge at u='+lo.toFixed(2)+' and canal.js says '+WATER[0])
 assert(Math.abs(hi+STEP-WATER[1])<=STEP,'the ground puts the far water edge at u='+(hi+STEP).toFixed(2)+' and canal.js says '+WATER[1])
 // A boat moored BERTH from the bank, half a beam wide, must still be clear of it.
 assert(BERTH-BARGE[1]/2>.3,'a moored boat at '+BERTH+' m overlaps the bank')
 assert(BERTH+BARGE[1]/2<(WATER[1]-WATER[0])/2,'a moored boat reaches past the middle of the channel')
 // And a mooring stands back on the towpath, not in the water.
 assert(BANK>0,'the bollards are not set back from the water at all')
 // BANK could be tripled unnoticed: a mooring five metres from the water is out of reach of a rope.
 assert(BANK>.8&&BANK<3,'a mooring '+BANK+' m from the water is out of reach of a rope')
}

for(const seed of seeds){
 const w=new World(seed)
 for(let i=-20;i<=20;i++)for(let j=-60;j<=200;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='mooring'||o.type==='barge')
  // Two zones have a canal now: the Grand canal, which runs north-south down every ninth column, and
  // the canal town, whose runs east-west under a footbridge. This rule was written as 'anywhere but the
  // Grand canal' when that was the only one; what it always meant is 'only where there is a canal'.
  if(b.zone!=='Grand canal'&&b.zone!=='Canal town'){
   assert.equal(mine.length,0,'canal furniture in '+b.zone+', which has no canal in it')
   continue
  }
  // Everything below is the GRAND canal's geometry - a north-south corridor measured by WATER, POSTS
  // and BERTH. The canal town's runs east-west with its own numbers and is checked in its own block at
  // the foot of this file, so it is walked past here rather than measured with the wrong ruler.
  if(b.zone==='Canal town')continue
  chunks++
  const bol=mine.filter(o=>o.type==='mooring'),bar=mine.filter(o=>o.type==='barge')
  assert.equal(bol.length,POSTS.length*2,b.id+' has '+bol.length+' bollards, not '+POSTS.length*2+' - three a bank')
  assert(bar.length<=1,b.id+' has '+bar.length+' boats moored in one chunk')
  for(const o of bol){
   const s=w.surface(o.x,o.y)
   assert(s!=='water','a mooring in the water at '+b.id)
   assert(s!=='road','a mooring in the road at '+b.id)
   assert.equal(o.block,true,'a mooring you drive through at '+b.id)
   posts++
  }
  for(const o of bar){
   // Both ends as well as the middle: a 13 m boat laid across a bridge or a bank would pass a check
   // that only looked at the point it is pinned to.
   for(const d of [-BARGE[0]/2+.4,0,BARGE[0]/2-.4]){
    probed++
    assert.equal(w.surface(o.x,o.y+d),'water','a moored boat at '+b.id+' is aground '+d.toFixed(1)+' m along')
   }
   for(const s of [-1,1])
    assert.equal(w.surface(o.x+s*BARGE[1]/2,o.y),'water','a moored boat at '+b.id+' is over the bank side-on')
   // And a few metres of open water past each end: a boat that just fits is a boat wedged against the
   // bridge at the chunk edge, which is moored in the one place the channel stops being a channel.
   for(const s of [-1,1])
    assert.equal(w.surface(o.x,o.y+s*(BARGE[0]/2+3)),'water','a moored boat at '+b.id+' has no water past its '+(s<0?'bow':'stern'))
   assert.equal(o.block,true,'a boat you drive through at '+b.id)
   boats++
  }
 }
}
assert(chunks>40,'only '+chunks+' canal chunks were seen, so none of this is really tested')
assert.equal(posts,chunks*POSTS.length*2,'some canal chunks lost their moorings')
// About one chunk in three has something tied up: enough that you come across them, not so many that the
// canal reads as a marina.
assert(boats>chunks*.2&&boats<chunks*.5,'boats are moored in '+boats+' of '+chunks+' chunks')
console.log('canal: '+chunks+' canal chunks, '+posts+' moorings all on the towpath, '+boats+' boats tied up and afloat ('+probed+' hull probes on water) - ok')

// ---------------------------------------------------------------------------------------------------
// The canal TOWN, which is a different zone from the Grand canal and had nothing tied up in it: 64
// chunks, 512 gable houses fronting straight onto the water, 64 footbridges over it, and not one boat.
// A Dutch canal town is houses, a bridge and a line of boats moored in front of them.
//
// Its canal runs the other way from the Grand canal's - east-west along u, centred on v 24 - so the
// same barge model has to lie both ways. The numbers below are absolute rather than imported, because a
// check that reads the constant it asserts against passes whatever that constant becomes.
{
 const {canalModel}=await import('../city/canal.js')
 const w3=new World(413)
 let town=0,moor=0,boats=0,bridges=0
 for(let j=-60;j<=240;j++)for(let i=-20;i<=20;i++){
  w3.stream(i*B,j*B,0); const b=w3.at(i*B,j*B); if(!b||b.zone!=='Canal town')continue
  town++
  const fb=b.items.filter(o=>o.type==='footbridge')
  assert.equal(fb.length,1,'a canal town chunk with '+fb.length+' bridges at '+b.id)
  bridges++
  for(const o of b.items){
   if(o.type==='mooring'){
    moor++
    // On the BANK, not in the water: a bollard you cannot reach is a bollard in the canal.
    const off=Math.abs(o.y-(b.y+24))
    assert(off>2.6&&off<5,'a mooring '+off.toFixed(1)+' m off the canal centre at '+b.id)
    // Clear of the bridge, same as the boats. The first version of this block checked only the boats,
    // and a mutation that moved a post to u 24 walked straight through it.
    assert(Math.abs(o.x-(b.x+24))>4,'a mooring under the footbridge at '+b.id)
   }
   if(o.type==='barge'){
    boats++
    // Clear of the bridge. A boat moored under it is both wrong and sitting where the water stops.
    assert(Math.abs(o.x-(b.x+24))>6,'a boat moored under the footbridge at '+b.id)
    // Alongside, not across: the hull has to lie ALONG the water or it is a dam.
    assert(o.along===1,'a town boat drawn across its own canal at '+b.id)
    assert(o.w>o.l,'a town boat '+o.w+' x '+o.l+', which is lying across the canal')
    // and in the water, not up the quay
    const off=Math.abs(o.y-(b.y+24))
    assert(off<2.6,'a boat '+off.toFixed(1)+' m off the centre line, which is up on the bank at '+b.id)
   }
  }
 }
 assert(town>40,'the scan found only '+town+' canal town chunks')
 assert(moor>town*4,'only '+moor+' moorings over '+town+' chunks')
 assert(boats>town*.4,'only '+boats+' boats over '+town+' chunks of canal town')
 // The model must lie both ways from one source, or the two canals drift apart.
 const span=along=>{const r=[];canalModel({box:(x,y,z,ww,l)=>r.push({x,y,ww,l}),poly:()=>{}},{type:'barge',style:0,face:0,along})
  return [Math.max(...r.map(k=>Math.abs(k.x)+k.ww/2)),Math.max(...r.map(k=>Math.abs(k.y)+k.l/2))]}
 // The item's BOX and the model's GEOMETRY are two separate statements of one size, and nothing was
 // comparing them: dropping `small` from the item left a 7 m collision box with a 13 m boat drawn
 // inside it, and every check still passed. You would have driven straight through half a hull.
 for(const [seed2,zone] of [[413,'Grand canal'],[413,'Canal town']]){
  const w4=new World(seed2)
  let n=0
  for(let j=-60;j<=240&&n<6;j++)for(let i=-20;i<=20;i++){
   w4.stream(i*B,j*B,0); const b=w4.at(i*B,j*B); if(!b||b.zone!==zone)continue
   for(const o of b.items){
    if(o.type!=='barge')continue
    n++
    const rec=[];canalModel({box:(x,y,z,ww,l)=>rec.push({x,y,ww,l}),poly:()=>{}},o)
    const dx=Math.max(...rec.map(k=>Math.abs(k.x)+k.ww/2))*2
    const dy=Math.max(...rec.map(k=>Math.abs(k.y)+k.l/2))*2
    assert(Math.abs(dx-o.w)<1.2,zone+': a boat drawn '+dx.toFixed(1)+' m across in a box '+o.w+' m across')
    assert(Math.abs(dy-o.l)<1.2,zone+': a boat drawn '+dy.toFixed(1)+' m long in a box '+o.l+' m long')
   }
  }
  assert(n>0,'no boats found in '+zone+' to measure')
 }
 const [ax,ay]=span(0),[bx,by]=span(1)
 assert(ay>ax*3,'the Grand canal barge is not long in y')
 assert(bx>by*3,'the town barge is not long in x, so `along` does nothing')
 assert(Math.abs(ay-bx)<.01&&Math.abs(ax-by)<.01,'the two orientations are not the same boat')
 console.log('canal town: '+town+' chunks, '+bridges+' bridges, '+moor+' moorings, '+boats+' boats moored alongside - ok')
}
