# Clubinhu

Comunidade fechada para profissionais de social media, creators e agências, com timeline entre membros, perfis profissionais, moderação e lives exclusivas.

## Identity & Access

**Club**:
A comunidade fechada operada como instância única, acessível no beta fechado mediante `Invitation` e preparada para cadastro aberto no futuro.
_Avoid_: Tenant, Workspace, Organization

**Visitor**:
Pessoa sem sessão autenticada, restrita às páginas públicas: apresentação, regras, privacidade, Palavrinha, entrada por convite e login.
_Avoid_: Guest, Anonymous, Lead

**User**:
Pessoa com conta autenticada na plataforma que mantém acesso às configurações de conta e direitos de privacidade (LGPD).
_Avoid_: Account, Customer, Profile

**Member**:
`User` com acesso ativo à comunidade, sem `Suspension` e com `Profile` pronto, apto a publicar, comentar, curtir e explorar o diretório.
_Avoid_: Subscriber, PaidUser, ActiveUser

**Invitation**:
Convite gerado por um `Admin` no beta fechado (link ou código com expiração e limite de usos) que autoriza um `Visitor` a criar conta e entrar no `Club` como `Member`.
_Avoid_: InviteCode, Ticket, Pass, Referral

**WaitlistEntry**:
Pedido de entrada deixado no site por quem ainda não tem `Invitation` (nome, e-mail e consentimento), atendido por ordem de chegada quando um `Admin` gera um `Invitation` para a pessoa. Na tela, a ação é sempre "Pedir convite".
_Avoid_: Lead, Subscriber, Signup, Request

**Profile**:
Identidade profissional de um `Member` dentro da comunidade, reunindo nome, `@handle`, bio, avatar, área de atuação (`niche`), `Segment`s atendidos e links de redes sociais ou portfólio. Quem não tem um ainda não entra no `Club`. A imagem dele para compartilhar é a carteirinha.
_Avoid_: Bio, UserCard, AccountInfo

**Admin**:
Papel administrativo responsável por gerar `Invitation`s, moderar conteúdo, aplicar `Suspension`, revisar `Report`s, gerenciar `Topic`s e agendar `LiveSession`s.
_Avoid_: Host, Owner, Staff, Superuser

**Suspension**:
Bloqueio administrativo da conta de um `Member` por violação das regras da comunidade, com revogação imediata de acesso.
_Avoid_: Ban, Block, Deactivation

## Community & Lives

**Topic**:
Categoria fixa mantida por um `Admin` para classificar e filtrar as publicações da timeline.
_Avoid_: Channel, Group, Category, Tag, Space

**WordRound**:
Rodada da Palavrinha, o jogo de palavras: uma palavra, a explicação dela e a data em que entra no ar. Há uma por vez, a mesma para todo mundo, e o número dela é a ordem de estreia. A palavra só sai do servidor quando a rodada termina para quem joga.
_Avoid_: Level, Puzzle, Challenge

**WordPlay**:
Tentativas de um `Member` em um `WordRound`. Conta para a sequência de rodadas jogadas, sem ranking. `Visitor` também joga, mas as tentativas ficam só em um cookie.
_Avoid_: Score, Match, GameSession

**Segment**:
Mercado que um `Member` atende (vários por `Profile`) ou de que um `Post` trata (no máximo um), como saúde ou moda. Serve de filtro na timeline, na Vitrine e no Explorar, e complementa o `Topic`, sem criar espaço separado. Não confundir com `niche`, que é o que a pessoa faz.
_Avoid_: Niche, Industry, Vertical, Group

**Post**:
Publicação criada na timeline fechada por qualquer `Member` ou `Admin`, composta por texto, até quatro imagens ou GIFs (upload ou busca GIPHY) e links externos, associada a um `Topic`. O texto só pode sair do clube se o autor liberar, post a post. Na tela, "post".
_Avoid_: Thread, Article, FeedItem

**Project**:
`Post` que apresenta um trabalho feito por quem publica, com nome obrigatório, link opcional e a marca de "ainda em andamento". Aparece na timeline e na Vitrine, e herda do `Post` os comentários, a denúncia e a permissão de sair do clube.
_Avoid_: Portfolio, Case, Showcase, Work

**Vote**:
Curtida dada a um `Project`. Vale um por `Member`, pode ser retirada e não existe no próprio `Project`.
_Avoid_: Upvote, Score, Rating, Point

**Comment**:
Resposta em árvore vinculada a um `Post` ou a outro `Comment` (com múltiplos níveis de aninhamento), publicada por um `Member` ou `Admin`, podendo conter texto, imagem ou GIF (upload ou busca GIPHY).
_Avoid_: Reply, Subthread, Note

**SavedPost**:
`Post` guardado por um `Member` para reler depois. Só quem salvou vê.
_Avoid_: Favorite, Bookmark, Pin

**Mention**:
`Member` citado com `@handle` em um `Post` ou `Comment`. Vira link para o `Profile` e gera um `Notice`, menos para quem escreveu e para quem já recebeu aviso daquela mesma resposta. Cada texto avisa até 10 pessoas.
_Avoid_: Tag, Marcação

**Notice**:
Aviso para um `Member` sobre resposta, `Mention`, curtida, `Vote`, `LiveSession`, `Goal` ou carteirinha carimbada. É calculado na leitura, a partir do que já existe no banco, e deixa de ser novo quando a página de avisos é aberta.
_Avoid_: Notification, Alert, Inbox

**Conversation**:
Conversa particular entre dois `Member`s. Existe uma por dupla e nasce com a primeira `DirectMessage`. O `Admin` não a abre.
_Avoid_: Chat, Thread, Inbox, Room

**DirectMessage**:
Mensagem de texto em uma `Conversation`. Só quem escreveu apaga, e ela some para os dois. Na tela, "mensagem".
_Avoid_: DM, ChatMessage, Note

**MemberBlock**:
Escolha de um `Member` de não trocar mais `DirectMessage`s com outro. Vale nos dois sentidos, só quem bloqueou desfaz, e o outro lado não é avisado. Não esconde `Post`s nem `Comment`s.
_Avoid_: Mute, Ban, Suspension

**Goal**:
Meta de um `Member` para um mês. Existe no máximo uma por mês, visível para a dupla ou para o clube todo, e termina como cumprida, cumprida em parte ou não cumprida. Na tela, "meta".
_Avoid_: Task, Objective, Challenge, OKR

**CheckIn**:
Registro do que andou em uma `Goal` durante uma das quatro semanas do mês. Só a dupla lê o texto. Na tela, "registro da semana".
_Avoid_: Update, Progress, Report, Log

**GoalPair**:
Dois `Member`s que acompanham a `Goal` um do outro em um mês. Nasce de um convite aceito e acaba quando um dos dois sai. Na tela, "dupla".
_Avoid_: Partner, Buddy, Team, Match

**Report**:
Sinalização enviada por um `Member` sobre um `Post`, `Comment`, `Profile`, `Goal` ou `DirectMessage` recebida suspeitos de violar as regras da comunidade, encaminhada para fila de análise do `Admin`. No caso da mensagem e da meta, a fila guarda uma cópia do texto denunciado.
_Avoid_: Flag, Complaint, Ticket

**LiveSession**:
Transmissão ao vivo externa agendada por um `Admin` e restrita a `Member`s, passando pelos estados `scheduled`, `live` e `ended`, com replay opcional após o encerramento. Só uma fica no ar por vez.
_Avoid_: Stream, Webinar, Broadcast, Room

**LiveReminder**:
Pedido de um `Member` para receber um e-mail quando uma `LiveSession` abrir. É apagado depois do envio.
_Avoid_: Subscription, RSVP, Alert

**LiveChatMessage**:
Mensagem enviada por um `Member` ou `Admin` durante uma `LiveSession`, preservada como histórico consultável no replay e sujeita à moderação.
_Avoid_: ChatBubble, LiveComment

## Compliance (LGPD & Logs)

**AccessLog**:
Registro imutável de acesso e ações relevantes na aplicação mantido sob sigilo pelo prazo mínimo de 6 meses, com expurgo automatizado.
_Avoid_: AuditTrail, AnalyticsEvent
