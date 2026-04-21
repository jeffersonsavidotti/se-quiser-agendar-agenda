import { Profissional } from '@/lib/firestore/firestoreService';

const WEEKDAY_IDS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'] as const;

function dateKey(d: Date): string {
  // Ajuste para fuso local ao extrair YYYY-MM-DD
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Verifica se um intervalo de tempo está dentro da disponibilidade de um profissional,
 * levando em conta a disponibilidade base, folgas simples e exceções por período.
 */
export function estaNoHorarioProfissional(
  inicio: Date,
  fim: Date,
  profissional?: Profissional
): boolean {
  if (!profissional) return true;
  const disp = profissional.disponibilidade;
  const folgasLegacy = profissional.folgas ?? [];
  const excecoes = profissional.excecoes ?? [];

  // Se não tem disponibilidade definida, assumimos livre (conforme lógica anterior do projeto)
  if (!disp) return true;

  // 1. Verificar Exceções por Período (maior precedência)
  // Se o agendamento cair em algum período de exceção, a regra da exceção impera.
  for (const ex of excecoes) {
    const exInicio = ex.inicio.toDate();
    const exFim = ex.fim.toDate();

    // Se houver qualquer sobreposição
    if (inicio < exFim && fim > exInicio) {
      if (ex.tipo === 'folga') {
        return false; // Indisponível
      }

      if (ex.tipo === 'horario_alternativo') {
        if (!ex.abertura || !ex.fechamento) return false;
        
        const hIni = toMinutes(ex.abertura);
        const hFim = toMinutes(ex.fechamento);
        const startMin = inicio.getHours() * 60 + inicio.getMinutes();
        const endMin = fim.getHours() * 60 + fim.getMinutes();

        // O agendamento deve estar totalmente dentro da janela da exceção
        if (startMin < hIni || endMin > hFim) return false;
        
        // Se cair aqui, a exceção autorizou o horário
        return true; 
      }
    }
  }

  // 2. Verificar Disponibilidade Base
  const diaSemana = WEEKDAY_IDS[inicio.getDay()];
  if (!disp.dias.includes(diaSemana)) return false;

  // Folgas legadas (YYYY-MM-DD)
  if (folgasLegacy.includes(dateKey(inicio))) return false;

  const inicioMin = inicio.getHours() * 60 + inicio.getMinutes();
  const fimMin = fim.getHours() * 60 + fim.getMinutes();
  const janelaIni = toMinutes(disp.horaInicio);
  const janelaFim = toMinutes(disp.horaFim);

  return inicioMin >= janelaIni && fimMin <= janelaFim;
}
