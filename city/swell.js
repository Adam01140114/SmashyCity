// How big the sea is at a point, and where its surface stands at a moment.
//
// This lived inside third.js, which cannot be loaded without a renderer, so nothing could check it.
// It needs no renderer at all - only the world and its seed - so it lives here, and third.js calls
// in. tools/swell.mjs can then hold it to the rule it exists to keep.
//
// What it replaced: a flag. Inside one of the rare ocean regions the swell ramped to .55, and
// EVERYWHERE else it was pinned at .1 - a 9 cm heave, which on an 8.6 m boat is nothing. The bay, the
// sound, every lake and every river were all equally dead flat.
//
// Now two things that are true of the water decide it, so every stretch is different and nothing is
// written against a place:
//   WHAT IT IS. An ocean heaves, a sound rolls, a lake ripples, a canal barely moves. The zone names
//   already exist in the world; this reads them.
//   HOW OPEN IT IS. Swell needs fetch - room for the wind to work on it - so a point ringed by water
//   gets its full height and one tucked against a beach or a quay is calm. That also keeps the
//   surface from heaving up through piers and sand.
import {B as CHUNK, ocean, OCEAN} from './world.js'

// an ocean heaves, a canal does not. Anything not named here is treated as ordinary open water.
//
// THE SMALL WATER'S NUMBERS WENT UP, and that is the whole of step 6 of Hand Off/ALIVE.md. A canal,
// a pond, the chocolate river and the scenic water all sat on SWELL_FLOOR, which was .08 - an eight
// centimetre heave spread over a wave forty-eight metres long, which is a slope of two tenths of one
// per cent. There is no camera angle from which that is water. The floor is now .20, and the three
// zones whose own entry sat UNDER the new floor were raised with it: a cap that is lower than the
// floor is a contradiction, and tools/swell.mjs asserts both ends.
//
// A canal is still not the open sea and must not read like one - .20 against the ocean's 1.35 - and
// the part of this you actually SEE on a canal is not the heave at all. It is the chop, below, which
// scales off this number but never reaches zero.
export const SWELL={'Open ocean':1.35,'The Sound':.8,'Bluewater Bay':.62,
 Lake:.34,'Frozen lake':.34,River:.2,'Frozen river':.2,'Chocolate river':.22,'Lava river':.22,
 'Grand canal':.22,'Canal town':.22,Oasis:.22}
export const SWELL_DEFAULT=.3
export const SWELL_FLOOR=.2

// how much water rings a chunk: its own centre and its eight neighbours
function fetchAt(world,i,j){
 let wet=0,n=0
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  const x=(i+di)*CHUNK+CHUNK/2, y=(j+dj)*CHUNK+CHUNK/2
  let s;try{s=world.surface(x,y)}catch(e){continue}
  n++;if(s==='water')wet++
 }
 return n?wet/n:0
}

export function swellAmp(world,seed,x,y,cache){
 if(!world)return SWELL_FLOOR
 const i=Math.floor(x/CHUNK), j=Math.floor(y/CHUNK), key=i+','+j
 let f=cache&&cache.get(key)
 if(f===undefined||f===null){
  const open=fetchAt(world,i,j)
  let z=null;try{z=world.at(x,y)?.zone}catch(e){}
  const base=(z&&SWELL[z]!==undefined)?SWELL[z]:SWELL_DEFAULT
  f={v:base*(.18+.82*open*open),base}
  if(cache){if(cache.size>4000)cache.clear();cache.set(key,f)}
 }
 let v=f.v
 // An ocean region still lifts the swell where there is one, but only as far as THIS water's own
 // height. A lake that happened to sit inside one heaved at 1.45 m, the same as the open Atlantic,
 // until this cap went in - caught by printing the swell for every zone in the world rather than only
 // the biggest, because the maximum looked perfectly right while three lakes were wrong.
 if(seed||seed===0){
  const oi=Math.floor(x/OCEAN), oj=Math.floor(y/OCEAN)
  if(ocean(seed,oi,oj)){
   const d=Math.min(x-oi*OCEAN,(oi+1)*OCEAN-x,y-oj*OCEAN,(oj+1)*OCEAN-y),k=Math.min(1,Math.max(0,(d-14)/56))
   v=Math.max(v,Math.min(f.base,.1+1.35*k*k*(3-2*k)))
  }
 }
 return Math.max(SWELL_FLOOR,v)
}

// the three swells that make the surface, in step with the water shader in third.js
export const swellShape=(x,y,t)=>
 .5*Math.sin(.11*x+.07*y+1.3*t)+.3*Math.sin(-.05*x+.13*y+1.7*t+1)+.2*Math.sin(.17*x-.09*y+2.3*t)

// THE CHOP, and why the sea read as a flat blue plane while it was already animated.
// ---------------------------------------------------------------------------------------------
// Robert, at a screenshot of the water: it is "just a lazy 2d plane". It was not: third.js waterOf()
// has laid a 24x24 displaced sheet over every water chunk, 1,152 triangles, driven every frame, for
// a long time. The three swells above are real and they move. They are also INVISIBLE, for a reason
// that is arithmetic rather than taste.
//
// Take the wavevector of each term above and measure the wavelength ALONG THE DIRECTION IT TRAVELS:
//
//     .5*sin(.11x+.07y)   |k|=.130   48.2 m
//     .3*sin(-.05x+.13y)  |k|=.139   45.1 m
//     .2*sin(.17x-.09y)   |k|=.192   32.7 m
//
// (ALIVE.md 1.4 says 37 m, 126 m and 37 m. Those are 2*pi over a single COMPONENT of each wavevector
//  - 2*pi/.17 and 2*pi/.05 - which is the wavelength along an axis, not along the direction of
//  travel, and for the second term it is off by a factor of nearly three. The conclusion is not
//  changed and is in fact slightly worse: the shortest of the three is 32.7 m, not 37 m.)
//
// The Sound's measured amplitude is .80 m. Spread .80 m over 48 m and the steepest the surface ever
// tilts is 2*pi*.4/48 = 5.2%, three degrees. Nobody sees a three degree tilt on a horizontal plane
// at a chase camera's angle. What you could see moving was the white specks of the glint term, which
// is why the water read as a painted plane with sparkles on it.
//
// So: a fourth and fifth term, SHORT and STEEP, which is what wind chop actually is.
//
//   WHY 6.5 m AND NOT THE 3-6 m THE PLAN ASKED FOR. The sheet is 24x24 over a 48 m chunk, so its
//   cells are 2 m. A 4 m wave sampled on a 2 m grid is exactly two samples per wavelength - the
//   Nyquist limit - and comes out either dead flat or as aliased noise depending where the crests
//   happen to land. 6.5 m is 3.25 samples per wavelength, which is the shortest wave this mesh can
//   actually carry, and it needs no new geometry, which was the point of doing it here.
//
//   WHY THESE SPEEDS. Deep water waves travel at sqrt(g/|k|), so a 6.5 m wave moves at 3.2 m/s and
//   its angular frequency is sqrt(9.81*.965)=3.08. 3.05 and 2.9 are those, to two places. The three
//   swells above are roughly dispersion-correct too (1.13/1.17/1.37 against their 1.3/1.7/2.3), so
//   nothing here is faster than its wavelength allows and the surface does not look like it is being
//   dragged.
//
//   WHY THIS MUCH. Steepness, not height, is what the eye reads. Peak slope here is .94*chopAmp
//   radians: 8.6 degrees on the open ocean, 4.2 on a sheltered bay, 2.4 on a canal - against the
//   three degrees the whole 48 m swell could manage at its very best. Real wind waves break at a
//   steepness near 1/7, so the open ocean sits at about 60% of the physical limit and nothing here
//   is cartoonish.
//
// The constant term is a FLOOR: .06 m of chop on every stretch of water in the world, including the
// stillest canal, because the one thing this must never do again is go quietly back to zero.
// tools/seastate.mjs asserts the floor and the wavelength, and asserts that these numbers and the
// ones compiled into the shader in third.js are the same numbers.
export const CHOP=[[.6,.62,-.74,3.05,.7],[.4,.78,.46,-2.9,2.3]]
export const CHOP_BASE=.06, CHOP_GAIN=.075
export const chopAmp=a=>CHOP_BASE+CHOP_GAIN*a
export const chopShape=(x,y,t)=>{
 let v=0
 for(const [a,kx,ky,w,ph] of CHOP)v+=a*Math.sin(kx*x+ky*y+w*t+ph)
 return v
}

// Where the surface actually stands. The chop is added about its own mean and the base lift carries
// its amplitude, so the LOWEST the surface ever gets is the same .04 m clear of the ground it always
// was: a trough that dipped under the ground mesh would be depth-rejected and the water would flicker
// away in patches, which is how this was found.
export const swellAt=(world,seed,x,y,t,cache)=>{
 const a=swellAmp(world,seed,x,y,cache),c=chopAmp(a)
 return .04+c+a*(swellShape(x,y,t)+1)*.5+c*chopShape(x,y,t)
}

// LAVA AND ICE, which get sheets of their own in third.js and so need their shapes here, where they
// can be read without a renderer. Same contract as the water above: these numbers and the ones in
// the shaders are asserted equal by tools/seastate.mjs.
//
// Lava is not water and must not move like it. Molten basalt is of the order of a hundred thousand
// times as viscous, so what you see is not waves: it is a slow heave, and PLATES of chilled crust
// riding on it that rise, tilt and sink while the glow comes up through the cracks between them. The
// plate is the unit, which is why the displacement is constant across a plate and steps at its edge
// rather than curving.
// The amplitudes here are small for a reason that is not taste: this sheet is DRAWN OVER the painted
// ground and does not write depth, so any part of it that dips below the ground mesh is depth-rejected
// and vanishes in patches. Everything it can subtract - .08 of heave, .085 of plate rise, .045 of tilt -
// is carried as a base lift in the shader instead, which keeps the lowest crust 5 cm clear of the rock.
export const LAVA_SWELL=[[.05,.045,.031,.35,0],[.03,-.028,.052,.27,1.9]]     // the slow heave under it
export const LAVA_BASE=.26                // the lift that keeps the lowest plate above the ground mesh
export const LAVA_PLATE=6                 // metres across - three of the sheet's 2 m cells
export const LAVA_LIFT=.17                // how far a plate rides up and down
export const LAVA_TILT=.09                // and how far it tips while it does
export const LAVA_CLOCK=.24               // radians a second: a plate's whole cycle is ~26 s
export const lavaShape=(x,y,t)=>{
 let v=0
 for(const [a,kx,ky,w,ph] of LAVA_SWELL)v+=a*Math.sin(kx*x+ky*y+w*t+ph)
 return v
}

// Ice is a lid, not a liquid, and you DRIVE on it, so its heave has to stay under the tyre: a few
// centimetres over a wave the better part of a hundred metres long. What is actually worth seeing on
// ice is not the middle of the sheet at all - it is the shore, where the sheet is pushed against the
// land and buckles into pressure ridges, and the thin margin where you can see through it.
export const ICE_SWELL=[[.035,.062,.041,.11,0],[.022,-.039,.058,.08,2.4]]
export const ICE_RIDGE=.26                // how high a pressure ridge stands at the shore
export const ICE_RIDGE_BAND=[.6,2.6]      // and how far out from the edge it runs, in sheet cells
export const iceShape=(x,y,t)=>{
 let v=0
 for(const [a,kx,ky,w,ph] of ICE_SWELL)v+=a*Math.sin(kx*x+ky*y+w*t+ph)
 return v
}

// WHERE A SHEET IS EVEN POSSIBLE. world.js surface() gives 'lava' in exactly two zones (1579: the
// Lava river's channel, u 15..33; 1580: a Lava fields chunk with a pond, within 9 m of its middle) and
// 'ice' in exactly two more (1596). third.js gates on these before it spends 625 surface() calls
// looking for a sheet in a chunk that cannot have one - every chunk in the world is built through that
// path, so an ungated search is three times the chunk-build cost for nothing. A gate that drifts out
// of step with world.js loses a whole surface silently, so tools/seastate.mjs sweeps the world and
// asserts that no chunk outside these lists carries that surface.
export const LAVA_ZONES=['Lava river','Lava fields']
export const ICE_ZONES=['Frozen river','Frozen lake']

// The same sum of sine terms, written as GLSL, so the shaders in third.js are BUILT from the tables
// above rather than repeating their numbers. There is then nothing to drift: the previous version of
// this file carried the three swells twice, once here and once as literal text inside a template
// literal 1,100 lines away in a file that cannot be loaded without a renderer, with a comment asking
// the reader to keep them in step by hand.
// A number as GLSL will take it. ALWAYS with a decimal point: `float ca=0+.075*amp;` does not
// compile, and every constant below is interpolated straight into a shader, so a value that happens
// to come out a whole number silently stops the whole surface drawing. Found by reading, not by
// breaking it - but CHOP_BASE=0 is exactly what a later tidy-up would write.
export const glf=v=>{const s=Number(v).toFixed(4);return s.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'.0')}
export const waveGLSL=(terms,p,t)=>terms.map(([a,kx,ky,w,ph],i)=>
 (i?'+':'')+glf(a)+'*sin('+glf(kx)+'*'+p+'.x'+(ky<0?'-'+glf(-ky):'+'+glf(ky))+'*'+p+'.y'
 +(w<0?'-'+glf(-w):'+'+glf(w))+'*'+t+(ph?(ph<0?'-'+glf(-ph):'+'+glf(ph)):'')+')').join('')

// HOW FAR INTO THE ICE A VERTEX IS, in cells, over a square grid of 0/1 held row-major in `on`.
// Two chamfer passes, so the answer is a Manhattan distance to the nearest clear cell. Off the grid
// counts as ALREADY COVERED, not as clear - the caller is expected to sample a margin wider than the
// mesh it is building, and treating the outside as clear is precisely the bug this exists to prevent:
// third.js's ice ridges run in a band a metre or two in from the shore, so an edge distance that
// reads every chunk boundary as a shore lays a welt of them along a 48 m lattice across a lake that
// has no shore there at all. tools/seastate.mjs feeds this a grid that is ice everywhere and asserts
// that nothing inside it comes back near an edge.
export function edgeField(on,W,cap=4){
 const d=new Float32Array(W*W)
 for(let i=0;i<d.length;i++)d[i]=on[i]?Infinity:0
 for(let pass=0;pass<2;pass++)for(let s=0;s<W;s++)for(let r=0;r<W;r++){
  const a=pass?W-1-s:s,k=pass?W-1-r:r,i=a*W+k
  if(!on[i])continue
  for(const [da,dk] of pass?[[1,0],[0,1]]:[[-1,0],[0,-1]]){
   const aa=a+da,kk=k+dk
   const nb=aa<0||kk<0||aa>=W||kk>=W?Infinity:d[aa*W+kk]
   if(nb+1<d[i])d[i]=nb+1
  }
 }
 for(let i=0;i<d.length;i++)d[i]=Math.min(cap,d[i])
 return d
}

// The shortest wavelength a set of terms carries, along the direction each one travels. This is the
// number the sea was quietly flattened by once already, so it is exported to be asserted on.
export const shortestWave=terms=>Math.min(...terms.map(([,kx,ky])=>2*Math.PI/Math.hypot(kx,ky)))
