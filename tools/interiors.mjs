// Is there anybody in these buildings?
//
// Robert: "also make the city building interiors more detailed and true to life... thats lazy game
// desing we cant have that... the details are where this game really shines".
//
// Every interior in the game contained ZERO people. Not sparse - none. Every office floor, every
// lobby, every shop back room was furniture in an empty room, and you could walk up forty storeys of
// a working skyscraper at midday and meet nobody. The furniture was fine. That was the whole problem:
// it looked like a showroom.
//
// This holds the thing that is easy to lose and hard to notice going - that the rooms are PEOPLED -
// and the two judgements behind it, because both would read as bugs if they drifted:
//   a floor where every desk is taken looks as staged as an empty one, and
//   the same desk must hold the same person each time you come back, or a building reshuffles itself
//   every time you take the lift.
import assert from 'assert'
import {World} from '../city/world.js'
import {build,ENTER} from '../city/inside.js'

const SEED=413, B=48
const SKIN=['#ac6747','#ffcf9e','#8b513a','#e6a476']
const isPerson=o=>o.type==='ifurn'&&(o.parts||[]).some(q=>SKIN.includes(q[6]))

const w=new World(SEED)
let tower=null
for(let j=0;j<40&&!tower;j++)for(let i=0;i<40&&!tower;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
 const t=(b.items||[]).find(o=>o.type==='skyscraper')
 if(t)tower=t
}
assert(tower,'no skyscraper in a 40x40 sweep, so this check is looking at nothing')

// 1. the lobby is staffed, and the floors are worked in
{
 const lobby=build(w,tower,0)
 assert(lobby,'a skyscraper has no ground floor')
 const people=lobby.items.filter(isPerson)
 assert(people.length>=2,'a skyscraper lobby holds '+people.length+' people - it is a showroom')
 const floor=build(w,tower,2)
 const atWork=floor.items.filter(isPerson)
 assert(atWork.length>=3,'an office floor holds '+atWork.length+' people at '
  +floor.items.filter(o=>o.type==='ifurn').length+' pieces of furniture')
}

// 2. but not every desk. A full floor is as staged as an empty one.
{
 const floor=build(w,tower,2)
 const desks=floor.items.filter(o=>o.type==='ifurn'&&(o.parts||[]).length===5).length
 const people=floor.items.filter(isPerson).length
 assert(desks>=4,'only '+desks+' desks on an office floor - this is not counting what it thinks')
 assert(people<desks,'every desk on the floor is taken ('+people+' of '+desks+'), which reads as '
  +'staged - some should be empty')
}

// 3. the same desk holds the same person every time you come back. Built from a hash of the building
//    and the floor, so riding the lift down and up again must not reshuffle the room.
{
 const a=build(w,tower,3).items.filter(isPerson).map(o=>o.x+','+o.y+','+o.parts[0][6]).join('|')
 w.insides.clear()                      // forget it, the way leaving the building does
 const b=build(w,tower,3).items.filter(isPerson).map(o=>o.x+','+o.y+','+o.parts[0][6]).join('|')
 assert(a===b,'the same floor is peopled differently on a second visit, so a building reshuffles '
  +'itself every time you take the lift')
 assert(a.length,'that floor has nobody on it to compare')
}

// 4. and they are people, not coloured boxes: a head on a torso, above the floor
{
 const floor=build(w,tower,2)
 const p=floor.items.filter(isPerson)[0]
 assert(p,'nobody on the floor to look at')
 const heads=p.parts.filter(q=>SKIN.includes(q[6]))
 assert(heads.length>=1,'no head')
 const head=heads[0], torso=p.parts[0]
 assert(head[2]>torso[2],'the head sits at or below the torso')
 assert(p.parts.length>=5,'a person is '+p.parts.length+' boxes - too few to read as one')
 assert(p.block!==true,'people in a room are solid, so you cannot walk past one in a corridor')
}

const lobby=build(w,tower,0).items.filter(isPerson).length
const office=build(w,tower,2).items.filter(isPerson).length

// 5. every kind of room that exists because people are in it has somebody in it
{
 const want=['shop','diner','saloon','office','police','hospital','home','barn']
 const empty=['tomb','haunted']        // meant to be empty: that is the point of them
 const seen=new Map()
 // WHERE IT LOOKS IS NOT A BOX ANY MORE, and that is what this check got wrong. It used to sweep
 // i 0..33, j 0..33 - 1,156 chunks, all of them in the +x/+y QUADRANT, with nothing west or south of
 // the start in it at all. It had been passing on luck: on seed 413 there used to be a hospital at
 // chunk 17,9, just inside the corner of that box. The district map was then re-scored by the shape
 // of the ground (world.js pickArea/HOME) and the starting city's Sunset Strip went from 12.4% of it
 // to under 3%, which took the hospitals with it - there is now ONE hospital in a 4,761-chunk sweep
 // (+-34) where there were four inside +-20, and that one sits at chunk -11,17.
 // A negative i. So the check reported "never found a hospital to look inside", which
 // reads as "hospitals stopped generating", and hospitals were generating perfectly well: it was
 // looking in a quadrant they no longer fell in. Exactly tools/tankdrive.mjs's fixed sweep box and
 // the army base a row above it (AUDIT.md, "A sweep box is a pinned place").
 //
 // So it spirals outward from the start in rings and STOPS WHEN IT HAS FOUND EVERY KIND IT NAMED,
 // which is AUDIT.md's rule for any check that gathers a sample: name up front what it must examine,
 // stop only when it has each of those things, and FAIL LISTING WHATEVER IT NEVER FOUND. Rings also
 // mean each kind is the nearest one to the start - the one a player actually walks into.
 // THE CAP HAS TO HAVE HEADROOM IN IT or it is the same pinned place one size larger. Measured on
 // seed 413, the ring each kind is first found at: shop/diner/home 1, barn 2, office/tower 3,
 // haunted 4, police 15, hospital 17, and SALOON 25 - the saloon is the far one, at chunk -25,24.
 // A cap of 26 would have passed today and gone red on the next change to the district map, reading
 // once again as "saloons stopped generating". 40 rings is 1,920 m, fifteen clear of the furthest
 // thing, and it costs nothing while the check passes because the loop stops as soon as it has them
 // all - 3 s to ring 25. A full 81 x 81 sweep, which only happens when something really is gone,
 // takes 9 s.
 const CAP=40, look=(i,j)=>{
  w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)return
  for(const o of b.items||[]){
   const k=o.shop?(['food','coffee'].includes(o.shop.kind)?'diner':'shop'):ENTER[o.type]
   if(!k||seen.has(k))continue
   const r=build(w,o,0);if(r)seen.set(k,r.items.filter(isPerson).length)
  }
 }
 let rings=0
 for(let r=0;r<=CAP&&want.some(k=>!seen.has(k));r++){
  rings=r
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)
   if(Math.abs(i)===r||Math.abs(j)===r)look(i,j)
 }
 const missing=want.filter(k=>!seen.has(k))
 assert(!missing.length,'never found '+missing.join(', ')+' to look inside in '+((2*rings+1)**2)
  +' chunks out to '+rings+' rings ('+(rings*B)+' m) round the start, so this proves nothing about '
  +(missing.length>1?'them':'it')+'. Found: '+[...seen.keys()].sort().join(', ')+'. Either that kind '
  +'of building stopped generating, or it is further out than this looks - find one yourself before '
  +'changing either half.')
 for(const k of want)
  assert(seen.get(k)>0,'a '+k+' has nobody in it - a counter with nobody behind it is the emptiest '
   +'thing in a building')
 for(const k of empty)
  if(seen.has(k))assert(seen.get(k)===0,'a '+k+' has '+seen.get(k)+' people in it; being empty is '
   +'the whole point of that room')
}


console.log('interiors: a skyscraper lobby holds '+lobby+' people and an office floor '+office
 +' - not every desk, and the same ones each time you come back')
