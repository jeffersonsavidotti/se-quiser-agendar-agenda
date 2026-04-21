#!/usr/bin/env node
/**
 * Define custom claims no Firebase Auth para um usuario.
 *
 * Uso:
 *   node scripts/set-custom-claims.mjs --uid <UID> --tenantId <TENANT_ID> --role <owner|admin|...> [--superAdmin]
 *
 * Requisitos:
 * - GOOGLE_APPLICATION_CREDENTIALS apontando para service account JSON
 * - Projeto Firebase acessivel para a credencial
 */
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { readFileSync } from 'node:fs';

function getArg(name, fallback = '') {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx === -1) return fallback;
  return process.argv[idx + 1] ?? fallback;
}

const uid = getArg('uid');
const tenantId = getArg('tenantId');
const role = getArg('role', 'owner');
const superAdmin = process.argv.includes('--superAdmin');

if (!uid || !tenantId) {
  console.error('Uso: node scripts/set-custom-claims.mjs --uid <UID> --tenantId <TENANT_ID> --role <owner|admin|...> [--superAdmin]');
  process.exit(1);
}

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath) {
  console.error('Defina GOOGLE_APPLICATION_CREDENTIALS com o caminho do service account JSON.');
  process.exit(1);
}

const key = JSON.parse(readFileSync(keyPath, 'utf8'));

if (!getApps().length) {
  initializeApp({
    credential: cert(key),
  });
}

const auth = getAuth();
const claims = {
  tenantId,
  role,
  superAdmin,
};

await auth.setCustomUserClaims(uid, claims);
console.log(`Claims atualizados para uid=${uid}:`, claims);
