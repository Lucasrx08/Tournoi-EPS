import * as G from './pools.js';
import * as K from './elimination.js';
export const COLORS=['#315ae8','#e0556c','#258d69','#c09614','#8355bc','#d77428','#bc4e92','#218d9c','#485762','#8b704d','#606bbc','#669331'];
export const SPORTS={
 basket:{name:'Basket-ball',icon:'basketball',formats:[['3x3','3 contre 3',3,'half',11],['5x5','5 contre 5',5,'basket',21],['custom','Personnalisé',3,'basket',11]]},
 football:{name:'Football',icon:'football',formats:[['5x5','5 contre 5',5,'football',3],['8x8','8 contre 8',8,'football',3],['11x11','11 contre 11',11,'football',3],['futsal','Futsal',5,'football',3],['custom','Personnalisé',5,'football',3]]},
 futsal:{name:'Futsal',icon:'football',formats:[['5x5','5 contre 5',5,'football',3],['custom','Personnalisé',5,'football',3]]},
 handball:{name:'Handball',icon:'handball',formats:[['7x7','7 contre 7',7,'handball',5],['4x4','4 contre 4',4,'handball',5],['custom','Personnalisé',4,'handball',5]]},
 volley:{name:'Volley-ball',icon:'volley',formats:[['6x6','6 contre 6',6,'volley',15],['4x4','4 contre 4',4,'volley',15],['2x2','2 contre 2',2,'volley',15],['custom','Personnalisé',4,'volley',15]]},
 badminton:{name:'Badminton',icon:'racket',formats:[['single','Simple',1,'badminton',11],['double','Double',2,'badminton',11]]},
 table:{name:'Tennis de table',icon:'table',formats:[['single','Simple',1,'table',11],['double','Double',2,'table',11]]},
 tennis:{name:'Tennis',icon:'racket',formats:[['single','Simple',1,'tennis',15],['double','Double',2,'tennis',15]]},
 rugby:{name:'Rugby',icon:'rugby',formats:[['5x5','Toucher 5 contre 5',5,'rugby',3],['7x7','7 contre 7',7,'rugby',3],['15x15','15 contre 15',15,'rugby',3],['custom','Personnalisé',5,'rugby',3]]},
 ultimate:{name:'Ultimate',icon:'disc',formats:[['5x5','5 contre 5',5,'ultimate',5],['custom','Personnalisé',5,'ultimate',5]]},
 hockey:{name:'Hockey',icon:'hockey',formats:[['5x5','5 contre 5',5,'hockey',3],['custom','Personnalisé',5,'hockey',3]]},
 custom:{name:'Activité personnalisée',icon:'trophy',formats:[['custom','Personnalisé',1,'custom',10]]}
};
export const FORMULAS={multisport:'Tournoi multisport',rr:'Championnat · tous se rencontrent',pools:'Poules',poolfinal:'Poules + phases finales',classification:'Tableau · toutes les places',knockout:'Élimination directe',double:'Double élimination',swiss:'Ronde suisse',ladder:'Montante-descendante',king:'King / Queen of the Court',americano:'Americano · partenaires tournants',levels:'Groupes de niveaux',custom:'Rencontres personnalisées',poolladder:'Poules avec montée / descente',levelsladder:'Poules de niveau avec montée / descente',melee:'À la mêlée / Mexicain · rotation individuelle'};
export const uid=()=>globalThis.crypto?.randomUUID?.()??'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
export const ids=x=>Array.isArray(x)?x:[x];
export const entrants=m=>[...ids(m.a),...ids(m.b)];
export const done=m=>['done','cancelled'].includes(m.status);
export const allMatches=t=>t.rotations.flatMap(r=>r.matches);
export const current=t=>t.rotations[t.roundIndex];
export const team=(t,id)=>t.teams.find(x=>x.id===id);
export const label=(t,side)=>ids(side).map(id=>team(t,id)?.name??'?').join(' + ');
export const formatTime=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`};
export const clockLeft=(c,now=Date.now())=>c?.status==='running'?Math.max(0,c.deadline-now):(c?.remaining??0);
export const hasTime=t=>['time','hybrid'].includes(t.config.endMode);
export const hasTarget=t=>['score','hybrid'].includes(t.config.endMode);
export const eliminate=t=>['knockout','double','classification'].includes(t.config.formula)||t.engine.phase==='finals';
export const decisive=t=>eliminate(t)||['ladder','king'].includes(t.config.formula);
function checkpoint(t){const {history,...state}=t.engine;t.engine.history??={};t.engine.history[t.engine.stage]=structuredClone(state)}
export function makeTeams(n){return Array.from({length:n},(_,i)=>({id:uid(),name:`Équipe ${i+1}`,color:COLORS[i%COLORS.length],members:[],level:0,active:true}))}
function clock(ms){return {status:'ready',remaining:ms,deadline:null,alerts:[]}}
function match(p,court,stage){return {id:p.id??uid(),a:ids(p.a),b:ids(p.b),courtId:court.id,sport:court.sport,pointLog:structuredClone(p.pointLog??[]),normalA:p.normalA??(p.scoreA?null:0),normalB:p.normalB??(p.scoreB?null:0),bonusA:p.bonusA??(p.scoreA?null:0),bonusB:p.bonusB??(p.scoreB?null:0),scoreA:p.scoreA??0,scoreB:p.scoreB??0,status:p.status??'scheduled',group:p.group??'',phase:p.phase??'',stage,track:p.track??null,clock:p.clock??null,tieBreak:p.tieBreak??null,reason:p.reason??null,groupPlayers:p.groupPlayers??null,originNumber:p.originNumber??null}}
export function roundRobin(roster){const v=roster.slice();if(v.length%2)v.push(null);const out=[];for(let k=0;k<v.length-1;k++){const pairs=[];for(let i=0;i<v.length/2;i++){const a=v[i],b=v[v.length-1-i];if(a&&b)pairs.push({a:k%2?b:a,b:k%2?a:b})}out.push(pairs);v.splice(1,0,v.pop())}return out}
// Record actual appearances, including matches pulled forward on independent courts.
function participation(t){
 const last=new Map(),played=new Map();
 for(const [index,r] of t.rotations.entries()){
  for(const m of r.matches){
   if(m.status==='cancelled'||m.reason==='forfeit')continue;
   for(const id of entrants(m)){
    last.set(id,index);
    played.set(id,(played.get(id)??0)+1);
   }
  }
 }
 return {last,played};
}
function pack(pending,cap,last,played,index){
 cap=Math.min(cap,pending.length);let best=[];let visits=0;
 const priority=new Map();
 for(const p of pending){
  const waits=entrants(p).map(id=>index-(last.get(id)??-1));
  const load=entrants(p).reduce((sum,id)=>sum+(played.get(id)??0),0);
  priority.set(p,Math.max(...waits)*4+Math.min(...waits)*2-load);
 }
 const ordered=pending.slice().sort((x,y)=>priority.get(y)-priority.get(x));
 const dfs=(at,picked,used)=>{if(++visits>4000)return false;if(picked.length>best.length)best=picked.slice();if(picked.length===cap)return true;if(ordered.length-at<=best.length-picked.length)return false;for(let i=at;i<ordered.length;i++){const p=ordered[i],who=[...ids(p.a),...ids(p.b)];if(who.some(id=>used.has(id)))continue;who.forEach(id=>used.add(id));picked.push(p);if(dfs(i+1,picked,used))return true;picked.pop();who.forEach(id=>used.delete(id))}return false};dfs(0,[],new Set());return best;
}
// Interleave the circle schedules of separate pools, proportionally to their lengths.
function staggeredRounds(pairs,capacity){
 const groups=new Map();
 for(const pair of pairs){
  if(!groups.has(pair.group))groups.set(pair.group,[]);
  groups.get(pair.group).push(pair);
 }
 const ordered=[];
 for(const group of groups.values())group.forEach((pair,i)=>ordered.push({pair,position:(i+.5)/group.length}));
 ordered.sort((a,b)=>a.position-b.position);
 const rows=[];
 for(let i=0;i<ordered.length;i+=capacity){
  const row=ordered.slice(i,i+capacity).map(x=>x.pair);
  const players=row.flatMap(entrants);
  if(new Set(players).size!==players.length)return null;
  rows.push(row);
 }
 return rows;
}

// Exchange independent fixtures only when the gaps between appearances improve.
function spreadBreaks(rows,previous,offset){
 const slots=new Map(),people=new Map();
 for(const [i,row] of rows.entries())for(const pair of row){
  const players=entrants(pair);people.set(pair,players);
  for(const id of players){
   if(!slots.has(id))slots.set(id,new Set());
   slots.get(id).add(i);
  }
 }
 // Long consecutive breaks matter more than several isolated rests.
 const cost=n=>n**5;
 function delta(id,from,to){
  const times=slots.get(id);
  if(times.has(to))return Infinity;
  let left=from-1,right=from+1;
  while(left>=0&&!times.has(left))left--;
  while(right<rows.length&&!times.has(right))right++;
  if(to<left||to>right){
   let before=to-1,after=to+1;
   while(before>=0&&!times.has(before))before--;
   while(after<rows.length&&!times.has(after))after++;
   if(before<0)before=(previous.get(id)??(offset-1))-offset;
   if(left<0)left=(previous.get(id)??(offset-1))-offset;
   return cost(right-left-1)-cost(from-left-1)-cost(right-from-1)
     +cost(to-before-1)+cost(after-to-1)-cost(after-before-1);
  }
  if(left<0)left=(previous.get(id)??(offset-1))-offset;
  return cost(to-left-1)+cost(right-to-1)-cost(from-left-1)-cost(right-from-1);
 }
 for(let pass=0;pass<4;pass++){
  let changed=false;
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<Math.min(rows.length,i+8);j++){
   for(const [a,x] of rows[i].entries())for(const [b,y] of rows[j].entries()){
    const first=people.get(x),second=people.get(y);
    let change=0;
    for(const id of first)if(!second.includes(id))change+=delta(id,i,j);
    if(!Number.isFinite(change))continue;
    for(const id of second)if(!first.includes(id))change+=delta(id,j,i);
    if(change>=0)continue;
    for(const id of first)slots.get(id).delete(i);
    for(const id of second)slots.get(id).delete(j);
    for(const id of first)slots.get(id).add(j);
    for(const id of second)slots.get(id).add(i);
    rows[i][a]=y;rows[j][b]=x;changed=true;
   }
  }
  if(!changed)break;
 }
}
export function schedule(t,pairs,logical=null,stage=0){const courts=t.courts.filter(c=>c.available);if(!courts.length)throw Error('Il faut au moins un terrain disponible.');let batches=[];
 const {last,played}=participation(t),previous=new Map(last);
 const participants=pairs.flatMap(entrants);
 if(pairs.length&&pairs.length<=courts.length&&new Set(participants).size===participants.length)batches=[pairs];
 else if(logical&&logical.every(r=>r.length<=courts.length))batches=logical.filter(r=>r.length);
 else{
  const staggered=(logical||pairs.every(p=>p.phase==='Poules'))?staggeredRounds(pairs,courts.length):null;
  if(staggered)batches=staggered;
  else{
   const pending=pairs.slice();
   while(pending.length){
    const index=t.rotations.length+batches.length;
    const choice=pack(pending,courts.length,last,played,index);
    if(!choice.length)throw Error('Rencontre invalide.');
    batches.push(choice);
    for(const p of choice){
     pending.splice(pending.indexOf(p),1);
     for(const id of entrants(p)){last.set(id,index);played.set(id,(played.get(id)??0)+1);}
    }
   }
  }
  if(batches.length>1)spreadBreaks(batches,previous,t.rotations.length);
 }
 const use=new Map();for(const b of batches){const available=courts.slice(0,b.length);const matches=b.map(p=>{available.sort((a,b)=>[...ids(p.a),...ids(p.b)].reduce((n,id)=>n+(use.get(id+'|'+a.id)??0)-(use.get(id+'|'+b.id)??0),0));const c=available.shift();[...ids(p.a),...ids(p.b)].forEach(id=>use.set(id+'|'+c.id,(use.get(id+'|'+c.id)??0)+1));return match(p,c,stage)});t.rotations.push({id:uid(),number:t.rotations.length+1,stage,matches,clock:clock(t.config.duration*1000)})}
}
export const COLLECTIVE_SPORTS=['handball','ultimate','basket','volley','futsal','rugby','football','custom'];
export function sportExposure(t){
 const sports=[...new Set(t.courts.map(c=>c.sport??t.config.sport))];
 return t.teams.map(x=>({id:x.id,name:x.name,counts:Object.fromEntries(sports.map(s=>[s,allMatches(t).filter(m=>m.status!=='cancelled'&&entrants(m).includes(x.id)&&(m.sport??t.config.sport)===s).length]))}));
}
// Pairing balances playing time first; court assignment balances sports globally.
function scheduleMultisport(t){
 let seed=21437;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const courts=t.courts.filter(c=>c.available),n=t.teams.length,cap=Math.min(courts.length,Math.floor(n/2)),played=Array(n).fill(0),lastPlayed=Array(n).fill(-1),opponents=Array.from({length:n},()=>Array(n).fill(0)),slots=[];
 for(let r=0;r<t.config.roundCount;r++){
  const pool=Array.from({length:n},(_,i)=>({i,tie:random()})).sort((a,b)=>played[a.i]-played[b.i]||lastPlayed[a.i]-lastPlayed[b.i]||a.tie-b.tie).slice(0,cap*2).map(x=>x.i),pairs=[];
  while(pool.length){const a=pool.shift();pool.sort((b,c)=>opponents[a][b]-opponents[a][c]);const b=pool.shift();opponents[a][b]++;opponents[b][a]++;played[a]++;played[b]++;lastPlayed[a]=lastPlayed[b]=r;pairs.push([a,b]);}
  const row=Array.from({length:courts.length},(_,i)=>pairs[i]??null);slots.push(row);
 }
 const sports=[...new Set(courts.map(c=>c.sport))],sportIds=courts.map(c=>sports.indexOf(c.sport)),capacity=sports.map(s=>courts.filter(c=>c.sport===s).length/courts.length);
 const cost=()=>{const counts=Array.from({length:n},()=>Array(sports.length).fill(0)),last=Array(n).fill(-1),lastRound=Array(n).fill(-2);let repeat=0;const pairCounts=new Map();
  for(let r=0;r<slots.length;r++)for(let j=0;j<courts.length;j++)if(slots[r][j]){const key=slots[r][j].slice().sort((a,b)=>a-b).join('|');pairCounts.set(key,(pairCounts.get(key)??0)+1);for(const id of slots[r][j]){const sport=sportIds[j];counts[id][sport]++;if(last[id]===sport&&lastRound[id]===r-1)repeat++;last[id]=sport;lastRound[id]=r;}}
  let imbalance=0;for(let id=0;id<n;id++)for(let j=0;j<sports.length;j++)imbalance+=(counts[id][j]-played[id]*capacity[j])**2;return imbalance*100+repeat*2+[...pairCounts.values()].reduce((sum,v)=>sum+(v-1)**2,0)*.5;
 };
 const iterations=n<=16?12000:3000;let value=cost(),best=value,bestSlots=slots.map(r=>r.map(p=>p?.slice()??null));
 if(courts.length>1)for(let i=0;i<iterations;i++){
  const r=Math.floor(random()*slots.length),a=Math.floor(random()*courts.length),b=Math.floor(random()*courts.length);if(a===b)continue;const previous=slots[r].slice();
  if(slots[r][a]&&slots[r][b]&&random()<.4){const x=Math.floor(random()*2),y=Math.floor(random()*2);slots[r][a]=slots[r][a].slice();slots[r][b]=slots[r][b].slice();[slots[r][a][x],slots[r][b][y]]=[slots[r][b][y],slots[r][a][x]];}else{[slots[r][a],slots[r][b]]=[slots[r][b],slots[r][a]];}const next=cost(),temperature=450*(1-i/iterations)**3+.1;
  if(next<=value||random()<Math.exp((value-next)/temperature)){value=next;if(value<best){best=value;bestSlots=slots.map(r=>r.map(p=>p?.slice()??null));}}else slots[r]=previous;
 }
 for(const row of bestSlots){const matches=row.flatMap((pair,j)=>pair?[match({a:t.teams[pair[0]].id,b:t.teams[pair[1]].id,phase:'Multisport'},courts[j],0)]:[]);t.rotations.push({id:uid(),number:t.rotations.length+1,stage:0,matches,clock:clock(t.config.duration*1000)});}
}
export function poolLabel(index){let value=index+1,label='';while(value>0){value--;label=String.fromCharCode(65+value%26)+label;value=Math.floor(value/26);}return label;}
export function newTournament(config={},teams=makeTeams(8)){
 const cfg={sport:'basket',format:'3x3',formula:'rr',courtCount:4,endMode:'time',duration:300,target:11,sync:'common',stopPolicy:'individual',tie:'draw',overtime:60,breakSeconds:30,poolCount:2,qualifiers:2,roundCount:7,availableMinutes:0,winPoints:3,drawPoints:1,lossPoints:0,...config};
 if(cfg.formula==='melee'){cfg.playersPerSide=3;cfg.drawPoints=config.drawPoints??2;cfg.lossPoints=config.lossPoints??1;const perCourt=Math.ceil(teams.length/Math.max(1,Math.min(cfg.courtCount,Math.floor(teams.length/6))));cfg.roundCount=config.roundCount??(perCourt===6?5:7);}
 if(!SPORTS[cfg.sport]||!FORMULAS[cfg.formula]||!['time','score','hybrid','free'].includes(cfg.endMode))throw Error('Sport, formule ou règle de fin invalide.');
 if(!Number.isFinite(cfg.duration)||cfg.duration<15||cfg.duration>7200||!Number.isInteger(cfg.target)||cfg.target<1||cfg.target>999)throw Error('La durée et le score cible doivent être positifs.');
 if(cfg.poolLegs!==undefined&&![1,2].includes(cfg.poolLegs))throw Error('Choisissez aller simple ou aller-retour.');
 if(!Number.isInteger(cfg.roundCount)||cfg.roundCount<1||cfg.roundCount>50||!Number.isInteger(cfg.poolCount)||cfg.poolCount<1||cfg.poolCount>32||!Number.isInteger(cfg.qualifiers)||cfg.qualifiers<1||cfg.qualifiers>4)throw Error('Nombre de rondes, poules ou qualifiés invalide.');
 if(!Number.isFinite(cfg.overtime)||cfg.overtime<10||cfg.overtime>3600||!Number.isFinite(cfg.breakSeconds)||cfg.breakSeconds<0||cfg.breakSeconds>600)throw Error('Durée de récupération ou de prolongation invalide.');
 if([cfg.winPoints,cfg.drawPoints,cfg.lossPoints,cfg.availableMinutes].some(x=>!Number.isFinite(x)||x<0))throw Error('Les points et la durée disponible doivent être positifs ou nuls.');
 if(cfg.scoreEntry!==undefined&&!['live','final'].includes(cfg.scoreEntry))throw Error('Mode de saisie des scores invalide.');
 if(cfg.scoreMode!==undefined&&!['normal','bonus'].includes(cfg.scoreMode))throw Error('Comptage des points invalide.');
 if(cfg.scoreMode==='bonus'&&(!Number.isInteger(cfg.bonusPoints)||cfg.bonusPoints<2||cfg.bonusPoints>20))throw Error('Le bonus doit valoir entre 2 et 20 points.');
 if(cfg.sport==='badminton'){cfg.badmintonCourt??='full';if(!['full','half'].includes(cfg.badmintonCourt))throw Error('Choisissez un terrain entier ou un demi-terrain.');}
 if(!Number.isInteger(cfg.courtCount)||cfg.courtCount<1||cfg.courtCount>24)throw Error('Choisissez entre 1 et 24 terrains.');if(teams.length<2||teams.length>64)throw Error('Choisissez entre 2 et 64 équipes ou joueurs.');if(cfg.formula==='americano'&&teams.length<4)throw Error('L’Americano nécessite au moins quatre joueurs.');
 if(cfg.formula==='multisport'){if(!Array.isArray(cfg.courtSports)||cfg.courtSports.length!==cfg.courtCount||cfg.courtSports.some(x=>!COLLECTIVE_SPORTS.includes(x))||new Set(cfg.courtSports).size<2)throw Error('Choisissez au moins deux sports collectifs différents sur les terrains.');if(!['time','free'].includes(cfg.endMode))throw Error('En multisport, choisissez une durée ou la fin au signal.');cfg.multisport=true;}
 cfg.multisport=cfg.formula==='multisport';
 const t={id:uid(),config:cfg,teams:structuredClone(teams),courts:Array.from({length:cfg.courtCount},(_,i)=>({id:uid(),name:(cfg.sport==='table'?'Table ':cfg.sport==='badminton'&&cfg.badmintonCourt==='half'?'Demi-terrain ':cfg.sport==='basket'&&cfg.format==='3x3'?'Demi-terrain ':'Terrain ')+(i+1),sport:cfg.multisport?cfg.courtSports[i]:cfg.sport,available:true})),rotations:[],roundIndex:0,completed:false,engine:{stage:0,phase:'main',byes:{},placements:{},wait:[],groups:[]},audit:[]};
 const roster=t.teams.map(x=>x.id);
 if(cfg.formula==='melee')scheduleMelee(t);
 else if(cfg.formula==='multisport')scheduleMultisport(t);
 else if(cfg.formula==='rr'){const rounds=roundRobin(roster);schedule(t,rounds.flat(),rounds)}
 else if(G.hasPools(cfg)){
  const count=cfg.poolCount;if(count>Math.floor(roster.length/2))throw Error('Chaque poule doit compter au moins deux participants.');
  const sizes=cfg.poolSizes??Array.from({length:count},(_,i)=>Math.floor(roster.length/count)+(i<roster.length%count?1:0));
  if(sizes.length!==count||sizes.some(x=>!Number.isInteger(x)||x<2)||sizes.reduce((a,b)=>a+b,0)!==roster.length)throw Error('Les effectifs des poules doivent correspondre au nombre de participants.');
  if(cfg.formula==='poolfinal'&&sizes.some(x=>x<cfg.qualifiers))throw Error('Le nombre de qualifiés dépasse l’effectif d’une poule.');
  cfg.poolSizes=sizes.slice();const leveled=['levels','levelsladder'].includes(cfg.formula)||cfg.poolSeeding==='levels',groups=sizes.map((size,i)=>({name:leveled?'Niveau '+(i+1)+' · Poule '+poolLabel(i):'Poule '+poolLabel(i),level:leveled||['poolladder','levelsladder'].includes(cfg.formula)?i+1:null,ids:[],size}));
  if(cfg.poolAssignments){if(!Array.isArray(cfg.poolAssignments)||cfg.poolAssignments.some(g=>!Array.isArray(g)))throw Error('Les poules prédéfinies ne correspondent pas aux participants.');const flat=cfg.poolAssignments.flat();if(cfg.poolAssignments.length!==count||cfg.poolAssignments.some((g,i)=>!Array.isArray(g)||g.length!==sizes[i])||flat.length!==roster.length||new Set(flat).size!==roster.length||flat.some(id=>!roster.includes(id)))throw Error('Les poules prédéfinies ne correspondent pas aux participants.');groups.forEach((g,i)=>g.ids=cfg.poolAssignments[i].slice());}
  else{const assignments=G.arrange(t.teams,sizes,leveled);groups.forEach((g,i)=>g.ids=assignments[i]);}
  t.engine.groups=groups;const pairs=groups.flatMap(g=>roundRobin(g.ids).flat().map(p=>({...p,group:g.name,phase:'Poules'})));schedule(t,pairs);if(cfg.poolLegs===2)schedule(t,pairs.map(p=>({...p,a:p.b,b:p.a})));
 }
 else if(['knockout','double'].includes(cfg.formula)){t.engine.elimination=K.create(roster,cfg.formula==='double',t.id);generateElimination(t);}
 else if(['classification'].includes(cfg.formula)){t.engine.tracks=[{ids:roster,start:1}];generateBracket(t)}
 else if(cfg.formula==='custom'){if(!cfg.customPairs?.length)throw Error('Ajoutez les rencontres personnalisées.');const pairs=cfg.customPairs.map(p=>({a:roster[p[0]],b:roster[p[1]]}));if(pairs.some(p=>!p.a||!p.b||p.a===p.b))throw Error('Une rencontre personnalisée est invalide.');schedule(t,pairs)}
 else generateDynamic(t);
 if(cfg.chooseOpening&&cfg.openingPairs?.length)setOpeningRound(t,cfg.openingPairs);
 if(cfg.formula==='rr'&&cfg.leagueLegs===2)appendReturn(t);
 checkpoint(t);return t;
}
export function scoreParts(t,m,side){
 const total=side==='a'?m.scoreA:m.scoreB,normal=m['normal'+side.toUpperCase()],bonus=m['bonus'+side.toUpperCase()];
 if(Number.isInteger(normal)&&Number.isInteger(bonus)&&normal>=0&&bonus>=0&&normal+bonus===total)return {normal,bonus};
 if(t.config.scoreMode!=='bonus'||total===0||m.reason==='forfeit')return {normal:total,bonus:0};
 return {normal:null,bonus:null};
}
export function standings(t,group=null){
 const entries=t.teams.filter(x=>!group||group.includes(x.id)).map(x=>({id:x.id,name:x.name,color:x.color,played:0,wins:0,draws:0,losses:0,for:0,against:0,points:0,normalPoints:0,bonusPoints:0,active:x.active,rank:0,poolLevel:t.engine.groups.find(g=>g.ids.includes(x.id))?.level??null})),map=new Map(entries.map(x=>[x.id,x]));
 for(const m of allMatches(t)){if(m.status!=='done'||t.engine.playoff&&m.stage>t.engine.playoff.base)continue;for(const [side,who,sc,ag]of[['a',m.a,m.scoreA,m.scoreB],['b',m.b,m.scoreB,m.scoreA]])for(const id of ids(who)){
  const e=map.get(id);if(!e)continue;e.played++;e.for+=sc;e.against+=ag;const parts=scoreParts(t,m,side);e.normalPoints=parts.normal===null||e.normalPoints===null?null:e.normalPoints+parts.normal;e.bonusPoints=parts.bonus===null||e.bonusPoints===null?null:e.bonusPoints+parts.bonus;
  if(sc>ag){e.wins++;e.points+=t.config.winPoints}else if(sc===ag){e.draws++;e.points+=t.config.drawPoints}else{e.losses++;e.points+=t.config.lossPoints}
 }}
 if(t.config.formula==='swiss')for(const e of entries)e.points+=(t.engine.byes[e.id]??0)*t.config.winPoints;
 const racket=['badminton','table'].includes(t.config.sport),tied=new Map();for(const e of entries){const key=[e.points,e.for,e.for-e.against].join('|');if(!tied.has(key))tied.set(key,[]);tied.get(key).push(e.id);}
 const head=new Map();for(const groupIds of tied.values())if(groupIds.length>1){const selected=new Set(groupIds);for(const m of allMatches(t))if(m.status==='done'&&(!t.engine.playoff||m.stage<=t.engine.playoff.base)&&entrants(m).every(id=>selected.has(id)))for(const [who,score,other]of[[m.a,m.scoreA,m.scoreB],[m.b,m.scoreB,m.scoreA]])for(const id of who)head.set(id,(head.get(id)??0)+(score>other?t.config.winPoints:score===other?t.config.drawPoints:t.config.lossPoints));}
 entries.sort((a,b)=>{if(t.completed&&(t.engine.placements[a.id]||t.engine.placements[b.id]))return(t.engine.placements[a.id]??999)-(t.engine.placements[b.id]??999);
  const score=t.config.formula==='melee'?b.points-a.points||(t.config.meleeDifference?(b.for-b.against)-(a.for-a.against):0):racket?b.wins-a.wins||b.for-a.for||(b.bonusPoints===null||a.bonusPoints===null?0:b.bonusPoints-a.bonusPoints):b.points-a.points||b.for-a.for||(b.for-b.against)-(a.for-a.against)||(head.get(b.id)??0)-(head.get(a.id)??0);
  return score||a.name.localeCompare(b.name,'fr');});entries.forEach((e,i)=>{e.rank=i+1;if(t.config.formula==='ladder'&&t.completed)e.poolLevel=Math.ceil(e.rank/2);});return entries;
}
export const racketPools=t=>['badminton','table'].includes(t.config.sport)&&G.hasPools(t.config)&&t.engine.groups.length>0;
export function poolStandings(t,group){
 const g=typeof group==='number'?t.engine.groups[group]:group;if(!g)return [];
 const source={...t,completed:false,rotations:t.rotations.map(r=>({...r,matches:r.matches.filter(m=>m.phase==='Poules'||m.group===g.name)}))};
 return standings(source,g.ids);
}
export function freshTeams(t,fromRanking=false){
 const local=racketPools(t),poolRows=local?t.engine.groups.flatMap((g,i)=>poolStandings(t,g).map(row=>({...row,poolIndex:i,poolName:g.name}))):[],rows=new Map(poolRows.map(row=>[row.id,row]));
 const roster=fromRanking?(local?poolRows:standings(t)).map(x=>team(t,x.id)):t.teams;
 return roster.map((x,i)=>({...structuredClone(x),id:uid(),sourceTeamId:x.id,active:true,seedRank:fromRanking?i+1:undefined,level:fromRanking?roster.length-i:x.level,...(rows.has(x.id)?{seedPoolRank:rows.get(x.id).rank,seedPoolLevel:rows.get(x.id).poolIndex+1,seedPoolName:rows.get(x.id).poolName}:{}),members:structuredClone(x.members??[]),logo:['badminton','table'].includes(t.config.sport)?'':x.logo}));
}
export function restartTournament(t){const cfg=structuredClone(t.config);if(['pools','levels','poolfinal','poolladder','levelsladder'].includes(cfg.formula)&&!cfg.poolSizes&&t.engine.groups.length){cfg.poolCount=t.engine.groups.length;cfg.poolSizes=t.engine.groups.map(g=>g.ids.length);cfg.qualifiers=Math.min(cfg.qualifiers,...cfg.poolSizes);}const teams=freshTeams(t),ids=new Map(teams.map(x=>[x.sourceTeamId,x.id]));if(cfg.poolAssignments)cfg.poolAssignments=cfg.poolAssignments.map(g=>g.map(id=>ids.get(id)));if(cfg.openingPairs)cfg.openingPairs=cfg.openingPairs.map(p=>({...p,a:ids.get(p.a),b:ids.get(p.b)}));const copy=newTournament(cfg,teams);copy.sourceTournamentId=t.id;copy.courts.forEach((c,i)=>{c.name=t.courts[i].name;});return copy;}

export function promotionPlan(t){
 if(!t.completed)throw Error('Terminez le tournoi avant de calculer les montées et descentes.');
 if(!t.engine.groups.length)throw Error('Ce tournoi ne contient pas de poules.');
 const groups=t.engine.groups.map(g=>({...structuredClone(g),ids:[]})),moves=[];
 t.engine.groups.forEach((g,i)=>{const rows=poolStandings(t,g);rows.forEach((row,j)=>{const target=j===0&&i>0?i-1:j===rows.length-1&&i<groups.length-1?i+1:i;groups[target].ids.push(row.id);moves.push({id:row.id,name:row.name,rank:j+1,from:i,to:target,movement:target<i?'up':target>i?'down':'stay'});});});
 return {groups,moves};
}
function winner(m){if(m.reason==='both-absent'||m.status==='cancelled')return null;return m.scoreA>m.scoreB?m.a:m.scoreB>m.scoreA?m.b:null}
function loser(m){const w=winner(m);return w===m.a?m.b:w===m.b?m.a:null}
const practicePhase='Match complémentaire';

// A crossover gives both byes playing time without changing their bracket paths.
function practicePairs(t,fixtures,history){
 const occupied=new Set(fixtures.flatMap(entrants));
 const free=t.teams.filter(x=>x.active&&!occupied.has(x.id)).map(x=>x.id);
 const appearances=new Map(),opponents=new Map(),last=new Map();
 for(const m of history){
  if(m.status!=='done'||m.reason==='forfeit')continue;
  for(const id of entrants(m)){
   appearances.set(id,(appearances.get(id)??0)+1);
   last.set(id,m.stage);
   if(!opponents.has(id))opponents.set(id,new Set());
   opponents.get(id).add(m.a[0]===id?m.b[0]:m.a[0]);
  }
 }
 free.sort((a,b)=>(appearances.get(a)??0)-(appearances.get(b)??0)||(last.get(a)??0)-(last.get(b)??0));
 if(free.length%2)free.pop();
 const pairs=[];
 while(free.length>=2){
  const a=free.shift();
  const index=free.findIndex(b=>!opponents.get(a)?.has(b));
  const [b]=free.splice(Math.max(0,index),1);
  pairs.push({a,b,phase:practicePhase,track:null});
 }
 return pairs;
}

function classificationByes(t,history){
 const margins=new Map(),opponents=new Map();
 for(const m of history){
  if(m.stage!==t.engine.stage||m.phase===practicePhase||m.status!=='done')continue;
  const [a,b]=entrants(m);
  margins.set(a,m.scoreA-m.scoreB);
  margins.set(b,m.scoreB-m.scoreA);
  opponents.set(a,b);opponents.set(b,a);
 }
 const selected=new Map(),used=new Set();
 const {played}=participation(t);
 // Choose the closest defeat first, then a winner from a different match.
 for(const group of t.engine.tracks.slice().reverse()){
  if(group.ids.length<3||group.ids.length%2===0)continue;
  const order=group.ids.slice().sort((a,b)=>
   (played.get(b)??0)-(played.get(a)??0)||
   Math.abs(margins.get(a)??Infinity)-Math.abs(margins.get(b)??Infinity));
  const id=order.find(x=>played.get(x)===played.get(order[0])&&!used.has(opponents.get(x)))??order[0];
  selected.set(group,id);used.add(id);
 }
 return selected;
}

function generateBracket(t){
 const pairs=[],classification=t.config.formula==='classification';
 const history=classification?allMatches(t):[];
 const byes=classification?classificationByes(t,history):new Map();
 t.engine.bracket=[];
 for(const [track,g] of t.engine.tracks.entries()){
  if(g.ids.length===1){t.engine.placements[g.ids[0]]=g.start;continue;}
  const entry={track,start:g.start,byes:[],ids:g.ids};
  const remaining=g.ids.slice();
  if(remaining.length%2){
   const bye=byes.get(g)??remaining[0];
   entry.byes.push(bye);
   remaining.splice(remaining.indexOf(bye),1);
  }
  while(remaining.length){
   const phase=g.start===1&&g.ids.length===2?'Finale':`Places ${g.start} à ${g.start+g.ids.length-1}`;
   pairs.push({a:remaining.shift(),b:remaining.pop(),track,phase});
  }
  t.engine.bracket.push(entry);
 }
 if(!pairs.length){t.completed=true;return false;}
 if(classification)pairs.push(...practicePairs(t,pairs,history));
 schedule(t,pairs,null,++t.engine.stage);
 checkpoint(t);
 return true;
}

// A common clock requires a full round. Independent courts can still start separately.
export function completeClassificationDraw(t){
 if(t.completed||t.config.formula!=='classification'||!t.engine?.bracket)return;
 const row=current(t);
 if(!row||row.stage!==t.engine.stage)return;
 const stage=t.rotations.filter(r=>r.stage===row.stage);
 if(stage.length!==1||row.matches.every(done))return;
 if(t.config.sync!=='independent'&&(row.clock.status!=='ready'||row.matches.some(m=>m.status!=='scheduled')))return;
 if(t.config.referees&&row.matches.some(m=>m.status==='live'||m.status==='paused'))return;
 const courts=t.courts.filter(c=>c.available&&!row.matches.some(m=>m.courtId===c.id));
 if(!courts.length)return;
 const history=allMatches(t).filter(m=>m.stage<row.stage);
 for(const pair of practicePairs(t,row.matches,history).slice(0,courts.length)){
  row.matches.push(match(pair,courts.shift(),row.stage));
 }
}
function nextBracket(t){const previous=t.rotations.flatMap(r=>r.stage===t.engine.stage?r.matches:[]);const tracks=[];for(const g of t.engine.bracket){const ms=previous.filter(m=>m.track===g.track);if(ms.some(m=>!done(m)||m.status!=='cancelled'&&!winner(m)))return false;const winners=[...g.byes.filter(id=>team(t,id)?.active),...ms.flatMap(m=>winner(m)??[])],losers=ms.flatMap(m=>loser(m)??[]);if(winners.length)tracks.push({ids:winners,start:g.start});if(['classification','poolfinal'].includes(t.config.formula)&&losers.length)tracks.push({ids:losers,start:g.start+winners.length});else for(const id of losers)t.engine.placements[id]=g.start+winners.length}t.engine.tracks=tracks;const generated=generateBracket(t);return generated||t.config.formula==='poolfinal'&&balanceFinalMatches(t)}
function pairSwiss(t,roster){const played=new Set(allMatches(t).filter(done).map(m=>[...m.a,...m.b].sort().join('|')));let best=null,bestCost=Infinity,visits=0;function dfs(v,p,cost){if(++visits>10000||cost>=bestCost)return;if(!v.length){best=p.slice();bestCost=cost;return}const a=v[0];for(let j=1;j<v.length;j++){const b=v[j],key=[a,b].sort().join('|');const add=(played.has(key)?1000:0)+j-1;dfs(v.slice(1,j).concat(v.slice(j+1)),p.concat({a,b,phase:'Ronde suisse'}),cost+add)}}dfs(roster,[],0);return best??roster.reduce((a,_,i)=>i%2===0?a.concat({a:roster[i],b:roster[i+1]}):a,[])}
function generateDynamic(t){const type=t.config.formula,stage=++t.engine.stage;let roster=t.teams.filter(x=>x.active).map(x=>x.id),pairs=[];if(roster.length<2){t.completed=true;return false}
 if(type==='double'){const losses=new Map(roster.map(id=>[id,0]));for(const m of allMatches(t)){const l=loser(m);if(m.status==='done'&&l)l.forEach(id=>losses.set(id,(losses.get(id)??0)+1))}roster=roster.filter(id=>losses.get(id)<2);if(roster.length===1){t.engine.placements[roster[0]]=1;t.completed=true;return false}const top=roster.filter(id=>losses.get(id)===0),bottom=roster.filter(id=>losses.get(id)===1);if(roster.length===2)pairs=[{a:roster[0],b:roster[1],phase:'Grande finale · 2 défaites éliminent'}];else for(const [list,title]of[[top,'Tableau principal'],[bottom,'Repêchage']]){for(let i=0;i+1<list.length;i+=2)pairs.push({a:list[i],b:list[i+1],phase:title})}}
 else {if(stage>t.config.roundCount){if(type==='ladder'){const last=t.rotations.filter(r=>r.stage===stage-1).flatMap(r=>r.matches).sort((a,b)=>t.courts.findIndex(c=>c.id===a.courtId)-t.courts.findIndex(c=>c.id===b.courtId));const order=[...last.flatMap(m=>[...(winner(m)??m.a),...(loser(m)??m.b)]),...t.engine.wait];order.forEach((id,i)=>t.engine.placements[id]=i+1)}t.completed=true;return false}
 if(type==='swiss'){roster=standings(t).filter(x=>x.active).map(x=>x.id);if(roster.length%2){const {last}=participation(t);const bye=roster.slice().sort((a,b)=>(t.engine.byes[a]??0)-(t.engine.byes[b]??0)||(last.get(b)??-1)-(last.get(a)??-1)||roster.indexOf(b)-roster.indexOf(a))[0];roster.splice(roster.indexOf(bye),1);t.engine.byes[bye]=(t.engine.byes[bye]??0)+1;t.engine.currentBye=bye}pairs=pairSwiss(t,roster)}
 else if(type==='americano'){const count=new Map();for(const m of allMatches(t))for(const side of[m.a,m.b])if(side.length===2){const key=side.slice().sort().join('|');count.set(key,(count.get(key)??0)+1)}const {played,last}=participation(t),order=new Map(roster.map((id,i)=>[id,(i+stage)%roster.length]));roster.sort((a,b)=>(played.get(a)??0)-(played.get(b)??0)||(last.get(a)??-1)-(last.get(b)??-1)||order.get(a)-order.get(b));const selected=roster.slice(0,Math.min(Math.floor(roster.length/4),t.courts.filter(c=>c.available).length)*4);while(selected.length>=4){const a=selected.shift();selected.sort((b,c)=>(count.get([a,b].sort().join('|'))??0)-(count.get([a,c].sort().join('|'))??0));const b=selected.shift(),c=selected.shift();selected.sort((d,e)=>(count.get([c,d].sort().join('|'))??0)-(count.get([c,e].sort().join('|'))??0));pairs.push({a:[a,b],b:[c,selected.shift()],phase:'Americano'})}}
 else {if(t.engine.order)roster=t.engine.order.filter(id=>team(t,id)?.active);const cap=Math.min(t.courts.filter(c=>c.available).length,Math.floor(roster.length/2));if(type==='king'&&stage>1){const prev=t.rotations.filter(r=>r.stage===stage-1).flatMap(r=>r.matches);const kings=prev.flatMap(m=>winner(m)??m.a);const out=prev.flatMap(m=>loser(m)??m.b);const queue=[...t.engine.wait,...out].filter(id=>team(t,id)?.active);for(let i=0;i<kings.length&&queue.length;i++)pairs.push({a:kings[i],b:queue.shift(),phase:'King / Queen'});while(pairs.length<cap&&queue.length>1)pairs.push({a:queue.shift(),b:queue.shift(),phase:'King / Queen'});t.engine.wait=queue}
 else{if(type==='ladder'&&stage>1){const prev=t.rotations.filter(r=>r.stage===stage-1).flatMap(r=>r.matches);const wins=prev.flatMap(m=>winner(m)??m.a),losses=prev.flatMap(m=>loser(m)??m.b);const next=[];if(wins.length)next.push(wins[0]);for(let i=1;i<wins.length;i++){next.push(wins[i]);next.push(losses[i-1])}if(losses.length)next.push(losses.at(-1));roster=[...next,...t.engine.wait].filter(id=>team(t,id)?.active);if(t.engine.wait.length){
  const {played,last}=participation(t);
  const selected=new Set(roster.slice().sort((a,b)=>(played.get(a)??0)-(played.get(b)??0)||(last.get(a)??-1)-(last.get(b)??-1)).slice(0,cap*2));
  roster=[...roster.filter(id=>selected.has(id)),...roster.filter(id=>!selected.has(id))];
 }t.engine.order=roster}for(let i=0;i<cap*2;i+=2)pairs.push({a:roster[i],b:roster[i+1],phase:type==='ladder'?'Montante-descendante':'King / Queen'});t.engine.wait=roster.slice(cap*2)}}}
 if(!pairs.length){t.completed=true;return false}schedule(t,pairs,null,stage);checkpoint(t);return true;
}
export function canReturn(t){
 return !t.engine.playoff&&((t.config.formula==='rr'&&t.config.leagueLegs!==2)||
  (['pools','levels'].includes(t.config.formula)&&t.config.poolLegs!==2));
}
export function canPlayoff(t){
 return !t.engine.playoff&&['rr','swiss','ladder','king','custom','pools','levels','multisport'].includes(t.config.formula)&&t.teams.filter(x=>x.active).length>=4;
}
function appendReturn(t){
 const rounds=t.rotations.map(r=>r.matches.map(m=>({a:m.b,b:m.a,group:m.group,phase:'Retour'})));
 for(const m of allMatches(t))m.phase='Aller';
 schedule(t,rounds.flat(),rounds,t.engine.stage);
 if(t.config.formula==='rr')t.config.leagueLegs=2;
 else t.config.poolLegs=2;
}
function beginPlayoff(t,mode){
 const seeds=standings(t).filter(x=>x.active).map(x=>x.id);
 if(G.hasPools(t.config)){
  const ranks=new Map(t.engine.groups.flatMap(g=>poolStandings(t,g).map(x=>[x.id,x.rank])));
  seeds.sort((a,b)=>ranks.get(a)-ranks.get(b));
 }
 checkpoint(t);
 t.engine.playoff={seeds,mode,base:t.engine.stage};
 t.engine.phase='finals';
 t.engine.placements=Object.fromEntries(seeds.map((id,i)=>[id,i+1]));
 const pairs=[{a:seeds[0],b:seeds[3],phase:'Demi-finale 1'},{a:seeds[1],b:seeds[2],phase:'Demi-finale 2'}];
 pairs.forEach((m,i)=>m.track=i);
 schedule(t,pairs,null,++t.engine.stage);
 checkpoint(t);
}
function advancePlayoff(t){
 const {seeds,mode,base}=t.engine.playoff;
 const matches=allMatches(t).filter(m=>m.stage===t.engine.stage).sort((a,b)=>a.track-b.track);
 if(t.engine.stage===base+1){
  const finalists=matches.map(m=>winner(m)??m.a);
  const pairs=[{a:finalists[0],b:finalists[1],phase:'Finale',track:1}];
  const beaten=matches.flatMap(m=>loser(m)??m.b).sort((a,b)=>seeds.indexOf(a)-seeds.indexOf(b));
  beaten.forEach((id,i)=>t.engine.placements[id]=3+i);
  if(mode==='places'){
   const rest=[...beaten,...seeds.slice(4)];
   for(let i=0;i+1<rest.length;i+=2)pairs.push({a:rest[i],b:rest[i+1],phase:'Places '+(i+3)+' et '+(i+4),track:i+3});
  }
  schedule(t,pairs,null,++t.engine.stage);
  checkpoint(t);
  return true;
 }
 for(const m of matches){
  t.engine.placements[(winner(m)??m.a)[0]]=m.track;
  t.engine.placements[(loser(m)??m.b)[0]]=m.track+1;
 }
 t.completed=true;
 return false;
}
export function extendTournament(t,mode){
 if(!t.completed||!allMatches(t).every(done))throw Error('Validez tous les résultats.');
 const copy=structuredClone(t);
 if(mode==='return'&&canReturn(copy))appendReturn(copy);
 else if(['title','places'].includes(mode)&&canPlayoff(copy))beginPlayoff(copy,mode);
 else throw Error('Cette suite est indisponible.');
 copy.roundIndex=t.rotations.length;
 copy.completed=false;
 delete copy.sequence;
 applyAbsences(copy);
 Object.assign(t,copy);
}
export function advance(t,now=Date.now()){if(!current(t).matches.every(done))throw Error('Terminez les matchs de cette rotation.');let next=t.roundIndex+1;while(next<t.rotations.length&&!t.rotations[next].matches.length)next++;if(next<t.rotations.length){t.roundIndex=next;applyAbsences(t);return true}let generated=false;
 if(t.engine.playoff)generated=advancePlayoff(t);
 else if(t.config.formula==='rr'&&['title','places'].includes(t.config.leagueFinals)&&canPlayoff(t)){
  if(!allMatches(t).every(done))throw Error('Complétez les résultats précédents.');
  beginPlayoff(t,t.config.leagueFinals);generated=true;
 }
 else if(t.config.formula==='poolfinal'&&t.engine.phase==='main'){const qualifiers=t.engine.groups.flatMap(g=>standings(t,g.ids).slice(0,t.config.qualifiers).map(x=>x.id));t.engine.phase='finals';const others=t.engine.groups.flatMap(g=>standings(t,g.ids).slice(t.config.qualifiers).map(x=>x.id));t.engine.tracks=[{ids:qualifiers,start:1},...(others.length?[{ids:others,start:qualifiers.length+1}]:[])];generated=generateBracket(t)}
 else if(t.engine.balanceFinals){t.completed=true;}
 else if(t.engine.elimination)generated=generateElimination(t);
 else if(['knockout','classification'].includes(t.config.formula)||t.engine.phase==='finals')generated=nextBracket(t);
 else if(['double','swiss','ladder','king','americano'].includes(t.config.formula))generated=generateDynamic(t);
 else t.completed=true;
 if(generated){t.roundIndex++;applyAbsences(t)}return generated;
}
export function startMatch(t,m,now=Date.now()){if(done(m)||m.status==='awaiting_score')return;const c=t.courts.find(c=>c.id===m.courtId);if(!c?.available)throw Error('Ce terrain est indisponible.');m.status='live';if(hasTime(t)){m.clock??=clock(t.config.duration*1000);m.clock.deadline=now+m.clock.remaining;m.clock.status='running'}record(t,'start',m.id,now)}
export function startAll(t,now=Date.now()){if(t.sequence?.paused&&autoEnabled(t)){t.sequence.deadline=now+t.sequence.remaining;t.sequence.paused=false;if(t.sequence.phase!=='match')return;current(t).clock.remaining=t.sequence.remaining;}if(t.completed)throw Error('Le tournoi est terminé.');const r=current(t);r.clock.status='running';r.clock.deadline=now+r.clock.remaining;for(const m of r.matches)if(!done(m))startMatch(t,m,now);if(autoEnabled(t))t.sequence={phase:'match',deadline:r.clock.deadline,rotationId:r.id,paused:false};record(t,'start-all',r.id,now)}
export function pauseAll(t,now=Date.now()){if(t.sequence&&!t.sequence.paused){t.sequence.remaining=Math.max(0,t.sequence.deadline-now);t.sequence.paused=true;}const r=current(t);if(r.clock.status==='running'){r.clock.remaining=clockLeft(r.clock,now);r.clock.status='paused';r.clock.deadline=null}for(const m of r.matches)if(m.status==='live'){if(m.clock){m.clock.remaining=clockLeft(m.clock,now);m.clock.status='paused';m.clock.deadline=null}m.status='paused'}record(t,'pause',r.id,now)}
export function addTime(t,seconds,now=Date.now()){if(t.sequence){if(t.sequence.paused)t.sequence.remaining=Math.max(0,t.sequence.remaining+seconds*1000);else t.sequence.deadline+=seconds*1000;}for(const c of[current(t).clock,...current(t).matches.map(m=>m.clock).filter(Boolean)]){c.remaining=Math.max(0,c.remaining+seconds*1000);if(c.status==='running')c.deadline+=seconds*1000}record(t,'time-added',seconds,now)}
function freeze(m,now){if(m.clock){m.clock.remaining=clockLeft(m.clock,now);m.clock.status='done';m.clock.deadline=null}}
export function finishMatch(t,m,reason='manual',now=Date.now(),allowTie=true){if(done(m))return;const needsWinner=decisive(t),afterTime=reason==='time'||m.status==='awaiting_score'&&m.reason==='time',afterOvertime=m.pendingTieBreak==='overtime';delete m.pendingTieBreak;if(m.scoreA===m.scoreB&&m.phase!==practicePhase&&allowTie&&(needsWinner||t.config.tie!=='draw')&&reason!=='forfeit'){
  m.status='live';m.tieBreak=afterTime&&!afterOvertime&&t.config.tie==='overtime'?'overtime':'golden';m.clock=m.tieBreak==='overtime'?clock(t.config.overtime*1000):null;if(m.clock){m.clock.status='running';m.clock.deadline=now+m.clock.remaining}record(t,'tie-break',m.id,now);return;
 }m.status='done';m.reason=reason;m.tieBreak=null;freeze(m,now);record(t,'finish',m.id,now);
}
export function finishAll(t,reason='manual',now=Date.now()){for(const m of current(t).matches)if(!done(m)){if(t.config.scoreEntry==='final'){if(['live','paused'].includes(m.status))awaitScore(t,m,now,reason);}else finishMatch(t,m,reason,now);}const c=current(t).clock;c.remaining=clockLeft(c,now);c.status='done';c.deadline=null;record(t,'finish-all',reason,now)}
export function changeScore(t,m,side,delta,now=Date.now(),kind='normal'){if(!['normal','bonus'].includes(kind))throw Error('Type de point invalide.');if(m.status==='cancelled')return false;const key=side==='a'?'scoreA':'scoreB';const next=Math.max(0,Math.min(999,m[key]+delta));if(next===m[key])return false;const parts=scoreParts(t,m,side),actual=next-m[key],suffix=side==='a'?'A':'B';if(parts.normal!==null){if(actual>=0){parts[kind]+=actual;m.pointLog??=[];m.pointLog.push({side,kind,amount:actual});}else{let left=-actual;for(let i=(m.pointLog?.length??0)-1;i>=0&&left;i--){const item=m.pointLog[i];if(item.side!==side)continue;const removed=Math.min(item.amount,left,parts[item.kind]);parts[item.kind]-=removed;item.amount-=removed;left-=removed;if(!item.amount)m.pointLog.splice(i,1);}const normal=Math.min(parts.normal,left);parts.normal-=normal;left-=normal;parts.bonus=Math.max(0,parts.bonus-left);}m['normal'+suffix]=parts.normal;m['bonus'+suffix]=parts.bonus;}m[key]=next;record(t,'score',m.id,now);if(m.status==='done')return true;if(m.status==='scheduled')startMatch(t,m,now);if(m.tieBreak&&m.scoreA!==m.scoreB){finishMatch(t,m,'tie-break',now,false)}else if(hasTarget(t)&&Math.max(m.scoreA,m.scoreB)>=t.config.target&&m.scoreA!==m.scoreB){finishMatch(t,m,'target',now,false)}else return true;if(t.config.stopPolicy==='first')finishAll(t,'first-match',now);return true}
function tickMatches(t,now=Date.now()){const events=[];const r=current(t);if(!r)return events;const c=r.clock;if(c.status==='running'&&hasTime(t)){const left=clockLeft(c,now);for(const s of[60,30])if(left<=s*1000&&!c.alerts.includes(s)&&t.config.duration>s){c.alerts.push(s);events.push('alert'+s)}if(left===0){c.status='done';c.remaining=0;c.deadline=null;events.push('end');if(t.config.sync==='common')for(const m of r.matches)if(!done(m)&&!m.tieBreak)endTimedMatch(t,m,now)}}
 for(const m of r.matches){if(m.status==='live'&&m.clock?.status==='running'){const left=clockLeft(m.clock,now);if(t.config.sync==='independent')for(const s of[60,30])if(left<=s*1000&&!m.clock.alerts.includes(s)&&t.config.duration>s){m.clock.alerts.push(s);events.push('alert'+s)}if(left===0){endTimedMatch(t,m,now);events.push(t.config.sync==='independent'?'end':'state');if(t.config.stopPolicy==='first'&&done(m))finishAll(t,'first-match',now)}}}
 if(r.matches.every(done)&&c.status==='running'){c.remaining=clockLeft(c,now);c.status='done';c.deadline=null;events.push('state')}return events;
}
export function resetRotation(t){delete t.sequence;for(const m of current(t).matches){m.status='scheduled';m.tieBreak=null;m.clock=null;m.reason=null}current(t).clock=clock(t.config.duration*1000);record(t,'reset-rotation',current(t).id)}
export function correctScore(t,matchId,a,b,discardFuture=false,parts=null){
 const index=t.rotations.findIndex(r=>r.matches.some(m=>m.id===matchId));if(index<0)throw Error('Match introuvable.');if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>999||b>999)throw Error('Scores invalides.');
 if(parts&&([parts.bonusA,parts.bonusB].some(x=>!Number.isInteger(x)||x<0)||parts.bonusA>a||parts.bonusB>b))throw Error('Les points bonus doivent être compris entre zéro et le score total.');
 const m=t.rotations[index].matches.find(m=>m.id===matchId),reportedAfterTime=m.status==='awaiting_score'&&m.reason==='time',dynamic=!!t.engine.playoff||!['rr','pools','levels','custom','multisport','poolladder','levelsladder','melee'].includes(t.config.formula),future=t.rotations.some(r=>r.stage>m.stage),wasCompleted=t.completed;
 if(dynamic&&m.phase!==practicePhase&&(future||wasCompleted)){if(future&&!discardFuture)throw Error('RECALCUL_REQUIRED');delete t.sequence;const history=t.engine.history,snapshot=history?.[m.stage];if(!snapshot)throw Error('État de l’étape introuvable.');t.rotations=t.rotations.filter(r=>r.stage<=m.stage);t.roundIndex=Math.min(index,t.rotations.length-1);t.engine={...structuredClone(snapshot),history:Object.fromEntries(Object.entries(history).filter(([key])=>Number(key)<=m.stage))};t.completed=false}
 for(const [side,value]of[['a',a],['b',b]]){const old=scoreParts(t,m,side),bonus=parts?parts['bonus'+side.toUpperCase()]:old.bonus===null?null:Math.min(old.bonus,value);m['bonus'+side.toUpperCase()]=bonus;m['normal'+side.toUpperCase()]=bonus===null?null:value-bonus;}m.pointLog=[];m.scoreA=a;m.scoreB=b;m.status='done';m.reason='corrected';m.tieBreak=null;freeze(m,Date.now());if(a===b&&m.phase!==practicePhase&&(decisive(t)||t.config.tie!=='draw')){m.status='live';finishMatch(t,m,reportedAfterTime?'time':'corrected');t.roundIndex=index;t.completed=false}
 else{delete m.pendingTieBreak;if(wasCompleted&&dynamic&&m.phase!==practicePhase&&!future&&t.rotations.filter(r=>r.stage===m.stage).every(r=>r.matches.every(done))){t.roundIndex=t.rotations.length-1;advance(t)}}record(t,'correct-score',m.id);return m;
}
export function applyAbsences(t){for(const m of allMatches(t)){if(done(m))continue;const a=m.a.some(id=>team(t,id)?.active===false),b=m.b.some(id=>team(t,id)?.active===false);if(!a&&!b)continue;if(a&&b){m.status='cancelled';m.reason='both-absent'}else{m.scoreA=a?0:Math.max(1,t.config.target);m.scoreB=b?0:Math.max(1,t.config.target);m.normalA=m.scoreA;m.normalB=m.scoreB;m.bonusA=m.bonusB=0;m.pointLog=[];m.status='done';m.reason='forfeit';m.clock=null}}}
export function setAbsent(t,id,absent){const entry=team(t,id);if(!entry)throw Error('Équipe introuvable.');entry.active=!absent;if(absent)applyAbsences(t);else for(const m of t.rotations.slice(t.roundIndex).flatMap(r=>r.matches))if(m.reason==='forfeit'||m.reason==='both-absent'){if(entrants(m).includes(id)&&entrants(m).every(x=>team(t,x)?.active)){m.status='scheduled';m.scoreA=m.scoreB=m.normalA=m.normalB=m.bonusA=m.bonusB=0;m.pointLog=[];m.reason=null}}record(t,'presence',id)}
export function setCourt(t,id,available){if(t.config.multisport)throw Error('Les terrains du tournoi multisport sont fixés à la préparation.');const c=t.courts.find(x=>x.id===id);if(!c)throw Error('Terrain introuvable.');if(!available&&t.courts.filter(c=>c.available).length===1)throw Error('Gardez au moins un terrain disponible.');c.available=available;if(!available){const r=current(t),occupied=new Set(r.matches.filter(m=>!done(m)&&m.courtId!==id).map(m=>m.courtId));const free=t.courts.find(x=>x.available&&!occupied.has(x.id));const affected=r.matches.find(m=>m.courtId===id&&!done(m));if(affected){if(free)affected.courtId=free.id;else if(affected.status==='scheduled'){r.matches.splice(r.matches.indexOf(affected),1);const insert={id:uid(),number:r.number+1,stage:affected.stage,matches:[affected],clock:clock(t.config.duration*1000)};affected.courtId=t.courts.find(x=>x.available).id;t.rotations.splice(t.roundIndex+1,0,insert)}else{if(affected.clock){affected.clock.remaining=clockLeft(affected.clock);affected.clock.status='paused';affected.clock.deadline=null}affected.status='paused'}}
 const future=t.rotations.slice(t.roundIndex+1);t.rotations=t.rotations.slice(0,t.roundIndex+1);for(const stage of[...new Set(future.map(r=>r.stage))]){const old=future.filter(r=>r.stage===stage).flatMap(r=>r.matches);schedule(t,old,null,stage)}t.rotations.forEach((r,i)=>r.number=i+1)}record(t,'court-availability',id)}
export function availableMatchCourts(t,m){if(!m||done(m)||!current(t).matches.includes(m))return [];return t.courts.filter(c=>c.id!==m.courtId&&c.available&&(!t.config.multisport||c.sport===m.sport)&&!current(t).matches.some(x=>x.courtId===c.id&&!done(x)));}
export function moveMatch(t,m,courtId){if(!m||!current(t).matches.includes(m)||done(m))throw Error('Seule une rencontre non terminée de la rotation en cours peut changer de terrain.');const c=t.courts.find(x=>x.id===courtId);if(!c?.available)throw Error('Terrain indisponible.');if(t.config.multisport&&c.sport!==m.sport)throw Error('Choisissez un terrain du même sport pour conserver la répartition.');if(current(t).matches.some(x=>x.id!==m.id&&x.courtId===courtId&&!done(x)))throw Error('Ce terrain est occupé.');if(m.courtId===courtId)return;m.courtId=courtId;record(t,'move-match',m.id)}
export function where(t,id){const now=current(t)?.matches.find(m=>entrants(m).includes(id)&&m.status!=='cancelled');const next=t.rotations.slice(t.roundIndex+1).flatMap(r=>r.matches.map(m=>({...m,number:r.number}))).find(m=>entrants(m).includes(id)&&m.status!=='cancelled');return {now,next,rest:!now||done(now)}}
export function record(t,type,value,now=Date.now()){t.audit.push({at:now,type,value});if(t.audit.length>500)t.audit.shift()}
export function balancedTeams(participants,count,mode='balanced'){if(!participants.length)return makeTeams(count);const teams=makeTeams(Math.min(count,participants.length));let list=participants.slice();if(mode==='random')for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}else list.sort((a,b)=>(Number(b.level)||0)-(Number(a.level)||0));const totals=teams.map(()=>0);for(const p of list){const min=Math.min(...teams.map(x=>x.members.length));let choices=teams.map((x,i)=>i).filter(i=>teams[i].members.length===min);if(mode==='balanced')choices.sort((a,b)=>totals[a]-totals[b]||teams[a].members.filter(x=>x.sex===p.sex).length-teams[b].members.filter(x=>x.sex===p.sex).length);const i=choices[0];teams[i].members.push(p);totals[i]+=Number(p.level)||0}teams.forEach((x,i)=>x.level=x.members.reduce((n,p)=>n+(Number(p.level)||0),0)/Math.max(1,x.members.length));return teams}
export function multisportStandings(event){const map=new Map();const count=event.tournaments[0]?.teams.length??0;for(const t of event.tournaments){if(!t.completed)continue;for(const s of standings(t)){const e=map.get(s.id)??{id:s.id,name:s.name,color:s.color,points:0,activities:0};e.points+=count-s.rank+1;e.activities++;map.set(s.id,e)}}return [...map.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'fr')).map((x,i)=>({...x,rank:i+1}))}

// Timer expiry opens score collection; it never invents a final result.
function endTimedMatch(t,m,now){if(t.config.scoreEntry==='live'){if(m.tieBreak==='overtime')m.pendingTieBreak='overtime';finishMatch(t,m,'time',now);}else awaitScore(t,m,now);}
export function awaitScore(t,m,now=Date.now(),reason='time'){if(done(m))return;m.pendingTieBreak=m.tieBreak;m.status='awaiting_score';m.reason=reason;m.tieBreak=null;freeze(m,now);record(t,'await-score',m.id,now);}
export function courtMatch(t,id){const matches=current(t).matches.filter(m=>m.courtId===id);return matches.find(m=>!done(m))??matches.at(-1);}
export const usesWaitingQueue=t=>t.config.sync==='independent'||!hasTime(t);
export const respectsCourtPlan=t=>t.config.keepCourtPlan===true;
export function waitingMatches(t){
 if(!usesWaitingQueue(t)||t.completed)return [];
 const playingFirstLeg=current(t).matches.some(m=>m.phase==='Aller');
 const busy=new Set(current(t).matches.filter(m=>!done(m)).flatMap(m=>[...entrants(m),...(t.config.referees?(m.refereeIds??[m.refereeId]).filter(Boolean):[])]));
 const courts=t.courts.filter(c=>c.available&&!current(t).matches.some(m=>m.courtId===c.id&&!done(m)));
 const heads=new Map();if(respectsCourtPlan(t))for(const r of t.rotations.slice(t.roundIndex+1))for(const m of r.matches)if(m.status==='scheduled'&&!heads.has(m.courtId))heads.set(m.courtId,m.id);
 const entries=t.rotations.slice(t.roundIndex+1).flatMap(rotation=>rotation.matches.filter(m=>m.status==='scheduled'&&(!playingFirstLeg||m.phase!=='Retour')&&m.stage===current(t).stage&&entrants(m).every(id=>team(t,id)?.active)).map(match=>{const ready=entrants(match).every(id=>!busy.has(id))&&(!respectsCourtPlan(t)||heads.get(match.courtId)===match.id);return {match,rotation,ready,courts:ready?courts.filter(c=>(!t.config.multisport||c.sport===match.sport)&&(!respectsCourtPlan(t)||c.id===match.courtId)):[]};}));
 if(respectsCourtPlan(t))return entries;
 const last=new Map(),played=new Map();
 let order=0;
 for(const r of t.rotations.slice(0,t.roundIndex+1)){
  for(const m of r.matches){
   if(m.status!=='done'||m.reason==='forfeit')continue;
   for(const id of entrants(m)){
    played.set(id,(played.get(id)??0)+1);
    last.set(id,order);
   }
   order++;
  }
 }
 const priority=new Map();
 for(const entry of entries){
  const players=entrants(entry.match);
  const waits=players.map(id=>order-(last.get(id)??-1));
  const games=players.reduce((sum,id)=>sum+(played.get(id)??0),0);
  priority.set(entry,Math.max(...waits)+Math.min(...waits)-games*t.courts.length);
 }
 return entries.sort((a,b)=>priority.get(b)-priority.get(a));
}
// Suggestions are previews only: each free court gets distinct, available participants.
export function courtSuggestions(t){
 const waiting=waitingMatches(t),used=new Set(),result=new Map();
 for(const court of t.courts){
  const entry=waiting.find(x=>x.courts.some(c=>c.id===court.id)&&entrants(x.match).every(id=>!used.has(id)));
  if(!entry)continue;
  result.set(court.id,entry);entrants(entry.match).forEach(id=>used.add(id));
 }
 return result;
}
export function nextAvailableMatch(t,courtId){return waitingMatches(t).find(x=>x.courts.some(c=>c.id===courtId))??null;}
export function pullWaitingMatch(t,matchId,courtId,now=Date.now()){
 const next=waitingMatches(t).find(x=>x.match.id===matchId&&x.courts.some(c=>c.id===courtId));if(!next)throw Error('Cette rencontre ne peut pas démarrer : vérifiez le terrain libre, les participants et les scores encore à rapporter.');
 const m=next.match;next.rotation.matches.splice(next.rotation.matches.indexOf(m),1);m.originNumber??=next.rotation.number;m.courtId=courtId;current(t).matches.push(m);startMatch(t,m,now);record(t,'rolling-start',m.id,now);return m;
}
export function pullNextMatch(t,courtId,now=Date.now()){const next=nextAvailableMatch(t,courtId);if(!next)throw Error('Aucune rencontre disponible : des participants jouent encore ou doivent rapporter leur score.');return pullWaitingMatch(t,next.match.id,courtId,now);}
export function setOpeningRound(t,pairs){
 if(!['rr','pools','poolfinal'].includes(t.config.formula))throw Error('Le choix de la première rotation est disponible en championnat et en poules.');
 if(t.roundIndex||allMatches(t).some(m=>m.status!=='scheduled'||m.scoreA||m.scoreB))throw Error('La première rotation se choisit avant le début du tournoi.');
 const all=allMatches(t).filter(m=>m.phase!=='Retour'),used=new Set(),courts=new Set(),opening=[];
 const rebuildReturn=all.length!==allMatches(t).length;
 for(const pair of pairs){if(!pair.a&&!pair.b)continue;const c=t.courts[pair.courtNumber-1];if(!c?.available||courts.has(c.id)||!pair.a||!pair.b||pair.a===pair.b||used.has(pair.a)||used.has(pair.b))throw Error('Choisissez deux participants différents par terrain, une seule fois chacun.');
  const m=all.find(m=>m.a.length===1&&m.b.length===1&&entrants(m).includes(pair.a)&&entrants(m).includes(pair.b));if(!m)throw Error('Ces participants ne peuvent pas se rencontrer dans cette formule ou cette poule.');opening.push({...m,a:[pair.a],b:[pair.b],courtId:c.id});used.add(pair.a);used.add(pair.b);courts.add(c.id);
 }
 if(!opening.length)throw Error('Choisissez au moins une rencontre de départ.');
 const first={...t.rotations[0],matches:opening},selected=new Set(opening.map(m=>m.id));
 // A complete opening matching can be a round of an optimal round robin.
 // Relabel the circle schedule rather than greedily adding avoidable rotations.
 if(t.config.formula==='rr'&&opening.length===Math.min(t.courts.filter(c=>c.available).length,Math.floor(t.teams.length/2))){
  const size=t.teams.length+(t.teams.length%2),order=Array(size).fill(null);
  opening.forEach((m,i)=>{order[i]=m.a[0];order[size-1-i]=m.b[0];});
  const rest=t.teams.map(x=>x.id).filter(id=>!used.has(id));for(let i=0;i<size&&rest.length;i++)if(!order[i])order[i]=rest.shift();
  const lookup=new Map(all.map(m=>[entrants(m).slice().sort().join('|'),m])),rounds=roundRobin(order);rounds[0].splice(0,opening.length);
  const logical=rounds.filter(row=>row.length).map(row=>row.map(p=>lookup.get([p.a,p.b].sort().join('|'))));
  t.rotations=[first];if(logical.length)schedule(t,logical.flat(),logical,0);if(rebuildReturn)appendReturn(t);return t;
 }
 const remaining=all.filter(m=>!selected.has(m.id));t.rotations=[first];if(remaining.length)schedule(t,remaining,null,0);if(rebuildReturn)appendReturn(t);return t;
}
function balanceFinalMatches(t){
 const ids=t.teams.filter(x=>x.active).map(x=>x.id);if(ids.length<2)return false;const counts=new Map(ids.map(id=>[id,allMatches(t).filter(m=>m.phase!=='Poules'&&m.status!=='cancelled'&&entrants(m).includes(id)).length]));
 let target=Math.max(...counts.values());for(let guard=0;guard<128;guard++,target++){const deficits=ids.map(id=>target-counts.get(id)),sum=deficits.reduce((a,b)=>a+b,0);if(sum%2===0&&Math.max(...deficits)<=sum/2)break;}
 const needed=new Map(ids.map(id=>[id,target-counts.get(id)])),pairs=[];while([...needed.values()].some(Boolean)){const order=ids.filter(id=>needed.get(id)>0).sort((a,b)=>needed.get(b)-needed.get(a));if(order.length<2)throw Error('Équilibrage des finales impossible.');const a=order[0],b=order[1];pairs.push({a,b,phase:'Classement · rencontres complémentaires'});needed.set(a,needed.get(a)-1);needed.set(b,needed.get(b)-1);}
 if(!pairs.length)return false;t.completed=false;t.engine.balanceFinals=true;schedule(t,pairs,null,++t.engine.stage);checkpoint(t);return true;
}
const MELEE_ROUNDS={
 6:[[[1,2,3],[4,5,6]],[[1,4,5],[2,3,6]],[[1,2,6],[3,4,5]],[[1,3,5],[2,4,6]],[[1,4,6],[2,3,5]]],
 7:[[[1,2,3],[4,5,6]],[[7,1,4],[2,3,5]],[[6,7,2],[3,4,1]],[[5,6,1],[4,7,3]],[[2,4,5],[6,1,7]],[[3,5,7],[1,2,6]],[[3,4,6],[2,5,7]]],
 8:[[[1,2,3],[4,5,6]],[[7,8,1],[2,3,4]],[[5,6,7],[8,1,2]],[[3,4,5],[6,7,8]],[[1,4,7],[2,5,8]],[[2,3,6],[1,5,7]],[[1,3,8],[4,5,6]],[[4,6,8],[2,3,7]]]
};
function scheduleMelee(t){
 if(!COLLECTIVE_SPORTS.includes(t.config.sport)||t.teams.length<6)throw Error('La rotation individuelle nécessite au moins 6 élèves dans un sport collectif.');
 t.config.individualRotation=true;t.config.playersPerSide=3;
 const count=Math.min(t.courts.length,Math.floor(t.teams.length/6));
 const assignments=t.config.poolAssignments??Array.from({length:count},(_,i)=>{
  const offset=Math.floor(t.teams.length/count)*i+Math.min(i,t.teams.length%count);
  return t.teams.slice(offset,offset+Math.floor(t.teams.length/count)+Number(i<t.teams.length%count)).map(x=>x.id);
 });
 G.validate(assignments,t.teams);
 if(assignments.length>count||assignments.some(ids=>ids.length<6))throw Error('Il faut 6 élèves minimum et un terrain par poule.');
 const groups=assignments.map((ids,i)=>({name:'Poule '+poolLabel(i),ids:ids.slice(),level:null}));
 t.engine.groups=groups;
 t.config.poolCount=groups.length;
 t.config.poolSizes=groups.map(g=>g.ids.length);
 const lastPlayed=new Map(),played=new Map(t.teams.map(x=>[x.id,0])),mates=new Map();for(let r=0;r<t.config.roundCount;r++){const matches=groups.map((g,i)=>{const standard=MELEE_ROUNDS[g.ids.length];let a,b;if(standard){const row=standard[r%standard.length];a=row[0].map(n=>g.ids[n-1]);b=row[1].map(n=>g.ids[n-1]);}else{const roster=g.ids.slice().sort((a,b)=>played.get(a)-played.get(b)||(lastPlayed.get(a)??-1)-(lastPlayed.get(b)??-1)).slice(0,6),comb=[];for(let j=1;j<5;j++)for(let k=j+1;k<6;k++){const side=[roster[0],roster[j],roster[k]],other=roster.filter(id=>!side.includes(id)),cost=[side,other].reduce((sum,s)=>sum+s.reduce((n,id,x)=>n+s.slice(x+1).reduce((v,p)=>v+(mates.get([id,p].sort().join('|'))??0),0),0),0);comb.push({side,other,cost});}comb.sort((a,b)=>a.cost-b.cost);a=comb[0].side;b=comb[0].other;}
  for(const side of[a,b])for(const [j,id]of side.entries()){lastPlayed.set(id,r);played.set(id,played.get(id)+1);for(const p of side.slice(j+1)){const key=[id,p].sort().join('|');mates.set(key,(mates.get(key)??0)+1);}}return match({a,b,group:g.name,groupPlayers:g.ids,phase:'À la mêlée'},t.courts[i],0);});t.rotations.push({id:uid(),number:r+1,stage:0,matches,clock:clock(t.config.duration*1000)});}
}

// Persistent wall-clock cycle. Reported scores are never invented to advance a schedule.
export const autoEnabled=t=>!!t.config.autoRotate&&hasTime(t)&&t.config.sync==='common';
const fixedSchedule=t=>['rr','pools','levels','custom','multisport','poolladder','levelsladder','melee'].includes(t.config.formula);
function lastRotation(t){
 if(t.roundIndex!==t.rotations.length-1)return false;
 if(t.engine.playoff)return t.engine.stage===t.engine.playoff.base+2;
 if(t.config.formula==='rr'&&['title','places'].includes(t.config.leagueFinals)&&canPlayoff(t))return false;
 if(fixedSchedule(t))return true;
 if(!current(t).matches.every(done))return false;
 // Dynamic formats can create another round from these results.
 const preview=JSON.parse(JSON.stringify(t));
 advance(preview);
 return preview.completed;
}
export function skipRest(t,now=Date.now()){
 if(!autoEnabled(t)||t.sequence?.phase!=='rest')return [];
 Object.assign(t.sequence,{paused:false,deadline:now,remaining:0});
 return tick(t,now);
}
export function tick(t,now=Date.now()){
 if(!autoEnabled(t)||!t.sequence)return tickMatches(t,now);
 const seq=t.sequence;if(seq.paused)return [];
 const events=[];
 for(let guard=0;guard<256&&!t.completed;guard++){
  const r=current(t);
  if(seq.phase==='match'){
   if(now<seq.deadline&&!(r.matches.every(done)&&lastRotation(t))){events.push(...tickMatches(t,now));break;}
   const end=seq.deadline;events.push(...tickMatches(t,end));
   const final=lastRotation(t);
   seq.phase=final?'waiting':'rest';seq.deadline=final?now:end+t.config.breakSeconds*1000;events.push(final?'state':'rest');
  }
  if(seq.phase==='rest'||seq.phase==='waiting'){
   if(now<seq.deadline){if(seq.phase!=='rest'||!lastRotation(t))break;seq.phase='waiting';seq.deadline=now;events.push('state');}
   const pending=r.matches.some(m=>!done(m)),next=t.rotations.slice(t.roundIndex+1).findIndex(r=>r.matches.length);
   if((pending&&(!fixedSchedule(t)||next<0))||(next<0&&allMatches(t).some(m=>!done(m)))){
    if(seq.phase!=='waiting'){seq.phase='waiting';events.push('state');}break;
   }
   const start=seq.phase==='waiting'?now:seq.deadline;
   if(pending){t.roundIndex+=next+1;applyAbsences(t);}
   else advance(t,start);
   if(t.completed){if(allMatches(t).some(m=>!done(m))){t.completed=false;seq.phase='waiting';break;}seq.phase='complete';events.push('complete');break;}
   // Set a fresh duration even after a setting changed during the preceding rotation.
   const nr=current(t);nr.clock=clock(t.config.duration*1000);startAll(t,start);
   Object.assign(seq,t.sequence);t.sequence=seq;events.push('start');
  }else break;
 }
 return [...new Set(events)];
}
export function updateTiming(t,duration,breakSeconds,autoRotate,now=Date.now()){
 if(!Number.isInteger(duration)||duration<15||duration>7200||!Number.isInteger(breakSeconds)||breakSeconds<0||breakSeconds>600)throw Error('Durées invalides.');
 const oldDuration=t.config.duration,oldBreak=t.config.breakSeconds;
 Object.assign(t.config,{duration,breakSeconds,autoRotate:!!autoRotate});
 for(const r of t.rotations){if(r.clock.status==='ready')r.clock=clock(duration*1000);}
 const seq=t.sequence;
 if(seq){const delta=((seq.phase==='match'?duration-oldDuration:breakSeconds-oldBreak))*1000;
  if(seq.paused)seq.remaining=Math.max(0,seq.remaining+delta);else seq.deadline=Math.max(now,seq.deadline+delta);
  if(seq.phase==='match')for(const c of[current(t).clock,...current(t).matches.map(m=>m.clock).filter(Boolean)])if(c.status==='running'){c.deadline=Math.max(now,c.deadline+delta);c.remaining=Math.max(0,c.remaining+delta);}else if(c.status==='paused')c.remaining=Math.max(0,c.remaining+delta);
  if(!autoRotate)delete t.sequence;
 }else if(autoEnabled(t)&&current(t).clock.status==='running')t.sequence={phase:'match',deadline:current(t).clock.deadline,rotationId:current(t).id,paused:false};
 record(t,'timing-settings',duration,now);
}
export function replaceLiveScore(t,id,a,b,parts=null){
 const m=allMatches(t).find(m=>m.id===id);if(!m||done(m)||m.status==='awaiting_score')throw Error('Cette rencontre attend un score final.');
 if(![a,b].every(v=>Number.isInteger(v)&&v>=0&&v<=999))throw Error('Scores invalides.');
 if(parts&&(![parts.bonusA,parts.bonusB].every(v=>Number.isInteger(v)&&v>=0)||parts.bonusA>a||parts.bonusB>b))throw Error('Points bonus invalides.');
 for(const [side,v]of[['A',a],['B',b]]){const old=scoreParts(t,m,side.toLowerCase()),bonus=parts?parts['bonus'+side]:old.bonus===null?null:Math.min(old.bonus,v);m['score'+side]=v;m['bonus'+side]=bonus;m['normal'+side]=bonus===null?null:v-bonus;}
 m.pointLog=[];record(t,'live-correction',m.id);
 if(m.status==='live'&&(m.tieBreak||hasTarget(t)&&Math.max(a,b)>=t.config.target)&&a!==b)finishMatch(t,m,'corrected',Date.now(),false);
 return m;
}

function generateElimination(t){
 const graph=t.engine.elimination,pairs=K.ready(graph,allMatches(t));
 if(!pairs.length){const final=graph.nodes.at(-1),winner=final.result?.winner;if(winner){t.engine.placements[winner]=1;if(final.result.loser)t.engine.placements[final.result.loser]=2;t.completed=true;}else if(graph.nodes.every(n=>n.result))t.completed=true;return false;}
 schedule(t,pairs,null,++t.engine.stage);checkpoint(t);return true;
}
