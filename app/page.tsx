'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  Calendar,
  LayoutGrid,
  Lock,
  Paintbrush,
  Palette,
  Rocket,
  Scissors,
  Smartphone,
  Sparkles,
  Trophy,
  Wallet,
} from 'lucide-react';

const iconProps = { size: 24, strokeWidth: 2, color: 'white' } as const;

export default function HomePage() {
  return (
    <div className="page">
      {/* Orbs de fundo */}
      <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <div style={{
          position: 'absolute', top: '-30%', left: '-15%',
          width: '800px', height: '800px',
          background: 'radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)',
          borderRadius: '50%', animation: 'float 6s ease-in-out infinite'
        }} />
        <div style={{
          position: 'absolute', bottom: '-20%', right: '-10%',
          width: '600px', height: '600px',
          background: 'radial-gradient(circle, rgba(236,72,153,0.1) 0%, transparent 70%)',
          borderRadius: '50%', animation: 'float 8s ease-in-out infinite reverse'
        }} />
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          width: '400px', height: '400px', transform: 'translate(-50%,-50%)',
          background: 'radial-gradient(circle, rgba(59,130,246,0.06) 0%, transparent 70%)',
          borderRadius: '50%'
        }} />
      </div>

      {/* Navbar */}
      <nav className="glass-dark" style={{
        position: 'sticky', top: 0, zIndex: 200,
        borderBottom: '1px solid rgba(255,255,255,0.06)'
      }}>
        <div className="container" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '1rem var(--space-8)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: '2rem', height: '2rem', color: 'var(--color-primary-300)'
            }}>
              <Scissors size={22} strokeWidth={2} aria-hidden />
            </span>
            <span style={{ fontWeight: '800', fontSize: '1.1rem', color: 'white' }}>
              Se Quiser Agendar
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <Link href="/login" className="btn btn-ghost btn-sm">Entrar</Link>
            <Link href="/cadastro" className="btn btn-primary btn-sm">Começar grátis</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="container animate-fade-in" style={{
        paddingTop: '6rem', paddingBottom: '6rem', textAlign: 'center', position: 'relative', zIndex: 1
      }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.4rem 1rem',
          background: 'rgba(139,92,246,0.15)',
          border: '1px solid rgba(139,92,246,0.3)',
          borderRadius: '9999px',
          marginBottom: '2rem',
          color: 'var(--color-primary-300)',
          fontSize: '0.8125rem', fontWeight: '600'
        }}>
          <Rocket size={16} strokeWidth={2} aria-hidden />
          Plataforma SaaS com Firebase, lançamento 2026
        </div>

        <h1 style={{
          fontSize: 'clamp(2.5rem, 6vw, 4.5rem)',
          fontWeight: '900', lineHeight: '1.1',
          color: 'white', marginBottom: '1.5rem'
        }}>
          Agendamento,{' '}
          <span className="gradient-text">fidelização</span>
          <br />e financeiro em um só lugar
        </h1>

        <p style={{
          fontSize: '1.125rem', color: 'var(--color-gray-400)',
          maxWidth: '600px', margin: '0 auto 3rem',
          lineHeight: '1.7'
        }}>
          A plataforma SaaS que conecta salões, barbearias e nail studios com seus clientes.
          Gerencie sua agenda, fidelize clientes e controle suas finanças, sem complicação.
        </p>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/cadastro" className="btn btn-primary btn-lg" style={{ minWidth: '200px', gap: '0.5rem' }}>
            <Sparkles size={18} strokeWidth={2} aria-hidden />
            Começar grátis
          </Link>
          <Link href="/login" className="btn btn-outline btn-lg" style={{ gap: '0.5rem' }}>
            Já tenho conta
            <ArrowRight size={18} strokeWidth={2} aria-hidden />
          </Link>
        </div>
      </section>

      {/* Cards de funcionalidades */}
      <section className="container" style={{ paddingBottom: '6rem', position: 'relative', zIndex: 1 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.5rem'
        }}>
          {features.map((f, i) => (
            <div key={i} className="card animate-fade-in" style={{ animationDelay: `${i * 100}ms` }}>
              <div style={{
                width: '48px', height: '48px', borderRadius: '14px',
                background: f.gradient, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                marginBottom: '1rem'
              }}>
                <f.Icon {...iconProps} aria-hidden />
              </div>
              <h3 style={{ color: 'white', fontWeight: '700', marginBottom: '0.5rem' }}>{f.title}</h3>
              <p style={{ color: 'var(--color-gray-400)', fontSize: '0.875rem', lineHeight: '1.6' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tipos de negócio */}
      <section className="container" style={{ paddingBottom: '6rem', position: 'relative', zIndex: 1 }}>
        <h2 style={{ textAlign: 'center', color: 'white', fontWeight: '800', fontSize: '2rem', marginBottom: '0.5rem' }}>
          Feito para o seu negócio
        </h2>
        <p style={{ textAlign: 'center', color: 'var(--color-gray-400)', marginBottom: '3rem' }}>
          Cada tipo de negócio tem sua própria identidade visual e funcionalidades
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          {businessTypes.map((b, i) => (
            <div key={i} className="card" style={{ textAlign: 'center', cursor: 'pointer' }}>
              <div style={{
                display: 'flex', justifyContent: 'center', marginBottom: '1rem', color: b.color
              }}>
                <b.Icon size={40} strokeWidth={1.5} aria-hidden />
              </div>
              <div style={{ color: 'white', fontWeight: '700', marginBottom: '0.25rem' }}>{b.name}</div>
              <div style={{ color: b.color, fontSize: '0.75rem', fontWeight: '600' }}>{b.theme}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <section style={{
        padding: '5rem 0', position: 'relative', zIndex: 1,
        borderTop: '1px solid rgba(255,255,255,0.05)'
      }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <h2 style={{ color: 'white', fontWeight: '800', fontSize: '2.25rem', marginBottom: '1rem' }}>
            Pronto para transformar o seu negócio?
          </h2>
          <p style={{ color: 'var(--color-gray-400)', marginBottom: '2rem' }}>
            14 dias grátis, sem cartão de crédito
          </p>
          <Link href="/cadastro" className="btn btn-primary btn-lg" style={{ gap: '0.5rem' }}>
            <Sparkles size={18} strokeWidth={2} aria-hidden />
            Criar minha conta grátis
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid rgba(255,255,255,0.05)',
        padding: '2rem 0', textAlign: 'center',
        color: 'var(--color-gray-600)', fontSize: '0.8125rem'
      }}>
        <div className="container">
          © 2026 Se Quiser Agendar · Todos os direitos reservados
        </div>
      </footer>
    </div>
  );
}

const features: {
  Icon: typeof Calendar;
  gradient: string;
  title: string;
  desc: string;
}[] = [
  {
    Icon: Calendar,
    gradient: 'linear-gradient(135deg, #7C3AED, #5B21B6)',
    title: 'Agenda inteligente',
    desc: 'Calendário visual com drag-and-drop, disponibilidade em tempo real via Firestore e lembretes automáticos.'
  },
  {
    Icon: Trophy,
    gradient: 'linear-gradient(135deg, #F59E0B, #D97706)',
    title: 'Fidelização configurável',
    desc: 'Crie seus próprios níveis, critérios e benefícios. Bronze, Prata, Ouro, do jeito que fizer sentido pro seu negócio.'
  },
  {
    Icon: Wallet,
    gradient: 'linear-gradient(135deg, #10B981, #059669)',
    title: 'Gestão financeira',
    desc: 'Contas a pagar, comissões e fluxo de caixa no mesmo lugar que a agenda. Integração com MercadoPago e PagSeguro.'
  },
  {
    Icon: Smartphone,
    gradient: 'linear-gradient(135deg, #EC4899, #BE185D)',
    title: 'PWA instalável',
    desc: 'Funciona como app nativo no Android e iOS, sem custo de publicação em stores. Notificações push via FCM.'
  },
  {
    Icon: Lock,
    gradient: 'linear-gradient(135deg, #3B82F6, #1D4ED8)',
    title: 'Multi-tenant seguro',
    desc: 'Firestore Security Rules garantem isolamento total. Seus dados são seus; nunca misturados com outros clientes.'
  },
  {
    Icon: Palette,
    gradient: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
    title: 'White-label real',
    desc: 'Subdomínio próprio ou domínio customizado. Tematização visual por tipo de negócio, sem marca visível da plataforma.'
  },
];

const businessTypes: {
  Icon: LucideIcon;
  name: string;
  theme: string;
  color: string;
}[] = [
  { Icon: Sparkles, name: 'Salão de Beleza', theme: 'Tema Rose Gold', color: '#F59E8A' },
  { Icon: Scissors, name: 'Barbearia', theme: 'Tema Dark Âmbar', color: '#F59E0B' },
  { Icon: Paintbrush, name: 'Nail Studio', theme: 'Tema Fucsia', color: '#EC4899' },
  { Icon: LayoutGrid, name: 'Outros', theme: 'Personalizável', color: '#8B5CF6' },
];
