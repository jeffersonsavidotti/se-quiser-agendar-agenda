'use client';

import { useState, useMemo, useEffect } from 'react';
import { format, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, CalendarClock, X } from 'lucide-react';
import type { Agendamento, Profissional, Cliente, Servico } from '@/lib/firestore/firestoreService';

interface AgendaVisualProps {
  agendamentos: Agendamento[];
  profissionais: Profissional[];
  servicos: Servico[];
  clientes: Cliente[];
  onStatusChange: (id: string, status: Agendamento['status']) => Promise<void>;
  onNewAgendamento?: (date: Date, profId: string) => void;
  /** Reagendar com validação de conflito/disponibilidade (implementado no serviço Firestore). */
  onReschedule?: (ag: Agendamento, inicio: Date, profissionalId: string) => Promise<void>;
}

const HOURS = Array.from({ length: 15 }, (_, i) => i + 8); // 08:00 to 22:00

function getStatusStyles(status: Agendamento['status']) {
  switch (status) {
    case 'confirmado':
      return { bg: '#dbeafe', border: '#93c5fd', color: '#1e3a8a' };
    case 'concluido':
      return { bg: '#d1fae5', border: '#6ee7b7', color: '#065f46' };
    case 'cancelado':
      return { bg: '#fee2e2', border: '#fca5a5', color: '#991b1b' };
    case 'no_show':
      return { bg: '#f1f5f9', border: '#cbd5e1', color: '#475569' };
    default:
      return { bg: '#fef3c7', border: '#fcd34d', color: '#92400e' };
  }
}

export default function AgendaVisual({
  agendamentos,
  profissionais,
  servicos,
  clientes,
  onStatusChange,
  onNewAgendamento,
  onReschedule,
}: AgendaVisualProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [now, setNow] = useState(new Date());
  const [editAg, setEditAg] = useState<Agendamento | null>(null);
  const [editInicio, setEditInicio] = useState('');
  const [editProfId, setEditProfId] = useState('');
  const [rescheduleSaving, setRescheduleSaving] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const dayAgendamentos = useMemo(() => {
    return agendamentos.filter(a => isSameDay(a.inicio.toDate(), currentDate));
  }, [agendamentos, currentDate]);

  const nextDay = () => setCurrentDate(prev => new Date(prev.getTime() + 86400000));
  const prevDay = () => setCurrentDate(prev => new Date(prev.getTime() - 86400000));
  const goToToday = () => setCurrentDate(new Date());

  const calculatePosition = (date: Date) => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const startHour = 8;
    const totalMinutesFromStart = (hours - startHour) * 60 + minutes;
    const slotHeight = 60; // 1 hour = 60px
    return (totalMinutesFromStart / 60) * slotHeight;
  };

  useEffect(() => {
    if (!editAg) return;
    const d = editAg.inicio.toDate();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setEditInicio(local);
    setEditProfId(editAg.profissionalId);
  }, [editAg]);

  const calculateHeight = (start: Date, end: Date) => {
    const diffMs = end.getTime() - start.getTime();
    const diffMin = diffMs / 60000;
    const slotHeight = 60; // 1 hour = 60px
    return (diffMin / 60) * slotHeight;
  };

  async function handleSaveReschedule() {
    if (!editAg || !onReschedule) return;
    const inicioDate = new Date(editInicio);
    if (Number.isNaN(inicioDate.getTime())) {
      alert('Data/hora inválida.');
      return;
    }
    setRescheduleSaving(true);
    try {
      await onReschedule(editAg, inicioDate, editProfId);
      setEditAg(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Não foi possível reagendar.');
    } finally {
      setRescheduleSaving(false);
    }
  }

  const minColWidth = profissionais.length * 200;

  return (
    <div className="sqa-card sqa-agenda-visual">
      <div className="sqa-agenda-visual-header">
        <div className="sqa-agenda-visual-nav">
          <h3 className="sqa-agenda-visual-title">
            {format(currentDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}
          </h3>
          <button type="button" onClick={goToToday} className="sqa-btn sqa-btn-ghost sqa-btn-sm">
            Hoje
          </button>
        </div>
        <div className="sqa-agenda-visual-nav-btns">
          <button type="button" onClick={prevDay} className="sqa-btn sqa-btn-ghost sqa-btn-sm" aria-label="Dia anterior">
            <ChevronLeft size={18} />
          </button>
          <button type="button" onClick={nextDay} className="sqa-btn sqa-btn-ghost sqa-btn-sm" aria-label="Próximo dia">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="sqa-agenda-visual-body">
        <div className="sqa-agenda-visual-times">
          {HOURS.map(h => (
            <div key={h} className="sqa-agenda-visual-time-cell">
              {h.toString().padStart(2, '0')}:00
            </div>
          ))}
        </div>

        <div className="sqa-agenda-visual-cols" style={{ minWidth: `${minColWidth}px` }}>
          {profissionais.map(pref => (
            <div key={pref.id} className="sqa-agenda-visual-col">
              <div className="sqa-agenda-visual-col-head">
                <span>{pref.nome}</span>
              </div>

              <div style={{ position: 'relative', height: `${HOURS.length * 60}px` }}>
                {HOURS.map(h => (
                  <div
                    key={h}
                    role="presentation"
                    onClick={() => {
                      const d = new Date(currentDate);
                      d.setHours(h, 0, 0, 0);
                      onNewAgendamento?.(d, pref.id!);
                    }}
                    className="sqa-agenda-visual-slot"
                  />
                ))}

                {dayAgendamentos.filter(a => a.profissionalId === pref.id).map(a => {
                  const s = servicos.find(x => x.id === a.servicoId);
                  const c = clientes.find(x => x.id === a.clienteId);
                  const top = calculatePosition(a.inicio.toDate());
                  const height = calculateHeight(a.inicio.toDate(), a.fim.toDate());
                  const st = getStatusStyles(a.status);

                  const canEdit = onReschedule && a.status !== 'cancelado' && a.status !== 'concluido';

                  return (
                    <div
                      key={a.id}
                      role={canEdit ? 'button' : undefined}
                      tabIndex={canEdit ? 0 : undefined}
                      onClick={() => {
                        if (canEdit) setEditAg(a);
                      }}
                      onKeyDown={(e) => {
                        if (canEdit && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setEditAg(a);
                        }
                      }}
                      style={{
                        position: 'absolute',
                        top: `${top}px`,
                        left: '4px',
                        right: '4px',
                        height: `${height - 4}px`,
                        backgroundColor: st.bg,
                        border: `1px solid ${st.border}`,
                        borderRadius: '8px',
                        padding: '4px 8px',
                        fontSize: '0.75rem',
                        color: st.color,
                        overflow: 'hidden',
                        zIndex: 5,
                        transition: 'box-shadow 0.2s',
                        cursor: canEdit ? 'pointer' : 'default',
                        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.06)',
                      }}
                      className="group hover:shadow-md"
                      title={canEdit ? `${c?.nome} — clique para reagendar` : `${c?.nome} - ${s?.nome}`}
                    >
                      <div style={{ fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                        <span>{format(a.inicio.toDate(), 'HH:mm')}</span>
                        {a.pago && <span style={{ color: '#059669' }}>$</span>}
                      </div>
                      <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c?.nome}</div>
                      <div style={{ opacity: 0.85, fontSize: '0.7rem' }}>{s?.nome}</div>

                      <div
                        style={{ position: 'absolute', right: '4px', bottom: '4px', display: 'none', gap: '4px' }}
                        className="group-hover:flex sqa-agenda-visual-event-actions"
                      >
                        {canEdit && (
                          <button
                            type="button"
                            title="Reagendar"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditAg(a);
                            }}
                          >
                            <CalendarClock size={12} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onStatusChange(a.id!, 'concluido');
                          }}
                        >
                          ✅
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onStatusChange(a.id!, 'cancelado');
                          }}
                        >
                          ❌
                        </button>
                      </div>
                    </div>
                  );
                })}

                {isSameDay(now, currentDate) && (
                  <div
                    style={{
                      position: 'absolute',
                      top: `${calculatePosition(now)}px`,
                      left: 0,
                      right: 0,
                      height: '2px',
                      background: '#ef4444',
                      zIndex: 20,
                      pointerEvents: 'none',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        left: '-4px',
                        top: '-4px',
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: '#ef4444',
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {editAg && onReschedule && (
        <div className="sqa-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="agenda-reschedule-title">
          <div className="sqa-modal" style={{ maxWidth: 440 }}>
            <button type="button" className="sqa-modal-close" onClick={() => setEditAg(null)} aria-label="Fechar">
              <X size={18} />
            </button>
            <h2 id="agenda-reschedule-title" className="sqa-modal-title">Reagendar</h2>
            <p className="sqa-text-muted" style={{ marginBottom: '1rem', fontSize: '0.8125rem' }}>
              {clientes.find((x) => x.id === editAg.clienteId)?.nome ?? 'Cliente'} — {servicos.find((x) => x.id === editAg.servicoId)?.nome ?? 'Serviço'}
            </p>
            <div className="sqa-form-group" style={{ marginBottom: '1rem' }}>
              <label className="sqa-label" htmlFor="reag-inicio">Novo início</label>
              <input id="reag-inicio" className="sqa-input" type="datetime-local" value={editInicio} onChange={(e) => setEditInicio(e.target.value)} />
            </div>
            <div className="sqa-form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="sqa-label" htmlFor="reag-prof">Profissional</label>
              <select id="reag-prof" className="sqa-input" value={editProfId} onChange={(e) => setEditProfId(e.target.value)}>
                {profissionais.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </div>
            <div className="sqa-modal-actions">
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setEditAg(null)} disabled={rescheduleSaving}>
                Cancelar
              </button>
              <button type="button" className="sqa-btn sqa-btn-primary" onClick={() => void handleSaveReschedule()} disabled={rescheduleSaving}>
                {rescheduleSaving ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
