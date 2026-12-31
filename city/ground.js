import * as heights from './hills.js'
import * as northCoast from './scenic.js'
import {paintCourt} from './civic.js'
import {paintValley} from './earth.js'
import {paintPass} from './pass.js'
import {paintOver,laneMarks,junctionMarks,MEDIAN} from './roads.js'
import {paintGorge} from './canyon.js'
import {rng} from './physics.js'
import {plan,AREA} from './breakwater.js'
import {ground as groundH,TERRAIN} from './terrain.js'
// Whether this chunk's streets have a kerb and a footway. ONE answer to that question lives in
// city/curb.js and this asks it rather than keeping a second copy: the kerb is dropped at the
// junction mouth (curb.js:344) at exactly the 6.66-8.54 and 39.46-41.34 the crossing is painted
// across, so where this says yes the crossing has a dropped kerb at both ends by construction.
import {kerbed} from './curb.js'
// where the verge ends and the footway starts, and where the footway ends and the block begins
const FW=TERRAIN.kerb+TERRAIN.footway, GV=FW+TERRAIN.verge
// THE CARRIAGEWAY EDGE, AND THE BLOCK INSIDE IT. This file paints every biome's chunk, and the shape it
// paints most is "the square in the middle, inside the roads down all four edges" - which was written
// out as roundRect(6.6, 6.6, 34.8, 34.8) and rect(13, 6.6, 22, 34.8) and band(s, 6.6, ...) about forty
// times over. 34.8 is not a number in its own right: it is 48 - 2 x 6.6, the chunk less its two roads.
// Spelled out, every one of those was a separate promise to keep the paint in step with the width, and
// the paint is the half Robert said he liked ("i like the designs on the ground though thats cool"), so
// it is the half that must not come adrift. E and SPAN are read once here; nothing below says E again.
const E=TERRAIN.roadEdge, SPAN=48-2*E
// Whether the road along one edge of this chunk has a planted divider down it, and how wide it is. The
// bitmask is worked out once per chunk in city/curb.js, in the order the painting below walks the sides.
const med=(lot,s)=>((lot.median||0)>>'senw'.indexOf(s)&1)?MEDIAN:0
// a lake chunk: open water, and on the lake's outer sides the road round it, a curb, the beach, the shallows
function lakeGround(c,lot,detail,rect,r){
 const {ci,cj,island}=lot.lake
 rect(-.12,-.12,48.24,48.24,lot.lake.ocean?'#1384ad':'#1aaecb')
 // a little deeper toward the middle of the lake (the ocean: deep blue all over, lighter only in the shallows)
 if(lot.lake.ocean){
  for(const [on,x0,y0,x1,y1] of [[ci===0,0,0,30,0],[ci===2,48,0,18,0],[cj===0,0,0,0,30],[cj===2,0,48,0,18]])if(on){
   const g=c.createLinearGradient(x0,y0,x1||x0,y1||y0);g.addColorStop(.3,'#1aaecb');g.addColorStop(1,'#1aaecb00');c.fillStyle=g;c.fillRect(0,0,48,48)}
 }else{
  const g=c.createRadialGradient((1-ci)*48+24,(1-cj)*48+24,10,(1-ci)*48+24,(1-cj)*48+24,90);g.addColorStop(0,'#1592b8');g.addColorStop(1,'#1592b800')
  c.fillStyle=g;c.fillRect(0,0,48,48)
 }
 const sides=[[ci===0,'w'],[ci===2,'e'],[cj===0,'s'],[cj===2,'n']].filter(s=>s[0]).map(s=>s[1])
 // (along the side: -.12 to 48.12, over the overlap with the next tile, or the water shows through at the seam)
 //
 // THE SHORELINE IS NOT A STRAIGHT LINE - and it was. These bands used to be four rects running the
 // full length of a chunk edge, so the beach, the foam and the shallows met the land along a
 // dead-straight line parallel to a chunk boundary: every coast and every lake edge in this game was
 // rectilinear, which is the straight turquoise stripe in Robert's photograph of a lake. Water is in
 // draw reach of 78.6% of chunks (Hand Off/ALIVE.md 1.1), so that is one of the most looked-at
 // edges in the world, and it is painted once per zone key and cached for ever - so a wavy one
 // costs nothing per frame.
 //
 // The arithmetic is the whole of it, and all three parts are load-bearing:
 //
 //  * Every term is sin(k * 2*pi*t/48) with a WHOLE k and NO PHASE, and those are TWO separate
 //    requirements doing two separate jobs. The whole harmonic gives the offset the chunk's own
 //    48 m period, so a tile joins its own far end and the next chunk of the SAME key carries the
 //    coast on without a kink. The absent phase makes every set zero at t=0, which with the bias
 //    below puts every edge in the world at the SAME depth where chunks meet - so a chunk joins
 //    its neighbour cleanly even when the two have different wear and therefore different curves.
 //    Period alone is not enough for that, and it took writing a check that proved the first and
 //    claimed the second to see it.
 //  * The WHOLE STACK moves together on d(t). The beach, the foam and the shallows keep exactly the
 //    widths they had relative to each other, so no gap can open between two of them: the gap would
 //    be the difference of two offsets that are equal. A second, smaller e(t) goes on the outermost
 //    edge alone, so the shallows' WIDTH varies as well as their position.
 //  * The inner edge against the kerb does not move at all, and nothing may cross the kerb whatever
 //    the harmonics add up to (0.35 m past the carriageway edge, just clear of the kerb stone - it
 //    follows the carriageway, so a widening cannot push the water under the tarmac). A beach may
 //    wander; the road behind it may not.
 //  * d(t) IS NEVER POSITIVE. world.js lakeSurface() calls everything within 13 m of the block edge
 //    sand and everything past it water, and that is what the car drives on; it is not this file's
 //    to change. A shore painted OUTWARD of its old line would therefore be sand you sink in - the
 //    exact fault the bamboo note two hundred lines down was written to avoid ("what you see and
 //    what you drive into are one statement"). So each harmonic set is normalised to peak at
 //    exactly 1 and then has 1 taken off it: the shore only ever retreats INLAND, every painted
 //    grain of sand is sand you can drive on, and what is gained is a strip of painted shallows
 //    over hard bottom - which is what the edge of a beach looks like anyway. The bias has a second
 //    use: every set now ends at exactly -A, so two chunks with DIFFERENT wear still join without a
 //    step. Making the surface follow the paint instead would be a change in world.js.
 //
 // And it is drawn as a POLYGON, not as a run of narrow rects. A boundary stepped at the resolution
 // the classic view paints (20 px/m) would trade a straight edge for a visible staircase, and one
 // path fill of sixty points is cheaper than sixty fillRects besides.
 // a set per side, so the two arms of a corner chunk are not the same curve twice, and offset by the
 // chunk's own wear so two lakes in the world do not share one coastline
 const si=s=>('wesn'.indexOf(s)+(lot.wear||0))%SHORE.length
 const band=(s,a,b,col,oa=0,ob=0)=>{
  if(!oa&&!ob)return s==='w'?rect(a,-.12,b-a,48.24,col):s==='e'?rect(48-b,-.12,b-a,48.24,col):s==='s'?rect(-.12,a,48.24,b-a,col):rect(-.12,48-b,48.24,b-a,col)
  const i=si(s),iw=(i+2)%SHORE.length
  const dep=(d,t,o)=>Math.max(E+.35,d+(o?shoreIn(t,i,1.25)+(o===2?.8*wave(t,iw):0):0))
  const pt=(t,d)=>s==='w'?[d,t]:s==='e'?[48-d,t]:s==='s'?[t,d]:[t,48-d]
  const N=60, t0=-.12, t1=48.12
  c.fillStyle=col;c.beginPath()
  for(let n=0;n<=N;n++){const t=t0+(t1-t0)*n/N,[x,y]=pt(t,dep(a,t,oa));n?c.lineTo(x,y):c.moveTo(x,y)}
  for(let n=N;n>=0;n--){const t=t0+(t1-t0)*n/N,[x,y]=pt(t,dep(b,t,ob));c.lineTo(x,y)}
  c.closePath();c.fill()
 }
 // (a cliff coast - coast.js: rock face down to surf instead of a beach)
 if(lot.cliffs){for(const s of sides){band(s,11.8,15.6,'#cfeff5',1,2);band(s,E,12.6,'#8d8072',0,1);band(s,E,8.2,'#a89c8c');band(s,10.4,11,'#766b5f',1,1)}}
 else{for(const s of sides){band(s,12.6,15.4,'#52dacc',1,2);band(s,12.4,13.1,'#d3fff4',1,1)}
 for(const s of sides)band(s,E,12.6,'#ffdf9b',0,1)}
 for(const s of sides){band(s,-.12,E,'#66697a');band(s,(E-.13),TERRAIN.kerb,'#d5cbbc')}     // (from -.12 across too, for the same reason)
 // the road's yellow dashes along the lake's edge (the neighbouring chunk has the other half of the road)
 for(const s of sides)laneMarks(rect,s,'#ffd35c',med(lot,s))
 for(const s of sides)junctionMarks(rect,s,med(lot,s))
 if(island){c.fillStyle='#52dacc';c.beginPath();c.arc(24,24,17,0,Math.PI*2);c.fill();c.fillStyle='#ffdf9b';c.beginPath();c.arc(24,24,15,0,Math.PI*2);c.fill();c.fillStyle='#96d966';c.beginPath();c.arc(24,24,9,0,Math.PI*2);c.fill()}
 // ripples on the open water
 if(detail)for(let k=0;k<26;k++){const x=r()*48,y=r()*48;if(island&&Math.hypot(x-24,y-24)<18)continue;rect(x,y,.9+r()*1.4,.13,lot.lake.ocean?'#7fd3e6':'#8ce7db')}
}
// an airport (airport.js): mown grass in stripes, streets only round its edge, its runway and taxiways (paintOver)
function aptGround(c,lot,detail,rect,r){
 rect(-.12,-.12,48.24,48.24,'#8fc46a');for(let k=0;k<8;k++)rect(k*6,-.12,3,48.24,'#99cc72')
 landWash(rect,'#94c86e',6.9,{step:3.6})   // airfield grass: mown, so the patches are broad and the contrast low
 for(let k=0;k<4;k++){
  if(!lot.apt.edges.includes('senw'[k]))continue
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  rect(-.12,-.12,48.24,6.72,'#66697a');laneMarks(rect,'s');junctionMarks(rect,'s')
  rect(-.12,(E-.13),48.24,.4,'#d5cbbc')
  c.restore()
 }
 if(lot.over)paintOver(c,lot.over,detail)
}
// a desert chunk (world.js): asphalt roads round the edge with sand blown onto them, then sand in soft dune ridges and
// pebbles; a canyon's is redder; a dry wash's channel down the middle; the oasis pond with grass and shallows round it
function desertGround(c,lot,detail,rect,r){
 const z=lot.zone,canyon=z==='Canyon',sand=canyon?'#e9b07a':'#f1d18f'
 rect(-.12,-.12,48.24,48.24,'#6c6e7b')
 for(let k=0;k<4;k++){
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  laneMarks(rect,'s','#ffd35c',med(lot,'senw'[k]))
  junctionMarks(rect,'s',med(lot,'senw'[k]))
  if(detail)for(let i=0;i<6;i++){c.fillStyle=sand+'aa';c.beginPath();c.ellipse(9+i*6+r()*2,6.4,1.6+r()*1.8,.55+r()*.3,0,0,Math.PI*2);c.fill()}
  c.restore()
 }
 c.fillStyle=sand;c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.6);c.fill()
 // sand: damp sand is darker and greyer, dry sand is bleached, and what shows through is the
 // gravel pavement under it rather than soil
 landWash(rect,sand,7.1,{damp:canyon?'#b57a4e':'#c8a46a',pale:'#fdeec4',bare:'#b09468',step:3.5})
 for(let k=0;k<5;k++){
  const y=10.5+k*6.3+r()*2,a=r()*2.4
  c.strokeStyle=canyon?'#d7965f':'#e2bb74';c.lineWidth=.6;c.beginPath();c.moveTo(7.6,y);c.bezierCurveTo(18,y-3-a,28,y+3+a,40.4,y-1);c.stroke()
  c.strokeStyle=canyon?'#f6c592':'#fbe3a8';c.lineWidth=.32;c.beginPath();c.moveTo(7.6,y-.55);c.bezierCurveTo(18,y-3.55-a,28,y+2.45+a,40.4,y-1.55);c.stroke()
 }
 if(z==='Dry wash'){
  rect(14,E,20,SPAN,'#dcae6e');rect(14,E,.5,SPAN,'#c99a5c');rect(33.5,E,.5,SPAN,'#c99a5c')
  for(let k=0;k<14;k++){c.strokeStyle='#c4925a';c.lineWidth=.12;const x=15+r()*18,y=8+r()*32;c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*3-1.5,y+r()*2);c.lineTo(x+r()*3-1.5,y+r()*3);c.stroke()}
 }
 if(detail)for(let k=0;k<34;k++)rect(7+r()*34,7+r()*34,.22+r()*.2,.22,canyon?'#b8774a':'#d9b26c')
 if(lot.pond){
  for(const [rad,col] of [[14.2,'#a6cf63'],[12.3,'#e8d29a'],[11.6,'#7fd6c4'],[11,'#2bb0c8'],[7,'#2299b8']]){c.fillStyle=col;c.beginPath();c.arc(24,24,rad,0,Math.PI*2);c.fill()}
  if(detail)for(let k=0;k<10;k++){const a=r()*6.28,d=r()*8;rect(24+Math.cos(a)*d,24+Math.sin(a)*d,.9+r(),.12,'#8ce7db')}
 }
 // a canyon's gorge (canyon.js)
 if(lot.over)paintOver(c,lot.over,detail)
 if(lot.gorge)paintGorge(c,lot.gorge,lot.x,lot.y,detail)
}
// a snow chunk (world.js): ploughed asphalt with snowbanks along it, snow in soft blue-shadowed drifts; the frozen
// lake's ice (from 8.6 m in: all the way across, one sheet with the next chunk's) and the frozen river's
function snowGround(c,lot,detail,rect,r){
 const z=lot.zone,edges=lot.mtn?.edges
 // (a mountain - mountain.js: snow all over, streets only on the edges it keeps)
 rect(-.12,-.12,48.24,48.24,edges?'#f6f9fc':'#5f6371')
 for(let k=0;k<4;k++){
  if(edges&&!edges.includes('senw'[k]))continue
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  if(edges)rect(-.12,-.12,48.24,6.72,'#5f6371')
  // THE SNOW'S "WHITE" WAS A YELLOW, and only a photograph said so. #ffe08a was this biome's ONE
  // marking colour back when laneMarks took one, so handing it over as the white put a snow road's
  // zebra, lane dashes, edge line and arrows all in butter yellow with a gold centre line among
  // them - photographed at -456,-1200 on seed 413, and it reads as a road with no white paint on it
  // anywhere. The shared marking cream is the right white here on its own merits: the road under
  // the snow is dark ploughed asphalt, which a warm cream stands off, and it stands off the
  // BLUE-white of the snow lying on the carriageway (#e8eef5, drawn two lines down) in a way a cold
  // white does not. So snow takes the default, and its old colour becomes the centre line it is
  // nearly dark enough to be, deepened to #e6b22c so it carries against the glare.
  laneMarks(rect,'s','#e6b22c',med(lot,'senw'[k]))
  junctionMarks(rect,'s',med(lot,'senw'[k]))
  c.fillStyle='#e8eef5';for(let i=0;i<8;i++){c.beginPath();c.ellipse(8+i*4.6+r()*1.5,6.35,2.2+r()*.8,.75,0,0,Math.PI*2);c.fill()}
  if(detail)for(let i=0;i<10;i++)rect(r()*44+2,4.5+r()*1.5,.8+r(),.2,'#cfd8e3')
  c.restore()
 }
 if(!edges){c.fillStyle='#f6f9fc';c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.6);c.fill()}
 // snow takes its shading from the sky, not from soil: the hollows are blue, the wind-packed
 // crests are white, and what shows through where it is thin is the rock
 landWash(rect,edges?'#f6f9fc':'#f6f9fc',7.1,{damp:'#aec6da',pale:'#ffffff',bare:'#9aa0ac',step:3.4})
 for(let k=0;k<6;k++){c.fillStyle='#dfe8f2';c.beginPath();c.ellipse(10+r()*28,10+r()*28,3+r()*3,1.2+r(),r()*3,0,Math.PI*2);c.fill()}
 if(detail)for(let k=0;k<26;k++)rect(7+r()*34,7+r()*34,.2,.2,'#ffffff')
 const ice=(x,y,w,h,rad)=>{
  c.fillStyle='#bfe3f2';c.beginPath();c.roundRect(x,y,w,h,rad);c.fill()
  for(let k=0;k<6;k++)rect(x+r()*w*.8,y+r()*h*.85,3+r()*5,.25,'#e2f4fb')
  c.strokeStyle='#9fcbe0';c.lineWidth=.12;for(let k=0;k<9;k++){const a=x+r()*w,b=y+r()*h;c.beginPath();c.moveTo(a,b);c.lineTo(a+r()*4-2,b+r()*4-2);c.lineTo(a+r()*4-2,b+r()*4-2);c.stroke()}
 }
 if(z==='Frozen lake')ice(8.6,8.6,30.8,30.8,1)
 if(z==='Frozen river')ice(12,E,24,SPAN,.5)
 if(lot.over)paintOver(c,lot.over,detail)
}
// windmill country (world.js): roads, grass; tulip fields in colored stripes (rows one way or the other, chunk by
// chunk); canals with brick quays - a canal town's across the middle, the grand canal down it (the road bridges it)
function windGround(c,lot,detail,rect,r){
 const z=lot.zone
 rect(-.12,-.12,48.24,48.24,'#6a6e7c')
 for(let k=0;k<4;k++){c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24);laneMarks(rect,'s','#ffd35c',med(lot,'senw'[k]));junctionMarks(rect,'s',med(lot,'senw'[k]));c.restore()}
 c.fillStyle='#8fcf5e';c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.6);c.fill()
 landWash(rect,'#8fcf5e',7.1,{step:3.3})   // polder grass, drained in strips and never one green
 if(z==='Tulip fields'){
  const cols=['#e8434f','#ffd23f','#f78fb3','#8e5bd6','#ffffff','#ff8c42'],across=lot.key.endsWith('1')
  for(let k=0;k<12;k++){const a=8.2+k*2.7,col=cols[k%6]
   const box=across?[a,8.2,1.85,31.6]:[8.2,a,31.6,1.85]
   rect(...box,col)
   // a tulip bed comes up in blocks, not in one even ribbon
   landWash(rect,col,0,{box,step:1.9,phase:k*.9,damp:shade2(col),pale:'#fff6e0',bare:'#b8a070'})
   if(detail)for(let n=0;n<16;n++){const b=8.6+n*1.95;if(across)rect(a+.3,b,1.2,.5,shade2(col));else rect(b,a+.3,.5,1.2,shade2(col))}}
 }
 if(z==='Grand canal'){rect(13,E,22,SPAN,'#a0584a');rect(15,E,18,SPAN,'#3b8fb0');if(detail)for(let k=0;k<8;k++)rect(16+r()*15,8+r()*31,1.2+r(),.14,'#7cc4dc')}
 if(lot.canal){rect(E,19,SPAN,10,'#a0584a');rect(E,21,SPAN,6,'#3b8fb0');if(detail)for(let k=0;k<6;k++)rect(8+r()*31,21.6+r()*4.6,1.2+r(),.14,'#7cc4dc')}
 if(z==='Polder farm'||z==='Windmills')for(const a of [16,32])rect(E,a,SPAN,.5,'#5aa0b8')
}
const shade2=col=>col==='#ffffff'?'#f2e6ff':col+'cc'
// volcano land (world.js): roads, black basalt with glowing cracks, grey ash plains, the lava river (bridged by the
// road), a lava field's pool, an obsidian field's glassy patches
function volcGround(c,lot,detail,rect,r){
 const z=lot.zone,ash=z==='Ash plains'
 rect(-.12,-.12,48.24,48.24,'#4a4955')
 for(let k=0;k<4;k++){
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  rect(6,5.65,36,.18,'#efe3c5')
  rect(6,6.06,36,.53,'#6d605f')
  for(let n=0;n<7;n++)rect(8+n*5,5.2,1,.12,'#c49d75')
  c.restore()
 }
 for(let k=0;k<4;k++){c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24);laneMarks(rect,'s','#ffcf5c',med(lot,'senw'[k]));junctionMarks(rect,'s',med(lot,'senw'[k]));c.restore()}
 c.fillStyle=ash?'#9b9696':z==='Volcano'?'#352f31':'#3f3a3d';c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.6);c.fill()
 // basalt and ash: scorched where it has been hottest, dusted pale where the ash has settled
 landWash(rect,ash?'#9b9696':z==='Volcano'?'#352f31':'#3f3a3d',7.1,
  {damp:'#241c20',pale:ash?'#cfc9c6':'#6a5c58',bare:'#5a4a40',step:3.3})
 if(ash){for(let k=0;k<8;k++){c.fillStyle=k%2?'#b3aeae':'#7d7878';c.beginPath();c.ellipse(9+r()*30,9+r()*30,2+r()*3,1+r(),r()*3,0,Math.PI*2);c.fill()}}
 else{
  // glowing cracks: a wide orange line with a bright core
  for(let k=0;k<(z==='Lava fields'?11:6);k++){
   let x=8+r()*32,y=8+r()*32;const pts=[[x,y]];for(let n=0;n<4;n++){x+=r()*6-3;y+=r()*6-3;pts.push([Math.min(41,Math.max(7,x)),Math.min(41,Math.max(7,y))])}
   for(const [col,wd] of [['#ff5a1a',.34],['#ffc04a',.12]]){c.strokeStyle=col;c.lineWidth=wd;c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.stroke()}
  }
 }
 if(z==='Obsidian field')for(let k=0;k<7;k++){c.fillStyle='#1d1a22';c.beginPath();c.ellipse(9+r()*30,9+r()*30,1.5+r()*2,.8+r(),r()*3,0,Math.PI*2);c.fill()}
 if(z==='Lava river'){rect(13,E,22,SPAN,'#2e2a2c');rect(15,E,18,SPAN,'#ff6a1a');rect(19,E,10,SPAN,'#ffa53a');if(detail)for(let k=0;k<12;k++)rect(15.5+r()*16,8+r()*31,1+r()*1.5,.5+r()*.6,'#5a2a1a')}
 if(lot.pond){for(const [rad,col] of [[10.5,'#2e2a2c'],[9,'#ff6a1a'],[6,'#ffa53a'],[3,'#ffd36a']]){c.fillStyle=col;c.beginPath();c.arc(24,24,rad,0,Math.PI*2);c.fill()}
  if(detail)for(let k=0;k<6;k++){const a=r()*6.28,d=r()*7;rect(24+Math.cos(a)*d,24+Math.sin(a)*d,.9+r(),.5,'#5a2a1a')}}
 if(lot.over)paintOver(c,lot.over,detail)
}
// candy land (world.js): roads with candy-stripe kerbs, pastel ground (pink, mint or lilac) with sprinkles, the
// chocolate river (bridged by the road)
function candyGround(c,lot,detail,rect,r){
 const z=lot.zone,tint=['#ffc9de','#c4f5dd','#e2d2ff'][+lot.key.slice(-1)||0]
 rect(-.12,-.12,48.24,48.24,'#7d7290')
 for(let k=0;k<4;k++){c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24);laneMarks(rect,'s','#ffcb45',med(lot,'senw'[k]),'#fff7f0')
  junctionMarks(rect,'s',med(lot,'senw'[k]),'#fff7f0')
  // (the candy kerb stripe, laid along the carriageway edge: as many 2.05 m blocks as the run holds)
  for(let i=0,nb=Math.ceil(SPAN/2.05);i<nb;i++)rect(E+i*2.05,E-.65,2.05,.65,i%2?'#fff7f0':'#ff3b4e');c.restore()}
 c.fillStyle=tint;c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.6);c.fill()
 landWash(rect,tint,7.1,{damp:'#9a6fb0',pale:'#fffdf6',bare:'#e8a0c0',step:3.3})
 if(detail)for(let k=0;k<60;k++){c.save();c.translate(7.5+r()*33,7.5+r()*33);c.rotate(r()*3.14);rect(-.25,-.06,.5,.12,['#ff4d6d','#4dd9ff','#ffd23f','#7cff6b','#9b5de5','#ffffff'][k%6]);c.restore()}
 if(z==='Chocolate river'){rect(13,E,22,SPAN,'#fff0f6');rect(15,E,18,SPAN,'#6b3f24');rect(19,E,10,SPAN,'#7d4a2a');if(detail)for(let k=0;k<10;k++)rect(16+r()*15,8+r()*31,1.4+r(),.18,'#a0643a')}
}
// the military (world.js): concrete roads, dry dirt with tyre tracks, dry grass under the solar farm, the rail line's
// ballast, sleepers and rails
function milGround(c,lot,detail,rect,r){
 const z=lot.zone
 rect(-.12,-.12,48.24,48.24,'#80838a')
 for(let k=0;k<4;k++){c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24);laneMarks(rect,'s','#d9b54a',med(lot,'senw'[k]),'#f2f2ea');junctionMarks(rect,'s',med(lot,'senw'[k]),'#f2f2ea');for(let i=0;i<8;i++)rect(i*6,0,.08,E,'#6c6f76');c.restore()}
 c.fillStyle=z==='Solar farm'?'#a7ad6c':'#b5a77a';c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.2);c.fill()
 // a dry training ground: the hollows hold what little rain falls, the rest is scuffed to dust
 landWash(rect,z==='Solar farm'?'#a7ad6c':'#b5a77a',7.1,{damp:'#6b6a46',pale:'#d8cfa4',bare:'#9c8458',step:3.4})
 if(z!=='Solar farm')for(let k=0;k<4;k++){c.strokeStyle='#9c8f64';c.lineWidth=.35;const y=10+r()*28;c.beginPath();c.moveTo(7,y);c.bezierCurveTo(18,y+r()*8-4,30,y+r()*8-4,41,y+r()*6-3);c.stroke()}
 if(z==='Rail line'){rect(16,E,16,SPAN,'#8d8270');for(let k=0;k<24;k++)rect(19,7+k*1.45,10,.45,'#6b5236');for(const u of [22.4,25.6])rect(u,E,.25,SPAN,'#c9ccd2')}
}
// medieval (world.js): roads, meadow grass; farm fields in strips of wheat and green; the castle's paved courtyard;
// the river with grassy banks (the road bridges it)
function medGround(c,lot,detail,rect,r){
 const z=lot.zone
 rect(-.12,-.12,48.24,48.24,'#7e7a72')
 for(let k=0;k<4;k++){c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24);laneMarks(rect,'s','#d8b254',med(lot,'senw'[k]),'#e8dcc0');junctionMarks(rect,'s',med(lot,'senw'[k]),'#e8dcc0');c.restore()}
 c.fillStyle='#8bc45a';c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.4);c.fill()
 landWash(rect,'#8bc45a',7.1,{step:3.3})   // meadow, grazed unevenly for a few hundred years
 if(detail)for(let k=0;k<30;k++)rect(7+r()*34,7+r()*34,.5,.18,'#6fa846')
 if(z==='Fields'){
  const across=lot.key.endsWith('1')
  for(let k=0;k<8;k++){
   const a=7.4+k*4.2,col=k%2?'#c9a94a':'#7a9a3a'
   const box=across?[a,7.4,3.9,33.2]:[7.4,a,33.2,3.9]
   rect(...box,col)
   // the crop in each strip, patchy the way a crop is: thin where the ground dries, rank where it
   // holds. A strip of wheat that is one flat yellow is a painted stripe, not a field.
   landWash(rect,col,0,{box,step:2.3,phase:k*.7,damp:k%2?'#8a7a34':'#4e6e2a',pale:k%2?'#eadca0':'#b6c874',bare:'#a68a52'})
  }
 }
 if(lot.key.endsWith('m')){rect(9,9,30,30,'#b8b0a0');for(let k=0;k<10;k++)rect(9,9+k*3,30,.1,'#a39b8c')}
 if(z==='River'){rect(13,E,22,SPAN,'#7fb85a');rect(15,E,18,SPAN,'#3b8fb0');if(detail)for(let k=0;k<8;k++)rect(16+r()*15,8+r()*31,1.2+r(),.14,'#7cc4dc')}
}
// THE BAMBOO FOREST (world.js): roads, and then four kinds of ground that are four different places.
//
// A FAMILY OF GROUNDS, NOT ONE GROUND WITH FOUR TINTS. The one thing a biome's ground has to do is
// tell you which of its zones you are in before you read the HUD, and the way this file's other
// families do that is by changing WHAT IS DRAWN and not only what colour it is - the tulip stripes,
// the wheat strips, the ash ellipses, the glowing cracks. So:
//
//   Bamboo grove     the darkest soft ground in the game outside the volcano, because a closed cane
//                    canopy is what makes a grove - plus the fallen leaf litter that collects under
//                    one, in long thin flecks the way cane leaves lie.
//   Misty terraces   flooded treads and the risers between them: two bands of standing water with
//                    sky in them and a packed-earth lip on each. These are the same two bands
//                    world.js groundSurface() calls water, so what you see is what you drive into.
//   Tea village      a rammed-earth yard between the houses and clipped rows behind them - worn
//                    ground, which is what a lived-in place looks like from above.
//   Karst pillars    pale limestone: scree fans at the foot of the towers and the grass thinning out
//                    between them, because what grows on bare carbonate rock is not much.
//   Stone bridge     the channel, with a dressed stone quay either side of the water - the only
//     river         watercourse in this biome, and the quay is what makes it built rather than wild.
//
// Everything scattered here comes out of the shared rng(527) and is PERIODIC or inset, for the reason
// the long note below landWash gives: one painted tile is shared by every chunk of the same key in
// the world, so nothing here can know where it is.
function bambooGround(c,lot,detail,rect,r){
 const z=lot.zone,grove=z==='Bamboo grove',karst=z==='Karst pillars'
 // the soil, before anything is drawn on it: deep under the canopy, pale on the limestone, worn in
 // the village, fresh green on the terraces and the riverbank
 const soil=grove?'#3f7a44':karst?'#8fa272':z==='Tea village'?'#7aa652':'#6fa85a'
 rect(-.12,-.12,48.24,48.24,'#6a6e7c')
 for(let k=0;k<4;k++){c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24);laneMarks(rect,'s','#f5d670',med(lot,'senw'[k]));junctionMarks(rect,'s',med(lot,'senw'[k]));c.restore()}
 c.fillStyle=soil;c.beginPath();c.roundRect(E,E,SPAN,SPAN,1.6);c.fill()
 // The wash's own family per zone: a grove is damp and dark and shows black leaf mould where the turf
 // is thin, limestone shows WHITE rock rather than brown earth, and the worked ground shows mud.
 landWash(rect,soil,7.1,karst?{damp:'#5e6b4a',pale:'#dfe4cf',bare:'#cfd2c0',step:3.2}
  :grove?{damp:'#1f3a26',pale:'#86b25c',bare:'#4a3a28',step:3.0}
  :{damp:'#2f4a2c',pale:'#cfe0a0',bare:'#8a6f46',step:3.3})
 if(grove){
  // the leaf litter under a stand: cane leaves are long and narrow, so the flecks are too, and they
  // lie both ways because two stands do not shed in one direction
  if(detail)for(let k=0;k<54;k++){const a=7.4+r()*33,b=7.4+r()*33
   if(k%2)rect(a,b,1.3+r()*1.5,.17,r()<.5?'#8a9a4e':'#6e7f3e')
   else rect(a,b,.17,1.3+r()*1.5,r()<.5?'#7f9048':'#5e7036')}
  // and the shade of the stands themselves. Smaller and much lighter than the first version, which
  // was seven big ellipses of '#2e5c35' and read on screen as dark blobs painted on the floor rather
  // than as dapple under a canopy - fourteen half the size at a third of the contrast reads as light
  // coming through cane, which is what it is meant to be.
  for(let k=0;k<14;k++){c.fillStyle='#3a6f3f';c.beginPath();c.ellipse(9+r()*30,9+r()*30,1.2+r()*1.7,.7+r()*.9,r()*3,0,Math.PI*2);c.fill()}
 }
 if(z==='Misty terraces'){
  // TWO FLOODED TREADS, at exactly the bands world.js groundSurface() calls water: 15-21 and 27-33.
  // Each is an earth lip, then the water, then a pale sheen where the sky is in it. The lip is drawn
  // 0.4 m wide on BOTH sides so the step reads as a step rather than as a stripe of paint.
  const deep=lot.key.endsWith('1')
  for(const [u0,u1,wet] of [[15,21,deep?'#4e8fa8':'#5c9cb2'],[27,33,deep?'#5c9cb2':'#4e8fa8']]){
   rect(u0-.5,E,.9,SPAN,'#7f6a44');rect(u1-.4,E,.9,SPAN,'#7f6a44')   // the earth lips, up- and downhill
   rect(u0,E,u1-u0,SPAN,wet)                                           // the flooded tread
   rect(u0+.6,E,(u1-u0)*.42,SPAN,'#79b7c6')                            // the sky in the water
   if(detail)for(let k=0;k<9;k++)rect(u0+.4+r()*(u1-u0-1.4),8+r()*31,.9+r()*1.3,.13,'#bfe2e8')
   // the young crop standing in it, in short rows across the tread
   if(detail)for(let k=0;k<13;k++)rect(u0+.9+((k*7)%5)*(u1-u0-2)/5,8.4+k*2.5,.4,.75,'#8fcf5e')
  }
  // and the dry ground between and outside them, grazed down the way a terrace bank is
  if(detail)for(let k=0;k<22;k++){const a=7+r()*34;if(a>14.4&&a<33.6)continue;rect(a,7+r()*34,.6,.2,'#5f9148')}
 }
 if(z==='Tea village'){
  // the rammed-earth yard the houses stand round, and the swept tracks across it
  c.fillStyle='#a08a62';c.beginPath();c.roundRect(11,11,26,26,2.2);c.fill()
  landWash(rect,'#a08a62',0,{box:[11,11,26,26],step:2.6,damp:'#6b5838',pale:'#cdb98c',bare:'#8a7348'})
  for(let k=0;k<5;k++){c.strokeStyle='#8c7752';c.lineWidth=.3;const y=13+k*5.4;c.beginPath();c.moveTo(11.4,y);c.bezierCurveTo(20,y+r()*4-2,29,y+r()*4-2,36.6,y+r()*3-1.5);c.stroke()}
  // the clipped tea rows behind the houses: short dark hedges in even lines, which is what a tea
  // garden is and the one thing that says this village grows something
  for(let k=0;k<4;k++)for(let n=0;n<7;n++)rect(9.4+n*4.6,38.4+k*.9,3.4,.52,k%2?'#2f5c34':'#3a6b3c')
 }
 if(karst){
  // SCREE FANS at the foot of the towers - pale, angular, and spreading downhill rather than round,
  // which is what tells a rock fall from a puddle. Four of them, each a wedge of chips.
  for(let k=0;k<4;k++){
   const a=10+r()*28,b=10+r()*28
   c.fillStyle='#d2d6c4';c.beginPath();c.moveTo(a,b);c.lineTo(a-2.4-r()*2,b+4.6+r()*3);c.lineTo(a+2.4+r()*2,b+4.6+r()*3);c.closePath();c.fill()
   if(detail)for(let n=0;n<7;n++)rect(a-2+r()*4,b+1+r()*3.4,.3+r()*.4,.28,'#b6bba6')
  }
  // and the bedding planes showing through where the turf has gone altogether
  for(let k=0;k<6;k++){c.fillStyle='#c4c9b6';c.beginPath();c.ellipse(9+r()*30,9+r()*30,2+r()*2.6,.9+r(),r()*3,0,Math.PI*2);c.fill()}
  if(detail)for(let k=0;k<20;k++)rect(7+r()*34,7+r()*34,.26,.26,'#e2e6d6')
 }
 if(z==='Stone bridge river'){
  // the dressed quay either side, then the water. The quay is two courses - a kerb course at the
  // water's edge and the paving behind it - so the bank reads as built and not as a painted margin.
  rect(13,E,22,SPAN,'#9a9382');rect(14.2,E,19.6,SPAN,'#857f70')
  rect(15,E,18,SPAN,'#3b8fb0');rect(19,E,10,SPAN,'#4ba0bf')
  for(const u of [13.4,34.2])for(let k=0;k<11;k++)rect(u,7+k*3.2,1.2,2.6,k%2?'#a8a190':'#908a7c')  // the coping stones
  if(detail)for(let k=0;k<9;k++)rect(16+r()*15,8+r()*31,1.2+r(),.14,'#7cc4dc')
 }
 if(lot.over)paintOver(c,lot.over,detail)
}
// the coast south of the start (breakwater.js): its land worked out cell by cell (0.67 m) from the same shores and
// heights it's built from - the harbour's water, the foam at its edge, the beach, the quay and the promenade, the
// breakwater's stones, the cliffs' rock, grass - then its roads drawn over that, and the edge streets round it
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]
// A FIELD IS NOT A FLAT GREEN RECTANGLE.
//
// Section 16 of the brief: "even a relatively empty field should feel like a natural piece of land
// rather than a flat green rectangle." Measured on seed 413 by rasterising this painter's own
// output over 358 chunks that are mostly undeveloped ground: ONE colour covered 72% of the soft
// ground of a chunk, and in Oak wood, Lollipop forest and Gingerbread town it covered 100% of it -
// a single fill, kerb to kerb, horizon to horizon.
//
// THE TRAP THAT SHAPES THIS WHOLE FUNCTION, and it is worth the paragraph because it is invisible
// and believing otherwise would have wasted the work. **A chunk's ground texture is not a chunk's.**
// third.js groundOf() caches it under (b.key||b.zone)+coast+rural, so every Pine forest chunk of
// the same wear number shares ONE painted canvas - which is also why every scattered detail in this
// file comes out of rng(527), a fixed seed with no chunk in it. Nothing painted here can know where
// it is: a hollow darkened at this spot in the tile would be darkened at the same spot in every
// Pine forest chunk in the world. Ground that answers the ACTUAL terrain belongs in groundcover.js,
// which is built per chunk and per position and reads the height field directly. What belongs here
// is the soil itself - a field with grass of two ages on it, a damp streak, a sun-dried patch, the
// bare ground that shows where the turf is thin.
//
// Two consequences, and both are in the code below rather than in anybody's memory:
//
// Every term is PERIODIC over the 48 m chunk - harmonics of 2*pi/48 and whole-number multiples of
// them, nothing else - so the pattern joins itself exactly along all four edges of the tile and no
// chunk boundary can ever show a mismatch. The washes here are all inset well inside the kerb, so
// none of them actually reaches an edge today; the discipline is what makes it safe to move one
// outwards later, which a scatter of random blobs would not be.
//
// And the tile is varied by `lot.wear` - the only thing in a chunk's cache key that differs between
// two neighbours of the same zone (alignment.js: mix() of the chunk indices, 0 to 4). Without it
// every Pine forest chunk in the world carries the identical patchwork in the identical place,
// which is Robert's "nothing perfectly uniform" broken at a 48 m pitch.
const TAU48=Math.PI*2/48
// The shoreline's harmonics - see band() in lakeGround above. Four sets, so the two arms of a corner
// chunk and two different lakes do not share one curve; sin-only and whole-numbered, so every one of
// them is zero at the chunk's corners and has the chunk's period.
const SHORE=[[.56,-.34,.21,-.13],[.47,.31,-.24,.15],[-.52,.29,.18,-.11],[.44,-.37,-.19,.12]]
const wvRaw=(t,k)=>k[0]*Math.sin(t*TAU48)+k[1]*Math.sin(2*t*TAU48)+k[2]*Math.sin(3*t*TAU48)+k[3]*Math.sin(5*t*TAU48)
// Each set's own peak, MEASURED rather than guessed. The bias below subtracts the peak, so a set
// whose real peak were 0.9 would hold its shore a tenth of the amplitude out past the line the
// physics uses - which is the whole thing the bias exists to prevent. 480 samples of a curve whose
// shortest term is 9.6 m is a sample every tenth of a metre.
const SPK=SHORE.map(k=>{let m=0;for(let n=0;n<480;n++)m=Math.max(m,wvRaw(n*48/480,k));return m})
// -2A..0, zero only at the peaks: the shore retreats inland and never advances past where it was.
const shoreIn=(t,i,A)=>A*(wvRaw(t,SHORE[i])/SPK[i]-1)
// -1..1, for a width that varies on both sides - only ever used on an edge already out in the water
const wave=(t,i)=>wvRaw(t,SHORE[i])/SPK[i]
// THE BAY'S CHANNEL (the coast branch of ground() below) runs the other way about. It is bounded
// not by the chunk's edges but by the ROAD that crosses it at either end of the chunk, with the bridge over
// it, so what it has to come back to at both ends is the width the bridge was built for, not the
// next tile. Both forms below are sin(pi*u) times a shaping term, and that sine is what carries the
// zeros at both ends of the run; because it vanishes there, the shaping term inside MAY carry a
// phase - which the shore's harmonics above may not. bayOut never goes negative, so the channel it
// drives only ever opens OUT and can never be painted narrower than the water world.js put there;
// bayAny is signed, for the beach's own outer edge, which has no physics on either side of it.
const BAYP=[0,1.7,3.3,4.9]
const bayOutR=(u,i)=>Math.sin(u*Math.PI)*(1+.45*Math.cos(3*u*Math.PI+BAYP[i]))
const bayAnyR=(u,i)=>Math.sin(u*Math.PI)*Math.cos(2*u*Math.PI+BAYP[i])
const peakOf=f=>BAYP.map((_,i)=>{let m=0;for(let n=0;n<=360;n++)m=Math.max(m,Math.abs(f(n/360,i)));return m})
const BPO=peakOf(bayOutR), BPA=peakOf(bayAnyR)
const bayOut=(u,i)=>bayOutR(u,i)/BPO[i]     // 0..1, zero at both ends
const bayAny=(u,i)=>bayAnyR(u,i)/BPA[i]     // -1..1, zero at both ends
const soilField=(u,v,p)=>(
  Math.sin(u*TAU48+1.1+p)*Math.cos(v*TAU48-.4)
 +.64*Math.sin(u*2*TAU48-2.3)*Math.cos(v*3*TAU48+1.7+p)
 +.47*Math.cos(u*3*TAU48+.6+p)*Math.sin(v*2*TAU48-1.2)
 +.36*Math.sin((u+v)*2*TAU48+2.8+p)
)/2.47
// PATCHES OF GROUND ARE NOT RECTANGLES - Step 7 of Hand Off/ALIVE.md, and the biggest flat thing
// in the game. landWash is 49.8% of all non-road ground, it is in 72% of chunks and in draw reach
// of 93.4% of them, and until now its ONLY primitive was rect(): axis-aligned rectangles on a
// 1.5-3.6 m lattice. Measured, the colour variation was real - 300 to 1,100 distinct colours in a
// block - and it still read at the chase camera as rectangular colour blocks, because every edge in
// it was parallel to one of two axes. That is Robert's "flat colour blocks", and it is what his
// Lollipop forest screenshot shows underneath the ground-cover bug.
//
// So the lattice keeps its positions, its tones and its field - all of that was tuned and measured
// and none of it was the fault - and only the SHAPE changes. Twenty-four irregular seven-sided
// patches are worked out once at load, by formula:
//
//   * BY FORMULA, not by Math.random() and not typed in. The 2D classic view and the 3D view paint
//     the same chunk through the same painter, and a shape drawn from a random stream would differ
//     between them and shimmer on every repaint. Everything in this file is a function of position;
//     so is this.
//   * The one chosen for a patch comes off the JITTER the loop has ALREADY computed, which is built
//     from harmonics of 2*pi/48 - so the choice inherits the tile's period for free, with no new
//     term and no new trig call, and the discipline the note below keeps is intact. Off the jitter
//     rather than off `n`, because `n` is what picks the TONE: index the shapes with it and every
//     dark patch in the world would be the same handful of silhouettes.
//   * They are scaled by BLOB so a patch covers about the area the rectangle it replaces covered. A
//     heptagon inside the same box is barely half its area, and leaving it at that would have let
//     the base colour take back a sixth of the ground - which is the flatness coming in by the
//     back door while every shape got better.
const BLOBS=[]
for(let s=0;s<24;s++){
 const p=[]
 for(let k=0;k<7;k++){
  const a=k*Math.PI*2/7+.34*Math.sin(s*2.3+k*1.7)+s*.41
  const r=.86+.22*Math.sin(s*1.9+k*2.6)+.10*Math.cos(s*3.1-k*1.1)
  p.push(Math.cos(a)*r,Math.sin(a)*r)
 }
 BLOBS.push(p)
}
const BLOB=1.42
const lift=v=>Math.max(0,Math.min(255,Math.round(v)))
// Mix a colour part of the way towards another. ONE operation for every tone, so a meadow, a desert
// and a snowfield each get a family of their own without this file holding a table of biome names.
// Both ends clamped - models.js shade() is not, and a near-white put through it comes back as a
// nine-character string that is not a colour (AUDIT.md, "shade() has no ceiling").
const toward=(col,to,k)=>{const a=hex(col),b=hex(to)
 return '#'+a.map((v,i)=>lift(v+(b[i]-v)*k)).map(v=>v.toString(16).padStart(2,'0')).join('')}
// damp, shaded, the ground itself, sun-dried, and the bare earth under thin turf. Five, as
// RENOVATION.md asks, and near enough each other that a field still reads as one field.
const LAND={damp:'#2d3a26',pale:'#e6dca4',bare:'#9c7b4a'}
const soils=(col,o={})=>{const {damp,pale,bare}={...LAND,...o}
 return [toward(col,damp,.30),toward(col,damp,.14),col,toward(col,pale,.22),toward(col,bare,.30)]}
// Lay the soil over the undeveloped part of a tile: inset..48-inset, in patches of three or four
// metres on a lattice that is itself displaced by the field, so no two rows line up and the result
// reads as ground rather than as tiling. Everything is clipped to the region, so a wash can never
// spill onto the carriageway outside it - a field may be rough; the road beside it may not.
// `o.box` is [x, y, w, l]: a wash of a strip rather than of the square middle of the tile. A field
// of crops is still a piece of ground - a strip of wheat does not come up evenly over thirty metres
// - and the strips are painted AFTER the ground, so without this they simply covered the wash.
function landWash(rect,base,inset,o={}){
 // The irregular patch is hung ON rect rather than passed beside it, and that is deliberate: this
 // function is also called from city/outdoors.js wildGround(), which is handed `rect` and knows
 // nothing else about the painter. Adding a parameter would have meant editing that file to keep
 // the vineyard floor from going back to rectangles. A painter that supplies no rect.patch still
 // works - it gets the lattice, which is what every caller got before.
 const patch=rect.patch
 const tone=soils(base,o), step=o.step||3.1, p=o.phase||0
 const [bx,by,bw,bl]=o.box||[inset,inset,48-2*inset,48-2*inset]
 const x9=bx+bw, y9=by+bl
 if(bw<=0||bl<=0)return
 // `o.ring`: wash only the frame outside this inset, not the whole square. The verge is a 2.6 m
 // strip and washing the 25.7 m square it bounds meant thirteen hundred cells for a ring worth two
 // hundred, every one of them painted over a moment later by the block. Whatever spills inward is
 // covered by the block's own fill, which goes on after this, so only the centres need excluding.
 const inner=o.ring||0
 const skip=inner?(u,v)=>u>inner&&u<48-inner&&v>inner&&v<48-inner:()=>false
 for(let v=by;v<y9;v+=step)for(let u=bx;u<x9;u+=step){
  if(skip(u,v))continue
  const n=soilField(u,v,p)
  // The bands are set so the ground's own colour keeps about two fifths of the area and the four
  // others share the rest: measured by rasterising the tile, one colour covered 72% of the soft
  // ground before this and covers 41% after. Wider bands and the field goes back to being one
  // colour with flecks on it; narrower and it reads as camouflage rather than as grass.
  const k=n<-.46?0:n<-.13?1:n<.19?2:n<.52?3:4
  if(k===2)continue                                     // the ground's own colour: already there
  const jx=1.35*Math.sin((u*3+v*2)*TAU48+p),jy=1.35*Math.cos((u*2-v*3)*TAU48-p)
  // the patch's proportions off a cheap second term rather than a second field: this loop runs
  // a few hundred times a tile and soilField is fourteen trig calls
  const q=Math.sin((u-v*2)*TAU48+p)
  const w=step*(1.02+.46*Math.abs(n)),l=step*(.96+.5*Math.abs(q))
  if(patch)patch(tone[k],u+jx,v+jy,w*.5*BLOB,l*.5*BLOB,(jx*7.3+jy*5.9+q*3.7+16)|0,bx,by,x9,y9)
  else{
   const x0=Math.max(bx,u+jx-w/2),x1=Math.min(x9,u+jx+w/2)
   const y0=Math.max(by,v+jy-l/2),y1=Math.min(y9,v+jy+l/2)
   if(x1>x0&&y1>y0)rect(x0,y0,x1-x0,y1-y0,tone[k])
  }
 }
 // A SECOND, FINER PASS. Three-metre patches read as ground from a car and as nothing at all when
 // you are standing on it: at walking distance one patch fills the view and the ground is one
 // colour again, which was exactly what the first screenshots showed. So a sparser layer at about a
 // metre goes on top - the scale of a bare scrape, a thicker tuft, a wet streak. The multipliers on
 // u and v are WHOLE NUMBERS, which is the only reason this stays seamless: 2*pi*3/48 still has
 // period 48, so the fine layer joins itself at the tile edge exactly as the coarse one does.
 if(o.fine===false)return
 const fs=step*.36
 for(let v=by;v<y9;v+=fs)for(let u=bx;u<x9;u+=fs){
  if(skip(u,v))continue
  const n=soilField(u*3,v*3,p+2.1)
  if(Math.abs(n)<.56)continue
  const k=n<0?0:4
  const q=Math.cos((u*2-v*5)*TAU48+p)
  const w=fs*(.8+.7*Math.abs(n)),l=fs*(.75+.8*Math.abs(q))
  const jx=.5*Math.sin((u*5+v*4)*TAU48),jy=.5*Math.cos((u*4-v*5)*TAU48)
  if(patch)patch(tone[k],u+jx,v+jy,w*.5*BLOB,l*.5*BLOB,(jx*19.3+jy*13.7+q*4.3+21)|0,bx,by,x9,y9)
  else{
   const x0=Math.max(bx,u+jx-w/2),x1=Math.min(x9,u+jx+w/2)
   const y0=Math.max(by,v+jy-l/2),y1=Math.min(y9,v+jy+l/2)
   if(x1>x0&&y1>y0)rect(x0,y0,x1-x0,y1-y0,tone[k])
  }
 }
}
const BWC={deep:hex('#1384ad'),mid:hex('#1aaecb'),shallow:hex('#36c3cf'),foam:hex('#d3fff4'),sand:hex('#ffdf9b'),wet:hex('#e9c98c'),quay:hex('#b9b2a4'),walk:hex('#d9d1c2'),
 stone:hex('#9c9486'),rock:hex('#8d8072'),grass:hex('#88bd66'),dry:hex('#a3b86a'),dark:hex('#6f9e52')}
let bwCell=null
function bwGround(c,lot,detail,rect,r){
 const seed=lot.seed,P=plan(seed),N=72,cs=48/N,img=new ImageData(N,N),d=img.data,M=P.market
 for(let py=0;py<N;py++)for(let px=0;px<N;px++){
  const x=lot.x+(px+.5)*cs,y=lot.y+(py+.5)*cs,dx=P.side>0?x:48-x,s=P.sea(dx,y),h=groundH(seed,x,y)
  let col
  if(s>-.5&&h<.32)col=s<.8?BWC.foam:s<4?BWC.shallow:s<14?BWC.mid:BWC.deep
  else if(P.onJetty(dx,y))col=BWC.stone
  else{
   const quay=y>-600&&y>P.yN(dx)-4||dx>M.x0-30&&y<-930
   const sl=Math.hypot(groundH(seed,x+.7,y)-groundH(seed,x-.7,y),groundH(seed,x,y+.7)-groundH(seed,x,y-.7))/1.4
   if(quay&&s>-2.2)col=BWC.quay
   else if(quay&&s>-8.5)col=BWC.walk
   else if(h<2.7&&s>-14&&!quay)col=s>-3?BWC.wet:BWC.sand
   else if(sl>.55)col=BWC.rock
   else{const n=Math.sin(x*.31+y*.17)*Math.cos(y*.23-x*.11);col=h>12?BWC.dry:n>.55?BWC.dark:BWC.grass}
  }
  const k=(py*N+px)*4;d[k]=col[0];d[k+1]=col[1];d[k+2]=col[2];d[k+3]=255
 }
 const el=bwCell||(bwCell=document.createElement('canvas'));el.width=el.height=N;el.getContext('2d').putImageData(img,0,0)
 c.save();c.imageSmoothingEnabled=true;c.drawImage(el,-.25,-.25,48.5,48.5);c.restore()
 // the market's paving
 const wx=q=>P.world(q)-lot.x
 {const a=wx(M.x0),b=wx(M.x1),u0=Math.min(a,b),u1=Math.max(a,b);if(u1>-1&&u0<49){rect(u0,M.y0-lot.y,u1-u0,M.y1-M.y0,'#b8b0a0');for(let k=0;k<8;k++)rect(u0,M.y0-lot.y+k*4,u1-u0,.08,'#a39b8c')}}
 // the roads: kerbs, then the asphalt (or the gravel), then the lines - only the stretch of each near this chunk
 const near=new Map
 for(const [rd,k] of P.buckets.get((P.side>0?lot.i:-lot.i)+','+lot.j)||[]){if(rd.deck)continue;const m=near.get(rd)||[1e9,-1];near.set(rd,[Math.min(m[0],k),Math.max(m[1],k)])}
 const path=(pts,off=0)=>{c.beginPath();pts.forEach((p,k)=>{let [x,y]=p;if(off){const a=pts[Math.max(0,k-1)],b=pts[Math.min(pts.length-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;x+=-(b[1]-a[1])/l*off;y+=(b[0]-a[0])/l*off}k?c.lineTo(x,y):c.moveTo(x,y)})}
 c.save();c.lineJoin='round';c.lineCap='round'
 const segs=[...near].map(([rd,[k0,k1]])=>[rd,rd.pts.slice(Math.max(0,k0-3),k1+5).map(([x,y])=>[P.world(x)-lot.x,y-lot.y])])
 for(const [rd,pts] of segs){c.strokeStyle=rd.kind==='gravel'?'#9c8a66':'#d5cbbc';c.lineWidth=rd.w+(rd.kind==='gravel'?.6:1.1);path(pts);c.stroke()}
 for(const [rd,pts] of segs){c.strokeStyle=rd.kind==='gravel'?'#b9a57c':'#5e6170';c.lineWidth=rd.w;path(pts);c.stroke()}
 if(detail)for(const [rd,pts] of segs){
  if(rd.kind==='gravel')continue
  for(const side of [-1,1])for(const wheel of [-.78,.78]){
   path(pts,side*rd.w*.25+wheel)
   c.strokeStyle='#25283922';c.lineWidth=.56;c.stroke()
   c.strokeStyle='#23243418';c.lineWidth=.21;c.stroke()
  }
 }
 c.lineCap='butt'
 for(const [rd,pts] of segs){
  if(rd.kind==='gravel'){c.strokeStyle='#a8946c';c.lineWidth=.5;for(const o of [-1.1,1.1]){path(pts,o);c.stroke()};continue}
  if(rd.name==='lookout'){c.strokeStyle='#f4efdd';c.lineWidth=.12;c.setLineDash([.6,1.6]);path(pts,-1.4);c.stroke();c.setLineDash([]);continue}
  c.strokeStyle='#f4efdd';c.lineWidth=.14;for(const o of [-(rd.w/2-.45),rd.w/2-.45]){path(pts,o);c.stroke()}
  c.strokeStyle='#ffd568';c.lineWidth=.17;if(rd.name==='main'){for(const o of [-.14,.14]){path(pts,o);c.stroke()}}else{c.setLineDash([2.8,1.8]);path(pts);c.stroke();c.setLineDash([])}
 }
 c.restore()
 // the edge streets round the coast (the town's streets end at them)
 const {i0,i1,j1}=AREA,band=[]
 if(lot.j===j1)band.push('n');if(lot.i===i0)band.push('w');if(lot.i===i1)band.push('e')
 for(const sd of band){
  // (E+.12 is the tarmac - the carriageway plus the 0.12 m these rects start outside the chunk by; the
  //  0.4 m cream strip is the kerb stone, laid against it on whichever side the road is)
  const W=E+.12
  if(sd==='n'){rect(-.12,(48-E),48.24,W,'#66697a');rect(-.12,48-E-.13,48.24,.4,'#d5cbbc');laneMarks(rect,'n');junctionMarks(rect,'n')}
  if(sd==='w'){rect(-.12,-.12,W,48.24,'#66697a');rect(E-.27,-.12,.4,48.24,'#d5cbbc');laneMarks(rect,'w');junctionMarks(rect,'w')}
  if(sd==='e'){rect((48-E),-.12,W,48.24,'#66697a');rect(48-E-.13,-.12,.4,48.24,'#d5cbbc');laneMarks(rect,'e');junctionMarks(rect,'e')}
 }
 if(detail)for(let k=0;k<70;k++){const x=r()*48,y=r()*48,dx=P.side>0?lot.x+x:48-lot.x-x;if(P.sea(dx,lot.y+y)>-1)continue;rect(x,y,.14+r()*.28,.1+r()*.1,r()<.4?'#fffbbd55':'#52494920')}
}
import {wildGround} from './outdoors.js'
export function ground(c,lot,detail){
 const {coast,zone:z,rural}=lot,r=rng(527)
 // WHO GETS A PEDESTRIAN CROSSING. This used to be `!rural`, and `b.rural` is not a test for a
 // country lane: city/world.js sets it for Orchards, Pine forest, Dry lake AND The Heights - a
 // kerbed suburban street grid of 210 chunks on seed 413 - so a tenth of the city had lane paint
 // and not one crossing anywhere in it. A crossing goes where somebody walks, and this world says
 // somebody walks in two ways: the district is built up, or the street has a kerb and a footway
 // down it. Measured over an 81x81 sweep of seed 413 this takes the crossings from 1,581 chunks to
 // 2,154 of the 2,164 the city branch paints, and what it still leaves out is what it should - 6
 // Pine forest trails, a vineyard track and a couple of buried sites out in the country, which
 // have no kerb and no footway and are the only things here that ARE country lanes. Seeds 4242 and
 // 7 leave out the same handful. Nothing that has a crossing today loses one.
 const crossings=kerbed(lot)||!rural
 // a stream of its own for the road wear below, so adding it does not shift the sequence every other detail here draws from
 const rw=rng(4801+(lot.wear||0)*1103)
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 // One irregular patch of soil, centred on (cx, cy) with half-extents (hw, hl), shape `s` of the
 // table above, every vertex held inside the box the wash was given. Clamping the VERTICES is what
 // the rectangle's Math.max/Math.min did: a patch that overruns the edge of a field gets a straight
 // side along that edge and nothing spills onto the carriageway beside it.
 rect.patch=(col,cx,cy,hw,hl,s,x0,y0,x1,y1)=>{
  const q=BLOBS[((s%BLOBS.length)+BLOBS.length)%BLOBS.length]
  c.fillStyle=col;c.beginPath()
  for(let i=0;i<14;i+=2){
   const x=Math.min(x1,Math.max(x0,cx+q[i]*hw)),y=Math.min(y1,Math.max(y0,cy+q[i+1]*hl))
   i?c.lineTo(x,y):c.moveTo(x,y)
  }
  c.closePath();c.fill()
 }
 if(lot.hills)return heights.paint(c,lot)
 if(lot.north)return northCoast.paint(c,lot)
 if(lot.valley)return paintValley(c,lot)
 if(lot.pass!=null)return paintPass(c,lot)
 if(lot.bw)return bwGround(c,lot,detail,rect,r)
 if(lot.lake)return lakeGround(c,lot,detail,rect,r)
 if(lot.apt)return aptGround(c,lot,detail,rect,r)
 if(lot.desert)return desertGround(c,lot,detail,rect,r)
 if(lot.snow)return snowGround(c,lot,detail,rect,r)
 if(lot.wind)return windGround(c,lot,detail,rect,r)
 if(lot.volc)return volcGround(c,lot,detail,rect,r)
 if(lot.candy)return candyGround(c,lot,detail,rect,r)
 if(lot.mil)return milGround(c,lot,detail,rect,r)
 if(lot.med)return medGround(c,lot,detail,rect,r)
 if(lot.bamb)return bambooGround(c,lot,detail,rect,r)
 rect(-.12,-.12,48.24,48.24,'#66697a')
 for(let k=0;k<4;k++){
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  laneMarks(rect,'s','#ffd35c',med(lot,'senw'[k]))
  // the zebra, the stop bar and the turn arrows: drawn by city/roads.js now, for every ground
  // painter in this file instead of only this one, and the stop bar is 0.40 m rather than 0.154
  if(crossings)junctionMarks(rect,'s',med(lot,'senw'[k]))
  rect(0,2.92,48,.77,'#3234470e')
  if(detail){
   for(const y of [1.9,3.56])rect(0,y,48,.42,'#30344918')
   const u=12+(k*7)%19
   rect(u,1.3,3.6,2.4,'#47495433')
   rect(u+.08,1.4,3.44,2.2,'#78798166')
   for(const [rad,col] of [[.54,'#393e4c'],[.46,'#878897'],[.38,'#565966']]){
    c.fillStyle=col;c.beginPath();c.arc(33,4.6,rad,0,Math.PI*2);c.fill()
   }
   for(let i=-2;i<=2;i++)rect(32.74,4.6+i*.105,.52,.05,'#333844')
   for(let j=0;j<100;j++)rect(10+r()*28,r()*5.8,.09+r()*.13,.07,'#d5d6db25')
   // Wear. A road that has been dug up, patched and mended is a road that has been used, and uniform asphalt is the
   // giveaway that nobody ever has. Patches are laid in rough rectangles the size of a repair crew's morning, with a
   // seam at each end where the new surface meets the old; cracks wander, because a crack that ran straight would be
   // a painted line. Texture only - what the car drives on is the ROAD surface in terrain.js - so none of this costs
   // anything in physics.
   for(let p=0;p<3;p++){
    const px=4+rw()*37,py=.35+rw()*4.4,pw=2.2+rw()*5.2,ph=.85+rw()*1.5
    rect(px,py,pw,ph,rw()<.5?'#5f6274':'#6d7083')
    rect(px,py,pw,.055,'#4e5162');rect(px,py+ph-.055,pw,.055,'#4e5162')
   }
   for(let q=0;q<7;q++){
    let cx=3+rw()*41,cy=.3+rw()*5.2
    for(let t=0;t<4;t++){const w=.5+rw()*1.05;rect(cx,cy,w,.045,'#4a4d5c88');cx+=w;cy+=(rw()-.5)*.45}
   }
  }
  if(detail){rect(18,5.4,1.1,.49,'#42495d');for(let i=0;i<5;i++)rect(18+i*.22,5.43,.075,.45,'#858699')}
  c.restore()
 }
 // kerb stone, then the planted verge against it, then the footway, then the block's own ground.
 // GV/FW come from TERRAIN so the pavement, the things standing on it and the checks all read one number.
 // where the bay's channel actually runs, once the coast branch below has worked it out - the
 // scatter of grit at the end of this function has to keep off the water, and the water is no
 // longer where a pair of constants said it was
 let bayL=null,bayR=null
 const blockCol=z==='Dry lake'?'#ffdf9b':z==='Freight yards'?'#b8b1a0':rural?'#88bd66':coast?'#96d966':'#9fd265'
 const pad=(v,k)=>{c.fillStyle=k;c.beginPath();c.roundRect(v,v,48-2*v,48-2*v,1.1);c.fill()}
 for(let [v,k] of [[(E-.13),'#4d5264'],[(E+.01),'#f7ead4'],[TERRAIN.kerb,'#d5cbbc'],[FW,'#86b05e']])pad(v,k)
 // the verge, before the block covers the middle of it: a 2.6 m strip of grass against a kerb is
 // worn where people step off the kerb and thick where nobody does, and it was one flat ribbon
 landWash(rect,'#86b05e',FW,{step:2.1,ring:GV,phase:(lot.wear||0)*1.27})
 pad(GV,blockCol)
 // THE BLOCK'S OWN GROUND IS LAND. Everything inside the building line - an empty lot, a park, a
 // yard, the orchard, the field a rural chunk is almost entirely made of - was one fill of one
 // colour, which is the flat green rectangle the brief names. It is laid down BEFORE the driveways,
 // the forecourts, the landmark paving, the town's street patterns and the district road signature,
 // so everywhere somebody has actually built something still covers it: this is the ground that is
 // left over, and only that. The verge gets its own, narrower, so the strip against the kerb does
 // not read as a painted ribbon either.
 //
 // A freight yard is not a meadow and a dry lake is not one either, so each takes its tones from
 // its own colour rather than from a list of zone names.
 const ph=(lot.wear||0)*1.27
 if(z==='Dry lake')landWash(rect,blockCol,GV,{damp:'#c8a46a',pale:'#fdeec4',bare:'#b09468',step:3.4,phase:ph})
 else if(z==='Freight yards')landWash(rect,blockCol,GV,{damp:'#8a857a',pale:'#d6d1c4',bare:'#9c8e74',step:3.6,phase:ph})
 else landWash(rect,blockCol,GV,{step:rural?3.3:2.9,phase:ph})
 // THE DISTRICT'S OWN ROAD - the plan's Stage D.
 //
 // Measured over 1183 city chunks before any of this: the carriageway is the same width everywhere
 // to within 0.64 m and the same share of a chunk to within 5 points. Drive from Downtown into the
 // Old town and the road itself does not change at all - only the buildings do.
 //
 // The width is one number (TERRAIN.roadEdge) that the ground painting, item placement, verge, kerbs
 // and physics all read, with about seventy literal uses across eight files, so changing it per
 // district is a refactor and not a tick's work. What CAN differ safely is the surface you are
 // driving on, which is painted right here and knows its zone. An old town is cobbled, a downtown
 // avenue is newer and darker with a painted median, a beachfront strip is bleached pale by the sun.
 // That is a road signature you read at speed, which is what the plan is actually asking for.
 if(detail&&(z==='Old town'||z==='Downtown'||z==='Sunset Strip'||z==='The Heights'||z==='Freight yards')){
  // (KE, not E: E is this file's carriageway edge and this is the gutter line 0.13 m inside it)
  const KE=E-.13, F=48-KE
  // the carriageway is the frame outside the kerb line: everything with u<KE or u>48-KE
  const onRoad=(x,y)=>x<KE||x>F||y<KE||y>F
  const cr=rng(911+(lot.wear||0)*7)
  if(z==='Old town'){
   // Cobbles. Small, irregular, and only a shade apart - a cobbled street reads as texture, not as a
   // pattern, so the point is the variation rather than any one stone.
   const stone=['#4a4954','#44434e','#504f5a','#403f49']
   for(let y=0;y<48;y+=.95)for(let x=((y/.95|0)%2)*.5;x<48;x+=1.05){
    if(!onRoad(x+.5,y+.5))continue
    rect(x,y,.88+cr()*.12,.78+cr()*.12,stone[(cr()*4)|0])
   }
  }else if(z==='Downtown'){
   // A painted median down the middle of each carriageway, which is what makes an avenue an avenue.
   for(const v of [KE*.5,48-KE*.5]){
    rect(v-.5,0,.1,48,'#e8c24a');rect(v+.4,0,.1,48,'#e8c24a')
    for(let k=0;k<48;k+=1.6)rect(v-.4,k,.8,.7,'#e8c24a55')
    rect(0,v-.5,48,.1,'#e8c24a');rect(0,v+.4,48,.1,'#e8c24a')
    for(let k=0;k<48;k+=1.6)rect(k,v-.4,.7,.8,'#e8c24a55')
   }
  }else if(z==='Sunset Strip'){
   // A BEACHFRONT ROAD. The first version was a pale wash at 13% alpha and it simply could not be
   // seen - looked at it from the driver's seat and the road was indistinguishable from any other
   // street in the city, which makes it not a signature at all. What actually marks a road by the
   // sea is not that the asphalt is paler: it is the SAND blown onto it, thickest at the kerb and
   // thinning towards the middle, which is both characteristic and impossible to miss.
   const sand=['#d8c89a','#e2d4aa','#cdbb8c']
   for(let k=0;k<340;k++){
    const x=cr()*48,y=cr()*48
    if(!onRoad(x,y))continue
    // how near the kerb this is: sand banks up against it and peters out across the carriageway
    const u=Math.min(x,48-x,y,48-y)
    const near=Math.max(0,1-Math.abs(u-KE*.78)/(KE*.78))
    if(cr()>near*near)continue
    rect(x,y,.5+cr()*1.9,.45+cr()*1.6,sand[(cr()*3)|0]+'cc')
   }
   // and the asphalt under it bleached by the sun, now at a weight that can be seen
   for(let k=0;k<120;k++){
    const x=cr()*48,y=cr()*48
    if(!onRoad(x,y))continue
    rect(x,y,1+cr()*2.8,.9+cr()*2.4,'#8e8a8455')
   }
  }else if(z==='The Heights'){
   // A hill road is poured concrete, not laid asphalt, because asphalt creeps downhill. Concrete
   // comes in slabs with a joint between each one, and those transverse lines going by are most of
   // what a concrete road looks like from a car.
   for(let k=0;k<48;k+=3.2){
    for(const v of [0,48-KE]){
     if(v===0){rect(0,k,KE,.09,'#2f2f35');rect(k,0,.09,KE,'#2f2f35')}
     else{rect(F,k,KE,.09,'#2f2f35');rect(k,F,.09,KE,'#2f2f35')}
    }
   }
   // and the concrete itself is paler than the city's asphalt
   for(let k=0;k<70;k++){
    const x=cr()*48,y=cr()*48
    if(!onRoad(x,y))continue
    rect(x,y,1.2+cr()*2.6,1+cr()*2.2,'#8a8a9018')
   }
  }else{
   // Freight yards: the lanes are worn where every lorry has run, two dark ruts down each
   // carriageway, and the oil between them is thicker than anywhere else in the city.
   for(const v of [KE*.28,KE*.72,48-KE*.72,48-KE*.28]){
    rect(v-.42,0,.84,48,'#2c2c3144');rect(0,v-.42,48,.84,'#2c2c3144')
   }
   for(let k=0;k<60;k++){
    const x=cr()*48,y=cr()*48
    if(!onRoad(x,y))continue
    rect(x,y,.6+cr()*1.5,1.4+cr()*3,'#26262a44')
   }
  }
  // PUT THE LANES BACK ON TOP. A district's road signature is painted over the whole carriageway, so
  // the cobbles of the Old town and the sand of the Strip buried the markings under them - drive
  // through the Old town and there were no lane lines at all. Paint is the last thing that goes on a
  // road, and it is the thing Robert asked for, so it goes on after the surface rather than under it.
  for(let k=0;k<4;k++){
   c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
   laneMarks(rect,'s','#ffd35c',med(lot,'senw'[k]))
   if(crossings)junctionMarks(rect,'s',med(lot,'senw'[k]))
   c.restore()
  }
 }
 if(detail){
  const fw=FW-TERRAIN.kerb
  for(let j=0;j<16;j++)for(const v of [TERRAIN.kerb+.07,48-FW+.07]){
   const q=7.6+j*2.19
   rect(v,q,fw-.14,.035,'#aaa7a1');rect(q,v,.035,fw-.14,'#aaa7a1')
  }
  // the courses running across the footway, so the slabs are slabs and not planks
  for(let j=0;j<22;j++)for(const v of [TERRAIN.kerb+.07,48-FW+.07]){
   const q=7.2+j*1.82
   rect(v,q,fw-.14,.03,'#b3b0a955');rect(q,v,.03,fw-.14,'#b3b0a955')
  }
 }
 if(!rural&&!coast){
  rect(9,22.5,30,3.44,'#c3b9a7');rect(22.5,9,3.47,30,'#c3b9a7')
  for(let x of [9.55,25.45])for(let y of [9.67,25.66])rect(x,y,13.4,12.8,'#c4bca9')
 }
 if(z==='Orchards'){
  rect(9,9,30,2.56,'#a97850')
  landWash(rect,'#a97850',0,{box:[9,9,30,2.56],step:1.7,damp:'#7a5236',pale:'#c99a72',bare:'#8f6442'})
  for(let j=0;j<6;j++){
   const col=j%2?'#9bbc46':'#bbc456'
   rect(10,29+j*1.62,16,1.28,col)
   landWash(rect,col,0,{box:[10,29+j*1.62,16,1.28],step:1.5,phase:j})
  }
 }
 if(coast){
  // THE BAY'S CHANNEL WAS FIVE NESTED RECTANGLES. Bluewater Bay is the district the game starts in
  // and the water you see most of, and its beach met its water along two dead-straight lines
  // parallel to the chunk's sides for as far as you could see. It is the same fault as the lake's
  // straight shore (band(), near the top of this file) in the other water painter, and it is fixed
  // the same way: the bands become polygons whose edges wander.
  //
  // What is NOT the same is the constraint, and it is tighter here. world.js BAY says the water is
  // u 18.5 to 29.5 and the sand 12 to 36, and terrain.js cuts the bed from the same numbers. The
  // paint already starts its foam half a metre OUTSIDE the water at 18. So the channel may open out
  // as far as it likes - painted shallows over hard bottom is what the edge of a beach looks like -
  // but it may close in by at most that half metre, or there is painted beach you drive off into
  // the water. The two sides take different curves, because the one thing a channel is never is
  // symmetrical, and the sand's own outer edge takes a third and wider one: that boundary is beach
  // against grass and nothing drives differently on either side of it.
  const Y0=E, RUN=SPAN, NB=26, wr=(lot.wear||0)
  // The channel only ever OPENS OUT, by up to 1.5 m a side and by nothing at all where the road
  // crosses it, so it is never narrower than the water world.js says is there and there is never
  // painted beach over it. The beach's own outer edge wanders both ways: that line is sand against
  // grass and nothing drives differently on the two sides of it.
  bayL=y=>-1.5*bayOut((y-Y0)/RUN,wr%4);bayR=y=>1.5*bayOut((y-Y0)/RUN,(wr+2)%4)
  const sandL=y=>1.9*bayAny((y-Y0)/RUN,(wr+1)%4),sandR=y=>-1.9*bayAny((y-Y0)/RUN,(wr+3)%4)
  const chan=(col,v,dl,dr)=>{
   c.fillStyle=col;c.beginPath()
   for(let n=0;n<=NB;n++){const y=Y0+RUN*n/NB;c.lineTo(v+dl(y),y)}
   for(let n=NB;n>=0;n--){const y=Y0+RUN*n/NB;c.lineTo(48-v+dr(y),y)}
   c.closePath();c.fill()
  }
  chan('#ffdf9b',12,sandL,sandR)
  for(const [v,col] of [[18,'#d3fff4'],[18.56,'#52dacc'],[19.64,'#27c8ce'],[21,'#1bb8ce']])chan(col,v,bayL,bayR)
  for(let j=0;j<29;j++){
   let a=7+j*1.19,x=j%2?18.07+bayL(a):29.4+bayR(a)
   rect(x+r()*.64-.33,a,.36,1.95,'#f7fff0');rect(20+r()*7,a,r()*.792,.145,'#8ce7db')
  }
 }
 // a landmark's block (world.js): a car park in front of the police, fire station, hospital and school; the gas
 // station's forecourt; the construction site's dirt; the garage's and the tower's plaza; the haunted house's dead
 // lawn
 if(lot.court)paintCourt(lot,rect)
 const lm=lot.landmark
 if(['policehq','firehall','hospital','school','gas'].includes(lm)){rect(9,9,30,30,'#5d6170');for(let k=0;k<8;k++)rect(10.5+k*3.6,9.4,.15,5.2,'#f2efe6')}
 if(lm==='terminal'){
  rect(8,8,32,32,'#757681')
  for(const x of [9,19,29,39])rect(x,9,.16,30,'#ffcc58')
  for(const y of [9,15,21,29,35,39]){
   rect(9,y,10,.17,'#ffcc58');rect(29,y,10,.17,'#ffcc58')
  }
  for(let k=0;k<8;k++)rect(20+k,22,.52,1.5,'#edb647')
 }
 if(lm==='market'){
  rect(9,9,30,30,'#d5af8e')
  for(let k=0;k<20;k++)rect(9,9+k*1.5,30,.08,'#b08a6d')
  rect(20,8,8,32,'#e6c59a')
 }
 if(lm==='alley'){
  rect(20.8,7,6.4,34,'#464759')
  for(let i=0;i<16;i++)for(const x of [21.3,26.45])rect(x,8+i*2,.25,1.48,i%2?'#e97199':'#6ce4eb')
 }
 if(lm==='construction'){rect(9,9,30,30,'#a88a5e');for(let k=0;k<4;k++){c.strokeStyle='#8f7048';c.lineWidth=.5;const y=12+k*7;c.beginPath();c.moveTo(10,y);c.bezierCurveTo(20,y+4,28,y-4,38,y+2);c.stroke()}}
 if(lm==='parkade'||lm==='skyscraper'){rect(9,9,30,30,'#c9c2b2');for(let k=0;k<10;k++){rect(9,9+k*3,30,.08,'#b5ad9c');rect(9+k*3,9,.08,30,'#b5ad9c')}}
 // Continue the curb and the centre stripe past a removed crossing.
 if(lot.merge)for(const side of [1,2])if(lot.merge&side){
  c.save()
  if(side===2){c.translate(0,48);c.scale(1,-1)}
  rect(6.45,-.1,35.1,9.1,'#d5cbbc')
  rect(9,-.1,30,9.1,'#9ac766')
  for(const x of [0,48]){
   c.save();c.translate(x,0);if(x)c.scale(-1,1)
   rect(0,-.1,6.46,10,'#66697a')
   rect(5.96,-.1,.12,10,'#dad6cb')
   rect(E,-.1,.15,9,'#f7ead4')
   for(const y of [1,4,7])rect(6.9,y,2.1,.045,'#aaa7a1')
   if(x===lot.fastSide)for(const y of [0,3.56,7.12])rect(0,y,.16,2,'#ffd35c')
   c.restore()
  }
  c.restore()
 }
 // the town's street patterns: roundabouts, avenues, crescents, cul-de-sacs (roads.js)
 if(lot.over)paintOver(c,lot.over,detail)
 if(lot.secret){
  const n=lot.secret.n
  if(n<2){
   rect(8,8,32,32,n?'#847e78':'#956955')
   for(let i=0;i<8;i++){
    rect(9+i*4,8,.07,32,'#413d4266');rect(8,8+i*4,32,.07,'#433b3a66')
    rect(19.6,10+i*3,.18,2,'#ffe3a2');rect(28,10+i*3,.18,2,'#ffe3a2')
   }
   for(let i=0;i<60;i++)rect(9+r()*29,9+r()*29,.4+r()*2,.25,'#473e3538')
  }else if(n===2){
   rect(9,9,30,30,'#93ad68')
   rect(19,7,10,30,'#cca674')
   for(let i=0;i<18;i++)rect(16,21+i*.36,16,.32,'#f1ce91')
  }else{
   const col=n===3?'#ff8339':'#39dcca'
   rect(19,E,10,SPAN,'#484751')
   for(const x of [19.4,28.25])for(let k=0;k<16;k++)rect(x,7+k*2.1,.36,1.92,k%2?col:'#f4efdb')
   for(let k=0;k<10;k++){
    rect(21+k*.3,6.9+k*.16,.36,.7,col);rect(26.7-k*.3,6.9+k*.16,.36,.87,col)
   }
   for(let i=0;i<10;i++)for(let j=0;j<2;j++)rect(20+i*.8,37+j*.8,.8,.8,(i+j)%2?'#262634':'#e8e9da')
  }
 }
 if(lot.site){
  rect(7,7,34,34,'#858592')
  for(let i=0;i<6;i++)rect(11+i*5,8,.14,8,'#fff2bf')
  for(let i=0;i<5;i++)rect(19+i*2.4,6.9,1.6,.32,'#ffcd4b')
 }
 if(lot.trail||lot.vines)wildGround(c,lot,rect,landWash)
 if(lm==='haunted'){rect(8,8,32,32,'#4f5a3e');for(let k=0;k<20;k++)rect(9+r()*29,9+r()*29,.8,.2,'#3d4630')}
 if(detail)for(let i=0;i<120;i++){
  let x=r()*48,y=r()*48
  if(coast&&bayL&&x>17.7+bayL(Math.min((48-E),Math.max(E,y)))&&x<30.3+bayR(Math.min((48-E),Math.max(E,y))))continue
  rect(x,y,.14+r()*.28,.1+r()*.1,r()<.4?'#fffbbd65':'#52494925')
 }
}
