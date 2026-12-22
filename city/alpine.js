// What the shape of the land does to how it looks: how high you are, and how steep.
//
// Nothing in this world knew its own altitude. A mountain in a green region was green to the summit,
// trees grew at any height, and the only way to tell you had climbed a thousand feet was the number in
// the corner of the screen. Climbing meant nothing, so there was no reason to climb.
//
// One rule, everywhere: above a line the ground goes to snow, and a little below that the trees give up
// first. It is a rule about height, not about any particular mountain, so every peak in every region
// gets it - including the ones nobody has built yet.
//
// The line wanders. A snow line at a constant height draws a contour round the hill like a bathtub ring,
// which is the one thing real snow never looks like, so three slow waves move it up and down by about
// twenty metres over a few hundred. The same three waves are written into the ground shader in
// city/third.js and tools/alpine.mjs holds the two copies to each other.
export const LINE=78        // metres: the middle of the snow line
export const BAND=13        // metres: bare ground to full cover
// Measured against the world rather than guessed: 1.5% of the ground stands above 78 m and 2.4% above
// 60 m, so a line here means snow-capped summits and a bare rocky shoulder under them - rare enough to
// be worth driving up to, which is the point of it.
export const TIMBER=18      // metres: how far below the snow line the last trees stand
export const THIN=22        // metres: the band over which they shrink away to nothing

// The three waves. Keep in step with SNOW_GLSL below.
export const snowline=(x,y)=>LINE+9*Math.sin(x*.013)+7*Math.sin(y*.017+1.7)+4*Math.sin((x+y)*.029)

const clamp=(v)=>v<0?0:v>1?1:v
// How snowy a point is, 0 bare to 1 covered.
export const snowAt=(h,x,y)=>clamp((h-snowline(x,y))/BAND)
// The highest a tree grows here. Above it there is nothing but rock and snow.
export const timber=(x,y)=>snowline(x,y)-TIMBER
// What is left of a tree at this height: 1 full size down to 0, where it does not stand at all. Trees
// do not stop in a line either - they get shorter, then sparse, then absent.
export const standing=(h,x,y)=>clamp((timber(x,y)-h)/THIN)

// Steep ground is rock. Soil holds on a gentle slope and anything growing in it holds the soil; past
// about a one-in-three the lot of it has gone and what is left is the rock underneath. Measured against
// the world: a fifth of the ground is steeper than one in ten, but only a twentieth steeper than ROCK0,
// so this picks out the cliffs, the canyon walls and the mountain faces and leaves the fields alone.
//
// What shows through is not a grey from a palette - it is the ground's own colour with the life taken
// out of it, so a red canyon stays red and a green hill goes to its own grey-green. Faint bands by
// height on top: strata are what makes a rock face read as rock rather than as a steep lawn.
export const ROCK0=.35, ROCK1=.85, STRATA=11   // grade where rock starts and takes over; metres a band
// How much of the ground's colour the rock gives up. Enough to lose the grass, not so much that a red
// canyon turns grey - the banding does more of the work than the desaturation does.
export const BARE=.34
// (STRATA is the band spacing in metres; the shader uses 2*PI/STRATA as the frequency)
export const rockAt=grade=>{
 const t=(grade-ROCK0)/(ROCK1-ROCK0)
 return t<0?0:t>1?1:t*t*(3-2*t)
}

// The same two rules, for the ground shader. One string each so the copies cannot drift apart unnoticed.
// The numbers above are written into the shader rather than typed again beside it, so the two copies
// of each rule cannot drift apart at all. (GLSL needs a decimal point on every float; three.js's world
// y axis is the world's -z, which is why the line reads -vWorld.z where the JS reads y.)
const f=v=>Number.isInteger(v)?v+'.':String(v)
export const SNOW_GLSL=
 'float snowLine='+f(LINE)+'+9.*sin(vWorld.x*.013)+7.*sin(-vWorld.z*.017+1.7)+4.*sin((vWorld.x-vWorld.z)*.029);'+
 'float snow=clamp((vWorld.y-snowLine)/'+f(BAND)+',0.,1.);'
export const ROCK_GLSL=
 'float rock=smoothstep('+f(ROCK0)+','+f(ROCK1)+',vGrade);'+
 'if(rock>0.){'+
 'float lum=dot(gl_FragColor.rgb,vec3(.33,.5,.17));'+
 'vec3 bare=mix(gl_FragColor.rgb,vec3(lum),'+f(BARE)+')*(.86+.11*sin(vWorld.y*'+f(+(Math.PI*2/STRATA).toFixed(4))+'));'+
 'gl_FragColor.rgb=mix(gl_FragColor.rgb,bare,rock);}'

// Nothing grows on the tops. Every module that builds a chunk puts its trees in b.items, so this runs
// over the finished chunk rather than inside any one of them - a rule about height applies to the
// mountain someone adds next year as much as to the ones here now. The ground height comes from the
// caller so this file stays clear of terrain.js, which already imports from world.js.
const TREES=new Set(['pine','snowpine','oak','palm','cypressHill','deadtree','cactus','alpine'])
export function alpineIn(seed,b,groundAt){
 let cut=false
 for(const o of b.items){
  if(!TREES.has(o.type))continue
  const left=standing(o.g??groundAt(seed,o.x,o.y),o.x,o.y)
  if(left>=1)continue
  if(left<=0){o.felled=true;cut=true;continue}
  // in the last band they are stunted rather than full grown: short, and no wider than they are tall
  o.h*=.45+left*.55
  const k=.6+left*.4
  o.w*=k;o.l*=k
 }
 if(cut)b.items=b.items.filter(o=>!o.felled)
 return b
}
