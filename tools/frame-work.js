// How to measure what a frame costs. Paste into the page console, or run it through the browser tool.
// ---------------------------------------------------------------------------------------------------
// DO NOT measure the gap between frames. That is the rAF delivery interval, and it is capped: 16.6 ms
// when somebody is watching the window, and 33 ms or 50 ms or whatever the compositor feels like when
// nobody is. A whole night's worth of "16.6 ms median, unchanged" was measured that way. It was a true
// statement that the game was hitting vsync, and it would have read exactly the same if a change had
// taken the render from 8 ms to 15 - the interval cannot show you the headroom.
//
// Worse, the throttle lies about itself: with the window off screen, `document.visibilityState` still
// reports "visible" and `document.hidden` is still false while rAF delivers 19 Hz. Check the rate, not
// the flag.
//
// What is immune to all of it is the DURATION of the frame callback - the work the game actually does.
// Measure that.

// 1. Is the page being throttled? If this is far under 60, any interval measurement is worthless.
export const rafRate=async(ms=1500)=>{
 const t0=performance.now();let n=0
 await new Promise(res=>{const step=()=>{n++;performance.now()-t0<ms?requestAnimationFrame(step):res()};requestAnimationFrame(step)})
 return +(n/((performance.now()-t0)/1000)).toFixed(1)
}

// 2. What the game's frame actually costs. Wraps rAF, times each callback, restores itself.
//    Read the p95, not the median: the median is diluted by every small callback in the page.
export const frameWork=async(ms=2500)=>{
 const raf=window.requestAnimationFrame.bind(window)
 const times=[]
 window.requestAnimationFrame=cb=>raf(ts=>{const a=performance.now();cb(ts);times.push(performance.now()-a)})
 await new Promise(r=>setTimeout(r,ms))
 window.requestAnimationFrame=raf
 const t=times.filter(v=>v>.05).sort((a,b)=>a-b)
 if(!t.length)return null
 return {median:+t[t.length>>1].toFixed(1),p95:+t[Math.floor(t.length*.95)].toFixed(1),frames:t.length}
}

// Measured this way on 22 Dec, driving at 90 mph through every region touched that night, p95 frame work
// ran 5.0 to 10.0 ms against a 16.6 ms budget - heaviest on the Chocolate river (692 marshmallows) and
// the Rail line (a 48 m track in every chunk), which is where the most geometry went. Lightest on the
// Grand canal at 5.0.
