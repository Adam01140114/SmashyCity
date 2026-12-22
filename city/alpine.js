// How high you are, and what that does to the ground.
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

// The same line, for the ground shader. One string so the two cannot drift apart unnoticed.
export const SNOW_GLSL=
 'float snowLine=78.+9.*sin(vWorld.x*.013)+7.*sin(-vWorld.z*.017+1.7)+4.*sin((vWorld.x-vWorld.z)*.029);'+
 'float snow=clamp((vWorld.y-snowLine)/13.,0.,1.);'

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
