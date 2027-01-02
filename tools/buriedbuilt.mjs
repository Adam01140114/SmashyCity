#!/usr/bin/env node
// TOOL, for the "buried boxes in the built world" task. tools/buried.mjs tells you a model draws a
// box nobody can see; it cannot tell you WHICH LINE drew it, and hunting a 272-box model for an
// x,y,z by hand is most of the work. This builds the same models the same way, but captures a stack
// for every box() call, so each buried box is reported as city/models-towers.js:412 along with the
// position it was built at. Same geometry test as buried.mjs (the five visible faces, 12x12 samples,
// 97% covered = never visible), deliberately, so the two always agree on the count.
//
//   node tools/buriedbuilt.mjs skyscraper tudor      models named
//   node tools/buriedbuilt.mjs --file models-homes.js every model that file owns
//   node tools/buriedbuilt.mjs --census              how many of each the world places, so a
//                                                    buried box can be weighted by how often it draws
//
// ---------------------------------------------------------------------------------------------
// WHAT 134 BURIED BOXES IN THE BUILT WORLD TURNED OUT TO BE. Thirty-four models across the eight
// built-world files (homes, towers, industrial, streetfurniture, venues, spans, cargo, barriers)
// were cleared with this. Almost none of them was "a box in the wrong place by 10 cm". They were
// SIX FAULTS, each of which happens again the moment somebody writes the same line, so they are
// written down here rather than in the commit:
//
// 1. A BAND UNDER AN OVERSAILING EAVES CANNOT BE SEEN. roof() oversails the wall by up to 0.42 m;
//    band() stands 0.07-0.12 m proud of it. Every eaves band, wall plate and gutter drawn at the
//    eaves was therefore inside the roof's bottom course - four boxes each on the house, the tudor
//    and the farmhouse. If you want a line at the eaves, the roof's own bottom course IS it.
//
// 2. A CHIMNEY'S FLASHING BELONGS WHERE THE STACK LEAVES THE ROOF, and the stack's base is inside
//    the roof by construction. Same for the stack itself, a stovepipe, a dormer: the courses shrink
//    across the slope, so something standing part way down it breaks through part way UP. Only the
//    caller that drew the roof knows that height, which is why models-homes.js now has roofTop()
//    and chimney() takes it. The symptom is always the same and always looks like a bug in the
//    renderer: a snow cap, a pipe cap or a dormer roof lying on the tiles with nothing under it.
//
// 3. CORNER BLOCKS AT THE SAME z AND HEIGHT AS THE COURSE THEY SIT ON CANNOT CHAMFER IT. Either
//    they are inside the course or the course is inside them. The fuel tank's four-per-course
//    "chamfers" reached 0.15*cw PROUD, so they swallowed all five courses, all sixteen hoops, the
//    valve and the contents board - 24 of 75 boxes - and drew the tank 30% wider than the w the
//    game collides it at. Taper the courses and let the hoops stand proud; that is the drum.
//
// 4. IF YOU RING A BOX, RING THE BOX. models-venues.js's ring() takes cx,cy for exactly this and
//    says so; models-towers.js's does not. The motel's neon sign edging and the skyscraper's
//    cooling-tower band were both drawn round the MODEL's centre line, metres from the part they
//    belonged to and inside whatever stands there.
//
// 5. AN ARGUMENT A HELPER DOES NOT TAKE IS DROPPED IN SILENCE. tudor passed `jut` as a seventh
//    argument to a six-argument sash(), so 225 jettied cottages had their whole first-floor window
//    - frame, glass, sill - drawn 0.3 m inside the plaster. Nothing but this detector saw it.
//
// 6. TWO PARTS LAID OUT INDEPENDENTLY ACROSS THE SAME FRONT WILL EVENTUALLY STAND IN EACH OTHER.
//    The motel's five room bays were spread across its whole front and the office bay was then
//    built on top of one end of them; which end is hashed, so half the motels in the world lost a
//    different room. Lay the second one out from the first, or guard it.
//
// AND THE RULE THAT DECIDED EACH ONE. Delete is the default: an invisible box is not delivering the
// detail it was written for. Move it only where the box is a whole FEATURE a player would notice
// missing - a chimney, a window, a dormer, a sign's neon - and the move buys something you can see
// in a photograph. A blemish (a dent, a chip, moss, a stencil) that is invisible is just cost.
import {readFileSync,readdirSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World,B}=await import('../city/world.js')
const args=process.argv.slice(2)
const fi=args.indexOf('--file')
const onlyFile=fi>=0?args[fi+1]:null
const want=args.filter((a,i)=>!a.startsWith('--')&&(fi<0||i!==fi+1))
const dir=new URL('../city/',import.meta.url)
const owner=new Map()
for(const f of readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f)&&!/^models-v-/.test(f)))
 for(const m of readFileSync(new URL(f,dir),'utf8')
  .replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
  .matchAll(/t===['"]([a-zA-Z]+)['"]/g))if(!owner.has(m[1]))owner.set(m[1],f)
const w=new World(413),eg=new Map(),census=new Map()
// STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -56 - the same mistake copied by hand into
// buried.mjs, buriedbuilt.mjs, buriedfarm.mjs and buriedrock.mjs, which share no helper). This sweep
// exists to hold ONE REAL PLACED EXAMPLE OF EVERY TYPE, and an even stride from an even start never
// visited a road row: a side street is mod(j,4)===1, an intersection mod(j,6)===3, a level crossing
// mod(j,18)===13 (city/roads.js), all odd. Anything placed only at a crossing was therefore missing
// from the list of types this file checks, and a model that is never built is never found broken.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let i=-56;i<=56;i+=1)for(let j=-56;j<=56;j+=1){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c)for(const o of c.items||[])if(o.type){
  if(!eg.has(o.type))eg.set(o.type,{...o})
  census.set(o.type,(census.get(o.type)||0)+1)
 }
}
const site=()=>{
 const s=(new Error().stack||'').split('\n')
 for(let i=2;i<s.length;i++){const m=s[i].match(/city\/([^/:]+\.js):(\d+):/);if(m)return m[1]+':'+m[2]}
 return '?'
}
const rec=()=>({ox:0,oy:0,oz:0,c:0,ax:0,ay:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh,String(col),site()])},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})
const inside=(q,x,y,z)=>{const e=1e-4
 return x>=q[0]-q[3]/2-e&&x<=q[0]+q[3]/2+e&&y>=q[1]-q[4]/2-e&&y<=q[1]+q[4]/2+e
  &&z>=q[2]-e&&z<=q[2]+Math.max(q[5],0)+e}
const N=+(process.env.BURIED_N||12)
function hidden(list){
 const out=[],E=.004
 list.forEach((q,i)=>{
  if(q[3]<=0||q[4]<=0||q[5]<=0)return
  const x0=q[0]-q[3]/2,y0=q[1]-q[4]/2,z0=q[2],hgt=Math.max(q[5],0)
  let n=0,cov=0,by=new Map()
  const at=(x,y,z)=>{n++;for(let j=0;j<list.length;j++)if(j!==i&&inside(list[j],x,y,z)){cov++;by.set(list[j][7]+' '+list[j][6],(by.get(list[j][7]+' '+list[j][6])||0)+1);return}}
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){
   const u=(a+.5)/N,v=(b+.5)/N
   at(x0-E,y0+q[4]*u,z0+hgt*v);at(x0+q[3]+E,y0+q[4]*u,z0+hgt*v)
   at(x0+q[3]*u,y0-E,z0+hgt*v);at(x0+q[3]*u,y0+q[4]+E,z0+hgt*v)
   at(x0+q[3]*u,y0+q[4]*v,z0+hgt+E)
  }
  if(cov/n>.97)out.push({i,col:q[6],at:q[7],box:q.slice(0,6).map(v=>+v.toFixed(2)),
   by:[...by].sort((a,b)=>b[1]-a[1]).slice(0,3)})
 })
 return out
}
for(const [type,o] of eg){
 if(want.length&&!want.includes(type))continue
 if(onlyFile&&owner.get(type)!==onlyFile)continue
 if(!want.length&&!onlyFile)continue
 for(let g=0;g<16;g++){
  const r=rec(),at={...o,x:g*3.25+.25,y:(g%4)*5.5+.5,z0:0,g:0,base:0}
  try{prop(r,at)}catch(e){continue}
  if(!r.out.length)continue
  const b=hidden(r.out)
  console.log('== '+type+'  pos '+at.x.toFixed(2)+','+at.y.toFixed(2)+'  '+r.out.length+' boxes · '+b.length+' buried')
  for(const h of b){
   console.log('   #'+h.i+'  '+h.at+'  '+h.col+'  x,y,z '+h.box.slice(0,3).join(' ')+'  w,l,h '+h.box.slice(3).join(' '))
   for(const [k,v] of h.by)console.log('        swallowed by '+k+' ('+v+' samples)')
  }
 }
}

// --census: how many of each type the world actually places over the swept area, so a buried box can
// be weighted by how often it is drawn (PERFORMANCE.md weights the waste this way).
if(args.includes('--census'))
 for(const [t,k] of [...census].sort((a,b)=>b[1]-a[1]))console.log(String(k).padStart(6)+'  '+t+'  '+(owner.get(t)||''))
