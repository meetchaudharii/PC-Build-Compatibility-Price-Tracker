'use strict';
const path=require('node:path'),PC=require('../engine'),DB=require('./database'),{mergeObservations}=require('./import-prices');
function parseBundle(html,b,data){
  // Only trust a Product JSON-LD block whose title includes every modeled product name.
  // Layout changes, substitutions or blocked pages fail closed.
  const blocks=[...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const normalize=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'').replaceAll('series','');
  const must=Object.values(b.parts).map(id=>PC.part(data,id).model.split(' · ')[0].replace(/CL\d+/g,''));
  for(const block of blocks){
    let values;try{const value=JSON.parse(block[1]);values=Array.isArray(value)?value:value['@graph']||[value];}catch{continue;}
    for(const product of values){
      if(product['@type']!=='Product'||!must.every(name=>normalize(product.name).includes(normalize(name))))continue;
      const offer=Array.isArray(product.offers)?product.offers[0]:product.offers;
      if(!offer||offer.priceCurrency!=='USD'||!/^\d+(?:\.\d{1,2})?$/.test(String(offer.price)))continue;
      const regular=(Array.isArray(offer.priceSpecification)?offer.priceSpecification:[offer.priceSpecification]).find(p=>p&&p.priceType==='https://schema.org/StrikethroughPrice'&&p.priceCurrency==='USD');
      if(!regular||!/^\d+(?:\.\d{1,2})?$/.test(String(regular.price)))throw Error('Separate regular price could not be verified. Previous observation retained.');
      const priceCents=Math.round(Number(offer.price)*100),regularCents=Math.round(Number(regular.price)*100);
      if(priceCents<=0||priceCents>regularCents)throw Error('Unexpected bundle price; manual review required.');
      return {id:b.id,parts:b.parts,priceCents,regularCents,capturedAt:PC.day(),sourceUrl:b.sourceUrl};
    }
  }
  throw Error('Exact bundle could not be verified from structured data. Previous observation retained.');
}
async function refresh(db,fetcher=fetch){
  const data=DB.getCatalog(db),updates=[],failures=[];
  for(const b of data.bundles){
    try{
      const u=new URL(b.sourceUrl);if(u.protocol!=='https:'||u.hostname!=='www.microcenter.com')throw Error('Unexpected retailer URL.');
      const response=await fetcher(u,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'PCPartHub/2.0 (+manual-owner-refresh)','Accept':'text/html'}});
      if(!response.ok)throw Error('Retailer returned HTTP '+response.status+'. Previous observation retained.');
      const html=await response.text();if(html.length>4000000)throw Error('Retailer response too large.');
      updates.push(parseBundle(html,b,data));
    }catch(e){failures.push({id:b.id,error:e.message});}
  }
  if(updates.length)DB.importCatalog(db,mergeObservations(data,{prices:[],bundles:updates}));
  return {updated:updates.length,failures};
}
if(require.main===module){
  const db=DB.openDatabase(process.env.DATABASE_PATH||path.join(__dirname,'../var/pcparthub.sqlite'));
  refresh(db).then(result=>{console.log(JSON.stringify(result,null,2));if(result.failures.length)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.close());
}
module.exports={parseBundle,refresh};
