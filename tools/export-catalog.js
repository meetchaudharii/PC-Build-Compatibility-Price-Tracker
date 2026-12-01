'use strict';
const fs=require('node:fs'),path=require('node:path'),DB=require('../server/database');
const filename=process.argv[2]||path.join(__dirname,'../catalog-export.json');
let db;try{
  db=DB.openDatabase(process.env.DATABASE_PATH||path.join(__dirname,'../var/pcparthub.sqlite'));
  fs.writeFileSync(filename,JSON.stringify(DB.getCatalog(db),null,2)+'\n','utf8');
  console.log('Catalog JSON exported. Edit verified records and import with server/import-catalog.js.');
}catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
