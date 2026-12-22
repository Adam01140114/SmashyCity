// Four people on one couch.
//
// Robert: "also make the game be up to 4 players couch coop not just 2". Almost nothing needed new
// ideas; what it needed was finding every place that had quietly written down "2". Each one failed
// differently - some threw, some silently handed two players the same state - so this check hunts
// hard pairs rather than testing one happy path.
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const main=readFileSync('city/main.js','utf8')
const html=readFileSync('index.html','utf8')
const scene=readFileSync('city/scene.js','utf8')
const third=readFileSync('city/third.js','utf8')

// --- the page has a slot per player -----------------------------------------------------------------
for(const [cls,what] of [['phud','HUD strip'],['enterTip','action prompt'],['cross','crosshair'],['seat','garage seat']]){
 const n=(html.match(new RegExp('class="'+cls+'"','g'))||[]).length
 if(n<4)fail('the page has only '+n+' of the '+what+' - players three and four get none')
}

// --- the layout gives three or four players a quarter each --------------------------------------------
const views=main.slice(main.indexOf('function views('),main.indexOf('function aimAt('))
if(!views)fail('views() is missing')
if(!/n===2/.test(views))fail('views() no longer special-cases two players')
if(!/\(i%2\)\*W\/2/.test(views)||!/Math\.floor\(i\/2\)\*H\/2/.test(views))
 fail('views() does not lay three or four players out in quarters')

// --- nothing per-player may be a hard pair ------------------------------------------------------------
const pairs=[
 [/const navs=\[new Nav,new Nav\]/,'navs','a third player had no sat-nav and the frame threw every tick'],
 [/const looks=\[\{yaw:0[^\]]*\}\]/,'looks','two players would share one camera direction'],
 [/zoom:\[1,1\]\s*,/,'prefs.zoom','players three and four had no zoom setting'],
 [/previous=\[\[\],\[\]\]/,'previous','pads three and four had no previous-button state'],
 [/sprintOn=\[false,false\]\s*,/,'sprintOn','only two players could sprint'],
 [/const seats=\[0,1\]\.map/,'seats','the garage only built two seats'],
]
for(const [re,name,why] of pairs) if(re.test(main))
 fail(name+' is still a hard pair of two - '+why)
if(/for\(let i=0;i<2;i\+\+\)/.test(main))
 fail('a HUD loop still runs to a hard 2, so the third and fourth quarters get no strip or prompt')

// --- the renderers make a camera per view, rather than keeping a fixed set -----------------------------
if(/this\.cams=\[\{\},\{\}\]/.test(scene))fail('the 2D scene still has exactly two cameras')
if(!/this\.cams\[ci\]\|\|\(this\.cams\[ci\]=\{\}\)/.test(scene))
 fail('the 2D scene does not make a camera on demand, so it can fall behind the number of views again')
if(/this\.cams=\[new T\.PerspectiveCamera[^\]]*,\s*new T\.PerspectiveCamera/.test(third))
 fail('the 3D view still has exactly two cameras')
if(!/camFor\(i\)\{return this\.cams\[i\]\|\|/.test(third))
 fail('the 3D view has no camFor(): players three and four draw with an undefined camera')
if(/this\.cams\[i\]/.test(third.replace(/camFor\(i\)\{[^}]*\}/,'')))
 fail('something still reads this.cams[i] directly instead of going through camFor')

// --- the constructor must still finish ------------------------------------------------------------------
// camFor was once spliced into the middle of the constructor, which closed it early: this.booms and
// everything after stopped being set up and the whole 3D view went black. Order matters.
const ctor=third.slice(third.indexOf(' this.m=new Mesher'),third.indexOf('camFor(i){'))
if(!/this\.booms=\[\]/.test(ctor))
 fail('this.booms is no longer set up before camFor - the constructor is being closed early again')

// --- the computer buddy is a TWO-player option ------------------------------------------------------------
if(!/const cpuP2=\(\)=>[^\n]*g\.players\.length===2/.test(main))
 fail('cpuP2 is not limited to exactly two players: with four it turns the split screen off entirely')

// --- players three and four have no keys, and must not crash on that ----------------------------------------
if(!/const K=KEYMAP\[i\]\|\|NOKEYS/.test(main))
 fail('KEYMAP[i] is read without a fallback - player three has no layout and the first key read throws')
if(!/for\(let i=2;i<g\.players\.length;i\+\+\)out\.push/.test(main))
 fail('nothing gathers controls for players three and four')

// --- and the count itself ---------------------------------------------------------------------------------
if(/prefs\.players=prefs\.players===2\?2:1/.test(main))fail('the saved player count is still clamped to 1 or 2')
if(!/Math\.min\(4,Math\.max\(1/.test(main))fail('the player count is not clamped to 1..4')
const who=(html.match(/<div id="who"[^>]*>([\s\S]*?)<\/div>/)||[])[1]||''
const buttons=(who.match(/<button/g)||[]).length
if(buttons<5)fail('the garage offers only '+buttons+' choices: there is no way to pick three or four players')
if(!/4 players/.test(who))fail('the garage has no "4 players" button')

// --- and the row of choices has to survive having five things in it ----------------------------------
// Adding "3 players" and "4 players" pushed the row past the width of the garage panel, and a plain
// flex row does not give: "Online" was cut off mid-word on a desktop and would have been worse on a
// phone. It wraps now, so the row holds whatever it is given at any width.
const style=readFileSync('style.css','utf8')
const row=(style.match(/\.choices\{[^}]*\}/)||[])[0]||''
if(!row)fail('cannot find the .choices rule')
if(!/flex-wrap:\s*wrap/.test(row))
 fail('the crew-choice row does not wrap: a fifth button is cut off rather than moved to a new line')

console.log('four players: '+buttons+' crew choices, 4 of every HUD slot, quarters for 3-4, cameras made '
 +'on demand in both renderers, no hard pair left in '+pairs.length+' per-player arrays')
