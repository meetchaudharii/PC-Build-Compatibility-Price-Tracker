'use strict';
const {test,mock}=require('node:test'),assert=require('node:assert/strict'),seed=require('./fixtures/catalog.json'),DB=require('../server/database'),{mergeObservations}=require('../server/import-prices'),{parseBundle,refresh}=require('../server/refresh-bundles');
mock.timers.enable({apis:['Date'],now:Date.parse('2026-10-09T12:00:00Z')});
test('verified imports append real history and preserve existing builds',()=>{
  const db=DB.openDatabase(':memory:',seed);try{
    const session=DB.createSession(db),owner=DB.authenticate(db,'Bearer '+session.token);DB.saveBuild(db,owner,{name:'Keep me',selection:seed.example});
    const p=seed.priceHistory[0],input={prices:[{...p,priceCents:30000,capturedAt:'2026-10-08'}],bundles:[]};
    DB.importCatalog(db,mergeObservations(DB.getCatalog(db),input));
    assert.equal(DB.getCatalog(db).priceHistory.length,23);assert.equal(DB.listBuilds(db,owner).length,1);
  }finally{db.close();}
});
test('imports reject retailer domain mismatches and substituted bundle parts',()=>{
  const p=seed.priceHistory[0];assert.throws(()=>mergeObservations(seed,{prices:[{...p,sourceUrl:'https://evil.example/item'}]}));
  assert.throws(()=>mergeObservations(seed,{prices:[],bundles:[{...seed.bundles[0],parts:{cpu:'9700x',motherboard:'b650e-max',ram:'flare32'}}]}));
});
test('blocked Micro Center refresh preserves verified prices and their dates',async()=>{
  const db=DB.openDatabase(':memory:',seed);try{const before=DB.getCatalog(db);const result=await refresh(db,async()=>({ok:false,status:403}));assert.equal(result.updated,0);assert.equal(result.failures.length,5);assert.deepEqual(DB.getCatalog(db).priceHistory,before.priceHistory);assert.deepEqual(DB.getCatalog(db).bundles,before.bundles);}finally{db.close();}
});
test('refresh parser rejects substituted products and non-price challenge pages',()=>{
  assert.throws(()=>parseBundle('<html>Just a moment...</html>',seed.bundles[0],seed));
  assert.throws(()=>parseBundle('<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'Unrelated motherboard',offers:{price:'100.00',priceCurrency:'USD'}})+'</script>',seed.bundles[0],seed));
});
test('refresh accepts only a complete USD product plus verified regular-price record',()=>{
  const b=seed.bundles.find(b=>b.id==='mc270'),name=Object.values(b.parts).map(id=>seed.parts.find(p=>p.id===id).model.replace(/CL\d+/g,'').split(' · ')[0]).join(', ');
  const product={'@type':'Product',name,offers:{price:'629.99',priceCurrency:'USD',priceSpecification:[{priceType:'https://schema.org/StrikethroughPrice',priceCurrency:'USD',price:'989.97'}]}};
  const html='<script type="application/ld+json">'+JSON.stringify(product)+'</script>';
  const result=parseBundle(html,b,seed);assert.equal(result.priceCents,62999);assert.equal(result.regularCents,98997);
  delete product.offers.priceSpecification;
  assert.throws(()=>parseBundle('<script type="application/ld+json">'+JSON.stringify(product)+'</script>',b,seed));
});
