'use client';

import { Sparkles, ArrowRight } from 'lucide-react';
import { useMemo } from 'react';

interface Props {
  times: string[];
  onSelect: (time: string) => void;
  primaryColor: string;
  apiKey?: string;
  provider?: 'openai' | 'gemini' | 'custom';
  baseUrl?: string;
  model?: string;
}

export default function IASuggester({ 
  times, 
  onSelect, 
  primaryColor, 
  apiKey, 
  provider, 
  baseUrl, 
  model 
}: Props) {
  const suggestions = useMemo(() => {
    if (times.length === 0) return [];
    
    // Lógica simulada de "IA": 
    // - Horário mais procurado (primeiro da lista ou perto das 14h)
    // - Horário "tranquilo" (final do dia)
    // - Sugestão VIP (meio da manhã)
    
    const results = [];
    
    // Sugestão 1: Tarde (se disponível)
    const tarde = times.find(t => t.startsWith('14') || t.startsWith('15'));
    if (tarde) {
      results.push({
        time: tarde,
        label: 'Horário mais procurado',
        reason: 'Este horário costuma esgotar rápido para este serviço.'
      });
    }

    // Sugestão 2: Fim do dia
    const fimDia = [...times].reverse().find(t => t.startsWith('17') || t.startsWith('18'));
    if (fimDia && fimDia !== tarde) {
      results.push({
        time: fimDia,
        label: 'Sessão Tranquila',
        reason: 'Ideal para quem busca um ambiente mais calmo.'
      });
    } else if (times.length > 0) {
        // Se não houver tarde/fim dia, pega o último disponível
        const last = times[times.length - 1];
        if (last !== tarde) {
            results.push({
                time: last,
                label: 'Última Vaga',
                reason: 'Aproveite a disponibilidade final deste dia.'
            });
        }
    }

    return results;
  }, [times]);

  if (suggestions.length === 0) return null;

  return (
    <div className="animate-in fade-in slide-in-from-top-2 duration-700 mb-6">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={16} className="text-purple-400 animate-pulse" />
        <span className="text-xs font-bold text-purple-400 uppercase tracking-widest">Sugestões da IA</span>
      </div>
      
      <div className="grid gap-3">
        {suggestions.map((s, idx) => (
          <button
            key={idx}
            onClick={() => onSelect(s.time)}
            className="flex items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-purple-900/40 to-indigo-900/40 border border-purple-500/20 hover:border-purple-500/50 transition-all group text-left"
          >
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-bold text-white">{s.label}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500 text-white font-black">{s.time}</span>
              </div>
              <p className="text-xs text-gray-400 line-clamp-1">{s.reason}</p>
            </div>
            <ArrowRight size={18} className="text-purple-500 group-hover:translate-x-1 transition-transform" />
          </button>
        ))}
      </div>
    </div>
  );
}
