# Modelo de dados: tenant e identidade

Este documento formaliza o **MVP atual** e o caminho de evolução para multi-tenant com IDs estáveis.

## Estado atual (MVP)

| Conceito | Implementação |
|----------|-----------------|
| ID do tenant | `tenantId === ownerId` (UID do usuário proprietário no Firebase Auth). |
| Documento público do negócio | Coleção `tenants/{tenantId}` com `ownerId`, `slug`, `planoId`, `status`, etc. |
| Dados operacionais | Subárvore `tenantData/{tenantId}/...` (agendamentos, clientes, profissionais, financeiro, convites, etc.). |
| Usuário | `users/{uid}` com `tenantId`, `papel`, `inviteId` (quando entrou por convite). |
| Slug público | Campo `slug` em `tenants`; resolução para páginas públicas (ex.: autoagendamento) via consulta por slug. |

## Estratégia de slug

- Slug único global: validar na criação do tenant (ou onboarding) com consulta indexada a `tenants` onde `slug == valor`.
- Conflito: sugerir sufixo numérico (`minha-barbearia-2`) ou normalizar entrada (`slugify` + verificação).

## Evolução recomendada (pós-MVP)

1. **IDs de tenant gerados** (ex.: `tenant_` + random) desacoplados do `ownerId`, mantendo `ownerId` no documento `tenants`.
2. **Migração**: script admin que recria `tenantData` sob o novo ID e atualiza `users.tenantId` em lote; período de feature flag ou leitura dupla.
3. **Custom claims**: `tenantId` e `papel` (como `role`) espelhados no JWT — hoje há script manual e função `syncUserAuthClaims` nas Cloud Functions ao gravar `users/{uid}`.

## Relação entre coleções (resumo)

```
tenants/{tenantId}          — metadados do estabelecimento (plano, slug, dono)
tenantData/{tenantId}/*     — dados do dia a dia (subcoleções)
users/{uid}                 — perfil e vínculo ao tenant + papel
```

## Critérios de aceite (Issue #1)

- [x] Documento único descrevendo `tenants`, `users` e `tenantData`.
- [x] Estratégia de slug e tratamento de conflito descritos.
- [x] Decisão explícita MVP: `tenantId == uid` do dono; migração documentada como fase futura.
