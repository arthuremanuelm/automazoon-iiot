# Instalação

## Pré-requisitos

- Windows 10/11;
- Node.js;
- Node-RED;
- Eclipse Mosquitto;
- InfluxDB 2.x;
- Grafana;
- acesso de rede ao S7-1200;
- servidor OpenAI-compatible local opcional para a IA.

O repositório não distribui executáveis de terceiros, bancos, credenciais nem modelos de IA.

## Node-RED

Na pasta `node-red`, instale os módulos declarados:

```powershell
npm install
```

Importe `flows.json` no editor ou use-o como arquivo de fluxos do ambiente de desenvolvimento. Em seguida:

1. altere o endereço dos endpoints S7 para o IP real do CLP;
2. configure o broker MQTT;
3. configure URL, organização, bucket e token do InfluxDB;
4. configure SMTP e destinatários, caso o relatório por e-mail seja utilizado;
5. confira todos os endereços no TIA Portal;
6. mantenha os injetores de habilitação do controle real bloqueados até o teste supervisionado.

As credenciais devem ficar em `flows_cred.json`, que é ignorado pelo Git.

## Aplicativo

Na pasta `app`:

```powershell
node .\servidor-local.js
```

Abra `http://127.0.0.1:8090`. O servidor espera o Node-RED em `127.0.0.1:1880`.

## Portas locais

| Serviço | Porta |
|---|---:|
| Mosquitto | `1883` |
| Grafana | `3000` |
| InfluxDB | `8086` |
| Node-RED | `1880` |
| Automazoom Mobile | `8090` |
| IA local | `8130` |

## Pacote portátil

Os scripts em `scripts/` foram criados para a instalação portátil original e esperam subpastas de runtime que não estão neste repositório. Consulte [PACOTE_PORTATIL.md](PACOTE_PORTATIL.md).

## Teste seguro

1. inicie em simulação;
2. confirme leituras e timestamps;
3. verifique comunicação S7 online;
4. monitore `M1000.0` e `M1000.1` sem conectar as saídas, se possível;
5. valide emergência, reset e intertravamentos;
6. somente então habilite o controle real de forma supervisionada.

