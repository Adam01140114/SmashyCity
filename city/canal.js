// The Grand canal
// ---------------------------------------------------------------------------------------------------
// Every ninth column of the windmill country is called 'Grand canal', and like the Rail line it was a
// name over an empty corridor: 96 chunks whose only furniture was the same farm fence and marker posts
// as the fields either side. The ground already cuts the channel - `surface` gives road out to u 8,
// grass to u 16, then eighteen metres of water, then grass and road again - and boats already run on it.
// Nothing said a canal: no moorings, nothing tied up, no edge between the towpath and the water.
//
// The water sits at ground height here - whatever that height is - so a hull floats at `g` with its deck
// above and its bottom below, and nothing needs to know about a water level.
//
// THE LOCKS. The corridor is no longer flat. city/hydrology.js gives the canal a level that it HOLDS for
// five or six chunks at a time and then gives up all at once, which is what a canal does and is the one
// deliberate flatness GEOGRAPHY.md allows - but only if something is standing there explaining it. So
// wherever hydrology says a chunk carries a lock, a lock is built in it: a chamber with masonry walls down
// both sides of the channel and a pair of mitre gates across it at the step. Drive along the towpath and
// the water on one side of the gates is two metres below the water on the other, which is the whole point:
// the canal is level because somebody made it level, and here is the machine that does it.
import {B} from './world.js'
import {stepAt} from './hydrology.js'
import {chanBand} from './channels.js'

// THE CHANNEL, READ FROM THE ONE PLACE THAT STATES IT. This was `[15,33]` under a comment saying it was
// "measured out of surface()" - which nothing could have done, because the measurement was spelled out
// inside surface() where nothing could call it. Somebody looked at that function and wrote two numbers
// down here, and four other files wrote the same two numbers down with the same sentence above them.
// city/channels.js CH is the statement now and this asks it; tools/canal.mjs no longer compares this
// line against the ground, because after this change that comparison is 15 === 15. What it measures
// instead is ROOM - a towpath wide enough for a bollard, a channel wide enough for a barge to lie in
// and one to pass it - because a rope's reach and a barge's beam are this file's own numbers and
// cannot be derived from CH, so those stay two independent things being compared.
export const WATER=chanBand('Grand canal')
export const BANK=1.6           // how far back from the water a bollard stands
export const POSTS=[12,24,36]   // along the chunk
export const BARGE=[13.2,2.3]   // length and beam
export const BERTH=2.9          // from the bank edge to the middle of a moored boat

const mix=(s,i,j)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}

// Narrowboats are painted, and painted brightly: this is the one place in the country where the colour
// comes from people rather than from rock and weather.
export const LIVERY=[['#1f6b45','#e8d9a8','#8f2a24'],['#7a2420','#efe2bb','#1d5f7d'],
 ['#1b4f78','#f0e6c6','#b5892f'],['#2f6330','#e4ddc2','#8c3f1e']]

// The canal TOWN, which is a different thing from the Grand canal and had nothing tied up in it. 64
// chunks, 512 gable houses fronting straight onto the water, 64 footbridges over it - and not one boat.
// A Dutch canal town is houses, a bridge and a line of boats moored in front of them; take the boats
// away and it is a street with a ditch down it.
//
// Its canal runs the other way from the Grand canal's: east-west along u, centred on v 24, with the
// footbridge crossing it at u 24 in every one of the 64 chunks. Same moorings, same barge, turned
// ninety degrees and kept clear of the bridge.
export const TOWNV=24           // the canal's centre line, across the chunk
export const TOWNHALF=2.6       // half the water's width
export const TOWNPOSTS=[10,15,33,38]   // mooring posts, all well clear of the bridge at u 24
export const TOWNBERTH=1.55     // how far off the bank a moored boat sits
// A 13.2 m narrowboat does NOT fit this canal: the town's water is about 34 m of usable length with a
// willow column at u 15 and the footbridge at u 24 across it, so the longest clear gap is under ten
// metres, and the first version berthed a full-length barge and had all 64 refused by the clash test.
// A canal town moors small boats anyway - this is a 7 m open cruiser, which is the right thing here.
export const TOWNBOAT=[7,2.1]

// The lock: the chamber is as wide as the channel and the gates stand across the middle of it, where
// hydrology.js takes the step. LOCKWALL is how far the masonry stands above the UPPER pound's water.
export const LOCKWALL=1.5
export const LOCKGATE=2.2
const LOCKSTONE='#8e8779', LOCKDARK='#6e6a60', LOCKOAK='#4e3c28', LOCKIRON='#2f343b'

// a lock, if hydrology says this chunk of the column carries one
function lockIn(seed,b,groundAt){
 const head=stepAt(seed,b.i,b.j)
 if(!head)return
 const mid=b.y+24, cx=b.x+(WATER[0]+WATER[1])/2
 // The chamber stands on the LOWER pound. Sampling the ground at the middle of the step - which is where
 // the item is - puts it half a lock out: the gates would stand a metre proud of the upper water and a
 // metre short of the lower. Which side is lower is not something this file should be told; it reads it.
 const down=groundAt(seed,cx,mid+7)<groundAt(seed,cx,mid-7)?1:-1
 // the gates span the channel at the step; the chamber walls run along both banks through the chunk
 const lock={type:'lock',owner:b.id,id:b.id+'/lk'+b.items.length,x:cx,y:mid,
  w:WATER[1]-WATER[0],l:9,h:LOCKWALL+LOCKGATE,g:groundAt(seed,cx,mid+down*7),
  block:true,mat:'stone',head,face:down>0?1:0}
 // THE HEDGEROW STOPS AT THE LOCK. The chamber is as wide as the channel, so its walls stand ON both
 // banks - and the polder's field boundary is a column of pollarded willows laid on the plain grid at
 // u 15, which is the channel's own edge (WATER[0]). city/verge.js lays that boundary before this
 // file runs, and its own clash test therefore cannot see a lock that does not exist yet: four 6 m
 // willow sections were standing inside the masonry on seed 413 (tools/verge.mjs, "nothing verge.js
 // puts down stands inside anything that was already there"). A lock is a built thing that arrives
 // last, so it takes out what it is built on, the same way world.js clearRamps does.
 b.items=b.items.filter(o=>o===lock||!o.block||o.gone||o.pave||
  !(Math.abs(o.x-lock.x)<(o.w+lock.w)/2&&Math.abs(o.y-lock.y)<(o.l+lock.l)/2))
 b.items.push(lock)
}

function townCanal(seed,b,groundAt){
 const g=(x,y)=>groundAt(seed,x,y)
 for(const side of [0,1]){
  const v=TOWNV+(side?TOWNHALF+.9:-TOWNHALF-.9)
  for(const u of TOWNPOSTS){
   const x=b.x+u,y=b.y+v
   // Unlike the Grand canal, whose corridor is its own, the town's banks already carry whatever the
   // verge put there - tools/verge.mjs caught the first version standing a bollard inside a willow.
   if(b.items.some(o=>!o.gone&&Math.abs(x-o.x)<(.46+o.w)/2+.5&&Math.abs(y-o.y)<(.46+o.l)/2+.5))continue
   b.items.push({type:'mooring',owner:b.id,id:b.id+'/tm'+b.items.length,x,y,w:.46,l:.46,h:.72,
    g:g(x,y),block:true,mat:'metal'})
  }
 }
 // And something tied to them. More often than on the Grand canal - this is where the boats live - but
 // always clear of the bridge, and lying ALONG the water rather than across it.
 const r=mix(seed^0x7c0a,b.i,b.j)
 if(r%3!==2){
  const side=(r>>>5)&1
  // u 10 or 34. Not 14: verge.js plants its willows in a single column at u 15, which in this zone
  // marches across the canal, and a 13 m hull berthed at 14 clashed with one in all 64 chunks - the
  // clash test below then quietly refused every boat. These two are clear of the willows and the bridge.
  const x=b.x+((r>>>9)%2?10:34),y=b.y+TOWNV+(side?TOWNHALF-TOWNBERTH:-TOWNHALF+TOWNBERTH)
  // A 13 m hull reaches a great deal further than a bollard, and the banks are already furnished.
  const clash=b.items.some(o=>!o.gone&&Math.abs(x-o.x)<(TOWNBOAT[0]+o.w)/2+.3&&Math.abs(y-o.y)<(TOWNBOAT[1]+o.l)/2+.3)
  if(!clash)b.items.push({type:'barge',owner:b.id,id:b.id+'/tg'+b.items.length,x,y,w:TOWNBOAT[0],l:TOWNBOAT[1],h:1.2,
   g:g(x,y),block:true,mat:'metal',style:(r>>>7)%LIVERY.length,face:side?1:0,along:1,small:1})
 }
 return b
}

export function canalIn(seed,b,groundAt){
 if(b.zone==='Canal town')return townCanal(seed,b,groundAt)
 if(b.zone!=='Grand canal')return b
 const g=(x,y)=>groundAt(seed,x,y)
 lockIn(seed,b,groundAt)
 // The moorings, both banks ('mooring', not 'bollard': scenic.js already has bollards and alder.js draws
  // them, and taking the name would have replaced every one). Iron, so they take a shove before they go.
 for(const side of [0,1]){
  const u=side?WATER[1]+BANK:WATER[0]-BANK
  for(const v of POSTS){
   const x=b.x+u,y=b.y+v
   b.items.push({type:'mooring',owner:b.id,id:b.id+'/m'+b.items.length,x,y,w:.46,l:.46,h:.72,
    g:g(x,y),block:true,mat:'metal'})
  }
 }
 // And something tied to them, about a third of the time. Mid-chunk, which is as far as this corridor
 // gets from the roads that bridge it at the chunk edges - a boat moored under a bridge would be wrong
 // and would also be sitting in the one place the surface stops being water.
 const r=mix(seed^0x5ca1,b.i,b.j)
 // ...and never in a lock chunk: the water there steps 2.2 m over eleven metres and a 13.2 m hull moored
 // across it would have its bow in the upper pound and its stern in the lower one.
 if(r%3===0&&!stepAt(seed,b.i,b.j)){
  // IT CHECKS WHAT IS ALREADY THERE, which the town boat above has done since the day a 13 m hull was
  // found berthed through a line of willows, and this one never did. It got away with it because
  // city/verge.js runs BEFORE this file and the fence sections it lays down the windmill verge happened
  // to fall between the berths. Widening the carriageway (Dec 30 2026) moved the fence run - it starts
  // off the kerb and holds as many 6 m sections as fit between the junctions - and the first thing that
  // moved into a berth was a willowrow, with a barge pushed straight through it.
  //
  // It tries the other berth before giving up, so a boat is moved rather than lost: refusing outright
  // is what emptied the town canal the first time this lesson was learned, eleven lines above.
  const side=(r>>>5)&1, y=b.y+24
  const berth=k=>b.x+(k?WATER[1]-BERTH:WATER[0]+BERTH)
  const blocked=x=>b.items.some(o=>!o.gone&&o.block&&Math.abs(x-o.x)<(BARGE[1]+o.w)/2+.3
   &&Math.abs(y-o.y)<(BARGE[0]+o.l)/2+.3)
  const pick=[side,1-side].find(k=>!blocked(berth(k)))
  if(pick!==undefined){
   const x=berth(pick)
   b.items.push({type:'barge',owner:b.id,id:b.id+'/g'+b.items.length,x,y,w:BARGE[1],l:BARGE[0],h:1.9,
    g:g(x,y),block:true,mat:'metal',style:(r>>>7)%LIVERY.length,face:pick?1:0})
  }
 }
 return b
}

export function canalModel(m,o){
 if(o.type==='lock'){
  // A lock, looking down the canal: a stone chamber wall along each bank, and across the middle a pair of
  // oak mitre gates meeting at an angle into the upper pound, with their balance beams out over the
  // towpath. The item's own box is the chamber, so the gates are drawn at its middle and the walls at its
  // sides, and everything is measured off o.w rather than off a constant - the channel is the channel.
  const half=o.w/2, up=o.head, back=o.face?-1:1
  for(const s of [-1,1]){
   m.box(s*(half-.45),0,up*.5+LOCKWALL*.5-.3,.9,o.l,up+LOCKWALL,LOCKSTONE)
   m.box(s*(half-.45),0,up+LOCKWALL-.42,1.1,o.l,.26,LOCKDARK)        // the coping along the top
  }
  // the gates: two leaves meeting in the middle, each reaching back up the chamber
  for(const s of [-1,1]){
   m.box(s*(half*.5-.1),back*(-.55+s*.18),up*.5-.1,half-.5,.34,up+.9,LOCKOAK)
   m.box(s*(half*.5-.1),back*(-.55+s*.18),up+.52,half-.5,.26,.18,LOCKIRON) // the iron strap across the head
   m.box(s*(half*.62),back*1.5,up+.66,.22,3.1,.22,LOCKOAK)                 // the balance beam
  }
  // the sill the water falls over, and the ladder rungs down the chamber
  m.box(0,back*-1.1,-.3,o.w-1.4,.5,.7,LOCKDARK)
  for(let k=0;k<4;k++)m.box(-(half-1.1),back*2.1,up*.3+k*.45,.5,.1,.08,LOCKIRON)
  return true
 }
 if(o.type==='mooring'){
  // A mooring post: a short iron bollard with a collar, the kind a rope goes round.
  m.box(0,0,.26,.26,.26,.52,'#3f4650')
  m.box(0,0,.56,.4,.4,.11,'#4b535e')
  m.box(0,0,.66,.2,.2,.1,'#333a43')
  return true
 }
 if(o.type!=='barge')return false
 // A narrowboat: long, low and painted. The hull sits in the water with its bottom under the surface,
 // a cream band along the gunwale, a cabin over most of the length, a chimney and a tiller at the stern.
 const [L,W]=o.small?TOWNBOAT:BARGE,[hull,panel,trim]=LIVERY[o.style%LIVERY.length]
 const back=o.face?1:-1
 // The Grand canal runs north-south and the canal town's runs east-west, so the same boat has to lie
 // both ways. `along` swaps the two axes of every box as it is drawn, rather than keeping a second copy
 // of the model - which is how two boats drift apart over a year of edits.
 const B=o.along?((x,y,z,w,l,h,c)=>m.box(y,x,z,l,w,h,c)):((x,y,z,w,l,h,c)=>m.box(x,y,z,w,l,h,c))
 B(0,0,-.16,W,L,.62,hull)              // the hull, waterline about here
 B(0,0,.2,W+.1,L,.14,panel)            // the gunwale band
 B(0,-back*1.1,.62,W-.42,L-5.4,.72,hull)   // the cabin
 B(0,-back*1.1,1.01,W-.3,L-5.2,.1,trim)    // the cabin roof edge
 // Portholes down the cabin side, spaced off the CABIN's length rather than a fixed 1.5 m. Five at 1.5
 // span six metres: fine down a 13.2 m narrowboat, and .77 m off each end of a 7 m cruiser, whose hull
 // only reaches 3.5. Caught by comparing what this model draws against the box the item claims - two
 // statements of one size that nothing had ever compared.
 const cab=L-5.4,pn=Math.max(1,Math.round(cab/1.6)),ps=cab/(pn+1)
 for(let k=0;k<pn;k++)for(const d of [-1,1])
  B(d*(W-.44)/2,-back*1.1+(k-(pn-1)/2)*ps,.72,.06,.34,.34,panel)
 B(0,-back*(L/2-1.4),.48,.5,.5,.9,trim)    // the chimney
 B(0,back*(L/2-1.1),.36,.1,1.5,.1,'#2b3038')  // the tiller
 B(0,back*(L/2-1.8),.5,.34,.34,.3,'#2b3038')
 return true
}
