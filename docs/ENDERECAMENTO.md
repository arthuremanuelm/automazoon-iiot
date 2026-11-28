# Endereçamento da bancada

## Sensores

| Dispositivo | Variável | Endereço atual | Tratamento |
|---|---|---:|---|
| LT3023 | Nível contínuo | `MD60/MDI60` | Valor processado entre 0 e 100% |
| LT3023 | Temperatura | `IW72` | Conversão para °C conforme programa do CLP |
| DP2200 | Pressão externa | `IW77` | Referência atual: 4050 = 0 bar e 12180 = 5,1 bar |
| PN2594 | Pressão principal | `IW82` | Mantida como valor bruto durante a calibração |
| LMT100 | Nível pontual | `IW68` | Detecção discreta aproximada de 50% |

## Pedidos de controle

| Função | Endereço | Semântica |
|---|---:|---|
| Válvula | `M1000.0` | `1` solicita abertura; `0` solicita fechamento |
| Bomba | `M1000.1` | `1` solicita acionamento; `0` solicita desligamento |

Os bits não devem energizar as saídas sem os permissivos e intertravamentos do CLP.

## Observações de calibração

O LT3023 apresentou códigos de diagnóstico fora da faixa útil. O valor `32776`, interpretado como inteiro com sinal, corresponde a `-32760` e foi tratado como nível abaixo da faixa. Uma conversão de contingência histórica utilizou aproximadamente `40` como mínimo e `325` como máximo antes da normalização para 0–100%.

## Pendência conhecida

A configuração S7 atual associa o LMT100 a `IW68`; rótulos e documentos anteriores citavam `IW85`. Confirme o mapeamento online no TIA Portal e atualize este documento e os nomes dos nós depois da validação definitiva.

