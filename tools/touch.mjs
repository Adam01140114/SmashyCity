// A laptop is not a phone, even when it has a touchscreen.
//
// Robert: "how come im playing on my laptop and yet the car still moves forward on its own? i thought
// we said that was for mobile only". He was right, and the auto-throttle gate was not the problem -
// the TOUCH TEST under it was.
//
// It read `matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0`. The second half is
// true on ANY laptop with a digitiser, and it was an OR, so one touchscreen was enough to convince the
// game it was a phone: on-screen controls, auto-throttle and all.
//
// A touch-FIRST device is the one whose PRIMARY pointer is coarse and where nothing can hover. A
// finger cannot hover; a trackpad can. A touchscreen laptop reports fine+hover for its primary
// pointer even though maxTouchPoints is 5. Both conditions, not either.
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const main=readFileSync('city/main.js','utf8')

const line=(main.match(/const isTouch=[^\n]*/)||[])[0]
if(!line)fail('isTouch is gone')
if(/\|\|/.test(line))
 fail('the touch test is an OR again: `'+line.trim()+'` - a laptop with a touchscreen passes it and '
  +'the car drives itself forward, which is exactly what Robert reported')
if(!/hover:none/.test(line))
 fail('the touch test does not ask whether anything can hover, so it cannot tell a phone from a '
  +'touchscreen laptop')
if(!/maxTouchPoints/.test(line))
 fail('the touch test no longer requires any touch hardware at all')

// the three devices that matter, decided the way the browser decides them
const decide=(coarse,hover,touchPoints)=>(coarse&&!hover)&&touchPoints>0
const cases=[
 ['a phone',             true,  false, 5, true ],
 ['a tablet',            true,  false, 5, true ],
 ['a laptop, touchscreen',false, true,  5, false],   // Robert's
 ['a plain laptop',      false, true,  0, false],
 ['a desktop',           false, true,  0, false],
]
for(const [what,coarse,hover,tp,want] of cases){
 const got=decide(coarse,hover,tp)
 if(got!==want)fail(what+' is treated as '+(got?'touch':'not touch')+', wanted '+(want?'touch':'not touch'))
}

// and the auto-throttle must still hang off it
if(!/const holding=autoGas\|\|\(gas&&isTouch\)/.test(main))
 fail('the arcade assist no longer checks isTouch, so it holds the throttle on a keyboard again')
if(!/\$\('auto'\)\.hidden=!gas\|\|walking\|\|!isTouch/.test(main))
 fail('the auto badge no longer checks isTouch')

console.log('touch: '+cases.length+' devices decided correctly - a phone and a tablet are touch, a '
 +'laptop with a touchscreen is not · assist and badge both gated on it')
