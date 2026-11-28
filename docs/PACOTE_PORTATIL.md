# Pacote portátil

O ambiente operacional original foi montado como um pacote portátil para Windows. Ele reúne executáveis, bancos locais, modelos de IA e arquivos de configuração necessários à demonstração na bancada.

Esses componentes não fazem parte do repositório por serem grandes, gerados localmente ou sensíveis. O GitHub contém os códigos-fonte, fluxos e documentação necessários para compreender e reconstruir a solução.

## Componentes esperados no ambiente local

- Mosquitto na porta `1883`;
- InfluxDB na porta `8086`;
- Node-RED na porta `1880`;
- Grafana na porta `3000`;
- servidor de IA local na porta `8130`;
- Automazoom Mobile na porta `8090`.

Use os scripts da pasta `scripts/` somente quando a estrutura portátil correspondente estiver instalada. Para encerrar, execute o script de parada antes de remover a unidade externa.

## Itens deliberadamente excluídos

- `runtime/` e executáveis de terceiros;
- modelos `.gguf`;
- bancos e volumes do InfluxDB e Grafana;
- logs e registros de PID;
- `flows_cred.json` e outras credenciais;
- backups e arquivos temporários;
- túneis públicos sem autenticação.

