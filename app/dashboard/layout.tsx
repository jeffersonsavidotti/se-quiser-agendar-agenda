'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { sendEmailVerification } from 'firebase/auth';
import { useState } from 'react';
import { ShieldAlert, CheckCircle2 } from 'lucide-react';
import Sidebar from '@/components/dashboard/Sidebar';
import Topbar from '@/components/dashboard/Topbar';
import { SidebarProvider } from '@/components/dashboard/SidebarContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleVerify() {
    if (!user) return;
    setSending(true);
    try {
      await sendEmailVerification(user);
      setSent(true);
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/too-many-requests') {
        alert('Muitas solicitações. Tente novamente mais tarde.');
      } else {
        alert('Erro ao enviar e-mail de verificação.');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <SidebarProvider>
    <div className="sqa-dashboard-root">
      <Sidebar />

      <div className="sqa-dashboard-body">
        <Topbar />

        {/* Banner de verificação de e-mail */}
        {!loading && user && !user.emailVerified && (
          <div className="sqa-email-banner">
            <ShieldAlert size={16} />
            <span>
              Seu e-mail <strong>{user.email}</strong> ainda não foi verificado.
            </span>
            {sent ? (
              <span className="sqa-email-banner-ok">
                <CheckCircle2 size={14} /> Link enviado!
              </span>
            ) : (
              <button
                onClick={() => void handleVerify()}
                disabled={sending}
                className="sqa-email-banner-btn"
              >
                {sending ? 'Enviando...' : 'Reenviar link'}
              </button>
            )}
          </div>
        )}

        <main className="sqa-dashboard-main">
          {children}
        </main>
      </div>
    </div>
    </SidebarProvider>
  );
}
