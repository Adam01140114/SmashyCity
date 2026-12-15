// District decisions use world coordinates only. No dependency on the streaming order.
const names = ['Beacon Bluffs', 'Summit Market', 'Foundry Valley']
const layouts = [
  ['Sunset Strip','Old town','The Heights','Pine forest','Orchards'],
  ['Old town','The Heights','Downtown','Orchards','Sunset Strip'],
  ['Freight yards','Downtown','Freight yards','Dry lake','Old town']
]
export function mix(seed,i,j) {
  let n = seed ^ Math.imul(i,374761393) ^ Math.imul(j,668265263)
  n = Math.imul(n ^ n >>> 13,1274126177)
  return (n ^ n >>> 16) >>> 0
}
const plans = new Map()
export function region(seed) {
  if (!plans.has(seed)) {
    const n = mix(seed,13,51), kind = n%3
    if (plans.size > 64) plans.clear()
    plans.set(seed,{kind,name:names[kind],side:n&16?1:-1,crest:148+(n>>>8)%68,phase:(n>>>16)%5})
  }
  return plans.get(seed)
}
export const tutorial = (i,j) => (i===-1||i===0)&&(j===-1||j===0)
export function district(seed,i,j) {
  if (skyBlock(seed,i,j))return "Pine forest"
  if (tutorial(i,j)) return i===0?'Bluewater Bay':'Sunset Strip'
  if (Math.max(Math.abs(i+.5),Math.abs(j+.5))>9) return null
  const {kind,side,phase}=region(seed)
  const across=side===1?i:-1-i
  if (kind===0 && i===0) return 'Bluewater Bay'
  if (j>=1 && j<=3 && (i===0||i===-1)) {
    if (kind===0) return 'Sunset Strip'
    return kind===1 ? (j===2||across===0?'Old town':'The Heights') : 'Freight yards'
  }
  const row=Math.floor((j+phase)/3)
  const col=Math.floor((across+Math.round(Math.sin(row+phase)*1.6))/3)
  return layouts[kind][mix(seed,col,row)%5]
}
export function relief(seed,x,y) {
  if (Math.abs(x)>425 || Math.abs(y)>440) return 0
  const {kind,side,crest}=region(seed)
  const ridge=(center,width)=>Math.max(0,1-((x-center)/width)**2)**2
  const rise=Math.max(0,1-((Math.abs(y)-crest)/Math.min(crest-48,130))**2)**2
  if (kind===0) return 14*ridge(-114,126)*rise
  if (kind===1) return 13*ridge(38*side,228)*rise
  return 11*(ridge(132,130)+ridge(-132,130))*rise
}
// A two-way winding avenue leaving the first junction. Both ends meet real crossroads.
export function bypass(seed,i,j) {
  if (j<1 || j>7 || Math.abs(i)>2) return 0
  const {side,phase,kind}=region(seed)
  let column=0
  for(let row=1;row<=j;row++){
    const dir=(kind===0?-1:side)*(((row-1+(kind===0?0:phase%2))%4)<2?1:-1)
    if(row===j)return i===Math.min(column,column+dir)?dir:0
    column+=dir
  }
}

// Reserve the corridor opposite the winding starter avenue.
export function skyColumn(seed){
  const p=region(seed)
  return p.kind===0||p.side<0?1:-2
}
export const skyBlock=(seed,i,j)=>j>=1&&j<=8&&(i===1||i===-2)&&i===skyColumn(seed)
export function skyX(seed,y){
  const t=Math.max(0,Math.min(1,(y-56)/368)),p=region(seed)
  return skyColumn(seed)*48+24+p.side*(7+p.phase*.65)*Math.sin(Math.PI*t)**2*Math.sin(Math.PI*4*t+p.phase)
}
