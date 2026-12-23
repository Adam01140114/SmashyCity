// Does every module in the game actually parse?
//
// This exists because a syntax error reached the browser twice in one session and the whole suite was
// green both times. The first was a stray `export` left by a sloppy replace; the second was worse,
// because it looked harmless: a `//` comment added INSIDE an array literal ate the rest of the line,
// closing brace and all.
//
//   fire:['KeyJ']   // (Q takes a screenshot),sprint:['ShiftLeft']},
//
// Nothing headless catches these. Most of the checks import the world modules, which do parse; the
// browser-only ones (main.js, third.js, scene.js, streets.js) touch `window` or `document` at import
// time, so no check could ever import them, and nothing else was reading them at all. The game came up
// as a blank page with a spinner, and the only way I found out was looking at it.
//
// Parsing is not importing. This compiles each file as a module - which checks its syntax and nothing
// else - without running a line of it, so the browser-only files are covered exactly like the rest.
import assert from 'assert'
import {readdirSync,existsSync} from 'fs'
import {execFileSync} from 'child_process'
import {fileURLToPath} from 'url'

const dir=new URL('../city/',import.meta.url)
const files=readdirSync(dir).filter(f=>f.endsWith('.js'))
assert(files.length>40,'only found '+files.length+' modules in city/ - this is not looking at the game')

// `node --check` is not good enough: it exits 0 on some ESM syntax errors in a .js file, because
// without "type":"module" it decides what it is looking at by trial. A real module parse is needed,
// and SourceTextModule wants a flag the suite does not pass - so this spawns ONE child node that has
// it, and that child compiles every file without evaluating a line of any of them.
const runner=`
import {readFileSync} from 'fs'
import vm from 'vm'
const out=[]
for(const path of process.argv.slice(1)){
 try{ new vm.SourceTextModule(readFileSync(path,'utf8'),{identifier:path}) }
 catch(e){ out.push(path+': '+String(e.message).split('\\n')[0]) }
}
process.stdout.write(JSON.stringify(out))
`
const paths=[
 ...files.map(f=>fileURLToPath(new URL(f,dir))),
 // the entry points too - they are the ones no other check can import
 ...['main.js','drive.js','scene.js','textures.js','sound.js']
   .map(f=>fileURLToPath(new URL('../'+f,import.meta.url)))
   .filter(p=>existsSync(p)),
]
let bad
try{
 const out=execFileSync(process.execPath,
  ['--experimental-vm-modules','--no-warnings','--input-type=module','--eval',runner,...paths],
  {encoding:'utf8',stdio:['ignore','pipe','pipe']})
 bad=JSON.parse(out)
}catch(e){
 throw new Error('could not run the parser: '+String(e.stderr||e.message).slice(0,300))
}
bad=bad.map(b=>b.replace(fileURLToPath(new URL('../',import.meta.url)),''))
assert(!bad.length,'these do not parse, so the game is a blank page:\n  '+bad.join('\n  '))
console.log('parses: '+files.length+' modules in city/ and the entry points, all syntactically valid')
