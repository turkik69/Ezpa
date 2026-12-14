import {SUPABASE_URL as base,SUPABASE_KEY as anon} from './config.mjs';
import {stages,begin,rank,advance,updateResult,winner} from './engine.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eventsPath='/rest/v1/ezba_sheikh_events';
const gameRows='?select=id,starts_at,status,revision,data&order=starts_at.desc&limit=70';
const art=(image,title)=>'<div class="illustration"><span>'+esc(title)+'</span><img src="./assets/'+image+'.webp" alt=""></div>';
const legend='<div class="scorelegend"><div><b>٣</b>فوز مباشر</div><div><b>١</b>تعادل</div><div><b>٠</b>خسارة مباشرة</div></div>';
const formatDate=new Intl.DateTimeFormat('ar-OM',{timeZone:'Asia/Muscat',dateStyle:'full',timeStyle:'short'});
let access='',manager=false,busy=false,events=[],selected='',loaded=false,roster=[],rosterKey='',choices=new Set(),refreshing=false,opening=false,failed=false;
function notice(s){$('notice').textContent=s;}
async function request(path,{method='GET',body,token=access||anon,rep=false}={}){
 const headers={apikey:anon,Authorization:'Bearer '+token};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(rep)headers.Prefer='return=representation';
 const resp=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!resp.ok){if(resp.status===409)throw Error('توجد نسخة أخرى مباشرة أو تغيّر السجل. حدّث الصفحة وراجع آخر حالة.');if(resp.status===401)throw Error('تعذر التحقق من الدخول. تأكد من البيانات أو سجّل الدخول مرة أخرى.');throw Error('تعذر إتمام الطلب. حاول مرة أخرى.');}
 return resp.json();
}
function event(){return events.find(x=>x.id===selected);}
function choose(rows){return rows.find(x=>x.status==='live')??rows.find(x=>x.status==='scheduled')??rows[0];}
async function refresh({explicit=false}={}){
 if(refreshing||busy&&!explicit)return;
 refreshing=true;
 try{
  const incoming=await request(eventsPath+gameRows);
  const changed=JSON.stringify(events.map(x=>[x.id,x.revision]))!==JSON.stringify(incoming.map(x=>[x.id,x.revision]));
  const hadError=failed;events=incoming;failed=false;
  if(!event())selected=choose(events)?.id??'';
  if(changed||!loaded||explicit||hadError){loaded=true;if(hadError)notice('');render();}
 }catch(err){if(!loaded||explicit){failed=true;loaded=true;notice('تعذّر تحميل البطولة الآن. حدّث الصفحة وحاول مرة أخرى.');render();}}
 finally{refreshing=false;}
}
function renderOrganizer(){
 $('organizer').innerHTML=manager?'<div class="bar"><strong>إدارة بطولة الشيخ</strong><button id="new-cup">جدولة نسخة جديدة</button><button id="sign-out">خروج المشرف</button></div>'
 :'<details id="auth-details" '+(opening?'open':'')+'><summary>دخول مشرف بطولة الشيخ</summary><p class="note">يستخدم حساب الإدارة المصرّح له. إن كنت متابعًا، لا تحتاج إلى تسجيل دخول.</p><form id="signin"><label for="email">البريد الإلكتروني</label><input id="email" name="email" autocomplete="username" type="email" required><label for="pw">كلمة المرور</label><input id="pw" name="password" autocomplete="current-password" type="password" required><div class="bar"><button type="submit" class="primary">دخول المشرف</button></div></form></details>';
}
function makeSchedule(){
 const tomorrow=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Muscat',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const day=tomorrow<'2026-12-18'?'2026-12-18':tomorrow;
 $('app').innerHTML='<section class="panel"><h2>جدولة نسخة جديدة</h2><p class="muted">يظهر الموعد للمشاهدين عند حلوله. لا تبدأ القرعة إلا بعد اختيار المشاركين واعتمادهم.</p><form id="schedule"><label for="day">اليوم</label><input type="date" id="day" name="day" value="'+day+'" required><label for="clock">الوقت بتوقيت عُمان</label><input type="time" id="clock" name="clock" required><div class="bar"><button class="primary">حفظ الموعد</button><button id="cancel-form" type="button">رجوع</button></div></form></section>';
}
function person(data,i){const p=data.players[i];return '<span class="team"><b>'+esc(p.name)+'</b><small class="club">'+esc(p.club)+'</small></span>';}
function nameAt(data,i){return esc(data.players[i]?.name??'');}
function score(g){if(!g.r)return 'بانتظار النتيجة';const [a,b,p,q]=g.r;return a+' : '+b+(a===b&&p!==null?' <small>(ترجيح '+p+' : '+q+')</small>':'');}
function gameBox(g,i,data,editable,knockout=false){
 const [a,b,p,q]=g.r??['','','',''];
 const penalty=knockout&&g.r&&a===b;
 const label=(n,kind)=>esc(kind+' '+data.players[n].name);
 return editable?'<form class="game" data-match="'+i+'" data-knockout="'+knockout+'"><div class="teams">'+person(data,g.a)+'<div class="score"><input type="number" inputmode="numeric" min="0" max="99" name="a" required aria-label="'+label(g.a,'أهداف')+'" value="'+a+'"> : <input type="number" inputmode="numeric" min="0" max="99" name="b" required aria-label="'+label(g.b,'أهداف')+'" value="'+b+'"></div>'+person(data,g.b)+'</div><div class="scoresub" data-penalties '+(penalty?'':'hidden')+'>الترجيح <input type="number" inputmode="numeric" min="0" max="99" name="p" aria-label="'+label(g.a,'ترجيح')+'" value="'+(p??'')+'"> : <input type="number" inputmode="numeric" min="0" max="99" name="q" aria-label="'+label(g.b,'ترجيح')+'" value="'+(q??'')+'"></div><div class="bar"><button type="submit">'+(g.r?'تعديل النتيجة':'اعتماد النتيجة')+'</button>'+(g.r?' <span class="ok">معتمدة</span>':'')+'</div></form>'
 :'<div class="game teams">'+person(data,g.a)+'<span style="text-align:center">'+score(g)+'</span>'+person(data,g.b)+'</div>';
}
function rosterView(){
 if(!roster.length)return '<p class="muted">لم تُحمّل قائمة اللاعبين بعد.</p>';
 return '<div class="roster">'+roster.map((p,i)=>'<label><input type="checkbox" data-player="'+i+'" '+(choices.has(i)?'checked':'')+'><span>'+esc(p.name)+'<small class="club">'+esc(p.club)+(p.confirmed?' · مؤكد':' · غير مؤكد')+'</small></span></label>').join('')+'</div>';
}
function render(){
 if(!loaded){$('app').innerHTML='<p>جارٍ تحميل البطولة…</p>';return;}
 if(failed){$('app').innerHTML='<section class="panel"><button id="reload">إعادة المحاولة</button></section>';return;}
 const e=event();
 if(!e){$('app').innerHTML='<section class="panel"><h2>لا توجد نسخة ظاهرة حاليًا</h2><p class="note">تظهر النسخة الجديدة عند موعدها. هذه الفعالية مستقلة عن البطولات الرسمية لعزبة.</p></section>';return;}
 let menu='<div class="event-picker"><label for="vers">نسخ البطولة</label><select id="vers" class="full">'+events.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===selected?'selected':'')+'>'+formatDate.format(new Date(x.starts_at))+' · '+(x.status==='live'?'مباشرة':x.status==='finished'?'مكتملة':'مجدولة')+'</option>').join('')+'</select></div>';
 if(e.status==='scheduled'){
  const editable=manager?'<p class="muted">تُجلب الأسماء والأندية من قائمة عزبة. الحضور المؤكد يُحدد تلقائيًا وتراجعه قبل البدء.</p><div class="bar"><button id="roster-load">تحميل حضور عزبة</button>'+(rosterKey===e.id?'<button id="start-cup" class="primary">اعتماد المشاركين وبدء القرعة</button>':'')+'</div>'+(rosterKey===e.id?rosterView():''):'<p class="muted">بانتظار اعتماد الحضور والقرعة من المشرف.</p>';
  $('app').innerHTML=menu+'<section class="panel"><h2>النسخة المجدولة</h2><p>'+formatDate.format(new Date(e.starts_at))+' بتوقيت عُمان</p>'+art('fixtures','الليلة تبدأ من هنا')+editable+'</section>';return;
 }
 const data=e.data,ix=data.rounds.length-1,rr=data.rounds[ix],ended=e.status==='finished',editable=manager&&!ended;
 const title=ended?'<section class="panel winner"><p class="eyebrow">بطل الدرع</p><strong>'+nameAt(data,winner(rr.games[0]))+'</strong><p>'+esc(data.players[winner(rr.games[0])].club)+'</p><img class="podium" src="./assets/final.webp" alt=""></section>':'';
 const track='<div class="track">'+stages.map((s,i)=>'<div class="step '+(i===ix&&!ended?'active':i<ix||ended?'done':'')+'">'+s+'</div>').join('')+'</div>';
 const table='<aside class="panel"><h2>الترتيب</h2>'+legend+rank(data).map((r,i)=>(i===2?'<div class="cut">خط التأهل · أول مقعدين</div>':'')+'<div class="row"><span class="muted">'+(i+1)+'</span>'+person(data,r.i)+'<strong>'+r.pts+' نقطة</strong></div>').join('')+'<p class="note">عند التعادل: الفوز المباشر، ثم فارق الأهداف بحد ٣ لكل مباراة، ثم قرعة الافتتاح. عند العدد الفردي، يحصل لاعب مختلف في كل جولة على راحة بنقطة واحدة.</p></aside>';
 const next=['كشف الجولة التالية','كشف الجولة التالية','كشف طرفَي النهائي','اعتماد البطل'][ix];
 const board='<section class="panel"><h2>'+stages[ix]+'</h2>'+art(ix===3?'final':'fixtures',ix===3?'الدرع على المحك':'كل مواجهة تغيّر الطريق')+(rr.bye===null?'':'<p class="note">راحة الجولة: '+nameAt(data,rr.bye)+' · نقطة واحدة</p>')+rr.games.map((g,i)=>gameBox(g,i,data,editable,ix===3)).join('')+(editable?'<div class="bar foot"><button class="primary" id="next-round" '+(rr.games.every(g=>g.r)?'':'disabled')+'>'+next+'</button><button id="reload">تحديث النتائج</button></div>':'')+'</section>';
 const earlier=data.rounds.slice(0,ix).map((r,i)=>'<details class="panel archive"><summary>'+stages[i]+' · النتائج</summary>'+(r.bye===null?'':'<p class="note">راحة: '+nameAt(data,r.bye)+'</p>')+r.games.map((g,j)=>gameBox(g,j,data,false)).join('')+'</details>').join('');
 $('app').innerHTML=menu+track+title+'<div class="grid">'+board+table+'</div>'+earlier;
}
async function update(row,patch){
 const results=await request(eventsPath+'?id=eq.'+encodeURIComponent(row.id)+'&revision=eq.'+row.revision,{method:'PATCH',body:{...patch,revision:row.revision+1},rep:true});
 if(!results.length){await refresh({explicit:true});throw Error('حُفظ تحديث من جهاز آخر. راجع النتيجة الحالية قبل إعادة المحاولة.');}
 events=events.map(e=>e.id===row.id?results[0]:e);render();notice('تم الحفظ.');
}
async function handle(job){
 if(busy)return;
 busy=true;notice('لحظة…');
 document.querySelector('main').setAttribute('aria-busy','true');
 try{await job();if($('notice').textContent==='لحظة…')notice('');}
 catch(err){notice(err instanceof Error?err.message:'تعذّر إتمام العملية.');}
 finally{busy=false;document.querySelector('main').removeAttribute('aria-busy');}
}
document.addEventListener('toggle',e=>{if(e.target.id==='auth-details')opening=e.target.open;},true);
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='vers'){selected=t.value;notice('');render();}
 if(t.dataset.player!==undefined){const i=Number(t.dataset.player);if(t.checked)choices.add(i);else choices.delete(i);}
});
document.addEventListener('input',e=>{
 const f=e.target.closest('[data-match]');if(!f)return;
 f.querySelector('[data-penalties]').hidden=!(f.dataset.knockout==='true'&&f.elements.a.value!==''&&f.elements.b.value!==''&&f.elements.a.valueAsNumber===f.elements.b.valueAsNumber);
});
document.addEventListener('submit',e=>{
 const f=e.target;
 if(f.id==='signin'){
  e.preventDefault();handle(async()=>{
   const email=f.elements.email.value.trim(),password=f.elements.password.value;
   f.elements.password.value='';
   const auth=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password},token:anon});
   const allowed=await request('/rest/v1/ezba_sheikh_managers?select=user_id&limit=1',{token:auth.access_token});
   if(!allowed.length)throw Error('هذا الحساب غير مخوّل لإدارة بطولة الشيخ.');
   access=auth.access_token;manager=true;renderOrganizer();await refresh({explicit:true});notice('تم الدخول كمشرف.');
  });
 }else if(f.id==='schedule'&&manager){
  e.preventDefault();handle(async()=>{
   const starts=new Date(f.elements.day.value+'T'+f.elements.clock.value+':00+04:00');
   if(!Number.isFinite(starts.getTime())||starts.getTime()<=Date.now())throw Error('اختر وقتًا قادمًا بتوقيت عُمان.');
   const [newEvent]=await request(eventsPath,{method:'POST',body:{starts_at:starts.toISOString()},rep:true});
   events.unshift(newEvent);selected=newEvent.id;render();notice('تم حفظ الموعد. لا توجد قرعة أو نتائج بعد.');
  });
 }else if(f.dataset.match!==undefined&&manager){
  e.preventDefault();handle(async()=>{
   const row=event();if(row?.status!=='live')return;
   const v=['a','b','p','q'].map(k=>f.elements[k].valueAsNumber);
   await update(row,{data:updateResult(row.data,Number(f.dataset.match),...v)});
  });
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='reload'){handle(()=>refresh({explicit:true}));return;}
 if(!manager)return;
 if(b.id==='sign-out'){access='';manager=false;events=[];selected='';roster=[];rosterKey='';choices.clear();opening=false;renderOrganizer();render();handle(()=>refresh({explicit:true}));}
 if(b.id==='new-cup'){notice('');makeSchedule();}
 if(b.id==='cancel-form'){notice('');render();}
 if(b.id==='roster-load')handle(async()=>{
   const row=event();if(!row||row.status!=='scheduled')return;
   roster=await request('/rest/v1/ezba_league_members?select=id,name,club,confirmed,is_guest&order=created_at.asc',{token:anon});
   choices=new Set(roster.map((x,i)=>x.confirmed===true?i:-1).filter(i=>i>=0));rosterKey=row.id;render();
 });
 if(b.id==='start-cup')handle(async()=>{
   const row=event();if(!row||row.id!==rosterKey||row.status!=='scheduled')return;
   if(Date.parse(row.starts_at)>Date.now())throw Error('موعد البطولة لم يحن بعد. يمكنك بدء القرعة عند حلول الوقت المحدد.');
   await update(row,{status:'live',data:begin([...choices].map(i=>roster[i]))});
 });
 if(b.id==='next-round')handle(async()=>{
   const row=event();if(row?.status!=='live')return;
   await update(row,advance(row.data));
 });
});
renderOrganizer();render();
const initial=refresh();
setInterval(()=>{if(!manager&&!document.hidden)void refresh();},10000);
