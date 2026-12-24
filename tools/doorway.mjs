#!/usr/bin/env node
// IS THERE A DOOR THERE, AT A HEIGHT A PERSON CAN WALK THROUGH, AND IS IT THE DOOR YOU WALK THROUGH?
//
// Three faults this exists to stop coming back, all three measured on seed 413 before it was written:
//
//  1. TWO DOORS, DIFFERENT SIZES. city/interiors.js doorArt() drew a 3.4 m shop-glass doorway on
//     EVERY enterable building, every frame - over a house's own 1.32 m front door. 1.37 to 1.58 m
//     of painted door that nothing could walk through, on every house, cabin, tudor and farmhouse.
//
//  2. THE STEP AND THE THRESHOLD AT DIFFERENT HEIGHTS. That same art drew its step and its leaves at
//     GROUND level while every model paints its door up on its own plinth: .42 m on a house, .52 on
//     an office, .51 on a police station. 8 of 13 enterable types, worst .51 m apart. A door half a
//     metre above its own step is glaring on foot and invisible from the air, which is why no
//     screenshot check ever found it.
//
//  3. THE PAINTED DOOR ON A DIFFERENT WALL FROM THE WALKABLE ONE. Found in an earlier audit on 4 of
//     5 enterable buildings and fixed in city/models-homes.js; `pyramid` still had it when this was
//     written - its doorway was drawn on `side*(l/2)` with `side` hashed off the position, so half
//     of every pyramid in the game had its only door on the face opposite the one city/inside.js
//     walks you in at.
//
// AND THE ONE THAT WAS COMING. The ground is not one number: city/third.js stands any wide solid
// block on its HIGHEST corner, so on a slope a building's floor is above ground(o.x,o.y) by the whole
// corner spread - measured on today's terrain, a mean of 1.33 m and a worst of 5.2 m. A step pinned
// to ground level under a threshold that high is not a step, it is a wall.
//
// WHAT IT ASKS. Not "does a door exist" - a check that reads the table against itself passes at
// nothing. It BUILDS every enterable model and finds the door in the boxes it actually drew, it
// WALKS from the street to the threshold through the same deckFloor() the player's feet use, and it
// counts how many buildings in a 29 x 29 chunk sweep have a way in.
import assert from 'node:assert/strict'
import {readFileSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop,Model}=await import('../city/models.js')
const {World}=await import('../city/world.js')
const {ENTER,DOORS,HEADROOM,doorway,stoopOf,padTop}=await import('../city/inside.js')
const {ground}=await import('../city/terrain.js')
const {deckFloor}=await import('../city/roads.js')
const {spanAt}=await import('../city/layers.js')
const {insideArt}=await import('../city/interiors.js')
const SEED=413,B=48,w=new World(SEED)

// ---------------------------------------------------------------- 0. every way in has a door written for it
{
 const missing=Object.keys(ENTER).filter(t=>!DOORS[t])
 assert(!missing.length,'these buildings can be entered and have no door in the table: '+missing.join(', ')
  +' - ENTER maps a building type to the rooms behind its door, so a type in ENTER with nothing in DOORS '
  +'is a building the game walks you into through a door nobody has said the size of.')
 const low=Object.entries(DOORS).filter(([,d])=>d.h<HEADROOM)
 assert(!low.length,'these doors are under '+HEADROOM+' m clear: '+low.map(([t,d])=>t+' '+d.h).join(', ')
  +' - the player is 1.7 m and a doorway is the one place in a model where "nothing is uniform" is not a licence.')
 const thin=Object.entries(DOORS).filter(([,d])=>d.w<.9)
 assert(!thin.length,'these doors are under .9 m wide: '+thin.map(([t,d])=>t+' '+d.w).join(', '))
}

// ---------------------------------------------------------------- 1. the table against the model that draws it
// A recorder in place of the Mesher: every box the model lays down, in the model's own frame, so the
// door can be found in what was DRAWN rather than in what was written down about it.
const span=pts=>{const xs=[],ys=[],zs=[]
 for(let i=0;i<pts.length;i+=3){xs.push(pts[i]);ys.push(pts[i+1]);zs.push(pts[i+2])}
 return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,Math.min(...zs),
  Math.max(Math.max(...xs)-Math.min(...xs),.02),Math.max(Math.max(...ys)-Math.min(...ys),.02),
  Math.max(Math.max(...zs)-Math.min(...zs),.02)]}
const rec=()=>({ox:0,oy:0,oz:0,out:[],c:null,ax:0,ay:-1,
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh])},
 line(col,wd,x,y,z,a,b,c){if(col)this.out.push(span([x,y,z,a,b,c]))},
 poly(col,...pts){if(col&&pts.length>=9)this.out.push(span(pts))},
 text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[],building:Model.prototype.building})
// THE BOXES THAT COULD BE A DOOR LEAF, in a model's own frame: at the middle of the -y face, thin
// front-to-back (a leaf and its reveal are; the building's own body box is not, and it reaches the
// same face), wide enough and tall enough for a person to walk through, and starting low.
const door=(out,o,face=-1)=>out.filter(b=>Math.abs(b[0])<1.5&&b[4]<1&&b[3]>=.55&&b[5]>=1.85&&b[5]<=4.6
 &&b[2]<1.2&&(face<0?b[1]-b[4]/2<-o.l/2+.3:b[1]+b[4]/2>o.l/2-.3))
// one example of every enterable type, as the world really places it: the city close in, then rings
// outwards at a coarser step for the ones that live in another biome - a saloon is 30 chunks west and
// a gingerbread house 24 north, and a check that only ever sees the city is not checking them.
const eg=new Map()
const sweep=(r0,r1,step)=>{
 for(let r=r0;r<=r1;r+=step)for(let i=-r;i<=r;i+=step)for(let j=-r;j<=r;j+=step){
  if(r>r0&&Math.max(Math.abs(i),Math.abs(j))!==r)continue
  let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
  if(!b)continue
  for(const o of b.items||[])if(o.type&&ENTER[o.type]&&!o.inner&&o.block&&!eg.has(o.type))eg.set(o.type,{...o})
 }
}
for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){
 let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
 if(!b)continue
 for(const o of b.items||[])if(o.type&&ENTER[o.type]&&!o.inner&&o.block&&!eg.has(o.type))eg.set(o.type,{...o})
}
const city=eg.size
sweep(15,42,3)
const unseen=Object.keys(ENTER).filter(t=>!eg.has(t))
assert(eg.size>=14,'only '+eg.size+' of the '+Object.keys(ENTER).length+' kinds of enterable building were '
 +'found in the sweep ('+unseen.join(', ')+' missing) - this check would be passing by measuring nothing')
// A SHOP WITH A TENANT IS A DIFFERENT BUILDING FROM A SHOP WITHOUT ONE. models.js building() paints a
// solid door panel in the middle bay of an empty shopfront and leaves the bay EMPTY once the shop is
// let, for leaves that slide - so whether the model draws its own door is decided by `o.shop`, not by
// the type. Every example here is therefore built as the world placed it, and the `glass` rule below
// is checked against a let shopfront and an empty one separately.
let shopEg=null
for(const o of eg.values())if(o.shop&&!shopEg)shopEg=o.shop
const wrong=[],noleaf=[]
for(const [t,o] of eg){
 const d=DOORS[t]
 if(t==='roofdoor')continue                        // (a hut on a roof: its front is its own 3 m wall, no plinth)
 const r=rec();prop(r,{...o,x:0,y:0,z0:0,g:0,base:0,shop:d.glass?null:o.shop})
 // the leaf: a box at the middle of the -y face, at or proud of it, tall enough to walk through
 const cand=door(r.out,o)
 if(!cand.length){noleaf.push(t);continue}
 // THE LEAF IS THE PROUDEST BOX, not the lowest one. Every model draws its leaf standing a little
 // further out than the dark reveal behind it, and the reveal usually starts lower - a hospital's
 // reveal at 0 under sliding leaves at .10, an office's mullion at .42 under leaves at .52. Taking
 // the lowest reads the recess; taking the one nearest the street reads the door.
 const prd=Math.min(...cand.map(b=>b[1]))
 const sill=Math.min(...cand.filter(b=>b[1]<prd+.06).map(b=>b[2]))
 if(Math.abs(sill-d.sill)>.085)wrong.push(t+' draws its door at '+sill.toFixed(2)+' m and the table says '+d.sill)
}
assert(!wrong.length,wrong.length+' door(s) are drawn at a different height from the one everything else '
 +'believes:\n  '+wrong.join('\n  ')+'\n\ncity/inside.js DOORS is what the step, the stoop and the prompt are '
 +'all placed off. Change a model\'s door height and this is the other half that has to move with it - a door '
 +'and a step at two different heights is exactly the fault this check was written for.')
// Every type whose model draws no leaf of its own is a type something else has to draw one for.
for(const t of noleaf)assert(DOORS[t].glass,'the '+t+' model draws no door leaf at its own doorway and '
 +'inside.js DOORS does not mark it `glass`, so nothing draws one either - that is a hole in a wall where '
 +'the game says there is a door.')
// and the other way round: a LET shopfront leaves its middle bay empty, which is the one case where
// doorArt is the door. If the model ever starts drawing a leaf there too, that is two doors in one
// opening - which is the fault this whole file exists for, in its original form.
for(const [t,d] of Object.entries(DOORS)){
 if(!d.glass||!eg.has(t))continue
 const o=eg.get(t),r=rec();prop(r,{...o,x:0,y:0,z0:0,g:0,base:0,shop:o.shop||shopEg||{kind:'food',trim:1,color:'#e8473d',name:'Cafe'}})
 assert(!door(r.out,o).length,'DOORS marks '+t+' as `glass`, so interiors.js doorArt draws sliding leaves '
  +'into its doorway every frame - but with a tenant in it the model draws a leaf there too, so that is '
  +'two doors in one opening.')
}

// ---------------------------------------------------------------- 2. the painted door is on the wall you walk in at
// Every model paints its front on -y and city/inside.js walks you in there. A door drawn on a hashed
// side is a door on the back of half of them.
{
 const bad=[]
 for(const [t,o] of eg){
  if(t==='roofdoor')continue
  // (a let shopfront's front bay is empty on purpose - doorArt is its door - so it is asked as an
  //  empty one, which is the state in which its own model draws the leaf)
  const r=rec();prop(r,{...o,x:0,y:0,z0:0,g:0,base:0,shop:DOORS[t].glass?null:o.shop})
  if(!door(r.out,o).length&&door(r.out,o,1).length)bad.push(t)
 }
 assert(!bad.length,bad.join(', ')+' paint their only person-sized opening on the +y wall, and city/inside.js '
  +'walks you in at the middle of -y - so the painted door and the walkable door are different doors, which '
  +'is what Robert meant by "these buildings don\'t even have real doors".')
}

// ---------------------------------------------------------------- 3. the way in, over the whole sweep
let n=0,stoops=0,flush=0,down=0,tall=0
let worstGap=0,worstRiser=0,worstClimb=0,worstFoot=0,rises=[]
for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){
 let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
 if(!b)continue
 for(const o of b.items||[]){
  if(o.gone||o.inner||!o.block||!ENTER[o.type]||o.type==='roofdoor')continue
  n++
  const d=doorway(SEED,o),s=stoopOf(SEED,o)
  if(!s){flush++;continue}
  stoops++;if(s.down)down++;if(s.tall)tall++
  rises.push(Math.abs(s.rise))
  // AGAINST THE ITEM THE WORLD BUILT, not against stoopOf's own return. `s.z1` IS `d.z` and `s.z0` IS
  // the ground at the outer edge, both by construction in city/inside.js stoopOf - so these two read
  // 0.000 whatever anybody does to the stoop, which is a check with nothing behind it (AGENTS.md: never
  // add a check that cannot fail). What CAN come apart is stoopItem's translation of that into a deck -
  // its centre, its length, its axis and which end a0 belongs to - and that is what a walker stands on.
  // So both are read through city/layers.js spanAt, the same interpolation roads.js deckFloor uses.
  const it=(b.items||[]).find(q=>q.id===o.id+'/stoop')
  assert(it,'city/inside.js stoopOf says '+o.id+' needs a stoop and no stoop item was built for it')
  // (a hair of pad: both ends sit exactly ON the deck's own edge, where covers() is a <= on a number
  //  that has been through two subtractions, so without it this reads "not covered" on rounding alone)
  const top=spanAt(it,d.x,d.y,1e-6),foot=spanAt(it,d.x,d.y-s.out,1e-6)
  assert(top!=null&&foot!=null,'the stoop built for '+o.id+' does not cover its own door line')
  worstGap=Math.max(worstGap,Math.abs(top-d.z))                          // its top against the threshold
  worstFoot=Math.max(worstFoot,Math.abs(foot-ground(SEED,d.x,d.y-s.out)))// its foot against the ground there
  worstRiser=Math.max(worstRiser,Math.abs(s.rise)/s.n)
  // AND WALK IT, in 8 cm paces, through the same deckFloor() the feet use - a flight with perfectly
  // good tread centres and a hole between every one of them passes any test taken at the centres
  let prev=null
  for(let k=0;k<=Math.ceil(s.out/.08);k++){
   const y=d.y-s.out+Math.min(s.out,k*.08),G=ground(SEED,d.x,y)
   const [fl]=deckFloor(w.near(d.x,y,1),{x:d.x,y,z:0,inside:null},G,.6)
   const abs=G+fl
   if(prev!=null)worstClimb=Math.max(worstClimb,abs-prev)
   prev=abs
  }
 }
}
assert(n>200,'only '+n+' enterable buildings in the sweep - this check is measuring nothing')
assert(stoops>100,'only '+stoops+' of '+n+' enterable buildings have a way in built for them, and the '
 +'ground under this city is not that level')
assert(worstGap<.02,'the worst stoop ends '+worstGap.toFixed(2)+' m from the threshold it is meant to reach')
assert(worstFoot<.02,'the worst stoop starts '+worstFoot.toFixed(2)+' m off the ground in front of it')
assert(worstRiser<=.31,'the worst step on a stoop is '+worstRiser.toFixed(2)+' m - a stair with a riser '
 +'that tall is a wall with decoration on it')
assert(worstClimb<=.6,'walking from the street to a door there is a '+worstClimb.toFixed(2)+' m step up, and '
 +'a walker can take .6 - so the door cannot be reached on foot, which is the whole point of a stoop')

// ---------------------------------------------------------------- 4. the door drawn every frame
// THE ONE THE BUGS WERE IN. city/interiors.js doorArt() is called once a frame for whatever is near
// the camera, and it is the half of the door that no screenshot check and no model check could see -
// it is not a model, it is not an item, and from the air a door drawn a third of a metre low looks
// exactly like one that is not. So it is driven here, with a recorder for a scene and a walker
// standing two metres in front of a let shopfront, and every box it lays down is measured.
{
 let shop=null,chunk=null
 for(let i=-14;i<=14&&!shop;i++)for(let j=-14;j<=14&&!shop;j++){
  let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
  if(!b)continue
  const s=(b.items||[]).find(o=>o.shop&&ENTER[o.type]&&o.block&&!o.gone&&!o.inner)
  if(s){shop=s;chunk=b}
 }
 assert(shop,'no let shopfront found in the sweep, so the one door the game draws every frame is not '
  +'being measured at all')
 const d=doorway(SEED,shop)
 assert(d.glass,'the shopfront found is not drawn by doorArt, so this measures nothing')
 const drawn=[]
 const scene={box(x,y,z,bw,bl,bh,col){drawn.push([x,y,z,bw,bl,bh])},person(){},cash(){},text(){}}
 const walker={x:d.x,y:d.y-2,z:0,G:ground(SEED,d.x,d.y-2),inside:null}
 insideArt(scene,{world:w,players:[{walker}],t:0},{x:d.x,y:d.y})
 assert(drawn.length>=6,'the door art drew '+drawn.length+' boxes at a let shopfront - there is no door '
  +'there at all')
 // every box it drew belongs to a building whose model leaves its opening empty, and sits at that
 // building's own threshold - not at the ground in front of it, which is a different number on a slope
 const near=(w.near(d.x,d.y,2)||[]).filter(o=>ENTER[o.type]&&o.block&&!o.gone&&!o.inner&&o.type!=='roofdoor')
 let worst=0,painted=0
 for(const b of drawn){
  let best=null,bd=4
  for(const o of near){const p=doorway(SEED,o),dd=Math.hypot(b[0]-p.x,b[1]-p.y);if(dd<bd){bd=dd;best=o}}
  assert(best,'the door art drew a box at '+b[0].toFixed(1)+','+b[1].toFixed(1)+' with no enterable '
   +'building within 4 m of it')
  const p=doorway(SEED,best)
  assert(p.glass,'the door art drew a door on a '+best.type+', whose own model already draws one - two '
   +'doors in one opening, the wider and lower of them unwalkable. That is bug 1 of this file.')
  painted++
  worst=Math.max(worst,p.z-b[2])                    // how far below the threshold the lowest box sits
 }
 assert(painted>0,'nothing measured')
 assert(worst<.06,'the door drawn every frame starts '+worst.toFixed(2)+' m below the threshold its own '
  +'building paints its door at. That is bug 2 of this file: the step and the thing it steps onto at two '
  +'different heights, invisible from above and glaring on foot.')
 const wide=Math.max(...drawn.map(b=>Math.abs(b[0]-d.x)+b[3]/2))*2
 assert(wide<=d.w+1.6,'the door drawn every frame is '+wide.toFixed(2)+' m across the jambs where the '
  +'opening is '+d.w+' m - a shop-glass door painted over a smaller one')

 // AND NOTHING AT ALL ON A BUILDING THAT HAS ITS OWN DOOR. doorArt only looks at what is beside the
 // camera, so standing at a shopfront proves only that the shop is right - the house two streets away
 // is not in that frame. This stands at a building whose model draws its own leaf and insists the
 // per-frame pass draws NOTHING there: one door in one opening.
 let own=null
 for(let i=-14;i<=14&&!own;i++)for(let j=-14;j<=14&&!own;j++){
  let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
  if(!b)continue
  own=(b.items||[]).find(o=>ENTER[o.type]&&o.block&&!o.gone&&!o.inner&&o.type!=='roofdoor'&&!doorway(SEED,o).glass)
 }
 assert(own,'no building with a door of its own found, so the half of this that matters is untested')
 const p2=doorway(SEED,own),shown=[]
 const scene2={box(x,y,z,bw,bl,bh){shown.push([x,y,z,bw,bl,bh])},person(){},cash(){},text(){}}
 insideArt(scene2,{world:w,players:[{walker:{x:p2.x,y:p2.y-2,z:0,G:ground(SEED,p2.x,p2.y-2),inside:null}}],t:0},
  {x:p2.x,y:p2.y})
 const over=shown.filter(b=>Math.hypot(b[0]-p2.x,b[1]-p2.y)<4)
 assert(!over.length,over.length+' boxes are drawn every frame at the door of a '+own.type+', whose own '
  +'model already draws a door there. Two doors in one opening is bug 1 of this file: the painted one was '
  +'3.4 m wide and a third of a metre low over a house\'s own 1.32 m door.')
}

// ---------------------------------------------------------------- 5. the stoop is one solid flight
// tools/connected.mjs builds one example of every TYPE, and a stoop is a `span` - the same name as a
// road deck, an inside's floor and a garage ramp - so whichever of the four that sweep happens to
// meet first is the only one it ever tests. This builds the stoop itself, at the shallowest and the
// steepest flight the world actually asks for, and counts the islands: a staircase whose treads have
// stopped touching is a pile of floating slabs that photographs perfectly (RENOVATION.md).
{
 const made=[]
 for(let i=-8;i<=8&&made.length<2;i++)for(let j=-8;j<=8;j++){
  let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
  if(!b)continue
  for(const o of b.items||[])if(o.stoop)made.push(o)
 }
 assert(made.length>=2,'no stoops in the world to build, so this measures nothing')
 made.sort((a,c)=>Math.abs(a.stoop.rise)-Math.abs(c.stoop.rise))
 for(const o of [made[0],made[made.length-1]]){
  const r=rec();prop(r,{...o,x:0,y:0})
  assert(r.out.length>=3,'a stoop of '+o.stoop.n+' treads drew '+r.out.length+' boxes')
  const par=r.out.map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i},pad=.12
  for(let a=0;a<r.out.length;a++)for(let c=a+1;c<r.out.length;c++){
   const A=r.out[a],C=r.out[c]
   if(Math.abs(A[0]-C[0])<=(A[3]+C[3])/2+pad&&Math.abs(A[1]-C[1])<=(A[4]+C[4])/2+pad
    &&A[2]<=C[2]+C[5]+pad&&C[2]<=A[2]+A[5]+pad){const ra=find(a),rb=find(c);if(ra!==rb)par[ra]=rb}
  }
  const roots=new Set();for(let k=0;k<r.out.length;k++)roots.add(find(k))
  assert(roots.size===1,'a stoop of '+o.stoop.n+' treads over '+o.stoop.rise.toFixed(2)+' m is '
   +roots.size+' separate pieces - the treads have stopped touching, which is a flight of floating slabs')
  // AND THE TREADS ARE WHERE YOUR FEET ARE. What carries a walker is the deck surface; what they see
  // is the treads drawn on it. Raise or drop the treads as a set and the two part company silently -
  // you walk with your feet in the stone, or on air a hand's breadth over it - and nothing above can
  // see it, because a flight moved as one piece is still one piece and still reaches the top.
  // The treads are the full-width boxes; the cheeks and their capping stand outside the door's width.
  const treads=r.out.filter(b=>b[3]>=o.w-.05)
  assert(treads.length>=o.stoop.n,'a stoop of '+o.stoop.n+' treads drew '+treads.length+' full-width boxes')
  const top=Math.max(...treads.map(b=>b[2]+b[5]))+o.g
  const want=Math.max(o.a0,o.a1),step=Math.abs(o.a1-o.a0)/Math.max(1,o.stoop.n)
  assert(top<=want+.04,'the top tread of a stoop is drawn at '+top.toFixed(2)+' m where the deck a walker '
   +'is actually carried on ends at '+want.toFixed(2)+' m - the steps stand above the surface you walk on, '
   +'so you climb them with your feet inside the stone')
  assert(top>=want-step/2-.06,'the top of a stoop reaches '+top.toFixed(2)+' m where its own deck ends at '
   +want.toFixed(2)+' m, so the last step is drawn below the threshold it carries you to')
 }
}

// ---------------------------------------------------------------- 6. the other half of where a building stands
// THE MESH AND THE DOOR MUST BE PLACED OFF THE SAME ANSWER. They are now literally the same call -
// city/inside.js footing(), which padTop() returns the top of - so this no longer pins a SPELLING of
// the rule (AUDIT.md, "A check pinned to a spelling has a silent off switch"): it bans the second copy.
// A grep for the rule's wording went green on any rewording and red on a correct refactor, which is both
// ways round the wrong test. What matters is that city/third.js asks rather than works it out, so: it
// imports footing, it uses it where it sets the floor, and NOTHING in it derives a building's height
// from the corners of its own footprint again.
{
 const src=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
 assert(/import\s*\{[^}]*\bfooting\b[^}]*\}\s*from\s*'\.\/inside\.js'/.test(src),
  'city/third.js no longer imports footing() from city/inside.js. Where a building stands is ONE answer '
  +'and the mesh has to ask for it: it is what the doorstep, the stoop, the door art and the "press E" '
  +'prompt are all placed off, and a second opinion about it is a door hanging off its own step on every '
  +'slope in the game.')
 assert(/footing\(this\.seed,o\)/.test(src),'city/third.js imports footing() and does not call it '
  +'where it sets a building\'s floor.')
 const corners=src.match(/\[-1,1\][^\n]*gnd\(o\.x[^\n]*o\.w\/2[^\n]*o\.l\/2/g)||[]
 assert(!corners.length,corners.length+' place(s) in city/third.js still work a building\'s height out '
  +'from the four corners of its footprint:\n  '+corners.join('\n  ')+'\n\nFour corners is not a '
  +'footprint. A bench running along the building line crests BETWEEN two corners, so the four-corner '
  +'maximum sits under it - measured on seed 413, up to 0.98 m under the ground at a building\'s own '
  +'door. Ask city/inside.js footing(), which walks the perimeter.')
}

const mean=rises.reduce((p,q)=>p+q,0)/Math.max(1,rises.length)
console.log('doorway: '+eg.size+' of '+Object.keys(ENTER).length+' enterable models built ('+city+' in the city, '
 +(unseen.length?'not placed anywhere in the sweep: '+unseen.join(' '):'all of them')+') - every door is drawn at the height the table says, on the '
 +'wall the game walks you in at, and no opening holds two doors. '+n+' buildings in the sweep: '+stoops
 +' with a stoop, '+flush+' already flush, '+down+' sunken, '+tall+' on a foundation over 2.4 m. Step to '
 +'threshold worst '+worstGap.toFixed(3)+' m, foot to ground worst '+worstFoot.toFixed(3)+' m, worst riser '
 +worstRiser.toFixed(2)+' m, worst step on the walk in '+worstClimb.toFixed(2)+' m (a walker can take .6). '
 +'Mean climb to a threshold '+mean.toFixed(2)+' m.')
