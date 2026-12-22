// The Rail line
// ---------------------------------------------------------------------------------------------------
// Every ninth column of the military country is called 'Rail line', and the ground has always known it:
// `surface` returns gravel across u 16..32, a sixteen-metre ballast bed running the whole length of the
// column. Nothing was ever laid on it. 114 chunks named after a railway, holding nothing but the same
// farm fence and marker posts as the fields either side - and world.js's own comment promises "a rail
// line with a passing freight train".
//
// This lays the track: sleepers and two rails down the middle of the ballast, following the fall of the
// ground under them. One item a chunk rather than one a sleeper, because a 48 m run is one continuous
// thing to look at and twenty separate items a chunk would be twenty times the bookkeeping for nothing.
// It does not block: you drive over a railway at a crossing, and a track you cannot cross would cut the
// world in half down every ninth column.
// B comes from world.js, which imports this module back - the same cycle verge.js already lives in, and
// safe for the same reason: B is only ever read inside a function, long after both modules have loaded.
import {B} from './world.js'

export const BED=[16,32]        // the gravel band, as surface() draws it
export const CENTRE=24          // the middle of the bed, which is the middle of the chunk
export const GAUGE=1.52         // between the two rails
export const TIES=21            // sleepers in a 48 m chunk, one every 2.4 m
export const SPANS=10           // how many pieces each rail is cut into to follow the ground
export const RAILTOP=.2         // the height of the rail head over the ballast

// The track's own name for the fall of the ground along it, sampled where the sleepers sit so a sleeper
// and the rail over it always agree. Relative to the middle of the chunk, which is where the item sits.
export function fallAlong(seed,x,y0,groundAt,n=TIES){
 const mid=groundAt(seed,x,y0+CENTRE),out=new Array(n)
 for(let k=0;k<n;k++)out[k]=+(groundAt(seed,x,y0+k*(B/(n-1)))-mid).toFixed(3)
 return out
}

export function railIn(seed,b,groundAt){
 if(b.zone!=='Rail line')return b
 const x=b.x+CENTRE,y=b.y+CENTRE
 b.items.push({type:'railtrack',owner:b.id,id:b.id+'/rail',x,y,w:3.6,l:B,h:RAILTOP,
  g:groundAt(seed,x,y),block:false,mat:'metal',
  fall:fallAlong(seed,x,b.y,groundAt)})
 return b
}

export function railModel(m,o){
 if(o.type!=='railtrack')return false
 const tie='#4c3c2e',steel='#9fa6ae',chair='#6b5a49'
 const f=o.fall||[],step=B/(TIES-1),half=B/2
 const at=k=>f[k]||0
 // the sleepers, laid across the track
 for(let k=0;k<TIES;k++){
  const v=-half+k*step
  m.box(0,v,at(k),2.72,.52,.14,tie)
  // a chair at each rail, which is what stops the track looking like two stripes painted on wood
  for(const s of [-1,1])m.box(s*GAUGE/2,v,at(k)+.13,.3,.4,.05,chair)
 }
 // the rails, cut into pieces so they follow the ground instead of hanging in the air over a dip
 const per=(TIES-1)/SPANS
 for(let p=0;p<SPANS;p++){
  const k0=Math.round(p*per),k1=Math.round((p+1)*per)
  const v0=-half+k0*step,v1=-half+k1*step
  const z=(at(k0)+at(k1))/2+.165
  for(const s of [-1,1])m.box(s*GAUGE/2,(v0+v1)/2,z,.1,v1-v0,.1,steel)
 }
 return true
}
