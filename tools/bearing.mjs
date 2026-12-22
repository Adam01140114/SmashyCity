// A failed route must not look like a route.
//
// The router gives up past a distance and a step budget, and what the map draws then is a straight
// line from the car to the pin - which goes wherever a straight line goes, across a bay included.
// Drawn in the same solid blue as a real route it reads as an instruction to drive there, which is
// how the map came to tell Robert to drive through the water. Two things keep that honest, and this
// check holds both: the router reaches far enough that the fallback is rare, and when the fallback
// does happen the line is drawn as a BEARING - dashed and dimmed - instead of as a route.
import {readFileSync} from 'fs'
import {drawRoute} from '../city/nav.js'

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// --- the line the map actually strokes, recorded off a stub canvas -------------------------------
const paint=direct=>{
 const r={dash:null,strokes:[],width:[]}
 const c={lineCap:'',lineJoin:'',strokeStyle:'',lineWidth:0,
  setLineDash(d){if(d&&d.length)r.dash=d.slice()},
  beginPath(){},moveTo(){},lineTo(){},arc(){},fill(){},
  stroke(){r.strokes.push(String(c.strokeStyle));r.width.push(c.lineWidth)}}
 drawRoute(c,{route:[[0,0],[40,40],[90,20]],pins:[],direct},1)
 return r
}
const route=paint(false),bear=paint(true)

if(!route.strokes.length)fail('a real route draws nothing at all')
if(route.dash)fail('a REAL route is dashed - the two are meant to look different')
if(!bear.dash)fail('a bearing is drawn solid, exactly like a route: that is the bug Robert photographed')
if(bear.strokes.join()===route.strokes.join())
 fail('a bearing is drawn in the same colours as a route ('+route.strokes.join(' + ')+')')

// dimmer, not just dashed: the colours have to actually recede
const lum=h=>{const n=parseInt(h.slice(1),16);return ((n>>16&255)*.299+(n>>8&255)*.587+(n&255)*.114)}
const core=s=>s[s.length-1]
if(lum(core(bear.strokes))<=lum(core(route.strokes)))
 fail('the bearing core ('+core(bear.strokes)+') is no lighter than the route core ('+core(route.strokes)+')')
// and thinner, so it does not shout
if(!(Math.max(...bear.width)<Math.max(...route.width)))
 fail('the bearing is drawn as wide as a route')

// --- the router has to reach far enough that the fallback stays rare -----------------------------
const src=readFileSync('city/routes.js','utf8')
const reach=+(src.match(/length\(start,finish\)>(\d+)/)||[])[1]
const budget=+(src.match(/let budget=(\d+)/)||[])[1]
if(!reach)fail('cannot find the router reach limit in routes.js')
if(reach<5000)fail('the router gives up past '+reach+' m - a pin across a bay falls back to a bearing')
if(!budget||budget<1500)fail('the router searches only '+budget+' steps: it will give up on a route round water')

// --- and nav has to SET the flag, or none of the drawing above ever runs -------------------------
const nav=readFileSync('city/nav.js','utf8')
if(!/this\.direct=!/.test(nav))fail('nav never sets `direct`, so the map can never tell a bearing from a route')
if(!/direct:false|this\.direct=false/.test(nav))fail('`direct` is never cleared, so one failure marks every later route a bearing')

console.log('bearing: route '+route.strokes.join('+')+' solid '+Math.max(...route.width)
 +'w · bearing '+bear.strokes.join('+')+' dashed '+Math.max(...bear.width)+'w · router reaches '+reach+' m, '+budget+' steps')
