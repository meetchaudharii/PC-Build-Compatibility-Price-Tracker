'use strict';
const {test,mock}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const PC=require('../engine'),DB=require('../server/database'),data=require('../data'),old=require('./fixtures/catalog.json');
const snapshotTime=Date.parse(data.meta.snapshot+'T12:00:00Z');
mock.timers.enable({apis:['Date'],now:snapshotTime});
test('expanded catalog has 143 unique recent parts and at least 12 choices in every category',()=>{
  PC.validateCatalog(data);assert.equal(data.parts.length,143);assert.equal(new Set(data.parts.map(p=>p.id)).size,143);
  const counts=Object.fromEntries(data.categories.map(c=>[c.id,data.parts.filter(p=>p.category===c.id).length]));
  assert.deepEqual(counts,{cpu:33,motherboard:18,gpu:22,ram:18,storage:16,cooler:12,psu:12,case:12});
  assert.ok(data.parts.every(p=>PC.recent(p)));
});
test('all new catalog records keep primary spec URLs and their own checked dates',()=>{
  const ids=new Set(old.parts.map(p=>p.id)),added=data.parts.filter(p=>!ids.has(p.id));
  assert.equal(added.length,95);assert.ok(added.every(p=>PC.safeUrl(p.sourceUrl)&&p.checkedAt==='2026-10-19'));
  assert.ok(data.priceHistory.filter(p=>p.capturedAt==='2026-10-19').every(p=>PC.safeUrl(p.sourceUrl)&&p.priceCents>0));
});
test('refreshed Micro Center deals keep their exact parts and older part prices retain their dates',()=>{
  for(const b of data.bundles){
    if(b.active!==false)assert.equal(b.capturedAt,data.meta.bundleSnapshot);
    const original=old.bundles.find(original=>original.id===b.id);
    if(original)assert.deepEqual(b.parts,original.parts);
    else PC.validateSelection(data,b.parts);
  }
  for(const observation of old.priceHistory)assert.ok(data.priceHistory.some(p=>p.componentId===observation.componentId&&p.retailerId===observation.retailerId&&p.capturedAt===observation.capturedAt&&p.priceCents===observation.priceCents));
});
test('search handles pasted model numbers, punctuation, spaced units and reordered specifications',()=>{
  const gpu=PC.part(data,'zotac5070'),ram=PC.part(data,'ripjaws32'),intel=PC.part(data,'250k');
  assert.equal(PC.matchesSearch(gpu,' RTX5070   ZOTAC '),true);
  assert.equal(PC.matchesSearch(ram,'6000 G.Skill 32 GB'),true);
  assert.equal(PC.matchesSearch(ram,'F5 6000J3636F16GX2 RS5K'),true);
  assert.equal(PC.matchesSearch(intel,'250K+ LGA1851'),true);
  assert.equal(PC.matchesSearch(intel,'250KF+ LGA1851'),false);
  assert.equal(PC.matchesSearch(gpu,'Ryzen RTX5070'),false);
});
test('Intel DDR4 and DDR5 platforms, and compact cases, have modeled compatible options',()=>{
  const cpu=data.parts.find(p=>p.category==='cpu'&&p.specs.socket==='LGA1700');
  for(const memoryType of ['DDR4','DDR5']){
    const board=data.parts.find(p=>p.category==='motherboard'&&p.specs.socket==='LGA1700'&&p.specs.memoryType===memoryType);
    const ram=data.parts.find(p=>p.category==='ram'&&p.specs.memoryType===memoryType);
    assert.equal(PC.check(data,{cpu:cpu.id,motherboard:board.id,ram:ram.id}).rules.find(r=>r.id==='memory').status,'pass');
  }
  const itx=data.parts.find(p=>p.category==='motherboard'&&p.specs.formFactor==='Mini-ITX');
  assert.equal(PC.check(data,{motherboard:itx.id,case:'nr200',psu:'sf750-2024',cooler:'nh-d12l'}).rules.find(r=>r.id==='board-fit').status,'pass');
  assert.equal(PC.check(data,{case:'nr200',psu:'sf750-2024'}).rules.find(r=>r.id==='psu-fit').status,'pass');
  assert.equal(PC.check(data,{case:'nr200',psu:'gt850'}).rules.find(r=>r.id==='psu-fit').status,'fail');
  assert.equal(PC.check(data,{case:'nr200',cooler:'nh-d15-g2'}).rules.find(r=>r.id==='cooler-fit').status,'fail');
});
test('an explicitly included SFX-to-ATX bracket permits an ATX case',()=>{
  const c=PC.check(data,{psu:'sf750-2024',case:'frame4000'});
  assert.equal(c.rules.find(r=>r.id==='psu-fit').status,'pass');assert.match(c.rules.find(r=>r.id==='psu-fit').detail,/included ATX bracket/);
});
test('an existing 48-part database upgrades without losing private builds or owner observations',()=>{
  const file=path.join(os.tmpdir(),'pcparthub-expansion-'+crypto.randomUUID()+'.sqlite');let db;
  try{
    mock.timers.setTime(Date.parse('2026-10-19T12:00:00Z'));
    db=DB.openDatabase(file,old);const session=DB.createSession(db),owner=DB.authenticate(db,'Bearer '+session.token);
    const b=DB.saveBuild(db,owner,{name:'Keep this build',selection:old.example,bundleId:old.exampleBundle,quotes:{klevv1:15000}});
    db.prepare("UPDATE price_observations SET price_cents=30000 WHERE product_id='7800x3d'").run();
    db.prepare("DELETE FROM metadata WHERE key='seed_revision'").run();db.close();
    mock.timers.setTime(snapshotTime);
    db=DB.openDatabase(file,data);
    assert.equal(DB.getCatalog(db).parts.length,143);assert.equal(DB.getBuild(db,owner,b.id).quotes.klevv1,15000);
    assert.equal(DB.getCatalog(db).priceHistory.find(p=>p.componentId==='7800x3d'&&p.retailerId==='microcenter'&&p.capturedAt==='2026-10-09').priceCents,30000);
    const row=db.prepare("SELECT record FROM products WHERE id='rm750e-2025'").get(),record=JSON.parse(row.record);record.model='Manual edit kept after upgrade';
    db.prepare("UPDATE products SET record=? WHERE id='rm750e-2025'").run(JSON.stringify(record));db.close();
    db=DB.openDatabase(file,data);assert.equal(PC.part(DB.getCatalog(db),'rm750e-2025').model,'Manual edit kept after upgrade');
  }finally{mock.timers.setTime(snapshotTime);db?.close();for(const suffix of ['','-wal','-shm'])if(fs.existsSync(file+suffix))fs.unlinkSync(file+suffix);}
});
function oracle(d,budget,goal,includeBundles){
  const lists=Object.fromEntries(PC.categories.map(c=>[c,d.parts.filter(p=>p.category===c&&PC.bestOffer(d,p.id))]));let best=null;
  function visit(i,s){
    if(i<PC.categories.length){const cat=PC.categories[i];for(const p of lists[cat]){if(PC.candidateIssues(d,s,cat,p.id).length)continue;visit(i+1,{...s,[cat]:p.id});}return;}
    const check=PC.check(d,s,null,{},'2026-10-09');if(!check.compatible)return;let price=check.price;
    if(includeBundles)for(const b of d.bundles){const quote=PC.pricing(d,s,b.id,{},'2026-10-09');if(quote.bundle&&quote.totalCents<price.totalCents)price=quote;}
    if(price.totalCents>budget)return;
    const cpu=PC.part(d,s.cpu),gpu=PC.part(d,s.gpu),ram=PC.part(d,s.ram),ssd=PC.part(d,s.storage);
    const score=goal==='value'?0:goal==='creator'?cpu.specs.cores*4+gpu.specs.vram+ram.specs.capacity*.5+ssd.specs.capacity/1000:cpu.specs.cores+gpu.specs.vram*5+(cpu.specs.x3d?12:0)+ram.specs.capacity*.1;
    if(!best||score>best.score||score===best.score&&price.totalCents<best.totalCents)best={score,totalCents:price.totalCents};
  }
  visit(0,{});return best;
}
test('cached planner matches exhaustive enumeration for every preference with and without bundles',()=>{
  for(const goal of ['value','gaming','creator'])for(const bundles of [true,false]){
    const expected=oracle(old,220000,goal,bundles),actual=PC.optimize(old,220000,goal,bundles,'2026-10-09').build;
    assert.equal(actual?.totalCents,expected?.totalCents);assert.equal(actual?.score,expected?.score);
  }
});
test('planner stays bounded when every expanded part has a quote (synthetic test-only observations)',()=>{
  const fixture=structuredClone(data);fixture.stockChecks=[];fixture.priceHistory=fixture.parts.map((p,i)=>({componentId:p.id,retailerId:'microcenter',priceCents:5000+i*100,capturedAt:data.meta.snapshot,sourceUrl:'https://www.microcenter.com',scope:'Synthetic test fixture only'}));
  const result=PC.optimize(fixture,2000000,'creator',false);
  assert.ok(result.build);assert.ok(result.examined<200000);assert.equal(PC.check(fixture,result.build.selection).compatible,true);
});
test('expanded production quotes yield a cheaper complete build without substituting bundled parts',()=>{
  const result=PC.optimize(data,150000,'value');assert.ok(result.build);assert.equal(Object.keys(result.build.selection).length,8);assert.ok(result.build.totalCents<=150000);
  assert.equal(PC.check(data,result.build.selection,result.build.bundleId).compatible,true);
});
