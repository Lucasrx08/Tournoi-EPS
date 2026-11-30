import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../dist/engine.js';
import {connections} from '../dist/bracket.js';
const positions=t=>{const stages=new Map();for(const m of E.allMatches(t)){if(!stages.has(m.stage))stages.set(m.stage,[]);stages.get(m.stage).push(m);}return [...stages].sort((a,b)=>a[0]-b[0]).map(([,ms],col)=>ms.map((m,j)=>({entry:{m},x:col*282,y:36+j*108})));};
for(const formula of ['knockout','classification','double'])for(const n of [5,8,30])test(`Liaisons ${formula}, ${n} joueurs : résultat, ports et absence de tronc commun`,()=>{
 const t=E.newTournament({sport:'table',formula,courtCount:12,endMode:'free'},E.makeTeams(n));let count=0;
 while(!t.completed){assert.ok(count++<100);for(const m of E.current(t).matches)if(!E.done(m))E.correctScore(t,m.id,count%2?11:4,count%2?4:11);E.advance(t);}
 const cols=positions(t),{links}=connections(cols);assert.ok(links.length>0);
 assert.equal(new Set(links.map(l=>l.path)).size,links.length);
 for(const l of links){const a=l.source.entry.m,b=l.destination.entry.m,side=l.side===0?b.a:b.b;
  assert.ok(l.players.every(id=>side.includes(id)&&E.entrants(a).includes(id)));
  assert.equal(l.y,l.source.y+23+(l.sourceSide+.5)*36);assert.equal(l.w,l.destination.y+23+(l.side+.5)*36);
  const between=E.allMatches(t).filter(m=>m.stage>a.stage&&m.stage<b.stage&&m.status==='done'&&E.entrants(m).some(id=>l.players.includes(id)));assert.equal(between.length,0);
  if(!l.skipped){assert.ok(l.path.includes(' C'));assert.ok(l.z>l.x);}
  else{const points=[...l.path.matchAll(/[-\d.]+/g)].map(x=>Number(x[0]));const [x,y,exit,rail,enter,w,z]=points;assert.equal(x,l.x);assert.equal(y,l.y);assert.ok(exit>x&&exit<x+38);assert.ok(enter<z&&enter>z-38);assert.equal(w,l.w);for(const col of cols)for(const card of col)assert.ok(rail<card.y);}
 }
});

test('Tours exemptés : le trajet passe au-dessus des cartes intermédiaires',()=>{
 const m=(id,a,b)=>({id,a:[a],b:[b],status:'done'}),columns=[
 [{entry:{m:m('A','p1','p2')},x:0,y:36}],
 [{entry:{m:m('B','p3','p4')},x:282,y:36}],
 [{entry:{m:m('C','p1','p3')},x:564,y:36}]
 ];
 const {links}=connections(columns),skip=links.find(l=>l.from==='A');assert.equal(skip.to,'C');assert.ok(skip.skipped);assert.ok(skip.path.includes(' V'));
 const ordinary=links.find(l=>l.from==='B');assert.ok(!ordinary.skipped);assert.ok(ordinary.path.includes(' C'));
});
