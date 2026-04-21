'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, UserRound, Plus, XCircle, Clock, Calendar, CheckCircle2, AlertCircle, ShieldCheck, Mail, Briefcase, MinusCircle, Trash2, Edit2, Save, CalendarRange, Ban, Clock3 } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { Timestamp } from 'firebase/firestore';
import {
  buscarTodosProfissionais,
  criarProfissional,
  atualizarProfissional,
  listarEquipeDoTenant,
  type Profissional,
} from '@/lib/firestore/firestoreService';
import { PLANO_TRIAL } from '@/lib/plans';

function firebaseErrCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export default function ProfissionaisPage() {
  const { user, loading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;

  const [lista, setLista] = useState<Profissional[]>([]);
  const [equipe, setEquipe] = useState<{id:string, email?:string, displayName?:string}[]>([]);
  const [loadList, setLoadList] = useState(true);
  const [nome, setNome] = useState('');
  const [especialidades, setEspecialidades] = useState('');
  const [comissaoPct, setComissaoPct] = useState(40);
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaFim, setHoraFim] = useState('18:00');
  const [diasDisponiveis, setDiasDisponiveis] = useState<string[]>(['seg', 'ter', 'qua', 'qui', 'sex']);
  const [folgas, setFolgas] = useState('');
  const [userIdVinculado, setUserIdVinculado] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  // Exceções State
  const [excecaoInicio, setExcecaoInicio] = useState('');
  const [excecaoFim, setExcecaoFim] = useState('');
  const [excecaoTipo, setExcecaoTipo] = useState<'folga' | 'horario_alternativo'>('folga');
  const [excecaoAbertura, setExcecaoAbertura] = useState('09:00');
  const [excecaoFechamento, setExcecaoFechamento] = useState('18:00');
  const [editingExcecoesFor, setEditingExcecoesFor] = useState<Profissional | null>(null);
  const [savingExcecao, setSavingExcecao] = useState(false);

  const ativos = useMemo(() => lista.filter((p) => p.ativo).length, [lista]);
  const limiteAtingido = profile?.papel === 'owner' && ativos >= (PLANO_TRIAL.maxProfissionais || 5);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [loading, user, tenantId, router]);

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    async function load() {
      const [profissionais, eq] = await Promise.all([
        buscarTodosProfissionais(tenantId!),
        listarEquipeDoTenant(tenantId!)
      ]);
      if (!cancelled) {
        setLista(profissionais);
        setEquipe(eq as any[]);
        setLoadList(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [tenantId]);

  async function recarregar() {
    if (!tenantId) return;
    const dados = await buscarTodosProfissionais(tenantId);
    setLista(dados);
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!tenantId || (profile?.papel !== 'owner' && profile?.papel !== 'admin')) return;
    const nomeTrim = nome.trim();
    if (!nomeTrim) {
      setError('Informe o nome do profissional.');
      return;
    }
    if (limiteAtingido) {
      setError(`Limite atingido (${PLANO_TRIAL.maxProfissionais} profissionais).`);
      return;
    }
    setError('');
    setSaving(true);
    try {
      await criarProfissional(tenantId!, {
        nome: nomeTrim,
        especialidades: especialidades.split(',').map((v) => v.trim()).filter(Boolean),
        ativo: true,
        comissaoPct: Math.max(0, Math.min(100, comissaoPct)),
        disponibilidade: { horaInicio, horaFim, dias: diasDisponiveis },
        folgas: folgas.split(',').map((v) => v.trim()).filter(Boolean),
        ...(userIdVinculado ? { userId: userIdVinculado } : {}),
      });
      setNome(''); setEspecialidades(''); setComissaoPct(40); setFolgas(''); setUserIdVinculado('');
      setShowForm(false);
      await recarregar();
    } catch (err: unknown) {
      setError(firebaseErrCode(err) === 'permission-denied' ? 'Sem permissão.' : 'Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAtivo(profissional: Profissional) {
    if (!tenantId || !profissional.id || (profile?.papel !== 'owner' && profile?.papel !== 'admin')) return;
    if (!profissional.ativo && limiteAtingido) {
      setError(`Limite atingido (${PLANO_TRIAL.maxProfissionais} profissionais).`);
      return;
    }
    setError('');
    await atualizarProfissional(tenantId!, profissional.id, { ativo: !profissional.ativo });
    await recarregar();
  }

  function toggleDia(id: string) {
    setDiasDisponiveis((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  async function vincularUsuario(profissional: Profissional, uid: string) {
    if (!tenantId || !profissional.id || (profile?.papel !== 'owner' && profile?.papel !== 'admin')) return;
    await atualizarProfissional(tenantId!, profissional.id, { userId: uid });
    await recarregar();
  }

  async function handleAddExcecao(e: FormEvent) {
    e.preventDefault();
    if (!tenantId || !editingExcecoesFor?.id) return;
    const inicio = new Date(excecaoInicio);
    const fim = new Date(excecaoFim);
    if (isNaN(inicio.getTime()) || isNaN(fim.getTime())) {
      alert('Datas inválidas');
      return;
    }
    setSavingExcecao(true);
    try {
      const novaExcecao = {
        inicio: Timestamp.fromDate(inicio),
        fim: Timestamp.fromDate(fim),
        tipo: excecaoTipo,
        ...(excecaoTipo === 'horario_alternativo' ? { abertura: excecaoAbertura, fechamento: excecaoFechamento } : {})
      };
      const excecoesAtuais = editingExcecoesFor.excecoes || [];
      const novasExcecoes = [...excecoesAtuais, novaExcecao];
      await atualizarProfissional(tenantId!, editingExcecoesFor.id, { excecoes: novasExcecoes as any });
      setEditingExcecoesFor({ ...editingExcecoesFor, excecoes: novasExcecoes as any });
      setExcecaoInicio(''); setExcecaoFim('');
      await recarregar();
    } catch (err) { alert('Erro ao salvar exceção'); } finally { setSavingExcecao(false); }
  }

  async function removeExcecao(idx: number) {
    if (!tenantId || !editingExcecoesFor?.id) return;
    const novasExcecoes = (editingExcecoesFor.excecoes || []).filter((_, i) => i !== idx);
    await atualizarProfissional(tenantId!, editingExcecoesFor.id, { excecoes: novasExcecoes as any });
    setEditingExcecoesFor({ ...editingExcecoesFor, excecoes: novasExcecoes as any });
    await recarregar();
  }

  if (loading || !user || !tenantId || loadList) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="sqa-page-header-left">
            <div className="sqa-sidebar-logo-icon" style={{ width: 42, height: 42 }}>
              <UserRound size={22} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#111827', margin: 0 }}>Profissionais</h1>
              <p className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>
                Ativos: <span style={{ color: 'var(--color-primary-600)', fontWeight: 700 }}>{ativos}/{PLANO_TRIAL.maxProfissionais}</span> no plano {PLANO_TRIAL.label}
              </p>
            </div>
          </div>

          <button className="sqa-btn sqa-btn-primary" onClick={() => setShowForm(!showForm)}>
            {showForm ? <XCircle size={18} /> : <Plus size={18} />}
            {showForm ? 'Fechar' : 'Novo Profissional'}
          </button>
        </div>
      </div>

      {/* Form (Collapse) */}
      {showForm && (
        <div className="sqa-card animate-fade-in" style={{ border: '2px dashed var(--color-primary-200)', background: '#F5F3FF' }}>
          <div className="sqa-card-header">
            <h2 className="sqa-card-title">Cadastrar Profissional</h2>
          </div>
          <form onSubmit={(e) => void handleAdd(e)}>
            <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Nome Completo *</label>
                <input className="sqa-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: João Silva" required />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Especialidades</label>
                <input className="sqa-input" value={especialidades} onChange={(e) => setEspecialidades(e.target.value)} placeholder="Corte, Barba, Coloração..." />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Comissão (%)</label>
                <input className="sqa-input" type="number" min={0} max={100} value={comissaoPct} onChange={(e) => setComissaoPct(Number(e.target.value))} />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Usuário Vinculado</label>
                <select className="sqa-input" value={userIdVinculado} onChange={(e) => setUserIdVinculado(e.target.value)}>
                  <option value="">Sem vínculo</option>
                  {equipe.map(u => (
                    <option key={u.id} value={u.id}>{u.email || u.displayName}</option>
                  ))}
                </select>
              </div>
              
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Disponibilidade Padrão</label>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', background: 'white', padding: '1rem', borderRadius: '12px', border: '1px solid #E5E7EB' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input className="sqa-input" type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} style={{ width: '100px' }} />
                    <span style={{ alignSelf: 'center' }}>até</span>
                    <input className="sqa-input" type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)} style={{ width: '100px' }} />
                  </div>
                  <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    {['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={diasDisponiveis.includes(d) ? 'sqa-btn sqa-btn-primary sqa-btn-sm' : 'sqa-btn sqa-btn-ghost sqa-btn-sm'}
                        style={{ minWidth: '38px', textTransform: 'capitalize' }}
                        onClick={() => toggleDia(d)}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {error && <div className="sqa-form-error" style={{ marginTop: '1rem' }}><AlertCircle size={16} /> {error}</div>}
            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setShowForm(false)}>Cancelar</button>
              <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving || limiteAtingido}>
                {saving ? <div className="sqa-spinner-sm" /> : <Plus size={18} />}
                Cadastrar Profissional
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista de Profissionais */}
      <div className="sqa-card animate-fade-in">
        <div className="sqa-table-container">
          <table className="sqa-table">
            <thead>
              <tr>
                <th>Profissional</th>
                <th>Especialidades</th>
                <th>Horário</th>
                <th>Vínculo</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '3rem' }}>
                    <div className="sqa-text-muted">Nenhum profissional cadastrado.</div>
                  </td>
                </tr>
              ) : (
                lista.map((p) => (
                  <tr key={p.id} style={{ opacity: p.ativo ? 1 : 0.6 }}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div className="sqa-sidebar-logo-icon" style={{ width: 32, height: 32, fontSize: '0.75rem' }}>
                          <UserRound size={14} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 600 }}>{p.nome} {!p.ativo && <span style={{ fontSize: '0.65rem', color: '#EF4444' }}>(Inativo)</span>}</div>
                          <div style={{ fontSize: '0.65rem', color: 'var(--color-primary-600)' }}>Comissão: {p.comissaoPct}%</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                        {p.especialidades?.map((e, idx) => (
                          <span key={idx} className="badge-primary" style={{ fontSize: '0.6rem', padding: '0.1rem 0.4rem' }}>{e}</span>
                        )) || '-'}
                      </div>
                    </td>
                    <td>
                      <div className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>
                        <Clock size={12} style={{ display: 'inline', marginRight: '0.2rem' }} />
                        {p.disponibilidade?.horaInicio || '09:00'} - {p.disponibilidade?.horaFim || '18:00'}
                      </div>
                    </td>
                    <td>
                      <select 
                        value={p.userId || ''} 
                        onChange={(e) => void vincularUsuario(p, e.target.value)}
                        className="sqa-input sqa-btn-sm"
                        style={{ fontSize: '0.7rem', height: '28px', padding: '0 0.5rem' }}
                      >
                        <option value="">Não vinculado</option>
                        {equipe.map(u => (
                          <option key={u.id} value={u.id}>{u.email || u.displayName}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'flex-end' }}>
                        <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" onClick={() => setEditingExcecoesFor(p)} title="Folgas e Exceções">
                          <CalendarRange size={16} />
                        </button>
                        <button className={`sqa-btn sqa-btn-sm ${p.ativo ? 'sqa-btn-ghost' : 'sqa-btn-primary'}`} style={{ color: p.ativo ? '#EF4444' : '' }} onClick={() => void toggleAtivo(p)} title={p.ativo ? 'Desativar' : 'Ativar'}>
                          {p.ativo ? <MinusCircle size={16} /> : <CheckCircle2 size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Exceções */}
      {editingExcecoesFor && (
        <div className="sqa-overlay">
          <div className="sqa-overlay-content sqa-card animate-scale-in" style={{ maxWidth: '520px' }}>
            <div className="sqa-overlay-header">
              <h2 className="sqa-overlay-title">Folgas e Exceções: {editingExcecoesFor.nome}</h2>
              <button className="sqa-overlay-close" onClick={() => setEditingExcecoesFor(null)}><XCircle size={20} /></button>
            </div>
            
            <form onSubmit={(e) => void handleAddExcecao(e)} style={{ background: '#F9FAFB', padding: '1.25rem', borderRadius: '12px', marginBottom: '1.5rem', border: '1px solid #E5E7EB' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="sqa-form-group">
                  <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Início</label>
                  <input type="datetime-local" className="sqa-input" value={excecaoInicio} onChange={(e) => setExcecaoInicio(e.target.value)} required />
                </div>
                <div className="sqa-form-group">
                  <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Fim</label>
                  <input type="datetime-local" className="sqa-input" value={excecaoFim} onChange={(e) => setExcecaoFim(e.target.value)} required />
                </div>
              </div>
              <div className="sqa-form-group" style={{ marginBottom: '1rem' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Tipo de Exceção</label>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button type="button" className={`sqa-btn sqa-btn-sm ${excecaoTipo === 'folga' ? 'sqa-btn-primary' : 'sqa-btn-ghost'}`} onClick={() => setExcecaoTipo('folga')} style={{ flex: 1 }}>
                    <Ban size={14} /> Folga Total
                  </button>
                  <button type="button" className={`sqa-btn sqa-btn-sm ${excecaoTipo === 'horario_alternativo' ? 'sqa-btn-primary' : 'sqa-btn-ghost'}`} onClick={() => setExcecaoTipo('horario_alternativo')} style={{ flex: 1 }}>
                    <Clock3 size={14} /> Horário Especial
                  </button>
                </div>
              </div>
              
              {excecaoTipo === 'horario_alternativo' && (
                <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="sqa-form-group">
                    <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Abre às</label>
                    <input type="time" className="sqa-input" value={excecaoAbertura} onChange={(e) => setExcecaoAbertura(e.target.value)} />
                  </div>
                  <div className="sqa-form-group">
                    <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Fecha às</label>
                    <input type="time" className="sqa-input" value={excecaoFechamento} onChange={(e) => setExcecaoFechamento(e.target.value)} />
                  </div>
                </div>
              )}
              
              <button type="submit" className="sqa-btn sqa-btn-primary" style={{ width: '100%' }} disabled={savingExcecao}>
                {savingExcecao ? <div className="sqa-spinner-sm" /> : <Plus size={18} />}
                Adicionar Período
              </button>
            </form>

            <div style={{ maxHeight: '300px', overflowY: 'auto', paddingRight: '0.5rem' }}>
              <h3 style={{ fontSize: '0.875rem', fontWeight: 700, marginBottom: '0.75rem', color: '#374151' }}>Histórico de Exceções</h3>
              {(editingExcecoesFor.excecoes || []).length === 0 ? (
                <div className="sqa-text-muted" style={{ textAlign: 'center', padding: '2rem' }}>Nenhum período especial cadastrado.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {editingExcecoesFor.excecoes?.map((ex, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'white', borderRadius: '12px', border: '1px solid #E5E7EB' }}>
                      <div style={{ fontSize: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.25rem' }}>
                          {ex.tipo === 'folga' ? <Ban size={14} color="#EF4444" /> : <Clock3 size={14} color="var(--color-primary-500)" />}
                          <span style={{ fontWeight: 700, color: '#111827' }}>{ex.tipo === 'folga' ? 'Folga Integrada' : 'Plantão Especial'}</span>
                        </div>
                        <div className="sqa-text-muted">
                          De: {ex.inicio.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}<br/>
                          Até: {ex.fim.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                        </div>
                        {ex.tipo === 'horario_alternativo' && (
                          <div style={{ marginTop: '0.25rem', color: 'var(--color-primary-600)', fontWeight: 600 }}>
                            H: {ex.abertura} - {ex.fechamento}
                          </div>
                        )}
                      </div>
                      <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" style={{ color: '#EF4444' }} onClick={() => void removeExcecao(i)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div style={{ marginTop: '1.5rem', textAlign: 'right' }}>
              <button className="sqa-btn sqa-btn-ghost" onClick={() => setEditingExcecoesFor(null)}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
