'use strict';
const {test,mock}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
mock.timers.enable({apis:['Date'],now:Date.parse('2026-10-09T12:00:00Z')});
const DB=require('../server/database'),{createApp}=require('../server/index'),seed=require('./fixtures/catalog.json');
test('actual SQLite records and private saved builds survive closing and reopening',()=>{
  const file=path.join(os.tmpdir(),'pcparthub-'+crypto.randomUUID()+'.sqlite');let db;
  try{
    db=DB.openDatabase(file,seed);const session=DB.createSession(db),owner=DB.authenticate(db,'Bearer '+session.token);
    const saved=DB.saveBuild(db,owner,{name:'Persistent build',selection:seed.example,bundleId:seed.exampleBundle,quotes:{},notes:'Restart proof'});
    assert.equal(DB.getCatalog(db).parts.length,48);db.close();db=DB.openDatabase(file,seed);
    const same=DB.authenticate(db,'Bearer '+session.token);assert.equal(same,owner);assert.equal(DB.getBuild(db,same,saved.id).notes,'Restart proof');
    assert.equal(DB.listBuilds(db,same).length,1);
  }finally{db?.close();for(const suffix of ['','-wal','-shm'])if(fs.existsSync(file+suffix))fs.unlinkSync(file+suffix);}
});
test('invalid catalog import rolls back and does not change saved builds',()=>{
  const db=DB.openDatabase(':memory:',seed);try{const d=structuredClone(seed);d.parts[0].releaseYear=2000;assert.throws(()=>DB.importCatalog(db,d));assert.equal(DB.getCatalog(db).parts.length,48);}finally{db.close();}
});
test('SQL parameter binding preserves hostile-looking names as plain data',()=>{
  const db=DB.openDatabase(':memory:',seed);try{const session=DB.createSession(db),owner=DB.authenticate(db,'Bearer '+session.token),name="'); DROP TABLE products; --";const b=DB.saveBuild(db,owner,{name,selection:seed.example});assert.equal(b.name,name);assert.equal(DB.getCatalog(db).parts.length,48);}finally{db.close();}
});
test('HTTP API provides catalog, compatibility and optimizer plus isolated build CRUD',async t=>{
  const db=DB.openDatabase(':memory:',seed),server=http.createServer(createApp({db,origins:['https://example.github.io']}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));db.close();});
  const request=async(url,method='GET',body,token,origin)=>{const r=await fetch(base+url,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,headers:r.headers,data:await r.json()};};
  assert.equal((await request('/api/catalog')).data.parts.length,48);
  assert.equal((await request('/api/check','POST',{selection:seed.example,bundleId:seed.exampleBundle})).data.compatible,true);
  assert.equal((await request('/api/optimize','POST',{budgetCents:220000,goal:'value'})).data.build.totalCents,185194);
  assert.equal((await request('/api/builds')).status,401);
  const one=(await request('/api/session','POST',{})).data.token,two=(await request('/api/session','POST',{})).data.token;
  const created=await request('/api/builds','POST',{name:'API build',selection:seed.example,bundleId:seed.exampleBundle,quotes:{},notes:'Saved'},one);
  assert.equal(created.status,201);const id=created.data.id;
  assert.equal((await request('/api/builds','GET',null,one)).data.builds.length,1);
  assert.equal((await request('/api/builds','GET',null,two)).data.builds.length,0);
  assert.equal((await request('/api/builds/'+id,'GET',null,two)).status,404);
  assert.equal((await request('/api/builds/'+id,'DELETE',null,two)).status,404);
  assert.equal((await request('/api/builds/'+id,'PUT',{name:'Updated',selection:seed.example,quotes:{klevv1:15000}},one)).data.name,'Updated');
  assert.equal((await request('/api/builds/'+id,'GET',null,one)).data.quotes.klevv1,15000);
  assert.equal((await request('/api/builds','POST',{name:'Invalid',selection:{cpu:'fake'}},one)).status,400);
  assert.equal((await request('/api/builds','POST',{name:'Invalid',selection:seed.example,bundleId:'mc250'},one)).status,400);
  assert.equal((await request('/api/catalog','GET',null,null,'https://evil.example')).status,403);
  const allowed=await request('/api/catalog','GET',null,null,'https://example.github.io');assert.equal(allowed.status,200);assert.equal(allowed.headers.get('access-control-allow-origin'),'https://example.github.io');
  assert.equal((await request('/api/builds/'+id,'DELETE',null,one)).status,200);
  assert.equal((await request('/api/builds','GET',null,one)).data.builds.length,0);
  assert.equal((await request('/var/pcparthub.sqlite')).status,404);
  assert.equal((await request('/.env')).status,404);
  assert.equal((await request('/server/index.js')).status,404);
  assert.equal((await request('/%2e%2e%2fserver/index.js')).status,404);
  const bad=await fetch(base+'/api/check',{method:'POST',body:'bad'});assert.equal(bad.status,415);
  const tooBig=await fetch(base+'/api/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'x'.repeat(25000)})});assert.equal(tooBig.status,413);
});
