// Does the traffic belong where it is?
//
// Robert: "I just want the world to be extremely detailed and filled with life and different biomes
// and cars and just like lots of little details."
//
// The cars were already varied - nineteen street models and eleven rarer ones - but the draw was
// UNIFORM and knew nothing about where it was happening. The same mix drove through a freight yard,
// a beachfront, a ski village and the middle of downtown. Thirty models shuffled identically
// everywhere reads as one kind of traffic however many are in the bag, which is why the world could
// be full of cars and still feel the same everywhere.
//
// Each kind of place now leans on the cars that belong to it, about two thirds of the time. The lean
// is deliberately partial: a town where EVERY car is a pickup is as wrong as one where none is.
//
// THIS FILE CHECKS THE DRAW. What the draw does and what you meet on the road are different numbers,
// and the gap between them is the whole reason the first attempt had to be thrown away. Measured in
// the running game, street vehicles within 170 m of the player, after clearing the traffic and
// letting it refill:
//
//                        biased by the SPAWN POINT      biased by where the PLAYER is
//   Freight yards              24% haulage                      52%
//   Downtown                   18% town cars                    54%
//
// Traffic appears 96 to 183 m away, which is routinely outside a district a few chunks across, so
// biasing by the spawn point drew most cars against somewhere else and then let them drive in. The
// draw was working perfectly and almost none of it reached the player. Neither number reaches the
// draw's own 64-74% and neither should: cars travel, and some of what you meet came from the next
// district, which is true of real traffic too.
import assert from 'assert'
import {streetModel,paintFor} from '../city/traffic.js'
import {autos} from '../city/physics.js'
import {placeOf,shirtOf,EVERYDAY_SHIRTS} from '../city/places.js'

const draw=(zone,n=4000)=>{
 const seen=new Map()
 for(let k=0;k<n;k++){
  const m=streetModel((k+.5)/n,zone)
  seen.set(m,(seen.get(m)||0)+1)
 }
 return seen
}
const share=(seen,set)=>{
 let hit=0,tot=0
 for(const [m,c] of seen){tot+=c;if(set.includes(m))hit+=c}
 return hit/tot
}

// 1. every kind of place is recognised, and an unknown zone falls back to the old behaviour
for(const [z,k] of [['Downtown','city'],['Freight yards','yard'],['Sunset Strip','coast'],
 ['Old town','old'],['Orchards','farm'],['Snowcap Divide','snow'],['Dune sea','desert']])
 assert(placeOf(z)===k,'"'+z+'" is read as '+placeOf(z)+' traffic, not '+k)
assert(placeOf('Lollipop forest')===null,'a zone with no traffic character of its own was given one')
assert(placeOf(null)===null,'a car appearing with no zone at all broke the draw')

// 2. a place's own cars are common there, and NOT that common somewhere unlike it
const yard=draw('Freight yards'), city=draw('Downtown'), coast=draw('Sunset Strip')
const LORRIES=['van','tanker','pickup','truck','viscount','wrecker','bus']
const CABS=['taxi','bus','sedan','sport','mini','estate','bolt']
assert(share(yard,LORRIES)>.6,'only '+(100*share(yard,LORRIES)).toFixed(0)+'% of the traffic in a '
 +'freight yard is something that hauls - the yard still gets the same cars as everywhere else')
assert(share(city,CABS)>.6,'only '+(100*share(city,CABS)).toFixed(0)+'% of downtown traffic is town '
 +'traffic')
assert(share(city,LORRIES)<share(yard,LORRIES)-.2,'downtown has nearly as many lorries as the freight '
 +'yard does - the places are not actually different')

// 3. but nowhere becomes one-note: a place must still show a decent spread, and must still sometimes
//    produce something from outside its own set
for(const [z,seen] of [['Freight yards',yard],['Downtown',city],['Sunset Strip',coast]]){
 assert(seen.size>=8,z+' draws only '+seen.size+' different models - that is a theme park, not traffic')
 const own=z==='Freight yards'?LORRIES:z==='Downtown'?CABS:['tidal','sport','moto','dune','sable','estate']
 assert(share(seen,own)<.92,z+' is '+(100*share(seen,own)).toFixed(0)+'% its own cars - you would never '
  +'see anything pass through from somewhere else')
}

// 4. and a zone with no character of its own is untouched - the same draw it always had
const plain=draw('Lollipop forest'), noZone=draw(null)
assert(plain.size===noZone.size,'a zone with no traffic character draws differently from no zone at all')

console.log('localtraffic: freight yards '+(100*share(yard,LORRIES)).toFixed(0)+'% haulage, downtown '
 +(100*share(city,CABS)).toFixed(0)+'% town cars, and '+(100*share(city,LORRIES)).toFixed(0)
 +'% lorries downtown against '+(100*share(yard,LORRIES)).toFixed(0)+'% in the yard; '
 +yard.size+'/'+city.size+'/'+coast.size+' distinct models in the three')

// --- AND THE PEOPLE, which had exactly the same fault --------------------------------------------
//
// Everyone in the world wore the same seven shirts - one palette indexed by the figure's own number -
// whether they were on a beach, in a freight yard or downtown at night. Plenty of variety, none of it
// meaning anything about where you are, which is the traffic problem again in different clothes.
{
 const wearIn=(zone,n=3000)=>{
  const seen=new Map()
  for(let k=1;k<=n;k++){const c=shirtOf(zone,k);seen.set(c,(seen.get(c)||0)+1)}
  return seen
 }
 const shareOf=(seen,set)=>{let hit=0,tot=0
  for(const [c,n2] of seen){tot+=n2;if(set.includes(c))hit+=n2}
  return hit/tot}
 const HIVIS=[0xf4c020,0xff8a2b,0xe8e14a,0x3a4350]
 const SWIM=[0x2ec4c6,0xffd23f,0xff6b6b,0xf7f3e8,0x7ad7f0]
 const yardW=wearIn('Freight yards'), coastW=wearIn('Sunset Strip'), plainW=wearIn('Lollipop forest')

 assert(shareOf(yardW,HIVIS)>.55,'only '+(100*shareOf(yardW,HIVIS)).toFixed(0)+'% of a freight yard '
  +'is dressed for a freight yard')
 assert(shareOf(coastW,SWIM)>.55,'only '+(100*shareOf(coastW,SWIM)).toFixed(0)+'% of a beachfront is '
  +'dressed for a beach')
 assert(shareOf(yardW,SWIM)<.1,'a freight yard is '+(100*shareOf(yardW,SWIM)).toFixed(0)+'% swimwear')
 // but a third of people are still just people, so somewhere always has somebody passing through
 assert(shareOf(yardW,EVERYDAY_SHIRTS)>.2,'nobody in a freight yard is in ordinary clothes - that is '
  +'a safety video, not a place')
 // and a zone with no character of its own is untouched
 assert(shareOf(plainW,EVERYDAY_SHIRTS)>.98,'a place with no character of its own got a uniform')

 console.log('       and the people: '+(100*shareOf(yardW,HIVIS)).toFixed(0)+'% hi-vis in the yards, '
  +(100*shareOf(coastW,SWIM)).toFixed(0)+'% beachwear on the strip, '
  +(100*shareOf(yardW,EVERYDAY_SHIRTS)).toFixed(0)+'% of the yard still in ordinary clothes')
}

// --- AND WHAT THEY ARE PAINTED, which was the same eight pastels for everything -------------------
//
// The third time this session the same shape turned up: plenty of variety in the bag, and the bag
// shaken the same way for every case. A Fuelcarrier in lilac, a Metro bus in pink and a flatbed in
// mint are each fine on their own and together they say that nothing on the road has a job.
//
// Working vehicles are painted by the firm that owns them; fast cars are painted to be looked at;
// ordinary cars are whatever their owner liked. Keyed on the KIND from the vehicle table, not on a
// list of model names, so a vehicle added later is painted by what it is.
{
 const WORK=['#eceae2','#d8d4c8','#9aa6b4','#3f6f9c','#4a7a52','#8c4b42','#c8752e','#5a5f6a']
 const FAST=['#e03b2e','#f2c200','#1d1f24','#f4f1ea','#2f6fe0','#d8d4c8','#7a2f8c']
 const PASTEL=['#f96451','#ffd440','#efefe4','#5d9ee5','#48b5a3','#b897e9','#426485','#e684b6']
 const palette=m=>{const o=new Set()
  for(let k=0;k<400;k++)o.add(paintFor(m,autos[m]?.kind,(k+.5)/400))
  return [...o]}
 const allIn=(got,set)=>got.length>2&&got.every(c=>set.includes(c))

 // The Atlas is a tow truck whose KIND is "pickup", so keying only on kind painted it like
 // somebody's runabout. Found by counting working vehicles in a real freight yard and seeing a
 // coral-pink wrecker among them - the unit check was happy, because it only asked about kinds.
 for(const m of ['tanker','truck','van','viscount','bus','wrecker'])
  assert(allIn(palette(m),WORK),'a '+m+' is still painted out of the general palette - a fuel tanker '
   +'in lilac says nothing on the road has a job')
 for(const m of ['sport','sable','sprint','rocket','nova'])
  assert(allIn(palette(m),FAST),'a '+m+' is not painted like something built to be looked at')
 for(const m of ['sedan','mini','pickup','estate'])
  assert(allIn(palette(m),PASTEL),'an ordinary '+m+' lost its ordinary colours - these are the cars '
   +'somebody chose the colour of, and they should stay varied')
 // and nothing may collapse to one colour
 for(const m of ['tanker','sport','sedan'])
  assert(palette(m).length>=6,'a '+m+' comes in only '+palette(m).length+' colours')

 console.log('       paint: working vehicles '+palette('tanker').length+' company colours, fast cars '
  +palette('sport').length+', ordinary cars '+palette('sedan').length+' - and none of them share a palette')
}
