'use strict';
const fs=require('node:fs'),path=require('node:path'),DB=require('./database');
let db;try{
  if(!process.argv[2])throw Error('Usage: node server/import-catalog.js catalog.json');
  const catalog=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  db=DB.openDatabase(process.env.DATABASE_PATH||path.join(__dirname,'../var/pcparthub.sqlite'));
  DB.importCatalog(db,catalog);console.log('Catalog imported transactionally. Saved builds and price history retained.');
}catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
