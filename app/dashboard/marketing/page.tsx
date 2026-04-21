'use client';

import { useState, useEffect, useMemo } from 'react';
import { Sparkles, MessageSquare, Search, Users, Clock } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  buscarClientes,
  buscarAgendamentosPorCliente,
  type Cliente,
} from '@/lib/firestore/firestoreService';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ClienteInativo extends Cliente {
  ultimoAgendamento?: Date;
  diasInativo: number;
}

export default function MarketingPage() {
  const { tenantId } = useAuth();
  const [clientes, setClientes] = useState<ClienteInativo[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);
  const [mensagens, setMensagens] = useState<Record<string, string>>({});
  const [filtroNome, setFiltroNome] = useState('');

  useEffect(() => {
    async function load() {
      if (!tenantId) return;
      setLoading(true);
      try {
        const allClientes = await buscarClientes(tenantId);
        const inativos = await Promise.all(allClientes.map(async (c) => {
          const ags = await buscarAgendamentosPorCliente(tenantId, c.id!);
          const ultimo = ags.length > 0 ? ags[0].inicio.toDate() : c.tempoVinculo.toDate();
          const dias = Math.floor((Date.now() - ultimo.getTime()) / (1000 * 60 * 60 * 24));
          return { ...c, ultimoAgendamento: ultimo, diasInativo: dias };
        }));
        setClientes(inativos.filter(c => c.diasInativo >= 30).sort((a, b) => b.diasInativo - a.diasInativo));
      } catch (e) { console.error(e); } finally { setLoading(false); }
    }
    load();
  }, [tenantId]);

  const filteredClientes = useMemo(() =>
    clientes.filter(c => c.nome.toLowerCase().includes(filtroNome.toLowerCase())),
    [clientes, filtroNome]
  );

  const mediaDias = clientes.length > 0
    ? Math.round(clientes.reduce((acc, c) => acc + c.diasInativo, 0) / clientes.length)
    : 0;

  const gerarSugestaoIA = async (cliente: ClienteInativo) => {
    setGenerating(cliente.id!);
    try {
      const resp = await fetch('/api/ai/generate-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, clienteNome: cliente.nome, diasInativo: cliente.diasInativo }),
      });
      const data = await resp.json();
      if (data.error) { alert(data.error); return; }
      setMensagens(prev => ({ ...prev, [cliente.id!]: data.text }));
    } catch (e) {
      console.error(e);
      alert('Erro ao conectar com a IA. Verifique sua conexão.');
    } finally { setGenerating(null); }
  };

  if (loading) {
    return <div className="sqa-page-shell"><div className="sqa-loading"><div className="sqa-spinner" /></div></div>;
  }

  return (
    <div className="sqa-page-shell">
      {/* Header */}
      <div className="sqa-page-header">
        <div className="sqa-page-header-left">
          <div className="sqa-page-icon" style={{ background: 'linear-gradient(135deg,#8b5cf6,#ec4899)' }}>
            <Sparkles size={22} color="#fff" />
          </div>
          <div>
            <h1 className="sqa-page-title">Marketing com IA</h1>
            <p className="sqa-page-subtitle">Reconquiste clientes inativos com mensagens personalizadas geradas por IA</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="sqa-stats-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="sqa-stat-card">
          <div className="sqa-stat-icon" style={{ background: '#ede9fe', color: '#7c3aed' }}><Users size={20} /></div>
          <div>
            <div className="sqa-stat-label">Clientes Sumidos (+30 dias)</div>
            <div className="sqa-stat-value">{clientes.length}</div>
          </div>
        </div>
        <div className="sqa-stat-card">
          <div className="sqa-stat-icon" style={{ background: '#fce7f3', color: '#be185d' }}><Clock size={20} /></div>
          <div>
            <div className="sqa-stat-label">Média de Inatividade</div>
            <div className="sqa-stat-value">{mediaDias} dias</div>
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="sqa-card" style={{ padding: 0, overflow: 'hidden' }}>
        {/* Search */}
        <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <Search size={16} color="#94a3b8" />
          <input
            type="text"
            placeholder="Buscar por nome..."
            className="sqa-input"
            style={{ border: 'none', paddingLeft: 0, background: 'transparent', boxShadow: 'none' }}
            value={filtroNome}
            onChange={e => setFiltroNome(e.target.value)}
          />
        </div>

        <div className="sqa-table-wrapper">
          <table className="sqa-table">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Última Visita</th>
                <th>Inatividade</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredClientes.map(cliente => (
                <tr key={cliente.id}>
                  <td data-label="Cliente">
                    <div style={{ fontWeight: 600, color: '#1e293b' }}>{cliente.nome}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{cliente.telefone}</div>
                  </td>
                  <td data-label="Última Visita">
                    {cliente.ultimoAgendamento
                      ? formatDistanceToNow(cliente.ultimoAgendamento, { addSuffix: true, locale: ptBR })
                      : 'Nunca'}
                  </td>
                  <td data-label="Inatividade">
                    <span className={`sqa-badge ${cliente.diasInativo > 60 ? 'sqa-badge-danger' : 'sqa-badge-warning'}`}>
                      {cliente.diasInativo} dias
                    </span>
                  </td>
                  <td data-label="Ações" style={{ textAlign: 'right' }}>
                    {mensagens[cliente.id!] ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem' }}>
                        <div style={{
                          background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: 10,
                          fontSize: '0.8125rem', maxWidth: 320, textAlign: 'left',
                          border: '1px solid #bbf7d0', color: '#166534'
                        }}>
                          {mensagens[cliente.id!]}
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="sqa-btn sqa-btn-ghost sqa-btn-sm" onClick={() => gerarSugestaoIA(cliente)}>
                            Recriar
                          </button>
                          <a
                            href={`https://wa.me/55${cliente.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(mensagens[cliente.id!])}`}
                            target="_blank" rel="noopener noreferrer"
                            className="sqa-btn sqa-btn-primary sqa-btn-sm"
                          >
                            <MessageSquare size={14} /> WhatsApp
                          </a>
                        </div>
                      </div>
                    ) : (
                      <button
                        className="sqa-btn sqa-btn-primary sqa-btn-sm"
                        disabled={generating === cliente.id}
                        onClick={() => gerarSugestaoIA(cliente)}
                      >
                        {generating === cliente.id
                          ? <><span className="sqa-spinner-sm" /> Gerando...</>
                          : <><Sparkles size={14} /> Gerar com IA</>
                        }
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filteredClientes.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <div className="sqa-empty-state">
                      <Sparkles size={32} color="#a78bfa" />
                      <p>Parabéns! Nenhum cliente sumido encontrado. Continue assim! 🎉</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
