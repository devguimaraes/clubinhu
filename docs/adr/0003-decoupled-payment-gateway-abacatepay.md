---
status: deferred
superseded_by: 0009-invite-only-mvp-on-cloudflare.md
---
# Decoupled payment gateway starting with AbacatePay

A camada de cobrança será isolada atrás de uma interface de gateway no domínio de billing, iniciando a Fase 1 com o adaptador do AbacatePay (inicialmente via cobranças mensais avulsas em Pix, conforme o [ADR-0008](./0008-monthly-one-time-pix-in-mvp.md), e preparado para cartão recorrente e Pix Automático). Como o repositório será público em MIT e o AbacatePay condiciona a liberação de cartão e Pix Automático à aprovação da conta, manter o contrato desacoplado permite evoluir meios de pagamento ou adicionar Asaas ou Mercado Pago no futuro sem reescrever o ciclo de vida de `Subscription`, paywall ou webhooks internos.

## Considered Options

- **Integrar o AbacatePay diretamente nas rotas e regras de negócio**: mais rápido no curto prazo, mas cria lock-in alto caso a aprovação de meios de pagamento atrase ou outro operador do repo prefira outro gateway.
- **Começar pelo Asaas**: ecossistema mais maduro para assinaturas e NFS-e no Brasil, deixado como principal candidato a segundo adaptador.
- **Interface de gateway com AbacatePay como primeiro adaptador**: preserva a escolha do roadmap e mantém uma saída limpa para Asaas ou Mercado Pago.

## Consequences

- O domínio interno mantém máquina de estados própria para `Subscription`, `Cancellation` e `Withdrawal`, traduzindo webhooks específicos do provedor para eventos internos normalizados.
- O banco armazena o identificador do provedor (`provider`) junto aos IDs externos de cliente e assinatura para suportar migração ou coexistência futura de adaptadores.
