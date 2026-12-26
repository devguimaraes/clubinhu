---
status: accepted
---
# Monthly goals in pairs

Cada `Member` pode ter uma meta por mês e fazer dupla com outro para acompanhar. A participação é voluntária: não há inscrição, cobrança nem ranking. A dupla conversa pelas mensagens diretas ([ADR-0015](./0015-direct-messages-by-polling-on-d1.md)).

## Decisões consolidadas

1. **Uma `Goal` por pessoa e por mês**, com índice único. O mês é gravado como `2027-01`, no fuso de São Paulo. A do mês seguinte pode ser criada a partir do dia 22, para a dupla começar junta.
2. **Quatro semanas fixas:** dias 1 a 7, 8 a 14, 15 a 21 e 22 ao fim. Cada semana aceita um `CheckIn`, que pode ser editado até ela acabar. Quem começa no meio do mês só vê as semanas que restam.
3. **Cada um escolhe a dupla.** Só convida quem tem meta aberta no mês, e só um convite fica pendente por vez. Quem aceita sem ter meta cria a sua no mesmo passo. Convite recusado ou dupla desfeita não pode ser repetido pela mesma pessoa no mesmo mês, mas o outro lado pode chamar.
4. **Convite e dupla são a mesma linha** (`goal_pairs`): pendente, aceito ou terminado. Duas pessoas que se convidam viram dupla na hora.
5. **Cada um escolhe quem vê a meta:** a dupla ou o clube todo. O texto dos registros é sempre só da dupla. O clube vê a meta, as semanas registradas e o resultado.
6. **Encerrar é dizer como terminou:** cumprida, cumprida em parte ou não cumprida. Pode ser feito a qualquer momento do mês, com direito a mudar de ideia, e durante o mês seguinte por quem esqueceu.
7. **Sair da dupla não pede motivo.** A meta continua, e o outro lado recebe um aviso. Bloquear a pessoa nas mensagens também desfaz a dupla, sem dizer que houve bloqueio.
8. **Avisos calculados na leitura**, como os outros. O lembrete aparece no quinto dia da semana sem registro e no dia 1 para quem não disse como terminou. Não há e-mail.
9. **A denúncia da meta usa `message_reports`**, com a coluna `target_type`, porque também copia um texto que o `Admin` não vê na tela.

## Considered Options

- **O `Admin` monta as duplas:** daria trabalho todo mês e juntaria gente que não se escolheu.
- **Sorteio entre inscritos:** bom com muita gente. Com o clube pequeno, sobra pessoa sem dupla e o par nem sempre faz sentido.
- **Tabela separada para convites:** duas tabelas para a mesma relação, com o risco de uma dizer que há dupla e a outra não.
- **Semana de segunda a domingo:** o mês teria quatro, cinco ou seis pedaços, e a meta é do mês.
- **Porcentagem da meta:** pede um número a quem tem meta sem número, como "atualizar o portfólio".

## Consequences

- A exportação de dados leva as metas, os registros e as duplas de quem pede, sem o texto do outro lado.
- Excluir a conta apaga metas, registros, duplas e as cópias denunciadas ([ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)).
- Conta suspensa some da lista do clube, e a dupla vê que a pessoa está fora.
- Meta de mês anterior não pode ser editada e só aparece para quem a criou.
- Gatilho para rever: gente pedindo dupla e não achando, sinal de que vale sugerir pares.
