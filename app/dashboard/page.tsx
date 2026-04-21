'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowUpRight, ArrowDownRight, TrendingUp, Wallet, Building2,
  CalendarDays, Users, UserRound, Scissors, Trophy, Gift, Sparkles, Settings
} from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { buscarTenant, buscarMetricasFinanceiras, type TenantConfig, type ContaFinanceira } from '@/lib/firestore/firestoreService';
import GrafanaCharts from '@/components/dashboard/GrafanaCharts';

export default function DashboardPage() {
  const { user, loading, profile, tenantId, refreshProfile } = useAuth();
  const router = useRouter();
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [metricas, setMetricas] = useState<ContaFinanceira[]>([]);
  const [loadingCharts, setLoadingCharts] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!tenantId) { setTenant(null); return; }
    let cancelled = false;

    void buscarTenant(tenantId).then((t) => { if (!cancelled) setTenant(t); });
    void buscarMetricasFinanceiras(tenantId).then((m) => {
      if (!cancelled) { setMetricas(m); setLoadingCharts(false); }
    });

    return () => { cancelled = true; };
  }, [tenantId]);

  const resumo = useMemo(() => {
    const totalReceita    = metricas.filter(m => m.tipo === 'receber' && m.status === 'pago').reduce((a, b) => a + b.valor, 0);
    const totalPendente   = metricas.filter(m => m.tipo === 'receber' && m.status === 'aberto').reduce((a, b) => a + b.valor, 0);
    const totalDespesa    = metricas.filter(m => m.tipo === 'pagar'   && m.status === 'pago').reduce((a, b) => a + b.valor, 0);
    const totalPagarAberto = metricas.filter(m => m.tipo === 'pagar'  && m.status === 'aberto').reduce((a, b) => a + b.valor, 0);
    return { totalReceita, totalPendente, totalDespesa, totalPagarAberto, lucroLiquido: totalReceita - totalDespesa };
  }, [metricas]);

  if (loading || !user) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner" aria-label="Carregando" style={{ width: 32, height: 32, borderWidth: 3, borderColor: '#E5E7EB', borderTopColor: '#7C3AED' }} />
      </div>
    );
  }

  const hasEstabelecimento = Boolean(profile?.tenantId);
  const isOwnerOrAdmin = profile?.papel === 'owner' || profile?.papel === 'admin';
  const r = (v: number) => `R$ ${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

  const metricCards = [
    { label: 'Receita Liquidada',    value: r(resumo.totalReceita),    sub: 'Total recebido e confirmado',          icon: <ArrowUpRight size={20} />,   color: '#10B981', bg: '#ECFDF5', border: '#A7F3D0' },
    { label: 'Saldo Previsto',       value: r(resumo.totalPendente - resumo.totalPagarAberto), sub: 'Abertos (receber − pagar)', icon: <Wallet size={20} />,         color: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE' },
    { label: 'Custos Pagos',         value: r(resumo.totalDespesa),    sub: 'Despesas e comissões baixadas',        icon: <ArrowDownRight size={20} />, color: '#EF4444', bg: '#FEF2F2', border: '#FECACA' },
    { label: 'Lucro Líquido',        value: r(resumo.lucroLiquido),    sub: 'Saúde financeira do negócio',          icon: <TrendingUp size={20} />,     color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  ];

  const quickLinks = [
    { href: '/dashboard/agendamentos', label: 'Agendamentos', icon: <CalendarDays size={16} /> },
    { href: '/dashboard/clientes',     label: 'Clientes',     icon: <Users size={16} /> },
    { href: '/dashboard/profissionais',label: 'Profissionais',icon: <UserRound size={16} /> },
    { href: '/dashboard/servicos',     label: 'Serviços',     icon: <Scissors size={16} /> },
    { href: '/dashboard/financeiro',   label: 'Financeiro',   icon: <Wallet size={16} /> },
    { href: '/dashboard/faturamento',  label: 'Faturamento',  icon: <Building2 size={16} /> },
    { href: '/dashboard/pacotes',      label: 'Pacotes',      icon: <Gift size={16} /> },
    { href: '/dashboard/fidelizacao',  label: 'Fidelização',  icon: <Trophy size={16} /> },
    { href: '/dashboard/marketing',    label: 'Marketing IA', icon: <Sparkles size={16} /> },
    { href: '/dashboard/configuracoes',label: 'Configurações',icon: <Settings size={16} /> },
  ];

  return (
    <div>
      {/* Cabeçalho da página */}
      <div style={{ marginBottom: '1.75rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
          Dashboard
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#4B5563', marginTop: '0.25rem', fontWeight: 500 }}>
          {tenant?.nome || 'Visão geral do seu negócio'}
        </p>
      </div>

      {/* Cards de métricas */}
      {hasEstabelecimento && (
        <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', marginBottom: '1.75rem' }}>
          {metricCards.map((card, i) => (
            <div
              key={i}
              className="sqa-card animate-fade-in"
              style={{ animationDelay: `${i * 0.07}s`, borderColor: card.border }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {card.label}
                </span>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: card.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: card.color }}>
                  {card.icon}
                </div>
              </div>
              <div style={{ fontSize: '1.625rem', fontWeight: 800, color: '#111827', marginBottom: '0.375rem' }}>
                {card.value}
              </div>
              <span style={{ fontSize: '0.75rem', color: card.color, fontWeight: 700 }}>{card.sub}</span>
            </div>
          ))}
        </div>
      )}

      {/* Gráfico + Atalhos */}
      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }}>
        {/* Gráfico */}
        <div className="animate-fade-in" style={{ animationDelay: '0.3s' }}>
          {!hasEstabelecimento ? (
            <div className="sqa-card">
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#111827', marginBottom: '0.75rem' }}>Bem-vindo! 👋</h2>
              <p style={{ color: '#6B7280', marginBottom: '1.25rem', fontSize: '0.875rem' }}>
                Configure seu estabelecimento para começar a usar a agenda e as integrações.
              </p>
              <Link href="/dashboard/onboarding" style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
                color: 'white', padding: '0.625rem 1.25rem', borderRadius: 10,
                fontSize: '0.875rem', fontWeight: 600, textDecoration: 'none',
                boxShadow: '0 4px 14px rgba(124,58,237,0.4)'
              }}>
                Configurar estabelecimento →
              </Link>
            </div>
          ) : loadingCharts ? (
            <div className="sqa-card" style={{ height: 320, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div className="spinner" style={{ width: 28, height: 28, borderWidth: 3, borderColor: '#E5E7EB', borderTopColor: '#7C3AED' }} />
            </div>
          ) : (
            <GrafanaCharts data={metricas} />
          )}
        </div>

        {/* Atalhos rápidos */}
        <div className="sqa-card animate-fade-in" style={{ animationDelay: '0.35s', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6B7280', marginBottom: '1rem' }}>
            Atalhos Rápidos
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {quickLinks
              .filter(l => {
                if (!isOwnerOrAdmin && ['/dashboard/clientes','/dashboard/profissionais','/dashboard/servicos','/dashboard/financeiro','/dashboard/faturamento','/dashboard/pacotes','/dashboard/fidelizacao','/dashboard/marketing','/dashboard/configuracoes'].includes(l.href)) return false;
                return true;
              })
              .map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.625rem',
                    padding: '0.5rem 0.625rem', borderRadius: 8,
                    fontSize: '0.8125rem', fontWeight: 600, color: '#1F2937',
                    textDecoration: 'none', transition: 'all 150ms ease'
                  }}
                  onMouseOver={e => { (e.currentTarget as HTMLElement).style.background = '#EDE9FE'; (e.currentTarget as HTMLElement).style.color = '#5B21B6'; }}
                  onMouseOut={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = '#1F2937'; }}
                >
                  <span style={{ color: '#6B7280' }}>{link.icon}</span>
                  {link.label}
                </Link>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
