'use strict';
require('./env');
const {DatabaseSync}=require('node:sqlite');
const {readFileSync,mkdirSync}=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const PC=require('../engine');
const seed=require('../data');
function openDatabase(filename,initialCatalog=seed){
  if(filename!==':memory:')mkdirSync(path.dirname(path.resolve(filename)),{recursive:true});
  const db=new DatabaseSync(filename);db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  db.exec(readFileSync(path.join(__dirname,'../sql/schema.sql'),'utf8'));
  const fresh=PC.catalog(initialCatalog),revision=crypto.createHash('sha256').update(JSON.stringify(initialCatalog)).digest('hex');
  const seeded=db.prepare("SELECT value FROM metadata WHERE key='seed_version'").get();
  const previous=JSON.parse(db.prepare("SELECT value FROM metadata WHERE key='seed_revision'").get()?.value||'null');
  if(!seeded)importCatalog(db,fresh);
  else if(previous!==revision)importCatalog(db,mergeSeedCatalog(getCatalog(db),fresh));
  if(previous!==revision)db.prepare("INSERT INTO metadata(key,value) VALUES('seed_revision',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(revision));
  return db;
}
function mergeSeedCatalog(existing,incoming){
  const products=new Map(existing.parts.map(p=>[p.id,p]));
  for(const p of incoming.parts){const current=products.get(p.id);if(!current||current.checkedAt<=p.checkedAt)products.set(p.id,p);}
  const retailers=new Map([...incoming.retailers,...existing.retailers].map(r=>[r.id,r]));
  const priceKey=p=>[p.componentId,p.retailerId,p.capturedAt].join('|');
  const observations=new Map(incoming.priceHistory.map(p=>[priceKey(p),p]));
  // Refresh a superseded distributed quote, while preserving independently edited owner records.
  const superseded=incoming.meta.supersededSeedPrices||[];
  for(const p of existing.priceHistory){
    const replacement=observations.get(priceKey(p));
    const distributed=superseded.some(old=>priceKey(old)===priceKey(p)&&old.priceCents===p.priceCents&&old.sourceUrl===p.sourceUrl&&(old.scope||'USA advertisement')===p.scope&&(old.availability||'Check retailer')===p.availability);
    if(!replacement||!distributed)observations.set(priceKey(p),p);
  }
  const bundles=new Map(existing.bundles.map(b=>[b.id,b]));
  for(const b of incoming.bundles){
    const current=bundles.get(b.id);
    if(!current||current.capturedAt<b.capturedAt)bundles.set(b.id,b);
    else if(b.active===false&&b.retiredAt&&b.retiredAt>=(current.retiredAt||current.capturedAt))bundles.set(b.id,{...current,active:false,retiredAt:b.retiredAt,retirementReason:b.retirementReason});
  }
  const snapshot=[existing.meta.snapshot,incoming.meta.snapshot].sort().at(-1);
  const bundleSnapshot=[...bundles.values()].map(b=>b.capturedAt).sort().at(-1)||snapshot;
  function retailerRecords(field){const records=new Map();for(const r of [...(incoming[field]||[]),...(existing[field]||[])]){const key=r.componentId+'|'+r.retailerId,old=records.get(key);if(!old||r.checkedAt>=old.checkedAt)records.set(key,r);}return [...records.values()];}
  return {...incoming,meta:{...existing.meta,...incoming.meta,snapshot,bundleSnapshot},parts:[...products.values()],retailers:[...retailers.values()],priceHistory:[...observations.values()],bundles:[...bundles.values()],stockChecks:retailerRecords('stockChecks'),retailerListings:retailerRecords('retailerListings')};
}
function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
function importCatalog(db,data){
  PC.validateCatalog(data);
  if(data.parts.some(p=>!PC.recent(p)))throw Error('Catalog import rejected: parts must be from the last 10 years.');
  transaction(db,()=>{
    const product=db.prepare('INSERT INTO products(id,category,brand,model,release_year,release_date,record) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category=excluded.category,brand=excluded.brand,model=excluded.model,release_year=excluded.release_year,release_date=excluded.release_date,record=excluded.record');
    const spec=db.prepare('INSERT INTO specifications VALUES(?,?) ON CONFLICT(product_id) DO UPDATE SET data=excluded.data');
    for(const p of data.parts){const {specs,...record}=p;product.run(p.id,p.category,p.brand,p.model,p.releaseYear,p.releaseDate||null,JSON.stringify(record));spec.run(p.id,JSON.stringify(specs));}
    const retailer=db.prepare('INSERT INTO retailers VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url');
    for(const r of data.retailers)retailer.run(r.id,r.name,r.url);
    const price=db.prepare('INSERT INTO price_observations(product_id,retailer_id,price_cents,captured_at,source_url,scope,availability) VALUES(?,?,?,?,?,?,?) ON CONFLICT(product_id,retailer_id,captured_at) DO UPDATE SET price_cents=excluded.price_cents,source_url=excluded.source_url,scope=excluded.scope,availability=excluded.availability');
    for(const p of data.priceHistory)price.run(p.componentId,p.retailerId,p.priceCents,p.capturedAt,p.sourceUrl,p.scope||'USA advertisement',p.availability||'Check retailer');
    const bundle=db.prepare('INSERT INTO bundles VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET retailer_id=excluded.retailer_id,name=excluded.name,record=excluded.record');
    const bp=db.prepare('INSERT INTO bundle_parts VALUES(?,?,?)');
    const bo=db.prepare('INSERT INTO bundle_observations(bundle_id,price_cents,regular_cents,captured_at,source_url) VALUES(?,?,?,?,?) ON CONFLICT(bundle_id,captured_at) DO UPDATE SET price_cents=excluded.price_cents,regular_cents=excluded.regular_cents,source_url=excluded.source_url');
    for(const b of data.bundles){
      const {parts,priceCents,regularCents,capturedAt,sourceUrl,...record}=b;
      bundle.run(b.id,b.retailerId,b.name,JSON.stringify(record));db.prepare('DELETE FROM bundle_parts WHERE bundle_id=?').run(b.id);
      for(const [cat,id] of Object.entries(parts))bp.run(b.id,cat,id);
      bo.run(b.id,priceCents,regularCents,capturedAt,sourceUrl);
    }
    for(const [key,value] of Object.entries({meta:data.meta,categories:data.categories,example:data.example||{},exampleBundle:data.exampleBundle||null,stockChecks:data.stockChecks||[],retailerListings:data.retailerListings||[],seed_version:2}))db.prepare('INSERT INTO metadata VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  });
}
function getCatalog(db,now=PC.day()){
  const meta=Object.fromEntries(db.prepare('SELECT * FROM metadata').all().map(r=>[r.key,JSON.parse(r.value)]));
  const parts=db.prepare('SELECT p.record,s.data FROM products p JOIN specifications s ON s.product_id=p.id ORDER BY p.category,p.brand,p.model').all().map(r=>({...JSON.parse(r.record),specs:JSON.parse(r.data)}));
  const priceHistory=db.prepare('SELECT product_id componentId,retailer_id retailerId,price_cents priceCents,captured_at capturedAt,source_url sourceUrl,scope,availability FROM price_observations ORDER BY captured_at,id').all();
  const bundles=db.prepare('SELECT b.record,o.price_cents,o.regular_cents,o.captured_at,o.source_url FROM bundles b JOIN bundle_observations o ON o.bundle_id=b.id WHERE o.captured_at=(SELECT MAX(captured_at) FROM bundle_observations WHERE bundle_id=b.id)').all().map(r=>{
    const b=JSON.parse(r.record);return {...b,priceCents:r.price_cents,regularCents:r.regular_cents,capturedAt:r.captured_at,sourceUrl:r.source_url,parts:Object.fromEntries(db.prepare('SELECT category,product_id FROM bundle_parts WHERE bundle_id=?').all(b.id).map(p=>[p.category,p.product_id]))};
  });
  return PC.catalog({meta:{...meta.meta,mode:'database'},categories:meta.categories,example:meta.example,exampleBundle:meta.exampleBundle,stockChecks:meta.stockChecks||[],retailerListings:meta.retailerListings||[],parts,retailers:db.prepare('SELECT * FROM retailers').all(),priceHistory,bundles},now);
}
const hash=token=>crypto.createHash('sha256').update(token).digest('hex');
function createSession(db){
  const token=crypto.randomBytes(32).toString('hex'),id=crypto.randomUUID(),now=new Date();
  const expires=new Date(now);expires.setUTCDate(expires.getUTCDate()+90);
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(id,hash(token),now.toISOString(),expires.toISOString());
  return {token,expiresAt:expires.toISOString()};
}
function authenticate(db,header){
  const token=/^Bearer ([a-f0-9]{64})$/.exec(header||'')?.[1];
  if(!token)return null;
  return db.prepare('SELECT id FROM sessions WHERE token_hash=? AND expires_at>?').get(hash(token),new Date().toISOString())?.id||null;
}
function buildRecord(db,row){
  if(!row)return null;
  return {id:row.id,name:row.name,bundleId:row.bundle_id,notes:row.notes,createdAt:row.created_at,updatedAt:row.updated_at,selection:Object.fromEntries(db.prepare('SELECT category,product_id FROM build_parts WHERE build_id=?').all(row.id).map(p=>[p.category,p.product_id])),quotes:Object.fromEntries(db.prepare('SELECT product_id,price_cents FROM build_quotes WHERE build_id=?').all(row.id).map(p=>[p.product_id,p.price_cents]))};
}
function getBuild(db,owner,id){return buildRecord(db,db.prepare('SELECT * FROM builds WHERE id=? AND session_id=?').get(id,owner));}
function listBuilds(db,owner){return db.prepare('SELECT * FROM builds WHERE session_id=? ORDER BY updated_at DESC').all(owner).map(r=>buildRecord(db,r));}
function saveBuild(db,owner,input,id=null){
  const data=getCatalog(db);PC.validateSelection(data,input.selection);PC.validateQuotes(data,input.selection,input.quotes||{});
  if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>70||typeof (input.notes||'')!=='string'||(input.notes||'').length>1000)throw Error('Use a build name of 1–70 characters and notes under 1,000 characters.');
  if(input.bundleId&&!PC.eligibleBundle(data,data.bundles.find(b=>b.id===input.bundleId),input.selection))throw Error('The bundle no longer matches or its recorded price is over 30 days old.');
  if(id&&!getBuild(db,owner,id))return null;
  if(!id&&listBuilds(db,owner).length>=50)throw Error('This workspace has reached the limit of 50 saved builds.');
  const now=new Date().toISOString();id=id||crypto.randomUUID();
  transaction(db,()=>{
    db.prepare('INSERT INTO builds VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,bundle_id=excluded.bundle_id,notes=excluded.notes,updated_at=excluded.updated_at').run(id,owner,input.name.trim(),input.bundleId||null,input.notes||'',now,now);
    db.prepare('DELETE FROM build_parts WHERE build_id=?').run(id);db.prepare('DELETE FROM build_quotes WHERE build_id=?').run(id);
    for(const [cat,partId] of Object.entries(input.selection))db.prepare('INSERT INTO build_parts VALUES(?,?,?)').run(id,cat,partId);
    for(const [partId,cents] of Object.entries(input.quotes||{}))db.prepare('INSERT INTO build_quotes VALUES(?,?,?)').run(id,partId,cents);
  });
  return getBuild(db,owner,id);
}
module.exports={openDatabase,importCatalog,getCatalog,createSession,authenticate,listBuilds,getBuild,saveBuild,transaction,mergeSeedCatalog};
