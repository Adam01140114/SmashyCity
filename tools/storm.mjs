// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const {ridgeI,creek}=await import('../city/outdoors.js')
const {runoff,contactWeather,rockWarning}=await import('../city/runoff.js')
const {car,move,resolve}=await import('../city/physics.js')
const {skyState,mountainMist}=await import('../city/sky.js')
const g=new Getaway(()=>{},{seed:413}),X=48*ridgeI(g.seed),x=X+78,y=192+creek(78)
const w=g.world
w.stream(x,y,4)
g.weather='changing'
function sample(t){
 g.t=t;runoff(g)
 const sky=skyState(g.seed,t,{weather:g.weather},false,{x,y})
 const a=car(77,'player','sport',X+65,261)
 contactWeather(g,a)
 // Hold the local sample constant for the acceleration comparison.
 for(let k=0;k<360;k++)move(a,{gas:1,brake:0,turn:0},'dirt')
 let width=0
 for(let j=-9;j<9;j+=.01)if(w.surface(x,y+j)==='ford')width+=.01
 return {t,rain:+sky.rain.toFixed(2),wet:+sky.wet.toFixed(2),width:+width.toFixed(2),surface:a.surface,mph:Math.round(a.v*2.237)}
}
const [dry,peak,after,clear]=[10,380,460,520].map(sample)
console.table([dry,peak,after,clear])
assert.equal(peak.surface,'mud')
assert(peak.width>13&&dry.width<7.1&&clear.width===dry.width)
assert(peak.mph<after.mph&&after.mph<dry.mph&&clear.mph===dry.mph)
assert(after.rain===0&&after.wet>0&&clear.wet===0)
assert.equal(w.rocks.length,0)
assert(mountainMist(413,20,x,360,0)!==mountainMist(413,45,x,360,0))
g.t=40
const local=car(1,'player','sport',x,y),remote=car(2,'player','sport',x+600,y)
contactWeather(g,local);contactWeather(g,remote)
assert(local.rainGrip>remote.rainGrip)
g.weather='storm';g.t=60;runoff(g)
const o=w.rocks.find(o=>o.block)
assert(o)
const a=car(99,'player','pickup',o.x,o.y-12,0,11)
assert.match(rockWarning(g,a),/Keep right/)
a.a=Math.PI;a.y=o.y+12
assert.match(rockWarning(g,a),/Keep left/)
a.a=0;a.y=o.y-2.5
const hit=resolve(a,o)
assert(hit&&hit.speed>10)
g.collide(a,o)
assert(a.vy<5)
for(let d=-5;d<5;d+=.1){
 a.x=o.x+2.6;a.y=o.y+d
 assert(!resolve(a,o))
}
g.t+=16;runoff(g)
assert(!w.rocks.some(r=>r.id===o.id))
g.weather='clear';runoff(g)
assert(!w.rocks.length&&!w.runoff)
// At road speed a pool costs braking grip even after rain has stopped.
function speedAfterBrake(x,y){
 const a=car(101,'player','sport',x,y,0,25)
 a.rainGrip=.84;a.soak=1
 move(a,{gas:0,turn:0,brake:1},'road')
 return a.v
}
assert(speedAfterBrake(.46,-1.45)>speedAfterBrake(0,0))
// The ford always stays shallow enough to cross.
for(const model of ['sport','pickup']){
 const a=car(88,'player',model,x,y)
 a.soak=1
 for(let k=0;k<1200&&a.y<y+13.4;k++)move(a,{gas:1,turn:0,brake:0},'ford')
 assert(a.y>=y+13.4)
}
