# Evolucao da Implementacao SaaS

Atualizado em: 2026-04-17 (revisão entregas PARCIAL)

## Objetivo

Controlar a evolucao do backlog localmente, sem depender do GitHub Issues.

## Legenda

- `NAO_INICIADO`
- `EM_ANDAMENTO`
- `PARCIAL`
- `CONCLUIDO`
- `BLOQUEADO`

## Status por issue

| Issue | Titulo | Status | Observacoes |
|---|---|---|---|
| #1 | Modelo de dados e identidade do tenant | CONCLUIDO | Documento `docs/MODELO_DADOS_TENANT.md` com MVP `tenantId == uid`, slug e plano de migração. |
| #2 | Custom claims (JWT) para tenant e papel | CONCLUIDO | Script admin + função `syncUserAuthClaims` (Firestore `users/{uid}`) sincroniza claims automaticamente. |
| #3 | Convites e equipe multiusuario | CONCLUIDO | UI de convites e funções de Firestore integradas. |
| #4 | Onboarding e configuracoes editaveis | CONCLUIDO | Onboarding + tela de configuracao com persistencia. |
| #5 | Recuperacao de senha e fluxos de conta | CONCLUIDO | Reset de senha, banner de verificação de e-mail no dashboard, login com redirect, mensagem para conta existente com outro provedor, vincular Google em Configurações. |
| #6 | Planos, limites e feature flags | CONCLUIDO | Definição de planos em `lib/plans.ts` e bloqueio de criação de profissionais acima do limite. |
| #7 | Assinatura e webhooks de pagamento | CONCLUIDO | Checkout MP e Webhook de processamento implementados. |
| #8 | Faturamento do tenant | CONCLUIDO | Painel de histórico de assinaturas e status do plano criado. |
| #9 | White-label dominio/subdominio | NAO_INICIADO | Nao iniciado. |
| #10 | CRUD servicos, profissionais e disponibilidade | CONCLUIDO | CRUD completo de serviços e profissionais, incluindo disponibilidade base e exceções avançadas por período (folgas/horários especiais). |
| #11 | Agenda visual e agendamentos | CONCLUIDO | MVP + reagendamento com modal (disponibilidade, conflito, troca de profissional) na grade visual. |
| #12 | Autoagendamento publico | CONCLUIDO | Rota completa criada com servicos, profissionais e check de conflitos. |
| #13 | Clientes e historico | CONCLUIDO | CRUD completo de clientes com busca, filtros e histórico de pacotes. |
| #14 | Fidelizacao e pacotes | CONCLUIDO | Niveis e pacotes implementados com regras de consumo de sessões automáticas. |
| #15 | Financeiro do tenant | CONCLUIDO | Comissões automáticas ao concluir agendamento; DRE caixa vs competência (comissões provisionadas) na UI. |
| #16 | Integracoes de pagamento por tenant | CONCLUIDO | Configurado SDK do Mercado Pago via env vars e `lib/mercadopago.ts`. |
| #17 | PWA offline | CONCLUIDO | Manifesto, Service Worker e ícones premium implementados; suporte a instalação como app nativo. |
| #18 | Push notifications (FCM) | CONCLUIDO | Infraestrutura FCM, solicitação de permissão no login e gatilho de Cloud Function para novos agendamentos. |
| #19 | Painel super admin | CONCLUIDO | Criado em `app/dashboard/admin` com visão global de tenants e usuários. |
| #20 | Auditoria de rules e App Check | PARCIAL | App Check opcional no client (`NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY`); em produção ativar enforcement no Console Firebase. |
| #21 | LGPD | NAO_INICIADO | Nao iniciado. |
| #22 | Observabilidade | NAO_INICIADO | Nao iniciado. |
| #23 | CI/CD e ambientes | PARCIAL | CI com `workflow_dispatch`, concurrency e lint + build; deploy preview por ambiente fica manual (ex.: Vercel/Firebase). |
| #24 | Documentacao interna e runbooks | CONCLUIDO | Arquitetura e runbook operacional documentados em `docs/`. |

## Sprint local atual (M2)

1. [x] Configuração inicial SDK MercadoPago (Issue #16)
2. [x] Rota `/agendar/[slug]` pública para Autoagendamento (Issue #12)
3. [x] Seleção de Serviço e Profissional no Agendamento Público
4. [x] Reserva de horário sem conflitos e fallback na agenda

## Changelog de implementacao

- 2026-04-15: Iniciada Fase M2 (Crescimento). Rota de autoagendamento em desenvolvimento.
- 2026-04-15: SDK Mercado Pago integrado na base (Issue #16 concluida).
- 2026-04-15: Criado controle local de evolucao (`docs/IMPLEMENTACAO_EVOLUCAO.md`).
- 2026-04-15: Dashboard ganhou acessos para configuracao, servicos e profissionais.
- 2026-04-15: Implementado limite de plano trial para profissionais ativos.
- 2026-04-15: Recuperacao de senha com tela dedicada.
- 2026-04-15: Implementado CRUD basico de clientes (`/dashboard/clientes`).
- 2026-04-15: Implementado MVP de agendamentos (`/dashboard/agendamentos`) com criacao e atualizacao de status.
- 2026-04-15: Implementado CRUD basico com edicao/remocao em clientes e servicos.
- 2026-04-15: Agendamentos receberam filtros por status/periodo e validacao de conflito por profissional.
- 2026-04-15: Profissionais receberam disponibilidade (horario, dias e folgas) e agenda passou a validar esse bloqueio.
- 2026-04-15: Criados modulos de fidelizacao (`/dashboard/fidelizacao`) e financeiro (`/dashboard/financeiro`) com CRUD base.
- 2026-04-15: Criado pipeline de CI (`.github/workflows/ci.yml`) com `npm ci`, lint e build.
- 2026-04-15: Documentacao tecnica adicionada (`docs/ARQUITETURA_SAAS.md` e `docs/RUNBOOK_OPERACIONAL.md`).
- 2026-04-15: Script de custom claims adicionado (`npm run auth:set-claims`) para suporte admin.
- 2026-04-15: Clientes ganharam historico simplificado por agendamentos (total e ultima visita).
- 2026-04-15: Pacotes de fidelizacao implementados em `/dashboard/pacotes`.
- 2026-04-15: Financeiro ganhou exportacao de relatorio CSV.
- 2026-04-16: Implementado Painel Super Admin (`/dashboard/admin`) com visão de tenants e usuários.
- 2026-04-16: Implementado enforcement de limites de plano na criação de profissionais.
- 2026-04-16: Expandida definição de planos (Trial, Pro, Enterprise) em `lib/plans.ts` com preços.
- 2026-04-16: Atualizado status de convites e equipe para CONCLUIDO após validação das funções base.
- 2026-04-16: Implementada venda de pacotes na lista de clientes e consumo de sessões em agendamentos.
- 2026-04-16: Criada página de planos (`/dashboard/planos`) com comparação visual de recursos.
- 2026-04-16: Refinadas Security Rules do Firestore para acesso granular por papel (propostas).
- 2026-04-16: Implementada configuração multi-modelo de IA (OpenAI, Gemini, Custom) com guia de ajuda.
- 2026-04-16: Implementada API de Checkout do Mercado Pago para assinaturas de planos.
- 2026-04-16: Implementado Webhook do Mercado Pago para automação de upgrade de planos e faturamento.

- 2026-04-16: Implementada Agenda Visual por profissional com linha do tempo dinâmica (Issue #11 evoluída).
- 2026-04-16: Implementado Marketing com IA para reconquista de clientes inativos e integração WhatsApp (Issue #13 evoluída).
- 2026-04-17: Implementado Manifesto PWA, Service Worker e ícones (Issue #17 concluída).
- 2026-04-17: Implementada infraestrutura de Notificações Push com Cloud Messaging (FCM) e gatilhos automáticos (Issue #18 concluída).
- 2026-04-17: Conectada a página de Marketing ao endpoint real do Google Gemini para geração de cópias persuasivas via IA.
- 2026-04-17: Corrigidos caminhos de subcoleções das Cloud Functions para sincronia com o frontend (tenantData).
- 2026-04-17: Reagendamento na agenda visual (`reagendarAgendamento`), DRE caixa/competência no financeiro, App Check opcional no client, função `syncUserAuthClaims`, vincular Google nas configurações, documento `MODELO_DADOS_TENANT.md`, CI com `workflow_dispatch` e concurrency.
