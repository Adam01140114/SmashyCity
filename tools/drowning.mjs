// A car in deep water goes under.
//
// Robert: "amke it so that cars actually have a dornwing animation like 'deep water' thing is not
// enough on its own". It used to slow down, the words "Deep water!" appeared, and then you were simply
// ejected - the car itself never moved.
//
// The sinking is its own field, `sunk`, read by the renderer. NOT a.z and NOT a.floor: the terrain
// follower clamps a car's height at zero every frame (`a.z=Math.max(0,a.z-dG)`), so there is no way to
// push a car below the ground through the physics. That cost a round of looking at a car that was
// fully "sunk" at floor -2.4 and still sitting on the surface.
import {readFileSync} from 'fs'
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const {Getaway}=await import('../city/game.js')

// --- find water, put a car in it ------------------------------------------------------------------
const splashes=[]
const g=new Getaway(k=>{if(k==='splash')splashes.push(1)},{seed:413,mode:'Cruise'})
g.world.stream(0,0)
const q=g.players[0]
let a=q.car
if(!a){let best=null,bd=1e9
 for(const c of g.cars){const d=Math.hypot(c.x-q.walker.x,c.y-q.walker.y);if(c.p.cls==='car'&&d<bd){bd=d;best=c}}
 g.board(q,best);a=q.car}
if(!a)fail('could not get into a car')

let wx=null
for(let r=12;r<200&&!wx;r+=6)for(let t=0;t<24;t++){
 const x=a.x+Math.cos(t/24*6.283)*r,y=a.y+Math.sin(t/24*6.283)*r
 if(g.world.surface(x,y)==='water'){wx=[x,y];break}
}
if(!wx)fail('no water within 200 m of the start - cannot test drowning')
a.x=wx[0];a.y=wx[1];a.vx=0;a.vy=0

const H=1/120
const trace=[]
for(let i=0;i<2.6/H;i++){g.step([{turn:0,gas:0,brake:0}]);if(i%30===0)trace.push([+(i*H).toFixed(2),+(a.wet||0).toFixed(2),+(a.sunk||0).toFixed(2)])}

if(!(a.wet>1))fail('the car never got wet in water')
if(!(a.sunk>1.4))fail('after 2.6 s in deep water the car has sunk only '+(a.sunk||0).toFixed(2)+' m - it is still sitting on top')
if(a.sunk>4)fail('the car sank '+a.sunk.toFixed(1)+' m, which is through the sea bed')
if(!splashes.length)fail('going into the water made no splash at all')
if(splashes.length>3)fail('the splash fired '+splashes.length+' times: it is meant to be the moment it goes in')

// --- a car that gets OUT in time comes back up ------------------------------------------------------
// Not the car above: once it has drowned the game takes it out of the world altogether, which is
// right - a drowned car is gone. This is the other case, a car that clips through water and makes it
// out, where `sunk` has to unwind or it drives around permanently buried to the windows.
let b=null
for(const c of g.cars)if(c.p.cls==='car'&&c!==a){b=c;break}
if(!b)fail('no second car to dunk')
b.x=wx[0];b.y=wx[1];b.vx=b.vy=0
for(let i=0;i<.45/H;i++)g.step([{turn:0,gas:0,brake:0}])
const dipped=b.sunk||0
if(!(dipped>.1))fail('half a second in the water sank the second car only '+dipped.toFixed(2)+' m')
let land=null
for(let r=6;r<260&&!land;r+=6)for(let t=0;t<24;t++){
 const x=b.x+Math.cos(t/24*6.283)*r,y=b.y+Math.sin(t/24*6.283)*r
 if(g.world.surface(x,y)==='road'){land=[x,y];break}
}
if(!land)fail('no road found to put the second car back on')
b.x=land[0];b.y=land[1]
for(let i=0;i<1.2/H;i++)g.step([{turn:0,gas:0,brake:0}])
if(!((b.sunk||0)<dipped*.3))fail('out of the water the car is still '+(b.sunk||0).toFixed(2)+' m under, from '+dipped.toFixed(2))

// --- the renderer has to actually read it -----------------------------------------------------------
const third=readFileSync('city/third.js','utf8')
if(!/m\.position\.set\(a\.x,this\.gnd\(a\.x,a\.y\)\+\(a\.z\|\|0\)-\(a\.sunk\|\|0\),-a\.y\)/.test(third))
 fail('the car mesh does not subtract `sunk`, so the car never visibly moves however far it has sunk')

// --- and the thing that cost a round: not a.z, not a.floor --------------------------------------------
const game=readFileSync('city/game.js','utf8')
const block=game.slice(game.indexOf('// DROWNING.'),game.indexOf('// lava (volcano land)'))
if(!block)fail('cannot find the drowning block')
if(/a\.floor=-/.test(block))fail('the sink is driven through a.floor again - the terrain follower clamps z at 0, so nothing moves')
if(/a\.z<=\.02&&a\.surface==='water'/.test(block)===false)
 fail("the water test is not `a.z<=.02` - with `!a.z` the sinking stops on its second frame once z goes negative")

console.log('drowning: '+trace.map(t=>t[0]+'s wet '+t[1]+' sunk '+t[2]).slice(0,5).join(' · ')
 +' · one splash · surfaces again on land · renderer reads it')
