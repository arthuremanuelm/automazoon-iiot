# API local

Base padrão: `http://127.0.0.1:8090`.

## Monitoramento

| Método | Rota | Finalidade |
|---|---|---|
| `GET` | `/api/mobile/v3/estado` | Estado consolidado do processo |
| `GET` | `/api/mobile/historico` | Histórico disponível para o aplicativo |
| `GET` | `/api/mobile/servicos` | Saúde dos serviços locais |
| `POST` | `/api/mobile/relatorio/semanal` | Geração do relatório semanal |
| `POST` | `/api/mobile/perguntar` | Consulta ao assistente local |

## Simulação

| Método | Rota | Corpo |
|---|---|---|
| `GET` | `/api/mobile/simulacao/valvula` | — |
| `POST` | `/api/mobile/simulacao/valvula` | `{"comando":"abrir"}` ou `{"comando":"fechar"}` |

## Controle supervisionado

| Método | Rota | Comandos |
|---|---|---|
| `GET` | `/api/mobile/controle/valvula` | Consulta de estado |
| `POST` | `/api/mobile/controle/valvula` | `abrir` ou `fechar` |
| `GET` | `/api/mobile/controle/bomba` | Consulta de estado |
| `POST` | `/api/mobile/controle/bomba` | `ligar` ou `desligar` |

Os endpoints físicos não possuem autenticação adequada para exposição pública e permanecem bloqueados no Node-RED até habilitação manual. Consulte [../SECURITY.md](../SECURITY.md).
