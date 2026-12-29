// Walking in a flat view, after stepping out of a car.
//
// Robert: "also try making it so that when you exit the car, it trys to stay on the default POV AND
// HAVE IT LOOK NORMAL".
//
// What was there: exiting a car always threw you into the mouse-look camera behind your shoulder,
// whatever view you had been driving in - it swooped down over 0.6 s and took the controls with it,
// because on foot your heading WAS the camera yaw. The flat cameras could already follow someone on
// foot (scene.js zooms in 1.3x for a walker), so only the two over-the-shoulder views take the look
// camera now, and in the others the keys point you instead of the mouse.
//
// That control scheme is the part worth guarding. Screen-relative walking that is off by the
// projection's angle is maddening to play and perfectly easy to ship: the heading looks plausible,
// and W just drifts a bit sideways forever. So this check pushes each direction through the real
// mapping and the real projection and insists the result lands on the screen axis it should.
import assert from 'assert'
import {readFileSync} from 'node:fs'
import {walkHeading,walkWorld,toScreen,ISO} from '../city/flatview.js'

const dirs=[['W',1,0,[0,-1]],['S',-1,0,[0,1]],['A',0,-1,[-1,0]],['D',0,1,[1,0]]]
const lines=[]
for(const [name,f,r,want] of dirs){
 // THROUGH THE EXPRESSION THE GAME SHIPS. This used to push walkHeading's angle straight into
 // toScreen - (sin a, cos a) - which is NOT what main.js computed. main.js rotated (f, r) by that
 // same angle again, so A and D came out straight down the screen while this check, measuring a
 // different formula, stayed green. walkWorld is now the only copy and both go through it.
 const d=walkWorld(f,r)
 const [sx,sy]=toScreen(d.x,d.y,.666)
 const n=Math.hypot(sx,sy)||1, got=[sx/n,sy/n]
 lines.push(name+' -> screen '+got[0].toFixed(2)+','+got[1].toFixed(2))
 assert(Math.abs(got[0]-want[0])<.02&&Math.abs(got[1]-want[1])<.02,
  name+' walks to screen '+got[0].toFixed(2)+','+got[1].toFixed(2)+' but should go '+want.join(',')
  +' - screen-relative walking is off by the projection angle, which plays as a permanent sideways drift')
}
// opposites must actually be opposite, and the pairs square to each other
const h=Object.fromEntries(dirs.map(([n,f,r])=>[n,walkHeading(f,r)]))
const ang=(a,b)=>{let d=Math.abs(a-b)%(2*Math.PI);return d>Math.PI?2*Math.PI-d:d}
assert(Math.abs(ang(h.W,h.S)-Math.PI)<1e-9,'W and S are not opposite')
assert(Math.abs(ang(h.A,h.D)-Math.PI)<1e-9,'A and D are not opposite')
assert(Math.abs(ang(h.W,h.D)-Math.PI/2)<1e-9,'W and D are not square')

// AND THE GAME USES IT. All of the above is geometry in a file nobody renders; if main.js goes back
// to working the direction out for itself, the measurement stays perfect and the game stays broken -
// which is exactly what happened. Read for the call.
{
 const main=readFileSync(new URL('../city/main.js',import.meta.url),'utf8').replace(/\s+/g,'')
 assert(/constflat=!lookCam\(\)\?walkWorld\(f,r\):null/.test(main),
  'city/main.js is not taking its on-foot direction from walkWorld() - the double rotation is back')
 assert(main.includes('mx:(flat?flat.x:'),'main.js is not using the flat-view direction it worked out')
}

console.log('onfoot: screen-relative walking is square to the view (ISO '+ISO.toFixed(3)+' rad, '
 +(ISO*57.3).toFixed(1)+' degrees) - '+lines.join(', '))
