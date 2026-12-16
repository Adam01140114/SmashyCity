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

export function chaseLead(state,a,speed,dt,reduce){
 const weight=Math.min(1,speed/28)
 const target=reduce||a.forward<1||a.air>.05?0:Math.max(-.19,Math.min(.19,a.omega*.105))*weight
 state.lead=reduce?0:(state.lead||0)+(target-(state.lead||0))*(1-Math.exp(-dt*6))
 return state.lead
}
