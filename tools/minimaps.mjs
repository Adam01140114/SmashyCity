// Every player gets a minimap, and keeps it.
//
// There was one radar: pinned to the corner of the whole window and always drawn for the FIRST view.
// In split screen that means one player has a map and the other does not, and which one depends on
// whether the split runs down the middle or across. Worse, nothing redrew it for a player who had
// been down, so a revived player could come back without one.
//
// This check reads the draw loop rather than the look of it: that the radar is drawn once per VIEW,
// that each is placed inside its own view's rectangle, and that nothing in the loop asks whether the
// player is up before giving them one.
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const src=readFileSync('city/main.js','utf8')

// the radar block, from the throttle to the end of its loop
const at=src.indexOf('if(age-lastRadar>')
if(at<0)fail('cannot find the radar draw block in main.js')
// bounded at the end of the block itself, not by a character count - a fixed window runs off the end
// into unrelated code and then the checks below are reading somebody else's lines
const end=src.indexOf('lastRadar=age',at)
if(end<0)fail('cannot find the end of the radar draw block')
const block=src.slice(at,end)

// --- one per view, not one for vs[0] ------------------------------------------------------------
if(/city\.radar\([^)]*vs\[0\]/.test(block))
 fail('the radar is still drawn for vs[0] only - the second player has no minimap')
if(!/for\s*\(\s*let\s+i\s*=\s*0\s*;\s*i\s*<\s*vs\.length/.test(block))
 fail('the radar is not drawn once per view, so the number of maps cannot follow the number of players')
const calls=(block.match(/city\.radar\(/g)||[]).length
if(calls!==1)fail('expected exactly one city.radar call inside the per-view loop, found '+calls)

// --- each map lands in its own half ---------------------------------------------------------------
if(!/v\.x0/.test(block)||!/v\.y0|v\.h/.test(block))
 fail('the maps are not positioned from their view rectangle, so they all stack in one corner')

// --- and a downed or revived player keeps theirs --------------------------------------------------
for(const bad of [/\.down/,/\.out\b/,/q\.dead/]) if(bad.test(block))
 fail('the radar loop tests a player\u2019s state ('+bad+') - a downed player would lose their map and '
  +'might not get it back on revive')

// --- the clones must not duplicate ids ------------------------------------------------------------
const fn=src.slice(src.indexOf('function radarFor('),src.indexOf('function radarFor(')+700)
if(!fn)fail('radarFor is missing')
if(!/querySelectorAll\('\[id\]'\)/.test(fn))
 fail('a cloned radar keeps every id inside it, so `region` resolves to a copy and the real one stops updating')

// --- the styling must not hang off an ID ---------------------------------------------------------
// This is the half the source-reading above cannot see, and it cost a round of looking at the game to
// find. The radar's CSS was keyed to #radarWrap, #radar and #region. A second radar is a CLONE with a
// different id, so it matched none of those rules: it laid itself out as an unstyled 820px block
// across the top of the screen, and its canvas drew at its intrinsic 300px over the middle of both
// halves. Every rule has to be reachable by a second copy, so none of them may be an id selector.
const css=readFileSync('city/city.css','utf8')
for(const bad of ['#radarWrap','#radar{','#radar,','#region{','#region,']) if(css.includes(bad))
 fail('`'+bad+'` styles the radar by ID - a cloned radar matches none of it and renders unstyled')
if(!/\.radarWrap/.test(css))fail('no .radarWrap class rule: nothing styles the radars at all')
if(!/\.radarWrap\s+canvas/.test(css))fail('nothing sizes a radar canvas by class, so a clone draws at its intrinsic size')
const html=readFileSync('index.html','utf8')
if(!/id="radarWrap"[^>]*class="[^"]*radarWrap/.test(html))
 fail('the radar in the page does not carry the radarWrap class, so the class rules never apply')

// --- and views() has to actually produce one per player -------------------------------------------
const vw=src.slice(src.indexOf('function views('),src.indexOf('function views(')+420)
if(!/g\.players\.map/.test(vw))fail('views() does not build one view per player')

console.log('minimaps: one radar per view ('+calls+' call in a per-view loop), placed from each view\u2019s '
 +'rectangle, no state test in the loop - a downed or revived player keeps their map')
