# Arquitetura SaaS (estado atual)

## Stack

- Frontend: Next.js App Router (`app/`)
- Auth: Firebase Authentication (Google + e-mail/senha)
- Dados: Cloud Firestore
- Hosting: Firebase Hosting com export estático (`out/`)

## Modelo multi-tenant (MVP)

- Tenant: `tenants/{tenantId}` (no MVP, `tenantId == ownerUserId`)
- Usuário: `users/{uid}` com `tenantId` e `papel`
- Dados de domínio por tenant: `tenantData/{tenantId}/...`

Subcoleções principais:

- `tenantData/{tenantId}/servicos`
- `tenantData/{tenantId}/profissionais`
- `tenantData/{tenantId}/clientes`
- `tenantData/{tenantId}/agendamentos`
- `tenantData/{tenantId}/financeiro`
- `tenantData/{tenantId}/fidelizacao`
- `tenantData/{tenantId}/configuracoes/geral`

## Segurança

- Regras em `firestore.rules`
- Isolamento por tenant via função `belongsToTenant`
- Fluxo de onboarding promove usuário de `cliente` para `owner`
- Escritas críticas de tenant restritas ao owner/superAdmin

## Módulos funcionais implementados

- Onboarding e configuração do estabelecimento
- Autenticação + recuperação de senha
- Serviços (CRUD base)
- Profissionais (CRUD base + disponibilidade/folgas)
- Clientes (CRUD base)
- Agendamentos (criação/listagem/status/filtros/conflito/disponibilidade)
- Fidelização (niveis base)
- Financeiro (contas pagar/receber, resumo e status)

## Limites do plano (atual)

- `lib/plans.ts` define `PLANO_TRIAL`
- Enforced atualmente para quantidade de profissionais ativos

## Próximos pontos estruturais

- Custom claims (Auth Admin SDK)
- Domínio/subdomínio por tenant
- Disponibilidade avançada com exceções por intervalo
- Assinatura SaaS + webhooks
- Observabilidade centralizada (Sentry/alertas)
