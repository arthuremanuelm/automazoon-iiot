# Fluxos do Node-RED

`flows.json` contém a integração completa disponível no pacote revisado:

- leitura S7 dos sensores;
- telemetria MQTT;
- gravação e consulta no InfluxDB;
- API do aplicativo;
- simulação identificada;
- relatório semanal;
- integração com IA local;
- pedidos de válvula e bomba bloqueados por padrão.

## Configuração necessária

Depois de importar o fluxo:

1. configure o IP real do CLP nos endpoints S7;
2. confirme `MD60/MDI60`, `IW72`, `IW77`, `IW82` e o endereço definitivo do LMT100;
3. configure o InfluxDB e seu token localmente;
4. configure SMTP e substitua `usuario@example.com` pelos destinatários autorizados;
5. confira os tópicos MQTT;
6. configure o endpoint da IA local, se utilizado;
7. mantenha os controles físicos bloqueados até a validação dos intertravamentos.

## Credenciais

`flows_cred.json` não faz parte do repositório. O arquivo público possui somente valores de exemplo.

## Dependências

As dependências estão declaradas em `package.json`. Para instalá-las:

```powershell
npm install
```
