// Player controls only. Steering response, handbrake yaw, rear grip in a
// slide, body frequency, engine pitch and low harmonic gain.
const tune=(rack,yaw,rear,hz,tone,bass)=>({rack,yaw,rear,hz,tone,bass})
const road=tune(1,1,1,15,1,1)
const profiles={
 sport:tune(1.13,1.04,1.06,18,1.09,.86),
 mini:tune(1.17,.95,1.17,17,1.16,.72),
 muscle:tune(.98,1.1,.77,14,.81,1.44),
 pickup:tune(.94,.94,1.05,14,.86,1.19),
 van:tune(.9,.89,1.14,13,.78,1.24),
 truck:tune(.88,.92,1.08,13,.76,1.32),
 buggy:tune(1.08,1,1.04,13,1.13,.84),
 hypercar:tune(1.18,1,1.32,21,1.23,.74)
}
export const profile=p=>p.label==='Hypercar'||p.label==='Gold edition'||p.label==='Career champion'?profiles.hypercar:profiles[p.kind]||road

// Integrate body motion separately from the wheel contact plane.
export function body(a,roll,pitch,rate,h){
 const damping=1.49*rate
 a.rollV=((a.rollV||0)+(roll-a.lean)*rate*rate*h)/(1+damping*h)
 a.pitchV=((a.pitchV||0)+(pitch-a.pitch)*rate*rate*h)/(1+damping*h)
 a.lean+=a.rollV*h
 a.pitch+=a.pitchV*h
}

const unit=x=>Math.max(0,Math.min(1,x))
const bound=(x,limit)=>Math.max(-limit,Math.min(limit,x))
const rad=Math.PI/180

// The first third of the signal describes loading before breakaway.
// Reserve the rest for judging the angle through a sustained power slide.
export function tireCue(a){
 if(a.air>0||a.flip||a.forward<=1||!a.gripEdge)return 0
 const angle=Math.abs(a.tireAngle),edge=a.gripEdge
 const start=Math.min(edge*.36,4*rad)
 const preload=unit((angle-start)/(edge-start))
 const slide=unit((angle-edge)/(34*rad-edge))
 return Math.sign(a.tireAngle)*unit((a.v-4)/10)*(.34*preload+.66*slide)
}

export function drivingSound(a){
 const road=['road','bridge','stone'].includes(a.surface)
 const contact=road&&!a.air&&!a.flip
 const intensity=contact?Math.abs(tireCue(a)):0
 const throttle=unit(a.gas||0)
 return {
  intensity,
  gain:.42*intensity+ (contact?.07*(a.brake||0)*unit(a.v/15):0),
  frequency:960+1110*intensity,
  load:throttle*(a.air?.18:unit(.68+2.6*(a.pitch||0)+.24*intensity))
 }
}

export function chaseLead(state,a,speed,dt,reduce){
 const cue=reduce?0:tireCue(a)
 const ease=1-Math.exp(-dt*12)
 state.lead=reduce?0:(state.lead||0)+(cue*.052-(state.lead||0))*ease
 state.bank=reduce?0:(state.bank||0)+(-cue*.018-(state.bank||0))*ease
 return state.lead
}

// Keep the rear of the car in view as the driver countersteers.
// Filter the signed offset separately from the car's changing heading.
export function followCar(state,a,dt,reduce){
 const lead=chaseLead(state,a,a.v,dt,reduce)
 const delta=a.a-state.yaw
 const decay=Math.exp(-dt*12)
 const lag=Math.atan2(Math.sin(delta),Math.cos(delta))*decay
 state.yaw=a.a-bound(lag+lead*1.6*(1-decay),10*rad)
 return reduce?0:bound((a.a-state.yaw)*.25+lead,.085)
}

// Animate body travel independently of the contact plane. Use the same
// angles to compensate the wheel centers so the tires stay grounded.
//
// The bank used to be scaled to .8 of the body's own roll. It is drawn 1:1 now, because the thing it
// was guarding against is not a problem: third.js lifts each wheel back onto the road by
// bank*trackHalf, so the car banks on its springs rather than tipping as one lump, and what that
// costs is the OUTER SILL's clearance - half a track times the angle. At physics.js ROLL_MAX (0.2
// rad) plus this line's own tyre cue, the lowest body in the game still floats about 4.5 cm over the
// tarmac. Below the ceiling, which is nearly always, there is more room than that.
export function suspension(a,pose={}){
 const cue=a.who==='player'||a.who==='police'?tireCue(a):0
 pose.bank=(a.lean||0)-.031*cue
 pose.pitch=(a.pitch||0)*(a.who==='player'?1.12:1)
 return pose
}
