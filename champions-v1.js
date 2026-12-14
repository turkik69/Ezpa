/* Draw, standings and brackets for Ezpa's optional league-phase format. */
(function(root) {
  "use strict";
  const complete=m=>!!m&&Number.isInteger(m.scoreA)&&Number.isInteger(m.scoreB);
  const distinct=(a,b)=>a.a.id!==b.a.id&&a.a.id!==b.b.id&&a.b.id!==b.a.id&&a.b.id!==b.b.id;
  const primary=(a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf;
  const fixture=(a,b,screen,uid)=>({id:uid(),a,b,screen,scoreA:null,scoreB:null,penA:null,penB:null,extraA:null,extraB:null});
  function build(ranked,shuffle,uid) {
    if(ranked.length<8||new Set(ranked.map(p=>p.id)).size!==ranked.length)return [];
    const roster=ranked.slice();
    const extra=roster.length%2?roster.splice(Math.floor(roster.length/2),1)[0]:null;
    const size=roster.length/2, first=shuffle(roster.slice(0,size)),second=shuffle(roster.slice(size));
    const edges=[];
    const zip=(a,b)=>({a,b});
    [first,second].forEach(pot=>pot.forEach((p,i)=>edges.push(zip(p,pot[(i+1)%size]))));
    const other=shuffle(Array.from({length:size-1},(_,i)=>i+1))[0];
    first.forEach((p,i)=>{
      if(extra&&i<2)edges.push(zip(p,extra),zip(extra,second[i]));
      else edges.push(zip(p,second[i]));
      edges.push(zip(p,second[(i+other)%size]));
    });
    const scheduled=[], pending=shuffle(edges);
    let wave=0, previous=new Set();
    const load=new Map(ranked.map(p=>[p.id,[0,0]]));
    function ids(m){return [m.a.id,m.b.id];}
    const fatigue=m=>ids(m).reduce((n,id)=>n+Number(previous.has(id)),0);
    const cost=(m,lane)=>ids(m).reduce((n,id)=>n+load.get(id)[lane-1]-load.get(id)[2-lane],0);
    while(pending.length){
      wave++;
      let best=null,bestCost=Infinity;
      for(let i=0;i<pending.length;i++)for(let j=i+1;j<pending.length;j++){
        if(!distinct(pending[i],pending[j]))continue;
        const score=fatigue(pending[i])+fatigue(pending[j]);
        if(score<bestCost){best=[i,j];bestCost=score;}
      }
      let pair;
      if(best){
        const secondPick=pending.splice(best[1],1)[0], firstPick=pending.splice(best[0],1)[0];
        pair=[firstPick,secondPick];
        if(cost(pair[1],1)+cost(pair[0],2)<cost(pair[0],1)+cost(pair[1],2))pair.reverse();
      }else pair=[pending.splice(pending.reduce((best,m,i)=>fatigue(m)<fatigue(pending[best])?i:best,0),1)[0]];
      previous=new Set(pair.flatMap(ids));
      pair.forEach((m,i)=>{
        const screen=pair.length===1&&cost(m,2)<cost(m,1)?2:i+1;
        ids(m).forEach(id=>load.get(id)[screen-1]++);
        scheduled.push({...fixture(m.a,m.b,screen,uid),round:wave});
      });
    }
    return scheduled;
  }
  function rank(table,matches,lottery){
    const byId=new Map(table.map(x=>[x.id,x]));
    const strength=new Map(table.map(x=>[x.id,0]));
    for(const m of matches){
      if(complete(m)&&byId.has(m.a.id)&&byId.has(m.b.id)){
        strength.set(m.a.id,strength.get(m.a.id)+byId.get(m.b.id).pts);
        strength.set(m.b.id,strength.get(m.b.id)+byId.get(m.a.id).pts);
      }
    }
    const sorted=table.slice().sort(primary), rows=[], draws=[];
    for(let i=0;i<sorted.length;){
      let k=i+1;while(k<sorted.length&&primary(sorted[i],sorted[k])===0)k++;
      let tied=sorted.slice(i,k);
      if(tied.length===2){
        const direct=matches.find(m=>complete(m)&&[tied[0].id,tied[1].id].includes(m.a.id)&&[tied[0].id,tied[1].id].includes(m.b.id));
        if(direct&&direct.scoreA!==direct.scoreB){
          if((direct.scoreA>direct.scoreB?direct.a.id:direct.b.id)!==tied[0].id)tied.reverse();
          rows.push(...tied);i=k;continue;
        }
      }
      tied.sort((a,b)=>strength.get(b.id)-strength.get(a.id));
      for(let j=0;j<tied.length;){
        let v=j+1;while(v<tied.length&&strength.get(tied[j].id)===strength.get(tied[v].id))v++;
        let exact=tied.slice(j,v);
        if(lottery&&exact.length>1&&i+j<6){exact=lottery(exact);draws.push({from:i+j+1,names:exact.map(x=>x.name)});}
        rows.push(...exact);j=v;
      }
      i=k;
    }
    return {table:rows,draws};
  }
  function playoff(table,uid){
    if(table.length<6)return null;
    return {leaders:[table[0],table[1]],m1:fixture(table[2],table[5],1,uid),m2:fixture(table[3],table[4],2,uid)};
  }
  function semis(play,winner,uid){
    if(!play)return null;
    const left=winner(play.m1),right=winner(play.m2);
    return left&&right?{m1:fixture(play.leaders[0],right,1,uid),m2:fixture(play.leaders[1],left,2,uid)}:null;
  }
  function final(semis,winner,uid){
    if(!semis)return null;
    const a=winner(semis.m1),b=winner(semis.m2);
    return a&&b?fixture(a,b,1,uid):null;
  }
  const rules=Object.freeze({build,rank,playoff,semis,final,complete});
  if(typeof module!=="undefined"&&module.exports)module.exports=rules;
  else root.EzpaChampions=rules;
})(typeof window!=="undefined"?window:{});
