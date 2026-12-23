// UNDERGROWTH AT THE FOOT OF A TREE, AND THE TRAP THAT HID IT.
//
// third.js caches a loose prop as geometry under type|style%4|w>l, and builds that geometry with
//   prop(m, {...o, x:0, y:0})
// The position is deliberately zeroed: one piece of geometry serves every tree of that type. So
// ANYTHING inside prop() that varies by o.x or o.y is dead in the 3D view - every instance gets
// whatever the code does at the origin.
//
// The undergrowth keyed off Math.floor(o.x*17+o.y*23) % 3, and at the origin that is 0, which was
// the one value it excluded. Result: 3505 trees in a 29x29-chunk sweep and not one bush.
//
// What makes this worth a check of its own is how it hid. Reading o.x and o.y out of the world gave
// 32% bare - a healthy number, and the wrong question: it described the DATA, not the drawing. The
// only way to see it was to run prop() the way third.js runs it and count what came out.
//
// So this check runs prop() at the origin, exactly as the cache does, and asks the two questions
// that matter: does undergrowth appear at all, and does it still vary between the cached variants?
import {prop} from '../city/models.js'

const fail=m=>{console.error('undergrowth: '+m);process.exit(1)}
const rec=()=>{const n={boxes:0};return {c:false,ox:0,oy:0,oz:0,pose(){},texts:[],
 box(){n.boxes++},line(){n.boxes++},poly(){n.boxes++},text(){},geometry(){return null},n}}
// Built the way third.js builds it: position zeroed. Never pass a real x/y here - that is the
// whole point of the check.
const pieces=(type,style)=>{const m=rec();prop(m,{type,w:3,l:3,h:9,style,x:0,y:0});return m.n.boxes}

const KINDS=['pine','oak','palm']
let varied=0
for(const t of KINDS){
 const by=[0,1,2,3].map(st=>pieces(t,st))
 const lo=Math.min(...by),hi=Math.max(...by)
 // A tree's own geometry differs wildly between kinds - a palm is 105 pieces where a pine is 5 -
 // so never compare across kinds, and never use an absolute threshold. The earlier attempt at this
 // used "more than 6 pieces means undergrowth" and called 11 of 12 variants planted, because a
 // palm clears 6 on its fronds alone. Compare a kind against ITSELF across styles.
 if(hi-lo<5)fail(t+' draws the same at every style ('+by.join(', ')+'), so no undergrowth is reaching the 3D view')
 if(hi-lo>40)fail(t+' varies by '+(hi-lo)+' pieces across styles, which is far more than undergrowth: '+by.join(', '))
 // Some styles planted, some bare - that is the "most trees but not all" this is reaching for.
 const planted=by.filter(v=>v>lo).length
 if(planted===0||planted===4)fail(t+' has undergrowth on '+planted+' of 4 cached variants, wanted some but not all: '+by.join(', '))
 varied++
}

// And the regression that started it: if this ever goes back to keying on position, the geometry
// the cache builds stops depending on style and every one of those checks above collapses. Guard
// the source directly too, because it is a one-character mistake to make again.
const src=await (await import('node:fs/promises')).readFile(new URL('../city/models.js',import.meta.url),'utf8')
const block=src.slice(src.indexOf("if(!m.c&&(t==='pine'"),src.indexOf("if(t==='shuttered')"))
// Strip the comments first. The first version of this guard fired on its OWN explanation, because
// the comment in models.js says the words "o.x or o.y" while describing why they must not be used.
// A check that reads prose as if it were code will fail on good documentation.
const code=block.split('\n').map(l=>l.replace(/\/\/.*$/,'')).join('\n')
if(/o\.x|o\.y/.test(code))fail('the undergrowth reads o.x or o.y again, which third.js zeroes when it caches the geometry')

console.log('undergrowth: planted at the foot of trees in '+varied+' kinds, varying by style (which the cache keys on) and never by position (which it zeroes)')
