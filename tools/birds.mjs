// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {eventArt} from '../city/happenings.js'

// Nothing in this world reacts to YOU except the traffic and the people on the pavement - you could
// drive through a forest at a hundred miles an hour and it took no notice. Trees are in 25 zones, so
// birds coming off them is worth more than any single zone's worth of life.
//
// A drawn feature is a pure function of the time and the chunk, with nowhere to remember that a bird
// was startled, so the alarm is read straight off the DISTANCE. This check drives a player at a stand
// of trees and measures that the birds actually go up - and come back down behind you.
const BODY=0x3b3a42, WING=0x4a4852
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/BIRDS OFF THE TREES/.test(src),'the birds are gone')

const w=new World(413)
const draw=(b,n,t,me)=>{
 const out=[]
 eventArt({box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,c}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night:0,cards:new Set(),players:[{}],world:w,p:me},b,n,()=>0)
 return out
}
const top=o=>o.length?Math.max(...o.filter(q=>q.c===BODY).map(q=>q.z)):null

// --- find a chunk with trees ------------------------------------------------------------------------
let b=null,tree=null
for(let j=-60;j<=60&&!b;j+=3)for(let i=-30;i<=30;i+=2){
 w.stream(i*B,j*B,0);const c=w.at(i*B,j*B);if(!c)continue
 const t=c.items.find(o=>/tree|pine|palm|cypress|redwood|oak/i.test(o.type||''))
 if(t&&c.items.filter(o=>/tree|pine/i.test(o.type||'')).length>5){b=c;tree=t;break}
}
assert(b,'no wooded chunk found - the sweep is wrong, not the game')

// --- far away: nothing drawn at all -------------------------------------------------------------------
const far=draw(b,3,1,{x:tree.x+300,y:tree.y+300})
assert(far.filter(o=>o.c===BODY).length===0,'birds are drawn from 420 m away - that is cost for nothing')

// --- as you close in, they go up -----------------------------------------------------------------------
const rows=[]
for(const d of [60,40,30,20,10,4]){
 const me={x:tree.x+d,y:tree.y}
 const out=draw(b,3,1,me)
 const bodies=out.filter(o=>o.c===BODY)
 const wings=out.filter(o=>o.c===WING)
 rows.push({d,n:bodies.length,hi:top(out),wings:wings.length})
}
const near=rows.at(-1),mid=rows.find(r=>r.d===30)
assert(near.n>0,'standing beside the trees, no birds at all')
assert(mid&&mid.n>0,'at 30 m there are no birds yet - they appear too late to be startled BY you')
const climbs=rows.filter(r=>r.hi!=null)
assert(climbs.length>=3,'birds only appear at '+climbs.length+' of the distances tested')
for(let i=1;i<climbs.length;i++)
 assert(climbs[i].hi>=climbs[i-1].hi-.01,
  'the birds are LOWER at '+climbs[i].d+' m than at '+climbs[i-1].d+' m: closer has to mean higher, '
  +'or they are not reacting to you at all')
const rise=climbs.at(-1).hi-climbs[0].hi
assert(rise>3,'from the furthest to the nearest the flock rises only '+rise.toFixed(1)+' m - that is a '
 +'twitch, not a flush')

// --- wings only once they are up --------------------------------------------------------------------
const perched=rows.find(r=>r.d>=40&&r.n>0)
if(perched)assert(perched.wings===0||perched.wings<near.wings,
 'a perched bird beats its wings as hard as a flying one')
assert(near.wings>0,'the birds fly without wings')

// --- and not on every tree ----------------------------------------------------------------------------
const trees=b.items.filter(o=>/tree|pine|palm|cypress|redwood|oak/i.test(o.type||'')).length
const stands=near.n/3
assert(stands<trees*.5,'birds on '+stands.toFixed(0)+' of '+trees+' trees: the sky would be nothing but birds')

console.log('birds: '+trees+' trees in the stand, '+stands.toFixed(0)+' of them carrying a flock · '
 +rows.map(r=>r.d+'m:'+(r.hi==null?'-':r.hi.toFixed(1))).join(' ')+' · '+rise.toFixed(1)+' m of climb as you close in')
