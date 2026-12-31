#!/usr/bin/env node
// WHAT A BUILDING STANDS ON WHEN THE GROUND UNDER IT IS NOT LEVEL.
//
// city/civic.js groundworks() draws the foundation courses, stepped footings, quoins, airbricks,
// wing walls, rock pedestals and terraced approach walls that fill the gap between a building's
// underside and the real ground beneath it. Nothing else in this repository looks at it:
//
//  - tools/modelsplit.mjs and tools/connected.mjs build prop() ONLY. architecture() and
//    streetDetail() - and therefore groundworks() - are called separately by city/third.js, so
//    neither check has ever seen a box any of the three of them draws. (RENOVATION.md says the
//    opposite in one paragraph; what it is actually describing is city/curb.js streetProp(), which
//    prop() DOES call and whose colours modelsplit really does count against the depot.)
//  - tools/sizes.mjs measures prop() against the item's box, also prop() only.
//
// So this is the first thing to build the whole of what third.js draws on an item. It fails on the
// four ways this particular job goes wrong, each of which photographs perfectly:
//
//  1. DAYLIGHT UNDER THE FOUNDATION. The courses are laid down to the lowest ground under the wall
//     they stand on. Sample that at the corners alone and a dip in the middle of a wall leaves a
//     gap you can see through - the sampling bug this repository has now been caught by five times.
//  2. A GAP AT THE TOP. The pedestal under a rock is a stack of tiers; spacing them by drop/tiers
//     and giving each a height of drop/tiers leaves four centimetres of nothing under a twenty-five
//     metre pedestal, which no screenshot will ever show you.
//  3. A COLOUR CHOSEN WITH `>>`. mix() is unsigned, so half of all positions come back above 2^31
//     and a bare `>>` makes them negative; index a palette with that and box() quietly declines to
//     draw. The part is simply absent, at some positions and not others. Hence: build at MANY
//     positions and insist every box has a real colour at every one of them.
//  4. GEOMETRY MILES OUTSIDE THE FOOTPRINT. Nothing drawn here has collision - the only solid thing
//     on the spot is the building's own box - so a retaining wall two metres out past the corner is
//     a wall people walk through.
//
// And two standards: the palette (RENOVATION.md: a kit is five colours, and the model must not be
// the same at two positions) and connectivity (the foundation is part of the building, not a pile
// of slabs near it).
import assert from 'node:assert/strict'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop,Model}=await import('../city/models.js')
const {architecture,streetDetail,groundworks,ROCK_TYPES}=await import('../city/civic.js')
const {World,B}=await import('../city/world.js')
const {ground}=await import('../city/terrain.js')

// A real Model subclass, so building() and every other inherited painter works. The 3D Mesher has
// no canvas, so facing() answers yes to every face - exactly as it does in a chunk mesh.
class Rec extends Model{
 constructor(){super(null,.666);this.ox=0;this.oy=0;this.oz=0;this.out=[];this.cols=new Set();this.texts=[];this.noSails=true
  // EVERY DRAW CALL, including the ones whose geometry this recorder throws away. `out` holds boxes,
  // lines and polys; a model made entirely of cylinders or triangles would record NOTHING and read as
  // "draws nothing at all", which is the question section 5b asks. So count them separately.
  this.drew=0}
 pose(a,p=0,l=0){super.pose(a,p,l);this.ca=Math.cos(a);this.sa=Math.sin(a);this.ang=a}
 box(x,y,z,w,l,h,col){this.cols.add(col===undefined?'<undefined>':String(col).slice(0,7))
  if(col&&w>0&&l>0){this.drew++;this.out.push([x,y,z,w,l,h,String(col)])}}
 line(col,wd,x,y,z,a,b,c){this.cols.add(col===undefined?'<undefined>':String(col).slice(0,7))
  if(col){this.drew++;this.out.push([(x+a)/2,(y+b)/2,Math.min(z,c),Math.max(Math.abs(a-x),.02),Math.max(Math.abs(b-y),.02),Math.max(Math.abs(c-z),.02)])}}
 poly(col,...p){this.cols.add(col===undefined?'<undefined>':String(col).slice(0,7))
  if(!col)return
  this.drew++
  const xs=[],ys=[],zs=[];for(let i=0;i<p.length;i+=3){xs.push(p[i]);ys.push(p[i+1]);zs.push(p[i+2])}
  this.out.push([(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,Math.min(...zs),
   Math.max(Math.max(...xs)-Math.min(...xs),.02),Math.max(Math.max(...ys)-Math.min(...ys),.02),Math.max(Math.max(...zs)-Math.min(...zs),.02)])}
 text(){this.drew++} tri(){this.drew++} quad(){this.drew++} cyl(){this.drew++} geometry(){return null}
}
const SEED=413, G=(x,y)=>ground(SEED,x,y)
// The types that get a subsoil pedestal rather than masonry courses - READ FROM city/civic.js, not
// copied. This was a hand-written copy of that set and it had gone stale by one name: civic.js puts
// 'lavaTube' in ROCK and draws it a two-tone subsoil pedestal, exactly as a lava tube should be, and
// this copy did not, so the check held that pedestal to the FOUR-colour floor of a masonry kit and
// called 23 of 85 correct pedestals thin. Nobody saw it because section 2 aborted the run first
// (three stray blocks, now fixed in civic.js pedestal()) - "the only thing hiding it was an earlier
// failure in the same check", for the second time in this file's life. One list, one place.
const ROCKY=ROCK_TYPES
const works=(o,b,oz)=>{const m=new Rec();m.ox=o.x;m.oy=o.y;m.oz=oz;m.pose(0);const r=groundworks(m,o,b,SEED);return {m,r}}

// city/third.js's own rule for where it puts a model's underside, so the geometry measured here is
// the geometry the game draws. The assertions below do NOT depend on it - every one of them is
// "the works span from the ground to m.oz, whatever m.oz is" - and the run is repeated with the
// other answer (the ground under the item's middle) to prove that. What this copy is for is
// FINDING WORK TO MEASURE: if third.js stops lifting buildings onto their highest corner, the
// "found nothing of kind X" assertion at the end goes red and names it, rather than this check
// quietly passing over a world it is no longer looking at properly.
const FLATS=['ramp','dock','helipad','strip','deck','footbridge','railtrack']
const liftedBase=o=>{
 if(o.type==='curbCar'||o.outcrop||o.stack||o.type==='crag'||!o.block||o.w*o.l<=6||FLATS.includes(o.type)||o.inner)return G(o.x,o.y)
 return Math.max(...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>G(o.x+a*o.w/2,o.y+c*o.l/2)))
}

const w=new World(SEED)
const seen=[]
// EVERY type the sweep meets, with an example of it and the most groundworks any one of them got.
// Section 5b needs the types that got NONE as much as the ones that got some, so this is recorded
// before the `continue` below throws them away.
const byType=new Map()
for(let i=-13;i<=13;i++)for(let j=0;j<=58;j++){
 let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
 if(!b)continue
 for(const o of b.items){
  if(o.gone||o.inner)continue
  const oz=liftedBase(o)
  const {m,r}=works(o,b,oz)
  const t=byType.get(o.type)||byType.set(o.type,{o,b,oz,most:0,n:0}).get(o.type)
  t.n++
  if(m.out.length>t.most){t.most=m.out.length;t.o=o;t.b=b;t.oz=oz}
  if(!m.out.length)continue
  // how far the ground falls away under this thing: what decides which parts exist at all
  let lo=Infinity
  for(let u=-1;u<=1;u+=.25)for(let v=-1;v<=1;v+=.25){
   if(Math.abs(u)<1&&Math.abs(v)<1)continue
   lo=Math.min(lo,G(o.x+u*(o.w/2+.3),o.y+v*(o.l/2+.3)))
  }
  seen.push({o,b,m,r,oz,lo,drop:oz-lo})
 }
}
assert(seen.length>300,'only '+seen.length+' item(s) in a 27 x 59 chunk sweep got any groundworks at '
 +'all. Either the world has gone flat or groundworks() has stopped firing - and a check that '
 +'measures nothing passes at nothing')

// ---------------------------------------------------------------------------------------------
// 1. NO DAYLIGHT UNDER IT, AND NO GAP AT THE TOP.
//
// Measured against the ground SAMPLED ALL ROUND the footprint and a little outboard of it, not at
// the four corners: the whole point of the stepped footing is that it follows a wall whose ground
// is different at every point along it.
const hole=[],gapTop=[]
for(const {o,m,oz,lo} of seen){
 const bottom=oz+Math.min(...m.out.map(q=>q[2]))
 const top=oz+Math.max(...m.out.map(q=>q[2]+q[5]))
 if(bottom>lo-.02)hole.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0)+' starts '
  +(bottom-lo).toFixed(2)+' m above the lowest ground round its own footprint')
 if(top<oz-.06)gapTop.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0)+' stops '
  +(oz-top).toFixed(2)+' m short of the underside of the thing it holds up')
}
assert.equal(hole.length,0,hole.length+' of '+seen.length+' groundworks hang clear of the ground, so '
 +'you can see under the foundation:\n  '+hole.slice(0,6).join('\n  '))
assert.equal(gapTop.length,0,gapTop.length+' of '+seen.length+' groundworks stop short of what they '
 +'hold up, leaving a gap between the top of the foundation and the building:\n  '+gapTop.slice(0,6).join('\n  '))

// ---------------------------------------------------------------------------------------------
// 2. NOTHING MILES OUTSIDE THE FOOTPRINT. Two envelopes, because the terraced approach walls
//    deliberately run out along the doorstep, which is a real item of its own with its own extent.
const stray=[]
for(const {o,b,m} of seen){
 // TWO ENVELOPES, AND A BOX HAS TO BE IN ONE OF THEM - not one envelope stretched to cover both.
 // Stretching it was worth catching: with the allowance taken as "the footprint, widened until the
 // doorstep fits", a retaining wall moved two and a half metres out past the building's own corner
 // sat comfortably inside it, and the mutation that does exactly that stayed green. The doorstep
 // relaxes the ground IT occupies - a strip in front of the door, as wide as the flight - and
 // nothing else.
 const st=b.items&&b.items.find(q=>q.stoop&&q.id===o.id+'/stoop')
 for(const q of m.out){
  const dx=Math.abs(q[0])+q[3]/2-o.w/2, dy=Math.abs(q[1])+q[4]/2-o.l/2
  if(dx<=1.5&&dy<=1.5)continue                                   // within the building's own ground
  if(st){                                                        // or within the doorstep's own
   const inX=Math.abs(o.x+q[0]-st.x)+q[3]/2<=st.w/2+.9
   const inY=Math.abs(o.y+q[1]-st.y)+q[4]/2<=st.l/2+.9
   if(inX&&inY)continue
  }
  stray.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0)+' draws a box '
   +Math.max(dx,dy).toFixed(2)+' m outside its own footprint'+(st?' and outside its doorstep':''))
  break
 }
}
assert.equal(stray.length,0,stray.length+' groundworks reach well outside the building they belong '
 +'to. Nothing drawn in the chunk mesh has collision, so geometry out there is a wall people walk '
 +'through:\n  '+stray.slice(0,6).join('\n  '))

// ---------------------------------------------------------------------------------------------
// 3. THE PALETTE, AND THE `>>` TRAP. A kit is five colours; what matters more is that none of them
//    is undefined, at any position. A palette indexed with a bare `>>` off mix() goes negative for
//    half the world, and `box()` skips a box whose colour is falsy without a word.
const bad=[],thin=[]
for(const {o,m,drop} of seen){
 const floor=ROCKY.has(o.type)?2:drop>1.35?4:m.out.length>=8?3:2
 if(m.cols.has('<undefined>')||[...m.cols].some(c=>!/^#[0-9a-f]{6}$/i.test(c)))
  bad.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0)+' draws a box with no real colour: '
   +[...m.cols].join(' '))
 // THE FLOOR IS TIED TO WHAT THE FALL MAKES EXIST, not to a box count. A rock on a 30 cm step is
 // two tiers of subsoil and wants two tones. A shallow plinth is courses and a coping - three. Past
 // about a metre and a third the quoins and the airbricks are supposed to appear, so a wall that
 // tall coming back in three colours is a branch that stopped firing, which is the failure this is
 // really for (a branch below a `return false` guard draws nothing and says nothing - AUDIT.md).
 if(m.cols.size<floor||m.cols.size>6)thin.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0)+' uses '
  +m.cols.size+' colour(s) across '+m.out.length+' boxes with '+drop.toFixed(2)+' m of fall (floor '+floor+')')
}
assert.equal(bad.length,0,bad.length+' groundworks pick a colour that is not a colour. That is what '
 +'a bare `>>` on mix() does - it goes negative above 2^31, the index is undefined, and box() draws '
 +'nothing at all at those positions and everything at the others:\n  '+bad.slice(0,6).join('\n  '))
assert.equal(thin.length,0,thin.length+' groundworks are outside their colour band. A foundation '
 +'kit is two course tones, a coping, a quoin and a dark (RENOVATION.md: five to ten for a whole '
 +'model, and this is one part of one):\n  '+thin.slice(0,6).join('\n  '))

// ---------------------------------------------------------------------------------------------
// 4. THE SAME TWICE, AND NOT THE SAME EVERYWHERE. Deterministic for one item (a chunk mesh is built
//    once from the item's position, so anything that is not a pure function of position is a mesh
//    that changes when a chunk reloads), and NOT identical between two buildings of the same type
//    and size on one street (RENOVATION.md rule 4).
{
 const {o,b,oz}=seen[Math.floor(seen.length/2)]
 const first=works(o,b,oz).m.out, second=works(o,b,oz).m.out
 assert.deepEqual(second,first,'groundworks drew a different thing the second time for the same item '
  +'at the same place. A chunk mesh is built once and kept, so anything that is not a pure function '
  +'of the position is geometry that changes when the chunk reloads')
 const byShape=new Map()
 for(const s of seen){
  const key=s.o.type+'/'+s.o.w+'/'+s.o.l
  ;(byShape.get(key)||byShape.set(key,[]).get(key)).push(s)
 }
 let pairs=0,same=0
 for(const [,list] of byShape){
  for(let i=0;i+1<list.length&&i<40;i++){
   const A=list[i],C=list[i+1]
   if(A.m.out.length!==C.m.out.length)continue
   pairs++
   // COMPARE WHAT THE HASH DECIDES, NOT WHAT THE GROUND DOES. Comparing whole boxes compares the
   // heights too, and those come off the terrain - so two foundations built from one constant hash
   // still looked different and the mutation that replaces mix(position) with a constant stayed
   // green. The plan dimensions of each box and the colour it is painted are the parts the hash
   // chooses: how far each course stands out, which of the two tones starts the wall.
   const norm=s=>s.m.out.map(q=>q[3].toFixed(2)+','+q[4].toFixed(2)+','+q[6]).join('|')
   if(norm(A)===norm(C))same++
  }
 }
 assert(pairs>20,'only '+pairs+' pair(s) of same-shaped neighbours to compare - not enough to say '
  +'anything about whether two foundations on one street are the same wall twice')
 assert(same/pairs<.5,same+' of '+pairs+' pairs of identically-sized buildings got byte-identical '
  +'groundworks. Two of the same thing on one street must not be the same object twice '
  +'(RENOVATION.md rule 4) - vary on mix() of the position')
}

// ---------------------------------------------------------------------------------------------
// 4b. A FOUNDATION DRESSES THE GAP UNDER SOMETHING THAT IS DRAWN.
//
// This is the general rule behind city/civic.js NOWORKS, and the reason that list is a list rather
// than vigilance. Some items in this world are COLLISION PROXIES: a box the car hits, whose visible
// geometry is drawn by a different item. `col` is the plainest one - city/models.js says so in as
// many words, "a pier's column, for collisions only: the pier draws it" - and a roundabout's island
// is two crossed `col` boxes 9.6 x 5.4 m with no model of their own at all.
//
// Every other member of that family (guard, pier, gantry, pylon, arch, span...) was already in
// NOWORKS. `col` was not, and nothing noticed until city/network.js's district-grain block planner
// moved a roundabout onto sloping ground in Pine forest: two foundations came back, 23 boxes of
// masonry courses, quoins and coping, reaching 5.93 m from the junction's centre - past the island's
// own 5.72 m kerb ring, standing proud of the tarmac in the middle of a live junction, with no
// collision on any of it. Section 5 DID go red, but it said "gains a floating piece", which sends
// the next person looking for a connectivity bug in civic.js rather than at the list.
//
// So the rule is asserted directly, over every type in the sweep rather than over the ones that
// happened to get works: if prop() + architecture() draw NOTHING for a type, groundworks() must draw
// nothing for it either. Taking `col` back out of NOWORKS turns this red by name.
{
 const mute=[],sampled=[]
 for(const [type,t] of byType){
  const base=new Rec();base.ox=t.o.x;base.oy=t.o.y;base.oz=t.oz;base.pose(0)
  try{prop(base,t.o);architecture(base,t.o,t.b)}catch(e){continue}
  sampled.push(type)
  if(base.drew>0)continue                      // it draws something of its own; the works dress that
  if(t.most>0)mute.push(type+' draws nothing of its own (a collision box another item draws) and '
   +'still gets '+t.most+' box(es) of groundworks - worst at '+t.o.x.toFixed(0)+','+t.o.y.toFixed(0))
 }
 assert(sampled.length>40,'only '+sampled.length+' type(s) built for the collision-proxy half, out of '
  +byType.size+' in the sweep - that is not enough to say anything about which of them draw nothing')
 assert(sampled.some(t=>{const x=byType.get(t);return x.most===0}),'every type in the sweep got '
  +'groundworks, so this section never examined a type that gets none and proves nothing')
 assert.equal(mute.length,0,mute.length+' type(s) get a foundation under geometry that does not '
  +'exist. A collision proxy has no underside to dress, so the courses stand in the open holding up '
  +'thin air - put the type in city/civic.js NOWORKS with its reason:\n  '+mute.join('\n  '))
}

// ---------------------------------------------------------------------------------------------
// 5. ONE SOLID THING. The foundation plus the model it stands under is a single piece: a union-find
//    over the boxes, joined where their bounds overlap grown by 12 cm, exactly as tools/connected.mjs
//    does for a model on its own. A foundation that is a pile of slabs beside the building is the
//    failure that costs nothing in box count, colour count or height, and photographs perfectly.
let typesLinked=0
{
 // ATTRIBUTION, AND WHY IT NEEDS CARE. The question is "does the FOUNDATION come adrift", not "is
 // this building in one piece" - plenty of models are legitimately several pieces, and
 // streetDetail() hangs its own parts on a building besides the groundworks. The first version of
 // this compared prop+architecture+streetDetail against prop+architecture, which blames the
 // groundworks for everything streetDetail draws: it reported four depots adrift and the pieces
 // turned out to be their roof stacks, drawn at `h` on a roof whose deck is at h-.48. (Real bug,
 // now fixed in civic.js - but the check named the wrong culprit, which is the kind of lead that
 // sends the next person into the wrong file.)
 //
 // groundworks() is the FIRST thing streetDetail() calls, so its boxes are a known run inside the
 // full list. Build it separately, assert the run really is at that offset, and take it out.
 const loose=[],wrong=[]
 let built=0
 // DELIBERATELY INCLUDING THE RARE BRANCH. Taking the first 220 of the sweep is a sample that
 // happens never to contain a terraced approach (125 of 3222), so the piece most likely to come
 // adrift - walls flanking a doorstep several metres in front of the building - would go unexamined
 // while the line below reported 220 buildings checked. Every approach first, then fill up.
 //
 // AND ONE EXAMPLE OF EVERY TYPE, AHEAD OF BOTH, BECAUSE A POSITION SAMPLE IS NOT A TYPE SAMPLE.
 // This was 250 items taken in sweep order and nothing else, and sweep order is decided by where the
 // world puts things - so WHICH TYPES got examined was luck. Five types in the world came adrift
 // here and this section could see none of them: `tower` was examined 0 times at aed9381 and 8 times
 // at 3006bce, purely because the zone re-lay changed the order, and the eight it then found were
 // handed over as a regression in a commit that had not touched civic.js at all. (The same shape as
 // AUDIT.md's "A sweep that picks its sites off the world cannot tell you the world got better",
 // and section 4b above was already written the right way round: "over every type in the sweep
 // rather than over the ones that happened to get works".) One per type is about 65 extra builds and
 // makes the type coverage complete and the same on every build; the 250 positions stay, because
 // whether a given tower comes adrift also depends on the ground under it.
 const perType=[...byType.values()].filter(t=>t.most>0)
  .map(t=>({o:t.o,b:t.b,oz:t.oz,...works(t.o,t.b,t.oz)}))
 const pick=[...perType,...seen.filter(s=>s.r>1).slice(0,70),...seen.filter(s=>s.r<=1).slice(0,180)]
 typesLinked=perType.length
 const pieces=(list,pad=.12)=>{
  const par=list.map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i}
  for(let x=0;x<list.length;x++)for(let y=x+1;y<list.length;y++){
   const A=list[x],C=list[y]
   if(Math.abs(A[0]-C[0])<=(A[3]+C[3])/2+pad&&Math.abs(A[1]-C[1])<=(A[4]+C[4])/2+pad
    &&A[2]<=C[2]+C[5]+pad&&C[2]<=A[2]+A[5]+pad){const ra=find(x),rb=find(y);if(ra!==rb)par[ra]=rb}
  }
  const roots=new Set();for(let i=0;i<list.length;i++)roots.add(find(i))
  return roots.size
 }
 for(const s of pick){
  const base=new Rec();base.ox=s.o.x;base.oy=s.o.y;base.oz=s.oz;base.pose(0)
  try{prop(base,s.o);architecture(base,s.o,s.b)}catch(e){continue}
  const a=base.out.length
  // A COLLISION PROXY HAS NO GEOMETRY FOR THE WORKS TO BE ATTACHED TO, so "it came adrift" is the
  // wrong sentence about it and sent the next person into the wrong file for an afternoon. Section
  // 4b above is the one that owns that case, and it says what it actually is.
  if(a===0)continue
  const full=new Rec();full.ox=s.o.x;full.oy=s.o.y;full.oz=s.oz;full.pose(0)
  try{prop(full,s.o);architecture(full,s.o,s.b);streetDetail(full,s.o,s.b,SEED)}catch(e){continue}
  const g=s.m.out.length
  if(full.out.length<a+g){wrong.push(s.o.type);continue}
  const run=full.out.slice(a,a+g)
  if(run.some((q,i)=>q[0]!==s.m.out[i][0]||q[2]!==s.m.out[i][2])){wrong.push(s.o.type+' (offset)');continue}
  built++
  if(full.out.length<2)continue
  const withWorks=pieces(full.out)
  const without=pieces(full.out.filter((_,i)=>i<a||i>=a+g))
  if(withWorks>without)loose.push(s.o.type+' at '+s.o.x.toFixed(0)+','+s.o.y.toFixed(0)
   +' goes from '+without+' piece(s) to '+withWorks+' once its groundworks are drawn')
 }
 assert(built>60,'only '+built+' buildings fully built for the connectivity half')
 assert(perType.length>40,'only '+perType.length+' type(s) of thing that gets groundworks were in '
  +'the by-type half of this sample, out of '+byType.size+' types in the sweep - that is not '
  +'complete coverage of the types, which is the whole reason that half is here')
 assert(pick.filter(s=>s.r>1).length>8,'the connectivity sample holds only '
  +pick.filter(s=>s.r>1).length+' terraced approach(es) - the branch most likely to come adrift')
 assert(wrong.length<10,wrong.length+' building(s) did not put the groundworks where this check '
  +'expects them inside streetDetail\u2019s output, so it cannot tell whose boxes are whose: '
  +wrong.slice(0,4).join(', '))
 assert.equal(loose.length,0,loose.length+' building(s) gain a floating piece when their '
  +'groundworks are drawn - the foundation is not attached to what it holds up:\n  '+loose.slice(0,6).join('\n  '))
}

// ---------------------------------------------------------------------------------------------
// 6. IT HAS TO HAVE SEEN ONE OF EACH. Named up front and failed by name, because a quota, a cap or
//    an empty match list deciding it has seen enough is how five checks in this repository have
//    been green while examining nothing (AUDIT.md).
const kinds={masonry:0,pedestal:0,approach:0,belowGround:0,deep:0}
for(const s of seen){
 if(ROCKY.has(s.o.type))kinds.pedestal++; else kinds.masonry++
 if(s.r>1)kinds.approach++
 if(s.drop>2.5)kinds.deep++
 if(Math.min(...s.m.out.map(q=>q[2]))<-.25)kinds.belowGround++
}
const missing=Object.entries(kinds).filter(([,v])=>v<3).map(([k])=>k)
assert.equal(missing.length,0,'the sweep never found: '+missing.join(', ')+'. Those branches of '
 +'groundworks() were not measured at all, so this run proves nothing about them. Counts: '
 +JSON.stringify(kinds))

// ---------------------------------------------------------------------------------------------
// 7. AND THE SAME ASSERTIONS WITH THE OTHER BASE. Everything above is "the works span from the
//    ground to m.oz" and must hold whatever decided m.oz, so the whole of part 1 is run again with
//    the model standing on the ground under its own middle instead of on its highest corner. If
//    city/third.js ever changes its mind about which it uses, this file does not have to.
{
 const hole2=[],gap2=[]
 let n=0
 for(const {o,b} of seen){
  const oz=G(o.x,o.y)
  const {m}=works(o,b,oz)
  if(!m.out.length)continue
  n++
  const a=o.w/2,c=o.l/2
  let lo=Infinity
  for(let u=-1;u<=1;u+=.25)for(let v=-1;v<=1;v+=.25){
   if(Math.abs(u)<1&&Math.abs(v)<1)continue
   lo=Math.min(lo,G(o.x+u*(a+.3),o.y+v*(c+.3)))
  }
  if(oz+Math.min(...m.out.map(q=>q[2]))>lo-.02)hole2.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0))
  if(oz+Math.max(...m.out.map(q=>q[2]+q[5]))<oz-.06)gap2.push(o.type+' at '+o.x.toFixed(0)+','+o.y.toFixed(0))
 }
 assert(n>100,'only '+n+' item(s) drew groundworks when stood on the ground under their own middle')
 assert.equal(hole2.length,0,hole2.length+' groundworks hang clear of the ground when the model is '
  +'stood on the ground under its own middle rather than on its highest corner:\n  '+hole2.slice(0,5).join('\n  '))
 assert.equal(gap2.length,0,gap2.length+' groundworks stop short of the model with that base')
}

const boxes=seen.reduce((n,s)=>n+s.m.out.length,0)
console.log('groundworks: '+seen.length+' building(s), rock(s) and structure(s) on sloping ground in a '
 +'27 x 59 chunk sweep of seed 413 - '+boxes+' boxes, '+(boxes/seen.length).toFixed(1)+' each, '
 +kinds.masonry+' masonry, '+kinds.pedestal+' rock pedestals, '+kinds.approach+' terraced approaches, '
 +kinds.deep+' over 2.5 m of fall. Every one reaches the ground under its own footprint and the '
 +'underside of what it holds up, with both of third.js\u2019s answers for where that underside is; '
 +'nothing reaches outside the footprint; every box has a real colour; the foundation adds no '
 +'floating piece to the building, asked of one example of every one of the '+typesLinked+' types '
 +'that gets one as well as of 250 positions.')
