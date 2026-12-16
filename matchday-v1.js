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
  function tone(kind, demo){
    if(!sound||(!demo&&(!unlocked||document.hidden||!document.hasFocus()||kind==='land')))return;
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    try{
      ctx??=new C();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      const t=ctx.currentTime+.025;
      const note=(at,hz,sec,volume,shape='sine',end=hz)=>{
        const o=ctx.createOscillator(),g=ctx.createGain();o.type=shape;
        o.frequency.setValueAtTime(hz,t+at);o.frequency.exponentialRampToValueAtTime(end,t+at+sec);
        g.gain.setValueAtTime(.0001,t+at);g.gain.exponentialRampToValueAtTime(volume,t+at+.015);g.gain.exponentialRampToValueAtTime(.0001,t+at+sec);
        o.connect(g).connect(ctx.destination);o.start(t+at);o.stop(t+at+sec+.025);
      };
      const noiseBuffer=(sec)=>{const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*sec),ctx.sampleRate),d=b.getChannelData(0);
        for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;};
      // Real referee pea-whistle: ~2.4kHz carrier trilled by the pea at
      // ~34Hz, plus breath noise through a narrow bandpass and a faint
      // harmonic, with a fast attack and natural decay.
      const whistle=(at,sec,volume)=>{
        const start=t+at;
        const master=ctx.createGain();
        master.gain.setValueAtTime(.0001,start);
        master.gain.exponentialRampToValueAtTime(volume,start+.03);
        master.gain.setValueAtTime(volume,start+sec-.09);
        master.gain.exponentialRampToValueAtTime(.0001,start+sec);
        master.connect(ctx.destination);
        const trill=ctx.createOscillator(),trillGain=ctx.createGain();
        trill.type='sine';trill.frequency.value=34;
        trillGain.gain.value=volume*.55;
        trill.connect(trillGain);trillGain.connect(master.gain);
        trill.start(start);trill.stop(start+sec+.02);
        [[2380,.9],[4760,.16],[1190,.10]].forEach(([hz,amt])=>{
          const o=ctx.createOscillator(),g=ctx.createGain();
          o.type='sine';
          o.frequency.setValueAtTime(hz*.94,start);
          o.frequency.exponentialRampToValueAtTime(hz,start+.05);
          o.frequency.setValueAtTime(hz,start+sec-.08);
          o.frequency.exponentialRampToValueAtTime(hz*.9,start+sec);
          g.gain.value=amt;
          o.connect(g);g.connect(master);o.start(start);o.stop(start+sec+.02);
        });
        const breath=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),bg=ctx.createGain();
        breath.buffer=noiseBuffer(sec+.05);
        bp.type='bandpass';bp.frequency.value=2380;bp.Q.value=7;
        bg.gain.value=.5;
        breath.connect(bp);bp.connect(bg);bg.connect(master);
        breath.start(start);breath.stop(start+sec+.02);
      };
      if(kind==='draw'){
        // Draw reveal: accelerating ratchet clicks over a rising whoosh,
        // like names tumbling in the drum before the first pick.
        const whoosh=ctx.createBufferSource(),wf=ctx.createBiquadFilter(),wg=ctx.createGain();
        whoosh.buffer=noiseBuffer(1.15);
        wf.type='bandpass';wf.Q.value=1.1;
        wf.frequency.setValueAtTime(420,t);
        wf.frequency.exponentialRampToValueAtTime(2400,t+.85);
        wg.gain.setValueAtTime(.0001,t);
        wg.gain.exponentialRampToValueAtTime(.16,t+.7);
        wg.gain.exponentialRampToValueAtTime(.0001,t+1.1);
        whoosh.connect(wf);wf.connect(wg);wg.connect(ctx.destination);
        whoosh.start(t);whoosh.stop(t+1.15);
        let at=0,gap=.16;
        for(let i=0;i<14;i++){
          const click=ctx.createBufferSource(),cf=ctx.createBiquadFilter(),cg=ctx.createGain();
          click.buffer=noiseBuffer(.05);
          cf.type='highpass';cf.frequency.value=1800;
          cg.gain.setValueAtTime(.22,t+at);
          cg.gain.exponentialRampToValueAtTime(.001,t+at+.045);
          click.connect(cf);cf.connect(cg);cg.connect(ctx.destination);
          click.start(t+at);click.stop(t+at+.05);
          at+=gap;gap=Math.max(.045,gap*.86);
        }
        note(.95,784,.3,.09,'triangle');note(1.08,1046,.42,.1,'triangle');
      }
      if(kind==='land'){note(0,285,.21,.15,'triangle',85);note(.045,735,.22,.07);}
      if(kind==='kickoff'){whistle(.3,.85,.34);}
      if(kind==='advance'){[330,440,590].forEach((hz,i)=>note(i*.12,hz,.24,.073,'triangle'));}
      if(kind==='final'||kind==='win'){
        const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.66),ctx.sampleRate), d=buffer.getChannelData(0);
        for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/d.length)**2;
        const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
        src.buffer=buffer;f.type='bandpass';f.frequency.value=670;f.Q.value=.55;g.gain.value=.125;
        src.connect(f).connect(g).connect(ctx.destination);src.start(t+.21);
        (kind==='win'?[392,494,587,784]:[115,145,218]).forEach((hz,i)=>note(i*.14,hz,.36,.107,'triangle'));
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
