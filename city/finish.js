// A small cylindrical environment map shared by paint, windows and puddles.
// Draw nearby silhouettes instead of rendering the city six more times.
export const tiers={low:0,balanced:1,high:2}
export function sunlight(hour){
 const a=Math.PI*Math.max(0,Math.min(1,(hour-5.5)/14))
 return [Math.cos(a)*.32-.035,.115+Math.sin(a)*.98,-.96]
}
export function reflection(T){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=128
 const c=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas)
 tex.wrapS=T.RepeatWrapping;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
 const uniforms={uScene:{value:tex},uSun:{value:new T.Vector3()},uTier:{value:1},uNight:{value:0}}
 let last=-1,previous=''
 function refresh(g,f,st){
  if(!st)return
  const tier=tiers[st.graphics]??1
  uniforms.uTier.value=tier;uniforms.uNight.value=st.night
  uniforms.uSun.value.fromArray(sunlight(st.hour)).normalize()
  const tag=g.seed+'|'+tier+'|'+Math.round(st.night*10)+'|'+Math.round(st.air.gold*10)
  if(!tier||previous===tag&&g.t>=last&&g.t-last<(tier===2?.1:.25))return
  previous=tag;last=g.t
  const night=st.night>.52,amber=st.air.gold>.48
  const sky=c.createLinearGradient(0,0,0,128)
  sky.addColorStop(0,night?'#121832':amber?'#675985':'#4085c1')
  sky.addColorStop(.61,night?'#414667':amber?'#ffbf74':'#c7e9ff')
  sky.addColorStop(1,night?'#121524':'#4c5061')
  c.fillStyle=sky;c.fillRect(0,0,512,128)
  const lots=[]
  for(const b of g.world.chunks.values()){
   if(Math.abs(f.x-b.x-24)>76||Math.abs(f.y-b.y-24)>76)continue
   for(const o of b.items){
    if(!o.block||o.gone||o.h<4)continue
    const dx=o.x-f.x,dz=f.y-o.y,d=Math.hypot(dx,dz)
    if(d<1||d>53)continue
    const tree=['pine','snowpine','oak','palm'].includes(o.type)
    if(!tree&&o.w<3)continue
    lots.push({o,d,tree,u:256+Math.atan2(dz,dx)*81.487})
   }
  }
  lots.sort((a,b)=>b.d-a.d)
  for(const {o,d,tree,u} of lots){
   const w=Math.atan2(tree?2:(o.l+o.w)*.25,d)*163,h=Math.atan2(o.h,d)*47
   for(const x of [u-w/2,u-w/2+(u<256?512:-512)]){
    if(x+w<0||x>512)continue
    c.fillStyle=night?'#12182c':tree?'#245849':amber?'#805551':'#59718a'
    c.fillRect(x,84-h,w,h+8)
    if(tree)continue
    c.fillStyle=night?['#ff68aa','#46dffc','#ffb847'][(o.style||0)%3]:'#99b2c1'
    c.fillRect(x,84-h,w,1.3)
    for(let i=2;i<w-1;i+=5)c.fillRect(x+i,87-h,2,Math.min(h*.55,5))
   }
  }
  tex.needsUpdate=true
 }
 return {uniforms,refresh}
}
export const common=`
 uniform sampler2D uScene;
 uniform vec3 uSun;
 uniform float uTier,uNight;
 vec3 scenery(vec3 ray){
  vec2 uv=vec2(.5+atan(ray.z,ray.x+.000001)*.159155,.344+.42*ray.y);
  vec3 tint=texture2D(uScene,uv).rgb;
  return tint*tint;
 }
`
// One sun rule for everything solid in the world, written once so the copies cannot drift apart: a face's
// own normal against the sun, a sky term off its pitch so the shaded side does not go flat, and no sun at
// all at night. `n` is the name of a normal already turned to face the camera. The ground has its own
// variant in third.js, centred on the flat case so roads do not move with the time of day.
export const sunDiffuse=n=>'(.62+.3*(.5+.5*'+n+'.y)+.44*max(0.,dot('+n+',normalize(uSun)))*(1.-uNight*.82))'

// The same rule for plain flat-shaded meshes that have no other shader: the bikes, boats and helicopters,
// which are drawn with `flat` and were the last vehicles in the world the sun did nothing to.
export function sunlit(mat,uniforms){
 mat.customProgramCacheKey=()=>'city-sunlit-v1'
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLit;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvLit=(modelMatrix*vec4(transformed,1.)).xyz;')
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vLit;\nuniform vec3 uSun;\nuniform float uNight;')
   .replace('#include <encodings_fragment>',`
    vec3 sn=normalize(cross(dFdx(vLit),dFdy(vLit)));
    if(!gl_FrontFacing)sn=-sn;
    gl_FragColor.rgb*=${sunDiffuse('sn')};
    #include <encodings_fragment>`)
 }
}
export function coat(mat,uniforms){
 mat.customProgramCacheKey=()=>'city-clearcoat-v2'
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPaint;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPaint=(modelMatrix*vec4(transformed,1.)).xyz;')
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPaint;\n'+common+'\nuniform float uCover,uGold;')
   .replace('#include <encodings_fragment>',`
    vec3 n=normalize(cross(dFdx(vPaint),dFdy(vPaint)));
    vec3 eye=normalize(cameraPosition-vPaint);
    float facing=clamp(dot(n,eye),0.,1.);
    // Paint lit by the sun, the same rule the rest of the world uses (third.js). The normal and uSun were
    // already here, spent on a faint specular that only appears on high graphics; without a diffuse term a
    // car kept one flat colour per face while every building around it had a lit side and a shaded one, so
    // it read as pasted on rather than standing in the street. Before the reflections, so they layer on lit
    // paint.
    vec3 ln=gl_FrontFacing?n:-n;
    gl_FragColor.rgb*=${sunDiffuse('ln')};
    float glass=1.-smoothstep(.009,.032,length(vColor.rgb-vec3(.025,.089,.171)*clamp(vColor.b/.171,.66,1.)));
    float finish=smoothstep(.015,.11,max(vColor.r,max(vColor.g,vColor.b)));
    // CLEARCOAT. The card's own subtitle for this one is "now the paint looks expensive", and what
    // makes paint look expensive is that it is TWO surfaces: a coloured base, and a clear lacquer
    // over it that is almost a mirror. The lacquer is what gives a car its hard white highlight and
    // its bright silhouette, and the two have to behave differently - the base reflects broadly and
    // softly, the lacquer in a tight knot.
    //
    // What was here was one layer: a wide env reflection and one specular at power 48, which is a
    // satin finish. Three things are added, none of them a new texture, a new pass or a new uniform:
    //
    //  1. A SECOND, TIGHTER HIGHLIGHT at power 320, over the top of the broad one. This is the
    //     lacquer itself and it is the single strongest cue in the whole effect - a hard little
    //     white glint that slides along a wing as the car turns, rather than a soft sheen that
    //     covers a whole panel.
    //  2. A FRESNEL SHEEN at the silhouette. Every smooth surface goes mirror-like at a grazing
    //     angle; edge was already worked out for the broad reflection but only ever reached .17 of
    //     it, so the rim of a car never lit up. Taken to the fifth power it is tight to the edge.
    //  3. THE SUN'S OWN COLOUR IN THE HIGHLIGHT at golden hour, so the glint is amber under a low
    //     sun and white at noon. This is the one place in the car shader that knows what time it is.
    if(uTier>.5){
     vec3 ray=reflect(-eye,n);
     float edge=pow(1.-facing,3.);
     float sheen=pow(1.-facing,5.);
     vec3 env=scenery(ray);
     float strength=(.075+.17*edge+.16*sheen+.33*glass)*finish;
     gl_FragColor.rgb=mix(gl_FragColor.rgb,env,strength);
     float toSun=max(0.,dot(ray,uSun));
     float spec=pow(toSun,48.);
     float lacquer=pow(toSun,320.);
     vec3 warm=mix(vec3(1.,.91,.72),vec3(1.,.72,.38),uGold);
     gl_FragColor.rgb+=(1.-uNight)*(1.-uCover)*finish*warm*(.4*spec+.72*lacquer+.045*max(0.,dot(n,uSun)));
    }
    #include <encodings_fragment>`)
 }
}
export const roadLight=`
 vec3 baseTint=gl_FragColor.rgb;
 float neutral=1.-smoothstep(.025,.075,max(baseTint.r,baseTint.g)-min(baseTint.r,baseTint.g));
 float asphalt=neutral*(1.-smoothstep(.14,.23,baseTint.g))*smoothstep(.025,.05,baseTint.g);
 if(uTier>.5&&asphalt>.01){
  vec2 patchPos=vWorld.xz;
  float grit=fract(52.982*fract(dot(floor(patchPos*22.),vec2(.06711,.00584))));
  gl_FragColor.rgb*=1.+(grit-.5)*.14*asphalt*(1.-smoothstep(8.,28.,distance(cameraPosition,vWorld)));
  if(uWet>.015){
   vec3 viewRay=normalize(vWorld-cameraPosition);
   vec3 reflected=reflect(viewRay,vec3(0.,1.,0.));
   float wave=sin(patchPos.x*12.+sin(patchPos.y*16.)+uWind*9.);
   reflected.y+=wave*.026;
   // THE PUDDLE MASK. Robert's reference calls it that and gives it a subtitle - "neon all over the
   // wet road" - and the two halves of that are different jobs.
   //
   // The MASK is where the water is lying, and it was one smooth product of two sines, which puts
   // standing water everywhere in a soft even wash. Real water collects in the low and broken parts
   // of a road and leaves the crown of it merely damp, so the field gets a second, finer term beaten
   // against the first: film still decides the broad pools and grain breaks their edges up, so a
   // puddle now has a shape and an edge instead of being a gradient.
   float film=.5+.5*sin(patchPos.x*.83+sin(patchPos.y*1.72))*cos(patchPos.y*.63);
   float grain=.5+.5*sin(patchPos.x*2.9+cos(patchPos.y*3.7)*1.4);
   float pool=smoothstep(.56,.68,film*.78+grain*.22);
   // A PUDDLE IS DARKER THAN THE ROAD IT IS LYING ON. This is the cue that was missing and it is the
   // one that makes the reflection read as water rather than as polish: standing water swallows the
   // light that goes into it and only gives back what glances off the top. Without it a puddle was
   // a BRIGHTER patch of road, which is a wet sheen, not a pool.
   gl_FragColor.rgb*=1.-.3*pool*uWet*asphalt;
   // ...and then gives back the sky, the buildings and - at night, where scenery() has the lit
   // windows and the signs in it - the neon, hard at a grazing angle and almost not at all from
   // straight above, which is what a flat water surface does.
   float weight=uWet*asphalt*(.07+.62*pool)*(1.-smoothstep(.15,.88,abs(viewRay.y)));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,scenery(reflected),weight);
  }
 }
`
// GOLDEN HOUR, and the thing it is not is "everything goes orange".
//
// Robert's reference, off a video of what makes a blocky driving game look real, is one word:
// "Golden hour". The game already knew when it was - sky.js puts the sun low either side of 18:25
// and hands the shader `uGold` - and spent it on vec3(.12,.045,.009) of warmth on the lit faces and
// nothing else. A tint on the lit side alone is a filter over the picture, and the eye reads a
// filter as a filter.
//
// What a low sun actually does is SPLIT the picture in two. The faces it reaches go warm, hard, and
// bright, because the light is coming across them rather than down onto them. Everything it does
// not reach is lit only by the sky, which is BLUE, so the shade goes cool and quiet at the same
// moment. Warm key plus cool fill is the whole of it, and the second half costs one multiply.
//
// The key is up to vec3(.23,.088,.016), about twice what it was, and it is weighted to the red and
// away from the blue so the lit faces pick up the sun's own colour rather than simply getting
// lighter. The fill takes 7% of the red and 4.5% of the green out of the shade and leaves the blue
// alone, which is a blue cast made by subtraction - no second light source, no extra uniform, and
// nothing to go wrong at any other hour because every term is multiplied by uGold.
export const lighting=`
 vec3 normalCity=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
 float keyCity=max(0.,dot(normalCity,uSun));
 float dayCity=(1.-uNight)*(1.-uCover*.76);
 gl_FragColor.rgb*=1.+dayCity*(.31*keyCity-.105);
 gl_FragColor.rgb*=1.-vec3(.07,.045,0.)*(1.-keyCity)*uGold;
 gl_FragColor.rgb+=vec3(.23,.088,.016)*keyCity*uGold;
`

// Roadside detail is drawn in the existing instanced street batch.
export function verge(s,g,b,n,d,ground){
 const high=s.sky.graphics==='high'
 if(s.sky.graphics==='low'||d>(high?82:59)||b.lake||b.hw||b.bw||s.count>3600)return
 if(!b.rural&&!b.coast&&!b.trail)return
 const fade=Math.min(1,((high?82:59)-d)/14)
 const breeze=s.sky.reduce?0:Math.sin(g.t*1.65+n%13)*.12
 for(let k=0;k<(high?14:7);k++){
  const r=Math.imul(n+k*1713,2654435761)>>>0
  const u=7.1+(r%24)*.11,v=9+(r>>>8)%30
  const x=b.x+(k%2?v:k%4?48-u:u),y=b.y+(k%2?k%4===1?u:48-u:v)
  const surface=g.world.surface(x,y)
  if(surface!=='grass'&&surface!=='sand')continue
  const z=ground(g.seed,x,y),sand=surface==='sand'
  const height=(.27+(r>>>13)%5*.057)*fade
  for(let i=-1;i<=1;i++){
   const h=height*(i===0?1:.67)
   s.box(x+i*.17,y+i*.12,z+h*.42,.105,.15,h,sand?0xb8a765:i===0?0x81aa45:0x50834b,breeze+i*.21)
  }
  if(!sand&&r%5<2)s.box(x,y,z+height,.19,.18,.12*fade,k%2?0xffc744:0xffeee0)
 }
}
