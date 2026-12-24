// RELIEF: how the world's height becomes ink on a map.
//
// GEOGRAPHY.md says the world is a landscape with a city on it, and the terrain now has real
// intermediate-scale hills in it. A map that still draws the world as a flat plan is worse than no
// map at all: you look at the minimap, see a street, drive at it and meet a hillside. So every map
// surface in the game - the minimap, the paper map and the 3D map's painted ground - reads its
// shading from here, and there is exactly one answer to "what does 40 metres look like".
//
// WHAT IT DRAWS, and why each piece is there:
//
//  - HILLSHADE. A sun low in the north-west, as the 3D map and the game's own shadows have it. This
//    is the thing you read at a glance: a hill looks like a hill, a valley looks like a valley, and
//    which way a street tips is obvious without reading anything. Slopes are exaggerated (RELIEF.vex)
//    for the same reason the 3D map stands its hills up 2.5x - a 4% street is invisible at true scale
//    and perfectly plain at this one.
//  - HYPSOMETRIC TINT. Cool blue-grey down at the water, through green and straw, to amber,
//    terracotta and finally snow-white on the tops. Hillshade tells you the SHAPE of the ground;
//    the tint tells you how HIGH it is, which is the half that makes one district read as lower than
//    the next. The ramp is compressed (q below) so that the 0-60 m band the city lives in gets half
//    of it, instead of the whole city coming out one colour because there is a 250 m mountain in the
//    same world.
//  - CONTOURS, on the big map only. At a glance they are clutter; on a map you are reading they are
//    the difference between "there is a hill" and "there is a 40 m hill".
//
// HOW IT STAYS CHEAP. The minimap redraws 25 times a second, four of them in split screen, so
// nothing here may be worked out per pixel per frame.
//
//  - The relief is baked into small tiles - 9 x 9 texels covering one chunk - and kept. A tile costs
//    one build (121 height() samples, about 0.4 ms) and is then one drawImage per frame for as long
//    as the player is anywhere near it. Painting a minimap full of them is ~36 drawImages.
//  - Tiles come in LEVELS: level 0 is one chunk, level 1 is 2x2 chunks, and so on. The level is
//    picked from how many pixels a metre the caller is drawing at, so the paper map zoomed right out
//    paints a few coarse tiles instead of four thousand fine ones. Same texel count either way.
//  - Builds can be BUDGETED (o.budget), so a cold minimap fills in over a few frames rather than
//    costing 13 ms in one.
//
// DETERMINISM AND SEAMS. A tile is a pure function of (seed, level, tile indices) - AUDIT.md's rule
// about a cache whose key drops a position term is exactly the trap here, so the key carries all
// four. Neighbouring tiles agree at their shared edge by construction and without talking to each
// other, the same way terrain.js's chunks do:
//
//   * a tile's texels sit on the GLOBAL lattice (world x = ti*span + k*cell), so the texel on the
//     boundary belongs to both tiles and holds one value;
//   * every texel's shade is a central difference, which needs a sample one cell OUTSIDE the tile -
//     so the sample grid is (n+3) wide and the texel grid (n+1). Without this the edge texels would
//     use a one-sided slope and a faint grid of lines would appear along every chunk edge;
//   * the image is drawn half a cell proud on each side so texel centres land on the lattice, and
//     clipped back to the tile, so the outermost half-texel - the only part a canvas clamps rather
//     than interpolates - is never the part you see.
//
// IT SHADES height(), NOT ground(). ground() is the 4 m sample grid the car actually drives on, with
// the road's crown, ruts and junction bowl laid into it; height() is the smooth landscape those
// samples come from. The difference is centimetres, and they are the wrong centimetres for a map -
// shading the crown of every street would draw a hair-fine grid of ridges over the whole city and
// say nothing about where the hills are. ground() is also several times dearer to ask.
import {height} from './terrain.js'
import {B} from './world.js'

export const RELIEF={
 n:16,             // cells across a tile: 6 m at level 0
 tile:2,           // chunks across a tile at level 0. Bigger tiles are cheaper BOTH ways: the one-cell
                   // margin every tile needs for its slopes is a smaller share of a big tile, and the
                   // minimap pays one clipped drawImage a tile every frame it draws
 levels:7,         // level 0 = 2 chunks, each level doubles - up to 6 km a tile
 vex:20,           // how far the shading exaggerates a slope (the 3D map stands its hills up 2.5x)
 light:[-.82,.57], // where the sun is, on the ground plane: north-west, as the 3D map has it
 gain:.58,soft:.66,cap:.5,  // the shading's response: firm on gentle ground, saturating on a cliff
 lit:.55,          // highlights are weaker than shadows. White laid over a dark road lifts it far
                   // more, in proportion, than it lifts a pale block, so a symmetric hillshade
                   // quietly flattens the one contrast the player actually navigates by
 steep:.09,        // a little darkening with steepness alone, so a ridge facing the sun still reads
 fall:60,          // metres: half way up the colour ramp. The city's band gets half the colours
 interval:10,      // contour spacing in metres at level 0, doubling with the level
 cap_tiles:600,    // tiles kept before the oldest goes (one tile is 2 x 2 chunks at level 0)
}
// The colour ramp, as stops on q = h/(h+fall): water-cool, green, straw, amber, terracotta, snow.
// Alphas are deliberately low - the map's own district colours have to survive underneath, or the
// player loses the thing they actually navigate by.
const TINT=[
 [0.00,0x5fa8d8,.26],[0.10,0x74c096,.15],[0.25,0xc9d98a,.17],[0.42,0xf2d479,.21],
 [0.58,0xe8a258,.26],[0.72,0xcf7250,.31],[0.86,0xf1efe9,.38],[1.00,0xffffff,.42]]
const lerp=(a,b,t)=>a+(b-a)*t
// how high this is, as a number between 0 (at the water) and 1 (the top of the world)
export const rise=h=>h<=0?0:h/(h+RELIEF.fall)
// The tint at a height, as {r,g,b,a}. Below the water it goes deeper blue rather than off the end of
// the ramp, so a lake bed and a hilltop are never the same colour.
export function tintAt(h){
 if(h<0){const d=Math.min(1,-h/45);return {r:lerp(0x4e,0x24,d),g:lerp(0x92,0x58,d),b:lerp(0xc4,0xa2,d),a:.24+.18*d}}
 const q=rise(h)
 let i=0;while(i<TINT.length-2&&q>TINT[i+1][0])i++
 const [q0,c0,a0]=TINT[i],[q1,c1,a1]=TINT[i+1],t=q1===q0?0:(q-q0)/(q1-q0)
 return {r:lerp(c0>>16&255,c1>>16&255,t),g:lerp(c0>>8&255,c1>>8&255,t),b:lerp(c0&255,c1&255,t),a:lerp(a0,a1,t)}
}
// the ramp's own colour at a height, solid: for the legend and the minimap's badge, where there is
// nothing underneath for a translucent wash to show through
export function tintSolid(h){const t=tintAt(h);return 'rgb('+Math.round(t.r)+','+Math.round(t.g)+','+Math.round(t.b)+')'}
// The shade for a slope: + lit, - in shadow. Saturating rather than clamped, so a mountainside does
// not come out as one flat black shape the moment it passes the cap.
function shadeOf(sx,sy){
 const [LX,LY]=RELIEF.light
 const t=(sx*LX+sy*LY)*RELIEF.vex
 let k=RELIEF.gain*t/(1+RELIEF.soft*Math.abs(t))
 if(k>0)k*=RELIEF.lit
 k-=RELIEF.steep*Math.min(1,Math.hypot(sx,sy)*RELIEF.vex/2.6)
 return Math.max(-RELIEF.cap,Math.min(RELIEF.cap,k))
}
// ---------------------------------------------------------------- the tiles
const tiles=new Map()
export const spanOf=L=>B*RELIEF.tile*(1<<L)
// Which level to paint a world rectangle at: fine enough that a cell is worth a few pixels, coarse
// enough that the rectangle is not thousands of tiles. The paper map zoomed right out asks for 3.5 km
// of world; at level 0 that is 5800 tiles and at level 2 it is 200.
export function levelFor(px,w,h){
 const MIN_CELL_PX=5,MAX_TILES=160
 const bySize=RELIEF.n*MIN_CELL_PX/Math.max(1e-4,px)
 const byCount=Math.sqrt(Math.max(1,w*h)/MAX_TILES)
 const want=Math.max(bySize,byCount)
 return Math.max(0,Math.min(RELIEF.levels-1,Math.ceil(Math.log2(Math.max(1,want/spanOf(0))))))
}
// THE PICTURE OF ONE TILE, as numbers. Split out from the canvas on purpose: this is the part worth
// checking, and a check that has to build a browser canvas to ask whether the map knows about a hill
// is a check nobody runs. tools/mapheight.mjs calls this directly.
//
// `mode` says how it is drawn - the hillshade on or off, and how much of the height ramp. It is part
// of the cache key below, because two different pictures of one piece of ground are two tiles; so
// are the seed and the tile's own indices, which is AUDIT.md's rule about a key that drops a
// position term, and the reason a map can never show one hill's shading on another hill.
export function texels(seed,L,ti,tj,mode={shade:true,tint:1}){
 const n=RELIEF.n,span=spanOf(L),cell=span/n,x0=ti*span,y0=tj*span
 // samples one cell proud on every side: every texel's slope is a central difference, which is what
 // makes two tiles agree along the edge they share without either of them knowing the other exists
 const S=n+3,hs=new Float32Array(S*S)
 let lo=Infinity,hi=-Infinity
 for(let a=0;a<S;a++)for(let k=0;k<S;k++){
  const h=height(seed,x0+(k-1)*cell,y0+(a-1)*cell)
  hs[a*S+k]=h;if(h<lo)lo=h;if(h>hi)hi=h
 }
 const M=n+1,px=new Uint8ClampedArray(M*M*4)
 for(let a=0;a<M;a++)for(let k=0;k<M;k++){
  const i=(a+1)*S+(k+1)
  const sx=(hs[i+1]-hs[i-1])/(2*cell),sy=(hs[i+S]-hs[i-S])/(2*cell)
  const sh=mode.shade?shadeOf(sx,sy):0
  // the shade as its own translucent layer: white where the sun lands, a deep navy where it does not
  const as=Math.abs(sh),sr=sh>0?255:0x10,sg=sh>0?255:0x1a,sb=sh>0?255:0x2b
  const t2=tintAt(hs[i]);t2.a*=mode.tint
  // the tint over the shade, composited here so the pair costs one drawImage rather than two
  const aO=t2.a+as*(1-t2.a)
  const o=(a*M+k)*4
  if(aO<=0){px[o+3]=0;continue}
  px[o  ]=(t2.r*t2.a+sr*as*(1-t2.a))/aO
  px[o+1]=(t2.g*t2.a+sg*as*(1-t2.a))/aO
  px[o+2]=(t2.b*t2.a+sb*as*(1-t2.a))/aO
  px[o+3]=Math.round(aO*255)
 }
 return {px,M,S,hs,n,cell,span,x0,y0,lo,hi}
}
// One tile, built once and kept: the picture above, on a canvas the map can draw.
// Returns null where there is no page to make a canvas on (so checks can import this file).
function tileAt(seed,L,ti,tj,make,mode){
 const key=seed+'|'+mode.k+'|'+L+'|'+ti+','+tj
 let t=tiles.get(key)
 if(t||!make)return t||null
 if(typeof document==='undefined')return null
 const d=texels(seed,L,ti,tj,mode)
 const img=document.createElement('canvas');img.width=img.height=d.M
 const ic=img.getContext('2d'),data=ic.createImageData(d.M,d.M)
 data.data.set(d.px)
 ic.putImageData(data,0,0)
 t={img,hs:d.hs,S:d.S,n:d.n,cell:d.cell,span:d.span,x0:d.x0,y0:d.y0,lo:d.lo,hi:d.hi,lines:null}
 if(tiles.size>=RELIEF.cap_tiles)tiles.delete(tiles.keys().next().value)
 tiles.set(key,t)
 return t
}
// The contour lines inside a tile, in tile-local metres, built once. Marching squares over the same
// samples the shading used, so a line and the shade under it can never disagree.
function linesOf(t,L){
 if(t.lines)return t.lines
 const iv=RELIEF.interval*(1<<L),p=new Path2D(),n=t.n,S=t.S,hs=t.hs,c=t.cell
 const at=(k,a)=>hs[(a+1)*S+(k+1)]
 const lv0=Math.ceil(t.lo/iv),lv1=Math.floor(t.hi/iv)
 let count=0
 for(let v=lv0;v<=lv1&&count<24;v++,count++){
  const z=v*iv
  for(let a=0;a<n;a++)for(let k=0;k<n;k++){
   const h00=at(k,a),h10=at(k+1,a),h11=at(k+1,a+1),h01=at(k,a+1)
   const m=(h00>z?1:0)|(h10>z?2:0)|(h11>z?4:0)|(h01>z?8:0)
   if(!m||m===15)continue
   const X=k*c,Y=a*c
   const B_=q=>[X+c*q,Y],R=q=>[X+c,Y+c*q],T=q=>[X+c*q,Y+c],Lf=q=>[X,Y+c*q]
   const fb=(h00===h10)?.5:(z-h00)/(h10-h00), fr=(h10===h11)?.5:(z-h10)/(h11-h10)
   const ft=(h01===h11)?.5:(z-h01)/(h11-h01), fl=(h00===h01)?.5:(z-h00)/(h01-h00)
   const seg=(p0,p1)=>{p.moveTo(p0[0],p0[1]);p.lineTo(p1[0],p1[1])}
   switch(m){
    case 1:case 14:seg(Lf(fl),B_(fb));break
    case 2:case 13:seg(B_(fb),R(fr));break
    case 3:case 12:seg(Lf(fl),R(fr));break
    case 4:case 11:seg(R(fr),T(ft));break
    case 6:case 9:seg(B_(fb),T(ft));break
    case 7:case 8:seg(Lf(fl),T(ft));break
    case 5:seg(Lf(fl),B_(fb));seg(R(fr),T(ft));break
    case 10:seg(B_(fb),R(fr));seg(Lf(fl),T(ft));break
   }
  }
 }
 return t.lines=p
}
// ---------------------------------------------------------------- painting
// Paint the relief over a world rectangle, through whatever transform the canvas already has (world
// units). The caller says how many pixels a metre it is drawing at, which picks the tile level.
//
//   o.px        pixels a world metre (required for the level to be right)
//   o.alpha     overall strength, 1 by default
//   o.tint      how much of the height ramp, 1 by default. The minimap wants this LOW: everything in
//               a 138 m circle is at much the same height, so a full-strength ramp there is a flat
//               wash that buys no information and costs the contrast between a block and a street
//   o.shade     false to leave the hillshade out and paint the tint alone - the 3D map's ground is
//               already lit by its own sun, and two hillshades on one surface read as mud
//   o.contour   true to draw contour lines over it
//   o.budget    at most this many tiles may be BUILT this call; the rest are skipped and will come
//               in on a later frame. Returns how many were skipped.
export function paintRelief(c,seed,xa,ya,xb,yb,o={}){
 if(typeof document==='undefined')return 0
 const px=o.px||1
 const tint=o.tint??1,shade=o.shade!==false
 const mode={shade,tint,k:(shade?'s':'-')+tint.toFixed(2)}
 const L=o.level??levelFor(px,xb-xa,yb-ya)
 const span=spanOf(L),cell=span/RELIEF.n
 const i0=Math.floor(xa/span),i1=Math.floor((xb-1e-6)/span)
 const j0=Math.floor(ya/span),j1=Math.floor((yb-1e-6)/span)
 let budget=o.budget??Infinity,missed=0
 const got=[]
 for(let ti=i0;ti<=i1;ti++)for(let tj=j0;tj<=j1;tj++){
  const have=tileAt(seed,L,ti,tj,false,mode)
  const t=have||(budget>0?(budget--,tileAt(seed,L,ti,tj,true,mode)):null)
  if(!t){missed++;continue}
  got.push(t)
 }
 if(!got.length)return missed
 const a=o.alpha??1
 c.save()
 if(a!==1)c.globalAlpha*=a
 for(const t of got){
  // clipped back to the tile: the half-texel the canvas clamps rather than interpolates lies outside
  c.save();c.beginPath();c.rect(t.x0,t.y0,span,span);c.clip()
  c.drawImage(t.img,t.x0-cell/2,t.y0-cell/2,span+cell,span+cell)
  c.restore()
 }
 if(o.contour){
  c.lineCap='round';c.lineJoin='round'
  c.strokeStyle='rgba(27,36,52,.30)';c.lineWidth=Math.max(span/900,1.1/px)
  for(const t of got){c.save();c.translate(t.x0,t.y0);c.stroke(linesOf(t,L));c.restore()}
 }
 c.restore()
 return missed
}
// ---------------------------------------------------------------- reading it on the HUD
// The player's own height, and how steeply the ground tips along the way they are facing. Three
// height() calls - about 9 microseconds - so it can be worked out fresh every time the minimap draws
// rather than cached into something that then has to be invalidated.
export function gradeAt(seed,x,y,a,reach=11){
 const dx=Math.sin(a)*reach,dy=Math.cos(a)*reach
 const h=height(seed,x,y)
 return {h,grade:(height(seed,x+dx,y+dy)-height(seed,x-dx,y-dy))/(2*reach)}
}
// The elevation badge in the corner of the minimap: how high you are, in the ramp's own colour, and
// a chevron when the ground under you is doing something. Small on purpose - the minimap is looked at
// for a fraction of a second, and a number nobody can read in that time is clutter with a cost.
export function reliefChip(c,seed,p,sz){
 const {h,grade}=gradeAt(seed,p.x,p.y,p.a)
 const txt=Math.round(h)+' m'
 const up=grade>.015,down=grade<-.015
 const hh=sz*.118,w=sz*(up||down?.37:.31),x=sz/2-w/2,y=sz*.072
 c.save()
 c.fillStyle='#17253be8';c.strokeStyle='#0c1526';c.lineWidth=sz*.0095
 c.beginPath();c.roundRect(x,y,w,hh,hh/2);c.fill();c.stroke()
 // a swatch in the colour this height has on the map, so the badge teaches the ramp rather than
 // just reporting a number. A SQUARE, because the chevron on the other end is a triangle and two
 // triangles a centimetre apart are one glance wasted working out which is which.
 const r=hh*.27
 c.fillStyle=tintSolid(h)
 c.beginPath();c.roundRect(x+hh*.30-r,y+hh*.52-r,r*2,r*2,r*.45);c.fill()
 c.strokeStyle='#0c1526';c.lineWidth=sz*.006;c.stroke()
 c.font='800 '+(sz*.082).toFixed(1)+'px Mont,system-ui,sans-serif'
 c.textAlign='left';c.textBaseline='middle'
 c.fillStyle='#fffdf6';c.fillText(txt,x+hh*.66,y+hh*.55)
 if(up||down){
  const ax=x+w-hh*.42,ay=y+hh*.52,q=hh*.24,s2=up?-1:1
  c.fillStyle=up?'#ffcf4d':'#7fd4ff'
  c.beginPath();c.moveTo(ax,ay+s2*q*1.25);c.lineTo(ax-q,ay-s2*q*.75);c.lineTo(ax+q,ay-s2*q*.75);c.closePath();c.fill()
  c.strokeStyle='#0c1526';c.lineWidth=sz*.006;c.lineJoin='round';c.stroke()
 }
 c.restore()
}
// The colour ramp with its numbers, for the big map: without it the tint is decoration, and with it
// the player can read a height off the map.
export function reliefLegend(c,x,y,w,h,r=1){
 const marks=[0,20,60,150,400]
 c.save()
 c.fillStyle='#16233acc';c.strokeStyle='#0e1828';c.lineWidth=2*r
 c.beginPath();c.roundRect(x,y,w,h,8*r);c.fill();c.stroke()
 const bx=x+11*r,bw=15*r,by=y+24*r,bh=h-36*r
 for(let i=0;i<=40;i++){
  const q=i/40,hh=RELIEF.fall*q/(1-Math.min(.98,q))
  c.fillStyle=tintSolid(hh)
  c.fillRect(bx,by+bh-(i+1)*bh/40,bw,bh/40+1)
 }
 c.strokeStyle='#0e1828';c.lineWidth=1.5*r;c.strokeRect(bx,by,bw,bh)
 c.font='600 '+(11*r).toFixed(0)+'px Mont,system-ui,sans-serif';c.textBaseline='middle';c.textAlign='left'
 c.fillStyle='#e8eef6'
 for(const m of marks){
  const q=rise(m),ty=by+bh-q*bh
  c.fillRect(bx+bw,ty-.75*r,4*r,1.5*r)
  c.fillText(m+' m',bx+bw+7*r,ty)
 }
 c.textAlign='center';c.font='700 '+(10*r).toFixed(0)+'px Mont,system-ui,sans-serif'
 c.fillStyle='#b9c6d6';c.fillText('HEIGHT',x+w/2,y+11*r)
 c.restore()
}
