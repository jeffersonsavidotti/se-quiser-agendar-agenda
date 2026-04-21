'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import {
  buscarTenantBySlug,
  buscarTodosProfissionais,
  buscarServicos,
  criarAgendamento,
  buscarConfiguracoes,
  buscarAgendamentosProfissionalNoDia,
  type TenantConfig,
  type Servico,
  type Profissional,
} from '@/lib/firestore/firestoreService';
import { Timestamp } from 'firebase/firestore';
import { ArrowLeft, CalendarDays, CheckCircle2, Scissors, UserRound } from 'lucide-react';

interface BookingState {
  step: 'service' | 'professional' | 'datetime' | 'details' | 'success';
  service?: Servico;
  professional?: Profissional;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:MM
  clientName: string;
  clientPhone: string;
}

export default function ClientPage({ params }: { params: { slug: string } }) {
  const { slug } = params;
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [config, setConfig] = useState<any>(null);

  const [state, setState] = useState<BookingState>({
    step: 'service',
    clientName: '',
    clientPhone: '',
  });

  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const t = await buscarTenantBySlug(slug);
      if (!t) {
        if (!cancelled) {
          setLoading(false);
          setTenant(null);
        }
        return;
      }
      const [ss, ps, c] = await Promise.all([
        buscarServicos(t.id!),
        buscarTodosProfissionais(t.id!),
        buscarConfiguracoes(t.id!),
      ]);
      if (!cancelled) {
        setTenant(t);
        setServicos(ss.filter(s => s.ativo));
        setProfissionais(ps.filter(p => p.ativo));
        setConfig(c);
        setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [slug]);

  // Carregar horários disponíveis quando a data muda
  useEffect(() => {
    if (state.step !== 'datetime' || !state.date || !state.professional || !tenant || !state.service) return;
    
    let cancelled = false;
    setLoadingSlots(true);
    setAvailableSlots([]);
    
    async function fetchSlots() {
      try {
        const d = new Date(state.date! + 'T00:00:00');
        const dayStart = new Date(d);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(d);
        dayEnd.setHours(23, 59, 59, 999);

        // Fetch ocupados
        const ocupados = await buscarAgendamentosProfissionalNoDia(
          tenant!.id!,
          state.professional!.id!,
          Timestamp.fromDate(dayStart),
          Timestamp.fromDate(dayEnd)
        );

        // Gerar slots do profissional
        const inicioHr = parseInt(state.professional!.disponibilidade?.horaInicio?.split(':')[0] ?? '09', 10);
        const fimHr = parseInt(state.professional!.disponibilidade?.horaFim?.split(':')[0] ?? '18', 10);
        const duracaoMin = state.service!.duracaoMin;

        const slotsList: string[] = [];
        for (let h = inicioHr; h < fimHr; h++) {
          for (let m = 0; m < 60; m += duracaoMin < 30 ? 30 : duracaoMin) { // Pula a cada duração
            const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
            
            // Checa conflito
            const testStart = new Date(`${state.date}T${timeStr}`);
            const testEnd = new Date(testStart.getTime() + duracaoMin * 60_000);
            
            const conflita = ocupados.some(a => {
              if (a.status === 'cancelado' || a.status === 'no_show') return false;
              const ai = a.inicio.toDate().getTime();
              const af = a.fim.toDate().getTime();
              return testStart.getTime() < af && testEnd.getTime() > ai;
            });

            if (!conflita) slotsList.push(timeStr);
          }
        }

        if (!cancelled) {
          setAvailableSlots(slotsList);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }
    
    void fetchSlots();
    return () => { cancelled = true; };
  }, [state.date, state.professional, tenant, state.step, state.service]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#000' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!tenant) {
    return notFound();
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!state.clientName || !state.clientPhone || !state.time || !state.date || !state.professional || !state.service) {
      setError('Preencha nome e telefone.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const inicio = new Date(`${state.date}T${state.time}`);
      const fim = new Date(inicio.getTime() + state.service.duracaoMin * 60_000);

      await criarAgendamento(tenant!.id!, {
        clienteId: 'cliente_publico_' + Date.now(), // No futuro, vincular via telefone real
        nomeCliente: state.clientName, // Precisa adicionar este field no agendamento ou salvar um Cliente doc
        telefoneCliente: state.clientPhone, 
        profissionalId: state.professional.id!,
        servicoId: state.service.id!,
        inicio: Timestamp.fromDate(inicio),
        fim: Timestamp.fromDate(fim),
        status: 'pendente',
        valor: state.service.preco,
        pago: false,
      });

      setState(prev => ({ ...prev, step: 'success' }));
    } catch (e) {
      setError('Falha ao reservar, tente outro horário.');
    } finally {
      setSaving(false);
    }
  }

  function goBack() {
    setState(prev => {
      switch (prev.step) {
        case 'professional': return { ...prev, step: 'service', professional: undefined };
        case 'datetime': return { ...prev, step: 'professional', date: undefined, time: undefined };
        case 'details': return { ...prev, step: 'datetime' };
        default: return prev;
      }
    });
  }

  // Pegar data de amanha a 60 dias
  const futureDates = Array.from({ length: 60 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1); // começa amanhã
    return d;
  });

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#000', color: '#fff', padding: '0 1rem' }}>
      <div style={{ maxWidth: '640px', margin: '0 auto', paddingTop: '3rem', paddingBottom: '3rem' }}>
        
        {/* Cabeçalho */}
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, var(--color-primary-500), var(--color-primary-700))', margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Scissors size={32} color="#fff" />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>{tenant.nome}</h1>
          <p style={{ color: 'var(--color-gray-400)' }}>Agendamento Online</p>
        </div>

        {/* Steps */}
        <div className="card">
          {state.step !== 'service' && state.step !== 'success' && (
            <button type="button" onClick={goBack} className="btn btn-ghost btn-sm" style={{ marginBottom: '1.5rem', marginLeft: '-0.5rem' }}>
              <ArrowLeft size={16} style={{ marginRight: '0.4rem' }} /> Voltar
            </button>
          )}

          {/* STEP: SERVIÇOS */}
          {state.step === 'service' && (
            <div className="fade-in">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>Selecione um serviço</h2>
              {servicos.length === 0 ? (
                <p style={{ color: 'var(--color-gray-500)' }}>Nenhum serviço disponível no momento.</p>
              ) : (
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  {servicos.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setState(prev => ({ ...prev, step: 'professional', service: s }))}
                      style={{
                        padding: '1rem',
                        borderRadius: '0.75rem',
                        border: '1px solid rgba(255,255,255,0.08)',
                        background: 'rgba(255,255,255,0.02)',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--color-primary-500)'}
                      onMouseOut={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '1.05rem', color: '#fff' }}>{s.nome}</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--color-gray-400)', marginTop: '0.25rem' }}>
                          {s.duracaoMin} min
                        </div>
                      </div>
                      <div style={{ color: 'var(--color-primary-400)', fontWeight: 600 }}>
                        R$ {s.preco.toFixed(2).replace('.', ',')}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP: PROFISSIONAL */}
          {state.step === 'professional' && (
            <div className="fade-in">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>Escolha o profissional</h2>
              {profissionais.length === 0 ? (
                <p style={{ color: 'var(--color-gray-500)' }}>Nenhum profissional cadastrado.</p>
              ) : (
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  {profissionais.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setState(prev => ({ ...prev, step: 'datetime', professional: p }))}
                      style={{
                        padding: '1rem',
                        borderRadius: '0.75rem',
                        border: '1px solid rgba(255,255,255,0.08)',
                        background: 'rgba(255,255,255,0.02)',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1rem',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--color-primary-500)'}
                      onMouseOut={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
                    >
                      <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <UserRound size={20} color="var(--color-gray-300)" />
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: '#fff' }}>{p.nome}</div>
                        <div style={{ fontSize: '0.8125rem', color: 'var(--color-gray-500)', marginTop: '0.15rem' }}>
                          Especialidades: {p.especialidades?.join(', ') || 'Geral'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP: DATA E HORA */}
          {state.step === 'datetime' && (
            <div className="fade-in">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>Escolha a data e o horário</h2>
              
              <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
                {futureDates.filter(d => {
                  const dayName = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'][d.getDay()];
                  return state.professional?.disponibilidade?.dias.includes(dayName);
                }).slice(0, 14).map(d => {
                  const ds = d.toISOString().slice(0, 10);
                  const isSelected = state.date === ds;
                  return (
                    <button
                      key={ds}
                      onClick={() => setState(prev => ({ ...prev, date: ds, time: undefined }))}
                      style={{
                        padding: '0.75rem 0.5rem',
                        borderRadius: '0.5rem',
                        minWidth: '64px',
                        border: isSelected ? '1px solid var(--color-primary-500)' : '1px solid rgba(255,255,255,0.08)',
                        background: isSelected ? 'var(--color-primary-900)' : 'rgba(255,255,255,0.03)',
                        color: isSelected ? 'var(--color-primary-400)' : 'var(--color-gray-300)',
                        cursor: 'pointer',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                        {d.toLocaleDateString('pt-BR', { weekday: 'short' })}
                      </div>
                      <div style={{ fontSize: '1.125rem', fontWeight: 700 }}>
                        {d.toLocaleDateString('pt-BR', { day: '2-digit' })}
                      </div>
                    </button>
                  );
                })}
              </div>

              {state.date && (
                <>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-gray-300)', marginBottom: '0.75rem' }}>
                    Horários disponíveis
                  </h3>
                  {loadingSlots ? (
                    <div style={{ padding: '2rem', textAlign: 'center' }}><span className="spinner" /></div>
                  ) : availableSlots.length === 0 ? (
                    <p style={{ color: 'var(--color-gray-500)' }}>Nenhum horário disponível para este dia.</p>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '0.5rem' }}>
                      {availableSlots.map(t => (
                        <button
                          key={t}
                          onClick={() => setState(prev => ({ ...prev, time: t, step: 'details' }))}
                          style={{
                            padding: '0.65rem 0',
                            borderRadius: '0.4rem',
                            border: '1px solid var(--color-primary-400)',
                            background: 'transparent',
                            color: 'var(--color-primary-400)',
                            fontWeight: 600,
                            cursor: 'pointer',
                            textAlign: 'center',
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* STEP: DETALHES CLIENTE */}
          {state.step === 'details' && (
            <form onSubmit={handleBook} className="fade-in">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>Seus dados</h2>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                  <label className="label" htmlFor="cli-nome" style={{ color: 'var(--color-gray-400)' }}>Nome completo</label>
                  <input
                    id="cli-nome"
                    className="input"
                    value={state.clientName}
                    onChange={e => setState(p => ({ ...p, clientName: e.target.value }))}
                    required
                    placeholder="Ex: João da Silva"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="cli-tel" style={{ color: 'var(--color-gray-400)' }}>Telefone / WhatsApp</label>
                  <input
                    id="cli-tel"
                    className="input"
                    value={state.clientPhone}
                    onChange={e => setState(p => ({ ...p, clientPhone: e.target.value }))}
                    required
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-gray-300)', marginBottom: '0.5rem' }}>Resumo:</h3>
                <div style={{ fontSize: '0.875rem', color: 'var(--color-gray-400)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div><strong>Serviço:</strong> {state.service?.nome}</div>
                  <div><strong>Profissional:</strong> {state.professional?.nome}</div>
                  <div><strong>Data e Hora:</strong> {state.date?.split('-').reverse().join('/')} às {state.time}</div>
                  <div style={{ marginTop: '0.5rem', color: '#fff', fontSize: '1rem' }}>
                    <strong>Total:</strong> R$ {state.service?.preco.toFixed(2).replace('.', ',')}
                  </div>
                </div>
              </div>

              {error && <p style={{ color: '#FCA5A5', marginBottom: '1rem', fontSize: '0.875rem' }}>{error}</p>}

              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '1rem' }} disabled={saving}>
                {saving ? <span className="spinner" /> : 'Confirmar Reserva'}
              </button>
            </form>
          )}

          {/* STEP: SUCCESS */}
          {state.step === 'success' && (
            <div className="fade-in" style={{ textAlign: 'center', padding: '2rem 0' }}>
              <CheckCircle2 size={64} style={{ color: '#86efac', margin: '0 auto 1.5rem' }} />
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', marginBottom: '0.5rem' }}>Reserva Confirmada!</h2>
              <p style={{ color: 'var(--color-gray-400)', marginBottom: '2rem' }}>
                Seu horário para <strong>{state.service?.nome}</strong> com <strong>{state.professional?.nome}</strong> no dia {state.date?.split('-').reverse().join('/')} às {state.time} foi reservado com sucesso.
              </p>
              <button onClick={() => window.location.reload()} className="btn btn-outline" style={{ width: '100%' }}>
                Fazer outro agendamento
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
