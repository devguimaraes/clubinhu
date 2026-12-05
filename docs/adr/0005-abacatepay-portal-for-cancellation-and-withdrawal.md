---
status: superseded by ADR-0008
---
# Delegate self-service cancellation to AbacatePay Customer Portal and track withdrawals internally

> Substituído pelo [ADR-0008](./0008-monthly-one-time-pix-in-mvp.md): o MVP iniciará com cobranças mensais avulsas via Pix na AbacatePay, com `Cancellation` interno (`NEXT_CYCLE`) e `Withdrawal` com estorno direto via API, evitando a dependência do Portal do Cliente (cujo reembolso é automático e sem aprovação do lojista).

A autogestão de `Cancellation` e atualização de meio de pagamento no adaptador do AbacatePay redirecionará o `User` para o Portal do Cliente do gateway, enquanto o `Withdrawal` (7 dias do CDC) será iniciado por um fluxo próprio no Clubinhu que registra um `WithdrawalRequest`, envia confirmação por e-mail, revoga o acesso imediatamente e encaminha o estorno pelo Portal do Cliente ou alerta o `Admin` no Dashboard.

## Considered Options

- **Chamar a API de cancelamento do lojista do AbacatePay diretamente no botão do app**: rejeitada porque a API v2 do AbacatePay aplica cancelamento imediato (`NOW`) quando acionada pelo lojista, quebrando a regra de acesso até o fim do ciclo pago (`NEXT_CYCLE`), e não oferece endpoint de estorno para assinaturas.
- **Agendar cancelamento por job interno na véspera da renovação**: rejeitada pelo risco operacional de falhas no agendador gerarem cobrança indevida após o pedido do cliente.
- **Portal do Cliente + protocolo interno de `WithdrawalRequest`**: alinha o comportamento real do AbacatePay à regra `NEXT_CYCLE` e garante trilha auditável exigida pelo Decreto 7.962/2013.

## Consequences

- A interface desacoplada de gateway de pagamento precisa suportar tanto provedores com portal hospedado (`getCustomerPortalUrl`) quanto futuros adaptadores (como Asaas) que permitam `NEXT_CYCLE` e estorno diretamente via API.
- A API de cancelamento imediato do lojista no AbacatePay continua sendo usada apenas em `Suspension` administrativa, onde o corte imediato é o comportamento desejado.
