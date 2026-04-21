'use client';

import { FormEvent, useEffect, useState } from 'react';
import type { DocumentData } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { Settings, Save, Clock, Plug, Brain, Store, CheckCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { linkGoogleAccount, userHasGoogleLinked } from '@/lib/auth/authService';
import {
  buscarTenant,
  buscarConfiguracoes,
  atualizarEstabelecimento,
} from '@/lib/firestore/firestoreService';

const DIAS_SEMANA = [
  { label: 'Dom', val: 'dom' },
  { label: 'Seg', val: 'seg' },
  { label: 'Ter', val: 'ter' },
  { label: 'Qua', val: 'qua' },
  { label: 'Qui', val: 'qui' },
  { label: 'Sex', val: 'sex' },
  { label: 'Sáb', val: 'sab' },
];

export default function ConfiguracoesPage() {
  const { user, loading, profile, refreshProfile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;

  const [loadData, setLoadData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<'salao' | 'barbearia' | 'nail' | 'outro'>('barbearia');
  const [horarioAbertura, setHorarioAbertura] = useState('09:00');
  const [horarioFechamento, setHorarioFechamento] = useState('18:00');
  const [diasSelecionados, setDiasSelecionados] = useState<string[]>(['seg', 'ter', 'qua', 'qui', 'sex', 'sab']);
  const [intMP, setIntMP] = useState(false);
  const [intPS, setIntPS] = useState(false);
  const [intWS, setIntWS] = useState(false);
  const [iaHabilitada, setIaHabilitada] = useState(false);
  const [iaProvider, setIaProvider] = useState<'openai' | 'gemini' | 'custom'>('openai');
  const [iaApiKey, setIaApiKey] = useState('');
  const [iaBaseUrl, setIaBaseUrl] = useState('');
  const [iaModel, setIaModel] = useState('');
  const [mpPublicKey, setMpPublicKey] = useState('');
  const [mpAccessToken, setMpAccessToken] = useState('');
  const [psEmail, setPsEmail] = useState('');
  const [psToken, setPsToken] = useState('');
  const [linkGoogleBusy, setLinkGoogleBusy] = useState(false);
  const [linkGoogleMsg, setLinkGoogleMsg] = useState('');

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [loading, user, tenantId, router]);

  useEffect(() => {
    if (!tenantId) return;
    async function fetchData() {
      try {
        const t = await buscarTenant(tenantId!);
        if (t) { setNome(t.nome); setTipo(t.tipo); }
        const c = (await buscarConfiguracoes(tenantId!)) as DocumentData | null;
        if (c?.horarioFuncionamento) {
          setHorarioAbertura(c.horarioFuncionamento.abertura || '09:00');
          setHorarioFechamento(c.horarioFuncionamento.fechamento || '18:00');
          setDiasSelecionados(c.horarioFuncionamento.dias || []);
        }
        if (c?.integracoes) {
          setIntMP(c.integracoes.mercadoPago || false);
          setIntPS(c.integracoes.pagSeguro || false);
          setIntWS(c.integracoes.whatsapp || false);
          setMpPublicKey(c.integracoes.mpPublicKey || '');
          setMpAccessToken(c.integracoes.mpAccessToken || '');
          setPsEmail(c.integracoes.psEmail || '');
          setPsToken(c.integracoes.psToken || '');
        }
        if (c?.ia) {
          setIaHabilitada(c.ia.habilitada || false);
          setIaProvider(c.ia.provider || 'openai');
          setIaApiKey(c.ia.apiKey || '');
          setIaBaseUrl(c.ia.baseUrl || '');
          setIaModel(c.ia.model || '');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadData(false);
      }
    }
    void fetchData();
  }, [tenantId]);

  const toggleDia = (dia: string) =>
    setDiasSelecionados((prev) => prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia]);

  async function handleLinkGoogle() {
    if (!user) return;
    setLinkGoogleBusy(true);
    setLinkGoogleMsg('');
    try {
      await linkGoogleAccount();
      await user.reload();
      await refreshProfile();
      setLinkGoogleMsg('Google vinculado com sucesso. Você pode entrar com e-mail/senha ou Google.');
    } catch (err: unknown) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
      if (code === 'auth/credential-already-in-use') {
        setLinkGoogleMsg('Esta conta Google já está vinculada a outro usuário.');
      } else if (code === 'auth/provider-already-linked') {
        setLinkGoogleMsg('Google já está vinculado a esta conta.');
      } else {
        setLinkGoogleMsg(err instanceof Error ? err.message : 'Não foi possível vincular o Google.');
      }
    } finally {
      setLinkGoogleBusy(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!tenantId || profile?.papel !== 'owner') return;
    if (!nome.trim()) { setError('O nome do estabelecimento é obrigatório.'); return; }
    if (diasSelecionados.length === 0) { setError('Selecione pelo menos um dia de funcionamento.'); return; }

    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      await atualizarEstabelecimento(tenantId, user!.uid, {
        nome, tipo, horarioAbertura, horarioFechamento, diasFuncionamento: diasSelecionados,
        integracaoMercadoPago: intMP, integracaoPagSeguro: intPS, integracaoWhatsapp: intWS,
        iaHabilitada, iaProvider, iaApiKey, iaBaseUrl, iaModel, mpPublicKey, mpAccessToken, psEmail, psToken,
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar configurações.');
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

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.25rem 1.5rem' }}>
        <div className="sqa-page-header-left">
          <div className="sqa-sidebar-logo-icon" style={{ width: 42, height: 42 }}>
            <Settings size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#111827', margin: 0 }}>Configurações</h1>
            <p className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>
              Personalize o perfil do seu negócio, horários e integrações avançadas.
            </p>
          </div>
        </div>
      </div>

      {user && (
        <div className="sqa-card animate-fade-in">
          <div className="sqa-card-header" style={{ marginBottom: '0.75rem' }}>
            <h2 className="sqa-card-title"><ShieldCheck size={18} className="sqa-text-primary" /> Conta e login</h2>
          </div>
          <p className="sqa-text-muted" style={{ fontSize: '0.8125rem', marginBottom: '1rem' }}>
            Vincule o Google à mesma conta do e-mail para alternar entre os métodos de entrada e evitar conflito de credenciais.
          </p>
          {userHasGoogleLinked(user) ? (
            <div className="sqa-status sqa-status-pago" style={{ width: 'fit-content' }}>Google já vinculado</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
              <button type="button" className="sqa-btn sqa-btn-primary" disabled={linkGoogleBusy} onClick={() => void handleLinkGoogle()}>
                {linkGoogleBusy ? 'Vinculando…' : 'Vincular conta Google'}
              </button>
            </div>
          )}
          {linkGoogleMsg && (
            <p className="sqa-text-muted" style={{ fontSize: '0.8125rem', marginTop: '0.75rem', color: linkGoogleMsg.includes('sucesso') ? '#059669' : '#B91C1C' }}>
              {linkGoogleMsg}
            </p>
          )}
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))' }}>

        {/* Informações Básicas */}
        <div className="sqa-card animate-fade-in">
          <div className="sqa-card-header">
            <h2 className="sqa-card-title"><Store size={18} className="sqa-text-primary" /> Perfil do Negócio</h2>
          </div>
          <div className="sqa-form-group">
            <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Nome do Estabelecimento *</label>
            <input className="sqa-input" value={nome} onChange={(e) => setNome(e.target.value)} required />
          </div>
          <div className="sqa-form-group">
            <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Tipo de Atividade</label>
            <select
              className="sqa-input"
              value={tipo}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'barbearia' || v === 'salao' || v === 'nail' || v === 'outro') setTipo(v);
              }}
            >
              <option value="barbearia">Barbearia</option>
              <option value="salao">Salão de Beleza</option>
              <option value="nail">Designer de Unhas / Manicure</option>
              <option value="outro">Outros serviços de estética</option>
            </select>
          </div>
        </div>

        {/* Horários */}
        <div className="sqa-card animate-fade-in">
          <div className="sqa-card-header">
            <h2 className="sqa-card-title"><Clock size={18} className="sqa-text-primary" /> Horário de Funcionamento</h2>
          </div>
          <div className="sqa-form-group">
            <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Dias da Semana</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.25rem' }}>
              {DIAS_SEMANA.map(d => {
                const ativo = diasSelecionados.includes(d.val);
                return (
                  <button key={d.val} type="button" className={`sqa-btn sqa-btn-sm ${ativo ? 'sqa-btn-primary' : 'sqa-btn-ghost'}`} onClick={() => toggleDia(d.val)} style={{ minWidth: '45px', fontSize: '0.7rem' }}>
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="sqa-form-group">
              <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Abertura</label>
              <input type="time" className="sqa-input" value={horarioAbertura} onChange={(e) => setHorarioAbertura(e.target.value)} />
            </div>
            <div className="sqa-form-group">
              <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Fechamento</label>
              <input type="time" className="sqa-input" value={horarioFechamento} onChange={(e) => setHorarioFechamento(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Integrações */}
        <div className="sqa-card animate-fade-in" style={{ gridColumn: '1 / -1' }}>
          <div className="sqa-card-header">
            <h2 className="sqa-card-title"><Plug size={18} className="sqa-text-primary" /> Canais & Integrações</h2>
          </div>
          <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>

            <div style={{ padding: '1rem', border: '1px solid var(--color-gray-100)', borderRadius: '12px', background: intWS ? '#F5F3FF' : '#fff' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={intWS} onChange={(e) => setIntWS(e.target.checked)} className="sqa-checkbox" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>WhatsApp Notificações</div>
                  <div className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Envio automático de lembretes.</div>
                </div>
              </label>
            </div>

            <div style={{ padding: '1rem', border: '1px solid var(--color-gray-100)', borderRadius: '12px', background: intMP ? '#F5F3FF' : '#fff' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={intMP} onChange={(e) => setIntMP(e.target.checked)} className="sqa-checkbox" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>Mercado Pago</div>
                  <div className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Aceite cartões e Pix no Checkout.</div>
                </div>
              </label>
              {intMP && (
                <div style={{ marginTop: '1rem', display: 'grid', gap: '0.75rem' }}>
                  <input className="sqa-input" placeholder="Public Key" value={mpPublicKey} onChange={(e) => setMpPublicKey(e.target.value)} style={{ fontSize: '0.75rem' }} />
                  <input className="sqa-input" type="password" placeholder="Access Token" value={mpAccessToken} onChange={(e) => setMpAccessToken(e.target.value)} style={{ fontSize: '0.75rem' }} />
                </div>
              )}
            </div>

            <div className="sqa-card" style={{ padding: '1rem', margin: 0, background: 'linear-gradient(135deg, #4F46E5, #7C3AED)', border: 'none', color: '#fff' }}>
              <h3 style={{ fontSize: '0.875rem', fontWeight: 800, margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Brain size={18} /> IA Inteligente (Beta)
              </h3>
              <p style={{ fontSize: '0.7rem', opacity: 0.9 }}>Economize tempo com preenchimento automático e sugestões de horários baseadas no perfil do cliente.</p>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.75rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={iaHabilitada} onChange={(e) => setIaHabilitada(e.target.checked)} />
                <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Habilitar Inteligência Artificial</span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem' }}>
          <div>
            {error && <div className="sqa-form-error"><CheckCircle size={16} /> {error}</div>}
            {success && <div style={{ color: '#059669', fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}><CheckCircle size={18} /> Configurações salvas.</div>}
          </div>
          <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving} style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem' }}>
            {saving ? <div className="sqa-spinner-sm" /> : <Save size={18} />}
            Salvar Alterações
          </button>
        </div>
      </form>
    </div>
  );
}
