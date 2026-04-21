'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { 
  buscarConvite, 
  juntarEquipeComConvite,
  buscarTenant 
} from '@/lib/firestore/firestoreService';
import { Building2, Check, ShieldAlert, ArrowRight, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { use } from 'react';

export default function ClientPage({
  params,
}: {
  params: { tenantId: string; conviteId: string }
}) {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  
  const { tenantId, conviteId } = params;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [convite, setConvite] = useState<any>(null);
  const [tenantName, setTenantName] = useState('este estabelecimento');
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const c = await buscarConvite(tenantId, conviteId);
        if (!c) {
          setError('Convite não encontrado ou inválido.');
          return;
        }

        if (c.status !== 'pendente') {
          setError(`Este convite já foi ${c.status}.`);
          return;
        }

        const t = await buscarTenant(tenantId);
        if (t) setTenantName(t.nome);

        setConvite(c);
      } catch (err) {
        console.error(err);
        setError('Ocorreu um erro ao carregar os dados do convite. Pode ser restrição de acesso ou erro na plataforma.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [tenantId, conviteId]);

  async function handleAccept() {
    if (!user || !convite) return;
    setAccepting(true);
    try {
      await juntarEquipeComConvite(tenantId, conviteId, user.uid, convite.papel);
      router.push('/dashboard');
    } catch (err: any) {
      console.error(err);
      alert('Erro ao aceitar convite: ' + (err.message || 'Desconhecido'));
    } finally {
      setAccepting(false);
    }
  }

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-red-100 text-red-600 flex items-center justify-center rounded-full mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Convite Inválido</h2>
          <p className="text-slate-600">{error}</p>
          <Link 
            href="/"
            className="mt-6 inline-block w-full py-2 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition"
          >
            Voltar para o Início
          </Link>
        </div>
      </div>
    );
  }

  const isSameEmail = user && user.email === convite?.email;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-16 h-16 bg-indigo-50 text-indigo-600 flex items-center justify-center rounded-2xl mb-2">
          <Building2 className="w-8 h-8" />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-800">Você foi convidado!</h1>
          <p className="text-slate-600">
            Você recebeu um convite para fazer parte da equipe de <span className="font-semibold text-slate-800">{tenantName}</span> como <span className="capitalize font-semibold text-indigo-600">{convite?.papel}</span>.
          </p>
        </div>

        {!user ? (
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="bg-amber-50 text-amber-800 p-4 rounded-lg text-sm mb-4">
              Você precisa entrar ou criar uma conta com o e-mail <strong>{convite?.email}</strong> para aceitar este convite.
            </div>
            <Link 
              href={`/login?redirect=/convite/${tenantId}/${conviteId}`}
              className="flex items-center justify-center gap-2 w-full py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition"
            >
              Fazer Login / Criar Conta
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4 pt-4 border-t border-slate-100">
            {!isSameEmail && (
              <div className="bg-amber-50 text-amber-800 p-3 rounded-lg text-xs text-left">
                <strong>Aviso:</strong> Você está logado como {user.email}, mas o convite foi enviado para {convite?.email}. Você ainda pode aceitar, mas certifique-se de que é a conta correta.
              </div>
            )}
            
            {profile?.tenantId ? (
              <div className="bg-red-50 text-red-800 p-3 rounded-lg text-sm text-left">
                Você já faz parte de outro estabelecimento. O sistema atualmente suporta apenas uma assinatura ou participação por vez. Se deseja entrar nesta, saia da anterior ou crie uma nova conta.
              </div>
            ) : (
              <button
                onClick={handleAccept}
                disabled={accepting}
                className="flex items-center justify-center gap-2 w-full py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {accepting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <>
                    <Check className="w-5 h-5" />
                    Aceitar Convite
                  </>
                )}
              </button>
            )}
            
            <p className="text-xs text-slate-400">Logado como {user.email}</p>
          </div>
        )}
      </div>
    </div>
  );
}
