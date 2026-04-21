'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  salvarOnboardingEstabelecimento,
  type OnboardingEstabelecimentoInput,
  type TipoNegocio,
} from '@/lib/firestore/firestoreService';
import { DIAS_SEMANA, TIPOS_ESTABELECIMENTO } from '@/lib/establishment/constants';

function firebaseErrCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export default function OnboardingPage() {
  const { user, loading, profile, refreshProfile } = useAuth();
  const router = useRouter();
  
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoNegocio>('salao');
  const [abertura, setAbertura] = useState('09:00');
  const [fechamento, setFechamento] = useState('18:00');
  const [dias, setDias] = useState<string[]>(['seg', 'ter', 'qua', 'qui', 'sex', 'sab']);
  
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && profile?.tenantId) router.replace('/dashboard');
  }, [loading, user, profile?.tenantId, router]);

  function toggleDia(id: string) {
    setDias((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError('');
    
    const nomeTrim = nome.trim();
    if (!nomeTrim) { setError('Informe o nome do estabelecimento.'); return; }
    if (dias.length === 0) { setError('Selecione pelo menos um dia de funcionamento.'); return; }

    const payload: OnboardingEstabelecimentoInput = {
      nome: nomeTrim,
      tipo,
      horarioAbertura: abertura,
      horarioFechamento: fechamento,
      diasFuncionamento: [...dias].sort((a, b) => DIAS_SEMANA.findIndex((d) => d.id === a) - DIAS_SEMANA.findIndex((d) => d.id === b)),
      integracaoMercadoPago: false,
      integracaoPagSeguro: false,
      integracaoWhatsapp: false,
    };

    setSaving(true);
    try {
      await salvarOnboardingEstabelecimento(user.uid, payload);
      await refreshProfile();
      router.push('/dashboard');
    } catch (err: unknown) {
      const code = firebaseErrCode(err);
      if (code === 'already-exists') {
        setError('Este estabelecimento já existe.');
      } else {
        setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  return (
    <div className="sqa-page-shell" style={{ alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#F8F9FC' }}>
      
      <div style={{ width: '100%', maxWidth: '540px', padding: '1rem' }}>
        
        {/* Logo / Convidativo */}
        <div className="animate-fade-in" style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div className="sqa-sidebar-logo-icon" style={{ width: 64, height: 64, margin: '0 auto 1.5rem auto', fontSize: '1.5rem' }}>
            <Building2 size={32} />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#111827', marginBottom: '0.5rem' }}>Bem-vindo ao seu novo Painel!</h1>
          <p className="sqa-text-muted">Vamos configurar o perfil do seu negócio em menos de 1 minuto.</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="sqa-card animate-fade-in" style={{ padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
          
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            
            <div className="sqa-form-group">
              <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Qual o nome do seu negócio?</label>
              <input 
                className="sqa-input" 
                value={nome} 
                onChange={(e) => setNome(e.target.value)} 
                placeholder="Ex.: Barbearia London, Studio Bella..."
                required 
              />
            </div>

            <div className="sqa-form-group">
              <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Tipo de Estabelecimento</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem' }}>
                {TIPOS_ESTABELECIMENTO.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`sqa-btn sqa-btn-sm ${tipo === t.value ? 'sqa-btn-primary' : 'sqa-btn-ghost'}`}
                    style={{ justifyContent: 'center', fontSize: '0.75rem' }}
                    onClick={() => setTipo(t.value as any)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sqa-form-group">
              <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Dias de atendimento</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {DIAS_SEMANA.map((d) => (
                  <button 
                    key={d.id} 
                    type="button" 
                    onClick={() => toggleDia(d.id)}
                    className={`sqa-btn sqa-btn-sm ${dias.includes(d.id) ? 'sqa-btn-primary' : 'sqa-btn-ghost'}`}
                    style={{ minWidth: '42px', fontSize: '0.7rem' }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Abertura</label>
                <input type="time" className="sqa-input" value={abertura} onChange={(e) => setAbertura(e.target.value)} />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Fechamento</label>
                <input type="time" className="sqa-input" value={fechamento} onChange={(e) => setFechamento(e.target.value)} />
              </div>
            </div>

            {error && (
              <div className="sqa-form-error" style={{ margin: 0 }}>
                {error}
              </div>
            )}

            <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving} style={{ marginTop: '0.5rem', padding: '1rem', justifyContent: 'center', fontSize: '1rem', height: 'auto' }}>
              {saving ? <div className="sqa-spinner-sm" /> : <Sparkles size={20} />}
              Concluir e Começar
            </button>

          </div>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.8125rem', color: '#6B7280' }}>
          Você poderá alterar qualquer uma dessas informações mais tarde nas configurações.
        </p>
      </div>
    </div>
  );
}
