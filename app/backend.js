'use strict';
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');const net=require('node:net');
const {classify,mode,intent,redact}=require('./domain');
const ROOT=path.resolve(__dirname,'..');
const DATA=process.env.AUTOMAZOOM_DATA_DIR||path.join(ROOT,'dados','mobile');
const sessions=path.join(DATA,'conversas');
const pending=new Map(),queues=new Map();
const MAX_SESSIONS=128,MAX_MESSAGES=60;
function atomic(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.'+crypto.randomUUID()+'.tmp';try{const fd=fs.openSync(temp,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(temp,file)}finally{try{fs.unlinkSync(temp)}catch{}}}
function validId(id){return typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)}
function load(id){if(!validId(id))throw Object.assign(Error('Sessão inválida'),{status:400});const file=path.join(sessions,id+'.json');if(!fs.existsSync(file))return {messages:[],requests:[]};try{const st=fs.statSync(file);if(st.size>600000)throw Error();return JSON.parse(fs.readFileSync(file,'utf8'))}catch{throw Object.assign(Error('Histórico local precisa de verificação; não foi sobrescrito.'),{status:500})}}
function save(id,record){fs.mkdirSync(sessions,{recursive:true});const files=fs.readdirSync(sessions).filter(n=>/^[a-f0-9]{32}\.json$/.test(n));if(!files.includes(id+'.json')&&files.length>=MAX_SESSIONS)throw Object.assign(Error('Limite de conversas do servidor atingido. Solicite arquivamento local.'),{status:507});record.messages=record.messages.slice(-MAX_MESSAGES);record.requests=record.requests.slice(-40);atomic(path.join(sessions,id+'.json'),record)}
async function locked(id,task){const previous=queues.get(id)||Promise.resolve();const next=previous.catch(()=>{}).then(task);queues.set(id,next);try{return await next}finally{if(queues.get(id)===next)queues.delete(id)}}
async function json(url,opts={},timeout=6000){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Object.assign(Error('Serviço local HTTP '+r.status),{status:502});return r.json()}
async function getState(){let data;try{data=await json('http://127.0.0.1:1880/api/mobile/v3/estado')}catch{data=await json('http://127.0.0.1:1880/api/automazoon/estado')}return {...data,modo:mode(data.modo),estadoTemperatura:classify(data.temperatura)}}
async function report(sendEmail=false){return json('http://127.0.0.1:1880/api/mobile/relatorio/semanal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enviarEmail:sendEmail===true})},18000)}
async function mqtt(){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port:1883});let done=false,buf=Buffer.alloc(0);const finish=ok=>{if(done)return;done=true;socket.destroy();resolve(ok)};socket.setTimeout(2500,()=>finish(false));socket.on('error',()=>finish(false));socket.on('connect',()=>{const client=Buffer.from('automazoom-health-'+crypto.randomBytes(3).toString('hex'));socket.write(Buffer.concat([Buffer.from([0x10,12+client.length,0,4,77,81,84,84,4,2,0,10,0,client.length]),client]))});socket.on('data',b=>{buf=Buffer.concat([buf,b]);if(buf.length>=4)finish(buf[0]===0x20&&buf[3]===0)});socket.on('close',()=>finish(false))})}
let healthCache=null,healthBusy=null;
async function services(){if(healthCache&&Date.now()-healthCache.at<10000)return healthCache.data;if(healthBusy)return healthBusy;healthBusy=(async()=>{const checks={nodeRed:()=>getState(),mqtt:async()=>{if(!await mqtt())throw Error()},influxdb:async()=>{const d=await json('http://127.0.0.1:8086/health');if(d.status!=='pass')throw Error()},grafana:async()=>{const d=await json('http://127.0.0.1:3000/api/health');if(d.database!=='ok')throw Error()},ia:async()=>{const d=await json('http://127.0.0.1:8130/health');if(d.status!=='ok')throw Error()}};const data={};await Promise.all(Object.entries(checks).map(async([k,fn])=>{try{await fn();data[k]={estado:'ativo',verificadoEm:new Date().toISOString()}}catch{data[k]={estado:'indisponivel',verificadoEm:new Date().toISOString()}}}));healthCache={at:Date.now(),data};return data})().finally(()=>healthBusy=null);return healthBusy}
async function answer(question,pin,remote){
 const action=intent(question);
 if(action==='refuse')return {resposta:'Comando recusado. A IA é somente leitura e não atua no CLP, motor, bomba, válvula, emergência ou processo.'};
 const st=await getState();const q=question.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const age=ts=>ts?' ('+Math.max(0,Math.floor((Date.now()-Date.parse(ts))/60000))+' min desde a leitura)':' (horário da leitura indisponível)';
 if(/pin/.test(q))return {resposta:'A versão atual do assistente é somente leitura e não utiliza PIN para comandar o processo.'};
 if(/relatorio/.test(q)){try{const r=await report(false);return {resposta:r.relatorio||r.resposta||'Relatório semanal sem conteúdo.'}}catch{return {resposta:'O relatório semanal ainda não está disponível no Node-RED. Importe o fluxo Mobile v3 e tente novamente.'}}}
 if(/historico/.test(q)){
 try{const h=await json('http://127.0.0.1:1880/api/mobile/historico');if(h.dados?.length)return {resposta:'Histórico consultado no InfluxDB (última hora):\n'+h.dados.slice(0,16).map(p=>new Date(p.em).toLocaleTimeString('pt-BR')+' • '+p.tipo+': '+p.valor+' • '+p.modo).join('\n')};}catch{}
 const points=st.historico||[];return {resposta:points.length?'Consulta ao InfluxDB indisponível. Registros recentes do Node-RED:\n'+points.slice(-12).map(p=>new Date(p.em).toLocaleTimeString('pt-BR')+' • '+p.modo+' • '+(p.temperatura??'sem temperatura')+' °C • nível bruto '+(p.nivelBruto??'indisponível')).join('\n'):'Histórico de medições ainda não disponível. A consulta ao InfluxDB não retornou dados.'}
 }
 if(/servic|mqtt|influx|grafana|qwen|node.red|conexao/.test(q)){const h=await services();return {resposta:'Verificações reais de disponibilidade:\n'+Object.entries(h).map(([k,v])=>k+': '+v.estado).join('\n')+'\nIsso não confirma toda a cadeia de gravação de dados.'}}
 if(/temperatura|nivel|pressao|leitura|motor|maquina|modo|estado|emergencia/.test(q))return {resposta:'Modo: '+st.modo+'.\nTemperatura LT3023: '+(st.temperatura??'indisponível')+' °C; '+st.estadoTemperatura+age(st.temperaturaAtualizadaEm)+'.\nNível LT3023 bruto: '+(st.nivelBruto??'indisponível')+'.\nPressão externa DP2200: '+(st.pressaoExterna??'indisponível')+' bar.\nPressão principal PN2594: '+(st.pressaoPrincipalBruta??st.pressaoPrincipal??'indisponível')+' raw.\nNível pontual LMT100: '+(st.nivelPontualDetectado===true?'50% atingido':st.nivelPontualDetectado===false?'abaixo de 50%':'indisponível')+'.\nMáquina/motor: '+(st.motor?.estado||'desconhecido')+'. Emergência: '+(st.emergencia?.acionada===true?'acionada':st.emergencia?.acionada===false?'normal':'desconhecida')+'. Leituras brutas ainda dependem de calibração.'};
 if(/projeto|automaz|funciona|arquitetura|bancada|clp/.test(q))return {resposta:'O Automazoom monitora um tanque didático por um CLP S7-1200. O LT3023 fornece nível e temperatura; o DP2200 demonstra pressão externa; o PN2594 representa a pressão principal; e o LMT100 funciona como detecção pontual próxima de 50%. O Node-RED recebe os dados, o InfluxDB armazena, o Grafana apresenta históricos e a ponte 8090 entrega os dados ao aplicativo. A IA é somente leitura e não envia comandos físicos.'};
 const health=await services();
 try{
  const result=await json('http://127.0.0.1:8130/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'qwen-local',stream:false,max_tokens:320,temperature:0.1,chat_template_kwargs:{enable_thinking:false},messages:[{role:'system',content:'Você é o assistente somente leitura do Automazoom Mobile, projeto IIoT SENAI. Responda em português em até 150 palavras. O LT3023 mede nível e temperatura; o DP2200 é pressão externa de amostra; o PN2594 é pressão principal; e o LMT100 indica a passagem da água pelo ponto próximo de 50%. Faixas de temperatura são demonstrativas, sem certificação. Use somente os dados JSON fornecidos; não invente medições, histórico, serviços, calibrações nem ações. Diferencie valor bruto de unidade de engenharia. Dados podem ser antigos: considere os timestamps. Nunca execute, sugira ou confirme comandos físicos. Emergência é somente leitura e pertence ao circuito físico. Se a informação não existir, diga indisponível. Dados reais consultados: '+JSON.stringify({estado:st,servicos:health})},{role:'user',content:question}]})},95000);
  const reply=result.choices?.[0]?.message?.content;
  if(!reply?.trim())throw Error('Resposta vazia');
  return {resposta:reply.trim(),comandoExecutado:false};
 }catch{
  return {resposta:'A IA local Qwen está indisponível, mas a API e as consultas diretas continuam funcionando. Estado atual: modo '+st.modo+', temperatura '+(st.temperatura??'indisponível')+' °C, nível bruto '+(st.nivelBruto??'indisponível')+', pressão externa '+(st.pressaoExterna??'indisponível')+' bar e pressão principal '+(st.pressaoPrincipalBruta??st.pressaoPrincipal??'indisponível')+' raw. Tente novamente quando o serviço IA local estiver ativo.',comandoExecutado:false,iaLocalDisponivel:false};
 }
}
async function ask(body,remote){
 const question=String(body.pergunta||'').trim();if(!question||question.length>2000)throw Object.assign(Error('Informe uma pergunta de até 2000 caracteres.'),{status:400});
 const id=body.sessao;
 // Compatibilidade com clientes antigos: resposta somente leitura/roteiro, sem criar sessão implícita.
 if(!id)return answer(question,body.pin,remote);
 if(!validId(id)||!/^[-a-zA-Z0-9]{16,80}$/.test(body.requestId||''))throw Object.assign(Error('Identificação inválida.'),{status:400});
 const key=id+':'+body.requestId;
 if(pending.has(key))return pending.get(key);
 if(pending.size>=8)throw Object.assign(Error('Servidor ocupado. Tente novamente.'),{status:503});
 const promise=locked(id,async()=>{const record=load(id);const existing=record.requests.find(r=>r.id===body.requestId);const digest=crypto.createHash('sha256').update(question).digest('hex');if(existing){if(existing.digest!==digest)throw Object.assign(Error('Identificador já utilizado.'),{status:409});return existing.answer}
 // Reserve capacity before executing any action.
 save(id,record);
 const result=await answer(question,body.pin,remote);
 const at=new Date().toISOString();record.messages.push({role:'user',text:redact(question),at},{role:'assistant',text:redact(result.resposta),at});
 const safe={...result,resposta:redact(result.resposta)};record.requests.push({id:body.requestId,digest,answer:safe});save(id,record);return safe});
 pending.set(key,promise);try{return await promise}finally{pending.delete(key)}
}
module.exports={getState,services,report,ask,load,atomic,DATA,validId,answer};
