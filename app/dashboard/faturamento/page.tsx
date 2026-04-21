'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import { buscarTenant, buscarHistoricoFaturamento, type TenantConfig, type ContaFinanceira } from '@/lib/firestore/firestoreService';
import { getPlano } from '@/lib/plans';
import { CreditCard, History, CheckCircle2, AlertCircle, Calendar, ExternalLink, Receipt } from 'lucide-react';
import Link from 'next/link';

export default function FaturamentoPage() {
  const { tenantId, loading: authLoading } = useAuth();
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [historico, setHistorico] = useState<ContaFinanceira[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (tenantId) {
      const load = async () => {
        try {
          const [t, h] = await Promise.all([buscarTenant(tenantId), buscarHistoricoFaturamento(tenantId)]);
          setTenant(t);
          setHistorico(h);
        } catch (err) { console.error(err); } finally { setLoading(false); }
      };
      load();
    }
  }, [tenantId]);

  if (authLoading || loading) {
    return (
      <div className="sqa-page-shell">
        <div className="sqa-loading"><div className="sqa-spinner" /></div>
      </div>
    );
  }

  const planoAtivo = getPlano(tenant?.planoId || 'trial');
  const isTrial = tenant?.planoId === 'trial';

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-page-header">
        <div className="sqa-page-header-left">
          <div className="sqa-page-icon" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
            <Receipt size={22} color="#fff" />
          </div>
          <div>
            <h1 className="sqa-page-title">Faturamento</h1>
            <p className="sqa-page-subtitle">Gerencie seu plano, faturas e método de pagamento</p>
          </div>
        </div>
      </div>

      {/* Cards superiores */}
      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginBottom: '2rem' }}>

        {/* Plano Atual */}
        <div className="sqa-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
            <div>
              <p className="sqa-text-muted" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 700 }}>Plano Atual</p>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#1e293b', marginTop: '0.25rem' }}>{planoAtivo.label}</h2>
            </div>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.4rem 0.9rem', borderRadius: 20, fontSize: '0.75rem', fontWeight: 700,
              background: isTrial ? '#fef3c7' : '#d1fae5',
              color: isTrial ? '#92400e' : '#065f46'
            }}>
              {isTrial ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
              {isTrial ? 'Período de Teste' : 'Ativo'}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', color: '#475569' }}>
              <span>Preço Mensal</span>
              <strong style={{ color: '#1e293b' }}>R$ {planoAtivo.preco.toFixed(2).replace('.', ',')}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', color: '#475569' }}>
              <span>Ciclo de Cobrança</span>
              <span>Mensal</span>
            </div>
          </div>

          <Link href="/dashboard/planos" className="sqa-btn sqa-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            {isTrial ? 'Fazer Upgrade' : 'Mudar Plano'}
          </Link>
        </div>

        {/* Método de Pagamento */}
        <div className="sqa-card">
          <p className="sqa-text-muted" style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 700, marginBottom: '1.5rem' }}>
            Método de Pagamento
          </p>
          <div style={{ padding: '1.5rem', borderRadius: 12, border: '2px dashed #e2e8f0', textAlign: 'center' }}>
            <CreditCard size={32} color="#94a3b8" style={{ marginBottom: '0.75rem' }} />
            <p style={{ fontSize: '0.875rem', color: '#64748b' }}>
              Pagamentos processados via <strong>Mercado Pago</strong> de forma segura e criptografada.
            </p>
          </div>
          <p style={{ marginTop: '1rem', fontSize: '0.75rem', color: '#94a3b8', lineHeight: 1.6 }}>
            Ao realizar um pagamento, o comprovante é enviado para seu e-mail cadastrado.
          </p>
        </div>
      </div>

      {/* Histórico de Faturas */}
      <div className="sqa-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="sqa-card-header" style={{ padding: '1rem 1.5rem' }}>
          <h2 className="sqa-card-title"><History size={16} /> Histórico de Faturas</h2>
        </div>

        {historico.length === 0 ? (
          <div className="sqa-empty-state"><p>Nenhuma fatura encontrada.</p></div>
        ) : (
          <div className="sqa-table-wrapper">
            <table className="sqa-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {historico.map((fat) => (
                  <tr key={fat.id}>
                    <td data-label="Data">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Calendar size={14} color="#94a3b8" />
                        {fat.vencimento.toDate().toLocaleDateString('pt-BR')}
                      </div>
                    </td>
                    <td data-label="Descrição"><strong>{fat.descricao}</strong></td>
                    <td data-label="Valor">R$ {fat.valor.toFixed(2).replace('.', ',')}</td>
                    <td data-label="Status">
                      <span className={`sqa-badge ${fat.status === 'pago' ? 'sqa-badge-success' : 'sqa-badge-danger'}`}>
                        {fat.status.toUpperCase()}
                      </span>
                    </td>
                    <td data-label="Ações" style={{ textAlign: 'right' }}>
                      <button className="sqa-btn sqa-btn-ghost sqa-btn-sm" style={{ gap: '0.4rem' }}>
                        <ExternalLink size={14} /> Detalhes
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
