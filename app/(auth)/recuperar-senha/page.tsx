'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { enviarResetSenha } from '@/lib/auth/authService';

function firebaseErrCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [enviado, setEnviado] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await enviarResetSenha(email.trim());
      setEnviado(true);
    } catch (err: unknown) {
      const code = firebaseErrCode(err);
      if (code === 'auth/invalid-email') {
        setError('E-mail inválido.');
      } else if (code === 'auth/user-not-found') {
        setError('Não encontramos uma conta com este e-mail.');
      } else {
        setError('Não foi possível enviar o e-mail. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{
        position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0
      }}>
        <div style={{
          position: 'absolute', top: '-15%', right: '-10%',
          width: '500px', height: '500px',
          background: 'radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)',
          borderRadius: '50%',
        }} />
      </div>

      <div className="animate-fade-in glass" style={{
        width: '100%', maxWidth: '420px', position: 'relative', zIndex: 1,
        borderRadius: 'var(--radius-2xl)', padding: '2rem'
      }}>
        <Link href="/login" className="btn btn-ghost btn-sm" style={{ marginBottom: '1.5rem', gap: '0.5rem' }}>
          <ArrowLeft size={18} aria-hidden />
          Voltar ao login
        </Link>

        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{
            width: '56px', height: '56px', margin: '0 auto 1rem',
            background: 'rgba(139,92,246,0.2)',
            borderRadius: '16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-primary-300)',
          }}>
            <Mail size={28} aria-hidden />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'white', marginBottom: '0.5rem' }}>
            Recuperar senha
          </h1>
          <p style={{ color: 'var(--color-gray-400)', fontSize: '0.875rem' }}>
            Enviaremos um link para redefinir sua senha no e-mail cadastrado.
          </p>
        </div>

        {enviado ? (
          <div style={{
            padding: '1rem',
            background: 'rgba(16,185,129,0.1)',
            border: '1px solid rgba(16,185,129,0.3)',
            borderRadius: 'var(--radius-lg)',
            color: '#6EE7B7',
            fontSize: '0.875rem',
            lineHeight: 1.6,
          }}>
            Se existir uma conta para <strong style={{ color: '#A7F3D0' }}>{email}</strong>, você receberá as instruções em instantes.
            Verifique também a pasta de spam.
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="label" htmlFor="email-reset">E-mail</label>
              <input
                id="email-reset"
                className="input"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            {error && (
              <div style={{
                padding: '0.75rem 1rem',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 'var(--radius-lg)',
                color: '#FCA5A5',
                fontSize: '0.8125rem',
              }}>
                {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
              {loading ? <span className="spinner" aria-hidden /> : 'Enviar link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
