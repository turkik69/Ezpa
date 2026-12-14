/* Read-only, deterministic Friday awards from completed EZPA matches. */
(function(root){
  "use strict";
  const muscat = new Intl.DateTimeFormat("en-GB",{
    timeZone:"Asia/Muscat", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit",hourCycle:"h23"
  });
  const stageLabel={league:"مرحلة الدوري",group:"المجموعات",bridge:"جولة العبور",playoff:"ملحق التأهل",knockout:"خروج المغلوب",semi:"نصف النهائي",final:"النهائي"};
  const stageWeight={league:5,group:5,bridge:12,playoff:12,knockout:11,semi:16,final:20};
  function fridayKey(value){
    if (typeof value!=="string"&&typeof value!=="number"&&!(value instanceof Date))return null;
    const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;
    const p=Object.fromEntries(muscat.formatToParts(d).filter(x=>x.type!=="literal").map(x=>[x.type,x.value]));
    const local=new Date(Date.UTC(+p.year,+p.month-1,+p.day)),day=local.getUTCDay();
    if(day===6&&Number(p.hour)<6)local.setUTCDate(local.getUTCDate()-1);
    else if(day!==5)return null;
    return local.toISOString().slice(0,10);
  }
  const hasScore = m => m?.a?.id && m?.b?.id && m.a.id!==m.b.id&&m.a.name&&m.b.name&&
    Number.isInteger(m.scoreA)&&m.scoreA>=0&&Number.isInteger(m.scoreB)&&m.scoreB>=0;
  function context(m,meta,strength){
    const gap=Math.abs(m.scoreA-m.scoreB),stage=meta?.stage || (m.kind==="knockout"?"knockout":"group");
    const both=m.scoreA>0&&m.scoreB>0,total=m.scoreA+m.scoreB;
    const pens=m.kind==="knockout"&&gap===0&&Number.isInteger(m.penA)&&Number.isInteger(m.penB)&&m.penA!==m.penB;
    const extra=meta?.extra===true;
    const ra=strength?.[m.a.id],rb=strength?.[m.b.id];
    const rated=Number.isFinite(ra)&&Number.isFinite(rb);
    const gapRated=rated?Math.abs(ra-rb):null;
    const opposition=rated ? Math.round(Math.max(0,Math.min(7,(Math.min(ra,rb)-940)/12)))+Math.round(Math.max(0,6-gapRated/20)) : 0;
    const closeness=[30,27,13,4][gap]??0;
    const action=Math.min(8,total)+(both?5:0);
    const score=closeness+action+(stageWeight[stage]??5)+(pens?12:extra?7:0)+opposition;
    const why=[
      pens?"حُسمت بركلات الترجيح":extra?"امتدت للأشواط الإضافية":gap===1?"حُسمت بفارق هدف":gap===0?"انتهت بالتعادل":gap===2?"فارق هدفين":null,
      (stageWeight[stage]??0)>=11 ? "مرحلة حاسمة: "+stageLabel[stage] : null,
      rated&&gapRated<=80 ? "تقارب في التصنيف قبل البطولة" : rated&&Math.min(ra,rb)>=1000 ? "منافسة بين لاعبين بتصنيف مرتفع" : null,
      both&&total>=4 ? "تسجيل متبادل و"+total+" أهداف" : null
    ].filter(Boolean);
    return {score,stage,stageLabel:stageLabel[stage]||"المباراة",pens,extra,why:why.length?why:["أفضل تقييم بين النتائج المسجّلة لهذه الجمعة"]};
  }
  function forNight(archive,key){
    if(typeof key!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(key))return {key,count:0,scorers:[],goals:0,match:null};
    const players=new Map(), candidates=[];
    const tournaments=(archive||[]).filter(t=>fridayKey(t.finishedAt)===key&&Array.isArray(t.ratingMatches));
    function goal(player,n){
      const old=players.get(player.id);
      players.set(player.id,{id:player.id,name:player.name,goals:(old?.goals||0)+n});
    }
    tournaments.forEach((t,ti)=>{
      const seen=new Set();
      t.ratingMatches.forEach((m,i)=>{
        if(!hasScore(m))return;
        const token=m.id || "match-"+i;
        if(seen.has(token))return;
        seen.add(token);goal(m.a,m.scoreA);goal(m.b,m.scoreB);
        const evaluation=context(m,t.fridayContext?.stages?.[token],t.fridayContext?.ratings);
        candidates.push({...evaluation,match:m,tournament:String(t.name || "بطولة عزبة"), t:ti,index:i});
      });
    });
    const bestGoals=Math.max(0,...[...players.values()].map(x=>x.goals));
    const scorers=bestGoals>0?[...players.values()].filter(p=>p.goals===bestGoals).sort((a,b)=>a.name.localeCompare(b.name,"ar")):[];
    candidates.sort((a,b)=>b.score-a.score||(stageWeight[b.stage]??0)-(stageWeight[a.stage]??0)||b.t-a.t||b.index-a.index);
    return {key,count:candidates.length,scorers,goals:bestGoals,match:candidates[0]??null};
  }
  function nights(archive) {
    return [...new Set((archive||[]).filter(t=>Array.isArray(t.ratingMatches)&&t.ratingMatches.some(hasScore))
      .map(t=>fridayKey(t.finishedAt)).filter(Boolean))].sort().reverse();
  }
  const api=Object.freeze({fridayKey,context,forNight,nights});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.EzpaFriday=api;
})(typeof window!=="undefined"?window:{});
