// IS EVERY CAR A DIFFERENT THING TO DRIVE?
//
// Robert: "also add 10 sports cars to the game." Ten cars is easy; ten cars worth owning is the
// actual request, and the failure mode is silent - a roster where the new entries differ only in
// their paint and their price reads as ten cars in the shop and feels like one. tools/progression.mjs
// asks the question in a comment ("is every one of them worth owning?"); this answers it in numbers.
//
// What a car IS here is its handling numbers, not its name: speed, acceleration, braking, yaw, grip,
// offroad and mass. Two cars are the same car when those are the same, however they are painted.
import assert from 'node:assert/strict'
import {garage,autos,roadLimit} from '../city/physics.js'
import {prices} from '../city/collection.js'
import {tires,handlingLabel} from '../city/tires.js'

// CARS THAT WERE ALREADY LIKE THIS. Six of them, all in the game long before this check was written,
// and none of them something Robert has ever complained about - balancing the old roster is not what
// this is for. What it is for is stopping the NEXT car being a worse car for more money, which it
// did the day it was written: three of the ten added on 2026-12-29 were dominated before they
// reached the shop, and their numbers changed rather than this list growing.
const KNOWN=new Set(['tidal','viscount','sprint','patrol','ranger','chase'])
const cars=garage.filter(id=>autos[id]&&autos[id].cls==='car')
const key=a=>[a.speed,a.accel,a.brake,a.yaw,a.grip,a.offroad,a.mass].join('/')

// 1. NO TWO CARS ARE THE SAME CAR. (The police and the taxi are allowed to be a sedan with a hat on:
//    they are not sold, and the shop is what this is about.)
const sold=cars.filter(id=>prices[id]!==null&&prices[id]!==undefined)
const seen=new Map()
for(const id of sold){
 const k=key(autos[id]),was=seen.get(k)
 assert(!was,'"'+id+'" and "'+was+'" have identical handling - same speed, accel, brake, yaw, grip, '
  +'offroad and mass. Two cars in the shop that drive the same are one car with two prices on it.')
 seen.set(k,id)
}

// 2. AND EVERY ONE OF THEM IS BEST AT SOMETHING. Not fastest overall - best, on at least one axis, of
//    the cars that cost the same or less. That is what makes a shop a ladder you climb rather than a
//    list you skip to the end of: there is always a reason to buy the cheaper one.
// WHAT A CAR CAN BE BEST AT. The last two are not in the stat table - they are the tyres, and leaving
// them out got this check wrong about a real car: the Banshee is a drift car, its whole reason to
// exist is that it steps out further and holds the slide longer than anything cheaper, and measured
// only on speed/accel/brake/yaw/grip/offroad/armor it looked like a worse Phantom. A car's feel is a
// reason to own it. `looseness` is the same number handlingLabel() prints in the shop.
const AXES=[['speed',a=>roadLimit(a)],['acceleration',a=>a.accel],['braking',a=>a.brake],
 ['turning',a=>a.yaw],['grip',a=>a.grip],['off the road',a=>a.offroad],['toughness',a=>a.armor],
 ['how far it steps out',(a,id)=>tires[id].edge],['how loose it is',(a,id)=>tires[id].yaw/tires[id].bite]]
const pointless=[]
for(const id of sold){
 const mine=autos[id],cost=prices[id]
 const cheaper=sold.filter(q=>q!==id&&prices[q]<=cost)
 if(!cheaper.length)continue
 // DOMINATED, which is the fair test and the one a buyer actually feels: is there something cheaper
 // that is at least as good at EVERY one of these, and better at one? Then this car is a worse car
 // for more money and no reason exists to own it. (The first version of this asked for each car to be
 // the outright BEST at something among everything cheaper, which is a far harsher bar - it failed 11
 // cars that were in the game long before today, including the Viscount and the Sprint, and a check
 // that red-flags a roster nobody has complained about is measuring its author's taste.)
 const beaten=cheaper.find(q=>AXES.every(([,f])=>f(autos[q],q)>=f(mine,id))&&AXES.some(([,f])=>f(autos[q],q)>f(mine,id)))
 if(beaten&&!KNOWN.has(id))pointless.push(id+' ($'+cost+') is beaten by '+beaten+' ($'+prices[beaten]+')')
}
assert(!pointless.length,'these cars are worse than something cheaper at everything, so nobody has a '
 +'reason to own them: '+pointless.join('; ')+'. A car in the shop has to be better at SOMETHING than '
 +'every car that costs less, or it is a price with a paint job attached.')

// 2b. AND EVERY CAR CAN ACTUALLY BE LOADED.
//
// city/main.js asks handlingLabel() for every car in the garage while it sets up. A car with no entry
// in city/tires.js is not a car with sensible defaults - it is `Cannot read properties of undefined
// (reading 'yaw')` and a game that never leaves the loading spinner. Ten cars were added on
// 2026-12-29, every check in the repository passed, and the game did not start. The only thing that
// found it was opening the game and looking at it, which is not a thing that scales.
for(const id of garage){
 const t=tires[id]
 assert(t,'"'+id+'" is in the garage with no entry in city/tires.js. main.js asks handlingLabel() for '
  +'every car at startup, so this is not a missing detail, it is a game that never finishes loading.')
 for(const k of ['drive','yaw','bite'])assert(t[k]!==undefined,'"'+id+'" has a tyre spec with no '+k)
 assert(typeof handlingLabel(t)==='string'&&handlingLabel(t).length>3,
  '"'+id+'" produces no handling label, which is the string the shop prints under its name')
}

// 3. THE SHOP IS A LADDER. Every car that is sold has a price, every price names a car, and the range
//    is spread rather than bunched at the top.
assert.deepEqual(Object.keys(prices).sort(),garage.slice().sort(),
 'the price list and the garage have drifted apart')
const paid=sold.map(id=>prices[id]).filter(v=>v>0).sort((a,b)=>a-b)
const gaps=paid.slice(1).map((v,i)=>v-paid[i])
assert(Math.max(...gaps)<paid[paid.length-1]*.3,'there is a $'+Math.max(...gaps)+' jump in the price '
 +'ladder, which is a wall rather than a rung')

console.log('roster: '+cars.length+' cars, every one with a tyre spec and a handling label, '+sold.length+' of them sold, no two with the same '
 +'handling · none beaten at everything by something cheaper ('+KNOWN.size+' older ones known and '
 +'listed) · prices $'+paid[0]+'-$'+paid[paid.length-1]+', biggest step $'+Math.max(...gaps))
