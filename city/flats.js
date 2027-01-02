// EVERY FLAT IN THIS WORLD THAT IS THERE ON PURPOSE, AND WHY.
//
// GEOGRAPHY.md: "Perfectly flat surfaces require deliberate architectural or gameplay justification...
// Flat is allowed when it is a decision. Building foundations, interior floors, loading docks, a
// junction surface, a bridge deck, a parking structure. Each one local. One flat construction
// requirement must never propagate across a district."
//
// tools/notflat.mjs and tools/geography.mjs exist to find flat ground and fail on it. They are right
// to. But a handful of surfaces in this world MUST be level, and the difference between an exception
// and a loophole is whether it is WRITTEN DOWN with a reason and a measured size. This is that list,
// in the shape city/../tools/connected.mjs uses for its own exceptions: a name, the reason, and the
// number that matters.
//
// It is a data module on purpose - no side effects, nothing runs on import - so a check can read it
// without running anything, and so there is ONE list rather than one per check.
//
// THE NUMBER THAT MATTERS is never "how big is the flat". It is HOW FAR THE FLATTENING EXTENDS BEYOND
// THE THING THAT NEEDS IT. A runway has to be level; the county does not have to be level because
// there is a runway on it. Each entry gives that figure and says how it is held to it.
import {aptField, aptPad, FIELD} from './airport.js'

// Named FLAT_BY_DECISION and not FLATS: city/third.js already has a local `FLATS`, and it means
// something else entirely (items drawn lying flat on the ground - a ramp, a dock, a helipad). Two
// lists with one name is the same fault tools/typenames.mjs exists for, one level up.
export const FLAT_BY_DECISION=[
 {id:'airfield-pavement',
  what:'The runway, taxiways, apron and terminal forecourt of an airfield (city/airport.js).',
  why:'An airport is the largest deliberately flat thing in any landscape, and it is flat because an '
     +'enormous amount of earth was moved to make it so. A runway on rolling ground is a crash. It is '
     +'also sited on a dry lakebed, which is the one landform that is naturally almost level, and '
     +'that is why the zone it replaces is called Dry lake.',
  terrain:true,
  // the pavement itself is held to an airfield's gradients rather than to dead level: it is a PLANE,
  // tilted up to 1.25% along and 1.5% across, and it carries its own crown, so it is not flat in the
  // sense notflat.mjs measures either
  beyond:()=>FIELD.toe+FIELD.batter*FIELD.cap,
  heldBy:'tools/flatbydecision.mjs, both halves: that the strips are level over their WHOLE length, '
     +'AND that 40 m patches of ground 10 m past the earthworks still wander off a plane like ordinary '
     +'terrain. And tools/runway.mjs, which owns the other side of it: this pavement is withdrawn from '
     +'the street network tools/roadgrade.mjs measures - an airfield surface is not a street - so it is '
     +'held there to zero samples refused by terrain.js roadworthy(), no step over 20% along any strip, '
     +'and every runway driven end to end with the game\'s own physics.'},

 {id:'airfield-strip',
  what:'The graded grass strip either side of a runway, out to the edge of the airfield earthworks.',
  why:'This is not the pavement and it is not landscape: it is the RUNWAY STRIP, and every aerodrome '
     +'in the world grades one. An aircraft that runs off the side of a runway has to meet ground that '
     +'will not dig a wheel in or tear a wing off, so the strip is levelled and cleared for the same '
     +'reason the runway is. It reads as flat grass because flat grass is the point of it.\n'
     +'      Added when tools/notflat.mjs first read the exemption list and reported the flattest '
     +'ground in the world as grass 26 m from a runway. The two honest answers were to declare this '
     +'or to make a runway strip bumpy; the third answer, deleting the exemption, would have left the '
     +'check green only because nobody was looking at airfields.',
  terrain:true,
  // bounded by the SAME reach the pavement entry declares - this widens WHAT is excused, never HOW
  // FAR. tools/flatbydecision.mjs still holds the earthworks to that distance, so this entry cannot
  // be used to excuse flat ground further out than the airfield already reaches.
  beyond:()=>FIELD.toe+FIELD.batter*FIELD.cap,
  heldBy:'tools/flatbydecision.mjs part 2 - 40 m patches of ground 10 m past the earthworks must '
     +'still wander off a plane like ordinary terrain, so the strip cannot creep outwards.'},

 {id:'airfield-basin',
  what:'The dry lakebed the airfield sits in: a shallow bowl on the field\'s own 3 x 3 chunk area, '
      +'fading to nothing 60 m past its edge.',
  why:'A playa is a basin, and a basin is a LANDFORM, not a construction flat. The bowl is what lets '
     +'the airfield be built with small earthworks instead of a 13 m retaining wall at the fence - and '
     +'it is not flat: it keeps 6% of the land\'s own shape plus its own cracked-lakebed roll, and its '
     +'rim is a hillside the perimeter roads run down.',
  terrain:true,
  beyond:()=>FIELD.rim-72,
  heldBy:'tools/flatbydecision.mjs part 2 (ground past the rim is ordinary terrain) and the gradient '
     +'measured on the four perimeter roads, which must never be worse than before the bowl existed.'},

 {id:'parking-decks',
  what:'The four slabs of a parking structure and the ramps between them (city/garage.js).',
  why:'GEOGRAPHY.md names a parking structure outright. A deck is a poured slab; it is level because '
     +'it was poured level. These are STRUCTURES, not terrain - notflat.mjs measures ground and never '
     +'sees them.',
  terrain:false,
  beyond:()=>0,
  heldBy:'tools/flatbydecision.mjs part 5: every deck level, every column reaching its own roof, and '
     +'no car parked where the floor above would not clear it.'},

 {id:'shopfront-and-interior',
  what:'A shop\'s threshold, its window line and the floor inside it (city/shops.js, city/inside.js).',
  why:'A floor is a floor. All of it is drawn relative to the BUILDING\'S own datum rather than to the '
     +'terrain, so it is rigid with the building and moves with it - and city/third.js already builds '
     +'a stone foundation under a wide solid building, down from its highest corner to its lowest, so '
     +'a shop on a slope stands on a plinth instead of floating. Nothing here flattens any ground.',
  terrain:false,
  beyond:()=>0,
  heldBy:'city/third.js (the foundation) and the customer\'s own lift onto the threshold in '
     +'city/shops.js visit(), which ramps them from the pavement to the floor rather than stepping.'},
]

// Is this point on a declared flat that is actually TERRAIN? geography.mjs and notflat.mjs can use
// this to skip a patch rather than fight it - and because `beyond` is published above, a check can
// also insist that the skipping stops where the entry says it does.
const byId=id=>FLAT_BY_DECISION.find(e=>e.id===id)||null
export function flatAt(seed,x,y){
 const pad=aptPad(seed,x,y)
 if(pad==null)return null
 if(pad<=0)return byId('airfield-pavement')
 // inside the airfield's own earthworks: the graded runway strip, declared above
 if(pad<=FIELD.toe+FIELD.batter*FIELD.cap)return byId('airfield-strip')
 return null
}
