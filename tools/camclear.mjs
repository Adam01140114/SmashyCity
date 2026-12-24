// THE DRIVE VIEW'S EYE MUST NOT BE INSIDE A MOUNTAIN.
//
// The four drive views (Chase, Close, Wide, Overhead) are orthographic cameras looking down at
// asin(k) from the south-west. The eye sat a fixed 400 m back along that line, which is 400*sin(k)
// above SEA LEVEL and nothing to do with the land - 266 m in Chase, 240 m in Close. That was fine
// for a world whose city was a 5 m swell. It is not fine for a world with summits: seed 413 reaches
// 250.9 m on a 48 m sample grid, so in Close view the eye was already 11 m UNDER the top of Twin
// Forks, which draws as the inside of the ground filling the screen.
//
// Nothing could have caught that, because the eye's height was a literal inside a render method that
// needs a browser and a GPU to run at all. city/eyeline.js is that geometry taken out where it can be
// asked a question; this is the question, asked of the whole world at every view's angle.
//
// It is a GEOMETRY check, not a picture check: a screenshot of a mountain top would show the fault
// but only at the one place somebody thought to photograph, and the whole point is that nobody knows
// where the peaks are until the terrain is regenerated.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ground} from '../city/terrain.js'
import {eyeBack,eyeAt,EYE_BACK,EYE_SKY} from '../city/eyeline.js'
import {zone} from '../city/world.js'

// The angles come out of scene.js, because POVS is where they really live and this check must fail
// if somebody adds a flatter view. (scene.js cannot be imported here - it reaches for `window` - so
// its numbers are read out of the source, as tools/popin.mjs reads third.js's.)
const scene=readFileSync(new URL('../city/scene.js',import.meta.url),'utf8')
const povs=scene.match(/export const POVS=\[(.*)\]/)
assert(povs,'scene.js no longer declares POVS as one array literal, so nothing can check the drive '
 +'views against the world they look at')
// (only the views that go through drive(): the two `behind` ones are perspective cameras sitting on
//  the car itself and have no 400 m line of sight to be buried along)
const views=[...povs[1].matchAll(/\{name:'([^']+)',k:([\d.]+)[^}]*\}/g)]
 .filter(m=>!/behind:true/.test(m[0])).map(m=>[m[1],+m[2]])
assert(views.length>=4,'read only '+views.length+' drive views out of POVS - the shape of that array '
 +'has changed and this check is now looking at nothing')

// AND THE RENDERER MUST ACTUALLY USE IT. eyeline.js is only the truth if drive() asks it; a version
// that went back to a literal would pass every assertion below while the game was unchanged.
const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
assert(/const back=eyeBack\(this,cam2\.x,cam2\.y,el\)/.test(third),
 'third.js drive() no longer places the eye with eyeline.js eyeBack(), so the rest of this check is '
 +'measuring a module the game does not use')
assert(/cam\.position\.set\(P\.x\+V\*Math\.cos\(el\)\*back,Math\.sin\(el\)\*back,P\.z\+U\*Math\.cos\(el\)\*back\)/.test(third),
 'third.js drive() no longer puts the camera at `back` along the line of sight')

const SEEDS=[413,4242]
const STEP=48, SPAN=1920          // the built world, on the chunk grid
const r={gnd:(x,y)=>0}            // filled in per seed
let worst={air:Infinity},lifted=0,flat=0,peak=-Infinity,n=0
for(const seed of SEEDS){
 r.gnd=(x,y)=>ground(seed,x,y)
 for(let x=-SPAN;x<=SPAN;x+=STEP)for(let y=-SPAN;y<=SPAN;y+=STEP){
  const h=ground(seed,x,y);if(h>peak)peak=h
  for(const [name,k] of views){
   const el=Math.asin(Math.min(.99,k))
   const back=eyeBack(r,x,y,el)
   const [ex,ey,ez]=eyeAt(x,y,el,back)
   const air=ez-ground(seed,ex,ey)
   n++
   back>EYE_BACK+.001?lifted++:flat++
   if(air<worst.air)worst={air,seed,x,y,name,back:Math.round(back),eye:Math.round(ez),
    under:Math.round(ground(seed,ex,ey)),zone:zone(seed,Math.round(x/48),Math.round(y/48))}
  }
 }
}
// 1. THE FAULT ITSELF. Nowhere in the world, at no view's angle, may the eye be below the ground it
//    is standing over. A metre of margin, because the sampling here is on the chunk grid and a ridge
//    between two samples is exactly the thing this is meant to survive.
assert(worst.air>1,'the '+worst.name+' view\'s eye is '+worst.air.toFixed(1)+' m below the ground at '
 +worst.x+','+worst.y+' (seed '+worst.seed+', '+worst.zone+'): eye at '+worst.eye+' m, ground under '
 +'it '+worst.under+' m. That draws as the inside of a hill filling the screen')
// 2. AND IT MUST STILL CLEAR IT BY SOMETHING WORTH HAVING, or the fix is one ridge from failing again
assert(worst.air>EYE_SKY*.5,'the eye clears the ground by only '+worst.air.toFixed(1)+' m at its '
 +'worst ('+worst.name+', '+worst.x+','+worst.y+'): the clearance EYE_SKY='+EYE_SKY+' is not being '
 +'reached, so the sampling in skyline() is missing the ground the eye actually sits over')
// 3. AND IT MUST NOT HAVE BECOME A PERMANENT ZOOM-OUT. Over flat country the eye stays exactly where
//    it has always been; only real high ground moves it. If every sample is lifted, the rule has
//    stopped being a rescue and started being a change to every frame in the game.
assert(flat>n*.5,'the eye is pushed back from its old '+EYE_BACK+' m on '+(100*lifted/n).toFixed(0)
 +'% of the world. That is no longer a rescue for high ground, it is a new default')
// 4. AND THE RESCUE MUST ACTUALLY FIRE SOMEWHERE, or this check is green on a world it never tested
assert(lifted>0,'nowhere in '+n+' samples does the ground come near the eye, so nothing here was '
 +'exercised. Either the world has lost its mountains or SPAN is too small to reach them')

console.log('camclear: '+n+' eye placements across '+SEEDS.length+' seeds and '+views.length
 +' views ('+views.map(v=>v[0]).join(', ')+') - worst clearance '+worst.air.toFixed(1)+' m ('
 +worst.name+' at '+worst.x+','+worst.y+', '+worst.zone+', seed '+worst.seed+'), peak ground '
 +peak.toFixed(1)+' m, eye pushed back on '+(100*lifted/n).toFixed(1)+'% of samples')
