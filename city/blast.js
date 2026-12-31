// WHAT AN EXPLOSION IS MADE OF: CUBES, AND NOTHING ELSE.
//
// Robert, with four Smashy Road screenshots: "compare these screenshots of how the explosions look in
// smashy road with how our explosions look currently. i want our explosions to look cubey and vibrant
// and charmingly detailed like the ones in my smashy road screenshots."
//
// WHAT THE REFERENCE ACTUALLY IS, written down from the pictures before a line of this was changed:
//
//  1. The fireball is a CLUSTER OF SOLID CUBES. Not a sprite, not a glow, not a sphere. Each one is
//     opaque and hides what is behind it, so the thing has a hard edge everywhere.
//  2. The cubes are AXIS-ALIGNED with the world, like every other box in the game. A handful are
//     turned a few degrees. None of them tumbles. A wall of aligned cubes reads as blocks; the same
//     cubes spinning on three axes read as confetti, which is what ours were.
//  3. Each cube SHOWS THREE FACES AT DIFFERENT BRIGHTNESSES - top brightest, the two sides darker by
//     different amounts. That is the single strongest "cubey" cue in the pictures and the one ours
//     had none of: the particle mesh is a MeshBasicMaterial with one flat colour per instance, so a
//     box drawn in it is a silhouette with no corners in it at all.
//  4. A SMALL, FLAT, SATURATED PALETTE: four oranges and reds, nothing white, nothing pale yellow.
//  5. NEAR-BLACK CUBES below and behind the fire, in the same cube language, outliving it. They are
//     what gives the blast a base and a silhouette against the road.
//  6. SMALL DARK CUBES ARC OUTWARD ON VISIBLE DOTTED TRAILS - a line of shrinking cubes marking where
//     each one has been. That is the "charmingly detailed" part: you can read the trajectory.
//  7. It reads AT A GLANCE and it has GAPS. The road shows through between the cubes.
//
// SIZES COME IN STEPS, NOT A RANGE. Continuous random sizes average out into a fog; four discrete
// steps keep the eye finding whole blocks inside the mass. Straight off the screenshots.
export const CUBE_STEP=[1.38,1,.72,.5]

// THE PALETTE. Four fire colours, hottest first, and four soot colours. Flat and saturated - the
// face shading in the geometry supplies all the variation a cube needs, so a colour here that is
// already a gradient of itself only muddies it.
export const FIRE_CUBE=['#ff9a2e','#f4701a','#dd4a18','#b82f14']
// an alien weapon burns green through the same code (air.js FIRE)
export const ALIEN_CUBE=['#ccffc4','#79ea4e','#2cbe46','#0f6c36']
// SPARKS, which are not small flames and must not be painted like them. Metal grinding on tarmac or
// on another car throws WHITE-HOT specks that cool to orange over a few centimetres, so the palette
// runs hotter at the top than FIRE_CUBE does and never reaches its deep reds - a spark that is
// #b82f14 is an ember lying on the ground, not a spark leaving a wing. Four steps, hottest first,
// and they are picked by AGE rather than at random (city/dynamics.js scrape): the shower reads as
// one thing cooling rather than as confetti.
export const SPARK_CUBE=['#fffbe8','#ffe27a','#ffb02e','#ff7a1f']
// SOOT, and it is nearly black on purpose. Ours was #5a5560 to #2a2831 - mid purple-greys - and nine
// overlapping cubes of a mid grey do not read as smoke, they merge into one slab laid over the wreck
// with no edges inside it. The reference goes almost to black and keeps every edge.
// (not pure black: Mesher shades a box's faces to .84 and .66 of its colour, and two thirds of
//  #100f15 is a difference of four levels - invisible, so the cube loses its corners again. These
//  are dark enough to read as soot against a grey road and light enough to show the shading that
//  makes them cubes.)
export const SOOT_CUBE=['#3c3545','#2e2938','#241f2c','#1a1722']

// THE DEBRIS TRAILS. Five pieces thrown out, each drawing itself plus the places it has just been.
//
// They carry NO VELOCITY, deliberately. game.js animate() integrates vx/vy/vz every tick, so a piece
// that moved that way would have no history to draw - its past positions are gone the moment it
// takes a step. These hold their launch state instead and work out where they are, and where they
// were, from their age. `smoke:true` is what keeps animate() from applying gravity to the record
// (its vx/vy/vz are all zero, so the integration is a no-op either way).
export const SHARD_N=7, TRAIL_N=5, TRAIL_GAP=.07, SHARD_G=15
// where shard `f` is at age `t` (and, with t set back, where it was)
export function shardAt(f,t){
 if(t<=0)return null
 return [f.x+f.ux*t, f.y+f.uy*t, Math.max(.06, f.z+f.uz*t-SHARD_G*.5*t*t)]
}
// HOW BIG A CUBE IS RIGHT NOW. An explosion is instantaneous, so a cube arrives at very nearly full
// size in a frame or two - but it POPS OUT rather than fading, because a cube that fades is a
// transparent cube and transparency is the thing the reference does not have anywhere in it.
export function cubeK(age,dur){
 const k=1-age/dur
 if(k<=0)return 0
 return Math.min(1,k*5)*Math.min(1,.4+age*26)
}
// HOW MANY CUBES AN EXPLOSION IS DRAWN WITH, in all, across every blast on screen at once. One
// InstancedMesh of this size is one draw call for every explosion in the frame, however many there
// are, which is why it is a single number here rather than a mesh per blast.
export const BLAST_POOL=360
// The developer's knob, read where the cubes are counted (air.js) and where they are drawn
// (third.js, scene.js). Written to survive tune.js not having it yet: until the entry is added the
// explosion is exactly as shipped.
export const cubeBudget=v=>v==null?1:Math.max(0,v)
// A cube's yaw. MOSTLY ZERO: in the screenshots the great majority of the cubes line up with the
// world grid and a few are turned. Turning all of them is how a cube stops looking like a cube.
export function cubeYaw(r){return r<.68?0:(r<.84?.22:-.31)+((r*97)%1-.5)*.2}
