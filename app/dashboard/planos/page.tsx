'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { PLANOS, getPlano } from '@/lib/plans';
import { Check, Crown, Zap, Rocket } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const planIcons: Record<string, React.ReactNode> = {
  trial: <Rocket size={20} />,
  pro: <Zap size={20} />,
  enterprise: <Crown size={20} />,
};

const planGradients: Record<string, string> = {
  trial: 'linear-gradient(135deg,#64748b,#475569)',
  pro: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
  enterprise: 'linear-gradient(135deg,#f59e0b,#ef4444)',
};

export default function PlanosPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [submitting, setSubmitting] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  async function handleUpgrade(planoId: string) {
    if (planoId === profile?.plano) return;
    setSubmitting(planoId);
    try {
      if (!user) { alert('Usuário não autenticado'); return; }
      const idToken = await user.getIdToken();
      const res = await fetch('/api/checkout/mercadopago', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${idToken}` },
        body: JSON.stringify({ planoId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao criar checkout');
      if (data.init_point) window.location.href = data.init_point;
      else throw new Error('URL de checkout não recebida');
    } catch (err: any) {
      alert('Erro ao processar assinatura: ' + err.message);
    } finally { setSubmitting(null); }
  }

  if (loading || !user) {
    return <div className="sqa-page-shell"><div className="sqa-loading"><div className="sqa-spinner" /></div></div>;
  }

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-page-header" style={{ justifyContent: 'center', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', marginBottom: '2.5rem' }}>
        <h1 className="sqa-page-title" style={{ fontSize: '2rem' }}>Escolha o Plano Ideal</h1>
        <p className="sqa-page-subtitle" style={{ maxWidth: 560, fontSize: '1rem' }}>
          Escale seu negócio com ferramentas avançadas de gestão, fidelização e equipe ilimitada.
        </p>
      </div>

      {/* Planos */}
      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', alignItems: 'stretch', marginBottom: '3rem' }}>
        {Object.values(PLANOS).map((p) => {
          const isCurrent = profile?.plano === p.id || (!profile?.plano && p.id === 'trial');
          const isFeatured = p.id === 'pro';

          return (
            <div
              key={p.id}
              className="sqa-card"
              style={{
                display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'visible',
                border: isFeatured ? '2px solid #6366f1' : '1px solid #e2e8f0',
                transform: isFeatured ? 'translateY(-8px)' : 'none',
                boxShadow: isFeatured ? '0 20px 60px rgba(99,102,241,.2)' : undefined,
              }}
            >
              {isFeatured && (
                <div style={{
                  position: 'absolute', top: -14, left: '50%', transform: 'translateX(-50%)',
                  background: '#6366f1', color: '#fff', fontSize: '0.7rem', fontWeight: 800,
                  padding: '4px 14px', borderRadius: 20, textTransform: 'uppercase', letterSpacing: '.05em',
                  whiteSpace: 'nowrap'
                }}>
                  Mais Popular
                </div>
              )}

              {/* Ícone do plano */}
              <div style={{
                width: 48, height: 48, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: planGradients[p.id] || planGradients.trial,
                color: '#fff', marginBottom: '1rem'
              }}>
                {planIcons[p.id] || <Zap size={20} />}
              </div>

              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.5rem' }}>{p.label}</h2>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem', marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '2.25rem', fontWeight: 900, color: '#1e293b' }}>R$ {p.preco}</span>
                <span style={{ color: '#94a3b8', fontSize: '0.875rem' }}>/mês</span>
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1.5rem 0', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <li style={{ display: 'flex', gap: '0.75rem', fontSize: '0.875rem', color: '#475569', alignItems: 'flex-start' }}>
                  <Check size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                  {p.maxProfissionais === 999 ? 'Profissionais ilimitados' : `Até ${p.maxProfissionais} profissionais`}
                </li>
                <li style={{ display: 'flex', gap: '0.75rem', fontSize: '0.875rem', color: '#475569', alignItems: 'flex-start' }}>
                  <Check size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                  {p.maxUsuariosEquipe === 999 ? 'Equipe ilimitada' : `Até ${p.maxUsuariosEquipe} usuários de equipe`}
                </li>
                {p.recursos.dashboardFinanceiro && (
                  <li style={{ display: 'flex', gap: '0.75rem', fontSize: '0.875rem', color: '#475569', alignItems: 'flex-start' }}>
                    <Check size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} /> Dashboard Financeiro
                  </li>
                )}
                {p.recursos.fidelizacaoAvancada && (
                  <li style={{ display: 'flex', gap: '0.75rem', fontSize: '0.875rem', color: '#475569', alignItems: 'flex-start' }}>
                    <Check size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} /> Cartão Fidelidade e Pacotes
                  </li>
                )}
                {p.recursos.whiteLabel && (
                  <li style={{ display: 'flex', gap: '0.75rem', fontSize: '0.875rem', color: '#475569', alignItems: 'flex-start' }}>
                    <Check size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} /> Domínio Customizado (White-label)
                  </li>
                )}
              </ul>

              <button
                className={`sqa-btn ${isFeatured ? 'sqa-btn-primary' : 'sqa-btn-ghost'}`}
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={isCurrent || !!submitting}
                onClick={() => handleUpgrade(p.id)}
              >
                {isCurrent
                  ? '✓ Plano Atual'
                  : submitting === p.id
                    ? <><span className="sqa-spinner-sm" /> Aguarde...</>
                    : `Selecionar ${p.label}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Rodapé */}
      <div style={{ textAlign: 'center', paddingTop: '2rem', borderTop: '1px solid #f1f5f9' }}>
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
          🔒 Pagamentos seguros processados pelo <strong>Mercado Pago</strong>. Cancele a qualquer momento.
        </p>
      </div>
    </div>
  );
}
