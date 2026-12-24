// VERTICAL LAYERS: more than one surface at one place.
//
// The world is not a height field. `terrain.js ground(seed,x,y)` answers ONE height per point, but several
// hundred places on seed 413 have a second drivable surface over it - an expressway deck, a bridge, the
// Skyway, a pier, the arch over Copper Gorge - and a parking garage has FOUR, stacked on the same thirty
// metres of ground. Those are `span` items (roads.js), and `roads.js deckFloor()` is what puts a
// body on one. This file is the single place that answers the questions AROUND that:
//
//   spanAt(o,x,y)          the absolute height of a deck's surface over a point, or null if it is not over it
//   covers(o,x,y,pad)      is (x,y) inside this deck's footprint
//   deckGrade(o)           the deck's own gradient, [dz/dx, dz/dy] - its surface normal, not the ground's
//   stack(items,x,y,G)     EVERY surface over a point, lowest first: the ground, then each deck
//   headroom(items,x,y,G)  how much open air there is over the ground - Infinity under open sky
//   pierces(o,items,gnd)   does this thing stand on the lower ground and poke up through a deck
//   clearUnder(b,gnd)      the generation-time rule: nothing standing on the ground may grow through a deck
//
// WHY THIS IS A FILE AND NOT THREE MORE LINES IN roads.js. The shear/shiftY footprint algebra is
// re-derived in four places - `deckFloor` (roads.js, which decides what a body stands on), `World.place()`
// (world.js, which decides whether near() can even find the deck - and its x pad was missing, so a sheared
// Skyway span could be absent from a grid cell its own corner falls in), the traffic lane picker
// (traffic.js) and the deck model (models-spans.js, which draws it in its own local frame). The two that
// decide where a BODY is now have an authority to agree with, and tools/layers.mjs holds `covers()` and
// `deckFloor()` to the same answer at 340,000 points so they cannot drift apart silently. The renderer's
// copy is left where it is: it is tuned, it is only about pixels, and `tools/alignment.mjs` already watches
// what it draws. Ask THIS file when you need to know where a deck is.
//
// WHAT THIS FILE DOES NOT DO. It does not move the ground. Where a deck comes down to meet the road the
// land can still cut up through it (measured: 78 of 45,050 open-air deck samples on seed 413, worst
// -1.29 m, every one of them within 1.6 m of grade). That needs an embankment in terrain.js - the deck is a
// ruled surface interpolated between heights sampled on its centre line, and the ground under it is a full
// two-dimensional field with its own cross slope. tools/layers.mjs measures it and prints the number.

// WATER IS A LOWER SURFACE LIKE ANY OTHER, AND IT MOVES. It used to sit at 0 everywhere; city/hydrology.js
// now gives every watercourse a surface that runs downhill, so a bridge over a river is the sharpest
// possible statement of this file's problem - two surfaces at one coordinate, and the lower one depends on
// the seed. NOTHING HERE ASSUMES WHERE THE LOWER SURFACE IS: this file imports nothing, asks for the ground
// through the `gnd` the caller passes in (world.js hands it terrain.js ground(), which is already the one
// answer about water), and compares everything in absolute metres against the deck's own a0/a1. So it needs
// no change for water that moves. What DOES need care is in the deck generators, not here: a deck has to
// land on the banks, at `hydro(seed,x,y).z + hydro(...).bank`, not at 0.
//
// A deck's surface is a ruled plane: a0 at the low-coordinate end of its own axis, a1 at the other.
export const SPAN=o=>o.type==='span'&&!o.gone

// An interior floor is a deck too (inside.js: a building's rooms are decks hundreds of metres under the
// street), and so is a roof. Neither has open ground beneath it, so neither takes part in any of this.
// A parking garage's floors DO: you drive in at street level and wind up to the roof, so a tree planted
// against its wall must not grow through the first floor.
export const OPEN=o=>SPAN(o)&&!o.roof&&!(o.floor&&!o.garage)

// Things that are PART of a deck and pass through its surface by design: its slab, its railings, the piers
// and columns holding it up, the gantries and arches over it, the ramps on and off, the delineator posts
// and signs along its edge. Everything else that stands on the ground below has to stop short of it.
//
// TWO SIGNALS, NOT A LIST OF NAMES. The general one is `o.top`: every generator that puts something on a
// deck records the deck's height above that thing's own ground as `top`, and nothing else in the world
// carries it (checked: guards, piers, pylons, gantries, arches and the garage's walls, and nothing more).
// The named list is for deck furniture whose generator did not bother - a Sound bridge's reflector posts.
// If you add a kind of deck furniture and declare neither, clearUnder will CUT IT DOWN to fit under the
// deck it belongs to. tools/layers.mjs prints every type it trimmed and holds the total under a ceiling,
// so a new name appearing in that list is how you find out.
export const STRUCTURE=new Set(['span','guard','pier','col','gantry','skyarch','suspension','arch','ramp',
 'railPier','girders','footbridge','marker','signal','garage','parkade','scaffold','crane','reflector','delineator'])
export const isStructure=o=>STRUCTURE.has(o.type)||o.top!=null

// How much air a thing needs under a deck before it is "clear" of it, and how short a thing may be cut
// before removing it is kinder than leaving a stump.
export const SOFFIT=.4, STUMP=1.1
// A DECK IS A SECOND SURFACE ONLY WHERE SOMETHING COULD BE UNDER IT. Every deck comes down to meet the
// road at both ends - a ramp off the expressway, the Skyway's approach, a bridge's abutment on the canyon
// rim - and over that last stretch its surface is centimetres off the ground. There is no lower layer
// there to keep clear of: a car cannot get under 30 cm of road, and the kerb, the coins and the grass at
// an abutment belong to the same grade as the deck. Below this much clearance the deck IS the ground.
export const ATGRADE=1.5

// THE EMBANKMENT A DECK IS OWED WHERE IT COMES DOWN TO GRADE, as a weight. A deck is LEVEL ACROSS ITS
// WIDTH and the ground it lands on has to be too - city/hills.js says exactly that for the avenue's
// bridge and benches its carriageway for it. Everywhere else, the note at the top of this file promises
// an embankment and nothing delivered one, which is why terrain comes up through a deck at the places a
// ramp meets grade.
//
// AND IT IS THE AT-GRADE END THAT NEEDS IT, which is the part that is not obvious. Up in the air a deck
// can simply be built higher - take the ground's maximum across its own width and stand over all of it.
// At the ramp foot it cannot: raising it there is a step up off the street, so the deck is pinned to the
// ground under its own centre line and the uphill half of the carriageway goes under the hill. One of
// the two has to move and it cannot be the deck, so it is the ground. Below ATGRADE the deck IS the
// ground; this is the weight with which the ground is made to agree with it:
//
//   1 across the deck's own half width, fading to nothing by `toe` metres outside it, so the bench has
//   a batter and not a wall, and
//   1 where the deck is at grade, fading to nothing by the time it stands ATGRADE clear - exactly
//   complementary to the `sstep(lift/ATGRADE)` with which a deck lets its own clearance in. Where the
//   deck declines to lift itself clear, the ground levels itself instead; where the deck stands clear,
//   the ground is left alone. ONE number governs both ends of that handover.
//
// What to multiply it by is the caller's: the height its own centre line stands at, less the height
// here, in whatever field the caller is allowed to read without recursion (city/skyway.js skyGround
// uses the base field, the arrangement city/rail.js railGround has used for the railway).
const bsstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const benchWeight=(dx,half,toe,lift)=>(1-bsstep(half,half+toe,Math.abs(dx)))*(1-bsstep(0,ATGRADE,lift))

// Is (x, y) inside this deck's footprint? THIS IS THE SAME TEST AS roads.js deckFloor() - both terms, both
// axes, in the same order, deliberately: a point the two disagree about is a body standing on a surface
// that is not there. tools/layers.mjs holds them together.
export const covers=(o,x,y,pad=0)=>
 Math.abs(x-o.x-(o.shear||0)*(y-o.y)/o.l)<=o.w/2+pad&&
 Math.abs(y-o.y-(o.shiftY||0)*(x-o.x)/o.w)<=o.l/2+pad

// The absolute height of the deck's surface at a point on it (the same interpolation as roads.js deckAt),
// or null when the point is not over this deck at all.
export function spanAt(o,x,y,pad=0){
 if(!covers(o,x,y,pad))return null
 const t=Math.min(1,Math.max(0,o.ax==='x'?(x-o.x)/o.w+.5:(y-o.y)/o.l+.5))
 return o.a0+(o.a1-o.a0)*t
}

// The deck's OWN gradient - what a car on it sits at and rolls down, which is nothing to do with the slope
// of the ground underneath. A deck falls along its axis and is level across it: that is what a road deck
// is, and it is why a bridge is smooth over land that is not.
export function deckGrade(o){
 const k=(o.a1-o.a0)/(o.ax==='x'?o.w:o.l)
 return o.ax==='x'?[k,0]:[0,k]
}

// EVERY surface over a point, lowest first. The ground is the first entry and always present; each deck
// above it is another. `near` is a list of items (world.near(), or a chunk's own items).
// Heights are ABSOLUTE metres, as a0/a1 are.
export function stack(near,x,y,G){
 const out=[{z:G,deck:null}]
 for(const o of near){
  if(!OPEN(o))continue
  const s=spanAt(o,x,y)
  if(s!=null)out.push({z:s,deck:o})
 }
 return out.sort((a,b)=>a.z-b.z)
}

// How much open air there is over the ground at a point: the gap up to the lowest deck above it, or
// Infinity under open sky. The number nothing had, and the reason trees grew through bridges.
export function headroom(near,x,y,G){
 let best=Infinity
 for(const o of near){
  if(!OPEN(o))continue
  const s=spanAt(o,x,y)
  if(s!=null&&s>G&&s-G<best)best=s-G
 }
 return best
}

// The lowest deck over a point that is genuinely above the ground there, with its surface height.
export function deckOver(near,x,y,G){
 let best=null,bz=Infinity
 for(const o of near){
  if(!OPEN(o))continue
  const s=spanAt(o,x,y)
  if(s!=null&&s>G&&s<bz){bz=s;best=o}
 }
 return best&&{deck:best,z:bz}
}

// Where a thing really stands - the same answer as world.base(), without needing the World.
const baseOf=(o,gnd)=>(o.g??(o.gz??=gnd(o.x,o.y)))+(o.z||0)

// Does this thing stand on the lower ground and poke up through a deck? Returns the deck and the height
// (absolute) its top must not exceed, or null. The audit and the fix share this one definition, so a check
// cannot pass by measuring something other than what the fix changed.
export function pierces(o,decks,gnd){
 if(isStructure(o))return null
 const b=baseOf(o,gnd),bot=b+(o.z0||0),top=b+(o.h||0),G=gnd(o.x,o.y)
 for(const d of decks){
  if(d===o||!OPEN(d))continue
  // the deck's underside at the thing's own footprint, taking the widest part of the thing into account
  const s=spanAt(d,o.x,o.y,Math.max(o.w,o.l)/2)
  if(s==null)continue
  if(s-G<ATGRADE)continue         // the deck meets the ground here: there is no layer under it
  if(bot>=s-SOFFIT)continue          // it stands ON this deck, or above it: not its problem
  if(top>s-SOFFIT)return {deck:d,limit:s-SOFFIT}
 }
 return null
}

// THE RULE, applied at generation time, once per chunk, from the chunk's own items: nothing standing on
// the ground may grow up through a deck over it. A thing that can be cut down and still be itself is cut
// down - the same move alpine.js already makes at the treeline, where a tree is stunted to 45% of its
// height and 60% of its width, because every model in this game is drawn from the box its item claims.
// A thing too short to cut is taken away. Anything that cannot honestly be either (a building, a tower)
// is LEFT ALONE and reported by tools/layers.mjs rather than quietly deleted.
//
// Deterministic: it reads only the chunk's items and the height field, in list order, and makes the same
// decision whichever chunk loads first. Idempotent: run twice, nothing changes the second time.
export function clearUnder(b,gnd){
 const decks=b.items.filter(OPEN)
 if(!decks.length)return b
 const keep=[],cleared=[]
 for(const o of b.items){
  const p=pierces(o,decks,gnd)
  if(!p){keep.push(o);continue}
  const room=p.limit-(baseOf(o,gnd)+(o.z0||0))
  if(room<STUMP){
   if((o.h||0)>12||o.w>8||o.l>8){keep.push(o);continue}   // too big to be scenery: leave it, let the check say so
   cleared.push(o.type)                                   // taken away
   continue
  }
  const k=room/(o.h||1)
  if(k>=.999){keep.push(o);continue}
  o.h=room
  // (w and l shrink too, and less than h does: every model in this game is drawn from the box its item
  //  claims, so a short wide tree is a mushroom. The floor is alpine.js's - it never goes under 60%.)
  const s=Math.max(.55,Math.pow(k,.6))
  o.w*=s;o.l*=s
  o.trimmed=1
  keep.push(o)
 }
 b.items=keep
 if(cleared.length)b.cleared=cleared     // (what was too short to cut down: tools/layers.mjs reports it)
 return b
}
