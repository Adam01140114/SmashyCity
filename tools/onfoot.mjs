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
import {walkHeading,toScreen,ISO} from '../city/flatview.js'

const dirs=[['W',1,0,[0,-1]],['S',-1,0,[0,1]],['A',0,-1,[-1,0]],['D',0,1,[1,0]]]
const lines=[]
for(const [name,f,r,want] of dirs){
 const a=walkHeading(f,r)
 const [sx,sy]=toScreen(Math.sin(a),Math.cos(a),.666)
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

console.log('onfoot: screen-relative walking is square to the view (ISO '+ISO.toFixed(3)+' rad, '
 +(ISO*57.3).toFixed(1)+' degrees) - '+lines.join(', '))
