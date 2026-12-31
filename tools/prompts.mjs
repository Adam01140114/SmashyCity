// Every action tells you how to do it.
//
// Robert: "we should also have like UI elements which tell you what you can do liek when you go up to
// a car and it says 'Press A to steal' we should apply that to any action that can be done".
//
// The floating prompt knew about exactly one thing: a car. But E on foot also takes you out of a
// building, up or down a tower, and in through a door - all of them silent, so you had to already
// know they existed. The rule this holds is simple: **every branch of act() has a prompt**, and every
// button a prompt names is labelled for a pad as well as a keyboard.
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const main=readFileSync('city/main.js','utf8'),game=readFileSync('city/game.js','utf8')

// --- what act() can actually do -------------------------------------------------------------------
const act=game.slice(game.indexOf(' act(q){'),game.indexOf(' act(q){')+520)
if(!act)fail('cannot find act() in game.js')
const branches=[['carNear','board a car'],['exitNear','leave a building'],['towerNear','use a tower'],['doorNear','go in a door']]
for(const [fn,what] of branches) if(!act.includes(fn))
 fail('act() no longer has a '+fn+' branch - this check is out of date, not the game')

// --- and every one of them is named by the prompt ---------------------------------------------------
const here=main.slice(main.indexOf('function actionHere('),main.indexOf('function actKey('))
if(!here)fail('actionHere() is missing: the floating prompt cannot cover more than cars')
// Each branch has to CALL the finder and RETURN a prompt from what it found. Checking only that the
// name appears is the trap that let `const out=null;void _exitNear` pass: the name was still there and
// the action was still silent. Counting a mention is not measuring a behaviour.
const feeds=[
 [/const a=carNear\(g,w\)[\s\S]{0,40}if\(a\)return \{/,'board a car'],
 [/const out=_exitNear\(g,w\)[\s\S]{0,40}if\(out\)return \{/,'leave a building'],
 [/const t=_towerNear\(g,w\)[\s\S]{0,40}if\(t\)return \{/,'use a tower'],
 [/const d=_doorNear\(g,w\)[\s\S]{0,40}if\(d\)return \{/,'go in a door'],
]
for(const [re,what] of feeds) if(!re.test(here))
 fail('nothing prompts you to '+what+': the finder is not feeding a prompt, so that action is silent')
for(const word of ['enter','go outside','go inside','take the lift','go up','go down'])
 if(!here.includes("'"+word) && !here.includes(word+"'"))
  fail('the prompt has no wording for "'+word+'"')

// --- the prompt names a BUTTON, and the right one for the pad ----------------------------------------
// THE PROPERTY, NOT THE EXACT TEXT. This asked for the whole expression spelled one particular way
// and broke when the prompt learned to say "Tap" on a phone - the key and the deed moved either
// side of a conditional and the regex could no longer see them, though both were still there. The
// fourth check in one day to fail on correct code for this reason; AGENTS.md now has a rule about
// it. What has to be true is that the prompt names the control AND says what it does, and that on
// a touch device it asks before naming a key nobody has.
{
 // There are two `const txt=` in main.js - the HUD strip and the floating prompt - so this takes the
 // one that is about an interaction. Matching the first was how the first version of this fix read
 // the wrong line and failed on a file that was correct.
 const line=(main.match(/const txt=[^\n]*a\.what[^\n]*/)||[''])[0]
 if(!line) fail('the floating prompt no longer builds its text in one place, so nothing here can '
  +'tell whether it names a control at all')
 if(!/actKey\(/.test(line)) fail('the floating prompt does not name the action button alongside what '
  +'it does: '+line.slice(0,120))
 if(!/a\.what/.test(line)) fail('the floating prompt names a button but not what it does: '+line.slice(0,120))
 if(!/touching\(\)/.test(line)) fail('the floating prompt names a key without asking whether this is '
  +'a touch device, so a phone is told to press something it has not got: '+line.slice(0,120))
}
for(const fn of ['actKey','fireKey','viewKey','boostKey']){
 // Bounded at the function's OWN closing brace, not by a character count. A fixed window runs off the
 // end into the next function - and the next function here is another key helper that still has the
 // pad check, so a pad-blind viewKey read as fine. That is three times this session a fixed-size
 // window over source has produced a false pass.
 const at=main.indexOf('function '+fn+'(')
 if(at<0)fail(fn+' is missing')
 const end=main.indexOf('\n}',at)
 if(end<0)fail('cannot find the end of '+fn)
 const body=main.slice(at,end)
 if(!/lastUsed\[pi\]==='pad'/.test(body))fail(fn+' never checks whether a pad is in use: it will show a keyboard key to a controller player')
 for(const brand of ['ps:','nin:','xbox:'])if(!body.includes(brand))
  fail(fn+' has no '+brand.replace(':','')+' label, so that controller shows the wrong button')
}

// --- the new turbo has to announce itself once --------------------------------------------------------
if(!/boostKey\(q\.idx\)/.test(main))fail('nothing ever tells the player the turbo exists')
if(!/shownBoost\[q\.idx\]/.test(main))fail('the turbo hint has no "once" flag, so it nags for the whole game')

// --- and reviving, which is the one Robert named ------------------------------------------------------
if(!/is down '\+dist\(d\)\+' away: stay beside them to revive/.test(main))
 fail('a downed teammate no longer tells you how to revive them')

console.log('prompts: all '+branches.length+' act() branches named by actionHere · 4 key helpers, each '
 +'pad-aware across 3 brands · turbo announces itself once · revive still explains itself')
