import {project,trace} from './alignment.js'
import {skyX} from './region.js'
import {B} from './world.js'
import {overlays,expressway,expresswayEW} from './roads.js'
import {ground} from './terrain.js'
import {inner} from './breakwater.js'

const directions=[[0,1],[1,0],[0,-1],[-1,0]]
const key=([x,y])=>x+','+y
const length=([x,y],[a,b])=>Math.hypot(x-a,y-b)
const corner=(x,y)=>[Math.round(x/B)*B,Math.round(y/B)*B]

// Each junction owns its outgoing lane choices. Geometry comes from the pavement generator.
export function exits(world,x,y) {
  world.junctions??=new Map()
  const id=key([x,y])
  if(world.junctions.has(id))return world.junctions.get(id)
  const edges=[]
  for(const [dir,[dx,dy]] of directions.entries()){
    const surface=world.surface(...project(world.seed,x+24*dx,y+24*dy))
    if(surface!=='road'&&surface!=='bridge'||inner(x+24*dx,y+24*dy))continue
    const end=[x+dx*B,y+dy*B]
    let last=project(world.seed,x,y),cost=0
    for(let k=4;k<=B;k+=4){
      const p=project(world.seed,x+k*dx,y+k*dy)
      cost+=length(last,p)
      last=p
    }
    edges.push({dir,end,path:[end],cost})
  }
  for(const a of [-1,0])for(const b of [-1,0]){
    const i=x/B+a,j=y/B+b
    const shape=overlays(world.seed,i,j)
    for(const line of shape?.lines||[]){
      if(!line.scenic&&!line.avenue)continue
      const pts=line.pts.map(([u,v])=>[i*B+u,j*B+v])
      if(length(pts[0],[x,y])>1)pts.reverse()
      if(length(pts[0],[x,y])>1)continue
      const end=pts.at(-1)
      const physical=line.avenue?trace(world.seed,pts):pts
      const cost=physical.slice(1).reduce((sum,p,k)=>sum+length(p,physical[k]),0)
      edges.push({path:pts.slice(1),end,cost,curve:true,avenue:line.avenue})
    }
  }
  if(world.junctions.size>2048)world.junctions.clear()
  world.junctions.set(id,edges)
  return edges
}

// Keep the two levels separate. Leave an elevated lane via its ramp before routing on local streets.
function offRamp(world,body,target){
  const span=body.deck
  if(!span||span.type!=='span'||span.floor)return []
  const i=Math.floor(body.x/B),j=Math.floor(body.y/B)
  if(span.sky){
    const d=target.y>240?1:-1,end=d>0?432:48,points=[]
    for(let y=body.y+d*12;(end-y)*d>0;y+=d*12)points.push([skyX(world.seed,y)+d*3,y])
    points.push([skyX(world.seed,end)+d*3,end])
    return points
  }
  const vertical=span.ax==='y'
  const run=vertical?expressway(world.seed,i,j):expresswayEW(world.seed,i,j)
  if(!run)return []
  const axis=vertical?body.y:body.x
  const center=(vertical?i:j)*B+24
  const sign=vertical?Math.sign(body.x-center)||1:Math.sign(center-body.y)||1
  const lane=center+(vertical?1:-1)*sign*3
  let end=(vertical?(sign>0?run.j1+1:run.j0):(sign>0?run.i1+1:run.i0))*B
  const at=(s,l)=>vertical?[l,s]:[s,l]
  const points=[]
  if(vertical){
    for(let k=j;k>run.j0&&k<run.j1;k+=sign){
      if(((k%6)+6)%6!==3||[11,12,13,14,15].includes((k%18+18)%18))continue
      const exit=k*B+(sign>0?0:48)
      if((exit-axis)*sign<28||Math.abs(exit-target.y)>Math.abs(end-target.y))continue
      end=exit+sign*B
      points.push(at(exit-sign*18,lane),at(exit-sign*6,center+sign*11.25),at(end,center+sign*11.25))
      break
    }
  }
  if(!points.length)points.push(at(end,lane))
  return points
}

export function itinerary(world,body,target){
  const ramps=offRamp(world,body,target)
  const start=corner(...(ramps.at(-1)||[body.x,body.y])),finish=corner(target.x,target.y)
  // 2400 m and 450 steps gave up on any pin across a bay, and the caller then drew a straight bearing
  // line indistinguishable from a real route. Reaching further does not fix that on its own - it only
  // moves the distance at which it misleads - but it means the fallback is needed far less often.
  if(length(start,finish)>6200)return null
  const queue=[{p:start,cost:0,rank:0}],best=new Map([[key(start),0]])
  let budget=2600
  while(queue.length&&budget--){
    queue.sort((a,b)=>b.rank-a.rank)
    const step=queue.pop()
    if(step.cost>best.get(key(step.p)))continue
    if(length(step.p,finish)<1){
      const legs=[]
      for(let s=step;s.prev;s=s.prev)legs.push(s.edge.path)
      const points=[...ramps,start,...legs.reverse().flat()]
      if(!ramps.length&&points.length>1&&length(points[1],[body.x,body.y])<length(points[1],start))points.shift()
      return [[body.x,body.y],...points,[target.x,target.y]]
    }
    for(const edge of exits(world,...step.p)){
      const p=edge.end,id=key(p)
      const cost=step.cost+edge.cost+Math.abs(ground(world.seed,...project(world.seed,...p))-ground(world.seed,...project(world.seed,...step.p)))*.3
      if(cost>=(best.get(id)??Infinity))continue
      best.set(id,cost)
      queue.push({p,cost,rank:cost+length(project(world.seed,...p),project(world.seed,...finish)),prev:step,edge})
    }
  }
  return null
}
