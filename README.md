# Automazoon IIoT

Plataforma educacional de **Internet Industrial das Coisas (IIoT)** para aquisição, armazenamento, visualização e supervisão de uma bancada de processo com CLP Siemens S7-1200.

> Projeto acadêmico em desenvolvimento. Não é um sistema de segurança certificado nem deve ser utilizado em produção sem análise de riscos, autenticação e validação de engenharia.

## Visão geral

O Automazoon conecta sensores e atuadores de uma bancada didática a uma camada de software composta por Node-RED, MQTT, InfluxDB, Grafana, aplicativo web/mobile e um assistente de IA local.

```mermaid
flowchart LR
    S["Sensores industriais"] --> C["CLP S7-1200"]
    C --> N["Node-RED"]
    N --> M["MQTT"]
    N --> I["InfluxDB"]
    I --> G["Grafana"]
    N --> A["Automazoom Mobile"]
    A --> Q["IA local somente leitura"]
```

## Funcionalidades

- leitura de temperatura, nível e pressão pelo CLP;
- integração S7 entre o CLP e o Node-RED;
- publicação de telemetria por MQTT;
- armazenamento de séries temporais no InfluxDB;
- dashboards no Grafana;
- aplicativo responsivo para monitoramento e sinótico;
- relatório semanal com envio de e-mail configurável;
- assistente local para consultas do processo;
- pedidos supervisionados de bomba e válvula por bits de memória do CLP;
- modo de simulação separado da operação física.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Controle | Siemens S7-1200 e TIA Portal |
| Orquestração | Node-RED |
| Mensageria | MQTT / Eclipse Mosquitto |
| Séries temporais | InfluxDB |
| Visualização | Grafana |
| Aplicação | Node.js, HTML, CSS e JavaScript |
| IA local | Modelo Qwen executado localmente |

## Instrumentação e endereçamento

| Dispositivo | Função | Endereço atual |
|---|---|---:|
| LT3023 | Nível contínuo processado | `MD60/MDI60` |
| LT3023 | Temperatura | `IW72` |
| DP2200 | Pressão externa | `IW77` |
| PN2594 | Pressão principal bruta | `IW82` |
| LMT100 | Nível pontual | `IW68`* |
| Válvula | Pedido do aplicativo | `M1000.0` |
| Bomba | Pedido do aplicativo | `M1000.1` |

\* A configuração atual do endpoint S7 usa `IW68`; alguns rótulos e documentos históricos mencionavam `IW85`. Confirme o endereço no TIA Portal antes de operar.

## Segurança operacional

O aplicativo e o Node-RED não substituem o circuito de segurança. Os comandos remotos escrevem apenas bits de pedido. Emergência, permissivos, intertravamentos e acionamento das saídas permanecem sob responsabilidade do CLP e do circuito físico.

O controle real inicia bloqueado e exige habilitação manual no Node-RED. Não exponha as portas do aplicativo ou do Node-RED à internet sem autenticação e análise de riscos. Consulte [SECURITY.md](SECURITY.md).

## Estrutura do repositório

```text
app/           Aplicativo web/mobile e servidor local
node-red/      Fluxos, dependências e configuração do Node-RED
scripts/       Inicialização, parada e verificação do pacote portátil
docs/          Arquitetura, instalação, API e endereçamento
grafana/       Espaço para dashboards exportados
influxdb/      Espaço para consultas Flux e exemplos
tia-portal/    Espaço para documentação e exportações do CLP
diagramas/     Diagramas técnicos
screenshots/   Evidências visuais do projeto
```

Runtimes, modelos de IA, bancos de dados, logs, APKs e credenciais não são versionados.

## Como começar

1. Leia [docs/INSTALACAO.md](docs/INSTALACAO.md).
2. Configure os endereços conforme [docs/ENDERECAMENTO.md](docs/ENDERECAMENTO.md).
3. Importe `node-red/flows.json` e configure as credenciais localmente.
4. Inicie os serviços e abra `http://127.0.0.1:8090`.
5. Antes de qualquer teste físico, valide todos os intertravamentos no TIA Portal.

## Situação atual

- aplicativo web/mobile: versão `3.7.1`;
- leitura real dos sensores: implementada na bancada;
- nível LT3023: normalizado para 0–100%;
- controle da válvula em `M1000.0`: validado em bancada;
- controle da bomba em `M1000.1`: em validação final de comunicação e retorno;
- dashboards e documentação: em organização para publicação.

## Autoria

Repositório mantido por **Arthur Emanuel Martins**. Projeto desenvolvido em contexto educacional no SENAI/SC, com participação da equipe de alunos e orientação docente. Os créditos detalhados serão registrados conforme validação da equipe.

## Interface do aplicativo

### Monitoramento

![Tela de monitoramento](screenshots/app-monitor.png)

### Sinótico da bancada

![Sinótico da bancada](screenshots/app-sinotico.png)

### Controle da bancada

![Controle da bancada](screenshots/app-controle.png)

### Assistente de IA

![Assistente de IA](screenshots/app-ia.png)



## Dashboard Grafana

O dashboard exportado pode ser encontrado aqui:

[Baixar dashboard do Grafana](grafana/dashboard-automazoon.json)



## Equipe

### Arthur Emanuel Martins
Desenvolvimento e integração da plataforma Automazoon IIoT, incluindo Node-RED, MQTT, InfluxDB, Grafana, aplicativo mobile, documentação, testes e organização do projeto.

### Vinicius
Programação do CLP Siemens S7-1200 em Ladder, configuração do TIA Portal, integração com o inversor de frequência, escalonamento dos dados dos sensores e apoio na automação do processo.

### Matheus
Auxílio no desenvolvimento, testes, integração e validação das funcionalidades desenvolvidas por Arthur.

### Kaio
Auxílio na programação, testes e validação das funcionalidades desenvolvidas por Vinicius.
