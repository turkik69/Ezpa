// Pure rules for the optional Shield format. Legacy tournament modes never use them.
(function(root) {
  "use strict";
  const complete = m => !!m && Number.isInteger(m.scoreA) && Number.isInteger(m.scoreB);
  const overall = (a,b) => b.pts-a.pts || b.gd-a.gd || b.gf-a.gf;
  const direct = (a,b) => b.pts-a.pts || b.gd-a.gd || b.gf-a.gf;
  function rank(table,matches,lottery) {
    const sorted=table.slice().sort(overall), rows=[], draws=[];
    for(let i=0;i<sorted.length;){
      let j=i+1;
      while(j<sorted.length&&!overall(sorted[i],sorted[j]))j++;
      const segment=sorted.slice(i,j);
      const calc = new Map(segment.map(p=>[p.id,{player:p,pts:0,gd:0,gf:0}]));
      if(segment.length>1) for(const m of matches){
        if(!complete(m))continue;
        const a=calc.get(m.a.id),b=calc.get(m.b.id);
        if(!a||!b)continue;
        a.gf+=m.scoreA;b.gf+=m.scoreB;a.gd+=m.scoreA-m.scoreB;b.gd+=m.scoreB-m.scoreA;
        if(m.scoreA>m.scoreB)a.pts+=3;
        else if(m.scoreB>m.scoreA)b.pts+=3;
        else{a.pts++;b.pts++;}
      }
      const ranked=[...calc.values()].sort(direct);
      for(let u=0;u<ranked.length;){
        let v=u+1;while(v<ranked.length&&!direct(ranked[u],ranked[v]))v++;
        let exact=ranked.slice(u,v).map(x=>x.player);
        // Only draw if the tie can affect an actual bracket slot. A tie
        // entirely below third has no competitive consequence.
        if(lottery&&exact.length>1&&i+u<3){
          exact=lottery(exact);
          draws.push({start:i+u+1,names:exact.map(p=>p.name)});
        }
        rows.push(...exact);u=v;
      }
      i=j;
    }
    return {table:rows,draws};
  }
  function fixture(a,b,label,id){
    if(!a?.id||!b?.id||a.id===b.id)throw new Error("Invalid match");
    return {id,label,a,b,scoreA:null,scoreB:null,penA:null,penB:null};
  }
  function playIn(a,b,uid){
    if(a.length<3||b.length<3)return null;
    return {leaders:{a:a[0],b:b[0]},m1:{...fixture(a[1],b[2],"MAX 1",uid()),extraA:null,extraB:null},m2:{...fixture(b[1],a[2],"MAX 2",uid()),extraA:null,extraB:null}};
  }
  function semis(stage,winnerOf,uid){
    if(!stage)return null;const left=winnerOf(stage.m1),right=winnerOf(stage.m2);
    if(!left||!right)return null;
    return {m1:fixture(stage.leaders.a,right,"نصف النهائي 1 · MAX 1",uid()),m2:fixture(stage.leaders.b,left,"نصف النهائي 2 · MAX 2",uid())};
  }
  function nowOnScreens(a,b){
    return [a.find(m=>!complete(m))||null,b.find(m=>!complete(m))||null];
  }
  function usesExtra(m){
    return !!m && Object.prototype.hasOwnProperty.call(m,"extraA");
  }
  function effective(m){
    if(!complete(m))return null;
    if(!usesExtra(m)||m.scoreA!==m.scoreB)return m;
    if(!Number.isInteger(m.extraA)||!Number.isInteger(m.extraB))return null;
    return {...m, scoreA:m.scoreA+m.extraA, scoreB:m.scoreB+m.extraB};
  }
  function winner(m,resolve){
    const match=effective(m);
    return match ? resolve(match) : null;
  }
  function result(values){
    const nums=values.map(v=>typeof v==="string"&&/^\d{1,2}$/.test(v)?Number(v):NaN);
    const [a,b,ea,eb,pa,pb]=nums;
    if(!Number.isInteger(a)||!Number.isInteger(b))return null;
    if(a!==b)return {scoreA:a,scoreB:b,extraA:null,extraB:null,penA:null,penB:null};
    if(!Number.isInteger(ea)||!Number.isInteger(eb))return null;
    if(ea!==eb)return {scoreA:a,scoreB:b,extraA:ea,extraB:eb,penA:null,penB:null};
    if(!Number.isInteger(pa)||!Number.isInteger(pb)||pa===pb)return null;
    return {scoreA:a,scoreB:b,extraA:ea,extraB:eb,penA:pa,penB:pb};
  }
  const rules=Object.freeze({complete,rank,playIn,semis,nowOnScreens,result,usesExtra,effective,winner});
  if(typeof module!=="undefined"&&module.exports)module.exports=rules;
  else root.EzpaShield=rules;
})(typeof window!=="undefined"?window:{});

