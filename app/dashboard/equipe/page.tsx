'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { 
  criarConvite, 
  listarConvites, 
  revogarConvite, 
  listarEquipeDoTenant,
  type Convite
} from '@/lib/firestore/firestoreService';
import { Users, MailPlus, Check, X, Copy, Trash2, Clock, Shield, UserPlus, XCircle, AlertCircle } from 'lucide-react';

export default function EquipePage() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;

  const [equipe, setEquipe] = useState<any[]>([]);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [loading, setLoading] = useState(true);

  // Form de novo convite
  const [showAdd, setShowAdd] = useState(false);
  const [emailConvite, setEmailConvite] = useState('');
  const [papelConvite, setPapelConvite] = useState<'admin' | 'profissional' | 'recepcionista'>('profissional');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
    if (!authLoading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [authLoading, user, tenantId, router]);

  useEffect(() => {
    if (tenantId) {
      carregarDados();
    }
  }, [tenantId]);

  async function carregarDados() {
    try {
      setLoading(true);
      const [equipeData, convitesData] = await Promise.all([
        listarEquipeDoTenant(tenantId!),
        listarConvites(tenantId!),
      ]);
      setEquipe(equipeData);
      setConvites(convitesData);
    } catch (err) {
      console.error('Erro ao carregar equipe:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleEnviarConvite(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    
    const email = emailConvite.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('E-mail inválido.');
      return;
    }
    
    setError('');
    setSaving(true);
    try {
      await criarConvite(tenantId, { email, papel: papelConvite });
      setEmailConvite('');
      setShowAdd(false);
      await carregarDados();
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar convite.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRevogarConvite(id: string) {
    if (!tenantId) return;
    if (!confirm('Deseja cancelar este convite?')) return;
    try {
      await revogarConvite(tenantId, id);
      await carregarDados();
    } catch (err) {
      alert('Erro ao revogar convite.');
    }
  }

  function copiarLink(id: string) {
    if (!tenantId) return;
    const link = `${window.location.origin}/convite/${tenantId}/${id}`;
    navigator.clipboard.writeText(link);
    alert('Link copiado para a área de transferência!');
  }

  if (authLoading || loading) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  const convitesPendentes = convites.filter((c) => c.status === 'pendente');

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="sqa-page-header-left">
            <div className="sqa-sidebar-logo-icon" style={{ width: 44, height: 44, background: 'var(--gradient-primary)' }}>
              <Users size={24} color="#FFF" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#111827', margin: 0, letterSpacing: '-0.025em' }}>Equipe</h1>
              <p className="sqa-text-muted" style={{ fontSize: '0.875rem' }}>Gerencie membros e permissões de acesso</p>
            </div>
          </div>

          <button className={`sqa-btn ${showAdd ? 'sqa-btn-ghost' : 'sqa-btn-primary'}`} onClick={() => setShowAdd(!showAdd)}>
            {showAdd ? <XCircle size={18} /> : <UserPlus size={18} />}
            {showAdd ? 'Cancelar' : 'Convidar Membro'}
          </button>
        </div>
      </div>

      {/* Form de Convite */}
      {showAdd && (
        <div className="sqa-card animate-fade-in">
          <div className="sqa-card-header">
            <h2 className="sqa-card-title"><MailPlus size={18} /> Novo Convite</h2>
          </div>
          <form onSubmit={handleEnviarConvite}>
            <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>E-mail do novo membro</label>
                <input 
                  className="sqa-input" 
                  type="email" 
                  value={emailConvite} 
                  onChange={(e) => setEmailConvite(e.target.value)} 
                  placeholder="exemplo@email.com" 
                  required 
                />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Função / Permissão</label>
                <select className="sqa-input" value={papelConvite} onChange={(e) => setPapelConvite(e.target.value as any)}>
                  <option value="profissional">Profissional (Gerencia apenas sua agenda)</option>
                  <option value="recepcionista">Recepcionista (Gerencia agenda de todos)</option>
                  <option value="admin">Administrador (Controle total do sistema)</option>
                </select>
              </div>
            </div>
            {error && <div className="sqa-form-error" style={{ marginTop: '1rem' }}>{error}</div>}
            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setShowAdd(false)}>Fechar</button>
              <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving}>
                {saving ? <div className="sqa-spinner-sm" /> : <Check size={18} />}
                Gerar Convite
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Convites Pendentes */}
      {convitesPendentes.length > 0 && (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={16} /> Convites Aguardando Aceite
          </h3>
          <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
            {convitesPendentes.map((c) => (
              <div key={c.id} className="sqa-card" style={{ padding: '1.25rem', border: '1px dashed #D1D5DB', background: '#F9FAFB' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#111827' }}>{c.email}</div>
                    <div className="sqa-status sqa-status-pendente" style={{ marginTop: '0.25rem', fontSize: '0.7rem' }}>{c.papel}</div>
                  </div>
                  <button className="sqa-btn-icon" onClick={() => handleRevogarConvite(c.id!)} style={{ color: '#EF4444' }}>
                    <Trash2 size={16} />
                  </button>
                </div>
                <button className="sqa-btn sqa-btn-ghost sqa-btn-sm" style={{ width: '100%', justifyContent: 'center' }} onClick={() => copiarLink(c.id!)}>
                  <Copy size={14} /> Copiar Link
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabela de Membros */}
      <div className="sqa-card animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="sqa-table-container">
          <table className="sqa-table">
            <thead>
              <tr>
                <th style={{ paddingLeft: '1.5rem' }}>Membro</th>
                <th>E-mail</th>
                <th>Permissão</th>
                <th>Status</th>
                <th style={{ textAlign: 'right', paddingRight: '1.5rem' }}>Gerenciar</th>
              </tr>
            </thead>
            <tbody>
              {equipe.map((membro) => (
                <tr key={membro.id}>
                  <td style={{ paddingLeft: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ 
                        width: 40, height: 40, borderRadius: '12px', background: 'var(--color-primary-50)', 
                        color: 'var(--color-primary-600)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800
                      }}>
                        {(membro.nome || membro.email || '?').charAt(0).toUpperCase()}
                      </div>
                      <span style={{ fontWeight: 700, color: '#111827' }}>{membro.nome || 'Pendente'}</span>
                    </div>
                  </td>
                  <td>
                    <span className="sqa-text-muted">{membro.email}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Shield size={14} className="text-indigo-400" />
                      <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#374151', textTransform: 'capitalize' }}>{membro.papel}</span>
                    </div>
                  </td>
                  <td>
                    <div className="sqa-status sqa-status-pago">Ativo</div>
                  </td>
                  <td style={{ paddingRight: '1.5rem', textAlign: 'right' }}>
                    {membro.papel !== 'owner' && (
                      <button className="sqa-btn sqa-btn-icon" style={{ marginLeft: 'auto' }}>
                        <Trash2 size={16} color="#9CA3AF" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
