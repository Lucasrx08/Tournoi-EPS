// Route actual participant transitions without shared trunks or crossing match cards.
export function connections(columns,width=244,cardHeight=96){
 const links=[],row=(cardHeight-2-22)/2,port=(p,side)=>p.y+1+22+(side+.5)*row;
 for(let col=1;col<columns.length;col++)for(const dest of columns[col])if(dest.entry){
  for(const [side,ids]of[dest.entry.m.a,dest.entry.m.b].entries()){
   const sources=new Map();
   for(const id of ids){let src;for(let k=col-1;k>=0&&!src;k--)src=columns[k].find(p=>p.entry?.m.status==='done'&&[...p.entry.m.a,...p.entry.m.b].includes(id));if(src){if(!sources.has(src))sources.set(src,[]);sources.get(src).push(id);}}
   for(const[src,players]of sources){const sourceSide=src.entry.m.a.some(id=>players.includes(id))?0:1;
    links.push({from:src.entry.m.id,to:dest.entry.m.id,players,sourceSide,side,source:src,destination:dest,x:src.x+width,y:port(src,sourceSide),z:dest.x,w:port(dest,side),skipped:dest.x-src.x>width+80});
   }
  }
 }
 const skipped=links.filter(l=>l.skipped),top=40+skipped.length*8;
 for(const col of columns)for(const p of col)p.y+=top;
 for(const [i,l]of links.entries()){
  l.y+=top;l.w+=top;
  if(l.skipped){const rail=30+skipped.indexOf(l)*8,lane=(skipped.indexOf(l)+1)/(skipped.length+1),exit=l.x+6+lane*24,enter=l.z-6-lane*24;
   l.path=`M${l.x} ${l.y} H${exit} V${rail} H${enter} V${l.w} H${l.z}`;
  }else{const bend=(l.z-l.x)/2+(i%5-2)*2;l.path=`M${l.x} ${l.y} C${l.x+bend} ${l.y} ${l.z-bend} ${l.w} ${l.z} ${l.w}`;}
 }
 return {links,top};
}
