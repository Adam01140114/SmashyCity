// Low-detail distant scenery for the perspective camera. Distant lots are keyed to
// the same chunk coordinates as the streamed street, so the skyline has parallax.
import {zone,landmark,mod} from './world.js'
import {height} from './terrain.js'
import {tile,wanted,skyline as ridgeTops,treesIn,landTint,RIDGE_BASE,SAMPLE,NEAR,FAR} from './distance.js'
import {flying} from './wildlife.js'
import {mix} from './region.js'
import {sunlight} from './finish.js'
import {moonlight,moonPhase} from './sky.js'
const T=window.THREE
const color=hex=>new T.Color(hex).convertSRGBToLinear()
const tau=2*Math.PI
function skyline(seed){
 const group=new T.Group()
 const dome=new T.Mesh(new T.SphereGeometry(960,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sunDir:{value:new T.Vector3},moonDir:{value:new T.Vector3(.37,.6,-.9)},detail:{value:1},night:{value:0},cloud:{value:0},flash:{value:0},haze:{value:new T.Vector3},gold:{value:0},dawn:{value:0},glow:{value:0},phase:{value:.4},sunY:{value:1},clock:{value:0}},
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;
   uniform float night,cloud,flash,gold,dawn,glow,phase,sunY,clock;
   uniform vec3 haze,sunDir,moonDir;
   uniform float detail;
   float noise2d(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    float k=dot(i,vec2(43.,157.));
    vec4 h=fract(sin(k+vec4(0.,43.,157.,200.))*4375.);
    return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
   }
   // ONE LAYER OF STARS. The sky is squared off into cells; some cells hold a star, and the cell's own
   // hash decides everything about it - where in the cell it sits, how bright, what colour, and the
   // phase of its twinkle. Three of these at three scales is what makes a star field instead of a
   // scatter of identical dots: the faint many, the middling few, and a handful of big ones you could
   // name. rad is the star's radius in RADIANS, not in cells, so a layer's stars do not get fatter
   // when the layer gets coarser.
   vec3 starLayer(vec2 uv,float scale,float cut,float rad,float tw){
    vec2 g=uv*scale,c=floor(g),f=fract(g)-.5;
    float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);
    float bright=max(0.,h-cut)/(1.-cut);
    if(bright<=0.)return vec3(0.);
    vec2 at=vec2(fract(h*197.13),fract(h*71.7))-.5;
    float dist=length(f-at*.74)/scale;
    float disc=1.-smoothstep(rad*.25,rad,dist);
    float twk=.66+.34*sin(tw+h*41.3);
    return mix(vec3(.74,.83,1.),vec3(1.,.87,.64),fract(h*13.37))*disc*bright*twk;
   }
   void main(){
    vec3 d=normalize(ray);
    float up=smoothstep(0.,.64,d.y);
    float sun=clamp(dot(d,normalize(sunDir)),0.,1.);
    // Long banks of broken high cloud above the block-shaped cumulus layer. Wanted by day AND after
    // dark, so it is worked out before the branch.
    vec2 p=d.xz/max(.09,d.y)*1.6+vec2(clock*.014,clock*.004);
    float wisps=sin(p.y*4.+sin(p.x*1.7))+sin(p.x*.9+p.y*2.)+.25*sin(p.y*29.+sin(p.x*8.));
    vec3 sky=vec3(0.);
    // The two halves of the day are a branch, not a blend, because the sky covers every pixel on the
    // screen: at midnight nothing pays for the daytime cloud field, and at noon nothing pays for the
    // stars. night is a uniform, so the whole screen takes the same side and the GPU never diverges.
    if(night<.995){
     sky=mix(vec3(.99,.86,.68),vec3(.12,.46,.77),pow(up,.42));
     sky=mix(haze,sky,smoothstep(.035,.59,d.y));
     // Dawn is not dusk. The morning is pink over cold blue, the evening orange over violet; one
     // number from sky.js says which of the two this is (atmosphere().dawn).
     vec3 sunset=mix(mix(vec3(1.,.69,.28),vec3(1.,.57,.57),dawn),mix(vec3(.88,.34,.37),vec3(.7,.43,.63),dawn),smoothstep(.12,.39,d.y));
     sunset=mix(sunset,mix(vec3(.17,.14,.38),vec3(.12,.21,.47),dawn),smoothstep(.32,.78,d.y));
     sky=mix(sky,sunset,gold);
     sky=mix(sky,vec3(.26,.34,.43)+.12*up,cloud*.85);
     sky+=(1.-cloud)*(vec3(.48,.33,.15)*pow(sun,30.)+vec3(1.,.97,.85)*smoothstep(.998,.9987,sun));
     sky=mix(sky,mix(vec3(1.,.93,.84),vec3(.38,.42,.49),cloud),smoothstep(.9,2.1,wisps)*smoothstep(.1,.28,d.y)*.27);
     if(detail>.5&&d.y>.025){
      vec2 flow=d.xz/(.15+d.y)*1.35+vec2(clock*.009,0.);
      float field=noise2d(flow)*.62+noise2d(flow*2.4)*.27+noise2d(flow*5.)*.11;
      if(detail>1.5)field+=.045*(noise2d(flow*12.)-.5);
      float density=smoothstep(.48-.17*cloud,.64-.13*cloud,field);
      float edge=smoothstep(.46,.58,field)*(1.-smoothstep(.58,.67,field));
      vec3 shadow=mix(vec3(.46,.59,.74),vec3(.19,.24,.36),cloud);
      vec3 lit=mix(vec3(1.,.99,.93),vec3(1.,.57,.26),gold);
      vec3 bank=mix(shadow,lit,clamp(.26+edge*.56+d.y*.44-cloud*.36,0.,1.));
      bank+=edge*pow(sun,8.)*vec3(.57,.32,.18);
      sky=mix(sky,bank,density*smoothstep(.025,.14,d.y)*.86);
     }
    }
    if(night>.005){
     // THREE BANDS, NOT ONE WASH. A night sky is darkest straight up and never black at the bottom:
     // flat purple everywhere is the single thing that made this hour look painted on.
     // The bands are squeezed into the bottom half of the dome on purpose. A driving camera only
     // ever sees from the ridge up to about twenty-five degrees; spreading the gradient over the
     // whole hemisphere puts the deep part of it where nobody is looking and leaves the sky one
     // mid-blue wash on screen, which is exactly what it looked like.
     vec3 dusk=mix(vec3(.135,.115,.285),vec3(.036,.052,.15),smoothstep(-.03,.16,d.y));
     dusk=mix(dusk,vec3(.004,.009,.043),smoothstep(.12,.55,d.y));
     // The city's own light coming back down off the underside of the air: warm, low, and worse under
     // cloud, which is why you can read a newspaper by it and never see a star in town.
     dusk+=vec3(.46,.24,.075)*glow*pow(max(0.,1.-max(0.,d.y)*3.2),2.7);
     // Stars start just over the ridge, not a quarter of the way up the dome: the driving camera's
     // whole sky is the first twenty-five degrees, and fading them in over the first twelve put all
     // of them off the top of the screen.
     float lift=smoothstep(-.02,.085,d.y);
     vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)));
     // The galaxy: a broad slanted swath of dust rather than more stars, which is what it actually
     // looks like from anywhere dark enough to see it.
     float arc=d.y*1.62-d.x*.6-.12;
     dusk+=vec3(.105,.115,.2)*exp(-arc*arc*7.5)*(.3+.9*noise2d(vec2(uv.x*3.4,d.y*7.)))*lift;
     vec3 starlight=starLayer(uv,34.,.855,.0026,clock*1.7)*1.3
                   +starLayer(uv,16.,.95,.0040,clock*1.1)*2.1
                   +starLayer(uv,8.,.982,.0062,clock*.7)*3.2;
     dusk+=starlight*lift*(1.-cloud*.9);
     // THE MOON, in a place. Its own disc with a phase cut out of it by a second disc slid sideways,
     // a mottled face, and a halo - rather than the soft smudge that was here, which read as a hole
     // in the sky. sky.js moonlight() walks it across the night; moonPhase() shapes it.
     vec3 mz=normalize(moonDir);
     float md=dot(d,mz);
     vec3 mx=normalize(cross(vec3(0.,1.,0.),mz)),my=cross(mz,mx);
     vec2 mp=vec2(dot(d,mx),dot(d,my));
     float R=.023;
     float face=(1.-smoothstep(.93,1.,length(mp)/R))*step(0.,md);
     float shade=1.-smoothstep(.93,1.,length(mp-vec2(phase*R,0.))/R);
     float moonlit=max(0.,face-shade*.93);
     vec3 moonCol=mix(vec3(1.,.98,.93),vec3(.73,.77,.85),smoothstep(.4,.74,noise2d(mp*46.+7.))*.62);
     dusk+=(moonCol*moonlit*1.7+vec3(.3,.37,.6)*pow(max(0.,md),240.)*.9)*(1.-cloud*.85);
     dusk+=vec3(.14,.18,.26)*smoothstep(.12,.8,wisps)*smoothstep(.04,.24,d.y)*(.22+.55*cloud);
     sky=mix(sky,dusk,night);
    }
    float fork=.19+.12*d.y+.014*sin(73.*d.y)+.005*sin(182.*d.y);
    float bolt=(1.-smoothstep(0.,.006,abs(d.x-fork)))*step(.04,d.y)*step(d.y,.52);
    sky+=vec3(3.)*flash*bolt+flash*vec3(.46,.58,.9);
    gl_FragColor=vec4(sky,1.);
    #include <encodings_fragment>
   }`
 }))
 dome.renderOrder=-100
 group.add(dome)
 // The two ridges. They used to be three sine waves of nothing in particular, which is fine while the
 // land stops at a hundred and fifty metres and nobody can compare them to anything. Now that the real
 // ground runs out to six hundred (city/distance.js) the ridge beyond it has to be the same country, or
 // the far half of every view is a painting hung in front of the thing it is a painting of. ridgeline()
 // reads the actual terrain round the camera, and the ring is rebuilt as you travel.
 // THREE rings, not two, at three distances - and no longer one grey. Three things were wrong with a
 // ring of grey triangles: it was the same grey in the desert as in the snow, it was the same grey at
 // six hundred metres as at nine hundred, and two layers is not depth. So:
 //   distance   each layer hazes further toward the pale of the air (fade), so the far one reads as
 //              far rather than as a bigger near one
 //   country    the face colour is the colour the coarse land itself uses for that chunk
 //              (distance.js landTint), read round the ring - so the hills are red in the canyon,
 //              black in the volcano, white up north, and they change as you drive
 //   height     snow on anything high enough for the real ground to have snow on it, and the foot of
 //              every ridge washed out more than its top, which is what haze actually does
 const RINGS=[{r:660,lift:1.5,fade:.30},{r:830,lift:2.1,fade:.55},{r:950,lift:2.7,fade:.76}]
 // What distance fades a ridge toward is THE AIR IN FRONT OF IT, and the air is a different colour
 // at six in the morning than it is at noon. This used to be one fixed cold pale (.78,.85,.93), so at
 // the golden hour the three rings washed out toward blue-white while the sky behind them went
 // orange, and the far one read as a cut-out hung in front of the sunset rather than as country
 // twenty minutes' drive away. The dome already mixes `haze` into its own bottom band (st.air.haze,
 // from sky.js) - that is the colour of the horizon, so it is the colour a ridge standing on the
 // horizon fades into. PALE stays as the floor under it: at midnight the haze is nearly black, and a
 // ridge that faded all the way there would take the whole skyline with it.
 const PALE=[.78,.85,.93],SNOW=[.95,.97,1],STEP=6
 const air=[PALE[0],PALE[1],PALE[2]]
 const rings=[]
 for(const spec of RINGS){
  // 144 segments: measured at 1.8 ms to rebuild both rings against 1.4 at 96, once every 140 m of
  // travel, for half again the detail in the silhouette.
  const n=144
  const geo=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(new Float32Array(n*6*3),3)
  const col=new T.Float32BufferAttribute(new Float32Array(n*6*3),3)
  pos.setUsage(T.DynamicDrawUsage);col.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos);geo.setAttribute('color',col)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}))
  mesh.frustumCulled=false
  group.add(mesh)
  rings.push({...spec,n,pos,col,mesh,tint:new Float32Array(n/STEP*3)})
 }
 group.userData.rings=rings.map(r=>r.mesh)
 const probe=new T.Color()
 // haze is the hour's horizon colour, linear RGB. It is blended with the old pale rather than used
 // raw so that a ridge never goes darker than the sky it is drawn against.
 group.userData.ridge=(cx,cy,haze)=>{
  for(let q=0;q<3;q++)air[q]=haze?Math.max(PALE[q]*.22,PALE[q]*.3+haze[q]*.78):PALE[q]
  for(const {n,r,lift,fade,pos,col,tint} of rings){
   const tops=ridgeTops(seed,cx,cy,r,lift,n)
   // What country the ring is standing in, sampled every sixth segment and blended between samples.
   // A region is tens of chunks across and the blend is smoother than the silhouette, so 24 samples
   // a ring buy the whole effect for a sixth of the cost of 144.
   const ns=n/STEP
   for(let s=0;s<ns;s++){
    const a=s*STEP*tau/n
    probe.set(landTint(seed,Math.floor((cx+Math.sin(a)*r)/48),Math.floor((cy-Math.cos(a)*r)/48))).convertSRGBToLinear()
    tint[s*3]=probe.r;tint[s*3+1]=probe.g;tint[s*3+2]=probe.b
   }
   let p=0,c=0
   const put=(x,y,z,t)=>{pos.array[p++]=x;pos.array[p++]=y;pos.array[p++]=z;col.array[c++]=t[0];col.array[c++]=t[1];col.array[c++]=t[2]}
   const out=[0,0,0]
   // one vertex's colour: this stretch of country, snow if it is high enough, lighter on the face
   // turned toward the light, and hazed toward the pale of the air by distance and by how low down
   // the mountain the vertex sits
   const paint=(i,h,light,foot)=>{
    const f=i/STEP,s0=Math.floor(f)%ns,s1=(s0+1)%ns,k=f-Math.floor(f)
    const snow=Math.max(0,Math.min(1,((h-RIDGE_BASE)/lift-62)/58))
    const shade=(light?1.06:.84)
    const away=fade+(1-fade)*(foot?.42:0)
    for(let q=0;q<3;q++){
     const base=tint[s0*3+q]+(tint[s1*3+q]-tint[s0*3+q])*k
     const withSnow=base+(SNOW[q]-base)*snow
     out[q]=withSnow*shade+(air[q]-withSnow*shade)*away
    }
    return out
   }
   let h0=tops[0]
   for(let i=0;i<n;i++){
    const h1=tops[(i+1)%n],a0=i*tau/n,a1=(i+1)*tau/n
    const x0=Math.sin(a0),z0=Math.cos(a0),x1=Math.sin(a1),z1=Math.cos(a1)
    const light=h0>h1
    put(x0*r,h0,z0*r,paint(i,h0,light,false))
    put(x1*r,h1,z1*r,paint(i+1,h1,light,false))
    put(x0*(r-95),-45,z0*(r-95),paint(i,h0,light,true))
    put(x0*(r-95),-45,z0*(r-95),paint(i,h0,light,true))
    put(x1*r,h1,z1*r,paint(i+1,h1,light,false))
    put(x1*(r-95),-45,z1*(r-95),paint(i+1,h1,light,true))
    h0=h1
   }
   pos.needsUpdate=true;col.needsUpdate=true
  }
 }
 group.userData.ridge(0,0)
 // THE CLOUDS. Ninety-six slabs, all the same size, evenly spaced round one ring at one height, all
 // drifting at one speed - which is a mobile hung over the world, not weather. Boxes they stay, since
 // everything here is boxes, but now:
 //   three decks   low and near and quick, middling, and a high thin deck that barely moves. Three
 //                 speeds at three heights is the whole of what makes a sky look deep from a car
 //   clumps        a cloud is a PILE you can name the parts of - a base slab, a shoulder stacked and
 //                 offset on it, a second shoulder, a crown on top, and a tail trailing downwind -
 //                 not one box. Sizes and offsets come off mix(), so no two are the same
 //   gaps          the clumps are spaced unevenly and some are left out, so there is open sky
 //   the sun       every frame, each clump is tinted by whether it faces the sun (or, after dark,
 //                 the moon), so the sunward side of the sky goes gold at six and the rest does not
 const DECKS=[
  // (the low deck sits at 104 m, a little above the 95 m the old single ring used: the ring follows
  //  the camera, and a mountain in this world reaches well over a hundred, so a lower deck would
  //  drive a box through a peak)
  {r:490,y:104,n:15,drop:9,spin:.0066,w:[26,22],h:[7,7],l:[22,18],tail:1},
  {r:580,y:152,n:17,drop:13,spin:.0039,w:[34,26],h:[9,8],l:[29,22],tail:1},
  {r:700,y:224,n:13,drop:17,spin:.0018,w:[54,30],h:[5,4],l:[18,14],tail:0}
 ]
 const PARTS=5
 const matrix=new T.Matrix4(),decks=[],bellies=[]
 for(let dk=0;dk<DECKS.length;dk++){
  const D=DECKS[dk],slots=[]
  for(let k=0;k<D.n;k++){
   // uneven spacing, and one clump in six missing, so the ring has gaps in it
   const j=mix(seed,dk*53+k,3)
   if(j%6===0)continue
   slots.push({k,j,a:k*tau/D.n+((j%100)/100-.5)*(tau/D.n)*.85})
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),slots.length*PARTS)
  const belly=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),slots.length)
  const ang=new Float32Array(slots.length*PARTS),base=new Float32Array(slots.length*PARTS)
  let i=0,b=0
  for(const s of slots){
   const n1=mix(seed,dk*17+s.k,11),n2=mix(seed,dk*29+s.k,23)
   const rad=D.r+(n1%70)-35,y=D.y+(n2%D.drop*2)-D.drop
   const cx=Math.sin(s.a)*rad,cz=Math.cos(s.a)*rad
   const w=D.w[0]+n1%D.w[1],h=D.h[0]+n2%D.h[1],l=D.l[0]+n2%D.l[1]
   const side=n1%2?1:-1
   // base slab, shoulder, second shoulder, crown, tail - in that order, each one a part of a pile
   const part=[
    [w,h,l,0,0,0],
    [w*.66,h*.9,l*.72,w*.26*side,h*.78,l*.16],
    [w*.46,h*.78,l*.54,-w*.27*side,h*.66,-l*.2],
    [w*.33,h*.62,l*.36,w*.05*side,h*1.38,-l*.04],
    D.tail?[w*.92,h*.34,l*.42,-w*.74*side,-h*.2,l*.3]:[w*.5,h*.3,l*.3,w*.6*side,h*.2,-l*.25]
   ]
   for(let q=0;q<PARTS;q++){
    const [pw,ph,pl,ox,oy,oz]=part[q]
    matrix.makeScale(pw,ph,pl)
    matrix.setPosition(cx+ox,y+oy,cz+oz)
    mesh.setMatrixAt(i,matrix)
    ang[i]=Math.atan2(cx+ox,cz+oz)
    // a little variety in the body colour so a clump is not one flat tone: the crown catches more
    base[i]=.88+(mix(seed,dk*7+s.k,q)%26)/100
    i++
   }
   // and the belly: one thin slab under the pile, which is the only part the city's light reaches.
   // Exactly the base slab's footprint, never wider: a belly that oversails the cloud shows as a rim
   // round it, and at dawn - when it is dark and the cloud is lit - that rim reads as a separate
   // black slab hanging in the sky, which is what the first version of this looked like.
   matrix.makeScale(w,h*.3,l)
   matrix.setPosition(cx,y-h*.62,cz)
   belly.setMatrixAt(b++,matrix)
  }
  mesh.userData={spin:D.spin,ang,base}
  belly.userData={spin:D.spin}
  group.add(mesh);group.add(belly)
  decks.push(mesh);bellies.push(belly)
 }
 group.userData.decks=decks
 group.userData.bellies=bellies
 // Birds. city/wildlife.js put them in the air an hour ago and you could only hear them; three flocks
 // of a dozen, each wheeling about its own centre at its own rate, which is what a flock looks like
 // from a car. They ride the same ring as the clouds so they move with you and never arrive, because a
 // bird you can catch up with is a prop. Kept as three groups rather than one so the three turn at
 // different speeds - one mesh turning as a whole is a mobile, not a flock.
 const flocks=[]
 for(let f=0;f<3;f++){
  const n=12,birds=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),n)
  const m=new T.Matrix4(),tint=color(0x3b4654)
  for(let i=0;i<n;i++){
   const k=mix(seed,f*31+i,7),a=i*tau/n+((k%100)/100)*.7,rad=26+k%34
   m.makeScale(2.6+k%3,.55,1.1)
   m.setPosition(Math.sin(a)*rad,(k%17)-8,Math.cos(a)*rad)
   birds.setMatrixAt(i,m);birds.setColorAt(i,tint)
  }
  const k=mix(seed,f,19)
  birds.position.set(Math.sin(f*2.3+1)*340,128+k%74,Math.cos(f*2.3+1)*340)
  birds.userData.spin=.09+(k%40)/260
  group.add(birds);flocks.push(birds)
 }
 group.userData.flocks=flocks
 return group
}

export class Horizon{
 constructor(scene){
  this.scene=scene
  this.leaf=color(0x507762);this.tower=color(0x566d89);this.wall=color(0xa79589)
  this.lots=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),6400)
  this.lots.frustumCulled=false
  this.lots.visible=false
  scene.add(this.lots)
  this.transform=new T.Matrix4()
  this.look=new T.Vector3()
  this.redwood=color(0x225949);this.trunk=color(0x704637);this.rock=color(0x826a5c)
  this.haze=new T.Fog(0xb1cad5,60,465)
  // The coarse land (city/distance.js) as one mesh with a slot per chunk, so a view full of distant
  // country is a single draw call rather than seven hundred. A slot nobody is using is collapsed to a
  // point, which costs nothing to rasterise and saves rebuilding the buffers every time one is freed.
  this.LAND=760;this.VERTS=(48/SAMPLE)**2*6
  const geo=new T.BufferGeometry()
  this.landPos=new T.Float32BufferAttribute(new Float32Array(this.LAND*this.VERTS*3),3)
  this.landCol=new T.Float32BufferAttribute(new Float32Array(this.LAND*this.VERTS*3),3)
  this.landPos.setUsage(T.DynamicDrawUsage);this.landCol.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',this.landPos);geo.setAttribute('color',this.landCol)
  geo.setDrawRange(0,0)
  this.land=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  this.land.frustumCulled=false;this.land.renderOrder=-50;this.land.visible=false
  scene.add(this.land)
  this.slots=new Map();this.free=[];this.used=0
 }
 // Hand the coarse land the chunks it should be covering. A few are built each frame: one chunk is
 // 81 height samples, and a hundred of them in one go would be felt as a stutter when you crest a hill.
 ground(seed,cx,cy,chunks,far=FAR){
  const want=wanted(cx,cy,id=>chunks?.has(id),far)
  const keep=new Set()
  let built=0
  // Which slots were touched, so only that span of the buffer goes to the GPU. The whole thing is
  // 760 slots x 54 vertices x 3 floats - 492 KB of positions and the same again of colours - and it
  // was ALL sent every time one chunk was added or dropped, which while driving is most frames. Six
  // chunks is 3.9 KB. Slots are handed out from a free list so they are not always next to each
  // other; the span from the lowest touched to the highest is still far less than everything, and in
  // the worst case it is exactly what was sent before.
  let lo=Infinity,hi=-1
  const touched=slot=>{if(slot<lo)lo=slot;if(slot>hi)hi=slot}
  for(const [i,j] of want){
   const id=i+','+j
   keep.add(id)
   if(this.slots.has(id)||built>=6)continue
   let slot=this.free.pop()
   if(slot===undefined){
    if(this.used>=this.LAND)continue
    slot=this.used++
    this.land.geometry.setDrawRange(0,this.used*this.VERTS)
   }
   const {position,color}=tile(seed,i,j)
   this.landPos.array.set(position,slot*this.VERTS*3)
   this.landCol.array.set(color,slot*this.VERTS*3)
   this.slots.set(id,slot);built++;touched(slot)
  }
  for(const [id,slot] of this.slots){
   if(keep.has(id))continue
   this.landPos.array.fill(0,slot*this.VERTS*3,(slot+1)*this.VERTS*3)
   this.slots.delete(id);this.free.push(slot);built++;touched(slot)
  }
  if(built&&hi>=0){
   for(const a of [this.landPos,this.landCol]){
    let off=lo*this.VERTS*3,n=(hi-lo+1)*this.VERTS*3
    // A range still sitting there means the renderer has not uploaded the last lot yet - two views
    // in split screen each call this before either is drawn - so the two spans are unioned rather
    // than one replacing the other. three.js puts the count back to -1 once it has sent it, which is
    // how this tells the two cases apart. Without it a split-screen frame would drop whichever
    // chunks the first view built.
    if(a.updateRange.count!==-1){
     const end=Math.max(a.updateRange.offset+a.updateRange.count,off+n)
     off=Math.min(a.updateRange.offset,off);n=end-off
    }
    a.needsUpdate=true;a.updateRange.offset=off;a.updateRange.count=n
   }
  }
 }
 prepare(seed,cam,chunks,world){
  if(this.seed!==seed){
   if(this.sky){
    this.scene.remove(this.sky)
    this.sky.traverse(o=>{o.dispose?.();o.geometry?.dispose();o.material?.dispose()})
   }
   this.sky=skyline(seed)
   this.scene.add(this.sky)
   this.seed=seed
   this.cells=new Map()
   this.bases=new WeakMap()
   this.slots.clear();this.free.length=0;this.used=0
   this.ridgeAt=null
   this.land.geometry.setDrawRange(0,0)
  }
  // The ridge and the clouds follow you across the map but not up it. Riding the camera's height
  // floats the whole ring: from a hilltop its skirt sits level with your eye and the land you can
  // actually see ends in a band of bare sky underneath it. Anchored, it stays behind the land.
  this.sky.position.set(cam.position.x,0,cam.position.z)
  // The ridge is the country round you, so it is redrawn when you have gone far enough for that to be
  // different country - 140 m, which at speed is every few seconds and costs a few hundred height()
  // calls (city/alpine.js's note on measuring: height() is about 4 us).
  // ...and when the AIR has changed, because the distance fade now goes toward the hour's own haze
  // rather than a fixed pale. A day in this game is about twenty minutes, so a threshold of .02 in
  // linear colour fires a handful of times an hour against the hundreds of times driving does.
  {
   const rx=cam.position.x,ry=-cam.position.z,h=this.airHaze
   const drift=h&&this.ridgeAir?Math.abs(h[0]-this.ridgeAir[0])+Math.abs(h[1]-this.ridgeAir[1])+Math.abs(h[2]-this.ridgeAir[2]):1
   if(!this.ridgeAt||Math.hypot(rx-this.ridgeAt[0],ry-this.ridgeAt[1])>140||drift>.02){
    this.ridgeAt=[rx,ry]
    if(h)this.ridgeAir=[h[0],h[1],h[2]]
    this.sky.userData.ridge?.(rx,ry,h)
   }
  }
  this.sky.visible=this.lots.visible=this.land.visible=true
  const cx=cam.position.x,cy=-cam.position.z
  // Performance mode keeps a horizon, just a nearer one: the land is what makes an open view worth
  // looking at, so it is shortened rather than dropped.
  this.ground(seed,cx,cy,chunks,this.far??FAR)
  // What is in the air over this particular place (wildlife.js), so the flocks are the same birds the
  // ears are hearing rather than three shapes that follow you everywhere.
  this.aloft=flying(world?.at(cx,cy)?.zone,this.hour??13)
  const I=Math.floor(cx/48),J=Math.floor(cy/48)
  const look=cam.getWorldDirection(this.look)
  // A BUDGET ON NEW CELLS, the same way this.ground() budgets new land tiles. Driving brings about
  // twenty-five new cells into the 25x25 window per chunk crossing, so 32 never throttles a drive;
  // a teleport or a seed change asks for all 625 at once, and each one now takes a terrain sample
  // per proxy rather than one for the whole chunk (see proxies()). Without this that is a single
  // frame doing six hundred chunks' worth of height() - the one shape of cost this change could
  // have introduced, and it is cheaper to cap it than to argue about how fast height() is on a
  // machine running a swarm.
  let count=0,fresh=0
  for(let i=I-12;i<=I+12;i++)for(let j=J-12;j<=J+12;j++){
   const x=i*48+24,y=j*48+24,dist=Math.hypot(x-cx,y-cy)
   // Out as far as the coarse land goes (distance.js FAR), not 60 m short of it - trees and buildings
   // stopping before the ground they stand on is a seam you can see on any long view. Measured before
   // widening it: the pool runs at about a sixth of its 6400 in the busiest place, so there is room.
   if(dist>FAR||dist<90)continue
   // Conservatively skip whole cells behind a low driving camera.
   if(cam.isPerspectiveCamera&&Math.abs(look.y)<.42&&(x-cx)*look.x-(y-cy)*look.z< -75)continue
   const id=i+','+j
   if(chunks?.has(id))continue
   // Use the actual footprints for streamed blocks still waiting for meshes.
   // Never replace a detailed block with an empty ring during a fast turn.
   const block=world?.chunks.get(id)
   if(block&&(dist<355||block.pass!=null)){
    for(const o of block.items){
     if(o.gone||o.h<4||!o.block||count>=6400)continue
     const tree=o.type==='oak'||o.type==='palm'||o.type==='pine'||o.type==='snowpine'
     if(!tree&&(o.w<3||o.l<3))continue
     if(!this.bases.has(o))this.bases.set(o,o.g??height(seed,o.x,o.y))
     if(o.grove==='redwood'&&count<6399){
      const z=this.bases.get(o)
      this.transform.makeScale(1.45,o.h*.45+2,1.45)
      this.transform.setPosition(o.x,z+o.h*.225-1,-o.y)
      this.lots.setMatrixAt(count,this.transform);this.lots.setColorAt(count++,this.trunk)
      this.transform.makeScale(5,o.h*.66,5)
      this.transform.setPosition(o.x,z+o.h*.66,-o.y)
      this.lots.setMatrixAt(count,this.transform);this.lots.setColorAt(count++,this.redwood)
      continue
     }
     this.transform.makeScale(tree?3.6:o.w,o.h+3,tree?3.6:o.l)
     this.transform.setPosition(o.x,this.bases.get(o)+o.h/2-1.5,-o.y)
     this.lots.setMatrixAt(count,this.transform)
     this.lots.setColorAt(count++,tree?this.leaf:o.type==='seaStack'||o.type==='boulder'?this.rock:o.h>12?this.tower:this.wall)
    }
    continue
   }
   if(!this.cells.has(id)){
    if(fresh>=32)continue
    if(this.cells.size>2200)this.cells.clear()
    this.cells.set(id,proxies(seed,i,j));fresh++
   }
   for(const [u,v,z,w,l,h,tint] of this.cells.get(id)){
    if(count>=6400)break
    const scale=Math.min(1,(FAR-dist)/48)
    this.transform.makeScale(w,(h+5)*scale,l)
    this.transform.setPosition(u,z-5+(h+5)*scale/2,-v)
    this.lots.setMatrixAt(count,this.transform)
    this.lots.setColorAt(count++,tint)
   }
  }
  this.lots.count=count
  // Only the slots in use go to the GPU. three.js sends an attribute whole unless updateRange says
  // otherwise, so this was 6,400 matrices and 6,400 colours - 486 KB - every single frame however few
  // far lots were in shot, and the renderer resets the range to -1 after each upload, so it has to be
  // set again every time. Same reasoning as city/streets.js; tools/drawbudget.mjs holds the ceiling.
  const im=this.lots.instanceMatrix,ic=this.lots.instanceColor
  im.needsUpdate=true;im.updateRange.offset=0;im.updateRange.count=count*16
  if(ic){ic.needsUpdate=true;ic.updateRange.offset=0;ic.updateRange.count=count*3}
 }
 render(gl,cam,seed,chunks,st={},world){
  // The air BEFORE the ridge is rebuilt, not after: prepare() is what decides whether to rebuild it,
  // and it fades the ridge toward this colour.
  this.airHaze=st.air.haze
  this.prepare(seed,cam,chunks,world)
  const n=st.night||0,u=this.sky.children[0].material.uniforms
  const {gold,cover,haze,sunHeight}=st.air
  const sun=sunlight(st.hour),moon=moonlight(st.hour)
  u.sunDir.value.fromArray(sun)
  u.moonDir.value.fromArray(moon)
  u.detail.value=st.graphics==='low'?0:st.graphics==='high'?2:1
  this.far=st.graphics==='low'?FAR*.62:FAR
  u.haze.value.fromArray(haze);u.gold.value=gold;u.sunY.value=sunHeight
  u.dawn.value=st.air.dawn||0;u.glow.value=st.air.glow??n
  u.phase.value=moonPhase(seed,st.time||0)
  u.clock.value=st.reduce?0:st.time
  u.night.value=n;u.cloud.value=cover;u.flash.value=st.flash||0
  // THE CLOUD DECKS. Each turns at its own rate - the low one slides past, the high one barely moves -
  // and each clump is tinted by whether it is facing the light. Horizontal direction only: a cloud is
  // lit from the side at six in the evening, which is the whole point of the effect, and the sun's
  // height is already in `gold`. ~210 dot products a frame, measured at well under a tenth of a
  // millisecond; the alternative is a shader on the clouds, which costs fill rather than maths.
  const sl=Math.hypot(sun[0],sun[2])||1,ml=Math.hypot(moon[0],moon[2])||1
  const tint=this.cloudTint||(this.cloudTint=new T.Color())
  // the body colour of a cloud at this hour: white by day, gold-tinged at the golden hour, a deep
  // blue-grey after dark, and flatter and greyer under cloud cover
  const br=(1-n*.9)*(1-cover*.58),bg=(1-n*.87-gold*.23)*(1-cover*.58),bb=(1-n*.74-gold*.37)*(1-cover*.58)
  for(const deck of this.sky.userData.decks||[]){
   const rot=deck.rotation.y=u.clock.value*deck.userData.spin
   const {ang,base}=deck.userData
   for(let i=0;i<ang.length;i++){
    const a=ang[i]+rot,sx=Math.sin(a),sz=Math.cos(a)
    const face=Math.max(0,(sx*sun[0]+sz*sun[2])/sl),lune=Math.max(0,(sx*moon[0]+sz*moon[2])/ml)
    const k=base[i]
    const warm=face*face*(1-n)*(.3+.72*gold)*(1-cover*.8),cold=lune*lune*n*.3*(1-cover*.8)
    tint.setRGB(k*br+warm*.62+cold*.2,k*bg+warm*.4+cold*.24,k*bb+warm*.12+cold*.34)
    deck.setColorAt(i,tint)
   }
   if(deck.instanceColor)deck.instanceColor.needsUpdate=true
  }
  // The undersides. A cloud over a city at night is lit from BELOW - the one thing that tells you
  // there is a city under it - so each clump carries a thin slab beneath it that only exists after
  // dark, in the colour of the light coming off the streets.
  const glow=st.air.glow??n
  for(const belly of this.sky.userData.bellies||[]){
   belly.visible=glow>.03
   if(!belly.visible)continue
   belly.rotation.y=u.clock.value*belly.userData.spin
   // Half the cloud's own body colour, plus the warm light off the streets. Starting from the cloud
   // rather than from black is what keeps it reading as the SAME cloud seen from underneath: a flat
   // dark slab under a lit cloud is a shadow somebody left in the sky. Warm, but a long way off
   // brown - a lit cloud base is a dirty amber-grey.
   belly.material.color.setRGB(br*.5+.42*glow,bg*.5+.22*glow,bb*.5+.105*glow)
  }
  // The flocks turn, and go home at dusk: nothing is up there at night, which is the cheapest way to
  // make the daytime sky mean something.
  this.hour=st.hour
  const aloft=this.aloft||[]
  this.sky.userData.flocks?.forEach((f,i)=>{
   f.rotation.y=u.clock.value*f.userData.spin
   // one flock per kind that is actually up here, so a wood gets birds, the bay gets gulls, the city
   // gets an empty sky, and everywhere is empty after dark
   const kind=aloft[i%Math.max(1,aloft.length)]
   f.visible=n<.35&&!!kind&&i<aloft.length+1
   if(!f.visible)return
   const pale=kind==='gull'
   f.material.color.setRGB((pale?.92:1)-n*.9,(pale?.93:1)-n*.9-gold*.2,(pale?.96:1)-n*.85-gold*.3)
   f.position.y=pale?74+i*12:128+i*22
  })
  // The ridges, by name rather than by their place in the group - this used to read children[1] and
  // children[2] for the rings and children.at(-1) for the clouds, and at(-1) was the third FLOCK:
  // the cloud ring never turned and never changed colour from the day it was written.
  for(const ring of this.sky.userData.rings||[])ring.material.color.setRGB(1,1-gold*.24,1-gold*.12).multiplyScalar(1-n*.65-cover*.23)
  // Far enough to carry the coarse land (distance.js FAR) rather than washing it out well short of
  // where it ends, which left the far half of every open view a flat sheet of haze.
  this.haze.near=108-(st.fog||0)*58
  this.haze.far=790-(st.fog||0)*430
  this.haze.color.fromArray(haze)
  const fog=this.scene.fog
  this.scene.fog=this.haze
  gl.render(this.scene,cam)
  this.scene.fog=fog
  this.sky.visible=this.lots.visible=this.land.visible=false
 }
}
function proxies(seed,i,j){
 const zoneName=zone(seed,i,j),n=mix(seed,i,j),lots=[]
 const x=i*48+24,y=j*48+24
 // EVERY PROXY STANDS ON ITS OWN GROUND, not on the middle of its chunk. One height for a whole
 // 48 m cell is free while the land is a table; on a hillside it is a tower sunk to its third floor
 // or a tree hanging in the air. Measured on seed 413 over 29,768 proxies: mean error 2.65 m, 13%
 // of them more than 5 m out, 4.3% more than 10 m, worst 122.8 m - and every one of those is in the
 // part of the view this update exists to make worth looking at. A chunk's proxies are built once
 // and cached (this.cells), so the cost is ~10 extra height() calls per chunk that comes into view.
 const box=(u,v,w,l,h,tint)=>lots.push([x+u,y+v,height(seed,x+u,y+v),w,l,h,color(tint)])
 if(zoneName==='Downtown'&&landmark(seed,i,j,zoneName)==='skyscraper'){box(0,0,22,22,50,0x566c86);box(0,0,15,15,58,0x617f99);box(0,0,2,2,66,0x394963)}
 else if(['Downtown','Freight yards','Sunset Strip','Old town'].includes(zoneName)){
  for(const u of [-8,8])for(const v of [-8,8])box(u,v,12,12,zoneName==='Downtown'?11:6,0x988e88)
 }else if(zoneName==='Volcano'&&mod(i,3)===1&&mod(j,3)===1){
  for(let k=0;k<5;k++)box(0,0,32-k*5,32-k*5,6+k*5,0x563e41)
 }else if(['Ash plains','Obsidian field','Canyon','Mountain','Lava fields'].includes(zoneName)){
  for(let k=0;k<3;k++)box(k*7-7,n%15-7,8,10,6+mix(seed+i,j,k)%17,0x594951)
 }
 // Whatever this region actually grows, stood up as far-off trees (distance.js TREED, measured from
 // the world). Four zones used to get these; twenty-eight do now, which is most of the wooded country.
 const grows=treesIn(zoneName)
 if(grows){
  const many=Math.min(9,2+Math.round(grows*.55))
  for(let k=0;k<many;k++){
   const n=mix(seed+i,j,k),m=mix(seed+j,i,k)
   box(n%40-20,m%40-20,4+n%3,4+m%3,5+m%7+(grows>8?4:0),grows>12?0x2f5346:0x43634f)
  }
 }
 return lots
}
