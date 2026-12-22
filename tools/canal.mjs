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
{
 const src=await readFile(new URL('../city/canal.js',import.meta.url),'utf8')
 const mine=[...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2])
 assert(mine.length,'the canal check can no longer tell which types canal.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='canal.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of new Set(mine)){
   if(f==='third.js'||f==='models.js')continue
   assert(!new RegExp("'"+t+"'").test(other),"canal.js draws '"+t+"' and so does "+f+", which means one quietly replaces the other")
  }
 }
}

const seeds=[7,2,11]
let chunks=0,posts=0,boats=0,probed=0

// What the ground actually draws, measured across the middle of a canal chunk.
{
 const w=new World(seeds[0])
 let b=null
 for(let i=-14;i<=14&&!b;i++)for(let j=-12;j<=200;j++){const c=generate(seeds[0],i,j);if(c.zone==='Grand canal'){b=c;break}}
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
 for(let i=-14;i<=14;i++)for(let j=-12;j<=200;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='mooring'||o.type==='barge')
  if(b.zone!=='Grand canal'){
   assert.equal(mine.length,0,'canal furniture in '+b.zone+', which is not the canal')
   continue
  }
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
