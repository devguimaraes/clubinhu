# Design system

Identidade visual aplicada ao código. Para ver as peças funcionando, entre como `Admin` e abra `/admin/design-system`.

O nome público da marca é **O Grupinho**. É o nome que `Visitor` e `Member` veem no site, no app e nos e-mails. Repositório, código, banco e infraestrutura continuam como Clubinhu.

## Onde fica cada coisa

| Peça | Local |
| --- | --- |
| Cores, cantos e fontes | `src/app/globals.css` |
| Componentes base (`shadcn/ui`) | `src/components/ui/` |
| Logo, olhos, mascotes, carteirinha e avatar padrão | `src/components/brand/` |
| Landing, regras e privacidade | `src/app/(landing)/` e `src/components/landing/` |
| Logos de terceiros | `public/logos/` |
| Imagem de compartilhamento do site e do jogo | `public/og.png` e `public/og-palavrinha.png` |
| Ícone do app na tela inicial do celular | `src/app/manifest.ts`, `src/app/apple-icon.png` e `public/icons/` |
| Licenças de peças adaptadas | `THIRD_PARTY_NOTICES.md` |

## Cores

- Use sempre o token pela função (`bg-primary`, `text-muted-foreground`), nunca o hexadecimal no componente.
- `primary` é o tomate: uma ação principal por tela.
- Para texto ou link em tomate, use `text-primary-text`. `text-primary` não tem contraste suficiente no tema escuro.
- `destructive` é só para erro e exclusão.
- `brand-*` são cores fixas, iguais nos dois temas. Use em ilustração e em telas de marca, como o convite.
- `src/app/globals.test.ts` reprova pares de texto abaixo de 4.5:1 e de controle abaixo de 3:1.

Os tópicos do Explorar usam um fundo por posição (`topicTint`): céu, amarelo, coral, menta, lilás e papel, sempre com texto em tinta. `--success-text` marca confirmação em texto, como o arroba livre.

## Tipografia

- `font-heading` (Gabarito): títulos. `h1`, `h2` e `h3` já usam.
- `font-sans` (Schibsted Grotesk): todo o resto.
- `font-mono` (Geist Mono): códigos e números tabulares.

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

## Carteirinha

É o objeto mais importante da marca: vertical, holográfica e feita para mostrar.

- `MemberCard` é a frente, `MemberCardBack` é o verso e `TiltCard` dá a inclinação, a luz e o giro. As medidas ficam em `CARD` e valem também para o vídeo de compartilhar (`src/components/share/member-card-art.ts`).
- São quatro cores, iguais nos dois temas. Cada `Member` tem a cor do seu avatar padrão (`cardColorOf`), então o mesmo arroba sempre dá a mesma cor.
- Sem foto, os olhos gigantes ocupam o lugar dela. No verso, eles dormem.
- `VerifiedSeal` quer dizer que o e-mail foi confirmado. Como todo `Member` confirma o e-mail, o selo fica só na carteirinha: ao lado de cada nome na timeline ele não diria nada.
- Enquanto a pessoa preenche o cadastro, a carteirinha fica sem selo (`stamped={false}`). O selo bate no fim.
- `CardStage` é o palco: a cor que contrasta (`CARD_STAGES`) e os anéis saindo de trás. Vale no perfil e no vídeo.
- Use `alive` só dentro de `TiltCard`, e no máximo uma por tela.

## Fundos

- `.rings`: anéis que saem de um ponto, a mesma onda da carteirinha. O centro vem de `--rings-at` e a cor de `--rings-color`. Vai em tela de marca, nunca atrás de texto corrido do clube.

## Movimento na landing

O movimento é preso à rolagem com CSS (`animation-timeline: view()`), sem biblioteca. Navegador sem suporte e quem pede menos movimento veem tudo no lugar final.

| Classe | O que faz |
| --- | --- |
| `.scroll-settle` | O painel sobe e assenta reto |
| `.scroll-drop` | O item cai no lugar |
| `.strip` | As frases do ofício andam, uma linha para cada lado |

Dentro de um elemento animado, corte com `overflow-clip`. `overflow-hidden` vira a rolagem de referência e para a animação.

As seções ficam em `src/components/landing/`:

| Arquivo | O que vende | Quando mudar |
| --- | --- | --- |
| `inside.tsx` | A comunidade por dentro: conversas, Vitrine, pessoas, avisos, carteirinha e metas em dupla | Ao lançar algo de uso diário |
| `conversations.tsx` | A troca do dia a dia, com um exemplo por motivo | Ao trocar um exemplo |
| `game-panel.tsx` | A Palavrinha, a única parte aberta sem conta. Só aparece com palavra no ar | Ao mudar a regra do jogo |
| `cases.tsx` | Cases de marcas grandes para analisar em grupo | Ao trocar um case ou estrear o formato |
| `next-up.tsx` | O que ainda vai estrear: lives, newsletter e horário aberto | Ao estrear um deles, que então sobe para `inside.tsx` |

Os painéis de "por dentro" usam peças do app (voto, chips, avatar, carteirinha) com dados de exemplo. A linha abaixo do título diz uma vez se aquilo já funciona ou estreia em breve, sem etiqueta em cada painel. Ao estrear, mude essa linha e a resposta de "O que já funciona?" em `page.tsx`.

## Microinterações

As classes ficam em `src/app/globals.css`. Todas respeitam a preferência por menos movimento.

Duas regras valem para qualquer interação nova:

- **Só responde a quem tocou.** Nada no clube se mexe sozinho para chamar atenção. A exceção é a chegada de algo novo.
- **Responde na hora.** Os links não fazem prefetch, então a página pode demorar um instante. Dentro de um link de navegação, use `LinkPending` ou `TabLabel` (`src/components/link-pending.tsx`): o item tocado assume antes de a página chegar.

| Momento | O que acontece | Duração |
| --- | --- | --- |
| Curtir | O coração estoura, o número rola e os olhos de quem escreveu viram corações | 550 ms, olhos 1,1 s |
| Dois toques na imagem | Olhos apaixonados sobre a imagem. Só curte, nunca descurte | 950 ms |
| Novo comentário | Entra na posição e fica destacado | 2,4 s |
| Compartilhar | Card animado de 6 s em 9:16; só o card escolhido se mexe | loop |
| Salvar post | O marcador dá um pulo e preenche. Aviso "Salvo no seu perfil." | 450 ms |
| Aviso novo | Com a aba aberta, o app confere a cada minuto e mostra "Você tem 1 aviso novo.". O sino balança e o contador pula | 4 s, sino 900 ms |
| Mensagem nova | Mesma conferência do aviso, com "Bia mandou mensagem.". O envelope dá um pulo. Com os dois ao mesmo tempo, aparece um balão só | 4 s, envelope 450 ms |
| Reagir na live | Olhos felizes ou apaixonados sobem ao lado do chat, para todo mundo na sala | 1,8 s |
| Carteirinha no convite | Cai na tela e assenta torta | 750 ms |
| Selo | Desce grande e bate na carteirinha | 450 ms |
| Carteirinha | Segue o ponteiro, o dedo ou, no Android, a mão. Um toque vira para o verso | enquanto toca |
| Botão | Afunda um pouco ao apertar | 150 ms |
| Trocar de aba ou de seção | A marca escorrega até o item tocado e estica no caminho. No celular, o ícone sobe enquanto a página não chega | 260 a 500 ms |
| Abrir um post | O fundo do post acende até a página chegar | 150 ms |
| Enviar | O avião decola e outro pousa no lugar. Se demorar, aparece o indicador de espera | 400 ms |
| Post publicado | Entra na lista aceso, e a tela vai até ele | 2,4 s |
| Fechar a folha no celular | O topo acompanha o dedo. Passou de 96 px ou foi um puxão rápido, fecha; senão, volta | 300 ms |
| Aviso na tela | Segurar ou parar o mouse em cima espera a leitura, e os olhos arregalam. Puxar para baixo tira | 4 s |
| Perto do limite de texto | Nos últimos 10%, um anel mostra quantos caracteres cabem. Nos últimos 50, fica tomate | enquanto escreve |
| Interruptor | O botão estica enquanto apertado | 300 ms |
| Copiado, lembrete ligado | O visto se desenha | 320 ms |
| Tirar a curtida | O coração murcha e volta | 300 ms |
| Menu | Abre a partir do botão que chamou | 180 ms |
| Botão só com ícone | Com mouse ou teclado, mostra o nome (classe `tip` e `data-tip`) | 350 ms de espera |
| Recolher respostas | O trilho fecha com a altura do conteúdo | 260 ms |

A curtida e o salvar respondem antes do servidor e voltam atrás se ele recusar.

## Segmentos

- `SegmentMenu` filtra uma lista e fica ao lado da ordem dela. O filtro vai no endereço (`?segmento=saude`), e o botão mostra o que está escolhido.
- `SegmentPicker` marca vários (perfil); `SegmentSelect` marca um (post e projeto). Os dois são opcionais.
- No post, o segmento entra na linha do tópico: "em Geral, para Saúde" ou "na Vitrine, para Saúde".

## Vitrine

- `ProjectGrid` mostra os projetos na Vitrine e no perfil: uma coluna no celular, duas a partir de `sm`. O card inteiro abre o projeto; só o voto fica por cima.
- Capa, nesta ordem: primeira imagem, imagem do link e, sem nenhuma, o começo do texto sobre uma das cores de tópico. A cor é sempre a mesma para o mesmo projeto.
- O voto usa a seta (`ArrowBigUp`) no lugar do coração, com a mesma animação. No próprio projeto aparece só o total, sem botão.
- "Em andamento" é a única etiqueta. Projeto concluído não leva nenhuma.
- Não há posição nem pódio: "Mais votados" é só uma ordem.
- No celular, tem lugar fixo na barra do rodapé.

## Palavrinha

- O resultado de cada letra está nos olhos: abertos no lugar certo, de lado em outro lugar, fechados quando não tem. A cor (azul, coral, neutro) só reforça.
- `LetterTile` desenha a letra com os olhos, na tela do jogo e na landing. O texto para leitor de tela sai de `describeGuess`.
- A tela mostra só as linhas já jogadas e a da vez. Linhas vazias pareciam outras palavras; quantas faltam está em "Tentativa 1 de 6".
- A dica fica sempre acima da grade. Quando a segunda entra, ela toma o lugar da legenda, para o teclado não sair do lugar.
- A grade ocupa a altura que sobra, para o teclado caber sem rolar a partir de 360 × 640. Ao mexer na tela, meça também com a barra do navegador aberta (390 × 664).
- Nunca use em exemplo, teste ou imagem uma palavra que possa entrar no jogo: o repositório é público.

## Metas em dupla

- `GoalWeeks` mostra uma bola por semana: cheia com o visto quando há registro, com contorno na semana atual e apagada nas outras. Semana perdida não ganha cor de erro. A landing usa a mesma peça.
- As duas metas ficam no mesmo quadro, com a da pessoa em cima.
- Só um botão cheio por vez: aceitar o convite, criar a meta ou registrar a semana. As três respostas do fim têm o mesmo peso, porque não cumprir também é resposta.
- O lembrete nos avisos é do Prazo e aparece uma vez por semana, sem cobrar.
- No celular, a entrada fica no Explorar.

## Navegação

- Barra do celular: Timeline, Explorar, novo post, Vitrine e Você. Mensagens e Avisos ficam no topo. Palavrinha, Metas e Lives entram pelo Explorar.
- Live no ar aparece em uma faixa na timeline, então não precisa de lugar fixo.
- O item só fica marcado na própria seção. Perfil de outra pessoa marca o Explorar, e não "Você".

## Admin

- Lista com linha fina entre os itens, sem cartão por item. As ações de cada item ficam no menu "...".
- Ação que não volta atrás passa por `ConfirmDialog`. Toda ação termina com um aviso na tela.
- Depois de convidar alguém, o link fica à mão em **Copiar link**, porque o e-mail pode não chegar.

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
| Os olhos contam como foi (jogo) | Uma linha de olhos por tentativa, que abrem um por vez. As letras nunca aparecem |
| Carteirinha | Começa pelo verso, gira, o selo bate, o Pauta espia e ela vira de novo |

- 1080 × 1920, 30 quadros por segundo, MP4 em H.264, gravado no aparelho. Se o navegador não grava, sai uma imagem e a tela avisa.
- Texto e autor ficam fora das faixas que o Instagram cobre (240 px em cima, 320 px embaixo).
- Quatro cores: Tomate, Azul, Nanquim e Amarelo. Na carteirinha, a cor escolhida é a dela e o fundo contrasta.
- O autor aparece com nome e olhos. A foto do perfil nunca vai para o card.
- O botão aparece no próprio post e nos posts que o autor liberou. No resto, o card sairia sem o texto, e o menu do post já tem "Copiar link".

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
| Vazio | `EmptyState` | Um mascote, o que falta e, se houver, a ação que resolve |
| Não encontrado | `not-found.tsx` | Pauta em dúvida e um caminho de volta |

O texto de posts e comentários fica em rascunho no aparelho (`useDraft`) e some ao publicar, ao sair e ao excluir a conta.

## Voz

Curta, próxima e sem exclamação. Primeiro a informação: o que aconteceu e o que fazer agora. O humor fica com os mascotes e com as figurinhas, nunca no lugar de um aviso, de um erro ou de uma confirmação.

- Sim: "Ainda não tem post aqui. Comece se apresentando." Não: "Silêncio. O Prazo agradece."
- Sim: "Confirme o seu e-mail. Mandamos um link para bia@exemplo.com." Não: "Foi um e-mail pra você."
- **Título sem ponto final.** Frase completa abaixo dele leva ponto.
- **"Você" e verbo no imperativo de "você":** "Tente", "Confira", "Escolha". Nunca "Tenta" ou "Olha".
- **O botão diz a ação exata,** e o aviso depois dele usa a mesma palavra: "Remover post" e "Post removido.".
- **Confirmação diz a consequência,** com "Cancelar" de um lado e a ação do outro.
- **Erro de formulário aparece no campo,** com o foco nele. Só o erro que não é de um campo fica junto do botão. O que deu certo vai no aviso rápido (`useToast`).
- **Só promete o que acontece.** Antes de enviar, "Digite o e-mail para receber o link", nunca "Mandamos". Enquanto o e-mail não puder ser entregue, a tela não oferece e-mail.
- **Título da aba:** o nome da tela, e o `layout.tsx` completa com "no Grupinho".

Um nome por conceito, em todas as telas:

| Use | Não use |
| --- | --- |
| post | publicação |
| Pedir convite | Quero entrar, Entrar na lista de espera |
| membros | pessoas do clube, clube todo |
| tópico | canal, categoria |
| segmento (o que a pessoa atende) | nicho, setor |
| área (o que a pessoa faz) | função, cargo |
| aviso (no sino) | notificação |
| lembrete (e-mail de live) | aviso, alerta |
| salvar | guardar, favoritar |
| apagar (post, mensagem, meta) | deletar, excluir |
| excluir (só a conta) | apagar a conta, desativar |
| remover (só na moderação) | derrubar |

### Na landing

A frase central é "Feito para quem vive de social media". A página mostra primeiro o que existe na comunidade, depois os cases e, por último, o que ainda vai estrear (lives, newsletter, horário aberto). O cuidado com quem escreve (leitura só para membros, liberação do autor, denúncia) é apoio: fica em uma linha das conversas e nas dúvidas, nunca no título.

- **Primeiro o que a pessoa ganha, depois como funciona.** Sim: "Troque com quem vive a mesma rotina". Não: "Feed com tópicos".
- **Palavra do ofício**, a que se usa com o cliente: pacote, escopo, aprovação, orçamento, job. Quem é da área entende na primeira leitura.
- **Sem comparar** com grupo de mensagem, rede social ou curso. A página fala do que o Grupinho é.
- **Sem piada interna.** Nome de mascote e gíria do clube não dizem nada para quem chega de fora.
- **Sem número nem depoimento inventado.** Conversa de demonstração é apresentada como exemplo.
- **Um pedido só:** todo botão principal diz "Pedir convite" (ou "Criar conta", com cadastro aberto). Só um é preenchido por tela; o da barra fixa é de contorno.
- **Título direto,** sem slogan e sem ponto final. Cada informação aparece uma vez.
- **Sem prometer sigilo:** quem é membro lê o que está lá dentro. O texto fala de convite, leitura só para membros, liberação do autor e denúncia.
- **Case de marca grande e recente,** que quem é da área já viu passar. Só entra fato publicado, com link da fonte, e a análise fica em forma de pergunta. A marca aparece por escrito, sem logo nem foto, com o aviso de que não tem ligação com o Grupinho.
- **Convidado só com nome confirmado.** Até lá, a página fala dos temas.
- No topo, a largura do logo respeita a altura da tela (`HeroLogo`), para a frase e o botão caberem sem rolar.

## Logos de terceiros

Baixe de [thesvg.org](https://thesvg.org/), confira se o SVG não tem script nem referência externa e salve em `public/logos/`. Nada é carregado do site em produção. O logo continua sendo marca do dono: não altere cores nem proporção.
