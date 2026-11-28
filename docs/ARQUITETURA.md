# Arquitetura

## Fluxo de dados

```mermaid
flowchart TD
    S["Sensores"] --> P["S7-1200 / TIA Portal"]
    P -->|"S7 ISO-on-TCP"| N["Node-RED"]
    N -->|"Telemetria"| M["Mosquitto MQTT"]
    N -->|"Séries temporais"| I["InfluxDB"]
    I --> G["Grafana"]
    N --> B["Servidor local :8090"]
    B --> A["Aplicativo web/mobile"]
    B --> Q["Qwen local :8130"]
```

## Responsabilidades

| Componente | Responsabilidade |
|---|---|
| CLP | Aquisição, lógica de processo, permissivos, intertravamentos e atuação física |
| Node-RED | Integração S7, MQTT, API, transformação de dados e escrita supervisionada dos pedidos |
| Mosquitto | Distribuição de telemetria entre os fluxos |
| InfluxDB | Persistência das séries temporais |
| Grafana | Visualização histórica e operacional |
| Servidor local | Entrega do aplicativo e proxy limitado para a API |
| IA local | Consultas em linguagem natural, sem autoridade sobre segurança ou emergência |

## Modos

- **Real:** dados recebidos do CLP e comandos submetidos aos intertravamentos físicos.
- **Simulação:** tópicos e estado virtual explicitamente identificados, sem atuação física.

## Caminho dos comandos

```mermaid
flowchart LR
    A["Aplicativo"] --> API["API local"]
    API --> N["Node-RED bloqueado por padrão"]
    N --> B["Bit de pedido M1000.x"]
    B --> I["Intertravamentos do CLP"]
    I --> O["Saída física"]
```

O retorno apresentado pelo aplicativo deve ser interpretado como estado lido do bit configurado. A confirmação física completa exige realimentação adequada do processo.

