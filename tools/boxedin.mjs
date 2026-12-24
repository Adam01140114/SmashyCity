// GETTING BOXED IN, and getting out of it.
//
// Robert: "also make getting boxed in/arrested less forgiving, right now its away to easy to be
// surrounded by cops and just get away by doing bare mimum movments to reset the boxed in thing".
//
// The old rule was a switch with a hair trigger: under 3.2 m/s with a cruiser alongside the bar
// filled, and one metre per second over that it stopped filling AND drained two and a half times
// faster than it had filled. Rocking back and forth inside a four-car box was a complete answer to
// being surrounded - you were never taken and you never had to escape either.
//
// So this check is not about the numbers. It plays out the exploit: a car hemmed in by cruisers,
// twitching, and asks whether twitching gets you out. It has to not.
import assert from 'node:assert/strict'
import {captureDelta,BOX_SLOW,BOX_FREE,SHAKE,CLEAR} from '../city/pursuit.js'

const H=1/60
// drive a bar for `secs` at a speed produced by `drive(t)`, with `cops(t)` cars on you
function run(secs,drive,cops,{walker=false,bust=1,from=0}={}){
 let cap=from,peak=from
 for(let i=0;i<secs/H;i++){
  const t=i*H
  cap=Math.max(0,Math.min(1,cap+captureDelta(cops(t),drive(t),walker,bust)*H))
  peak=Math.max(peak,cap)
 }
 return {cap,peak}
}
const busted=r=>r.peak>=1

// 1. THE EXPLOIT. Four cruisers around you and the bar already half up; you shuffle - nudge forward,
//    nudge back, never getting anywhere, exactly what Robert described. Ten seconds of it.
{
 const shuffle=t=>2.2+2.4*Math.sin(t*4.5)          // 0 to 4.6 m/s, going nowhere
 const r=run(10,shuffle,()=>4,{from:.5})
 assert(busted(r),'ten seconds of shuffling inside a ring of four cruisers and you are still not '
  +'taken - the bar reached '+r.peak.toFixed(2)+'. This is the exploit, not a corner case')
}

// 2. AND THE WAY OUT HAS TO STILL BE THERE. Actually driving out of the box - getting clear of them -
//    clears the bar. Otherwise this is not a harder game, it is one you cannot escape.
{
 const r=run(4,()=>22,t=>t<.6?4:0,{from:.9})
 assert(r.cap===0,'breaking clean out of a four-car box at 22 m/s left the bar at '+r.cap.toFixed(2)
  +' after three and a half seconds free - escaping has to work or the mechanic is a death sentence')
}

// 3. The difference between the two, which is the whole change: with cars still on you the bar
//    hardly ebbs however fast you are moving, and only being CLEAR of them drains it quickly.
{
 assert(captureDelta(0,0)<0,'standing still with nobody on you still fills the bar')
 assert(captureDelta(3,30)<0,'flat out at 30 m/s with three cruisers on you still fills the bar')
 const hemmed=-captureDelta(3,30), free=-captureDelta(0,30)
 assert(free>hemmed*2.5,'getting clear of them drains the bar at '+free.toFixed(2)+' a second and '
  +'staying in among them at '+hemmed.toFixed(2)+' - too close together. Movement inside the box is '
  +'then as good as escaping it, which is the bug')
 assert(hemmed>0,'while cars are on you the bar does not ebb at all - a brush past a parked cruiser '
  +'would be a life sentence')
}

// 4. It is a matter of DEGREE now, not a threshold. Crawling counts most, a jog counts for something,
//    a genuine run does not count at all - and the boundary is a speed you have to work for.
{
 const at=v=>captureDelta(2,v)
 assert(at(0)>at(5)&&at(5)>at(8)&&at(8)>0,'the fill does not taper with speed: it is still the switch '
  +'that let one metre per second turn it off ('+[0,5,8].map(v=>at(v).toFixed(2)).join(' / ')+')')
 assert(at(BOX_FREE+.01)<0,'past '+BOX_FREE+' m/s the bar should be ebbing, not filling')
 assert(BOX_FREE>7,'you break the hold at '+BOX_FREE+' m/s - that is a nudge, not an escape attempt')
 // and the taper must not be so shallow that crawling is barely better than running
 assert(at(0)>at(BOX_FREE-1)*3,'crawling fills at '+at(0).toFixed(2)+' and all but running at '
  +at(BOX_FREE-1).toFixed(2)+' - the taper is so flat that speed hardly matters')
}

// 5. More of them is worse. It never was past the second car, which is why a four-car box felt the
//    same as one cruiser sitting next to you.
{
 const one=captureDelta(1,0),four=captureDelta(4,0)
 assert(four>one*1.6,'one cruiser fills at '+one.toFixed(2)+' and four at '+four.toFixed(2)
  +' - being surrounded has to be worse than being followed')
 assert(captureDelta(9,0)===four,'the count is unbounded: a traffic jam of police would take you '
  +'instantly through no fault of your own')
}

// 6. A single cruiser pinning you still takes about as long as it always did - this was not meant to
//    make ordinary policing brutal, only to close the shuffle.
{
 const r=run(3.2,()=>0,()=>1)
 assert(busted(r),'one cruiser beside a stopped car takes longer than 3.2 s to make an arrest')
 assert(!busted(run(2.4,()=>0,()=>1)),'one cruiser takes you in under 2.4 s flat - that is quicker '
  +'than it ever was and quicker than you can react to')
}

// 7. The perks still work, and on foot it is faster (you have no car to be quick in).
{
 assert(captureDelta(2,0,false,.5)===captureDelta(2,0)*.5,'the arrest perk no longer halves the rate')
 assert(captureDelta(1,0,true)>captureDelta(1,0),'an officer on you on foot is no worse than a car')
 assert(captureDelta(1,2.5,true)<captureDelta(1,2.5),'running on foot at 2.5 m/s holds you as hard '
  +'as sitting in a car at the same speed - you cannot get a car up to a walk and call it an escape')
}

const sh=run(10,t=>2.2+2.4*Math.sin(t*4.5),()=>4,{from:.5})
console.log('boxed in: shuffling inside four cruisers from half a bar is an arrest in '
 +(() => {let c=.5;for(let i=0;;i++){c=Math.min(1,c+captureDelta(4,2.2+2.4*Math.sin(i*H*4.5))*H);if(c>=1)return (i*H).toFixed(1)}})()
 +'s (it used to be never) · the hold tapers from '+captureDelta(4,0).toFixed(2)+'/s at a crawl to '
 +'nothing at '+BOX_FREE+' m/s, and the bar ebbs at '+SHAKE+'/s while they still have you against '
 +CLEAR+'/s once you are clear · peak '+sh.peak.toFixed(2))
