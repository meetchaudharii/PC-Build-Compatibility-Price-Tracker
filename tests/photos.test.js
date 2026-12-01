'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),photos=require('../images'),data=require('../data');
test('local product photos have source credits, correct catalog IDs and complete WebP assets',()=>{
  assert.equal(Object.keys(photos).length,data.parts.length,'Every bundled part should have a photo');
  const covered=new Set();
  for(const [id,p] of Object.entries(photos)){
    const part=data.parts.find(x=>x.id===id);assert.ok(part,'Unknown photo product '+id);covered.add(part.category);
    assert.ok(/^https:\/\//.test(p.sourceUrl)&&/^https:\/\//.test(p.originalUrl));assert.ok(p.credit.trim());
    assert.ok(['product','family'].includes(p.kind));if(p.kind==='family')assert.ok(p.note);
    assert.ok(p.width>=120&&p.height>=120&&p.width<=1200&&p.height<=1200);
    for(const name of [p.src,p.thumb]){
      assert.match(name,/^assets\/products\/[a-z0-9-]+\.webp$/);
      const bytes=fs.readFileSync(path.join(root,name));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
      assert.equal(bytes.readUInt32LE(4)+8,bytes.length,'Truncated photo: '+name);
    }
  }
  assert.deepEqual([...covered].sort(),data.categories.map(c=>c.id).sort());
});
test('API serves local photos with the correct content type and keeps unknown files private',async t=>{
  const DB=require('../server/database'),db=DB.openDatabase(':memory:');
  const server=http.createServer(require('../server/index').createApp({db}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();db.close();});
  const base='http://127.0.0.1:'+server.address().port,p=Object.values(photos)[0];
  for(const file of [p.src,p.thumb]){
    const res=await fetch(base+'/'+file);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/webp');
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync(path.join(root,file)));
    const head=await fetch(base+'/'+file,{method:'HEAD'});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
  }
  assert.equal((await fetch(base+'/assets/products/not-a-listed-part.webp')).status,404);
  assert.equal((await fetch(base+'/server/database.js')).status,404);
});
