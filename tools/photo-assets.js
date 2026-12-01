'use strict';
const photos=require('../images');
// Only the manifest's specific local WebP files can be served or copied to Pages.
const imageFiles=[...new Set(Object.values(photos).flatMap(p=>[p.src,p.thumb]))];
for(const file of imageFiles)if(typeof file!=='string'||!/^assets\/products\/[a-z0-9-]+(?:-thumb)?\.webp$/.test(file))throw Error('Invalid local product image path.');
const publicFiles=['index.html','styles.css','photo.css','interface.css','data.js','images.js','engine.js','shops.js','app.js','config.js','PRODUCT-LINKS.csv','assets/build-parts.svg','assets/mark.svg',...imageFiles];
module.exports={photos,imageFiles,publicFiles};
