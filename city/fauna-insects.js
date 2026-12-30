// THE INSECTS, AND THE ONE PROBLEM THAT DECIDED EVERY ONE OF THEM.
//
// (city/fauna.js for the shape of a fauna file; city/fauna-herds.js for the worked example;
// city/fauna-sky.js for the two that answer to the clock, which two of these ten do as well.)
//
// AN INSECT AT 40 M/S IS LESS THAN A PIXEL. That is not a difficulty to be worked around, it is the
// whole design brief, and it is why this file looks different from the others. A deer is a deer
// because it has a deer's silhouette; there is no silhouette at this scale. Nothing here is modelled
// as the animal it is. Every one of these ten is one of three things instead:
//
//   A GROUP      - a drift of pale specks over a meadow reads as butterflies. No single box in it is
//                  a butterfly and none of them needs to be. What you read is the SHAPE of the
//                  cloud, how fast it moves, and the flicker.
//   A MOVEMENT   - an ant trail is a dark line on the ground that MOVES. Freeze it and it is a smear
//                  of dirt; it is the travel along the line that makes it alive.
//   A STRUCTURE  - a spider web is not an animal at all, it is a thing you see strung between two
//                  posts. The beehive, the lamp post and the ant mound are the same: a piece of
//                  geometry that is there at every hour and gives the swarm somewhere to belong.
//
// Each animal below says, in its own comment, WHAT THE PLAYER ACTUALLY SEES. If that sentence cannot
// be written honestly, the animal does not belong in the file - see THE TWO I LEFT OUT at the bottom,
// which is the pond skater and the mayfly, and why.
//
// ----------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES, because a residue is a shared resource and two agents have
// already collided on one here (fauna-herds.js records the panda losing every chunk it asked for).
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 11, and nothing else in city/fauna-*.js
//   uses modulo 11 at all. Swept before choosing: the moduli in use across the other twelve files
//   are 2, 3, 4, 5, 7 and 8 - 9, 11 and 13 were free. Taking one modulus for the whole file and one
//   residue of it per animal means (a) no two of these ten can ever contest a chunk, whatever zones
//   they share, and (b) the next agent has one line to grep rather than ten.
//
//   n%11===1  antTrail      n%11===5  fireflies    n%11===8   grasshoppers
//   n%11===2  dragonflies   n%11===6  locustSwarm  n%11===9   mothCloud
//   n%11===3  spiderWeb     n%11===7  beeSwarm     n%11===10  dungBeetle
//   n%11===4  butterflies
//   (n%11===0 is deliberately left free for whoever comes next.)
//
// WHAT THIS DOES NOT PROTECT AGAINST, and the measured consequence. A chunk on n%11===4 is still
// one chunk in four on n%4===1 and one in four on n%4===3, and those two residues are spoken for
// across most of the country these insects live in: n%4===1 is the deer, the sheep, the cattle, the
// reindeer and the panda, and n%4===3 is the goats, the crows and the wolves. The chain asks all of
// those files BEFORE this one, so they win. That is not a bug and it is not worth guarding against
// with a pile of n%4!== clauses - an insect is not rarer for sharing a field with a cow, it is
// simply somewhere else. What it does mean is that the counts below are the counts you get, and
// they were measured rather than predicted. Seed 413, +-26 chunks, after the rest of the chain has
// taken what it wants: see the per-animal comments.
// ----------------------------------------------------------------------------------------------
//
// EVERY BOX IN THIS FILE GOES THROUGH knocked(), AND HERE IS THE ARGUMENT, because the obvious
// reading is that it should not.
//
// tools/knockdown.mjs lets a fauna file opt out in words, and city/fauna-sky.js and
// city/fauna-volcanic.js both take that exit: a bat eight metres up and a vulture circling a lava
// field cannot be touched by the tallest vehicle in the game, so a knock-down for them would be code
// that can never run. A BUTTERFLY CANNOT BE HIT EITHER, in the sense that matters: you cannot run
// one over and see it fall. It weighs nothing, there is nothing to topple, and a car that drives
// through a drift of them would in life leave the drift exactly where it was.
//
// So the exit was available and it is not taken, for two reasons.
//
//   1. UNLIKE THE BAT, THESE ARE ALL WITHIN REACH. Nine of the ten are between ground level and
//      about three metres, which is inside the box of the tanker; the dragonflies patrol the margin
//      of the water, which is bank a car can be on, not open water. The bat's exemption is a fact
//      about geometry. There is no equivalent fact here - only a feeling that it would be silly.
//   2. SEVEN OF THE TEN ARE ANCHORED TO SOMETHING A CAR DEMOLISHES. The hive, the lamp post, the
//      ant mound, the web and its posts, the dung ball: those are real objects at knee height, and
//      driving through one and having it stand there untouched is precisely the fault fauna.js
//      calls "the one thing this game must never do". Once the hive topples, the colony over it has
//      to go with it - a hive lying on its side under a swarm hanging in mid-air is worse than
//      either half.
//
// So the whole claim goes down together, anchor and swarm, and it goes down as ONE piece of
// geometry. That also keeps every one of these ten honest against tools/faunanan.mjs, which is the
// check that insists not one box is left standing when the rest of an animal falls - a painter that
// routes its hive through put() and its bees through s.box leaves the bees hanging in the air, and
// every other check in this repository passes on that.
//
// EACH MEMBER HAS ITS OWN knocked() KEY, at its own drawn position, not one key for the swarm. A
// swarm keyed once at its centre would have eight metres of butterflies that a car standing in the
// middle of them does not touch, which is the half-toppled sheep again with more boxes.
//
// NOTHING IN THIS FILE CALLS s.box DIRECTLY, which is why it is not in the register in
// tools/drawn.mjs - that scan looks for the literal `s.box(` and finds nothing here. Same as
// fauna-herds.js, fauna-water.js and six others. Drawing through put() is the reason, not an
// oversight.
//
// ----------------------------------------------------------------------------------------------
// HOW BIG AN INSECT IS DRAWN, WHICH IS THE ONE THING I GOT WRONG FIRST AND ONLY FOUND BY LOOKING.
//
// The first version of this file drew everything at about life size - a butterfly 8 cm across, a
// firefly's flash at 7 cm, the web's silk 2 cm thick. Every check passed. Every claim drew. The
// numbers were perfect and IN THE GAME THERE WAS NOTHING THERE: at the thirty metres you actually
// see a verge from, an 8 cm box is under one pixel, so a drift of twenty butterflies was a drift of
// nothing and the spider web was invisible from any angle at all.
//
// The calibration is already in this repository and I should have read it off the files before
// writing a line. A BAT'S BODY IS 10 CM IN LIFE AND fauna-sky.js DRAWS IT AT 34 CM - three times
// life size - and that is the smallest thing in the game that reads. A pigeon's body (30 cm in
// life) is drawn at 23 cm, i.e. roughly life size, and a pigeon is about as small as a thing can be
// drawn honestly and still be seen.
//
// So the rule this file works to: NOTHING IS DRAWN SMALLER THAN ABOUT 0.2 M IN ITS LARGEST
// DIMENSION, whatever the animal really measures, and the flashing or flickering part of an animal
// is drawn larger still because a thing that changes size is read as a thing that changes
// brightness. That puts a butterfly at four to five times life size and a firefly's flash at nearer
// ten, and it is the right call: this is a game where a person is six boxes. Life-sized insects are
// not realism, they are an empty field.
//
// ----------------------------------------------------------------------------------------------
// THE TWO THAT ANSWER TO THE CLOCK, AND HOW THEY STAY VISIBLE TO A CHECK THAT PINS IT.
//
// The fireflies and the moth cloud are night animals, and a night animal is INVISIBLE to a check
// that builds the world at one hour. tools/faunasplit.mjs is exactly such a check - its world is
// `const g={t:7.3,seed:413,night:0,...}` with no hour in it at all, which every painter here reads
// as one o'clock in the afternoon - and a claim that draws no box in it fails outright. fauna-sky.js
// hit this with the bats and answered it by hanging them in a snag that is drawn at every hour.
//
// SAID LOUDLY, BECAUSE THE BRIEF ASKED FOR IT TO BE: BOTH OF THESE ARE VISIBLE TO faunasplit, AND
// THE WAY THEY ARE VISIBLE IS NOT A TRICK PLAYED ON IT.
//
//   * the moth cloud's LAMP POST is drawn at every hour of the day. It is an unlit lamp on a verge
//     at one in the afternoon and a lit one with a blizzard of moths under it at midnight, which is
//     what a lamp on a verge actually does.
//   * the fireflies are BEETLES, and a firefly beetle spends the day sitting in the grass. Six of
//     them are drawn on grass stems at every hour. By day they are six dark specks nobody will ever
//     notice, and that is said here rather than dressed up: the thing worth driving out to see only
//     happens after dark.
//
// And tools/nightlife.mjs - the check that does sweep all 24 hours - asks a harder question that
// this file is built to answer rather than dodge: no claim may be in the world for fewer than four
// hours of the twenty-four. Both of these draw at all 24 (the lamp, the resting beetles) and have
// their real selves out for about nine, from dusk to dawn. Measured, not asserted: the hour table
// nightlife.mjs prints is where to look.
// ----------------------------------------------------------------------------------------------
import {DESERTS,MEDS} from './world.js'

// How far into the night it is, 0 to 1, off the hour alone - the same shape as fauna-sky.js's
// `emerge`, and deliberately built on city/sky.js's own numbers (its `night` rises from 19.2, is
// full at 20.6, and falls from 5 to 6.6). Insects are LATER than the bats at both ends: a bat is out
// while there is still light in the west, where a firefly needs it properly dark to be seen at all.
const nightly=h=>h>=20.6||h<4.4?1:h>=19.5?(h-19.5)/1.1:h<5.6?1-(h-4.4)/1.2:0
const clamp=v=>v<0?0:v>1?1:v
// abs(sin) with a flat bottom: what a wingbeat looks like when you cannot see the wing, only the
// flicker of something catching the light twice a beat.
const flick=p=>Math.abs(Math.sin(p))

// ---------------------------------------------------------------- where they are
//
// The flag policy, once, for all ten. Off the military ground, off both highway corridors and off a
// trail: a swarm over six lanes of motorway reads as a rendering fault, not as wildlife.
//
// NOT off b.over, and that is a measured decision rather than a lazy one. On the north coast and
// through the wooded valleys the scenic road's lines are set on EVERY chunk of the zone - Fernwood,
// Cathedral Woods, Redwood Hollow, Lupine Valley and Amber Falls are 100% `over` in seed 413 - so a
// predicate that excluded it would delete five of the eight woodland zones outright and the webs and
// the fireflies would be measurably rarer for no reason anyone could see. fauna-water.js reaches the
// same conclusion about the heron for the same reason, and that is the precedent being followed.
const ok=b=>!b.mil&&!b.hw&&!b.hw2&&!b.trail

// MEADOW: open ground with flowers in it. The butterflies and the bees want the same four zones and
// get them, because they are on different residues of 11 and so never contest a chunk.
//   'Fields'        medieval arable, and the flowery headland round it
//   'Orchards'      the starting region's fruit slopes - the one of these a player meets in the
//                   first five minutes of a new world
//   'Tulip fields'  the one zone in the game that is nothing BUT flowers
//   'The Heights'   114 chunks of hillside right beside the start, and the emptiest big zone in the
//                   near world: of its 114 only four have an animal of any kind in them
//   'Lupine Valley' a valley named after a flower
// Left out, and why - this is the part worth copying, not the box lists:
//   'Village', 'Castle'  the webs below have them, and one insect to a place reads better than two
//   'Polder farm'        dairy pasture is grazed flat; a butterfly meadow is the bit that is not
//   'Tea village'        the bamboo biome has its own two animals and a tone of its own
//   'Lollipop forest'    the gummy bears have the candy, and a white speck in a pink wood is a hole
const MEADOW=['Fields','Orchards','Tulip fields','The Heights','Lupine Valley']
const meadowy=b=>MEADOW.includes(b.zone)&&ok(b)
const butterflies=(b,n)=>meadowy(b)&&n%11===4
const beeSwarm=(b,n)=>meadowy(b)&&n%11===7

// DRY: bare, hot, open ground. The ants, the locusts and the dung beetle share it, again on
// different residues. DESERTS is the whole desert family; 'Dry lake' is 54 chunks of it in the near
// world and is where all three of these will actually be met.
//   'Western town' is a town and stays in, because an ant trail across a dusty street is exactly
//   right and nothing else in this file is urban. THE OASIS IS THE ARGUMENT FOR THIS WHOLE FILE
//   TAKING A MODULUS OF ITS OWN: all five residues of modulo 5 are already spoken for in that one
//   zone - the camels on 2, the coyote on 1, the roadrunner on 3, the jackrabbit on 4, the heron on
//   0 and the swan on 3 - so an eleventh animal arriving there on a residue of 5 would have drawn
//   in none of it and nobody would have seen the loss. On a residue of 11 the locusts get 6 oasis
//   chunks out of 204 in the +-60 sweep, measured.
const DRY=z=>DESERTS.includes(z)
const dusty=b=>(DRY(b.zone)||b.zone==='Dry lake'||b.zone==='The Heights')&&ok(b)
const antTrail=(b,n)=>(dusty(b)||meadowy(b))&&n%11===1
const locustSwarm=(b,n)=>DRY(b.zone)&&ok(b)&&n%11===6
const dungBeetle=(b,n)=>dusty(b)&&n%11===10
// Grasshoppers want dry GRASS, which is the overlap of the two above - a verge in high summer.
const grasshoppers=(b,n)=>(dusty(b)||meadowy(b))&&n%11===8

// WOODED: somewhere with standing timber to string a web between and damp shade to glow in.
//   'Oak wood', 'Cathedral Woods', 'Redwood Hollow', 'Fernwood', 'Pine forest'  the woods
//   'Village', 'Castle'   a web belongs in the corner of a gate as much as in a wood
//   'Lupine Valley'       in for the fireflies, which want damp ground, not only trees
// Left out: the bamboo zones (their own biome, their own two animals) and every snow zone - there
// are no fireflies and no orb webs in a frozen pine wood, and a swarm over snow is wrong in a way
// you feel before you can say why. fauna-sky.js leaves the bats out of the snow for the same reason.
const WOOD=['Oak wood','Cathedral Woods','Redwood Hollow','Fernwood','Pine forest','Lupine Valley']
const wooded=b=>(WOOD.includes(b.zone)||b.zone==='Village'||b.zone==='Castle')&&ok(b)
const spiderWeb=(b,n)=>wooded(b)&&n%11===3
// Fireflies want the EDGE: damp meadow, wood edge, orchard grass. Both lists, because the thing a
// firefly meadow needs is long grass and shade, and the two zone sets have one each.
const fireflies=(b,n)=>(wooded(b)||meadowy(b))&&n%11===5
// The lamp is a ROADSIDE thing - it stands on a verge, so it wants the zones a road runs through
// out of town rather than the middle of a wood.
const LAMPY=['Pine forest','The Heights','Orchards','Fields','Village']
const mothCloud=(b,n)=>LAMPY.includes(b.zone)&&ok(b)&&n%11===9

// FRESHWATER, for the dragonflies. The same list fauna-water.js uses for the heron and the swan, and
// for the same reason: it is every zone in the world that holds standing or slow fresh water. Note
// b.lake is NOT excluded - a lake chunk is the point - and 'Amber Falls' is named here knowing it
// will never produce one, exactly as fauna-water.js names it: that zone has no surface()==='water'
// anywhere in it at all, its cascade is scenery, and the water test below is what decides.
const FRESH=['Lake','Alder Lake','Grand canal','Glasswater Falls','Amber Falls','River',
 'Chocolate river','Oasis']
const dragonflies=(b,n)=>FRESH.includes(b.zone)&&ok(b)&&n%11===2

// WHERE THE WATER'S EDGE IS, cached on the chunk so this runs once per stream and not once a frame.
//
// Lifted in shape from fauna-water.js's heronAt and for the reason that file records: the bank is
// NOT at the chunk boundary (a lake holds its beach 13 m inside its block, the canal's channel is
// 18 m down the middle of 48, the oasis is a pond of radius 11 in the middle of the chunk), so it
// has to be found by asking. Dragonflies hold station over the MARGIN rather than out in the middle
// - which is both where they really are and the only place a player on a lakeside road is close
// enough to see one. `false` is a real answer and is cached too.
// WHERE THE SOFT GROUND IS, cached on the chunk, and the reason this function exists.
//
// FOUND BY LOOKING, NOT BY A CHECK, AND NOTHING HERE COULD HAVE CAUGHT IT. The first version of
// this file put every group at a fixed offset from the chunk's near edge - `x+side*15, y+22` and
// the like, which is what the other fauna files do. Driven to in the game at midnight, the
// fireflies of The Heights were hanging over four lanes of dual carriageway and their resting
// beetles were standing on the white line, because that offset lands wherever it lands and half of
// a hillside chunk in this world is tarmac. It looked like litter. Every check in this repository
// was green: faunasplit counts boxes, nightlife counts hours, knockdown reads the source, and not
// one of them knows what is underneath an animal.
//
// So: ask. `g.world.surface(x,y)` is the same question fauna-water.js asks to find the heron its
// bank, and it answers 'road', 'bridge', 'stone', 'gravel', 'water', 'grass', 'sand', 'snow',
// 'mud' and a dozen more. Fourteen candidates off the chunk hash, the first one standing on
// something that grows is where the group goes, and the answer is kept on the chunk so this runs
// once per stream rather than once per frame.
//
// An ALLOWLIST and not a denylist, deliberately: there are five natural surfaces and twenty made
// ones, the made list grows every time somebody adds a landmark, and a denylist that falls behind
// puts insects on a racetrack. If a chunk has no soft ground anywhere in it - all road, all water,
// all stone - the answer is `false` and the painter draws NOTHING there, which is right. There are
// no butterflies in a car park.
const SOFT=['grass','sand','snow','mud']
function softAt(g,b,n){
 if(b.bugSoft!==undefined)return b.bugSoft
 b.bugSoft=false
 // no world to ask (a stub harness): the middle of the chunk, so a check is never silently empty
 if(!g.world?.surface){b.bugSoft={a:b.x+24,v:b.y+24};return b.bugSoft}
 for(let k=0;k<14;k++){
  const a=b.x+7+((n*11+k*29)%34), v=b.y+7+((n*17+k*41)%34)
  if(!SOFT.includes(g.world.surface(a,v)))continue
  b.bugSoft={a,v}
  return b.bugSoft
 }
 return b.bugSoft
}

const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]
function marginAt(g,b,n){
 if(b.bugMargin!==undefined)return b.bugMargin
 b.bugMargin=false
 if(!g.world?.surface)return false
 for(let k=0;k<10;k++){
  const a=b.x+4+((n*7+k*37)%40), v=b.y+4+((n*13+k*23)%40)
  if(g.world.surface(a,v)!=='water')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=6;m++){
    if(g.world.surface(a+dx*m*.6,v+dy*m*.6)==='water')continue
    const back=m-1
    b.bugMargin={a:a+dx*back*.6, v:v+dy*back*.6, dx, dy}
    return b.bugMargin
   }
  }
 }
 return b.bugMargin
}

// ---------------------------------------------------------------- the colours
//
// Pale against green and dark against sand, because at this size CONTRAST is the only thing that
// carries. A brown butterfly over a brown field is nothing at all, however well drawn.
const WHITEWING=0xf6f3e6, BRIMSTONE=0xf0cf5e, TORTOISE=0xd9743a
const BEE=0xd8a62a, BEEDARK=0x3a2f1c, HIVE=0xeee9db, HIVEBOX=0xd8d2c1, STAND=0x6f6251
const DRAGON=0x3cc0a8, DRAGONTAIL=0x2a8f9e, GAUZE=0xd4e9ec
const MOTH=0xded8c6, LAMP=0x565c60, LIT=0xfff2c4, DULL=0x74797c, ARM=0x4a5054
const SPARK=0xfff59c, EMBER=0xd8c45a, BEETLEDAY=0x4e3c2a, STEM=0x6d7a44
const ANT=0x201a16, MOUND=0x7d6c52, MOUNDTOP=0x92805f
const HOPPER=0x7f9442, HOPPERDRY=0xb0a04e
const SILK=0xe2e9ea, POST=0x6b5a46, SPIDER=0x2b2520
const LOCUST=0xa0813f, LOCUSTPALE=0xc4a661
const BALL=0x6b5b43, DUNG=0x191616

// CLAIMS: butterflies beeSwarm dragonflies mothCloud fireflies antTrail grasshoppers spiderWeb locustSwarm dungBeetle
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - tools/faunasplit.mjs counts per claim, and
// a boolean cannot tell it whether a claim ever actually put a box anywhere.
export function insectsFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 const hour=g.hour??((g.night||0)>=.5?23:13)
 const thin=!!s.sky?.reduce                       // half the swarm on the low detail setting
 // one helper, because every one of the ten wants the same thing: this member's own put, keyed to
 // this member's own position, so a car in the middle of a swarm takes down the part it is in.
 const at=(key,a,v)=>knocked(s,g,b.id+'/'+key,a,v,G(g.seed,a,v))||plain
 // WHERE IN THE CHUNK. Every group in this file is anchored to soft ground rather than to a fixed
 // offset - see softAt above for what that cost before it was there. The dragonflies are the one
 // exception and want the water's edge instead, so they ask marginAt for themselves.
 // The dragonflies want the WATER'S edge, not dry soft ground, so they skip this and ask marginAt
 // for themselves. They are given the chunk's middle here rather than `true` so that sx and sy are
 // always real numbers: a branch that silently reads `undefined` and draws every box at NaN is the
 // exact failure tools/faunanan.mjs exists for, and leaving a live undefined in scope to be picked
 // up by the next person editing this painter is how that happens.
 const soft=dragonflies(b,n)?{a:b.x+24,v:b.y+24}:softAt(g,b,n)
 if(!soft)return false                            // a chunk that is all road, water or stone
 const sx=soft.a, sy=soft.v

 if(butterflies(b,n)){
  // WHAT THE PLAYER SEES: a loose drift of twenty pale specks over a flowery field, a metre to three
  // metres up, wandering rather than flying anywhere, each one flickering as its wings catch the
  // light. You read the drift and the flicker; you never read a butterfly, and you are not meant to.
  //
  // ONE BOX EACH, and the wingbeat is the box's WIDTH rather than a pair of wings. A butterfly seen
  // from thirty metres is a white flake that keeps vanishing and coming back, which is exactly what
  // a box whose width swings between 6 and 22 centimetres does. Two wing boxes apiece would be forty
  // boxes to say the same thing worse.
  // MEASURED, seed 413, +-26 (2,809 chunks), after the rest of the chain has taken what it wants:
  // 6 chunks - The Heights 4, Fields 2 - at 20 boxes each. The thinnest of the ten and it is simple
  // bad luck rather than a design fault: of the 228 meadow chunks in this window only 14 land on
  // residue 4 where residue 7 (the bees) gets 25, and n%11 is uniform over the window as a whole
  // (230 to 274 across the eleven). Left alone rather than tuned - 6 is above the median rarity of
  // the claims already in this chain (panda 1, caravan 2, crows 2, reindeer 2, coyote 3, fox 3).
  const many=thin?11:20
  for(let i=0;i<many;i++){
   // Each on its own slow wander - two sines of different period, which never repeats visibly and
   // costs nothing. The drift is 14 m across, because a tight ball reads as bees and a loose spread
   // reads as butterflies, and that difference is the only thing telling these two apart at speed.
   const sp=.26+((i*7)%5)*.05
   const a=sx-7+((i*13)%15)+Math.sin(t*sp+i*2.1)*2.4
   const v=sy-13+((i*11)%26)+Math.cos(t*sp*.83+i*1.7)*2.6
   const put=at('fly'+i,a,v)
   const down=put!==plain
   // the bob is the flight: they do not hold a height, they rise and sink over it
   const z=G(g.seed,a,v)+(down?.1:1.1+((i*5)%4)*.52+Math.sin(t*1.7+i*2.6)*.44)
   // 0.14 m to 0.44 m across as the wings go - four to five times life size, per the scale note at
   // the top. At 8 cm this was invisible; this is a white flake you can pick out at thirty metres.
   const w=.14+flick(t*7.5+i*1.9)*.3            // the flicker, which IS the animal
   const col=i%7===3?BRIMSTONE:i%11===5?TORTOISE:WHITEWING
   put(a,v,z,w,.24,.07,col)
  }
 }else if(beeSwarm(b,n)){
  // WHAT THE PLAYER SEES: two white hive boxes standing at the edge of a field, with a tight amber
  // haze boiling over them about a metre and a half across. The hives are what you see first and
  // from furthest away - they are the only white right angles in a green field - and the haze over
  // them is what tells you they are live hives and not two crates somebody left.
  //
  // THE HIVE IS THE WHOLE POINT. A bee swarm with nothing under it is a smudge; a swarm round a hive
  // is a beekeeper's field. The tightness is the other half: the bee ball is 1.6 m across where the
  // butterfly drift is 14, and that is deliberately the contrast between the two.
  // MEASURED, +-26: 19 chunks - Orchards 6, The Heights 5, Fields 3, Tulip fields 3, Lupine Valley 2
  // - at 32 boxes each.
  const hx=sx, hy=sy
  for(let k=0;k<2;k++){
   const a=hx+k*1.9, v=hy, h=G(g.seed,a,v)
   const put=at('hive'+k,a,v)
   put(a,v,h+.12,.78,.6,.24,STAND)                   // the stand it sits on, off the wet grass
   put(a,v,h+.46,.72,.56,.44,HIVE)                   // the brood box
   put(a,v,h+.8,.72,.56,.24,HIVEBOX)                 // a super on top of it
   put(a,v,h+.95,.8,.64,.07,HIVE)                    // and the lid, which overhangs
  }
  const many=thin?12:24
  for(let i=0;i<many;i++){
   // A ball, not a drift: a short radius, half of them going round the other way, and a fast churn.
   // A bee is about the same size as a butterfly and must not read as one, so everything here is the
   // opposite - tight, quick, amber, and over a fixed point rather than wandering.
   const r=.45+((i*7)%4)*.38, dir=(i%2)?1:-1
   const ang=t*(1.9+(i%5)*.5)*dir+i*2.09
   const a=hx+.95+Math.cos(ang)*r, v=hy+Math.sin(ang)*r*.8
   const put=at('bee'+i,a,v)
   const down=put!==plain
   const z=G(g.seed,a,v)+(down?.08:1.05+((i*3)%5)*.26+Math.sin(t*4.1+i*1.3)*.3)
   put(a,v,z,.13,.15,.11,i%4===1?BEEDARK:BEE)
  }
 }else if(dragonflies(b,n)){
  // WHAT THE PLAYER SEES: six hard little darts of blue-green holding dead still over the edge of
  // the water, then crossing two metres in a blink and stopping dead again. The STOP is the animal.
  // Nothing else in this game hangs motionless in mid-air and then teleports, and that is what makes
  // a dragonfly read at a distance where you cannot see it has wings.
  // MEASURED, +-26: 14 chunks - Lake 13, Chocolate river 1 - at 18 boxes each. The Oasis and
  // Glasswater Falls are in the zone list and produced none here: the water test below is what
  // decides, and in this window it found no bank in them it could stand a dragonfly on.
  const m=marginAt(g,b,n)
  if(!m)return false                                 // water with no bank in it - nowhere to patrol
  const many=thin?4:6
  for(let i=0;i<many;i++){
   // hover, dash, hover. `leg` is which hop of the patrol it is on and `ph` how far through; the
   // position eases hard so most of the time is spent stopped, which is the whole effect.
   const beat=2.1+((i*7)%4)*.55
   const leg=Math.floor(t/beat+i*1.7), ph=(t/beat+i*1.7)%1
   const ease=ph<.72?0:(ph-.72)/.28
   const jump=ease*ease*(3-2*ease)                   // smoothstep: still, then gone
   const from=[(leg*37+i*53)%9-4,(leg*29+i*41)%9-4]
   const to=[((leg+1)*37+i*53)%9-4,((leg+1)*29+i*41)%9-4]
   const a=m.a-m.dx*1.2+from[0]+(to[0]-from[0])*jump
   const v=m.v-m.dy*1.2+from[1]+(to[1]-from[1])*jump
   const put=at('dragon'+i,a,v)
   const down=put!==plain
   const z=G(g.seed,a,v)+(down?.08:.75+((i*5)%3)*.35)
   // The body is LONG - that is the one piece of silhouette a dragonfly has that nothing else here
   // does, and it is worth a box of its own even at this size.
   put(a,v,z,.1,.55,.09,DRAGON)
   put(a,v-.36,z,.08,.34,.07,DRAGONTAIL)             // the tail, out behind
   // Wings as one flat plate across the body, flickering: four wings is a lie you cannot see anyway.
   put(a,v+.03,z+.06,.46+flick(t*16+i*1.4)*.22,.18,.03,GAUZE)
  }
 }else if(mothCloud(b,n)){
  // WHAT THE PLAYER SEES: a lamp on the verge. At one in the afternoon that is all it is - a grey
  // post with a dark head, which is honest, because that is all a lamp is at one in the afternoon.
  // After dark the head is lit warm white and there is a blizzard of twenty pale specks churning in
  // a tight ball immediately under it, and nowhere else. The cloud exists only where the light is.
  //
  // THE CONE IS NOT DRAWN AND CANNOT BE. s.box is opaque geometry with no transparency, so there is
  // no way to put a visible shaft of light in the air; what stands in for it is that the moths are
  // packed into a 1.3 m ball directly beneath the head and there are none at all a metre away. That
  // reads as "they are in the light" without a cone, and it is the best this renderer can do.
  // MEASURED, +-26: 31 chunks - Pine forest 12, The Heights 10, Fields 6, Orchards 2, Village 1.
  // 3 boxes at one in the afternoon (the bare lamp, which is what keeps the claim visible to
  // faunasplit) and 23 at eleven at night.
  const px=sx, py=sy
  const gh=G(g.seed,px,py)
  const on=clamp(nightly(hour+(n%5)*.04))            // per lamp, so a road of them is not one switch
  const put=at('lamp',px,py)
  put(px,py,gh+2.3,.2,.2,4.6,LAMP)                   // the post, drawn at EVERY hour
  put(px,py+.34,gh+4.5,.14,.72,.14,ARM)              // the arm reaching over the verge
  put(px,py+.66,gh+4.38,.3,.42,.16,on>.35?LIT:DULL)  // the head: lit, or a dark lump by day
  const many=on<=.02?0:(thin?10:20)
  for(let i=0;i<many;i++){
   // Round and round and up and down under the head, fast and jittery. A moth at a lamp does not
   // circle it smoothly - it batters at it - so the radius itself pulses rather than the angle only.
   const dir=(i%2)?1:-1
   const ang=t*(2.4+(i%6)*.4)*dir+i*2.09
   const r=(.2+((i*7)%4)*.26)*(.7+flick(t*3.1+i)*.5)
   const a=px+.66*0+Math.cos(ang)*r, v=py+.66+Math.sin(ang)*r
   const put2=at('moth'+i,a,v)
   const down=put2!==plain
   const z=gh+(down?.07:3.5+((i*5)%5)*.22+Math.sin(t*5.3+i*1.9)*.26)
   // they fade in as the lamp comes on rather than appearing at once
   const w=(.14+flick(t*11+i*2.3)*.18)*(.4+on*.6)
   put2(a,v,z,w,.17,.09,MOTH)
  }
 }else if(fireflies(b,n)){
  // WHAT THE PLAYER SEES: after dark, two dozen warm yellow POINTS OF LIGHT hanging in the black over
  // a field, each one blinking on for about a second and then gone, so the pattern is never the same
  // twice and your eye keeps being pulled to a new one. This is the only thing in the game that is a
  // light in the dark rather than a lit object, and it is the reason this file was worth writing.
  //
  // WHY IT WORKS AT ALL, WHICH IS WORTH WRITING DOWN BECAUSE IT IS NOT OBVIOUS: everything drawn
  // through s.box goes into one InstancedMesh with a plain MeshBasicMaterial (city/streets.js
  // Streets), which is NOT lit and is NOT darkened at night. A warm yellow box keeps its full colour
  // at midnight while the terrain and the buildings round it go dark. So a bright box at night is
  // effectively free emissive, and that is what makes a firefly a point of light rather than a pale
  // speck. Nothing else in this repository takes advantage of that; the bats use the same mesh to be
  // a black silhouette, which is the same fact read the other way round.
  //
  // BY DAY: six dark beetles on grass stems. Said plainly rather than dressed up - by day this is six
  // specks nobody will notice, and the thing worth seeing happens after dark. They are drawn at every
  // hour so tools/faunasplit.mjs, which pins the clock at one in the afternoon, can see the claim at
  // all. See the note at the top of the file.
  // MEASURED, +-26: 41 chunks - The Heights 11, Fernwood 10, Pine forest 7, Cathedral Woods 4,
  // Fields 2, Orchards 2, Redwood Hollow 2, Tulip fields 2, Oak wood 1. 12 boxes by day (the six
  // resting beetles on their stems) and 22 at night. The commonest of the ten, which is right: this
  // is the one worth driving out after dark to find. (42 before softAt above was added; the one
  // chunk it lost had no soft ground anywhere in it, which is the rule working rather than failing.)
  const out=clamp(nightly(hour+(n%9)*.03))
  for(let i=0;i<6;i++){
   // the day shift: resting on a stem, in the grass, where a car can reach them
   const a=sx-5+((i*11)%11), v=sy-8+((i*7)%17)
   const put=at('rest'+i,a,v)
   const h=G(g.seed,a,v)
   put(a,v,h+.25,.05,.05,.5,STEM)                    // the stem it is sitting on
   put(a,v,h+.54,.12,.16,.09,i%3===0&&out>.5?EMBER:BEETLEDAY)
  }
  const many=out<=.02?0:(thin?14:26)
  for(let i=0;i<many;i++){
   // THE BLINK. Each one has its own period and its own place in it, and is drawn ONLY while lit -
   // a firefly you can see between flashes is a glow-worm. The gate is a function of t and i only,
   // never of whether the thing has been hit, because a painter that draws a different NUMBER of
   // boxes when it is knocked over cannot be compared with itself standing (tools/faunanan.mjs).
   const period=1.5+((i*7)%6)*.42
   const ph=(t/period+((i*37)%100)/100)%1
   if(ph>.34)continue                                // dark: most of the time
   const lit=Math.sin(ph/.34*Math.PI)                // up and down over the flash, not a hard square
   // Low and slow. A firefly works the top of the grass, not the treetops: 0.4 m to 2.4 m, which is
   // also where you are looking from a car.
   const sp=.17+((i*5)%4)*.05
   const a=sx-9+((i*13)%19)+Math.sin(t*sp+i*2.3)*1.5
   const v=sy-16+((i*17)%32)+Math.cos(t*sp*.78+i*1.1)*1.5
   const put=at('glow'+i,a,v)
   const down=put!==plain
   const z=G(g.seed,a,v)+(down?.06:.4+((i*3)%5)*.5+Math.sin(t*.9+i)*.24)
   // the box grows as well as brightening, because a point of light that gets bigger reads as
   // getting brighter in a renderer that has no bloom
   // 0.20 m dark-ish up to 0.42 m at the top of the flash. Nearer ten times life size, and the most
   // exaggerated thing in the file on purpose: a real firefly's glow blooms far wider than the
   // beetle, and this renderer has no bloom, so the box has to do it.
   const w=.2+lit*.22
   put(a,v,z,w,w,w*.8,lit>.45?SPARK:EMBER)
  }
 }else if(antTrail(b,n)){
  // WHAT THE PLAYER SEES: a dark line on the ground, about eight metres long, THAT MOVES. Not ants -
  // you will never see an ant - a thin dark seam across the dirt with a visible travel along it, and
  // a low mound of fresh earth at one end. Freeze it and it is a smear; it is the motion that makes
  // it. Two files running opposite ways, which is why the seam shimmers rather than slides.
  //
  // This is the clearest case in the file of the group being the animal. Thirteen boxes a file at
  // four centimetres each, spaced so they nearly touch - the gaps are what keeps it reading as
  // separate things rather than as a drawn line.
  // MEASURED, +-26: 14 chunks - The Heights 4, Dry lake 4, Fields 3, Lupine Valley 2, Western town 1
  // - at 35 boxes each.
  const mx=sx, my=sy-5
  const mh=G(g.seed,mx,my)
  const put=at('mound',mx,my)
  put(mx,my,mh+.1,1.5,1.3,.2,MOUND)                  // the nest mound, which a car churns flat
  put(mx,my,mh+.24,.9,.8,.1,MOUNDTOP)
  put(mx,my,mh+.3,.22,.22,.06,ANT)                   // the hole in the top of it
  // THE SPACING IS THE WHOLE DESIGN, and the first version had it wrong. Thirteen ants spread over
  // 8 m is one every 60 cm, and driven to in the game at twenty metres - through the groundcover
  // this world plants on every verge - there was a mound sitting on the grass with NO TRAIL ATTACHED
  // TO IT AT ALL. The ants were drawn, the check counted them, and the line they were supposed to
  // make did not exist.
  //
  // So: SIXTEEN a file, each 18 by 26 cm, over 6 m. That is one every 37 cm with a 26 cm body, so
  // they very nearly touch, and the two files together make a dark band about 70 cm wide and 6 m
  // long running out of the mound. A band that size on green grass reads at speed; the individual
  // ants do not and never could, which is the point - you are meant to see the SEAM, and see that
  // it is moving.
  const many=thin?9:16
  for(let k=0;k<2;k++)for(let i=0;i<many;i++){
   // The two files run in opposite directions along the same line, which is what a real trail does
   // and is also the only way a line of identical specks reads as traffic rather than as a dash.
   const dir=k?-1:1
   const ph=((t*.42*dir+i/many+k*.5)%1+1)%1
   const a=mx+.26*(k?1:-1)+(ph-.5)*.4
   const v=my+1.2+ph*6
   const put2=at('ant'+k+'_'+i,a,v)
   const down=put2!==plain
   // clear of the ground rather than in it: a box at exactly ground height z-fights with the terrain
   const h=G(g.seed,a,v)+(down?.04:.07)
   put2(a,v,h,.18,.26,.09,ANT)
  }
 }else if(grasshoppers(b,n)){
  // WHAT THE PLAYER SEES: dry grass with things PINGING out of it. Nine sit still and invisible; what
  // you see is the two or three that are in the air at any moment, each on a flat fast arc half a
  // metre up and a metre and a half along, landing and gone. The arc is the animal - a grasshopper
  // at rest is a blade of grass and nothing will make it otherwise, so everything is spent on the
  // jump.
  // MEASURED, +-26: 12 chunks - Orchards 6, The Heights 3, Fields 1, Lupine Valley 1, Dry lake 1 -
  // at 18 boxes each.
  const many=thin?6:9
  for(let i=0;i<many;i++){
   // Each has its own cycle: mostly sitting, a short hop, then sitting again somewhere new. `hopAt`
   // is when in the cycle it goes, so they never all jump together, which would read as a glitch.
   const period=3.4+((i*7)%6)*.7
   const ph=((t+((i*53)%100)/100*period)%period)/period
   const air=ph<.17?ph/.17:0                          // the fraction of the hop it is through
   const base=[sx-8+((i*13)%17), sy-12+((i*11)%24)]
   const lands=[(i*29)%3-1,(i*23)%3-1]
   const a=base[0]+lands[0]*1.5*air, v=base[1]+lands[1]*1.5*air
   const put=at('hop'+i,a,v)
   const down=put!==plain
   // a flat parabola: fast up, fast down, never more than half a metre
   const lift=down?0:air>0?Math.sin(air*Math.PI)*.5:0
   const h=G(g.seed,a,v)+lift
   const col=i%3===0?HOPPERDRY:HOPPER
   put(a,v,h+.1,.12,.34,.12,col)                      // the body, lying along its own length
   // the back legs, which stick up above the body and are the only bit of a grasshopper you would
   // ever recognise - drawn always, because the box count must not change when it is knocked over
   put(a,v-.1,h+.19,.2,.12,.15,col)
  }
 }else if(spiderWeb(b,n)){
  // WHAT THE PLAYER SEES: a pale geometric disc strung in the gap between two posts, about a metre
  // across, catching the light. THIS IS NOT AN ANIMAL AND IT IS NOT MEANT TO READ AS ONE. It is a
  // structure, like a gate or a sign, and that is exactly why it works where a spider would not: a
  // spider is five millimetres and will never be visible, and a web is a metre of bright regular
  // pattern in a place that has no other regular pattern in it. The one living thing is the dark
  // dot at the hub, which twitches.
  //
  // The whole thing shivers on a slow sine, because a web that is perfectly still is a fence panel.
  // MEASURED, +-26: 30 chunks - Pine forest 13, Fernwood 9, Lupine Valley 3, Redwood Hollow 2,
  // Cathedral Woods 2, Oak wood 1 - at 13 boxes each (two posts, two squares, a cross, a spider).
  const cx=sx, cy=sy
  const gh=G(g.seed,cx,cy)
  const shiver=Math.sin(t*1.6+n%7)*.012
  // ONE yaw for the posts and the web both, so the web really is strung in the gap between them
  // rather than across it. Off the chunk hash, so each web hangs at its own angle in its own wood.
  const yaw=(n%5)*.45
  const ux=Math.cos(yaw), uy=Math.sin(yaw)            // along the web's face
  const hubz=gh+1.18
  for(const d of [-1,1]){
   const a=cx+ux*d*1.05, v=cy+uy*d*1.05
   const put=at('post'+(d>0?1:0),a,v)
   put(a,v,gh+.85,.16,.16,1.7,POST)                   // the two posts it is strung between
  }
  // THE WEB STANDS UP. The first version of this drew it with eight boxes rotated by yaw about the
  // hub, which makes a wheel LYING FLAT - a cartwheel on a table 1.2 m up between two posts. Seen
  // from a car that is a disc edge-on, which is to say a line, which is to say nothing. An orb web
  // is vertical and it has to be built vertical.
  //
  // s.box has no pitch or roll - its eighth argument is a yaw about the vertical axis only (derived
  // in fauna-sky.js) - so a DIAGONAL spoke in a vertical plane cannot be drawn at all. What can be
  // drawn in a vertical plane is a horizontal bar (w across, h thin) at any yaw, and a vertical bar
  // (w thin, h tall). So the web is concentric SQUARES with a cross through them rather than rings
  // with spokes: two squares, one inside the other, and a bar each way through the middle.
  //
  // That is not a compromise I am apologising for. This is a game built out of cubes; a pale
  // regular lattice strung in a gap between two posts reads as a web precisely because it is the
  // only regular lattice in a wood, and whether its rings are round or square is not a thing you
  // can see at any speed. What matters is that it is UPRIGHT, PALE and BIG ENOUGH - 1.7 m across,
  // with silk 5 cm thick, because 2 cm silk is a third of a pixel and simply is not there.
  const webPut=at('web',cx,cy)
  for(const r of [.42,.84]){
   // the top and bottom bars of this square, and its two sides
   for(const d of [-1,1]){
    webPut(cx,cy,hubz+d*r+shiver,r*2,.05,.05,SILK,yaw)                     // horizontal
    webPut(cx+ux*d*r,cy+uy*d*r,hubz+shiver,.05,.05,r*2,SILK,yaw)           // vertical
   }
  }
  // and the cross through the middle, which is what makes it a web rather than a window
  webPut(cx,cy,hubz+shiver,1.7,.05,.05,SILK,yaw)
  webPut(cx,cy,hubz+shiver,.05,.05,1.7,SILK,yaw)
  const sp=at('spider',cx,cy)
  // the spider at the hub, twitching - it sits head down and shifts a few millimetres
  sp(cx,cy+Math.sin(t*2.3)*.02,hubz+shiver,.2,.2,.15,SPIDER)
 }else if(locustSwarm(b,n)){
  // WHAT THE PLAYER SEES: a low brown haze moving across the sand, thirty-odd specks in a wall about
  // eighteen metres wide and two metres deep, all travelling the same way at the same speed. Not
  // insects - a shimmer with a direction to it, like blown chaff that is going somewhere. The thing
  // that makes it a swarm rather than a dust cloud is that every member moves in the SAME direction:
  // the butterflies above wander and the bees churn, and this crosses.
  // MEASURED: 1 chunk in +-26 (Dry lake), which says more about the window than about the swarm -
  // seed 413 has no Dune sea, no Pyramids and no Canyon within 26 chunks of the origin, and its
  // whole near desert is 69 chunks. Swept out to +-60, where the desert actually is: 1,398 desert
  // chunks and 39 swarms in all six desert zones (Western town 12, Dune sea 11, Oasis 6, Pyramids 5,
  // Canyon 3, Dry wash 2), which is one swarm in 36 desert chunks. 34 boxes each.
  const many=thin?18:34
  const dir=(n%2)?1:-1
  for(let i=0;i<many;i++){
   // one shared drift, plus a small private wobble so it is a swarm and not a lattice
   const run=((t*3.4+i*1.37)%46)-23
   const a=sx+dir*run+Math.sin(t*2.6+i*2.1)*.5
   const v=sy-15+((i*13)%30)+Math.cos(t*2.2+i*1.6)*.6
   const put=at('locust'+i,a,v)
   const down=put!==plain
   const z=G(g.seed,a,v)+(down?.07:.6+((i*7)%7)*.34+Math.sin(t*4.4+i)*.2)
   const w=.13+flick(t*12+i*1.7)*.16
   put(a,v,z,w,.24,.11,i%5===2?LOCUSTPALE:LOCUST)
  }
 }else if(dungBeetle(b,n)){
  // WHAT THE PLAYER SEES: a ball. A pale-brown sphere-ish box the size of a grapefruit rolling very
  // slowly across bare ground with a small black thing walking backwards behind it, and the ball is
  // visibly TURNING. The beetle is three centimetres and would be invisible; the ball is the animal,
  // and it is drawn deliberately large and deliberately a different colour from the sand so it reads
  // as an object somebody is moving rather than as a stone.
  //
  // It is also the slowest moving thing in the world at 0.3 m/s, which is its own kind of readable:
  // everything else alive out here bolts.
  // MEASURED, +-26: 9 chunks - The Heights 8, Dry lake 1 - at 4 boxes each, which is the fewest
  // boxes of any claim in this chain and deliberately so: one ball and one beetle is the animal.
  const run=((t*.3+(n%29))%22)-11
  const a=sx, v=sy+run
  const put=at('beetle',a,v)
  const down=put!==plain
  const h=G(g.seed,a,v)
  // the ball, turning: the yaw is the roll, which is the one cue that says this is being pushed
  put(a,v,h+(down?.1:.26),.5,.5,.5,BALL,t*1.1)
  // the beetle behind it, head down, shoving. Its legs work, which at this size is two boxes that
  // rock rather than four that walk.
  const push=Math.sin(t*5.5)*.04
  put(a,v-.5+push,h+.14,.26,.38,.2,DUNG)
  for(const d of [-1,1])
   put(a+d*.18,v-.52+push,h+.07,.1,.28,.12,DUNG)
 }else return false

 return butterflies(b,n)?'butterflies':beeSwarm(b,n)?'beeSwarm':dragonflies(b,n)?'dragonflies'
  :mothCloud(b,n)?'mothCloud':fireflies(b,n)?'fireflies':antTrail(b,n)?'antTrail'
  :grasshoppers(b,n)?'grasshoppers':spiderWeb(b,n)?'spiderWeb'
  :locustSwarm(b,n)?'locustSwarm':'dungBeetle'
}

// ----------------------------------------------------------------------------------------------
// THE TWO I LEFT OUT, AND WHY. The brief offered thirteen and asked for ten, and said it would
// rather have honest refusals than invisible animals. These are the refusals.
//
//   POND SKATERS. Cannot be made to read, and I could not find a way round it. Everything else in
//   this file works because it is a group with a SHAPE, a movement with a DIRECTION, or a structure
//   with an OUTLINE. A pond skater has none of the three: it is a 1 cm dark fleck lying flat ON a
//   flat water surface, seen from a road ten to forty metres away and usually from above. A scatter
//   of dark dots on water does not read as insects - it reads as dirt on the water texture, or as
//   z-fighting where the boxes meet the surface, which is actively worse than nothing because it
//   looks like a BUG. The dimples they stand in cannot be drawn either: there is no way to deform a
//   water surface from here. The dragonflies cover the same water and read, because they are above
//   it against the sky rather than on it against itself.
//
//   MAYFLIES. These WOULD read - a column of specks dancing over a river at dusk is a real and
//   visible thing. They are left out for a different reason: they would be the sixth drifting cloud
//   of pale specks in a file that already has butterflies, bees, moths, fireflies and locusts, and
//   a sixth would add a name to the catalogue without adding anything a player could tell apart. The
//   dung beetle and the spider web went in instead, because each is a different KIND of answer - one
//   object being pushed, and one static structure - and variety of answer is what makes ten of these
//   feel like ten things rather than one thing with ten colours.
// ----------------------------------------------------------------------------------------------
