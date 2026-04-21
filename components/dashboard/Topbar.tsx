'use client';

import { Bell, Search, Menu, ChevronDown, Globe } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { useSidebar } from './SidebarContext';

export default function Topbar() {
  const { user, profile } = useAuth();
  const { toggle } = useSidebar();

  const initials = (user?.displayName || user?.email || 'U')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const papel: Record<string, string> = {
    owner: 'Proprietário',
    admin: 'Administrador',
    profissional: 'Profissional',
    recepcionista: 'Recepção',
    superAdmin: 'Super admin',
    cliente: 'Cliente',
  };

  return (
    <header className="sqa-topbar">
      <button
        type="button"
        className="sqa-topbar-menu-btn"
        onClick={toggle}
        aria-label="Abrir menu"
      >
        <Menu size={20} strokeWidth={2} />
      </button>

      <div className="sqa-topbar-center">
        <div className="sqa-topbar-search">
          <Search size={18} className="sqa-topbar-search-icon" strokeWidth={2} />
          <input
            type="search"
            placeholder="Buscar agendamentos, clientes..."
            className="sqa-topbar-search-input"
            aria-label="Buscar no painel"
          />
        </div>
      </div>

      <div className="sqa-topbar-actions">
        <button type="button" className="sqa-topbar-lang" aria-label="Idioma: Português">
          <Globe size={18} strokeWidth={2} />
          <span>PT-BR</span>
          <ChevronDown size={14} className="sqa-topbar-lang-chevron" />
        </button>

        <button type="button" className="sqa-topbar-icon-btn" aria-label="Notificações">
          <Bell size={20} strokeWidth={2} />
          <span className="sqa-topbar-badge">6</span>
        </button>

        <div className="sqa-topbar-user">
          <div className="sqa-topbar-avatar">
            {user?.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.photoURL} alt="" />
            ) : (
              <span>{initials}</span>
            )}
          </div>
          <div className="sqa-topbar-user-info">
            <span className="sqa-topbar-user-name">
              {user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Usuário'}
            </span>
            <span className="sqa-topbar-user-role">
              {papel[profile?.papel ?? ''] ?? 'Usuário'}
            </span>
          </div>
          <ChevronDown size={16} className="sqa-topbar-user-chevron" aria-hidden />
        </div>
      </div>
    </header>
  );
}
