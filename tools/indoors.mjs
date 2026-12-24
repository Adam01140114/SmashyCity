// Are the stairs, the lift, the windows and the doors REAL?
//
// Robert, with a screenshot of a bare blue-grey room with a block of steps in the corner of it: "the
// staitrs are fake and the elevator is fake... theres no windows or anything... these building dont
// even have real doors."
//
// All four were markers. `rec.lift`, `rec.up` and `rec.down` were coordinates you stood on to be
// teleported; the "staircase" was six boxes of increasing height leading to nothing; the way in was
// a 1.4 m ring round all four walls of the building with nothing drawn on them; and an inside was a
// sealed box with no opening in any wall.
//
// This holds the four things that are easy to half-undo and hard to see going:
//   1. a staircase you can actually walk up - every step within the step-up a walker has (roads.js
//      deckFloor), continuous from this floor to the next one's slab, with nothing left to jump;
//   2. a lift that carries you: pick a floor, and the doors shut, it travels, and you are on that
//      floor when they open - with the person latched in at the moment the doors close, because a
//      per-frame "are they where the cab is?" test loses them on a slow frame;
//   3. outside walls with openings in them, and daylight through the openings;
//   4. one way in, at the front, where the door is drawn.
import assert from 'assert'
import {World} from '../city/world.js'
import {build,floorAt,flights,doorNear,doorPoint,LEVEL,ENTER} from '../city/inside.js'
import {liftUse,insideStep,insideArt,liftFor} from '../city/interiors.js'
import {deckFloor} from '../city/roads.js'
import {ground} from '../city/terrain.js'

const SEED=413,B=48
const w=new World(SEED)
let tower=null
for(let j=0;j<40&&!tower;j++)for(let i=0;i<40&&!tower;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
 const t=(b.items||[]).find(o=>o.type==='skyscraper')
 if(t)tower=t
}
assert(tower,'no skyscraper in a 40x40 sweep, so this check is looking at nothing')
const top=build(w,tower,0).tower.top

// ---------------------------------------------------------------- 1. the stairs
{
 const r=build(w,tower,1),above=build(w,tower,2)
 assert.strictEqual(+(above.FA-r.FA).toFixed(3),LEVEL,'two floors of a tower are not one storey apart, '
  +'so no staircase between them can land on the floor above')
 const treads=r.items.filter(o=>o.type==='span'&&o.floor==='#b9bec6').map(o=>o.a0-r.FA).sort((a,b)=>a-b)
 assert(treads.length>=20,'a flight of stairs is '+treads.length+' steps - that is a block, not a staircase')
 // every step is one a walker can take: deckFloor's step is .6, and a tread you cannot reach is a wall
 let worst=0
 for(let k=1;k<treads.length;k++)worst=Math.max(worst,treads[k]-treads[k-1])
 assert(worst<=.6,'the biggest rise between two steps is '+worst.toFixed(2)+' m, and a walker can step '
  +'up .6 - so the stairs stop being climbable part way up')
 assert(treads[0]>0&&treads[0]<=.6,'the first step is '+treads[0].toFixed(2)+' m off the floor')
 const last=treads[treads.length-1]
 assert(LEVEL-last>0&&LEVEL-last<=.6,'the top step is '+(LEVEL-last).toFixed(2)+' m below the floor above: '
  +'the stairs do not reach it')
 // and walking it really does carry you: step along the flight the way a body does, through deckFloor
 const f=flights({x0:3,y0:3,x1:9,y1:9,rise:LEVEL})
 // walked in 8 cm paces, which is how a body crosses a stair - not tread centre to tread centre,
 // because a staircase with daylight between its steps has perfectly good centres and a hole between
 // every one of them
 const up=f.treads.slice(0,13),cx=tower.x+up[0][0]
 const y0=tower.y+up[0][1],y1=tower.y+up[up.length-1][1]
 let A=r.FA,climbed=0
 for(let y=y0;y<=y1+.001;y+=.08){
  const G=ground(SEED,cx,y),body={x:cx,y,z:A-G,inside:r}
  const [fl,deck]=deckFloor(w.near(cx,y,1),body,G,.6)
  assert(deck,'walking up the flight there is nothing under your feet '+(y-y0).toFixed(2)+' m along it - '
   +'the staircase has daylight between its steps, and you would drop through')
  assert(fl+G>A-.01,'walking up the flight, '+(y-y0).toFixed(2)+' m along, the floor dropped BELOW where '
   +'the last step left you - you would be walking into the stairs, not up them')
  A=fl+G;climbed++
 }
 assert(A-r.FA>2.9,'walking the whole first flight got you '+(A-r.FA).toFixed(2)+' m off the floor')
}

// ---------------------------------------------------------------- 2. the lift
{
 const r0=build(w,tower,0)
 assert(r0.shaft,'a tower has no lift shaft')
 assert(r0.shaft.door>1.2,'the lift doors are '+r0.shaft.door+' m wide - you could not walk through')
 const G=ground(SEED,r0.shaft.x,r0.shaft.y)
 const rider={x:r0.shaft.x,y:r0.shaft.y,G,z:r0.FA-G,vz:0,inside:r0,floor:r0.FA-G}
 const said=[]
 const g={t:0,world:w,players:[{walker:rider}],emit:(k,v)=>said.push(v.text)}
 const q=g.players[0]
 liftUse(g,q,r0)                                        // in the cab: pick the next floor
 const L=liftFor(g,tower,top)
 assert.strictEqual(L.target,1,'pressing the button in the cab picked floor '+L.target+', not floor 1')
 liftUse(g,q,r0);liftUse(g,q,r0)
 assert.strictEqual(L.target,3,'three presses picked floor '+L.target)
 assert(said.some(t=>/Floor 3/.test(t)),'the lift never says which floor it is going to: '+said.join(' / '))
 // and now run it the way the game does - in frames, with gravity pulling on the rider between them
 // and the floor under them worked out the way game.js works it out, INCLUDING the occasional very
 // slow frame, which is what a floor being built for the first time costs. That is the frame the lift
 // used to leave without you on.
 let safe=0,apart=0
 for(let k=0;k<900&&!(L.state==='open'&&L.level===L.target);k++){
  const h=k%17===0?.34:.016                             // a slow frame now and then
  g.t+=h
  rider.vz-=20*h;rider.z+=rider.vz*h                    // walker.js, in miniature
  rider.G=ground(SEED,rider.x,rider.y)
  const [fl]=deckFloor(w.near(rider.x,rider.y,1),rider,rider.G,.6)
  rider.floor=fl
  if(rider.z<=fl){rider.z=fl;rider.vz=0}
  insideStep(g)
  if(L.state==='move'){safe++;apart=Math.max(apart,Math.abs(rider.z+rider.G-(floorAt(SEED,tower,0)+L.at*LEVEL)))}
 }
 assert(safe>4,'the cab never travelled')
 assert(apart<.4,'while it travelled, the rider drifted '+apart.toFixed(2)+' m away from the cab floor - '
  +'they are not riding in it, they are being dragged after it')
 assert.strictEqual(L.level,3,'the lift stopped at floor '+L.level+' instead of 3')
 assert.strictEqual(rider.inside.tower.level,3,'the doors opened on floor 3 and the person who rode up '
  +'is on floor '+rider.inside.tower.level+' - the lift went without them')
 const A=rider.z+rider.G
 assert(Math.abs(A-floorAt(SEED,tower,3))<.2,'the rider ended '+(A-floorAt(SEED,tower,3)).toFixed(2)
  +' m off floor 3 - they did not ride, they were left in the shaft')
}

// ---------------------------------------------------------------- 3. the windows
{
 const r=build(w,tower,2)
 const DAY='#cfe9f8'
 const win=r.items.filter(o=>o.type==='ifurn'&&(o.parts||[]).some(p=>p[6]===DAY))
 assert(win.length>=6,'an office floor has '+win.length+' windows in it - it is a sealed box')
 // an opening is a HOLE: no wall between the sill and the head where a window is
 const wall=r.items.filter(o=>o.type==='iwall')
 const blocked=win.filter(o=>wall.some(k=>Math.abs(k.x-o.x)<.9&&Math.abs(k.y-o.y)<.9
  &&k.z0-r.FA<1.4&&k.h-r.FA>2.5))
 assert(!blocked.length,blocked.length+' of the windows have wall across them, so they are pictures '
  +'of windows painted on a solid wall')
 // and there is something to see through them
 const view=win[0].parts.filter(p=>p[6]===DAY)
 assert(view.length,'no daylight behind the glass')
 assert(Math.abs(view[0][0])+Math.abs(view[0][1])>1.5,'the daylight panel is in the wall rather than '
  +'beyond it, so the window looks at nothing')
}

// ---------------------------------------------------------------- 4. the door
{
 const p=doorPoint(tower)
 const g={world:w}
 const at=(x,y)=>doorNear(g,{x,y,z:0,inside:null})
 assert.strictEqual(at(p.x,p.y-1.2),tower,'standing at the front door of a tower does not let you in')
 assert(!at(tower.x,tower.y+tower.l/2+1.2),'you can still walk into a building through the BACK wall, '
  +'where there is no door - which is what made Robert say these buildings have no real doors')
 assert(!at(tower.x+tower.w/2+1.2,tower.y),'you can still walk in through a side wall')
}

// ---------------------------------------------------------------- 5. somebody is walking about
{
 const r=build(w,tower,2)
 const drawn=[]
 const s={box(){},person(g,x,y){drawn.push([x,y])}}
 const rider={x:r.rooms[0].x0+2,y:r.rooms[0].y0+2,G:ground(SEED,tower.x,tower.y),z:r.FA,inside:r}
 const g={t:0,world:w,players:[{walker:rider}],emit(){}}
 insideArt(s,g,rider)
 assert(drawn.length>=3,'only '+drawn.length+' people are moving about an office floor')
 const a=drawn.map(p=>p.join()).join('|')
 g.t=9;drawn.length=0;insideArt(s,g,rider)
 const b=drawn.map(p=>p.join()).join('|')
 assert(a!==b,'the people indoors are in exactly the same places nine seconds later - they do not move, '
  +'which is the whole complaint')
 for(const [x,y] of drawn)assert(x>r.rooms[0].x0-14&&x<r.rooms[2].x1+14,'somebody indoors is walking '
  +'outside the building at '+x.toFixed(1))
}

console.log('indoors: '+build(w,tower,1).items.filter(o=>o.floor==='#b9bec6').length+' stair treads a storey, '
 +'a lift that carries you from the lobby to floor 3, '
 +build(w,tower,2).items.filter(o=>o.type==='ifurn'&&(o.parts||[]).some(p=>p[6]==='#cfe9f8')).length
 +' windows on an office floor, and one way in - the front door')
