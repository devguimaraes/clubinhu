---
status: accepted
---
# Word game answers live in the database

A Palavrinha é um jogo de adivinhar uma palavra do universo de social media em até seis tentativas. Ela dá um motivo para voltar e um resultado para compartilhar, e é a única parte do clube aberta a quem não tem conta.

## Decisões consolidadas

1. **A lista de palavras fica só no banco.** Este repositório é público, e uma lista no código entregaria todas as respostas. O `Admin` cola a lista em `/admin/palavrinha`, uma por linha.
2. **O servidor confere cada palpite.** O navegador recebe o tamanho da palavra e as marcas. A palavra e a explicação só vão quando a rodada termina para aquela pessoa.
3. **Qualquer pessoa joga; só `Member` guarda sequência.** Quem abre um resultado compartilhado precisa conseguir jogar. As tentativas de um `Visitor` ficam em um cookie `httpOnly`, e o servidor refaz as marcas a cada visita. Quem cria a conta depois de jogar continua de onde parou.
4. **Uma rodada por vez, sem fechar a anterior à mão.** Vale a última que já começou. A mudança de quinzenal para diário é só o intervalo escolhido ao marcar as palavras.
5. **Olhos em vez de quadrados coloridos.** Olho aberto é lugar certo, olho de lado é outro lugar, olho fechado é "não tem". A identidade é nossa e o resultado não depende de enxergar a cor.
6. **Sem ranking e sem dicionário.** Qualquer sequência de letras do tamanho certo vale como palpite, porque muito termo da área não está em dicionário.

## Considered Options

- **Palavra sorteada por data, com a lista em uma variável do Worker:** dispensa tabela, mas pede deploy para corrigir um texto e não guarda a sequência.
- **Guardar as tentativas de visita no banco, por um identificador no cookie:** permitiria contar visitas, mas criaria registros de pessoas sem conta só para um jogo ([ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)).

## Consequences

- Quem apaga o cookie joga de novo. Não há prêmio, então não vale a pena impedir.
- Palpites têm limite por `Member` ou por IP (`guess`), como as outras ações.
- Sem palavra marcada, o jogo some do menu, da landing e do `sitemap.xml`.
- As tentativas entram na exportação de dados e somem com a conta.
