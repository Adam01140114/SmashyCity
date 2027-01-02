// IS ANY PART OF THE WORLD EMPTY?
//
// A place can carry its interest in two different ways and this check accepts either. A city chunk
// is rich in ITEMS - signs, stalls, parked cars, awnings - and poor in ground cover, because most of
// its ground is tarmac. A hillside is the other way round: almost no items, and a thousand marks of
// grass, flowers, boulders and outcrops drawn into its mesh. Both read as full when you drive
// through them. What must not exist is a place that is poor in BOTH.
//
// Measured after this session's work, marks per chunk against items per chunk:
//
//   Cathedral Woods  954 marks   6.3 items      Downtown      338   22.1
//   Fernwood         951         4.6            Old town      304   31.0
//   Glasswater Falls 881         5.3            Freight yards  81   32.3
//   Heron Summit     873         7.0            Bluewater Bay 164   36.2
//
// The two layers came out complementary, which was not planned and is worth stating: the districts
// that were thinnest in items are now the richest in ground, and the districts richest in items are
// the thinnest in ground. Every zone is carried by one or the other.
//
// The thinnest places left are The Sound (14 marks, 1.1 items) and Lake (69, 6.8). Both are thin for
// a correct reason and the numbers say so: The Sound is 94% WATER and Lake is 69%. Nothing stands on
// water, and nothing should. So water is the stated exception, by measurement rather than by name.
import assert from 'assert'
import {World} from '../city/world.js'
import {groundCover} from '../city/groundcover.js'

const B=48,SEED=413
const w=new World(SEED)
const marksIn=b=>{
 let n=0,ox=0,oy=0,oz=0
 const m={pose(){},box(){n++},set ox(v){ox=v},set oy(v){oy=v},set oz(v){oz=v},
  get ox(){return ox},get oy(){return oy},get oz(){return oz}}
 groundCover(m,b,()=>0,B,(x,y)=>{try{return w.surface(x,y)}catch(e){return 'grass'}},false)
 return n
}
const acc=new Map()
// STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -26). This file is a census - it reports marks and
// items per zone - and a census taken on an even stride from an even start had never counted a single
// road row: a side street is mod(j,4)===1, an intersection mod(j,6)===3, a level crossing
// mod(j,18)===13 (city/roads.js), all odd. The i stride met the rivers and expressways (0 and 4 mod 18)
// at a ninth of their rate, which is exactly the kind of error a proportion cannot survive.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let i=-26;i<=26;i+=1)for(let j=-26;j<=26;j+=1){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c||!c.zone)continue
 const e=acc.get(c.zone)||{n:0,marks:0,items:0,wet:0,pts:0}
 e.n++; e.items+=(c.items||[]).length; e.marks+=marksIn(c)
 for(let a=3;a<48;a+=8)for(let b2=3;b2<48;b2+=8){
  e.pts++
  let s;try{s=w.surface(i*B+a,j*B+b2)}catch(err){continue}
  if(s==='water'||s==='ice')e.wet++
 }
 acc.set(c.zone,e)
}
const rows=[...acc].filter(([,e])=>e.n>=5).map(([z,e])=>({z,n:e.n,
 marks:e.marks/e.n, items:e.items/e.n, wet:e.wet/Math.max(1,e.pts)}))
assert(rows.length>=12,'only '+rows.length+' zones sampled - the sweep is wrong, not the game')

// A place must be carried by one layer or the other. The floors are set below what every zone in
// today's world actually reaches, so this fails on a NEW zone that ships bare rather than nagging
// about the ones that are fine.
const MARKS=60, ITEMS=4, WET=.5
const bare=[]
for(const r of rows){
 if(r.wet>WET)continue                       // mostly water: nothing stands on it, and nothing should
 if(r.marks>=MARKS||r.items>=ITEMS)continue
 bare.push(r.z+': '+r.marks.toFixed(0)+' marks and '+r.items.toFixed(1)+' items a chunk, and only '
  +(100*r.wet).toFixed(0)+'% of it is water')
}
assert(!bare.length,'these places are empty by both measures - nothing drawn into the ground and '
 +'nothing standing on it:\n  '+bare.join('\n  '))

// and the complementary shape is real, not a story: the zone richest in ground must not also be the
// one richest in items, or the two layers are measuring the same thing
const topMarks=rows.slice().sort((a,b)=>b.marks-a.marks)[0]
const topItems=rows.slice().sort((a,b)=>b.items-a.items)[0]
assert(topMarks.z!==topItems.z,'the same zone ('+topMarks.z+') leads on both ground cover and items - '
 +'the two layers are no longer telling you different things about a place')

const wet=rows.filter(r=>r.wet>WET).map(r=>r.z)
console.log('emptiness: '+rows.length+' zones, none empty by both measures. Richest ground '
 +topMarks.z+' ('+topMarks.marks.toFixed(0)+' marks), richest furniture '+topItems.z+' ('
 +topItems.items.toFixed(1)+' items). Mostly water, so exempt: '+(wet.join(', ')||'none'))
