'use strict';
function classify(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Sem dados';
  return value < 22 ? 'Extremamente baixa' : value <= 35 ? 'Normal' : value <= 40 ? 'Elevada' : value <= 45 ? 'Alerta' : 'Perigo';
}
function mode(value) { return value === 'simulacao' ? 'simulacao' : value === 'real' ? 'real' : 'desconhecido'; }
function intent(text) {
  const s=String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if (/\b(como|explique|explicar|procedimento)\b/.test(s)) return 'read';
  if (/\b(par|lig|deslig|rearm|reinici|acion|ativ|abr|fech|ajust|defin|coloc|aument|reduz|simul|inici|execut)\w*\b/.test(s) && /\b(motor|maquina|bomba|valvula|clp|aquec|temperatura|nivel|pressao|parada|roteiro|demonstracao|demo)\w*\b/.test(s)) return 'refuse';
  return 'read';
}
function redact(text) { return /\b(pin|senha|password|credencia|token)\b/i.test(String(text)) ? '[Conteúdo de autenticação não armazenado]' : String(text).slice(0,6000).replace(/\b\d{6,12}\b/g,'[número protegido]'); }
module.exports={classify,mode,intent,redact};
