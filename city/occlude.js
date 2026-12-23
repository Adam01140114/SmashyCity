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
