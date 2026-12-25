---
status: accepted
---
# External sharing of posts is opt-in, per post, and decided only by the author

O clube é fechado, mas queremos que um `Post` possa virar um card animado no Instagram e em outras redes. O texto só sai do clube quando o autor libera aquele `Post`, um por um. O padrão é não liberar, inclusive para os posts que já existiam.

## Decisões consolidadas

1. **Só o autor decide.** Nem o `Admin` libera ou bloqueia por outra pessoa; para tirar algo do ar, a moderação apaga o `Post`.
2. **Sem liberação, sai só o tópico.** Qualquer `Member` ainda pode compartilhar, mas o card e o link mostram apenas o nome do `Topic` e a quantidade de comentários.
3. **Página pública mínima em `/p/[id]`.** Mostra texto, nome, área e olhos do autor quando liberado. Imagens, GIFs, arroba e comentários nunca aparecem. A página usa `noindex`, mas não é bloqueada no `robots.txt`, para que as redes leiam a prévia do link.
4. **O vídeo é gravado no aparelho** com `mediabunny` (MPL-2.0), carregado apenas quando a gravação começa. Nada é enviado ao servidor.

## Considered Options

- **Liberar por padrão, com opção de fechar:** mais alcance, mas quebra a promessa de que o que se escreve aqui fica aqui.
- **Gerar o vídeo no servidor:** resultado igual em todo aparelho, mas Workers não roda FFmpeg e o custo cresce a cada card.
- **Gravar no aparelho, com permissão por post (escolhida):** sem custo por card e sem mandar texto para outro serviço. Em troca, navegadores sem H.264 recebem uma imagem parada.

## Consequences

- Desligar a permissão tira o texto do link na hora, mas não recolhe vídeos que já saíram. A tela avisa isso ao autor.
- O link do Instagram não pode ser clicado a partir do vídeo; quem posta coloca o link por conta própria.
- `connect-src` passa a aceitar `*.giphy.com`, para decodificar o GIF escolhido.
