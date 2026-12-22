// The Obsidian field
// ---------------------------------------------------------------------------------------------------
// 159 chunks with exactly one kind of thing in them: 739 spikes, four metres tall, and otherwise the
// same marker posts and guard rail as every other volcanic road. The region is named after volcanic
// glass and there was no glass in it - only the spikes, which are the rock the glass comes out of.
//
// What obsidian actually looks like on the ground is a flow that chilled too fast to crystallise: low
// black sheets with conchoidal breaks across them, lying in the stone rather than standing out of it,
// and edges that catch the light because a fresh break in glass is a mirror. The edges are what make
// this worth adding at all - the spikes are already black and already vertical, so a second black
// vertical thing would read as more of the same. These are horizontal and they glint.
//
// They do not block. A sheet 20 cm proud is something you drive over, and a field of them that stopped
// the car would make the region unenterable.
import {B} from './world.js'

export const SHEETS=5            // flows a chunk
export const SPAN=[3.4,7.2]      // across, smallest to largest
export const RISE=[.12,.34]      // how far a flow stands out of the stone
export const EDGE=7.4            // kept this far off the chunk edge, clear of the roads both ways
export const FACETS=3            // breaks across each sheet

export const GLASS=['#141018','#1b1620','#100d14']
export const BRIGHT=['#8f86a8','#a99ec4','#786f90']   // a fresh break, which is a mirror

const mix=(s,i,j,k)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)^Math.imul(k+0x4d2b,0x7feb)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}
const span=(r,[lo,hi])=>lo+(r%1000)/1000*(hi-lo)

export function obsidianIn(seed,b,groundAt){
 if(b.zone!=='Obsidian field')return b
 for(let k=0;k<SHEETS;k++){
  const r=mix(seed^0x0b51,b.i,b.j,k)
  if(r%4===0)continue
  const w=span(r,SPAN),l=span(r>>>10,SPAN)*.78,rise=span(r>>>20,RISE)
  // Clear of the roads, which run along the chunk and across it.
  const x=b.x+EDGE+w/2+((r>>>5)%1000)/1000*(B-2*EDGE-w)
  const y=b.y+EDGE+l/2+((r>>>15)%1000)/1000*(B-2*EDGE-l)
  b.items.push({type:'glassflow',owner:b.id,id:b.id+'/g'+b.items.length,x,y,w,l,h:rise,
   g:groundAt(seed,x,y),block:false,mat:'stone',style:r})
 }
 return b
}

export function obsidianModel(m,o){
 if(o.type!=='glassflow')return false
 const r=o.style>>>0,w=o.w,l=o.l,h=o.h
 const dark=GLASS[(r>>>3)%GLASS.length]
 // the flow itself, a shade under its footprint so neighbouring sheets do not weld into a pavement
 m.box(0,0,h/2,w-.3,l-.3,h,dark)
 // broken across in steps, each a little lower than the last, which is how a glass flow actually fails
 for(let f=0;f<FACETS;f++){
  const q=(r>>>(f*5+7))%1000/1000
  const fw=(w-.3)*(.26+q*.3),fl=(l-.3)*(.22+q*.26)
  const fx=((r>>>(f*7+11))%1000/1000-.5)*(w-fw-.4)
  const fy=((r>>>(f*7+17))%1000/1000-.5)*(l-fl-.4)
  m.box(fx,fy,h+.03+f*.02,fw,fl,.06,GLASS[(r>>>(f+2))%GLASS.length])
  // the break itself, pale, along the edge of the facet - this is the whole point of the thing
  m.box(fx,fy+fl/2,h+.07+f*.02,fw*.92,.07,.05,BRIGHT[(r>>>(f*3+5))%BRIGHT.length])
  m.box(fx+fw/2,fy,h+.07+f*.02,.07,fl*.88,.05,BRIGHT[(r>>>(f*3+9))%BRIGHT.length])
 }
 return true
}
