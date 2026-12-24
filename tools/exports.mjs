// ONE EXPORT, ONE NAME - across the whole of city/.
//
// This exists because of a break I caused. Splitting the props into per-category files, I generated
// city/models-rail.js exporting `railModel` - and city/rail.js has exported a `railModel` since long
// before. models.js imported both. The page went blank: "Identifier 'railModel' has already been
// declared", every module dead, the whole game down. An agent working on something else noticed and
// told me, which is the only reason it was minutes rather than longer.
//
// What makes it worth a check of its own is that NOTHING here could have caught it.
// tools/typenames.mjs asks whether two model FUNCTIONS claim the same type name - a different
// question, and it passed. tools/parses.mjs parses each module alone, and each one was valid; the
// collision only exists at the point they are imported together. The game refusing to start is not a
// check, it is a symptom, and it only shows up if somebody happens to load the page.
//
// So: every exported name in city/, gathered, and no two files may export the same one. It is a
// weaker rule than JavaScript needs - two files CAN export the same name as long as nobody imports
// both - but the weaker rule is the one worth having, because "as long as nobody imports both" is a
// condition that is true until somebody writes one line, and the failure is total.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'fs'

const dir=new URL('../city/',import.meta.url)
const files=readdirSync(dir).filter(f=>f.endsWith('.js'))
assert(files.length>80,'only '+files.length+' files in city/ - the sweep is not finding the codebase, '
 +'and a check that looks at nothing passes at nothing')

// `export function foo`, `export const foo=`, `export class foo`, `export let foo`, and the
// `export {a,b as c}` list form. Not `export default` and not `export * from`, neither of which can
// collide this way.
const EXPORTS=/^export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm
const LIST=/^export\s*\{([^}]*)\}/gm

const where=new Map()
const dupes=[]
for(const f of files){
 const src=readFileSync(new URL(f,dir),'utf8')
 const names=new Set()
 for(const m of src.matchAll(EXPORTS))names.add(m[1])
 for(const m of src.matchAll(LIST))
  for(const part of m[1].split(','))
   {const n=part.trim().split(/\s+as\s+/).pop().trim();if(/^[A-Za-z_$][\w$]*$/.test(n))names.add(n)}
 for(const n of names){
  if(where.has(n))dupes.push([n,where.get(n),f])
  else where.set(n,f)
 }
}

assert(where.size>200,'only '+where.size+' exported names found across '+files.length+' files - the '
 +'patterns are no longer matching how this codebase declares exports, so this check would pass '
 +'however many collisions there were')

// THE 45 THAT WERE ALREADY HERE. Measured, not guessed: every one of these is a name two files in
// city/ already export today. None of them is currently fatal, because no single module imports the
// same name from both - but every one is a landmine waiting for the line that does, and the failure
// when it comes is total: every module in the file dies at once.
//
// They are recorded rather than fixed because renaming 45 exports across a codebase while two dozen
// agents are editing it would cause more breakage than it prevents, and because the thing worth
// stopping is a NEW one. That is the shape of the bug that actually happened: a brand new file
// called its function railModel, and city/rail.js had exported railModel for years.
//
// So the rule is: no name may JOIN this list. Shrinking it is welcome; growing it is a break
// waiting to happen. If a new file wants a name that is already taken, rename it - it costs a line
// and it cannot take the game down.
const KNOWN=new Set(["AIR", "BERTH", "EDGE", "ISO", "KINDS", "MEDIAN", "REACH", "RISE", "SPAN", "TIMBER", "WATER", "bend", "block", "build", "bypass", "center", "contact", "distance", "district", "flying", "ground", "height", "itinerary", "lake", "landmark", "life", "line", "name", "paint", "placeOf", "prop", "quote", "raceStep", "record", "relief", "ride", "roadside", "route", "shore", "start", "step", "stops", "surface", "toScreen", "walkHeading"])

const fresh=dupes.filter(([n])=>!KNOWN.has(n))
if(fresh.length){
 const lines=fresh.map(([n,a,b])=>'  "'+n+'" is exported by BOTH '+a+' and '+b).join('\n')
 assert.fail(fresh.length+' NEW name(s) exported from two files in city/:\n'+lines
  +'\n\nImport both into one module and every module dies: "Identifier has already been declared", '
  +'blank page, no stack trace pointing anywhere useful. Rename one of them. Nothing else in this '
  +'repository can catch this: typenames.mjs asks a different question and parses.mjs checks each '
  +'file alone, where the collision does not exist yet.')
}

console.log('exports: '+where.size+' exported names across '+files.length+' files in city/ · '
 +dupes.length+' declared in two files, all of them already known and recorded · no new collision')
