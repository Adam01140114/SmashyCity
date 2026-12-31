// Sample the actual rear wheel paths. A segment owns both ends so gaps, jumps
// and changes of vehicle never leave a long stripe across the street.
import {ground} from './terrain.js'
import {deckAt} from './roads.js'
export const life=16
export function record(g,a){
 const bike=a.p.cls==='bike'
 if(!(bike||a.p.cls==='car')||a.flip||Math.abs(a.z-(a.floor||0))>.09||
    !['road','bridge','stone'].includes(a.surface)||a.v<4||
    !(a.drift>1.55||Math.abs(a.omega)*a.v>7||a.ctrl?.hand)){
  a.print=null;return
 }
 const s=Math.sin(a.a),c=Math.cos(a.a),x=a.x-s*a.p.l*.32,y=a.y-c*a.p.l*.32
 const wheels=[]
 for(const sign of bike?[0]:[-1,1]){
  const u=x+c*a.p.w*.39*sign,v=y-s*a.p.w*.39*sign
  const z=a.deck?deckAt(a.deck,u,v):ground(g.seed,u,v)
  wheels.push([u,v,z+.045,c*.12,-s*.12])
 }
 const prev=a.print
 if(prev&&g.t-prev.t<.12&&Math.hypot(prev.x-x,prev.y-y)<5&&Math.abs(prev.wheels[0][2]-wheels[0][2])<1.6){
  g.tracks.push({t:g.t,from:prev.wheels,to:wheels,s:a.slip??1})
  if(g.tracks.length>650)g.tracks.shift()
 }
 a.print={x,y,t:g.t,wheels}
}

// A single dynamic mesh, with opacity fading over the last four seconds.
export class Rubber{
 constructor(scene){
  const T=window.THREE,geo=new T.BufferGeometry()
  this.xyz=new T.BufferAttribute(new Float32Array(650*12*3),3)
  this.alpha=new T.BufferAttribute(new Float32Array(650*12),1)
  geo.setAttribute('position',this.xyz);geo.setAttribute('strength',this.alpha)
  this.mesh=new T.Mesh(geo,new T.ShaderMaterial({
   vertexShader:'attribute float strength; varying float opacity; void main(){opacity=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying float opacity; void main(){gl_FragColor=vec4(.085,.075,.105,opacity);}',
   transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1
  }))
  this.mesh.frustumCulled=false
  scene.add(this.mesh)
 }
 draw(g){
  let n=0
  for(const strip of g.tracks){
   // (darker the harder it slid: physics.js a.slip)
   const k=Math.min(1,(life-g.t+strip.t)/4)*.71*(.4+.6*(strip.s??1))
   if(k<=0)continue
   const point=([x,y,z,u,v],s)=>{
    this.xyz.setXYZ(n,x+s*u,z,-y-s*v)
    this.alpha.setX(n++,k)
   }
   for(let i=0;i<strip.to.length;i++){
    const a=strip.from[i],b=strip.to[i]
    point(a,-1);point(a,1);point(b,1)
    point(a,-1);point(b,1);point(b,-1)
   }
  }
  this.mesh.geometry.setDrawRange(0,n)
  // ONLY THE VERTICES THAT WERE WRITTEN. three.js sends an attribute WHOLE unless it is told a
  // range, so these two went up in full every single render - 650 segments' worth, 122 KB a frame,
  // whether there was one tyre mark in the world or none at all. The draw range above already said
  // only `n` of them are drawn; the upload did not know. It is reset after each upload, so it has
  // to be set again every time.
  if(n){
   this.xyz.updateRange.offset=0;this.xyz.updateRange.count=n*3
   this.alpha.updateRange.offset=0;this.alpha.updateRange.count=n
   this.xyz.needsUpdate=this.alpha.needsUpdate=true
  }
 }
}
