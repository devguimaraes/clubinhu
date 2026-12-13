---
status: deferred
superseded_by: 0009-invite-only-mvp-on-cloudflare.md
---
# Start MVP billing with monthly one-time Pix charges on AbacatePay

Na Fase 1, o adaptador inicial do AbacatePay no `PaymentGateway` cobrará o `Plan` mensal por meio de cobranças avulsas de Pix renovadas a cada ciclo de 30 dias, em vez de usar assinaturas recorrentes (cartão e Pix Automático) nem o Portal do Cliente da AbacatePay.

A verificação da documentação oficial da AbacatePay em 05/12/2026 (`docs.abacatepay.com`) revelou três fatos que tornam o Pix avulso mensal a melhor escolha para destravar o MVP:

1. O **Pix Automático** exige liberação conta a conta pelo suporte (`ajuda@abacatepay.com`), inclusive no Modo Teste, além de coleta obrigatória de endereço no checkout e ausência de `retryPolicy` automática. Cartão recorrente e Assinaturas em produção também dependem de liberação adicional.
2. O **Portal do Cliente da AbacatePay** executa reembolsos automaticamente e sem aprovação do lojista para qualquer pagamento Pix ou cartão daquele checkout. Expor esse portal para `Cancellation` após os 7 dias do CDC criaria risco direto de autorreembolso indevido, invalidando a premissa central do [ADR-0005](./0005-abacatepay-portal-for-cancellation-and-withdrawal.md).
3. Cobranças avulsas de Pix (`POST /v2/checkouts/create` ou `POST /v2/transparents/create`) já funcionam no Modo Teste com chave API v2, dependem apenas da verificação padrão da conta em produção (CNPJ, site no ar com Termos, Privacidade, contato e CNPJ no rodapé; prazo de até 3 dias úteis) e oferecem **reembolso integral via API** (`POST /v2/checkouts/refund` ou `POST /v2/transparents/refund`).

## Considered Options

- **Aguardar liberação de Pix Automático e cartão na AbacatePay**: mantém cobrança automática desde o dia 1, mas bloqueia testes e lançamento do MVP na aprovação de suporte, exige coleta de endereço no checkout e expõe o risco de reembolso automático sem aprovação no Portal do Cliente.
- **Migrar para Asaas já na Fase 1**: oferece recorrência madura, mas adiciona custo de troca de provedor quando o operador já possui conta e chave API v2 na AbacatePay.
- **Pix avulso mensal na AbacatePay atrás do `PaymentGateway` (escolhida)**: destrava imediatamente o desenvolvimento e o lançamento do MVP sem adaptador de contingência, mantendo a porta `PaymentGateway` pronta para habilitar Pix Automático, cartão recorrente ou Asaas em evoluções futuras.

## Consequences

- Substitui o [ADR-0005](./0005-abacatepay-portal-for-cancellation-and-withdrawal.md) e refina o escopo inicial do adaptador AbacatePay no [ADR-0003](./0003-decoupled-payment-gateway-abacatepay.md).
- **`Cancellation` (`NEXT_CYCLE`) passa a ser 100% interno**: o Clubinhu marca `cancelAtPeriodEnd = true`, interrompe avisos e geração de novas cobranças para o próximo ciclo e preserva o acesso até `currentPeriodEnd`, sem redirecionar o `User` ao Portal do Cliente.
- **`Withdrawal` (7 dias, CDC art. 49) usa reembolso via API**: ao registrar `WithdrawalRequest` dentro dos 7 dias corridos da primeira contratação, o backend revoga o acesso imediatamente, envia e-mail de confirmação (Decreto 7.962/2013) e aciona a rota de reembolso da API v2 (com fallback de alerta ao `Admin` caso o saldo seja insuficiente ou a API retorne erro).
- **`GracePeriod` de 3 dias é governada pelo Clubinhu**: sem cobrança automática, o membro recebe lembretes de renovação antes do fim do ciclo e preserva o acesso por 3 dias após `currentPeriodEnd` (`status = past_due`) enquanto conclui o novo Pix.
- **Tradeoff assumido**: a renovação mensal exige ação ativa do `Member` para pagar um novo QR Code Pix a cada ciclo, o que tende a elevar o churn involuntário em comparação com débito automático ou cartão salvo.
