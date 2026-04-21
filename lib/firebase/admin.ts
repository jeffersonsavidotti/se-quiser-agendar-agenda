import * as admin from 'firebase-admin';

function hasServiceAccountEnv(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

if (!admin.apps.length && hasServiceAccountEnv()) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID as string,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL as string,
        privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
      }),
    });
  } catch (error: unknown) {
    console.error('Firebase admin initialization error', error);
  }
}

export const getDbAdmin = () => admin.firestore();
export const getAuthAdmin = () => admin.auth();
export const getStorageAdmin = () => admin.storage();

// Retrocompatibilidade se necessário (mas melhor atualizar quem usa)
export const dbAdmin = admin.apps.length ? admin.firestore() : ({} as any);
export const authAdmin = admin.apps.length ? admin.auth() : ({} as any);
