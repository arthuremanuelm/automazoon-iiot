(function(root){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function retry(task,wait=sleep){let last;for(let attempt=0;attempt<3;attempt++){try{return await task(attempt)}catch(e){last=e;if(e.noRetry||attempt===2)throw e;await wait(700*(attempt+1))}}throw last}
  function value(v){return typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('pt-BR',{maximumFractionDigits:1}):'—'}
  function age(ts,now=Date.now()){const t=Date.parse(ts);if(!Number.isFinite(t))return 'Sem leitura';const minutes=Math.max(0,Math.floor((now-t)/60000));return minutes>=5?'Último dado recebido há '+minutes+' min':new Date(t).toLocaleTimeString('pt-BR')}
  function server(raw){
    const u=new URL(raw);
    if(u.protocol!=='http:'&&u.protocol!=='https:')throw Error('Use http:// ou https://');
    if(u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Informe apenas o endereço, sem caminho, usuário ou senha');
    const local=/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[a-z\d-]+\.local)$/i.test(u.hostname);
    if(u.protocol==='http:'&&!local)throw Error('Para endereço externo, use um link HTTPS');
    return u.origin;
  }
  const api={retry,value,age,server};if(typeof module!=='undefined')module.exports=api;else root.MobileCore=api;
})(globalThis);
