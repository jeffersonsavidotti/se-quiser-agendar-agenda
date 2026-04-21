'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ShieldCheck, 
  Building2, 
  Users, 
  Activity, 
  Search, 
  MoreHorizontal, 
  AlertCircle,
  ExternalLink,
  Ban,
  CheckCircle2,
  TrendingUp,
  LayoutGrid
} from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { 
  listarTodosTenants, 
  listarTodosUsuarios, 
  alterarStatusTenant,
  type TenantConfig,
  type UserSnapshot 
} from '@/lib/firestore/firestoreService';

export default function SuperAdminPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  
  const [tenants, setTenants] = useState<TenantConfig[]>([]);
  const [usuarios, setUsuarios] = useState<UserSnapshot[]>([]);
  const [view, setView] = useState<'tenants' | 'users'>('tenants');
  const [loadData, setLoadData] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Segurança: apenas superAdmin acessa
  useEffect(() => {
    if (!loading && (!user || profile?.papel !== 'superAdmin')) {
      router.replace('/dashboard');
    }
  }, [loading, user, profile, router]);

  useEffect(() => {
    if (profile?.papel === 'superAdmin') {
      carregarDados();
    }
  }, [profile]);

  async function carregarDados() {
    try {
      setLoadData(true);
      const [t, u] = await Promise.all([
        listarTodosTenants(),
        listarTodosUsuarios()
      ]);
      setTenants(t);
      setUsuarios(u);
    } catch (error) {
      console.error('Erro admin:', error);
    } finally {
      setLoadData(false);
    }
  }

  async function handleStatus(tenantId: string, status: TenantConfig['status']) {
    if (!confirm(`Deseja alterar o status para ${status}?`)) return;
    try {
      await alterarStatusTenant(tenantId, status);
      await carregarDados();
    } catch (error) {
      alert('Erro ao atualizar status');
    }
  }

  const filteredTenants = tenants.filter(t => 
    t.nome.toLowerCase().includes(searchTerm.toLowerCase()) || 
    t.slug.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredUsers = usuarios.filter(u => 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.nome?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading || profile?.papel !== 'superAdmin') return null;

  return (
    <div className="space-y-6">
      {/* Header com Glassmorphism */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/50 backdrop-blur-md p-6 rounded-2xl border border-white shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 mb-1">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Painel da Plataforma</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Super Admin</h1>
          <p className="text-slate-500 text-sm">Visão geral de todos os estabelecimentos e usuários.</p>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setView('tenants')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              view === 'tenants' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Tenants
          </button>
          <button
            onClick={() => setView('users')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              view === 'users' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Usuários
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-6 rounded-2xl text-white shadow-lg shadow-indigo-200">
          <div className="flex justify-between items-start mb-4">
            <Building2 className="w-8 h-8 opacity-80" />
            <TrendingUp className="w-5 h-5 opacity-60" />
          </div>
          <div className="text-3xl font-bold mb-1">{tenants.length}</div>
          <div className="text-indigo-100 text-sm font-medium">Estabelecimentos totais</div>
        </div>
        
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <Users className="w-8 h-8 text-slate-400" />
            <div className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">+12%</div>
          </div>
          <div className="text-3xl font-bold text-slate-900 mb-1">{usuarios.length}</div>
          <div className="text-slate-500 text-sm font-medium">Usuários registrados</div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <Activity className="w-8 h-8 text-slate-400" />
            <div className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full">Ativo</div>
          </div>
          <div className="text-3xl font-bold text-slate-900 mb-1">
            {tenants.filter(t => t.status === 'ativo').length}
          </div>
          <div className="text-slate-500 text-sm font-medium">Tenants ativos</div>
        </div>
      </div>

      {/* Busca e Lista */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-3">
          <Search className="w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder={`Buscar ${view === 'tenants' ? 'estabelecimento ou slug' : 'nome ou e-mail'}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 bg-transparent border-none outline-none text-slate-700 text-sm"
          />
        </div>

        <div className="overflow-x-auto">
          {view === 'tenants' ? (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/50 text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Estabelecimento</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Slug / ID</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Status</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Plano</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px] text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTenants.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{t.nome}</p>
                          <p className="text-xs text-slate-400">Criado em: {t.criadoEm?.toDate().toLocaleDateString()}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded inline-block">
                        {t.slug}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">{t.id}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ring-1 ring-inset ${
                        t.status === 'ativo' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 
                        t.status === 'trial' ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20' : 
                        'bg-red-50 text-red-700 ring-red-600/20'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          t.status === 'ativo' ? 'bg-emerald-500' : 
                          t.status === 'trial' ? 'bg-indigo-500' : 'bg-red-500'
                        }`} />
                        {t.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-slate-700 font-medium capitalize">{t.planoId}</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        {t.status !== 'ativo' && (
                          <button 
                            onClick={() => handleStatus(t.id!, 'ativo')}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                            title="Ativar Tenant"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        {t.status !== 'suspenso' && (
                          <button 
                            onClick={() => handleStatus(t.id!, 'suspenso')}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Suspender Tenant"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                        <button className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition">
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/50 text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Usuário</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">ID / Tenant</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px]">Papel</th>
                  <th className="px-6 py-4 font-semibold uppercase tracking-wider text-[10px] text-right">Criado em</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                          {u.nome?.[0] || u.email[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{u.nome || 'Sem Nome'}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-[10px] text-slate-400 truncate max-w-[120px]" title={u.id}>UID: {u.id}</p>
                      <p className="text-xs font-medium text-indigo-600">Tenant: {u.tenantId || 'Solo'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                        u.papel === 'superAdmin' ? 'bg-purple-100 text-purple-700' :
                        u.papel === 'owner' ? 'bg-indigo-100 text-indigo-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {u.papel}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-slate-500">
                      {u.criadoEm?.toDate().toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        
        {loadData && (
          <div className="p-12 flex justify-center items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
          </div>
        )}
        
        {!loadData && (view === 'tenants' ? filteredTenants : filteredUsers).length === 0 && (
          <div className="p-12 text-center">
            <AlertCircle className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <p className="text-slate-500">Nenhum registro encontrado para sua busca.</p>
          </div>
        )}
      </div>
    </div>
  );
}
