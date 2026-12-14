const ordered=(x,y)=>x<y?x+':'+y:y+':'+x;
export const stages=['الافتتاح','التحدّي','الحسم','نهائي الدرع'];
export function validResult(a,b,p,q,knockout=false){
 const ok=x=>Number.isInteger(x)&&x>=0&&x<=99;
 return ok(a)&&ok(b)&&(a!==b||!knockout||(ok(p)&&ok(q)&&p!==q));
}
export function winner(g){const [a,b,p,q]=g.r;return a>b||(a===b&&p>q)?g.a:g.b;}
export function rank(state){
 const rows=state.players.map((p,i)=>({i,pts:0,w:0,gd:0}));
 for(const rr of state.rounds.slice(0,3)){
  if(rr.bye!==null)rows[rr.bye].pts+=1;
  for(const g of rr.games){
   if(!g.r)continue;
   const [x,y,p,q]=g.r,a=rows[g.a],b=rows[g.b],d=Math.max(-3,Math.min(3,x-y));
   a.gd+=d;b.gd-=d;
   if(x>y){a.pts+=3;a.w++;}else if(y>x){b.pts+=3;b.w++;}else{a.pts++;b.pts++;}
  }
 }
 return rows.sort((a,b)=>b.pts-a.pts||b.w-a.w||b.gd-a.gd||a.i-b.i);
}
function openRound(state){
 const before=new Set(state.rounds.flatMap(rr=>rr.games.map(g=>ordered(g.a,g.b))));
 const byes=new Set(state.rounds.map(rr=>rr.bye));
 const rows=rank(state);
 const bye=rows.length%2?[...rows].reverse().find(x=>!byes.has(x.i)).i:null;
 const ids=rows.map((r,j)=>({...r,j})).filter(r=>r.i!==bye);
 function match(xs){
  if(!xs.length)return [0,[]];
  const [a,...rest]=xs;let best=[Infinity,[]];
  for(const b of rest){
   const [s,tail]=match(rest.filter(r=>r!==b));
   const c=s+(before.has(ordered(a.i,b.i))?1e6:0)+100*Math.abs(a.pts-b.pts)+(a.j-b.j)**2;
   if(c<best[0])best=[c,[{a:a.i,b:b.i,r:null},...tail]];
  }
  return best;
 }
 return {games:match(ids)[1],bye};
}
export function begin(players){
 if(players.length<4||players.length>12)throw Error('اختر بين ٤ و١٢ مشاركًا.');
 const draft=players.map(({name,club})=>({name:String(name).slice(0,90),club:String(club||'').slice(0,90)}));
 for(let i=draft.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[draft[i],draft[j]]=[draft[j],draft[i]];}
 const out={players:draft,rounds:[]};out.rounds.push(openRound(out));return out;
}
export function updateResult(state,index,a,b,p,q){
 const knockout=state.rounds.length===4;
 if(!validResult(a,b,p,q,knockout))throw Error('أدخل نتيجة صحيحة. عند التعادل، يلزم ترجيح غير متعادل.');
 const copy=structuredClone(state),g=copy.rounds.at(-1).games[index];if(!g)throw Error('هذه المباراة غير متاحة.');
 g.r=[a,b,knockout&&a===b?p:null,knockout&&a===b?q:null];return copy;
}
export function advance(state){
 if(!state.rounds.at(-1).games.every(g=>g.r))throw Error('اعتمد نتائج هذه الجولة أولًا.');
 const copy=structuredClone(state);
 if(copy.rounds.length===4)return {data:copy,status:'finished'};
 if(copy.rounds.length===3){const [a,b]=rank(copy);copy.rounds.push({games:[{a:a.i,b:b.i,r:null}],bye:null});}
 else copy.rounds.push(openRound(copy));
 return {data:copy,status:'live'};
}
