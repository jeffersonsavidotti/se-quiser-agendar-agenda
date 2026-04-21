'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Users, Plus, Search, Mail, Phone, Star, Edit2, Trash2, ShoppingBag, XCircle, UserPlus, AlertCircle, MoreHorizontal } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  buscarAgendamentosPorCliente,
  buscarClientes,
  criarCliente,
  atualizarCliente,
  removerCliente,
  listarPacotesFidelizacao,
  venderPacoteParaCliente,
  type Cliente,
  type PacoteFidelizacao,
} from '@/lib/firestore/firestoreService';

function firebaseErrCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export default function ClientesPage() {
  const { user, loading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;

  const [lista, setLista] = useState<Cliente[]>([]);
  const [loadList, setLoadList] = useState(true);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editTelefone, setEditTelefone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [historico, setHistorico] = useState<Record<string, { total: number; ultima?: string }>>({});
  const [busca, setBusca] = useState('');
  const [pacotesDisponiveis, setPacotesDisponiveis] = useState<PacoteFidelizacao[]>([]);
  const [venderParaId, setVenderParaId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [loading, user, tenantId, router]);

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    void buscarClientes(tenantId).then(async (dados) => {
      const histEntries = await Promise.all(
        dados.map(async (c) => {
          const ags = await buscarAgendamentosPorCliente(tenantId, c.id!);
          return [
            c.id as string,
            {
              total: ags.length,
              ultima: ags[0]?.inicio?.toDate().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }),
            },
          ] as const;
        })
      );
      if (!cancelled) {
        setLista(dados);
        setHistorico(Object.fromEntries(histEntries));
        setLoadList(false);
      }
    });

    void listarPacotesFidelizacao(tenantId).then(pacotes => {
      setPacotesDisponiveis(pacotes.filter(p => p.ativo));
    });

    return () => { cancelled = true; };
  }, [tenantId]);

  async function recarregar() {
    if (!tenantId) return;
    const dados = await buscarClientes(tenantId);
    setLista(dados);
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    const nomeTrim = nome.trim();
    const telefoneTrim = telefone.trim();
    if (!nomeTrim || !telefoneTrim) {
      setError('Nome e telefone são obrigatórios.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await criarCliente(tenantId, {
        nome: nomeTrim,
        telefone: telefoneTrim,
        email: email.trim() || undefined,
        nivelFidelidade: 'bronze',
        tipo: 'normal',
        totalVisitas: 0,
        tempoVinculo: Timestamp.now(),
      });
      setNome(''); setTelefone(''); setEmail('');
      setShowForm(false);
      await recarregar();
    } catch (err: unknown) {
      setError(firebaseErrCode(err) === 'permission-denied' ? 'Sem permissão.' : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }

  function iniciarEdicao(c: Cliente) {
    if (!c.id) return;
    setEditId(c.id);
    setEditNome(c.nome);
    setEditTelefone(c.telefone);
    setEditEmail(c.email ?? '');
  }

  async function salvarEdicao() {
    if (!tenantId || !editId) return;
    if (!editNome.trim() || !editTelefone.trim()) {
      setError('Nome e telefone são obrigatórios.');
      return;
    }
    setError('');
    await atualizarCliente(tenantId, editId, {
      nome: editNome.trim(),
      telefone: editTelefone.trim(),
      email: editEmail.trim() || undefined,
    });
    setEditId(null);
    await recarregar();
  }

  async function remover(c: Cliente) {
    if (!tenantId || !c.id) return;
    if (!confirm(`Tem certeza que deseja remover o cliente ${c.nome}?`)) return;
    await removerCliente(tenantId, c.id);
    await recarregar();
  }

  async function handleVenderPacote(pacote: PacoteFidelizacao) {
    if (!tenantId || !venderParaId) return;
    setSaving(true);
    try {
      await venderPacoteParaCliente(tenantId, venderParaId, pacote);
      setVenderParaId(null);
      alert('Pacote vendido com sucesso!');
    } catch (err: unknown) {
      alert('Erro ao vender pacote: ' + (err instanceof Error ? err.message : 'Desconhecido'));
    } finally {
      setSaving(false);
    }
  }

  const listaFiltrada = lista.filter(c => 
    c.nome.toLowerCase().includes(busca.toLowerCase()) || 
    c.telefone.includes(busca) ||
    c.email?.toLowerCase().includes(busca.toLowerCase())
  );

  if (loading || !user || !tenantId || loadList) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  if (profile?.papel === 'profissional') {
    return (
      <div className="sqa-page-shell">
        <div className="sqa-card animate-fade-in" style={{ textAlign: 'center', padding: '3rem' }}>
          <AlertCircle size={48} color="var(--color-primary-500)" style={{ margin: '0 auto 1rem' }} />
          <h2 className="sqa-card-title">Acesso Restrito</h2>
          <p className="sqa-text-muted">Apenas administradores e recepcionistas têm acesso total aos dados dos clientes.</p>
          <Link href="/dashboard" className="sqa-btn sqa-btn-primary" style={{ marginTop: '1.5rem', display: 'inline-flex' }}>Voltar ao Painel</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sqa-page-shell">
      {/* Header Fixo */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="sqa-page-header-left">
            <div className="sqa-sidebar-logo-icon" style={{ width: 44, height: 44, borderRadius: 'var(--radius-lg)' }}>
              <Users size={24} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#111827', margin: 0, letterSpacing: '-0.025em' }}>Clientes</h1>
              <p className="sqa-text-muted" style={{ fontSize: '0.875rem' }}>Gerencie sua base de contatos e pacotes de fidelidade</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <div className="sqa-input-group" style={{ maxWidth: '280px', marginBottom: 0 }}>
              <span className="sqa-input-icon"><Search size={18} /></span>
              <input 
                className="sqa-input" 
                placeholder="Buscar por nome ou fone..." 
                value={busca} 
                onChange={(e) => setBusca(e.target.value)}
                style={{ height: '44px', paddingLeft: '2.75rem' }}
              />
            </div>
            <button className={`sqa-btn ${showForm ? 'sqa-btn-ghost' : 'sqa-btn-primary'}`} style={{ height: '44px' }} onClick={() => setShowForm(!showForm)}>
              {showForm ? <XCircle size={20} /> : <UserPlus size={20} />}
              {showForm ? 'Cancelar' : 'Novo Cliente'}
            </button>
          </div>
        </div>
      </div>

      {/* Form Expansível */}
      {showForm && (
        <div className="sqa-card animate-fade-in" style={{ background: '#FFF', border: '1px solid var(--color-primary-100)' }}>
          <form onSubmit={(e) => void handleAdd(e)}>
            <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Nome Completo *</label>
                <input className="sqa-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: João Silva" required />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>WhatsApp / Telefone *</label>
                <input className="sqa-input" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(00) 00000-0000" required />
              </div>
              <div className="sqa-form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>E-mail (Opcional)</label>
                <input className="sqa-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@exemplo.com" />
              </div>
            </div>
            {error && <div className="sqa-form-error" style={{ marginTop: '1rem' }}><AlertCircle size={16} /> {error}</div>}
            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setShowForm(false)}>Fechar</button>
              <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving}>
                {saving ? <div className="sqa-spinner-sm" /> : <Plus size={20} />}
                Criar Cadastro
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabela de Clientes */}
      <div className="sqa-card animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="sqa-table-container">
          <table className="sqa-table">
            <thead>
              <tr>
                <th style={{ paddingLeft: '1.5rem' }}>Cliente</th>
                <th>Telefone</th>
                <th>Fidelidade</th>
                <th>Histórico</th>
                <th style={{ textAlign: 'right', paddingRight: '1.5rem' }}>Gerenciar</th>
              </tr>
            </thead>
            <tbody>
              {listaFiltrada.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '4rem' }}>
                    <div className="sqa-text-muted">
                      <Users size={48} strokeWidth={1} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                      <p>Nenhum cliente encontrado.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                listaFiltrada.map((c) => (
                  <tr key={c.id}>
                    <td style={{ paddingLeft: '1.5rem' }}>
                      {editId === c.id ? (
                        <input className="sqa-input" value={editNome} onChange={(e) => setEditNome(e.target.value)} />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div className="avatar" style={{ background: 'var(--color-primary-50)', color: 'var(--color-primary-600)', fontWeight: 800 }}>{c.nome[0].toUpperCase()}</div>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 700, color: '#111827' }}>{c.nome}</span>
                            <span className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>{c.email || 'Sem e-mail'}</span>
                          </div>
                        </div>
                      )}
                    </td>
                    <td>
                      {editId === c.id ? (
                        <input className="sqa-input" value={editTelefone} onChange={(e) => setEditTelefone(e.target.value)} />
                      ) : (
                        <span className="sqa-text-muted" style={{ fontWeight: 500 }}>{c.telefone}</span>
                      )}
                    </td>
                    <td>
                      <div className="sqa-status sqa-status-pendente" style={{ background: 'var(--color-primary-50)', color: 'var(--color-primary-700)', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Star size={12} fill="currentColor" />
                        {c.nivelFidelidade?.toUpperCase() || 'BRONZE'}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>{historico[c.id!]?.total ?? 0} consultas</span>
                        <span className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Última: {historico[c.id!]?.ultima || 'N/A'}</span>
                      </div>
                    </td>
                    <td style={{ paddingRight: '1.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        {editId === c.id ? (
                          <>
                            <button className="sqa-btn sqa-btn-sm sqa-btn-primary" onClick={() => void salvarEdicao()}>Salvar</button>
                            <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" onClick={() => setEditId(null)}>X</button>
                          </>
                        ) : (
                          <>
                            <button className="sqa-btn sqa-btn-icon" onClick={() => setVenderParaId(c.id!)} title="Vender Pacote">
                              <ShoppingBag size={18} />
                            </button>
                            <button className="sqa-btn sqa-btn-icon" onClick={() => iniciarEdicao(c)} title="Editar">
                              <Edit2 size={18} />
                            </button>
                            <button className="sqa-btn sqa-btn-icon" style={{ color: '#EF4444' }} onClick={() => void remover(c)} title="Excluir">
                              <Trash2 size={18} />
                            </button>
                          </>
                        )}
                      </div>
                      
                      {/* Venda de Pacote Overlay Local */}
                      {venderParaId === c.id && (
                        <div className="animate-fade-in" style={{ position: 'absolute', right: '4rem', zIndex: 50, background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', border: '1px solid var(--color-primary-100)', padding: '1rem', width: '240px' }}>
                          <p style={{ fontSize: '0.875rem', fontWeight: 800, marginBottom: '0.75rem', color: '#1F2937' }}>Vender Pacote</p>
                          <div style={{ display: 'grid', gap: '0.5rem' }}>
                            {pacotesDisponiveis.map(p => (
                              <button key={p.id} className="sqa-btn sqa-btn-sm sqa-btn-ghost" style={{ justifyContent: 'space-between', border: '1px solid #E5E7EB' }} onClick={() => void handleVenderPacote(p)}>
                                {p.nome} <span style={{ fontWeight: 800 }}>R$ {p.preco}</span>
                              </button>
                            ))}
                            {pacotesDisponiveis.length === 0 && <p className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Nenhum pacote ativo.</p>}
                            <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" style={{ marginTop: '0.5rem', color: '#EF4444' }} onClick={() => setVenderParaId(null)}>Fechar</button>
                          </div>
                        </div>
                      )}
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
