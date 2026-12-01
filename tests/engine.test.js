'use strict';
const {test,mock}=require('node:test'),assert=require('node:assert/strict');
mock.timers.enable({apis:['Date'],now:Date.parse('2026-10-09T12:00:00Z')});
const PC=require('../engine'),seed=require('./fixtures/catalog.json');
const data=PC.catalog(seed),fresh=()=>structuredClone(data);
test('all 48 source-linked products are in the last ten years',()=>{assert.equal(data.parts.length,48);assert.ok(data.parts.every(p=>PC.recent(p)&&PC.safeUrl(p.sourceUrl)));assert.equal(PC.validateCatalog(data),data);});
test('rolling cutoff is conservative for year-only dates and precise for known dates',()=>{
  assert.equal(PC.recent({releaseYear:2016},'2026-10-09'),false);
  assert.equal(PC.recent({releaseYear:2017},'2026-10-09'),true);
  assert.equal(PC.recent({releaseDate:'2016-10-09',releaseYear:2016},'2026-10-09'),true);
  assert.equal(PC.recent({releaseDate:'2016-10-08',releaseYear:2016},'2026-10-09'),false);
  assert.equal(PC.recent({releaseYear:2027},'2026-10-09'),false);
});
test('catalog filtering also removes retired prices and bundles',()=>{const d=fresh();d.parts.find(p=>p.id==='9700x').releaseYear=2010;const recent=PC.catalog(d);assert.ok(!PC.part(recent,'9700x'));assert.ok(!recent.priceHistory.some(p=>p.componentId==='9700x'));assert.ok(!recent.bundles.some(b=>b.id==='mc9700'));});
test('starter contains all eight categories and passes the modeled checks',()=>{const c=PC.check(data,data.example,data.exampleBundle);assert.equal(c.complete,true);assert.equal(c.compatible,true);assert.equal(c.price.complete,true);assert.equal(c.rules.length,10);});
test('socket mismatch and RAM generation mismatch are reported',()=>{const c=PC.check(data,{...data.example,cpu:'5600x',ram:'fury16'});assert.equal(c.rules.find(r=>r.id==='socket').status,'fail');assert.equal(c.rules.find(r=>r.id==='memory').status,'fail');});
test('oversized GPU, cooler, board and wrong PSU format are rejected',()=>{
  const d=fresh();const box=PC.part(d,'frame4000');box.specs.maxGpuLength=200;box.specs.maxCoolerHeight=100;box.specs.formFactors=['Mini-ITX'];box.specs.psuFormFactors=['SFX'];
  const c=PC.check(d,d.example);for(const id of ['gpu-fit','cooler-fit','board-fit','psu-fit'])assert.equal(c.rules.find(r=>r.id===id).status,'fail');
});
test('power recommendation and native connector checks are enforced',()=>{
  const d=fresh();PC.part(d,'gt850').specs.wattage=400;PC.part(d,'gt850').specs.native16pin=false;
  const c=PC.check(d,d.example);assert.equal(c.rules.find(r=>r.id==='power').status,'fail');assert.equal(c.rules.find(r=>r.id==='connector').status,'fail');
});
test('unknown price never becomes a complete estimate',()=>{const c=PC.check(data,{...data.example,storage:'990pro2'});assert.equal(c.price.complete,false);assert.deepEqual(c.price.unknown,['990pro2']);});
test('exact bundle discount replaces the three component prices once',()=>{
  const normal=PC.pricing(data,data.example),bundle=PC.pricing(data,data.example,'mc9700');assert.equal(normal.totalCents-bundle.totalCents,22998);
  assert.equal(bundle.advertisedSaving,22998);assert.equal(bundle.bundle.id,'mc9700');
});
test('changing or removing a bundled part invalidates the discount',()=>{for(const s of [{...data.example,cpu:'9800x3d'},{...data.example,ram:'flare32'},{...data.example,motherboard:'b850-pro'}])assert.equal(PC.pricing(data,s,'mc9700').bundle,null);const s={...data.example};delete s.ram;assert.equal(PC.pricing(data,s,'mc9700').bundle,null);});
test('bundle can price its included products without separate quotes',()=>{const d=fresh();d.priceHistory=d.priceHistory.filter(p=>!['9700x','b650-x-v2','vengeance32'].includes(p.componentId));const c=PC.pricing(d,d.example,'mc9700');assert.equal(c.complete,true);assert.equal(c.separateCents,null);assert.equal(c.saving,null);});
test('older bundle records cannot be applied',()=>{const b=data.bundles.find(b=>b.id==='mc9700');assert.equal(PC.eligibleBundle(data,b,data.example,'2026-11-10'),false);});
test('a personal quote is labeled and does not change public history',()=>{const c=PC.pricing(data,{...data.example,storage:'990pro2'},null,{'990pro2':15000});assert.equal(c.complete,true);assert.equal(c.rows.find(r=>r.id==='990pro2').personal,true);assert.equal(PC.history(data,'990pro2').length,0);});
test('a one-date catalog contains no fabricated price chart',()=>{assert.equal(PC.history(data,'9700x').length,1);assert.equal(PC.history(data,'9700x')[0].date,'2026-10-09');});
test('later price records replace a retailer offer while preserving history',()=>{const d=fresh(),p=d.priceHistory.find(p=>p.componentId==='9700x');d.priceHistory.push({...p,priceCents:20000,capturedAt:'2026-10-10'});assert.equal(PC.bestOffer(d,'9700x','2026-10-10').priceCents,20000);assert.equal(PC.history(d,'9700x').length,2);});
test('budget planner returns the exact cheapest complete recorded build',()=>{const r=PC.optimize(data,220000);assert.equal(r.build.totalCents,185194);assert.equal(r.build.bundleId,'mc250');assert.equal(Object.keys(r.build.selection).length,8);assert.equal(PC.check(data,r.build.selection,r.build.bundleId).compatible,true);});
test('budget planner respects budget and optional pickup bundles',()=>{assert.equal(PC.optimize(data,180000).build,null);const r=PC.optimize(data,220000,'value',false);assert.equal(r.build.bundleId,null);assert.ok(r.build.totalCents<=220000);});
test('stale quotes are excluded from the budget planner',()=>{assert.equal(PC.optimize(data,500000,'value',true,'2026-11-10').build,null);});
test('untrusted catalog, quotes and selection inputs fail validation',()=>{
  for(const f of [d=>d.parts[0].sourceUrl='javascript:alert(1)',d=>d.priceHistory[0].priceCents=-1,d=>d.parts[0].specs={},d=>d.categories.pop(),d=>d.bundles[0].parts.ram='5600x',d=>d.priceHistory[0].capturedAt='2026-02-30']){const d=fresh();f(d);assert.throws(()=>PC.validateCatalog(d));}
  assert.throws(()=>PC.validateSelection(data,{gpu:'9700x'}));assert.throws(()=>PC.validateQuotes(data,data.example,{bad:100}));assert.throws(()=>PC.optimize(data,-1));assert.equal(PC.safeUrl('https://user:password@example.com'),null);
});
