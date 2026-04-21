import type { TipoNegocio } from '@/lib/firestore/firestoreService';

export const TIPOS_ESTABELECIMENTO: { value: TipoNegocio; label: string }[] = [
  { value: 'salao', label: 'Salão de beleza' },
  { value: 'barbearia', label: 'Barbearia' },
  { value: 'nail', label: 'Nail studio' },
  { value: 'outro', label: 'Outro' },
];

export const DIAS_SEMANA: { id: string; label: string }[] = [
  { id: 'seg', label: 'Seg' },
  { id: 'ter', label: 'Ter' },
  { id: 'qua', label: 'Qua' },
  { id: 'qui', label: 'Qui' },
  { id: 'sex', label: 'Sex' },
  { id: 'sab', label: 'Sáb' },
  { id: 'dom', label: 'Dom' },
];
