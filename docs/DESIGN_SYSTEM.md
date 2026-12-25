# Design system

Identidade visual aplicada ao código. Para ver as peças funcionando, entre como `Admin` e abra `/admin/design-system`.

O nome público da marca é **O Grupinho**. É o nome que `Visitor` e `Member` veem no site, no app e nos e-mails. Repositório, código, banco e infraestrutura continuam como Clubinhu.

## Onde fica cada coisa

| Peça | Local |
| --- | --- |
| Cores, cantos e fontes | `src/app/globals.css` |
| Componentes base (`shadcn/ui`) | `src/components/ui/` |
| Logo, olhos, mascotes, carteirinha e avatar padrão | `src/components/brand/` |
| Landing | `src/app/(landing)/` |
| Logos de terceiros | `public/logos/` |
| Imagem de compartilhamento do site | `public/og.png` |

## Cores

- Use sempre o token pela função (`bg-primary`, `text-muted-foreground`), nunca o hexadecimal no componente.
- `primary` é o tomate: uma ação principal por tela.
- Para texto ou link em tomate, use `text-primary-text`. `text-primary` não tem contraste suficiente no tema escuro.
- `destructive` é só para erro e exclusão.
- `brand-*` são cores fixas, iguais nos dois temas. Use em ilustração e em telas de marca, como o convite.
- `src/app/globals.test.ts` reprova pares de texto abaixo de 4.5:1 e de controle abaixo de 3:1.

Os tópicos do Explorar usam um fundo por posição (`topicTint`): céu, amarelo, coral, menta, lilás e papel, sempre com texto em tinta. `--success-text` marca confirmação em texto, como o arroba livre.

## Tipografia

- `font-heading` (Gabarito): títulos. `h1`, `h2`, `h3` e `CardTitle` já usam.
- `font-sans` (Schibsted Grotesk): todo o resto.
- `font-mono` (Geist Mono): códigos e números tabulares.
- `font-handwriting` (Caveat): só na carteirinha.

## Olhos

Os dois "o" do logo são os olhos do Pauta. Cada expressão tem um significado no produto:

| `mood` | Quando usar |
| --- | --- |
| `idle` | Logo e repouso |
| `awake` | `LiveSession` no ar |
| `searching` | Carregando |
| `happy` | Ação concluída |
| `love` | Curtida |
| `tired` | Erro |
| `doubtful` | Confirmação antes de apagar |
| `asleep` | Sem `LiveSession` no momento |
| `angry` | Só em figurinhas e redes sociais |

Os olhos reforçam o estado, não o substituem: sempre há um texto junto. O movimento para quando a pessoa pede menos animação no sistema.

## Microinterações

As classes ficam em `src/app/globals.css`. Todas respeitam a preferência por menos movimento.

| Momento | O que acontece | Duração |
| --- | --- | --- |
| Curtir | O coração estoura, o número rola e os olhos de quem escreveu viram corações | 550 ms, olhos 1,1 s |
| Dois toques na imagem | Olhos apaixonados sobre a imagem. Só curte, nunca descurte | 950 ms |
| Novo comentário | Entra na posição e fica destacado | 2,4 s |
| Compartilhar | Card animado de 6 s em 9:16; só o card escolhido se mexe | loop |
| Salvar post | O marcador dá um pulo e preenche. Aviso "Salvo no seu perfil." | 450 ms |
| Aviso novo | Com a aba aberta, o app confere a cada minuto e mostra "Você tem 1 aviso novo." | 4 s |
| Reagir na live | Olhos felizes ou apaixonados sobem ao lado do chat, para todo mundo na sala | 1,8 s |
| Carteirinha no convite | Cai na tela e assenta torta | 750 ms |
| Carimbo | Desce grande e bate na carteirinha | 450 ms |
| Recolher respostas | O trilho fecha com a altura do conteúdo | 260 ms |

A curtida e o salvar respondem antes do servidor e voltam atrás se ele recusar.

## Árvore de comentários

- 3 níveis no celular e 5 a partir de `md`. Depois disso, "Ver mais N respostas" abre a conversa a partir daquele comentário, com endereço próprio (`?conversa=`).
- O trilho recolhe com um toque; o botão de mais e menos faz o mesmo pelo teclado.
- Um único campo de comentar, preso ao rodapé.
- Área de toque de pelo menos 44 px.

## Cards para compartilhar

O código fica em `src/components/share/`. A prévia e o vídeo usam o mesmo desenho (`card.ts`), então o que aparece na tela é o que sai no arquivo.

| Estilo | O que se mexe |
| --- | --- |
| A frase acende | As palavras acendem uma a uma |
| O Pauta entrega | O balão chega e o Pauta balança com o envelope |
| Os olhos reparam | Os olhos varrem a tela e piscam |
| Com a sua foto ou GIF | A mídia escolhida na hora por quem compartilha |
| Carteirinha | O Pauta segura e o carimbo bate |

- 1080 × 1920, 30 quadros por segundo, MP4 em H.264, gravado no aparelho. Se o navegador não grava, sai uma imagem e a tela avisa.
- Texto e autor ficam fora das faixas que o Instagram cobre (240 px em cima, 320 px embaixo).
- Quatro cores: Tomate, Azul, Nanquim e Amarelo.
- O autor aparece com nome e olhos. A foto do perfil nunca vai para o card.

## Mascotes

- **Pauta**, o mensageiro: rosto da marca. Convite, boas-vindas e lives.
- **Prazo**, o exausto: erro, espera e tela vazia.
- **Pitaco**, o opinativo: comentários e figurinhas.

Um mascote por tela. Eles provocam, mas não cobram presença, não fazem chantagem e não dão lição de moral.

## Estados de tela

| Estado | Componente | Regra |
| --- | --- | --- |
| Carregando | `(club)/loading.tsx` | Olhos procurando e o esqueleto da lista |
| Erro | `ErrorScreen` | Prazo cansado, "Tentar de novo". Dentro do clube, avisa que o rascunho ficou guardado |
| Vazio | `EmptyState` | Um mascote, uma frase seca e, se houver, uma ação |
| Não encontrado | `not-found.tsx` | Pauta em dúvida e um caminho de volta |

O texto de posts e comentários fica em rascunho no aparelho (`useDraft`) e some ao publicar, ao sair e ao excluir a conta.

## Voz

Curta, com humor seco e sem exclamação. A piada é com a situação, nunca com o `Member`.

- Sim: "Tem convite pra você." Não: "Vagas limitadas! Garanta já!"
- Sim: "Caiu aqui. Já estamos vendo." Não: "Ops! Algo deu errado."

## Logos de terceiros

Baixe de [thesvg.org](https://thesvg.org/), confira se o SVG não tem script nem referência externa e salve em `public/logos/`. Nada é carregado do site em produção. O logo continua sendo marca do dono: não altere cores nem proporção.
