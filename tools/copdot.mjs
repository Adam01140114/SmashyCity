// A POLICE CAR NEVER LEAVES THE RADAR.
//
// Robert: "the police dots on the minimap shouldnt dissapear they should kinda like rub up against
// the edge of the circle when they are far away".
//
// The dots are drawn in WORLD units through the radar's own transform, so a cruiser further out than
// the circle covers (about 69 m) simply falls outside it and is gone - at the exact moment you most
// want to know which way it is coming from. Anything past the rim now rides the rim on its own
// bearing, so the dot slides round the edge as you turn and closes in as they do.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
// rimMark is pure arithmetic, but city/scene.js pulls in the whole renderer (and real THREE) to be
// imported, which a check has no business booting. So it is read out of the file and run on its own -
// the same text the game uses, no second copy to drift.
const sceneSrc=readFileSync(new URL('../city/scene.js',import.meta.url),'utf8')
const rimSrc=/export function (rimMark\(dx,dy,s,ca,sa,rim\)\{[\s\S]*?\n\})/.exec(sceneSrc)
assert(rimSrc,'cannot find rimMark in city/scene.js to test it')
const rimMark=eval('('+rimSrc[1].replace(/^rimMark/,'function rimMark')+')')

const s=300/138, rim=300*.44
const mark=(dx,dy,a=0)=>rimMark(dx,dy,s,Math.cos(a),Math.sin(a),rim)

// 1. INSIDE THE CIRCLE NOTHING CHANGES - those dots are drawn where they actually are.
for(const [dx,dy] of [[0,0],[5,5],[20,-10],[-30,12]]){
 const m=mark(dx,dy)
 const len=Math.hypot(s*dx,s*dy)
 if(len<=rim)assert.equal(m,null,'a cruiser '+Math.hypot(dx,dy).toFixed(0)+' m away is inside the '
  +'radar and must be drawn where it is, not pinned to the edge')
}

// 2. OUTSIDE IT, THE DOT IS ON THE RIM - exactly on it, not near it.
let pinned=0
for(let deg=0;deg<360;deg+=11)for(const away of [80,150,400,2000]){
 const a=deg*Math.PI/180
 const m=mark(Math.cos(a)*away,Math.sin(a)*away)
 assert(m,'a cruiser '+away+' m away was not pinned to the rim at all - it has vanished off the map, '
  +'which is the whole thing this exists to stop')
 const r=Math.hypot(m.kx,m.ky)
 assert(Math.abs(r-rim)<1e-9,'the pinned dot sits '+r.toFixed(2)+' px from the middle and the rim is '
  +rim.toFixed(2)+' - it has to be ON the edge, which is what makes it read as "out there"')
 assert(Math.abs(m.away-away)<1e-6,'the distance it reports is '+m.away.toFixed(1)+' and it is '+away)
 pinned++
}

// 3. AND ON THE RIGHT BEARING. Turning the car turns the whole map, so the dot has to turn with it:
//    a cruiser dead ahead sits at the top whatever direction you are facing.
// (ahead is (sin a, cos a): this game's heading is measured from +y, which is why the radar's own
//  transform reads ca,-sa,-sa,-ca rather than the textbook rotation. Getting that backwards is how
//  the first version of this check failed against code that was right.)
for(const a of [0,.7,-1.4,3.1]){
 const ahead=mark(Math.sin(a)*500,Math.cos(a)*500,a)
 assert(Math.abs(ahead.kx)<1e-9&&ahead.ky<0,
  'a cruiser straight ahead is not at the top of the radar when the car faces '+a.toFixed(2)+' rad')
}
// two cruisers on the same bearing land on the same spot, however far apart they are
{
 const near=mark(300,120),far=mark(3000,1200)
 assert(Math.abs(near.kx-far.kx)<1e-9&&Math.abs(near.ky-far.ky)<1e-9,
  'two cruisers on one bearing pin to different places, so the dot does not mean a direction')
}

// 4. THE RADAR ACTUALLY DOES THIS. (The maths above is only worth having if it is wired in.)
{
 const flat=sceneSrc.replace(/\s+/g,'')
 assert(/for\(letaofg\.traffic\.cops\)\{constfar=rimMark\(/.test(flat),
  'the radar no longer asks whether a police car is past the rim, so the far ones vanish again')
 assert(/if\(far\)\{cops\.push\(\{a,far\}\);continue\}/.test(flat),
  'a police car past the rim is not being held back to be drawn on the edge')
 assert(/for\(const\{a,far\}ofcops\)/.test(flat),'the pinned police are never drawn')
}

console.log('copdot: '+pinned+' bearings and distances checked · a police car inside the radar is '
 +'drawn where it is, one outside rides the rim on its own bearing, and two on one bearing land on '
 +'one spot')
