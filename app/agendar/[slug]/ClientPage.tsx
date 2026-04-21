'use client';

import { use, useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import {
  buscarTenantBySlug,
  TenantConfig,
  Profissional,
  buscarProfissionais,
  Servico,
  buscarServicos,
  buscarAgendamentosProfissionalNoDia,
  criarCliente,
  criarAgendamento
} from '@/lib/firestore/firestoreService';
import { Timestamp } from 'firebase/firestore';
import { format, addDays, startOfDay, endOfDay, setHours, setMinutes, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import IASuggester from '@/components/agendamento/IASuggester';
import { estaNoHorarioProfissional } from '@/lib/utils/availability';

export default function ClientPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [loading, setLoading] = useState(true);

  // Etapas: 'servico' -> 'profissional' -> 'data_hora' -> 'cadastro' -> 'confirmacao' -> 'sucesso'
  const [step, setStep] = useState<'servico' | 'profissional' | 'data_hora' | 'cadastro' | 'confirmacao' | 'sucesso'>('servico');
  const [selectedServico, setSelectedServico] = useState<Servico | null>(null);
  const [selectedProfissional, setSelectedProfissional] = useState<Profissional | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  
  // Lista de dias e horas
  const availableDays = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const [loadingTimes, setLoadingTimes] = useState(false);

  // Formulário Cliente
  const [clienteForm, setClienteForm] = useState({ nome: '', telefone: '', email: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const found = await buscarTenantBySlug(resolvedParams.slug);
        if (!found) {
          notFound();
          return;
        }
        setTenant(found);
        
        const [profs, servs] = await Promise.all([
          buscarProfissionais(found.id!),
          buscarServicos(found.id!)
        ]);
        setProfissionais(profs);
        setServicos(servs);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [resolvedParams.slug]);

  // Mapeamento de JS Day para nossa tag de Banco
  const diasSemanaMap: { [key: number]: string } = {
    0: 'dom', 1: 'seg', 2: 'ter', 3: 'qua', 4: 'qui', 5: 'sex', 6: 'sab'
  };

  // Carrega horários disponíveis quando seleciona a data
  useEffect(() => {
    async function fetchTimes() {
      if (!selectedDate || !selectedProfissional || !tenant || !selectedServico) return;
      setLoadingTimes(true);
      
      try {
        const dayStart = Timestamp.fromDate(startOfDay(selectedDate));
        const dayEnd = Timestamp.fromDate(endOfDay(selectedDate));
        
        // 1. Pega agendamentos do dia 
        const agendamentosHoje = await buscarAgendamentosProfissionalNoDia(tenant.id!, selectedProfissional.id!, dayStart, dayEnd);
        

        // 3. Gera slots para o dia todo (serão filtrados pelo utilitário)
        const times = [];
        let current = setMinutes(setHours(new Date(selectedDate), 0), 0);
        const end = setMinutes(setHours(new Date(selectedDate), 23), 59);

        const stepMin = 30; 

        while (current < end) {
          times.push(format(current, 'HH:mm'));
          current = new Date(current.getTime() + stepMin * 60000);
        }
        
        // 4. Filtra por disponibilidade (Base + Exceções) e por conflitos
        const duracaoMili = selectedServico.duracaoMin * 60000;
        const available = times.filter(t => {
          const [hou, min] = t.split(':').map(Number);
          const timeSlotStart = setMinutes(setHours(new Date(selectedDate), hou), min);
          const timeSlotEnd = new Date(timeSlotStart.getTime() + duracaoMili);

          // Não permitir horários no passado se for hoje
          if (timeSlotStart < new Date()) return false;

          // Verifica se o profissional atende nesse horário (incluindo exceções)
          if (!estaNoHorarioProfissional(timeSlotStart, timeSlotEnd, selectedProfissional)) return false;
          
          // Verifica conflitos com outros agendamentos
          return !agendamentosHoje.some(agend => {
            const agInicio = agend.inicio.toDate();
            const agFim = agend.fim.toDate();
            // Verifica sobreposição de horários
            return (timeSlotStart < agFim && timeSlotEnd > agInicio && agend.status !== 'cancelado');
          });
        });
        
        setAvailableTimes(available);
      } catch (err) {
        console.error('Erro ao buscar horarios', err);
      } finally {
         setLoadingTimes(false);
      }
    }
    
    fetchTimes();
  }, [selectedDate, selectedProfissional, tenant, selectedServico]);

  const handleConfirmBooking = async () => {
    if (!tenant || !selectedServico || !selectedProfissional || !selectedDate || !selectedTime) return;
    setIsSubmitting(true);
    
    try {
      // 1. Criar Cliente (ou buscar se existir por email/tel futuramente)
      const clienteId = await criarCliente(tenant.id!, {
        nome: clienteForm.nome,
        telefone: clienteForm.telefone,
        email: clienteForm.email,
        nivelFidelidade: 'bronze',
        tipo: 'normal',
        totalVisitas: 0,
        tempoVinculo: Timestamp.now()
      });

      // 2. Montar Timestamp
      const [hou, min] = selectedTime.split(':').map(Number);
      const dataInicio = setMinutes(setHours(selectedDate, hou), min);
      const dataFim = new Date(dataInicio.getTime() + (selectedServico.duracaoMin * 60000));

      // 3. Criar Agendamento
      await criarAgendamento(tenant.id!, {
         clienteId,
         profissionalId: selectedProfissional.id!,
         servicoId: selectedServico.id!,
         inicio: Timestamp.fromDate(dataInicio),
         fim: Timestamp.fromDate(dataFim),
         status: 'pendente',
         valor: selectedServico.preco,
         pago: false,
      });

      setStep('sucesso');
    } catch (err) {
      console.error(err);
      alert('Erro ao agendar. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-[#111111] text-accent"><div className="animate-spin h-8 w-8 border-4 border-current border-t-transparent rounded-full" /></div>;
  }

  if (!tenant) return null; 

  const primaryColor = tenant.tema.corPrimaria || '#8B5CF6';

  return (
    <div className="min-h-screen pb-12" style={{ backgroundColor: '#111111', color: '#fff' }}>
      <header className="border-b border-white/5 py-4 px-6 sticky top-0 bg-[#111111]/80 backdrop-blur-xl z-20 shadow-md">
         <div className="max-w-2xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold" style={{ color: primaryColor }}>{tenant.nome}</h1>
              <p className="text-gray-400 text-sm">Agendamento Online</p>
            </div>
            {step !== 'sucesso' && step !== 'servico' && (
               <button onClick={() => {
                  if (step === 'profissional') setStep('servico');
                  if (step === 'data_hora') setStep('profissional');
                  if (step === 'cadastro') setStep('data_hora');
                  if (step === 'confirmacao') setStep('cadastro');
               }} className="text-sm font-medium text-gray-300 hover:text-white bg-white/10 px-3 py-1.5 rounded-lg transition">
                 Voltar
               </button>
            )}
         </div>
      </header>

      <main className="max-w-2xl mx-auto p-6 mt-4">
        {step === 'servico' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-2xl font-bold mb-6">1. Escolha o Serviço</h2>
            {servicos.length === 0 ? (
                <p className="text-gray-400 bg-white/5 p-4 rounded-xl">Nenhum serviço disponível no momento.</p>
            ) : (
                <div className="grid gap-4">
                {servicos.map(s => (
                    <button
                        key={s.id}
                        onClick={() => { setSelectedServico(s); setStep('profissional'); }}
                        className="flex flex-col text-left p-5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition group"
                    >
                        <div className="flex justify-between items-center w-full">
                            <span className="font-semibold text-lg">{s.nome}</span>
                            <span className="font-bold text-lg" style={{ color: primaryColor }}>R$ {s.preco.toFixed(2)}</span>
                        </div>
                        <span className="text-sm text-gray-400 mt-2 flex items-center gap-2">
                           ⏱️ {s.duracaoMin} minutos
                        </span>
                    </button>
                ))}
                </div>
            )}
          </div>
        )}

        {step === 'profissional' && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-500">
             <h2 className="text-2xl font-bold mb-6">2. Escolha o Profissional</h2>
             {profissionais.length === 0 ? (
                 <p className="text-gray-400">Nenhum profissional cadastrado.</p>
             ) : (
                 <div className="grid gap-4 sm:grid-cols-2">
                 {profissionais.filter(p => !selectedServico?.profissionaisIds?.length || selectedServico.profissionaisIds.includes(p.id!)).map(p => (
                     <button
                         key={p.id}
                         onClick={() => { setSelectedProfissional(p); setStep('data_hora'); setSelectedDate(null); setSelectedTime(null); }}
                         className="flex items-center gap-4 p-5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 transition"
                     >
                         {p.fotoUrl ? (
                           <img src={p.fotoUrl} alt={p.nome} className="w-14 h-14 rounded-full object-cover border-2 border-white/10" />
                         ) : (
                           <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center font-bold text-xl" style={{ color: primaryColor }}>
                              {p.nome.charAt(0).toUpperCase()}
                           </div>
                         )}
                         <div className="flex flex-col text-left">
                            <span className="font-semibold text-lg">{p.nome}</span>
                            <span className="text-sm text-gray-400">{p.especialidades?.join(', ') || 'Geral'}</span>
                         </div>
                     </button>
                 ))}
                 </div>
             )}
           </div>
        )}

        {step === 'data_hora' && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-500">
             <h2 className="text-2xl font-bold mb-6">3. Escolha Horário</h2>
             
             <div className="mb-8">
               <h3 className="text-sm font-semibold text-gray-400 mb-3 uppercase tracking-wider">Datas</h3>
               <div className="flex gap-3 overflow-x-auto pb-4 snap-x hide-scrollbar">
                 {availableDays.map(d => {
                    const isSelected = selectedDate?.toDateString() === d.toDateString();
                    return (
                      <button
                        key={d.toString()}
                        onClick={() => { setSelectedDate(d); setSelectedTime(null); }}
                        style={{ backgroundColor: isSelected ? primaryColor : undefined, borderColor: isSelected ? primaryColor : undefined }}
                        className={`snap-start flex flex-col items-center min-w-[70px] p-3 rounded-2xl border transition
                           ${isSelected ? 'text-black shadow-lg shadow-white/5' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'}`}
                      >
                         <span className={`text-xs ${isSelected ? 'opacity-80 font-medium' : 'text-gray-400'}`}>
                           {format(d, 'EEE', { locale: ptBR }).toUpperCase()}
                         </span>
                         <span className="text-2xl font-bold my-1">{format(d, 'dd')}</span>
                         <span className={`text-xs ${isSelected ? 'opacity-80' : 'text-gray-400'}`}>
                           {format(d, 'MMM', { locale: ptBR })}
                         </span>
                      </button>
                    )
                 })}
               </div>
             </div>

             {selectedDate && (
               <div>
                  <h3 className="text-sm font-semibold text-gray-400 mb-3 uppercase tracking-wider">Horários Disponíveis</h3>
                  
                  {!loadingTimes && availableTimes.length > 0 && tenant.ia?.habilitada && tenant.ia?.apiKey && (
                    <IASuggester 
                      times={availableTimes} 
                      onSelect={(t) => setSelectedTime(t)} 
                      primaryColor={primaryColor} 
                      apiKey={tenant.ia?.apiKey}
                      provider={tenant.ia?.provider}
                      baseUrl={tenant.ia?.baseUrl}
                      model={tenant.ia?.model}
                    />
                  )}

                  {loadingTimes ? (
                    <div className="flex justify-center p-8"><div className="animate-spin h-6 w-6 border-2 border-white/20 border-t-white rounded-full" /></div>
                  ) : availableTimes.length === 0 ? (
                    <p className="text-gray-400 p-4 bg-white/5 rounded-xl border border-white/10 text-center">Nenhum horário livre neste dia.</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {availableTimes.map(t => {
                        const isSelected = selectedTime === t;
                        return (
                          <button
                            key={t}
                            onClick={() => setSelectedTime(t)}
                            style={{ backgroundColor: isSelected ? primaryColor : undefined, borderColor: isSelected ? primaryColor : undefined }}
                            className={`py-3 rounded-xl border font-medium transition
                               ${isSelected ? 'text-black shadow-lg shadow-white/5' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'}`}
                          >
                            {t}
                          </button>
                        )
                      })}
                    </div>
                  )}
               </div>
             )}

             <div className="mt-8 pt-6 border-t border-white/10 flex justify-end">
                <button
                   disabled={!selectedDate || !selectedTime}
                   onClick={() => setStep('cadastro')}
                   style={{ backgroundColor: (!selectedDate || !selectedTime) ? undefined : primaryColor }}
                   className={`px-8 py-3 rounded-xl font-bold transition flex items-center gap-2
                     ${(!selectedDate || !selectedTime) ? 'bg-white/5 text-gray-500 cursor-not-allowed' : 'text-black hover:opacity-90'}`}
                >
                   Continuar <span>→</span>
                </button>
             </div>
           </div>
        )}

        {step === 'cadastro' && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-500 max-w-md mx-auto">
             <h2 className="text-2xl font-bold mb-6 text-center">4. Seus Dados</h2>
             
             <div className="space-y-4 bg-white/5 p-6 rounded-2xl border border-white/10">
                <div>
                   <label className="block text-sm font-medium text-gray-300 mb-1">Nome Completo</label>
                   <input 
                     type="text" 
                     required
                     value={clienteForm.nome}
                     onChange={e => setClienteForm({...clienteForm, nome: e.target.value})}
                     className="w-full bg-[#111111] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:border-transparent transition" 
                     style={{ focusVisible: { ringColor: primaryColor } } as any}
                     placeholder="Ex: João da Silva"
                   />
                </div>
                <div>
                   <label className="block text-sm font-medium text-gray-300 mb-1">Celular / WhatsApp</label>
                   <input 
                     type="tel" 
                     required
                     value={clienteForm.telefone}
                     onChange={e => setClienteForm({...clienteForm, telefone: e.target.value})}
                     className="w-full bg-[#111111] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:border-transparent transition"
                     placeholder="(00) 00000-0000"
                   />
                </div>
                <div>
                   <label className="block text-sm font-medium text-gray-300 mb-1">E-mail (opcional)</label>
                   <input 
                     type="email" 
                     value={clienteForm.email}
                     onChange={e => setClienteForm({...clienteForm, email: e.target.value})}
                     className="w-full bg-[#111111] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:border-transparent transition"
                     placeholder="você@email.com"
                   />
                </div>
                
                <button
                   disabled={!clienteForm.nome || !clienteForm.telefone}
                   onClick={() => setStep('confirmacao')}
                   style={{ backgroundColor: (!clienteForm.nome || !clienteForm.telefone) ? undefined : primaryColor }}
                   className={`w-full py-3 mt-4 rounded-xl font-bold transition
                     ${(!clienteForm.nome || !clienteForm.telefone) ? 'bg-white/5 text-gray-500 cursor-not-allowed' : 'text-black hover:opacity-90 shadow-lg shadow-white/5'}`}
                >
                   Revisar Agendamento
                </button>
             </div>
           </div>
        )}

        {step === 'confirmacao' && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-500 max-w-md mx-auto">
             <h2 className="text-2xl font-bold mb-6 text-center">Resumo do Agendamento</h2>
             
             <div className="bg-white/5 p-6 rounded-2xl border border-white/10 shadow-xl mb-6">
                 <div className="flex justify-between items-center border-b border-white/10 pb-4 mb-4">
                    <div>
                       <p className="text-sm text-gray-400">Serviço</p>
                       <p className="font-semibold text-lg">{selectedServico?.nome}</p>
                    </div>
                    <div className="text-right">
                       <p className="font-bold text-xl" style={{ color: primaryColor }}>R$ {selectedServico?.preco.toFixed(2)}</p>
                    </div>
                 </div>
                 
                 <div className="space-y-3">
                    <div className="flex justify-between">
                       <span className="text-gray-400">Profissional</span>
                       <span className="font-medium">{selectedProfissional?.nome}</span>
                    </div>
                    <div className="flex justify-between">
                       <span className="text-gray-400">Data</span>
                       <span className="font-medium">{selectedDate && format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}</span>
                    </div>
                    <div className="flex justify-between">
                       <span className="text-gray-400">Horário</span>
                       <span className="font-medium bg-white/10 px-2 py-0.5 rounded">{selectedTime}</span>
                    </div>
                    <div className="flex justify-between border-t border-white/10 pt-3 mt-1">
                       <span className="text-gray-400">Seu Nome</span>
                       <span className="font-medium">{clienteForm.nome}</span>
                    </div>
                 </div>
             </div>
             
             <button
                 disabled={isSubmitting}
                 onClick={handleConfirmBooking}
                 style={{ backgroundColor: primaryColor }}
                 className="w-full py-4 rounded-xl font-bold text-black hover:opacity-90 transition flex items-center justify-center shadow-lg hover:shadow-xl hover:translate-y-[-2px]"
             >
                 {isSubmitting ? (
                    <div className="flex items-center gap-2">
                       <div className="animate-spin h-5 w-5 border-2 border-black/20 border-t-black rounded-full" />
                       Confirmando...
                    </div>
                 ) : (
                    'Confirmar Agendamento'
                 )}
             </button>
           </div>
        )}

        {step === 'sucesso' && (
           <div className="animate-in fade-in zoom-in duration-500 max-w-md mx-auto text-center py-10">
             <div className="w-20 h-20 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center text-4xl mx-auto mb-6">
                ✓
             </div>
             <h2 className="text-3xl font-bold mb-3">Agendamento Confirmado!</h2>
             <p className="text-gray-400 mb-8">
                Te esperamos no dia <strong className="text-white">{selectedDate && format(selectedDate, "dd/MM/yyyy")}</strong> às <strong className="text-white">{selectedTime}</strong>.
             </p>
             <button
               onClick={() => {
                 setStep('servico');
                 setSelectedDate(null);
                 setSelectedTime(null);
                 setSelectedServico(null);
                 setClienteForm({ nome: '', telefone: '', email: '' });
               }}
               className="px-6 py-3 border border-white/20 rounded-xl hover:bg-white/5 transition"
             >
               Fazer novo agendamento
             </button>
           </div>
        )}
      </main>

      {/* Global CSS Hide Scrollbar utility */}
      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}
