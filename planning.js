import * as E from './engine.js';
import * as R from './rackets.js';

export const ACTIVITIES=['handball','badminton','ultimate','basket','volley','futsal','table','rugby','football','custom'];
export const individualRoster=c=>c?.formula==='melee'||isIndividual(c?.sport);
export const isIndividual=sport=>['badminton','table'].includes(sport);
export const noun=(sport,plural=false)=>isIndividual(sport)?plural?'joueurs':'joueur':plural?'équipes':'équipe';
export const safeLogo=value=>typeof value==='string'&&value.length<=350000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)?value:'';
export const integer=(value,min,max)=>Math.max(min,Math.min(max,Math.round(Number(value)||min)));

export function teamProposals(students,courts,players,referees=false){
 students=integer(students,2,1000);courts=integer(courts,1,24);players=integer(players,1,15);
 const candidates=[];
 for(let count=2;count<=Math.min(64,Math.floor(students/players));count++){
  const minimum=Math.floor(students/count),maximum=Math.ceil(students/count);
  const sizes=Array.from({length:count},(_,i)=>minimum+(i<students%count?1:0));
  const playing=Math.min(count-count%2,courts*2),activeCourts=playing/2;
  const off=count-playing,officials=referees?Math.min(off,activeCourts):0;
  const waiting=off-officials,substitutes=students-count*players;
  const playingSubstitutes=playing*(students/count-players);
  candidates.push({id:String(count),count,players,sizes,minimum,maximum,activeCourts,waiting,officials,off,
   substitutes,maxSubstitutes:maximum-players,playingSubstitutes,
   cost:waiting*students/count*1.35+playingSubstitutes+(courts-activeCourts)*players*2+(referees?(activeCourts-officials)*players*.9:0)});
 }
 if(!candidates.length)return [];
 const frontier=candidates.filter(a=>!candidates.some(b=>b!==a&&b.activeCourts>=a.activeCourts&&b.waiting<=a.waiting&&b.maxSubstitutes<=a.maxSubstitutes&&b.officials>=a.officials&&(b.activeCourts>a.activeCourts||b.waiting<a.waiting||b.maxSubstitutes<a.maxSubstitutes||b.officials>a.officials)));
 const best=candidates.slice().sort((a,b)=>a.cost-b.cost||b.count-a.count)[0];
 const selections=[best];
 const add=x=>{if(x&&!selections.some(s=>s.count===x.count))selections.push(x)};
 if(referees)add(candidates.filter(x=>x.officials===x.activeCourts&&x.activeCourts===Math.min(courts,Math.floor(students/(players*3)))).sort((a,b)=>a.maxSubstitutes-b.maxSubstitutes||a.cost-b.cost)[0]);
 add(frontier.slice().sort((a,b)=>a.waiting-b.waiting||b.activeCourts-a.activeCourts||a.maxSubstitutes-b.maxSubstitutes)[0]);
 add(frontier.slice().sort((a,b)=>a.maxSubstitutes-b.maxSubstitutes||b.activeCourts-a.activeCourts||a.waiting-b.waiting)[0]);
 for(const x of frontier.slice().sort((a,b)=>a.cost-b.cost))if(selections.length<3)add(x);
 return selections.slice(0,3).map((x,i)=>({...x,recommended:i===0,label:i===0?'Le meilleur équilibre':x.waiting===0?'Tout le monde participe':x.maxSubstitutes===0?'Sans remplaçant':'Autre organisation'}));
}

export function syntheticParticipants(count){return Array.from({length:count},(_,i)=>({id:E.uid(),first:'Élève '+(i+1),last:'',className:'',sex:'',level:0,placeholder:true}));}

export function estimateRotations(t){
 if(t.config.formula==='rr'&&E.canPlayoff(t)&&['title','places'].includes(t.config.leagueFinals)){
  const n=t.courts.length,finals=t.config.leagueFinals==='places'?Math.floor(t.teams.length/2):1;
  return {count:t.rotations.length+Math.ceil(2/n)+Math.ceil(finals/n),estimated:false};
 }
 if(['rr','pools','levels','custom','multisport','poolladder','levelsladder','melee'].includes(t.config.formula))return {count:t.rotations.length,estimated:false};
 const copy=structuredClone(t);copy.roundIndex=0;copy.completed=false;
 let visits=0;
 while(!copy.completed&&visits++<500){
  const r=E.current(copy);
  for(const m of r.matches){m.scoreA=1;m.scoreB=0;E.finishMatch(copy,m,'planning',0,false)}
  E.advance(copy,0);
 }
 if(visits>=500)throw Error('La formule contient trop de rotations.');
 const count=copy.rotations.length+(t.config.formula==='double'?1:0);
 return {count,estimated:['double','king','ladder','knockout','classification','poolfinal'].includes(t.config.formula)};
}

export function recommendTiming(t,availableMinutes=90,transitionSeconds=45,setupMinutes=10){
 const estimate=estimateRotations(t),rotations=Math.max(1,estimate.count);
 const seconds=(value,min,max)=>Math.max(min,Math.min(max,Math.round(Number(value)||0)));
 const budget=seconds(availableMinutes*60,60,36000);
 const transition=seconds(transitionSeconds,0,300),setup=seconds(setupMinutes*60,0,3600);
 const transitionTotal=Math.max(0,rotations-1)*transition;
 const maximum=Math.floor((budget-setup-transitionTotal)/rotations/15)*15;
 const feasible=maximum>=15;
 const recommended=feasible?Math.min(300,maximum):15;
 const values=feasible?[recommended,Math.min(480,maximum),Math.min(7200,maximum)].filter(v=>v>=15):[];
 const options=[...new Set(values)].sort((a,b)=>a-b).map(seconds=>({seconds,totalSeconds:setup+rotations*seconds+transitionTotal,remainingSeconds:budget-setup-rotations*seconds-transitionTotal}));
 return {...estimate,rotations,budget,setup,transition,transitionTotal,maximum,recommended,feasible,options};
}

export function assignReferees(t){if(t.config.formula==='melee'){for(const r of t.rotations)for(const m of r.matches){m.refereeIds=t.config.referees?(m.groupPlayers??[]).filter(id=>!E.entrants(m).includes(id)&&E.team(t,id)?.active):[];m.refereeId=m.refereeIds[0]??null;}return t;}
 const usage=new Map(t.teams.map(x=>[x.id,0]));
 for(const r of t.rotations){
  const playing=new Set(r.matches.filter(m=>!E.done(m)).flatMap(E.entrants));
  const available=t.teams.filter(x=>x.active&&!playing.has(x.id));
  const assigned=new Set();
  for(const m of r.matches){
   if(!t.config.referees||m.status==='cancelled'){m.refereeId=null;continue}
   if(E.done(m)){if(m.refereeId)usage.set(m.refereeId,(usage.get(m.refereeId)??0)+1);continue;}
   const previous=available.find(x=>x.id===m.refereeId&&!assigned.has(x.id));
   const candidate=previous??available.filter(x=>!assigned.has(x.id)).sort((a,b)=>(usage.get(a.id)||0)-(usage.get(b.id)||0)||a.name.localeCompare(b.name,'fr'))[0];
   m.refereeId=candidate?.id??null;
   if(candidate){assigned.add(candidate.id);usage.set(candidate.id,usage.get(candidate.id)+1)}
  }
 }
 // Balance remaining duties without changing a referee during or after a match.
 let changed=true,passes=0;
 while(changed&&passes++<t.teams.length){
  changed=false;
  for(const r of t.rotations.slice(t.roundIndex)){
   if(r.matches.some(m=>['live','paused','done'].includes(m.status)))continue;
   const playing=new Set(r.matches.filter(m=>m.status!=='cancelled').flatMap(E.entrants));
   const assigned=new Set(r.matches.map(m=>m.refereeId).filter(Boolean));
   for(const m of r.matches){
    if(!m.refereeId)continue;
    const candidate=t.teams.filter(x=>x.active&&!playing.has(x.id)&&!assigned.has(x.id)).sort((a,b)=>usage.get(a.id)-usage.get(b.id)||a.name.localeCompare(b.name,'fr'))[0];
    if(candidate&&usage.get(m.refereeId)-usage.get(candidate.id)>1){
     const previous=m.refereeId;assigned.delete(previous);usage.set(previous,usage.get(previous)-1);
     m.refereeId=candidate.id;assigned.add(candidate.id);usage.set(candidate.id,usage.get(candidate.id)+1);changed=true;
    }
   }
  }
 }
 return t;
}

export function nextRotation(t){
 if(t.completed)return null;
 const future=t.rotations.slice(t.roundIndex+1).find(r=>r.matches.length);if(future)return future;
 if(!E.allMatches(t).every(E.done))return null;
 const copy=structuredClone(t);
 if(!E.advance(copy))return null;
 R.applyPending(copy);assignReferees(copy);return E.current(copy);
}

export function poolSizes(count,pools){pools=integer(pools,1,Math.floor(count/2));return Array.from({length:pools},(_,i)=>Math.floor(count/pools)+(i<count%pools?1:0));}
export function poolProposals(count,courts){const values=[Math.ceil(count/4),Math.min(courts,Math.floor(count/2)),Math.ceil(count/3)].map(x=>integer(x,1,Math.floor(count/2)));return [...new Set(values)].map(pools=>({count:pools,sizes:poolSizes(count,pools)}));}
export function idoceoSheet(t){
 const individual=individualRoster(t.config),melee=t.config.formula==='melee',pooled=E.racketPools(t);
 const header=pooled?['Nom et prénom','Nom','Prénom','Classe','Poule','Niveau de poule','Rang dans la poule','Victoires','Points normaux','Points bonus']:melee?['Nom et prénom','Nom','Prénom','Classe','Classement général','Groupe','Victoires','Matchs nuls','Défaites','Points personnels','Buts marqués','Différence de buts']:individual?['Nom et prénom','Nom','Prénom','Classe','Classement général','Niveau de poule','Victoires','Points normaux','Points bonus']:['Équipe','Classement général','Victoires','Matchs nuls','Défaites'];
 const source=pooled?t.engine.groups.flatMap((g,i)=>E.poolStandings(t,g).map(x=>({...x,poolName:g.name,poolNumber:i+1}))):E.standings(t),rows=[header];
 for(const s of source){const x=E.team(t,s.id);if(individual){const named=(x.members??[]).filter(p=>!p.placeholder),players=named.length?named:[{fullName:x.name}];if(x.nameEdited&&players.length===1)players[0]={fullName:x.name,className:players[0].className};for(const p of players)rows.push([R.playerName(p),p.last??'',p.first??'',p.className??'',...(pooled?[s.poolName,s.poolNumber,s.rank,s.wins,s.normalPoints??'',s.bonusPoints??'']:melee?[s.rank,t.engine.groups.find(g=>g.ids.includes(s.id))?.name??'',s.wins,s.draws,s.losses,s.points,s.for,s.for-s.against]:[s.rank,s.poolLevel??'',s.wins,s.normalPoints??'',s.bonusPoints??''])]);}else rows.push([s.name,s.rank,s.wins,s.draws,s.losses]);}
 const statsHeader=['Matchs joués','Points marqués','Points encaissés','Différence de points','Points de classement'];
 if(!individual){statsHeader[1]='Buts / points marqués';statsHeader[2]='Buts / points encaissés';}
 // Append statistics without shifting existing iDoceo identity, pool and bonus columns.
 rows[0].push(...statsHeader,...(individual?['Matchs nuls','Défaites']:['Poule','Rang dans la poule']));
 let at=1;
 for(const s of source){const x=E.team(t,s.id),count=individual?Math.max(1,(x.members??[]).filter(p=>!p.placeholder).length):1;
  const group=t.engine.groups.find(g=>g.ids.includes(s.id)),local=group?E.poolStandings(t,group).find(r=>r.id===s.id):null;
  for(let i=0;i<count;i++)rows[at++].push(s.played,s.for,s.against,s.for-s.against,s.points,...(individual?[s.draws,s.losses]:[group?.name??'',local?.rank??'']));
 }
 return {name:'iDoceo',rows,widths:rows[0].map((_,i)=>i===0?32:22)};
}
