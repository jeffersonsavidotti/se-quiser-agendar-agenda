'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, LayoutList, Calendar as CalendarIcon, Filter, Plus, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  atualizarStatusAgendamento,
  buscarAgendamentosProfissionalNoDia,
  buscarClientes,
  buscarProfissionais,
  buscarServicos,
  criarAgendamento,
  subscribeAgendamentos,
  listarPacotesAtivosCliente,
  vincularAgendamentoAoPacote,
  reagendarAgendamento,
  buscarServicoPorId,
  type Agendamento,
  type Cliente,
  type PacoteComprado,
  type Profissional,
  type Servico,
} from '@/lib/firestore/firestoreService';
import AgendaVisual from '@/components/dashboard/AgendaVisual';
import { estaNoHorarioProfissional } from '@/lib/utils/availability';

function formatDate(ts?: Timestamp): string {
  if (!ts) return '-';
  return ts.toDate().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function firebaseErrCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export default function AgendamentosPage() {
  const { user, loading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [lista, setLista] = useState<Agendamento[]>([]);
  const [loadData, setLoadData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [clienteId, setClienteId] = useState('');
  const [profissionalId, setProfissionalId] = useState('');
  const [servicoId, setServicoId] = useState('');
  const [dataHora, setDataHora] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | Agendamento['status']>('todos');
  const [filtroInicio, setFiltroInicio] = useState('');
  const [filtroFim, setFiltroFim] = useState('');
  const [pacotesCliente, setPacotesCliente] = useState<PacoteComprado[]>([]);
  const [viewMode, setViewMode] = useState<'lista' | 'calendario'>('calendario');
  const [showForm, setShowForm] = useState(false);

  const servicoSelecionado = useMemo(
    () => servicos.find((s) => s.id === servicoId),
    [servicos, servicoId]
  );

  const meuProfissional = useMemo(
    () => profissionais.find((p) => p.userId === user?.uid),
    [profissionais, user?.uid]
  );

  const profissionaisVisiveis = useMemo(() => {
    if (profile?.papel === 'profissional' && meuProfissional) {
      return profissionais.filter((p) => p.id === meuProfissional.id);
    }
    return profissionais;
  }, [profissionais, profile?.papel, meuProfissional]);

  const listaFiltrada = useMemo(() => {
    return lista.filter((a) => {
      if (profile?.papel === 'profissional') {
        if (!meuProfissional) return false;
        if (a.profissionalId !== meuProfissional.id) return false;
      }
      if (filtroStatus !== 'todos' && a.status !== filtroStatus) return false;
      if (filtroInicio) {
        const d = new Date(filtroInicio);
        if (a.inicio.toDate() < d) return false;
      }
      if (filtroFim) {
        const d = new Date(filtroFim);
        if (a.inicio.toDate() > d) return false;
      }
      return true;
    }).sort((a, b) => b.inicio.toMillis() - a.inicio.toMillis());
  }, [lista, filtroStatus, filtroInicio, filtroFim, profile?.papel, meuProfissional]);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [loading, user, tenantId, router]);

  useEffect(() => {
    if (!tenantId) return;
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;

    void Promise.all([
      buscarClientes(tenantId),
      buscarProfissionais(tenantId),
      buscarServicos(tenantId),
    ]).then(([cs, ps, ss]) => {
      if (cancelled) return;
      setClientes(cs);
      setProfissionais(ps);
      setServicos(ss);
      unsubscribe = subscribeAgendamentos(tenantId, setLista);
      setLoadData(false);
    });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [tenantId]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;

    const finalProfissionalId = profile?.papel === 'profissional' && meuProfissional ? meuProfissional.id : profissionalId;

    if (!clienteId || !finalProfissionalId || !servicoId || !dataHora) {
      setError('Preencha cliente, profissional, servico e data/hora.');
      return;
    }
    const servico = servicos.find((s) => s.id === servicoId);
    if (!servico) { setError('Servico invalido.'); return; }
    
    const inicioDate = new Date(dataHora);
    if (Number.isNaN(inicioDate.getTime())) { setError('Data/hora invalida.'); return; }
    
    const fimDate = new Date(inicioDate.getTime() + servico.duracaoMin * 60_000);
    const profissional = profissionais.find((p) => p.id === finalProfissionalId);
    
    if (!estaNoHorarioProfissional(inicioDate, fimDate, profissional)) {
      setError('Fora da disponibilidade do profissional (horario ou dia de folga).');
      return;
    }

    const dayStart = new Date(inicioDate); dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(inicioDate); dayEnd.setHours(23, 59, 59, 999);

    const noDia = await buscarAgendamentosProfissionalNoDia(tenantId, finalProfissionalId, Timestamp.fromDate(dayStart), Timestamp.fromDate(dayEnd));
    const conflita = noDia.some((a) => {
      if (a.status === 'cancelado' || a.status === 'no_show') return false;
      const ai = a.inicio.toDate().getTime();
      const af = a.fim.toDate().getTime();
      const ni = inicioDate.getTime();
      const nf = fimDate.getTime();
      return ni < af && nf > ai;
    });

    if (conflita) {
      setError('Conflito de horario para este profissional.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await criarAgendamento(tenantId, {
        clienteId,
        profissionalId: finalProfissionalId,
        servicoId,
        inicio: Timestamp.fromDate(inicioDate),
        fim: Timestamp.fromDate(fimDate),
        status: 'pendente',
        valor: servico.preco,
        pago: false,
      });
      setDataHora('');
      setClienteId('');
      setServicoId('');
      setShowForm(false);
    } catch (err: unknown) {
      setError(firebaseErrCode(err) === 'permission-denied' ? 'Sem permissao para agendar.' : 'Falha ao criar agendamento.');
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!tenantId || !clienteId) { setPacotesCliente([]); return; }
    void listarPacotesAtivosCliente(tenantId, clienteId).then(setPacotesCliente);
  }, [tenantId, clienteId]);

  async function mudarStatus(agendamentoId: string, status: Agendamento['status']) {
    if (!tenantId) return;
    await atualizarStatusAgendamento(tenantId, agendamentoId, status);
  }

  async function handleReschedule(ag: Agendamento, inicio: Date, profissionalId: string) {
    if (!tenantId || !ag.id) throw new Error('Sessão ou agendamento inválido.');
    const finalProfissionalId =
      profile?.papel === 'profissional' && meuProfissional ? meuProfissional.id : profissionalId;
    const serv = await buscarServicoPorId(tenantId, ag.servicoId);
    if (!serv) throw new Error('Serviço não encontrado.');
    const fim = new Date(inicio.getTime() + serv.duracaoMin * 60_000);
    await reagendarAgendamento(tenantId, ag.id, {
      inicio,
      fim,
      profissionalId: finalProfissionalId,
    });
  }

  async function handleConsumirPacote(ag: Agendamento, pacId: string) {
    if (!tenantId || !ag.id) return;
    setSaving(true);
    try {
      await vincularAgendamentoAoPacote(tenantId, ag.id, pacId);
    } catch (err: unknown) {
      alert('Erro ao consumir: ' + (err instanceof Error ? err.message : 'Desconhecido'));
    } finally {
      setSaving(false);
    }
  }

  if (loading || !user || !tenantId || loadData) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  const bloqueado = clientes.length === 0 || profissionais.length === 0 || servicos.length === 0;

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.25rem 1.5rem', marginBottom: '0' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="sqa-page-header-left">
            <div className="sqa-sidebar-logo-icon" style={{ width: 42, height: 42 }}>
              <CalendarDays size={22} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#111827', margin: 0 }}>Agendamentos</h1>
              <p className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Gerencie sua grade de horários e clientes</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <div className="sqa-card" style={{ display: 'flex', padding: 3, gap: 2, background: '#F3F4F6', border: 'none', marginBottom: 0 }}>
              <button 
                className={`sqa-btn sqa-btn-sm ${viewMode === 'calendario' ? 'active' : ''}`}
                onClick={() => setViewMode('calendario')}
                style={{ background: viewMode === 'calendario' ? 'white' : 'transparent', color: viewMode === 'calendario' ? 'var(--color-primary-600)' : '#6B7280', boxShadow: viewMode === 'calendario' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
              >
                <CalendarIcon size={14} /> Grade
              </button>
              <button 
                className={`sqa-btn sqa-btn-sm ${viewMode === 'lista' ? 'active' : ''}`}
                onClick={() => setViewMode('lista')}
                style={{ background: viewMode === 'lista' ? 'white' : 'transparent', color: viewMode === 'lista' ? 'var(--color-primary-600)' : '#6B7280', boxShadow: viewMode === 'lista' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}
              >
                <LayoutList size={14} /> Lista
              </button>
            </div>
            <button className="sqa-btn sqa-btn-primary" onClick={() => setShowForm(!showForm)}>
              {showForm ? <XCircle size={18} /> : <Plus size={18} />}
              {showForm ? 'Fechar' : 'Novo'}
            </button>
          </div>
        </div>
      </div>

      {/* Form de Criação (Collapse) */}
      {showForm && (
        <div className="sqa-card animate-fade-in" style={{ border: '2px dashed var(--color-primary-200)', background: '#F5F3FF' }}>
          <div className="sqa-card-header">
            <h2 className="sqa-card-title"><Plus size={18} /> Novo Agendamento</h2>
          </div>
          <form onSubmit={(e) => void handleCreate(e)}>
            <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Cliente</label>
                <select className="sqa-input" value={clienteId} onChange={(e) => setClienteId(e.target.value)} disabled={bloqueado}>
                  <option value="">Selecione um cliente</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Profissional</label>
                <select 
                  className="sqa-input" 
                  value={profile?.papel === 'profissional' && meuProfissional ? meuProfissional.id : profissionalId} 
                  onChange={(e) => setProfissionalId(e.target.value)} 
                  disabled={bloqueado || profile?.papel === 'profissional'}
                >
                  <option value="">Selecione o profissional</option>
                  {profissionais.filter(p => profile?.papel === 'profissional' ? p.id === meuProfissional?.id : true).map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Serviço</label>
                <select className="sqa-input" value={servicoId} onChange={(e) => setServicoId(e.target.value)} disabled={bloqueado}>
                  <option value="">Selecione o serviço</option>
                  {servicos.map((s) => <option key={s.id} value={s.id}>{s.nome} - R$ {s.preco.toFixed(2).replace('.', ',')}</option>)}
                </select>
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Data e Hora</label>
                <input className="sqa-input" type="datetime-local" value={dataHora} onChange={(e) => setDataHora(e.target.value)} disabled={bloqueado} />
              </div>
            </div>

            {servicoSelecionado && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.5)', border: '1px solid #E5E7EB', display: 'flex', gap: '1.5rem', fontSize: '0.8125rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 }}><Clock size={14} /> Duração: {servicoSelecionado.duracaoMin} min</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 }}><AlertCircle size={14} /> Fim estimado: {dataHora ? new Date(new Date(dataHora).getTime() + servicoSelecionado.duracaoMin * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
              </div>
            )}

            {error && <div className="sqa-form-error" style={{ marginTop: '1rem' }}><AlertCircle size={16} /> {error}</div>}
            
            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setShowForm(false)}>Cancelar</button>
              <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving || bloqueado}>
                {saving ? <div className="sqa-spinner-sm" /> : <Plus size={18} />}
                Criar Agendamento
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Grid: Calendário ou Lista */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem' }}>
        {viewMode === 'calendario' ? (
          <div className="animate-fade-in">
            <AgendaVisual 
              agendamentos={listaFiltrada}
              profissionais={profissionaisVisiveis}
              servicos={servicos}
              clientes={clientes}
              onStatusChange={mudarStatus}
              onNewAgendamento={(date, profId) => {
                setProfissionalId(profId);
                const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                setDataHora(localDate);
                setShowForm(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onReschedule={
                profile?.papel === 'profissional' || profile?.papel === 'owner' || profile?.papel === 'admin' || profile?.papel === 'recepcionista'
                  ? (ag, inicio, profId) => handleReschedule(ag, inicio, profId)
                  : undefined
              }
            />
          </div>
        ) : (
          <div className="sqa-card animate-fade-in">
            <div className="sqa-card-header" style={{ marginBottom: '1rem' }}>
              <h2 className="sqa-card-title"><Filter size={18} /> Filtros de Busca</h2>
            </div>
            <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: '1.5rem' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Status</label>
                <select
                  className="sqa-input"
                  value={filtroStatus}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'todos' || v === 'pendente' || v === 'confirmado' || v === 'concluido' || v === 'cancelado' || v === 'no_show') {
                      setFiltroStatus(v);
                    }
                  }}
                >
                  <option value="todos">Todos os Status</option>
                  <option value="pendente">Pendentes</option>
                  <option value="confirmado">Confirmados</option>
                  <option value="concluido">Concluídos</option>
                  <option value="cancelado">Cancelados</option>
                  <option value="no_show">No-show</option>
                </select>
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Início</label>
                <input className="sqa-input" type="datetime-local" value={filtroInicio} onChange={(e) => setFiltroInicio(e.target.value)} />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Até</label>
                <input className="sqa-input" type="datetime-local" value={filtroFim} onChange={(e) => setFiltroFim(e.target.value)} />
              </div>
            </div>

            <div className="sqa-table-container">
              <table className="sqa-table">
                <thead>
                  <tr>
                    <th>Data/Hora</th>
                    <th>Cliente</th>
                    <th>Serviço</th>
                    <th>Profissional</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {listaFiltrada.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem' }}>
                        <div className="sqa-text-muted">Nenhum agendamento encontrado para este período.</div>
                      </td>
                    </tr>
                  ) : (
                    listaFiltrada.map((a) => {
                      const c = clientes.find((x) => x.id === a.clienteId);
                      const p = profissionais.find((x) => x.id === a.profissionalId);
                      const s = servicos.find((x) => x.id === a.servicoId);
                      return (
                        <tr key={a.id}>
                          <td style={{ fontWeight: 600 }}>{formatDate(a.inicio)}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <div className="avatar" style={{ width: 24, height: 24, fontSize: '0.625rem' }}>{c?.nome[0] ?? '?'}</div>
                              {c?.nome ?? 'Cliente'}
                            </div>
                          </td>
                          <td>{s?.nome ?? 'Serviço'}</td>
                          <td>{p?.nome ?? '-'}</td>
                          <td>
                            <span className={`sqa-badge sqa-badge-${(a.status === 'no_show' ? 'warning' : a.status === 'cancelado' ? 'error' : a.status === 'concluido' ? 'success' : 'primary')}`}>
                              {a.status}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'flex-end' }}>
                              {!a.pacoteVendaId && a.status !== 'cancelado' && pacotesCliente.length > 0 && (
                                <select 
                                  className="sqa-input sqa-btn-sm" 
                                  style={{ padding: '0.25rem', width: 'auto', fontSize: '0.75rem' }}
                                  onChange={(e) => e.target.value && void handleConsumirPacote(a, e.target.value)}
                                  defaultValue=""
                                >
                                  <option value="" disabled>Usar Pacote</option>
                                  {pacotesCliente.map(p => <option key={p.id} value={p.id}>{p.nomePacote}</option>)}
                                </select>
                              )}
                              <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" title="Confirmar" onClick={() => a.id && void mudarStatus(a.id, 'confirmado')}><CheckCircle2 size={14} color="#10B981"/></button>
                              <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" title="Concluir" onClick={() => a.id && void mudarStatus(a.id, 'concluido')}><CheckCircle2 size={14} color="#7C3AED"/></button>
                              <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" title="Cancelar" onClick={() => a.id && void mudarStatus(a.id, 'cancelado')}><XCircle size={14} color="#EF4444"/></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
