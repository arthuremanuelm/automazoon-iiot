# Automazoom Mobile v3.7.1

Interface web responsiva do Automazoon para monitoramento dos sensores, consulta ao assistente local e operação supervisionada da bomba e da válvula.

## Execução local

Pré-requisitos:

- Node.js compatível com os módulos nativos utilizados pelo servidor;
- Node-RED acessível em `http://127.0.0.1:1880`;
- fluxo `node-red/flows.json` importado e configurado.

No Windows, execute `INICIAR_APP.cmd`. Alternativamente:

```powershell
node .\servidor-local.js
```

Acesse `http://127.0.0.1:8090`.

## Leituras exibidas

- temperatura e nível do LT3023;
- pressão externa do DP2200;
- pressão principal bruta do PN2594;
- detecção pontual do LMT100;
- estado informado da bomba e da válvula;
- disponibilidade dos serviços locais.

## Controle físico

Os endpoints da bomba e da válvula apenas solicitam a escrita dos bits configurados no Node-RED. O CLP continua responsável por intertravamentos, emergência e atuação das saídas.

O controle real inicia bloqueado no Node-RED e deve ser habilitado manualmente somente durante testes supervisionados. Não publique a porta `8090` nem utilize túnel público sem autenticação, autorização e análise de riscos.

## Fluxo complementar

`IMPORTAR_NODE_RED_MOBILE_V3.json` contém os nós complementares da API móvel. O arquivo foi sanitizado para publicação: configure os destinatários de e-mail e as conexões locais depois da importação.

## Observações de bancada

- a versão visual indicada em `index.html` é `v3.7.1`;
- a configuração S7 atual usa `IW68` para o LMT100, enquanto documentação histórica mencionava `IW85`; confirme o endereço no TIA Portal antes de operar;
- o nível contínuo utiliza o valor processado em `MD60/MDI60`, limitado entre 0 e 100%;
- valores e faixas ainda sujeitos a calibração estão identificados como brutos.
