// A DESTROYED VEHICLE MUST NOT BE THE SHOWROOM VEHICLE PAINTED GREY.
//
// Robert: "there is a glitch where when a plane crashes and explodes, the plane model still stays
// there instead of becoming like a broken ash exploded version or something. audit where else this
// happens and fix it."
//
// It happened everywhere. All five vehicle category files did one thing at zero health - swapped the
// paint for '#514854' - and not one of them changed shape, so every wreck in the game was its own
// showroom model in grey. In the 3D view, which is the view the game ships in, it was not even grey:
// city/third.js carMesh() forced `hp:100` into the object it handed the model and hp was in neither
// of its cache keys, so a vehicle that died kept the mesh it was born with for ever.
//
// Nothing in this repository could have caught that, because nothing ever compared a vehicle with
// itself destroyed. This does, for every vehicle in city/physics.js autos - the 51 cars, both
// aircraft, the boats, the jet ski, the motorbike, the tank and the UFO - through the REAL Mesher
// the 3D view builds its bodies with. It asks six questions:
//
//   1. Is the destroyed shape a different shape?       (it was identical, to the triangle)
//   2. Is it lower?                                    (a wreck has caved in)
//   3. Has the paint gone?                             (the colour the vehicle was sold in)
//   4. Is it the same every time it is built?          (a mesh is rebuilt per frame: no Math.random)
//   5. Is the GARAGE still the garage?                 (the same auto() paints the car shop)
//   6. Does the 3D view actually rebuild on death?     (the cache key: the whole of the 3D half)
//
// and one that is about the cost rather than the look: a wreck must not spend boxes the game does
// not have, so the destroyed build may not have MORE triangles than the intact one.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 // Every vehicle in the game, built twice through the real Mesher: alive, and destroyed on the
 // ground. `boomed` is what tells city/wreck.js an aircraft has arrived - one that has been shot
 // down but is still in the air is deliberately still an aircraft, which question 7 below checks.
 const r = await b.eval(`
  const M=await import('./city/third.js'), P=await import('./city/physics.js')
  const W=await import('./city/wreck.js')
  // The colours are taken at the door rather than out of the buffer: three.js converts them to
  // linear space on the way in, which makes every dark colour look more saturated than it is.
  const build=(kind,hp)=>{
   const m=new M.Mesher();m.ox=m.oy=m.oz=0;m.pose(0)
   const cols=new Set, raw=m.drawBox.bind(m)
   m.drawBox=(x,y,z,w,l,h,c)=>{cols.add(c);raw(x,y,z,w,l,h,c)}
   const a=P.car(7,'parked',kind,0,0,0,0)
   m.auto({...a,hp,boomed:hp<=0,a:0,pitch:0,lean:0,roll:0,z:0,vz:0,flip:0,rotor:0,prop:0,bare:true},0,true)
   const g=m.geometry();m.texts=[]
   const p=g.attributes.position.array
   let top=-1e9
   for(let i=1;i<p.length;i+=3)if(p[i]>top)top=p[i]
   return {tris:p.length/9,top:+top.toFixed(4),cols:[...cols],
    hash:Array.from(p).reduce((s,v,i)=>(s+Math.round(v*1000)*(i%7+1))>>>0,17),
    paint:a.paint}
  }
  const out={}
  for(const kind of Object.keys(P.autos)){
   const ok=build(kind,100), dead=build(kind,0), again=build(kind,0)
   out[kind]={ok,dead,again,
    aliveIsWreck:!!W.wreckOf(P.car(7,'player',kind,0,0)),
    flyingIsWreck:!!W.wreckOf(Object.assign(P.car(7,'player',kind,0,0),{hp:0,z:18,shot:true}))}
  }
  return out
 `, {timeoutMs: 180000})

 const kinds = Object.keys(r)
 assert(kinds.length > 40, 'only ' + kinds.length + ' vehicles were built - the table is not the game\'s')
 let worstDrop = 1, flattest = null
 for (const k of kinds) {
  const {ok, dead, again, aliveIsWreck, flyingIsWreck} = r[k]

  // 1. a different shape. This is the whole of what Robert reported: the plane that blew up and
  //    stayed a plane. The hash is over every vertex, so a wreck that only changed colour fails here.
  assert(dead.hash !== ok.hash, 'a destroyed ' + k + ' draws the IDENTICAL geometry to an intact one '
   + '(' + ok.tris + ' triangles, same vertices) - it is the showroom model with different paint, '
   + 'which is exactly the fault city/wreck.js exists to fix')

  // 2. and a lower one. A hulk has caved in; it does not stand at showroom height.
  const drop = dead.top / ok.top
  assert(drop < .85, 'a destroyed ' + k + ' still stands ' + dead.top.toFixed(2) + ' m tall against '
   + ok.top.toFixed(2) + ' m intact (' + Math.round(drop * 100) + '% of its showroom height)')
  if (drop < worstDrop) { worstDrop = drop; flattest = k }

  // 3. the paint has gone - and this is the colour set, not a threshold on one. The vehicle's own
  //    paint may not be drawn anywhere on the hulk, and almost nothing a wreck draws may be a
  //    colour the intact vehicle drew: a fire does not leave the trim, the glass or the chrome
  //    where it found them either.
  assert(!dead.cols.includes(ok.paint), 'a destroyed ' + k + ' is still painted ' + ok.paint
   + ' somewhere - that is the colour it was sold in')
  const kept = dead.cols.filter(c => ok.cols.includes(c))
  assert(kept.length <= Math.max(1, dead.cols.length * .05), 'a destroyed ' + k + ' still draws '
   + kept.length + ' of the ' + ok.cols.length + ' colours the intact one does (' + kept.slice(0, 5).join(' ')
   + ') - the fire did not reach them')

  // 4. deterministic. A vehicle mesh is rebuilt every frame in the 2D view; a wreck built off
  //    Math.random() would shimmer. RENOVATION.md says it and city/wreck.js note 1 says why.
  assert(again.hash === dead.hash && again.top === dead.top,
   'two builds of a destroyed ' + k + ' came out different - something in the wreck is random, and '
   + 'it will shimmer on screen because the mesh is rebuilt every frame')

  // 5. the cost. Folding and charring what is already drawn is free; a wreck that ADDS boxes is not.
  assert(dead.tris <= ok.tris, 'a destroyed ' + k + ' draws ' + dead.tris + ' triangles against '
   + ok.tris + ' intact - a wreck may not cost the game more than the vehicle did')

  // 6. the garage. city/collection.js, city/workshop.js and the car shop in city/main.js paint their
  //    previews with the same auto(), so anything that wrecks a vehicle at full health wrecks the
  //    car you are shopping for.
  assert(!aliveIsWreck, 'a ' + k + ' at full health is treated as a wreck - every preview in the '
   + 'garage and the car shop is drawn by the same auto()')

  // 7. an aircraft shot down but still in the air is still an aircraft: city/air.js smokes it and
  //    spins it down with its shape, and it becomes a hulk where it lands.
  if (k === 'plane' || k === 'heli')
   assert(!flyingIsWreck, 'a ' + k + ' is already a burnt-out hulk while it is still 18 m up and '
    + 'falling - the wreck is what it becomes where it lands')
 }

 // 8. THE 3D VIEW'S CACHE, which is the half of this that a geometry test cannot see. carMesh()
 //    keys a body by look and shares it between every vehicle that looks the same; the mesh for one
 //    vehicle is keyed by id. Neither had hp in it, so the mesh built while a vehicle was alive was
 //    served back to it after it died - for ever.
 const live = await b.eval(`
  const {g}=__dev,q=g.players[0],a=q.car
  __dev.prefs.view=4;__dev.prefs.classic2d=false
  a.z=0;a.hp=100
  for(let n=0;n<12;n++)await new Promise(r=>requestAnimationFrame(r))
  const keys=()=>[...__dev.third.cars.keys()].filter(k=>k.startsWith(a.id+'|'))
  const before=keys()
  const geoBefore=__dev.third.cars.get(before[0]).geometry.attributes.position.count
  const topOf=k=>{const p=__dev.third.cars.get(k).geometry.attributes.position.array
   let t=-1e9;for(let i=1;i<p.length;i+=3)if(p[i]>t)t=p[i];return +t.toFixed(3)}
  const tBefore=topOf(before[0])
  a.hp=0;a.boomed=true
  for(let n=0;n<12;n++)await new Promise(r=>requestAnimationFrame(r))
  const after=keys()
  return {before,after,tBefore,tAfter:after[0]?topOf(after[0]):null,geoBefore,
   geoAfter:after[0]?__dev.third.cars.get(after[0]).geometry.attributes.position.count:null}
 `, {timeoutMs: 120000})
 assert(live.after.length && live.after[0] !== live.before[0],
  'the 3D view kept the same mesh key when the car was destroyed (' + live.before[0] + ') - so it '
  + 'keeps the body it built while the car was alive, which is why a destroyed plane stayed a plane')
 assert(live.tAfter < live.tBefore * .85, 'the 3D view rebuilt the mesh but the body is still '
  + live.tAfter + ' m tall against ' + live.tBefore + ' m alive - the wreck is not reaching the '
  + '3D build (carMesh forced hp:100 into it for years)')

 console.log('wrecks: ' + kinds.length + ' vehicles built intact and destroyed through the real Mesher - '
  + 'every one of them changes shape, loses its paint, builds the same way twice and costs no more '
  + 'triangles; flattest is ' + flattest + ' at ' + Math.round(worstDrop * 100) + '% of its showroom '
  + 'height. The garage is untouched, a falling aircraft is still an aircraft, and the 3D view '
  + 'rebuilds on death (' + live.tBefore + ' m -> ' + live.tAfter + ' m).')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
