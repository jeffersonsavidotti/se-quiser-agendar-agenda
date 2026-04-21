'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  DollarSign,
  PlusCircle,
  Download,
  FileText,
  XCircle,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  criarContaFinanceira,
  listarContasFinanceiras,
  atualizarContaFinanceira,
  removerContaFinanceira,
  type ContaFinanceira,
} from '@/lib/firestore/firestoreService';
import GrafanaCharts from '@/components/dashboard/GrafanaCharts';

function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function toDateInput(ts?: Timestamp): string {
  if (!ts) return '';
  return ts.toDate().toISOString().slice(0, 10);
}

export default function FinanceiroPage() {
  const { user, loading, profile } = useAuth();
  const router = useRouter();
  const tenantId = profile?.tenantId;
  const [contas, setContas] = useState<ContaFinanceira[]>([]);
  const [loadData, setLoadData] = useState(true);

  const [tipo, setTipo] = useState<'pagar' | 'receber'>('receber');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState('Serviços');
  const [valor, setValor] = useState('');
  const [vencimento, setVencimento] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && user && !tenantId) router.replace('/dashboard/onboarding');
  }, [loading, user, tenantId, router]);

  useEffect(() => {
    if (!tenantId) return;
    void listarContasFinanceiras(tenantId).then((dados) => {
      setContas(dados);
      setLoadData(false);
    });
  }, [tenantId]);

  async function recarregar() {
    if (!tenantId) return;
    const dados = await listarContasFinanceiras(tenantId);
    setContas(dados);
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    const valorNum = Number(valor.replace(',', '.'));
    if (!descricao.trim() || !Number.isFinite(valorNum) || !vencimento) {
      setError('Descrição, valor e vencimento são obrigatórios.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await criarContaFinanceira(tenantId, {
        tipo,
        descricao: descricao.trim(),
        categoria: categoria.trim() || 'geral',
        valor: valorNum,
        vencimento: Timestamp.fromDate(new Date(vencimento)),
        status: 'aberto',
      });
      setDescricao(''); setValor(''); setVencimento('');
      setShowAdd(false);
      await recarregar();
    } finally {
      setSaving(false);
    }
  }

  async function marcarPago(c: ContaFinanceira) {
    if (!tenantId || !c.id) return;
    await atualizarContaFinanceira(tenantId, c.id, { status: 'pago' });
    await recarregar();
  }

  async function remover(c: ContaFinanceira) {
    if (!tenantId || !c.id) return;
    if (!confirm('Excluir este lançamento financeiro?')) return;
    await removerContaFinanceira(tenantId, c.id);
    await recarregar();
  }

  /** DRE em regime de caixa: só lançamentos com status pago. */
  const dreCaixa = useMemo(() => {
    let receita = 0;
    let despesasRelativas = 0;
    let comissoes = 0;
    for (const c of contas) {
      if (c.status !== 'pago') continue;
      if (c.tipo === 'receber') {
        receita += c.valor;
      } else {
        if (c.categoria === 'Comissão') comissoes += c.valor;
        else despesasRelativas += c.valor;
      }
    }
    return { receita, despesasRelativas, comissoes, lucro: receita - despesasRelativas - comissoes };
  }, [contas]);

  const comissoesAberto = useMemo(
    () =>
      contas
        .filter((c) => c.tipo === 'pagar' && c.categoria === 'Comissão' && c.status === 'aberto')
        .reduce((s, c) => s + c.valor, 0),
    [contas]
  );

  /**
   * Visão de competência aproximada: receita e despesas operacionais em caixa,
   * mais comissões provisionadas (abertas ou pagas) para refletir obrigação com profissionais.
   */
  const dreCompetencia = useMemo(() => {
    let receita = 0;
    let despesasOp = 0;
    let comissoes = 0;
    for (const c of contas) {
      if (c.tipo === 'receber' && c.status === 'pago') receita += c.valor;
      if (c.tipo === 'pagar' && c.status === 'pago' && c.categoria !== 'Comissão') despesasOp += c.valor;
      if (c.tipo === 'pagar' && c.categoria === 'Comissão') comissoes += c.valor;
    }
    return { receita, despesasOp, comissoes, lucro: receita - despesasOp - comissoes };
  }, [contas]);

  function exportarCsv() {
    const header = ['tipo', 'descricao', 'categoria', 'valor', 'vencimento', 'status'];
    const rows = contas.map((c) => [c.tipo, c.descricao, c.categoria, String(c.valor), toDateInput(c.vencimento), c.status]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'financeiro.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  if (loading || !user || !tenantId || loadData) {
    return (
      <div className="sqa-loading">
        <div className="sqa-spinner" />
      </div>
    );
  }

  if (profile?.papel !== 'owner' && profile?.papel !== 'admin') {
    return (
      <div className="sqa-page-shell">
        <div className="sqa-card animate-fade-in" style={{ textAlign: 'center', padding: '3rem' }}>
          <AlertCircle size={48} color="var(--color-primary-500)" style={{ margin: '0 auto 1rem' }} />
          <h2 className="sqa-card-title">Acesso Restrito</h2>
          <p className="sqa-text-muted">Apenas proprietários e administradores têm acesso ao financeiro.</p>
          <Link href="/dashboard" className="sqa-btn sqa-btn-primary" style={{ marginTop: '1.5rem', display: 'inline-flex' }}>Voltar ao Painel</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="sqa-page-header-left">
            <div className="sqa-sidebar-logo-icon" style={{ width: 44, height: 44, background: 'var(--gradient-primary)' }}>
              <Wallet size={24} color="#FFF" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#111827', margin: 0, letterSpacing: '-0.025em' }}>Financeiro</h1>
              <p className="sqa-text-muted" style={{ fontSize: '0.875rem' }}>Fluxo de caixa, DRE e comissões</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="sqa-btn sqa-btn-ghost" onClick={exportarCsv}>
              <Download size={18} /> CSV
            </button>
            <button className={`sqa-btn ${showAdd ? 'sqa-btn-ghost' : 'sqa-btn-primary'}`} onClick={() => setShowAdd(!showAdd)}>
              {showAdd ? <XCircle size={18} /> : <PlusCircle size={18} />}
              {showAdd ? 'Cancelar' : 'Lançamento'}
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="sqa-stats-grid animate-fade-in">
        <div className="sqa-stat-card">
          <div className="sqa-stat-icon" style={{ background: '#ECFDF5', color: '#10B981' }}><TrendingUp size={24} /></div>
          <div>
            <span className="sqa-stat-label">Receita (Paga)</span>
            <span className="sqa-stat-value" style={{ color: '#059669' }}>{formatBRL(dreCaixa.receita)}</span>
          </div>
        </div>
        <div className="sqa-stat-card">
          <div className="sqa-stat-icon" style={{ background: '#FEF2F2', color: '#EF4444' }}><TrendingDown size={24} /></div>
          <div>
            <span className="sqa-stat-label">Despesas</span>
            <span className="sqa-stat-value" style={{ color: '#DC2626' }}>{formatBRL(dreCaixa.despesasRelativas)}</span>
          </div>
        </div>
        <div className="sqa-stat-card">
          <div className="sqa-stat-icon" style={{ background: '#FFF7ED', color: '#F59E0B' }}><DollarSign size={24} /></div>
          <div>
            <span className="sqa-stat-label">Comissões (pagas / a pagar)</span>
            <span className="sqa-stat-value" style={{ color: '#D97706' }}>{formatBRL(dreCaixa.comissoes)}</span>
            <span className="sqa-text-muted" style={{ fontSize: '0.75rem', display: 'block', marginTop: '0.25rem' }}>
              A pagar: {formatBRL(comissoesAberto)} · Total provisão: {formatBRL(dreCompetencia.comissoes)}
            </span>
          </div>
        </div>
        <div className="sqa-stat-card" style={{ borderBottom: '3px solid var(--color-primary-500)' }}>
          <div className="sqa-stat-icon" style={{ background: 'var(--color-primary-50)', color: 'var(--color-primary-600)' }}><Wallet size={24} /></div>
          <div>
            <span className="sqa-stat-label">Lucro (caixa)</span>
            <span className="sqa-stat-value" style={{ color: dreCaixa.lucro >= 0 ? 'var(--color-primary-600)' : '#EF4444' }}>{formatBRL(dreCaixa.lucro)}</span>
          </div>
        </div>
      </div>

      <div className="sqa-card animate-fade-in" style={{ padding: '1.25rem 1.5rem' }}>
        <h3 style={{ fontSize: '0.9375rem', fontWeight: 800, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileText size={18} /> DRE resumida
        </h3>
        <p className="sqa-text-muted" style={{ fontSize: '0.8125rem', marginBottom: '1rem' }}>
          <strong>Caixa</strong>: só entradas/saídas já pagas. <strong>Competência</strong>: inclui comissões geradas ao concluir agendamento (mesmo em aberto), alinhado às comissões automáticas.
        </p>
        <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', fontSize: '0.875rem' }}>
          <div>
            <span className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Lucro (caixa)</span>
            <div style={{ fontWeight: 800, color: dreCaixa.lucro >= 0 ? '#059669' : '#DC2626' }}>{formatBRL(dreCaixa.lucro)}</div>
          </div>
          <div>
            <span className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Lucro (competência c/ comissões)</span>
            <div style={{ fontWeight: 800, color: dreCompetencia.lucro >= 0 ? 'var(--color-primary-700)' : '#DC2626' }}>{formatBRL(dreCompetencia.lucro)}</div>
          </div>
          <div>
            <span className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>Comissões provisionadas</span>
            <div style={{ fontWeight: 800, color: '#D97706' }}>{formatBRL(dreCompetencia.comissoes)}</div>
          </div>
        </div>
      </div>

      {/* Gráfico */}
      <div className="sqa-card animate-fade-in" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <TrendingUp size={18} /> Desempenho Mensal
        </h3>
        <GrafanaCharts data={contas} />
      </div>

      {/* Form de Lançamento */}
      {showAdd && (
        <div className="sqa-card animate-fade-in" style={{ background: '#FFF', border: '1px solid var(--color-primary-100)' }}>
          <form onSubmit={(e) => void handleAdd(e)}>
            <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Tipo de Fluxo</label>
                <select
                  className="sqa-input"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value === 'pagar' ? 'pagar' : 'receber')}
                >
                  <option value="receber">Entrada (Receita)</option>
                  <option value="pagar">Saída (Despesa)</option>
                </select>
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Valor (R$)</label>
                <input className="sqa-input" type="number" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" required />
              </div>
              <div className="sqa-form-group">
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Data Vencimento</label>
                <input className="sqa-input" type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} required />
              </div>
              <div className="sqa-form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Descrição do Lançamento</label>
                <input className="sqa-input" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex: Aluguel, Venda de Produto, etc" required />
              </div>
              <div className="sqa-form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="sqa-group-label" style={{ paddingLeft: 0 }}>Categoria</label>
                <input className="sqa-input" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ex: Operacional, Marketing, Pessoal" />
              </div>
            </div>
            {error && <div className="sqa-form-error" style={{ marginTop: '1rem' }}>{error}</div>}
            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button type="button" className="sqa-btn sqa-btn-ghost" onClick={() => setShowAdd(false)}>Fechar</button>
              <button type="submit" className="sqa-btn sqa-btn-primary" disabled={saving}>
                {saving ? <div className="sqa-spinner-sm" /> : <PlusCircle size={20} />}
                Salvar Lançamento
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabela de Lançamentos */}
      <div className="sqa-card animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="sqa-table-container">
          <table className="sqa-table">
            <thead>
              <tr>
                <th style={{ paddingLeft: '1.5rem' }}>Lançamento</th>
                <th>Valor</th>
                <th>Vencimento</th>
                <th>Status</th>
                <th style={{ textAlign: 'right', paddingRight: '1.5rem' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {contas.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '4rem' }}>
                    <div className="sqa-text-muted">Nenhum lançamento registrado.</div>
                  </td>
                </tr>
              ) : (
                contas.sort((a,b) => b.vencimento.seconds - a.vencimento.seconds).map((c) => (
                  <tr key={c.id}>
                    <td style={{ paddingLeft: '1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ 
                          width: 36, height: 36, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: c.tipo === 'receber' ? '#ECFDF5' : '#FEF2F2',
                          color: c.tipo === 'receber' ? '#10B981' : '#EF4444'
                        }}>
                          {c.tipo === 'receber' ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 700, color: '#111827' }}>{c.descricao}</span>
                          <span className="sqa-text-muted" style={{ fontSize: '0.75rem' }}>{c.categoria}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontWeight: 800, color: c.tipo === 'receber' ? '#059669' : '#DC2626' }}>
                        {c.tipo === 'receber' ? '+' : '-'} {formatBRL(c.valor)}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.875rem', fontWeight: 500 }} className="sqa-text-muted">
                        {toDateInput(c.vencimento)}
                      </span>
                    </td>
                    <td>
                      <div className={`sqa-status ${c.status === 'pago' ? 'sqa-status-pago' : 'sqa-status-pendente'}`}>
                        {c.status === 'pago' ? 'Confirmado' : 'Em Aberto'}
                      </div>
                    </td>
                    <td style={{ paddingRight: '1.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        {c.status !== 'pago' && (
                          <button className="sqa-btn sqa-btn-sm sqa-btn-ghost" style={{ color: 'var(--color-primary-600)' }} onClick={() => void marcarPago(c)}>Baixar</button>
                        )}
                        <button className="sqa-btn sqa-btn-icon" style={{ color: '#EF4444' }} onClick={() => void remover(c)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
