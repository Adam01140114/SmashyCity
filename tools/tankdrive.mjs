// THE TANK AT THE ARMY BASE. Robert, with a screenshot of it: "why isnt this tank drivable? if youre gonna put it
// in the military base then you might as well consider it a vehicle and one of our rules is that we need to give
// the user the ability to interact with any vehicles or planes on the map."
//
// There were two tanks and they had nothing to do with each other. `autos.tank` in physics.js is a real vehicle -
// six tonnes, tracks, its own tyre spec - but nothing ever put one on the map: chaos.js spawns them into the
// CHASE at five stars and that was the only way one ever existed. The one at the base is a world item of type
// 'tank' (world.js sizes), scenery with a box round it, like a barracks. Only items of type 'vehicle' were ever
// turned into something you could get into, so the tank was a shed shaped like a tank.
//
// The fix is general, not a line about tanks: PROP_VEHICLES in physics.js says which pieces of SCENERY are
// vehicles, and parkTick() puts the real thing where the prop stood - so any future prop that depicts something
// drivable becomes drivable by adding one entry.
//
// MUTATION TESTED, one at a time:
//   PROP_VEHICLES={}                               -> part 3 fails (nothing at the base is enterable)
//   parkTick leaves the prop in place              -> part 4 fails (two tanks in one spot)
//   HANDLING.tank removed                          -> part 5 fails (it handles like a car)
//   mainGun's reload not set                       -> part 6 fails (one press empties the magazine)
//   chaos.js tank list back to every model==='tank' -> part 7 fails (a parked tank shells you; your own shells you)
// and, re-measured on an rsync'd copy of the tree after parts 2 and 3 were re-aimed (AUDIT.md "mutate a copy,
// never the tree" - the control passed on the copy first, finding the Army base tank at 1234,-1321):
//   'military' dropped from READY in world.js      -> part 2 red: "no military region in the ring of 12 regions
//                                                     round the start ... The ring holds: candy, city, desert,
//                                                     medieval, snow, volcano, windmill"
//   parkTick blind to prop vehicles (prop=undefined) -> part 3 red: "parkTick parked 0 tanks, none of them this
//                                                     prop's"
//   the old fixed sweep box (i -30..30, j -14..60)  -> finds no tank on seed 413 at all, which is how this
//                                                     check came to say the tank had been lost; see part 3
import assert from 'node:assert/strict'
const h={get:(t,k)=>k in t?t[k]:(t[k]=new Proxy(function(){return new Proxy({},h)},h)),construct:()=>new Proxy({},h),apply:()=>new Proxy({},h)}
globalThis.window={THREE:new Proxy({},h)};globalThis.THREE=globalThis.window.THREE
const {World,biome,zone,REG}=await import('../city/world.js')
const {autos,garage,PROP_VEHICLES,HANDLING,car,move,step}=await import('../city/physics.js')
const {tires}=await import('../city/tires.js')
const {Getaway}=await import('../city/game.js')
const {carNear}=await import('../city/walker.js')
const {mainGun,GUNS,CHAOS}=await import('../city/chaos.js')

// 1. EVERY PROP THAT SAYS IT IS A VEHICLE REALLY IS ONE, and comes with everything a driven car needs.
for(const [type,model] of Object.entries(PROP_VEHICLES)){
 assert(autos[model],'PROP_VEHICLES says a '+type+' is a '+model+', and there is no such vehicle')
 assert(tires[model],'a '+model+' has no tyre spec, so physics.js would drive it on a saloon\'s tyres')
 assert(garage.includes(model),'a '+model+' can be driven but is not in the garage list')
}
assert(PROP_VEHICLES.tank==='tank','the tank at the army base is still only scenery')

// 2. THE MILITARY COUNTRY IS STILL ON THE MAP. Asked first, and separately, because "the army base is
//    gone" and "the tank is gone from the army base" are different bugs and used to give the same
//    sentence. biome() puts each of the ready biomes in the ring of regions round the start, so the
//    player meets every one of them close to home; if military ever drops out of that ring, THIS is
//    the line that says so.
const seed=413,w=new World(seed)
{
 const ring=[]
 for(let ri=-2;ri<=1;ri++)for(let rj=-2;rj<=1;rj++)if(!(ri>=-1&&ri<=0&&rj>=-1&&rj<=0))ring.push([ri,rj,biome(seed,ri,rj)])
 const mil=ring.filter(r=>r[2]==='military')
 assert(mil.length>0,'no military region in the ring of 12 regions round the start - the army base is gone from '
  +'world generation, which is a world bug and nothing to do with the tank. The ring holds: '
  +[...new Set(ring.map(r=>r[2]))].sort().join(', '))
}

// 3. THE ARMY BASE REALLY PLACES THEM, and a player walking up to one can get in. This drives the actual
//    parkTick() off the actual world, and asks walker.js's own carNear() - the function E goes through.
//
//    WHERE TO LOOK IS ASKED, NOT GUESSED. This used to sweep a fixed box of chunks - i -30..30, j -14..60
//    - and the box stopped holding a military region: on seed 413 the two military regions of the ring
//    sit at region row -2 (chunks -48..-25) and the box began at chunk -14, one row short of them. The
//    base was never gone - 1,140 military chunks and 88 parked tanks stand just outside that box - but
//    the check said "no tank is placed anywhere in a sweep of seed 413", which reads like the tank
//    work had been lost. A check pinned to a PLACE stops testing when the world moves (AUDIT.md), so
//    the base is now found by asking zone() - the same function the generator asks - and the chunks
//    are tried nearest the start first, which is the one a player actually meets.
const bases=[]
for(let i=-4*REG;i<=4*REG;i++)for(let j=-4*REG;j<=4*REG;j++)if(zone(seed,i,j)==='Army base')bases.push([i,j])
assert(bases.length>0,'zone() names no Army base chunk in 8 x 8 regions round the start, though a military region '
 +'is there - the army base stopped being built inside its own biome')
bases.sort((a,b)=>(a[0]*a[0]+a[1]*a[1])-(b[0]*b[0]+b[1]*b[1]))
let spot=null
for(const [i,j] of bases){
 if(spot)break
 w.key=null
 try{w.stream(i*48+24,j*48+24,1)}catch(e){continue}
 for(const b of w.chunks.values())for(const o of b.items)if(o.type==='tank'&&!o.gone){spot={o:{...o},chunk:b.id,zone:b.zone};break}
}
assert(spot,'there are '+bases.length+' Army base chunks on seed 413 and not one of them has a tank standing in it, '
 +'so there is nothing to make drivable')
const g=Object.create(Getaway.prototype)
Object.assign(g,{world:w,cars:[],players:[{idx:0,out:'',car:null,walker:null}],spawned:new Set,vid:0,gen:-1,t:9,nextPark:0})
w.key=null;w.stream(spot.o.x,spot.o.y,1)
const item=w.near(spot.o.x,spot.o.y,2).find(o=>o.id===spot.o.id)
assert(item,'the tank is placed but is not in the collision grid')
g.players[0].walker={x:item.x,y:item.y-2.4,z:0,floor:0}
g.nearest=()=>g.players[0].walker
g.parkTick()
// THE tank, not A tank. parkTick() parks every prop vehicle within 211 m, and an army base is three chunks
// of them, so `find(a=>a.model==='tank')` picked whichever chunk streamed first and then asked whether it
// stood where a different prop had been. Each parked car carries `home` - the id of the prop it replaced -
// which is the only honest way to ask "is the thing I can drive the thing I could see".
const tank=g.cars.find(a=>a.home===item.id)
assert(tank,'walking up to the tank at the army base spawns nothing to get into (parkTick parked '
 +g.cars.filter(a=>a.model==='tank').length+' tanks, none of them this prop\'s)')
assert.equal(tank.model,'tank','the army base parked a '+tank.model+' where its tank stood')
assert(Math.hypot(tank.x-spot.o.x,tank.y-spot.o.y)<.01,'the tank you can drive is not where the one you can see was')
const found=carNear(g,g.players[0].walker)
assert(found===tank,'carNear() - what pressing E asks - does not find the tank you are standing beside')

// 4. ONE TANK, NOT TWO. The prop has to give up its place, or the base holds a drivable tank standing inside a
//    scenery tank.
assert(item.gone,'the scenery tank is still there with a real one inside it')
assert(!w.near(item.x,item.y,3).some(o=>o.type==='tank'),'the scenery tank is still in the collision grid')
// ...and it comes back if its car is taken away again for being far off
g.cars.length=0;g.spawned.clear();g.nextPark=0;g.gen=-1
g.parkTick()
assert(!w.near(item.x,item.y,3).some(o=>o.type==='tank'&&!o.gone)||g.cars.some(a=>a.model==='tank'),
 'with the car culled the army base is left with no tank at all, neither prop nor vehicle')

// 5. IT DRIVES LIKE SIX TONNES OF TANK, not like a car with a different name. Heaviest thing you can take off the
//    forecourt, slowest, and on tracks: it will not slide and the ground barely matters to it.
const p=autos.tank
assert(HANDLING.tank,'the tank has no handling of its own, so it corners like whatever the default is')
const drivable=garage.filter(k=>autos[k].cls==='car')
assert(p.mass>=Math.max(...drivable.map(k=>autos[k].mass)),'something you can drive is heavier than the tank')
assert(p.speed<=Math.min(...drivable.map(k=>autos[k].speed)),'the tank is not the slowest thing in the garage')
assert(HANDLING.tank.limit<Math.min(...Object.entries(HANDLING).filter(([k])=>k!=='tank').map(([,v])=>v.limit||9)),
 'the tank lets go sideways sooner than something else does - tracks do not drift')
assert(HANDLING.tank.dirt>1.3,'the tank is no better off the road than a saloon, which is the point of tracks')
// and it actually moves under the real physics, over country as well as tarmac
const run=(ground)=>{const a=car(1,'player','tank',0,0,0,0);for(let n=0;n<4/step;n++)move(a,{turn:0,gas:1,brake:0},ground);return a.v}
const road=run('road'),grass=run('grass')
const {roadLimit}=await import('../city/physics.js')
assert(road>6,'four seconds of full throttle gets the tank to '+road.toFixed(1)+' m/s - it does not move')
// The chase floors every car at 44 m/s however slow its numbers say it is, which made the tank a 158 km/h tank.
// Its handling now names a top of its own, and it has to be slower than anything else you can drive.
assert(roadLimit(p)<Math.min(...drivable.filter(k=>k!=='tank').map(k=>roadLimit(autos[k]))),
 'the tank tops out at '+Math.round(roadLimit(p)*2.237)+' mph, which is not the slowest thing in the game')
assert(roadLimit(p)<22,'the tank still does '+Math.round(roadLimit(p)*2.237)+' mph flat out')
assert(grass>road*.8,'the tank loses '+(100-grass/road*100).toFixed(0)+'% of its speed on grass - tracks should not care')

// 6. THE MAIN GUN fires on the button, lands a shell, and has to reload.
{
 assert(GUNS.tank,'the tank has no gun, so the fire button does nothing in it')
 const shots=[]
 const gg={shells:[],spray(){},emit(k){shots.push(k)},shake:0}
 const a=car(1,'player','tank',0,0,0,0);a.hp=100
 mainGun(gg,a,1/60)
 assert.equal(gg.shells.length,1,'pressing fire in a tank does not fire')
 assert(gg.shells[0].vz>0,'the shell leaves the barrel pointing at the ground')
 assert(Math.hypot(gg.shells[0].vx,gg.shells[0].vy)>20,'the shell barely leaves the barrel')
 assert(gg.shells[0].from===a,'the shell does not know who fired it, so it can hit its own tank')
 assert(a.vx*0+a.vy<0,'firing gives no recoil at all')
 for(let n=0;n<60;n++)mainGun(gg,a,1/60)         // a second of holding the button
 assert.equal(gg.shells.length,1,'holding fire empties the whole magazine in a second: '+gg.shells.length+' shells')
 for(let n=0;n<GUNS.tank.reload*60+2;n++)mainGun(gg,a,1/60)
 assert.equal(gg.shells.length,2,'it never reloads')
 // a wreck does not fire
 const dead=car(2,'player','tank',0,0,0,0);dead.hp=0
 const g2={shells:[],spray(){},emit(){}}
 mainGun(g2,dead,1/60);assert.equal(g2.shells.length,0,'a burnt-out tank still fires')
 // and nothing else in the game has a gun it should not have
 for(const k of Object.keys(GUNS))assert(autos[k],'GUNS names '+k+', which is not a vehicle')
}

// 7. WHO SHELLS WHOM. chaos.js lays the army's shells. A tank standing at the base, and the one you are driving,
//    must not be in that list - the first would shell passers-by unmanned, the second would shell you.
{
 const src=await import('node:fs').then(fs=>fs.readFileSync(new URL('../city/chaos.js',import.meta.url),'utf8'))
 const line=src.split('\n').find(l=>l.includes("a.model==='tank'")&&l.includes('g.cars.filter'))
 assert(line,'cannot find the list of tanks chaos.js fires')
 assert(line.includes("a.who==='police'"),'chaos.js still fires every tank on the map, including the parked one at '
  +'the base and the one the player is driving')
 const pick=f=>[{model:'tank',hp:100,who:'police'},{model:'tank',hp:100,who:'parked'},{model:'tank',hp:100,who:'player'}].filter(f)
 const army=pick(a=>a.model==='tank'&&a.hp>0&&a.who==='police')
 assert.equal(army.length,1,'the army\'s own filter picks up tanks that are nobody\'s')
 assert(CHAOS.tank.from>=5,'the army\'s tanks turn up before five stars')
}

console.log('tank: the '+spot.zone+' tank at '+Math.round(spot.o.x)+','+Math.round(spot.o.y)+' is now a vehicle you '
 +'can walk up to and get into · '+p.mass+' t, '+p.speed+' m/s top, '+road.toFixed(1)+' m/s after four seconds flat '
 +'out and '+grass.toFixed(1)+' on grass · main gun reloads in '+GUNS.tank.reload+' s · '+Object.keys(PROP_VEHICLES).length
 +' kind(s) of scenery are vehicles')
