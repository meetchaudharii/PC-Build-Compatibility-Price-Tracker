'use strict';
const http=require('node:http');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const PC=require('../engine');
const DB=require('./database');
const root=path.resolve(__dirname,'..');
function createApp({db,origins=[],logger=console}){
  const limits=new Map();
  const staticFiles=Object.fromEntries(require('../tools/photo-assets').publicFiles.map(file=>['/'+file,file]));staticFiles['/']='index.html';
  function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
  async function body(req){
    let bytes=0,text='';for await(const chunk of req){bytes+=chunk.length;if(bytes>20000){const e=Error('Request too large.');e.status=413;throw e;}text+=chunk;}
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')){const e=Error('Use application/json.');e.status=415;throw e;}
    try{const data=JSON.parse(text);if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data;}catch{throw Error('Invalid JSON request.');}
  }
  return async function(req,res){
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{return send(res,400,{error:'Invalid path.'});}
    const origin=req.headers.origin;
    if(origin){
      const host=req.headers.host;
      const same=origin==='http://'+host||origin==='https://'+host;
      if(!same&&!origins.includes(origin))return send(res,403,{error:'This website origin is not allowed by the backend.'});
      res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
      res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, DELETE, OPTIONS');
    }
    if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
    if(!pathname.startsWith('/api/')){
      if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'Method not allowed.'});
      const file=staticFiles[pathname];if(!file)return send(res,404,{error:'Not found.'});
      try{const ext=path.extname(file),image=ext==='.webp',type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp'}[ext];res.writeHead(200,{'Content-Type':type+(image?'':'; charset=utf-8'),'Cache-Control':image?'public, max-age=3600':'no-cache'});return res.end(req.method==='HEAD'?undefined:readFileSync(path.join(root,file)));}catch{return send(res,404,{error:'Not found.'});}
    }
    const ip=req.socket.remoteAddress||'unknown',minute=Math.floor(Date.now()/60000),entry=limits.get(ip);
    if(!entry||entry.minute!==minute)limits.set(ip,{minute,count:1});else if(++entry.count>120){res.setHeader('Retry-After','60');return send(res,429,{error:'Too many requests. Try again in a minute.'});}
    if(limits.size>10000)for(const [key,value] of limits)if(value.minute<minute)limits.delete(key);
    try{
      if(req.method==='GET'&&pathname==='/api/health')return send(res,200,{ok:true,database:'SQLite',version:2});
      if(req.method==='GET'&&pathname==='/api/catalog')return send(res,200,DB.getCatalog(db));
      if(req.method==='POST'&&pathname==='/api/session'){await body(req);return send(res,201,DB.createSession(db));}
      if(req.method==='POST'&&pathname==='/api/check'){const p=await body(req),data=DB.getCatalog(db);return send(res,200,PC.check(data,p.selection,p.bundleId,p.quotes));}
      if(req.method==='POST'&&pathname==='/api/optimize'){const p=await body(req);return send(res,200,PC.optimize(DB.getCatalog(db),p.budgetCents,p.goal,p.includeBundles!==false));}
      const owner=DB.authenticate(db,req.headers.authorization);if(!owner)return send(res,401,{error:'This workspace session has expired. Reconnect to create a new workspace.'});
      if(pathname==='/api/builds'){
        if(req.method==='GET')return send(res,200,{builds:DB.listBuilds(db,owner)});
        if(req.method==='POST'){const p=await body(req);return send(res,201,DB.saveBuild(db,owner,p));}
        return send(res,405,{error:'Method not allowed.'});
      }
      const match=/^\/api\/builds\/([a-f0-9-]{36})$/.exec(pathname);
      if(match){
        const id=match[1],existing=DB.getBuild(db,owner,id);if(!existing)return send(res,404,{error:'Build not found.'});
        if(req.method==='GET')return send(res,200,existing);
        if(req.method==='PUT')return send(res,200,DB.saveBuild(db,owner,await body(req),id));
        if(req.method==='DELETE'){db.prepare('DELETE FROM builds WHERE id=? AND session_id=?').run(id,owner);return send(res,200,{deleted:true});}
        return send(res,405,{error:'Method not allowed.'});
      }
      return send(res,404,{error:'Not found.'});
    }catch(e){
      if(e.code?.startsWith('ERR_SQLITE')){logger.error('Database operation failed:',e.code);return send(res,500,{error:'Database operation failed.'});}
      send(res,e.status||400,{error:e.message||'Request failed.'});
    }
  };
}
if(require.main===module){
  const filename=process.env.DATABASE_PATH||path.join(root,'var','pcparthub.sqlite');
  const db=DB.openDatabase(filename),port=Number(process.env.PORT||3000);
  const origins=(process.env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
  const server=http.createServer(createApp({db,origins}));server.requestTimeout=15000;server.headersTimeout=10000;
  server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('PCPartHub running at http://localhost:'+port));
  const shutdown=()=>server.close(()=>{db.close();process.exit(0);});process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
}
module.exports={createApp};
