// A ROAD'S HALF WIDTH. THE ONLY PLACE IN THIS REPOSITORY WHERE IT IS DECIDED.
//
// THIS FILE IMPORTS NOTHING, AND THAT IS THE WHOLE POINT OF IT EXISTING. The number used to live in
// city/alignment.js, and alignment.js is inside the import cycle that most of city/ is inside
// (alignment -> world -> terrain -> alignment, and alignment -> world -> verge, lavabank, stunts...).
// A module in a cycle finishes running at a time nobody can predict, so a file that said
// `const EDGE = ROAD_EDGE` at its top got "Cannot access 'ROAD_EDGE' before initialization" depending
// only on which file node happened to load first - city/verge.js, city/lavabank.js and city/stunts.js
// all did, and each of them is a module-body constant that genuinely wants the value and not a
// function returning it. The answer is not to make all of them lazy: it is to put the constant
// somewhere that cannot be in a cycle. A leaf module with no imports of its own is loaded before
// anything that asks for it, always, so every file in the game may read this at its top.
//
// The comment that used to sit on this line said "tools/cutfill.mjs asserts the two agree". IT DID NOT.
// cutfill.mjs had never heard of this constant - the sentence had been true of some earlier shape of
// the code, or had never been true at all, and either way it was doing the work of a check without
// being one. Anybody widening the road would have read it, believed the two were held together, and
// shipped a world whose kerbs and whose earthworks disagreed by however much they had widened it.
// It is exported now, and cutfill.mjs really does assert it.
//
// (ROAD_EDGE rather than a plain EDGE: city/chocolate.js, city/lavabank.js and city/obsidian.js
// each already export an EDGE of their own, and tools/exports.mjs's rule is that no name may JOIN that list.)
//
// WIDENED, Dec 30 2026. Robert: "i like what you did with the roads but they are still too thin. make
// the lanes wider like double the width. i like the designs on the ground though thats cool." It was
// 6.6 - a 13.2 m carriageway of four 3.30 m lanes - from the day terrain.js was written, and it had
// never moved. It is 9.9 now: a 19.8 m carriageway of four 4.95 m lanes.
//
// WHY 9.9 AND NOT 13.2, WHICH IS WHAT "DOUBLE" WOULD HAVE BEEN. Two independent limits, both measured
// rather than argued, and they land within half a metre of each other:
//
//  1. THE BLOCK RUNS OUT. Every chunk is 48 m and has a road down all four edges, so a chunk spends
//     2 x (ROAD_EDGE + 0.25 kerb + 4.28 footway + 2.6 verge) on street section and keeps the rest for
//     buildings - city/world.js bldg(), room = (48 - 2*face - 3.6)/2. At 6.6 that is an 8.47 m
//     building. At 9.9 it is 5.17 m. At 13.2 it is 1.87 m: not a shop, a wheelie bin. A 26.4 m
//     carriageway on a 48 m grid leaves 7.34 m of block between two pavements, and the city stops
//     being a city.
//  2. THE EARTHWORKS RUN OUT. REACH below is platform + both toes, and nothing past it is graded. At
//     6.6 it is 20.2 m, comfortably inside the 24 m from a road to the middle of its block, so the
//     ground in there is still the natural landscape. REACH < 24 needs ROAD_EDGE < 10.4; past that
//     every point in every city block is inside some road's corridor and the whole city is benched
//     flat, which is the one thing AGENTS.md says this project never does again.
//
// So 9.9 is the widest road this grid carries that still has a city on it and still has hills under
// it. The LANE is what Robert asked about and the lane does better than the road: four lanes of
// 4.95 m against 3.30, each half as wide again, and a 2.14 m car now clears its lane by 1.4 m either
// side instead of 0.58. Going further means moving the 48 m grid itself, which traffic, the police,
// the sat-nav, streaming and every ground tile are built on (PLAN-ROADS.md, "Deliberately not done").
export const ROAD_EDGE=9.9
