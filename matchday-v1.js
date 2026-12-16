(() => {
  'use strict';
  const titles={draw:'انطلاق القرعة',land:'تثبّت الاسم',kickoff:'صافرة الانطلاق',advance:'حُجز المقعد',final:'وجهًا لوجه',win:'لحظة التتويج'};
  const dur={draw:2250,land:1900,kickoff:3150,advance:3400,final:3850,win:5400};
  const rounds={shieldPlayIn:'جولة العبور',championsPlayoff:'الملحق',championsSemis:'نصف النهائي',knockout:'نصف النهائي',championsFinal:'النهائي'};
  const name=p=>p?.name;
  const pairs=x=>[x?.m1,x?.m2].filter(Boolean);
  function snapshot(cur, cupPlayers){
    if(!cur)return null;
    const slots=[];
    let final=cur.final||null;
    const bracket=cur.cupBracket;
    if(bracket?.matches?.length){
      for(const m of bracket.matches){
        if(m.round===1 && m.round!==bracket.totalRounds)continue;
        const p=cupPlayers(bracket,m);
        if(m.round===bracket.totalRounds){final=p;continue;}
        const stage=m.round===bracket.totalRounds-1?'نصف النهائي':m.round===bracket.totalRounds-2?'ربع النهائي':'الجولة '+m.round;
        for(const side of ['a','b'])if(name(p[side]))slots.push({key:m.id+side,id:p[side].id,who:name(p[side]),stage});
      }
    }
    const knockout=cur.semis||cur.shieldPlayIn||cur.championsPlayoff;
    pairs(knockout).forEach((m,i)=>['a','b'].forEach(side=>{
      if(name(m[side]))slots.push({key:cur.stage+i+side,id:m[side].id,who:name(m[side]),stage:rounds[cur.stage]});
    }));
    const leaders=cur.shieldPlayIn?.leaders||cur.championsPlayoff?.leaders;
    if(leaders && !cur.semis)Object.values(leaders).filter(name).forEach((p,i)=>slots.push({key:cur.stage+'leader'+i,id:p.id,who:p.name,stage:'نصف النهائي مباشرة'}));
    const fixtures=cur.stage==='groups'?[cur.matchesA?.[0],cur.matchesB?.[0]]:cur.stage==='championsLeague'?cur.singleMatches?.slice(0,2):cur.stage==='single'?cur.singleMatches?.slice(0,1):[];
    const opening=(fixtures||[]).filter(m=>name(m?.a)&&name(m?.b)).map((m,i,a)=>[(a.length>1?'MAX '+(i+1):'المباراة الأولى'),m.a.name+' × '+m.b.name]);
    const roster=cur.remaining?.length?cur.remaining:cur.players;
    return {id:cur.id,title:cur.name,stage:cur.stage,slots,final:final?.a&&final?.b?[final.a.name,final.b.name]:null,opening,names:(roster||[]).map(name).filter(Boolean)};
  }
  function plan(old,next){
    if(!next)return null;
    if(!old||old.id!==next.id){
      return next.stage==='wheel'?{kind:'draw',names:next.names}:{kind:'kickoff',opening:next.opening,after:next.final};
    }
    if(old.stage==='wheel'&&next.stage!=='wheel')return {kind:'kickoff',opening:next.opening};
    if(next.final&&!old.final)return {kind:'final',names:next.final};
    const oldSlots=new Set(old.slots.map(x=>x.key+':'+x.id));
    const fresh=next.slots.filter(x=>!oldSlots.has(x.key+':'+x.id));
    if(fresh.length)return {kind:'advance',people:fresh};
    return null;
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={snapshot,plan};return;}
  let latest=null, initialized=false, shown=null, timer=0, after=null, trial=null, trialPlayer=null, unlocked=false, ctx=null;
  let sound=true;
  try{sound=localStorage.getItem('ezpa_matchday_sound')!=='off';}catch{}
  const seen=new Set();
  function once(key){if(seen.has(key))return false;seen.add(key);if(seen.size>120)seen.delete(seen.values().next().value);return true;}
  const muted=()=>!sound;
  const audioButtons=()=>document.querySelectorAll('[data-ezfx-sound]').forEach(b=>{b.textContent=sound?'الصوت: تشغيل':'الصوت: كتم';b.setAttribute('aria-pressed',String(sound));});
  function toggleSound(){
    sound=!sound;
    if(!sound&&ctx?.state==='running')ctx.suspend().catch(()=>{});
    try{localStorage.setItem('ezpa_matchday_sound',sound?'on':'off');}catch{}
    audioButtons();
  }
  function gesture(){unlocked=true;if(sound&&ctx?.state==='suspended')ctx.resume().catch(()=>{});}
  document.addEventListener('pointerdown',gesture,{capture:true,passive:true});
  document.addEventListener('keydown',gesture,{capture:true});
  let bus=null;
  function tone(kind, demo){
    if(!sound||(!demo&&(!unlocked||document.hidden||!document.hasFocus()||kind==='land')))return;
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    try{
      ctx??=new C();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      if(!bus||bus.context!==ctx){
        const comp=ctx.createDynamicsCompressor();
        comp.threshold.value=-14;comp.knee.value=10;comp.ratio.value=4;
        comp.attack.value=.002;comp.release.value=.18;
        const master=ctx.createGain();master.gain.value=1.35;
        comp.connect(master);master.connect(ctx.destination);
        bus={context:ctx,input:comp};
      }
      const out=bus.input;
      const t=ctx.currentTime+.025;
      const noiseBuffer=(sec)=>{const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*sec),ctx.sampleRate),d=b.getChannelData(0);
        for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;};
      const noise=(at,sec,{type='bandpass',from=800,to=from,q=1,vol=.2,attack=.02}={})=>{
        const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
        src.buffer=noiseBuffer(sec+.05);f.type=type;f.Q.value=q;
        f.frequency.setValueAtTime(from,t+at);
        f.frequency.exponentialRampToValueAtTime(Math.max(40,to),t+at+sec);
        g.gain.setValueAtTime(.0001,t+at);
        g.gain.exponentialRampToValueAtTime(vol,t+at+attack);
        g.gain.exponentialRampToValueAtTime(.0001,t+at+sec);
        src.connect(f);f.connect(g);g.connect(out);
        src.start(t+at);src.stop(t+at+sec+.05);
      };
      // Stadium crowd: layered filtered noise swells + scattered claps.
      const crowd=(at,sec,vol)=>{
        noise(at,sec,{from:520,to:760,q:.45,vol,attack:sec*.28});
        noise(at+.08,sec*.92,{from:1150,to:900,q:.6,vol:vol*.55,attack:sec*.35});
        noise(at,sec,{type:'lowpass',from:320,to:240,vol:vol*.5,attack:sec*.3});
        for(let i=0;i<Math.round(sec*14);i++){
          const when=at+.1+Math.random()*(sec-.25);
          noise(when,.05,{type:'highpass',from:2200,vol:vol*.32*(0.5+Math.random()),attack:.004});
        }
      };
      // Real drum: membrane pitch drop + stick noise.
      const drum=(at,vol=0.55,base=150)=>{
        const o=ctx.createOscillator(),g=ctx.createGain();
        o.type='sine';
        o.frequency.setValueAtTime(base,t+at);
        o.frequency.exponentialRampToValueAtTime(base*.38,t+at+.22);
        g.gain.setValueAtTime(vol,t+at);
        g.gain.exponentialRampToValueAtTime(.001,t+at+.3);
        o.connect(g);g.connect(out);o.start(t+at);o.stop(t+at+.32);
        noise(at,.07,{from:1800,to:700,q:.8,vol:vol*.35,attack:.003});
      };
      // Brass: detuned saws through a swelling lowpass, slight vibrato.
      const brass=(at,hz,sec,vol)=>{
        const f=ctx.createBiquadFilter(),g=ctx.createGain();
        f.type='lowpass';f.Q.value=.7;
        f.frequency.setValueAtTime(hz*2.2,t+at);
        f.frequency.exponentialRampToValueAtTime(hz*6,t+at+.07);
        f.frequency.exponentialRampToValueAtTime(hz*2.6,t+at+sec);
        g.gain.setValueAtTime(.0001,t+at);
        g.gain.exponentialRampToValueAtTime(vol,t+at+.035);
        g.gain.setValueAtTime(vol,t+at+sec*.62);
        g.gain.exponentialRampToValueAtTime(.0001,t+at+sec);
        f.connect(g);g.connect(out);
        [-7,0,7].forEach(det=>{
          const o=ctx.createOscillator();
          o.type='sawtooth';o.frequency.value=hz;o.detune.value=det;
          const vib=ctx.createOscillator(),vg=ctx.createGain();
          vib.frequency.value=5.4;vg.gain.value=hz*.006;
          vib.connect(vg);vg.connect(o.frequency);
          o.connect(f);o.start(t+at);o.stop(t+at+sec+.03);
          vib.start(t+at+.12);vib.stop(t+at+sec+.03);
        });
      };
      // Sharp referee whistle, modelled on a real Fox-40 style whistle:
      // two slightly detuned chambers around 3.1kHz beating against each
      // other, a fast deep pea trill, inharmonic partials and loud breath
      // noise, with an instant attack and a pitch chirp at the start.
      const whistle=(at,sec,volume)=>{
        const start=t+at;
        const master=ctx.createGain();
        master.gain.setValueAtTime(.0001,start);
        master.gain.exponentialRampToValueAtTime(volume,start+.012);
        master.gain.setValueAtTime(volume,start+sec-.07);
        master.gain.exponentialRampToValueAtTime(.0001,start+sec);
        const presence=ctx.createBiquadFilter();
        presence.type='peaking';presence.frequency.value=3200;presence.Q.value=.8;presence.gain.value=6;
        master.connect(presence);presence.connect(out);
        // Deep fast trill (the pea rattling), near-square modulation.
        const trill=ctx.createOscillator(),trillGain=ctx.createGain(),trillShape=ctx.createWaveShaper();
        trill.type='sine';trill.frequency.value=46;
        trillShape.curve=new Float32Array([-1,-.85,-.4,0,.4,.85,1]);
        trillGain.gain.value=volume*.62;
        trill.connect(trillShape);trillShape.connect(trillGain);trillGain.connect(master.gain);
        trill.start(start);trill.stop(start+sec+.02);
        // Twin chambers + inharmonic partials, each with its own jitter.
        [[3090,.85],[3175,.8],[6180,.28],[4650,.18],[1545,.07]].forEach(([hz,amt])=>{
          const o=ctx.createOscillator(),g=ctx.createGain();
          o.type='sine';
          o.frequency.setValueAtTime(hz*.9,start);
          o.frequency.exponentialRampToValueAtTime(hz,start+.035);
          o.frequency.setValueAtTime(hz,start+sec-.06);
          o.frequency.exponentialRampToValueAtTime(hz*.93,start+sec);
          const jitter=ctx.createOscillator(),jg=ctx.createGain();
          jitter.frequency.value=11+Math.random()*7;jg.gain.value=hz*.004;
          jitter.connect(jg);jg.connect(o.frequency);
          g.gain.value=amt;
          o.connect(g);g.connect(master);
          o.start(start);o.stop(start+sec+.02);
          jitter.start(start);jitter.stop(start+sec+.02);
        });
        // Breath: loud narrowband noise around the fundamental plus a
        // broader hiss, both chopped by the same trill via the master.
        [[3120,5,.75],[5200,1.2,.22]].forEach(([hz,q,amt])=>{
          const breath=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),bg=ctx.createGain();
          breath.buffer=noiseBuffer(sec+.05);
          bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;bg.gain.value=amt;
          breath.connect(bp);bp.connect(bg);bg.connect(master);
          breath.start(start);breath.stop(start+sec+.02);
        });
      };
      if(kind==='draw'){
        noise(0,1.15,{from:420,to:2600,q:1.1,vol:.3,attack:.7});
        let at=0,gap=.16;
        for(let i=0;i<15;i++){
          noise(at,.05,{type:'highpass',from:1700,vol:.42,attack:.003});
          at+=gap;gap=Math.max(.045,gap*.86);
        }
        drum(.95,.6,170);brass(.95,784,.32,.2);brass(1.08,1046,.5,.22);
        crowd(.95,.9,.14);
      }
      if(kind==='land'){
        drum(0,.85,190);
        noise(0,.16,{from:900,to:300,q:.7,vol:.3,attack:.004});
        brass(.06,659,.28,.2);brass(.18,880,.42,.22);
        crowd(.05,.8,.13);
      }
      if(kind==='kickoff'){
        crowd(0,1.6,.16);
        whistle(.28,.95,.72);
        drum(1.28,.7,160);
      }
      if(kind==='advance'){
        [0,.13,.26].forEach((at,i)=>drum(at,.45+i*.12,150+i*25));
        [440,587,880].forEach((hz,i)=>brass(i*.13,hz,.34,.2));
        crowd(.3,1.1,.15);
      }
      if(kind==='final'){
        [0,.42,.84,1.18].forEach((at,i)=>drum(at,.55+i*.13,105));
        crowd(0,2.4,.2);
        brass(1.5,392,.5,.2);brass(1.5,587,.5,.16);
        whistle(2.08,.5,.58);
      }
      if(kind==='win'){
        crowd(0,3.4,.3);
        [0,.2,.4,.68,1.05].forEach(at=>drum(at,.65,165));
        [[523,0,.2],[523,.2,.16],[659,.4,.26],[784,.68,.36],[1046,1.05,.85],[784,1.05,.85],[659,1.05,.85]]
          .forEach(([hz,at,sec])=>brass(at,hz,sec,.24));
        whistle(2.0,.32,.6);whistle(2.42,.32,.6);whistle(2.84,.7,.66);
        for(let i=0;i<16;i++)noise(1.05+Math.random()*1.4,.06,{type:'highpass',from:2600,vol:.2,attack:.003});
      }
    }catch{}
  }
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const button=(text,fn,cls='ezfx-btn')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
  function audioButton(){const b=button(sound?'الصوت: تشغيل':'الصوت: كتم',toggleSound);b.dataset.ezfxSound='';b.setAttribute('aria-pressed',String(sound));return b;}
  function scene(ev,title, image){
    const root=el('div','ezfx-scene ezfx-'+ev.kind);root.dir='rtl';
    root.append(el('div','ezfx-lights'),el('div','ezfx-pitch'));
    const body=el('div','ezfx-body');root.append(body);
    body.append(el('p','ezfx-kicker',title||'دوري أبطال العزبة'));
    if(ev.kind==='win'&&image){const cup=el('img','ezfx-cup');cup.alt='';cup.src=image;body.append(cup);}
    body.append(el('h2','ezfx-heading',titles[ev.kind]));
    if(ev.kind==='draw'){
      const row=el('div','ezfx-reel');(ev.names||[]).slice(0,8).forEach((x,i)=>{const chip=el('span','ezfx-chip',x);chip.style.setProperty('--i',i);row.append(chip);});body.append(row);
      body.append(el('p','ezfx-caption','الأسماء جاهزة للسحب'));
    }
    if(ev.kind==='land')body.append(el('strong','ezfx-ticket',ev.names[0]));
    if(ev.kind==='kickoff'){
      const row=el('div','ezfx-lineups');
      (ev.opening||[]).forEach(([label,match])=>{const cell=el('div','ezfx-fixture');const slot=el('small','',label);slot.dir='auto';cell.append(slot,el('strong','',match));row.append(cell);});
      body.append(row.childElementCount?row:el('p','ezfx-caption','جدول المواجهات جاهز'));
    }
    if(ev.kind==='advance'){
      const row=el('div','ezfx-seats');
      ev.people.slice(0,8).forEach(({who,stage},i)=>{
        const cell=el('div','ezfx-seat');cell.style.setProperty('--i',i);
        cell.append(el('b','',who),el('small','',stage));row.append(cell);
      });body.append(row);
    }
    if(ev.kind==='final'){
      const row=el('div','ezfx-duel');row.append(el('strong','ezfx-side',ev.names[0]),el('b','ezfx-vs','ضد'),el('strong','ezfx-side',ev.names[1]));body.append(row);
    }
    if(ev.kind==='win'){
      body.append(el('strong','ezfx-winner',ev.names[0]));
      if(ev.score)body.append(el('p','ezfx-caption',ev.score));
      const conf=el('div','ezfx-confetti');conf.setAttribute('aria-hidden','true');
      for(let i=0;i<32;i++){const p=el('i');p.style.cssText='--x:'+(i*37%101)+'%;--i:'+i+';--r:'+(i*67%360)+'deg';conf.append(p);}
      root.append(conf);
    }
    return root;
  }
  function dismiss(runAfter=false){clearTimeout(timer);shown?.remove();shown=null;const fn=after;after=null;if(runAfter)fn?.();}
  function show(ev,title,image){
    if(trial?.open||document.hidden)return;
    dismiss();
    shown=el('section','ezfx-live');shown.setAttribute('aria-label',titles[ev.kind]);
    shown.append(scene(ev,title,image),button('تخطي',()=>dismiss(true),'ezfx-skip'));
    shown.firstElementChild.setAttribute('aria-live','polite');document.body.append(shown);
    tone(ev.kind,false);
    if(ev.after)after=()=>show({kind:'final',names:ev.after},title,image);
    timer=setTimeout(()=>dismiss(true),dur[ev.kind]);
  }
  function observe(cur,view,cupPlayers,image){
    // All snapshots are read-only. First render only establishes a baseline.
    if(cur && latest?.ref===cur)return;
    if(!cur && latest?.state===null && initialized)return;
    const next=snapshot(cur,cupPlayers), old=latest?.state;latest={ref:cur,state:next};
    if(!initialized){initialized=true;return;}
    if(view!=='tournament')return;
    const ev=plan(old,next);if(!ev)return;
    const id=next.id+'|'+ev.kind+'|'+(ev.kind==='advance'?ev.people.map(p=>p.key+':'+p.id).join(','):'');
    if(once(id))show(ev,next.title,image);
  }
  function locked(cur,winner,view){
    if(view==='tournament'&&winner&&cur&&once(cur.id+'|land|'+winner.id))show({kind:'land',names:[winner.name]},cur.name);
  }
  function scoreFor(m){
    if(!m||m.scoreA==null||m.scoreB==null)return '';
    const a=Number(m.scoreA)+(Number(m.extraA)||0),b=Number(m.scoreB)+(Number(m.extraB)||0);
    const hasPens=a===b&&m.penA!=null&&m.penB!=null&&m.penA!==m.penB;
    return a+' : '+b+(hasPens?' · الترجيح '+m.penA+' : '+m.penB:'');
  }
  const demo=[
    {kind:'draw',names:['صالح','ناصر','سالم','مازن','راشد','خالد']},
    {kind:'land',names:['سالم']},
    {kind:'kickoff',opening:[['MAX 1','سالم × مازن'],['MAX 2','راشد × صالح']]},
    {kind:'advance',people:[{who:'سالم',stage:'نصف النهائي'},{who:'راشد',stage:'نصف النهائي'}]},
    {kind:'final',names:['سالم','راشد']},
    {kind:'win',names:['سالم'],score:'3 : 2'}
  ];
  function preview(image){
    if(trial?.open)return;dismiss();gesture();
    const focus=document.activeElement;trial=el('dialog','ezfx-preview');trial.dir='rtl';
    const bar=el('div','ezfx-preview-bar');bar.append(el('strong','','تجربة مؤثرات البطولة'),audioButton(),button('إغلاق',()=>trial.close()));
    const nav=el('div','ezfx-nav');nav.setAttribute('aria-label','المشاهد');
    const controls=el('div','ezfx-controls');let step=0;
    const holder=el('div','ezfx-holder');
    const caption=el('p','ezfx-preview-note','بيانات تجريبية. ما تنشئ بطولة ولا تغيّر أي نتيجة.');
    const paint=(index,play=true)=>{
      step=index;holder.replaceChildren(scene(demo[index],'عزبة · ليلة البطولة',image));
      Array.from(nav.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      if(play)tone(demo[index].kind,true);
    };
    const stop=()=>{clearTimeout(trialPlayer);trialPlayer=null;auto.textContent='شغّل العرض كامل';};
    const run=index=>{paint(index);trialPlayer=setTimeout(()=>index<demo.length-1?run(index+1):stop(),dur[demo[index].kind]+200);};
    const auto=button('شغّل العرض كامل',()=>{if(trialPlayer)stop();else{auto.textContent='أوقف العرض';run(0);}},'ezfx-btn ezfx-primary');
    demo.forEach((m,i)=>nav.append(button(titles[m.kind],()=>{stop();paint(i);})));
    controls.append(auto,button('إعادة المشهد',()=>{stop();paint(step);}));
    trial.append(bar,holder,nav,controls,caption);document.body.append(trial);trial.showModal();paint(0,false);
    trial.addEventListener('close',()=>{stop();trial.remove();trial=null;if(focus?.isConnected)focus.focus();},{once:true});
  }
  window.EzpaMatchday=Object.freeze({observe,locked,preview,muted,toggleSound,audioButtons,scoreFor,dismiss});
})();
