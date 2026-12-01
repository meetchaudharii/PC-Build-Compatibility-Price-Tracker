'use strict';
const fs=require('node:fs'),path=require('node:path'),PC=require('../engine'),DB=require('./database');
function mergeObservations(data,input){
  if(!input||!Array.isArray(input.prices)||!Array.isArray(input.bundles||[])||!Array.isArray(input.stockChecks||[])||!Array.isArray(input.retailerListings||[]))throw Error('Expected prices and optional bundles, stockChecks and retailerListings arrays.');
  const next=structuredClone(data),retailers=new Map(data.retailers.map(r=>[r.id,new URL(r.url).hostname.replace(/^www\./,'')]));
  function verifySource(rid,url){const safe=PC.safeUrl(url);if(!safe||!retailers.has(rid))throw Error('Unknown retailer or unsafe source URL.');const host=new URL(safe).hostname.replace(/^www\./,'');if(host!==retailers.get(rid))throw Error('Source URL must use the named retailer’s domain.');}
  for(const p of input.prices){verifySource(p.retailerId,p.sourceUrl);if(!PC.part(next,p.componentId))throw Error('Unknown product.');next.priceHistory.push(p);}
  for(const field of ['stockChecks','retailerListings']){
    const records=new Map((next[field]||[]).map(r=>[r.componentId+'|'+r.retailerId,r]));
    for(const r of input[field]||[]){verifySource(r.retailerId,r.sourceUrl);if(!PC.part(next,r.componentId))throw Error('Unknown product.');const key=r.componentId+'|'+r.retailerId,old=records.get(key);if(!old||r.checkedAt>=old.checkedAt)records.set(key,r);}
    next[field]=[...records.values()];
  }
  for(const p of input.bundles||[]){
    const b=next.bundles.find(b=>b.id===p.id);if(!b)throw Error('Unknown bundle.');verifySource(b.retailerId,p.sourceUrl);
    if(p.parts&&Object.entries(b.parts).some(([cat,id])=>p.parts[cat]!==id)||p.parts&&Object.keys(p.parts).length!==3)throw Error('Bundle contents changed. Import a new catalog entry for changed parts.');
    Object.assign(b,{priceCents:p.priceCents,regularCents:p.regularCents,capturedAt:p.capturedAt,sourceUrl:p.sourceUrl,active:p.active!==false});
  }
  const latest=[...input.prices.map(p=>p.capturedAt),...(input.bundles||[]).map(b=>b.capturedAt),...(input.stockChecks||[]).map(r=>r.checkedAt),...(input.retailerListings||[]).map(r=>r.checkedAt)].filter(Boolean).sort().at(-1);
  if(latest&&latest>next.meta.snapshot)next.meta.snapshot=latest;
  return PC.validateCatalog(next);
}
if(require.main===module){
  let db;try{
    const file=process.argv[2];if(!file)throw Error('Usage: node server/import-prices.js verified-prices.json');
    const input=JSON.parse(fs.readFileSync(file,'utf8'));db=DB.openDatabase(process.env.DATABASE_PATH||path.join(__dirname,'../var/pcparthub.sqlite'));
    DB.importCatalog(db,mergeObservations(DB.getCatalog(db),input));console.log('Verified observations imported. Existing history and saved builds retained.');
  }catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
}
module.exports={mergeObservations};
