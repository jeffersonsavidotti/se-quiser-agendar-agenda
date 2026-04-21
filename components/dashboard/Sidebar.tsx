'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, CalendarDays, Users, UserRound, Scissors,
  Wallet, Building2, Gift, Trophy, Sparkles, Settings, LogOut,
  ShieldCheck, ChevronRight, X, Scissors as ScissorsIcon, UsersRound, Shield,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { logout } from '@/lib/auth/authService';
import { useSidebar } from './SidebarContext';

interface NavItem { href: string; label: string; icon: React.ReactNode }

const navMain: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} strokeWidth={2} /> },
  { href: '/dashboard/agendamentos', label: 'Agendamentos', icon: <CalendarDays size={18} strokeWidth={2} /> },
  { href: '/dashboard/clientes', label: 'Clientes', icon: <Users size={18} strokeWidth={2} /> },
  { href: '/dashboard/profissionais', label: 'Profissionais', icon: <UserRound size={18} strokeWidth={2} /> },
  { href: '/dashboard/servicos', label: 'Serviços', icon: <Scissors size={18} strokeWidth={2} /> },
];

const navGestao: NavItem[] = [
  { href: '/dashboard/equipe', label: 'Equipe', icon: <UsersRound size={18} strokeWidth={2} /> },
];

const navFinanceiro: NavItem[] = [
  { href: '/dashboard/financeiro', label: 'Financeiro', icon: <Wallet size={18} /> },
  { href: '/dashboard/faturamento', label: 'Faturamento', icon: <Building2 size={18} /> },
  { href: '/dashboard/pacotes', label: 'Pacotes', icon: <Gift size={18} /> },
  { href: '/dashboard/fidelizacao', label: 'Fidelização', icon: <Trophy size={18} /> },
];

const navMarketing: NavItem[] = [
  { href: '/dashboard/marketing', label: 'Marketing IA', icon: <Sparkles size={18} /> },
  { href: '/dashboard/planos', label: 'Planos', icon: <ShieldCheck size={18} /> },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile } = useAuth();
  const { isOpen, close } = useSidebar();

  const isOwnerOrAdmin = profile?.papel === 'owner' || profile?.papel === 'admin';
  const isSuperAdmin = profile?.papel === 'superAdmin';
  const isNotProfissional = profile?.papel !== 'profissional';

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const handleNavClick = () => {
    // Fechar sidebar no mobile ao clicar em um link
    if (window.innerWidth < 768) close();
  };

  return (
    <>
      {/* Overlay mobile */}
      {isOpen && (
        <div className="sqa-sidebar-overlay" onClick={close} aria-hidden="true" />
      )}

      <aside className={`sqa-sidebar${isOpen ? ' open' : ''}`}>
        {/* Botão fechar (mobile) */}
        <button className="sqa-sidebar-close-btn" onClick={close} aria-label="Fechar menu">
          <X size={20} />
        </button>

        {/* Logo */}
        <div className="sqa-sidebar-logo">
          <div className="sqa-sidebar-logo-icon">
            <ScissorsIcon size={20} strokeWidth={2.5} />
          </div>
          <span className="sqa-sidebar-logo-text" aria-label="Se Quiser Agendar">
            <span className="sqa-sidebar-logo-muted">Se Quiser</span>
            <span className="sqa-sidebar-logo-accent">Agendar</span>
          </span>
        </div>

        {/* Nav principal */}
        <div className="sqa-sidebar-section">
          <nav className="sqa-sidebar-nav">
            {navMain.map((item) => {
              if (!isNotProfissional && item.href !== '/dashboard' && item.href !== '/dashboard/agendamentos') return null;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sqa-nav-item ${isActive(item.href) ? 'active' : ''}`}
                  onClick={handleNavClick}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {isActive(item.href) && <ChevronRight size={14} className="sqa-nav-chevron" />}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Gestão (equipe) */}
        {isOwnerOrAdmin && (
          <div className="sqa-sidebar-section">
            <p className="sqa-sidebar-group-label">Gestão</p>
            <nav className="sqa-sidebar-nav">
              {navGestao.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sqa-nav-item ${isActive(item.href) ? 'active' : ''}`}
                  onClick={handleNavClick}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {isActive(item.href) && <ChevronRight size={14} className="sqa-nav-chevron" />}
                </Link>
              ))}
            </nav>
          </div>
        )}

        {/* Nav financeiro */}
        {isOwnerOrAdmin && (
          <div className="sqa-sidebar-section">
            <p className="sqa-sidebar-group-label">Financeiro</p>
            <nav className="sqa-sidebar-nav">
              {navFinanceiro.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sqa-nav-item ${isActive(item.href) ? 'active' : ''}`}
                  onClick={handleNavClick}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {isActive(item.href) && <ChevronRight size={14} className="sqa-nav-chevron" />}
                </Link>
              ))}
            </nav>
          </div>
        )}

        {/* Nav marketing */}
        {isOwnerOrAdmin && (
          <div className="sqa-sidebar-section">
            <p className="sqa-sidebar-group-label">Crescimento</p>
            <nav className="sqa-sidebar-nav">
              {navMarketing.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sqa-nav-item ${isActive(item.href) ? 'active' : ''}`}
                  onClick={handleNavClick}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {isActive(item.href) && <ChevronRight size={14} className="sqa-nav-chevron" />}
                </Link>
              ))}
            </nav>
          </div>
        )}

        {isSuperAdmin && (
          <div className="sqa-sidebar-section">
            <p className="sqa-sidebar-group-label">Plataforma</p>
            <nav className="sqa-sidebar-nav">
              <Link
                href="/dashboard/admin"
                className={`sqa-nav-item ${isActive('/dashboard/admin') ? 'active' : ''}`}
                onClick={handleNavClick}
              >
                <Shield size={18} strokeWidth={2} />
                <span>Admin</span>
                {isActive('/dashboard/admin') && <ChevronRight size={14} className="sqa-nav-chevron" />}
              </Link>
            </nav>
          </div>
        )}

        {/* Rodapé fixo */}
        <div className="sqa-sidebar-footer">
          <Link
            href="/dashboard/configuracoes"
            className={`sqa-nav-item ${isActive('/dashboard/configuracoes') ? 'active' : ''}`}
            onClick={handleNavClick}
          >
            <Settings size={18} strokeWidth={2} />
            <span>Configurações</span>
          </Link>
          <button type="button" className="sqa-nav-item sqa-nav-logout" onClick={() => void handleLogout()}>
            <LogOut size={18} strokeWidth={2} />
            <span>Sair</span>
          </button>
        </div>
      </aside>
    </>
  );
}
