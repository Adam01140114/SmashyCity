// THE SKY: the stars, the moon, the cloud decks and the three horizon rings.
//
// Why this file exists. The sky is the biggest thing on the screen and nothing was holding any of it
// to anything. Two of the faults this check now fails on had been in the game for months and neither
// showed up in a single existing check:
//
//   * horizon.js found the cloud ring with `this.sky.children.at(-1)` - which was the third FLOCK OF
//     BIRDS, not the clouds, because the birds were added after them. The cloud ring therefore never
//     turned and never changed colour: the same white slabs at midnight as at noon. A screenshot of
//     that looks merely "a bit flat", which is why it survived. Finding parts of a group by their
//     index is the fault; the check below is that every moving part of the sky is found BY NAME, in
//     `group.userData`, and that each one is actually in the group.
//   * the horizon ring was two layers of one grey, the same grey in the snow as in the desert.
//
// How it checks. horizon.js is a browser module - it reads `window.THREE` at import time - so nothing
// headless could ever import it and nothing ever did. It can, with a stub: the stub below records
// every box, every buffer and every material that skyline() builds, which is the "call the painter
// directly and count what comes out" instrument from AUDIT.md. A screenshot answers "does this look
// right"; this answers "does this happen at all".
import assert from 'node:assert/strict'
import {moonlight,moonPhase,atmosphere,skyState} from '../city/sky.js'
import {sunlight} from '../city/finish.js'
import {RIDGE_BASE} from '../city/distance.js'

// ---- a renderer that only remembers -------------------------------------------------------------
class Vector3{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
 fromArray(a){[this.x,this.y,this.z]=a;return this}
}
class Matrix4{
 constructor(){this.s=[1,1,1];this.p=[0,0,0]}
 makeScale(x,y,z){this.s=[x,y,z];this.p=[0,0,0];return this}
 setPosition(x,y,z){this.p=[x,y,z];return this}
}
class Color{
 constructor(c){this.set(c)}
 set(c){
  if(typeof c==='string')c=parseInt(c.replace('#',''),16)
  const n=c|0
  this.r=((n>>16)&255)/255;this.g=((n>>8)&255)/255;this.b=(n&255)/255
  return this
 }
 setRGB(r,g,b){this.r=r;this.g=g;this.b=b;return this}
 convertSRGBToLinear(){
  const f=v=>v<.04045?v*.0773993808:Math.pow(v*.9478672986+.0521327014,2.4)
  this.r=f(this.r);this.g=f(this.g);this.b=f(this.b);return this
 }
 multiplyScalar(k){this.r*=k;this.g*=k;this.b*=k;return this}
}
class Obj3{
 constructor(){this.children=[];this.userData={};this.position=new Vector3();this.rotation={x:0,y:0,z:0};this.visible=true}
 add(...k){this.children.push(...k);return this}
 traverse(f){f(this);for(const c of this.children)c.traverse?.(f)}
}
class Group extends Obj3{}
class Mesh extends Obj3{constructor(geo,mat){super();this.geometry=geo;this.material=mat}}
class InstancedMesh extends Mesh{
 constructor(geo,mat,count){super(geo,mat);this.count=count;this.boxes=[];this.colors=[]}
 setMatrixAt(i,m){this.boxes[i]={s:m.s.slice(),p:m.p.slice()}}
 setColorAt(i,c){this.colors[i]={r:c.r,g:c.g,b:c.b};this.instanceColor={needsUpdate:false}}
}
class Attr{
 constructor(array){this.array=array;this.needsUpdate=false}
 setUsage(){return this}
}
class Geo{constructor(){this.attributes={}}setAttribute(n,a){this.attributes[n]=a}setDrawRange(){}}
const shape=class{}
globalThis.window={THREE:{
 Group,Mesh,InstancedMesh,Color,Matrix4,Vector3,
 BufferGeometry:Geo,Float32BufferAttribute:Attr,DynamicDrawUsage:1,
 BoxGeometry:shape,SphereGeometry:shape,CylinderGeometry:shape,
 ShaderMaterial:class{constructor(o){Object.assign(this,o)}},
 MeshBasicMaterial:class{constructor(o={}){Object.assign(this,o);this.color=new Color(0xffffff)}},
 MeshStandardMaterial:class{},
 Fog:class{constructor(c,n,f){this.color=new Color(c);this.near=n;this.far=f}},
 BackSide:2,DoubleSide:2
}}
const {Horizon}=await import('../city/horizon.js')

// skyline() is module-private; a Horizon builds one in prepare(), which wants a camera. Reach it the
// way the game does instead of exporting a back door: build the object, then read the group it made.
const makeSky=seed=>{
 const probe=Object.create(Horizon.prototype)
 probe.scene={add(){},remove(){}}
 probe.seed=null
 probe.slots=new Map();probe.free=[];probe.used=0
 probe.land={geometry:{setDrawRange(){}},visible:false}
 probe.lots={visible:false}
 probe.cells=new Map();probe.bases=new WeakMap();probe.ridgeAt=null
 // prepare()'s first block is the only part that builds the sky, and it runs when the seed changes.
 const cam={position:{x:0,y:0,z:0},getWorldDirection:v=>v,isPerspectiveCamera:false}
 try{probe.prepare(seed,cam,new Map(),null)}catch(e){if(!probe.sky)throw e}
 assert(probe.sky,'prepare() built no sky at all')
 return probe.sky
}
const sky=makeSky(413)

// ---- the parts are found by NAME, not by where they happen to sit in the group -------------------
const {decks,bellies,rings,flocks}=sky.userData
for(const [name,list] of [['decks',decks],['bellies',bellies],['rings',rings],['flocks',flocks]]){
 assert(Array.isArray(list)&&list.length,'the sky has no '+name+' under userData - whatever draws '+
  name+' is being found by its index in the group again, which is how the cloud ring ended up being '+
  'the third flock of birds for months')
 for(const m of list)assert(sky.children.includes(m),'a '+name+' entry is not in the sky group')
}
assert.equal(decks.length,3,'the clouds are back on one deck')
assert.equal(rings.length,3,'the horizon is not three rings deep')

// ---- the clouds ---------------------------------------------------------------------------------
// Boxes, in clumps, at several heights, varying in size, moving at a speed that suits their height.
let boxes=0
const heights=[],spins=[],widths=[]
for(const deck of decks){
 assert(deck.boxes.length>=20,'a cloud deck with '+deck.boxes.length+' boxes in it is not a deck')
 boxes+=deck.boxes.length
 spins.push(deck.userData.spin)
 const ys=deck.boxes.map(b=>b.p[1])
 heights.push(ys.reduce((a,b)=>a+b,0)/ys.length)
 widths.push(deck.boxes.map(b=>b.s[0]))
 // A clump is a pile of parts, so the parts of one deck are not all the same size.
 const w=deck.boxes.map(b=>b.s[0])
 assert(Math.max(...w)/Math.min(...w)>2.4,'every box in a deck is much the same width: this is a row '+
  'of slabs, not clumps with a base, shoulders, a crown and a tail')
 // and they are not all at one height within the deck either
 const spread=Math.max(...ys)-Math.min(...ys)
 assert(spread>8,'a whole deck sits within '+spread.toFixed(1)+' m of one height')
}
assert(boxes>=150,'only '+boxes+' cloud boxes in the whole sky')
// three decks, three heights, three speeds - and the higher deck is the slower one, which is what
// makes the sky read as deep from a moving car rather than as one turning lid
for(let i=1;i<heights.length;i++){
 assert(heights[i]>heights[i-1]+25,'deck '+i+' is not meaningfully higher than deck '+(i-1))
 assert(spins[i]<spins[i-1]*.85,'deck '+i+' is higher than deck '+(i-1)+' but does not move slower')
}
// gaps: the clumps are not evenly spaced round the ring
for(let d=0;d<decks.length;d++){
 // the base slab of each clump - every fifth box - is where the clump IS; the other four are its parts
 const angles=decks[d].boxes.filter((_,i)=>i%5===0).map(b=>Math.atan2(b.p[0],b.p[2])).sort((a,b)=>a-b)
 const gaps=angles.slice(1).map((a,i)=>a-angles[i])
 assert(Math.max(...gaps)>Math.min(...gaps)*2.2,'deck '+d+' spreads its clumps evenly round the ring: '+
  'no gaps, no open sky, and you can count them going past')
}
// every clump carries one belly slab under it, and it is UNDER
for(let d=0;d<decks.length;d++){
 const b=bellies[d]
 assert(b.boxes.length>=6,'deck '+d+' has no undersides to catch the city light')
 assert.equal(b.boxes.length*5,decks[d].boxes.length,'deck '+d+' has an underside count that does not match its clumps')
 // the clumps are laid down five parts at a time, so clump i's base slab is box i*5
 b.boxes.forEach((slab,i)=>{
  const base=decks[d].boxes[i*5]
  assert(slab.p[1]<base.p[1],'an underside slab sits above the clump it belongs to')
  assert(Math.hypot(slab.p[0]-base.p[0],slab.p[2]-base.p[2])<4,'an underside slab is nowhere near its clump')
  // the same footprint as the base slab, never wider: a belly that oversails its cloud shows as a
  // rim round it, and a dark rim round a lit cloud at dawn reads as a shadow left in the sky
  assert(slab.s[0]===base.s[0]&&slab.s[2]===base.s[2],'an underside slab is not the footprint of the cloud over it')
  assert(slab.s[1]<base.s[1]*.5,'an underside slab is as thick as the cloud: that is a second cloud')
 })
}

// ---- the horizon rings --------------------------------------------------------------------------
// Three layers at three distances, each hazier than the one in front of it, and the colour is the
// country you are in rather than one grey.
const ringRadius=m=>{
 const p=m.geometry.attributes.position.array
 return Math.round(Math.hypot(p[0],p[2]))
}
const radii=rings.map(ringRadius)
for(let i=1;i<radii.length;i++)assert(radii[i]>radii[i-1]+80,'rings at '+radii+': that is not depth')
const paleness=m=>{
 const c=m.geometry.attributes.color.array
 let s=0,n=0
 // the top vertex of every segment, which is the one you see against the sky
 for(let i=0;i<c.length;i+=18){s+=(c[i]+c[i+1]+c[i+2])/3;n++}
 return s/n
}
// Mutation-tested two ways: flattening `fade` to one value fails the first of these, and dropping
// landTint for a constant fails the second.
const pale=rings.map(paleness)
for(let i=1;i<pale.length;i++)assert(pale[i]>pale[i-1]+.02,
 'ring '+i+' is no hazier than ring '+(i-1)+' ('+pale.map(v=>v.toFixed(3))+'): distance does nothing')

// The country the ring is standing in. Two places far enough apart to be different country must not
// give the same horizon.
const colourAt=(x,y)=>{
 sky.userData.ridge(x,y)
 return rings.map(m=>{
  const c=m.geometry.attributes.color.array
  let r=0,g=0,b=0,n=0
  for(let i=0;i<c.length;i+=18){r+=c[i];g+=c[i+1];b+=c[i+2];n++}
  return [r/n,g/n,b/n]
 })
}
{
 const seen=[],spots=[[0,0],[-700,2500],[400,7000],[0,12000],[-900,5200]]
 for(const [x,y] of spots)seen.push(colourAt(x,y))
 let worst=1
 for(let i=0;i<seen.length;i++)for(let j=i+1;j<seen.length;j++){
  let d=0
  for(let k=0;k<3;k++)for(let q=0;q<3;q++)d=Math.max(d,Math.abs(seen[i][k][q]-seen[j][k][q]))
  worst=Math.min(worst,d)
 }
 console.log('horizon colour, five places apart:',seen.map(s=>s[0].map(v=>+v.toFixed(3))))
 assert(worst>.004,'the horizon is the same colour in five different parts of the world ('+worst.toFixed(4)+
  '): it is wallpaper again')
}
// and it is not one flat tone within a ring either - the foot of a ridge hazes out more than its top
{
 sky.userData.ridge(0,0)
 const c=rings[0].geometry.attributes.color.array
 let top=0,foot=0,n=0
 for(let i=0;i<c.length;i+=18){top+=(c[i]+c[i+1]+c[i+2])/3;foot+=(c[i+6]+c[i+7]+c[i+8])/3;n++}
 assert(foot/n>top/n+.01,'the foot of the ridge is no hazier than its top')
}

// ---- the dome -----------------------------------------------------------------------------------
// The shader is a string; what can be held to it from here is that the night and the day are a
// BRANCH rather than one pass that pays for both, and that the pieces are wired to uniforms the
// render loop actually sets.
const dome=sky.children[0]
const src=dome.material.fragmentShader
for(const want of ['starLayer','moonDir','phase','dawn','glow'])
 assert(src.includes(want),'the sky shader has lost '+want)
assert(/if\(night<\.995\)/.test(src)&&/if\(night>\.005\)/.test(src),
 'the day sky and the night sky are no longer a branch: every pixel of every frame pays for both')
assert((src.match(/starLayer\(uv/g)||[]).length>=3,'fewer than three layers of stars: back to a scatter of identical dots')
for(const want of ['sunDir','moonDir','detail','night','cloud','flash','haze','gold','dawn','glow','phase','clock'])
 assert(want in dome.material.uniforms,'the dome has no '+want+' uniform')

// ---- the moon is somewhere, and it moves ---------------------------------------------------------
// It used to be a fixed direction in the shader: the same smudge in the same place every night.
{
 const up=hr=>moonlight(hr)[1]
 assert(up(23)>.8,'the moon is not up at midnight')
 assert(up(21)>.25&&up(21)<up(23),'the moon does not climb between nine and midnight')
 assert(up(3)>.4&&up(3)<up(23),'the moon does not come back down before dawn')
 assert(up(12)<.3,'the moon is overhead at lunchtime')
 const apart=hr=>{
  const s=sunlight(hr),m=moonlight(hr)
  const sl=Math.hypot(...s),ml=Math.hypot(...m)
  return (s[0]*m[0]+s[1]*m[1]+s[2]*m[2])/(sl*ml)
 }
 for(let hr=0;hr<24;hr+=.5)assert(apart(hr)<.985,'the moon sits on top of the sun at '+hr)
 // and it is not the same shape every night, nor the same in every world
 const shapes=[0,400,900,1500].map(t=>moonPhase(413,t))
 assert(Math.max(...shapes)-Math.min(...shapes)>.5,'the moon never changes phase')
 assert(Math.abs(moonPhase(413,0)-moonPhase(9001,0))>.05,'every world gets the same moon')
}

// ---- dawn is not dusk, and the city glows -------------------------------------------------------
{
 const at=(tod,weather='clear')=>atmosphere(skyState(413,0,{tod,weather}),'city')
 const morning=atmosphere({...skyState(413,0,{tod:'golden'}),hour:6},'city')
 const evening=at('golden')
 assert(morning.gold>.6&&evening.gold>.6,'one of the two golden hours is not golden')
 assert(morning.dawn>.8,'the morning is not being told apart from the evening')
 assert(evening.dawn<.2,'the evening is being painted as a dawn')
 assert(at('night').glow>.4,'no city glow after dark')
 assert(at('noon').glow<.02,'the city glows at noon')
 assert(atmosphere(skyState(413,0,{tod:'night',weather:'storm'}),'city').glow>at('night').glow,
  'cloud over a city does not make its glow worse, which is backwards')
}
console.log({cloudBoxes:boxes,deckHeights:heights.map(v=>Math.round(v)),spins,ringRadii:radii,
 ringPaleness:pale.map(v=>+v.toFixed(3)),ridgeBase:RIDGE_BASE})
