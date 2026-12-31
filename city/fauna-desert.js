// The desert's own animals - a coyote and a roadrunner (see city/fauna.js for the shape of a fauna
// file, and city/fauna-herds.js for the worked example this one is copied from).
//
// Seven desert zones - Dune sea, Pyramids, Western town, Oasis, Canyon, Dry lake, Dry wash - and the
// only thing alive in any of them was the camel caravan. A caravan is a landmark, not wildlife: it
// plods in a file across a fifth of the sandy chunks and everything else out there is sand, cactus
// and a tumbleweed. The desert reads as empty because it IS empty.
//
// These two are chosen because they read DIFFERENTLY FROM EACH OTHER at the speed you pass them,
// which is the only thing that matters at 40 m/s:
//
//   * the COYOTE is a lean grey dog trotting the shoulder of the road, alone or in a loose pair. Low,
//     long, head carried level, tail carried DOWN - that dropped tail is the one thing that tells a
//     coyote from a dog at any distance, and it is most of what is spent here.
//   * the ROADRUNNER is a fast low bird that SPRINTS IN A STRAIGHT LINE AND STOPS DEAD. Nothing else
//     in this world stops dead. The camels plod, the deer bolt, the cattle stand - a thing that is
//     flat out one second and frozen the next is new, and it is the whole reason for the bird.
//
// WHICH RESIDUE EACH TAKES, AND WHY IT MATTERS. city/fauna-herds.js takes the sandy zones on
// `n%5===2` for its camels. The chain asks herdsFauna first, so anything of mine that overlapped that
// would simply never draw, with nothing anywhere to say so - that is the exact failure
// tools/faunasplit.mjs exists for. So: camels 2, coyote 1, roadrunner 3, and the two free residues
// (0, 4) are left for whoever comes next.
import {DESERTS} from './world.js'

const mod=(v,n)=>(v%n+n)%n
const DESERT=z=>DESERTS.includes(z)
// The same flags the caravan stays off. A desert chunk carries none of them (city/world.js returns a
// bare object for `desert && zone!=='Dry lake'`), but a DRY LAKE chunk is not one of those - it falls
// through to the ordinary rural return and can come back carrying a racetrack in `over`. Which is
// precisely the zone the roadrunner wants, so the guard is not decoration here.
const bare=b=>!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail

// THE TWO ZONE DECISIONS THE BRIEF ASKS ABOUT, both answered on purpose rather than by default.
//
// DRY LAKE - the roadrunner's, and NOT the coyote's. It is the flattest zone in the world (0.0 m of
// relief, city/world.js) with an airstrip down the middle of it, and dead-flat open pan is the one
// place where a straight-line sprint is visible end to end: you see the whole run, the stop, and the
// next run, with nothing in the way of any of it. A coyote gains nothing from that - a coyote reads
// against something, the lip of a wash or the end of a street - so it is left out rather than
// scattered everywhere a predicate happens to accept.
//
// WESTERN TOWN - the coyote's, and NOT the roadrunner's. A lone coyote at the end of the street, past
// the hitching rails and the horses already drawn there, is the picture the zone is for; the camels
// are kept out of town because a caravan up main street is wrong, and a coyote is the opposite of
// that. The bird is kept out for a plainer reason: its sprint lane runs the length of the chunk, and
// Western town is the one desert zone with buildings standing in the middle of it (saloons at local
// v=15 or 33, boardwalks in front) - the bird would sprint through a saloon wall.
const SCRUB=z=>DESERT(z)&&z!=='Dry lake'
const coyote=(b,n)=>SCRUB(b.zone)&&bare(b)&&n%5===1
const OPEN=z=>DESERT(z)&&z!=='Western town'
const roadrunner=(b,n)=>OPEN(b.zone)&&bare(b)&&n%5===3

// THE EMPTY BAND. Every desert generator in city/world.js places its contents from local 9 inwards -
// `spot()=[9+r()*30, 9+r()*30]`, the pyramid and the mesas at 20-35, the saloons at 15 and 33, the
// airstrip at 26. The carriageway edge is 6.85 m out (terrain.js TERRAIN.kerb). So the strip between
// 7 and 9 metres from a chunk edge is the one place in EVERY desert zone that is guaranteed to have
// nothing standing in it, and both of these animals live in it: the coyote trots along it beside the
// near-edge road, the roadrunner sprints up the one beside the side road and crosses the near one.
// That is also why neither needs to know which zone it is in to stay out of the scenery.
const SHOULDER=7.9

// A coyote covers ground at a trot - 3.4 m/s, against the camels' 1.8 and the deer's 2.75, and that
// order is deliberate: a deer bolts across in a burst and a coyote simply keeps going, so the coyote
// is the faster of the two and the one that never looks hurried. And it does it ALONG the road. Every other animal in this
// world moves in y; this one moves in x, and that difference is doing work: a shape travelling
// parallel to you at the edge of the frame for several seconds is read, where one crossing in front
// of you is glimpsed.
// AND IT TROTS THE SHOULDER BOTH WAYS, which is what makes it always there.
//
// This was one lap of 61 m with each animal gated `if(run<1||run>LAP-2)continue`, so at the wrap the
// coyote stopped being drawn and then reappeared at the far end of the chunk - a 0.9 s hole in a
// 17.9 s round for a single animal, and 0.3 s for a pair. A small hole is still a hole, and the hole
// is not the point: what is on the far side of it is a TELEPORT. The animal walks 61 m, blinks out,
// and blinks in 61 m back the way it came. city/fauna-arctic.js's lemmings paid for this lesson -
// "they slide down the hole and come back up instead of blinking in and out" - and there is a second
// cost that only shows up with a car in the picture: knocked() is never asked about an animal that
// is not being drawn, so a coyote hit in the last second of its lap VANISHES MID-TOPPLE (a knock-down
// lasts 4.1 s, city/reactions.js) and the next lap starts with it on its feet. See the long note at
// city/fauna-herds.js's `leg` for the whole shape of this fault and its third consequence.
//
// So the lap is THERE AND BACK with a short halt at each end: 61 m out, 0.9 s stood looking, 61 m
// home. No hole and no jump, the round is 37 s instead of 18, and a coyote working a stretch of
// shoulder up and back is the animal - it is what a coyote trotting a road verge actually does.
//
// `f` is which way it is pointing and `go` is 0 at the halt. EVERY offset along the body reads f, so
// it turns round instead of trotting backwards, and the bob reads go so a halted animal is not held
// 2.8 cm off the ground (tools/hangs.mjs).
// The pair share one leg and the second one's 2.2 m is taken off the POSITION, not off the clock: a
// per-animal clock piles them up at the halt, because both sit at the end of the lap until their
// turn to come back, and two coyotes in one place is neither of the shapes this file is about.
const TROT=3.4, LAP=61, HALT=3
const trot=(g,n)=>{
 const M=2*(LAP+HALT), u=mod(g.t*TROT+n%M,M)
 if(u<LAP)return {p:u,f:1,go:1}
 if(u<LAP+HALT)return {p:LAP,f:1,go:0}
 if(u<2*LAP+HALT)return {p:2*LAP+HALT-u,f:-1,go:1}
 return {p:0,f:-1,go:0}
}
const COATS=[0x9a8f7e,0xa6957d,0x8d8373]   // three grizzled grey-tans, so two chunks are not one coyote twice
const SADDLE=0x6d6356, PALE=0xd6cab4, RUST=0xa87a4e, DARK=0x413a33, TAILG=0x7d7265

// WHERE A ROADRUNNER IS ALONG ITS LINE, in metres travelled, and whether it is moving. Five legs to
// the cycle - sprint, freeze, sprint, freeze, sprint away - and the distance is continuous across
// every join, because a bird that teleports a metre when it unfreezes is a bug you cannot unsee.
//
// Driven by distance and not by the clock for the gait's sake: the legs scissor off `d` below, so
// they are locked to the ground the bird is covering and cannot slide, and they stop when it stops
// without a second thing to keep in step.
const RUN=5.7                   // m/s flat out, which is about what the bird actually does
const dash=(g,n,k)=>{
 const p=mod(g.t+n%31+k*4.7,13.4)
 if(p<2.74)return {d:p*RUN,go:1}            // 15.6 m, across the road and on
 if(p<4.64)return {d:2.74*RUN,go:0}         // dead stop, 1.9 s
 if(p<7.38)return {d:(p-1.9)*RUN,go:1}      // another 15.6 m
 if(p<9.28)return {d:5.48*RUN,go:0}         // and dead again
 return {d:(p-3.8)*RUN,go:1}                // and away out of the chunk
}
const BACK=0x4a4138, WINGS=[0x8d7f6b,0x7d7160], BUFF=0xd9cfba
const QUILL=0x2b2622, QTIP=0xe8e2d2, EYEBLUE=0x2f6ea8, EYEORANGE=0xd4762c
const DUST1=0xd8c69e, DUST2=0xc9b68c

// CLAIMS: coyote roadrunner
//
// Returns the NAME of what it drew, never true - tools/faunasplit.mjs calls the chain itself and
// counts the chunks each claim actually painted in, which a boolean cannot carry.
export function desertFauna({s,g,b,n,G,t,x,y,plain,scene,knocked}){
 if(coyote(b,n)){
  // One, or a loose pair - never a file. Two coyotes travel abreast and apart, a few metres between
  // them, which is the other half of telling them from anything else here: the camels are nose to
  // tail, the sheep are a huddle, the reindeer are a line, and these two are neither.
  const pair=(n>>>4)%3!==0
  const dir=(n>>>7)%2?1:-1                      // half of them trot the other way
  const coat=COATS[(n>>>9)%COATS.length]
  const sz=1+((n>>>11)%3)*.045                  // and no two are quite the same size
  const {p,f,go}=trot(g,n)
  for(let i=0;i<(pair?2:1);i++){
   const run=p-i*2.2
   const a=dir>0?b.x-6+run:b.x+54-run
   // WHICH WAY IT IS POINTING is the lap direction TIMES the leg direction: on the way home it is
   // travelling the other way along x, so every offset below has to turn with it.
   const dr=dir*f
   // not a dead straight line: it wanders a little over its own length, the way a trotting animal does
   const v=y+SHOULDER+i*1.15+Math.sin(run*.17+i)*.45
   const put=knocked(s,g,b.id+'/coyote'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain
   const step=down?0:Math.sin(run*4.6)*go                  // 2.5 strides a second at 3.4 m/s
   const h=G(g.seed,a,v)+(down?0:.028*Math.abs(step))      // the bob, off the stride and not the clock
   // THE SIZE, which is measured and not guessed. Nose to tail tip 1.55 m and 0.73 m at the shoulder,
   // against a real coyote's 1.3 m and 0.65 m - the same 1.2x the duck in city/happenings.js is drawn
   // at. The first draft of this was 2.36 m long: LONGER THAN THE DEER and half its height, which no
   // number here caught and one look at it in the game did. Measure a new animal against the thing
   // next to it in the world, not against its own box list.
   put(a,v,h+.51,.56*sz,.32,.38,coat)                      // the body: long, low and narrow
   put(a-dr*.04,v,h+.73,.44,.28,.1,SADDLE)                // the dark grizzled saddle along its back
   put(a+dr*.32,v,h+.44,.2,.24,.2,PALE)                   // the pale throat under the neck
   put(a+dr*.32,v,h+.59,.22,.24,.24,coat)                 // the neck, carried level with the back
   put(a+dr*.48,v,h+.61,.24,.24,.25,coat)                 // the head
   put(a+dr*.64,v,h+.56,.17,.15,.13,RUST)                 // the long narrow muzzle
   put(a+dr*.75,v,h+.56,.06,.09,.09,DARK)                 // and the black nose on the end of it
   for(const d of [-1,1])put(a+dr*.43,v+d*.08,h+.84,.09,.09,.17,RUST)  // two big upright ears, set wide
   put(a-dr*.33,v,h+.47,.19,.18,.18,coat)                 // the root of the tail
   put(a-dr*.52,v,h+.34,.28,.16,.16,TAILG)                // the brush of it, DROPPING - the one thing
   put(a-dr*.7,v,h+.25,.13,.14,.14,DARK)                  // that says coyote and not dog, black tipped
   // four legs on a diagonal trot: front left swings with rear right, which is what a trot IS
   for(const q of [-1,1])for(const k of [-1,1])
    put(a+dr*(q*.21+(q===k?1:-1)*step*.13),v+k*.12,h+.16,.1,.11,.32,RUST)
  }
  return 'coyote'
 }
 if(roadrunner(b,n)){
  // TWO of them on parallel lines, out of phase, and that is a lesson off the camels rather than
  // ornithology: one animal on a thirteen-second cycle is out of frame most of the time, and the
  // sprint-and-stop is only worth having if you are there to see one of the two happen.
  const side=(n>>>3)%2?1:-1
  const wing=WINGS[(n>>>6)%WINGS.length]
  for(let k=0;k<2;k++){
   const {d,go}=dash(g,n,k)
   if(d<1.4||d>52)continue                  // the cycle wraps with the bird off the chunk, not in it
   const a=x+side*17+k*2.4                  // up the shoulder band beside the side road
   // half the chunks run the other way: f is which way this one is pointing, and every offset below
   // reads it, so one bird crosses the road on its way out and the other crosses it on its way in
   const f=(n>>>9)%2?1:-1
   const v=f>0?y-5+d:y+53-d                 // starting a few metres clear of the road it crosses
   const put=knocked(s,g,b.id+'/roadrunner'+k,a,v,G(g.seed,a,v))||plain
   const down=put!==plain
   // UP is the whole bird: 0 flat out, 1 frozen. Running it is horizontal with its neck stretched
   // out level and its tail streaming behind; stopped it stands up, puts the crest up and cocks the
   // tail. Every box below reads the same number, so the two postures are one shape, not two models.
   const up=go?0:1
   const h=G(g.seed,a,v)
   // THE SIZE, measured: 0.79 m bill tip to tail tip, back 0.33 m off the ground, crest 0.50 m when
   // it stands up - against a real roadrunner's 0.57 m and the same 1.3x everything else out here is
   // drawn at. The first draft was 1.22 m long with a crest a metre up, which is a heron; the box
   // list said nothing about it and the game said it at once.
   put(a,v,h+.25+up*.02,.16,.22,.16,BACK)                            // the body, low and level
   for(const q of [-1,1])put(a+q*.085,v-.01,h+.245+up*.02,.035,.18,.13,wing)  // folded streaky wings
   put(a,v+f*.13,h+.22+up*.04,.14,.08,.12,BUFF)                      // the pale breast
   put(a,v+f*(.17-.08*up),h+.28+.045*up,.1,.11-.04*up,.11+.05*up,BACK)  // the neck: out, or up
   put(a,v+f*(.24-.13*up),h+.3+.055*up,.11,.1,.11,BACK)              // the head
   put(a,v+f*(.34-.15*up),h+.29+.055*up,.045,.09,.04,QUILL)          // the long dark bill
   put(a,v+f*(.205-.13*up),h+.365+.08*up,.075,.07,.055+.05*up,BACK)  // the crest, raised at a halt
   put(a,v+f*(.225-.13*up),h+.315+.055*up,.135,.04,.038,EYEBLUE)     // the bare blue skin behind the
   put(a,v+f*(.19-.13*up),h+.31+.055*up,.13,.04,.033,EYEORANGE)      // eye, and the orange under it
   put(a,v-f*.19,h+.24+up*.07,.1,.19,.07,QUILL)                      // the long tail: streaming flat
   put(a,v-f*(.33-.08*up),h+.24+up*.22,.09,.15,.065,QTIP)            // or cocked up, with white tips
   const ls=(go&&!down)?Math.sin(d*5)*.09:0
   for(const q of [-1,1])put(a+q*.06,v+f*ls*q,h+.09,.04,.045,.18,QUILL)  // two long legs, scissoring
   // THE DUST, which is what actually carries at distance - the same trick as the duck's wake, for
   // the same reason: at the range you pass a bird this size you do not see the bird, you see the
   // plume it is kicking off the pan. They stop when it stops, which is how you read the stop
   // from a car. Drawn with scene() and not put(): the dust is not part of the animal and must not
   // topple with it. It used to be a bare s.box, which says the same thing to a reader and nothing
   // at all to a check - tools/faunanan.mjs had to guess which boxes were the bird by their shape,
   // called this plume anatomy (it is 20 to 36 cm thick and lifts clear of the pan, so no sheet
   // test will ever catch it), and reported a perfectly good roadrunner as losing three body boxes
   // the moment the sweep happened to meet one that was running. city/fauna.js `scene`.
   // SIZED TO BE SEEN, the way the duck's wake is: at the game's ordinary camera the bird itself is a
   // few pixels of dark, so the plume is BIGGER THAN THE BIRD and trails a metre and a half behind
   // it, widening and lifting as it goes. Drawn small first and it was invisible from the car, which
   // is the whole failure the duck's comment warns about and I walked into anyway.
   if(go&&!down)for(let q=0;q<3;q++)
    scene(a+(q%2?.07:-.06),v-f*(.34+q*.56),h+.1+q*.09,.34+q*.18,.3+q*.16,.2+q*.08,q?DUST2:DUST1)
  }
  return 'roadrunner'
 }
 return false
}
