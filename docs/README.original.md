![alt text](image-2.png)
![alt text](image-1.png)
![alt text](image.png)

Vou criar uma especificação técnica completa e executiva para essa plataforma. Deixa eu montar o documento com os diagramas de arquitetura.Agora o diagrama de fluxo de dados e stack técnico:---

# Especificação Técnica e Funcional — Plataforma SaaS de Beleza

## 1. Visão Geral e Posicionamento

Esta plataforma se posiciona entre dois mundos que hoje não conversam bem: ferramentas de agendamento simples (Booksy, Fresha) que carecem de gestão profunda, e ERPs pesados que ignoram a experiência do cliente final. O diferencial competitivo central é a **tríade de valor**: agendamento + fidelização + inteligência financeira, entregues numa experiência white-label por tipo de negócio.

---

## 2. Modelo de Negócio e Precificação

O SaaS opera com planos por tenant, com desconto progressivo por tempo de vínculo. A estrutura recomendada é:

**Planos mensais (base)**
- Starter: até 2 profissionais, funcionalidades core
- Pro: até 10 profissionais, financeiro + relatórios
- Enterprise: ilimitado, API + white-label completo

**Desconto por vínculo** (configurável no painel owner): mensal (0%), semestral (-10%), anual (-20%), 2 anos (-30%). O painel owner controla os coeficientes e o número máximo de licenças (usuários simultâneos) por plano.

---

## 3. Arquitetura de Dados — Estrutura Multi-Tenant

O isolamento de dados é feito via **Row Level Security (RLS) no PostgreSQL/Supabase**, com `tenant_id` em todas as tabelas operacionais. Cada tenant recebe um subdomínio (`meu-salao.plataforma.com.br`) ou domínio customizado.

**Entidades principais:**

`tenants` — id, slug, nome, tipo (salao | barbearia | nail | outro), plano_id, status, logo_url, tema, dominio_custom, criado_em

`users` — id, tenant_id, papel (owner | admin | profissional | recepcionista), nome, email, telefone, ativo

`clientes` — id, tenant_id, nome, telefone, email, nivel_fidelidade, tipo (pacote | normal), tempo_vinculo, criado_em

`profissionais` — id, tenant_id, user_id, nome, especialidades[], foto_url, ativo, comissao_pct

`servicos` — id, tenant_id, nome, duracao_min, preco, categoria, profissionais_ids[], ativo

`agendamentos` — id, tenant_id, cliente_id, profissional_id, servico_id, inicio, fim, status (pendente | confirmado | concluido | cancelado | no_show), valor, pago, gateway, gateway_ref

`pacotes` — id, tenant_id, nome, servicos_ids[], total_sessoes, validade_dias, preco, ativo

`financeiro_contas` — id, tenant_id, tipo (pagar | receber), descricao, valor, vencimento, status, categoria

`avaliacoes` — id, tenant_id, cliente_id, agendamento_id, nota (1-5), comentario, publico

`planos_owner` — id, nome, preco_mensal, max_profissionais, max_usuarios, features[]

---

## 4. Stack Técnico Detalhado

**Frontend Web + PWA:** Next.js 14+ com App Router. O PWA é implementado com `next-pwa` (Workbox), manifesto com `display: standalone`, ícones adaptativos e instalação prompt nativa. Isso cobre iOS (Safari Add to Home Screen), Android Chrome e Desktop — sem custo de store.

**Desktop Nativo (V2):** Tauri 2.0 é a recomendação forte sobre Electron. Binário ~10x menor, consumo de memória drasticamente inferior, core em Rust com segurança nativa. A área de download do site serve `.exe` (Windows), `.dmg` (macOS) e `.AppImage` (Linux) gerados pelo pipeline CI/CD do Tauri.

**Mobile Store (opcional V2):** Expo (React Native) compartilhando a maior parte da codebase com o web via monorepo (Turborepo). Prioridade secundária — o PWA cobre 90% dos casos de uso mobile sem custo de publicação.

**Backend:** NestJS com Fastify adapter para alta performance. Arquitetura modular por domínio (AgendamentoModule, FinanceiroModule, TenantModule). WebSockets via `@nestjs/websockets` para atualizações em tempo real no dashboard. Filas com BullMQ/Redis para jobs assíncronos (notificações, relatórios, webhooks).

**Banco de Dados:** PostgreSQL via Supabase (RLS nativo, auth integrado, realtime subscriptions, storage). Redis para cache de sessões, rate limiting e pub/sub. Prisma como ORM com migrations versionadas.

**Autenticação:** Supabase Auth com JWT. RBAC implementado no backend via guards do NestJS — cada requisição valida `tenant_id` + `role` antes de qualquer query. Tokens de curta duração (15min) com refresh automático.

---

## 5. Funcionalidades por Área — Feature List Priorizado

### 5.1 Painel do Estabelecimento

**Dashboard principal (MVP):** calendário visual de agendamentos com drag-and-drop para remarcação, visão dia/semana/mês, filtro por profissional, widget de ocupação por hora, alertas de horários ociosos.

**Agenda e agendamentos (MVP):** criação manual pelo recepcionista, bloqueio de horários, gestão de encaixes, histórico por cliente com anotações, confirmação automática via WhatsApp, política de cancelamento com tempo mínimo configurável.

**Gestão de profissionais (MVP):** cadastro com especialidades e foto, definição de horários de trabalho por dia da semana, folgas e férias, comissão por serviço (percentual ou fixo), relatório de produtividade individual.

**Gestão financeira (V1):** painel com receita do dia/semana/mês, contas a pagar com semáforo de vencimento (verde/amarelo/vermelho), fluxo de caixa previsto, comissões a pagar por profissional. Integração com MercadoPago e PagSeguro via chaves API e webhook configurados diretamente no painel — o tenant insere suas próprias credenciais, sem intermediação da plataforma.

**Sistema de níveis e fidelização (V1):** toggle global para habilitar/desabilitar. Estabelecimento configura os critérios de cada nível (ex: Bronze = 0-5 visitas, Prata = 6-15, Ouro = 16+), os benefícios por nível (desconto percentual, serviço grátis a cada N visitas, prioridade de agenda) e os pacotes disponíveis. O histórico de tempo de vínculo é visível tanto para o estabelecimento quanto para o cliente.

**Relatórios e analytics (V1+V2):** taxa de ocupação por profissional, ticket médio, serviços mais vendidos, taxa de retorno de clientes, churn (clientes que não voltaram em X dias), no-show rate, comparativo de períodos. Em V2, exportação para Excel/PDF e dashboard Metabase embutido.

**Parametrização:** área de configurações com toggles para habilitar/desabilitar módulos inteiros (pagamento online, fidelização, catálogo de produtos, avaliações públicas). Personalização visual por tipo de negócio: o tenant escolhe o tema base (escuro para barbearia, pastel para salão, colorido para nail) e pode sobrescrever cor primária e logo.

### 5.2 Área do Cliente Final

**Catálogo e descoberta (MVP):** página pública rankeada por proximidade (Geolocation API + Google Maps) + nota média. Filtros: tipo de estabelecimento, serviços oferecidos, faixa de preço, disponibilidade hoje/amanhã. Cada estabelecimento tem uma página pública com galeria, serviços, profissionais e avaliações.

**Vinculação e dashboard (MVP):** cliente se vincula a um estabelecimento via código único (QR Code ou digitação) ou pela busca. Dashboard pessoal mostra próximos agendamentos, histórico, status de pagamento, nível de fidelidade atual, próximo benefício a desbloquear e tempo de vínculo com o estabelecimento.

**Autoagendamento (MVP):** fluxo de 3 passos — escolha do serviço → escolha do profissional (ou "sem preferência") → escolha do horário disponível. Confirmação automática + lembretes configuráveis (24h antes, 2h antes).

### 5.3 Painel Owner (Super Admin)

Acesso exclusivo via URL separada com autenticação reforçada (MFA obrigatório). Funcionalidades: listagem de todos os tenants com status, plano, data de vencimento e número de usuários ativos; criação e edição de planos; bloqueio/suspensão de tenant; log de eventos por tenant; dashboard de receita recorrente (MRR) e churn de tenants.

---

## 6. Multi-Plataforma — Estratégia PWA vs Nativo

A recomendação é **PWA-first** com Tauri como caminho para desktop nativo em V2. O PWA com Next.js cobre:

- **Web:** funcionamento completo em qualquer browser
- **Android:** instalação nativa via Chrome (prompt automático), acesso à câmera, push notifications via FCM, geolocalização
- **iOS:** instalação via Safari "Add to Home Screen", experiência standalone, limitações de push (contornadas via Web Push API no iOS 16.4+)
- **Desktop:** instalação via Chrome/Edge no Windows, macOS e Linux com ícone no dock/taskbar

A área de download no site institucional oferece: link direto para instalação PWA (com instruções por OS) + download do instalador Tauri (V2). O instalador desktop é prioritário para recepcionistas e donos de estabelecimento que usam a plataforma o dia todo — o PWA é prioridade para clientes finais.

---

## 7. Integrações de Pagamento

Cada tenant configura suas próprias credenciais no painel, com total autonomia. A plataforma não intermedia os pagamentos — atua como facilitadora de conexão.

**MercadoPago:** integração via API v2, suporte a Checkout Transparente (cartão, Pix, boleto), webhooks para atualização de status em tempo real, link de pagamento para envio via WhatsApp.

**PagSeguro:** integração via API v4, suporte a cartão e Pix, webhooks configuráveis. O estabelecimento pode habilitar os dois gateways simultaneamente e definir qual é o padrão.

**Configuração no painel:** área dedicada em Configurações > Pagamentos com campos para Public Key, Access Token e URL de webhook gerada automaticamente pela plataforma. Toggle global para habilitar/desabilitar pagamento online sem perder as credenciais.

---

## 8. Segurança e Conformidade (LGPD)

**Isolamento de dados:** RLS no PostgreSQL garante que queries de um tenant jamais retornem dados de outro, mesmo em caso de erro de aplicação.

**LGPD:** base legal de contrato para dados de clientes dos estabelecimentos. Relatório de dados pessoais exportável a pedido (direito de portabilidade). Exclusão lógica com anonimização após 90 dias da solicitação. Política de privacidade e termos por tenant com aceite rastreado.

**Dados financeiros:** credenciais de API de pagamento criptografadas em repouso (AES-256 via Vault do Supabase). Logs de auditoria para todas as operações financeiras. Nunca armazenar dados de cartão — toda tokenização é delegada ao gateway.

**Infraestrutura:** Cloudflare WAF na frente de toda a aplicação, rate limiting por IP e por tenant, HTTPS obrigatório, headers de segurança (CSP, HSTS, X-Frame-Options). MFA obrigatório para o painel owner e recomendado para admins de tenant.

---

## 9. Diferenciais Competitivos vs. Mercado

Comparado a Booksy, Fresha e Trinks:

**Tematização por tipo de negócio** — barbearias, salões e nail studios têm linguagens visuais radicalmente diferentes. A plataforma entrega isso nativamente, não como customização genérica.

**Sistema de fidelização configurável pelo estabelecimento** — não um programa fixo, mas uma ferramenta onde o dono define níveis, critérios e benefícios. Isso vira vantagem competitiva do estabelecimento, não da plataforma.

**Gestão financeira integrada** — contas a pagar, comissões e fluxo de caixa no mesmo lugar que a agenda. Concorrentes tratam pagamento como add-on.

**Multi-gateway com credenciais próprias** — o estabelecimento mantém seu relacionamento com MercadoPago/PagSeguro e recebe direto. Sem split, sem taxa adicional da plataforma sobre transações.

**PWA com qualidade de app nativo** — sem custo de publicação em stores, sem fricção de "precisa baixar um app". Link direto funciona como app.

**SaaS white-label real** — subdomínio ou domínio próprio, sem marca da plataforma visível para o cliente final do estabelecimento.

---

## 10. Equipe Mínima para MVP

Para executar o MVP em 4 meses com a stack recomendada: 1 desenvolvedor full-stack sênior (Next.js + NestJS), 1 desenvolvedor backend pleno (banco + integrações), 1 designer UI/UX (pode ser freelancer por sprint), 1 PO/fundador para priorização e validação com clientes piloto. 