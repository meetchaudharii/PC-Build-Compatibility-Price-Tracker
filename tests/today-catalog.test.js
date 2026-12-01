'use strict';
const {test,mock}=require('node:test'),assert=require('node:assert/strict');
const data=require('../data'),PC=require('../engine'),SHOPS=require('../shops');
mock.timers.enable({apis:['Date'],now:Date.parse(data.meta.snapshot+'T12:00:00Z')});

test('every catalog product has a safe shopping link and every major retailer remains searchable',()=>{
  for(const p of data.parts){
    const choice=SHOPS.productLink(data,p.id);assert.ok(choice&&PC.safeUrl(choice.url),p.id);
    const links=SHOPS.links(data,p.id);for(const s of SHOPS.stores)assert.ok(links.some(l=>l.id===s.id));
    for(const l of links)assert.ok(PC.safeUrl(l.url));
  }
});

test('the changed 9700X package has its own ID and does not replace saved bundle contents',()=>{
  const old=data.bundles.find(b=>b.id==='mc9700'),fresh=data.bundles.find(b=>b.id==='mc9700-flare32');
  assert.equal(old.parts.ram,'vengeance32');assert.equal(old.active,false);
  assert.equal(fresh.parts.ram,'flare32');assert.equal(fresh.active,true);assert.equal(fresh.capturedAt,data.meta.bundleSnapshot);
  assert.equal(PC.eligibleBundle(data,old,old.parts),false);
});

test('the starter has a priced compatible part in every category',()=>{
  const result=PC.check(data,data.example,data.exampleBundle,{},data.meta.priceSnapshot);
  assert.equal(result.compatible,true);assert.equal(result.price.complete,true);
  assert.equal(result.price.unknown.length,0);
  for(const row of result.price.rows){
    if(Object.values(result.price.bundle?.parts||{}).includes(row.id))continue;
    assert.ok(row.priceCents>0);assert.equal(row.offer.capturedAt,data.meta.priceSnapshot);
  }
});
