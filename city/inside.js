// Going inside (PLAN-WORLD stage 2): walk up to a building, press E and you're in - a house's rooms, a shop's aisles,
// a diner, a saloon, offices, the police station's cells, a hospital's ward (its beds heal you), a haunted house, a
// castle's great hall, and down the corridors of a pyramid to its treasure chamber. Cash to find inside; the way out
// by the door you came in.
//
// An inside is built when someone first goes in, as ordinary items of the building's chunk, deep under it (300 m
// down, so nothing outside meets it): its floors are decks (roads.js spans - what you stand on), its walls and
// ceilings solid blocks with a bottom (z0), its furniture blocks too. Everything that already knows about decks and
// heights - walking, shooting, the cars, the camera - works inside without knowing it's inside. o.inner marks them
// (no shadows on the street above, not on the 2D view); o.g is the ground at the item's middle, as for decks.
import {ground} from './terrain.js'
// what's inside each kind of building
export const ENTER={pyramid:'tomb',minipyramid:'tomb',house:'home',cabin:'home',tudor:'home',farmhouse:'home',gable:'home',
 ginger:'home',barn:'barn',shop:'shop',mart:'shop',diner:'diner',saloon:'saloon',office:'office',school:'office',
 firehall:'office',barracks:'office',policehq:'police',hospital:'hospital',haunted:'haunted',keep:'hall',skyscraper:'tower',roofdoor:'tower'}
const H=4.2
// a tower's storeys: floor to floor, so a flight of stairs genuinely spans one (see STAIR below)
export const LEVEL=6.4
// the window band in a wall: sill at SILL, head at HEAD, and a second band up a double-height wall
const SILL=1,HEAD=2.85
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
// WHERE A BUILDING'S DOOR IS. Every building you can go into is entered at the middle of its front
// (the -y face: the side every model paints its front on - models.js `facing(m,0,-1)`, and the side a
// skyscraper's canopy sticks out over). The door is drawn there (interiors.js doorArt), and this is
// the only way in, because an invisible trigger round all four walls is what made Robert say these
// buildings "don't even have real doors".
export const doorPoint=o=>({x:o.x,y:o.y-o.l/2,z:o.z0||0})

// ---------------------------------------------------------------- HOW HIGH THE DOOR IS, AND HOW YOU REACH IT
//
// THE DOOR IS NOT AT GROUND LEVEL AND NEVER WAS. Every enterable model paints its door up on its own
// plinth - .42 m on a house, .52 on an office, .51 on a police station - and the per-frame door art
// drew its step and its glass leaves at ground level, so the painted door sat a third of a metre
// below the door the model drew and the step led to nothing. Measured on seed 413 before this pass:
// 8 of 13 enterable types had the two doors at different heights, the worst .51 m apart, and the art
// drew a 3.4 m shop-glass door over a house's 1.32 m front door.
//
// AND THE GROUND IS NOT ONE NUMBER. city/third.js stands any wide solid block on its HIGHEST corner
// and fills the wedge under it with a foundation (`hi-lo>.15` there), so on a slope a building's
// floor is above `ground(o.x,o.y)` by the whole corner spread - and the ground in front of its door
// is below that again. Three different heights, and a part pinned to any one of them springs from
// nothing on the other two (AUDIT.md, "A part pinned to a constant").
//
// So: ONE answer here, which everything else asks.
//   padTop(seed,o)    - the top of what the building stands on, matching third.js exactly
//   doorway(seed,o)   - where the door is, how wide and how tall it is, in absolute metres
//   stoopOf(seed,o)   - the steps, landing or ramp the ground in front of it demands
//
// THE PLINTH IS NOT MINE. city/civic.js owns the foundation under a building; when it raises one it
// records how far it lifted the building as `o.plinth` (metres between the pad it fills and the
// building's own floor), and everything here reads that, so the step follows the plinth up without
// this file knowing anything about how it was built.
const PLINTH=o=>o.plinth||0

// A BUILDING STANDS ON ITS WHOLE FOOTPRINT, AND FOUR CORNERS ARE NOT ITS FOOTPRINT.
//
// The rule has always been "something solid and wide stands level on its HIGHEST corner, with a stone
// foundation under it down to the lowest", and both halves read the ground at the four corners only.
// A corner is a point and four points are a width of zero - the same mistake, in the same words, as the
// Skyway deck measured for clearance on its centre line (AUDIT.md, "A deck's height read at one point,
// for a structure fifteen metres wide"). city/civic.js lowRim learned it already for the LOW side and
// says so: it walks the perimeter at 1.2 m and notes that the mutation reverting it to four corners
// stays green. The HIGH side - which is where the floor, the threshold and the stoop all come from -
// was never given the same treatment.
//
// WHAT THAT COSTS, measured on seed 413 over the 630 enterable buildings in doorway.mjs's sweep. The
// street-level work benched the footway with the road, so a bench now runs along the building line
// PARALLEL to a building's front - which means its crest lies BETWEEN the two front corners and the
// four-corner maximum never sees it. The ground at a building's own door stood up to 0.98 m above the
// floor that door is cut into, on 45 of them, 6 of those over 30 cm: a threshold below grade, and a
// stoop ramping DOWN into the bank in front of it while the ground climbed over it, so a walker
// following the steps sank into the hill and stepped 0.67 m back up at the wall. On bf4cde1 the same
// measurement is 0.05 m - the rule was always wrong and the land was too flat for it to matter.
//
// So: the perimeter, at a spacing that lands inside every triangle of the 4 m ground mesh (terrain.js
// ground() interpolates a 4 m lattice, so the extremum along an edge is at a lattice vertex or at a
// sample, and 1.2 m cannot step over one). NO CAP ON THE COUNT, and that part is insurance rather than
// a measured gain: civic.js lowRim caps its own at eight, which on a 22 m frontage is a sample every
// 2.75 m and can step clean over a vertex, but on today's world the capped and uncapped rules give the
// same answer to the millimetre (worst door-above-its-own-pad 0.112 m either way, against 0.979 m for
// four corners). The cap costs 9% fewer ground queries over doorway.mjs's whole sweep - 22,640 against
// 24,756 - which is not worth having a spacing whose stated guarantee is false above 9.6 m.
export function footRim(G,o,out=0){
 const a=o.w/2+out,c=o.l/2+out
 const nx=Math.max(2,Math.ceil(2*a/1.2)),ny=Math.max(2,Math.ceil(2*c/1.2))
 let lo=Infinity,hi=-Infinity
 const take=(x,y)=>{const g=G(x,y);if(g<lo)lo=g;if(g>hi)hi=g}
 for(let k=0;k<=nx;k++){const x=o.x-a+2*a*k/nx;take(x,o.y-c);take(x,o.y+c)}
 for(let k=0;k<=ny;k++){const y=o.y-c+2*c*k/ny;take(o.x-a,y);take(o.x+a,y)}
 return {lo,hi}
}
// THE SAME TEST, THE SAME WAY ROUND, as city/third.js uses when it builds the mesh (the `hi-lo>.15`
// line beside its foundation box) - and now literally the same function, so the two cannot drift: both
// call footRim, and both read the pair it caches on the item. A second opinion about where a building
// stands is a door floating off its own step. tools/doorway.mjs fails when they drift apart.
// The things whose top IS their ground - a ramp, a deck, a jetty, the ballast: they follow the land and
// are never stood level on a foundation. One list, read by city/third.js too.
// `landing` is Alder Lake's jetty and the line above always described it - it was simply never on the
// list, because while it claimed a 4 x 6 m block that sat wholly on the bank nobody noticed. Now that
// the block covers the deck it draws, it straddles bank and lake bed, and standing it level on a
// foundation means a grey slab 11.8 m long standing in the water under a thing held up by its piles.
export const FLATTOP=['ramp','dock','helipad','strip','deck','footbridge','railtrack','landing']
// EXACTLY the predicate city/third.js used, every term of it, now in one place. padTop's own copy was
// missing `o.block` and the flat-topped types; it agreed on the enterable buildings it is asked about
// and would not have agreed on anything else, which is how a shared rule starts coming apart.
export const levelStanding=o=>!!o.block&&o.w*o.l>6&&!o.inner&&!o.outcrop&&!o.stack&&
 o.type!=='crag'&&o.type!=='curbCar'&&!FLATTOP.includes(o.type)
// Where a building really stands: `z` the floor it is set at, `lo` the lowest ground under its
// perimeter - the bottom of the foundation that fills the wedge. Cached on the item, because items do
// not move once a chunk is placed and the mesh asks for this once per build.
export function footing(seed,o){
 if(o.stand)return o.stand
 if(!levelStanding(o)){const g=ground(seed,o.x,o.y);return o.stand={z:g,lo:g}}
 const {lo,hi}=footRim((x,y)=>ground(seed,x,y),o)
 return o.stand={z:hi-lo>.15?hi:ground(seed,o.x,o.y),lo}
}
export const padTop=(seed,o)=>{
 if(o.pad==null)o.pad=footing(seed,o).z                // (cached: items do not move once placed)
 return o.pad+PLINTH(o)
}
// WHERE EACH KIND OF BUILDING'S DOOR IS, as its own model draws it: `sill` the threshold above the
// building's floor, `w` and `h` the clear opening, `glass` for the ones whose model leaves the
// opening empty for sliding leaves to be drawn in every frame (interiors.js doorArt).
// These numbers live in one place and in the model that draws them, which is one refactor from
// lying to the player (AUDIT.md) - so tools/doorway.mjs BUILDS every one of these models and fails
// if what it draws at the door is not what is written here.
const DOOR0={sill:0,w:1.6,h:2.2}
export const DOORS={
 house:{sill:.42,w:1.32,h:2.1},   gable:{sill:.34,w:1.26,h:2.12},  tudor:{sill:.3,w:1.28,h:2.1},
 cabin:{sill:.4,w:1.3,h:2.1},     farmhouse:{sill:.42,w:1.34,h:2.1},ginger:{sill:.3,w:1.3,h:2.14},
 haunted:{sill:.44,w:1.5,h:2.4},  barn:{sill:.3,w:3.9,h:3.8},
 shop:{sill:.31,w:1.9,h:2.6,glass:true}, diner:{sill:.31,w:2.2,h:2.6,glass:true},
 mart:{sill:.08,w:2.42,h:2.1},    saloon:{sill:0,w:1.26,h:2.2},
 office:{sill:.52,w:2.4,h:2.4},   school:{sill:.36,w:2.64,h:2.12},
 firehall:{sill:.08,w:1.12,h:2.1},barracks:{sill:.35,w:1.2,h:2.1},
 policehq:{sill:.51,w:3.2,h:2.3}, hospital:{sill:.1,w:3.88,h:2.3},
 keep:{sill:0,w:3.2,h:4.4},       skyscraper:{sill:.3,w:4.9,h:2.7},
 pyramid:{sill:0,w:3,h:3.4},      minipyramid:{sill:0,w:2.2,h:2.4},
 roofdoor:{sill:0,w:1.4,h:2.2}
}
// A 1.7 m PERSON HAS TO FIT. Nothing in the table above may be shorter than this, and tools/doorway.mjs
// says so - a doorway is the one place in a model where "nothing is perfectly uniform" is not a licence.
export const HEADROOM=1.95
// the door of building o, in absolute metres: where it is, where your feet go through it, how big it is
export function doorway(seed,o){
 const d=DOORS[o.type]||DOOR0
 // (a skyscraper's roof door is a hut standing on the roof deck, not on the ground: its own z0 is the
 //  height of the roof above the ground under the tower, which is what roofOf recorded)
 const floor=o.type==='roofdoor'?(o.g??ground(seed,o.x,o.y))+(o.z0||0):padTop(seed,o)
 // A SHOP WITH A TENANT IS A DIFFERENT BUILDING FROM AN EMPTY ONE. models.js building() paints a solid
 // door panel in the middle bay of an empty shopfront and leaves the bay EMPTY once the shop is let -
 // so the leaves that slide are drawn for a let shopfront and ONLY for one. Drawn over an empty
 // shopfront's own panel they would be the second door this file exists to stop.
 return {x:o.x,y:o.y-o.l/2,floor,z:floor+d.sill,w:d.w,h:d.h,sill:d.sill,glass:!!d.glass&&!!o.shop}
}
// ---------------------------------------------------------------- the way up to it
// WHAT THE GROUND DEMANDS, not what a flat world assumed. The rise from the ground in front of the
// door to the threshold decides what goes there: nothing at all where the two already meet, a single
// kerb step, a flight with a landing in it, or - where the land in front is HIGHER than the floor,
// which happens as soon as a street is cut into a hillside - a flight DOWN into a sunken entrance.
// One item does all of it: a deck (roads.js span) ramped from the ground at its outer edge to the
// threshold at the wall, so a walker rides up it, with the treads, cheeks and nosings drawn on it by
// city/models-spans.js. The ramp under the treads is why the climb is smooth; the treads are why it
// reads as a stoop and not as a plank.
// A RISER IS 17.5 cm AND A GOING IS A LITTLE MORE THAN A TREAD, which is why a stoop gets DEEPER as
// the climb gets taller rather than steeper: a flight pinned to one depth turns into a ladder the
// moment a site asks for more than a kerb's worth of climb. The depth is capped at 4 m, because past
// that a stoop is reaching across the footway into the road - what a 4 m difference really wants is a
// terraced approach with retaining walls, which city/civic.js owns, not a longer staircase.
const RISER=.175,GOING=1.5,STOOP_MIN=.09,STOOP_MAX=4,STOOP_TALL=2.4
export function stoopOf(seed,o){
 if(o.type==='roofdoor')return null                   // (up on a roof deck: there is no ground under it to climb from)
 const d=doorway(seed,o)
 // The depth decides where the outer edge lands, and the ground THERE decides the rise, which decides
 // the depth. Two passes: a guess, then the depth that rise asks for. (One pass put the outer edge of
 // every stoop 1.2 m out whatever the slope, which on a hillside is a flight measured against ground
 // it does not reach.)
 let out=1.2,rise=0
 for(let pass=0;pass<2;pass++){
  rise=d.z-ground(seed,d.x,d.y-out)
  out=Math.max(.85,Math.min(STOOP_MAX,Math.abs(rise)*GOING+.5))
 }
 if(Math.abs(rise)<STOOP_MIN)return null              // the floor and the ground already meet: nothing to build
 const g0=ground(seed,d.x,d.y-out)                    // the rise and the tread count come off the SAME edge
 // (the tread count is capped where a flight stops being a flight, but high enough that the RISER
 //  stays walkable whatever the site asks for: a 5 m foundation at 24 treads is a 21 cm step, an
 //  8 m one at 24 would be 33 cm, which is a wall with lines drawn on it)
 const climb=d.z-g0,n=Math.max(1,Math.min(36,Math.round(Math.abs(climb)/RISER)))
 return {x:d.x,y:d.y,out,rise:climb,n,down:climb<0,tall:Math.abs(climb)>STOOP_TALL,
  // HALF A METRE OF STONE EITHER SIDE OF THE DOOR AND NO MORE. A wider flight looks generous and
  // walks into the porch: an office puts its canopy posts 1.9 m either side of the door, so a stoop
  // 4.6 m across buries them to the knee on any site deep enough to need a long flight.
  w:Math.min(d.w+1.1,Math.max(1.6,o.w-.6)),
  z0:g0,z1:d.z}
}
// the stoop as a world item (one deck), or null. Its `floor` colour keeps it out of the elevated-road
// layers - city/layers.js OPEN, city/routes.js offRamp and the traffic's deck spawner all ask whether
// a span is an open road deck, and a doorstep is not one.
export function stoopItem(seed,o){
 const s=stoopOf(seed,o);if(!s)return null
 const cy=s.y-s.out/2,g=ground(seed,s.x,cy)
 return {id:o.id+'/stoop',owner:o.owner,type:'span',x:s.x,y:cy,w:s.w,l:s.out,ax:'y',
  a0:s.z0,a1:s.z1,g,h:Math.max(s.z0,s.z1)-g,block:false,floor:'#bdc2c8',
  stoop:{n:s.n,rise:s.rise,down:s.down,door:DOORS[o.type]?.w||DOOR0.w}}
}
// every enterable building in a chunk gets its way in. Called LAST from city/world.js generate(),
// after alignBlock has moved the buildings and tenants has let the shops - a stoop worked out before
// the building moves is a stoop in the middle of the road.
export function stoopsIn(seed,b){
 if(!b?.items)return b
 const built=[]
 for(const o of b.items.slice()){
  if(o.gone||o.inner||!o.block||!ENTER[o.type]||o.type==='roofdoor')continue
  const it=stoopItem(seed,o);if(it)built.push(it)
 }
 if(!built.length)return b
 // AND NOTHING SOLID STANDS IN THE STEPS. The same rule city/world.js clearRamps applies to a ramp,
 // for the same reason: a flight of steps is a thing you walk UP, and a crate or an oak standing in
 // the middle of one is a front door you cannot reach. Measured before this line existed: 43 of 214
 // stoops had something in them - 18 crates, 16 oaks, 5 fences. Only what FITS inside the stoop goes,
 // so a neighbouring building that happens to overlap one is left exactly where it is.
 // (what FITS is the stoop's own size, or anything small enough to be a prop rather than a structure:
 //  a crate standing on a one-step stoop is wider than the step and still a crate in the doorway. A
 //  long fence or a wall that merely CROSSES a flight is a boundary and it stays, as at a ramp.)
 b.items=b.items.filter(o=>!o.block||o.inner||ENTER[o.type]||!built.some(s=>
  (o.w<=s.w&&o.l<=s.l||o.w<=2.4&&o.l<=2.4)&&Math.abs(o.x-s.x)<s.w/2&&Math.abs(o.y-s.y)<s.l/2))
 for(const it of built)b.items.push(it)
 return b
}
// the building whose door a walker is standing at (within REACH of it, outside it), or null
const REACH=2.9
export function doorNear(g,w){
 if(w.inside)return null
 let best=null,bd=REACH
 const seed=g.world.seed
 for(const o of g.world.near(w.x,w.y,4)){
  // (at its foot - or a skyscraper's roof door, up on its roof, which is a hut you reach from any side)
  // AT ITS FOOT MEANS AT ITS THRESHOLD. `w.z` is the walker's height above the ground under the
  // WALKER and `o.z0` a height above the ground under the BUILDING - two grounds, not one (AUDIT.md) -
  // and on a slope comparing them refused the door to somebody standing at it. Both sides absolute now.
  if(o.gone||!o.block||!ENTER[o.type])continue
  if(Math.abs((w.G??ground(seed,w.x,w.y))+w.z-doorway(seed,o).z)>1.7)continue
  let d
  if(o.type==='roofdoor'){
   const dx=Math.max(0,Math.abs(w.x-o.x)-o.w/2),dy=Math.max(0,Math.abs(w.y-o.y)-o.l/2);d=Math.hypot(dx,dy)-1.5
  }else{
   const p=doorPoint(o);d=Math.hypot(w.x-p.x,w.y-p.y)
  }
  if(d<bd){bd=d;best=o}
 }
 return best
}
// inside, by the way out?
export function exitNear(g,w){const r=w.inside;return r&&r.exit&&Math.hypot(w.x-r.exit.x,w.y-r.exit.y)<2.3?r:null}
// in a tower (a skyscraper): by the lifts, or the stairs up or down? ['lift'|'up'|'down', rec] or null
export function towerNear(g,w){
 const r=w.inside;if(!r?.tower)return null
 for(const k of ['lift','up','down'])if(r[k]&&Math.hypot(w.x-r[k].x,w.y-r[k].y)<1.8)return [k,r]
 return null
}
// a skyscraper's roof (and its items: the roof's floor, the stair hut with its door down, a helicopter on the helipad)
export function roofOf(seed,o){
 const G=ground(seed,o.x,o.y),top=o.h+.1,rw=o.w*.62,id=o.id
 o.g=G     // (its height from the ground at its middle, as the roof's: roads.js deckFloor, game.js collisions)
 return [
  {id:id+'/roof',owner:o.owner,type:'span',x:o.x,y:o.y,w:rw-.4,l:rw-.4,ax:'y',a0:G+top,a1:G+top,g:G,h:top,floor:'#5d6476',roof:o.id,block:false},
  {id:id+'/hut',owner:o.owner,type:'roofdoor',x:o.x+rw/2-2.2,y:o.y+rw/2-2.2,w:3,l:3,g:G,z0:o.h,h:o.h+2.6,block:true,mat:'stone',tower:o.id},
  {id:id+'/heli',owner:o.owner,type:'vehicle',model:'heli',x:o.x-1,y:o.y-1.2,z:top,dir:.6,w:3,l:8,h:3,block:false}
 ]
}
// ---------------------------------------------------------------- the layouts (metres, round the building's middle)
// rooms [x0,y0,x1,y1,floor,wall,name]; links: doorways between rooms [room a, room b, x, y]; the way in on room 0's
// south wall at x; furniture boxes; cash; beds that heal
const P={wood:'#a8764a',dark:'#6b4a33',white:'#f2efe6',red:'#d8473d',blue:'#3f6fb0',green:'#4f9a5a',gold:'#e8b93a',steel:'#9aa3ad',black:'#2a2a33'}
function layout(kind,o,level=0,top=0){
 const L={rooms:[],links:[],door:0,furn:[],cash:[],beds:[],glow:[]}
 const room=(x0,y0,x1,y1,floor,wall,name)=>{L.rooms.push([x0,y0,x1,y1,floor,wall,name]);return L.rooms.length-1}
 // a piece of furniture: boxes [x,y,z,w,l,h,col] round its own middle; solid ones you bump into
 const F=(x,y,w,l,h,parts,solid=true)=>L.furn.push({x,y,w,l,h,parts,solid})
 const box=(x,y,w,l,h,col,solid=true)=>F(x,y,w,l,h,[[0,0,0,w,l,h,col]],solid)
 const table=(x,y,w,l,col=P.wood)=>F(x,y,w,l,.8,[[0,0,.72,w,l,.08,col],...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>[a*(w/2-.1),b*(l/2-.1),0,.1,.1,.72,shade(col)])])
 const chair=(x,y,col=P.dark)=>F(x,y,.5,.5,1,[[0,0,.42,.5,.5,.08,col],[0,.21,.5,.5,.08,.5,col]],false)
 const shelf=(x,y,w,l,col)=>F(x,y,w,l,1.9,[[0,0,0,w,l,.12,P.dark],[0,0,.65,w,l,.06,P.dark],[0,0,1.3,w,l,.06,P.dark],[0,0,1.84,w,l,.06,P.dark],...Array.from({length:Math.round(w*1.6)},(_,k)=>[-w/2+.3+k*(w-.6)/Math.max(1,Math.round(w*1.6)-1),0,.12+(k%3)*.65,.28,l*.7,.4,['#e8473d','#f2af39','#3f6fb0','#4f9a5a','#c74c69'][k%5]])])
 const lamp=(x,y,col='#ffd78a')=>{F(x,y,.3,.3,2.6,[[0,0,0,.12,.12,2.2,P.steel],[0,0,2.2,.4,.4,.35,col]],false);L.glow.push([x,y,2.4,col])}
 const torch=(x,y)=>{F(x,y,.2,.2,2.2,[[0,0,1.5,.14,.14,.5,P.dark],[0,0,2,.26,.26,.3,'#ffb03a']],false);L.glow.push([x,y,2.15,'#ff9a3c'])}
 const plant=(x,y)=>F(x,y,.6,.6,1.4,[[0,0,0,.5,.5,.5,'#b5643c'],[0,0,.5,.7,.7,.8,'#4f9a5a']],false)
 // the same palettes the street crowd is drawn from (streets.js person), so indoors and out agree
 const SHIRT=['#e45061','#39bbc2','#efe4ca','#7363ba','#ffaf2b','#296381','#ef8a65']
 const SKIN=['#ac6747','#ffcf9e','#8b513a','#e6a476']
 // somebody sitting at a desk, facing `dir` (1 = away from you down the floor, -1 = towards you)
 const seated=(x,y,n,dir=1)=>{
  const sh=SHIRT[n%7],sk=SKIN[(n>>>3)%4],hair=n%3?'#433032':'#d99139'
  F(x,y,.52,.52,1.5,[
   [0,0,.44,.46,.42,.5,sh],                    // torso, sitting
   [0,0,.94,.4,.4,.34,sk],                     // head
   [0,0,1.13,.44,.44,.13,hair],
   [-.3,dir*.1,.6,.14,.4,.13,sh],              // arms forward onto the desk
   [.3,dir*.1,.6,.14,.4,.13,sh],
   [0,-dir*.26,.2,.4,.2,.26,'#39415a'],        // legs under it
  ],false)
 }
 // and somebody on their feet at a counter - standing, both feet down. They used to be frozen in
 // mid-stride, which is what a person who is never going to move looks like; the ones who DO move are
 // drawn every frame instead (interiors.js crowd), so the still ones should read as standing still.
 const standing=(x,y,n)=>{
  const sh=SHIRT[n%7],sk=SKIN[(n>>>3)%4],hair=n%3?'#433032':'#d99139'
  F(x,y,.5,.5,1.75,[
   [0,0,.82,.44,.38,.56,sh],
   [0,0,1.38,.4,.4,.34,sk],
   [0,0,1.57,.44,.44,.13,hair],
   [-.28,0,.86,.13,.13,.5,sh],[.28,0,.86,.13,.13,.5,sh],
   [-.12,0,0,.17,.22,.84,'#39415a'],[.12,0,0,.17,.22,.84,'#39415a'],
  ],false)
 }
 if(kind==='home'||kind==='barn'){
  const a=room(-7,-6,7,1,kind==='barn'?'#b08a5a':'#c9a27a','#f4e6c8','Living room'),k=room(-7,1,0,6,'#e8e2d4','#e9f1f4','Kitchen'),b=room(0,1,7,6,'#9fb0c9','#f6e1e1','Bedroom')
  L.links.push([a,k,-3.5,1],[a,b,3.5,1])
  if(kind==='barn'){for(let n=0;n<5;n++)box(-5.5+n*1.4,-4.5,1.2,1,.9,'#efbc5c');box(4.5,-3,2.4,1.6,1.4,P.red)}
  else{
   F(-3,-4.4,3.4,1,1,[[0,0,0,3.4,1,.45,P.blue],[0,.38,.45,3.4,.24,.55,P.blue],[-1.6,0,.45,.2,1,.3,P.blue],[1.6,0,.45,.2,1,.3,P.blue]])
   box(-3,-1.2,1.6,.8,.42,P.wood);F(-3,.5,2.2,.35,1.6,[[0,0,0,2.2,.35,.5,P.dark],[0,0,.5,1.8,.1,1,P.black]]);F(-3,-2.9,4,3,.02,[[0,0,0,4,3,.02,'#c74c69']],false)
   plant(5.8,-4.8);lamp(5.8,-.6)
  }
  F(-6.4,3.5,1,4,.95,[[0,0,0,1,4,.9,P.white],[0,0,.9,1.04,4.04,.06,'#9aa3ad']]);box(-4.5,5.4,.9,.8,1.9,P.white);table(-2.6,3.4,1.4,1.4);chair(-2.6,2.4);chair(-2.6,4.4)
  seated(-2.6,2.4,hash(o.id+'staff'),1)
  F(4.5,4,2,2.6,.6,[[0,0,0,2,2.6,.45,P.white],[0,.9,.45,2,.6,.25,'#ffffff'],[0,-.4,.45,2.04,1.6,.12,'#c74c69'],[0,1.3,0,2,.12,1.1,P.dark]])
  box(1.2,5.4,1.4,.7,2,P.dark);L.cash.push([5.9,2.2],[-6.2,1.8])
 }else if(kind==='shop'||kind==='diner'||kind==='saloon'){
  const a=room(-8,-6,8,3,kind==='saloon'?'#8a5a36':kind==='diner'?'#e9e4dc':'#d9dde2',kind==='saloon'?'#a8764a':kind==='diner'?'#f2c6c2':'#f2efe6',kind==='saloon'?'Saloon':kind==='diner'?'Diner':'Shop')
  const back=room(-8,3,8,6,'#a9a29a','#d9d2c4','Back room');L.links.push([a,back,5,3])
  if(kind==='shop'){standing(5.6,-3.1,hash(o.id+'till'))
   for(const y of [-2.6,-.2])for(const x of [-4.5,.5])shelf(x,y,4,.8,P.wood);F(5.6,-4.2,2.4,1,1.05,[[0,0,0,2.4,1,1,o.shop?.color??P.red],[0,0,1,2.44,1.04,.06,P.white],[.6,0,1.06,.5,.4,.3,P.black]]);box(-7.4,1.6,1,1.6,1.9,'#bfe4ef')}
  if(o.type==='mart'){
   L.rooms[0][6]='Corner Mart'
   for(let k=0;k<3;k++)F(-7.1,-3.25+k*1.54,1,1.42,2.3,[[0,0,0,1,1.42,2.3,'#244054'],[.52,0,1,.08,1.28,1.15,'#67cee1'],[.57,0,2.06,.05,1.23,.12,'#e3ffff']])
   for(let i=0;i<4;i++)box(4.75+i*.32,-4.24,.19,.21,1.34,['#f14f44','#fcaf28','#43ad93','#8860c4'][i],false)
   lamp(6.9,-3.8,'#66ecff')
  }
  if(kind==='diner'){standing(-2,-.3,hash(o.id+'cook'));standing(2.4,-3.4,hash(o.id+'cust'))
   F(-2,-1.5,8,1,1.05,[[0,0,0,8,1,1,o.shop?.color??P.red],[0,0,1,8.1,1.1,.07,P.white]]);for(let n=0;n<6;n++)F(-5.5+n*1.4,-2.5,.5,.5,.7,[[0,0,0,.12,.12,.6,P.steel],[0,0,.6,.5,.5,.12,o.shop?.color??P.red]],false)
   for(const x of [-5,0,5])for(const y of [1.3]){table(x,y,1.4,.9,P.white);F(x,y-.95,1.4,.5,1,[[0,0,0,1.4,.5,.45,o.shop?.color??P.red],[0,-.2,.45,1.4,.14,.55,o.shop?.color??P.red]]);F(x,y+.95,1.4,.5,1,[[0,0,0,1.4,.5,.45,o.shop?.color??P.red],[0,.2,.45,1.4,.14,.55,o.shop?.color??P.red]])}}
  if(kind==='saloon'){standing(-3,2.6,hash(o.id+'bar'));standing(1.8,-1.2,hash(o.id+'drink'))
   F(-3,1.8,9,1,1.1,[[0,0,0,9,1,1.05,P.dark],[0,0,1.05,9.1,1.1,.08,P.wood]]);F(-3,2.7,9,.4,2.4,[[0,0,0,9,.4,2.4,'#5a3d28'],...Array.from({length:12},(_,k)=>[-4+k*.72,-.05,1.4,.12,.3,.35,['#7cc35a','#c9a24a','#8a3a2a'][k%3]])]);for(const x of [-4,1])table(x,-2.5,1.5,1.5);
   F(6.4,-3.5,2,1.2,1.3,[[0,0,0,2,1.2,1.2,P.black],[0,-.45,.75,1.9,.25,.08,P.white]]);for(const x of [6.8])box(x,1.5,.9,.9,1.1,'#8b5a36')}
  box(-6,4.6,1.4,1,1,P.steel);box(-3.5,4.8,1,1,1,'#b08a5a');L.cash.push([-6,4.6+.9],[6.5,4.5]);lamp(-7.3,-5.3)
 }else if(kind==='office'||kind==='police'){
  const police=kind==='police'
  const a=room(-8,-6,8,0,'#b9c0c9',police?'#dde6f0':'#e9eef2',police?'Front desk':'Lobby'),b=room(-8,0,2,7,'#a7aeb8','#e9eef2',police?'Squad room':'Offices'),c=room(2,0,8,7,police?'#8f949c':'#c9b18c',police?'#c5cbd3':'#f2e8d6',police?'Cells':'Vault')
  L.links.push([a,b,-4,0],[a,c,5,0],[b,c,2,4])
  F(0,-3.2,5,1,1.1,[[0,0,0,5,1,1.05,police?P.blue:P.wood],[0,0,1.05,5.1,1.1,.07,P.white]]);plant(-7.2,-5.2);plant(7.2,-5.2);lamp(-7.3,-1)
  standing(0,-2.1,hash(o.id+'front'))                       // behind the front desk
  for(const [x,y] of [[-6,2.5],[-2.5,2.5],[-6,5.3],[-2.5,5.3]]){table(x,y,1.8,1,'#8a94a3');F(x,y,.6,.4,1.25,[[0,0,.8,.55,.12,.45,P.black]],false);chair(x,y-.9)
   const who=hash(o.id+'d'+x+y); if(who%4)seated(x,y-.9,who>>>3,1)}
  if(police){for(const x of [3.5,6.5]){F(x,4,2.6,.15,3.3,Array.from({length:9},(_,k)=>[-1.2+k*.3,0,0,.07,.07,3.3,P.steel]),true);box(x,6.2,1.6,.6,.5,'#c9c2b2')}box(7.2,1,.8,.8,1.4,P.steel)}
  else{box(5,5.6,2.4,1.2,2,P.steel);F(5,4.95,.3,.15,.3,[[0,0,1,.3,.15,.3,P.gold]],false)}
  L.cash.push([police?7.3:5,police?1.9:3.8],[police?-7.2:4,police?6.3:3.8])
 }else if(kind==='hospital'){
  const a=room(-9,-6,9,0,'#e4ecef','#f4f8fa','Reception'),b=room(-9,0,9,7,'#d9e6ea','#eef5f7','Ward')
  L.links.push([a,b,0,0])
  standing(0,-1.9,hash(o.id+'nurse'));standing(-5.4,-1.4,hash(o.id+'wait'))
  seated(5,4.8,hash(o.id+'bed'),1)
  F(0,-3,6,1,1.1,[[0,0,0,6,1,1.05,'#4fb3c9'],[0,0,1.05,6.1,1.1,.07,P.white]]);for(const x of [-6,6])F(x,-4.6,3,.6,.9,[[0,0,0,3,.6,.45,'#4fb3c9'],[0,.22,.45,3,.16,.45,'#4fb3c9']])
  for(const x of [-7,-3.5,0,3.5,7]){F(x,4.8,1.2,2.4,.9,[[0,0,0,1.2,2.4,.55,P.white],[0,.8,.55,1.1,.6,.18,'#ffffff'],[0,-.3,.55,1.22,1.4,.1,'#7fc3e6'],[0,1.18,0,1.2,.08,1.1,P.steel]]);L.beds.push([x,4.8])}
  F(-8.3,-5.4,.6,.6,2,[[0,0,0,.6,.6,2,P.white],[0,-.31,1.4,.4,.02,.12,P.red],[0,-.31,1.4,.12,.02,.4,P.red]]);lamp(8.3,-5.3)
 }else if(kind==='haunted'){
  const a=room(-7,-6,7,1,'#3a3344','#4a3f5c','Hall'),b=room(-7,1,0,7,'#2e2a36','#3d3449','Library'),c=room(0,1,7,7,'#33293a','#4a2f3f','The room at the end')
  L.links.push([a,b,-3.5,1],[a,c,3.5,1])
  for(const x of [-5,5])F(x,-3,1,1,3.2,[[0,0,0,1,1,3.2,'#5a4f6a'],[0,0,3.2,1.2,1.2,.2,'#6a5f7a']]);torch(-6.6,-5.6);torch(6.6,-5.6)
  for(const y of [3,5.5])shelf(-3.5,y,5,.7,'#4a3a2a');F(3.5,4,1.1,2.4,.7,[[0,0,0,1.1,2.4,.6,'#2a1e18'],[0,0,.6,1.2,2.5,.1,'#4a3226']])
  F(5.8,6.2,.8,.5,2.2,[[0,0,0,.8,.5,2,'#e6e9f2'],[0,-.27,1.6,.4,.02,.18,'#1a1a1a']],false);L.glow.push([5.8,6,1.8,'#cfe6ff'])
  for(let n=0;n<6;n++)F(-6.6+(n%2)*13.2,-4+n*2,.1,.9,.9,[[0,0,2.4,.04,.9,.9,'#d9d9e6']],false)
  L.cash.push([3.5,4],[-6.2,6.2],[6.3,-1])
 }else if(kind==='tower'){
  // A SKYSCRAPER'S FLOOR: the office floor (level 0 its lobby, with the way out), the lift lobby with
  // the shaft in it, and the stairwell - which is a SHAFT, not a room: it has no ceiling, its walls
  // run the full storey, and the only floor in it is the landing you arrive on. Two flights and a
  // half landing climb LEVEL metres from this floor to the next one's landing, and you walk up them.
  const lobby=level===0,topFloor=level===top
  const a=room(-9,-9,9,3,lobby?'#d9d4c8':'#b9c3cf',lobby?'#ece6da':'#e9eef2',lobby?'Lobby':'Floor '+level),b=room(-9,3,3,9,'#c9ccd2','#dfe3e8','Lifts'),c=room(3,3,9,9,'#9aa0a8','#cfd3d8',topFloor?'Stairs (up to the roof)':'Stairwell')
  L.links.push([a,b,-3,3],[a,c,6,3],[b,c,3,6]);L.door=lobby?0:-1
  // the lift shaft: a box against the lift lobby's back wall, open at the front where the cab's doors are
  L.shaft={x0:-6.4,y0:6.4,x1:-2,y1:9,door:2.2,top:topFloor}
  // the stairwell's walls go the whole storey, and it has no ceiling - it is one shaft up the building
  // (and at the very top it is capped, so the shaft is not open to the void above the building)
  L.tall=[c];L.ceilOf={[c]:topFloor?[[3,3,9,9]]:null}
  // the floor plates with their holes: the lift shaft passes through the lift lobby's, and the stair
  // flights through the stairwell's (which is why a stairwell is mostly hole)
  L.floorOf={
   [b]:[[-9,3,3,6.4],[-9,6.4,-6.4,9],[-2,6.4,3,9]],
   [c]:lobby?[[3,3,9,9]]:[[3,3,6,9],[6,3,9,3.95]]
  }
  if(!topFloor)L.stairs={x0:3,y0:3,x1:9,y1:9,rise:LEVEL}
  // the signs over the stair door: a box on the wall with a lit face, not two plates painted on it
  F(5.6,8.72,1.5,.5,2.9,[[0,0,2.08,1.3,.34,.1,'#39404a'],[0,0,2.18,1.34,.38,.52,'#2a3038'],
   [0,-.2,2.26,1.02,.08,.34,'#48e08a'],[-.26,-.24,2.34,.3,.03,.16,'#eafff2'],[.2,-.24,2.3,.14,.03,.24,'#eafff2'],
   [0,0,2.7,1.34,.38,.08,'#39404a']],false)
  F(7.6,8.72,1.5,.5,2.9,[[0,0,2.08,1.3,.34,.1,'#39404a'],[0,0,2.18,1.34,.38,.52,'#2a3038'],
   [0,-.2,2.26,1.02,.08,.34,level?'#ff6a5e':'#48e08a'],[0,-.24,2.3,.5,.03,.2,'#fff0ee'],
   [0,0,2.7,1.34,.38,.08,'#39404a']],false)
  L.glow.push([6.6,8.4,2.3,'#bfffd8'])
  if(lobby){seated(0,-2.6,hash(o.id+'rec'),-1)
   for(let k=0;k<3;k++){const w=hash(o.id+'lob'+k);standing(-6+(w%11),-6+(w>>>5)%7,w>>>9)}
   F(0,-3.5,6,1.2,1.15,[[0,0,0,6,1.2,1.1,'#2f3a4f'],[0,0,1.1,6.1,1.3,.08,'#e8e2d4']]);for(const x of [-7,7])F(x,-7,2.6,1,1,[[0,0,0,2.6,1,.45,'#3d6b8a'],[0,.4,.45,2.6,.2,.5,'#3d6b8a']]);plant(-8.2,2);plant(8.2,-8.2);F(0,2.7,8,.2,3,[[0,0,.6,8,.2,2.2,'#c9a86a']],false)}
  else{let d=0;for(const x of [-6,-2,2,6])for(const y of [-6.5,-2.5]){table(x,y,2.4,1.2,'#e8e2d4');F(x,y,.7,.4,1.3,[[0,0,.8,.65,.1,.45,P.black]],false);chair(x,y-1)
   // most desks are worked at; a floor with every seat filled looks staged, and an empty one is what
   // this was before
   const who=hash(o.id+'w'+level+d)
   if(who%5)seated(x,y-1,who>>>3,1)
   d++}plant(8.2,-8.2);L.cash.push([level%2?-8:8,1.6])}
  lamp(-8.3,-8.3);lamp(-4.2,4.6)
  // where you stand to use the lift - inside the cab, or just outside its doors (both within reach)
  L.lift=[-4.2,7.7]
  // at the very top, the stairs carry on out onto the roof; everywhere else you simply climb them
  L.up=topFloor?[4.6,8]:null;L.down=null
 }else if(kind==='hall'){
  const a=room(-9,-7,9,6,'#8f8a80','#b9b2a4','Great hall');L.door=0
  for(const x of [-6,-2,2,6])for(const y of [-3,2])F(x,y,.9,.9,H,[[0,0,0,.9,.9,H,'#a39b8c']])
  F(0,-.5,2.4,8,.82,[[0,0,.75,2.4,8,.08,P.wood],...[-3.5,0,3.5].flatMap(y=>[[-.9,y,0,.15,.15,.75,P.dark],[.9,y,0,.15,.15,.75,P.dark]])])
  F(0,4.8,1.6,1.2,2.4,[[0,0,0,1.8,1.4,.3,P.red],[0,0,.3,1.2,1,.5,P.gold],[0,.4,.8,1.2,.25,1.6,P.gold],[0,0,.8,1.1,.9,.1,P.red]])
  for(const x of [-8.6,8.6])for(const y of [-4,0,4])F(x,y,.1,1,2,[[0,0,1.2,.06,1,1.8,x<0?P.red:P.blue]],false)
  torch(-8.6,-6.4);torch(8.6,-6.4);torch(-8.6,5.4);torch(8.6,5.4);L.cash.push([0,4],[-8,5],[8,-6])
 }else{
  // a pyramid: a narrow passage in, an antechamber with pillars, a long corridor, the treasure chamber
  const big=o.type==='pyramid',s=big?1:.7
  const a=room(-1.6,-14*s,1.6,-5*s,'#c8a86a','#b8945a','Passage'),b=room(-6*s,-5*s,6*s,3*s,'#c0a062','#c79f5f','Antechamber')
  const c=room(6*s,-1.2,15*s,1.8,'#b89858','#b08a50','Corridor'),d=room(15*s,-6*s,25*s,6*s,'#d6b46c','#c8a060','Treasure chamber')
  L.links.push([a,b,0,-5*s],[b,c,6*s,.3],[c,d,15*s,.3]);L.door=0
  for(const x of [-3.5*s,3.5*s])for(const y of [-2.5*s,1*s])F(x,y,1,1,H,[[0,0,0,1,1,H,'#d9b878'],[0,0,H-.4,1.3,1.3,.4,'#b8945a']])
  for(const y of [-12*s,-8*s])torch(-1.4,y);torch(-5.7*s,-4.6*s);torch(5.7*s,-4.6*s);torch(10*s,1.6)
  for(const x of [17*s,23*s])for(const y of [-5.5*s,5.5*s])torch(x,y)
  F(20*s,0,1.6,3.2,1.2,[[0,0,0,1.8,3.4,.3,'#8a6a30'],[0,0,.3,1.6,3.2,.8,P.gold],[0,-1.2,1.1,1.2,.8,.3,'#2f8fb0'],[0,0,1.1,1.5,2.2,.15,'#c9a24a']])
  for(const y of [-4.5*s,4.5*s])F(24*s,y,1,1,2.6,[[0,0,0,1,1,.4,'#8a6a30'],[0,0,.4,.6,.7,1.6,'#2a2a33'],[0,0,2,.8,.5,.6,P.gold]])
  for(let n=0;n<4;n++)box(17*s+n*1.6,-5*s,1.1,.8,.5+.2*n,P.gold,false)
  L.cash.push([18*s,3*s],[22*s,-3*s],[23*s,3*s],[17*s,-3*s],[-4*s,2*s],[11*s,.3])
 }
 // (roomier than the buildings look from outside - there's a camera in here too: everything spread out by S, the
 //  furniture itself the same size)
 const S=kind==='tomb'||kind==='tower'?1:kind==='hall'?1.15:1.35
 for(const r of L.rooms)for(let k=0;k<4;k++)r[k]*=S
 for(const k of L.links){k[2]*=S;k[3]*=S}
 for(const f of L.furn){f.x*=S;f.y*=S}
 for(const list of [L.cash,L.beds,L.glow])for(const p of list){p[0]*=S;p[1]*=S}
 for(const k of ['lift','up','down'])if(L[k]){L[k][0]*=S;L[k][1]*=S}
 for(const r of Object.values(L.floorOf||{}))for(const q of r)for(let k=0;k<4;k++)q[k]*=S
 for(const o of [L.shaft,L.stairs])if(o)for(const k of ['x0','y0','x1','y1'])o[k]*=S
 L.doorX=L.door<0?0:(L.rooms[L.door][0]+L.rooms[L.door][2])/2
 return L
}
// A FLIGHT OF STAIRS, step by step. Two flights and a half landing climb one storey inside the
// stairwell `s` ({x0,y0,x1,y1,rise}); each tread is a deck you stand on (roads.js deckFloor takes any
// span), .25 m thick and .246 high, so one tread's slab meets the next with no gap and the run reads
// as a solid cubey staircase - and you climb it a step at a time instead of standing on a block that
// teleports you. Returns [treads, rails]: treads [cx,cy,w,l,topZ], rails as ifurn part lists.
const RUN=.355,UP=13,DOWN=12                      // 13 up to the half landing, 12 back, 1 onto the floor
export function flights(s){
 const rise=s.rise/(UP+DOWN+1),treads=[],rails=[]
 const wx=(s.x1-s.x0)/2-.3                        // each flight a little under half the well wide
 const west=s.x0+.25+wx/2,east=s.x1-.25-wx/2
 const foot=s.y0+.45,head=foot+(UP-1)*RUN          // the last tread of the first flight
 for(let k=0;k<UP;k++)treads.push([west,foot+k*RUN,wx,RUN,(k+1)*rise])
 const land=head+RUN/2                             // the half landing, across the top of the well
 treads.push([(s.x0+s.x1)/2,land+.43,s.x1-s.x0-.5,.86,UP*rise])
 for(let k=0;k<DOWN;k++)treads.push([east,head-k*RUN,wx,RUN,(UP+k+1)*rise])
 // a cubey balustrade down the open side of each flight, one item per flight
 for(const [x,n,dir,z0] of [[west+wx/2+.16,UP,1,0],[east-wx/2-.16,DOWN,-1,UP*rise]]){
  const parts=[],y0=dir>0?foot:head
  for(let k=0;k<n;k+=2){
   const y=(dir>0?foot+k*RUN:head-k*RUN)-y0,z=z0+(k+1)*rise
   parts.push([0,y,z,.14,.14,.95,'#8d949c'],[0,y,z+.95,.2,RUN*2.4,.12,'#c9ccd2'])
  }
  rails.push({x,y:y0,parts})
 }
 return {treads,rails,rise,well:[(s.x0+s.x1)/2,s.y0+.95]}
}
const shade=c=>{const n=parseInt(c.slice(1),16),k=.75;return '#'+[16,8,0].map(s=>Math.round(((n>>s)&255)*k).toString(16).padStart(2,'0')).join('')}
// ---------------------------------------------------------------- built into the world
// the inside of building o (made the first time anyone goes in): its items, put in its chunk; where you come in,
// where the way out is, where outside you come back out
 // (a skyscraper has floors: level 0 its lobby, up to `top`, each its own inside, LEVEL metres apart -
 //  and the right way up, floor 3 above floor 2, because the stairs between them are real now)
export const floorsOf=o=>Math.max(4,Math.min(10,Math.round(o.h/6)))
// the floor of building o's level, as a height above sea level. Each building gets its own 80 m band
// down there, which is room for ten storeys of tower without meeting the next building's inside.
export const floorAt=(seed,o,level=0)=>ground(seed,o.x,o.y)-660+(hash(o.id)%6)*80+level*LEVEL
export function build(world,o,level=0){
 const have=world.insides||(world.insides=new Map),key=o.id+(level?'#'+level:'')
 if(have.has(key))return have.get(key)
 const b=world.chunks.get(o.owner);if(!b)return null
 const seed=world.seed,kind=o.shop?(['food','coffee'].includes(o.shop.kind)?'diner':'shop'):ENTER[o.type],top=kind==='tower'?floorsOf(o):0,L=layout(kind,o,level,top)
 if(o.shop)L.rooms[0][6]=o.shop.name
 const FA=floorAt(seed,o,level),items=[];let n=0
 const G=(x,y)=>ground(seed,x,y)
 const put=it=>{it.id=o.id+'/in'+(level?level+'.':'')+(n++);it.owner=o.owner;it.inner=true;items.push(it);return it}
 // (a block from the floor up to h, as the walls and furniture are: z0/h above the ground at its middle)
 const solid=(x,y,w,l,z0,z1,type,extra)=>{const g=G(x,y);return put({type,x,y,w,l,g,z0:FA+z0-g,h:FA+z1-g,base:FA-g,block:true,mat:'stone',...extra})}
 const X=x=>o.x+x,Y=y=>o.y+y
 // a piece of floor you stand on, at `up` metres above this storey's slab (a deck: roads.js deckFloor)
 const plate=(x0,y0,x1,y1,floor,up=0)=>{
  const cx=X((x0+x1)/2),cy=Y((y0+y1)/2),g=G(cx,cy)
  return put({type:'span',x:cx,y:cy,w:x1-x0,l:y1-y0,ax:'y',a0:FA+up,a1:FA+up,g,h:FA+up-g,block:false,floor})
 }
 const furn=(x,y,w,l,h,parts,block=false)=>{const g=G(X(x),Y(y));return put({type:'ifurn',x:X(x),y:Y(y),w,l,g,base:FA-g,z0:FA-g,h:FA-g+h,parts,block,mat:block?'stone':undefined})}
 L.rooms.forEach(([x0,y0,x1,y1,floor,wall],ri)=>{
  for(const [a0,b0,a1,b1] of L.floorOf?.[ri]||[[x0,y0,x1,y1]])plate(a0,b0,a1,b1,floor)
  const ceil=L.ceilOf&&ri in L.ceilOf?L.ceilOf[ri]:[[x0,y0,x1,y1]]
  for(const [a0,b0,a1,b1] of ceil||[])solid(X((a0+a1)/2),Y((b0+b1)/2),a1-a0+.6,b1-b0+.6,H,H+.18,'iceil',{col:shade(wall)})
 })
 // WINDOWS. A wall with nothing behind it is an outside wall, and an outside wall gets glass: a sill
 // band, a head band, piers between the lights, and - because an interior is 600 m underground and
 // there is no city out there to see - a daylight panel and two tower silhouettes set just beyond the
 // opening, which is what you see through it. Without this an inside is a sealed box, which is how
 // every one of them read.
 const glazed=kind!=='tomb'&&kind!=='haunted'
 const beyond=(x,y)=>!L.rooms.some(r=>x>r[0]-.1&&x<r[2]+.1&&y>r[1]-.1&&y<r[3]+.1)
 const DAY='#cfe9f8',FAR='#9dc0da',NEAR='#7fa6c6',TRIM='#eef3f7'
 const light=(ax,out,c,a,wide,z0,z1,high)=>{
  // a local frame: u along the wall, v outwards
  const au=ax==='y'?[1,0]:[0,1],ov=ax==='y'?[0,Math.sign(out)]:[Math.sign(out),0]
  const parts=[],hh=z1-z0
  const P=(u,v,z,wu,wv,h,col)=>parts.push([au[0]*u+ov[0]*v,au[1]*u+ov[1]*v,z,
   Math.abs(au[0])*wu+Math.abs(ov[0])*wv,Math.abs(au[1])*wu+Math.abs(ov[1])*wv,h,col])
  P(0,.04,z0-.1,wide+.5,.44,.14,TRIM);P(0,.04,z1-.04,wide+.5,.44,.14,TRIM)              // sill and head
  for(const s of [-1,1])P(s*(wide/2+.13),.04,z0,.26,.42,hh,TRIM)                         // jambs
  if(wide>1.6)P(0,.06,z0,.12,.34,hh,TRIM)                                                // a centre mullion
  P(-wide*.26,.14,z0+.08,wide*.2,.04,hh-.16,'#eaf6ff')                                   // the glass catching the light
  // and the world outside: sky, two towers in it, the ground far below
  P(0,2.9,z0-2.2,wide+3.4,.3,hh+4.4,DAY)
  P(-wide*.3,2.5,z0-2.2,wide*.5,.3,hh*(high?1.9:1.2),FAR)
  P(wide*.32,2.4,z0-2.2,wide*.42,.3,hh*(high?2.6:.8),NEAR)
  P(0,2.2,z0-2.2,wide+3,.3,high?.5:1.1,high?'#8fb7d2':'#6f7f8c')
  if(!high)P(wide*.1,2,z0-1,wide*.4,.3,1.3,'#4f9a5a')                                    // a tree in the street
  if(z0<1.4)P(0,-1.5,.012,wide+.5,2.4,.02,'#fcf4d6')                                     // daylight on the floor
  const x=ax==='y'?X(c):X(a+out),y=ax==='y'?Y(a+out):Y(c)
  const g=G(x,y)
  put({type:'ifurn',x,y,w:wide+3.6,l:wide+3.6,g,base:FA-g,z0:FA-g,h:FA-g+z1,parts,block:false})
 }
 // the walls: each room's four sides, gaps for the doorways (1.7 m) and the way in
 L.rooms.forEach(([x0,y0,x1,y1,,wall],ri)=>{
  const gaps=L.links.filter(k=>k[0]===ri||k[1]===ri).map(k=>[k[2],k[3]])
  if(ri===L.door)gaps.push([L.doorX,y0])
  const tall=L.tall?.includes(ri),TOP=tall?LEVEL:H
  // one run of wall from s to e: solid, or glazed when there is nothing behind it
  const run=(ax,a,out,s,e)=>{
   const W=(m,len,z0,z1)=>{if(len>.04&&z1-z0>.02){if(ax==='y')solid(X(m),Y(a+out),len,.3,z0,z1,'iwall',{col:wall});else solid(X(a+out),Y(m),.3,len,z0,z1,'iwall',{col:wall})}}
   const m=(s+e)/2
   const probe=d=>ax==='y'?beyond(m,a+Math.sign(out)*d):beyond(a+Math.sign(out)*d,m)
   if(!glazed||e-s<2.3||!probe(1.2)||!probe(3.4))return W(m,e-s,0,TOP)
   const bands=tall?[[SILL,HEAD],[SILL+3.4,HEAD+3.2]]:[[SILL,HEAD]]
   const lights=Math.max(1,Math.round((e-s-.8)/2.7)),pier=.62,wide=(e-s-pier*(lights+1))/lights
   let low=0
   for(const [z0,z1] of bands){
    W(m,e-s,low,z0)
    for(let k=0;k<=lights;k++)W(s+pier/2+k*(wide+pier),pier,z0,z1)
    for(let k=0;k<lights;k++)light(ax,out,s+pier+wide/2+k*(wide+pier),a,wide,z0,z1,tall||level>0)
    low=z1
   }
   W(m,e-s,low,TOP)
  }
  for(const [ax,a,b0,b1,along,out] of [['y',y0,x0,x1,'x',-.15],['y',y1,x0,x1,'x',.15],['x',x0,y0,y1,'y',-.15],['x',x1,y0,y1,'y',.15]]){
   const cuts=gaps.filter(([gx,gy])=>ax==='y'?Math.abs(gy-a)<.01:Math.abs(gx-a)<.01).map(([gx,gy])=>along==='x'?gx:gy).sort((p,q)=>p-q)
   let s=b0-.3
   for(const c of [...cuts,b1+.3+.85]){
    const e=Math.min(c-.85,b1+.3)
    if(e-s>.05)run(ax,a,out,s,e)
    // (over each doorway, the wall goes on above the door - and the doorway gets a lining and a leaf
    //  standing open against it, so a way through reads as a door and not a hole)
    if(c<b1+.3){
     if(ax==='y')solid(X(c),Y(a+out),1.75,.3,2.65,TOP,'iwall',{col:wall});else solid(X(a+out),Y(c),.3,1.75,2.65,TOP,'iwall',{col:wall})
     const dx=ax==='y'?c:a+out,dy=ax==='y'?a+out:c,sw=ax==='y'?1:0
     furn(dx,dy,2.3,2.3,2.8,[
      [sw?0:-.95,sw?-.95:0,0,sw?.42:.16,sw?.16:.42,2.68,TRIM],[sw?0:.95,sw?.95:0,0,sw?.42:.16,sw?.16:.42,2.68,TRIM],
      [0,0,2.68,sw?.42:2.1,sw?2.1:.42,.16,TRIM],
      [sw?.14:-.78,sw?-.78:.14,.02,sw?.5:.1,sw?.1:.5,2.5,'#9a7a56'],      // the leaf, folded back open
      [sw?.14:-.72,sw?-.72:.14,.95,sw?.12:.1,sw?.1:.12,.1,'#e2b13c']
     ])
    }
    s=c+.85
   }
  }
 })
 // the door you came in by (shut behind you: press E by it to go out) - a tower's upper floors have none
 const r0=L.rooms[Math.max(0,L.door)],ex=X(L.doorX),ey=Y(r0[1])
 if(L.door>=0){
  solid(ex,ey-.15,1.9,.2,0,2.6,'idoor')
  furn(L.doorX,r0[1]-.15,2.8,.9,3,[                      // its frame, glass and push bar
   [-1.18,0,0,.3,.42,2.95,TRIM],[1.18,0,0,.3,.42,2.95,TRIM],[0,0,2.8,2.66,.42,.18,TRIM],
   [0,0,0,.08,.42,2.6,TRIM],[-.5,-.14,.4,.74,.06,1.8,'#bcdcee'],[.5,-.14,.4,.74,.06,1.8,'#bcdcee'],
   [-.5,-.2,1.05,.6,.07,.09,'#d8dde2'],[.5,-.2,1.05,.6,.07,.09,'#d8dde2']])
 }
 // THE STAIRS: tread by tread, up one whole storey to the floor above (see flights()).
 if(L.stairs){
  const F=flights(L.stairs)
  for(const [cx,cy,w,l,z] of F.treads)plate(cx-w/2,cy-l/2,cx+w/2,cy+l/2,'#b9bec6',z)
  for(const r of F.rails)furn(r.x,r.y,.4,L.stairs.y1-L.stairs.y0,L.stairs.rise+1.2,r.parts)
 }
 // and the well they come up through, with a parapet along its edge so you do not walk into it
 if(kind==='tower'&&level>0)solid(X(6),Y(6.48),.22,5.05,0,1.05,'iwall',{col:'#aab0b8'})
 // THE LIFT SHAFT: a box you cannot walk into, open at the front where the cab's doors are. The cab
 // itself, its doors and the floor it is at are drawn every frame (interiors.js) - they move.
 if(L.shaft){
  const S=L.shaft,cx=(S.x0+S.x1)/2,TOP=LEVEL
  solid(X(S.x0-.15),Y((S.y0+S.y1)/2),.3,S.y1-S.y0,0,TOP,'iwall',{col:'#8d949c'})
  solid(X(S.x1+.15),Y((S.y0+S.y1)/2),.3,S.y1-S.y0,0,TOP,'iwall',{col:'#8d949c'})
  for(const s of [-1,1])solid(X(cx+s*(S.door/2+(S.x1-S.x0-S.door)/4)),Y(S.y0-.15),(S.x1-S.x0-S.door)/2,.3,0,TOP,'iwall',{col:'#8d949c'})
  solid(X(cx),Y(S.y0-.15),S.door,.3,2.55,TOP,'iwall',{col:'#8d949c'})
  if(S.top)solid(X(cx),Y((S.y0+S.y1)/2),S.x1-S.x0+.6,S.y1-S.y0+.6,LEVEL,LEVEL+.2,'iceil',{col:'#6b7380'})
  // the surround of the landing doors, and the call button beside them
  furn(cx,S.y0-.3,S.door+1,.6,2.9,[
   [-S.door/2-.22,0,0,.3,.34,2.74,'#c9ccd2'],[S.door/2+.22,0,0,.3,.34,2.74,'#c9ccd2'],
   [0,0,2.6,S.door+.8,.34,.18,'#c9ccd2'],
   [S.door/2+.62,-.08,1.05,.26,.14,.42,'#50565f'],[S.door/2+.62,-.14,1.18,.12,.06,.12,'#ffd23f']])
 }
 for(const f of L.furn)furn(f.x,f.y,f.w,f.l,f.h,f.parts,f.solid)
 for(const [x,y,z,col] of L.glow){const g=G(X(x),Y(y));put({type:'iglow',x:X(x),y:Y(y),w:.1,l:.1,g,base:FA-g,z,col,h:FA-g+z,block:false})}
 for(const [x,y] of L.cash){const g=G(X(x),Y(y));put({type:'coin',x:X(x),y:Y(y),w:1.2,l:1.2,h:.6,g,z:FA-g,block:false})}
 // (cash already picked up stays picked up: the world's changes, as for everything else)
 for(const it of items){Object.assign(it,world.changes.get(it.id));b.items.push(it);if(!it.gone)world.place(it)}
 const rec={o,kind,FA,items,rooms:L.rooms.map(([x0,y0,x1,y1,,,name])=>({x0:X(x0),y0:Y(y0),x1:X(x1),y1:Y(y1),name})),links:L.links.map(([a,c,x,y])=>({a,b:c,x:X(x),y:Y(y)})),
  entry:{x:ex,y:ey+1.4},exit:L.door>=0?{x:ex,y:ey+.6}:null,beds:L.beds.map(([x,y])=>({x:X(x),y:Y(y)})),title:L.rooms[0][6]}
 if(kind==='tower'){
  rec.tower={o,level,top}
  for(const k of ['lift','up','down'])rec[k]=L[k]?{x:X(L[k][0]),y:Y(L[k][1])}:null
  const S=L.shaft
  rec.shaft={x:X((S.x0+S.x1)/2),y:Y((S.y0+S.y1)/2),w:S.x1-S.x0,l:S.y1-S.y0,door:S.door,front:Y(S.y0)}
  if(L.stairs)rec.stairs=flights(L.stairs)
 }
 have.set(key,rec);b.insides=(b.insides||0)+1
 return rec
}
// which room of an inside a point is in (-1: none)
export const roomAt=(rec,x,y)=>rec.rooms.findIndex(r=>x>=r.x0-.2&&x<=r.x1+.2&&y>=r.y0-.2&&y<=r.y1+.2)
// the next doorway on the way from room a to room b (a breadth-first search over the doorways), or null
export function via(rec,a,b){
 if(a===b||a<0||b<0)return null
 const prev=new Map([[a,null]]),q=[a]
 while(q.length){const r=q.shift();if(r===b)break;for(const k of rec.links){const n=k.a===r?k.b:k.b===r?k.a:-1;if(n>=0&&!prev.has(n)){prev.set(n,{r,k});q.push(n)}}}
 if(!prev.has(b))return null
 let r=b,step=null;while(prev.get(r)){step=prev.get(r);if(step.r===a)return step.k;r=step.r}
 return step?.k||null
}
