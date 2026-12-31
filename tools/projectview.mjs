// WHERE A POINT IS ON SCREEN, ASKED OF THE CAMERA THAT ACTUALLY DREW THE VIEW.
//
// `third.project(i,x,y,z)` used the perspective camera always. The driving view - the one most of
// the game is played in - is drawn with an ORTHOGRAPHIC one, so for that view it projected through
// a camera with identity matrices and returned null for points plainly on screen.
//
// The game was never wrong, because both callers in city/main.js guard it: `solid.includes(v)` on
// foot and `behind` in the chase-behind and cockpit views, which are the views `camFor(i)` really
// draws. But a function that answers confidently and wrongly for the commonest view is a trap with
// no sign on it: it cost one agent a workaround, and it sent a check of mine down a wrong path
// before I found the same thing from the other end.
//
// This drives the real game in the DRIVING view and asks for a point whose screen position can be
// checked independently - against `city.map()`, the 2D camera the orthographic one is built to
// match pixel for pixel ("so a point lands on the same pixel as in 2D", third.js drive()). The two
// must agree on scale and on height. They are allowed to differ slightly in y, and that difference
// is the terrain: project() asks the ground for its height at the point, city.map() does not, so on
// a slope project() is the more correct of the two. Six metres of ground over ten metres of road is
// ordinary; sixty would mean the cameras disagree.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2800)

 const r = await b.eval(`
  const {g,third,city}=__dev,a=g.players[0].car
  for(let n=0;n<8;n++)await new Promise(r=>requestAnimationFrame(r))
  const P=(dx,dy,z)=>third.project(0,a.x+dx,a.y+dy,z)
  const M=(dx,dy,z)=>city.map(a.x+dx,a.y+dy,z)
  const step=f=>{const p0=f(0,0,1),px=f(10,0,1),py=f(0,10,1)
   return p0&&px&&py?{x:[px[0]-p0[0],px[1]-p0[1]],y:[py[0]-p0[0],py[1]-p0[1]]}:null}
  const lift=f=>{const p0=f(0,0,0),p1=f(0,0,5);return p0&&p1?p1[1]-p0[1]:null}
  return {drewWith:third.drewWith&&third.drewWith[0],here:P(0,0,1),
   proj:step(P),map:step(M),liftP:lift(P),liftM:lift(M),w:city.w,h:city.h}
 `, {timeoutMs: 120000})

 // The view under test has to be the orthographic one, or this asks nothing: on the perspective
 // views project() was always right and would have passed for the whole life of the fault.
 assert(r.drewWith === 'ortho',
  'the view on screen was drawn with the ' + r.drewWith + ' camera, not the orthographic one. This '
  + 'check exists for the driving view; on the others project() was never wrong. NOTHING WAS ASSERTED.')

 assert(r.here, 'third.project() returned null for a point one metre above the player\'s own car, in '
  + 'the view the game is mostly played in. It is projecting through a camera that did not draw this '
  + 'view - city/third.js project() must use this.ortho[i] when drewWith[i] is "ortho".')
 assert(r.here[0] > 0 && r.here[0] < r.w && r.here[1] > 0 && r.here[1] < r.h,
  'the player\'s own car projects to ' + JSON.stringify(r.here.map(Math.round)) + ' on a ' + r.w + 'x'
  + r.h + ' canvas, which is off the screen')

 assert(r.proj && r.map, 'one of the two projections could not be stepped')
 // Scale: ten metres along each axis must move the same number of pixels in x as the 2D camera, and
 // within a few pixels in y - the residue there is the ground, which only project() asks about.
 for (const ax of ['x', 'y']) {
  const dx = Math.abs(r.proj[ax][0] - r.map[ax][0]), dy = Math.abs(r.proj[ax][1] - r.map[ax][1])
  assert(dx <= 2, 'ten metres along ' + ax + ' moves ' + Math.round(r.proj[ax][0]) + ' px in the '
   + 'orthographic projection and ' + Math.round(r.map[ax][0]) + ' px in the 2D camera it is built '
   + 'to match. They are drawing at different scales, so one of them is not the view on screen.')
  assert(dy <= 40, 'ten metres along ' + ax + ' moves ' + Math.round(r.proj[ax][1]) + ' px down the '
   + 'screen in the orthographic projection and ' + Math.round(r.map[ax][1]) + ' in the 2D camera. A '
   + 'few pixels is the terrain - project() asks the ground for its height and city.map() does not - '
   + 'but ' + Math.round(dy) + ' is the two cameras disagreeing.')
 }
 assert(Math.abs(r.liftP - r.liftM) <= 2,
  'five metres of HEIGHT moves a point ' + Math.round(r.liftP) + ' px in the orthographic projection '
  + 'and ' + Math.round(r.liftM) + ' px in the 2D camera. Height is the one thing the two cannot '
  + 'disagree about: it is the same isometric lift in both.')

 console.log('project view: the driving view is drawn ' + r.drewWith + ', and project() answers for it - '
  + 'the car projects to ' + JSON.stringify(r.here.map(Math.round)) + ' on ' + r.w + 'x' + r.h
  + ', ten metres moves ' + Math.round(r.proj.x[0]) + ' px in x against the 2D camera\'s '
  + Math.round(r.map.x[0]) + ', and five metres of height moves both by ' + Math.round(r.liftP) + ' px')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
