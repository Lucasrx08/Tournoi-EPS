import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';

function worker(fail=false){
 const listeners={},calls=[];
 const self={location:new URL('https://example.org/Tournoi-EPS/sw.js'),
  addEventListener:(name,fn)=>listeners[name]=fn,
  skipWaiting:()=>calls.push('activate'),clients:{claim:()=>calls.push('claim')}};
 const caches={
  open:async()=>({addAll:async requests=>{
   for(const request of requests){
    assert.equal(request.cache,'reload');
    assert.ok(existsSync(new URL('../dist/'+new URL(request.url).pathname.slice('/Tournoi-EPS/'.length),import.meta.url)));
   }
   if(fail)throw Error('offline');
   calls.push('ready');
  }}),
  keys:async()=>['tournoi-eps-v247-20261217','tournoi-eps-classes','other'],
  delete:key=>calls.push(key)
 };
 vm.runInNewContext(readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8'),{self,caches,URL,Request});
 return {calls,run:name=>listeners[name]({waitUntil:promise=>promise})};
}
test('Activation après téléchargement complet et nettoyage des seuls anciens fichiers applicatifs',async()=>{
 const w=worker();await w.run('install');await w.run('activate');
 assert.deepEqual(w.calls,['ready','activate','claim','tournoi-eps-v247-20261217']);
});
test('Une coupure pendant la mise à jour conserve la version active',async()=>{
 const w=worker(true);await assert.rejects(w.run('install'),/offline/);assert.deepEqual(w.calls,[]);
});
