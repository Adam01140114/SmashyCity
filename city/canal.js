// The Grand canal
// ---------------------------------------------------------------------------------------------------
// Every ninth column of the windmill country is called 'Grand canal', and like the Rail line it was a
// name over an empty corridor: 96 chunks whose only furniture was the same farm fence and marker posts
// as the fields either side. The ground already cuts the channel - `surface` gives road out to u 8,
// grass to u 16, then eighteen metres of water, then grass and road again - and boats already run on it.
// Nothing said a canal: no moorings, nothing tied up, no edge between the towpath and the water.
//
// The water sits at ground height here (the whole corridor is flat), so a hull floats at `g` with its
// deck above and its bottom below, and nothing needs to know about a water level.
import {B} from './world.js'

export const WATER=[15,33]      // the channel, measured out of surface(): tools/canal.mjs pins this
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

export function canalIn(seed,b,groundAt){
 if(b.zone!=='Grand canal')return b
 const g=(x,y)=>groundAt(seed,x,y)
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
 if(r%3===0){
  const side=(r>>>5)&1
  const x=b.x+(side?WATER[1]-BERTH:WATER[0]+BERTH),y=b.y+24
  b.items.push({type:'barge',owner:b.id,id:b.id+'/g'+b.items.length,x,y,w:BARGE[1],l:BARGE[0],h:1.9,
   g:g(x,y),block:true,mat:'metal',style:(r>>>7)%LIVERY.length,face:side?1:0})
 }
 return b
}

export function canalModel(m,o){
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
 const [L,W]=BARGE,[hull,panel,trim]=LIVERY[o.style%LIVERY.length]
 const back=o.face?1:-1
 m.box(0,0,-.16,W,L,.62,hull)              // the hull, waterline about here
 m.box(0,0,.2,W+.1,L,.14,panel)            // the gunwale band
 m.box(0,-back*1.1,.62,W-.42,L-5.4,.72,hull)   // the cabin
 m.box(0,-back*1.1,1.01,W-.3,L-5.2,.1,trim)    // the cabin roof edge
 // portholes down the cabin side
 for(let k=-2;k<=2;k++)for(const d of [-1,1])
  m.box(d*(W-.44)/2,-back*1.1+k*1.5,.72,.06,.34,.34,panel)
 m.box(0,-back*(L/2-1.4),.48,.5,.5,.9,trim)    // the chimney
 m.box(0,back*(L/2-1.1),.36,.1,1.5,.1,'#2b3038')  // the tiller
 m.box(0,back*(L/2-1.8),.5,.34,.34,.3,'#2b3038')
 return true
}
