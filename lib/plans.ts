/** 
 * Configurações de planos e limites da plataforma.
 */

export interface PlanoLimits {
  id: 'trial' | 'pro' | 'enterprise';
  label: string;
  maxProfissionais: number;
  maxUsuariosEquipe: number;
  recursos: {
    dashboardFinanceiro: boolean;
    fidelizacaoAvancada: boolean;
    whiteLabel: boolean;
  };
  preco: number; // Mensalidade
}

export const PLANOS: Record<string, PlanoLimits> = {
  trial: {
    id: 'trial',
    label: 'Trial (Gratuito)',
    maxProfissionais: 2,
    maxUsuariosEquipe: 3,
    recursos: {
      dashboardFinanceiro: true,
      fidelizacaoAvancada: false,
      whiteLabel: false
    },
    preco: 0
  },
  pro: {
    id: 'pro',
    label: 'Profissional',
    maxProfissionais: 10,
    maxUsuariosEquipe: 15,
    recursos: {
      dashboardFinanceiro: true,
      fidelizacaoAvancada: true,
      whiteLabel: false
    },
    preco: 97
  },
  enterprise: {
    id: 'enterprise',
    label: 'Enterprise',
    maxProfissionais: 999,
    maxUsuariosEquipe: 999,
    recursos: {
      dashboardFinanceiro: true,
      fidelizacaoAvancada: true,
      whiteLabel: true
    },
    preco: 297
  }
};

export const PLANO_TRIAL = PLANOS.trial;

export function getPlano(id: string = 'trial'): PlanoLimits {
  return PLANOS[id] || PLANOS.trial;
}
