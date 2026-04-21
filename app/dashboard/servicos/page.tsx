'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Scissors, Plus, Clock, CreditCard, Tag, Edit2, Trash2, XCircle, AlertCircle, Save } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  buscarServicos,
  criarServico,
  atualizarServico,
  desativarServico,
  type Servico,
} from '@/lib/firestore/firestoreService';

function formatPreco(v: unknown): string {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return '-';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ServicosPage() {
  const { user, loading: authLoading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;

  const [lista, setLista] = useState<Servico[]>([]);
  const [loadList, setLoadList] = useState(true);
  
  // States para novo serviço
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');
  const [duracaoMin, setDuracaoMin] = useState(30);
  const [categoria, setCategoria] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  // States para edição
  const [editId, setEditId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editDuracao, setEditDuracao] = useState(30);
  const [editPreco, setEditPreco] = useState('');
  const [editCategoria, setEditCategoria] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
    if (!authLoading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [authLoading, user, tenantId, router]);

  useEffect(() => {
    if (tenantId) {
      void carregarDados();
    }
  }, [tenantId]);

  async function carregarDados() {
    if (!tenantId) return;
    try {
      setLoadList(true);
      const dados = await buscarServicos(tenantId);
      setLista(dados);
    } finally {
      setLoadList(false);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    
    const precoNum = Number(preco.replace(',', '.'));
    if (!nome.trim() || !Number.isFinite(precoNum)) {
      setError('Nome e preço válidos são obrigatórios.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await criarServico(tenantId, {
        nome: nome.trim(),
        descricao: descricao.trim(),
        preco: precoNum,
        duracaoMin: duracaoMin,
        categoria: categoria.trim() || 'Geral',
        profissionaisIds: [],
        ativo: true,
      });
      setNome(''); setDescricao(''); setPreco(''); setDuracaoMin(30); setCategoria('');
      setShowForm(false);
      await carregarDados();
    } catch (err) {
      setError('Erro ao salvar serviço.');
    } finally {
      setSaving(false);
    }
  }

  function iniciarEdicao(s: Servico) {
    setEditId(s.id!);
    setEditNome(s.nome);
    setEditDuracao(s.duracaoMin || 30);
    setEditPreco(String(s.preco).replace('.', ','));
    setEditCategoria(s.categoria);
  }

  async function salvarEdicao() {
    if (!tenantId || !editId) return;
    const precoNum = Number(editPreco.replace(',', '.'));
    if (!editNome.trim() || !Number.isFinite(precoNum)) {
      setError('Dados de edição inválidos.');
      return;
    }
    setError('');
    try {
      await atualizarServico(tenantId, editId, {
        nome: editNome.trim(),
        duracaoMin: Math.max(5, editDuracao),
        preco: precoNum,
        categoria: editCategoria.trim() || 'Geral',
      });
      setEditId(null);
      await carregarDados();
    } catch (err) {
      setError('Erro ao atualizar serviço.');
    }
  }

  async function remover(s: Servico) {
    if (!tenantId || !s.id) return;
    if (!confirm(`Desativar o serviço ${s.nome}?`)) return;
    try {
      await desativarServico(tenantId, s.id);
      await carregarDados();
    } catch (err) {
      alert('Erro ao desativar serviço.');
    }
  }

  if (authLoading || loadList) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  if (profile?.papel !== 'owner' && profile?.papel !== 'admin') {
    return (
      <div className="sqa-page-shell">
        <div className="sqa-card animate-fade-in" style={{ textAlign: 'center', padding: '3rem' }}>
          <AlertCircle size={48} color="var(--color-primary-500)" style={{ margin: '0 auto 1rem' }} />
          <h2 className="sqa-card-title">Acesso Restrito</h2>
          <p className="sqa-text-muted">Apenas administradores podem gerenciar o catálogo de serviços.</p>
          <Link href="/dashboard" className="sqa-btn sqa-btn-primary" style={{ marginTop: '1.5rem', display: 'inline-flex' }}>Voltar ao Painel</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="sqa-page-header-left">
            <div className="sqa-sidebar-logo-icon" style={{ width: 44, height: 44, background: 'var(--gradient-primary)' }}>
              <Scissors size={24} color="#FFF" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#111827', margin: 0, letterSpacing: '-0.025em' }}>Serviços</h1>
              <p className="sqa-text-muted" style={{ fontSize: '0.875rem' }}>Gerencie seu catálogo e preços</p>
            </div>
          </div>

          <button className={`sqa-btn ${showForm ? 'sqa-btn-ghost' : 'sqa-btn-primary'}`} onClick={() => setShowForm(!showForm)}>
            {showForm ? <XCircle size={18} /> : <Plus size={18} />}
            {showForm ? 'Cancelar' : 'Novo Serviço'}
          </button>
        </div>
      </div>

      {/* Form de Novo Serviço */}
      {showForm && (
        <div className="sqa-card animate-fade-in" style={{ background: '#F9FAFB', border: '1px solid var(--color-primary-100)' }}>
          <form onSubmit={(e) => void handleAdd(e)}>
            <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div className="sqa-form-group" style={{ gridColumn: '1 / span 2' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Nome do Serviço</label>
                <input className="sqa-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Corte Degradê" required />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Duração (min)</label>
                <input className="sqa-input" type="number" min={5} step={5} value={duracaoMin} onChange={(e) => setDuracaoMin(Number(e.target.value))} required />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Preço (R$)</label>
                <input className="sqa-input" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="0,00" required />
              </div>
              <div className="sqa-form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Categoria</label>
                <input className="sqa-input" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Cabelo, Barba, Unhas..." />
              </div>
            </div>
            {error && <div className="sqa-form-error" style={{ marginTop: '1rem' }}>{error}</div>}
            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setShowForm(false)}>Fechar</button>
              <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving}>
                {saving ? <div className="sqa-spinner-sm" /> : <Plus size={20} />}
                Salvar Serviço
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabela de Serviços */}
      <div className="sqa-card animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="sqa-table-container">
          <table className="sqa-table">
            <thead>
              <tr>
                <th style={{ paddingLeft: '1.5rem' }}>Serviço</th>
                <th>Duração</th>
                <th>Preço</th>
                <th>Categoria</th>
                <th style={{ textAlign: 'right', paddingRight: '1.5rem' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '4rem' }}>
                    <div className="sqa-text-muted">Nenhum serviço disponível.</div>
                  </td>
                </tr>
              ) : (
                lista.map((s) => (
                  <tr key={s.id}>
                    <td style={{ paddingLeft: '1.5rem' }}>
                      {editId === s.id ? (
                        <input className="sqa-input sqa-btn-sm" value={editNome} onChange={(e) => setEditNome(e.target.value)} />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ 
                            width: 32, height: 32, borderRadius: '8px', background: 'var(--color-primary-50)', 
                            color: 'var(--color-primary-600)', display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>
                            <Scissors size={16} />
                          </div>
                          <span style={{ fontWeight: 700, color: '#111827' }}>{s.nome}</span>
                        </div>
                      )}
                    </td>
                    <td>
                      {editId === s.id ? (
                        <input className="sqa-input sqa-btn-sm" type="number" value={editDuracao} onChange={(e) => setEditDuracao(Number(e.target.value))} />
                      ) : (
                        <span className="sqa-text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={14} /> {s.duracaoMin} min
                        </span>
                      )}
                    </td>
                    <td>
                      {editId === s.id ? (
                        <input className="sqa-input sqa-btn-sm" value={editPreco} onChange={(e) => setEditPreco(e.target.value)} />
                      ) : (
                        <span style={{ fontWeight: 800, color: 'var(--color-primary-700)' }}>
                          {formatPreco(s.preco)}
                        </span>
                      )}
                    </td>
                    <td>
                      {editId === s.id ? (
                        <input className="sqa-input sqa-btn-sm" value={editCategoria} onChange={(e) => setEditCategoria(e.target.value)} />
                      ) : (
                        <div className="sqa-status sqa-status-pago" style={{ fontSize: '0.7rem' }}>{s.categoria}</div>
                      )}
                    </td>
                    <td style={{ paddingRight: '1.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'flex-end' }}>
                        {editId === s.id ? (
                          <>
                            <button className="sqa-btn sqa-btn-sm sqa-btn-primary" onClick={() => void salvarEdicao()} title="Salvar">
                              <Save size={14} />
                            </button>
                            <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" onClick={() => setEditId(null)}>
                              <XCircle size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button className="sqa-btn-icon" onClick={() => iniciarEdicao(s)} title="Editar">
                              <Edit2 size={16} />
                            </button>
                            <button className="sqa-btn-icon" style={{ color: '#EF4444' }} onClick={() => void remover(s)} title="Desativar">
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
