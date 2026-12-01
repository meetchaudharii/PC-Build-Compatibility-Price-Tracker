'use strict';
const fs=require('node:fs'),path=require('node:path'),DB=require('../server/database');
let db;try{
  db=DB.openDatabase(process.env.DATABASE_PATH||path.join(__dirname,'../var/pcparthub.sqlite'));
  const data=DB.getCatalog(db);data.meta.mode='snapshot';
  fs.writeFileSync(path.join(__dirname,'../data.js'),"/* Exported verified database snapshot; no generated prices. */\n(function(d){if(typeof module==='object'&&module.exports)module.exports=d;else globalThis.PC_DATA=d;})("+JSON.stringify(data,null,2)+");\n",'utf8');
  console.log('Public data.js updated from the database. Commit it to refresh GitHub Pages.');
}catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
