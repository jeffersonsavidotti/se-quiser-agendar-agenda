'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Gift, PlusCircle, Package } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  criarPacoteFidelizacao,
  listarPacotesFidelizacao,
  atualizarPacoteFidelizacao,
  removerPacoteFidelizacao,
  type PacoteFidelizacao,
} from '@/lib/firestore/firestoreService';

function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function PacotesPage() {
  const { user, loading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;
  const [pacotes, setPacotes] = useState<PacoteFidelizacao[]>([]);
  const [loadData, setLoadData] = useState(true);
  const [nome, setNome] = useState('');
  const [totalSessoes, setTotalSessoes] = useState(4);
  const [validadeDias, setValidadeDias] = useState(90);
  const [preco, setPreco] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, user, router]);
  useEffect(() => { if (!loading && user && !tenantId) router.replace('/dashboard/onboarding'); }, [loading, user, tenantId, router]);
  useEffect(() => {
    if (!tenantId) return;
    void listarPacotesFidelizacao(tenantId).then((d) => { setPacotes(d); setLoadData(false); });
  }, [tenantId]);

  async function recarregar() {
    if (!tenantId) return;
    setPacotes(await listarPacotesFidelizacao(tenantId));
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    const precoNum = Number(preco.replace(',', '.'));
    if (!nome.trim() || !Number.isFinite(precoNum)) { setError('Nome e preço válidos são obrigatórios.'); return; }
    setError(''); setSaving(true);
    try {
      await criarPacoteFidelizacao(tenantId, { nome: nome.trim(), totalSessoes: Math.max(1, totalSessoes), validadeDias: Math.max(1, validadeDias), preco: precoNum, ativo: true });
      setNome(''); setTotalSessoes(4); setValidadeDias(90); setPreco('');
      await recarregar();
    } finally { setSaving(false); }
  }

  async function toggleAtivo(p: PacoteFidelizacao) {
    if (!tenantId || !p.id) return;
    await atualizarPacoteFidelizacao(tenantId, p.id, { ativo: !p.ativo });
    await recarregar();
  }

  async function remover(p: PacoteFidelizacao) {
    if (!tenantId || !p.id) return;
    await removerPacoteFidelizacao(tenantId, p.id);
    await recarregar();
  }

  if (loading || !user || !tenantId || loadData) {
    return <div className="sqa-page-shell"><div className="sqa-loading"><div className="sqa-spinner" /></div></div>;
  }

  if (profile?.papel !== 'owner' && profile?.papel !== 'admin') {
    return (
      <div className="sqa-page-shell">
        <div className="sqa-card" style={{ maxWidth: 480, margin: '2rem auto', textAlign: 'center', padding: '2.5rem' }}>
          <p className="sqa-text-muted">Apenas proprietários e administradores têm acesso a pacotes.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-page-header">
        <div className="sqa-page-header-left">
          <div className="sqa-page-icon" style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)' }}>
            <Gift size={22} color="#fff" />
          </div>
          <div>
            <h1 className="sqa-page-title">Pacotes</h1>
            <p className="sqa-page-subtitle">Pacotes de sessões com validade para fidelização de clientes</p>
          </div>
        </div>
      </div>

      {/* Formulário */}
      <div className="sqa-card" style={{ marginBottom: '1.5rem' }}>
        <div className="sqa-card-header">
          <h2 className="sqa-card-title"><PlusCircle size={16} /> Novo Pacote</h2>
        </div>
        <form onSubmit={(e) => void handleAdd(e)}>
          <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
            <div className="sqa-form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="sqa-label" htmlFor="pac-nome">Nome do Pacote</label>
              <input id="pac-nome" className="sqa-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Pacote Mensal Barba" required />
            </div>
            <div className="sqa-form-group">
              <label className="sqa-label" htmlFor="pac-sessoes">Sessões incluídas</label>
              <input id="pac-sessoes" className="sqa-input" type="number" min={1} value={totalSessoes} onChange={(e) => setTotalSessoes(Number(e.target.value))} />
            </div>
            <div className="sqa-form-group">
              <label className="sqa-label" htmlFor="pac-validade">Validade (dias)</label>
              <input id="pac-validade" className="sqa-input" type="number" min={1} value={validadeDias} onChange={(e) => setValidadeDias(Number(e.target.value))} />
            </div>
            <div className="sqa-form-group">
              <label className="sqa-label" htmlFor="pac-preco">Preço (R$)</label>
              <input id="pac-preco" className="sqa-input" inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="0,00" required />
            </div>
          </div>
          {error && <p className="sqa-form-error">{error}</p>}
          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving}>
              {saving ? <span className="sqa-spinner-sm" /> : 'Adicionar Pacote'}
            </button>
          </div>
        </form>
      </div>

      {/* Lista */}
      <div className="sqa-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="sqa-card-header" style={{ padding: '1rem 1.5rem' }}>
          <h2 className="sqa-card-title"><Package size={16} /> Pacotes Cadastrados</h2>
          <span className="sqa-badge sqa-badge-info">{pacotes.length} pacote{pacotes.length !== 1 ? 's' : ''}</span>
        </div>
        {pacotes.length === 0 ? (
          <div className="sqa-empty-state"><Gift size={32} color="#cbd5e1" /><p>Nenhum pacote cadastrado ainda.</p></div>
        ) : (
          <div className="sqa-table-wrapper">
            <table className="sqa-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Sessões</th>
                  <th>Validade</th>
                  <th>Preço</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {pacotes.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Nome"><strong>{p.nome}</strong></td>
                    <td data-label="Sessões">{p.totalSessoes} sessões</td>
                    <td data-label="Validade">{p.validadeDias} dias</td>
                    <td data-label="Preço" style={{ fontWeight: 600, color: '#059669' }}>{formatBRL(p.preco)}</td>
                    <td data-label="Status">
                      <span className={`sqa-badge ${p.ativo ? 'sqa-badge-success' : 'sqa-badge-neutral'}`}>
                        {p.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td data-label="Ações" style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button type="button" className="sqa-btn sqa-btn-ghost sqa-btn-sm" onClick={() => void toggleAtivo(p)}>
                          {p.ativo ? 'Inativar' : 'Ativar'}
                        </button>
                        <button type="button" className="sqa-btn sqa-btn-danger sqa-btn-sm" onClick={() => void remover(p)}>
                          Remover
                        </button>
                      </div>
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
