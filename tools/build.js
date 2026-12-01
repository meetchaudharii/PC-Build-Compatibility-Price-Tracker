'use strict';
const fs=require('node:fs'),path=require('node:path');
const PC=require('../engine'),data=require('../data');
const {publicFiles}=require('./photo-assets');
PC.validateCatalog(data);
const root=path.resolve(__dirname,'..'),dest=path.join(root,'dist');
// Copy a public-file allowlist; databases, API code and environment files never enter Pages.
for(const file of [...publicFiles,'.nojekyll']){fs.mkdirSync(path.dirname(path.join(dest,file)),{recursive:true});fs.copyFileSync(path.join(root,file),path.join(dest,file));}
console.log('Public GitHub Pages files written to dist/.');
