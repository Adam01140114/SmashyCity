import {FX_POOL} from './dynamics.js'   // one number for the pool and the mesh that draws it
import {BLAST_POOL,cubeK,cubeBudget,shardAt,TRAIL_N,TRAIL_GAP} from './blast.js'
import {masonry} from './hills.js'
import {groundCover} from './groundcover.js'
import {ridgeI} from './outdoors.js'
import {bases,openAt} from './shops.js'
import {project} from './alignment.js'
import * as northCoast from './scenic.js'
import {architecture,streetDetail} from './civic.js'
import {divide as inRange,surface as rangeSurface} from './divide.js'
import {habitat} from "./earth.js"
// How far you can see. Past FOG_FAR the world is pure fog colour, which is to say gone - so it is
// also the line a car has to be born beyond, or the player watches it arrive out of nothing. Robert:
// "i never wanna see cars spawning out of thin air right in front of me, that takes away from the
// realism". He was right and it was not subtle: traffic was spawning at 117 m, half a fog's depth
// inside where he could see, and being recycled at 198 m, which is further out than it was born.
export const FOG_NEAR=74,FOG_FAR=165
// The distant relief's grid: 80 spans of 16 m, so 81x81 samples 1,280 m across, 640 m from its centre.
const FAR_N=80
// On foot, in 3D: the camera behind your fighter's shoulder, mouse to look and aim anywhere, WASD the way you face
// (the feel of Bogo GTA's on-foot camera: 4.4 m back, 1.25 m to the right, pivot 1.9 m up, pitch -1.1..0.85).
// The city is the same one city/scene.js draws: its buildings, props, cars and ground come from the very same model
// code (models.js) through Mesher, a 3D stand-in for Model's canvas - each box() becomes a box, each poly() a fan.
// Unlit colours with the 2D renderer's own face shading (top, x sides .66, y sides .84), so it looks like the city.
// One WebGL canvas over the 2D one; a view on foot is drawn into its part of it (split screen: each its own).
// Coordinates: the game's (x, y, z up) are three's (x, z, -y); a heading a (forward (sin a, cos a)) is rotation.y -a.
import {ride} from './sky.js'
import {gateAngle,elevation} from './underground.js'
import {facade} from './nightlife.js'
// WHERE A BUILDING STANDS is city/inside.js's answer, not a second copy of it here: the mesh sets the
// floor and the door, the threshold and the stoop are placed off the same pair. (inside.js imports only
// terrain.js, so this is not a cycle.) FLATTOP comes from there too, so the set of flat-topped things
// that do NOT stand level on a foundation is one list.
import {footing,FLATTOP} from './inside.js'
import {locator} from './locator.js'
// The two see-through knobs (city/tune.js TUNE.seeThroughFloor / seeThroughMin). Read where they are
// used, every frame, so a slider moves the picture without a rebuild - they change how the world is
// DRAWN and generate nothing, which is what TUNE_KIND calls a 'view' knob.
import {TUNE} from './tune.js'
import {Rubber} from './rubber.js'
import {Horizon} from './horizon.js'
import {SNOW_GLSL,ROCK_GLSL} from './alpine.js'
import {Streets} from './streets.js'
import {Model,U,V,big,prop,siren,sails,drawnTop,drawnSpread} from './models.js'
import {lavaGlow,poolGlow} from './lavabank.js'
// a cracked windscreen's web of cracks (drawn once), laid over the glass of a car that's been shot
let crackTex=null
const cracks=()=>crackTex||(crackTex=(()=>{const el=document.createElement('canvas');el.width=el.height=128;const c=el.getContext('2d');c.strokeStyle='rgba(240,250,255,.95)';c.lineWidth=2.2
 for(let k=0;k<11;k++){const a=k*.57+Math.sin(k)*.3,r=40+(k%3)*18;c.beginPath();c.moveTo(64,64);c.lineTo(64+Math.cos(a)*r*.5,64+Math.sin(a)*r*.5+3);c.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r);c.stroke()}
 for(const r of [14,30]){c.beginPath();for(let k=0;k<=12;k++){const a=k/12*6.283;c.lineTo(64+Math.cos(a)*r*(1+.2*Math.sin(k*3)),64+Math.sin(a)*r)}c.stroke()}
 return new window.THREE.CanvasTexture(el)})())
import {ground} from './ground.js'
import {fighter,pose,officer,k9,swimPose,unswim} from './crew.js'
import {B as CHUNK,zone,biomeAt,ocean,OCEAN} from './world.js'
import {swellAmp,swellAt,CHOP,CHOP_BASE,CHOP_GAIN,LAVA_SWELL,LAVA_PLATE,LAVA_LIFT,LAVA_TILT,LAVA_CLOCK,ICE_SWELL,ICE_RIDGE,ICE_RIDGE_BAND,LAVA_BASE,edgeField,glf,LAVA_ZONES,ICE_ZONES,waveGLSL} from './swell.js'
import {reefNear,fishNear,REEF_DEPTH} from './sea.js'   // what is under the water when you dive
import {blocked,fogFade,blockerReach} from './occlude.js'
import {light} from './roads.js'
import {grid,ground as groundAt,height,TERRAIN} from './terrain.js'
import {followCar,suspension} from './feel.js'
import {wreckOf,wreckTag} from './wreck.js'
import {reflection,coat,common,roadLight,lighting,sunDiffuse,sunlit} from './finish.js'
import {cockpit} from './cockpit.js'
import {eyeBack} from './eyeline.js'
import {stuntFrame,cineEye,stuntBack,stuntOrtho,stuntOrthoOn,stuntBlend} from './stuntcam.js'
const T=window.THREE,T3=T,TAU=Math.PI*2
export const PMIN=-1.1,PMAX=.85,LOOK=.0022
const lin=new Map,DEBUG_T=new URLSearchParams(location.search).get('terrain')==='debug'
// HOW MUCH FURTHER THAN R A VIEW ASKS FOR A CHUNK, and the one formula both of sync()'s tests use.
// An expressway or mountain-pass deck is wanted further out than ordinary ground - you see the road
// running away ahead of you - and so is anything dead ahead of a camera with a heading of its own (the
// chase and on-foot views pass the body itself as their focus; the flat driving view passes a camera
// centre with no heading, so its front term is zero there).
//
// IT IS ONE FUNCTION BECAUSE IT USED TO BE TWO NUMBERS. sync() wanted a pass chunk out to R+65 while
// the drop loop under it kept chunks only to max(R,viewReach)+45 - 215 m against 195 - so every pass
// deck in that 20 m band was built and thrown away once a frame, for ever.
//
// WHY ONLY IN SPLIT SCREEN, which is not where you would first look. `want` is per view and the drop
// loop only ever considers chunks the view BEING DRAWN does not want. With one view, everything that
// has been built is in that view's want, so the drop loop never looks at any of it and the mismatch
// is unreachable - one player parked at (-360,1080) builds chunk -5,19 once and keeps it, with the
// same two radii. Put a second player 815 m away and view 1's want excludes what view 0 just built,
// so the drop loop does look at it, and the keep test is the only thing between it and the bin.
// Measured on seed 413: chunks -5,19 / 1,13 / -5,25 built 323, 323 and 317 times in six seconds -
// 1.9 s of CPU out of 6, for three chunks nobody had moved. Four players standing TOGETHER do not
// show it either, because every view wants the same chunks.
//
// Ordinary chunks were safe in the flat driving view, whose focus is a camera centre with no heading
// and so wants only to R; the chase and on-foot views pass the body itself, so the front term takes
// their want radius to R+72 and exposes anything dead ahead. The keep test covers both now.
// tools/splitcost.mjs holds it shut.
const overR=(b,dx,dy,heading,d)=>(b.pass!=null?65:0)
 +(heading==null?0:72*Math.max(0,dx*Math.sin(heading)+dy*Math.cos(heading))/Math.max(1,d))
function col(hex){let c=lin.get(hex);if(!c){const k=new T.Color();k.setStyle(hex.length>7?hex.slice(0,7):hex);k.convertSRGBToLinear();c=[k.r,k.g,k.b];lin.set(hex,c)}return c}
const shadeOf=(c,k)=>[c[0]*k,c[1]*k,c[2]*k]
// ---------------------------------------------------------------- Model's calls, into triangles
export class Mesher extends Model{
 constructor(){super(null,.666);this.P=[];this.C=[];this.ox=0;this.oy=0;this.oz=0}
 pose(a,pitch=0,lean=0){super.pose(a,pitch,lean);this.ca=Math.cos(a);this.sa=Math.sin(a);this.ang=a}
 at(x,y,z){return [this.ox+x*this.ca+y*this.sa,this.oz+z,-(this.oy-x*this.sa+y*this.ca)]}
 tri(a,b,c,k){this.P.push(...a,...b,...c);for(let i=0;i<3;i++)this.C.push(k[0],k[1],k[2])}
 quad(a,b,c,d,k){this.tri(a,b,c,k);this.tri(a,c,d,k)}
 // drawBox, not box: Model.box is the one door every box goes through and it is where a destroyed
 // vehicle is folded, slumped and charred (city/wreck.js). Rename this back to `box` and the 3D view
 // - the view the game ships in - silently stops wrecking anything.
 drawBox(x,y,z,w,l,h,color){
  if(!color||w<=0||l<=0)return
  const k=col(color),x0=x-w/2,x1=x+w/2,y0=y-l/2,y1=y+l/2,z1=z+Math.max(h,.001),p=(a,b,c)=>this.at(a,b,c)
  this.quad(p(x0,y0,z1),p(x1,y0,z1),p(x1,y1,z1),p(x0,y1,z1),k)
  if(h>.002){
   const xs=shadeOf(k,.66),ys=shadeOf(k,.84)
   this.quad(p(x1,y0,z),p(x1,y1,z),p(x1,y1,z1),p(x1,y0,z1),xs);this.quad(p(x0,y1,z),p(x0,y0,z),p(x0,y0,z1),p(x0,y1,z1),xs)
   this.quad(p(x0,y0,z),p(x1,y0,z),p(x1,y0,z1),p(x0,y0,z1),ys);this.quad(p(x1,y1,z),p(x0,y1,z),p(x0,y1,z1),p(x1,y1,z1),ys)
  }
 }
 poly(color,...pts){const k=col(color),v=[];for(let i=0;i<pts.length;i+=3)v.push(this.at(pts[i],pts[i+1],pts[i+2]));for(let i=1;i+1<v.length;i++)this.tri(v[0],v[i],v[i+1],k)}
 drawLine(color,w,x,y,z,a,b,d){
  // a thin upright ribbon between the two points (drawLine, not line: see drawBox above)
  const k=col(color),p=this.at(x,y,z),q=this.at(a,b,d),hw=Math.max(.03,w/2)
  this.quad([p[0],p[1]-hw,p[2]],[q[0],q[1]-hw,q[2]],[q[0],q[1]+hw,q[2]],[p[0],p[1]+hw,p[2]],k)
 }
 // (text - signs, a police car's number: kept to be made into textured planes, Third.textMesh)
 text(txt,x,y,z,size,col,width,flat=false){(this.texts||(this.texts=[])).push({txt,size,col,width,flat,p:this.at(x,y,z),back:y>0,ang:this.ang||0})}
 geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('color',new T.Float32BufferAttribute(this.C,3))
  this.P=[];this.C=[];return g
 }
}
// the 2D view's glows (scene.js lights): a soft round spot in a colour, as a texture
const GLOWS={lamp:'#ffc46a',red:'#ff253b',blue:'#007bff',gold:'#ffbb26',black:'#302439',green:'#2bff6a'},glowTex={}
function glowOf(key){
 if(glowTex[key])return glowTex[key]
 const el=document.createElement('canvas');el.width=el.height=96;const c=el.getContext('2d'),r=c.createRadialGradient(48,48,0,48,48,48),k=GLOWS[key]
 r.addColorStop(0,k+'ee');r.addColorStop(.28,k+'8a');r.addColorStop(1,k+'00');c.fillStyle=r;c.fillRect(0,0,96,96)
 const t=new T.CanvasTexture(el);t.encoding=T.sRGBEncoding;return glowTex[key]=t
}
// A UNIT CUBE THAT LOOKS LIKE EVERY OTHER CUBE IN THIS WORLD, for the explosion mesh.
//
// This is the whole of what was missing from our fireball. The generic particle mesh is a
// MeshBasicMaterial with ONE flat colour per instance, so a box drawn in it has no corners: all six
// faces come out the same value and what you see is a silhouette. Photograph one and it reads as a
// paper shard, which is exactly what ours read as beside the Smashy Road screenshots.
//
// Mesher.drawBox shades a box's faces by baking the factor into the VERTEX COLOURS - top full, the
// x faces .66, the y faces .84 - and that is why every building, car and tree in the game reads as
// blocks. The same factors are baked in here, once, into a geometry that is then instanced: r128
// multiplies the vertex colour by the instance colour (measured, not assumed), so one geometry and
// one material give every cube its own flat colour AND the world's face shading, in one draw call
// for every explosion on screen at once.
//
// The bottom face is .42: Mesher never draws one, because its boxes stand on the ground. These fly.
const CUBE_SHADE={px:.66,nx:.66,py:1,ny:.42,pz:.84,nz:.84}
function shadedCubeGeo(T){
 const h=.5, F=[
  ['px',[h,-h,h],[h,-h,-h],[h,h,-h],[h,h,h]],
  ['nx',[-h,-h,-h],[-h,-h,h],[-h,h,h],[-h,h,-h]],
  ['py',[-h,h,h],[h,h,h],[h,h,-h],[-h,h,-h]],
  ['ny',[-h,-h,-h],[h,-h,-h],[h,-h,h],[-h,-h,h]],
  ['pz',[-h,-h,h],[h,-h,h],[h,h,h],[-h,h,h]],
  ['nz',[h,-h,-h],[-h,-h,-h],[-h,h,-h],[h,h,-h]]]
 const P=[],C=[]
 for(const [face,a,b,c,d] of F){
  const k=CUBE_SHADE[face]
  for(const v of [a,b,c,a,c,d]){P.push(v[0],v[1],v[2]);C.push(k,k,k)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3))
 g.setAttribute('color',new T.Float32BufferAttribute(C,3))
 return g
}
// ONE UNIT PLANE, LYING FLAT, FOR EVERY GLOW AND EVERY CAR SHADOW IN THE GAME.
//
// This used to be `new T.PlaneGeometry(1,1)` per call, and it is called five times for every car mesh
// (the shadow, the soft spot, the two police glows and the brake glow) plus twice more per chunk. Car
// meshes are rebuilt constantly as traffic changes, so over two minutes of driving the instrument
// counted 4,848 of these created and NOT ONE disposed - by a distance the largest single source of
// leaked geometry in the game, and the reason a phone discards the tab and appears to reload at random.
//
// They were all identical. Every one is a 1x1 plane laid flat, scaled per instance through the mesh's
// own `scale`, so there was never anything to vary: one geometry does for all of them. Sharing it is
// better than disposing them - nothing is allocated, so nothing can be forgotten.
//
// It is built on first use rather than at module load because `T` is `window.THREE`, and this module
// is imported before the page has necessarily finished running the three.js script tag.
// DO NOT dispose this: it belongs to every glow at once. The car eviction knows, and disposes only
// what is marked as a mesh's own.
let GLOW_GEO=null
const glowGeo=()=>GLOW_GEO||(GLOW_GEO=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2))
// a flat glow lying on the ground (under a car, a building; police lights; brake lights)
// The MATERIAL is per instance - opacity and map differ, and some of them are faded per frame - so it
// is marked `ownMat` for the eviction to dispose.
const flatGlow=(key,opacity)=>{
 const m=new T.Mesh(glowGeo(),new T.MeshBasicMaterial({map:glowOf(key),transparent:true,opacity,depthWrite:false}))
 m.userData.ownMat=true
 return m
}
// a see-through material blended over what's there without lowering the canvas's own alpha (the 3D canvas is over the
// 2D one: an alpha under 1 lets that show through - waterOf)
const keepAlpha=m=>Object.assign(m,{blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
// the far relief's colours (far): water, then each kind of place, the streets round a chunk's edge darker
// things whose drawn canopy is far wider than the box the item claims
// How many things between the camera and your car can be faded at once, and how much of one is taken
// away. Both were tuned for a STREET - a building, a sign, a van - and both are why Robert reported
// twice that trees do not go transparent: in a wood there are a dozen trunks in the way, not four,
// and at .58 the four that did fade still drew 42% of themselves. uOccK is a dither threshold, so .9
// leaves a tenth of the tree: you can see it is there and see straight through it.
const OCCLUDERS=8, OCC_FADE=.9
// HOW FAR TOWARD THE CAMERA THE SEE-THROUGH HOLE REACHES, in metres. hidden() decides the hole is needed
// by walking the ground 42 m toward the camera and asking the world for boxes within about 48 m - but the
// shader then cut a cylinder of the whole scene's depth, so in a canyon it stippled out a wall a hundred
// metres off that nothing had ever tested. Cut only as far as the test actually looked.
const CUT_REACH=50
// HOW MUCH SKY THE CHASE CAMERA KEEPS BETWEEN ITSELF AND THE GROUND, in metres: the line from the car to
// the eye must clear the terrain by this much or the eye is lifted until it does.
const GROUND_CLEAR=1.1, LIFT_MAX=6
// HOW MANY THINGS CAN STAND IN THE HEADLIGHTS at once, and how far down the beam they are looked for.
// The ground shader paints the pool of light from a handful of numbers and knows nothing of the world,
// so the pool lay flat across kerbs, fences and walls as if none of them were there. These are the
// boxes handed to it; ten is past the point where another one changes a frame, because a shadow that
// far out is already inside the light's own falloff.
const BEAM_BLOCKERS=10, BEAM_REACH=34
// The slots are written out rather than walked with a loop, for the same reason the cutaway's
// occluders are: a loop index into a uniform array is a constant-index-expression that GLSL ES 1.0
// only barely allows, and drivers differ on it. Constant indices work everywhere.
const BEAM_SHADOW=Array.from({length:BEAM_BLOCKERS},(_,i)=>
 '      if(uBlockN>'+i+'.5)sh=max(sh,beamBlock(uBlockXZ['+i+'].x,uBlockXZ['+i+'].y,uBlockXZ['+i+'].z,uBlockXZ['+i+'].w,uBlockY['+i+'].x,uBlockY['+i+'].y,uBeam.x,uBeam.y,uBeam.z,rel.x,rel.y,rel.z));').join('\n')
// The far relief's triangle list depends on the grid size and on nothing else, so it is the same
// list on every rebuild and in every view. Built once for the life of the page. Each geometry gets
// its own BufferAttribute over the one array: three.js keys a GPU buffer on the attribute object, so
// two views sharing one attribute would share one buffer and disposing either would free it for both.
let farIdxArr=null,farIdxN=0
function farIndex(N,W){
 if(farIdxArr&&farIdxN===N)return farIdxArr
 const q=new Uint16Array(N*N*6);let p=0
 for(let a=0;a<N;a++)for(let k=0;k<N;k++){const i=a*W+k;q[p++]=i;q[p++]=i+1;q[p++]=i+W+1;q[p++]=i;q[p++]=i+W+1;q[p++]=i+W}
 farIdxN=N;return farIdxArr=q
}
const FAR_WATER=new Set(['The Sound','Bluewater Bay','Lake','Open ocean','Grand canal','Canal town','River','Frozen river','Frozen lake','Oasis','Chocolate river','Lava river'])
function farColour(seed,z,i,j,edge){
 if(z==='Open ocean'||z==='The Sound')return edge?'#e8d29a':'#2fa0cf'
 if(z==='Breakwater')return edge?'#6c6e7b':'#86b664'
 if(z==='Lava river')return '#ff6a2a'
 if(z==='Chocolate river')return '#7a4a2a'
 if(z==='Frozen lake'||z==='Frozen river')return '#cfe8f2'
 if(FAR_WATER.has(z))return edge?'#6b7080':'#3fb3d6'
 if(edge)return '#6c6e7b'
 const bio=biomeAt(seed,i,j)
 return {desert:'#e9c98f',snow:'#eef3f7',volcano:'#5a4646',candy:'#f2b2cf',military:'#8a9070',medieval:'#7fae5f',windmill:'#9ccf6a',bamboo:'#4f8f4e'}[bio]||(['Orchards','Pine forest','The Heights','Fields'].includes(z)?'#6fae5a':z==='Dry lake'||z==='Airport'?'#d8c08a':'#9aa0ab')
}
// (buildings whose windows light up at night: lights)
const BUILT=new Set(['house','shop','diner','office','depot','tudor','cabin','ginger','farmhouse','lodge','gable','saloon','barracks','policehq','firehall','hospital','school','skyscraper','mart','terminal','teaHouse'])
const UP=['guard','pier','gantry','pylon','roofdoor','troof','tportal','arch','crail']
// ---------------------------------------------------------------- the view
export class Third{
 constructor(host){
  // (right after the 2D canvas: the HUD, the crosshair and the radar stay on top of it)
  this.canvas=document.createElement('canvas');this.canvas.id='road3d';(host.querySelector('#road')||host).after(this.canvas)
  // (and over it, for the driving view: the 2D view's screen effects - falling snow, the red flash of a hit)
  this.over=document.createElement('canvas');this.over.id='over3d';this.canvas.after(this.over);this.overC=this.over.getContext('2d')
  // (the light and the weather - sky.js: a colour multiplied over the view (the time of day, rain), the lights at
  //  night over that, adding light, and the veil of fog or lightning over the lot: atmos, lights)
  const layer=(tag,id)=>{const el=document.createElement(tag);el.id=id;el.className='sky3d';return el}
  this.gradeEl=layer('div','grade3d');this.veilEl=layer('div','veil3d');this.glow=layer('canvas','glow3d');this.glowC=this.glow.getContext('2d')
  this.gradeEl.hidden=this.veilEl.hidden=this.glow.hidden=true
  // THE VEIL GOES OVER THE GLOWS, and the order of these three arguments is the whole of it: a later
  // sibling with no z-index paints on top of an earlier one. This read `(gradeEl, veilEl, glow)` and
  // so put the lights ABOVE the wash that puts fog over the picture - the veil washed the city and
  // could not touch the lamps standing in it. That is the third and last fault in Robert's "when its
  // foggy the headlights just start to appear through solid objects", after the missing fog fade and
  // the short blocker list (city/occlude.js). Everything else in the view is behind the veil, so a
  // light has to be behind it too.
  //
  // It costs the DAYTIME case most and the night almost nothing, which is the case that was wrong:
  // `#glow3d` is `mix-blend-mode:screen`, and a screen layer has little headroom left over a
  // near-white fog bank and plenty over a dark street. In CLEAR weather it costs exactly nothing,
  // because `atmos()` leaves the veil transparent when there is no fog. Measured in tools/lightwall.mjs
  // from the compositing arithmetic, and in the game with tools/abshot.mjs --lift.
  this.canvas.after(this.gradeEl,this.glow,this.veilEl)
  // MULTISAMPLING IS A PHONE'S MOST EXPENSIVE SETTING AND IT WAS ON EVERYWHERE. `antialias:true`
  // gets a 4x multisampled framebuffer (measured: SAMPLES = 4 in this build), so every pixel of the
  // view carries four depth and colour samples and is resolved down at the end of the frame. On a
  // desktop that is close to free. On a phone it is not: the canvas there is innerWidth x min(dpr,
  // 1.6) - on a landscape 844x390 screen that is 1350x624, 843,000 pixels, 3.4 million samples - and
  // the fragment shader this file compiles is a long one, with two `discard`s in it that stop the
  // tile hardware from rejecting hidden pixels early.
  //
  // So: multisampling where the pixels are cheap, and none where the device is a phone. The test is
  // the same one city/main.js uses for `isTouch` - a coarse pointer that cannot hover - or a screen
  // of 2.5 device pixels or more, which is a phone (3) rather than a Retina laptop (2). Robert's Mac
  // keeps its multisampling; it is pinned to the refresh rate with the main thread 56-68% idle and
  // has nothing to gain from losing it. `stencil` is asked for and never used - nothing in this game
  // draws a stencil - and it costs a second buffer the size of the view.
  //
  // HONESTLY STATED: this Mac cannot measure what it buys. CPU throttling slows the renderer's main
  // thread and leaves the GPU alone, so no configuration reachable here is fill-rate bound; see
  // PERFORMANCE.md. What CAN be said from here is that it is four samples a pixel that a phone is
  // paying for and nothing in the picture needs, because the pixels are already smaller than the
  // thing being smoothed.
  // `?aa=1` forces it back on and `?aa=0` forces it off, on any device, because this is a thing you
  // have to SEE to judge and Robert judges it on his own phone. It belongs in the dev menu beside the
  // other sliders - `TUNE` in city/tune.js is where those live - and cannot go there from here,
  // because a WebGL context's sample count is fixed when the context is made and TUNE is another
  // agent's file today. The key to add is `antialias: 'auto' | 'on' | 'off'`, read here instead of
  // the test below; it needs a page reload to take effect and the menu has to say so.
  const aa=new URLSearchParams(location.search).get('aa')
  const phone=aa!=null?aa==='0'
   :(window.devicePixelRatio||1)>=2.5
   ||(matchMedia('(pointer:coarse) and (hover:none)').matches&&(navigator.maxTouchPoints||0)>0)
  this.phone=phone
  this.gl=new T.WebGLRenderer({canvas:this.canvas,antialias:!phone,alpha:true,stencil:false});this.gl.outputEncoding=T.sRGBEncoding
  this.gl.setClearColor(0,0);this.gl.autoClear=false
  this.scene=new T.Scene();this.scene.fog=new T.Fog(0xbfe3f2,FOG_NEAR,FOG_FAR)
  // AND THE SCENE ITSELF NEVER MOVES - which is not a tidy-up, it is the thing that makes every
  // other "this does not move" in this file mean anything.
  //
  // three.js walks the graph with a `force` flag: an object whose `matrixAutoUpdate` is on
  // recomposes its local matrix, and composing a matrix SETS matrixWorldNeedsUpdate, which turns
  // `force` on for the whole subtree below it. The Scene is the root and had its flag on, so every
  // frame it recomposed an identity matrix and forced all 698 objects under it to recompute their
  // world matrices whatever their own flags said. Freezing the 301 static objects of the chunk
  // meshes moved `updateMatrixWorld` from 5.3% of all CPU to 5.5% - that is, not at all - and this
  // one line is why: the work being skipped was the compose, and the multiply underneath it was
  // being forced from above regardless. A scene graph has one root and a flag on it is a flag on
  // everything.
  this.scene.matrixAutoUpdate=false
  this.scene.updateMatrixWorld(true)
  this.scene.add(new T.HemisphereLight(0xfff6e4,0x6a7890,1.05))
  const sun=new T.DirectionalLight(0xffffff,.9);sun.position.set(-30,60,40);this.scene.add(sun)
  this.neon=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  this.neon.visible=false
  this.flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  // the world's things (not cars, not the ground) in a material that can be cut away: in the driving view, whatever
  // stands between the camera and you - within uCut metres of the line to you, above knee height - is dithered out
  // (the 2D view fades tall sprites in front of you the same way)
  this.cut={uGold:{value:0},uCover:{value:0},uHaze:{value:new T.Vector3},uMist:{value:0},uWind:{value:0},uBeam:{value:new T.Vector3},uAxis:{value:new T.Vector2},uLight:{value:0},uBasin:{value:new T.Vector3},uPool:{value:0},uWet:{value:0},uFocus:{value:new T.Vector3},uToCam:{value:new T.Vector3(0,1,0)},uCut:{value:0},uReach:{value:CUT_REACH},uFloor:{value:TUNE.seeThroughFloor},
   uOccN:{value:0},uOccK:{value:0},
   uOccXZ:{value:Array.from({length:8},()=>new T.Vector4)},
   uOccY:{value:Array.from({length:8},()=>new T.Vector2)},
   // what stands in the headlights (beamBoxes below): footprint in the scene's x/z, and the bottom
   // and top of the box in the scene's y, on the same datum as uBeam
   uBlockN:{value:0},
   uBlockXZ:{value:Array.from({length:BEAM_BLOCKERS},()=>new T.Vector4)},
   uBlockY:{value:Array.from({length:BEAM_BLOCKERS},()=>new T.Vector2)}}
  this.env=reflection(T)
  Object.assign(this.cut,this.env.uniforms)
  this.coated=this.flat.clone()
  if(this.gl.capabilities.isWebGL2)coat(this.coated,this.cut)
  // Bikes, boats and helicopters are drawn with the plain flat material and had no shader at all, so the
  // sun did nothing to them while every car and building around them was lit. They get the same rule.
  // `flat` itself is left alone: it also carries the pickups and the loose debris, which are their own
  // decision rather than something to sweep along with this.
  this.litFlat=this.flat.clone()
  if(this.gl.capabilities.isWebGL2)sunlit(this.litFlat,this.cut)
  this.itemMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  // (the ground too: a hillside, a mountain over a tunnel - mountain.js - between you and the camera)
  // (the ground only where it rises well over you - uLift 2.5 m - not the ground you're driving on or just over)
  this.cutaway=mat=>{mat.onBeforeCompile=sh=>this.cutShader(sh,2.5);mat.customProgramCacheKey=()=>'cut-ground';return mat}
  this.itemMat.onBeforeCompile=sh=>this.cutShader(sh,-.4)
  this.cutShader=(sh,lift)=>{
   Object.assign(sh.uniforms,this.cut,{uLift:{value:lift}})
   // The ground carries how steep it is per vertex, worked out where the mesh is built from the very
   // heights the cars drive on. The world's things have no such attribute, so only the ground declares it.
   const grade=lift>0?'\nattribute float grade;varying float vGrade;':''
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWorld;'+grade)
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;'+(lift>0?'\nvGrade=grade;':''))
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWorld;'+(lift>0?'varying float vGrade;':'')+'uniform vec3 uFocus;uniform vec3 uToCam;uniform float uCut;uniform float uReach;uniform float uLift;uniform float uFloor;uniform float uOccN;uniform float uOccK;uniform vec4 uOccXZ['+OCCLUDERS+'];uniform vec2 uOccY['+OCCLUDERS+'];\n#define IN_OCC(q,yr) (vWorld.x>q.x&&vWorld.x<q.y&&vWorld.z>q.z&&vWorld.z<q.w&&vWorld.y>max(yr.x+.35,uFocus.y+uFloor)&&vWorld.y<yr.y+.4)')
     // THE CORRIDOR IS A WEDGE, NOT A WALL. uCut is a vertical-walled corridor running from you to
     // the camera, and everything in it above uLift used to go - all the way up, for fifty metres.
     // But the camera is UP as well as back, so what can hide you at `al` metres along that corridor
     // is only what stands near the line of sight there. A bank three metres high forty metres away,
     // with the sight line thirty-six metres over it, never hid anything, and stippling it out is the
     // same mistake as the occluder box one layer down: cutting more than the test ever looked at.
     // Measured in the game, that is the difference between a stipple band up the whole screen and a
     // window the size of the car.
     //
     // AIMED AT THE CAR, NOT AT A POINT. uFocus is one point a metre off the ground and the thing you
     // are trying to see is a box a few metres across: the ray to its near-bottom corner runs lower
     // than the ray to uFocus, and a wedge pinned to uFocus alone leaves a shin of hillside standing
     // over exactly that corner - which is how the first attempt at this sliced the nose off the car.
     // So the wedge starts a car-radius lower and a car-radius nearer, and uCut IS that radius: it is
     // worked out from the car's own length in drive(), so a bus and a hatchback each get their own.
     // uToCam is a unit vector, so its y over the length of its xz is the tangent of the elevation,
     // with no new uniform to keep in step.
     //
     // It is also deliberately a trim and never a widening: for the first ten metres the old uLift
     // floor is still the higher of the two and still governs, so close in nothing whatever changes,
     // and nothing below you is holed - the rule the max() in IN_OCC keeps for the boxes.
    .replace('void main() {','void main() {\n if(uCut>0.){vec2 toCam=uToCam.xz;float reach=length(toCam);vec2 d=vWorld.xz-uFocus.xz;bool over=vWorld.y>uFocus.y+uLift;bool hit;if(reach>.12){vec2 dir=toCam/reach;float al=dot(d,dir);hit=al>1.5&&al<uReach&&length(d-dir*al)<uCut;over=over&&vWorld.y>uFocus.y-uCut+max(0.,al-uCut)*(uToCam.y/reach);}else{hit=length(d)<uCut;}if(hit&&over&&(mod(floor(gl_FragCoord.x),2.)+mod(floor(gl_FragCoord.y),2.))>.5)discard;}'
     // THE PORTHOLE KEEPS ITS OWN FLOOR (uLift), and does NOT take the see-through floor the box cut
     // takes. The two cuts answer different questions. The box cut fades a whole building, across the
     // street, and that is where a parked car got eaten for standing in the wrong footprint - the
     // floor belongs there. The porthole is three and a half metres wide and centred on your own car,
     // and it only fires when something genuinely hides you. Raising its floor to 1.6 m leaves a metre
     // of rock around the car at exactly car height: tools/tunnelsight.mjs went red at a tunnel on
     // seed 7 with 32.2% of the car reaching the screen, which is what being stuck in the scenery
     // looks like from the driver's seat. A kerbside car inside this bubble may still flicker; being
     // able to see your own car wins.
     // A whole skyscraper goes see-through, rather than a porthole being punched in it: the boxes that actually
     // hid you came from hidden() above, so any fragment standing inside one of them is dithered away. The 2x2
     // ordered pattern against uOccK lets it come on and off gradually instead of snapping. uLift<1. keeps this
     // to the world's things - the ground shares this shader and must never be holed under a building.
     //
     // AND THE GROUND IS NOT HOLED BY A BOX AT ALL, ABOVE YOU OR BELOW YOU. Robert, with a Canyon
     // screenshot: "why do we get gltichy terrain like this" - a hard-edged region of stipple, a fifth
     // of the frame, over a canyon wall a long way behind him. For a while this read
     //
     //     if(uOccN>.5&&(uLift<1.||vWorld.y>uFocus.y+1.))
     //
     // and the second arm was added for a roof: "Robert, with a screenshot of a helipad: Why is the roof
     // of the building not transparent here?", on the reasoning that "a roof deck is a span, drawn with
     // the GROUND'S material". THAT PREMISE IS NOT TRUE, and it is the whole of this. `cutaway()` - the
     // only thing that compiles this shader with a lift over 1 - is called in exactly one place in this
     // file, groundOf(), on the terrain mesh, and it was already the only one when the arm was written.
     // A roof deck is an item like any other, drawn with itemMat at lift -0.4, and the FIRST arm already
     // fades it. So the second arm never reached a roof. The only surface it could ever reach is the
     // terrain, and what it did there was this:
     //
     //   An occluder's box is a BOUNDING VOLUME of something that is drawn - and for the world's own
     //   things that is harmless, because the thing fills its own box. The ground does not. On seed 413
     //   at 3072,1373, with the car on the floor of the gorge under a canyon bridge, hidden() quite
     //   rightly reports the bridge's arch as being over the car - and its box is 17.2 m by 35.7 m by
     //   26.3 m tall. Every scrap of gorge wall and rim inside that box, from the car's own height up to
     //   35 m, was dithered out: twenty-five metres of hillside, hard-edged at the box, that nothing had
     //   ever tested and that was never between the car and the camera.
     //
     // That is the same fault CUT_REACH above was written for, one layer down - cut only as far as the
     // test actually looked - and for the ground the answer is simpler than a bound, because the ground
     // already HAS its own cut. hidden() tests it separately, by walking the line to the camera (the
     // `for(let s=3;s<=42;s+=3)` loop), and what that earns is the cylinder: uCut, a few metres wide,
     // bounded to CUT_REACH, aimed along that very line. A hillside has no box to fade and never needed
     // one. tools/throughground.mjs photographs the terrain on its own and counts the holes in it.
     //
     // AND NOTHING BELOW YOU IS HOLED AT ALL - the max() against uFocus in IN_OCC above. Robert:
     // "theres a gltich where the road can become transparent even though youre driving on it."
     // The band used to start at the BOX's own base, which is fine while a box is the item's own
     // w by l - a tree trunk, a lamp post. It stopped being fine when the boxes were widened to
     // what each model actually DRAWS (models.js drawnSpread, for the trees that were hiding the
     // car): a crane measures 34.9 m across, a skyway arch 35.2, a signal gantry 12.2, and all
     // three stand on the ground. So their footprint covers a plaza, and every fragment in it from
     // 0.35 m upward - road, kerbs, markings, the lot - was dithered away.
     //
     // A camera above the car cannot be hidden by anything below the car. Starting the band at the
     // car instead of at the box's base costs nothing that was ever doing any work, and the thing
     // the widening was FOR - a canopy over your head - is entirely above it.
     // The four boxes are written out rather than walked with a loop: a loop index into a uniform array is a
     // constant-index-expression that GLSL ES 1.0 only barely allows, and drivers differ on it. Constant
     // indices work everywhere.
     + '\n if(uOccN>.5&&uLift<1.){float bx=mod(floor(gl_FragCoord.x),2.),by=mod(floor(gl_FragCoord.y),2.);'
     + 'float th=bx<.5?(by<.5?.25:.5):(by<.5?.75:1.);'
     + 'if(uOccK>th&&((uOccN>.5&&IN_OCC(uOccXZ[0],uOccY[0]))||(uOccN>1.5&&IN_OCC(uOccXZ[1],uOccY[1]))'
     + '||(uOccN>2.5&&IN_OCC(uOccXZ[2],uOccY[2]))||(uOccN>3.5&&IN_OCC(uOccXZ[3],uOccY[3]))'
     + '||(uOccN>4.5&&IN_OCC(uOccXZ[4],uOccY[4]))||(uOccN>5.5&&IN_OCC(uOccXZ[5],uOccY[5]))'
     + '||(uOccN>6.5&&IN_OCC(uOccXZ[6],uOccY[6]))||(uOccN>7.5&&IN_OCC(uOccXZ[7],uOccY[7]))))discard;}')
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
    ${common}
    uniform vec3 uBasin;
    uniform vec3 uBeam;
    uniform vec2 uAxis;
    uniform float uLight,uWet,uPool,uMist,uWind,uGold,uCover;
    uniform vec3 uHaze;
    uniform float uBlockN;
    uniform vec4 uBlockXZ[${BEAM_BLOCKERS}];
    uniform vec2 uBlockY[${BEAM_BLOCKERS}];
    // HOW BRIGHT THE POOL OF LIGHT IS on the ground: ahead metres down the beam from the lamp, side
    // metres across it, rise metres above it.
    //
    // It used to be a wedge with a flat top and a smoothstep for a rim - full brightness right across
    // the middle, then nothing over a metre and a bit. A flat top with a rim is a SHAPE, and a shape
    // is what Robert saw: "why arent these beams of light transparent? it looks ugly". Light has no
    // rim. This is a bell: brightest on the axis, falling away from there with no edge anywhere in it.
    //
    // PLAIN SCALAR ARITHMETIC ON PURPOSE. tools/beams.mjs lifts these three functions straight out of
    // this file and runs them, which is the only way to measure a shader without a GPU - so keep to
    // floats and to smoothstep, clamp, abs, min, max, exp and sqrt. A vec in here and the check stops
    // being able to read it, and it is written to fail loudly rather than quietly pass when that
    // happens.
    float headBeam(float ahead,float side,float rise){
     float spread=1.4+.33*max(0.,ahead);
     float t=side/spread;
     float across=exp(-2.6*t*t);
     float along=smoothstep(-.5,3.2,ahead)*(1.-smoothstep(3.,42.,ahead));
     float lift=1.-smoothstep(1.1,3.+.11*max(0.,ahead),abs(rise+.6));
     return across*along*lift;
    }
    // How much a surface of brightness lit takes from the beam. Mostly proportional to the surface, so
    // the pool reads as the road being lit rather than as yellow paint laid over it; the small constant
    // is the bounce that lifts even black tarmac. It cannot run away either: the old term reached 1.16
    // on a white road marking, which clips, and a clipped gradient is exactly what draws a hard outline
    // around something that was meant to fade.
    float beamGain(float lit){return .11+.4*(1.-exp(-lit*3.2));}
    // Does the box x0..x1 by z0..z1, standing from yb up to yt, stand between the lamp at (lx,ly,lz)
    // and this fragment (the lamp plus d)? city/occlude.js has ray-tested the 2D glows against exactly
    // this shape on the CPU for a while, which is why a headlight behind a wall stopped showing
    // through it and the pool on the road did not.
    //
    // The answer is not a yes or a no. It is how far the line passes from the box MEASURED ACROSS the
    // beam, in metres, so a line that goes near one gets a share of its shadow and the shadow's own
    // edge comes out soft instead of being a second hard line drawn across the road. That is also
    // what a real penumbra does: it widens with the distance from the thing casting it, because the
    // half metre here is measured at the box and the fragment is further on.
    //
    // (It was the chord - how far the line runs INSIDE the footprint - for about an hour, which reads
    //  the same on a parked car and is wrong on everything thin: a 15 cm fence has 15 cm of chord
    //  however squarely the light hits it, so a fence would have cast a shadow a third as dark as the
    //  wall beside it. How far the line passes from the box does not care how deep the box is.)
    float beamBlock(float x0,float x1,float z0,float z1,float yb,float yt,
                    float lx,float ly,float lz,float dx,float dy,float dz){
     float len2=dx*dx+dz*dz;
     if(len2<1e-4)return 0.;
     float cx=(x0+x1)*.5-lx;
     float cz=(z0+z1)*.5-lz;
     // where the box stands along the line: 0 at the lamp, 1 at the fragment
     float t=(cx*dx+cz*dz)/len2;
     if(t<.02)return 0.;
     if(t>.995)return 0.;
     // how high the light is as it goes by. This is the whole of the kerb question: a lamp .8 m up
     // clears a 15 cm kerb 2 m away and only shades the ground right behind it, which is what a kerb
     // really does - it does not stripe the road to the horizon.
     float h=ly+dy*t;
     if(h>yt)return 0.;
     if(h<yb)return 0.;
     float il=1./sqrt(len2);
     float nx=-dz*il;
     float nz=dx*il;
     float p0=(x0-lx)*nx+(z0-lz)*nz;
     float p1=(x1-lx)*nx+(z0-lz)*nz;
     float p2=(x0-lx)*nx+(z1-lz)*nz;
     float p3=(x1-lx)*nx+(z1-lz)*nz;
     // every corner on one side of the line and it misses by that much; corners either side and the
     // line goes through the box, which is a gap of nothing
     float gap=max(min(min(p0,p1),min(p2,p3)),-max(max(p0,p1),max(p2,p3)));
     return 1.-clamp(gap/.5,0.,1.);
    }`)
    .replace('#include <encodings_fragment>',`
     ${this.gl.capabilities.isWebGL2?lighting:''}
     ${this.gl.capabilities.isWebGL2&&lift<0?`
     vec3 gn=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
     if(!gl_FrontFacing)gn=-gn;
     gl_FragColor.rgb*=${sunDiffuse('gn')};
     `:''}
     ${this.gl.capabilities.isWebGL2&&lift>0?`
     vec3 tn=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
     if(tn.y<0.)tn=-tn;
     vec3 sdir=normalize(uSun);
     gl_FragColor.rgb*=clamp(1.+(dot(tn,sdir)-sdir.y)*.62*(1.-uNight*.8),.46,1.5);
     `:''}
     vec2 drift=vWorld.xz*.032+vec2(uWind*.33,uWind*.08);
     float shade=smoothstep(.24,1.62,sin(drift.x+sin(drift.y))+sin(drift.y*1.36));
     gl_FragColor.rgb*=1.-shade*(.075+.12*uCover);
     gl_FragColor.rgb+=uGold*vec3(.078,.025,.013)*smoothstep(.09,.9,gl_FragColor.r);
     // Warm gaps in the redwood canopy, projected through the moving leaves.
     if(uTier>0. && abs(vWorld.x)<80. && abs(vWorld.z+966.)<92.){
      float gap=sin(vWorld.x*.77+vWorld.y*.47+vWorld.z*.41+uWind*.13)+sin(vWorld.z*.93-vWorld.x*.33+uWind*.09);
      float sunPatch=smoothstep(.87,1.9,gap)*(1.-uCover)*(1.-uNight);
      gl_FragColor.rgb+=sunPatch*vec3(.19,.14,.063);
     }
     vec3 rel=vWorld-uBeam;
     float ahead=dot(rel.xz,uAxis);
     float side=abs(dot(rel.xz,vec2(-uAxis.y,uAxis.x)));
     float beam=headBeam(ahead,side,rel.y);
     // and it stops at what stands in it (beamBoxes below gathers them). Only where there is light to
     // take away: the test is a dozen slab intersections, and most of the screen is not in the beam.
     if(beam>.002&&uBlockN>.5){
      float sh=0.;
${BEAM_SHADOW}
      beam*=1.-.94*sh;
     }
     gl_FragColor.rgb+=uLight*beam*vec3(1.,.91,.64)*vec3(beamGain(gl_FragColor.r),beamGain(gl_FragColor.g),beamGain(gl_FragColor.b));
     ${lift>0?`
     // Steep ground is bare rock, and snow lies over it above the line (city/alpine.js). Rock first:
     // snow settles on the face, not under it.
     ${ROCK_GLSL}
     // vColor carries the slope shading the ground was built with, so the cover is lit the same way the
     // rock under it is instead of going flat white.
     ${SNOW_GLSL}
     if(snow>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.93,.955,.99)*vColor,snow);
     ${roadLight}
     // The same bank profile and width as trailSurface in outdoors.js.
     float riverX=vWorld.x-uBasin.x;
     if(uBasin.y>.001 && riverX>8. && riverX<136. && abs(vWorld.z+223.)<12.){
      float bank=abs(vWorld.z+223.+3.*sin(riverX*.115)+1.4*sin(riverX*.24));
      float edge=3.5+3.2*uBasin.y-bank;
      float foam=1.-smoothstep(.06,.38,abs(edge-.32+.13*sin(riverX*4.+uWind*12.)));
      vec3 flow=mix(vec3(.054,.225,.263),vec3(.24,.32,.27),uBasin.y);
      flow+=vec3(.28,.37,.36)*foam;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,flow,smoothstep(0.,.28,edge)*min(1.,uBasin.y*4.));
     }
     if(riverX>0. && riverX<144. && vWorld.z< -240. && vWorld.z> -432.){
      float soak=vWorld.z> -288.?uBasin.z:uPool;
      float earth=smoothstep(.055,.19,gl_FragColor.r-gl_FragColor.g);
      float rut=sin(vWorld.x*4.+vWorld.z)*sin(vWorld.z*1.8);
      gl_FragColor.rgb*=1.-vec3(.61,.68,.64)*earth*smoothstep(.1,.9,soak+.1*rut);
     }
     if(uWet>.01&&asphalt>.04&&uTier>.5){
      vec2 p=vWorld.xz;
      float pools=sin(p.x*1.7+sin(p.y*1.2))+sin(p.y*.79+p.x*.56)+.34*sin(p.x*4.7+p.y*2.);
      float puddle=smoothstep(2.04-.86*uPool,2.36-.86*uPool,pools)*uPool;
      float rim=pow(1.-abs(normalize(cameraPosition-vWorld).y),3.);
      float streak=pow(max(0.,cos(p.x*.88+sin(p.y*4.)*.09)),14.);
      vec2 viewDir=normalize(cameraPosition.xz-p+vec2(.0001));
      float ripples=.5+.5*sin(dot(p,viewDir)*18.+sin(p.x*7.)+uWind*8.);
      float glint=pow(max(0.,dot(viewDir,vec2(.28,.96))),10.);
      vec3 skyLight=uHaze*.64+vec3(.57,.42,.26)*glint;
      gl_FragColor.rgb=mix(gl_FragColor.rgb*(1.-.19*uWet),skyLight+vec3(.21)*streak,
        rim*(.16*uWet+puddle*(.39+.18*ripples)));
      gl_FragColor.rgb+=beam*uLight*uWet*vec3(.22,.19,.13)*ripples;
     }`:''}
     if(uMist>.02){
      float haze=(1.-exp(-.012*distance(cameraPosition,vWorld)))*(.55+.25*sin(vWorld.z*.09+uWind)+.2*sin(vWorld.x*.13-uWind));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.42,.53,.71),uMist*haze);
     }
     #include <encodings_fragment>`)
  }
  this.sky=new T.Color(0xbfe3f2).convertSRGBToLinear()
  this.sigMat=Object.fromEntries([['red','red'],['amber','gold'],['green','green']].map(([k,c])=>[k,new T.SpriteMaterial({map:glowOf(c),transparent:true,depthWrite:false})]))
  this.chunks=new Map;this.cars=new Map;this.carGeo=new Map;this.fighters=new Map;this.grounds=new Map
  this.m=new Mesher;this.cams=[]
  this.tracers=new T.Group;this.scene.add(this.tracers);this.loose=new T.Group;this.scene.add(this.loose);this.heli=null
  this.shotMat=new T.MeshBasicMaterial({color:0xfff2a8});this.shotGeo=new T.CylinderGeometry(.045,.045,1,5);this.shotGeo.rotateX(Math.PI/2)
  // explosions (city/air.js boom): a few fireballs, kept and reused - an inner hot core and an outer glow each
  this.booms=[];this.boomGeo=new T.SphereGeometry(1,16,10)
 }
 // A camera for split view i, made the first time that view is drawn. It used to be a hard pair, so
 // players three and four drew with `undefined` and the frame threw: how many views there are is
 // decided in main.js, and this is the only version that cannot fall behind it.
 camFor(i){return this.cams[i]||(this.cams[i]=new T.PerspectiveCamera(66,1,.1,300))}
 // the ground's height at (x, y) - city/terrain.js; everything in the 3D view stands on it
 gnd(x,y){return this.seed==null?0:groundAt(this.seed,x,y)}
 resize(w,h){if(this.canvas.width!==w||this.canvas.height!==h){this.gl.setSize(w,h,false)}if(this.over.width!==w||this.over.height!==h){this.over.width=w;this.over.height=h}if(this.glow.width!==w||this.glow.height!==h){this.glow.width=w;this.glow.height=h}}
 clear(){this.reachV=[];this.gl.setScissorTest(false);this.gl.clear(true,true,true);this.overC.clearRect(0,0,this.over.width,this.over.height);this.glowC.clearRect(0,0,this.glow.width,this.glow.height)}
 // the light and the weather this frame (sky.js skyState - main.js works it out): the colour over the view, the veil,
 // the fog's reach
 atmos(st){
  this.st=st
  const lamps=Math.max(st.night,st.air.gold*.42,st.rain*.45)
  this.neon.visible=lamps>.04;this.neon.opacity=lamps*.84
  this.cut.uGold.value=st.air.gold;this.cut.uCover.value=st.air.cover;this.cut.uHaze.value.fromArray(st.air.haze)
  // (each layer only there while it has something to show: blending a whole screen over the view every frame costs,
  //  plain noon nothing)
  const rgb=st.grade.map(v=>Math.round(Math.min(1,v*(1+st.night*(.14+.09*st.rain)))*255)).join(',');if(this.gradeKey!==rgb){this.gradeKey=rgb;this.gradeEl.style.backgroundColor='rgb('+rgb+')';this.gradeEl.hidden=rgb==='255,255,255'}
  const veil=st.flash?'rgba(235,240,255,'+(st.flash*.75).toFixed(2)+')':st.fog>.02?'rgba(222,228,234,'+(st.fog*.3).toFixed(2)+')':'transparent'
  if(this.veilKey!==veil){this.veilKey=veil;this.veilEl.style.backgroundColor=veil;this.veilEl.hidden=veil==='transparent'}
  if(this.shade)this.shade.opacity=.216*(1-.53*st.air.cover-.27*st.night)
  const lit=Math.max(st.night,st.air.gold*.42,(st.fog+st.rain)*.35)>=.04;if(this.glow.hidden===lit)this.glow.hidden=!lit
  // FOG_NEAR / FOG_FAR: where the world starts to wash out and where it is gone entirely. Traffic has
  // to be born past the far one or the player watches it appear (traffic.js SPAWN_NEAR, and
  // tools/popin.mjs, which holds the two files to each other).
  const f=this.scene.fog;f.near=FOG_NEAR-st.fog*48;f.far=FOG_FAR-st.fog*62
 }
 // the lights at night (and in fog and rain, a little): street lamps, windows, cars' headlights and tail lights, the
 // lighthouse - soft glows added over the darkened view where they show (cam: the view's camera), and on wet roads
 // their reflections streaking down under them
 lights(g,view,cam,focus){
  const st=this.st;if(!st||!focus)return
  const k=Math.max(st.night,st.air.gold*.42,(st.fog+st.rain)*.35);if(k<.04)return
  const c=this.glowC,x0=view.x0||0,y0=view.y0||0,w=view.w,h=view.h,P=new T.Vector3,Q=new T.Vector3,wet=st.rain
  c.save();c.beginPath();c.rect(x0,y0,w,h);c.clip();c.globalCompositeOperation='lighter'
  // p[2] is the straight-line distance from the camera - which is what a glow's RADIUS wants, since
  // that is how big the thing looks. p[3] is something else and the fog needs it: the view depth,
  // -mvPosition.z, the distance along the camera's own forward axis. That is the number three.js
  // hands its fog shader, and at the edge of a 66 degree view the two differ by nearly 40%, so a
  // glow faded by the wrong one is visibly less fogged than the wall behind it at the screen edge.
  // `project()` IS these two matrices in this order, so reading the depth out between them is free.
  const at=(x,y,z)=>{P.set(x,z,-y);const d=P.distanceTo(cam.position)
   P.applyMatrix4(cam.matrixWorldInverse);const depth=-P.z
   P.applyMatrix4(cam.projectionMatrix)
   return P.z>1||P.z<-1?null:[x0+(1+P.x)*w/2,y0+(1-P.y)*h/2,d,depth]}
  const ortho=!!cam.isOrthographicCamera,scale=ortho?h/Math.max(1,cam.top-cam.bottom):h
  // HOW FAR THE WEATHER LETS A GLOW REACH (city/occlude.js fogFade, and the account of the third
  // report is there too). The scene's own fog is the authority: past `fog.far` the world is pure fog
  // colour, so a light out there has to be pure fog colour as well - which, added with `lighter`,
  // means not painted at all. Nothing in here consulted the fog before, so a headlight at 120 m was
  // painted exactly as brightly as one at 20 m, floating over a world that had washed out at 103 m.
  //
  // The ORTHOGRAPHIC view is exempt, and that is not a shortcut: `drive()` renders it with
  // `this.scene.fog=null`, so there is no fog in that picture for a glow to be out of step with.
  const fg=this.scene.fog
  const fogNear=ortho?0:fg?fg.near:0, fogFar=ortho?0:fg?fg.far:0
  const fade=d=>ortho||!fg?1:fogFade(d,fogNear,fogFar)
  // The glows are painted on a 2D canvas over the finished scene, so nothing depth-tests them: a
  // headlight on the far side of a wall shone straight through it. There is no depth buffer to consult
  // here, so the blockers are gathered once a frame and each light is ray-tested against them.
  //
  // Only things that actually block and stand above a metre - a kerb does not hide a street lamp.
  // Gathered ONCE because the alternative is asking the world per light per frame, and there are
  // dozens of lights.
  //
  // HOW FAR OUT, and this is the half of the third report that really was a light shining through a
  // building. The radius used to be 90 m "which is further than any glow is legible anyway" - a
  // guess, and a wrong one, because glows were drawn for every chunk within 170 m with no distance
  // cap on them at all. Anything between 90 and ~200 m could only ever be hidden by something inside
  // 90 m. Measured on seed 413 at the Old town spot in the screenshots: a 92 m SKYSCRAPER standing
  // 96 m away, squarely in front of a street lamp at 172 m, was not in the list and blocked nothing.
  //
  // So the two agree now, and the glow's own reach decides: `fade` paints nothing at or past the
  // fog's far plane, a blocker has to stand between the camera and the light so it is always nearer
  // than the furthest light, and a chunk's items sit up to 34 m from its centre (CHUNK_SPAN), which
  // the chunk sweep has to allow for or an item inside the radius is dropped for being in the wrong
  // chunk. Thick fog pulls fog.far in to 103 m, so bad weather makes this CHEAPER, not dearer.
  // Cost, measured rather than guessed - see PROGRESS-LOOP.md: the gather goes 0.138 -> 0.226 ms a
  // frame and the ray tests 0.33 -> 0.39 ms worst case (nothing blocking, so every list is scanned
  // whole), against which skipping every glow past fog.far saves 44 radial gradients of 155 at that
  // same spot in fog.
  const [chunkR,itemR]=blockerReach(ortho?90:Math.max(60,fogFar))
  const blockers=[]
  if(this.world)for(const b of (this.world.chunks?.values?.()||[])){
   if(Math.hypot(b.x+24-focus.x,b.y+24-focus.y)>chunkR)continue
   for(const o of b.items){
    if(!o.block||o.gone||!(o.h>1))continue
    if(Math.hypot(o.x-focus.x,o.y-focus.y)>itemR)continue
    // A TREE'S BOX IS ITS TRUNK. A 13 m pine claims 0.65 x 0.65 - the pole - while the canopy that
    // actually stands between you and a headlight is several metres across and modelled, not boxed.
    // Taking the item at its word let every glow shine straight through the foliage.
    //
    // THIS USED TO BE A GUESS: max(w, min(6, h*0.38)). One number had to be right for a palm, a
    // redwood and a willow at once, it only applied to names the TREE_CANOPY pattern knew, and it
    // was capped at 6 m - which the biggest canopies are not. drawnSpread asks the model what it
    // actually draws, so every shape answers for itself and a new one needs no pattern entry.
    // The HEIGHT is measured the same way: a roof over a light blocks it, and `h` is not the roof.
    const [hw,hl]=drawnSpread(o)
    blockers.push([o.x-hw,o.x+hw,o.y-hl,o.y+hl,(o.g||0)+drawnTop(o)])
   }
  }
  // camera in world terms: the scene holds y up and z as -world y
  const camX=cam.position.x,camY=-cam.position.z,camZ=cam.position.y
  // (city/occlude.js - the exact ray-box test. This used to walk the ray in six fixed steps, which
  //  left a sixth of the distance unexamined between samples and made anything thinner than that gap
  //  invisible to it: a wall at 40 m needed to be 6.4 m thick to be noticed.)
  const hidden=(x,y,z)=>blocked(blockers,x,y,z,camX,camY,camZ)
  const glow=(x,y,z,col,size,a)=>{const p=at(x,y,z);if(!p||p[0]<x0-80||p[0]>x0+w+80||p[1]<y0-80||p[1]>y0+h+80)return
   // The fog BEFORE the ray test, because a glow the weather has already taken costs nothing to skip
   // and a ray test costs something. `lighter` adds, so below about a thousandth of full strength
   // there is no pixel in it either way.
   const f=fade(p[3]);if(f<=.004)return
   if(hidden(x,y,z))return
   const kf=k*f
   const r=Math.max(2,Math.min(114,ortho?size*scale:size*h/Math.max(4,p[2])))
   const gr=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r);gr.addColorStop(0,'rgba('+col+','+(a*kf).toFixed(3)+')');gr.addColorStop(.45,'rgba('+col+','+(a*kf*.27).toFixed(3)+')');gr.addColorStop(1,'rgba('+col+',0)');c.fillStyle=gr;c.fillRect(p[0]-r,p[1]-r,r*2,r*2)
   // (a wet road: the light's reflection, a streak down from it)
   if(wet>.1&&z>1.5&&!ortho){const q=at(x,y,this.gnd(x,y));if(q&&q[1]>p[1]){const rw=r*.19,gr2=c.createLinearGradient(0,p[1],0,q[1]+r*.6);gr2.addColorStop(0,'rgba('+col+',0)');gr2.addColorStop(.75,'rgba('+col+','+(a*kf*wet*.32).toFixed(3)+')');gr2.addColorStop(1,'rgba('+col+',0)');c.fillStyle=gr2;c.fillRect(q[0]-rw,p[1],rw*2,q[1]-p[1]+r*.6)}}}
  const near=this.world?[...this.world.chunks.values()].filter(b=>Math.hypot(b.x+24-focus.x,b.y+24-focus.y)<170):[]
  // The lamp tubes themselves stay bright after the scene's night tint.
  const tube=(a,b,color,width)=>{
   if(!a||!b||Math.max(a[2],b[2])>69)return
   c.strokeStyle=color;c.lineCap='round';c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])
   for(const [size,opacity] of [[5,.09],[2,.22],[1,.81]]){
    c.lineWidth=Math.min(8,Math.max(.75,width*h/Math.max(1,a[2])))*size
    // ...and the same fog as everything else: a lit tube is a glow painted over the scene too, and
    // its own (70-d)/24 ramp knows nothing about the weather. In thick fog the world is gone at
    // 103 m and this had a tube at 69 m still drawing.
    c.globalAlpha=opacity*st.night*Math.min(1,(70-a[2])/24)*fade(a[3]);c.stroke()
   }
   c.globalAlpha=1
  }
  if(!ortho&&g.midnight&&!g.race.done){
   const r=g.race,[x,y]=r.gates[r.index],vertical=r.index?r.gates[r.index-1][0]===x:!r.stage
   const yaw=r.ug?gateAngle(r):vertical?0:Math.PI/2
   const post=(s,d)=>at(x+Math.cos(yaw)*s*5.6,y-Math.sin(yaw)*s*5.6,(r.ug?elevation(g.seed,r,x,y):this.gnd(x,y))+d)
   for(const s of [-1,1])tube(post(s,.1),post(s,3.5),'#ff278a',.17)
   tube(post(-1,3.5),post(1,3.5),'#ff319c',.13)
  }
  let n=0
  for(const b of near)for(const o of b.items){
   if(o.gone||o.wreck||n>240||!openAt(o,st.hour))continue
   const t=o.type
   if(t==='lamp'){const gz=this.gnd(o.x,o.y);glow(o.x+1.8,o.y,gz+o.h-.34,'255,214,150',1.45,.62);glow(o.x+1.8,o.y,gz+.1,'255,200,130',3.2,.21);n++}
   else if(BUILT.has(t)){
    // (windows lit: a warm glow on two of its sides - more up a tall building - some houses dark)
    if(t==='shop'||t==='diner'){
     const color=['255,65,149','49,214,255','255,151,46'][o.style%3]
     const base=this.gnd(o.x,o.y)
     if(!ortho&&k>.1&&Math.hypot(o.x-focus.x,o.y-focus.y)<74){
      const ink='rgb('+color+')',cx=cam.position.x,cy=-cam.position.z
      const u=o.x+o.w/2+.25,v=o.y-o.l/2-.25
      const h0=footing(this.seed,o).z     // the floor the shop stands on, not a fourth opinion about it
      if(cx>u&&cy>o.y-o.l*1.5&&cy<o.y+o.l*1.5){
       const pt=(s,d)=>at(u,o.y+s*o.l*.47,h0+d)
       tube(pt(-1,4.45),pt(1,4.45),ink,.068)
      }
      if(cy<v&&Math.abs(cx-o.x)<o.w*1.65){
       const pt=(s,d)=>at(o.x+s*o.w*.354,o.y-o.l*.31-.3,h0+o.h+d)
       tube(pt(-1,3.1),pt(1,3.1),ink,.065)
       tube(pt(-1,.95),pt(1,.95),ink,.065)
      }
     }
     glow(o.x,o.y-o.l*.5-1,base+1.8,color,4.5,.16+.12*wet)
     glow(o.x,o.y-o.l*.31,base+o.h+2,color,3.6,.23)
     glow(o.x+o.w/2,o.y,base+3.5,color,3.1,.29)
    }
    // HOW LIT A CITY IS AT NIGHT. Drove downtown at eleven and it read as dark masses with the odd
    // window, which is not what a city looks like at eleven. Three numbers were doing it: buildings
    // below a threshold were skipped outright, a lit one reached only .22 alpha with the dim end
    // falling to a sixth of that, and a forty-metre tower got four lights up each face, so it read
    // as four dots rather than as a lit building.
    //
    // Measured rather than guessed, over 200000 samples of the rule itself - because the world
    // reseeds on every page load, so two screenshots are two different cities and cannot be
    // compared:
    //
    //     fully dark            33% -> 25%      (I had guessed a quarter; it was a third)
    //     mean glow when lit    .155 -> .205
    //     lights up a tower     4 -> 6 a face   (a low block is unchanged at 4)
    //
    // A quarter still dark is deliberate - people go to bed. Frame time downtown at night, 200
    // frames either side: median 16.6 -> 16.7 ms, p90 17.8 -> 18.2, still vsync-bound. Worth
    // measuring because every one of these is a radial gradient painted on a 2D canvas.
    const lit=Math.sin(o.x*1.7+o.y*.9)*.5+.5;if(lit<.15)continue
    const gz=this.gnd(o.x,o.y),hh=Math.min(o.h,40)
    const glowA=.3*Math.max(.4,lit)
    for(const [dx,dy] of [[0,-o.l/2-.2],[o.w/2+.2,0]])for(let z=1.6;z<hh-.5;z+=Math.max(2.9,hh/6))glow(o.x+dx,o.y+dy,gz+z,'255,196,120',Math.min(o.w,o.l)*.16,glowA)
    n++
   }else if(t==='beacon'){glow(o.x,o.y,this.gnd(o.x,o.y)+14.8,'255,240,190',6,1)}
  }
  // Broken highlights on the pavement between each lamp and the viewer.
  // Project both ends on the ground so the streaks foreshorten as cars recede.
  const reflection=(x,y,col,power,length)=>{
   if(ortho||wet<.06)return
   const dx=cam.position.x-x,dy=-cam.position.z-y,d=Math.hypot(dx,dy)
   if(d<3||d>62)return
   const len=Math.min(d*.53,length)
   const a=at(x,y,this.gnd(x,y)+.06),u=x+dx*len/d,v=y+dy*len/d
   const b=at(u,v,this.gnd(u,v)+.06)
   if(!a||!b||a[0]<x0-8||a[0]>x0+w+8||b[1]<=a[1])return
   const size=Math.min(h*.17,b[1]-a[1]),width=Math.max(1.5,Math.min(17,h*.47/d))
   const strength=power*wet*k*(1-d/66)
   const gradient=c.createLinearGradient(0,a[1],0,a[1]+size)
   gradient.addColorStop(0,'rgba('+col+',0)')
   gradient.addColorStop(.28,'rgba('+col+','+strength+')')
   gradient.addColorStop(1,'rgba('+col+',0)')
   c.fillStyle=gradient
   for(let i=0;i<10;i++){
    const r=width*(.52+.19*Math.sin(i*16+x)+.09*Math.cos(y+i*7))
    c.fillRect(a[0]-r,a[1]+size*i*.1,r*2,size*.083)
   }
  }
  if(wet>.06&&!ortho)for(const b of near){
   if(Math.hypot(b.x+24-focus.x,b.y+24-focus.y)>82)continue
   for(const o of b.items){
    if(o.gone||o.wreck||!openAt(o,st.hour))continue
    if(o.type==='lamp')reflection(o.x+1.8,o.y,'255,186,94',.46,9)
    if(o.type==='shop'||o.type==='diner')reflection(o.x,o.y-o.l/2-2,['255,64,117','51,204,255','255,160,55'][o.style%3],.35,7)
   }
  }
  // the cars: headlights (and the pool of light ahead on the road), tail lights
  for(const a of g.cars){
   if(a.hp<=0||a.parked||a.p.cls==='boat'||Math.hypot(a.x-focus.x,a.y-focus.y)>170)continue
   const s=Math.sin(a.a),co=Math.cos(a.a),L=a.p.l/2,W=a.p.w*.36,z=this.gnd(a.x,a.y)+(a.z||0)+.75
   // (from behind its headlights don't show through it, nor its tail lights from in front - from above, both)
   const fr=s*(cam.position.x-a.x)+co*(-cam.position.z-a.y)
   for(const sd of [-1,1]){if(ortho||fr>0)glow(a.x+s*L+co*W*sd,a.y+co*L-s*W*sd,z,'255,246,215',.9,.95);if(ortho||fr<0)glow(a.x-s*L+co*W*sd,a.y-co*L-s*W*sd,z,'255,40,40',a.brake>.25?.64:.43,a.brake>.25?.86:.46)}
   if(wet>.06&&!ortho&&a!==focus&&(a.z||0)<.55&&a.p.cls==='car'){
    const dir=fr>0?1:-1
    for(const sd of [-1,1])reflection(a.x+s*L*dir+co*W*sd,a.y+co*L*dir-s*W*sd,dir>0?'255,237,180':'255,30,20',dir>0?.63:.51,dir>0?6:4)
   }
   if(a!==focus&&(ortho||Math.hypot(a.x+s*(L+9)-focus.x,a.y+co*(L+9)-focus.y)>4))glow(a.x+s*(L+9),a.y+co*(L+9),z-.7,'255,236,190',5.5,.28)
  }
  c.restore()
 }
 // the driving view's screen effects, over its part of the screen (as scene.js draws them in 2D): snow falling in the
 // snow, the red flash round the edge when you're hit
 identify(g,view,cam){
  const a=view.q?.car
  if(!a)return
  const z=this.gnd(a.x,a.y)+(a.z||0)+(a.p.cls==='heli'?3.8:a.p.l>5?3.3:2.35)
  const p=new T.Vector3(a.x,z,-a.y).project(cam)
  if(p.z>1||p.z< -1)return
  const {x0=0,y0=0,w,h}=view,c=this.overC
  c.save();c.beginPath();c.rect(x0,y0,w,h);c.clip()
  locator(c,g,view.q,x0+(1+p.x)*w/2,y0+(1-p.y)*h/2,w,h)
  c.restore()
 }
 effects(g,view,b,t,reduce){
  const c=this.overC,x0=view.x0||0,y0=view.y0||0,w=view.w,h=view.h
  if(!b||reduce)return
  // a sandstorm (game.js): the air orange with it, sand streaking past on the wind
  if(g.stormK>0){
   const k=g.stormK,u=Math.max(w,h)/1000,wx=Math.sin(g.windA||0),dir=wx>=0?1:-1
   c.fillStyle='rgba(214,158,88,'+(.42*k).toFixed(3)+')';c.fillRect(x0,y0,w,h)
   c.strokeStyle='rgba(246,214,160,'+(.6*k).toFixed(3)+')';c.lineWidth=1.4*u;c.beginPath()
   for(let n=0;n<160;n++){const sp=.6+(n%5)/5,x=x0+(((n*157.3+dir*t*420*sp)%w)+w)%w,y=y0+(((n*83.1+t*30*sp+Math.sin(t+n)*20*u)%h)+h)%h,l=(18+n%4*10)*u;c.moveTo(x,y);c.lineTo(x-dir*l,y+l*.12)}
   c.stroke()
  }
  if(g.world.at?.(b.x,b.y)?.snow){
   const u=Math.max(w,h)/1000;c.fillStyle='#ffffffd0'
   for(let k=0;k<150;k++){const sp=.5+(k%7)/7,x=x0+(((k*137.5+t*16*sp+Math.sin(t*.7+k)*14*u)%w)+w)%w,y=y0+(((k*71.3+t*60*sp)%h)+h)%h,r=(1+k%3)*u*1.3;c.fillRect(x,y,r,r)}
  }
  // rain (sky.js): streaks slanting down across the view
  const rn=this.st?.rain||0
  if(rn>.03){
   const u=Math.max(w,h)/1000;c.strokeStyle='rgba(205,220,240,'+(.35*rn).toFixed(3)+')';c.lineWidth=1.1*u;c.beginPath()
   for(let n=0;n<Math.round(220*rn);n++){const sp=.7+(n%5)/6,x=x0+(((n*131.7+t*70*sp)%w)+w)%w,y=y0+(((n*57.9+t*900*sp)%h)+h)%h,l=(16+n%4*7)*u;c.moveTo(x,y);c.lineTo(x-l*.18,y+l)}
   c.stroke()
  }
  if(b.hit>0){const gr=c.createRadialGradient(x0+w/2,y0+h/2,h*.2,x0+w/2,y0+h/2,Math.max(w,h)*.59);gr.addColorStop(0,'#ff3f2400');gr.addColorStop(1,'rgba(255,61,34,'+(b.hit*.86)+')');c.fillStyle=gr;c.fillRect(x0,y0,w,h)}
 }
 // a chunk: its ground (the same drawing as the 2D tiles, seen from straight above) and everything on it
 dropChunk(e){
  this.scene.remove(e.group)
  e.group.traverse(o=>{
   if(o.isSprite||!o.geometry||o.geometry===this.cashGeo||o.geometry===this.kitGeo)return
   o.geometry.dispose()
  })
 }
 chunk(b){
  let e=this.chunks.get(b.id)
  const ver=this.ver(b)
  if(e&&e.ver===ver)return e
  if(e)this.dropChunk(e)
  const group=new T.Group
  group.add(this.groundOf(b))
  const wm=this.waterOf(b);if(wm)group.add(wm)
  const lv=this.lavaOf(b);if(lv)group.add(lv)
  const ic=this.iceOf(b);if(ic)group.add(ic)
  const lights=this.lampMesher??=new Mesher
  const m=this.m;m.noSails=true     // (a windmill's sails turn: their own mesh, below)
  habitat(m,b,this.seed,groundAt)
  northCoast.roadside(m,b,groundAt)
  if(b.hills)masonry(m,b,groundAt)
  groundCover(m,b,(x,y)=>this.gnd(x,y),CHUNK,(x,y)=>this.world.surface(x,y),!!this.sky?.reduce)
  for(const o of b.items){
   if(o.gone&&!o.siteDamage&&['stall','scaffold','fence','woodpile','crate','glass'].includes(o.type)){
    m.ox=o.x;m.oy=o.y;m.oz=this.gnd(o.x,o.y);m.pose(0)
    for(let i=0;i<6;i++){
     m.box((i-2.5)*o.w*.14,Math.sin(i*4)*o.l*.32,.03,Math.min(2.2,o.w*.26),.28,.1+i%3*.07,o.type==='glass'?'#a7cbd4':i%2?'#746353':'#a9967c')
    }
   }
   if(o.gone||o.type==='vehicle'||o.type==='coin'||o.type==='repair')continue
   // (on the ground at its middle; something solid and wide stands level on the highest ground round its
   //  footprint, a stone foundation under it down to the lowest - city/inside.js standing(), which is the
   //  one answer the door, the threshold and the stoop are placed off as well. Four corners is not a
   //  footprint: a bench running along the building line crests BETWEEN two corners and neither sees it.)
   // standing() applies that predicate itself and answers ground-at-the-middle for everything it does not
   // cover, so there is no gate here to drift out of step with inside.js's.
   const st=footing(this.seed,o),z=st.z
   if(st.z-st.lo>.15){m.ox=o.x;m.oy=o.y;m.oz=st.lo-.1;m.pose(0);m.box(0,0,0,o.w+.3,o.l+.3,st.z-st.lo+.1,'#9b9486')}
   if(o.shop)bases.set(o,z)
   m.ox=o.x;m.oy=o.y;m.oz=z;m.pose(0);prop(m,o);architecture(m,o,b);streetDetail(m,o,b,this.seed)
   if(o.type==='tideSign'){
    for(const side of [-1,1])for(const d of [-1,1]){
     m.pose(d*Math.PI/2)
     m.text(side<0?'TIDEPOOL':'HIGH SPAN',-d*side*3.7,-.27,o.top+6.24,.97,'#ffffff',6.5)
    }
    m.pose(0)
   }
   if(!o.wreck)facade(lights,o,z)
  }
  // Molten rock is its own light, so the flow goes in the emissive layer with the lit windows.
  lavaGlow(lights,b,(x,y)=>this.gnd(x,y))
  poolGlow(lights,b,(x,y)=>this.gnd(x,y))
  if(lights.P.length)group.add(new T.Mesh(lights.geometry(),this.neon))
  const items=new T.Mesh(m.geometry(),this.itemMat);group.add(items)
  for(const t of m.texts||[])group.add(this.textMesh(t));m.texts=[]
  const shadow=this.shadowsOf(b);group.add(shadow)
  // stacks of cash and repair kits: turning above the road (the cash's shape is models.js cash, built once)
  for(const o of b.items)if(!o.gone&&(o.type==='coin'||o.type==='repair')){
   if(o.type==='coin'&&!this.cashGeo){const m=this.m;m.ox=m.oy=m.oz=0;m.pose(0);m.cash(0);this.cashGeo=m.geometry()}
   // (a repair kit: the red case with its white crosses, top and sides, and a handle - models.js medkit)
   if(o.type==='repair'&&!this.kitGeo){const m=this.m;m.ox=m.oy=m.oz=0;m.pose(0);m.medkit(0);this.kitGeo=m.geometry()}
   const kit=o.type==='repair',g=new T.Mesh(kit?this.kitGeo:this.cashGeo,this.flat),lift=kit?.4:.45
   g.position.set(o.x,this.gnd(o.x,o.y)+(o.z||0)+lift,-o.y);g.userData.spin=true;g.userData.lift=lift;g.userData.base=g.position.y-lift;group.add(g)
  }
  // windmills' sails: built once round their hub, turned every frame (sync)
  const turning=[]
  for(const o of b.items)if(o.type==='windmill'&&!o.gone){
   const sm=this.sailM||(this.sailM=new Mesher),y=-o.l/2-.45,hz=o.h*.79;sm.ox=sm.oy=sm.oz=0;sm.pose(0);sails(sm,o,0)
   const geo=sm.geometry();geo.translate(0,-hz,y);const s=new T.Mesh(geo,this.itemMat)
   // (its own flag - sail, the angle it starts at: 'spin' is the cash's and the repair kits' bobbing, below)
   s.position.set(o.x,this.gnd(o.x,o.y)+hz,-(o.y+y));s.userData.sail=o.style||0;group.add(s);turning.push(s)
  }
  // a stack of cash glows green on the ground under it (as in the 2D view); a repair kit red
  for(const o of b.items)if((o.type==='coin'||o.type==='repair')&&!o.gone){const q=flatGlow(o.type==='coin'?'green':'red',.45);q.scale.set(3.2,1,2.6);q.position.set(o.x,this.gnd(o.x,o.y)+(o.z||0)+.08,-o.y);group.add(q)}
  // traffic lights (roads.js): the lit lamp of each, a glow - changed as the lights change (drive)
  const signals=[]
  for(const o of b.items)if(o.type==='signal'&&!o.gone){
   const s=new T.Sprite(this.sigMat.red);s.scale.set(1.1,1.1,1);const d=o.dir,fx=[0,1,0,-1][d],fy=[1,0,-1,0][d]
   s.userData={o,x:o.x-5.6*fy-.4*fx,y:o.y+5.6*fx-.4*fy,g:this.gnd(o.x,o.y)};group.add(s);signals.push(s)
  }
  // the lamps and torches inside buildings (inside.js): a soft glow round each
  for(const o of b.items)if(o.type==='iglow'&&!o.gone){
   const s=new T.Sprite(this.lampMat||(this.lampMat=new T.SpriteMaterial({map:glowOf('lamp'),transparent:true,depthWrite:false,opacity:.75})))
   s.scale.set(2.6,2.6,1);s.position.set(o.x,this.gnd(o.x,o.y)+o.base+o.z,-o.y);group.add(s)
  }
  this.scene.add(group)
  // a lighthouse's beam (breakwater.js): two long faint fans of light from its lantern, sweeping round (sync)
  const beams=[]
  for(const o of b.items)if(o.type==='beacon'&&o.beam&&!o.gone){
   if(!this.beamGeo){const g=new T.BufferGeometry(),p=[];for(const s of [0,Math.PI]){const a=s-.07,c=s+.07;p.push(0,0,0,Math.sin(a)*170,-7,Math.cos(a)*170,Math.sin(c)*170,-7,Math.cos(c)*170, 0,0,0,Math.sin(s)*170,-7.6,Math.cos(s)*170,Math.sin(s)*170,-5.4,Math.cos(s)*170)}
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));this.beamGeo=g
    this.beamMat=new T.MeshBasicMaterial({color:0xfff0b0,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,fog:true});keepAlpha(this.beamMat)}
   const s=new T.Mesh(this.beamGeo,this.beamMat);s.position.set(o.x,this.gnd(o.x,o.y)+14.85,-o.y);group.add(s);beams.push(s)
   const lamp=new T.Sprite(this.lampMat||(this.lampMat=new T.SpriteMaterial({map:glowOf('lamp'),transparent:true,depthWrite:false,opacity:.75})));lamp.scale.set(7,7,1);lamp.position.copy(s.position);group.add(lamp)
  }
  if(b.bw||b.pass!=null)this.bwUsed(b)
  // A CHUNK DOES NOT MOVE, SO STOP RECOMPUTING WHERE IT IS, SIXTY TIMES A SECOND.
  //
  // three.js walks the WHOLE scene graph before every render and, for every object whose
  // `matrixAutoUpdate` is on, composes its local matrix out of position, quaternion and scale and
  // then multiplies it by its parent's - about ninety multiplications each, whether or not anything
  // moved. Counted in a running game at seed 413, 648,408, phone viewport: 698 objects in the scene
  // and all 698 of them doing that work every frame, of which 368 are the contents of the 21 chunk
  // meshes standing round the car - ground, water, the merged item geometry, shadow quads, glows,
  // lamp sprites - every one of which was placed when the chunk was built and will stay exactly
  // there until the chunk is dropped. `updateMatrixWorld` was 5.3% of all CPU under a 6x throttle.
  //
  // So bake them once, here, and turn the per-frame work off. FOUR KINDS OF CHILD ARE EXEMPT and
  // they are exactly the four this file moves by hand every frame from sync() and drive(): the cash
  // and repair pick-ups that turn and bob (`userData.spin`), a windmill's sails (`turning`), a
  // lighthouse's beams (`beams`), and the traffic signals, whose sprite is lifted to a different
  // height for red, amber and green (`signals`). Anything that starts being animated must be put on
  // one of those lists or it will stand still - `tools/drawn.mjs`'s register and the rotating
  // pick-ups are the two things that would notice.
  //
  // The bake is `updateMatrixWorld(true)` with the flags still on, so every matrix is composed by
  // three.js's own code exactly as it would have been on the first frame; only then are the flags
  // cleared. Nothing can be left half-placed, because the flag is cleared after the value is in.
  const moving=new Set([...signals,...turning,...beams])
  group.updateMatrixWorld(true)
  group.traverse(o=>{if(!moving.has(o)&&!o.userData.spin)o.matrixAutoUpdate=false})
  e={group,shadow,items,ver,signals,turning,beams,gkey:b.pass!=null?b.key+'r':b.bw?b.key:null};this.chunks.set(b.id,e);return e
 }
 // the shadows of a chunk's things, as the 2D view casts them (scene.js): each footprint stretched away from the sun by
 // its height, a round shadow under a tree's crown, a soft dark spot under a big building, an oval under cash
 shadowsOf(b,previous){
  const dir=this.cut.uSun.value
  const length=.58+.86*(this.st?.air.gold||0)
  const sx=-dir.x*length,sy=dir.z*length,sign=sx<0?-1:1
  const P=[],add=pts=>{for(let i=1;i+1<pts.length;i++)P.push(...pts[0],...pts[i],...pts[i+1])},at=(x,y)=>[x,this.gnd(x,y)+.06,-y],group=new T.Group
  for(const o of b.items){
   if(o.gone||o.inner||o.type==='vehicle'||FLATTOP.includes(o.type)||UP.includes(o.type)||o.type==='col'&&o.h<2)continue
   // (a deck up in the air - roads.js: its own shape on the ground, off toward the sun's far side by its height)
   if(o.type==='span'&&o.roof)continue
   if(o.type==='span'){const H=(o.a0+o.a1)/2-o.g,dx=H*sx,dy=H*sy,x=o.w/2,y=o.l/2;add([at(o.x-x+dx,o.y-y+dy),at(o.x+x+dx,o.y-y+dy),at(o.x+x+dx,o.y+y+dy),at(o.x-x+dx,o.y+y+dy)]);continue}
   if(o.type==='coin'||o.type==='repair'){const e=[];for(let k=0;k<12;k++){const a=k/12*Math.PI*2;e.push(at(o.x+.26+Math.cos(a)*.79,o.y+.22+Math.sin(a)*.39))}add(e);continue}
   const x=sign*o.w/2,y=o.l/2,dx=o.h*sx,dy=o.h*sy
   add([at(o.x-x,o.y+y),at(o.x+x,o.y+y),at(o.x+x+dx,o.y+y+dy),at(o.x+x+dx,o.y-y+dy),at(o.x-x+dx,o.y-y+dy),at(o.x-x,o.y-y)])
   // The dark right at its foot. The stretched footprint alone leaves a thing looking placed on the grass
   // rather than standing in it: what the eye wants is the ground darker where the two actually meet. A
   // second quad over the first does that for nothing - same buffer, so no extra draw call, and the shade
   // is transparent and writes no depth, so where they overlap it simply reads darker. Sized from the
   // object's own footprint, so it needs no list of which types deserve one. Raised a hair to keep the
   // two from fighting.
   const fw=o.w*.58,fl=o.l*.58,fy=this.gnd(o.x,o.y)+.075
   const foot=(u,v)=>[u,fy,-v]
   add([foot(o.x-fw,o.y-fl),foot(o.x+fw,o.y-fl),foot(o.x+fw,o.y+fl),foot(o.x-fw,o.y+fl)])
   if(['palm','oak','pine','umbrella','snowpine'].includes(o.type)){const e=[];for(let k=0;k<12;k++){const a=k/12*Math.PI*2;e.push(at(o.x+dx+Math.cos(a)*2.17,o.y+dy+Math.sin(a)*1.94))}add(e)}
   if(!previous&&big.includes(o.type)){const q=flatGlow('black',.39);q.scale.set(o.w*1.22,1,o.l*1.28);q.position.set(o.x+.1,this.gnd(o.x,o.y)+.05,-o.y);group.add(q)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3))
  const target=previous||group
  target.userData.sun=this.shadowKey
  if(previous){
   const mesh=previous.children.at(-1)
   mesh.geometry.dispose();mesh.geometry=g
   return previous
  }
  group.add(new T.Mesh(g,this.shade||(this.shade=new T.MeshBasicMaterial({side:T.DoubleSide,color:new T.Color(0x322b43).convertSRGBToLinear(),transparent:true,opacity:.216,depthWrite:false}))))
  return group
 }
 // a sign's words (Mesher.text) as a plane with the words on it, like the 2D view's: its middle at the point, squeezed
 // to its width; standing (facing south, or north on a building's far side) or lying flat (a police car's roof)
 textMesh(t){
  const key=t.txt+'|'+t.col;let wd=(this.words||(this.words=new Map)).get(key)
  if(!wd){
   const el=document.createElement('canvas'),c=el.getContext('2d');c.font='700 60px Mont,Arial';const w=Math.ceil(c.measureText(t.txt).width)+8
   el.width=w;el.height=76;c.font='700 60px Mont,Arial';c.fillStyle=t.col;c.textAlign='center';c.textBaseline='middle';c.fillText(t.txt,w/2,40)
   const tex=new T.CanvasTexture(el);tex.encoding=T.sRGBEncoding;wd={tex,w,mat:new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})};this.words.set(key,wd)
   // AND THIS CACHE HAS TO HAVE A CEILING TOO. The key is the text itself plus its colour, and a lot
   // of the text in this game is per-thing - number plates above all - so the set of keys is not the
   // small fixed vocabulary it looks like. Measured climbing 82 -> 105 over seven laps of one road,
   // each entry a canvas, a CanvasTexture and a material.
   //
   // AN ENTRY IN USE IS NEVER DROPPED: its material is shared by every mesh showing that word, so
   // disposing one that is on screen blanks the text. The live set is read from the scene rather than
   // assumed, and anything still in it is skipped. 192 is roughly twice what a drive was observed to
   // reach, so this is a ceiling and not a throttle on ordinary play.
   if(this.words.size>192){
    const live=new Set();this.scene.traverse(o=>{if(o.material)live.add(o.material)})
    for(const [k,v] of this.words){
     if(this.words.size<=192)break
     if(k===key||live.has(v.mat))continue
     v.tex.dispose();v.mat.dispose();this.words.delete(k)
    }
   }
  }
  // THE CANVAS AND THE MATERIAL ARE SHARED (this.words, keyed by text and colour); THE PLANE IS NOT.
  // Its size depends on this instance, so there is a fresh PlaneGeometry per text per mesh - and car
  // meshes are rebuilt constantly as traffic changes, so these are made by the hundred over a drive.
  // `ownGeo` marks it as this mesh's own, which is what lets the eviction below dispose it without
  // having to know whether a geometry is shared. Leaving them undisposed cost a measured +356 live
  // geometries over seven laps of the same road - see the note on the car eviction.
  const r=t.size/60,W=Math.min(wd.w*r,t.width||1e9),m=new T.Mesh(new T.PlaneGeometry(W,76*r),wd.mat)
  m.userData.ownGeo=true
  m.position.set(...t.p);if(t.flat)m.rotation.x=-Math.PI/2;else m.rotation.y=(t.back?Math.PI:0)-t.ang
  return m
 }
 // what changed on a chunk since it was built: things broken, things knocked somewhere else
 ver(b){let n=b.items.length*100003;for(const o of b.items)n+=(o.gone?1:0)+(o.wreck?37:0)+(o.squash?53:0)+(o.mobile?Math.round(o.x*7+o.y*13):0);return n}
 // (the coast's ground tiles are each its own - breakwater.js: the oldest not in use let go past 60 of them)
 bwUsed(b){
  const q=this.bwKeys??=[];const k=b.pass!=null?b.key+'r':b.key,at=q.indexOf(k);if(at>=0)q.splice(at,1);q.push(k)
  while(q.length>60){
   const live=new Set([...this.chunks.values()].map(e=>e.gkey).filter(Boolean));live.add(k)
   const old=q.find(x=>!live.has(x));if(!old)break
   q.splice(q.indexOf(old),1);const tex=this.grounds.get(old);if(tex){tex.dispose();this.grounds.delete(old);this.groundMats?.get(old)?.dispose();this.groundMats?.delete(old)}
  }
 }
 groundOf(b){
  const key=(b.key||b.zone)+(b.coast?'c':'')+(b.rural?'r':'')
  let tex=this.grounds.get(key)
  if(!tex){
   const el=document.createElement('canvas'),r=b.valley||b.north?8:14;el.width=el.height=48*r
   const c=el.getContext('2d');c.setTransform(r,0,0,r,0,0);ground(c,b,true)
   tex=new T.CanvasTexture(el);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;this.grounds.set(key,tex)
  }
  // the ground: the chunk's grid of heights (terrain.js - the very triangles the cars drive on), the tile drawn over it,
  // each point shaded by how it faces the sun (the 2D view's shadows fall toward +x, -y: the sun's in the north-west)
  const n=TERRAIN.cells,N=n+1,c=CHUNK/n,hg=this.seed==null?new Float32Array(N*N):grid(this.seed,b.i,b.j),pos=[],uv=[],cl=[],idx=[]
  const H=(a,k)=>hg[Math.max(0,Math.min(n,a))*N+Math.max(0,Math.min(n,k))],gr=[]
  for(let a=0;a<=n;a++)for(let k=0;k<=n;k++){
   if(b.aligned){
    const [x,y]=project(b.streetSeed,b.x+k*c,b.y+a*c)
    pos.push(x,H(a,k),-y)
   }else pos.push(b.x+k*c,H(a,k),-(b.y+a*c))
   uv.push(k/n,1-a/n)
   const sx=(H(a,k+1)-H(a,k-1))/(2*c),sy=(H(a+1,k)-H(a-1,k))/(2*c),lit=Math.min(1.16,Math.max(.68,1+((.53*sx-.25*sy+.81)/Math.hypot(sx,sy,1)-.81)*5.5))
   // (?terrain=debug: steepness tinted - green gentle, yellow 10%, red 20% and up)
   gr.push(Math.hypot(sx,sy))
   if(DEBUG_T){const q=Math.min(1,Math.hypot(sx,sy)/.2);cl.push(.4+q*1.2,1.4-q*.9,.4)}else cl.push(lit,lit,lit)
  }
  for(let a=0;a<n;a++)for(let k=0;k<n;k++){const i=a*N+k;idx.push(i,i+1,i+N+1,i,i+N+1,i+N)}
  const g=new T.BufferGeometry();g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(cl,3));g.setAttribute('grade',new T.Float32BufferAttribute(gr,1))
  return new T.Mesh(g,this.groundMats?.get(key)||(this.groundMats??=new Map).set(key,this.cutaway(new T.MeshBasicMaterial({map:tex,vertexColors:true}))).get(key))
 }
 // a car's shape, built once per look (model, paint, police or not, wrecked or not), then moved about
 //
 // WRECKS. `hp:100` used to be forced into the object this hands the model, and hp was in neither of
 // the two cache keys - so in this view, which is the view the game ships in, a vehicle that was
 // destroyed kept the mesh it was born with: the right shape, the showroom paint, for ever. That is
 // the whole of what Robert saw when a plane blew up and stayed a plane. The wreck VARIANT goes in
 // the key (city/wreck.js: eight of them, picked off the vehicle's id) so a wreck and an intact car
 // can never be served each other's geometry, and one wrecked Comet's hulk is still shared by every
 // other wrecked Comet in the same variant, exactly the way the paint is.
 //
 // hp goes in as 0 or 100 and nothing between. The models read hp for a hurt TINT as well
 // (city/models-v-cars.js), and this view has never shown that tint; turning it on here would be a
 // second change hiding inside this one, and it would put every dented car in the city on its own
 // private geometry.
 carMesh(a){
  const W=wreckOf(a),wt=wreckTag(W)
  const key=a.model+'|'+a.paint+'|'+a.who+(a.cop?'|cop':'')+wt
  const damaged=a.look||a.flat||a.lostWheel||a.lostDoor||a.lostBumper
  let geo=damaged?null:this.carGeo.get(key)
  if(!geo){
   const m=this.m;m.ox=0;m.oy=0;m.oz=0
   m.pose(0);m.auto({...a,splitWheels:a.who==="player"&&a.p.cls==="car",roll:0,glass:0,a:0,pitch:0,lean:0,z:W?0:0,vz:0,flip:0,hp:W?0:100,boomed:!!W,age:0,forward:0,brake:0,rotor:0,prop:0,bare:true},0,true)
   geo=m.geometry();geo.userData.texts=m.texts||[];m.texts=[];if(!damaged)this.carGeo.set(key,geo)
  }
  const mesh=new T.Mesh(geo,a.p.cls==='car'?this.coated:this.litFlat)
  if(damaged)mesh.userData.privateGeo=geo
  if(a.who==='player'&&a.p.cls==='car'&&a.p.kind!=='tank'){
   mesh.userData.stock=geo
   const radius=a.p.kind==='truck'?.61:a.p.kind==='van'?.48:.42
   this.wheelKit??={box:new T.BoxGeometry(),rubber:new T.MeshBasicMaterial({color:0x242335}),rim:new T.MeshBasicMaterial({color:0xb9beca})}
   const {box,rubber}=this.wheelKit
   this.rims??=new Map()
   const color=a.trim?.hub
   if(color&&!this.rims.has(color))this.rims.set(color,new T.MeshBasicMaterial({color}))
   const rim=this.rims.get(color)||this.wheelKit.rim
   mesh.userData.wheels=[]
   for(const side of [-1,1])for(const axle of [-1,1]){
    const tire=new T.Mesh(box,rubber),hub=new T.Mesh(box,rim)
    tire.scale.set(.385,radius*1.89,radius*2)
    tire.position.set(side*a.p.w*.465,radius*.945,axle*a.p.l*.322)
    hub.position.x=side*.54;hub.scale.set(.16,.63,.63)
    const spoke=new T.Mesh(box,rubber);spoke.position.x=side*.55;spoke.scale.set(.14,.22,.88)
    hub.add(spoke);tire.add(hub);mesh.add(tire)
    mesh.userData.wheels.push({tire,hub,radius,axle})
   }
  }
  for(const t of geo.userData.texts)mesh.add(this.textMesh(t))
  // a helicopter's rotor and a plane's propeller: their own parts, turned every frame (sync).
  // A WRECK HAS NEITHER. They are third.js's own meshes hung onto the body, so city/wreck.js - which
  // only ever sees what the model file draws - cannot reach them: a burnt-out helicopter would sit in
  // the street with a 9.78 m rotor still turning over it. The blades went with the crash.
  if(a.p.cls==='heli'&&!W){const r=this.rotor();mesh.add(r);mesh.userData.rotor=r}
  if(a.p.cls==='plane'&&!W){
   if(!this.propGeo){const m=this.m;m.ox=m.oy=m.oz=0;m.pose(0);m.box(0,0,-.95,.16,.05,1.9,'#242335');m.box(0,0,-.07,1.9,.05,.14,'#242335');this.propGeo=m.geometry()}
   const r=new T.Mesh(this.propGeo,this.flat);r.position.set(0,.97,-(a.p.l*.5+.08));mesh.add(r);mesh.userData.prop=r
  }
  return mesh
 }
 // a helicopter's rotor: the blades (turned every frame: rotation.y) and, while they whirl, a faint blur disc
 rotor(){
  if(!this.rotorGeo){const m=this.m;m.ox=m.oy=m.oz=0;m.pose(0);m.box(0,0,-.03,9.78,.288,.054,'#33304a');m.box(0,0,-.02,.274,9.78,.053,'#343049');this.rotorGeo=m.geometry()}
  const r=new T.Group,blades=new T.Mesh(this.rotorGeo,this.flat);r.add(blades);r.position.y=2.92
  const disc=new T.Mesh(this.discGeo||(this.discGeo=new T.CircleGeometry(4.9,32).rotateX(-Math.PI/2)),this.discMat||(this.discMat=new T.MeshBasicMaterial({color:0x2c2a40,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide})))
  disc.position.y=.01;r.add(disc);r.userData={blades,disc};return r
 }
 // turn it: to angle `spin`, whirling (the disc shows) when it's going fast
 spinRotor(r,spin){const was=r.userData.last??spin;r.userData.blades.rotation.y=-spin;r.userData.disc.visible=Math.abs(spin-was)>.08;r.userData.last=spin}
 // the water's moving surface (over the painted water of a chunk - the bay, a lake, the ocean, a river): long swells
 // rolling through (out on the open ocean bigger, whitecaps on their crests), a chop of small ripples and the sun
 // glinting off them. It only lightens the crests and shades the troughs, so the water keeps its own colour (a
 // chocolate river stays chocolate). Boats, jet skis and swimmers ride it (waveAt: the same swell).
 // The swell moved to city/swell.js, which loads without a renderer so that tools/swell.mjs can check
 // it. These two stay as the methods the rest of this file already calls.
 waveAmp(x,y){return swellAmp(this.world,this.seed,x,y,this._fetch||(this._fetch=new Map()))}
 waveAt(x,y,t){return swellAt(this.world,this.seed,x,y,t,this._fetch||(this._fetch=new Map()))}
 // THE WATERLINE. A ring of foam lying flat on the surface where a swimmer breaks it, drawn from a
 // small pool (foamReset before the swimmers, foamSweep after them: the keys would otherwise grow with
 // every officer who ever got out of a car). Two rings, one inside the other, breathing slowly.
 //
 // This is here because clear water is honest water and that is the problem: waterOf's alpha tops out
 // at .78 and sits nearer .1 over most of a swell, so a body in it is fully visible through it and
 // nothing says where the surface is. Every game that draws cartoon water draws this ring; without it
 // a swimmer reads as hovering however deep you sink them.
 // WHERE A SWIMMER'S WATERLINE IS. Not simply waveAt: a chunk's water is PAINTED on the ground mesh,
 // flat at the terrain height, and only the swell sheet over it moves - and that sheet is see-through
 // (waterOf). So a body floated on the full swell of the open ocean (amp 1.35 m) rides up to 1.4 m
 // clear of the water you can actually see, which is exactly the "standing on the sea" Robert sent a
 // screenshot of. Ordinary water - a lake, a bay, a river, where the swell is 0.1 to 0.4 m - rides it
 // exactly; past that the body keeps only a quarter of the extra, so the flat paint still covers it.
 swimTop(x,y,t){const w=this.waveAt(x,y,t);return this.gnd(x,y)+Math.min(w,.42+w*.2)}
 foamReset(){this.foamN=0}
 foam(x,y,top,t,alpha,scale=1){
  const pool=this.foamPool||(this.foamPool=[])
  let o=pool[this.foamN]
  if(!o){
   o=new T.Group
   for(const [r0,r1,a] of [[.52,.86,.5],[.86,1.34,.26]]){
    const m=new T.Mesh(new T.RingGeometry(r0,r1,26).rotateX(-Math.PI/2),
     keepAlpha(new T.MeshBasicMaterial({color:0xeaf9ff,transparent:true,opacity:a,depthWrite:false,side:T.DoubleSide})))
    o.add(m)
   }
   this.scene.add(o);pool[this.foamN]=o
  }
  this.foamN++
  o.visible=alpha>.02
  if(!o.visible)return
  const pulse=1+.12*Math.sin(t*2.3)
  o.position.set(x,top+.045,-y);o.scale.set(scale*pulse,1,scale*pulse)
  o.children[0].material.opacity=.5*alpha
  o.children[1].material.opacity=.26*alpha*(1.1-.3*Math.sin(t*1.7))
 }
 foamSweep(){const pool=this.foamPool;if(pool)for(let i=this.foamN||0;i<pool.length;i++)pool[i].visible=false}
 // ======================================================================== UNDER THE WATER
 // Robert: "being able to swim under water and see fish and coral and stuff like that. i want the
 // water sections to be 3dimensial and filled with life."
 //
 // The world has no sea bed to dive to. city/terrain.js puts water AT ZERO - the painted water of a
 // chunk and the ground beneath it are one surface - so there is nothing below the swimmer to look
 // at and no chunk that could carry anything. The reef is therefore its own small world, generated
 // from the seed and the position (city/sea.js, which needs no renderer so tools/reef.mjs can check
 // it) and built HERE, round whoever is under the water, following them as they swim.
 //
 // Four things make it read as being underwater rather than as a room with fish in it:
 //   THE BED below, sand, which the swell shadow falls on;
 //   THE CEILING above - the surface seen from beneath, which the water shader cannot give you
 //     because waterOf draws front faces only and so is simply absent from below;
 //   THE WATER ITSELF, a dome of blue-green round you that everything is seen through, deepening
 //     with how far down you are - this is what makes distance read;
 //   LIFE: coral standing on the bed, weed swaying, and shoals of fish circling.
 // All of it is hidden the moment you surface, and costs nothing while you are not under.
 REEF_REACH=30
 reefKit(){
  if(this.rk)return this.rk
  const geo={
   brain:new T.SphereGeometry(.5,7,5),
   fan:new T.BoxGeometry(1,1,.16),
   pillar:new T.CylinderGeometry(.34,.46,1,6),
   weed:new T.BoxGeometry(.22,1,.22),
   rock:new T.BoxGeometry(1,1,1),
   star:new T.BoxGeometry(1,.16,.3),
   fish:new T.BoxGeometry(.6,.4,1.25)
  }
  const mats=new Map
  const mat=hex=>{let m=mats.get(hex);if(!m){m=new T.MeshBasicMaterial({color:new T.Color(hex).convertSRGBToLinear(),fog:false});mats.set(hex,m)}return m}
  return this.rk={geo,mat}
 }
 reef(g,w,t){
  const under=!!(w&&w.swim&&(w.dive||0)>.3)
  if(!under){if(this.reefG)this.reefG.visible=false;return}
  const {geo,mat}=this.reefKit()
  let R=this.reefG
  if(!R){
   R=this.reefG=new T.Group;R.frustumCulled=false
   // the bed, the surface seen from below, and the body of water between them
   R.userData.bed=new T.Mesh(new T.CircleGeometry(this.REEF_REACH+9,40).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:new T.Color(0xd8cda4).convertSRGBToLinear(),fog:false}))
   R.userData.sky=new T.Mesh(new T.CircleGeometry(this.REEF_REACH+34,44).rotateX(Math.PI/2),
    keepAlpha(new T.MeshBasicMaterial({color:0xbfeeff,transparent:true,opacity:.42,depthWrite:false,fog:false,side:T.DoubleSide})))
   // HOW FAR YOU CAN SEE. Two domes round you, seen from the inside. The outer one is SOLID and is
   // the horizon: without it the city on the shore, eighty metres off and knowing nothing about being
   // underwater, hangs over the reef like a painted backdrop - a transparent dome at .93 still left a
   // ghost of it hanging there. The inner one is the murk, and is what makes near and far read apart.
   R.userData.haze=new T.Mesh(new T.SphereGeometry(this.REEF_REACH+11,22,16),
    new T.MeshBasicMaterial({color:new T.Color(0x14647f).convertSRGBToLinear(),fog:false,side:T.BackSide}))
   R.userData.murk=new T.Mesh(new T.SphereGeometry(this.REEF_REACH*.72,18,12),
    keepAlpha(new T.MeshBasicMaterial({color:0x1b86a6,transparent:true,opacity:.26,depthWrite:false,fog:false,side:T.BackSide})))
   R.add(R.userData.bed,R.userData.sky,R.userData.haze,R.userData.murk)
   R.userData.coral=new T.Group;R.userData.fish=new T.Group;R.userData.motes=new T.Group
   R.add(R.userData.coral,R.userData.fish,R.userData.motes)
   R.userData.pool=[];R.userData.fishPool=[];R.userData.motePool=[]
   this.scene.add(R)
  }
  R.visible=true
  const U=R.userData
  const surf=this.swimTop(w.x,w.y,t),bed=surf-REEF_DEPTH,deep=Math.min(1,(w.dive||0)/REEF_DEPTH)
  U.bed.position.set(w.x,bed,-w.y)
  U.sky.position.set(w.x,surf-.02,-w.y)
  U.haze.position.set(w.x,surf-REEF_DEPTH*.5,-w.y)
  U.murk.position.copy(U.haze.position)
  // deeper down, less light and more water in the way
  // Nearly solid on purpose. It is not a tint, it is HOW FAR YOU CAN SEE: the city on the shore is
  // 80 m off and would otherwise hang over the reef like a painted backdrop, because the chunk meshes
  // know nothing about being underwater. At .9 nothing past the dome's 37 m comes through, and
  // everything inside it keeps its own colour (the dome is behind them and depth-tested away).
  U.murk.material.opacity=.2+deep*.22
  U.haze.material.color.setHex(0x14647f).convertSRGBToLinear().multiplyScalar(1-deep*.35)
  U.sky.material.opacity=.5-deep*.26
  U.bed.material.color.setHex(0xd8cda4).convertSRGBToLinear().multiplyScalar(1-deep*.3)
  // THE CORAL. Rebuilt only when you have swum a cell away from where it was built - this is a few
  // hundred meshes and doing it every frame would cost more than the rest of the view put together.
  const key=Math.round(w.x/4)+','+Math.round(w.y/4)+','+this.seed
  if(U.key!==key){
   U.key=key
   const list=reefNear(this.seed,w.x,w.y,this.REEF_REACH)
   let n=0
   for(const o of list){
    let m=U.pool[n]
    if(!m){m=new T.Mesh(geo.rock,mat(0xffffff));U.coral.add(m);U.pool[n]=m}
    n++
    m.visible=true;m.material=mat(o.col);m.geometry=geo[o.kind]||geo.rock
    const h=o.h,base=bed+o.lift*0+h*.5
    m.position.set(o.x,base,-o.y)
    m.rotation.set(0,o.turn,0)
    if(o.kind==='fan'){m.scale.set(o.w*1.5,h*1.3,1.9);m.position.y=bed+h*.65;m.rotation.x=.14}
    else if(o.kind==='weed'){m.scale.set(1,h,1);m.position.y=bed+h*.5}
    else if(o.kind==='pillar'){m.scale.set(o.w,h*1.6,o.w);m.position.y=bed+h*.8}
    else if(o.kind==='star'){m.geometry=geo.brain;m.scale.set(o.w*1.5,h*1.1,o.w*1.5);m.position.y=bed+h*.2}
    else if(o.kind==='brain'){m.scale.set(o.w*1.9,h*1.5+.5,o.w*1.9);m.position.y=bed+h*.5}
    else {m.scale.set(o.w,h,o.w);m.position.y=bed+h*.4}
    m.userData.sway=o.kind==='weed'||o.kind==='fan'?o.sway:0
    m.userData.phase=o.turn
   }
   for(let i=n;i<U.pool.length;i++)U.pool[i].visible=false
   U.n=n
  }
  // the weed and the fans lean with the water
  for(let i=0;i<(U.n||0);i++){const m=U.pool[i],s=m.userData.sway
   if(s)m.rotation.z=Math.sin(t*.9+m.userData.phase)*s*.3}
  // THE FISH, every frame: they are the thing that makes it alive rather than a diorama
  const fish=fishNear(this.seed,w.x,w.y,t,this.REEF_REACH-3)
  let k=0
  for(const f of fish){
   const z=surf+f.z
   if(z<bed+.3)continue
   let m=U.fishPool[k]
   if(!m){m=new T.Mesh(geo.fish,mat(0xffffff));U.fish.add(m);U.fishPool[k]=m}
   k++
   m.visible=true;m.material=mat(f.col)
   m.position.set(f.x,z,-f.y);m.rotation.set(0,-f.a,0);m.scale.setScalar(f.size*3.2)
  }
  for(let i=k;i<U.fishPool.length;i++)U.fishPool[i].visible=false
  // and the specks of stuff in the water, drifting up past you - nothing else says "in" like these
  for(let i=0;i<40;i++){
   let m=U.motePool[i]
   if(!m){m=new T.Mesh(geo.rock,mat(0xeaf7ff));m.scale.setScalar(.055);U.motes.add(m);U.motePool[i]=m}
   const a=i*2.39,r=2+((i*7)%11)
   m.visible=true
   m.position.set(w.x+Math.cos(a)*r,bed+((t*(.3+(i%5)*.07)+i*1.7)%REEF_DEPTH),-(w.y+Math.sin(a)*r))
  }
 }
 waterOf(b){
  const w=this.world;if(!w||b.divide&&(b.i<27||b.j>=2))return null
  const n=24,c=CHUNK/n,pos=[],wet=[],amp=[],idx=[];let any=false
  for(let a=0;a<=n;a++)for(let k=0;k<=n;k++){
   const x=b.x+k*c,y=b.y+a*c,s=w.surface(x,y),on=s==='water'
   if(on)any=true
   pos.push(x,this.gnd(x,y),-y);wet.push(on?1:0);amp.push(this.waveAmp(x,y))
  }
  if(!any)return null
  for(let a=0;a<n;a++)for(let k=0;k<n;k++){const i=a*(n+1)+k;idx.push(i,i+1,i+n+2,i,i+n+2,i+n+1)}
  const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('wet',new T.Float32BufferAttribute(wet,1));geo.setAttribute('amp',new T.Float32BufferAttribute(amp,1))
  if(!this.waterMat){
   // (blended over what's there without touching the canvas's own alpha: it's see-through to the 2D view under it,
   //  and an alpha under 1 would show that - a swimmer vanished into it)
   this.waterMat=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:true,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uT:{value:0}}]),
    vertexShader:`uniform float uT;attribute float wet;attribute float amp;varying float vWet;varying float vH;varying float vAmp;varying float vC;varying vec2 vP;
#include <fog_pars_vertex>
void main(){vec3 pos=position;vec2 p=vec2(position.x,-position.z);
 float h=.5*sin(.11*p.x+.07*p.y+1.3*uT)+.3*sin(-.05*p.x+.13*p.y+1.7*uT+1.)+.2*sin(.17*p.x-.09*p.y+2.3*uT);
 float ch=${waveGLSL(CHOP,'p','uT')};
 float ca=${glf(CHOP_BASE)}+${glf(CHOP_GAIN)}*amp;
 pos.y+=(.04+ca+amp*(h+1.)*.5+ca*ch)*wet;vH=h;vC=ch;vP=p;vWet=wet;vAmp=amp;
 vec4 mvPosition=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader:`uniform float uT;varying float vWet;varying float vH;varying float vAmp;varying float vC;varying vec2 vP;
#include <common>
#include <fog_pars_fragment>
void main(){
 if(vWet<.03)discard;
 // OPEN WATER, and why this threshold moved from .1 to .21. oc gates the whitecaps, and it used to
 // gate them off waveAmp straight - which was fine while SWELL_FLOOR was .08, well under the .1 where
 // foam starts. The floor is now .20 (swell.js, step 6), so an ungated oc would have put whitecaps on
 // every canal and garden pond in the world. The band is narrower to compensate: Breakwater at .30
 // keeps .35 of its foam against the .44 it had, the Sound and the ocean are saturated as before, and
 // nothing sitting on the floor gets any.
 float oc=clamp((vAmp-.21)/.26,0.,1.);
 float r=sin(vP.x*.9+uT*1.6+sin(vP.y*.45+uT*.7)*2.2)*sin(vP.y*.8-uT*1.3+sin(vP.x*.37)*2.);
 float r2=sin((vP.x+vP.y)*1.7-uT*2.4)*sin((vP.x-vP.y)*1.3+uT*1.9);
 // the chop rides into the shading as well as the geometry: a highlight that sits still on a moving
 // surface is the thing that read as a painted plane with sparkles on it
 float glint=smoothstep(.8,1.,r*.5+r2*.3+vH*.12+vC*.3);
 float crest=smoothstep(.35,1.,vH+vC*.35),trough=smoothstep(-.25,-1.,vH);
 float foam=oc*smoothstep(.8,.97,vH+r2*.1)+oc*.3*smoothstep(.74,1.,vC+r2*.14);
 // THE CHOP HAS TO REACH THE SCREEN, and on a canal it did not. Everything else in this shader is
 // gated on oc - the open-water term - or on vH, the long swell, both of which are near nothing on
 // small water, so the whole sheet came out at an alpha of about .05 there and the ground paint
 // underneath was all you saw. The geometry moved and the picture did not: photographed on the
 // Grand canal, the before and after were the same flat blue. So the chop gets a term of its own
 // that nothing gates, which is what makes a canal read as water rather than as a blue rectangle.
 float ripple=smoothstep(-.3,1.,vC);
 vec3 col=mix(vec3(0.,.06,.16),vec3(1.),clamp(crest*.6+glint+foam+ripple*.2,0.,1.));
 float a=(trough*.2*(.45+oc)+crest*.16*(.45+oc)+glint*.42+foam*.55+ripple*.11+.03)*smoothstep(.03,.6,vWet);
 gl_FragColor=vec4(col,clamp(a,0.,.78));
#include <encodings_fragment>
#include <fog_fragment>
}`})
  }
  return new T.Mesh(geo,this.waterMat)
 }

 // LAVA AS A SURFACE THAT MOVES. Robert: "lava and water and nature in general should feel alive, it
 // should move and be 3d not just a lazy 2d plane." Of all the ground in this world lava is the one he
 // named, and it was the one with nothing on it at all: four concentric arc() fills painted into a
 // ground texture that is cached by zone key and never repainted. It could not move. It could not even
 // be MADE to move by repainting, because 2.6 chunks share a cache key on average - every lava pool in
 // the world would have pulsed in lockstep (ALIVE.md 1.8).
 //
 // So it gets what the water has: its own sheet, copied from waterOf above. 24x24 over the chunk, 1,152
 // triangles, 2 m cells - four times finer than the terrain mesh, which is fixed at 4 m and cannot be
 // asked to do this (TERRAIN.cells = 12). It lands in the emptiest country in the game: the volcano
 // draws 436 boxes a frame against a 5,200 cap, 92% headroom, and lava is within sight of 2.2% of
 // chunks, so this is the cheapest geometry anybody has added here.
 //
 // WHAT IT DRAWS, and why it is not just slower water. Molten basalt is of the order of a hundred
 // thousand times as viscous as water; it does not carry waves. What a lava lake actually does is skin
 // over - the surface chills black against the air while the melt underneath keeps moving - and that
 // crust breaks into PLATES that rise, tilt and sink against each other with the glow coming up through
 // the cracks between them. lavabank.js already wrote that down for the river's banks; this is the same
 // thing for the flow itself.
 //
 // The plate, not the vertex, is the unit. A plate is LAVA_PLATE (6 m) across, exactly three cells of
 // this sheet, and its height is CONSTANT across it and STEPS at its edge: a plate that curved would be
 // a wave. Each one gets its phase from a hash of its cell, so no two neighbours are in step, and the
 // clock is slow - LAVA_CLOCK .24 rad/s, a 26 second cycle - because that is what tells you at a glance
 // that this is rock and not water. The plates tile world coordinates rather than the chunk, so the
 // pattern does not break at a chunk edge.
 //
 // The crack is drawn in the FRAGMENT shader off the interpolated world position, not carried as a
 // varying off the vertices. A plate-local coordinate jumps from +1/6 to -1/2 at the boundary, so
 // interpolating it puts the plate's MIDDLE colour in the middle of the boundary span - the one place
 // the crack has to be.
 //
 // AND IT GLOWS AT NOON, which is the other half of what was wrong. lavabank.js's glow quads go into
 // the emissive layer with the lit windows (`this.neon`), and that layer is `visible=false` whenever
 // `lamps<=.04` - so the one incandescent thing in the world was lit after dark and dead at midday.
 // Those quads are left exactly as they are, because tools/lavabank.mjs asserts their wiring and
 // because a night bloom over molten rock is right; the daylight glow is this sheet's own, which has
 // its own material and is on at every hour. The cracks reach (1., .86, .5) - 255, 240, 188 once
 // encoded, the brightest this blend can put on screen.
 lavaOf(b){
  const w=this.world;if(!w||!LAVA_ZONES.includes(b.zone))return null
  const n=24,c=CHUNK/n,pos=[],hot=[],idx=[];let any=false
  for(let a=0;a<=n;a++)for(let k=0;k<=n;k++){
   const x=b.x+k*c,y=b.y+a*c,on=w.surface(x,y)==='lava'
   if(on)any=true
   pos.push(x,this.gnd(x,y),-y);hot.push(on?1:0)
  }
  if(!any)return null
  for(let a=0;a<n;a++)for(let k=0;k<n;k++){const i=a*(n+1)+k;idx.push(i,i+1,i+n+2,i,i+n+2,i+n+1)}
  const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('hot',new T.Float32BufferAttribute(hot,1))
  this.lavaMat??=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:true,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uT:{value:0}}]),
   vertexShader:`uniform float uT;attribute float hot;varying float vHot;varying float vR;varying vec2 vP;varying vec2 vW;
#include <fog_pars_vertex>
float plateHash(vec2 c){vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 pos=position;vec2 p=vec2(position.x,-position.z);
 float h=${waveGLSL(LAVA_SWELL,'p','uT')};
 // THE PLATES ARE LAID OUT IN WARPED SPACE, not on the grid. Photographed on the first build, a
 // lattice of 6 m squares in world coordinates read as a TILED FLOOR - the cracks ran dead straight
 // across the whole flow in two directions and the one thing it did not look like was broken rock.
 // Bending the coordinate before the lattice is taken costs two sines and turns the squares into
 // irregular polygons of varying size, which is what a chilled crust actually breaks into. The
 // fragment shader draws the cracks off vW, the SAME warped coordinate, so the glow still lands on
 // the step rather than beside it.
 vec2 wp=p+vec2(sin(p.y*.21+1.7)+sin(p.x*.13)*.6,cos(p.x*.19)+sin(p.y*.11+2.3)*.6)*1.5;
 vec2 cell=floor(wp/${glf(LAVA_PLATE)});
 float ph=plateHash(cell)*6.28318;
 float rise=sin(${glf(LAVA_CLOCK)}*uT+ph);
 vec2 q=wp/${glf(LAVA_PLATE)}-cell-.5;
 float tip=(q.x*cos(ph)+q.y*sin(ph))*${glf(LAVA_TILT)}*rise;
 pos.y+=(${glf(LAVA_BASE)}+h+${glf(LAVA_LIFT)}*rise*.5+tip)*hot;
 vHot=hot;vR=rise;vP=p;vW=wp;
 vec4 mvPosition=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
   fragmentShader:`uniform float uT;varying float vHot;varying float vR;varying vec2 vP;varying vec2 vW;
#include <common>
#include <fog_pars_fragment>
void main(){
 if(vHot<.45)discard;
 vec2 g=abs(fract(vW/${glf(LAVA_PLATE)})-.5);
 float crack=smoothstep(.37,.5,max(g.x,g.y));
 // a finer set across each plate, on a lattice turned 31 degrees: two lattices at the same angle
 // make a grid of squares, which is the thing the warp above exists to get rid of
 vec2 f=abs(fract((mat2(.857,.515,-.515,.857)*vW)/2.6+.37)-.5);
 crack=max(crack,smoothstep(.44,.5,max(f.x,f.y))*.5);
 // and the melt moving along them, so the glow travels instead of sitting still
 float flow=.5+.5*sin(vP.y*.55-uT*1.05+sin(vP.x*.33+uT*.55)*1.8);
 float heat=clamp(crack*(.42+.58*flow)+(.5+.5*vR)*.15,0.,1.);
 vec3 rock=mix(vec3(.085,.034,.028),vec3(.145,.058,.043),.5+.5*sin(vP.x*.8+vP.y*.6));
 vec3 glow=mix(vec3(.95,.2,.02),vec3(1.,.86,.5),smoothstep(.42,1.,heat));
 vec3 col=mix(rock,glow,smoothstep(.07,.58,heat));
 gl_FragColor=vec4(col,clamp(.74+heat*.26,0.,1.)*smoothstep(.45,.72,vHot));
#include <encodings_fragment>
#include <fog_fragment>
}`})
  return new T.Mesh(geo,this.lavaMat)
 }
 // ICE SHOULD NOT BE A STICKER. Measured over the whole block it is 98% ONE COLOUR - a rounded
 // rectangle, six streaks and nine cracks - and because surface() calls it 'ice' rather than 'water' it
 // was the one wet surface in the game that got no sheet at all. 58 chunks in the measured world, so
 // this costs nothing worth writing down.
 //
 // It is a LID and you DRIVE on it, so the heave is a few centimetres over a wave the better part of a
 // hundred metres long - ICE_SWELL - and you feel it as the horizon of the lake breathing rather than as
 // anything under the wheels. The interest is not in the middle of the sheet. It is at the SHORE, where
 // the lid is pushed against the land and buckles into pressure ridges, and in the thin margin just
 // inside it where you can see the bed through it.
 //
 // Which means every vertex needs to know how far it is from the edge of the ice, and that cannot come
 // from the 0/1 attribute: that gives one cell of ramp, two metres, and a ridge needs a band. So the
 // sheet samples a grid two cells WIDER than itself on each side and runs a two-pass chamfer over it.
 // The margin is the whole point - computing the distance on the sheet's own grid alone treats every
 // chunk boundary as dry land, and lays a welt of pressure ridges along a 48 m lattice across an
 // otherwise unbroken lake.
 iceOf(b){
  const w=this.world;if(!w||!ICE_ZONES.includes(b.zone))return null
  const n=24,c=CHUNK/n,M=2,W=n+1+M*2,pos=[],ice=[],dis=[],idx=[]
  const on=new Uint8Array(W*W);let any=false
  for(let a=-M;a<=n+M;a++)for(let k=-M;k<=n+M;k++){
   const o=w.surface(b.x+k*c,b.y+a*c)==='ice'?1:0
   on[(a+M)*W+(k+M)]=o
   if(o&&a>=0&&a<=n&&k>=0&&k<=n)any=true
  }
  if(!any)return null
  const d=edgeField(on,W)
  for(let a=0;a<=n;a++)for(let k=0;k<=n;k++){
   const x=b.x+k*c,y=b.y+a*c,i=(a+M)*W+(k+M)
   pos.push(x,this.gnd(x,y),-y);ice.push(on[i]);dis.push(d[i])
  }
  for(let a=0;a<n;a++)for(let k=0;k<n;k++){const i=a*(n+1)+k;idx.push(i,i+1,i+n+2,i,i+n+2,i+n+1)}
  const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('ice',new T.Float32BufferAttribute(ice,1));geo.setAttribute('edge',new T.Float32BufferAttribute(dis,1))
  this.iceMat??=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:true,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uT:{value:0}}]),
   vertexShader:`uniform float uT;attribute float ice;attribute float edge;varying float vIce;varying float vD;varying float vRidge;varying vec2 vP;
#include <fog_pars_vertex>
void main(){vec3 pos=position;vec2 p=vec2(position.x,-position.z);
 float h=${waveGLSL(ICE_SWELL,'p','uT')};
 // the ridge runs in a band a little way in from the shore, broken along its length so it is a line of
 // buckled slabs and not a kerb
 float band=smoothstep(${glf(ICE_RIDGE_BAND[0])},${glf(ICE_RIDGE_BAND[0])}+.5,edge)*(1.-smoothstep(${glf(ICE_RIDGE_BAND[1])}-.7,${glf(ICE_RIDGE_BAND[1])},edge));
 float j=.3+.7*(.5+.5*sin(p.x*1.7+p.y*1.1+2.)*sin(p.x*.9-p.y*1.9));
 float ridge=band*j;
 pos.y+=(.05+h+${glf(ICE_RIDGE)}*ridge)*ice;
 vIce=ice;vD=edge;vRidge=ridge;vP=p;
 vec4 mvPosition=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
   fragmentShader:`uniform float uT;varying float vIce;varying float vD;varying float vRidge;varying vec2 vP;
#include <common>
#include <fog_pars_fragment>
void main(){
 if(vIce<.08)discard;
 // just inside the shore the lid is thin: less of it, and what there is goes green over the bed
 float thin=1.-smoothstep(.4,1.8,vD);
 float crack=smoothstep(.84,1.,sin(vP.x*.21+sin(vP.y*.11)*3.)*sin(vP.y*.17-sin(vP.x*.09)*2.6));
 float sheen=smoothstep(.7,1.,sin(vP.x*.6+uT*.09)*sin(vP.y*.47-uT*.07));
 vec3 col=mix(mix(vec3(.55,.74,.82),vec3(.21,.44,.46),thin),vec3(1.),clamp(vRidge*.85+crack*.5+sheen*.55,0.,1.));
 float a=(.1+vRidge*.52+crack*.2+sheen*.15)*(1.-thin*.55)*smoothstep(.08,.5,vIce);
 gl_FragColor=vec4(col,clamp(a,0.,.8));
#include <encodings_fragment>
#include <fog_fragment>
}`})
  return new T.Mesh(geo,this.iceMat)
 }
 // the land past the chunks built round you, as a plain relief: each spot its kind of place's colour (water blue, the
 // desert sand, the snow white, the city grey...), at the terrain's height but a metre and a half under it - so the real
 // ground always covers it - lit as the chunks are. It's what you see at the very edge zoomed right out up in a plane,
 // or while the next chunks are still being built: never black. Rebuilt round you every 200 m.
 // ONE OF THESE PER VIEW, not one shared between them. It used to be a single mesh cached on a single
 // centre, and in split screen the two views asked for it from two places: with the players more than
 // 200 m apart, view 0 rebuilt it round player 1, then view 1 rebuilt it round player 0, EVERY FRAME,
 // for ever - two whole 6,561-vertex terrain relief meshes a frame, each one 6,561 height() samples
 // plus a zone(), a colour and a new BufferGeometry uploaded to the GPU. Measured at 34 ms per call,
 // 135 ms a frame, which is the whole of the two-player lag: the frame-rate governor sat on its 0.6
 // floor and the picture was drawn at 768x428 on a 1280x800 window. One mesh per view costs half a
 // megabyte each and each view's own previous samples are there to be reused, which is what made the
 // "rebuilt round you every 200 m" line above true again. Only the view being drawn has its own
 // visible - two reliefs of two places in one scene would fight each other for the same distance.
 // THE WHOLE RELIEF, IN ONE CALL. This is the entry point every check and every tool has always
 // used, and it still does exactly what it always did: begin, run every row, commit - which is what
 // tools/framebudget.mjs times a cold rebuild and a shifted one with, and what its bit-for-bit
 // assertion on the height reuse rests on. THE GAME no longer calls it: sync() calls farTick() just
 // below, which runs the very same rows a few at a time. Keeping both means the check measures the
 // real work and the player does not pay for it in one frame.
 far(g,cx,cy,vi=0){
  const seed=g.world.seed,M=this.farM||(this.farM=[]),F=M[vi]
  for(let k=0;k<M.length;k++)if(M[k])M[k].visible=k===vi
  if(F&&F.userData.seed===seed&&Math.hypot(cx-F.userData.cx,cy-F.userData.cy)<200)return
  const j=this.farBegin(g,seed,cx,cy,vi)
  while(!j.done)this.farSlice(j,FAR_N+1)
  this.farCommit(j,vi)
  if(this.farJob)this.farJob[vi]=null
 }
 // THE SAME REBUILD, A FEW ROWS A FRAME - and the largest single hitch left in the game before it.
 //
 // far() lays an 81x81 relief over the land past the chunks and recentres it every 200 m. Measured
 // driving on a phone viewport under a 6x CPU throttle, 2,543 frames: the five frames that rebuilt it
 // averaged 176 ms and held the two worst frames in the whole run, 257 and 251 ms. Nothing else in
 // the tail came close.
 //
 // The relief being prepared sits 440 m beyond anything the fog lets you see - FOG_FAR is 165 m and
 // the grid reaches 640 m from its centre - so unlike the chunk-mesh budget there is no draw distance
 // to pay for spreading it: the mesh ON SCREEN stays exactly where it is, centred where it was, until
 // the new one is complete. At two rows a frame a rebuild takes about 81 frames, which at 18 m/s is
 // 30 m of travel against 440 m of cover.
 //
 // Three things it must get right, all of them measured rather than argued:
 //  * the OLD mesh is untouched until the last slice, so no frame ever draws a half-built relief;
 //  * the samples it reuses come out of the old mesh's userData, which is therefore still valid for
 //    the whole of the build - it is only replaced at commit;
 //  * it produces the same relief, to the last bit, as the one-call far() above. That is what
 //    tools/framebudget.mjs section 4 asserts, by running both and hashing all 19,683 positions and
 //    19,683 colour components.
 //
 // A COLD build - no mesh at all, or a new seed - is NOT spread: there would be nothing to draw while
 // it was being built. It happens once, behind the loading screen, and the warm-up is what it is for.
 farTick(g,cx,cy,vi=0,rows=2){
  const seed=g.world.seed,M=this.farM||(this.farM=[]),F=M[vi]
  for(let k=0;k<M.length;k++)if(M[k])M[k].visible=k===vi
  const J=this.farJob||(this.farJob=[])
  if(J[vi]){
   if(J[vi].seed!==seed){J[vi]=null}
   else{
    // AND IF THE CAR OUTRUNS THE REBUILD, FINISH IT NOW. The grid reaches 640 m from its centre and
    // recentres at 200 m, so a build in flight can fall 440 m behind before a hole opens at the
    // horizon. Spreading takes 81 frames, which is 1.6 s at 20 ms a frame - 30 m at 18 m/s and 97 m
    // at 60 - so this never fires in ordinary play. It fires on a device slow enough that 81 frames
    // is several seconds while the car is doing ninety, and there the right answer is the old one:
    // pay the whole rebuild in one frame rather than draw flat ground where the mountains are.
    if(Math.hypot(cx-J[vi].cx,cy-J[vi].cy)>300){while(!J[vi].done)this.farSlice(J[vi],FAR_N+1)}
    else this.farSlice(J[vi],rows)
    if(J[vi].done){this.farCommit(J[vi],vi);J[vi]=null}
    return}
  }
  if(!F||F.userData.seed!==seed)return this.far(g,cx,cy,vi)
  if(Math.hypot(cx-F.userData.cx,cy-F.userData.cy)<200)return
  J[vi]=this.farBegin(g,seed,cx,cy,vi)
  this.farSlice(J[vi],rows)
  if(J[vi].done){this.farCommit(J[vi],vi);J[vi]=null}
 }
 farBegin(g,seed,cx,cy,vi){
  const F=(this.farM||[])[vi]
  // WHAT A REBUILD COSTS, AND WHY IT KEEPS ITS COLOURS NOW.
  //
  // Measured on a phone viewport under a 6x CPU throttle, driving: 155 ms in the one frame that
  // rebuilds, twice in twenty seconds - every 200 m, which at 20 m/s is every ten seconds. It was the
  // largest single hitch left in the drawing half and a player feels it as the game catching.
  //
  // The HEIGHTS were already reused when the grid follows the car. Nothing else was: all 6,561
  // vertices paid zone(), inRange(), northCoast.north(), farColour() and a
  // Color.set(string).convertSRGBToLinear() - a CSS string parse and three Math.pow each - every
  // rebuild, for ground that had not moved. A 200 m step across a 1,280 m grid replaces about an
  // eighth of it, so seven eighths of that work was being done again for the same answer.
  //
  // Three changes, none of which can change a pixel:
  //  * the ground's KIND, its colour before the light and its cover depth are pure functions of
  //    (seed, x, y) - the colour reads this point's own height and no neighbour's - so they are kept
  //    per sample beside the heights and reused on exactly the samples the heights are.
  //  * the SHADING is NOT a function of the point alone: it reads the four neighbours through H(),
  //    which CLAMPS at the grid border, so a point that sat on the old grid's edge was lit against a
  //    copy of itself where the new grid gives it real ground. It is worked out every time - two
  //    subtractions, a hypot and a clamp - and only the colour under it is reused.
  //  * the INDEX BUFFER depends on N alone and has never differed between two rebuilds. It was
  //    38,400 array pushes and a fresh upload every time; now it is one Uint16Array built once for
  //    the life of the page, wrapped per view so disposing one view's geometry cannot free another's.
  //
  // AND IT IS NOT A FRAME SAVING - say it plainly, because the paragraph above reads like one. Timed
  // in one page, alternating a cold rebuild with a shifted one, seven passes: 20.1 ms before and
  // 18.5 ms after, ranges 15.8-26.1 against 14.2-27.9. They cover each other completely, so by
  // PERFORMANCE.md's own rule that is CANNOT TELL. The 6x is the HEIGHT reuse, which was already
  // here: with it taken out on purpose a shifted rebuild costs 37 ms instead of 18. What this change
  // bought is that it allocates nothing where it allocated two 19,683-element arrays and three
  // BufferAttributes a rebuild, and that tools/framebudget.mjs can now hold a shifted rebuild to the
  // bit against a cold one - which is what guards the height reuse.
  const N=FAR_N,C=16,A=N*C,W=N+1,S=W*W
  const x0=Math.round((cx-A/2)/C)*C,y0=Math.round((cy-A/2)/C)*C
  // base IS Float64, and that is not carelessness - it is what keeps the picture bit for bit what it
  // was. The original pushed c.r*lit into a plain JS array and let the Float32BufferAttribute round
  // the product ONCE. Keeping the colour in a Float32Array rounds c.r first and the product second,
  // and two roundings are not one: measured against a dump of the old code at the same seed and
  // centre, every position agreed exactly and the colours differed in the last bits (0.4156879485
  // against 0.4156879187). cov holds 62, 12, 9 and 1.5, every one of them exact in float32.
  // Reuse overlapping samples when the distant terrain follows the car.
  const old=F?.userData.seed===seed?F.userData:null
  const keepable=old&&old.base?.length===S*3&&old.cov?.length===S?old:null
  // A REBUILD ALLOCATES NOTHING, AND THAT IS WHAT THE FIRST SLICE COST BEFORE IT.
  //
  // Each view keeps TWO sets of sample arrays and writes into whichever one the mesh on screen is not
  // holding - the samples being reused come out of the live mesh's own userData, so a single set
  // would be read and overwritten in the same breath. `pos` and `col` need only one set each,
  // because they are copied into the geometry's own arrays at commit and nothing keeps them.
  //
  // Measured: with four fresh typed arrays a rebuild (370 KB), the FIRST slice cost 5.0 ms of a
  // 17.5 ms recentre - 29% of the whole thing in one frame, which is most of the hitch this was
  // written to remove, moved rather than removed. framebudget.mjs's slice share is the line that
  // caught it, and it is why that line is a ratio of the worst slice to the whole recentre.
  const pool=this.farPool||(this.farPool=[])
  const P=pool[vi]||(pool[vi]={hs:[new Float32Array(S),new Float32Array(S)],
   base:[new Float64Array(S*3),new Float64Array(S*3)],cov:[new Float32Array(S),new Float32Array(S)],
   pos:new Float32Array(S*3),col:new Float32Array(S*3),k:1})
  const w=P.k^1    // the set the live mesh is NOT using
  return {seed,cx,cy,x0,y0,N,C,W,S,old,keepable,P,w,
   hs:P.hs[w],base:P.base[w],cov:P.cov[w],pos:P.pos,col:P.col,a:0,b:0,done:false}
 }
 // `rows` rows of SAMPLING, then `rows` rows of SHADING. The two cannot be interleaved: the shading
 // reads the four neighbours of every point, so a row may not be lit until the row beyond it has been
 // sampled. Sampling runs to the end first and shading follows it.
 farSlice(j,rows){
  const {N,C,W,x0,y0,old,keepable,hs,base,cov,pos,col}=j,seed=j.seed
  const c=this.farC||(this.farC=new T.Color)
  if(j.a<=N){
   const a0=j.a,end=Math.min(N,j.a+rows-1)
   for(let a=j.a;a<=end;a++)for(let k=0;k<=N;k++){
    const x=x0+k*C,y=y0+a*C,n=a*W+k,u=old?(x-old.x0)/C:-1,v=old?(y-old.y0)/C:-1
    const kept=u>=0&&v>=0&&u<=N&&v<=N,m=kept?v*W+u:-1
    hs[n]=kept?old.hs[m]:height(seed,x,y)
    if(kept&&keepable){
     cov[n]=keepable.cov[m];base[n*3]=keepable.base[m*3];base[n*3+1]=keepable.base[m*3+1];base[n*3+2]=keepable.base[m*3+2]
     continue
    }
    const i=Math.floor(x/CHUNK),jj=Math.floor(y/CHUNK),z=zone(seed,i,jj),cu=x-i*CHUNK,cv=y-jj*CHUNK,edge=Math.min(cu,cv,CHUNK-cu,CHUNK-cv)<7
    const range=inRange(i,jj),north=northCoast.north(i,jj),h=hs[n]
    // A 16 m fallback triangle can bridge two benches and bury the road between them.
    cov[n]=z==='Mountain'?62:north?12:range?9:1.5
    c.set(north?(northCoast.surface(seed,x,y)==='water'?'#205e8a':h>102?'#86796e':y<1160?'#41694d':y<1500?'#799254':y<2016?'#a7a259':y<2400?'#98ac58':y<2784?'#cc855a':'#c2b3ca'):range?(rangeSurface(seed,x,y)==='water'?'#218c9f':h>127?'#dbe8ec':h>78?'#767b79':'#638555'):farColour(seed,z,i,jj,edge)).convertSRGBToLinear()
    base[n*3]=c.r;base[n*3+1]=c.g;base[n*3+2]=c.b
   }
   j.a=end+1
   if(j.a<=N)return
   rows=Math.max(0,rows-(end-a0+1))
   if(!rows)return
  }
  const H=(a,k)=>hs[Math.max(0,Math.min(N,a))*W+Math.max(0,Math.min(N,k))]
  const end=Math.min(N,j.b+rows-1)
  for(let a=j.b;a<=end;a++)for(let k=0;k<=N;k++){
   const n=a*W+k,p=n*3
   pos[p]=x0+k*C;pos[p+1]=hs[n]-cov[n];pos[p+2]=-(y0+a*C)
   const sx=(H(a,k+1)-H(a,k-1))/(2*C),sy=(H(a+1,k)-H(a-1,k))/(2*C),lit=Math.min(1.16,Math.max(.68,1+((.53*sx-.25*sy+.81)/Math.hypot(sx,sy,1)-.81)*5.5))
   col[p]=base[p]*lit;col[p+1]=base[p+1]*lit;col[p+2]=base[p+2]*lit
  }
  j.b=end+1
  if(j.b>N)j.done=true
 }
 farCommit(j,vi){
  const M=this.farM||(this.farM=[]),F=M[vi],{N,W,S,pos,col,hs,base,cov,seed,cx,cy,x0,y0}=j
  const fit=F?.geometry?.getAttribute('position')?.count===S
  if(fit){
   const P=F.geometry.getAttribute('position'),K=F.geometry.getAttribute('color')
   P.array.set(pos);K.array.set(col)
   P.needsUpdate=true;K.needsUpdate=true
   F.geometry.boundingSphere=null;F.geometry.boundingBox=null
  }else{
   const geo=new T.BufferGeometry()
   geo.setIndex(new T.BufferAttribute(farIndex(N,W),1))
   // COPIES, because pos and col are this view's pooled scratch and the next rebuild writes over
   // them. Only the first build of a view ever comes down here; every one after it is the branch
   // above, which copies into the geometry's own arrays.
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));geo.setAttribute('color',new T.BufferAttribute(new Float32Array(col),3))
   if(F){F.geometry.dispose();F.geometry=geo}else{M[vi]=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}));this.scene.add(M[vi])}
  }
  // The mesh now HOLDS the sample set this job wrote, so the next rebuild must write into the other
  // one (farBegin picks P.k^1). Nothing else may move this.
  if(j.P)j.P.k=j.w
  M[vi].userData={seed,cx,cy,x0,y0,hs,base,cov};M[vi].visible=true
 }
 // HOW MUCH OF THE WORLD ROUND YOU IS STILL UNBUILT - the question the warm-up before the first
 // displayed frame asks, and the only thing that tells it when it may hand the game over.
 //
 // It counts chunk MESHES, not frames and not milliseconds, and it asks from the place and with the
 // radius sync() last used (syncAt, reachR) through the want test sync() itself uses, so the two
 // cannot drift apart: a chunk this says is missing is a chunk the next frame would stop to build.
 // Ask it with a focus of your own and you will get a different question - see the note at reachR.
 unbuilt(g,f=this.syncAt||g.p){
  const R=this.reachR||150
  let n=0
  for(const b of g.world.chunks.values()){
   const dx=b.x+24-f.x,dy=b.y+24-f.y,d=Math.hypot(dx,dy)
   if(d>R+overR(b,dx,dy,f.a,d))continue
   const e=this.chunks.get(b.id)
   if(!e||e.ver!==this.ver(b))n++
  }
  return n
 }
 // WHAT STANDS IN THE HEADLIGHTS, handed to the ground shader as boxes.
 //
 // The 2D glows have been ray-tested against the things near you since city/occlude.js, which is why a
 // headlight behind a wall stopped showing through it. The POOL on the road had no such test: the
 // shader knows the world only through its uniforms, so it painted its wedge flat across kerbs, fences
 // and walls as if none of them were there. Robert, at a night shot: "why do the lights just go throuhg
 // buildings it looks so glitchy, we need to fix this even if it means rebuilding the light system."
 //
 // So the few things actually inside the cone are measured once a frame and sent over as footprints
 // with a bottom and a top, and the shader tests the line from the lamp to each fragment against them.
 // Nearest first - a near box shadows far more ground than a far one, and anything past BEAM_REACH is
 // already inside the beam's own falloff.
 beamBoxes(g,ax,ay){
  const cut=this.cut,bx=cut.uBeam.value.x,by=-cut.uBeam.value.z
  const near=this.beamNear||(this.beamNear=[])
  let n=0
  for(const o of g.world.near(bx+ax*BEAM_REACH*.5,by+ay*BEAM_REACH*.5,BEAM_REACH*.62)){
   if(o.gone||o.inner||!o.block||!(o.h>.25))continue
   const ex=o.x-bx,ey=o.y-by,d=ex*ax+ey*ay
   if(d<.8||d>BEAM_REACH)continue
   // inside the cone, give or take the thing's own width: the cone opens as headBeam says it does
   if(Math.abs(ey*ax-ex*ay)>2.6+.45*d+Math.max(o.w,o.l)*.5)continue
   let k=n<BEAM_BLOCKERS?n++:-1
   if(k<0){let far=0;for(let i=1;i<n;i++)if(near[i].d>near[far].d)far=i;if(near[far].d<=d)continue;k=far}
   near[k]={o,d}
  }
  for(let i=0;i<n;i++){
   const o=near[i].o
   // (a bridge or a ramp carries where its deck is, not a height off the ground - as hidden() reads it)
   let lo,hi
   if(o.type==='span'){lo=Math.min(o.a0,o.a1)-.6;hi=Math.max(o.a0,o.a1)+.05}
   // The top of the box is what is DRAWN, not the height the world gives the thing - see hidden()
   // below for the measurement. A roof shades the headlight pool exactly as a wall does, and a
   // house draws 3.26 m higher than it declares.
   else{const base=this.gnd(o.x,o.y)+(o.z||0);lo=base+(o.z0||0);hi=base+drawnTop(o)}
   cut.uBlockXZ.value[i].set(o.x-o.w/2,o.x+o.w/2,-(o.y+o.l/2),-(o.y-o.l/2))
   cut.uBlockY.value[i].set(lo,hi)
  }
  cut.uBlockN.value=n
 }
 // vi: WHICH VIEW is about to be drawn. Everything in here that is kept from one frame to the next and
 // keyed on where the camera is - the far relief for now - needs one copy per view, or two split-screen
 // cameras standing in two places throw each other's cache away once a frame each. See far().
 // `sight` is how far this view actually SEES on the ground; `reach` is how far chunk meshes are
 // built, which is the sight plus prefetch (drive() has the whole account). A caller that has a
 // frustum to ask passes both; one that only knows a radius passes it once and nothing changes.
 sync(g,t,f=g.p,reach=150,vi=0,sight=reach){
  // HOW FAR AWAY A BODY HAS TO BE BEFORE NOBODY CAN SEE IT - published for the simulation, because
  // this file is the only one that knows how far it draws.
  //
  // `viewReach` is the distance to the furthest corner of the picture plus six tenths of a chunk of
  // prefetch, maximised over every live view (drive, chase, on foot, each half of a split screen);
  // every caller of sync() has just written its own into it. A body past it is past the far corner
  // of every picture being drawn, by at least a chunk's half-diagonal. city/traffic.js drops traffic
  // beyond this to a cheap kinematic update instead of a full physics body step - it keeps driving
  // its route, it just stops paying for suspension, ground and collision that nobody can see.
  //
  // TUNE.farCoast is the developer's dial on it, in multiples of that reach. At 8 the radius is
  // further than traffic is ever kept (traffic.js KEEP is 222 m), so nothing is ever cheap and the
  // game steps every body exactly as it did before - the top of the range is the old behaviour, as
  // it is for catchUp, chunkRate and reliefRows.
  g.coastFrom=Math.max(g.viewReach||0,reach)*TUNE.farCoast
  const car=f.driveCar||f
  this.env.refresh(g,f,this.st)
  this.shadowKey=Math.round((this.st?.hour??13)*6)
  let relit=0
  this.cut.uMist.value=this.st?.fog||0;this.cut.uWind.value=this.st?.reduce?0:t*.19
  this.cut.uBasin.value.set(ridgeI(g.seed)*48,g.world.runoff||0,g.world.soil||0)
  this.cut.uPool.value=this.st?.wet||0
  this.cut.uWet.value=Math.max(this.st?.rain||0,this.cut.uPool.value*.84)
  this.cut.uLight.value=0
  this.cut.uBlockN.value=0
  if(car.hp>0&&car.p?.cls==='car'){
   const a=car.a+(car.steer||0)*.085
   this.cut.uBeam.value.set(car.x+Math.sin(car.a)*car.p.l*.44,this.gnd(car.x,car.y)+(car.z||0)+.8,-car.y-Math.cos(car.a)*car.p.l*.44)
   this.cut.uAxis.value.set(Math.sin(a),-Math.cos(a))
   this.cut.uLight.value=Math.max(this.st?.night||0,this.cut.uWet.value*.45)
   if(this.cut.uLight.value>.02)this.beamBoxes(g,Math.sin(a),Math.cos(a))
  }
  this.world=g.world;for(const mt of [this.waterMat,this.lavaMat,this.iceMat])if(mt)mt.uniforms.uT.value=t
  for(const e of this.chunks.values()){for(const s of e.turning||[])s.rotation.z=t*.9+s.userData.sail;for(const s of e.beams||[])s.rotation.y=t*.75}
  this.streets??=new Streets(this.scene)
  this.streets.draw(g,f,this.st,sight)
  this.marks(g,t)
  this.rubber??=new Rubber(this.scene)
  this.rubber.draw(g)
  // the chunks: build what's near, drop what's gone (a couple a frame, so it never stutters)
  // Build the nearest 84 metres immediately, then favour the direction of travel.
  // HOW FAR OUT CHUNK MESHES ARE BUILT. The floor used to be a flat 150 m, and that is the wrong
  // number for the view the game starts in. `reach` is this camera's own sight, worked out ten lines
  // above the call to sync() from the very frustum being drawn, and in the default driving view it is
  // 72 m - the corners of the picture plus six tenths of a chunk, so about 43 m of ground is actually
  // on screen. A flat 150 m therefore built, kept and traversed four times the area the player can
  // see, in the one view a phone is most likely to be in. (Worse: the 'low' graphics setting, which
  // the governor turns on by itself at quality 0.6, multiplies `reach` by .78 - and the flat floor
  // swallowed that whole, so the setting meant to help a struggling device did nothing at all here.)
  //
  // The floor is now the view's own reach plus a chunk's half-diagonal, capped at the old 150. A
  // chunk is 48 m square and `d` below is measured to its CENTRE, so a chunk centred at reach+34
  // still has its nearest corner on the far edge of the picture: nothing that was ever drawn stops
  // being drawn. Every other caller of sync() passes 150, 190, 238 or the chase camera's 264 and so
  // is left exactly as it was - this only moves for a view that sees less than 116 m.
  const floor=Math.min(150,reach+34)
  const want=new Set,R=Math.max(floor,reach*(this.st?.graphics==='low'?.78:this.st?.graphics==='high'?1.08:1)),pending=[];let built=0
  // The reach this view actually used AND the focus it used it from, so the warm-up before the first
  // displayed frame can ask unbuilt() about the SAME band this call built rather than about a number
  // written down twice. The focus matters as much as the radius: overR() adds up to 72 m in front of
  // a focus that HAS a heading, and the flat driving view passes a camera centre that has none - so
  // asking the same question with the car (which does) names chunks this view will never build, and a
  // warm-up waiting for those would never finish. It cost this agent an afternoon.
  this.reachR=R;this.syncAt={x:f.x,y:f.y,a:f.a}
  if(this.seed!==g.world.seed){this.seed=g.world.seed;for(const e of this.chunks.values())this.dropChunk(e);this.chunks.clear();if(this.farM){for(const F of this.farM)if(F){this.scene.remove(F);F.geometry.dispose();F.material.dispose()}this.farM=null}this.farJob=null}
  this.farTick(g,f.x,f.y,vi,Math.max(1,Math.round(TUNE.reliefRows)))
  for(const b of g.world.chunks.values()){
   const dx=b.x+24-f.x,dy=b.y+24-f.y,d=Math.hypot(dx,dy)
   const front=f.a==null?0:Math.max(0,dx*Math.sin(f.a)+dy*Math.cos(f.a))
   if(d>R+overR(b,dx,dy,f.a,d))continue
   want.add(b.id)
   const e=this.chunks.get(b.id)
   if(e&&e.ver===this.ver(b)){
    if(e.shadow.userData.sun!==this.shadowKey&&relit<4){
     this.shadowsOf(b,e.shadow);relit++
    }
    // Pick-ups turn and bob. The BOB was already phased off each one's x; the SPIN was not, so every
    // coin on a street faced the same way at the same moment and a row of them read as one object
    // rotating rather than as a row of coins. Same phase term, so the two motions stay in step with
    // each other on any given pick-up. (Found by the agent that renovated them, which could not fix
    // it - this file was not theirs.)
    for(const ch of e.group.children)if(ch.userData.spin){const ph=ch.position.x+ch.position.z*.7
     ch.rotation.y=t*1.6+ph;ch.position.y=(ch.userData.base||0)+(ch.userData.lift??.45)+Math.sin(t*3+ph)*.12}continue}
   pending.push({b,d,priority:d-front*.48-(b.pass!=null&&b.i===0&&b.j===13?78:0)})
  }
  pending.sort((a,b)=>a.priority-b.priority)
  // THIS BUDGET IS PER VIEW, AND THAT WAS MEASURED RATHER THAN ASSUMED. Making it one budget per
  // FRAME, shared between the split-screen views with the first claim rotating so none can be
  // starved, was built and measured and NOT shipped: capping work per frame defers it rather than
  // removing it, so all it can buy is a lower peak, and once the build-and-drop churn above was out of
  // the way the peak was no longer what was wrong. At four players driving at 60 m/s it moved
  // `city.quality` not at all (0.6 either way) and p50 inside the noise, while the world finished
  // building 47 m closer at the tenth percentile (152 m to 105 m) in the flat driving view, and in a
  // view that actually sees that far - on foot, R=190, fog plane at 165 - from ~184 m, just out of
  // sight, to ~102 m, well inside it. Chunks reaching this 84 m close zone still unbuilt roughly
  // tripled. The whole table is in PERFORMANCE.md, "Split screen, measured properly". Do not re-make
  // that trade without re-measuring it: the figure it was first proposed against was nine tenths
  // somebody else's bug.
  const buildStart=performance.now()
  for(const {b,d} of pending){
   if(d>84&&built&&(built>=3||performance.now()-buildStart>2.5))continue
   this.chunk(b);built++
  }
  // Keep the other split-screen player's meshes and a margin behind turns - and keep ANYTHING a view
  // is still asking for: the same overR() the want test above uses, plus 45 m of hysteresis.
  for(const [id,e] of this.chunks)if(!want.has(id)){
   const b=g.world.chunks.get(id)
   if(b&&g.players.some(q=>{
    const a=q.car||q.walker;if(!a)return false
    const dx=b.x+24-a.x,dy=b.y+24-a.y,d=Math.hypot(dx,dy)
    return d<Math.max(R,g.viewReach||0)+45+overR(b,dx,dy,a.a,d)
   }))continue
   this.dropChunk(e)
   this.chunks.delete(id)
  }
  // the cars
  const seen=new Set
  for(const a of g.race?.ug?g.cars.concat(g.race.cars):g.cars){
   // (wreckTag: without it the mesh built while the vehicle was alive is kept and reused after it
   //  dies, which is what left a destroyed plane sitting in the street in showroom paint)
   const key=a.id+'|'+a.model+'|'+a.paint+'|'+a.who+(a.cop?'|cop':'')+'|'+[a.look,a.flat,a.lostWheel,a.lostDoor,a.lostBumper].join(':')+wreckTag(wreckOf(a));seen.add(key)
   let m=this.cars.get(key);if(!m){m=this.carMesh(a);this.cars.set(key,m);this.scene.add(m)}
   if(a===f)this.focusCar=m
   // (nose up or down - a.pitch - and banked - a.lean - as the 2D view poses it; rolled over - a.flip)
   const pose=suspension(a,m.userData.pose??={})
   const low=m.userData.wheels&&(a.lostWheel||a.flat)
   if(low){
    pose.bank+=low[0]==='L'?-.05:.05
    pose.pitch+=low[1]==='F'?-.032:.032
   }
   m.rotation.order='YXZ';m.position.set(a.x,this.gnd(a.x,a.y)+(a.z||0)-(a.sunk||0),-a.y);m.rotation.set(pose.pitch+(a.tpitch||0),-a.a,(a.flip||0)*(a.flipDir||1)-pose.bank+(a.troll||0))
   if(m.userData.wheels){
    const lift=(a.spring||0)-(low?.052:0),roll=a.roll||0
    m.rotation.z+=roll
    m.position.y+=lift+.83*(1-Math.cos(roll))
    for(const {tire,hub,radius,axle} of m.userData.wheels){
     const corner=(tire.position.x<0?'L':'R')+(axle<0?'F':'B')
     tire.visible=a.lostWheel!==corner
     // down on its rims: a wreck's tyres are all flat, not just the one you shot out. The wheels are
     // this view's own meshes and not boxes a model drew, so city/wreck.js never sees them.
     tire.scale.y=radius*1.89*(a.flat===corner||a.hp<=0?.63:1)
     tire.position.y=tire.scale.y*.5-lift+pose.bank*tire.position.x+pose.pitch*tire.position.z
     tire.rotation.y=axle<0?-(a.steer||0)*.43-(a.rackDamage||0)*.13:0
     hub.rotation.x=-(a.travel||0)/radius
    }
    // Deform only the driven car's private copy. Shared parked and traffic meshes stay intact.
    const stage=a.hp<45?2:a.hp<80?1:0,stamp=stage+(a.dent||'')+(a.crush?JSON.stringify(a.crush):'')
    if(stamp!==m.userData.stamp){
     m.userData.stamp=stamp
     if(m.geometry!==m.userData.stock)m.geometry.dispose()
     m.geometry=m.userData.stock
     if((stage||a.crush)&&a.dent){
      m.geometry=m.geometry.clone()
      const pos=m.geometry.attributes.position
      for(const [corner,depth] of Object.entries(a.crush||{[a.dent]:stage})){
      const side=corner[0]==='L'?-1:1,end=corner[1]==='F'?-1:1
      for(let j=0;j<pos.count;j++){
       const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
       const crush=Math.max(0,end*z-a.p.l*.25)*Math.max(0,.55+side*x/a.p.w)*Math.min(depth,stage+1)
       pos.setXYZ(j,x-side*.09*crush,y+.09*crush*Math.sin(y*10),z-end*.24*crush)
      }
      }
     }
    }
   }
   if(m.userData.crack)m.userData.crack.visible=a.glass>0
   // (a boat or a jet ski on the water: up and down on the swell, its nose and its sides tipped with it)
   if(a.p.cls==='boat'&&a.surface==='water'&&a.hp>0&&!(a.z<-.05)){
    const s=Math.sin(a.a),c=Math.cos(a.a),L=a.p.l*.5,W=a.p.w*.5,h0=this.waveAt(a.x,a.y,t)
    m.position.y+=h0;m.rotation.x+=Math.atan2(this.waveAt(a.x+s*L,a.y+c*L,t)-this.waveAt(a.x-s*L,a.y-c*L,t),2*L)
    m.rotation.z+=Math.atan2(this.waveAt(a.x+c*W,a.y-s*W,t)-this.waveAt(a.x-c*W,a.y+s*W,t),2*W)
   }
   // (the UFO's tractor beam - chaos.js: a green cone down to the car it's lifting)
   if(a.who==='ufo'){let bm=m.userData.beam;if(!bm){bm=new T.Mesh(new T.CylinderGeometry(1.4,3.8,1,24,1,true).translate(0,-.5,0),keepAlpha(new T.MeshBasicMaterial({color:0x8dff9a,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide})));m.add(bm);m.userData.beam=bm}bm.visible=a.beam>0;bm.scale.set(1,Math.max(1,(a.z||0)+.2),1)}
   if(m.userData.rotor)this.spinRotor(m.userData.rotor,a.rotor??((a.z>.2||a.v>.5)?t*32:0))
   if(m.userData.prop)m.userData.prop.rotation.z=a.prop??t*(a.v>.5?40:0)
   if(a.glass>0&&a.p.cls==='car'){
    // ownGeo/ownMat: both are sized and coloured for this one car, so both belong to this mesh and are
    // disposed with it. Without the marks they survived every eviction (40 of them in two minutes).
    if(!m.userData.crack){const G=Model.glass(a),d=new T.Mesh(new T.PlaneGeometry(G.w*.96,G.cab*.94),new T.MeshBasicMaterial({map:cracks(),transparent:true,depthWrite:false,side:T.DoubleSide}))
     d.userData.ownGeo=true;d.userData.ownMat=true
     d.position.set(0,G.top+G.cab/2,-(G.front+.03));m.add(d);m.userData.crack=d}
    m.userData.crack.material.opacity=Math.min(1,.35+a.glass*.75)
   }
   // a police car's lights: red and blue in turn while it's driven (yours too, once you've stolen it)
   if(a.cop&&a.p.cls==='car'){
    if(!m.userData.beacon){const G=Model.glass(a),y=G.top+G.cab+.36,z=-(G.cy+.27),bx=new T.BoxGeometry(a.p.w*.38,.25,.42)
     const red=new T.Mesh(bx,new T.MeshBasicMaterial({color:0xff4a5c})),blue=new T.Mesh(bx,new T.MeshBasicMaterial({color:0x4aa8ff}))
     // The box is sized from this car's width, so it is this mesh's own - but only ONE of the two may
     // claim it, or the second dispose() frees a geometry that has already been freed.
     red.userData.ownGeo=true;red.userData.ownMat=true;blue.userData.ownMat=true
     red.position.set(-a.p.w*.193,y,z);blue.position.set(a.p.w*.193,y,z);m.add(red,blue);m.userData.beacon=[red,blue]}
    const on=siren(a,20),ph=Math.sin(t*16+a.id)>0;m.userData.beacon[0].visible=on&&ph;m.userData.beacon[1].visible=on&&!ph
   }
   // under it, on the ground, as in 2D: its shadow (cast away from the sun, further the higher it is), a soft dark
   // spot when it's low, the police lights' glow, the brake lights' glow
   if(!m.userData.ground){
    // the same shared unit plane as the glows (glowGeo, top of file) - this was a fresh PlaneGeometry
    // per car mesh, and like them it was never disposed
    const sh=new T.Mesh(glowGeo(),this.carShade||(this.carShade=new T.MeshBasicMaterial({color:new T.Color(0x242039).convertSRGBToLinear(),transparent:true,opacity:.35,depthWrite:false})))
    m.userData.ground=[sh,flatGlow('black',.72),flatGlow('red',.61),flatGlow('blue',.61),flatGlow('red',.53)];this.scene.add(...m.userData.ground)
    // FIVE OBJECTS A CAR, AND MOST FRAMES ONLY TWO OF THEM ARE PUT ANYWHERE. The soft spot is only
    // there while the car is low, the red and blue glows only while a siren is on, the brake glow
    // only while it is braking - but three.js recomposes the matrix of EVERY object in the scene
    // before every render whether it moved or not, so an ordinary parked car was paying for a
    // police light and a brake light it does not have. 51 cars is 255 of these; two are posed.
    // So the pose writes the matrix itself (put() below) and the renderer is told not to. Identical
    // numbers - updateMatrix() is the very call that was being made on our behalf - and nothing can
    // be left stale, because every one of the four is posed in the same frame it is made visible.
    for(const o of m.userData.ground)o.matrixAutoUpdate=false
   }
   const [sh,soft,gr,gb,brake]=m.userData.ground,ca=Math.cos(a.a),sa=Math.sin(a.a),z=a.z||0,{w,l}=a.p
   const put=(o,u,v,sx,sz)=>{const X=a.x+u*ca+v*sa,Y=a.y-u*sa+v*ca;o.position.set(X,this.gnd(X,Y)+.07,-Y);o.rotation.y=-a.a;o.scale.set(sx,1,sz);o.updateMatrix()}
   const light=this.st?.air,stretch=1+1.45*(light?.gold||0)
   this.carShade.opacity=.36*(1-.62*(light?.cover||0))*(1-.45*(this.st?.night||0))
   const sunDir=this.cut.uSun.value,dx=-sunDir.x*.88*stretch+z*.32,dy=sunDir.z*.88*stretch-z*.28
   put(sh,dx*ca-dy*sa,dx*sa+dy*ca,w+.26,l);soft.visible=z<1
   if(soft.visible){
    soft.material.opacity=.74*(1-z)
    put(soft,0,0,w*1.94,l*1.42)
   }
   const sir=siren(a,0),red=Math.sin(t*16+a.id)>0;gr.visible=sir&&red;gb.visible=sir&&!red;if(sir)put(red?gr:gb,0,0,w*3.1,l*1.95)
   const slick=this.cut.uWet.value
   // (a wreck's lights are out. city/game.js holds a destroyed vehicle on full brake so it stays
   //  put, which used to leave two red lamps glowing under a burnt-out hull)
   brake.visible=a.hp>0&&z<1&&(a.brake>.2||slick>.05&&this.st.night>.12)
   if(brake.visible){
    brake.material.opacity=(a.brake>.2?.58:.23)*(1-z)
    put(brake,0,-l/2-.28-slick*.79,w*1.46,2.38+slick*3.7)
   }
   m.visible=true
  }
  // EVICTING A CAR MESH HAS TO GIVE THE GPU BACK WHAT THE MESH OWNED, and it did not.
  //
  // Robert, on the published site: "it keeps reloading the page randomly". Nothing here reloads the
  // page - there is no location.reload, no meta refresh, no service worker. A phone DISCARDS a tab
  // that costs too much and re-runs it when you look again, which from the player's side is exactly
  // a random reload. So the question was whether this page grows, and tools/soak.mjs measured it:
  // driving the same road out and back, ten laps, live GPU geometries went 59 -> 922 and were still
  // climbing, while chunks held at 49, textures plateaued at 176, and the number of geometries
  // ACTUALLY IN THE SCENE never moved (chunk 125, car 34, everything else 252). Nothing was being
  // added to the world. Things were being taken OUT of it and never handed back.
  //
  // This line was half of it. It disposed `privateGeo` and, on the player's own car, a replaced
  // `stock` geometry - and then called scene.remove() on a mesh with CHILDREN. Every text on a car
  // (number plates, signs, liveries) is a child with a PlaneGeometry of its own, made fresh per mesh
  // by textMesh() above; `userData.ground` holds more meshes, removed from the scene and otherwise
  // forgotten. Traffic churns this map constantly - 45 to 60 entries, rebuilt whenever a car's key
  // changes - so those leaked by the hundred over a few minutes.
  //
  // Now it traverses. `ownGeo` is the marker a mesh sets when its geometry belongs to it alone; the
  // wheel boxes, the rotor, the propeller and the cached body geometries are shared and must NOT be
  // disposed here - disposing a shared geometry empties every other car using it, which is a far
  // worse bug than the leak. That is why this asks the mesh rather than guessing from the type.
  const freeOwn=o=>{
   if(o.userData?.ownGeo&&o.geometry)o.geometry.dispose()
   // ...and a material the mesh made for itself. The glows under a car each carry their own
   // MeshBasicMaterial (their map and opacity differ); the shadow shares this.carShade and must not be
   // touched, which is why this asks the mesh instead of disposing whatever it finds.
   if(o.userData?.ownMat&&o.material)o.material.dispose()
  }
  for(const [k,m] of this.cars)if(!seen.has(k)){
   m.userData.privateGeo?.dispose()
   if(m.userData.stock&&m.geometry!==m.userData.stock)m.geometry.dispose()
   m.traverse(freeOwn)
   this.scene.remove(m)
   for(const s of m.userData.ground||[]){s.traverse?.(freeOwn);this.scene.remove(s)}
   this.cars.delete(k)
  }
  // AND THE BODY CACHE ITSELF HAD NO CEILING. `carGeo` is keyed by model, paint, who, cop and wreck
  // tag, and nothing has ever deleted from it: 128 entries after one lap, 227 after seven, still
  // going. Every entry is a whole merged car body. It is a cache, so it must behave like one.
  //
  // A GEOMETRY IN USE IS NEVER DROPPED. The live set is read from the meshes that survived the
  // eviction above, not assumed - dropping one that a visible car is drawn from would blank that car.
  // The cap is set against what is actually on screen: this map holds 45-60 car meshes at a time, so
  // 96 bodies is well over a screenful of distinct ones and still a ceiling.
  if(this.carGeo.size>96){
   const live=new Set();for(const m of this.cars.values()){live.add(m.geometry);if(m.userData.stock)live.add(m.userData.stock)}
   for(const [k,g] of this.carGeo){
    if(this.carGeo.size<=96)break
    if(live.has(g))continue
    g.dispose();this.carGeo.delete(k)
   }
  }
  // the crew: their fighters, walking and aiming (and riding their motorcycles)
  this.foamReset()
  // (`f` is sync's focus body HERE; inside the loop below `f` is the fighter's model and shadows
  //  it, which is why the focus is taken now - comparing against the shadowed one is always false)
  const crew=new Set,focus=f;let diver=null
  for(const q of g.players||[]){
   const w=q.walker,bike=q.car&&(q.car.p.cls==='bike'||q.car.p.kind==='jetski')?q.car:null,b=w||bike
   // (out - but your body stays where you fell while the death camera's on it: dead)
   if(!b||q.out&&this.dead!==q.idx)continue
   const key=q.idx+'|'+q.ch+'|'+q.pal;crew.add(key)
   let f=this.fighters.get(key);if(!f){f=fighter(q.ch,q.pal);f.group.scale.setScalar(1.15);this.fighters.set(key,f);this.scene.add(f.group)}
   // SWIMMING, on the water's own moving surface (waveAt). crew.js poses the body and hands back how
   // far into the crawl it is - 0 treading water, 1 swimming along - and everything here is read off
   // that one number, so there is no frame where the body is half in one pose and half in the other.
   //
   // HOW DEEP IT FLOATS was the other half of Robert's complaint. Treading water the old code sank the
   // model .88 m, which on a 1.15-scale fighter leaves the chest, the belly and both hips out of the
   // water - and because this water is nearly clear (waterOf: alpha tops out well under 1, so you see
   // straight through it) the legs show too, and the whole thing read as standing ON the sea. SHOULDER
   // is the depth that puts the waterline under the chin and nothing else above it.
   f.group.rotation.order='YXZ'
   if(w&&w.swim){
    const k=swimPose(f,w.moving,t),lerp=(a,b)=>a+(b-a)*k
    const top=this.swimTop(b.x,b.y,t)
    const SHOULDER=1.02,CRAWL=.46
    const dip=Math.min(1,(w.dive||0)/1.2)
    f.group.position.set(b.x,top-lerp(SHOULDER,CRAWL)-(w.dive||0),-b.y)
    // upright to tip forward into the crawl, and nose-down again while you are going under
    f.group.rotation.set(Math.max(-1.55,lerp(-.07,-1.12)-dip*.5),-b.a,0)
    // the waterline itself: a ring of foam round you where you break the surface, so that being IN the
    // water is unmistakable even where the water is clear enough to see your legs through
    this.foam(b.x,b.y,top,t,1-dip,.62+.18*k)
    if(b===focus||w===focus)diver=w     // the reef is built round whoever this view is following
   }else{
    unswim(f)
    f.group.position.set(b.x,this.gnd(b.x,b.y)+(b.z||0)+(bike?.55:0),-b.y);f.group.rotation.set(0,-b.a,0)
    if(w&&w.down>0)f.group.rotation.z=1.2*Math.sin(Math.min(1,w.down*2)*Math.PI/2)
    pose(f,w?w.phase:0,!!w&&w.moving)
   }
   // a parachute over them (out of an aircraft up high: city/walker.js)
   const chute=!!(w&&w.chute&&w.z>0)
   if(chute&&!f.chute){
    // the canopy in red and white panels, and its lines down to the shoulders
    const c=new T.Group,n=10
    for(let k=0;k<n;k++){const p=new T.Mesh(new T.SphereGeometry(1.55,3,6,k*Math.PI*2/n,Math.PI*2/n,0,Math.PI/2.2),new T.MeshBasicMaterial({color:k%2?0xfff3e4:0xff4a3a,side:T.DoubleSide}));p.scale.set(1,.62,1);c.add(p)}
    const lm=new T.LineBasicMaterial({color:0xf4f1ea}),pts=[]
    for(let k=0;k<6;k++){const a=k*Math.PI/3;pts.push(new T.Vector3(Math.cos(a)*1.45,.2,Math.sin(a)*1.45),new T.Vector3(Math.cos(a)*.18,-1.75,Math.sin(a)*.12))}
    c.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),lm));c.position.y=3.3;f.group.add(c);f.chute=c
   }
   if(f.chute)f.chute.visible=chute
   if(f.tailMats)for(const m of f.tailMats){m.transparent=true;m.opacity=.38;m.depthWrite=false}
   f.group.visible=!(w&&w.inv>0&&!w.downed&&Math.sin(t*40)>0)
  }
  for(const [k,f] of this.fighters)if(!crew.has(k)){this.scene.remove(f.group);this.fighters.delete(k)}
  this.reef(g,diver,t)
  // the last wanted levels (chaos.js): the mines on the road - plain to see, from well off: a dark mine in a yellow
  // hazard ring, a red light blinking on top, and a red danger ring pulsing on the road round it - and tanks' shells
  const mp=this.minePool||(this.minePool=[]);let nm=0
  for(const mi of g.mines||[]){let o=mp[nm++];if(!o){
    o=new T.Group;const M=c=>new T.MeshBasicMaterial({color:c})
    const ring=new T.Mesh(new T.CylinderGeometry(.82,.86,.12,16),M(0xffd23f));ring.position.y=.06
    const hz=new T.Mesh(new T.CylinderGeometry(.84,.88,.04,16,1,true),M(0x1b1b22));hz.position.y=.13;hz.scale.set(1,1,1)
    const body=new T.Mesh(new T.CylinderGeometry(.62,.7,.26,16),M(0x2f3a26));body.position.y=.15
    const cap=new T.Mesh(new T.CylinderGeometry(.26,.3,.12,12),M(0xa8b0ba));cap.position.y=.34
    const l=new T.Mesh(new T.SphereGeometry(.2,10,8),M(0xff1a1a));l.position.y=.46
    const glow=new T.Mesh(new T.RingGeometry(1.25,1.75,32).rotateX(-Math.PI/2),keepAlpha(new T.MeshBasicMaterial({color:0xff2a2a,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide})));glow.position.y=.05
    const halo=new T.Mesh(new T.CircleGeometry(1.25,32).rotateX(-Math.PI/2),keepAlpha(new T.MeshBasicMaterial({color:0xff2a2a,transparent:true,opacity:.22,depthWrite:false})));halo.position.y=.04
    o.add(halo,glow,ring,hz,body,cap,l);o.userData={light:l,glow,halo};this.scene.add(o);mp.push(o)}
   const k=(Math.sin(t*6+mi.id)+1)/2
   o.visible=true;o.position.set(mi.x,this.gnd(mi.x,mi.y),-mi.y);o.userData.light.visible=Math.sin(t*9+mi.id)>-.3
   o.userData.glow.scale.setScalar(1+k*.35);o.userData.glow.material.opacity=.45+k*.45;o.userData.halo.material.opacity=.12+k*.18}
  for(let i=nm;i<mp.length;i++)mp[i].visible=false
  const sp=this.shellPool||(this.shellPool=[]);let ns=0
  for(const s of g.shells||[]){let o=sp[ns++];if(!o){o=new T.Mesh(new T.SphereGeometry(.28,8,6),new T.MeshBasicMaterial({color:0x2a2830}));this.scene.add(o);sp.push(o)}o.visible=true;o.position.set(s.x,this.gnd(s.x,s.y)+s.z,-s.y)}
  for(let i=ns;i<sp.length;i++)sp[i].visible=false
  // the police on foot (foot.js): officers and their dogs
  const fm=this.footM||(this.footM=new Map),onFoot=new Set
  for(const f of g.foot||[]){
   onFoot.add(f.id);let m=fm.get(f.id)
   if(!m){m=f.kind==='dog'?k9():officer();m.group.scale.setScalar(f.kind==='dog'?.98:1.12);fm.set(f.id,m);this.scene.add(m.group)}
   // in deep water they swim, exactly as the crew do (foot.js f.swim) - the thing Robert caught them
   // not doing. Nothing here lets one stand on open sea: the walking branch is the else.
   m.group.rotation.order='YXZ'
   if(f.swim){
    const k=swimPose(m,f.moving,t),lerp=(a,b)=>a+(b-a)*k
    const top=this.swimTop(f.x,f.y,t)
    m.group.position.set(f.x,top-lerp(1.02,.46),-f.y)
    m.group.rotation.set(lerp(-.07,-1.12),-f.a,0)
    this.foam(f.x,f.y,top,t,1,.58+.18*k)
   }else{
    unswim(m)
    m.group.position.set(f.x,this.gnd(f.x,f.y)+f.z,-f.y);m.group.rotation.set(0,-f.a,f.down>0?1.3:0)
    pose(m,f.phase,f.moving)
   }
  }
  for(const [id,m] of fm)if(!onFoot.has(id)){this.scene.remove(m.group);fm.delete(id)}
  this.foamSweep()
  // shots: tracers from the gun to what they hit
  // the 2D view's particles (game.js spray: sparks, dust, smoke, embers): little boxes in one instanced mesh, shrinking
  // as they fade (three r128: colour every slot once while count is the whole capacity, then change count)
  if(!this.parts){
   this.parts=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),FX_POOL);this.parts.frustumCulled=false
   for(let i=0;i<FX_POOL;i++)this.parts.setColorAt(i,new T.Color(1,1,1));this.scene.add(this.parts)
   this.pm=new T.Matrix4();this.pq=new T.Quaternion();this.ps=new T.Vector3();this.pp=new T.Vector3();this.pc=new T.Color();this.pe=new T.Euler()
  }
  this.drawBlast(g)
  let np=0
  for(const f of g.fx){
   if(f.tracer||f.boom||f.blast||f.shard||np>=FX_POOL)continue
   const k=Math.max(0,1-f.age/f.dur);if(k<=0)continue
   const sz=f.smoke?f.size*(1+f.age*2.25):f.size,fade=f.smoke?k*.9+.1:k*.6+.4
   this.pp.set(f.x,this.gnd(f.x,f.y)+(f.z||0),-f.y);this.pe.set(f.panel?f.age*10:0,f.age*7,0);this.pq.setFromEuler(this.pe);this.ps.set(f.smoke?sz:sz*1.68,f.smoke?sz:sz*.4,sz).multiplyScalar(fade)
   if(f.panel)this.ps.set(sz*2.7,.13,.21)
   if(f.shape){this.ps.set(...f.shape).multiplyScalar(Math.min(1,k*5));this.pe.set(f.age*5,f.age*4,f.age*7);this.pq.setFromEuler(this.pe)}
   this.pm.compose(this.pp,this.pq,this.ps);this.parts.setMatrixAt(np,this.pm);this.pc.setStyle(f.col.slice(0,7));this.pc.convertSRGBToLinear();this.parts.setColorAt(np,this.pc);np++
  }
  // Settled panels share the existing particle batch.
  for(const f of g.scrap||[]){
   if(np>=FX_POOL)break
   const [w,l,h]=f.shape
   this.pp.set(f.x,this.gnd(f.x,f.y)+.067,-f.y)
   this.pe.set(0,f.x+f.y,0);this.pq.setFromEuler(this.pe)
   this.ps.set(Math.max(w,h),.12,Math.max(.24,Math.min(l,1.1))).multiplyScalar(Math.min(1,f.until-g.t))
   this.pm.compose(this.pp,this.pq,this.ps);this.parts.setMatrixAt(np,this.pm)
   this.pc.setStyle(f.col.slice(0,7)).convertSRGBToLinear();this.parts.setColorAt(np++,this.pc)
  }
  // ONLY THE SLOTS IN USE. `count` already says how many of the pool are drawn, but three.js sends
  // an attribute WHOLE unless it is given a range - so all 240 slots went up every render whether
  // anything had exploded or not, 17.8 KB a frame of nothing. The range resets after each upload.
  this.parts.count=np
  const pr=this.parts.instanceMatrix;pr.updateRange.offset=0;pr.updateRange.count=np*16;pr.needsUpdate=true
  if(this.parts.instanceColor){const pc=this.parts.instanceColor;pc.updateRange.offset=0;pc.updateRange.count=np*3;pc.needsUpdate=true}
  // things knocked flying (game.js loose: bins, cones, crates...): their shapes, tumbling
  this.looseGeo??=new Map;this.loosePool??=[];let nl=0
  for(const o of g.loose||[]){
   if(nl>=40)break
   const key=o.type+'|'+(o.style%4)+'|'+(o.w>o.l);let geo=this.looseGeo.get(key)
   if(!geo){const m=this.m;m.ox=m.oy=m.oz=0;m.pose(0);prop(m,{...o,x:0,y:0});geo=m.geometry();m.texts=[];this.looseGeo.set(key,geo)}
   let mesh=this.loosePool[nl];if(!mesh){mesh=this.loosePool[nl]=new T.Mesh(geo,this.flat);this.loose.add(mesh)}
   mesh.geometry=geo;mesh.visible=true;mesh.position.set(o.x,this.gnd(o.x,o.y)+(o.z||0),-o.y);mesh.rotation.set(o.age*3,o.age*2,0);nl++
  }
  for(let i=nl;i<this.loosePool.length;i++)this.loosePool[i].visible=false
  // (kept and reused, not made new every frame: a gunfight is a lot of them)
  this.pool??=[];this.va??=new T.Vector3;this.vb??=new T.Vector3;let nt=0
  for(const f of g.fx)if(f.tracer&&nt<120){
   const a=this.va.set(f.x,this.gnd(f.x,f.y)+(f.air?f.z:1.25),-f.y),b=this.vb.set(f.x1,this.gnd(f.x1,f.y1)+(f.air?f.z1:1.25),-f.y1)
   let m=this.pool[nt];if(!m){m=this.pool[nt]=new T.Mesh(this.shotGeo,this.shotMat);this.tracers.add(m)}
   const key=f.col||'#fff2a8'
   const bank=this.shotMats||(this.shotMats=new Map())
   let mm=bank.get(key)
   if(!mm){mm=new T.MeshBasicMaterial({color:new T.Color(key).convertSRGBToLinear()});bank.set(key,mm)}
   if(m.material!==mm)m.material=mm
   const fat=f.wide?2.8:1
   m.visible=true;m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(fat,fat,a.distanceTo(b));m.lookAt(b);nt++
  }
  for(let i=nt;i<this.pool.length;i++)this.pool[i].visible=false
  let nb=0
  // AN EXPLOSION IS LAYERS. Each one used to be a fixed yellow sphere inside a fixed orange one,
  // growing together - which is one orange circle whatever size you draw it. Each layer now carries
  // its own colours, its own rate of swelling, whether it RISES as it goes (fire and smoke do; a
  // flash does not) and whether it is a flat ring on the ground rather than a ball.
  for(const f of g.fx)if(f.boom&&nb<14){
   let b=this.booms[nb]
   if(!b){
    const core=new T.Mesh(this.boomGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false}))
    const glow=new T.Mesh(this.boomGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false}))
    b=this.booms[nb]={core,glow};this.scene.add(core,glow)
   }
   const k=f.age/f.dur,r=f.r*(.35+k*.9)
   const lift=(f.lift??.45)*r+(f.rise||0)*k*k
   b.core.material.color.setHex(f.core??0xffd46a).convertSRGBToLinear()
   b.glow.material.color.setHex(f.glow??0xff6a2a).convertSRGBToLinear()
   b.core.position.set(f.x,this.gnd(f.x,f.y)+f.z+lift,-f.y)
   if(f.flat){
    // the shockwave: wide, almost no height, hugging the ground
    b.core.scale.set(r*.92,r*.05,r*.92);b.glow.scale.set(r,r*.03,r)
   }else{
    b.core.scale.setScalar(r*.62);b.glow.scale.setScalar(r)
   }
   // `fade` lets a layer say how much of it there is at all. The ground ring asks for .45: a flat
   // gold disc at full strength is the thing that read as a drawn circle over the street.
   const dim=f.fade??1
   b.core.material.opacity=Math.max(0,1-k*1.25)*dim
   b.glow.position.copy(b.core.position);b.glow.material.opacity=Math.max(0,.75-k*.8)*dim
   b.core.visible=b.glow.visible=true;nb++
  }
  for(let i=nb;i<this.booms.length;i++)this.booms[i].core.visible=this.booms[i].glow.visible=false
  // the police helicopter, if it's up
  if(g.chopper){
   // (its body without the blades - bare - and its own rotor, whirling: it's always flying)
   if(!this.heli){const m=this.m;m.ox=m.oy=m.oz=0;m.heli({a:0,pitch:0,lean:0,hp:100,who:'police',paint:'#26354d',p:{},rotor:0,z:1,v:0,bare:true},0);this.heli=new T.Mesh(m.geometry(),this.litFlat);this.heli.add(this.heli.userData.rotor=this.rotor());this.scene.add(this.heli)}
   this.spinRotor(this.heli.userData.rotor,t*32);this.heli.visible=true;this.heli.position.set(g.chopper.x,this.gnd(g.chopper.x,g.chopper.y)+7+.3*Math.sin(t*3),-g.chopper.y);this.heli.rotation.y=-Math.atan2(g.p.x-g.chopper.x,g.p.y-g.chopper.y)
  }else if(this.heli)this.heli.visible=false
 }
 // AN EXPLOSION, IN CUBES - and all of them, in every blast on screen, in ONE draw call.
 //
 // Robert, with four Smashy Road screenshots: "i want our explosions to look cubey and vibrant and
 // charmingly detailed like the ones in my smashy road screenshots." city/blast.js writes down what
 // those pictures actually are. Three of the seven things on that list are decided here:
 //
 //  - OPAQUE CUBES WITH SHADED FACES. shadedCubeGeo() above; the generic particle mesh cannot do it.
 //  - LINED UP WITH THE WORLD. The particle mesh spins every box on three axes (`f.age*5, f.age*4,
 //    f.age*7`), which turns a wall of blocks into confetti. A blast cube keeps the single yaw it
 //    was born with, and most of them were born with none.
 //  - DOTTED TRAILS. A shard draws itself and the five places it has just been, each smaller than
 //    the last. It carries no velocity for exactly this reason: a particle game.js has already moved
 //    has no history left to draw, so blast.js works the arc out from the age instead.
 //
 // ONE MESH FOR EVERY BLAST, not one per blast. The brief asked for one mesh per explosion; a single
 // shared InstancedMesh is the same idea taken one step further and is strictly cheaper - a chain of
 // five cars going off down a street is still one draw call, not five.
 drawBlast(g){
  if(!this.bl){
   this.bl=new T.InstancedMesh(shadedCubeGeo(T),new T.MeshBasicMaterial({vertexColors:true}),BLAST_POOL)
   this.bl.frustumCulled=false
   for(let i=0;i<BLAST_POOL;i++)this.bl.setColorAt(i,new T.Color(1,1,1))
   this.scene.add(this.bl)
   this.bm=new T.Matrix4();this.bq=new T.Quaternion();this.bs=new T.Vector3()
   this.bp=new T.Vector3();this.bc=new T.Color();this.be=new T.Euler()
  }
  // TUNE.blastCubes, the developer's knob: it scales how many cubes air.js throws AND the ceiling
  // here, so turning it to 0 leaves an explosion with no cubes at all and turning it up cannot
  // overrun the mesh. cubeBudget() gives 1 while the entry is absent from TUNE.
  const cap=Math.max(0,Math.min(BLAST_POOL,Math.round(BLAST_POOL*cubeBudget(TUNE.blastCubes))))
  let n=0
  const put=(x,y,z,sx,sy,sz,yaw,hex)=>{
   if(n>=cap)return
   this.bp.set(x,this.gnd(x,y)+z,-y)
   this.be.set(0,yaw,0);this.bq.setFromEuler(this.be)
   this.bs.set(sx,sy,sz)
   this.bm.compose(this.bp,this.bq,this.bs);this.bl.setMatrixAt(n,this.bm)
   this.bc.setStyle(hex.slice(0,7)).convertSRGBToLinear();this.bl.setColorAt(n,this.bc);n++
  }
  for(const f of g.fx){
   if(n>=cap)break
   if(f.blast&&f.shape){
    // grows a little and then POPS OUT rather than fading: a cube that fades is a transparent cube,
    // and there is no transparency anywhere in the reference.
    const s=cubeK(f.age,f.dur);if(s<=0)continue
    const w=f.smoke?1+f.age*.3:1     // the soot swells a little; the fire does not
    put(f.x,f.y,f.z||0,f.shape[0]*s*w,f.shape[1]*s*w,f.shape[2]*s*w,f.yaw||0,f.col)
   }else if(f.shard){
    const k=1-f.age/f.dur;if(k<=0)continue
    const fade=Math.min(1,k*4)
    for(let i=0;i<=TRAIL_N;i++){
     const p=shardAt(f,f.age-i*TRAIL_GAP);if(!p)continue
     const d=f.size*(i?Math.max(.24,1-i*.16):1)*fade
     put(p[0],p[1],p[2],d,d,d,0,f.col)
    }
   }
  }
  this.bl.count=n;this.bl.instanceMatrix.needsUpdate=true
  if(this.bl.instanceColor)this.bl.instanceColor.needsUpdate=true
  this.blastDrawn=n
 }
 // one view: the camera over that player's shoulder (or swooping down to it), drawn into its part of the canvas
 // where a point of the world shows in view i (canvas pixels), or null when it's behind the camera
 // WHERE A POINT IS ON SCREEN, THROUGH THE CAMERA THAT ACTUALLY DREW THAT VIEW.
 //
 // This used `camFor(i)` always - the perspective camera - and the driving view is drawn with an
 // ORTHOGRAPHIC one. For that view it was projecting through a camera with identity matrices and
 // returning `[2.22, 0.028]` with p.z === 1 for a point plainly on screen, i.e. null. Both callers
 // in main.js happen to guard it (`solid.includes(v)` on foot, `behind` in the chase-behind and
 // cockpit views), so the game was never wrong - but it is a trap with no sign on it: it cost one
 // agent a workaround and sent a check of mine down a wrong path before I found the same thing.
 //
 // Every method that draws a view now records which kind of camera it used, so this answers for the
 // view on screen rather than for the one it assumed.
 project(i,x,y,z){
  const v=this.rects?.[i];if(!v)return null
  const cam=this.drewWith?.[i]==='ortho'?this.ortho?.[i]:this.camFor(i)
  if(!cam)return null
  const p=new T.Vector3(x,this.gnd(x,y)+z,-y).project(cam);if(p.z>1||Math.abs(p.x)>1.2||Math.abs(p.y)>1.2)return null
  return [v.x0+(p.x+1)/2*v.w,v.y0+(1-p.y)/2*v.h]
 }
 // ...AND BACK: WHERE A PIXEL IS, on the level plane at world height `h` (metres above sea level, so
 // `this.gnd(x,y)+z` for a body). Canvas pixels in, world [x,y] out - the exact inverse of project()
 // above, through the SAME camera, chosen by the SAME line.
 //
 // It exists because city/main.js aimAt() carried a hand-written inverse of the 2D painter's camera
 // and the picture has not been painted by that camera since the driving view went 3D. The two agree
 // on screen X to the last bit and differ on screen Y by exactly `gnd(x,y) * lift * s` - the terrain
 // height under the point, which a 3D camera looking at sea level draws and a 2D map that bakes one
 // ground height into its origin cannot. Measured at seed 413 with a plane at 16 m: 112.3 px apart on
 // a 9.19 m rise, which came out as an aim 0.34 rad off what the crosshair was sitting on. On a flat
 // world at sea level the two would have agreed for ever, which is why this stayed hidden - and this
 // repository does not build flat worlds (AGENTS.md).
 //
 // So the rule, and it is general: ASK THE CAMERA THAT DREW THE FRAME. An inverse written against any
 // other camera can only drift, and a SECOND copy of this one would drift the same way - which is why
 // this is a method beside project() and not a sum in a caller.
 unproject(i,px,py,h){
  const v=this.rects?.[i];if(!v||!v.w||!v.h)return null
  const cam=this.drewWith?.[i]==='ortho'?this.ortho?.[i]:this.camFor(i)
  if(!cam)return null
  const nx=(px-v.x0)/v.w*2-1,ny=1-(py-v.y0)/v.h*2
  const near=new T.Vector3(nx,ny,-1).unproject(cam),far=new T.Vector3(nx,ny,1).unproject(cam)
  const dy=far.y-near.y
  // Looking along the plane: there is no one answer, so say so rather than return a number off a
  // division by nothing. (An orthographic camera at elevation asin(k) never does; a chase camera
  // level with the ground can.)
  if(Math.abs(dy)<1e-6)return null
  const t=(h-near.y)/dy
  return [near.x+(far.x-near.x)*t,-(near.z+(far.z-near.z)*t)]
 }
 // The driving view in 3D (PROGRESS-LOOP.md): the 2D view's own camera (scene.js works out where it looks, how close,
 // the shake) through an orthographic camera at the same angle - looking down at asin(k) from the south-west, screen
 // right along (U, V) - so a point lands on the same pixel as in 2D; but it's a real 3D scene, with a depth buffer:
 // hills, bridges, tunnels and stacked roads can be drawn right.
 drive(g,view,cam2,t){
  const i=view.i||0,x0=view.x0||0,y0=view.y0||0;(this.rects||(this.rects=[]))[i]={x0,y0,w:view.w,h:view.h}
  ;(this.drewWith||(this.drewWith=[]))[i]='ortho'
  const cam=(this.ortho||(this.ortho=[]))[i]||(this.ortho[i]=new T.OrthographicCamera(-1,1,1,-1,1,1200))
  // THE STUNT CINEMATIC, FOR A CAMERA WITH NO LENS (city/stuntcam.js stuntOrtho, which has the whole
  // argument). chase() gets a dolly, a drop, an orbit and a long lens; an orthographic camera can use
  // none of those - so this view's share of the same shot is the two things it DOES have: the frustum
  // opens (STUNT.O_WIDE, about a sixth), and the picture leads along the way the car is going so the
  // car sits back in frame and you look at the ground it is coming down on. Same state machine, same
  // stuntBack() - a second presentation of g.stunt, not a second g.stunt.
  //
  // PER VIEW, like far()'s meshes and this.ortho above it, and for the same reason: one slot shared by
  // two callers is the fault AUDIT.md records at 58 ms of a 77 ms frame, which every check in the
  // repository missed because all of them had one player. Here it would be one player's jump moving
  // everybody's camera - stuntOrthoOn() asks about THIS view's own car, and the blend, the clock and
  // the frame that caps the drift are all this view's own.
  const DS=(this.driveS||(this.driveS=[]))[i]||(this.driveS[i]={t,e:0})
  const dSt=Math.min(.1,Math.max(0,t-DS.t));DS.t=t
  const cineCar=view.q&&view.q.car
  DS.e=stuntBlend(DS.e,stuntOrthoOn(g,cineCar,view.reduce),dSt,stuntBack(g))
  // (it is handed this view's PIXELS and scale rather than a frame size worked out here: which half of
  //  the view caps the drift is a decision, and a decision taken in a render method is one no check can
  //  ask a question of. It lives in stuntOrtho().)
  const CINE=stuntOrtho(DS.e,cineCar&&cineCar.vx,cineCar&&cineCar.vy,view.w,view.h,cam2.s)
  const s=cam2.s*CINE.zoom
  // THE WIDTH, HANDED OVER WITHOUT COMPOUNDING. cam2.s itself is smoothed from its own last value, so
  // writing the zoom into it would multiply again every frame - which is why the drift above goes back
  // into ox/oy and the width does not. But city/main.js aimAt() and g.inView still map screen to world
  // through cam2.s, so for the second or so a shot is on they were working off a frame up to 18%
  // narrower than the one actually drawn: the mouse aimed slightly wrong and inView answered about the
  // wrong rectangle. Recording the factor in a field of its own carries it across with no feedback
  // path, because nothing reads cine back into the camera. Written EVERY frame, including the 1, so it
  // can never be left stale from an earlier flight.
  cam2.cine=CINE.zoom
  // THE DRIFT MOVES THE WINDOW, NOT THE EYE. ox/oy are where the followed point lands on the canvas, so
  // shifting them by the drift's own screen offset slides the picture by exactly the same amount as
  // moving the camera's world centre would - and leaves P, eyeBack() and the chunk streaming centred on
  // the point scene.js chose. That is not tidiness: city/eyeline.js SOLVES how far back the eye must sit
  // for the ground under it, and an eye placed for one point while the clearance was worked out for
  // another, 13 m away on a hillside, is the fault tools/camclear.mjs exists to catch.
  const kk=Math.min(.99,cam2.k||.666)
  const ox=cam2.ox-(U*CINE.dx+V*CINE.dy)*s,oy=cam2.oy-(V*CINE.dx-U*CINE.dy)*kk*s
  // ...and the mouse aims through cam2.ox/oy (city/main.js aimAt), so while the shot is on, the drift
  // is written back there: the player aims at the picture in front of them. Safe to write because
  // scene.js builds both from scratch every frame (vx+w*.5+shake), smoothing neither, so nothing feeds
  // back into itself. The WIDTH cannot be handed over the same way - cam.s IS smoothed from its own
  // last value, so writing to it would compound - which is noted in AUDIT.md with what it costs.
  if(CINE.e){cam2.ox=ox;cam2.oy=oy}
  const el=Math.asin(kk),P=new T.Vector3(cam2.x,0,-cam2.y)
  // HOW FAR BACK ALONG ITS OWN LINE OF SIGHT THE EYE SITS. This was a fixed 400 m, which put it
  // 400*sin(el) above SEA LEVEL - 266 m in Chase, 240 in Close, 372 in Overhead - and the world has
  // summits at 250 m (seed 413, Twin Forks). Drive up one of those in Close or Chase and the eye is
  // INSIDE the mountain: the near plane cuts the hill away and the view fills with the inside of the
  // ground. It is not a hypothetical - the measured ceiling is 240 m and the measured peak is 250.9.
  //
  // Sliding the eye along its own view direction changes nothing about an orthographic picture, so it
  // can be pushed back as far as the land under it needs - city/eyeline.js, which also has the proof
  // and is what tools/camclear.mjs sweeps the world through.
  const back=eyeBack(this,cam2.x,cam2.y,el)
  cam.position.set(P.x+V*Math.cos(el)*back,Math.sin(el)*back,P.z+U*Math.cos(el)*back);cam.up.set(0,1,0);cam.lookAt(P)
  cam.far=Math.max(1200,back+600)
  // (ox/oy and s are the cinematic's, and with no cinematic running they are cam2's own three numbers
  //  and this is exactly the line it always was - CINE is the identity, zoom 1 and no drift at all)
  cam.left=-(ox-x0)/s;cam.right=(x0+view.w-ox)/s;cam.top=(oy-y0)/s;cam.bottom=-(y0+view.h-oy)/s;cam.updateProjectionMatrix()
  // HOW FAR THIS VIEW SEES ON THE GROUND - the distance to the furthest corner of the picture, the
  // up-down of the screen being the ground squashed by sin(el). This is the SIGHT: past it there is
  // no picture, and nothing beyond it can be on screen at any distance.
  const sight=Math.hypot(Math.max(-cam.left,cam.right),Math.max(cam.top,-cam.bottom)/Math.sin(el))
  // ...and the sight PLUS SIX TENTHS OF A CHUNK is a different number for a different job: how far
  // out chunk MESHES are built and streamed (g.viewReach - game.js streams that far). A mesh takes
  // frames to build, three a frame at most, so it has to be started before it is wanted; that
  // margin is prefetch and it is why `reach` is bigger than `sight`.
  //
  // THE TWO WERE ONE NUMBER AND STREET LIFE WAS PAYING FOR THE PREFETCH. `sync()` handed `reach` to
  // the street-life sweep, which adds a chunk's half-diagonal of its own (streets.js CHUNK_REACH,
  // correctly - its tests measure to a chunk's CENTRE) and so swept to 80.9 + 34 = 114.9 m round a
  // picture whose furthest corner is 52.1 m away. Measured at seed 413, 648,408, view 0: 18 chunks
  // inside that radius against 10 inside the honest one, and - counted by projecting every box the
  // sweep writes through the very camera that draws the view - only 19.8% of 355,701 boxes landed
  // inside the picture at all. Street life is rebuilt from scratch every frame out of the clock and
  // the chunk's hash, so unlike a mesh it needs NO prefetch: the frame a chunk's corner enters the
  // picture is the frame its people can be drawn, with nothing to build first.
  //
  // So the sight goes to street life and the prefetch radius stays with the meshes. Nothing that
  // was ever on screen stops being drawn: a chunk is 48 m square and the sweep measures to its
  // centre, so a chunk kept out to sight + 34 still has its nearest corner on the picture's own
  // edge. The other three callers of sync() pass a radius and nothing else - they have no frustum
  // to ask - so for them the sight IS the radius and not one of them moves.
  const reach=sight+CHUNK*.6
  ;(this.reachV||(this.reachV=[]))[i]=reach;g.viewReach=Math.max(...this.reachV.filter(Boolean))
  this.sync(g,t,{x:cam2.x,y:cam2.y,driveCar:view.q?.car},reach,i,sight)
  const b=view.q&&(view.q.car||view.q.walker)
  // the see-through hole round you: only while something really hides you from the camera (hidden: a building, a
  // tree, a deck or a roof over you, a hill), just big enough for you, swelling in and shrinking away
  if(b){
   const D={x:V*Math.cos(el),y:-U*Math.cos(el),z:Math.sin(el)},ck=this.cutK||(this.cutK=[]),seen=this.cutSeen||(this.cutSeen=[]),last=this.cutT||(this.cutT=[])
   const dt=Math.min(.1,Math.max(0,t-(last[i]??t)));last[i]=t
   const held=this.occHold||(this.occHold=[])
   const heldL=this.occHoldLand||(this.occHoldLand=[])
   if(this.hidden(g,b,D)){seen[i]=t
    // keep a copy per view: the fade runs on after you are clear again, and the scratch boxes are long gone
    const h=held[i]||(held[i]=[]);h.length=0
    for(let k=0;k<this.occN;k++)h.push(Float64Array.from(this.occ[k]))
    // ...and with them WHETHER THE GROUND WAS ONE OF THEM, for the same reason and the same lifetime
    heldL[i]=this.occLand
   }
   const want=t-(seen[i]??-9)<.3?1:0;ck[i]=(ck[i]||0)+(want-(ck[i]||0))*Math.min(1,dt*(want?8:4))
   const r=b.p?.cls?Math.max(3,(b.p.l||4)*.62+.7):2.1
   this.cut.uFocus.value.set(b.x,this.gnd(b.x,b.y)+(b.z||0)+1,-b.y);this.cut.uToCam.value.copy(cam.position).sub(P).normalize()
   // A building, a tree, a deck: fade the whole thing. A hillside has no box to fade, so that alone still gets
   // the old porthole - there is nothing else to make see-through.
   const hv=held[i],on=ck[i]>.02,m=on&&hv?Math.min(OCCLUDERS,hv.length):0
   // AND THE TWO ARE NOT ALTERNATIVES. This used to read `!m` - a box was found, so fade the boxes
   // and leave the porthole shut, on the reasoning that a box was what hid you. In a mountain tunnel
   // both hide you at once: hidden() finds the rocks and the cornice standing in the line AND fifty
   // metres of mountain behind them, and `!m` then switched off the only thing that can see through
   // the mountain. The boxes dithered away and the hill did not, so the picture was the hillside with
   // the car buried somewhere inside it - which from the driver's seat is being stuck in the scenery.
   // (Robert's photograph; reproduced at seed 413, -1104,-2232, and tools/tunnelsight.mjs is the check.)
   //
   // The ground's own cut is the bounded cylinder and nothing else - an occluder's BOX must never hole
   // the terrain, which is the fault tools/throughground.mjs exists for - so what has to change is WHEN
   // the cylinder comes on, not what it cuts. It comes on whenever hidden() reports that the ground was
   // one of the things in the way, whether or not something boxed was in the way too.
   const land=on&&!!heldL[i]
   // A lamp post or a sign is a box with next to no depth - one came through as z -444 to -444, which no
   // fragment can ever be inside - and a wall sitting exactly on the boundary can fall outside it to float
   // rounding. A little padding fixes both.
   const PAD=.6
   for(let k=0;k<m;k++){const q=hv[k]
    this.cut.uOccXZ.value[k].set(q[0]-PAD,q[1]+PAD,-q[3]-PAD,-q[2]+PAD);this.cut.uOccY.value[k].set(q[4],q[5])}
   this.cut.uOccN.value=m
   this.cut.uOccK.value=m?Math.min(OCC_FADE,(ck[i]||0)*OCC_FADE):0
   this.cut.uFloor.value=TUNE.seeThroughFloor
   this.cut.uCut.value=on&&(land||!m)?r*ck[i]:0
  }else{this.cut.uCut.value=0;this.cut.uOccN.value=0}
  // the pin you're heading for: its tall blue beam (as on foot)
  this.pinBeam(view.nav?.target)
  for(const e of this.chunks.values())for(const s of e.signals||[]){const o=s.userData.o,st=light(o.I,o.J,o.dir,g.t);s.material=this.sigMat[st];s.position.set(s.userData.x,s.userData.g+(st==='red'?5.55:st==='amber'?5.2:4.85),-s.userData.y)}
  const gl=this.gl,H=this.canvas.height,fog=this.scene.fog;this.scene.fog=null
  gl.setScissorTest(true);gl.setViewport(x0,H-y0-view.h,view.w,view.h);gl.setScissor(x0,H-y0-view.h,view.w,view.h)
  gl.setClearColor(this.road||(this.road=new T.Color(0x66697a).convertSRGBToLinear()),1);gl.clear(true,true,true);gl.setClearColor(0,0)
  gl.render(this.scene,cam);this.scene.fog=fog
  this.lights(g,view,cam,b||cam2)
  this.effects(g,view,b,t,view.reduce)
  this.identify(g,view,cam)
 }
 // the Behind camera (POVS - scene.js): low behind the car, looking up the road ahead of it; it swings round after
 // the car as it turns (a beat behind, so you feel the turn), sits further back and wider the faster you go, and
 // looks the way you're really going when you slide. A boat, a plane or a helicopter: further back, higher. In
 // perspective with the fog, as on foot; kept out of the buildings and above the ground. (zoom: the right stick -
 // in pulls it closer, out further back.)
 inMirror(i,x,y,z){
  const rear=this.chaseS?.[i]?.cabin?.rear
  if(!rear)return false
  const p=new T.Vector3(x,z,-y).project(rear)
  return Math.abs(p.z)<=1&&Math.abs(p.x)<1.18&&Math.abs(p.y)<1.5
 }
 chase(g,view,q,t,zoom=1){
  const a=q.car;if(!a)return
  const i=view.i||0;(this.rects||(this.rects=[]))[i]={x0:view.x0||0,y0:view.y0||0,w:view.w,h:view.h}
  ;(this.drewWith||(this.drewWith=[]))[i]='persp'
  ;(this.reachV||(this.reachV=[]))[i]=264;g.viewReach=Math.max(...this.reachV.filter(Boolean))
  this.sync(g,t,a,238,i);this.pinBeam(view.nav?.target);this.cut.uCut.value=0;this.cut.uOccN.value=0
  for(const e of this.chunks.values())for(const s of e.signals||[]){const o=s.userData.o,st=light(o.I,o.J,o.dir,g.t);s.material=this.sigMat[st];s.position.set(s.userData.x,s.userData.g+(st==='red'?5.55:st==='amber'?5.2:4.85),-s.userData.y)}
  const turnTo=(x,y)=>((y-x+Math.PI)%TAU+TAU)%TAU-Math.PI
  const S=(this.chaseS||(this.chaseS=[]))[i]||(this.chaseS[i]={yaw:a.a,t,y:null,id:a.id})
  const dt=Math.min(.1,Math.max(0,t-S.t));S.t=t
  // (a new car, or just got in: straight in behind it)
  if(S.id!==a.id||S.world!==g.world||Math.abs(S.y-this.gnd(a.x,a.y)-(a.z||0))>18||dt===0&&S.y==null){S.yaw=a.a;S.world=g.world;S.y=null;S.d=null;S.id=a.id;S.velocity=undefined;S.bank=S.lead=S.bob=S.surge=S.pull=S.lift=S.climb=0}
  const v=Math.hypot(a.vx||0,a.vy||0);let head=a.a
  const carView=a.p.cls==='car'||a.p.cls==='bike'
  if(!carView&&v>4&&(a.forward??v)>0)head+=turnTo(a.a,Math.atan2(a.vx,a.vy))*.4
  const look=carView?followCar(S,a,dt,view.reduce):0
  if(!carView)S.yaw+=turnTo(S.yaw,head)*Math.min(1,dt*(3+Math.min(v,40)*.05))
  const cls=a.p.cls,air=cls==='plane'||cls==='heli',boat=cls==='boat',k=1/Math.max(.45,zoom)
  ride(S,a,v,dt,view.reduce||air||boat)
  let dist=((air?14:boat?10:8.7)+S.surge*.46+Math.min(v,45)*(air?.1:.06)+Math.max(0,(a.p.l||4.5)-4.5)*.7)*k,up=(air?4.6:boat?4.1:4.45+Math.min(v,40)*.023)*Math.sqrt(k)
  // THE STUNT CINEMATIC (city/stuntcam.js). A jump taken at real speed off a ramp slows the world
  // down; this is what the camera does with that time - swings out wide, drops low, orbits round the
  // arc, and aims nearer the car so the landing sits in the bottom of the frame.
  //
  // It is OFFSETS ON THIS CAMERA, not a camera of its own, and that is the whole safety argument: the
  // building sweep, the hillside lift, the ground clearance and the floor clamp below all still apply
  // to it, so a cinematic can never put the eye somewhere the ordinary chase camera would have
  // refused. The only thing it owns outright is `cineEye()`, which is where the eye ends up.
  //
  // S.cine is EASED here rather than read straight off g.stunt, so whatever ends the cinematic - the
  // landing, a crash, water, a pause, a ceiling, the run ending - the camera comes back smoothly
  // instead of snapping. It is a property of the view, so the second screen in co-op has its own (and
  // co-op never arms one anyway).
  const cineOn=!!(g.stunt&&g.stunt.car===a&&!view.reduce&&carView)
  if(cineOn){S.cineK=g.stunt.game;S.cineSide=g.stunt.side}
  // ...and how fast it comes BACK is stuntBack()'s to say, not a number here: a landing closes the
  // shot in about four tenths of a second, under the shake, while every other ending eases the car
  // back over a second and a half. Before that the shot simply expired, whatever had happened.
  S.cine=(S.cine||0)+((cineOn?1:0)-(S.cine||0))*Math.min(1,dt*(cineOn?6:stuntBack(g)))
  if(S.cine<.003)S.cine=0
  const CINE=stuntFrame(S.cine,S.cineK||0,S.cineSide||1,(a.z||0)-(a.floor||0))
  up+=CINE.up
  const base=this.gnd(a.x,a.y)+(a.z||0)
  // AIRCRAFT GET THE COCKPIT TOO. This read cls==='car', so a helicopter and a plane - the two
  // vehicles with the best view in the game - fell back to the outside cameras. cockpit.js now
  // picks its own interior from a.p.cls and draws a flight deck for those two (Robert: "Helicopters
  // and planes need a cockpit view, the same as cars have"). Still not the boat, the bike or the
  // UFO: none of them has a windscreen to sit behind.
  if(view.cockpit&&(cls==='car'||cls==='heli'||cls==='plane')&&!a.flip){
   this.horizon??=new Horizon(this.scene)
   // THE CAMERA HAS TO EXIST BEFORE cockpit() ASKS FOR IT. cockpit.js reads r.cams[i] directly, and
   // this return is ahead of the only camFor() in the method - so with the cockpit view set from
   // outside (a saved preference, or a tool setting prefs.view=5) its very first frames threw
   // "Cannot read properties of undefined (reading 'position')" at cockpit.js and drew nothing.
   // It survived because something else usually makes the camera a moment later - main.js g.inView
   // calls project(), which calls camFor() - so it reads as a stutter rather than a broken view, and
   // because you normally reach the cockpit from Behind, which makes the camera on its way past.
   this.camFor(i)
   S.yaw=a.a;S.y=base;S.d=null
   return cockpit(this,g,view,S,a,base,t,dt,zoom)
  }
  S.cabin=null
  // (up and down: a big change - a ramp, a drop - followed quickly; the small quick bumps of the road soaked
  //  up. The rate RISES WITH THE ERROR rather than stepping at 1.5 m: the step made the follow flip between
  //  2.6 and 7 wherever the ground rolled around that figure, which is a judder of the camera's own making.
  //  Same two numbers at the ends, nothing in between to trip over.)
  S.y=S.y==null?base:S.y+(base-S.y)*Math.min(1,dt*(2.6+4.4*Math.min(1,Math.abs(base-S.y)/1.5)))
  const fx=Math.sin(S.yaw),fy=Math.cos(S.yaw),pivot=new T.Vector3(a.x,base+1.3,-a.y)
  // READING THE CREST BEFORE IT ARRIVES. The eye is `dist` behind the car, so where the land changes
  // pitch the two are on different slopes: over a crest the car has started down while the camera is
  // still climbing and the car sinks out of the frame, and into a dip the reverse. Look a second or so
  // ahead (further the faster you go) and lean the eye that way - down as the land falls away, so you see
  // into the valley rather than at the sky; up into a climb, so the hillside does not fill the frame.
  // DELIBERATELY SMALL: +-1.5 m, eased over about half a second. A camera that cancelled the hills
  // outright would undo the whole point of having them - the player is meant to FEEL the landscape, and
  // 6% of grade moves this by a third of a metre.
  const peek=air||boat||a.deck?0:14+Math.min(v,45)*.36
  const grade=peek?this.gnd(a.x+fx*peek,a.y+fy*peek)-this.gnd(a.x,a.y):0
  S.climb=(S.climb||0)+(Math.max(-1.5,Math.min(1.5,grade*.13))-(S.climb||0))*Math.min(1,dt*2.2)
  // (the eye. In the cinematic cineEye() swings it round the car and pushes it further back; with no
  //  cinematic running CINE is the identity and this is exactly the line it always was.)
  const E=cineEye(a.x,a.y,S.y+up+S.bob-S.surge*.11+S.climb,S.yaw,dist,CINE)
  const want=new T.Vector3(E.x,E.z,-E.y)
  // out of the buildings (and the decks over you): pull in toward the car - at once (never inside a wall), then eased
  // back out once it's past, not snapped
  //
  // INNER walls are skipped - a building's own partitions, which from outside are inside something
  // you cannot see into anyway, and testing them would haul the camera in every time you drove past
  // a shop. But ONCE YOU ARE IN THERE they are the only walls there are, and skipping them put the
  // camera outside the room looking in, or filled the frame with one wall. The agent that rebuilt
  // the interiors called this the single biggest thing making them look worse than they are, and it
  // is this one condition: inside a building, a partition blocks the camera like anything else.
  const inside=!!(a&&a.inside)
  const step=want.clone().sub(pivot),len=step.length();step.divideScalar(len)
  let room=len,dip=0
  for(let d=1;d<len;d+=.5){
   const x=pivot.x+step.x*d,y=-(pivot.z+step.z*d),z=pivot.y+step.y*d,zr=z-this.gnd(x,y)
   // THE GROUND IS AN OCCLUDER TOO, and this sweep only ever asked the world's ITEMS. A hillside behind
   // you was invisible to it, so on anything steeper than about one in two the eye went into the slope
   // and the only thing that caught it was the floor clamp below - which slams the eye to knee height
   // and leaves the ridge standing between you and your own car. Driving downhill that is every crest.
   // Measure instead how far the line from the car to the eye dips into the ground, and LIFT the eye by
   // that much: the framing distance is kept (no lurch in or out), the line clears the ridge, and because
   // it is a continuous quantity rather than a hit test there is nothing to oscillate between.
   if(zr<GROUND_CLEAR)dip=Math.max(dip,GROUND_CLEAR-zr)
   if(g.world.near(x,y,1).some(o=>o.block&&(inside||!o.inner)&&(o.type==='span'?z<Math.max(o.a0,o.a1)+.3&&z>Math.min(o.a0,o.a1)-.8:zr<o.h+.3&&zr>(o.z0||0)-.3)&&Math.abs(x-o.x)<o.w/2+.4&&Math.abs(y-o.y)<o.l/2+.4)){room=Math.max(1.6,d-.5);break}
  }
  S.d=S.d==null||room<S.d?room:S.d+(room-S.d)*Math.min(1,dt*2.4)
  if(S.d<len-.01)want.copy(pivot).addScaledVector(step,S.d)
  // (up quickly, because the alternative is a frame inside a hill; down slowly, because the way out of a
  //  dip should not feel like the camera dropping)
  // CAPPED, because a hillside between you and an eye 8.7 m behind you can only ever be a couple of
  // metres of it. A reading far past that is not a ridge - it is the ground ABOVE you, in a tunnel or
  // under a mountain, where gnd() is the hilltop and lifting toward it would throw the camera up
  // through solid rock. (The old floor clamp had the same blind spot; this at least bounds it.)
  S.lift=(S.lift||0)+(Math.min(dip,LIFT_MAX)-(S.lift||0))*Math.min(1,dt*(dip>(S.lift||0)?9:2.6))
  want.y+=S.lift
  const gy=this.gnd(want.x,-want.z)+.9;if(want.y<gy)want.y=gy
  const cam=this.camFor(i);cam.position.copy(want)
  if(g.shake>.02&&!view.reduce){cam.position.x+=(Math.random()-.5)*g.shake*.6;cam.position.y+=(Math.random()-.5)*g.shake*.4}
  // Read the slope before the front wheels reach it. Smooth the pitch over crests.
  const rise=Math.max(-1.45,Math.min(1.45,grade*.68))
  S.rise=(S.rise||0)+(rise-(S.rise||0))*Math.min(1,dt*4)
  // (looking a little into a bend: toward where the car's going, ahead of where the camera's swung to - none with
  //  reduced motion)
  const into=view.reduce?0:carView?look:turnTo(S.yaw,head)*.55,lx=Math.sin(S.yaw+into),ly=Math.cos(S.yaw+into)
  // (in the cinematic it aims NEARER the car and a little lower: the eye has swung out to the side,
  //  so a target 9 m up the road would push the car off the edge of the frame, and the ground the car
  //  is about to land on is what the shot is for)
  const aim=9-CINE.closer
  cam.lookAt(a.x+lx*aim,S.y+(air?1.4:.9)+S.rise-CINE.lower,-(a.y+ly*aim))
  cam.far=1100
  // (wider the faster you go - not with reduced motion)
  const pull=air||boat?0:Math.min(1,v/32)*(a.gas||0)
  S.pull=(S.pull||0)+(pull-(S.pull||0))*Math.min(1,dt*4)
  if(!view.reduce&&!air&&!boat)cam.rotateZ(carView?S.bank:Math.max(-.025,Math.min(.025,(a.lean||0)*.19)))
  cam.aspect=view.w/view.h;cam.fov=view.reduce?64:Math.min(80,60+Math.min(v,45)*(cls==='car'?.37:.3)+S.pull*4+S.surge*1.6)+CINE.fov;cam.updateProjectionMatrix()
  const gl=this.gl,H=this.canvas.height
  gl.setScissorTest(true);gl.setViewport(view.x0,H-view.y0-view.h,view.w,view.h);gl.setScissor(view.x0,H-view.y0-view.h,view.w,view.h)
  gl.setClearColor(this.sky,1);gl.clear(true,true,true);gl.setClearColor(0,0)
  this.horizon??=new Horizon(this.scene)
  this.horizon.render(gl,cam,g.seed,this.chunks,this.st,g.world)
  this.lights(g,view,cam,a)
  this.effects(g,view,a,t,view.reduce)
  this.identify(g,view,cam)
 }
 // the death camera (main.js wasted): low round where you died, swinging slowly round and drawing back and up,
 // looking down at you (k: seconds since). The page turns it black and white; the WASTED text is over it.
 deathCam(g,view,p,t,k){
  const i=view.i||0;(this.rects||(this.rects=[]))[i]={x0:view.x0||0,y0:view.y0||0,w:view.w,h:view.h}
  ;(this.drewWith||(this.drewWith=[]))[i]='persp'
  ;(this.reachV||(this.reachV=[]))[i]=150;g.viewReach=150
  this.sync(g,t,p,150,i);this.cut.uCut.value=0;this.cut.uOccN.value=0
  const cam=this.camFor(i),base=this.gnd(p.x,p.y)+(p.z||0),e=1-Math.exp(-k*.55)
  const ang=p.a0+k*.32,r=3.4+e*6.5,h=1.1+e*5.2
  cam.position.set(p.x+Math.sin(ang)*r,base+h,-(p.y+Math.cos(ang)*r));cam.lookAt(p.x,base+.45,-p.y)
  cam.aspect=view.w/view.h;cam.fov=48;cam.updateProjectionMatrix()
  const gl=this.gl,H=this.canvas.height
  gl.setScissorTest(true);gl.setViewport(view.x0||0,H-(view.y0||0)-view.h,view.w,view.h);gl.setScissor(view.x0||0,H-(view.y0||0)-view.h,view.w,view.h)
  gl.setClearColor(this.sky,1);gl.clear(true,true,true);gl.setClearColor(0,0)
  gl.render(this.scene,cam)
 }
 // is b (a car, or you on foot) hidden from the driving camera - behind a building or a tree, under a deck, a roof or
 // a garage's level, behind a hill? Rays toward the camera (D) from five points on it (its middle, its ends, its
 // sides) against the boxes of what stands near (world items over 1.6 m high: no railings, kerbs or cones) and the
 // ground. Its middle hidden, or two of the others: hidden.
 hidden(g,b,D){
  const w=g.world,car=!!b.p?.cls,G=this.gnd(b.x,b.y)+(b.z||0),zm=G+(car?.85:1),ch=Math.hypot(D.x,D.y)||1,hx=D.x/ch,hy=D.y/ch
  const boxes=this.boxes||(this.boxes=[]);let n=0
  // which boxes did the hiding: drive() fades those whole, so the lot goes see-through rather than a circle
  const found=this.found||(this.found=new Set());found.clear()
  for(const o of w.near(b.x+hx*18,b.y+hy*18,30)){
   // A THIN SLAB HELD UP IN THE AIR IS A CEILING, NOT A RAMP. Robert, a second time: "why is the
   // roof of this building not transparent when the rest of the building is?"
   //
   // The note below fixed this for a building whose declared height understates what it draws. It
   // did not fix the case in his picture, which is different: a hospital's HELIPAD IS ITS OWN ITEM,
   // a slab about half a metre thick sitting on top of the building. The hospital clears 1.6 m and
   // fades; the slab does not and never enters the list, so the walls dithered away and the roof
   // stayed solid - a white lid between the camera and the car.
   //
   // The 1.6 m test is here to skip things that lie ON the ground, where a flat thing never stands
   // between you and the camera: a ramp, a dock, a railtrack. city/civic.js says of exactly this
   // family that when it is "a surface rather than a building (ramp, dock, deck, strip, vista,
   // helipad), it is held up in the air" - so thickness is the wrong question and height above you
   // is the right one. Anything whose top clears your head is a ceiling whatever its thickness;
   // anything lying on the ground still falls out exactly as before.
   // HOW TALL A THING MUST STAND BEFORE IT MAY FADE AT ALL, from the slider. The 1.6 m this
   // replaces was never a judgement about hiding a car - it was there to skip railings, kerbs and
   // cones, things that lie on the ground - so every bench, hydrant, bin and parked van above it
   // qualified as something to see through. Robert: "cars never go transparent. same with most
   // city models. also buildings only go transparent if they are above a certain height."
   // The slab test keeps its OWN number and is not the slider: it means "thin", and a helipad is
   // half a metre thick whatever the player has the threshold set to. Tying the two together would
   // make raising the threshold start fading sheds and porches, which is the opposite of the ask.
   // AND IT IS THE DRAWN HEIGHT, NOT THE DECLARED ONE. `o.h` is what the WORLD says a thing is -
   // collision, streaming, placement - and this file already records, twenty lines down, that it is
   // not what gets drawn: thirty-two of seventy placed types draw more than 0.4 m above their box,
   // worst beacon +7.35 m, skyscraper +5.80, office +5.26, house +3.26. A house declares 6.8 m and
   // draws 10.06. Thresholding "is this tall enough to hide a car" on the declared number asks the
   // question of a figure that is wrong by up to seven metres, and at 12 m it threw away nearly
   // every real building in Downtown - tools/seesolid.mjs went red on exactly that, with one
   // occluder left in a frame full of towers. drawnTop() asks the model and caches by shape.
   const MIN=TUNE.seeThroughMin, SLAB=1.6, stands=Math.max(o.h,drawnTop(o)-(o.z0||0))
   const ceiling=o.h<=SLAB&&this.gnd(o.x,o.y)+(o.z||0)+drawnTop(o)>b.z+2.2
   if(o.gone||o.inner||!(stands>MIN||ceiling)||o.type==='coin'||o.type==='repair'||o.type==='vehicle')continue
   let lo,hi
   if(o.type==='span'){lo=Math.min(o.a0,o.a1)-.6;hi=Math.max(o.a0,o.a1)+.05}
   // THE TOP OF THE BOX IS WHAT IS DRAWN, not what the world says. Robert: "going behind a
   // building makes the walls of the building transparent but not the roof". `o.h` is the height
   // the WORLD gives a thing - collision, streaming, placement - and it is not what gets drawn: a
   // house declares 6.8 m and draws 10.06. Measured over a 16 x 16 sweep of seed 413, THIRTY-TWO
   // OF SEVENTY placed types are drawn more than the shader's 0.4 m of padding above their box,
   // worst of all the ones you drive under - beacon +7.35 m, skyscraper +5.80, office +5.26,
   // house +3.26. So the walls faded and the roof, the part actually over your head, never did.
   //
   // drawnTop() asks the MODEL, and caches the overhang by shape (models.js), so a roof that is
   // raised tomorrow is measured rather than listed somewhere that can go stale.
   // tools/roofcut.mjs reads for this call: without it the measurement happens and changes nothing.
   else{const base=this.gnd(o.x,o.y)+(o.z||0);lo=base+(o.z0||0);hi=base+drawnTop(o)}
   // AND ITS FOOTPRINT IS WHAT IS DRAWN TOO. Robert: "there are still situation in the chase
   // camera mode where the car can be hidden behind a tree."
   //
   // A TREE'S BOX IS ITS TRUNK. A 13 m pine claims 0.65 x 0.65 m - the pole - and its canopy, the
   // thing actually standing between you and the camera, is several metres across and modelled
   // rather than boxed. So the ray below missed the canopy entirely and a tree was never found as
   // an occluder at all; even when one was, IN_OCC would have dithered a 0.65 m column out of it.
   // drawnSpread measures the drawing (models.js), which is the same answer for a palm, a redwood
   // and a willow without three numbers to keep right.
   const [shw,shl]=drawnSpread(o)
   const bx=boxes[n]||(boxes[n]=new Float64Array(6));bx[0]=o.x-shw;bx[1]=o.x+shw;bx[2]=o.y-shl;bx[3]=o.y+shl;bx[4]=lo;bx[5]=hi;n++
  }
  const slab=(p,d,a,c,r)=>{if(Math.abs(d)<1e-6){if(p<a||p>c)r[0]=1e9;return}let u=(a-p)/d,v=(c-p)/d;if(u>v){const q=u;u=v;v=q}if(u>r[0])r[0]=u;if(v<r[1])r[1]=v}
  const r=this.ray||(this.ray=[0,0])
  // WHETHER THE GROUND ITSELF WAS ONE OF THE THINGS HIDING YOU - kept apart from the boxes, because
  // the two are cut away by two different mechanisms and only one of them can touch the ground.
  //
  // Robert, with a photograph from inside a mountain tunnel: "I somehow got stuck inside the mountain
  // because I went in through this entrance." He was not stuck - the car drove straight through at up
  // to 114 mph - the CAMERA was. drive() below read this method's one boolean and then asked a second
  // question it could not answer: a box was found, so fade the boxes; no box, so it must have been a
  // hillside, punch the porthole. Inside a tunnel BOTH are true at once - four rocks and a snow cornice
  // on the flank stand in the line, and fifty metres of mountain stands behind them - and the `!m` arm
  // turned the porthole OFF the moment any box was found. The four rocks dithered away and the mountain
  // they were sitting on did not, so the frame was the hillside with the car somewhere inside it.
  //
  // So: ask the ground EVEN WHEN A BOX HAS ALREADY SAID YES. The return value is unchanged in every
  // case (it was `any||land` before, with the walk skipped when `any`); what is new is that the answer
  // to "was it the ground" survives the call.
  let land=false
  const blocked=(px,py,pz)=>{
   let any=false
   for(let k=0;k<n;k++){const q=boxes[k];r[0]=.35;r[1]=90;slab(px,D.x,q[0],q[1],r);slab(py,D.y,q[2],q[3],r);slab(pz,D.z,q[4],q[5],r);if(r[0]<=r[1]){found.add(k);any=true}}
   // AS FAR AS THE CUT CAN REACH, AND NO FURTHER - in both directions. uReach bounds the cylinder at
   // CUT_REACH metres measured ON THE GROUND, while `s` here walks the 3D line, so the two only agree
   // when the walk is divided by cos(elevation) - `ch`, already worked out above. At the fixed 42 the
   // Chase view looked 31 m out and cut 50: ground that hid you between those two was never found, and
   // in Overhead, where cos is 0.37, the walk reached a sixth of what the cut could have taken away.
   //
   // THE GROUND IS WALKED BEFORE THE BOXES ARE ANSWERED FOR, and that order is the point: `land` is
   // read by drive(), so it has to be settled whether or not a box has already said yes. The two
   // returns below are therefore separate lines rather than one `any||hit` - the answer is identical
   // either way, and tools/seethrough.mjs pins the second of them as the scan's own contract.
   let hit=false
   for(let s=3;s<=CUT_REACH/ch;s+=3)if(this.gnd(px+D.x*s,py+D.y*s)>pz+D.z*s+.3){hit=true;land=true;break}
   if(hit)return true
   if(any)return true
   return false
  }
  const keep=()=>{
   const o=this.occ||(this.occ=[]);let m=0
   for(const k of found){if(m>=OCCLUDERS)break;const q=boxes[k],d=o[m]||(o[m]=new Float64Array(6));d.set(q);m++}
   this.occN=m;this.occLand=land;return true
  }
  if(blocked(b.x,b.y,zm))return keep()
  const s=Math.sin(b.a||0),c=Math.cos(b.a||0),hl=(b.p?.l||.8)*.42,hw=(b.p?.w||.8)*.42;let k=0
  for(const [u,v] of [[s*hl,c*hl],[-s*hl,-c*hl],[c*hw,-s*hw],[-c*hw,s*hw]])if(blocked(b.x+u,b.y+v,zm)&&++k>=2)return keep()
  this.occLand=false
  return false
 }
 // the pin you're heading for: a tall blue beam
 // over the crew: just healed, a green glow swelling and fading (o.healed counts down from 1); in co-op, P1 / P2
 // over each of you (as the 2D view does)
 marks(g,t){
  const pool=this.markPool||(this.markPool=[]),coop=(g.players||[]).length>1;let n=0
  const sprite=(mat,x,y,z,sc)=>{let s=pool[n++];if(!s){s=new T.Sprite();this.scene.add(s);pool.push(s)}s.material=mat;s.position.set(x,z,-y);s.scale.set(sc[0],sc[1],1);s.visible=true}
  for(const q of g.players||[]){
   const b=q.car||q.walker;if(!b||q.out)continue
   const base=this.gnd(b.x,b.y)+(b.z||0)
   if(b.healed>0){const k=Math.min(1,b.healed),r=(q.car?q.car.p.w*1.6:1.6)*(1.5-k*.5);sprite(this.healMat||(this.healMat=new T.SpriteMaterial({map:glowOf('green'),transparent:true,depthWrite:false})),b.x,b.y,base+(q.car?1:1.1),[r,r]);pool[n-1].material.opacity=k*.9}
   if(coop){
    const key='P'+(q.pal+1),mat=(this.tags||(this.tags={}))[key]||(this.tags[key]=(()=>{const el=document.createElement('canvas');el.width=128;el.height=64;const c=el.getContext('2d');c.font='800 46px Mont,Arial';c.textAlign='center';c.textBaseline='middle';c.lineWidth=8;c.strokeStyle='#1b2840';c.strokeText(key,64,34);c.fillStyle=q.pal?'#6fb7ff':'#ffb62d';c.fillText(key,64,34);const tx=new T.CanvasTexture(el);tx.encoding=T.sRGBEncoding;return new T.SpriteMaterial({map:tx,transparent:true,depthTest:false})})())
    sprite(mat,b.x,b.y,base+(q.car?3.4:2.9),[1.8,.9])
   }
  }
  for(let k=n;k<pool.length;k++)pool[k].visible=false
 }
 pinBeam(pin){
  if(!this.beam){this.beam=new T.Mesh(new T.CylinderGeometry(.6,.6,60,10,1,true),new T.MeshBasicMaterial({color:0x2f86ff,transparent:true,opacity:.35,depthWrite:false}));this.scene.add(this.beam)}
  this.beam.visible=!!pin;if(pin)this.beam.position.set(pin.x,30,-pin.y)
 }
 render(g,view,q,look,t,dt){
  const w=q.walker;if(!w)return
  ;(this.rects||(this.rects=[]))[view.i||0]={x0:view.x0||0,y0:view.y0||0,w:view.w,h:view.h}
  ;(this.drewWith||(this.drewWith=[]))[view.i||0]='persp'
  ;(this.reachV||(this.reachV=[]))[view.i||0]=240;g.viewReach=Math.max(...this.reachV.filter(Boolean))
  this.sync(g,t,w,190,view.i||0)
  this.pinBeam(view.nav?.target);this.cut.uCut.value=0;this.cut.uOccN.value=0
  const cam=this.camFor(view.i||0),yaw=look.yaw,pitch=look.pitch
  const dir=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  const right=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw))
  // (under a parachute: further back and a little higher, to see the canopy over you and the ground coming up)
  // (swimming: lower down and a little further back - you're lying in the water, not standing over it)
  const chute=!!(w.chute&&w.z>0),swim=!!w.swim&&!chute
  // (diving - walker.js w.dive: the camera goes down with you, so you are looking at the reef and not
  //  at the back of the swell from above. Below about a metre it is the camera that is underwater too,
  //  which is what `sub` turns on: no horizon, and the clear colour becomes the sea.)
  const dive=swim?(w.dive||0):0,sub=dive>1
  const pivot=new T.Vector3(w.x,this.gnd(w.x,w.y)+(w.z||0)+(swim?1.05:1.9)+(w.down>0?.8:chute?1.6:0)-dive,-w.y)
  // (inside a building - inside.js: a bit closer in, a bit over the shoulder)
  const dist=w.down>0?5.5:chute?9:w.inside?3.3:swim?5.2:4.4,side=w.down>0||chute?0:w.inside?.75:swim?.8:1.25
  const want=pivot.clone().addScaledVector(dir,-dist).addScaledVector(right,side)
  // keep the camera out of the buildings: pull it in toward the pivot
  const step=want.clone().sub(pivot),len=step.length();step.divideScalar(len)
  for(let d=.4;d<len;d+=.3){
   const x=pivot.x+step.x*d,y=-(pivot.z+step.z*d),z=pivot.y+step.y*d
   const zr=z-this.gnd(x,y)
   const pad=w.inside?.5:.25
   if(g.world.near(x,y,.9).some(o=>o.block&&zr<o.h+.2&&zr>(o.z0||0)-.2&&Math.abs(x-o.x)<o.w/2+pad&&Math.abs(y-o.y)<o.l/2+pad)){want.copy(pivot).addScaledVector(step,Math.max(.4,d-.35));break}
  }
  // (the floor the camera must stay above - but NOT while you are under the water: that floor is the
  //  sea bed as far as the terrain is concerned, and it would pin the camera at the surface)
  const fy=this.gnd(w.x,w.y)+(w.floor||0)+.4;if(want.y<fy&&!dive)want.y=fy
  // the swoop from the car view down behind your shoulder (look.blend: 0 high above, 1 behind you)
  const b=look.blend??1,e=b*b*(3-2*b)
  if(e<1){
   const high=pivot.clone().add(new T.Vector3(V*Math.cos(.73)*30,Math.sin(.73)*30,U*Math.cos(.73)*30))
   want.lerpVectors(high,want,e)
  }
  cam.position.copy(want)
  const target=e<1?pivot.clone().lerp(want.clone().add(dir),e):want.clone().add(dir)
  cam.lookAt(target)
  // WHERE THE CROSSHAIR IS LOOKING FROM. The crosshair is this camera's centre line, and this camera
  // is 4.4 m behind you and 1.25 m to the right of you. The gun is not: it is at your shoulder. A
  // shot fired along the same compass heading therefore runs PARALLEL to the line the crosshair
  // draws, about a metre to its left and most of a metre below it - at every range, which is why it
  // never looked like a miss, just like the game ignoring you. walker.js shoot() reads this eye and
  // fires at the point the crosshair is on instead. Stamped with the time: in a flat view there is no
  // shoulder camera at all, and a stale eye would be worse than none.
  ;(g.eye||(g.eye={}))[w.id]={x:cam.position.x,y:-cam.position.z,z:cam.position.y,t:g.t}
  if(g.shake>.02){cam.position.x+=(Math.random()-.5)*g.shake*.5;cam.position.y+=(Math.random()-.5)*g.shake*.35}
  cam.aspect=view.w/view.h;cam.fov=66+(w.moving?4:0);cam.updateProjectionMatrix()
  const gl=this.gl,H=this.canvas.height
  gl.setScissorTest(true);gl.setViewport(view.x0,H-view.y0-view.h,view.w,view.h);gl.setScissor(view.x0,H-view.y0-view.h,view.w,view.h)
  // under the water there is no sky to clear to and no horizon to draw: it is sea in every direction
  this.sea??=new T.Color(0x12566f).convertSRGBToLinear()
  gl.setClearColor(sub?this.sea:this.sky,1);gl.clear(true,true,true);gl.setClearColor(0,0)
  // (the camera pushed right up behind you by a wall: you'd fill the view - hidden for this view while it is)
  const f=this.fighters.get(q.idx+'|'+q.ch+'|'+q.pal),was=f?.group.visible
  if(f&&cam.position.distanceTo(pivot)<1.25)f.group.visible=false
  cam.far=1100;cam.updateProjectionMatrix()
  this.horizon??=new Horizon(this.scene)
  if(!sub)this.horizon.render(gl,cam,g.seed,this.chunks,this.st,g.world)
  else{// (the skyline, the far lots and the far land belong to Horizon and are hidden at the end of
   //  its own render - make sure of it here, because under the water they would be a band of city
   //  floating in the sea)
   const H=this.horizon;if(H.sky)H.sky.visible=H.lots.visible=H.land.visible=false
   const fog=this.scene.fog;this.scene.fog=null;gl.render(this.scene,cam);this.scene.fog=fog}
  this.lights(g,view,cam,q.walker)
  if(f)f.group.visible=was
 }
}
