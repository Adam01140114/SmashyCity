// THE TABLE OF WATERCOURSES, AND NOTHING ELSE.
// ---------------------------------------------------------------------------------------------------
// This is city/hydrology.js's table, in a file of its own, AND IT IS HERE FOR ONE REASON: it is read at
// MODULE-BODY time by six files and hydrology.js sits inside the world.js import cycle.
//
// hydrology.js imports world.js; world.js imports canal.js, chocolate.js, riverside.js, lavabank.js and
// icefishing.js before it imports hydrology.js; and each of those five reads its own channel's band out
// of this table to place a bollard, a drift, a landing, a crust plate or an ice hut. So if anything
// enters hydrology.js FIRST - and tools/groundpaint.mjs now does, to measure every channel zone's paint
// against its surface - hydrology.js's body starts, reaches world.js, reaches canal.js, and canal.js
// asks for the band while `CH` is still in its temporal dead zone. Measured, before this file existed:
// "ReferenceError: Cannot access 'CH' before initialization", from canal.js line 31, which in the
// browser is a blank page and every module in the game dead - the same total failure as two files
// exporting one name (tools/exports.mjs's story).
//
// hydrology.js's own comment names the trap in one line - "`CH` itself is a const and reading it at
// module-body time is the trap world.js's SHORE getters and alignment.js's `var natural` both record" -
// and that was written when nothing read it at module-body time. The cure is not a lazy getter in six
// files: A TABLE OF CONSTANTS WITH NO DEPENDENCIES BELONGS IN A LEAF MODULE, where there is no cycle
// for it to be caught in. This file imports nothing and must keep importing nothing.
//
// What did NOT move is `channelAt` - the statement of where a channel's water is, which every caller
// asks rather than restating. That is still hydrology.js's, because it needs B and because hydrology.js
// is the file that owns what a channel IS. This is only the table behind it.

// The watercourses, and what each one's channel is. `band` is the wet width across the corridor, in the
// chunk's own coordinates. `axis` is which way the corridor lies: 'u' for the north-south columns (water
// across u, flow along y), 'v' for a canal town's ditch (water across v, the street along it).
//
// THIS COMMENT USED TO SAY THE BAND WAS "read straight off world.js surface() - the one place that
// decides what is water", AND THAT IS THE FAULT IT DESCRIBES RATHER THAN A SOURCE. Nothing read it off
// anything: somebody looked at surface(), wrote 15 and 33 down here, and three other files wrote the
// same two numbers down with the same sentence above them (canal.js WATER, chocolate.js WATER,
// riverside.js WATER, lavabank.js LAVA, icefishing.js ICE - "measured out of surface()", every one).
// surface() could not be asked, because the arithmetic was spelled out inside it, per zone, six times
// over, where nothing could call it. So the widening that moved TERRAIN.platform and every waterline in
// the world with it would have moved one of seven copies.
//
// The arrow is the other way round now. `channelAt` below IS the statement, CH is the one table behind
// it, and world.js groundSurface() - the thing that decides what a wheel is on - calls it rather than
// restating it. What surface() needed and this table never said is the last three fields:
//
//   fill   what the channel holds where it is open: water, lava off a volcano, ice on a frozen river.
//   span   whether the carriageway round the chunk's rim crosses it on a BRIDGE. A river has a bridge;
//          a lava river and a frozen river do not, and a canal town's street runs beside its ditch
//          rather than over it.
//   foot   half the width of a footbridge ACROSS the channel at the middle of the chunk, where one
//          stands. Canal town alone has one (city/world.js adds the `footbridge` model at 24,24), and
//          until this was a field it was a hand-written `Math.abs(u-24)<1.5` in two places.
//
// `weir` is on the medieval river alone, and deliberately: a weir is a step, and a step in open water with
// nothing standing in it is exactly the unexplained flatness-and-cliff this update is about. riverside.js
// builds a timber weir in every chunk hydrology marks, so every step on that river has one. A chocolate
// river gets a gradient and no steps rather than steps with nothing in them.
//
// `grade` is the average fall, as a fraction - the thing that makes a river a river. Tuning references,
// after GEOGRAPHY.md's gradient budget: a river is gentler than any road beside it. A lava river is the
// steepest because it is pouring off a volcano; a canal has no grade at all, because a canal does not
// flow - it holds a level between locks, which is the one deliberate flatness this file allows itself.
//
// `g` is which watercourse a chunk belongs to, and every corridor shares one - 'flow'. That is not
// carelessness about what is in them: the corridors are continuous, and where a region of candy land
// meets one of volcano land the chocolate river runs straight on into the lava river down the same
// channel. Giving them separate groups broke the reach at that seam and left each half to find its own
// mouth, which put an 8 m cliff of standing water across it (seed 2, column -36, y=0). One channel is one
// watercourse, whatever is flowing down it. A canal town's ditch is the exception and really is separate:
// it lies across its own chunk rather than along a column, and it holds a level.
export const CH={
 'River':            {band:[15,33],axis:'u',g:'flow',grade:.0060,weir:.0078,fill:'water',span:true},
 'Frozen river':     {band:[12,36],axis:'u',g:'flow',grade:.0085,fill:'ice'},
 'Chocolate river':  {band:[15,33],axis:'u',g:'flow',grade:.0060,fill:'water',span:true},
 'Lava river':       {band:[15,33],axis:'u',g:'flow',grade:.0110,fill:'lava'},
 'Grand canal':      {band:[15,33],axis:'u',g:'flow',grade:0,lock:2.2,fill:'water',span:true},
 'Canal town':       {band:[21,27],axis:'v',g:'town',grade:0,keep:[24,2.6],fill:'water',foot:1.5},
 // The bamboo forest's channel. Same band and the same 'flow' group as every other column river, so
 // where a bamboo region meets a medieval or a candy one the water runs straight on down the same
 // channel rather than each half hunting for its own mouth - see the note above about the 8 m cliff
 // of standing water that giving them separate groups produced. A touch steeper than the medieval
 // river (0.0072 against 0.0060) because this is hill country draining off terraced slopes, and no
 // weir: like the chocolate river it gets a gradient and no steps, because a step in open water with
 // nothing standing in it is the unexplained cliff this file exists to stop.
 'Stone bridge river':{band:[15,33],axis:'u',g:'flow',grade:.0072,fill:'water',span:true},
}
// THE BAND ITSELF, for the five files that PLACE things relative to the water rather than asking what is
// under a point. channelAt() answers "what is here", which is what a wheel and a hull need; a bollard, a
// crust plate, an ice hut, a drift of marshmallows and a timber landing are put at a measured distance
// from the EDGE, and for that the edge has to be a number. canal.js, chocolate.js, riverside.js,
// lavabank.js and icefishing.js each wrote that number down again - five copies of [15,33] and [12,36],
// every one under a comment saying it was "measured out of surface()", which nothing could do. This is
// where they read it now.
//
// A COPY OF THE ARRAY, not the array: `band` is reached by `channelAt` on every sample it takes, and a
// caller that sorted or spliced what it was handed would move every waterline in the world from inside
// a file that only meant to place a bollard.
//
// (A FUNCTION DECLARATION rather than a const arrow, to match channelAt, and safe to call at
//  module-body time only because THIS file is a leaf - see the head of the file for what happened when
//  it was not.)
export function chanBand(z){const c=CH[z];return c&&c.band.slice()}
