// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {ground,height} from '../city/terrain.js'
import {World,B} from '../city/world.js'
import {snowline,snowAt,timber,standing,alpineIn,rockAt,LINE,BAND,TIMBER,THIN,ROCK0,ROCK1,STRATA,BARE,SNOW_GLSL,ROCK_GLSL} from '../city/alpine.js'

// The line wanders. A snow line at one height draws a contour round a hill like a bathtub ring, and
// that is the one thing real snow never looks like.
{
 const seen=[]
 for(let x=-3000;x<=3000;x+=37)for(let y=-1500;y<=4500;y+=211)seen.push(snowline(x,y))
 const lo=Math.min(...seen),hi=Math.max(...seen)
 assert(hi-lo>24,'the snow line only moves '+(hi-lo).toFixed(1)+' m - that is a contour, not a snow line')
 assert(lo>LINE-24&&hi<LINE+24,'the line wanders out of range: '+lo.toFixed(0)+' to '+hi.toFixed(0))
 // and it moves on more than one scale, so it is not a single stripe across the map
 const alongX=new Set(),alongY=new Set()
 for(let x=-2000;x<=2000;x+=97)alongX.add(snowline(x,0).toFixed(1))
 for(let y=-2000;y<=2000;y+=97)alongY.add(snowline(0,y).toFixed(1))
 assert(alongX.size>30&&alongY.size>30,'the line is flat along one axis')
}
// Snow: none below, full above, and never backwards.
for(const [x,y] of [[0,0],[-1240,880],[612,3100],[2400,-700]]){
 const e=snowline(x,y)
 assert.equal(snowAt(e-1,x,y),0)
 assert.equal(snowAt(e+BAND+1,x,y),1)
 let last=-1
 for(let h=e-20;h<=e+30;h+=.5){const v=snowAt(h,x,y);assert(v>=last-1e-9,'snow went backwards with height');last=v}
 // the trees stop below the snow, never in it
 assert(timber(x,y)<e,'the treeline is at or above the snow line')
 assert.equal(standing(timber(x,y),x,y),0)
 assert.equal(standing(timber(x,y)-THIN-1,x,y),1)
}
// The world keeps its proportions: summits, not a white world, and most of the ground untouched.
{
 let snowy=0,bare=0,n=0
 for(const seed of [1,413,9001])for(let k=0;k<24000;k++){
  const x=(k*149)%6000-3000,y=(k*367)%7000-1500,h=height(seed,x,y);n++
  if(snowAt(h,x,y)>0)snowy++
  if(standing(h,x,y)<=0)bare++
 }
 const pc=snowy/n*100
 assert(pc>.3&&pc<6,'snow covers '+pc.toFixed(1)+'% of the world - it should be the summits')
 assert(bare/n*100<8,'the treeline strips '+(bare/n*100).toFixed(1)+'% of the world')
 assert(bare>snowy,'there should be more bare rock than snow: the trees stop first')
}
// The ground shader carries the same line. Two copies of three sine waves is exactly the sort of thing
// that drifts, so the string the shader is built from lives in alpine.js and this holds third.js to it.
{
 const third=await readFile(new URL('../city/third.js',import.meta.url),'utf8')
 assert(third.includes('SNOW_GLSL'),'third.js no longer uses the shared snow line')
 assert(/mix\(gl_FragColor\.rgb,vec3\([^)]*\)\*vColor,snow\)/.test(third),
  'the ground no longer mixes toward snow, or stopped using vColor to keep the slope shading')
 for(const n of ['9.*sin(vWorld.x*.013)','7.*sin(-vWorld.z*.017+1.7)','4.*sin((vWorld.x-vWorld.z)*.029)'])
  assert(SNOW_GLSL.includes(n),'the shared shader line lost the wave '+n)
 // the shader strings are built from the constants, so this is the pin that matters
 assert(SNOW_GLSL.includes('snowLine='+LINE+'.'),'the shader line is not at LINE='+LINE)
 assert(SNOW_GLSL.includes('/'+BAND+'.'),'the shader band is not BAND='+BAND)
 // the shader works in three.js coordinates, where the world y axis is -z
 assert(SNOW_GLSL.includes('-vWorld.z')&&SNOW_GLSL.includes('vWorld.x'),'the shader line is not in world coordinates')
}
// Rock on the steep faces: nothing on the flat, everything on a cliff, smooth in between, and only on
// the share of the world that is actually steep.
{
 assert.equal(rockAt(0),0);assert.equal(rockAt(ROCK0),0);assert.equal(rockAt(ROCK1),1);assert.equal(rockAt(9),1)
 let last=-1
 for(let g=0;g<=1.4;g+=.01){const v=rockAt(g);assert(v>=last-1e-9,'rock went backwards with steepness');last=v}
 assert(rockAt(ROCK0+.001)<.02&&rockAt(ROCK1-.001)>.98,'the rock edge is a step, not a blend')
 let full=0,part=0,n=0
 for(const seed of [1,413,9001])for(let k=0;k<9000;k++){
  const x=(k*149)%6000-3000,y=(k*367)%7000-1500,e=1.5
  const g=Math.hypot((ground(seed,x+e,y)-ground(seed,x-e,y))/(2*e),(ground(seed,x,y+e)-ground(seed,x,y-e))/(2*e))
  const r=rockAt(g);n++
  if(r>=.95)full++;else if(r>0)part++
 }
 const pc=full/n*100
 assert(pc>.8&&pc<9,'bare rock covers '+pc.toFixed(1)+'% of the world - it should be the cliffs and faces')
 assert(part>full*.5,'the rock comes on too suddenly: '+part+' part to '+full+' full')
}
// The rock in the shader is the rock in the JS, and it takes the ground's own colour rather than a grey
// from a palette - a red canyon has to stay red.
{
 const third=await readFile(new URL('../city/third.js',import.meta.url),'utf8')
 // Everything solid in the world is lit by one rule, defined once in finish.js as `sunDiffuse` and used
 // by the items (third.js), the painted cars (coat) and the plain-flat vehicles (sunlit). Spelling the
 // numbers out again in any of those is what lets them drift apart, so the check is that there is exactly
 // one definition and that every user takes it from there.
 const finish=await readFile(new URL('../city/finish.js',import.meta.url),'utf8')
 assert.equal((finish.match(/export const sunDiffuse=/g)||[]).length,1,'the sun rule is not defined exactly once')
 assert(/\.62\+\.3\*\(\.5\+\.5\*'\+n\+'\.y\)\+\.44\*/.test(finish),'the sun rule changed shape')
 for(const [file,src,users] of [['third.js',third,["sunDiffuse('gn')"]],['finish.js',finish,["sunDiffuse('ln')","sunDiffuse('sn')"]]])
  for(const u of users)assert(src.includes('${'+u+'}'),file+' no longer lights through '+u)
 assert(/import \{[^}]*sunDiffuse[^}]*\} from '\.\/finish\.js'/.test(third),'third.js no longer imports the shared sun rule')
 // Every vehicle is lit: the painted cars through coat, and the bikes, boats and helicopters - which had
 // no shader at all - through sunlit on their own material. Plain `flat` must not be what a vehicle gets.
 assert(!/cls==='car'\?this\.coated:this\.flat\b/.test(third),'the bikes, boats and helicopters went back to an unlit material')
 assert(/cls==='car'\?this\.coated:this\.litFlat/.test(third),'vehicles no longer pick the lit material')
 assert(/this\.heli=new T\.Mesh\(m\.geometry\(\),this\.litFlat\)/.test(third),'the police helicopter is unlit again')
 // The ground keeps its own variant, centred on the flat case so roads do not move with the time of day.
 assert(/vec3 tn=normalize\(cross\(dFdx\(vWorld\),dFdy\(vWorld\)\)\)/.test(third),'the ground is no longer lit by the sun')
 assert(/dot\(tn,sdir\)-sdir\.y/.test(third),'ground lighting is no longer centred on the flat case, so roads now shift with the sun')
  // The ground is darker where a thing actually meets it. Only the six types in `big` ever had a soft
 // patch under them; everything else - every tree, pole, sign and fence - had the stretched footprint and
 // nothing at its foot, which leaves a thing looking placed on the grass rather than standing in it. The
 // second quad goes in the same buffer as the footprint, so it adds no draw call, and the shade is
 // transparent and writes no depth, so the overlap simply reads darker. Measured in Old town: shadow
 // geometry went from 412 to 529 vertices a chunk (+28%), frame time 16.6 ms median, unchanged.
 assert(/const fw=o\.w\*\.58,fl=o\.l\*\.58/.test(third),'things no longer darken the ground at their feet')
 assert(/add\(\[foot\(/.test(third),'the foot quad is no longer added to the shadow buffer')
 assert(!/flatGlow\('black'[^)]*\)[^\n]*foot\(/.test(third),'the foot patch should be geometry in the shared buffer, not a mesh of its own')
 assert(third.includes('ROCK_GLSL'),'third.js no longer uses the shared rock rule')
 assert(/attribute float grade;varying float vGrade;/.test(third),'the ground no longer carries its steepness')
 assert(/gr\.push\(Math\.hypot\(sx,sy\)\)/.test(third),'the ground mesh stopped filling the steepness in')
 assert(/setAttribute\('grade'/.test(third),'the steepness never reaches the shader')
 assert(ROCK_GLSL.includes('smoothstep('+ROCK0+','+ROCK1+',vGrade)'),'the shader rock band is not ROCK0..ROCK1')
 assert(ROCK_GLSL.includes('sin(vWorld.y*'+(+(Math.PI*2/STRATA).toFixed(4))+')'),'the strata spacing is not STRATA metres')
 assert(ROCK_GLSL.includes('mix(gl_FragColor.rgb,vec3(lum),'+BARE+')'),'the shader stopped taking the ground\'s own colour')
 assert(BARE>.15&&BARE<.6,'rock gives up '+BARE+' of the ground colour - a red canyon would not stay red')
 assert(ROCK_GLSL.includes('sin(vWorld.y*'),'the strata are gone')
 // rock is laid before snow, or the cover would sit under the face instead of on it
 const body=third.slice(third.indexOf('${ROCK_GLSL}'),third.indexOf('${SNOW_GLSL}'))
 assert(body.length>0&&body.length<700,'rock is no longer applied just before snow')
}
// Trees: none above the line, stunted below it, and nothing else in the chunk touched.
{
 const TREES=['pine','snowpine','oak','palm','cypressHill','deadtree','cactus','alpine']
 let above=0,stunted=0,full=0,high=0
 for(const seed of [1,413]){
  const w=new World(seed)
  // STRIDE 1 ON BOTH AXES (was i+=2 from -26, j+=2 from -6). Every road row in this world sits at an
  // ODD j - a side street is mod(j,4)===1, an intersection mod(j,6)===3, a level crossing
  // mod(j,18)===13 (city/roads.js) - so a sweep stepping 2 from an even j had never once looked at a
  // chunk with a crossing in it, on any seed, since the day it was written. The i stride was not blind
  // but it met the river and expressway columns (0 and 4 mod 18) at a ninth of their true rate.
  // 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
  // blind nor biased to any of them. tools/alias.mjs is what checks that.
  for(let i=-26;i<=26;i+=1)for(let j=-6;j<=30;j+=1){
   w.stream(i*B,j*B,0)
   const b=w.at(i*B,j*B)
   if(!b)continue
   for(const o of b.items){
    if(!TREES.includes(o.type))continue
    const g=o.g??ground(seed,o.x,o.y)
    if(g>timber(o.x,o.y)){above++;continue}
    if(standing(g,o.x,o.y)<1)stunted++;else full++
   }
   for(const o of b.items)if((o.g??ground(seed,o.x,o.y))>timber(o.x,o.y))high++
  }
 }
 assert.equal(above,0,above+' trees are still standing above the treeline')
 assert(full>800,'only '+full+' full-grown trees left in the world')
 assert(stunted>20,'only '+stunted+' stunted trees - the band is not doing anything')
 assert(high>0,'nothing at all is above the treeline, so this proves nothing about what survives up there')
}
// alpineIn only ever takes trees, and only above the line.
{
 const flat=(t,x,y)=>({type:t,x,y,g:0,w:2,l:2,h:9})
 const low={items:[flat('pine',0,0),flat('house',0,0),flat('boulder',0,0)]}
 alpineIn(1,low,()=>0)
 assert.equal(low.items.length,3,'something at sea level was removed')
 assert.equal(low.items[0].h,9,'a tree at sea level was stunted')
 const top={items:[flat('pine',0,0),flat('house',0,0),flat('boulder',0,0),flat('oak',0,0)]}
 for(const o of top.items)o.g=snowline(0,0)
 alpineIn(1,top,()=>0)
 assert.deepEqual(top.items.map(o=>o.type),['house','boulder'],'alpineIn took the wrong things off the summit')
}
console.log('alpine: a wandering snow line, a treeline under it, rock on the faces, shaders in step - ok')
