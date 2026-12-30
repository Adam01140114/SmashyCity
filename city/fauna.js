// THE ANIMALS, AND WHY THEY HAVE THEIR OWN CHAIN.
//
// Every living thing in this world was painted inside one else-if ladder in city/happenings.js, in
// a file that also draws level crossings, solar glare, sailboats, flags and leaf bursts. That was
// fine while there were six animals. It is not fine while several agents add twenty, for exactly
// the reason the models split records (city/models.js): several agents in one file is slower than
// one agent in it, and it can lose work outright.
//
// So this is the same shape as the model category chain, and it is deliberately the same shape, so
// anyone who has worked on one already knows the other:
//
//   * one `city/fauna-*.js` per group, with ONE owner
//   * each exports a painter that takes the context below and returns true if it drew this chunk
//   * the chain is asked BEFORE happenings.js's own ladder, so a group that has moved out wins and
//     the old branch is simply unreachable - tools/faunasplit.mjs insists nobody leaves one behind
//
// THE CONTEXT, which is everything a painter needs and nothing it does not. It is passed rather
// than imported on purpose: a fauna file that imported `knocked` from happenings.js would close a
// cycle (happenings -> fauna -> fauna-herds -> happenings), and the first symptom of that is a
// blank page with no stack worth reading.
//
//   s        the painter. s.box(x,y,z,w,l,h,colour,yaw) is the only drawing call.
//   g        the game. g.t is the simulation clock - use it, never Date or a frame counter, or the
//            animal jumps when a chunk streams back in.
//   b        the chunk: b.x, b.y its corner in metres, b.zone its zone name, b.id, b.items,
//            b.rural, and the flags a placer uses to stay off things (b.hw, b.over, b.lake, ...)
//   n        this chunk's hash. Everything about an animal must be a function of n and g.t, never
//            Math.random(), or it changes every time the chunk streams.
//   G        ground height: G(g.seed, x, y). An animal that does not stand on it floats or sinks.
//   t        g.t, for convenience - it is what every walk cycle is built on
//   x, y     the middle of the chunk's near edge, which is where the existing herds measure from
//   plain    the ordinary put: plain(x,y,z,w,l,h,colour)
//   knocked  knocked(s,g,key,x,y,groundHeight) -> a put that draws the animal KNOCKED OVER, or null
//            if nothing has hit it. Always `const put=knocked(...)||plain`, or a car drives through
//            your animal and nothing happens, which is the one thing this game must never do.
//   mod      the positive modulo the walk cycles use
//
// WHAT A NEW ANIMAL OWES, beyond drawing:
//  1. A PLACE. A predicate over the chunk - zone, rural, and the b flags - so it is somewhere real
//     and not everywhere. Look at PASTURE/MEADOW/SNOWY in fauna-herds.js: each names the zones it
//     is about and says why the near misses are left out.
//  2. A SILHOUETTE YOU READ AT SPEED. You pass these at 40 m/s. The hump is what makes a camel, the
//     antlers the reindeer, the huddle the flock. Decide what the one readable thing is and spend
//     the boxes on it.
//  3. MOVEMENT OFF g.t. A still animal is a lawn ornament.
//  4. knocked(). See above.
import {herdsFauna} from './fauna-herds.js'
import {desertFauna} from './fauna-desert.js'
import {cityFauna} from './fauna-city.js'
import {coastFauna} from './fauna-coast.js'
import {farmyardFauna} from './fauna-farmyard.js'
import {outpostFauna} from './fauna-outpost.js'
import {skyFauna} from './fauna-sky.js'
import {waterFauna} from './fauna-water.js'
import {volcanicFauna} from './fauna-volcanic.js'
import {snowFauna} from './fauna-snow.js'
import {woodsFauna} from './fauna-woods.js'
import {bambooFauna} from './fauna-bamboo.js'
import {insectsFauna} from './fauna-insects.js'
import {seaFauna} from './fauna-sea.js'
import {birdsFauna} from './fauna-birds.js'
import {smallFauna} from './fauna-small.js'
import {livestockFauna} from './fauna-livestock.js'
import {arcticFauna} from './fauna-arctic.js'
import {herpsFauna} from './fauna-herps.js'
import {wetlandFauna} from './fauna-wetland.js'
// ORDER IS A RESOURCE, AND FRESH WATER IS THE SCARCE ONE. herpsFauna sits ahead of smallFauna,
// livestockFauna, arcticFauna and wetlandFauna on purpose: its four water animals (the terrapins on
// their log, the croc on its mudbank, the frog on its lily pad, the monitor on the shore) need a
// chunk with surface()==='water' that is not a lake, and there are only a few dozen of those in the
// whole world. Five files now want that same water, and the three that landed after this one each
// measured their counts before the others existed - so the terrapins and the frog, measured at 5
// and 5 chunks when they were written, both fell to ZERO once the broader claims were asked first.
// The rule the chain encodes: ask the NARROWEST claim first. A half-sunk log in a canal is a
// narrower thing than damp ground, so it gets first refusal, and the animals with hundreds of
// eligible chunks lose a handful they will not miss.
const CHAIN=[herdsFauna,desertFauna,cityFauna,coastFauna,farmyardFauna,outpostFauna,skyFauna,waterFauna,volcanicFauna,snowFauna,woodsFauna,bambooFauna,insectsFauna,birdsFauna,seaFauna,herpsFauna,smallFauna,livestockFauna,arcticFauna,wetlandFauna]

// Returns the NAME of the group that drew this chunk, or false. The name is what makes
// tools/faunasplit.mjs able to ask "did this claim ever actually draw anything" - a boolean cannot,
// and a check that settles for counting chunks where something moved passes on a dead painter,
// because flags and level crossings move too.
export function fauna(c){
 for(const f of CHAIN){const drew=f(c);if(drew)return drew}
 return false
}
