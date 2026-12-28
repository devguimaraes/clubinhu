---
status: accepted
---
# Word game answers live in the database

A Palavrinha é um jogo de adivinhar uma palavra do universo de social media em até seis tentativas. Ela dá um motivo para voltar e um resultado para compartilhar, e é a única parte do clube aberta a quem não tem conta.

## Decisões consolidadas

1. **A lista de palavras fica só no banco.** Este repositório é público, e uma lista no código entregaria todas as respostas. O `Admin` cola a lista em `/admin/palavrinha`, uma por linha.
2. **O servidor confere cada palpite.** O navegador recebe o tamanho da palavra, as marcas e a parte da dica que já vale. A palavra só vai quando a rodada termina para aquela pessoa.
3. **Qualquer pessoa joga; só `Member` guarda sequência.** Quem abre um resultado compartilhado precisa conseguir jogar. As tentativas de um `Visitor` ficam em um cookie `httpOnly`, e o servidor refaz as marcas a cada visita. Quem cria a conta depois de jogar continua de onde parou.
4. **Uma palavra por dia, em fila.** A palavra nova entra à meia-noite de Brasília, sem fechar a anterior à mão: vale a última que já começou. O `Admin` não escolhe data nem intervalo. O que ele cola entra no fim da fila, e apagar uma palavra adianta as seguintes. Se a fila acaba, a última continua no ar.
5. **Uma dica só, mostrada em duas partes.** A primeira frase aparece desde o começo e o resto depois de três erros. No fim, o mesmo texto explica a palavra. Se a dica citar a palavra, o servidor cobre o trecho antes de enviar.
6. **Olhos em vez de quadrados coloridos.** Olho aberto é lugar certo, olho de lado é outro lugar, olho fechado é "não tem". A identidade é nossa e o resultado não depende de enxergar a cor.
7. **Sem ranking e sem dicionário.** Qualquer sequência de letras do tamanho certo vale como palpite, porque muito termo da área não está em dicionário.

## Considered Options

- **Palavra sorteada por data, com a lista em uma variável do Worker:** dispensa tabela, mas pede deploy para corrigir um texto e não guarda a sequência.
- **Escolher o intervalo entre as palavras:** foi assim no começo, com 15 dias. Uma lista marcada de dois em dois dias mostrou que a escolha só atrapalhava.
- **Um campo para a dica e outro para a explicação:** pediria dois textos por palavra, por dia, para dizer quase a mesma coisa.
- **Guardar as tentativas de visita no banco, por um identificador no cookie:** permitiria contar visitas, mas criaria registros de pessoas sem conta só para um jogo ([ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)).

## Consequences

- Quem apaga o cookie joga de novo. Não há prêmio, então não vale a pena impedir.
- Palpites têm limite por `Member` ou por IP (`guess`), como as outras ações.
- A coluna `explanation` guarda a dica. O nome ficou porque migration não renomeia coluna.
- Sem palavra marcada, o jogo some do menu, da landing e do `sitemap.xml`.
- As tentativas entram na exportação de dados e somem com a conta.
