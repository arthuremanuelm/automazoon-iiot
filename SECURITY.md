# Política de segurança

## Escopo

O Automazoon é um protótipo educacional. Os fluxos e o aplicativo não constituem um sistema de segurança funcional certificado.

## Regras de operação

- mantenha emergência, relé de segurança e intertravamentos no circuito físico e no CLP;
- não comande saídas físicas diretamente pelo aplicativo;
- use `M1000.0` e `M1000.1` somente como pedidos submetidos aos permissivos do CLP;
- bloqueie o controle real durante inicialização e perda de comunicação;
- evite religamento automático depois de emergência ou falha;
- valide o estado real do equipamento, não apenas o último comando enviado;
- realize testes físicos apenas com supervisão e área segura.

## Rede e acesso remoto

Os endpoints de controle não possuem autenticação adequada para exposição pública. Não publique as portas `1880` ou `8090` nem utilize túnel rápido para comandar a bancada. Acesso remoto exige, no mínimo, autenticação, autorização, registro de auditoria, limitação de requisições, TLS e análise formal de riscos.

## Credenciais

Nunca versione:

- `flows_cred.json`;
- tokens do InfluxDB;
- senhas de e-mail ou SMTP;
- senhas do Grafana ou Node-RED;
- chaves privadas, arquivos `.env` ou credenciais de Wi-Fi.

O fluxo público utiliza valores de exemplo. Credenciais reais devem ser configuradas somente no ambiente local.

## Relato responsável

Caso encontre uma vulnerabilidade, não publique credenciais nem detalhes de uma bancada ativa em uma issue pública. Entre em contato com o mantenedor do repositório por um canal privado.
