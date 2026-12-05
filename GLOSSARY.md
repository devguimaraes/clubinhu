# Clubinhu

Comunidade fechada por assinatura para profissionais adultos (18+) de social media, creators e agências, com timeline entre membros, perfis profissionais e lives exclusivas.

## Identity & Access

**Club**:
A comunidade fechada operada de forma independente, acessível apenas mediante assinatura ativa ou papel de equipe.
_Avoid_: Tenant, Workspace, Organization

**Visitor**:
Pessoa sem sessão autenticada, restrita às páginas públicas de apresentação, cadastro, login e documentos legais.
_Avoid_: Guest, Anonymous, Lead

**User**:
Pessoa com conta autenticada na plataforma que mantém acesso à área de cobrança, recibos e direitos de privacidade independentemente de ter acesso ativo à comunidade.
_Avoid_: Account, Customer, Profile

**Member**:
`User` com acesso ativo à comunidade, concedido por uma `Subscription` vigente (incluindo `GracePeriod`) ou por `ComplimentaryAccess`.
_Avoid_: Subscriber, PaidUser, ActiveUser

**Profile**:
Identidade profissional de um `Member` dentro da comunidade, reunindo nome, `@handle`, bio, avatar, nicho e links de redes sociais ou portfólio.
_Avoid_: Bio, UserCard, AccountInfo

**Admin**:
Papel administrativo responsável por moderar conteúdo, aplicar `Suspension`, revisar `Report`, gerenciar `Topic`, agendar `LiveSession` e conceder `ComplimentaryAccess`.
_Avoid_: Host, Owner, Staff, Superuser

**ComplimentaryAccess**:
Acesso à comunidade concedido manualmente por um `Admin` sem cobrança recorrente, com motivo registrado e expiração opcional.
_Avoid_: Comp, FreePass, VipAccess

**Suspension**:
Bloqueio administrativo da conta de um `Member` por violação das regras da comunidade, com revogação imediata de acesso e encerramento da `Subscription` ativa.
_Avoid_: Ban, Block, Deactivation

## Billing

**Plan**:
Oferta recorrente da comunidade com preço e periodicidade definidos; no lançamento inicial existe apenas o plano mensal sem período de teste gratuito.
_Avoid_: Tier, Package, Product

**Subscription**:
Vínculo de cobrança recorrente de um `User` a um `Plan` que governa a liberação e a renovação do acesso pago à comunidade.
_Avoid_: Membership, Billing, Enrollment

**GracePeriod**:
Intervalo de 3 dias após o vencimento do ciclo de uma `Subscription` sem renovação confirmada durante o qual o `Member` preserva o acesso à comunidade enquanto regulariza o pagamento.
_Avoid_: Tolerance, OverdueAccess

**Cancellation**:
Encerramento voluntário da renovação futura de uma `Subscription` após a janela legal de arrependimento, mantendo o acesso até o término do ciclo já pago.
_Avoid_: Unsubscribe, Termination, Churn

**Withdrawal**:
Exercício do direito legal de arrependimento em até 7 dias corridos da primeira contratação da `Subscription`, com estorno integral e revogação imediata do acesso.
_Avoid_: Refund, Chargeback, EarlyCancellation

**WithdrawalRequest**:
Registro formal de solicitação de `Withdrawal` feito pelo titular dentro dos 7 dias iniciais, usado para protocolo, confirmação legal e acompanhamento do estorno.
_Avoid_: RefundTicket, CancelRequest

## Community & Lives

**Topic**:
Categoria fixa mantida por um `Admin` para classificar e filtrar as publicações da timeline.
_Avoid_: Channel, Group, Category, Tag, Space

**Post**:
Publicação criada na timeline fechada por qualquer `Member` ou `Admin`, composta por texto, até quatro imagens ou GIFs e links externos, associada a um `Topic`.
_Avoid_: Thread, Article, FeedItem

**Comment**:
Resposta em nível único vinculada a um `Post`, publicada por um `Member` ou `Admin`, podendo conter texto, imagem ou GIF.
_Avoid_: Reply, Subthread, Note

**Report**:
Sinalização enviada por um `Member` sobre um `Post` ou `Comment` suspeito de violar as regras da comunidade ou a lei, encaminhada para fila de análise do `Admin`.
_Avoid_: Flag, Complaint, Ticket

**LiveSession**:
Transmissão ao vivo externa agendada por um `Admin` e restrita a `Member`, passando pelos estados `scheduled`, `live` e `ended`, com replay opcional após o encerramento.
_Avoid_: Stream, Webinar, Broadcast, Room

**LiveChatMessage**:
Mensagem enviada por um `Member` ou `Admin` durante uma `LiveSession`, preservada como histórico consultável no replay e sujeita à moderação.
_Avoid_: ChatBubble, LiveComment

## Compliance

**ConsentRecord**:
Registro versionado da declaração de maioridade (18+) e do aceite dos Termos de Uso e da Política de Privacidade feito por um `User`, associado à versão dos documentos, data/hora e IP.
_Avoid_: Agreement, CheckboxLog

**AccessLog**:
Registro imutável de acesso e ações relevantes na aplicação mantido sob sigilo pelo prazo legal mínimo de 6 meses.
_Avoid_: AuditTrail, AnalyticsEvent
