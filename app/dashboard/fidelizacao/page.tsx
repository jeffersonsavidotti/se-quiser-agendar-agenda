'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trophy, PlusCircle, Star } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  atualizarNivelFidelidade,
  criarNivelFidelidade,
  listarNiveisFidelidade,
  removerNivelFidelidade,
  type NivelFidelidadeConfig,
} from '@/lib/firestore/firestoreService';

export default function FidelizacaoPage() {
  const { user, loading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;
  const [niveis, setNiveis] = useState<NivelFidelidadeConfig[]>([]);
  const [loadData, setLoadData] = useState(true);
  const [nome, setNome] = useState('');
  const [minimoVisitas, setMinimoVisitas] = useState(5);
  const [beneficio, setBeneficio] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, user, router]);
  useEffect(() => { if (!loading && user && !tenantId) router.replace('/dashboard/onboarding'); }, [loading, user, tenantId, router]);
  useEffect(() => {
    if (!tenantId) return;
    void listarNiveisFidelidade(tenantId).then((d) => { setNiveis(d); setLoadData(false); });
  }, [tenantId]);

  async function recarregar() {
    if (!tenantId) return;
    setNiveis(await listarNiveisFidelidade(tenantId));
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    if (!nome.trim() || !beneficio.trim()) { setError('Nome e benefício são obrigatórios.'); return; }
    setError(''); setSaving(true);
    try {
      await criarNivelFidelidade(tenantId, { nome: nome.trim(), minimoVisitas: Math.max(0, minimoVisitas), beneficio: beneficio.trim(), ativo: true });
      setNome(''); setMinimoVisitas(5); setBeneficio('');
      await recarregar();
    } finally { setSaving(false); }
  }

  async function toggleAtivo(n: NivelFidelidadeConfig) {
    if (!tenantId || !n.id) return;
    await atualizarNivelFidelidade(tenantId, n.id, { ativo: !n.ativo });
    await recarregar();
  }

  async function remover(n: NivelFidelidadeConfig) {
    if (!tenantId || !n.id) return;
    await removerNivelFidelidade(tenantId, n.id);
    await recarregar();
  }

  if (loading || !user || !tenantId || loadData) {
    return <div className="sqa-page-shell"><div className="sqa-loading"><div className="sqa-spinner" /></div></div>;
  }

  if (profile?.papel !== 'owner' && profile?.papel !== 'admin') {
    return (
      <div className="sqa-page-shell">
        <div className="sqa-card" style={{ maxWidth: 480, margin: '2rem auto', textAlign: 'center', padding: '2.5rem' }}>
          <p className="sqa-text-muted">Apenas proprietários e administradores têm acesso à fidelização.</p>
        </div>
      </div>
    );
  }

  const nivelColors = ['#f59e0b', '#6366f1', '#10b981', '#ec4899', '#3b82f6'];

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-page-header">
        <div className="sqa-page-header-left">
          <div className="sqa-page-icon" style={{ background: 'linear-gradient(135deg,#f59e0b,#ef4444)' }}>
            <Trophy size={22} color="#fff" />
          </div>
          <div>
            <h1 className="sqa-page-title">Fidelização</h1>
            <p className="sqa-page-subtitle">Configure níveis de fidelidade e recompensas para clientes recorrentes</p>
          </div>
        </div>
      </div>

      {/* Formulário */}
      <div className="sqa-card" style={{ marginBottom: '1.5rem' }}>
        <div className="sqa-card-header">
          <h2 className="sqa-card-title"><PlusCircle size={16} /> Novo Nível</h2>
        </div>
        <form onSubmit={(e) => void handleAdd(e)}>
          <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            <div className="sqa-form-group">
              <label className="sqa-label" htmlFor="fid-nome">Nome do Nível</label>
              <input id="fid-nome" className="sqa-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Gold, VIP, Bronze" required />
            </div>
            <div className="sqa-form-group">
              <label className="sqa-label" htmlFor="fid-min">Mínimo de visitas</label>
              <input id="fid-min" className="sqa-input" type="number" min={0} value={minimoVisitas} onChange={(e) => setMinimoVisitas(Number(e.target.value))} />
            </div>
            <div className="sqa-form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="sqa-label" htmlFor="fid-beneficio">Benefício / Recompensa</label>
              <input id="fid-beneficio" className="sqa-input" value={beneficio} onChange={(e) => setBeneficio(e.target.value)} placeholder="Ex: 10% de desconto em todos os serviços" required />
            </div>
          </div>
          {error && <p className="sqa-form-error">{error}</p>}
          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving}>
              {saving ? <span className="sqa-spinner-sm" /> : 'Adicionar Nível'}
            </button>
          </div>
        </form>
      </div>

      {/* Cards dos níveis */}
      {niveis.length === 0 ? (
        <div className="sqa-card">
          <div className="sqa-empty-state"><Trophy size={32} color="#cbd5e1" /><p>Nenhum nível cadastrado ainda. Crie seu primeiro nível acima.</p></div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {niveis.map((n, i) => (
            <div key={n.id} className="sqa-card" style={{ borderTop: `4px solid ${nivelColors[i % nivelColors.length]}`, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: `${nivelColors[i % nivelColors.length]}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Star size={18} color={nivelColors[i % nivelColors.length]} fill={nivelColors[i % nivelColors.length]} />
                </div>
                <div>
                  <strong style={{ color: '#1e293b', fontSize: '1rem' }}>{n.nome}</strong>
                  <p style={{ color: '#64748b', fontSize: '0.8125rem' }}>A partir de {n.minimoVisitas} visitas</p>
                </div>
              </div>
              <p style={{ flex: 1, color: '#475569', fontSize: '0.875rem', background: '#f8fafc', padding: '0.75rem', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                🎁 {n.beneficio}
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className={`sqa-badge ${n.ativo ? 'sqa-badge-success' : 'sqa-badge-neutral'}`}>{n.ativo ? 'Ativo' : 'Inativo'}</span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="sqa-btn sqa-btn-ghost sqa-btn-sm" onClick={() => void toggleAtivo(n)}>
                    {n.ativo ? 'Inativar' : 'Ativar'}
                  </button>
                  <button type="button" className="sqa-btn sqa-btn-danger sqa-btn-sm" onClick={() => void remover(n)}>
                    Remover
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
