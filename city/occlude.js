// Is a light hidden behind something?
//
// Robert, twice: "theres a gltich where headlights and brake lights appear to go through the walls
// like i can see them even though im on the other side of the wall", and later "headlights keep
// appearing to project throuhg solid materials".
//
// The glows are painted on a 2D canvas over the finished scene, so nothing depth-tests them - there
// is no depth buffer to consult at that point. So each light is ray-tested against the solid things
// near the player instead.
//
// THE FIRST VERSION WALKED THE RAY in six fixed steps - s = .12, .28, .44, .60, .76, .92 - and asked
// whether any sample landed inside a box. Six samples spread over the whole ray means the gap between
// them is a sixth of the distance to the light: for a glow 40 m away that is 6.4 m of unexamined
// space between one sample and the next. Anything thinner than the gap simply falls between samples,
// so a wall, a fence or a billboard was transparent to the test while a building was not. That is why
// the fix did not close the complaint: it hid the lights behind big things and kept shining them
// through everything else.
//
// This is the exact test instead - the standard slab intersection - which is not only right but
// CHEAPER than six samples against the same box, so there was never a reason to approximate it.
//
// A blocker is [x0, x1, y0, y1, top]: its footprint and the height of its roof above the same datum
// the light's z is measured from.

// how much of each end of the ray to ignore: the light's own post or lamp housing at one end, and
// whatever the camera is sitting inside at the other
const NEAR=.04, FAR=.96

export function blocked(blockers,lx,ly,lz,cx,cy,cz){
 if(!blockers||!blockers.length)return false
 const dx=cx-lx, dy=cy-ly, dz=cz-lz
 // a light almost under the camera has nothing between it and the camera worth testing
 if(Math.hypot(dx,dy)<2)return false
 for(let k=0;k<blockers.length;k++){
  const q=blockers[k]
  let t0=NEAR,t1=FAR
  if(dx>-1e-6&&dx<1e-6){ if(lx<=q[0]||lx>=q[1])continue }
  else{
   let a=(q[0]-lx)/dx, b=(q[1]-lx)/dx
   if(a>b){const t=a;a=b;b=t}
   if(a>t0)t0=a; if(b<t1)t1=b
   if(t0>t1)continue
  }
  if(dy>-1e-6&&dy<1e-6){ if(ly<=q[2]||ly>=q[3])continue }
  else{
   let a=(q[2]-ly)/dy, b=(q[3]-ly)/dy
   if(a>b){const t=a;a=b;b=t}
   if(a>t0)t0=a; if(b<t1)t1=b
   if(t0>t1)continue
  }
  // The ray crosses the footprint between t0 and t1. Its height is linear in t, so if either end of
  // that stretch is under the roof then some of it is inside the box, and the light is hidden.
  if(lz+dz*t0<q[4]||lz+dz*t1<q[4])return true
 }
 return false
}

// ---------------------------------------------------------------------------------------------
// THE WEATHER, for a light that is painted OVER the scene instead of standing in it.
//
// Robert, a third time, with a daytime fog screenshot of Old town: "i feel like there is still an
// issue in which when its foggy the headlights just start to appear through solid objects". Bright
// soft white blobs sitting on top of the buildings in the middle distance.
//
// Both of the first two reports were read as occlusion and both fixes were occlusion, and the
// occlusion is now right. This third one is not the same fault at all. The glows are painted on a 2D
// canvas with `lighter` blending AFTER the scene is finished and AFTER the fog veil has washed it,
// and NOTHING about them consulted the weather: a glow's alpha was `a*k` with no distance term in
// it, so a headlight 120 m away was painted at exactly the strength of one at 20 m. In thick fog the
// scene's own fog reaches nothing at all past 103 m, so the world behind that headlight had washed
// out completely while the headlight itself stayed at full brightness - a bright blob floating in
// front of a fog bank, which is precisely what "appearing through solid objects" looks like. The
// object is not being seen through; it is simply gone, and the light in front of it is not.
//
// So the glow has to be faded by the SAME curve the scene uses, which means copying the scene's
// arithmetic rather than inventing a second opinion about fog:
//
//   three.js r128, fog_fragment.glsl  (grepped out of the exact three.min.js index.html loads)
//     fogFactor = smoothstep( fogNear, fogFar, fogDepth )
//     gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor )
//
// TWO THINGS THERE ARE EASY TO GET WRONG, and getting either one wrong gives you a fade that looks
// about right and does not actually agree with the picture:
//
//  1. IT IS SMOOTHSTEP, NOT A STRAIGHT RAMP. t*t*(3-2t) over the clamped near..far range. A linear
//     fade is up to 10 points of fog off through the middle of the range - at the midpoint the
//     linear one says half gone and the scene says half gone, but a third of the way in the linear
//     one says 67% left where the scene says 81%.
//  2. fogDepth = -mvPosition.z IS VIEW DEPTH, the distance along the camera's own forward axis - it
//     is NOT the straight-line distance from the camera to the point. At the edge of a 66 degree
//     view those differ by nearly 40%, so a glow faded by its radial distance is noticeably more
//     fogged at the edges of the screen than the wall behind it. The caller has to hand this the
//     same number the shader gets.
//
// `fogFade` is the share of a light that still reaches the eye: 1 in clear air, 0 once the scene has
// washed out entirely. A light at or past `far` contributes NOTHING - the scene there is pure fog
// colour, so a light there has to be pure fog colour too, which over a `lighter` composite means it
// is not painted at all.
const smoothstep=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t)}
export function fogFade(depth,near,far){
 if(!(far>near))return depth<near?1:0      // a degenerate fog: visible up to near, gone after it
 return 1-smoothstep(near,far,depth)
}

// ---------------------------------------------------------------------------------------------
// HOW FAR OUT THE BLOCKERS HAVE TO BE GATHERED.
//
// The second half of the third report, and the reason a building really was being shone through.
// `lights()` gathered blockers within 90 m of the player and then drew glows for every chunk within
// 170 m, with no distance cap on the glow at all - so any light between 90 and ~200 m could only be
// hidden by something inside 90 m. A building standing at 100 m in front of a lamp at 140 m was not
// in the list and never blocked anything. The two lists have to agree, and the one that decides how
// far is the GLOW's reach, not an opinion about what is "legible": with `fogFade` in front of it
// that reach is exactly the fog's far plane, because past it nothing is painted.
//
// A blocker has to stand BETWEEN the camera and the light, so it is always nearer than the furthest
// light - gathering out to the same radius as the furthest glow misses nothing. Chunks are 48 m
// square, so an item can sit 34 m from the centre of the chunk that holds it, and the chunk sweep
// has to allow for that or an item inside the radius is dropped because its chunk's middle is not.
export const CHUNK_SPAN=34
// -> [how far out to sweep chunks, how far out to keep an item], both from the player
export const blockerReach=glowFar=>[glowFar+CHUNK_SPAN,glowFar]
