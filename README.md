# Plataforma SaaS — Agendamentos e gestão para beleza

SaaS **multi-tenant** para salões, barbearias, nail studios e estabelecimentos similares: agendamento online, operação, financeiro e fidelização, com **white-label** por tipo de negócio.

**Integração de pagamentos (Brasil):** uso de **Mercado Pago** (ecossistema [Mercado Livre](https://www.mercadolivre.com.br/)) e **PagSeguro**. Credenciais ficam com cada estabelecimento; a plataforma conecta gateways e webhooks, sem intermediar valores.

---

## 1. Visão geral e posicionamento

A proposta une o que muitas soluções fragmentam: **agendamento**, **gestão operacional/financeira** e **programa de fidelidade configurável**, com experiência dedicada por segmento (barbearia, salão, nail, etc.).

---

## 2. Modelo de negócio

- Planos por tenant (ex.: Starter / Pro / Enterprise) com limites de profissionais, usuários e funcionalidades.
- Ciclo de cobrança: **mensal**, **semestral**, **anual**, **2 anos**, com **desconto progressivo** conforme tempo de vínculo (percentuais configuráveis no painel do dono da plataforma).
- Cada tenant personaliza: **logo**, **nome**, **tipo de estabelecimento** e **tema** (preset por segmento).
- **Painel restrito (owner):** tenants, assinaturas, planos, usuários, licenças e limites.

---

## 3. Stack recomendado (referência)

| Camada | Sugestão |
|--------|----------|
| Web + PWA | Next.js (App Router), TypeScript; PWA (manifest + service worker) |
| Desktop (fase posterior) | Tauri 2 (instaladores Windows/macOS/Linux) |
| Mobile em loja (opcional) | Capacitor (wrap do web) ou Expo (RN), conforme prioridade |
| Backend | NestJS (ex.: adapter Fastify), módulos por domínio |
| Dados | PostgreSQL com **RLS** e `tenant_id`; PostGIS se ranking geográfico for central |
| Auth | JWT + RBAC; MFA para owner/admin sensível |
| Filas / cache | Redis (ex.: BullMQ) para webhooks e jobs |
| ORM / migrations | Prisma ou equivalente |

---

## 4. Funcionalidades (priorização)

### P0 — MVP

| Área | Itens |
|------|--------|
| Plataforma | Onboarding de tenant, subdomínio, tema básico, status (trial/ativo/suspenso) |
| Auth | Papéis: owner app, admin tenant, profissional, recepção, cliente |
| Multi-tenant | Isolamento por `tenant_id`, RLS, auditoria mínima |
| Cliente | Catálogo com ordenação por **proximidade** + **avaliação**; filtros essenciais |
| Cliente | Vínculo por **código único** e busca; autoagendamento (serviço → profissional → horário) |
| Cliente | Dashboard: próximos agendamentos, histórico, status de pagamento quando houver |
| Estabelecimento | Calendário (dia/semana/mês), CRUD de agendamentos, bloqueios |
| Estabelecimento | Profissionais, serviços, métricas simples (dia/semana/mês) |
| Owner | CRUD de tenants e planos básicos; suspender tenant |

### P1 — V1

- **Mercado Pago** e **PagSeguro:** credenciais no painel, webhooks, ligar/desligar gateway.
- Financeiro do tenant: contas a pagar/receber, alertas de vencimento, fluxo de caixa.
- Fidelidade: níveis, regras e benefícios; cliente pacote vs avulso.
- Relatórios: ocupação, ticket médio, no-show, serviços mais vendidos, churn básico.
- Owner: MRR, limites de **usuários** e **licenças**, tabela de preços com desconto por período.
- Área **Download / Instalar**: PWA + instruções por sistema.

### P2 — V2

- Instalador desktop (Tauri); app em loja se a métrica justificar.
- Relatórios avançados, metas/KPIs, exportação; produtos opcionais; API/white-label enterprise; domínio customizado automatizado.

---

## 5. Fluxos principais

### Cliente — descoberta e agendamento

```mermaid
flowchart TD
  A[Explorar estabelecimentos] --> B{Localização permitida?}
  B -->|Sim| C[Lista: distância + nota]
  B -->|Não| D[Lista: cidade manual + nota]
  C --> E[Filtros]
  D --> E
  E --> F[Página do estabelecimento]
  F --> G[Login ou cadastro]
  G --> H[Vincular: código ou busca]
  H --> I[Serviço → profissional → horário]
  I --> J[Confirmar / pagar se necessário]
  J --> K[Agendamento + notificações]
```

### Estabelecimento — operação do dia

```mermaid
flowchart TD
  A[Login painel] --> B[Dashboard e calendário]
  B --> C{Nova ação?}
  C -->|Agendar| D[Cliente + serviço + profissional]
  C -->|Remanejar| E[Ajuste com validação de conflitos]
  C -->|Bloquear| F[Exceção na agenda]
```

### Pagamentos — configuração

Configurar **Mercado Pago** e/ou **PagSeguro** (chaves, sandbox/produção) → URL de webhook fornecida pela plataforma → teste de evento → habilitar cobrança nos fluxos desejados → conciliação no agendamento.

---

## 6. Arquitetura de dados (resumo)

- **Princípio:** `tenant_id` em tabelas operacionais; **RLS** no PostgreSQL.
- **Licença** (direito/uso) e **usuário** (pessoa) são conceitos distintos; planos podem limitar ambos.
- **Entidades centrais:** `tenants`, `users` / `tenant_memberships`, `clients` (cliente final), `professionais`, `servicos`, `agendamentos`, `avaliacoes`, `pacotes`, entradas financeiras, `payment_gateway_configs`, programas de fidelidade.
- **Catálogo geográfico:** coordenadas do estabelecimento + índice geoespacial; agregados de nota (ex.: média + contagem) para ranking.

---

## 7. Multi-plataforma

- **PWA-first:** web responsiva, instalação em Android (Chrome), desktop (Chromium) e iOS (Safari “Adicionar à Tela de Início”). Push e limitações variam por SO; iOS evolui compatibilidade com Web Push em versões recentes.
- **Site institucional:** seção clara “**Usar na web / Instalar PWA**” e “**Download desktop**” quando o instalador existir.
- **Desktop nativo:** Tauri empacota o front com webview do sistema (binários menores que Electron típico).
- **Lojas Apple/Google:** Capacitor sobre o build web reduz retrabalho; alternativa Expo se a equipe priorizar React Native.

---

## 8. Segurança e LGPD

- Isolamento forte (RLS + testes automatizados de vazamento entre tenants).
- Bases legais: contrato e execução do serviço; consentimento onde couber (ex.: marketing).
- Direitos do titular: acesso, correção, portabilidade, exclusão — processos definidos.
- **Dados de pagamento:** sem armazenar dados sensíveis de cartão; tokenização nos gateways; **segredos e API keys criptografados** em repouso; logs de auditoria para ações financeiras.
- MFA recomendado para owner e admins; WAF / rate limit / HTTPS / headers de segurança (CSP, HSTS).

---

## 9. UI/UX por tipo de negócio (presets)

| Segmento | Direção visual | Ênfase de UX |
|----------|----------------|--------------|
| Barbearia | Tema escuro, alto contraste | Agenda do dia, serviços rápidos, fotos fortes |
| Salão | Claro, delicado | Pacotes, coloração, depoimentos |
| Nail | Cores vivas ou “gloss” | Grids de serviços/combos, tempos de sessão claros |

Um **design system** único com **tokens** (cor primária, raios, sombras) trocados por `business_type` mantém uma base de componentes só com tema variável.

---

## 10. Diferenciais competitivos

- Tematização por segmento, não só logo genérico.
- Fidelidade **configurável pelo estabelecimento** (níveis, regras, benefícios).
- Financeiro integrado à agenda; **dois gateways** com credenciais do próprio negócio.
- Descoberta com **geo + reputação** e filtros fortes.
- Distribuição eficiente: PWA em massa; nativo quando fizer sentido.

---

## 11. Desenvolvimento local (Next.js)

O repositório inclui a app web em Next.js. Para rodar em desenvolvimento:

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). Ajustes em `app/` recarregam automaticamente.

### Build e deploy

Consulte a [documentação de deploy do Next.js](https://nextjs.org/docs/app/building-your-application/deploying). Vercel é uma opção comum para apps Next.js.

---

## Documentação adicional

Detalhes complementares podem viver em `docs/` no repositório (diagramas, ADRs, pesquisas de mercado).
