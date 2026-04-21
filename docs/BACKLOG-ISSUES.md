# Backlog em formato de issues (GitHub)

**Automação:** no repositório, execute (PowerShell, com [GitHub CLI](https://cli.github.com) autenticado: `gh auth login`):

```powershell
.\scripts\create-github-issues.ps1        # cria labels + 24 issues
.\scripts\create-github-issues.ps1 -DryRun # só lista títulos
```

Os textos resumidos estão em `scripts/issues.json`; o detalhamento continua neste arquivo.

---

Como usar manualmente: cada bloco **Issue #N** pode ser colado em **New issue** no GitHub, ou criado via CLI:

```bash
gh issue create --title "Título" --body-file issue-body.md --label "epic/foundation"
```

Sugestão de **labels** (crie no repositório uma vez):  
`epic/foundation`, `epic/auth`, `epic/billing`, `epic/tenant`, `epic/agenda`, `epic/clients`, `epic/finance`, `epic/pwa`, `epic/admin`, `epic/security`, `epic/ops`, `priority/P0`, `priority/P1`, `priority/P2`, `type/feature`, `type/chore`, `type/docs`.

---

## Fase 0 – Já entregue (referência)

- Onboarding básico, auth e-mail/Google, tenant MVP (`tenantId == uid`), regras Firestore iniciais, hosting estático.

---

## Issue #1 — Modelo de dados e identidade do tenant (além do MVP)

**Labels:** `epic/foundation`, `priority/P1`, `type/feature`

**Descrição**  
Definir e documentar o modelo definitivo de tenant: ID estável, slug único global, campos de status, vínculo com plano e metadados de domínio.

**Critérios de aceite**  
- [ ] Documento único (ou diagrama) descrevendo coleções `tenants`, `users` e relação com `tenantData`.  
- [ ] Estratégia para slug único e resolução de conflito.  
- [ ] Decisão explícita: manter ou migrar de `tenantId == userId` para IDs gerados.

---

## Issue #2 — Custom claims (JWT) para tenant e papel

**Labels:** `epic/foundation`, `epic/auth`, `priority/P1`, `type/feature`

**Descrição**  
Sincronizar `tenantId` e `papel` (e opcionalmente `superAdmin`) nos custom claims do Firebase Auth via Admin SDK (Cloud Function ou script seguro), para rules e queries consistentes.

**Critérios de aceite**  
- [ ] Função disparada em mudança relevante no Firestore ou endpoint administrativo protegido.  
- [ ] `belongsToTenant` nas rules alinhada a claims + fallback Firestore.  
- [ ] Testes no emulador cobrindo leitura/escrita por papel.

---

## Issue #3 — Convites e equipe (multi-usuário por tenant)

**Labels:** `epic/tenant`, `priority/P1`, `type/feature`

**Descrição**  
Permitir que o dono convide admin, profissional e recepcionista com link ou e-mail, aceitando convite e vinculando `users` ao `tenantId`.

**Critérios de aceite**  
- [ ] Fluxo de convite com expiração e revogação.  
- [ ] Papéis aplicados nas rules e na UI.  
- [ ] Impedir escalação indevida de privilégios.

---

## Issue #4 — Onboarding e configurações editáveis

**Labels:** `epic/tenant`, `priority/P1`, `type/feature`

**Descrição**  
Telas para editar estabelecimento, horários e preferências de integração após o primeiro cadastro, com validação e auditoria mínima.

**Critérios de aceite**  
- [ ] CRUD seguro dos dados já salvos no onboarding.  
- [ ] Regras Firestore permitindo update apenas ao dono/admin conforme política.  
- [ ] Feedback de sucesso/erro consistente.

---

## Issue #5 — Recuperação de senha e fluxos de conta

**Labels:** `epic/auth`, `priority/P1`, `type/feature`

**Descrição**  
Recuperação de senha (Firebase), opcional verificação de e-mail, e tratamento de `account-exists-with-different-credential` na UI.

**Critérios de aceite**  
- [ ] Tela “Esqueci minha senha” e fluxo completo.  
- [ ] Mensagens traduzidas para códigos comuns de auth.  
- [ ] Documentação curta para o usuário final.

---

## Issue #6 — Planos, limites e feature flags por tenant

**Labels:** `epic/billing`, `epic/foundation`, `priority/P1`, `type/feature`

**Descrição**  
Definir entidade de plano (limites: profissionais, usuários, filiais), armazenar no tenant e aplicar na UI e nas rules ou backend.

**Critérios de aceite**  
- [ ] Estrutura de dados de plano e trial.  
- [ ] Bloqueio ou aviso ao ultrapassar limite.  
- [ ] Caminho claro para upgrade (mesmo que manual no início).

---

## Issue #7 — Assinatura e webhooks de pagamento (tenant)

**Labels:** `epic/billing`, `priority/P2`, `type/feature`

**Descrição**  
Integrar gateway (ex.: Stripe ou Mercado Pago) para cobrança da assinatura do SaaS, com webhooks em Cloud Functions para ativar/suspender tenant.

**Critérios de aceite**  
- [ ] Webhook idempotente e validação de assinatura do provedor.  
- [ ] Atualização de `status` do tenant e notificação ao dono.  
- [ ] Logs e tratamento de falhas.

---

## Issue #8 — Faturamento e histórico para o dono do tenant

**Labels:** `epic/billing`, `priority/P2`, `type/feature`

**Descrição**  
Painel com faturas, próximo pagamento e método cadastrado (quando aplicável).

**Critérios de aceite**  
- [ ] Lista de eventos de cobrança persistidos.  
- [ ] UI somente para papéis autorizados.

---

## Issue #9 — White-label: subdomínio e domínio customizado

**Labels:** `epic/tenant`, `priority/P2`, `type/feature`

**Descrição**  
Mapear `slug` ou domínio a tenant no Hosting/CDN e fluxo de verificação DNS/SSL.

**Critérios de aceite**  
- [ ] Documentação do passo a passo para o cliente.  
- [ ] Validação de posse do domínio.  
- [ ] Roteamento estável para o app público (agendamento).

---

## Issue #10 — CRUD serviços, profissionais e disponibilidade

**Labels:** `epic/agenda`, `priority/P1`, `type/feature`

**Descrição**  
Gestão completa de serviços (preço, duração, profissionais), profissionais (comissão, ativo) e grade de disponibilidade.

**Critérios de aceite**  
- [ ] CRUD com validação e índices Firestore onde necessário.  
- [ ] Disponibilidade por profissional e exceções básicas (feriado/folga).

---

## Issue #11 — Agenda visual e agendamentos

**Labels:** `epic/agenda`, `priority/P1`, `type/feature`

**Descrição**  
Calendário (dia/semana), criar/editar/cancelar agendamentos, estados (pendente, confirmado, concluído, cancelado, no-show).

**Critérios de aceite**  
- [ ] Regras de conflito de horário (mesmo profissional).  
- [ ] Histórico e filtros mínimos.  
- [ ] Performance aceitável com listeners ou paginação.

---

## Issue #12 — Autoagendamento (link público)

**Labels:** `epic/agenda`, `priority/P2`, `type/feature`

**Descrição**  
Fluxo em passos para o cliente final escolher serviço, profissional e horário, sem login ou com login leve.

**Critérios de aceite**  
- [ ] URL por tenant estável.  
- [ ] Confirmação e política de cancelamento.  
- [ ] Rate limiting / abuso (App Check ou regras).

---

## Issue #13 — Clientes e histórico

**Labels:** `epic/clients`, `priority/P2`, `type/feature`

**Descrição**  
CRUD de clientes, busca, histórico de visitas vinculado a agendamentos.

**Critérios de aceite**  
- [ ] Importação opcional (CSV) em issue separada se necessário.  
- [ ] Dados sensíveis apenas para papéis autorizados.

---

## Issue #14 — Fidelização e pacotes

**Labels:** `epic/clients`, `priority/P2`, `type/feature`

**Descrição**  
Configuração de níveis de fidelidade e venda/uso de pacotes de sessões com validade.

**Critérios de aceite**  
- [ ] Regras de negócio documentadas no código ou wiki.  
- [ ] Consistência com financeiro ao usar pacote.

---

## Issue #15 — Financeiro do tenant (contas, comissões, fluxo de caixa)

**Labels:** `epic/finance`, `priority/P2`, `type/feature`

**Descrição**  
Contas a pagar/receber, comissões por profissional, visão de fluxo de caixa.

**Critérios de aceite**  
- [ ] Modelo de dados no Firestore e regras por tenant.  
- [ ] Relatórios por período exportáveis (CSV mínimo).

---

## Issue #16 — Integrações de pagamento com credenciais do tenant

**Labels:** `epic/finance`, `priority/P2`, `type/feature`

**Descrição**  
Armazenar e usar chaves do Mercado Pago/PagSeguro do estabelecimento com segurança (nunca em texto puro no cliente; usar Secret Manager ou equivalente).

**Critérios de aceite**  
- [ ] Threat model breve e decisão de onde guardar segredos.  
- [ ] Webhooks por tenant validados.

---

## Issue #17 — PWA: manifest, ícones e offline

**Labels:** `epic/pwa`, `priority/P2`, `type/chore`

**Descrição**  
Revisar manifest, ícones, e service worker compatível com a stack Next atual.

**Critérios de aceite**  
- [ ] Instalável em Android/iOS/desktop conforme escopo.  
- [ ] Estratégia de cache documentada.

---

## Issue #18 — Push notifications (FCM)

**Labels:** `epic/pwa`, `priority/P2`, `type/feature`

**Descrição**  
Lembretes por push para profissionais/clientes com consentimento e preferências.

**Critérios de aceite**  
- [ ] Registro de token por usuário/dispositivo.  
- [ ] Envio via Cloud Functions ou backend confiável.

---

## Issue #19 — Painel super admin (plataforma)

**Labels:** `epic/admin`, `priority/P2`, `type/feature`

**Descrição**  
Listagem de tenants, planos, suspensão, suporte e métricas básicas.

**Critérios de aceite**  
- [ ] Acesso restrito a `superAdmin`.  
- [ ] Auditoria de ações críticas.

---

## Issue #20 — Segurança: auditoria de Firestore Rules e App Check

**Labels:** `epic/security`, `priority/P1`, `type/chore`

**Descrição**  
Suíte de testes no emulador para todas as coleções; habilitar App Check em produção quando estável.

**Critérios de aceite**  
- [ ] Casos de teste automatizados ou script reproduzível.  
- [ ] Checklist de deploy com App Check.

---

## Issue #21 — LGPD: privacidade, exportação e exclusão

**Labels:** `epic/security`, `priority/P2`, `type/feature`

**Descrição**  
Fluxo de exportação e exclusão de dados do titular; políticas e termos linkados no app.

**Critérios de aceite**  
- [ ] Textos legais revisados por responsável.  
- [ ] Procedimento documentado para DSRs.

---

## Issue #22 — Observabilidade (logs, erros, alertas)

**Labels:** `epic/ops`, `priority/P2`, `type/chore`

**Descrição**  
Integração Sentry (ou similar) no client, logs estruturados em Functions, alertas de quota e falhas de webhook.

**Critérios de aceite**  
- [ ] Dashboard mínimo de erros.  
- [ ] Runbook para incidentes comuns.

---

## Issue #23 — CI/CD e ambientes

**Labels:** `epic/ops`, `priority/P2`, `type/chore`

**Descrição**  
Pipeline: lint, testes, build, deploy preview (opcional) e produção.

**Critérios de aceite**  
- [ ] Branch protegida com checks obrigatórios.  
- [ ] Secrets fora do repositório.

---

## Issue #24 — Documentação interna e runbooks

**Labels:** `type/docs`, `priority/P2`

**Descrição**  
Arquitetura, modelo de dados, fluxos de onboarding e cobrança, e como dar suporte.

**Critérios de aceite**  
- [ ] README ou `/docs` atualizado com links.  
- [ ] Onboarding de novos devs em menos de um dia (meta).

---

## Ordem sugerida (milestones)

| Milestone | Issues principais |
|-----------|-------------------|
| **M1 – Produto utilizável** | #2, #4, #5, #6, #10, #11, #20 |
| **M2 – Crescimento** | #3, #7, #8, #12, #13 |
| **M3 – Diferenciação** | #9, #14, #15, #16, #17, #18 |
| **M4 – Plataforma** | #19, #21, #22, #23, #24 |

---

*Gerado para organização do backlog; ajuste prioridades e labels ao processo do time.*
