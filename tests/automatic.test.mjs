import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../dist/engine.js';
const make=(c={},n=6)=>E.newTournament({sport:'handball',formula:'rr',courtCount:3,endMode:'time',sync:'common',duration:240,breakSeconds:90,scoreEntry:'final',autoRotate:true,...c},E.makeTeams(n));
test('4 minutes vertes, 90 secondes rouges, rotation suivante sans saisie inventée',()=>{
 const t=make();E.startAll(t,1000);assert.equal(t.sequence.phase,'match');E.tick(t,240999);assert.equal(t.roundIndex,0);
 const events=E.tick(t,241000);assert.ok(events.includes('rest'));assert.equal(t.sequence.phase,'rest');assert.equal(t.sequence.deadline,331000);assert.ok(E.current(t).matches.every(m=>m.status==='awaiting_score'));
 E.tick(t,330999);assert.equal(t.roundIndex,0);assert.ok(E.tick(t,331000).includes('start'));assert.equal(t.roundIndex,1);assert.equal(t.sequence.phase,'match');assert.ok(E.current(t).matches.every(m=>m.status==='live'));
 assert.ok(t.rotations[0].matches.every(m=>m.status==='awaiting_score'));const m=t.rotations[0].matches[0];E.correctScore(t,m.id,7,5);assert.equal(t.roundIndex,1);assert.equal(E.standings(t).filter(s=>s.played).length,2);
});
test('Pause du repos et reprise après restauration conservent les secondes restantes',()=>{
 const t=make();E.startAll(t,1000);E.tick(t,241000);E.pauseAll(t,260000);assert.equal(t.sequence.remaining,71000);
 const copy=JSON.parse(JSON.stringify(t));E.tick(copy,800000);assert.equal(copy.roundIndex,0);E.startAll(copy,900000);E.tick(copy,970999);assert.equal(copy.roundIndex,0);E.tick(copy,971000);assert.equal(copy.roundIndex,1);
});
test('Des appels retardés au chrono suivent les échéances sans décaler les rotations',()=>{
 const t=make();E.startAll(t,1000);E.tick(t,670000);assert.equal(t.roundIndex,2);assert.equal(t.sequence.deadline,901000);assert.equal(t.rotations[0].matches[0].status,'awaiting_score');assert.equal(t.rotations[1].matches[0].status,'awaiting_score');
});
test('Dernière rotation : attendre les vrais résultats avant le classement final',()=>{
 const t=make({},2);E.startAll(t,1000);assert.ok(!E.tick(t,241000).includes('rest'));assert.equal(t.completed,false);assert.equal(t.sequence.phase,'waiting');E.correctScore(t,E.current(t).matches[0].id,4,2);assert.ok(E.tick(t,332000).includes('complete'));assert.ok(t.completed);
});
test('Tableau éliminatoire : le repos écoulé attend les vainqueurs avant de démarrer',()=>{
 const t=make({formula:'knockout'},4);E.startAll(t,1000);E.tick(t,331000);assert.equal(t.sequence.phase,'waiting');assert.equal(t.roundIndex,0);for(const m of E.current(t).matches)E.correctScore(t,m.id,5,2);E.tick(t,350000);assert.equal(t.roundIndex,1);assert.equal(t.sequence.phase,'match');assert.equal(t.sequence.deadline,590000);
});
test('Temps et repos modifiables pendant le tournoi, sans réinitialiser les scores',()=>{
 const t=make({scoreEntry:'live'});E.startAll(t,1000);const m=E.current(t).matches[0];E.changeScore(t,m,'a',5,2000);E.updateTiming(t,300,120,true,20000);assert.equal(t.sequence.deadline,301000);assert.equal(m.scoreA,5);E.tick(t,301000);assert.equal(t.sequence.deadline,421000);E.updateTiming(t,300,90,true,310000);assert.equal(t.sequence.deadline,391000);
});
test('Corriger pendant le match conserve son état et son échéance',()=>{const t=make({scoreEntry:'live'});E.startAll(t,1000);const m=E.current(t).matches[0],deadline=m.clock.deadline;E.replaceLiveScore(t,m.id,7,3);assert.equal(m.status,'live');assert.equal(m.clock.deadline,deadline);assert.equal(m.scoreA,7);assert.throws(()=>E.replaceLiveScore(t,m.id,-1,0));});
test('6 terrains / 10 équipes : chaque rotation utilise uniquement les cinq premiers',()=>{const t=make({courtCount:6},10),allowed=new Set(t.courts.slice(0,5).map(c=>c.id));for(const r of t.rotations){assert.equal(r.matches.length,5);assert.ok(r.matches.every(m=>allowed.has(m.courtId)));}});
for(const formula of['knockout','double'])for(const n of[2,3,5,8,16,30])test(`Tableau ${formula}, ${n} joueurs : dépendances fixes et élimination exacte`,()=>{
 const t=make({formula,autoRotate:false,endMode:'free'},n);let count=0;
 while(!t.completed){assert.ok(count++<100);const ms=E.current(t).matches;assert.equal(new Set(ms.flatMap(E.entrants)).size,ms.flatMap(E.entrants).length);for(const m of ms)if(!E.done(m))E.correctScore(t,m.id,count%2?7:2,count%2?2:7);E.advance(t);}
 assert.equal(E.allMatches(t).length,formula==='knockout'?n-1:2*n-2+(t.engine.elimination.nodes.at(-1).skipped?0:1));
 const champion=Object.keys(t.engine.placements).find(id=>t.engine.placements[id]===1);assert.ok(champion);
 for(const x of t.teams){const losses=E.allMatches(t).filter(m=>E.entrants(m).includes(x.id)&&(m.scoreA>m.scoreB?m.b:m.a).includes(x.id)).length;assert.equal(x.id===champion?losses< (formula==='double'?2:1):losses===(formula==='double'?2:1),true);}
});

test('Planning des sports collectifs : impossible de lancer sur un autre terrain que celui annoncé',()=>{
 const t=make({endMode:'free',sync:'independent',autoRotate:false,keepCourtPlan:true},10);for(const m of E.current(t).matches)E.correctScore(t,m.id,5,2);
 const entries=E.waitingMatches(t).filter(x=>x.ready);assert.ok(entries.length);for(const x of entries)assert.ok(x.courts.every(c=>c.id===x.match.courtId));
 const entry=entries[0],other=t.courts.find(c=>c.id!==entry.match.courtId);assert.throws(()=>E.pullWaitingMatch(t,entry.match.id,other.id));assert.equal(E.pullWaitingMatch(t,entry.match.id,entry.match.courtId).courtId,entry.match.courtId);
});

test('Passer le repos démarre la rotation suivante immédiatement et une seule fois',()=>{
 const t=make();E.startAll(t,1000);E.tick(t,241000);
 assert.ok(E.skipRest(t,242000).includes('start'));assert.equal(t.roundIndex,1);assert.equal(t.sequence.deadline,482000);
 assert.deepEqual(E.skipRest(t,242001),[]);assert.ok(t.rotations[0].matches.every(m=>m.status==='awaiting_score'));
});

test('Championnat prolongé : retour inversé, demi-finales et toutes les places',()=>{
 const t=make({endMode:'free'},10);
 function finish(){
  for(let i=0;!t.completed&&i<100;i++){
   for(const m of E.current(t).matches)E.correctScore(t,m.id,3,1);
   E.advance(t);
  }
  assert.ok(t.completed);
 }
 finish();
 const first=E.allMatches(t);
 E.extendTournament(t,'return');
 finish();
 assert.equal(E.allMatches(t).length,90);
 assert.ok(first.every(m=>E.allMatches(t).some(n=>n.phase==='Retour'&&m.a[0]===n.b[0]&&m.b[0]===n.a[0])));
 const table=E.standings(t);assert.ok(table.every(x=>x.played===18));
 E.extendTournament(t,'places');
 assert.deepEqual(E.current(t).matches.map(m=>E.entrants(m)),[[table[0].id,table[3].id],[table[1].id,table[2].id]]);
 finish();
 assert.equal(E.allMatches(t).length,97);
 assert.deepEqual(E.standings(t).map(x=>x.id),table.map(x=>x.id));
 assert.ok(E.standings(t).every(x=>x.played===18));
});
test('Finales programmées avant le championnat aller-retour, sans petite finale',()=>{
 const t=make({leagueLegs:2,leagueFinals:'title',endMode:'free'},5);
 for(let i=0;!t.completed&&i<50;i++){
  for(const m of E.current(t).matches)E.correctScore(t,m.id,1,2);
  E.advance(t);
 }
 assert.ok(t.completed);assert.equal(E.allMatches(t).length,23);
 assert.equal(E.standings(t)[0].id,E.current(t).matches[0].b[0]);
});

function checkBreaks(t,limit){
 const counts=new Map(t.teams.map(x=>[x.id,0])),waits=new Map(counts);
 for(const row of t.rotations){
  const active=row.matches.flatMap(E.entrants);
  assert.equal(new Set(active).size,active.length);
  for(const id of counts.keys()){
   if(active.includes(id)){counts.set(id,counts.get(id)+1);waits.set(id,0);}
   else waits.set(id,waits.get(id)+1);
  }
  assert.ok(Math.max(...waits.values())<=limit);
  assert.ok(Math.max(...counts.values())-Math.min(...counts.values())<=1);
 }
}
test('Temps de pratique : championnat et poules, repos répartis dès le début',()=>{
 for(const [n,c,p,limit] of [[10,3,1,1],[24,4,1,3],[30,5,1,3],[28,4,4,4],[21,3,3,4]]){
  const t=make({courtCount:c,formula:p===1?'rr':'pools',poolCount:p},n);
  checkBreaks(t,limit);
  assert.equal(t.rotations.length,Math.ceil(n*(n/p-1)/(2*c)));
 }
});
test('Rotation des places de repos en montante, en double et à la mêlée',()=>{
 for(const [formula,n,c,limit] of [['ladder',16,3,2],['americano',19,2,2],['melee',8,1,1],['melee',17,1,2]]){
  const t=make({formula,sport:formula==='americano'?'badminton':'handball',courtCount:c,roundCount:16,endMode:'free'},n);
  while(!t.completed){
   for(const m of E.current(t).matches)E.correctScore(t,m.id,3,1);
   E.advance(t);
  }
  checkBreaks(t,limit);
 }
});

test('Toutes les places : 10 élèves, 5 terrains occupés et 4 tours complets',()=>{
 const t=make({formula:'classification',sport:'badminton',courtCount:5,endMode:'free'},10);
 const first=E.current(t).matches;
 for(const [i,m] of first.entries())E.correctScore(t,m.id,11,i===3?10:i);
 E.advance(t);
 const extra=E.current(t).matches.find(m=>m.phase==='Match complémentaire');
 assert.ok(E.entrants(extra).includes(first[3].b[0]));
 assert.ok(!E.entrants(extra).includes(first[3].a[0]));
 while(!t.completed){
  for(const m of E.current(t).matches)E.correctScore(t,m.id,5,m===extra?5:3);
  E.advance(t);
 }
 assert.equal(t.rotations.length,4);
 for(const r of t.rotations){
  assert.equal(new Set(r.matches.map(m=>m.courtId)).size,5);
  assert.equal(new Set(r.matches.flatMap(E.entrants)).size,10);
 }
 const ranks=structuredClone(t.engine.placements);
 assert.equal(new Set(Object.values(ranks)).size,10);
 assert.ok(E.standings(t).every(x=>x.played===4));
 E.correctScore(t,extra.id,1,6);
 assert.deepEqual(t.engine.placements,ranks);
 assert.ok(t.completed);
});
test('Toutes les places : compléter une ancienne rotation une seule fois',()=>{
 const t=make({formula:'classification',courtCount:5},10);
 for(const m of E.current(t).matches)E.correctScore(t,m.id,4,2);
 E.advance(t);
 const r=E.current(t);
 r.matches=r.matches.filter(m=>m.track!==null);
 assert.equal(r.matches.length,4);
 E.completeClassificationDraw(t);
 E.completeClassificationDraw(t);
 assert.equal(r.matches.length,5);
 assert.equal(new Set(r.matches.flatMap(E.entrants)).size,10);
});
