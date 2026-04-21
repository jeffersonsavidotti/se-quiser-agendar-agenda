# Runbook Operacional

## Desenvolvimento local

1. Instalar dependências:
   - `npm ci`
2. Rodar app:
   - `npm run dev`
3. Build de produção:
   - `npm run build`

## Deploy

Pré-requisitos:

- Firebase CLI autenticado
- Projeto padrão em `.firebaserc`

Comandos:

- Hosting + Firestore:
  - `firebase deploy --only hosting,firestore`
- Apenas regras:
  - `firebase deploy --only firestore:rules`
- Apenas hosting:
  - `firebase deploy --only hosting`

## Claims de tenant/papel (admin)

Script auxiliar:

- `npm run auth:set-claims -- --uid <UID> --tenantId <TENANT_ID> --role owner`
- opcional super admin:
  - `npm run auth:set-claims -- --uid <UID> --tenantId <TENANT_ID> --role owner --superAdmin`

Requer variável de ambiente:

- `GOOGLE_APPLICATION_CREDENTIALS` apontando para service account JSON.

## Troubleshooting rápido

### Erro de login Google após autenticar

- Verificar:
  - Authentication > Providers (Google ativo)
  - Authentication > Authorized domains
  - Firestore Rules para escrita em `users/{uid}`

### Erro `permission-denied` em telas de dashboard

- Confirmar:
  - usuário autenticado,
  - `users/{uid}.tenantId` preenchido,
  - `papel` adequado (owner para módulos restritos).

### Conflito ou bloqueio em agendamento

- Validar:
  - existência de cliente/profissional/serviço,
  - disponibilidade do profissional (dia/hora/folga),
  - conflito de horário no mesmo dia.

## Operação de backlog local

- Arquivo fonte:
  - `docs/IMPLEMENTACAO_EVOLUCAO.md`
- Atualizar ao fim de cada entrega:
  - status por issue,
  - checklist de sprint local,
  - changelog.
