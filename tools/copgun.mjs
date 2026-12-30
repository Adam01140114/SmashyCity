// AN OFFICER ON FOOT SHOOTS AT YOUR CAR, AND A CAR TAKEN TO ZERO BLOWS UP.
//
// Robert, two asks in one breath: "make it so that police officers on foot try to shoot your car and
// deal damage to it. also if youre in your car and it get damanged down to zero health then it should
// blow up and consider you wasted."
//
// Before this an officer on foot could only GRAB you, which he cannot do to a moving car, so in a car
// chase the pavement was empty of anything that could touch you - and a car at zero hull tipped you
// out on foot, hurt but alive, so a hull bar was something you could spend to nothing and walk away
// from.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
// Read out of the file rather than imported: city/foot.js pulls in the whole character renderer (and
// real THREE) to be loaded, which a check has no business booting. Same text the game uses.
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const nums=/export const GUN_FROM=([\d.]+),GUN_NEAR=([\d.]+),GUN_FAR=([\d.]+),GUN_RELOAD=([\d.]+),GUN_SPREAD=([\d.]+)/
 .exec(read('city/foot.js'))
assert(nums,'cannot find the officer gun numbers in city/foot.js')
const [,GUN_FROM,GUN_NEAR,GUN_FAR,GUN_RELOAD,GUN_SPREAD]=nums.map(Number)
const foot=read('city/foot.js'),game=read('city/game.js'),flat=s=>s.replace(/\s+/g,'')

// 1. THE NUMBERS ARE A CHASE, not a firing squad and not a wave.
assert(GUN_FROM>=1&&GUN_FROM<=3,'officers start shooting at '+GUN_FROM+' stars - at one extreme a '
 +'parking ticket is a gunfight, at the other nobody ever sees it')
assert(GUN_NEAR>=2,'an officer opens fire from '+GUN_NEAR+' m, which is close enough to be a grab')
assert(GUN_FAR>=20&&GUN_FAR<=70,'he shoots from '+GUN_FAR+' m: either he cannot reach a car that is '
 +'driving away, or he is sniping across the city')
assert(GUN_RELOAD>=.6,'a reload of '+GUN_RELOAD+' s is automatic fire from a pistol')
assert(GUN_SPREAD>0,'every shot is dead on, so a standing officer drains a hull with no way to drive '
 +'out of it - a chase has to be winnable')

// 2. HE USES THE PLAYER'S OWN GUN CODE. One kind of bullet, one set of rules: the trace, the sparks,
//    the glass, the hull damage and the wreck all come from walker.js shoot().
assert(/import\{shoot\}from'\.\/walker\.js'/.test(flat(foot)),
 'city/foot.js no longer uses the shared shoot() - a second kind of bullet with its own rules is how '
 +'two things that look identical start behaving differently')
assert(/shoot\(g,f,aim\+/.test(flat(foot)),'an officer never fires')
assert(/f\.kind==='cop'&&!f\.down&&!f\.scared&&p===q\.car/.test(flat(foot)),
 'the shot is not aimed at the player\'s CAR, which is the whole of what was asked for')
assert(/gap>GUN_NEAR&&gap<GUN_FAR/.test(flat(foot)),'the range band is gone')
assert(/f\.gun=GUN_RELOAD\*/.test(flat(foot)),'there is no reload, so he fires every frame')

// 3. AND HE IS THERE AT ALL. Officers used to leave their cars only for a player ON FOOT.
assert(/constdrv=!w&&g\.level>=GUN_FROM/.test(flat(foot)),
 'officers still only get out for a player on foot, so in a car chase there is nobody to shoot')

// 4. ZERO HULL IS AN EXPLOSION AND AN ENDING.
assert(/if\(q\.car\.hp<=0&&q\.car\.z<\.3\)\{/.test(flat(game)),
 'a car at zero hull no longer ends the run')
assert(/boom\(this,a\.x,a\.y,\(a\.z\|\|0\)\+\.35,blastSize\(a\),60,'',1\)/.test(flat(game)),
 'the car does not blow up - it just stops')
// ...in THAT branch, not somewhere else in the file. The first version of this looked for
// lose(q,'Wasted') anywhere in game.js and passed happily while the wreck branch went back to
// ejecting you - because being wasted on foot has always used the same words a few lines below.
assert(/if\(q\.car\.hp<=0&&q\.car\.z<\.3\)\{constа?a=q\.car;?if\(!a\.blewAt\)\{[^}]*\}this\.lose\(q,'Wasted'\)/
 .test(flat(game).replace(/\u0430/g,'a')),
 'a car at zero hull does not blow up and count as wasted - it ends some other way')
assert(/if\(!a\.blewAt\)/.test(flat(game)),'nothing stops the same car exploding every frame')
// deep water is still a swim, not a fireball
assert(/if\(q\.car\.wet>1\.12\)this\.eject\(q,true\)/.test(flat(game)),
 'a car sinking in deep water now explodes instead of letting you swim out')

console.log('copgun: officers leave their cars for a driver from '+GUN_FROM+' stars and fire on it '
 +'between '+GUN_NEAR+' and '+GUN_FAR+' m, every '+GUN_RELOAD+' s, through the same shoot() the '
 +'player uses · a car at zero hull explodes and counts as wasted, and deep water is still a swim')
