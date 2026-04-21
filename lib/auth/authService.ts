import {
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  linkWithPopup,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
googleProvider.addScope('email');
googleProvider.addScope('profile');

// Tipos

export type UserRole = 'superAdmin' | 'owner' | 'admin' | 'profissional' | 'recepcionista' | 'cliente';

export interface UserProfile {
  uid: string;
  tenantId: string | null;
  papel: UserRole;
  nome: string;
  email: string;
  telefone?: string;
  ativo: boolean;
  plano?: string;
}

export type GoogleSignInResult =
  | { kind: 'signed_in'; user: User }
  | { kind: 'account_exists_different_credential'; email: string; providers: string[] }
  | { kind: 'redirect_started' };

function firebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

/** Garante documento em `users` após login Google (popup ou redirect). */
export async function ensureUserFirestoreProfile(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) return;

  await setDoc(userRef, {
    uid: user.uid,
    nome: user.displayName || '',
    email: user.email || '',
    papel: 'cliente',
    tenantId: null,
    ativo: true,
    criadoEm: serverTimestamp(),
  });
}

/**
 * Conclui login Google iniciado com signInWithRedirect (chamar uma vez ao iniciar o app).
 */
export async function completeGoogleRedirectSignIn(): Promise<void> {
  const result = await getRedirectResult(auth);
  if (result?.user) {
    await ensureUserFirestoreProfile(result.user);
  }
}

export async function signUpWithEmail(email: string, password: string, nome: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(doc(db, 'users', credential.user.uid), {
    uid: credential.user.uid,
    nome,
    email,
    papel: 'cliente',
    tenantId: null,
    ativo: true,
    criadoEm: serverTimestamp(),
  });
  return credential.user;
}

export async function signInWithEmail(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function enviarResetSenha(email: string) {
  await sendPasswordResetEmail(auth, email);
}

/**
 * Google: tenta popup; se bloqueado ou indisponível, usa redirect (resultado em completeGoogleRedirectSignIn).
 * No Console Firebase: Authentication > Sign-in method > habilitar Google e E-mail/senha.
 */
export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    await ensureUserFirestoreProfile(credential.user);
    return { kind: 'signed_in', user: credential.user };
  } catch (err: unknown) {
    const code = firebaseErrorCode(err);
    if (code === 'auth/account-exists-with-different-credential') {
      const email = (err && typeof err === 'object' && 'customData' in err)
        ? ((err as { customData?: { email?: string } }).customData?.email ?? '')
        : '';
      const providers = email ? await fetchSignInMethodsForEmail(auth, email) : [];
      return { kind: 'account_exists_different_credential', email, providers };
    }
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return { kind: 'redirect_started' };
    }
    throw err;
  }
}

/** Vincula Google à conta atual (usuário já autenticado com e-mail/senha). */
export async function linkGoogleAccount(): Promise<User> {
  const u = auth.currentUser;
  if (!u) throw new Error('Faça login para vincular o Google.');
  const credential = await linkWithPopup(u, googleProvider);
  await ensureUserFirestoreProfile(credential.user);
  return credential.user;
}

export function userHasGoogleLinked(user: User | null): boolean {
  if (!user?.providerData?.length) return false;
  return user.providerData.some((p) => p.providerId === 'google.com');
}

export async function logout() {
  return signOut(auth);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    return userSnap.data() as UserProfile;
  }
  return null;
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
