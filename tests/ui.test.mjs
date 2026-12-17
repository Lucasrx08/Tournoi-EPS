import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import * as E from '../dist/engine.js';
import * as X from '../dist/exchange.js';
import * as P from '../dist/planning.js';
import * as C from '../dist/controls.js';
import * as R from '../dist/rackets.js';
import * as F from '../dist/formula-guide.js';
import * as G from '../dist/pools.js';
import * as L from '../dist/rosters.js';
import * as Q from '../dist/report.js';
import * as S from '../dist/storage.js';
import * as K from '../dist/elimination.js';
const source=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8').replace(/^import .+;\n/gm,'');
const plain=v=>JSON.parse(JSON.stringify(v));
function runtime(snapshot,backup,legacySession={}){
 const memory=new Map(),session=new Map(Object.entries(legacySession)),nodes=new Map(),listeners=new Map(),spoken=[];
 if(snapshot)memory.set('EPS_TOURNOIS_V1',snapshot);if(backup)memory.set('EPS_TOURNOIS_V1_BACKUP',backup);
 function node(id){if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){},toggle(){}},listeners:new Map(),addEventListener(type,cb){this.listeners.set(type,cb)},showModal(){this.open=true},close(){this.open=false},getBoundingClientRect(){return {left:0,right:1000,top:0,bottom:1000}}});return nodes.get(id)}
 const storage=map=>({getItem:key=>map.get(key)??null,setItem:(key,v)=>map.set(key,String(v)),removeItem:key=>map.delete(key)});
 const ctx={E,X,P,C,R,F,G,L,Q,S,K,crypto:webcrypto,console,structuredClone,TextEncoder,Uint8Array,URL,URLSearchParams,Date,Blob,Map,Set,Number,JSON,Math,Promise,String,Array,RegExp,Error,atob,btoa,localStorage:storage(memory),sessionStorage:storage(session),location:{search:'',href:'https://example.test/',pathname:'/'},navigator:{},document:{getElementById:node,querySelector(){return null},addEventListener:(type,cb)=>listeners.set(type,cb),visibilityState:'visible',documentElement:{requestFullscreen:async()=>{}}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,addEventListener(){},scrollTo(){},confirm:()=>true,window:{},audioContext:null,speechSynthesis:{getVoices:()=>[{lang:'fr-FR'}],cancel(){},speak:speech=>spoken.push(speech)},SpeechSynthesisUtterance:class{constructor(text){this.text=text}}};
 vm.createContext(ctx);vm.runInContext('"use strict";\n'+source,ctx);
 return {ctx,node,memory,spoken,listeners,run:s=>vm.runInContext(s,ctx),html:()=>node('app').innerHTML,action:(name,dataset={})=>ctx.action(name,{dataset}),change:target=>listeners.get('change')({target:{hasAttribute:()=>false,...target}}),input:target=>listeners.get('input')({target})};
}
function fixture(sport,n,c,config={}){const t=E.newTournament({sport,courtCount:c,autoRotate:false,keepCourtPlan:false,format:E.SPORTS[sport].formats[0][0],...config},E.makeTeams(n));return {id:E.uid(),title:'Test EPS',tournaments:[t],selectedId:t.id,pinHash:null,pinSalt:'salt',studentScores:false,audio:{enabled:false,volume:.5,sound:'buzzer',start:false,alert30:false},createdAt:0}}
function snapshot(e){return JSON.stringify({schema:1,events:[e],activeId:e.id,updatedAt:0,revision:0})}

test('Préparation : bandeau séparé des identités et libellé du nombre d’équipes',async()=>{
 const r=runtime();await r.action('pick-activity',{id:'handball'});await next(r);
 assert.ok(r.html().includes('class="roster-header"'));assert.ok(r.html().includes('Nombre d’équipes'));assert.ok(!r.html().includes('Nombre de équipes'));
 assert.ok(r.html().includes('</div><div class="identity-grid identity-overview"'));
 assert.equal((r.html().match(/data-identity-index=/g)??[]).length,6);
 await r.action('roster-mode',{id:'auto'});assert.ok(r.html().includes('Choisir une répartition'));assert.ok(r.html().includes('proposal-grid'));
 await r.action('proposal',{id:r.run('proposals()[0].id')});assert.ok(r.html().includes('allocation-summary'));assert.ok(r.html().includes('data-identity-overview'));
});
function open(r,e){r.ctx.fixture=e;r.run("data.events=[normalizeEvent(fixture)];data.activeId=fixture.id;view='tournament';render()")}
async function submitMatch(r,id,a,b){r.node('edit-score-a').value=String(a);r.node('edit-score-b').value=String(b);await r.action('save-match',{match:id,resultEntry:'quick'});}
async function next(r){await r.action('wizard-next')}
async function acceptAction(r,name,dataset={}){const pending=r.action(name,dataset);await r.action('confirm-accept');await pending}
test('Accueil : dix activités, anciens raccourcis et sports retirés absents',()=>{
 const r=runtime();assert.equal((r.html().match(/data-action="pick-activity"/g)??[]).length,10);
 for(const text of['Prêt à jouer','Où je joue','Écran TV','data-id="tennis"','data-id="hockey"'])assert.ok(!r.html().includes(text));
 assert.ok(r.html().includes('Tennis de table'));assert.ok(r.html().includes('Choisir l’activité'));assert.ok(!r.html().includes('On joue'));
});
test('Navigation simplifiée : outils accessibles et menu fermé par Échap',async()=>{
 const r=runtime();open(r,fixture('badminton',6,3));
 const tabs=r.html().match(/<nav class="nav-tabs"[^>]*>(.*?)<\/nav>/s)[1];
 assert.deepEqual([...tabs.matchAll(/data-action="([^"]+)"/g)].map(x=>x[1]),['courts','rank','bracket']);
 const menu=r.html().match(/<nav class="menu-popover"[^>]*>(.*?)<\/nav>/s)[1];
 assert.deepEqual([...menu.matchAll(/data-action="([^"]+)"/g)].map(x=>x[1]),['settings','exports','new-tournament']);
 await r.action('settings');await r.action('settings-page',{id:'people'});assert.match(r.node('modal').innerHTML,/data-action="court-players"/);
 await r.action('settings-page',{id:'matches'});await r.action('settings-rotations');assert.equal(r.run('tab'),'rotations');assert.ok(r.html().includes('Rencontres et rotations'));
 await r.action('courts');assert.equal(r.run('tab'),'courts');
 let closed=false;r.ctx.document.querySelector=selector=>selector==='.tournament-menu[open]'?{removeAttribute(name){closed=name==='open'}}:null;
 r.listeners.get('keydown')({key:'Escape'});assert.equal(closed,true);assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),0);
});
test('Terrain : objectif borné et vainqueur indiqué après le résultat seulement',async()=>{
 const r=runtime();open(r,fixture('badminton',4,2,{endMode:'score',target:5}));await r.action('start');
 const match=r.run('E.current(tourney()).matches[0].id');
 await r.action('score',{match,side:'a',delta:'4'});assert.ok(!r.html().includes('is-winner'));assert.ok(r.html().includes('width:80%'));
 await r.action('score',{match,side:'a',delta:'4'});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),8);
 assert.equal((r.html().match(/is-winner/g)??[]).length,1);assert.ok(r.html().includes('width:100%'));assert.ok(!r.html().includes('width:160%'));
});
test('Saisie : focus conservé et retour de point respectant les mouvements réduits',()=>{
 const r=runtime(),classes=[],focused=[];const target={dataset:{},classList:{add:name=>classes.push(name),remove(){}},focus:options=>focused.push(options)};
 r.ctx.document.querySelector=()=>target;r.run("scoreFeedback('match','a',3)");assert.equal(target.dataset.feedback,'+3');assert.deepEqual(classes,['score-scored']);assert.equal(focused[0].preventScroll,true);
 classes.length=0;r.ctx.matchMedia=()=>({matches:true});r.run("scoreFeedback('match','a',1)");assert.equal(classes.length,0);assert.equal(focused.length,2);
 r.ctx.matchMedia=()=>({matches:false});r.run("scoreFeedback('match','a',-1)");assert.equal(classes.length,0);
});
test('Classement : les premières places apparaissent avec les seuls résultats terminés',async()=>{
 const r=runtime();open(r,fixture('basket',6,3,{endMode:'free',winPoints:7,drawPoints:2,lossPoints:0}));await r.action('rank');assert.ok(!r.html().includes('leader-card'));
 await r.action('courts');await r.action('start');const match=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match,side:'a',delta:'4'});
 await r.action('rank');assert.ok(!r.html().includes('leader-card'));await acceptAction(r,'finish-all');await r.action('rank');
 const rows=plain(r.run('E.standings(tourney())'));assert.equal(rows[0].points,7);assert.equal((r.html().match(/class="standing-row/g)??[]).length,6);assert.ok(r.html().includes('standing-first'));
 assert.ok(r.html().includes('<b>7</b><small>points</small>'));assert.ok(r.html().includes(rows[0].name));assert.ok(r.html().includes('Classement provisoire'));
});
for(const[sport,n,c]of[['basket',4,1],['basket',8,4],['handball',6,3],['badminton',18,9],['table',24,12],['basket',48,24]])test('Vue '+sport+' : '+c+' terrains et prochaines rotations',()=>{
 const r=runtime();open(r,fixture(sport,n,c));assert.equal((r.html().match(/<article class="court-card/g)??[]).length,c);
 assert.ok(r.html().includes('PROCHAINE ROTATION'));assert.equal((r.html().match(/data-next-court=/g)??[]).length,c);assert.ok(r.html().includes('upcoming-match'));
 for(const text of['Où je joue','ÉQUIPES AU REPOS','data-action="tv"','undefined','NaN'])assert.ok(!r.html().includes(text));
 const next=r.run('P.nextRotation(tourney())');for(const m of next.matches)assert.ok(r.html().includes(E.label(r.run('tourney()'),m.a)));
});
test('Création complète : quatre rubriques, identités, réglages regroupés, jeu et reprise',async()=>{
 const r=runtime();await r.action('pick-activity',{id:'basket'});assert.equal(r.run('draft.step'),1);
 assert.ok(r.html().includes('Joueurs par équipe sur le terrain'));assert.ok(!r.html().includes('3 contre 3'));
 await next(r);assert.equal(r.run('draft.step'),2);await r.action('roster-mode',{id:'auto'});await r.action('toggle-referees');await r.action('proposal',{id:r.run('proposals()[0].id')});
 assert.equal(r.run('draft.teams.reduce((n,x)=>n+x.playerCount,0)'),28);assert.equal(r.run('draft.teams.reduce((n,x)=>n+x.members.length,0)'),0);assert.equal(r.run('draft.teams.length'),7);
 r.input({dataset:{teamName:'0'},value:'Les Comètes'});await r.change({dataset:{teamColor:'0'},value:'#ffcc00'});
 r.run("draft.teams[0].logo='data:image/png;base64,YQ==';render()");assert.ok(r.html().includes('data:image/png;base64,YQ=='));
 await next(r);assert.equal(r.run('draft.step'),4);assert.ok(r.html().includes('formula-art'));
 await next(r);assert.equal(r.run('draft.step'),6);for(const label of ['Fin du match','Départ des matchs','Points du classement','Nom du tournoi'])assert.ok(r.html().includes(label));
 assert.ok(!r.html().includes('data-action="wizard-next"'));assert.ok(r.html().includes('Créer le tournoi'));assert.equal(r.node('toast').textContent,'');
 await r.action('points-settings');assert.ok(r.node('modal').innerHTML.includes('Match nul'));await r.action('close');
 await r.action('score-entry',{id:'live'});await r.action('create');assert.ok(r.html().includes('Rotation <b>1</b>'));assert.equal(r.run('tourney().teams[0].name'),'Les Comètes');assert.equal(r.run('tourney().config.referees'),true);
 await r.action('start');assert.equal(r.spoken.at(-1).text,'Jouez !');
 const match=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match,side:'a',delta:'1'});await r.action('pause');assert.equal(r.run('E.current(tourney()).clock.status'),'paused');
 const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));assert.equal(restored.run('E.current(tourney()).matches[0].scoreA'),1);assert.equal(restored.run('tourney().teams[0].logo'),'data:image/png;base64,YQ==');
 await acceptAction(r,'finish-all');assert.equal(r.spoken.at(-1).text,'Fin des matchs !');await r.action('advance');assert.equal(r.run('tourney().roundIndex'),1);
});

test('Création : mode déjà constitué par défaut, choix automatique et identités validés',async()=>{
 const r=runtime();r.run('newDraft()');await next(r);assert.equal(r.run('draft.mode'),'existing');assert.ok(r.html().includes('data-team-name="0"'));
 await r.action('roster-mode',{id:'auto'});await assert.rejects(next(r),/répartition/);
 await r.action('proposal',{id:r.run('proposals()[0].id')});r.run('draft.teams[1].name=draft.teams[0].name');await assert.rejects(next(r),/différents/);assert.equal(r.run('draft.step'),2);
});

test('Nombres : bornes, fractions et proposition invalidée',async()=>{
 const r=runtime();r.run('newDraft()');await r.change({dataset:{field:'courtCount'},value:'1000'});assert.equal(r.run('draftCfg().courtCount'),24);
 await r.change({dataset:{field:'courtCount'},value:'3'});await next(r);await r.action('roster-mode',{id:'auto'});await r.action('proposal',{id:r.run('proposals()[0].id')});
 await r.change({dataset:{field:'studentCount'},value:'29'});assert.equal(r.run('draft.proposal'),null);assert.equal(r.run('draft.participants.length'),0);
 await r.action('proposal',{id:r.run('proposals()[0].id')});r.run('draft.step=6;render()');r.run("updateDurationWheel('duration','minutes',2);updateDurationWheel('duration','seconds',30)");assert.equal(r.run('draftCfg().duration'),150);
 r.run("updateDurationWheel('duration','seconds',47)");assert.equal(r.run('draftCfg().duration'),167);
});
test('Temps : séance trop longue bloquée avant le départ',async()=>{
 const r=runtime();r.run("newDraft();draft.mode='existing';draft.step=6;draftCfg().duration=7200;render()");await assert.rejects(next(r),/dépasse/);assert.equal(r.run('draft.step'),6);
 await r.change({dataset:{field:'availableMinutes'},value:'5'});await assert.rejects(next(r),/dépasse/);await r.action('end-mode',{id:'score'});await r.action('create');assert.equal(r.run('tourney().config.endMode'),'score');
});
test('Raquettes : joueurs en simple, duos en double, noms importés',async()=>{
 for(const sport of['badminton','table']){
  const r=runtime();await r.action('pick-activity',{id:sport});await next(r);await r.action('roster-mode',{id:'auto'});await r.change({dataset:{field:'studentCount'},value:'18'});await r.action('proposal',{id:r.run('proposals()[0].id')});
  assert.equal(r.run('draft.count'),18);assert.ok(r.run('draft.teams.every(x=>x.members.length===1)'));assert.ok(r.html().includes('Inscrire les joueurs'));assert.ok(!r.html().includes('Équipe'));
  r.ctx.imported=X.participantsFromRows([['Prénom','Nom'],['Inès','Martin'],['Léo','Durand']]);r.run('applyParticipants(imported)');assert.deepEqual(plain(r.run('draft.teams.map(x=>x.name)')),['Inès Martin','Léo Durand']);
  await r.change({dataset:{field:'playersPerSide'},value:'2'});assert.equal(r.run('draftCfg().playersPerSide'),1);r.ctx.imported=X.participantsFromRows([['Prénom','Nom'],['Inès','Martin'],['Léo','Durand'],['Lou','Roy'],['Adam','Diallo']]);r.run('applyParticipants(imported)');await r.change({dataset:{field:'playersPerSide'},value:'2'});r.run('draft.step=2;render()');assert.ok(r.html().includes('Nombre de duos'));
 }
});
test('Partenaires tournants : quatre joueurs constituent un vrai double',async()=>{
 const r=runtime();r.run("newDraft('badminton');resizeTeams(8);draft.mode='existing';draft.step=4;render()");await r.action('formula-choice',{id:'americano'});const t=r.run('draftTournament()');assert.equal(t.config.playersPerSide,2);
 for(const m of E.current(t).matches){assert.equal(m.a.length,2);assert.equal(m.b.length,2)}
 r.run("newDraft('basket');draft.step=4;render()");await assert.rejects(r.action('formula-choice',{id:'americano'}),/individuels/);
});
test('Vue unifiée : tous les terrains sont contrôlables, arbitrage affiché sans profil',async()=>{
 const e=fixture('handball',9,3,{referees:true});e.pinHash='ancien-code';
 const r=runtime(snapshot(e),null,{'eps-role':'referee','eps-ref-court':e.tournaments[0].courts[0].id,'eps-authorized':'invalide'});await r.action('open-event',{id:e.id});
 assert.equal((r.html().match(/<article class="court-card/g)??[]).length,3);assert.ok(r.html().includes('Arbitre :'));
 for(const id of r.run('E.current(tourney()).matches.map(m=>m.refereeId)'))assert.ok(r.html().includes(E.team(r.run('tourney()'),id).name));
 for(const text of['Changer de rôle','Code enseignant','role-pill','data-action="roles"','choose-role','unlock'])assert.ok(!r.html().includes(text));
 const other=r.run('E.current(tourney()).matches[2].id');await r.action('score',{match:other,side:'a',delta:'1'});r.ctx.other=other;assert.equal(r.run('findMatch(other).scoreA'),1);
 await r.action('start');await r.action('pause');assert.equal(r.run('E.current(tourney()).clock.status'),'paused');await r.action('settings');assert.ok(!r.node('modal').innerHTML.includes('Code enseignant'));
});
test('Ancien profil élève : commandes disponibles et nouveau tournoi sans code',async()=>{
 const e=fixture('basket',6,3);e.pinHash='ancien-code';const r=runtime(snapshot(e),null,{'eps-role':'student'});await r.action('open-event',{id:e.id});
 for(const action of['start','score','settings'])assert.ok(r.html().includes('data-action="'+action+'"'));
 await r.action('pick-activity',{id:'basket'});r.run("draft.mode='existing';draft.step=7;render()");await r.action('create');assert.equal(r.run('event().pinHash'),undefined);assert.equal(r.run('event().studentScores'),undefined);
});
test('Annonces françaises et silence respecté',async()=>{
 const r=runtime();open(r,fixture('basket',6,3));await r.run("sound('start')");assert.equal(r.spoken.length,0);r.run("event().audio.enabled=true");await r.run("sound('start')");await r.run("sound('end')");await r.run("sound('match-end')");
 assert.deepEqual(r.spoken.map(x=>x.text),['Jouez !','Fin des matchs !','Fin du match !']);assert.ok(r.spoken.every(x=>x.lang==='fr-FR'));
});
test('Ancienne sauvegarde : scores, joueurs et préférence silence conservés',()=>{
 const e=fixture('badminton',4,2);e.tournaments[0].rotations[0].matches[0].scoreA=8;const r=runtime(snapshot(e));r.run("view='tournament';render()");assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),8);
 assert.equal(r.run('event().audio.enabled'),false);assert.equal(r.run('event().audio.sound'),'voice');assert.equal(r.run('tourney().teams[0].name'),'Joueur 1');r.run('stats()');assert.ok(!r.node('modal').innerHTML.includes('Équipe'));assert.ok(r.run("sheets(tourney())[1].name==='Joueurs'"));
 const fallback=runtime('{invalide',snapshot(e));assert.equal(fallback.run('data.events.length'),1);
});
test('Restauration JSON : migration immédiate des anciens sons et noms',async()=>{
 const r=runtime(),text=snapshot(fixture('table',4,2));r.ctx.file={size:text.length,text:async()=>text};await r.run('restoreFile(file)');assert.equal(r.run('event().audio.sound'),'voice');assert.equal(r.run('tourney().teams[0].name'),'Joueur 1');
});
test('Ancien multisport : activités et export général conservés',()=>{
 const e=fixture('basket',6,3),other=E.newTournament({sport:'handball',courtCount:3,endMode:'score'},e.tournaments[0].teams);e.tournaments.push(other);const r=runtime(snapshot(e));r.run("view='tournament';render()");assert.ok(r.html().includes('data-action="switch-activity"'));assert.ok(r.run("eventSheets().some(s=>s.name==='Général multisport')"));
});

test('Chasubles : noms par couleur, changement automatique et nom personnalisé conservé',async()=>{
 const r=runtime();await r.action('pick-activity',{id:'football'});r.run("draft.mode='existing';draft.step=3;render()");
 assert.deepEqual(plain(r.run('draft.teams.slice(0,4).map(x=>x.name)')),['Bleu clair','Bleu foncé','Vert clair','Vert foncé']);assert.ok(!r.html().includes('Équipe 1'));await r.action('identity-color',{index:'0'});assert.ok(r.node('modal').innerHTML.includes('bib-swatch'));
 await r.action('bib-color',{index:'0',color:C.BIBS[4].color});assert.match(r.run('draft.teams[0].name'),/^Orange/);assert.equal(r.run('new Set(draft.teams.map(x=>x.name)).size'),6);
 r.input({dataset:{teamName:'0'},value:'Les Lynx'});await r.action('bib-color',{index:'0',color:C.BIBS[2].color});assert.equal(r.run('draft.teams[0].name'),'Les Lynx');
 r.run('resizeTeams(64)');assert.equal(r.run('new Set(draft.teams.map(x=>x.name)).size'),64);
});
test('Sports collectifs : uniquement effectifs, aucune liste individuelle même en reprise',async()=>{
 const r=runtime();await r.action('pick-activity',{id:'handball'});await next(r);await r.action('roster-mode',{id:'auto'});
 assert.ok(!r.html().includes('data-action="import"'));await r.action('proposal',{id:r.run('proposals()[0].id')});await next(r);
 assert.equal(r.run('draft.participants.length'),0);assert.ok(r.run('draft.teams.every(x=>x.members.length===0)'));assert.ok(!r.html().includes('draft-members'));
 assert.equal(r.run('draft.teams.reduce((n,x)=>n+x.playerCount,0)'),28);
 const e=fixture('football',6,3);e.tournaments[0].teams[0].members=[{id:'p1',first:'Élève 13',last:'Ancien'}];open(r,e);await r.action('teams');assert.ok(!r.node('modal').innerHTML.includes('Élève 13'));assert.ok(!r.node('modal').innerHTML.includes('data-member='));
 assert.equal(r.run('tourney().teams[0].members[0].first'),'Élève 13');assert.ok(!r.run('JSON.stringify(sheets(tourney()))').includes('Élève 13'));
});
test('Roulettes : durée visible, budget détaillé à la demande et précision à la seconde',async()=>{
 const r=runtime();r.run("newDraft();draft.step=6;render()");
 assert.equal((r.html().match(/class="duration-picker"/g)??[]).length,1);assert.ok(!r.html().includes('data-wheel-unit="hours"'));
 await r.action('timing-settings');const html=r.node('modal').innerHTML;assert.equal((html.match(/class="duration-picker"/g)??[]).length,3);assert.equal((html.match(/data-wheel-unit="hours"/g)??[]).length,1);
 for(const field of ['availableMinutes','setupMinutes','breakSeconds'])for(const unit of ['minutes','seconds'])assert.ok(html.includes('data-wheel-field="'+field+'" data-wheel-unit="'+unit+'"'));
 r.run("updateDurationWheel('availableMinutes','seconds',27);updateDurationWheel('setupMinutes','seconds',19);updateDurationWheel('breakSeconds','minutes',1);updateDurationWheel('breakSeconds','seconds',13)");await r.action('close');
 r.run("updateDurationWheel('duration','minutes',2);updateDurationWheel('duration','seconds',37)");
 const plan=plain(r.run('draftTiming()'));assert.equal(plan.budget,5427);assert.equal(plan.setup,619);assert.equal(plan.transition,73);assert.equal(r.run('draftCfg().duration'),157);
 await r.action('create');assert.equal(r.run('tourney().config.duration'),157);assert.equal(r.run('E.current(tourney()).clock.remaining'),157000);
 const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));assert.equal(restored.run('Math.round(tourney().config.availableMinutes*60)'),5427);assert.equal(restored.run('tourney().config.duration'),157);
});

test('Suppression depuis l’accueil : plusieurs suppressions et annulations conservent les résultats',async()=>{
 const e=fixture('basket',6,3),other=fixture('table',4,2);e.tournaments[0].rotations[0].matches[0].scoreA=12;e.title='Ancien <tournoi>';
 const r=runtime();r.ctx.events=[e,other];r.run('data.events=events;data.activeId=events[0].id;render()');assert.equal((r.html().match(/data-action="delete-saved"/g)??[]).length,2);
 await r.action('delete-saved',{id:e.id});assert.equal(r.run('data.events.length'),1);assert.equal(r.run('data.activeId'),null);assert.ok(r.html().includes('Annuler'));assert.ok(r.html().includes('Ancien &lt;tournoi&gt;'));
 await r.action('delete-saved',{id:other.id});assert.equal(r.run('data.events.length'),0);assert.equal(JSON.parse(r.memory.get('EPS_TOURNOIS_V1')).events.length,0);
 await r.action('undo-delete');await r.action('undo-delete');assert.deepEqual(plain(r.run('data.events.map(e=>e.id)')),[e.id,other.id]);assert.equal(r.run('data.activeId'),e.id);assert.equal(r.run('data.events[0].tournaments[0].rotations[0].matches[0].scoreA'),12);
 const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));assert.equal(restored.run('data.events.length'),2);await restored.action('open-event',{id:e.id});assert.equal(restored.run('E.current(tourney()).matches[0].scoreA'),12);
});
test('Migration des anciens numéros : identifiants, noms personnalisés, logos et scores préservés',()=>{
 const e=fixture('basket',6,3),ids=e.tournaments[0].teams.map(x=>x.id);e.tournaments[0].teams[1].name='Les Aigles';e.tournaments[0].teams[1].logo='data:image/png;base64,YQ==';e.tournaments[0].rotations[0].matches[0].scoreB=9;
 const r=runtime(snapshot(e));assert.equal(r.run('tourney().teams[0].name'),'Bleu clair');assert.equal(r.run('tourney().teams[1].name'),'Les Aigles');assert.deepEqual(plain(r.run('tourney().teams.map(x=>x.id)')),ids);assert.equal(r.run('tourney().teams[1].logo'),'data:image/png;base64,YQ==');assert.equal(r.run('E.current(tourney()).matches[0].scoreB'),9);
});
test('Prochaines rotations : couleurs, joueurs et arbitres restent associés au bon terrain',()=>{
 const r=runtime();open(r,fixture('handball',9,3,{referees:true}));const t=r.run('tourney()'),next=P.nextRotation(t);
 for(const court of t.courts){r.ctx.court=court;const html=r.run('courtCard(tourney(),court)'),m=next.matches.find(m=>m.courtId===court.id);assert.ok(html.includes('data-next-court="'+court.id+'"'));assert.ok(html.includes(E.label(t,m.a)));assert.ok(html.includes(E.label(t,m.b)));for(const id of [...m.a,...m.b])assert.ok(html.includes(E.team(t,id).color));if(m.refereeId)assert.ok(html.includes(E.team(t,m.refereeId).name));}
});

test('Accueil : ordre des activités et palette des chasubles conservés',()=>{
 const r=runtime(),ids=[...r.html().matchAll(/data-action="pick-activity"[^>]*data-id="([^"]+)"/g)].map(x=>x[1]);assert.deepEqual(ids,['handball','badminton','ultimate','basket','volley','futsal','table','rugby','football','custom']);
 assert.deepEqual(C.BIBS.map(x=>x.name),['Bleu clair','Bleu foncé','Vert clair','Vert foncé','Orange','Rouge','Jaune fluo','Jaune','Rose','Fuchsia','Blanc']);
});
test('Points avec les réglages des matchs : bonus enregistré, appliqué et restauré',async()=>{
 const r=runtime();r.run("newDraft('badminton');resizeTeams(4);draft.step=4;render()");await next(r);assert.equal(r.run('draft.step'),6);await r.action('points-settings');assert.ok(r.node('modal').innerHTML.includes('Point normal'));assert.ok(r.node('modal').innerHTML.includes('Point bonus'));assert.ok(!r.node('modal').innerHTML.includes('Match nul'));
 await r.action('score-mode',{id:'bonus'});await r.change({dataset:{field:'bonusPoints'},value:'4'});await r.action('close');assert.ok(r.html().includes('bonus de 4 points'));await r.action('end-mode',{id:'score'});await r.change({dataset:{field:'target'},value:'5'});await r.action('create');
 assert.ok(r.html().includes('★ +4'));const match=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match,side:'a',delta:'4'});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),4);
 const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));assert.equal(restored.run('tourney().config.bonusPoints'),4);assert.equal(restored.run('E.current(tourney()).matches[0].scoreA'),4);
});

test('Barème collectif : victoire, nul et défaite agissent sur le classement',async()=>{
 const r=runtime();r.run("newDraft('handball');draft.mode='existing';resizeTeams(2);draft.step=4;render()");await next(r);assert.ok(r.html().includes('Victoire 3'));await r.action('points-settings');assert.ok(r.node('modal').innerHTML.includes('Match nul'));assert.ok(!r.node('modal').innerHTML.includes('Point bonus'));
 for(const [field,value] of [['winPoints','5'],['drawPoints','2'],['lossPoints','1']])await r.change({dataset:{field},value});await r.action('create');const match=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match,side:'a',delta:'1'});await r.action('finish-match',{match});await submitMatch(r,match,1,0);assert.deepEqual(plain(r.run('E.standings(tourney()).map(x=>x.points)')),[5,1]);
});
test('Modèle élèves téléchargeable : fichier XLSX à deux colonnes',async()=>{
 const r=runtime(),downloads=[];r.ctx.X={...X,download:(...args)=>downloads.push(args)};r.run("newDraft('table');draft.step=2;render()");assert.ok(r.html().includes('Modèle élèves'));await r.action('player-template');assert.equal(downloads[0][1],'Modele_eleves_terrains.xlsx');const f=X.unzip(downloads[0][0]),xml=new TextDecoder().decode(f['xl/worksheets/sheet1.xml']);assert.ok(xml.includes('Nom et prénom'));assert.ok(xml.includes('Numéro de terrain'));
});
test('Import et glisser-déposer dans le brouillon : noms complets et terrains réellement suivis',async()=>{
 const r=runtime();r.run("newDraft('badminton');draft.step=2;render()");r.ctx.imported=X.participantsFromRows([['Nom et prénom','Numéro de terrain'],['Martin Inès',2],['Durand Léo',2],['Diallo Adam',1],['Nguyen Zoé',1]]);r.run('applyParticipants(imported)');assert.deepEqual(plain(r.run('draft.teams.map(x=>x.name)')),['Martin Inès','Durand Léo','Diallo Adam','Nguyen Zoé']);
 await r.action('court-players');assert.ok(r.node('modal').innerHTML.includes('data-drop-court="2"'));assert.ok(!r.node('modal').innerHTML.includes('<select'));
 const id=r.run('draft.teams[0].id'),player={dataset:{courtPlayer:id}},court={dataset:{dropCourt:'3'}};r.listeners.get('dragstart')({target:{closest:selector=>selector==='[data-court-player]'?player:null},dataTransfer:{setData(){}}});let prevented=false;r.listeners.get('drop')({target:{closest:selector=>selector==='[data-drop-court]'?court:null},preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(r.run('draft.teams[0].homeCourt'),3);assert.equal(r.run('draft.teams[0].members[0].courtNumber'),3);
 const t=r.run('draftTournament()');const first=E.current(t);assert.ok(first.matches.some(m=>m.courtId===t.courts[2].id&&E.entrants(m).includes(id)));assert.equal(E.allMatches(t).length,6);
});
test('Déplacement au clavier pendant une rencontre : prochain terrain et scores conservés',async()=>{
 const r=runtime();open(r,fixture('table',6,3));await r.action('start');const match=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match,side:'a',delta:'6'});const before=r.run('JSON.stringify(E.current(tourney()))'),id=r.run('E.current(tourney()).matches[0].a[0]');
 await r.action('court-players');await r.action('select-court-player',{id});await r.action('place-court-player',{number:'3'});assert.equal(r.run('JSON.stringify(E.current(tourney()))'),before);r.ctx.player=id;assert.equal(r.run('tourney().rotations.slice(1).flatMap(r=>r.matches).find(m=>E.entrants(m).includes(player)).courtId'),r.run('tourney().courts[2].id'));
 const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));assert.equal(restored.run('E.current(tourney()).matches[0].scoreA'),6);
});
test('Import invalide : le brouillon précédent reste intact',()=>{
 const r=runtime();r.run("newDraft('badminton')");const before=r.run('JSON.stringify(draft)');r.ctx.imported=X.participantsFromRows([['Nom et prénom','Numéro de terrain'],['Inès',4],['Lou',4]]);assert.throws(()=>r.run('applyParticipants(imported)'),/dépasse/);assert.equal(r.run('JSON.stringify(draft)'),before);
});

test('Import puis choix du double : duos recomposés par terrain',async()=>{
 const r=runtime();r.run("newDraft('badminton')");r.ctx.imported=X.participantsFromRows([['Nom et prénom','Numéro de terrain'],['Inès',1],['Lou',1],['Adam',2],['Zoé',2]]);r.run('applyParticipants(imported)');await r.change({dataset:{field:'playersPerSide'},value:'2'});assert.equal(r.run('draft.count'),2);assert.ok(r.run('draft.teams.every(x=>x.members.length===2)'));assert.deepEqual(plain(r.run('draft.teams.map(x=>x.homeCourt)')),[1,2]);
});

test('Fin des matchs : confirmation intégrée même si les dialogues du navigateur sont bloqués',async()=>{
 const r=runtime();open(r,fixture('basket',6,3));await r.action('start');r.ctx.confirm=()=>{throw Error('Dialogue natif interdit')};
 const button={dataset:{action:'finish-all'}};const pending=r.listeners.get('click')({target:{closest:selector=>selector==='[data-action]'?button:null}});assert.equal(r.node('confirmation').open,true);assert.ok(r.node('confirmation').innerHTML.includes('Terminer les matchs'));
 assert.equal(r.run('E.current(tourney()).matches.filter(m=>m.status==="live").length'),3);
 await r.action('confirm-accept');await pending;assert.ok(r.run('E.current(tourney()).matches.every(E.done)'));assert.equal(r.node('confirmation').open,false);
 assert.ok(r.html().includes('data-action="advance"'));await r.action('advance');assert.equal(r.run('tourney().roundIndex'),1);
});
test('Annuler, fermer ou Échap conserve les matchs et les scores',async()=>{
 for(const cancel of ['confirm-cancel','escape','close']){
  const r=runtime();open(r,fixture('basket',6,3));await r.action('start');const id=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match:id,side:'a',delta:'2'});
  const before=r.run('JSON.stringify(tourney())');const pending=r.action('finish-all');
  if(cancel==='escape')r.node('confirmation').listeners.get('cancel')({preventDefault(){}});
  else if(cancel==='close'){r.node('confirmation').close();r.node('confirmation').listeners.get('close')()}
  else await r.action(cancel);
  await pending;assert.equal(r.run('JSON.stringify(tourney())'),before);assert.equal(r.node('confirmation').open,false);
 }
});
test('Fin individuelle : résultat et départage explicite, sans arrêter les voisins',async()=>{
 const r=runtime();open(r,fixture('basket',6,3));await r.action('start');const id=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match:id,side:'a',delta:'2'});await r.action('finish-match',{match:id});assert.equal(r.run('E.current(tourney()).matches[0].status'),'live');await submitMatch(r,id,2,0);
 assert.equal(r.run('E.current(tourney()).matches[0].status'),'done');assert.equal(r.run('E.current(tourney()).matches[1].status'),'live');
 const tie=runtime();open(tie,fixture('basket',4,2,{formula:'knockout',tie:'golden'}));await tie.action('start');const mid=tie.run('E.current(tourney()).matches[0].id');await tie.action('finish-match',{match:mid});await submitMatch(tie,mid,0,0);
 assert.equal(tie.run('E.current(tourney()).matches[0].tieBreak'),'golden');assert.match(tie.node('toast').textContent,/point décisif/);await tie.action('score',{match:mid,side:'a',delta:'1'});assert.equal(tie.run('E.current(tourney()).matches[0].status'),'done');
});
test('Erreur de rotation visible quand le formulaire de correction est fermé',async()=>{
 const r=runtime();open(r,fixture('basket',6,3));await r.action('start');const mid=r.run('E.current(tourney()).matches[0].id');await r.action('edit-match',{match:mid});await r.action('close');
 const node={dataset:{action:'advance'}};await r.listeners.get('click')({target:{closest:selector=>selector==='[data-action]'?node:null}});
 assert.ok(r.node('toast').textContent);assert.equal(r.node('match-error').textContent,'');assert.equal(r.run('tourney().roundIndex'),0);
});
test('Réinitialisation du chrono : fenêtre de réglages conservée après annulation',async()=>{
 const r=runtime();open(r,fixture('basket',6,3));await r.action('start');const mid=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match:mid,side:'a',delta:'2'});await r.action('clock-settings');const html=r.node('modal').innerHTML;
 const pending=r.action('reset-clock');await r.action('confirm-cancel');await pending;assert.equal(r.node('modal').innerHTML,html);assert.equal(r.node('modal').open,true);
 await acceptAction(r,'reset-clock');assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),2);assert.equal(r.run('E.current(tourney()).clock.status'),'ready');
});
test('Confirmation ancienne : une nouvelle rotation ne peut pas être terminée par erreur',async()=>{
 const r=runtime();open(r,fixture('basket',6,3));await r.action('start');const pending=r.action('finish-all');r.run('E.finishAll(tourney());E.advance(tourney())');const before=r.run('JSON.stringify(E.current(tourney()))');await r.action('confirm-accept');await assert.rejects(pending,/rotation a changé/);assert.equal(r.run('JSON.stringify(E.current(tourney()))'),before);
});

test('Restaurer deux tournois : confirmations successives sans fermeture tardive parasite',async()=>{
 const r=runtime(),a=fixture('basket',4,2),b=fixture('handball',4,2);r.ctx.events=[a,b];r.run('data.events=events;data.activeId=events[0].id');
 const imported={schema:1,events:[{...a,title:'Basket restauré'},{...b,title:'Handball restauré'}],activeId:a.id};r.ctx.file={size:500,text:async()=>JSON.stringify(imported)};
 const pending=r.run('restoreFile(file)');await new Promise(resolve=>setImmediate(resolve));assert.equal(r.node('confirmation').open,true);
 await r.action('confirm-accept');await new Promise(resolve=>setImmediate(resolve));assert.equal(r.node('confirmation').open,true);r.node('confirmation').listeners.get('close')();assert.equal(r.node('confirmation').open,true);
 await r.action('confirm-accept');await pending;assert.deepEqual(plain(r.run('data.events.map(x=>x.title)')),['Basket restauré','Handball restauré']);
});
test('Fin générale avec égalité décisive : matchs départagés terminés, point décisif expliqué',async()=>{
 const r=runtime();open(r,fixture('basket',4,2,{formula:'knockout',tie:'golden'}));await r.action('start');const mid=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match:mid,side:'a',delta:'2'});await acceptAction(r,'finish-all');
 assert.equal(r.run('E.current(tourney()).matches[0].status'),'done');assert.equal(r.run('E.current(tourney()).matches[1].tieBreak'),'golden');assert.match(r.node('toast').textContent,/point décisif/);assert.equal(r.run('E.current(tourney()).clock.status'),'done');
});

test('Correction de tableau : confirmation intégrée et formulaire préservé après annulation',async()=>{
 const e=fixture('basket',4,2,{formula:'knockout'}),t=e.tournaments[0];for(const m of E.current(t).matches)m.scoreA=2;E.finishAll(t);E.advance(t);
 const r=runtime();open(r,e);const mid=t.rotations[0].matches[0].id;await r.action('edit-match',{match:mid});r.node('edit-score-a').value='0';r.node('edit-score-b').value='3';r.ctx.confirm=()=>{throw Error('Dialogue natif interdit')};
 const before=r.run('JSON.stringify(tourney())'),html=r.node('modal').innerHTML,pending=r.action('save-match',{match:mid});assert.equal(r.node('confirmation').open,true);await r.action('confirm-cancel');await pending;
 assert.equal(r.run('JSON.stringify(tourney())'),before);assert.equal(r.node('modal').innerHTML,html);assert.equal(r.node('edit-score-b').value,'3');
 await acceptAction(r,'save-match',{match:mid});assert.equal(r.run('tourney().rotations.length'),1);assert.equal(r.run('tourney().rotations[0].matches[0].scoreB'),3);assert.equal(r.node('modal').open,false);
});

test('Identités : toutes les cartes visibles sans pagination et saisies conservées',async()=>{
 const r=runtime();r.run("newDraft('handball');draft.mode='existing';resizeTeams(20);draft.step=3;render()");
 assert.equal((r.html().match(/<article class="identity-card/g)??[]).length,20);assert.ok(!r.html().includes('data-action="team-page"'));
 r.input({dataset:{teamName:'19'},value:'Les Lynx'});r.run('render()');assert.ok(r.html().includes('value="Les Lynx"'));
 await r.action('identity-color',{index:'19'});assert.ok(r.node('modal').innerHTML.includes('Choisir la chasuble'));await r.action('bib-color',{index:'19',color:'#ef4055'});assert.equal(r.node('modal').open,false);assert.equal(r.run('draft.teams[19].name'),'Les Lynx');
 r.run('resizeTeams(8);render()');assert.equal((r.html().match(/<article class="identity-card/g)??[]).length,8);
});

test('Temps regroupé : budget modifiable, durée proposée et aller-retour sans perte',async()=>{
 const r=runtime();r.run("newDraft('ultimate');draft.step=6;draft.furthest=3;render()");assert.ok(r.html().includes('Durée d’un match'));assert.ok(r.html().includes('Départ des matchs'));
 await r.action('timing-settings');r.run("updateDurationWheel('availableMinutes','seconds',20);updateDurationWheel('breakSeconds','seconds',50)");await r.action('close');
 r.run("updateDurationWheel('duration','minutes',3);updateDurationWheel('duration','seconds',15)");await r.action('wizard-back');assert.equal(r.run('draft.step'),4);assert.equal(r.run('draftCfg().duration'),195);
 await r.action('wizard-jump',{id:'6'});assert.equal(r.run('draftCfg().duration'),195);assert.equal(r.run('draftCfg().breakSeconds'),50);assert.ok(!r.html().includes('data-action="timing-page"'));
});

test('Raquettes : résultat saisi au clavier, classement et voisins préservés',async()=>{
 for(const sport of ['badminton','table']){
  const r=runtime();open(r,fixture(sport,6,3,{endMode:'free'}));await r.action('start');const id=r.run('E.current(tourney()).matches[0].id');assert.ok(r.html().includes('data-action="quick-result"'));assert.ok(r.html().includes('data-action="score"'));await r.action('quick-result',{match:id});assert.ok(r.node('modal').innerHTML.includes('Corriger le score'));assert.ok(r.node('modal').innerHTML.includes('inputmode="numeric"'));
  r.node('edit-score-a').value='21';r.node('edit-score-b').value='15';await r.action('save-match',{match:id,resultEntry:'quick'});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),21);assert.equal(r.run('E.current(tourney()).matches[0].scoreB'),15);assert.equal(r.run('E.current(tourney()).matches[0].status'),'done');assert.equal(r.run('E.current(tourney()).matches[1].status'),'live');assert.ok(r.run('E.standings(tourney()).some(x=>x.played===1)'));
 }
});
test('Saisie directe : score vide refusé, égalité décisive conservée',async()=>{
 const r=runtime();open(r,fixture('table',4,2,{formula:'knockout'}));const id=r.run('E.current(tourney()).matches[0].id');await r.action('quick-result',{match:id});r.node('edit-score-a').value='';r.node('edit-score-b').value='11';await assert.rejects(r.action('save-match',{match:id,resultEntry:'quick'}),/deux scores/);assert.equal(r.run('E.current(tourney()).matches[0].status'),'scheduled');
 r.node('edit-score-a').value='11';await r.action('save-match',{match:id,resultEntry:'quick'});assert.equal(r.run('E.current(tourney()).matches[0].tieBreak'),'golden');assert.match(r.node('toast').textContent,/point décisif/);
});

test('Classement : tous les rangs visibles ensemble sans pages de huit',async()=>{
 const r=runtime();open(r,fixture('ultimate',20,3));await r.action('rank');
 const ranks=[...r.html().matchAll(/class="rank-number">(\d+)</g)].map(x=>Number(x[1]));
 assert.deepEqual(ranks,Array.from({length:20},(_,i)=>i+1));assert.ok(!r.html().includes('data-action="ranking-page"'));assert.ok(r.html().includes('data-overall-ranking'));
 await r.action('ranking-details');assert.ok(r.node('modal').innerHTML.includes('Défaites')||r.node('modal').innerHTML.includes('<th>D</th>'));
});

test('Multisport : parcours complet, activités visibles par terrain et exports',async()=>{
 const r=runtime();assert.ok(!r.html().includes('data-action="new-multisport"'));await r.action('pick-activity',{id:'custom'});assert.ok(r.node('modal').innerHTML.includes('data-action="new-multisport"'));await r.action('new-multisport');assert.equal((r.html().match(/data-court-sport=/g)??[]).length,3);
 await next(r);await r.action('roster-mode',{id:'existing'});await next(r);assert.ok(r.html().includes('Passages prévus par équipe'));assert.deepEqual(plain(r.run('E.sportExposure(draftTournament()).map(x=>Object.values(x.counts))')),Array.from({length:6},()=>[2,2,2]));
 await next(r);assert.ok(!r.html().includes('data-id="score"'));await r.action('create');
 assert.ok(r.html().includes('court-sport-label'));for(const sport of ['Handball','Basket-ball','Ultimate'])assert.ok(r.html().includes(sport));assert.equal(r.run('tourney().rotations.length'),6);
 await r.action('rank');assert.ok(!r.html().includes('<th>Marqués</th>'));assert.ok(r.html().includes('Départage : points marqués'));
 const sheets=plain(r.run('sheets(tourney())'));assert.ok(sheets.find(s=>s.name==='Rotations et résultats').rows[0].includes('Sport'));assert.equal(r.run('validData(JSON.parse(JSON.stringify(data)))'),true);
 await r.action('stats');assert.ok(r.node('modal').innerHTML.includes('Passages prévus par équipe'));
});

test('Badminton : choix demi-terrain et aucun logo de joueur dans les écrans',async()=>{const r=runtime();await r.action('pick-activity',{id:'badminton'});await r.action('badminton-court',{id:'half'});assert.ok(r.html().includes('Nombre de demi-terrains'));await next(r);await r.action('roster-mode',{id:'existing'});await next(r);assert.ok(!r.html().includes('data-action="team-logo"'));r.run("draft.step=7;render()");await r.action('create');assert.equal(r.run('tourney().config.badmintonCourt'),'half');await r.action('teams');assert.ok(!r.node('modal').innerHTML.includes('data-action="live-logo"'));assert.ok(!r.html().includes('player-token'));});
test('Poules : proposition, nombre choisi, tailles éditables et erreur si total incorrect',async()=>{const r=runtime();r.run("newDraft('table');draft.mode='existing';resizeTeams(11);draft.step=4;render()");await r.action('formula-choice',{id:'pools'});assert.ok(r.html().includes('data-action="pool-proposal"'));await r.action('pool-proposal',{id:'3'});await r.change({dataset:{poolIndex:'0'},value:'3'});await r.change({dataset:{poolIndex:'1'},value:'4'});await r.change({dataset:{poolIndex:'2'},value:'4'});assert.deepEqual(plain(r.run('draftTournament().engine.groups.map(g=>g.ids.length)')),[3,4,4]);await r.change({dataset:{poolIndex:'2'},value:'3'});await assert.rejects(next(r),/effectifs/);assert.equal(r.run('draft.step'),4);});
test('Nouvelle séance : copie enregistrée et reprise du classement sans modifier la source',async()=>{const r=runtime(),e=fixture('badminton',6,3,{formula:'ladder',roundCount:2});open(r,e);r.run("while(!tourney().completed){for(const m of E.current(tourney()).matches){m.scoreA=3;m.scoreB=1;E.finishMatch(tourney(),m,'manual',0,false)}E.advance(tourney())}save();render()");const before=r.run('JSON.stringify(tourney())'),oldId=r.run('event().id');await r.action('restart-event',{id:oldId});assert.equal(r.run('data.events.length'),2);assert.equal(r.run('tourney().completed'),false);assert.equal(r.run('JSON.stringify(data.events[0].tournaments[0])'),before);await r.action('seed-event',{id:oldId});assert.equal(r.run('draft.step'),4);assert.ok(r.html().includes('Classement repris'));assert.equal(r.run('draftCfg().formula'),'ladder');assert.ok(r.html().includes('class="formula-grid"'));assert.ok(!r.html().includes('Configurer les poules'));assert.equal(r.run('JSON.stringify(data.events[0].tournaments[0])'),before);});
test('Bonus : saisie directe détail obligatoire et enregistrement des points normaux',async()=>{const r=runtime();open(r,fixture('table',4,2,{scoreMode:'bonus',bonusPoints:3,endMode:'free'}));const id=r.run('E.current(tourney()).matches[0].id');await r.action('quick-result',{match:id});assert.ok(r.node('modal').innerHTML.includes('edit-bonus-a'));r.node('edit-score-a').value='21';r.node('edit-score-b').value='15';r.node('edit-bonus-a').value='6';r.node('edit-bonus-b').value='3';await r.action('save-match',{match:id,resultEntry:'quick'});assert.equal(r.run('E.standings(tourney()).find(x=>x.id===E.current(tourney()).matches[0].a[0]).normalPoints'),15);await r.action('exports');assert.ok(r.node('modal').innerHTML.includes('data-action="export-idoceo"'));});

test('Poules : réglages à côté des formules et effectifs détaillés sans quitter la rubrique',async()=>{
 const r=runtime();r.run("newDraft('badminton');resizeTeams(8);draft.step=4;render()");await r.action('formula-choice',{id:'pools'});assert.ok(r.html().includes('Répartition en poules'));assert.ok(r.html().includes('class="formula-grid"'));
 await r.action('pool-proposal',{id:'2'});await r.action('pool-settings');assert.ok(r.node('modal').innerHTML.includes('data-pool-index="0"'));await r.action('close');assert.equal(r.run('draft.step'),4);assert.deepEqual(plain(r.run('draftCfg().poolSizes')),[4,4]);await next(r);assert.equal(r.run('draft.step'),6);
});

test('Accueil et demi-terrain : mot complet et un seul couloir',async()=>{const r=runtime();assert.ok(r.html().includes('<span class="activity-word">personnalisée</span>'));const svg=r.run("courtDrawing('badminton-half')");assert.ok(svg.includes('M50 5v90M5 18h90'));assert.ok(!svg.includes('M5 82h90'));});
test('Formules : montées et descentes dans la famille Progression et niveaux',async()=>{const r=runtime();r.run("newDraft('badminton');draft.mode='existing';draft.step=4;render()");assert.ok(r.html().includes('data-id="2"'));await r.action('formula-page',{id:'1'});for(const id of ['poolladder','levelsladder'])assert.ok(r.html().includes('data-action="formula-choice" data-id="'+id+'"'));await r.action('formula-choice',{id:'levelsladder'});assert.ok(r.html().includes('Premier ↑'));assert.equal(r.run('draftTournament().config.formula'),'levelsladder');});
test('Séance suivante : choix de formule avant poules, montée automatique puis sauvegarde',async()=>{const r=runtime(),e=fixture('badminton',9,3,{formula:'levelsladder',poolCount:3,poolSizes:[3,3,3]});open(r,e);r.run("while(!tourney().completed){for(const m of E.current(tourney()).matches){m.scoreA=21;m.scoreB=10;E.finishMatch(tourney(),m,'manual',0,false)}E.advance(tourney())}save();render()");const source=r.run('JSON.stringify(tourney())'),id=r.run('event().id'),expected=plain(r.run('E.promotionPlan(tourney()).groups.map(g=>g.ids.map(id=>E.team(tourney(),id).name))'));await r.action('seed-event',{id});assert.ok(r.html().includes('Choisir la formule'));assert.ok(!r.html().includes('Configurer les poules'));await r.action('formula-choice',{id:'levelsladder'});await r.action('pool-settings');assert.ok(r.node('modal').innerHTML.includes('Poules générées pour la nouvelle séance'));await r.action('close');assert.deepEqual(plain(r.run('draftTournament().engine.groups.map(g=>g.ids.map(id=>E.team(draftTournament(),id)?.name))')),expected);await next(r);await r.action('create');assert.deepEqual(plain(r.run('tourney().engine.groups.map(g=>g.ids.map(id=>E.team(tourney(),id).name))')),expected);assert.equal(r.run('JSON.stringify(data.events[0].tournaments[0])'),source);assert.equal(r.run('validData(JSON.parse(JSON.stringify(data)))'),true);});

test('Score collectif : les grands chiffres ouvrent une saisie directe, même après le chrono',async()=>{
 const r=runtime();open(r,fixture('handball',6,3,{endMode:'score'}));
 assert.equal((r.html().match(/class="score-button"/g)??[]).length,6);assert.ok(!r.html().includes('data-action="finish-all"'));
 const id=r.run('E.current(tourney()).matches[0].id');await r.action('quick-result',{match:id,side:'b'});assert.ok(r.node('modal').innerHTML.includes('Enregistrer le score'));
 await submitMatch(r,id,21,18);assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),21);assert.equal(r.run('E.current(tourney()).matches[0].status'),'done');assert.ok(r.html().includes('Corriger'));
 const timed=runtime();open(timed,fixture('handball',4,2,{duration:15}));timed.run('E.startAll(tourney(),1000);E.tick(tourney(),16000);render()');assert.ok(timed.html().includes('SCORES À RENSEIGNER'));
 const mid=timed.run('E.current(tourney()).matches[0].id');await timed.action('finish-match',{match:mid});await submitMatch(timed,mid,15,11);assert.equal(timed.run('E.current(tourney()).matches[1].status'),'awaiting_score');
});

test('Corriger : focus et sélection du chiffre existant sans effacement préalable',async()=>{
 const r=runtime();open(r,fixture('handball',4,2));const focus=[];r.node('edit-score-b').focus=()=>focus.push('focus');r.node('edit-score-b').select=()=>focus.push('select');
 const id=r.run('E.current(tourney()).matches[0].id');await r.action('edit-match',{match:id,side:'b'});assert.deepEqual(focus,['focus','select']);
 let selected=false;r.listeners.get('focusin')({target:{matches:s=>s==='input[type=number]',select:()=>selected=true}});assert.ok(selected);
});

test('Formules : détails explicatifs et première rotation préparée avant création',async()=>{
 const r=runtime();r.run("newDraft('handball');draft.mode='existing';draft.step=4;render()");assert.ok(r.html().includes('Comprendre avec un schéma'));
 await r.action('formula-help',{id:'poolfinal'});assert.ok(r.node('modal').innerHTML.includes('rencontres complémentaires'));await r.action('close');
 r.run('draft.step=6;render()');await r.action('opening-settings');assert.ok(r.node('modal').innerHTML.includes('data-field="chooseOpening"'));await r.change({dataset:{field:'chooseOpening'},type:'checkbox',checked:true});
 assert.ok(r.node('modal').innerHTML.includes('data-transfer-target="opening"'));assert.ok(r.run('draftCfg().openingPairs.length>0'));
 await r.action('create');assert.equal(r.run('tourney().config.chooseOpening'),true);
});

test('Archives : plus de cent tournois conservés, recherche et navigation jusqu’au plus ancien',async()=>{
 const e=fixture('handball',2,1),events=Array.from({length:137},(_,i)=>({...structuredClone(e),id:'archive-'+i,title:'Séance '+String(i).padStart(3,'0'),createdAt:i*86400000}));
 const r=runtime(JSON.stringify({schema:1,updatedAt:0,revision:0,events,activeId:events[0].id}));assert.equal(r.run('data.events.length'),137);
 await r.action('archive');assert.equal((r.node('modal').innerHTML.match(/class="archive-item"/g)??[]).length,8);assert.ok(r.node('modal').innerHTML.includes('Séance 136'));
 r.run('archiveQuery="Séance 000";archiveModal()');assert.ok(r.node('modal').innerHTML.includes('Séance 000'));assert.ok(!r.node('modal').innerHTML.includes('Séance 136'));
 r.run('archiveQuery="";archivePage=17;archiveModal()');assert.ok(r.node('modal').innerHTML.includes('Séance 000'));await r.action('open-event',{id:'archive-0'});assert.equal(r.run('event().title'),'Séance 000');
});

test('À la mêlée : parcours dédié, trois noms par côté et classement en points personnels',async()=>{
 const r=runtime();await r.action('pick-activity',{id:'custom'});assert.ok(r.node('modal').innerHTML.includes('Rotation individuelle'));await r.action('new-melee');
 assert.equal(r.run('draftCfg().formula'),'melee');assert.equal(r.run('draftCfg().playersPerSide'),3);assert.equal(r.run('draftCfg().drawPoints'),2);
 r.run('resizeTeams(14);draftCfg().courtCount=2;draft.step=4;render()');assert.ok(r.html().includes('points personnels'));await r.action('create');
 assert.equal((r.html().match(/class="melee-player"/g)??[]).length,24);const id=r.run('E.current(tourney()).matches[0].id');await r.action('quick-result',{match:id});await submitMatch(r,id,4,2);
 await r.action('rank');assert.ok(r.html().includes('Points personnels'));assert.ok(r.html().includes('victoire 3 · nul 2 · défaite 1'));assert.ok(r.html().includes('class="standing-total">3'));assert.ok(!r.html().includes('Classement : victoires, points marqués, points bonus.'));
});

test('Championnat de raquettes : classement provisoire unique et victoires prioritaires',async()=>{
 const r=runtime();open(r,fixture('badminton',8,4,{formula:'rr',scoreMode:'bonus',bonusPoints:3}));await r.action('rank');
 assert.match(r.html(),/Classement provisoire/);assert.doesNotMatch(r.html(),/data-pool-boards/);
 assert.match(r.html(),/standing-points"><b>0<.b><small>victoires/);
 await r.action('ranking-details');assert.match(r.node('modal').innerHTML,/Points normaux/);assert.match(r.node('modal').innerHTML,/Points bonus/);
});

test('Audio : annonces en fichiers média locaux et choix de sortie AirPlay',async()=>{
 const r=runtime();open(r,fixture('handball',4,2));const player=r.node('announcements'),played=[];Object.assign(player,{dataset:{},play:async()=>played.push(player.src),pause(){}});
 await r.action('test-sound',{id:'start'});assert.equal(played.at(-1),'./audio/start.mp3');assert.equal(r.spoken.length,0);
 await r.action('test-sound',{id:'end'});assert.equal(played.at(-1),'./audio/end.mp3');
 let picker=false;player.webkitShowPlaybackTargetPicker=()=>picker=true;await r.action('audio-route');assert.ok(picker);
 await r.action('settings');await r.action('settings-page',{id:'audio'});assert.ok(r.node('modal').innerHTML.includes('Sortie AirPlay'));assert.ok(r.node('modal').innerHTML.includes('Importer une voix de départ'));
});

test('Application installée : les gestes de zoom sont bloqués sans bloquer le défilement simple',()=>{
 const r=runtime();r.ctx.navigator.standalone=true;let prevented=0;
 r.listeners.get('gesturestart')({preventDefault:()=>prevented++});r.listeners.get('touchmove')({touches:[{},{}],preventDefault:()=>prevented++});
 r.listeners.get('touchmove')({touches:[{}],preventDefault:()=>prevented++});assert.equal(prevented,2);
 r.listeners.get('dblclick')({target:{closest:()=>null},preventDefault:()=>prevented++});assert.equal(prevented,3);
});

test('Saisie numérique : effectif conservé dès la frappe avant de changer d’étape',async()=>{
 const r=runtime();r.run("newDraft('handball');draft.mode='existing';draft.step=2;render()");r.input({type:'number',dataset:{field:'teamCount'},value:'8'});assert.equal(r.run('draft.count'),8);await next(r);assert.equal(r.run('draft.teams.length'),8);
});

test('À la mêlée : proposition selon six joueurs actifs par terrain et modèles 5/7 rotations',async()=>{
 const r=runtime();await r.action('new-melee');await r.change({dataset:{field:'courtCount'},value:'2'});await r.change({dataset:{field:'teamCount'},value:'14'});assert.equal(r.run('draftCfg().roundCount'),7);
 await r.change({dataset:{field:'studentCount'},value:'14'});await r.action('roster-mode',{id:'auto'});assert.equal(r.run('proposals()[0].activeCourts'),2);assert.equal(r.run('proposals()[0].minimum'),7);await r.action('proposal',{id:'14'});assert.equal(r.run('draft.teams.length'),14);
 await r.change({dataset:{field:'roundCount'},value:'9'});await r.change({dataset:{field:'teamCount'},value:'16'});assert.equal(r.run('draftCfg().roundCount'),9);
});

test('Une restriction audio ne bloque jamais le départ des matchs',async()=>{
 const r=runtime();open(r,fixture('handball',4,2));const player=r.node('announcements');Object.assign(player,{dataset:{},play:async()=>{throw Error('NotAllowedError')},pause(){}});
 await r.action('start');assert.ok(r.run('E.current(tourney()).matches.every(m=>m.status==="live")'));
});

test('Poules : quatre classements regroupent les vingt équipes, sans général dupliqué',async()=>{
 const r=runtime();open(r,fixture('football',20,3,{formula:'pools',poolCount:4}));await r.action('rank');
 assert.equal((r.html().match(/class="pool-board"/g)??[]).length,4);assert.equal((r.html().match(/class="rank-number"/g)??[]).length,20);
 assert.ok(!r.html().includes('Classement provisoire'));assert.ok(!r.html().includes('leader-card'));assert.ok(!r.html().includes('data-action="ranking-page"'));
 await r.action('ranking-details',{group:'2'});assert.ok(r.node('modal').innerHTML.includes('Poule C'));assert.ok(r.node('modal').innerHTML.includes('<th>D</th>'));
 await r.action('ranking-mode',{id:'general'});assert.equal((r.html().match(/class="standing-row/g)??[]).length,20);
});
test('Grand effectif : 64 noms accessibles directement, sans pages intermédiaires',()=>{
 const r=runtime();r.run("newDraft('handball');resizeTeams(64);draft.step=3;render()");assert.equal((r.html().match(/data-team-name=/g)??[]).length,64);assert.ok(!r.html().includes('data-action="team-page"'));
});
test('Points : chaque score possède son groupe +1 et − et la saisie directe est conservée',async()=>{
 const r=runtime();open(r,fixture('volley',6,3,{endMode:'free'}));assert.equal((r.html().match(/class="score-controls"/g)??[]).length,6);assert.equal((r.html().match(/class="score-button"/g)??[]).length,6);
 const id=r.run('E.current(tourney()).matches[0].id');await r.action('score',{match:id,side:'a',delta:'1'});await r.action('score',{match:id,side:'a',delta:'1'});await r.action('score',{match:id,side:'a',delta:'-1'});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),1);
 await r.action('quick-result',{match:id});assert.ok(r.node('modal').innerHTML.includes('Enregistrer le score'));
});

test('Signature établissement et navigation en quatre rubriques avec validation des sauts',async()=>{
 const r=runtime();assert.ok(r.html().includes('Créé par L. RIGAUX · Le Bon Sauveur'));await r.action('pick-activity',{id:'handball'});
 await r.action('wizard-jump',{id:'6'});assert.equal(r.run('draft.step'),1);
 await next(r);assert.ok(r.html().includes('data-team-name="0"'));await next(r);await next(r);assert.equal(r.run('draft.step'),6);
 await r.action('wizard-jump',{id:'2'});await r.action('roster-mode',{id:'auto'});await assert.rejects(r.action('wizard-jump',{id:'6'}),/répartition/);assert.equal(r.run('draft.step'),2);
});
test('Score et déplacement sont deux actions distinctes, sans terrain occupé proposé',async()=>{
 const r=runtime();open(r,fixture('handball',4,3,{endMode:'free'}));const m=r.run('E.current(tourney()).matches[0]'),free=r.run('tourney().courts.find(c=>!E.current(tourney()).matches.some(m=>m.courtId===c.id)).id');
 await r.action('quick-result',{match:m.id});assert.ok(r.node('modal').innerHTML.includes('score final rapporté'));assert.ok(!r.node('modal').innerHTML.includes('moveCourt'));assert.ok(!r.node('modal').innerHTML.includes('Déplacer'));
 await r.action('close');await r.action('score',{match:m.id,side:'a',delta:'2'});await r.action('move-match',{match:m.id});const html=r.node('modal').innerHTML;assert.equal((html.match(/data-action="move-match-to"/g)??[]).length,1);assert.ok(html.includes('data-court="'+free+'"'));
 await r.action('move-match-to',{match:m.id,court:free});assert.equal(r.run('findMatch("'+m.id+'").courtId'),free);assert.equal(r.run('findMatch("'+m.id+'").scoreA'),2);assert.equal(r.node('modal').open,false);
});

test('Listes raquettes : sauvegarde autonome, reprise dans l’autre activité et conservation après suppression du tournoi',async()=>{
 const r=runtime();await r.action('pick-activity',{id:'badminton'});await next(r);r.ctx.pupils=X.participantsFromRows([['Nom et prénom'],['Inès Martin'],['Léo Durand'],['Lou Roy'],['Adam Diallo']]);r.run('applyParticipants(pupils)');
 await r.action('roster-save');r.node('roster-title').value='3e Gaudi';await r.action('roster-store');const list=r.run('data.rosters[0].id');assert.equal(r.run('data.rosters.length'),1);
 const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));await restored.action('class-call',{id:list,sport:'table'});await restored.action('class-apply');await next(restored);assert.equal(restored.run('draftCfg().sport'),'table');assert.equal(restored.run('draft.count'),4);assert.equal(restored.run('draft.teams[0].name'),'Inès Martin');
 await next(restored);await next(restored);await restored.action('create');assert.equal(restored.run('data.rosters.length'),1);assert.equal(restored.run('tourney().config.rosterId'),list);restored.run('data.events=[];save();render()');await restored.action('roster-library');assert.ok(restored.node('modal').innerHTML.includes('3e Gaudi'));
});
for(const formula of G.FORMULAS)test('Composition nominative enregistrée en '+formula,async()=>{
 const r=runtime();r.run("newDraft('badminton');resizeTeams(8);draft.step=4;render()");await r.action('formula-choice',{id:formula});await r.action('pool-proposal',{id:'2'});const before=r.run('JSON.stringify(draftCfg().poolAssignments)');await r.action('pool-settings');
 const id=r.run('poolEditor.assignments[0][0]');assert.ok(r.node('modal').innerHTML.includes('data-pool-player="'+id+'"'));await r.action('pool-select',{id});await r.action('pool-place',{id:'1'});assert.deepEqual(plain(r.run('poolEditor.sizes')),[3,5]);assert.equal(r.run('JSON.stringify(draftCfg().poolAssignments)'),before);
 await r.action('pool-save');assert.deepEqual(plain(r.run('draftTournament().engine.groups.map(g=>g.ids.length)')),[3,5]);r.ctx.selected=id;assert.ok(r.run('draftTournament().engine.groups[1].ids.includes(selected)'));
 await r.action('pool-settings');const second=r.run('poolEditor.assignments[0][0]');await r.action('pool-select',{id:second});await r.action('pool-place',{id:'1'});await r.action('close');assert.deepEqual(plain(r.run('draftCfg().poolSizes')),[3,5]);
});
for(const sport of ['badminton','table'])for(const formula of G.FORMULAS)test('Classement local uniquement : '+sport+' '+formula,async()=>{
 const r=runtime(),e=fixture(sport,8,4,{formula,poolCount:2,poolSizes:[4,4],scoreMode:'bonus',bonusPoints:3});open(r,e);await r.action('rank');
 for(const completed of [false,true]){r.ctx.complete=completed;r.run('tourney().completed=complete;rankingMode="general";render()');assert.ok(r.html().includes('Classements par poule'));assert.ok(!r.html().includes('data-overall-ranking'));assert.ok(!r.html().includes('data-id="general"'));assert.ok(!r.html().includes('sera disponible à la fin'));}
 const sheet=r.run('sheets(tourney())[4]');assert.equal(sheet.name,'Classements par poule');assert.equal(sheet.rows[0][2],'Rang dans la poule');await r.action('ranking-details');assert.equal((r.node('modal').innerHTML.match(/class="pool-result-detail"/g)??[]).length,2);
});
test('Reprise par poule : conserver, promouvoir, puis ajuster les élèves sans modifier le tournoi source',async()=>{
 const r=runtime(),e=fixture('table',9,3,{formula:'pools',poolCount:3,poolSizes:[3,3,3]});open(r,e);r.run("while(!tourney().completed){for(const m of E.current(tourney()).matches){m.scoreA=21;m.scoreB=10;E.finishMatch(tourney(),m,'manual',0,false)}E.advance(tourney())}save()");
 const id=r.run('event().id'),source=r.run('JSON.stringify(tourney())'),expected=plain(r.run('E.promotionPlan(tourney()).groups.map(g=>g.ids.map(id=>E.team(tourney(),id).name))'));await r.action('session-options',{id});assert.ok(r.node('modal').innerHTML.includes('Montées / descentes par poule'));await r.action('promote-event',{id});
 assert.deepEqual(plain(r.run('draftTournament().engine.groups.map(g=>g.ids.map(id=>E.team(draftTournament(),id).name))')),expected);await r.action('pool-settings');assert.ok(r.node('modal').innerHTML.includes('résultats de chaque poule uniquement')||r.node('modal').innerHTML.includes('Résultats de chaque poule uniquement'));await r.action('close');assert.equal(r.run('JSON.stringify(data.events[0].tournaments[0])'),source);
});
test('Départs décalés : file commune et proposition directe sur le terrain libéré',async()=>{
 const r=runtime(),e=fixture('handball',20,8,{endMode:'free',sync:'independent'});open(r,e);await r.action('start');const target=r.run('tourney().courts[7].id');r.ctx.target=target;r.run("const match=E.courtMatch(tourney(),target);match.scoreA=5;match.scoreB=2;E.finishMatch(tourney(),match,'manual',0,false);render()");
 assert.ok(r.html().includes('class="waiting-panel"'));assert.ok(!r.html().includes('data-next-court='));assert.ok(!r.html().includes('PROCHAINE ROTATION'));
 assert.ok(r.html().includes('data-court-suggestion="'+target+'"'));assert.ok(r.html().includes('▶ Démarrer ce match'));
 const candidate=r.run('E.courtSuggestions(tourney()).get(target).match.id');await r.action('queue-start',{match:candidate,court:target});assert.equal(r.run('E.courtMatch(tourney(),target).id'),candidate);assert.ok(!r.html().includes('data-court-suggestion="'+target+'"'));
 const timed=runtime();open(timed,fixture('handball',6,3,{endMode:'time',sync:'common'}));assert.ok(timed.html().includes('PROCHAINE ROTATION'));assert.ok(!timed.html().includes('class="waiting-panel"'));
});

test('Sauvegarde : les listes seules sont restaurées, sans écraser les élèves déjà conservés',async()=>{
 const r=runtime();r.ctx.lists=[{id:'classe-1',title:'3e Test',players:[{id:'a',fullName:'Alice'},{id:'b',fullName:'Benoît'}],updatedAt:1}];r.run('data.rosters=structuredClone(lists)');
 r.ctx.backup={schema:1,events:[],activeId:null,rosters:[{id:'classe-1',title:'3e Test',players:[{id:'a',fullName:'Alice corrigée'},{id:'c',fullName:'Camille'}],updatedAt:2}]};await r.run('restoreFile({size:300,text:async()=>JSON.stringify(backup)})');assert.equal(r.run('data.rosters.length'),1);assert.equal(r.run('data.rosters[0].players.length'),3);assert.equal(r.run('data.rosters[0].players[0].fullName'),'Alice corrigée');
});
test('Liste conservée : accès direct aux poules de la dernière séance',async()=>{
 const r=runtime();r.run("newDraft('table');draft.step=4;draftCfg().formula='pools';draftCfg().poolCount=2;draftCfg().poolSizes=[3,3]");await r.action('create');await r.action('home');await r.action('roster-library');assert.ok(r.node('modal').innerHTML.includes('Reprendre les poules'));assert.ok(!r.node('modal').innerHTML.includes('data-action="promote-event"'));
});

test('Départs indépendants : reprendre une pause ne démarre pas les terrains encore en attente',async()=>{
 const r=runtime();open(r,fixture('table',8,3,{endMode:'time',sync:'independent'}));const ids=plain(r.run('E.current(tourney()).matches.map(m=>m.id)'));await r.action('start-match',{match:ids[0]});await r.action('pause');assert.ok(r.html().includes('data-action="resume-paused"'));assert.ok(r.html().includes('▶ Reprendre'));await r.action('resume-paused');
 r.ctx.first=ids[0];assert.equal(r.run('findMatch(first).status'),'live');assert.equal(r.run('E.current(tourney()).matches.filter(m=>m.status==="scheduled").length'),2);
});

test('Effectif modifié après une reprise : anciennes promotions écartées, poules ajustables sans élève fantôme',async()=>{
 const r=runtime(),e=fixture('table',9,3,{formula:'levelsladder',poolCount:3,poolSizes:[3,3,3]});open(r,e);r.run("while(!tourney().completed){for(const m of E.current(tourney()).matches){m.scoreA=21;m.scoreB=10;E.finishMatch(tourney(),m,'manual',0,false)}E.advance(tourney())}");await r.action('seed-event',{id:e.id});await r.change({dataset:{field:'teamCount'},value:'8'});assert.equal(r.run('draft.promotedPools'),undefined);await r.action('pool-settings');assert.equal((r.node('modal').innerHTML.match(/data-pool-player=/g)??[]).length,8);await r.action('pool-save');assert.equal(r.run('draftTournament().teams.length'),8);
});

for(const sport of ['badminton','table','handball','football'])for(const formula of G.FORMULAS)test(`Composition tactile : ${sport} / ${formula}, destination directe et sauvegarde`,async()=>{
 const r=runtime();r.ctx.matchMedia=()=>({matches:false});r.run(`newDraft('${sport}');resizeTeams(8);draft.step=4;render()`);
 await r.action('formula-choice',{id:formula});await r.action('pool-proposal',{id:'2'});await r.action('pool-settings');
 const id=r.run('poolEditor.assignments[0][0]');assert.ok(r.node('modal').open);assert.equal((r.node('modal').innerHTML.match(/data-transfer="pool"/g)??[]).length,8);
 assert.ok(!r.node('modal').innerHTML.includes('draggable="true"'));assert.ok(r.node('modal').innerHTML.includes('data-drop-pool='));
 await r.change({dataset:{poolDestination:id},value:'1'});assert.deepEqual(plain(r.run('poolEditor.sizes')),[3,5]);assert.equal(r.run('poolEditor.source'),'manual');
 await r.action('pool-save');r.ctx.movedId=id;assert.ok(r.run('draftTournament().engine.groups[1].ids.includes(movedId)'));
 await r.action('pool-settings');assert.deepEqual(plain(r.run('poolEditor.sizes')),[3,5]);await r.change({dataset:{poolDestination:id},value:'0'});await r.action('close');
 assert.deepEqual(plain(r.run('draftCfg().poolSizes')),[3,5]);
});
test('Composition au pointeur : le glisser-déposer reste disponible avec une souris',async()=>{
 const r=runtime();r.ctx.matchMedia=()=>({matches:true});r.run("newDraft('handball');resizeTeams(8);draft.step=4;draftCfg().formula='pools';render()");await r.action('pool-settings');assert.ok(r.node('modal').innerHTML.includes('data-transfer="pool"'));
});

test('Fenêtre de poules : mise en page dédiée conservée après un déplacement et retirée des autres fenêtres',async()=>{
 const r=runtime(),layouts=[];r.node('modal').classList.toggle=(name,on)=>layouts.push([name,on]);r.run("newDraft('handball');draft.step=4;draftCfg().formula='pools';render()");await r.action('pool-settings');assert.deepEqual(layouts.at(-1),['pool-editor-dialog',true]);
 const id=r.run('poolEditor.assignments[0][0]');await r.change({dataset:{poolDestination:id},value:'1'});assert.deepEqual(layouts.at(-1),['pool-editor-dialog',true]);
 await r.action('close');await r.action('formula-help',{id:'pools'});assert.deepEqual(layouts.at(-1),['pool-editor-dialog',false]);
});

test('Glisser une carte : poules, groupes et première rotation sans doublon',async()=>{
 const r=runtime();r.run("newDraft('badminton');resizeTeams(8);draft.step=4;draftCfg().formula='pools';poolSettings()");r.run("transferAssignment('pool',poolEditor.assignments[0][0],1)");assert.deepEqual(plain(r.run('poolEditor.sizes')),[3,5]);
 await r.action('close');r.run("draft.step=6;draftCfg().chooseOpening=true;openingSettings()");const before=plain(r.run('draftCfg().openingPairs'));
 r.ctx.dragId=before[0].a;r.ctx.oldId=before[1].b;r.run("transferAssignment('opening',dragId,'1:b')");assert.equal(r.run('draftCfg().openingPairs[1].b'),before[0].a);assert.equal(r.run('draftCfg().openingPairs[0].a'),before[1].b);
 const all=plain(r.run('draftCfg().openingPairs.flatMap(p=>[p.a,p.b])'));assert.equal(new Set(all).size,all.length);
});

test('Poules : choix aller-retour recalcule le programme et peut revenir à aller simple',async()=>{
 const r=runtime();r.run("newDraft('badminton');resizeTeams(8);draft.step=4;draftCfg().formula='pools';draftCfg().poolCount=2;draftCfg().poolSizes=[4,4];render()");assert.ok(r.html().includes('Aller-retour'));const n=r.run('E.allMatches(draftTournament()).length');await r.action('pool-legs',{id:'2'});assert.equal(r.run('E.allMatches(draftTournament()).length'),n*2);assert.ok(r.html().includes('6 matchs chacun'));await r.action('pool-legs',{id:'1'});assert.equal(r.run('E.allMatches(draftTournament()).length'),n);
});
test('Dernière rotation : fin du tournoi ouvre le classement sans quitter la projection',async()=>{
 const r=runtime();open(r,fixture('handball',4,2,{formula:'rr'}));r.run("projection=true;while(tourney().roundIndex<tourney().rotations.length-1){for(const m of E.current(tourney()).matches){m.scoreA=3;m.scoreB=1;E.finishMatch(tourney(),m,'manual',0,false)}E.advance(tourney())}for(const m of E.current(tourney()).matches){m.scoreA=3;m.scoreB=1;E.finishMatch(tourney(),m,'manual',0,false)}render()");assert.ok(r.html().includes('Fin du tournoi'));await r.action('advance');assert.equal(r.run('tab'),'rank');assert.equal(r.run('projection'),true);assert.ok(r.html().includes('Classement final'));
});
test('Fin de poules : proposer la phase finale au lieu de terminer prématurément',()=>{
 const r=runtime();open(r,fixture('handball',8,4,{formula:'poolfinal',poolCount:2}));r.run("while(tourney().roundIndex<tourney().rotations.length-1){for(const m of E.current(tourney()).matches){m.scoreA=3;m.scoreB=1;E.finishMatch(tourney(),m,'manual',0,false)}E.advance(tourney())}for(const m of E.current(tourney()).matches){m.scoreA=3;m.scoreB=1;E.finishMatch(tourney(),m,'manual',0,false)}render()");assert.ok(r.html().includes('Rotation suivante'));assert.ok(!r.html().includes('Fin du tournoi'));
});

test('Glisser tactile : la destination au relâchement prime sur le dernier mouvement',async()=>{
 const r=runtime();r.run("newDraft('handball');draft.step=4;draftCfg().formula='pools';poolSettings()");const id=r.run('poolEditor.assignments[0][0]'),classes={add(){},remove(){}};
 const ghost={removeAttribute(){},setAttribute(){},classList:classes,style:{},remove(){}},card={dataset:{transfer:'pool',transferId:id},classList:classes,setPointerCapture(){},cloneNode:()=>ghost};
 const zones=[0,1].map(i=>({dataset:{dropPool:String(i)},classList:classes,closest(){return this}}));let zone=zones[0];r.ctx.document.elementFromPoint=()=>zone;r.node('modal').appendChild=()=>{};
 r.listeners.get('pointerdown')({target:{closest:()=>card},pointerId:3,pointerType:'touch',button:0,clientX:10,clientY:10,isPrimary:true});
 r.listeners.get('pointermove')({pointerId:3,clientX:30,clientY:30,preventDefault(){}});zone=zones[1];r.listeners.get('pointerup')({pointerId:3,clientX:200,clientY:30});
 assert.deepEqual(plain(r.run('poolEditor.sizes')),[2,4]);r.ctx.dragged=id;assert.ok(r.run('poolEditor.assignments[1].includes(dragged)'));
});

test('Exports : seuls iDoceo XLSX/CSV, PDF et sauvegarde restent proposés',async()=>{const r=runtime();open(r,fixture('handball',4,2));await r.action('exports');const html=r.node('modal').innerHTML;for(const action of ['export-idoceo','export-idoceo-csv','export-pdf','backup'])assert.ok(html.includes('data-action="'+action+'"'));for(const action of ['export-xlsx','export-csv'])assert.ok(!html.includes('data-action="'+action+'"'));});

test('Restauration explicite : les deux copies importées remplacent les copies locales plus récentes',async()=>{const a=fixture('handball',4,2),b=fixture('table',4,2);a.savedAt=b.savedAt=100000;const local={schema:1,events:[a,b],activeId:a.id,updatedAt:100000,revision:1};const r=runtime(JSON.stringify(local));const imported={...local,updatedAt:1,events:[{...a,title:'Handball choisi',savedAt:1},{...b,title:'Raquettes choisies',savedAt:1}]};r.ctx.file={size:500,text:async()=>JSON.stringify(imported)};const pending=r.run('restoreFile(file)');await new Promise(resolve=>setImmediate(resolve));await r.action('confirm-accept');await new Promise(resolve=>setImmediate(resolve));await r.action('confirm-accept');await pending;assert.deepEqual(plain(r.run('data.events.map(x=>x.title)')),['Handball choisi','Raquettes choisies']);});

test('Sauvegardes invalides : scores négatifs et moteur absent sont refusés',()=>{const r=runtime(),x=JSON.parse(snapshot(fixture('table',4,2)));r.ctx.invalid=x;r.run('invalid.events[0].tournaments[0].rotations[0].matches[0].scoreA=-1');assert.equal(r.run('validData(invalid)'),false);r.run('invalid.events[0].tournaments[0].rotations[0].matches[0].scoreA=0;delete invalid.events[0].tournaments[0].engine');assert.equal(r.run('validData(invalid)'),false);});
test('Restauration explicite : un tournoi supprimé revient après choix du fichier',async()=>{const e=fixture('table',4,2),r=runtime(JSON.stringify({schema:1,events:[],deleted:{[e.id]:Date.now()},activeId:null,updatedAt:Date.now(),revision:1}));r.ctx.file={size:500,text:async()=>snapshot(e)};await r.run('restoreFile(file)');assert.equal(r.run('data.events.length'),1);assert.equal(r.run('data.events[0].id'),e.id);});

test('Saisie en direct : aucun raccourci de saisie finale et validation sans formulaire',async()=>{
 const r=runtime();open(r,fixture('table',4,2,{scoreEntry:'live',endMode:'free'}));await r.action('start');
 const id=r.run('E.current(tourney()).matches[0].id');assert.ok(r.html().includes('data-action="score"'));assert.ok(!r.html().includes('data-action="quick-result"'));await r.action('score',{match:id,side:'a',delta:'3'});await r.action('finish-match',{match:id});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),3);assert.equal(r.run('E.current(tourney()).matches[0].status'),'done');
});
test('Saisie finale : aucun bouton de point et aucun résultat inventé',async()=>{
 const r=runtime();open(r,fixture('table',4,2,{scoreEntry:'final',endMode:'free'}));await r.action('start');assert.ok(!r.html().includes('data-action="score"'));assert.ok(r.html().includes('data-action="quick-result"'));const id=r.run('E.current(tourney()).matches[0].id');await r.action('quick-result',{match:id});await submitMatch(r,id,11,7);assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),11);
});
test('File des rencontres : uniquement les suggestions réellement disponibles',async()=>{
 const r=runtime();open(r,fixture('table',8,4,{endMode:'free',sync:'independent'}));await r.action('start');assert.equal(r.run('queueFrontier(tourney()).length'),0);assert.ok(!r.html().includes('class="waiting-match'));r.run("const m=E.current(tourney()).matches[0];m.scoreA=11;m.scoreB=7;E.finishMatch(tourney(),m);render()");assert.ok(r.run('queueFrontier(tourney()).every(x=>x.ready&&x.courts.length>0)'));
});
test('Raquettes : tableau général accessible et futurs qualifiés non inventés',async()=>{
 const r=runtime();open(r,fixture('table',8,4,{formula:'knockout'}));assert.ok(r.html().includes('data-action="bracket"'));await r.action('bracket');assert.ok(r.html().includes('bracket-canvas'));assert.ok(r.html().includes('Vainqueur W1'));assert.ok(r.html().includes('Finale'));
});

test('Réglages : choix conservé sans changement du score ou des identités',async()=>{const r=runtime();open(r,fixture('table',4,2));const before=r.run('JSON.stringify(tourney().teams)');await r.action('settings');assert.ok(r.node('modal').innerHTML.includes('Saisie des scores'));await r.action('live-score-entry',{id:'final'});assert.equal(r.run('tourney().config.scoreEntry'),'final');assert.equal(r.run('JSON.stringify(tourney().teams)'),before);const restored=runtime(r.memory.get('EPS_TOURNOIS_V1'));assert.equal(restored.run('tourney().config.scoreEntry'),'final');});

test('Tableau : ajustement aux dimensions disponibles et agrandissement',()=>{
 const r=runtime(),box={clientWidth:800,clientHeight:400,classList:{toggle(){}}},canvas={style:{width:'1200px',height:'1600px'}};
 r.node('app').querySelector=selector=>selector==='.bracket-scroll'?box:canvas;
 r.run('fitBracket()');assert.equal(canvas.style.transform,'scale(0.2375)');
 r.run('fitBracket(true)');assert.equal(canvas.style.transform,'scale(1)');
});

test('Corriger en direct ne termine pas le match et ne modifie pas son chrono',async()=>{
 const r=runtime();open(r,fixture('table',4,2,{scoreEntry:'live',endMode:'time',autoRotate:true,duration:240,breakSeconds:90,sync:'common'}));await r.action('start');const id=r.run('E.current(tourney()).matches[0].id'),deadline=r.run('E.current(tourney()).clock.deadline');await r.action('edit-match',{match:id});r.node('edit-score-a').value='8';r.node('edit-score-b').value='5';await r.action('save-match',{match:id});assert.equal(r.run('E.current(tourney()).matches[0].status'),'live');assert.equal(r.run('E.current(tourney()).clock.deadline'),deadline);assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),8);assert.ok(r.html().includes('clock-match'));
});
test('Changer de mode pendant le jeu conserve les scores et adapte les commandes',async()=>{
 const r=runtime();open(r,fixture('table',4,2,{scoreEntry:'live',endMode:'time'}));await r.action('start');await r.action('score',{match:r.run('E.current(tourney()).matches[0].id'),side:'a',delta:'5'});await r.action('live-score-entry',{id:'final'});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),5);assert.ok(!r.html().includes('data-action="score"'));await r.action('live-score-entry',{id:'live'});assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),5);assert.ok(r.html().includes('data-action="score"'));
});
test('Tableau double : principal, repêchage, finale et reset sont distincts, sans traits',async()=>{
 const r=runtime();open(r,fixture('table',8,4,{formula:'double'}));await r.action('bracket');for(const text of ['Tableau principal','Repêchage','Grande finale','Finale décisive','Vainqueur','Perdant'])assert.ok(r.html().includes(text)||text==='Finale décisive'&&r.html().includes('Si nécessaire'));assert.ok(!r.html().includes('bracket-lines'));
});

test('Ancien tournoi au temps : reprise automatique depuis le chrono existant sans perte',()=>{
 const e=fixture('handball',6,3,{endMode:'time',sync:'common',scoreEntry:'live'}),t=e.tournaments[0];delete t.config.autoRotate;E.startAll(t,1000);t.rotations[0].matches[0].scoreA=5;const r=runtime(snapshot(e));assert.equal(r.run('tourney().config.autoRotate'),true);assert.equal(r.run('tourney().sequence.deadline'),301000);assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),5);
});

test('Une durée choisie de quatre minutes reste fixée en modifiant le repos',async()=>{const r=runtime();await r.action('pick-activity',{id:'handball'});r.run("updateDurationWheel('duration','minutes',4);updateDraftNumber('breakSeconds',90)");assert.equal(r.run('draftCfg().duration'),240);assert.equal(r.run('draftCfg().breakSeconds'),90);});

for(const endMode of ['score','free','time'])test('Départ indépendant '+endMode+' : résultat accessible en cours et en pause, sans chrono global',async()=>{
 const r=runtime();open(r,fixture('badminton',10,3,{sync:'independent',endMode,scoreEntry:'final',target:4}));const id=r.run('E.current(tourney()).matches[0].id');await r.action('start-match',{match:id});
 let html=r.run('courtCard(tourney(),tourney().courts[0])');assert.ok(html.includes('data-action="quick-result"'));assert.ok(!/data-action="quick-result"[^>]*disabled/.test(html));assert.ok(!r.html().includes('id="main-clock"'));
 await r.action('pause');html=r.run('courtCard(tourney(),tourney().courts[0])');assert.ok(html.includes('▶ Reprendre'));assert.ok(html.includes('data-action="quick-result"'));
 await r.action('quick-result',{match:id});await submitMatch(r,id,4,2);assert.equal(r.run('E.current(tourney()).matches[0].status'),'done');assert.equal(r.run('E.current(tourney()).matches[0].scoreA'),4);
});
test('Joueurs prêts : les rencontres sont visibles avant la libération d’un terrain',async()=>{
 const r=runtime();open(r,fixture('badminton',20,3,{sync:'independent',endMode:'score',scoreEntry:'final'}));await r.action('start');assert.ok(r.run('queueFrontier(tourney()).length')>0);assert.ok(r.run('queueFrontier(tourney()).every(x=>x.ready&&x.courts.length===0)'));assert.ok(r.html().includes('Attente d’un terrain'));assert.ok(!r.html().includes('Remplir les terrains libres'));
});
test('Un seul accès aux paramètres et remplacement du zéro même après un second clic',async()=>{
 const r=runtime();open(r,fixture('handball',6,3,{autoRotate:true}));assert.equal((r.html().match(/data-action="settings"/g)??[]).length,1);const id=r.run('E.current(tourney()).matches[0].id');await r.action('edit-match',{match:id});assert.ok(r.node('modal').innerHTML.includes('type="text" inputmode="numeric"'));let selected=0;const target={value:'0',matches:s=>s==='[data-score-input]',select:()=>selected++};await r.listeners.get('click')({target});assert.equal(selected,1);r.listeners.get('beforeinput')({target,inputType:'insertText',data:'7'});assert.equal(target.value,'');
});
test('Sport collectif : prochaine rotation annoncée et lancée sur le même terrain',async()=>{
 const r=runtime();open(r,fixture('handball',10,3,{sync:'independent',endMode:'free',scoreEntry:'final',keepCourtPlan:true}));await r.action('start');const t=r.run('tourney()');assert.ok(r.html().includes('PROCHAINE ROTATION'));assert.ok(r.html().includes('data-next-court='));const before=E.allMatches(t).map(m=>[m.id,m.courtId]);
 for(const m of E.current(t).matches)E.correctScore(t,m.id,7,3);r.run('render()');
 const entry=E.nextAvailableMatch(t,t.courts[0].id);assert.ok(entry);assert.equal(entry.match.courtId,t.courts[0].id);const id=entry.match.id;await r.action('pull-next',{court:t.courts[0].id});assert.equal(E.courtMatch(t,t.courts[0].id).id,id);assert.deepEqual(E.allMatches(t).map(m=>[m.id,m.courtId]).sort(),before.sort());
});

test('Mêlée à 21 : trois poules de sept, composition conservée au lancement',async()=>{
 const r=runtime();
 await r.action('new-melee');
 r.run('resizeTeams(21);draftCfg().courtCount=3;draft.step=4;render()');
 assert.match(r.html(),/Ajuster les poules et les effectifs/);
 await r.action('pool-proposal',{id:'2'});
 assert.deepEqual(plain(r.run('draftCfg().poolSizes')),[11,10]);
 await r.action('pool-proposal',{id:'3'});
 await r.action('pool-settings');
 r.run('movePoolPlayer(poolEditor.assignments[0][0],1);movePoolPlayer(poolEditor.assignments[1][0],0)');
 await r.action('pool-save');
 const groups=plain(r.run('draftCfg().poolAssignments'));
 await r.action('create');
 const t=r.run('tourney()');
 assert.deepEqual(plain(t.engine.groups.map(g=>g.ids)),groups);
 assert.equal(t.rotations.length,7);
 for(const [i,ids] of groups.entries()){
  assert.equal(ids.length,7);
  for(const id of ids)assert.equal(t.rotations.filter(row=>E.entrants(row.matches[i]).includes(id)).length,6);
 }
});

test('Mes classes : appel et conservation des élèves en mêlée',async()=>{
 const r=runtime();
 r.node('class-name').value='3e Gaudí';
 r.node('class-color').value='#315ae8';
 r.node('class-text').value='Nom;Prénom\n'+Array.from({length:16},(_,i)=>'Nom'+i+';Prénom'+i).join('\n');
 await r.action('class-store');
 const id=r.run('data.rosters[0].id');
 await r.action('class-call',{id,sport:'handball'});
 for(const key of ['0','1','1'])await r.action('class-toggle',{id:key});
 assert.match(r.node('modal').innerHTML,/14 présents/);
 await r.action('class-apply');
 assert.equal(r.run('draft.teams.flatMap(t=>t.members).length'),14);
 r.run('enableMelee()');
 assert.equal(r.run('draft.teams.length'),14);
 assert.equal(r.run('draft.teams.every(t=>t.name.includes("Prénom"))'),true);
 await r.action('create');
 assert.equal(r.run('data.rosters[0].players.length'),16);
 assert.equal(r.run('event().attendance.classId'),id);
});

test('Le classement permet de prolonger un championnat sur la même sauvegarde',async()=>{
 const r=runtime();open(r,fixture('handball',4,2,{formula:'rr',endMode:'free'}));
 r.run('while(!tourney().completed){for(const m of E.current(tourney()).matches)E.correctScore(tourney(),m.id,3,2);E.advance(tourney())}');
 await r.action('rank');assert.match(r.html(),/Continuer le tournoi/);
 await r.action('continue-tournament');assert.match(r.node('modal').innerHTML,/Matchs retour/);
 await r.action('extend-tournament',{id:'return'});
 assert.equal(r.run('E.allMatches(tourney()).length'),12);
 assert.equal(r.run('E.allMatches(tourney()).filter(E.done).length'),6);
 assert.equal(r.run('tab'),'courts');
});

test('Une version prête est proposée, reportable et retrouvée depuis l’accueil',async()=>{
 const r=runtime(),notice=r.node('update-notice');
 notice.dataset={};
 r.run("pendingRelease='tournoi-eps-v250-20261217';updateNotice()");
 assert.match(notice.innerHTML,/Mettre à jour/);
 await r.action('later-update');assert.equal(notice.hidden,true);
 await r.action('check-update');assert.equal(notice.hidden,false);
 await r.action('pick-activity',{id:'handball'});
 assert.equal(r.run('updateBlocked()'),true);
 assert.match(notice.innerHTML,/disabled/);
});
