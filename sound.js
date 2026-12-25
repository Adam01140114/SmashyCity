// Synthesized engine harmonics, road noise, gear changes and passing cars.
export class AudioRig{
  init(){
    if(this.ctx){if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});return}
    if(!window.AudioContext)return;
    let ac=this.ctx=new AudioContext(),master=this.master=ac.createGain();
    master.gain.value=0;
    let limit=ac.createDynamicsCompressor();
    limit.threshold.value=-14;limit.knee.value=17;limit.ratio.value=5;
    master.connect(limit).connect(ac.destination);
    // THE WORLD BUS, and the stunt cinematic's duck on it (city/stuntcam.js stuntMix, applied by
    // duck() below). EVERYTHING the world makes goes through this gain and this filter - the weather,
    // the tyres, the passing traffic, the radio, the city, the surf, the echo, and every one-shot out
    // of fx() and main.js note(). The ENGINE does not: this.motor goes straight to master, because
    // you are still in the car and the car is the one thing that should stay with you.
    //
    // `master` sits ABOVE both of them, which is the whole safety argument for the mute button: a
    // duck can only ever scale what master then scales, and volume(false) still takes the lot to
    // silence whatever the duck is doing.
    const bus=this.bus=ac.createGain();bus.gain.value=1;
    const veil=this.veil=ac.createBiquadFilter();
    // Q .6 rather than the default 1: a resonant peak at the corner would make the duck sing as it
    // closed, and this is meant to be a hand over the world rather than a sweep effect.
    veil.type='lowpass';veil.Q.value=.6;veil.frequency.value=19000;
    bus.connect(veil).connect(master);
    const noise=this.noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),channel=noise.getChannelData(0);
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
    this.motor=ac.createGain();this.motor.gain.value=.18;
    this.lp=ac.createBiquadFilter();this.lp.type='lowpass';this.lp.Q.value=.45;
    this.motor.connect(this.lp).connect(master);
    this.os=[];
    // Fundamental and uneven firing harmonics with paired, detuned resonances.
    for(let [m,volume,type] of [[.5,.27,'triangle'],[1,.5,'sawtooth'],[1.49,.13,'sine'],[2,.33,'triangle'],[2.012,.23,'sawtooth'],[3,.15,'triangle'],[4,.34,'sawtooth'],[4.021,.17,'sine'],[5.998,.091,'triangle'],[8,.058,'sine']]){
      let o=ac.createOscillator(),v=ac.createGain();v.gain.value=volume;o.type=type;o.frequency.value=m*68;
      o.connect(v).connect(this.motor);o.start();this.os.push([o,m,v,volume])
    }
    const road=(filter,hz,q)=>{
      let src=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain();
      src.buffer=noise;src.loop=true;f.type=filter;f.frequency.value=hz;f.Q.value=q;v.gain.value=0;
      src.connect(f).connect(v).connect(bus);src.start(0,Math.random()*2);return {src,f,v}
    };
    // (an echo for tunnels - Smashy City's Breakwater Run: the engine and the tyres coming back off the walls)
    this.echo=ac.createDelay(.5);this.echo.delayTime.value=.085;this.fb=ac.createGain();this.fb.gain.value=.38;this.wet=ac.createGain();this.wet.gain.value=0
    this.lp.connect(this.echo);this.echo.connect(this.fb).connect(this.echo);this.echo.connect(this.wet).connect(bus)
    this.air=road('bandpass',600,1)
    // Two persistent voices, one on each side. No new sound nodes per frame.
    this.neighbours=[-1,1].map(side=>{
      const osc=ac.createOscillator(),gain=ac.createGain(),pan=ac.createStereoPanner()
      osc.type='triangle';gain.gain.value=0;pan.pan.value=side
      osc.connect(gain).connect(pan).connect(bus);pan.connect(this.echo);osc.start()
      return {osc,gain,pan}
    })
    this.wind=road('lowpass',980,.66);
    // (rain - Smashy City's weather: a hiss of it all round, the tyres swishing on the wet)
    this.rain=road('highpass',2300,.4);
    // (the sea - Smashy City: waves breaking, louder the more water's round you, in slow swells)
    this.surf=road('lowpass',520,.7);
    this.spool=road('bandpass',2300,12)
    this.grit=road('bandpass',610,1.4)
    this.tires=road('bandpass',335,.84);
    this.skid=road('bandpass',1510,2.54)
    this.tires.v.connect(this.echo)
    this.grit.v.connect(this.echo)
  }
  volume(active){
    this.live=active;
    if(!this.ctx)return;
    this.master.gain.setTargetAtTime(active?.74:0,this.ctx.currentTime,.043)
    // THE STUNT DUCK NEVER SURVIVES THE SOUND GOING OFF. It is not a sound of its own, and update()
    // is not called while the game is muted or paused - so a cinematic that was running when the
    // menu opened would leave duck() holding a stale "it was ducked" and fire the landing punch the
    // moment you came back. Put flat here, which is also the state anything that forgets to release
    // falls back to.
    if(!active&&this.bus){
      const t=this.ctx.currentTime
      this.duckK=0;this.popUntil=0
      this.bus.gain.cancelScheduledValues(t);this.bus.gain.setValueAtTime(1,t)
      this.veil.frequency.cancelScheduledValues(t);this.veil.frequency.setValueAtTime(19000,t)
    }
  }
  // THE STUNT CINEMATIC'S DUCK. `d` is city/stuntcam.js stuntMix(): {k, gain, hz, top, hold}, handed
  // in fresh every frame by city/main.js mix(). The world bus comes down and the lowpass closes over
  // it while the cinematic runs; on the landing both open again and the gain goes THROUGH normal on
  // the way, which is the part that reads as the game doing something for you rather than the game
  // having gone quiet. The engine is not on this bus, and `master` is above it, so the mute button
  // still wins over everything here.
  //
  // WHY THE TARGET IS WRITTEN EVERY FRAME RATHER THAN ON AN EVENT. A stuck duck is the audio twin of
  // stuck slow motion, which is the worst outcome this whole feature has. The depth is a pure
  // function of whether a cinematic is running, so NOT ducked is what the game says on every frame
  // that nothing is happening: a release that gets lost costs one frame instead of becoming a state,
  // and every exit stuntTick() has - the landing, a crash, the water, a wreck, the run ending, both
  // ceilings - releases the mix without knowing the mix exists.
  //
  // The punch is the one scheduled thing in here, and its LAST event is an absolute ramp to 1 at a
  // known time, so even a punch that nothing ever follows up ends at normal by itself.
  duck(d){
    if(!this.ctx||!this.bus)return
    const t=this.ctx.currentTime,k=Math.max(0,Math.min(1,+d?.k||0)),was=this.duckK||0
    const gain=this.bus.gain,hz=this.veil.frequency
    this.duckK=k
    if(was>.5&&k<=.5){
      // it just ended. `top` is 1 for every ending but a landing, so a crash releases straight to
      // normal and nothing congratulates you for being in the sea.
      const top=Math.max(1,+d?.top||1),hold=Math.max(.05,+d?.hold||.3)
      gain.cancelScheduledValues(t)
      gain.setTargetAtTime(top,t,.018)
      gain.setValueAtTime(top,t+hold*.45)
      gain.linearRampToValueAtTime(1,t+hold)
      this.popUntil=t+hold
      hz.cancelScheduledValues(t);hz.setTargetAtTime(Math.max(60,+d?.hz||19000),t,.028)
      return
    }
    if(t<(this.popUntil||0))return      // let a punch finish - it ends at 1 on its own
    // THE RESTING TARGET, written every frame. Only the FIRST frame of a duck gets the quick
    // constant; every frame after it re-targets with the slower one, so what actually shapes the
    // attack is .08 - about -8 dB by 0.15 s and the floor by half a second, measured on the page.
    // That is a duck arriving with the launch rather than a cut, which is what was wanted; the pair
    // is kept rather than collapsed because a lift back up should not be as quick as a drop.
    gain.setTargetAtTime(Math.max(0,+d?.gain??1),t,k>was?.042:.08)
    hz.setTargetAtTime(Math.max(60,+d?.hz||19000),t,k>was?.05:.07)
  }
  update(g){
    if(!this.live||!this.ctx)return;
    const time=this.ctx.currentTime,target=(p,v,k=.04)=>p.setTargetAtTime(v,time,k),speed=g.v/87,gas=g.feedback?.load??g.gas;
    const tone=g.voice?.tone||1,bass=g.voice?.bass||1
    const env=g.environment,echo=Number(g.echo||0)
    target(this.air.v.gain,env?.gain||0,.34)
    if(env){target(this.air.f.frequency,env.hz,.28);target(this.air.f.Q,env.q,.36)}
    for(const [i,{osc,gain,pan}] of this.neighbours.entries()){
      const car=g.traffic?.[i]
      target(gain.gain,(car?.gain||0)*(1-.6*(g.feedback?.intensity||0)),.048)
      if(car){target(osc.frequency,car.hz,.035);target(pan.pan,car.pan,.042)}
    }
    const bands=g.voice?.bands,lope=(g.voice?.lope||0)*Math.max(0,1-g.rpm/2800)
    for(let [o,m,v,volume] of this.os){
      const firing=g.rpm/60*tone*(1+.003*Math.sin(35*g.t))
      target(o.frequency,firing*m,.028)
      const color=m<2?bass:m>3?(.64+.43*gas)/bass:1
      const band=m<1?0:m<1.9?1:m<3?2:m<4?3:4
      target(v.gain,volume*color*(bands?.[band]??1),.075)
    }
    const boost=g.turbo?Math.min(1,g.rpm/7200)*gas:0
    target(this.spool.f.frequency,1250+boost*2750,.12)
    target(this.spool.v.gain,g.turbo&&g.shift>.06?.29:boost*boost*.17,.06)
    target(this.grit.v.gain,g.rough?speed*(.29+.08*Math.sin(g.t*61)):0)
    target(this.motor.gain,g.walking?0:(.103+.144*gas)*(g.shift>.07?.4:1)*(1+lope*.22*Math.sin(48*g.t)));
    target(this.lp.frequency,310+(g.rpm*.072+gas*966)*tone);
    target(this.tires.v.gain,.18*speed+.043*gas);
    target(this.tires.f.frequency,255+210*speed);
    target(this.wind.v.gain,(.59*speed**2+.041*speed)*(1-.55*echo));
    target(this.wet.gain,echo*.56,.12);
    target(this.rain.v.gain,(g.rain||0)*(.16-.11*echo),.4);
    target(this.surf.v.gain,(g.surf||0)*(.11+.07*Math.sin(g.t*.55))*(1-.83*echo),.5);
    if(g.rain)target(this.tires.f.frequency,255+210*speed+900*g.rain)
    target(this.wind.f.frequency,595+850*speed);
    if(g.feedback){
      // A fast attack keeps the initial scrub ahead of the slide.
      target(this.skid.f.frequency,g.feedback.frequency,.018)
      target(this.skid.f.Q,2.5+5*g.feedback.intensity,.025)
      target(this.skid.v.gain,g.feedback.gain,.014)
    }else target(this.skid.v.gain,Math.max(0,Math.abs(g.lean)-.5)*.315*speed+g.brake*.133*Math.min(1,speed*3));
  }
  fx(kind,o){
    const ac=this.ctx;if(!ac||!this.live)return;
    const now=ac.currentTime,src=ac.createBufferSource(),filter=ac.createBiquadFilter(),v=ac.createGain(),pan=ac.createStereoPanner();
    src.buffer=this.noise;src.connect(filter).connect(v).connect(pan).connect(this.bus);
    let len=.4,vol=.3;
    if(kind==='stone'){
      pan.pan.value=Math.random()*1.8-.9
      filter.type='bandpass';filter.Q.value=3
      filter.frequency.value=1250+Math.random()*3200
      len=.042+Math.random()*.044;vol=.09+.14*Math.min(1,o.v/36)
      pan.connect(this.echo)
    }else if(kind==='flyby'){
      if(o.gap>4||o.v<2)return;
      pan.pan.value=o.pan??Math.sign(o.dx)*.77;
      filter.type='bandpass';filter.frequency.setValueAtTime(930,now);filter.frequency.exponentialRampToValueAtTime(193,now+.42);
      vol=Math.min(.88,(o.close?.54:.23)*o.v/18);
      len=.57
    }else if(kind==='hit'){
      // Under the scrape, a short chassis thump drops in pitch on contact.
      const thud=ac.createOscillator(),amp=ac.createGain(),force=Math.min(1,o.force||0)
      thud.frequency.setValueAtTime(112+force*21,now)
      thud.frequency.exponentialRampToValueAtTime(38,now+.145)
      amp.gain.setValueAtTime(.001,now)
      amp.gain.linearRampToValueAtTime(.05+.3*force,now+.007)
      amp.gain.exponentialRampToValueAtTime(.001,now+.21)
      thud.connect(amp).connect(this.bus);thud.start(now);thud.stop(now+.22)
      filter.type='lowpass';filter.frequency.setValueAtTime(o.side?1500:930,now);filter.frequency.exponentialRampToValueAtTime(100,now+.19);vol=.72+o.force*1.05;len=.41
    }else if(kind==='break'){
      filter.type='lowpass';filter.frequency.value=480;len=.14
    }else if(kind==='shift'){
      // Clutch take-up on upshifts, a short rising rev on downshifts.
      const pulse=ac.createOscillator(),amp=ac.createGain()
      pulse.type='triangle'
      pulse.frequency.setValueAtTime(o.up?114:102,now)
      pulse.frequency.exponentialRampToValueAtTime(o.up?48:221,now+.108)
      amp.gain.setValueAtTime(.0001,now)
      amp.gain.linearRampToValueAtTime(o.up?.092:.064,now+.017)
      amp.gain.exponentialRampToValueAtTime(.0001,now+.156)
      pulse.connect(amp).connect(this.bus);amp.connect(this.echo)
      pulse.start(now);pulse.stop(now+.16)
      filter.type='lowpass';filter.frequency.setValueAtTime(o.up?460:240,now);filter.frequency.exponentialRampToValueAtTime(o.up?96:520,now+.11);vol=.33;len=.14
    }else return;
    v.gain.setValueAtTime(.0001,now);
    v.gain.exponentialRampToValueAtTime(Math.max(.01,vol),now+(kind==='flyby'?.062:.009));
    v.gain.exponentialRampToValueAtTime(.0001,now+len);
    src.start(now,Math.random()*1.4);src.stop(now+len+.01)
  }
}
