# Automazoon SENAI - pacote portatil

## No computador do SENAI

1. Copie a pasta inteira para uma unidade local ou mantenha-a em SSD/pendrive rapido.
2. Feche os containers do Docker que estejam usando as portas 1880, 1883, 3000, 8086 ou 8130.
3. Execute `VERIFICAR_PC.cmd`.
4. Execute `INICIAR_AUTOMAZOON.cmd`.
5. Aguarde o dashboard abrir automaticamente.

Para encerrar corretamente, execute `PARAR_AUTOMAZOON.cmd` antes de remover o SSD ou pendrive.

## Observacoes

- O pacote e uma copia privada do ambiente de Arthur.
- Ele contem credenciais do Node-RED, Grafana, InfluxDB e e-mail.
- Nao publique, envie ou compartilhe a pasta.
- A IA pode solicitar somente a parada controlada simulada com confirmacao.
- Parada de emergencia real permanece independente da IA e do Node-RED.
