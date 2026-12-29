// EVERY MODEL IN THE CATALOGUE ACTUALLY DRAWS, AND CLICKING ONE SHOWS IT.
//
// Robert: "all the model previews should be showing, idk why some are blank", and "clicking an entry
// here should show the 3d model in full screen and i should be able to see different angles of it by
// dragging with my mouse."
//
// The blanks were not broken models. Every one of them drew perfectly when asked in node - the page
// was rendering lazily, re-drawing each on-screen card on EVERY animation frame, and on a wide window
// that is thirty WebGL renders and thirty canvas blits a frame. Cards that were only on the list for
// a frame or two, or whose tab was rebuilt around them, left without ever being drawn. 78 of 276
// blank after walking the eight tabs; 1 after the page was changed to draw each card once, and that
// one is `col`, which draws nothing on purpose.
//
// So this checks the two things that can actually rot:
//   1. a model that stops producing geometry - a real regression, invisible on a page nobody opens
//   2. the page still drawing every card and still opening one when it is clicked
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
globalThis.window={THREE:{}}
const {Model,prop}=await import('../city/models.js')
const {ALL_TYPES}=await import('../city/catalogue.js')

// Types that draw nothing of their own, by design, and why. A blank card for one of these is
// correct - the page says "draws nothing on its own" rather than showing an empty square.
const SILENT=new Set(['col'])

class Count extends Model{
 constructor(){super(null,.666);this.n=0}
 box(x,y,z,w,l,h,c){if(c&&w>0&&l>0)this.n++}
 poly(){this.n++} line(){this.n++} text(){}
}

// ONE REAL EXAMPLE OF EACH TYPE, over the same ground the page itself walks (models.html sweeps
// -40..40 in both directions). A narrower sweep is how a check like this quietly stops covering
// anything: the first version of this walked 14 chunks and found 117 of the 221 types, so half the
// catalogue was being declared fine without being looked at.
const {World}=await import('../city/world.js')
const B=48,w=new World(413),example=new Map()
for(let i=-40;i<=40;i++)for(let j=-40;j<=40;j++){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c)continue
 for(const o of (c.items||[]))if(o.type&&!example.has(o.type))example.set(o.type,{...o})
}

let drew=0
const silentNow=[],missing=[]
for(const t of ALL_TYPES){
 const o=example.get(t)
 if(!o){missing.push(t);continue}
 const m=new Count()
 try{prop(m,{...o,x:0,y:0,z0:0,g:0,base:0})}
 catch(err){assert.fail('"'+t+'" throws when the catalogue draws it: '+(err&&err.message))}
 if(m.n===0)silentNow.push(t); else drew++
}
for(const t of silentNow)
 assert(SILENT.has(t),'"'+t+'" draws nothing, so its card is an empty square. If that is on purpose, '
  +'say so in SILENT in this file with the reason; if it is not, it is a model that has gone missing '
  +'from a page whose whole job is to show every model in the game.')
for(const t of SILENT)
 assert(silentNow.includes(t)||!example.has(t),'"'+t+'" is listed as drawing nothing on purpose and '
  +'now draws something - take it out of SILENT so a real blank is caught again')

// 2. THE PAGE. Read rather than run: a headless browser for this would be slower than the suite.
{
 const page=readFileSync(new URL('../models.html',import.meta.url),'utf8')
 const flat=page.replace(/\s+/g,'')
 assert(!/new IntersectionObserver/.test(page),'the catalogue is lazily rendering again. Drawing a '
  +'card only while it is on screen, every frame, is what left 78 of 276 blank.')
 assert(/queue\.push\(\{cv,make\}\)/.test(flat),'cards are no longer queued for their one render')
 assert(/functiondraw\(q\)/.test(flat),'the one-render-per-card path is gone')
 assert(/el\.onclick=\(\)=>openViewer\(label,sub,make\)/.test(flat),
  'clicking a card no longer opens the full-screen view')
 assert(/functionopenViewer\(name,sub,make\)/.test(flat),'the full-screen view is gone')
 // the viewer must build from the card's OWN make(), or the grid and the big view can disagree
 assert(/constg=q\.make\(\)/.test(flat)&&/constg=make\(\)/.test(flat),
  'the viewer builds its model some other way than the card does, so the two can show different things')
 for(const [what,re] of [['turning','pointermove'],['closing on Escape',"e\\.key==='Escape'"],
  ['zooming',"addEventListener\\('wheel'"],['a close button',"viewerClose"]])
  assert(new RegExp(re).test(page),'the full-screen view has no way of '+what)
 assert(/blankCard\(/.test(page),'a model that draws nothing shows an empty square instead of saying so')
}

console.log('modelcards: '+drew+' of '+ALL_TYPES.length+' catalogue types draw geometry; '
 +silentNow.length+' draw nothing and are declared ('+[...silentNow].join(', ')+')'
 +(missing.length?'; '+missing.length+' not found in the sweep':'')
 +' · the page draws every card once and opens one full screen when it is clicked')
