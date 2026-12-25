# Design system

Identidade visual aplicada ao código. Para ver as peças funcionando, entre como `Admin` e abra `/admin/design-system`.

O nome público da marca é **O Grupinho**. Repositório, código, banco e infraestrutura continuam como Clubinhu. O nome novo ainda não aparece para `Visitor` nem `Member`: isso depende da checagem de marca.

## Onde fica cada coisa

| Peça | Local |
| --- | --- |
| Cores, cantos e fontes | `src/app/globals.css` |
| Componentes base (`shadcn/ui`) | `src/components/ui/` |
| Logo, olhos, mascotes, carteirinha e avatar padrão | `src/components/brand/` |
| Logos de terceiros | `public/logos/` |

## Cores

- Use sempre o token pela função (`bg-primary`, `text-muted-foreground`), nunca o hexadecimal no componente.
- `primary` é o tomate: uma ação principal por tela.
- Para texto ou link em tomate, use `text-primary-text`. `text-primary` não tem contraste suficiente no tema escuro.
- `destructive` é só para erro e exclusão.
- `brand-*` são cores fixas, iguais nos dois temas. Use em ilustração e em telas de marca, como o convite.
- `src/app/globals.test.ts` reprova pares de texto abaixo de 4.5:1 e de controle abaixo de 3:1.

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

## Mascotes

- **Pauta**, o mensageiro: rosto da marca. Convite, boas-vindas e lives.
- **Prazo**, o exausto: erro, espera e tela vazia.
- **Pitaco**, o opinativo: comentários e figurinhas.

Um mascote por tela. Eles provocam, mas não cobram presença, não fazem chantagem e não dão lição de moral.

## Voz

Curta, com humor seco e sem exclamação. A piada é com a situação, nunca com o `Member`.

- Sim: "Tem convite pra você." Não: "Vagas limitadas! Garanta já!"
- Sim: "Caiu aqui. Já estamos vendo." Não: "Ops! Algo deu errado."

## Logos de terceiros

Baixe de [thesvg.org](https://thesvg.org/), confira se o SVG não tem script nem referência externa e salve em `public/logos/`. Nada é carregado do site em produção. O logo continua sendo marca do dono: não altere cores nem proporção.
