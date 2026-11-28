'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const backend=require('./backend');
const port=Number(process.env.AUTOMAZOON_APP_PORT||8090),root=__dirname;
const allowedFiles=new Set(['index.html','app.css','app.js','core.js','icon.svg','manifest.webmanifest','sw.js']);
const origins=new Set(['https://localhost','http://localhost','capacitor://localhost','http://127.0.0.1:3000','http://localhost:3000']);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
function authorizedOrigin(req,origin){
 if(!origin)return true;
 if(origins.has(origin))return true;
 try{
  const forwarded=String(req.headers['x-forwarded-proto']||'').split(',')[0].trim();
  const protocol=forwarded||((req.socket&&req.socket.encrypted)?'https':'http');
  return new URL(origin).origin===protocol+'://'+req.headers.host;
 }catch{return false}
}
function send(res,status,data){if(res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
async function body(req){const parts=[];let size=0;for await(const b of req){size+=b.length;if(size>10000)throw Object.assign(Error('Corpo muito grande'),{status:413});parts.push(b)}try{return JSON.parse(Buffer.concat(parts).toString('utf8')||'{}')}catch{throw Object.assign(Error('JSON inválido'),{status:400})}}
function proxy(req,res){const headers={...req.headers,host:'127.0.0.1:1880'};delete headers.origin;const p=http.request({hostname:'127.0.0.1',port:1880,path:req.url,method:req.method,headers},up=>{const h={...up.headers};delete h['access-control-allow-origin'];res.writeHead(up.statusCode||502,h);up.pipe(res)});p.setTimeout(10000,()=>p.destroy());p.on('error',()=>{if(!res.headersSent)send(res,502,{erro:'Node-RED indisponível'});else res.destroy()});req.pipe(p)}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 if(!authorizedOrigin(req,origin)){send(res,403,{erro:'Origem não autorizada'});return}
 if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin')}
 res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
 try{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&url.pathname==='/api/mobile/servicos')return send(res,200,await backend.services());
  const history=url.pathname.match(/^\/api\/mobile\/conversas\/([a-f0-9]{32})$/);
  if(req.method==='GET'&&history)return send(res,200,{messages:backend.load(history[1]).messages});
  if(req.method==='POST'&&['/api/ia/perguntar','/api/mobile/perguntar'].includes(url.pathname)){const data=await body(req);return send(res,200,await backend.ask(data,req.socket.remoteAddress||'local'))}
  if(req.method==='POST'&&url.pathname==='/api/mobile/relatorio/semanal'){const data=await body(req);return send(res,200,await backend.report(data.enviarEmail===true))}
  if(req.method==='GET'&&url.pathname==='/api/mobile/simulacao/valvula')return proxy(req,res);
  if(req.method==='POST'&&url.pathname==='/api/mobile/simulacao/valvula'){
   const data=await body(req);
   if(!['abrir','fechar'].includes(data.comando))return send(res,400,{erro:'Comando de simulação inválido'});
   req.url=url.pathname;
   const payload=Buffer.from(JSON.stringify({comando:data.comando}));
   const upstream=http.request({hostname:'127.0.0.1',port:1880,path:req.url,method:'POST',headers:{'Content-Type':'application/json','Content-Length':payload.length}},up=>{res.writeHead(up.statusCode||502,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});up.pipe(res)});
   upstream.setTimeout(10000,()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)send(res,502,{erro:'Simulador Node-RED indisponível'});else res.destroy()});upstream.end(payload);return;
  }
  if(req.method==='GET'&&url.pathname==='/api/mobile/controle/valvula')return proxy(req,res);
  if(req.method==='POST'&&url.pathname==='/api/mobile/controle/valvula'){
   const data=await body(req);
   if(!['abrir','fechar'].includes(data.comando))return send(res,400,{erro:'Comando de válvula inválido'});
   const payload=Buffer.from(JSON.stringify({comando:data.comando}));
   const upstream=http.request({hostname:'127.0.0.1',port:1880,path:url.pathname,method:'POST',headers:{'Content-Type':'application/json','Content-Length':payload.length}},up=>{res.writeHead(up.statusCode||502,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});up.pipe(res)});
   upstream.setTimeout(10000,()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)send(res,502,{erro:'Controle Node-RED indisponível'});else res.destroy()});upstream.end(payload);return;
  }
  if(req.method==='GET'&&url.pathname==='/api/mobile/controle/bomba')return proxy(req,res);
  if(req.method==='POST'&&url.pathname==='/api/mobile/controle/bomba'){
   const data=await body(req);
   if(!['ligar','desligar'].includes(data.comando))return send(res,400,{erro:'Comando de bomba inválido'});
   const payload=Buffer.from(JSON.stringify({comando:data.comando}));
   const upstream=http.request({hostname:'127.0.0.1',port:1880,path:url.pathname,method:'POST',headers:{'Content-Type':'application/json','Content-Length':payload.length}},up=>{res.writeHead(up.statusCode||502,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});up.pipe(res)});
   upstream.setTimeout(10000,()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)send(res,502,{erro:'Controle Node-RED indisponível'});else res.destroy()});upstream.end(payload);return;
  }
  // O proxy expõe somente a consulta compatível. APIs administrativas, demo e editor permanecem locais.
  if(req.method==='GET'&&['/api/automazoon/estado','/api/mobile/v3/estado','/api/mobile/historico'].includes(url.pathname))return proxy(req,res);
  if(url.pathname.startsWith('/api/'))return send(res,404,{erro:'Rota não disponível'});
  const relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).replace(/^\//,'');
  if(req.method!=='GET'||!allowedFiles.has(relative))return send(res,404,{erro:'Arquivo não disponível'});
  const content=await fs.promises.readFile(path.join(root,relative));res.writeHead(200,{'Content-Type':types[path.extname(relative)]||'text/plain','Cache-Control':'no-cache'});res.end(content);
 }catch(e){send(res,e.status||502,{erro:e.status?e.message:'Não foi possível consultar o serviço local.'})}
});
server.requestTimeout=120000;server.headersTimeout=10000;
if(require.main===module)server.listen(port,'0.0.0.0',()=>console.log('Automazoom Mobile: http://127.0.0.1:'+port));
module.exports=server;
