'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Scissors } from 'lucide-react';
import { signInWithEmail, signInWithGoogle } from '@/lib/auth/authService';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
          <div className="spinner" aria-label="Carregando" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmail(email, senha);
      router.push(searchParams.get('redirect') || '/dashboard');
    } catch (err: unknown) {
      setError(traduzirErroFirebase(firebaseErrCode(err)));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError('');
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.kind === 'signed_in') {
        router.push(searchParams.get('redirect') || '/dashboard');
        return;
      }
      if (result.kind === 'account_exists_different_credential') {
        const providerLabel = traduzirProvedor(result.providers);
        setError(
          result.email
            ? `A conta ${result.email} já existe com outro método (${providerLabel}). Faça login com esse método e depois vincule o Google nas configurações.`
            : `Esta conta já existe com outro método (${providerLabel}). Faça login com o método original e depois vincule o Google.`
        );
      }
    } catch (err: unknown) {
      setError(traduzirErroFirebase(firebaseErrCode(err)));
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      {/* Orbs decorativos de fundo */}
      <div style={{
        position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0
      }}>
        <div style={{
          position: 'absolute', top: '-20%', left: '-10%',
          width: '600px', height: '600px',
          background: 'radial-gradient(circle, rgba(124,58,237,0.15) 0%, transparent 70%)',
          borderRadius: '50%',
        }} />
        <div style={{
          position: 'absolute', bottom: '-20%', right: '-10%',
          width: '500px', height: '500px',
          background: 'radial-gradient(circle, rgba(236,72,153,0.1) 0%, transparent 70%)',
          borderRadius: '50%',
        }} />
      </div>

      <div className="animate-fade-in" style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 1 }}>
        {/* Logo e título */}
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{
            width: '64px', height: '64px', margin: '0 auto 1rem',
            background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
            borderRadius: '20px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 8px 30px rgba(124,58,237,0.4)', color: 'white'
          }}>
            <Scissors size={32} strokeWidth={2} aria-hidden />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'white', marginBottom: '0.5rem' }}>
            Se Quiser Agendar
          </h1>
          <p style={{ color: 'var(--color-gray-400)', fontSize: '0.875rem' }}>
            Entre na sua conta para continuar
          </p>
        </div>

        {/* Card de login */}
        <div className="glass" style={{ borderRadius: 'var(--radius-2xl)', padding: '2rem' }}>
          {/* Botão Google */}
          <button
            className="btn btn-ghost"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            style={{ width: '100%', marginBottom: '1.5rem', gap: '0.75rem' }}
          >
            {googleLoading ? (
              <div className="spinner" />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            Entrar com Google
          </button>

          {/* Divisor */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="divider" style={{ margin: 0, flex: 1 }} />
            <span style={{ color: 'var(--color-gray-500)', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
              ou com e-mail
            </span>
            <div className="divider" style={{ margin: 0, flex: 1 }} />
          </div>

          {/* Formulário */}
          <form onSubmit={handleEmailLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="label" htmlFor="email">E-mail</label>
              <input
                id="email"
                className="input"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
                <label className="label" htmlFor="senha" style={{ marginBottom: 0 }}>Senha</label>
                <a
                  href="/recuperar-senha"
                  style={{ fontSize: '0.75rem', color: 'var(--color-primary-400)', fontWeight: 600, textDecoration: 'none' }}
                >
                  Esqueci minha senha
                </a>
              </div>
              <input
                id="senha"
                className="input"
                type="password"
                placeholder="••••••••"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div style={{
                padding: '0.75rem 1rem',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 'var(--radius-lg)',
                color: '#FCA5A5',
                fontSize: '0.8125rem'
              }}>
                {error}
              </div>
            )}

            <button
              id="btn-login"
              className="btn btn-primary btn-lg"
              type="submit"
              disabled={loading}
              style={{ marginTop: '0.5rem' }}
            >
              {loading ? <div className="spinner" /> : 'Entrar'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--color-gray-500)', fontSize: '0.8125rem' }}>
            Não tem uma conta?{' '}
            <a href="/cadastro" style={{ color: 'var(--color-primary-400)', fontWeight: '600', textDecoration: 'none' }}>
              Cadastre-se grátis
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

function firebaseErrCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

function traduzirErroFirebase(code: string): string {
  const erros: Record<string, string> = {
    'auth/user-not-found':       'E-mail não encontrado. Verifique ou crie uma conta.',
    'auth/wrong-password':       'Senha incorreta. Tente novamente.',
    'auth/invalid-credential':   'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/weak-password':        'A senha deve ter pelo menos 6 caracteres.',
    'auth/invalid-email':        'E-mail inválido.',
    'auth/too-many-requests':    'Muitas tentativas. Aguarde alguns minutos.',
    'auth/popup-closed-by-user': 'Login cancelado. Tente novamente.',
    'auth/unauthorized-domain':  'Este domínio não está autorizado no Firebase. Adicione-o em Authentication > Settings > Authorized domains.',
    'auth/operation-not-allowed': 'Login com e-mail/senha ou Google não está habilitado no Console Firebase.',
    'auth/account-exists-with-different-credential': 'Já existe uma conta com este e-mail usando outro método de login.',
  };
  return erros[code] || 'Erro ao entrar. Tente novamente.';
}

function traduzirProvedor(providers: string[]): string {
  if (!providers.length) return 'outro provedor';
  const labels = providers.map((provider) => {
    if (provider === 'password') return 'e-mail e senha';
    if (provider === 'google.com') return 'Google';
    if (provider === 'phone') return 'telefone';
    return provider;
  });
  return labels.join(', ');
}
