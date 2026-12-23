// THE TRAIL'S CAMPS, AND THE DELETION THAT HID BEHIND add().
//
// divide.js builds sites along the backcountry trail and adds their gear through add(), which is a
// plain bounds check. Then populate() in wilds.js does b.items = b.items.filter(...) and some of
// that gear is DELETED - on terrain tests, shore and water among them, not on anything add() can
// see. Eight barrels went in and two came back.
//
// What I can state: the deletion is in that filter, it happens after the site is built, and which
// pieces die varies along the trail rather than by a fixed offset - a bench 1.6 m from a campfire
// died while the campfire lived. What I have NOT pinned down is the exact clause. The paths list
// is [1112, 2130] and both camps are nowhere near either, so the path-clearing rule I first blamed
// is not the one doing it.
//
// That is why this check is written the way it is: it does not encode the rule, it asserts the
// OUTCOME. Camp gear must actually arrive in the world. The symptom from outside is a camp that
// reads right in the source and is half missing in the game, and nothing errors - so the next
// person to furnish a site finds out here, in a second, instead of from a screenshot.
import {block} from '../city/divide.js'

const fail=m=>{console.error('trailgear: '+m);process.exit(1)}
const SEED=413

// Every chunk the trail's sites can fall in. A site furnishes only the chunk it is in, so look at
// the pair above and below each site's own row.
const want=new Map([['tent',3],['campfire',2],['woodpile',2],['bench',4],['barrel',1],['crate',1]])
const got=new Map()
let chunks=0
for(let i=15;i<=55;i++)for(let j=-3;j<=3;j++){
 let b; try{ b=block(SEED,i,j) }catch(e){ continue }
 chunks++
 for(const o of b.items||[])if(want.has(o.type))got.set(o.type,(got.get(o.type)||0)+1)
}
if(chunks<100)fail('only '+chunks+' trail chunks generated, so this proves little')

// Each kind of camp gear must actually SURVIVE into the world. A zero here means the source adds
// it and the path filter eats it - exactly the failure this file is named for.
// Minimum counts, not "at least one of each". Asking only for presence was blind to two
// mutations: with two tent sites on the trail, cutting a camp back to a single tent still left
// tents in the world, and moving a crate onto ground the filter eats still left the other site's.
// A count is the difference between "the feature exists somewhere" and "the camps are intact".
const short=[...want].filter(([t,n])=>(got.get(t)||0)<n)
if(short.length)fail('camp gear is added but does not survive into the world (populate() in wilds.js '
 +'filters b.items after the site is built): '
 +short.map(([t,n])=>t+' '+(got.get(t)||0)+' of '+n).join(', '))

// And enough of it that a camp reads as a camp rather than a tent on its own, which is what
// Fernwood Camp was before any of this.
const total=[...got.values()].reduce((a,b)=>a+b,0)
if(total<10)fail('only '+total+' pieces of camp gear on the whole trail, which is a tent on its own')

// The camper site: a van parked on the verge, with its own fire. A vehicle needs a real width and
// length or moorings.mjs reports the whole world's parking as overlapping - one item pushed with
// no dimensions turned every comparison in that check into NaN.
let camper=null
for(let i=15;i<=55&&!camper;i++)for(let j=-3;j<=3&&!camper;j++){
 let b; try{ b=block(SEED,i,j) }catch(e){ continue }
 camper=(b.items||[]).find(o=>o.type==='vehicle'&&o.model==='van')
}
if(!camper)fail('the camper pulled over on the trail is gone')
if(!(camper.w>0)||!(camper.l>0))fail('the camper has no width or length, which makes every size check that reads it return NaN')

console.log('trailgear: '+total+' pieces of camp gear survive onto the trail across '+chunks
 +' chunks ('+[...got].map(([t,n])=>t+' '+n).join(', ')+'), and the camper has a real size')
