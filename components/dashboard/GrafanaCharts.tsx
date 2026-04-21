'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import type { ContaFinanceira } from '@/lib/firestore/firestoreService';

interface Props {
  data: ContaFinanceira[];
}

export default function GrafanaCharts({ data }: Props) {
  const chartData = useMemo(() => {
    const daily: Record<string, { dia: string; receita: number; despesa: number }> = {};
    
    // Pegar os últimos 7 dias para o gráfico de barras
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      daily[key] = { dia: key, receita: 0, despesa: 0 };
    }

    data.forEach(item => {
      const key = item.vencimento.toDate().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      if (daily[key]) {
        if (item.tipo === 'receber') daily[key].receita += item.valor;
        else daily[key].despesa += item.valor;
      }
    });

    return Object.values(daily);
  }, [data]);

  const categoriesData = useMemo(() => {
    const catMap: Record<string, number> = {};
    data.forEach(item => {
      if (item.tipo === 'receber') {
        catMap[item.categoria] = (catMap[item.categoria] || 0) + item.valor;
      }
    });
    return Object.entries(catMap).map(([name, value]) => ({ name, value }));
  }, [data]);

  const COLORS = ['#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#3B82F6'];

  return (
    <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginTop: '0' }}>
      {/* Gráfico de Finanças nos últimos 7 dias */}
      <div className="sqa-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
        <h3 style={{ color: '#111827', fontSize: '0.875rem', fontWeight: 700, marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Fluxo de Caixa (7 dias)</h3>
        <div style={{ flex: 1, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
              <XAxis dataKey="dia" stroke="#6B7280" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#6B7280" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `R$${v}`} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #E5E7EB', borderRadius: '10px', color: '#111827', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}
                itemStyle={{ color: '#374151' }}
                labelStyle={{ fontWeight: 700, color: '#111827' }}
              />
              <Bar dataKey="receita" fill="#8B5CF6" radius={[4, 4, 0, 0]} name="Faturamento" />
              <Bar dataKey="despesa" fill="#EC4899" radius={[4, 4, 0, 0]} name="Custos/Comissão" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Distribuição por Categoria */}
      <div className="sqa-card" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
        <h3 style={{ color: '#111827', fontSize: '0.875rem', fontWeight: 700, marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Receita por Categoria</h3>
        <div style={{ flex: 1, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categoriesData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
                nameKey="name"
              >
                {categoriesData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                 contentStyle={{ backgroundColor: '#fff', border: '1px solid #E5E7EB', borderRadius: '10px', color: '#111827', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}
                 itemStyle={{ color: '#374151' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', fontSize: '0.75rem' }}>
          {categoriesData.map((c, i) => (
            <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS[i % COLORS.length] }} />
              <span style={{ color: '#374151', fontWeight: 600 }}>{c.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
