'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),port=Number(process.env.PORT||4173);
const allowed=new Set(require('./photo-assets').publicFiles);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
  let file;try{file=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';}catch{res.writeHead(400).end('Bad URL');return;}
  if(!allowed.has(file)){res.writeHead(404,{'Content-Type':'application/json'}).end('{"error":"Static preview has no API"}');return;}
  fs.readFile(path.join(root,file),(err,body)=>{if(err){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'text/plain','Cache-Control':'no-cache'});res.end(body);});
});
server.listen(port,'127.0.0.1',()=>console.log('PCPartHub static preview: http://127.0.0.1:'+port));
process.on('SIGINT',()=>server.close());process.on('SIGTERM',()=>server.close());
