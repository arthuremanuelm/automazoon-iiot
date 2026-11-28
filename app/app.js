'use strict';
const $=id=>document.getElementById(id);
const C=MobileCore;
const initial=location.protocol.startsWith('http')&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1'?location.origin:(location.port==='8090'?location.origin:'http://192.168.137.1:8090');
let saved=localStorage.getItem('automazoon.server');
if(!saved||saved.includes('192.168.1.5')||saved.endsWith(':1880'))saved=initial;
let server;try{server=C.server(saved)}catch{server=initial}
const state={server,busy:false,halted:false,last:null,chatBusy:false,pending:null};
let session=localStorage.getItem('automazoom.session');
if(!/^[a-f0-9]{32}$/.test(session||'')){session=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem('automazoom.session',session)}
localStorage.setItem('automazoon.server',server);
const media=matchMedia('(prefers-color-scheme: dark)');
function theme(){const t=localStorage.getItem('automazoom.theme')||'system';document.documentElement.dataset.theme=t==='system'?(media.matches?'dark':'light'):t}
media.addEventListener('change',theme);theme();

async function request(path,options={},timeout=15000){
  return C.retry(async()=>{
    let response;try{response=await fetch(state.server+path,{...options,signal:AbortSignal.timeout(timeout),cache:'no-store'})}catch(e){if(e.name==='TimeoutError')throw Error('Tempo esgotado ao consultar '+state.server);throw Error('Rede indisponível ou endereço inacessível: '+e.message)}
    let data;try{data=await response.json()}catch{throw Error('Resposta inválida do servidor')}
    if(!response.ok){const e=Error(data.erro||data.resposta||'API HTTP '+response.status);e.status=response.status;e.noRetry=response.status>=400&&response.status<500;throw e}
    return data;
  });
}
async function readState(){try{return await request('/api/mobile/v3/estado')}catch(e){if(e.status!==404)throw e;return request('/api/automazoon/estado')}}
const number=(...values)=>{for(const value of values){const n=Number(value);if(value!==null&&value!==''&&value!==undefined&&Number.isFinite(n))return n}return null};
const display=value=>value===null?'—':C.value(value);
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
function levelPercent(data,raw){
  const measured=number(data.nivelPercentual);
  if(measured!==null)return {value:clamp(measured,0,100),estimated:false};
  if(raw===null)return {value:null,estimated:false};
  const minimum=number(data.nivelMinimoBruto,data.nivelRawMin,0);
  const maximum=number(data.nivelMaximoBruto,data.nivelRawMax,27648);
  // A entrada analógica Siemens usa 0..27648 como faixa útil. O LT3023
  // retorna um valor próximo de 32768 quando fica abaixo da faixa de medição.
  if(raw>maximum)return {value:0,estimated:true,belowRange:true};
  if(maximum<=minimum)return {value:null,estimated:false};
  return {value:clamp((raw-minimum)*100/(maximum-minimum),0,100),estimated:true};
}

function render(data){
  state.last=data;
  const temperature=number(data.temperatura,data.temperaturaLT3023);
  const level=number(data.nivelBruto,data.nivelLT3023Bruto);
  const externalPressure=number(data.pressaoExterna,data.pressaoDP2200,data.pressao);
  const mainPressure=number(data.pressaoPrincipal,data.pressaoPrincipalBruta,data.pressaoPN2594);
  const pointRaw=number(data.nivelPontualBruto,data.nivelLMT100Bruto,data.lmt100);
  const pointDetected=typeof data.nivelPontualDetectado==='boolean'?data.nivelPontualDetectado:(pointRaw===null?null:pointRaw>5);
  const mainUnit=data.pressaoPrincipalUnidade||'raw';

  $('temperatureValue').textContent=display(temperature);
  $('levelValue').textContent=display(level);
  $('levelHint').textContent=level===null?'Nenhuma leitura':'Valor bruto • IW68';
  $('externalPressureValue').textContent=display(externalPressure);
  $('mainPressureValue').textContent=display(mainPressure);
  $('mainPressureUnit').textContent=mainUnit;
  $('pointLevelValue').textContent=pointDetected===true?'50% atingido':pointDetected===false?'Abaixo de 50%':'Sem dados';
  $('temperatureState').textContent=data.estadoTemperatura||'Sem dados';
  $('temperatureState').className='badge'+(['Elevada','Alerta','Perigo','Extremamente baixa'].includes(data.estadoTemperatura)?' warning':'');
  $('modeBadge').textContent=data.modo==='simulacao'?'SIMULAÇÃO':data.modo==='real'?'PROCESSO REAL':'MODO DESCONHECIDO';
  $('modeBadge').classList.toggle('real',data.modo==='real');
  const motor=data.motor?.estado||'Desconhecido';
  $('motorState').textContent=motor;
  const emergency=typeof data.emergencia?.acionada==='boolean'?(data.emergencia.acionada?'ACIONADA':'Normal'):'Desconhecida';
  $('emergencyState').textContent=emergency;
  $('emergencyState').style.color=emergency==='ACIONADA'?'var(--danger)':'';

  const percent=levelPercent(data,level);
  $('synopticTemperature').textContent=temperature===null?'— °C':display(temperature)+' °C';
  $('synopticLevel').textContent=percent.value===null?'—':display(percent.value)+'%';
  $('synopticExternalPressure').textContent=externalPressure===null?'— bar':display(externalPressure)+' bar';
  $('synopticMainPressure').textContent=mainPressure===null?'— '+mainUnit:display(mainPressure)+' '+mainUnit;
  $('pointSensor').classList.toggle('detected',pointDetected===true);
  $('tankWater').style.height=(percent.value??0)+'%';
  $('synopticStatus').textContent=percent.value===null?'Sem dados':display(percent.value)+'%';
  const motorActive=/ligad|ativ|funcion|rodando/i.test(motor);
  $('processPump').classList.toggle('active',motorActive);
  $('processPump').setAttribute('aria-label','Bomba '+motor);
  document.querySelectorAll('.pipe').forEach(pipe=>pipe.classList.toggle('active',motorActive&&emergency!=='ACIONADA'));
  age();
}
function age(){if(!state.last)return;const timestamps=[state.last.atualizadoEm,state.last.temperaturaAtualizadaEm,state.last.nivelAtualizadoEm,state.last.pressaoAtualizadaEm,state.last.nivelPontualAtualizadoEm].filter(Boolean).map(Date.parse).filter(Number.isFinite);const latest=timestamps.length?new Date(Math.max(...timestamps)).toISOString():null;$('lastUpdate').textContent=C.age(latest);$('levelAge').textContent=state.last.nivelAtualizadoEm&&Date.now()-Date.parse(state.last.nivelAtualizadoEm)>=300000?'Nível: '+C.age(state.last.nivelAtualizadoEm).toLowerCase():''}

const serviceNames={nodeRed:'Node-RED',mqtt:'MQTT',influxdb:'InfluxDB',grafana:'Grafana',ia:'IA local'};
function services(data={}){$('serviceList').replaceChildren();for(const [key,name]of Object.entries(serviceNames)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;const s=data[key]?.estado;dd.textContent=s==='ativo'?'Verificado':s==='indisponivel'?'Indisponível':'Desconhecido';dd.className=s==='ativo'?'up':'';if(data[key]?.verificadoEm)dd.title='Verificado em '+new Date(data[key].verificadoEm).toLocaleTimeString('pt-BR');$('serviceList').append(dt,dd)}}
let serviceAt=0;
async function refresh(manual=false){
  if(state.busy||(!manual&&state.halted))return;
  state.busy=true;$('refreshButton').disabled=true;$('serverLabel').textContent=state.server;
  try{const data=await readState();render(data);state.halted=false;$('connectionLabel').textContent='API Node-RED conectada';$('errorBanner').hidden=true;
    if(Date.now()-serviceAt>15000){serviceAt=Date.now();try{services(await request('/api/mobile/servicos'))}catch{services()}}
  }catch(e){state.halted=true;$('connectionLabel').textContent='Falha na API';services();$('errorText').textContent='Não foi possível atualizar após até duas novas tentativas. '+e.message;$('errorBanner').hidden=false}
  finally{state.busy=false;$('refreshButton').disabled=false}
}

function message(text,type,time){const el=document.createElement('div');el.className='message '+type;const label=document.createElement('small');label.textContent=(type==='user'?'Você':'Assistente')+(time?' • '+new Date(time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'');el.append(label,document.createTextNode(text));$('chatMessages').append(el);$('chatMessages').scrollTop=$('chatMessages').scrollHeight}
async function history(){try{const data=await request('/api/mobile/conversas/'+session);$('chatMessages').replaceChildren();for(const m of data.messages||[])message(m.text,m.role,m.at);if(!data.messages?.length)message('Olá. Posso consultar os dados, explicar o projeto e ajudar a interpretar o relatório. Não envio comandos físicos ao CLP.','assistant');$('chatNotice').textContent=''}catch(e){$('chatNotice').textContent='Histórico indisponível: '+e.message}}
async function ask(){
  if(state.chatBusy||!state.pending)return;
  const p=state.pending;state.chatBusy=true;$('sendButton').disabled=true;$('sendButton').textContent='Enviando…';$('chatRetry').hidden=true;$('chatNotice').textContent='Consultando o servidor…';
  try{const data=await request('/api/ia/perguntar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pergunta:p.question,sessao:session,requestId:p.id})},110000);message(data.resposta||'Resposta indisponível.','assistant');state.pending=null;$('chatNotice').textContent=''}
  catch(e){if([403,409,423,428,429].includes(e.status)){message(e.message,'assistant');state.pending=null;$('chatNotice').textContent=''}else{$('chatNotice').textContent='Falha de comunicação após até duas novas tentativas. '+e.message;$('chatRetry').hidden=false}}
  finally{state.chatBusy=false;$('sendButton').disabled=false;$('sendButton').textContent='Enviar'}
}
function submitQuestion(question){const q=String(question||'').trim();if(!q||state.chatBusy)return;if(state.pending){$('chatNotice').textContent='Tente novamente a mensagem pendente antes de enviar outra.';return}state.pending={question:q,id:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')};$('questionInput').value='';message(/\b(pin|senha|password)\b|\b\d{6,12}\b/i.test(q)?'[Conteúdo de autenticação ocultado]':q,'user');ask()}
$('questionForm').addEventListener('submit',e=>{e.preventDefault();submitQuestion($('questionInput').value)});
$('chatRetry').onclick=()=>ask();
document.querySelectorAll('[data-question]').forEach(button=>button.onclick=()=>submitQuestion(button.dataset.question));

async function report(sendEmail=false){
  const button=sendEmail?$('emailReport'):$('generateReport');button.disabled=true;$('reportStatus').textContent=sendEmail?'Preparando e enviando…':'Consultando os últimos sete dias…';
  try{const data=await request('/api/mobile/relatorio/semanal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enviarEmail:sendEmail})},20000);$('reportOutput').textContent=data.relatorio||data.resposta||'Relatório sem conteúdo.';$('reportOutput').hidden=false;$('reportStatus').textContent=sendEmail?(data.emailEnviado?'Relatório enviado por e-mail.':'Relatório gerado; envio não confirmado.'):'Relatório atualizado.'}
  catch(e){$('reportStatus').textContent='Relatório indisponível: '+e.message+'. Importe o fluxo Mobile v3 no Node-RED.'}
  finally{button.disabled=false}
}
$('generateReport').onclick=()=>report(false);
$('emailReport').onclick=()=>report(true);

let realValveBusy=false;
async function refreshRealValve(){
  try{const result=await request('/api/mobile/controle/valvula',{},5000);
    const readable=typeof result.valorLido==='boolean'?result.valorLido:result.ultimoComando;
    $('realValveState').textContent=!result.habilitado?'Bloqueado no Node-RED':readable===true?'Pedido abrir ativo':readable===false?'Pedido fechar ativo':'Habilitado, aguardando leitura';
    $('openRealValve').disabled=realValveBusy||!result.habilitado;$('closeRealValve').disabled=realValveBusy||!result.habilitado;
    $('realValveNotice').textContent=result.habilitado?'Endereço configurado: '+(result.endereco||'M1000.0'):'Use o nó “HABILITAR CONTROLE REAL” somente após conferir o endereço no TIA.';
  }catch(e){$('realValveState').textContent='Fluxo real indisponível';$('openRealValve').disabled=true;$('closeRealValve').disabled=true;$('realValveNotice').textContent=e.message}
}
async function commandRealValve(comando){
  if(realValveBusy)return;realValveBusy=true;$('openRealValve').disabled=true;$('closeRealValve').disabled=true;
  $('realValveNotice').textContent='Enviando pedido ao Node-RED…';
  try{const result=await request('/api/mobile/controle/valvula',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({comando})},5000);
    $('realValveState').textContent=result.valor===true?'Pedido abrir enviado':'Pedido fechar enviado';
    $('realValveNotice').textContent='Pedido enviado para '+(result.endereco||'M1000.0')+'. Confirme o bit e os intertravamentos no TIA.';
  }catch(e){$('realValveNotice').textContent='Comando não confirmado: '+e.message}
  finally{realValveBusy=false;refreshRealValve()}
}
$('openRealValve').onclick=()=>commandRealValve('abrir');
$('closeRealValve').onclick=()=>commandRealValve('fechar');

let realPumpBusy=false;
async function refreshRealPump(){
  try{const result=await request('/api/mobile/controle/bomba',{},5000);
    const readable=typeof result.valorLido==='boolean'?result.valorLido:result.ultimoComando;
    $('realPumpState').textContent=!result.habilitado?'Bloqueado no Node-RED':readable===true?'Pedido ligar ativo':readable===false?'Pedido desligar ativo':'Habilitado, aguardando leitura';
    $('startRealPump').disabled=realPumpBusy||!result.habilitado;$('stopRealPump').disabled=realPumpBusy||!result.habilitado;
    $('realPumpNotice').textContent=result.habilitado?'Endereço configurado: '+(result.endereco||'M1000.1'):'Use o nó “HABILITAR CONTROLE REAL — BOMBA” após conferir o endereço no TIA.';
  }catch(e){$('realPumpState').textContent='Fluxo real indisponível';$('startRealPump').disabled=true;$('stopRealPump').disabled=true;$('realPumpNotice').textContent=e.message}
}
async function commandRealPump(comando){
  if(realPumpBusy)return;realPumpBusy=true;$('startRealPump').disabled=true;$('stopRealPump').disabled=true;
  $('realPumpNotice').textContent='Enviando pedido ao Node-RED…';
  try{const result=await request('/api/mobile/controle/bomba',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({comando})},5000);
    $('realPumpState').textContent=result.valor===true?'Pedido ligar enviado':'Pedido desligar enviado';
    $('realPumpNotice').textContent='Pedido enviado para '+(result.endereco||'M1000.1')+'. Confirme o bit e os intertravamentos no TIA.';
  }catch(e){$('realPumpNotice').textContent='Comando não confirmado: '+e.message}
  finally{realPumpBusy=false;refreshRealPump()}
}
$('startRealPump').onclick=()=>commandRealPump('ligar');
$('stopRealPump').onclick=()=>commandRealPump('desligar');

const tabs=['monitor','synoptic','control','assistant'];
for(const key of tabs)$(key+'Tab').onclick=()=>{for(const item of tabs){$(item).hidden=item!==key;$(item+'Tab').setAttribute('aria-selected',String(item===key))}if(key==='assistant')$('chatMessages').scrollTop=$('chatMessages').scrollHeight;if(key==='control'){refreshRealValve();refreshRealPump()}};
$('settingsButton').onclick=()=>{$('serverInput').value=state.server;$('themeInput').value=localStorage.getItem('automazoom.theme')||'system';$('settingsError').textContent='';$('settingsDialog').showModal()};
$('closeSettings').onclick=()=>$('settingsDialog').close();
$('settingsForm').onsubmit=e=>{e.preventDefault();try{const s=C.server($('serverInput').value.trim());const changed=s!==state.server;state.server=s;localStorage.setItem('automazoon.server',s);localStorage.setItem('automazoom.theme',$('themeInput').value);theme();$('settingsDialog').close();state.last=null;state.halted=false;serviceAt=0;refresh(true);if(changed){state.pending=null;history()}}catch(error){$('settingsError').textContent=error.message}};
$('retryButton').onclick=$('refreshButton').onclick=()=>refresh(true);
$('micButton').onclick=async()=>{
  if(state.chatBusy)return;$('chatNotice').textContent='Abrindo reconhecimento de voz…';
  try{if(window.Capacitor?.isNativePlatform?.()){const cap=window.Capacitor;if(typeof cap.nativePromise!=='function')throw Error('Ponte de voz nativa indisponível');const result=await cap.nativePromise('LocalVoice','listen',{});$('questionInput').value=result?.text||'';$('chatNotice').textContent=result?.text?'Confira a transcrição e toque em Enviar.':'Nenhuma fala foi reconhecida. Tente novamente.'}
    else{if(!window.isSecureContext)throw Error('O navegador não pode usar o microfone neste endereço HTTP local sem contexto seguro.');const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech)throw Error('Reconhecimento não disponível neste navegador');const rec=new Speech();rec.lang='pt-BR';rec.onresult=e=>{$('questionInput').value=e.results[0][0].transcript;$('chatNotice').textContent='Confira a transcrição e toque em Enviar.'};rec.onerror=e=>$('chatNotice').textContent='Transcrição indisponível: '+e.error+'. Você pode digitar.';rec.start()}}
  catch(e){$('chatNotice').textContent='Transcrição indisponível: '+e.message+' Você pode digitar.'}
};
services();refresh();history();setInterval(()=>refresh(),5000);setInterval(age,10000);
if('serviceWorker'in navigator)navigator.serviceWorker.getRegistrations().then(list=>list.forEach(r=>r.unregister())).catch(()=>{});
