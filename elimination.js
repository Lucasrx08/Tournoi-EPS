// A fixed dependency graph for single/double elimination, including byes and final reset.
export function create(roster,double=false,prefix='bracket'){
 const size=2**Math.ceil(Math.log2(roster.length)),k=Math.log2(size),nodes=[];
 const add=(id,group,round,a,b)=>{const n={id:prefix+'-'+id,code:id,group,round,a,b,result:null};nodes.push(n);return n;};
 const win=n=>({node:n.id,outcome:'winner'}),lose=n=>({node:n.id,outcome:'loser'});
 // Seed order distributes empty slots as first-round byes, without bye-vs-bye matches.
 let seeds=[1,2];for(let n=4;n<=size;n*=2)seeds=seeds.flatMap(x=>[x,n+1-x]);
 let upper=[];const upperRounds=[];
 for(let r=1;r<=k;r++){const next=[];for(let i=0;i<size/2**r;i++)next.push(add('W'+r+'-'+(i+1),'main',r,r===1?{team:roster[seeds[i*2]-1]??null}:win(upper[i*2]),r===1?{team:roster[seeds[i*2+1]-1]??null}:win(upper[i*2+1])));upper=next;upperRounds.push(next);}
 let lower=[];
 if(double){if(k>1){lower=upperRounds[0].filter((_,i)=>i%2===0).map((_,i)=>add('L1-'+(i+1),'lower',1,lose(upperRounds[0][2*i]),lose(upperRounds[0][2*i+1])));
  for(let r=2;r<=k;r++){
   const drops=upperRounds[r-1].slice();if(r%2===0)drops.reverse();
   lower=lower.map((n,i)=>add('L'+(2*r-2)+'-'+(i+1),'lower',2*r-2,win(n),lose(drops[i])));
   if(r<k)lower=lower.filter((_,i)=>i%2===0).map((_,i)=>add('L'+(2*r-1)+'-'+(i+1),'lower',2*r-1,win(lower[i*2]),win(lower[i*2+1])));
  }
 }
 const final=add('G1','final',1,win(upper[0]),k===1?lose(upper[0]):win(lower[0]));
 const reset=add('G2','final',2,win(final),lose(final));reset.conditional=final.id;
 }
 return {version:1,double,nodes,size};
}
export function participant(graph,ref){if('team'in ref)return ref.team;const n=graph.nodes.find(n=>n.id===ref.node);return n?.result?n.result[ref.outcome]:undefined;}
export function ready(graph,matches){
 for(const n of graph.nodes){const m=matches.find(m=>m.id===n.id);if(m&&['done','cancelled'].includes(m.status))n.result={winner:m.status==='cancelled'?null:m.scoreA>m.scoreB?m.a[0]:m.scoreB>m.scoreA?m.b[0]:undefined,loser:m.status==='cancelled'?null:m.scoreA>m.scoreB?m.b[0]:m.scoreB>m.scoreA?m.a[0]:undefined};}
 let changed=true;while(changed){changed=false;for(const n of graph.nodes){if(n.result||matches.some(m=>m.id===n.id))continue;
  if(n.conditional){const f=graph.nodes.find(x=>x.id===n.conditional);if(!f.result)continue;const upper=participant(graph,f.a);if(f.result.winner===upper){n.result={winner:upper,loser:f.result.loser};n.skipped=true;changed=true;continue;}}
  const a=participant(graph,n.a),b=participant(graph,n.b);if(a===undefined||b===undefined)continue;
  if(a===null||b===null){n.result={winner:a??b,loser:null};n.bye=true;changed=true;}
 }}
 return graph.nodes.filter(n=>!n.result&&!matches.some(m=>m.id===n.id)&&participant(graph,n.a)!=null&&participant(graph,n.b)!=null&&(!n.conditional||graph.nodes.find(f=>f.id===n.conditional).result)).map(n=>({id:n.id,a:participant(graph,n.a),b:participant(graph,n.b),phase:n.group==='main'?(n.round===Math.log2(graph.size)?'Finale du tableau principal':'Tableau principal'):n.group==='lower'?'Repêchage':n.round===2?'Finale décisive':'Grande finale'}));
}
