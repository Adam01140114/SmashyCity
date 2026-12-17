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
      src.connect(f).connect(v).connect(master);src.start(0,Math.random()*2);return {src,f,v}
    };
    // (an echo for tunnels - Smashy City's Breakwater Run: the engine and the tyres coming back off the walls)
    this.echo=ac.createDelay(.5);this.echo.delayTime.value=.085;this.fb=ac.createGain();this.fb.gain.value=.38;this.wet=ac.createGain();this.wet.gain.value=0
    this.lp.connect(this.echo);this.echo.connect(this.fb).connect(this.echo);this.echo.connect(this.wet).connect(master)
    this.air=road('bandpass',600,1)
    // Two persistent voices, one on each side. No new sound nodes per frame.
    this.neighbours=[-1,1].map(side=>{
      const osc=ac.createOscillator(),gain=ac.createGain(),pan=ac.createStereoPanner()
      osc.type='triangle';gain.gain.value=0;pan.pan.value=side
      osc.connect(gain).connect(pan).connect(master);pan.connect(this.echo);osc.start()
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
    if(this.ctx)this.master.gain.setTargetAtTime(active?.74:0,this.ctx.currentTime,.043)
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
    src.buffer=this.noise;src.connect(filter).connect(v).connect(pan).connect(this.master);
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
      thud.connect(amp).connect(this.master);thud.start(now);thud.stop(now+.22)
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
      pulse.connect(amp).connect(this.master);amp.connect(this.echo)
      pulse.start(now);pulse.stop(now+.16)
      filter.type='lowpass';filter.frequency.setValueAtTime(o.up?460:240,now);filter.frequency.exponentialRampToValueAtTime(o.up?96:520,now+.11);vol=.33;len=.14
    }else return;
    v.gain.setValueAtTime(.0001,now);
    v.gain.exponentialRampToValueAtTime(Math.max(.01,vol),now+(kind==='flyby'?.062:.009));
    v.gain.exponentialRampToValueAtTime(.0001,now+len);
    src.start(now,Math.random()*1.4);src.stop(now+len+.01)
  }
}
