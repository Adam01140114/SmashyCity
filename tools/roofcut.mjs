// THE ROOF HAS TO GO SEE-THROUGH TOO.
//
// Robert: "going behind a building makes the walls of the building transparent but not the roof".
//
// The cutaway in city/third.js fades every fragment standing inside an occluder's box, and it took
// that box from the item's `h`. `h` is the height the WORLD gives a thing - what collision,
// streaming and placement use - and it is not what gets DRAWN: a house declares 6.8 m and draws
// 10.06. The 3.26 m of roof on top sat outside the box, so the walls faded and the one part
// actually over your head did not.
//
// This measures the drawing, the same way the fix does, and insists the box covers it. It fails on
// the build Robert was playing: there, thirty-two of seventy placed types are drawn more than the
// shader's 0.4 m of padding above their box.
import assert from 'node:assert/strict'
import {generate} from '../city/world.js'
import {Model,prop,drawnTop,drawnSpread,SPREAD_MARGIN,forgetDrawnTops} from '../city/models.js'
import {readFileSync} from 'node:fs'

const SEED=413
// the shader's own padding, from city/third.js IN_OCC: vWorld.y < yr.y + .4
const PAD=.4

// An independent recorder - NOT models.js's own. If drawnTop() and this shared one, a drawnTop that
// measured nothing at all would agree with itself perfectly and this check would pass on a dead
// feature. This one is written out again on purpose.
class Top extends Model{
 constructor(){super(null,.666);this.top=-1e9;this.boxes=0;this.hw=0;this.hl=0}
 wide(x,y,w,l){this.hw=Math.max(this.hw,Math.abs(x)+w/2);this.hl=Math.max(this.hl,Math.abs(y)+l/2)}
 box(x,y,z,w,l,h,color){if(!color||w<=0||l<=0)return;this.boxes++;this.top=Math.max(this.top,z+Math.max(h,0));this.wide(x,y,w,l)}
 poly(color,...p){this.boxes++;for(let i=0;i+2<p.length;i+=3){this.top=Math.max(this.top,p[i+2]);this.wide(p[i],p[i+1],0,0)}}
 line(c,w,x,y,z,a,b,d){this.boxes++;this.top=Math.max(this.top,z,d);this.wide(x,y,w,w);this.wide(a,b,w,w)}
 text(){}
}

// the same filter city/third.js hidden() uses to decide what can hide you
const occluder=o=>!o.gone&&!o.inner&&o.h>1.6&&o.type!=='coin'&&o.type!=='repair'&&o.type!=='vehicle'&&o.type!=='span'

forgetDrawnTops()
const seen=new Map()
let items=0,threwOn=[],silent=new Set()
const wideSeen=new Map()
const bareWorst={v:0,type:null}
for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){
 const b=generate(SEED,i,j)
 for(const o of b.items||[]){
  if(!occluder(o))continue
  const r=new Top()
  try{prop(r,o)}catch(e){if(!threwOn.includes(o.type))threwOn.push(o.type+': '+e.message);continue}
  // DRAWING NOTHING IS A VALID ANSWER, and conflating it with FAILING to draw was this check's
  // first mistake. A pier's column is an item that exists for collision only - "the pier draws it"
  // (models.js) - so prop() is right to put no boxes down for it, and its declared height is
  // exactly the box the cutaway should fade. A model that THROWS is a different thing entirely.
  if(r.top<-1e8){silent.add(o.type);continue}
  items++
  const box=drawnTop(o)                       // what the cutaway will actually use
  const short=r.top-(box+PAD)                 // how much roof is left outside it
  const [shw,shl]=drawnSpread(o)
  const outW=Math.max(r.hw-shw,r.hl-shl)      // and how much CANOPY is left outside it
  // the same thing WITHOUT the margin, so the margin can be held to its own measurement rather
  // than quietly swallowing a model that has started reaching further
  const bare=Math.max(r.hw-(shw-SPREAD_MARGIN),r.hl-(shl-SPREAD_MARGIN))
  if(bare>(bareWorst.v||0))Object.assign(bareWorst,{v:bare,type:o.type})
  const cur=seen.get(o.type)
  if(!cur||short>cur.short)seen.set(o.type,{short:+short.toFixed(3),drawn:+r.top.toFixed(2),box:+box.toFixed(2),h:+o.h.toFixed(2)})
  const cw=wideSeen.get(o.type)
  if(!cw||outW>cw.out)wideSeen.set(o.type,{out:+outW.toFixed(3),drawn:+(r.hw*2).toFixed(2),claim:+(o.w||0).toFixed(2),used:+(shw*2).toFixed(2)})
 }
}

assert(items>2000,'only '+items+' occluders found - the sweep is not seeing the world')
assert.equal(threwOn.length,0,'types whose model threw while being measured: '+threwOn.join('; '))
// and the silent ones stay a handful. If prop() stopped drawing half the world this would catch it
// where the heights alone could not - every one of them would agree with its declared height.
assert(silent.size<=4,silent.size+' types draw nothing at all through prop(): '+[...silent].join(', '))

// 1. NOTHING IS DRAWN ABOVE ITS OWN CUTAWAY BOX. This is the whole complaint.
const outside=[...seen.entries()].filter(([,v])=>v.short>0).sort((a,b)=>b[1].short-a[1].short)
assert.equal(outside.length,0,outside.length+' of '+seen.size+' types are drawn above the box the cutaway fades, so their roofs stay solid: '+
 outside.slice(0,8).map(([k,v])=>k+' +'+v.short.toFixed(2)+'m (draws '+v.drawn+', box '+v.box+')').join('; '))

// 2. AND IT IS MEASURING SOMETHING. A drawnTop() that just handed back o.h would satisfy the test
//    above for every type whose roof happens to fit inside the padding, and would be the bug. On
//    this world a real measurement finds many types taller than their declared height; if it finds
//    none, it is not measuring.
const taller=[...seen.entries()].filter(([,v])=>v.box>v.h+.01)
assert(taller.length>=12,'only '+taller.length+' types measure taller than their declared height - drawnTop() is handing back o.h rather than measuring the model')

// 3. AND IT IS NOT MEASURING SOMETHING ABSURD. A recorder that returned a huge number would also
//    pass 1 and 2 while fading half the skyline. Nothing may be more than twice its own height.
const silly=[...seen.entries()].filter(([,v])=>v.box>Math.max(6,v.h*2))
assert.equal(silly.length,0,'types whose measured top is more than twice their height: '+
 silly.slice(0,6).map(([k,v])=>k+' h '+v.h+' -> '+v.box).join('; '))

// 3b. AND THE SAME QUESTION SIDEWAYS. Robert: "there are still situation in the chase camera mode
//     where the car can be hidden behind a tree." A TREE'S BOX IS ITS TRUNK - a pine claims 0.65 m
//     and draws 7.55 - so the cutaway never found one as an occluder at all, and the light
//     blockers only found one because third.js widened them with a guess, max(w, min(6, h*0.38)),
//     which gave a palm 0.76 m against the 4.98 m it draws and did not apply to a signal (0.4 ->
//     12.2 m) or a crane (3 -> 34.9 m) at all.
{
 const outside=[...wideSeen.entries()].filter(([,v])=>v.out>.01).sort((a,b)=>b[1].out-a[1].out)
 assert.equal(outside.length,0,outside.length+' types are drawn WIDER than the footprint the cutaway '
  +'and the light blockers use: '+outside.slice(0,6).map(([k,v])=>k+' +'+v.out.toFixed(2)+'m (draws '+v.drawn+', uses '+v.used+')').join('; '))
 // and it is really measuring: on this world plenty of things draw far wider than they claim
 const grown=[...wideSeen.entries()].filter(([,v])=>v.used>v.claim*1.5+.2)
 assert(grown.length>=10,'only '+grown.length+' types measure wider than the box they claim - '
  +'drawnSpread() is handing back o.w rather than measuring the model')
 // a pine is the case Robert hit, so it is named
 const pine=wideSeen.get('pine')
 assert(pine&&pine.used>3,'a pine is treated as '+(pine?pine.used:'?')+' m across - it draws '+(pine?pine.drawn:'?'))
 // AND THE MARGIN IS NOT DOING THE WORK. Some models read the item's position, which cannot go in
 // a bounded cache; SPREAD_MARGIN covers that residual. If it ever grows past half the margin the
 // margin has started absorbing a real regression instead of a known wobble, and this says so.
 assert(bareWorst.v<SPREAD_MARGIN*.5,'without its margin the measurement is '+bareWorst.v.toFixed(2)
  +' m short on "'+bareWorst.type+'" - over half of SPREAD_MARGIN ('+SPREAD_MARGIN+' m), so the margin '
  +'is covering something the cache should be holding')
}

// 4. AND THE CUTAWAY ACTUALLY USES IT. Everything above could be perfect while city/third.js went
//    on building its occluder box out of o.h, and the roofs would still be solid. The whole point
//    of measuring is lost if the call site is not there, so this reads for it - the same rule
//    tools/bushburst.mjs states: go through the real entry point, so deleting it fails the check
//    rather than passing with the feature dead.
{
 const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
 const body=third.slice(third.indexOf(' hidden(g,b,D){'))
 assert(third.includes('drawnTop'),'city/third.js no longer imports drawnTop at all')
 assert(/hi=base\+drawnTop\(o\)/.test(body.replace(/\s+/g,'')),
  'the cutaway is not building its occluder box from drawnTop(o) - the roofs are solid again')
 assert(/bx\[0\]=o\.x-shw/.test(body.replace(/\s+/g,'')),
  'the cutaway is not building its occluder footprint from drawnSpread(o) - a tree is a pole again')
 assert(/const\[hw,hl\]=drawnSpread\(o\)/.test(third.replace(/\s+/g,'')),
  'the light blockers are not using drawnSpread(o) - glows shine through foliage again')
 // the GUESS itself, not the name of the pattern it used - the note explaining why it went still
 // mentions that name, and an assertion that reads a comment is an assertion about prose
 assert(!/Math\.min\(6,\s*o\.h\s*\*/.test(third),
  'the guessed tree-canopy widening - max(w, min(6, h*0.38)) - is back in city/third.js')
}

// 5. AND NOTHING BELOW THE CAR IS EVER HOLED. Robert: "theres a gltich where the road can become
//    transparent even though youre driving on it."
//
//    This is the cost of section 3b, and it was mine. Widening the boxes to what each model DRAWS
//    is right for a canopy over your head - but a crane measures 34.9 m across, a skyway arch 35.2
//    and a signal gantry 12.2, and all three stand on the ground. Their footprints cover a plaza,
//    and the discard band used to start at the BOX's own base, so every fragment inside from 0.35 m
//    upward went - road, kerbs, markings and all. A camera above the car cannot be hidden by
//    anything below the car, so the band starts at the car.
{
 const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8').replace(/\s+/g,'')
 // THE PROPERTY, NOT THE CONSTANT. This asked for the literal `uFocus.y-.6` and went red the day
 // that floor became a developer slider - `uFocus.y+uFloor`, so that a parked car standing inside a
 // faded building's box stops being dithered away with it. The band was still tied to the car,
 // which is the whole point of the assertion, and the check could not see it. The same mistake as
 // tools/missiles.mjs grepping for `missile(g,a)`: a test pinned to the spelling of an expression
 // fails on every improvement to it.
 //
 // So: the lower edge is the greater of the box's own base and something derived from the CAR's
 // height. A band that starts at the box base alone is the fault; what the car-side term is tuned
 // to is a separate question, held by tools/seesolid.mjs.
 const band=/#defineIN_OCC\(q,yr\)\([^)]*vWorld\.y>max\(yr\.x\+\.35,([^)]*)\)/.exec(third)
 assert(band,'the cutaway band is no longer written as max(box base, something) at all, so nothing '
  +'here can tell whether it starts at the car or at the box')
 assert(/uFocus\.y/.test(band[1]),'the cutaway band starts at the occluder box base again ('+band[1]
  +'), not at the car - a wide item standing on the ground will dither the road out from under you. '
  +'A crane measures 34.9 m across, a skyway arch 35.2, a signal gantry 12.2, and all three stand on '
  +'the ground: their footprints cover a plaza.')
 // and it still ENDS at the box, or a tall box would hole the sky
 assert(/vWorld\.y<yr\.y\+\.4\)/.test(third),'the cutaway band no longer ends at the top of the box')
}

console.log('roofcut: '+items+' occluders over '+seen.size+' types ('+silent.size+' draw nothing, by design); '+taller.length+' are drawn taller than they declare, worst '+
 [...seen.entries()].sort((a,b)=>(b[1].box-b[1].h)-(a[1].box-a[1].h))[0].map(x=>typeof x==='string'?x:'+'+(x.box-x.h).toFixed(2)+'m').join(' '))
