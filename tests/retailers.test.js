'use strict';
const {test,mock}=require('node:test'),assert=require('node:assert/strict');
mock.timers.enable({apis:['Date'],now:Date.parse('2026-10-19T12:00:00Z')});
const PC=require('../engine'),SHOPS=require('../shops'),DB=require('../server/database'),{mergeObservations}=require('../server/import-prices'),seed=require('./fixtures/catalog.json');
function fixture(){const d=structuredClone(seed),p=d.priceHistory[0];d.retailers.push({id:'amazon',name:'Amazon',url:'https://www.amazon.com'});d.priceHistory.push({...p,retailerId:'amazon',priceCents:1,capturedAt:'2026-10-19',sourceUrl:'https://www.amazon.com/dp/B0TEST0000',availability:'In stock'});return {d,id:p.componentId};}

test('sold-out quotes remain visible but cannot price a build or become the lowest buying option',()=>{
  const {d,id}=fixture();d.stockChecks=[{componentId:id,retailerId:'amazon',status:'out-of-stock',checkedAt:'2026-10-19',sourceUrl:'https://www.amazon.com/dp/B0TEST0000'}];
  assert.equal(PC.latestOffers(d,id)[0].priceCents,1);assert.equal(PC.latestOffers(d,id)[0].status,'out-of-stock');
  assert.notEqual(PC.bestOffer(d,id)?.retailerId,'amazon');assert.equal(PC.bestOffer(d,id,undefined,'amazon'),null);
  d.priceHistory=d.priceHistory.filter(p=>p.componentId!==id||p.retailerId==='amazon');
  const category=PC.part(d,id).category;assert.equal(PC.pricing(d,{[category]:id}).complete,false);
});

test('a newer quote does not inherit an older stock report, and future stock checks are ignored',()=>{
  const {d,id}=fixture();d.stockChecks=[{componentId:id,retailerId:'amazon',status:'out-of-stock',checkedAt:'2026-10-18',sourceUrl:'https://www.amazon.com/dp/B0TEST0000'}];
  assert.equal(PC.bestOffer(d,id).status,'available');d.stockChecks[0].checkedAt='2026-10-20';assert.equal(PC.bestOffer(d,id).status,'available');assert.throws(()=>PC.validateCatalog(d));
});

test('build estimates prefer a recent quote to a lower old price while both remain visible',()=>{
  const {d,id}=fixture(),fresh=d.priceHistory.find(p=>p.retailerId==='amazon');
  const old=d.priceHistory.find(p=>p.componentId===id&&p.retailerId!=='amazon');
  fresh.priceCents=old.priceCents+10000;
  assert.equal(PC.latestOffers(d,id)[0].priceCents,old.priceCents);
  assert.equal(PC.bestOffer(d,id).priceCents,fresh.priceCents);
  assert.equal(PC.bestOffer(d,id,undefined,old.retailerId).priceCents,old.priceCents);
});

test('seven major stores are always offered as clearly distinct searches or verified listings',()=>{
  const {d,id}=fixture();d.priceHistory=d.priceHistory.filter(p=>p.retailerId!=='amazon');
  const searches=SHOPS.links(d,id),amazon=searches.find(r=>r.id==='amazon');assert.equal(searches.length,7);assert.equal(amazon.exact,false);assert.equal(amazon.offer,null);assert.equal(amazon.status,'unknown');
  assert.equal(new URL(amazon.url).searchParams.get('k'),PC.part(d,id).mpn||PC.part(d,id).brand+' '+PC.part(d,id).model);
  d.retailerListings=[{componentId:id,retailerId:'amazon',sourceUrl:'https://www.amazon.com/dp/B0TEST0000',checkedAt:'2026-10-19'}];
  const exact=SHOPS.links(d,id).find(r=>r.id==='amazon');assert.equal(exact.exact,true);assert.equal(exact.offer,null);assert.equal(exact.status,'unknown');assert.equal(exact.url,d.retailerListings[0].sourceUrl);
});

test('retailer stock and listing imports persist and reject substituted domains',()=>{
  const {d,id}=fixture(),stock={componentId:id,retailerId:'amazon',sourceUrl:'https://www.amazon.com/dp/B0TEST0000',checkedAt:'2026-10-19',status:'out-of-stock',detail:'Sold out on checked date'};
  const input={prices:[],stockChecks:[stock],retailerListings:[{...stock,status:undefined}]},next=mergeObservations(d,input),db=DB.openDatabase(':memory:',next);
  try{assert.equal(PC.bestOffer(DB.getCatalog(db),id)?.retailerId=== 'amazon',false);assert.deepEqual(DB.getCatalog(db).stockChecks,[stock]);assert.equal(DB.getCatalog(db).retailerListings[0].sourceUrl,stock.sourceUrl);}finally{db.close();}
  assert.throws(()=>mergeObservations(d,{prices:[],stockChecks:[{...stock,sourceUrl:'https://amazon.com.evil.example/item'}]}));
  assert.throws(()=>PC.validateCatalog({...d,stockChecks:[{...stock,status:'probably'}]}));
});

test('a corrected same-day seed quote refreshes only the prior distributed record',()=>{
  const {d}=fixture(),prior=d.priceHistory[0],updated=structuredClone(d);updated.priceHistory[0]={...prior,priceCents:prior.priceCents+1000};updated.meta.supersededSeedPrices=[prior];
  // Database records normalize defaults on import.
  const existing=structuredClone(d);existing.priceHistory=existing.priceHistory.map(p=>({...p,scope:p.scope||'USA advertisement',availability:p.availability||'Check retailer'}));
  const key=p=>p.componentId===prior.componentId&&p.retailerId===prior.retailerId&&p.capturedAt===prior.capturedAt;
  assert.equal(DB.mergeSeedCatalog(existing,updated).priceHistory.find(key).priceCents,prior.priceCents+1000);
  existing.priceHistory.find(key).priceCents=9000;
  assert.equal(DB.mergeSeedCatalog(existing,updated).priceHistory.find(key).priceCents,9000);
});

test('changed retailer listings stay out of estimates and use model searches',()=>{
  const {d,id}=fixture();
  d.retailerListings=[{componentId:id,retailerId:'amazon',sourceUrl:'https://www.amazon.com/dp/B0TEST0000',checkedAt:'2026-10-19',valid:false,detail:'The retailer now shows a different model.'}];
  assert.equal(PC.bestOffer(d,id)?.retailerId==='amazon',false);
  const link=SHOPS.links(d,id).find(s=>s.id==='amazon');
  assert.equal(link.exact,false);assert.equal(new URL(link.url).pathname,'/s');assert.ok(link.issue);
  d.retailerListings[0].checkedAt='2026-10-18';
  const verified=SHOPS.links(d,id).find(s=>s.id==='amazon');
  assert.equal(verified.exact,true);assert.equal(verified.issue,null);
  assert.equal(verified.url,'https://www.amazon.com/dp/B0TEST0000');
});

test('retiring an older bundle preserves its original parts and observation date',()=>{
  const {d}=fixture(),next=structuredClone(d),before=d.bundles[0];
  Object.assign(next.bundles[0],{active:false,retiredAt:'2026-10-19',retirementReason:'Retailer replaced this package.'});
  const merged=DB.mergeSeedCatalog(d,next).bundles.find(b=>b.id===before.id);
  assert.equal(merged.active,false);assert.equal(merged.capturedAt,before.capturedAt);assert.deepEqual(merged.parts,before.parts);
  assert.equal(PC.eligibleBundle({...d,bundles:[merged]},merged,merged.parts),false);
});
