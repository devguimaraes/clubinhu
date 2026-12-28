---
status: accepted
---
# An entry that recovers from mistakes

Quem recebia um `Invitation` tinha vários jeitos de ficar do lado de fora: errar o próprio e-mail gastava o convite, não havia como trocar a senha, e a confirmação do e-mail terminava em uma tela de login. Dava também para publicar sem `Profile`, e o post saía assinado por "Membro".

## Decisões consolidadas

1. **Confirmar o e-mail já deixa a pessoa dentro** (`autoSignInAfterVerification`), direto na carteirinha.
2. **E-mail errado se corrige sem outro convite.** O navegador que criou a conta guarda um cookie assinado por até 7 dias, e quem acerta a senha em outro aparelho recebe o mesmo cookie. Com ele, e só enquanto o e-mail não foi confirmado, a pessoa troca o endereço e recebe um link novo. O uso do convite continua contado uma vez só.
3. **Senha esquecida vira link de uma hora.** Trocar a senha encerra as sessões abertas em todos os aparelhos e, como o link só chega na caixa da pessoa, também confirma o e-mail.
4. **A tela não conta quem tem conta.** Cadastro repetido e pedido de senha respondem sempre a mesma coisa. Quem já tem conta recebe um e-mail avisando, também quando a pessoa pede para mandar de novo. Se o envio falha, a tela diz, igual para endereço com ou sem dono. O mesmo vale para a lista de espera: quem repete um e-mail recebe um link de saída que não apaga o primeiro pedido.
5. **O convite pode ser colado.** `/cadastro` aceita o link inteiro ou o código.
6. **Sem `Profile`, nenhuma tela do clube abre.** A pessoa vai para `/onboarding`. A exceção é `/conta/privacidade`, para baixar os dados ou excluir a conta.
7. **Cadastro por e-mail some quando não dá para entregar.** O remetente de teste do Resend (`@resend.dev`) só envia para o dono da conta. Com ele e com o login do Google ligado, a entrada mostra só o Google. O lembrete de live, que também vai por e-mail, some junto. Com domínio próprio, os dois voltam sozinhos.

## Considered Options

- **Contar o uso do convite só na confirmação:** um convite de uma pessoa abriria várias contas pendentes ao mesmo tempo.
- **Pedir a senha para corrigir o e-mail:** no aparelho em que a pessoa acabou de criar a conta seria um passo a mais. Em outro aparelho, a senha já é pedida no login.
- **Avisar na tela que o e-mail já tem conta:** ajuda quem esqueceu e também quem quer descobrir se alguém participa.

## Consequences

- Quem errou o e-mail e também esqueceu a senha precisa de outro convite.
- Conta que nunca confirmou o e-mail continua no banco e aparece em `/admin/membros` com o aviso "E-mail não confirmado".
- Gatilho para rever: o domínio próprio no Resend, que traz de volta o cadastro por e-mail.
