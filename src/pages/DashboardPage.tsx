import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Snowflake, Package2, FlaskConical, TrendingUp, ArrowRight } from 'lucide-react';

const TYPE_COLORS: Record<string, string> = {
  blood: '#ef4444', serum: '#f97316', plasma: '#eab308', tissue: '#22c55e',
  dna: '#06b6d4', rna: '#3b82f6', urine: '#8b5cf6', csf: '#ec4899',
  saliva: '#14b8a6', protein: '#f59e0b', other: '#6b7280',
};

const STATUS_COLORS: Record<string, string> = {
  active: '#22c55e', used: '#f59e0b', discarded: '#ef4444',
  archived: '#9ca3af', contaminated: '#dc2626',
};

export function DashboardPage() {
  const { user } = useAuth();
  
  const statsQuery = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const [freezersRes, boxesRes, samplesRes] = await Promise.all([
        supabase.from('freezers').select('id', { count: 'exact', head: true }),
        supabase.from('boxes').select('id', { count: 'exact', head: true }),
        supabase.from('samples').select('id, status, sample_type'),
      ]);
      const sampleData = (samplesRes.data || []) as Array<{ id: string; status: string; sample_type: string }>;
      const byType: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      sampleData.forEach((s) => {
        byType[s.sample_type] = (byType[s.sample_type] || 0) + 1;
        byStatus[s.status] = (byStatus[s.status] || 0) + 1;
      });
      return {
        totalFreezers: freezersRes.count || 0,
        totalBoxes: boxesRes.count || 0,
        totalSamples: sampleData.length,
        byType: Object.entries(byType).map(([name, value]) => ({ name, value })),
        byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      };
    },
    enabled: !!user,
  });

  return (
    <AppLayout>
      <div className="p-8 space-y-6">
        <h2 className="text-2xl font-bold text-gray-900">Resumen del Laboratorio</h2>
        
        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 border rounded-lg bg-blue-50">
            <h3 className="font-medium">Freezers: {statsQuery.data?.totalFreezers}</h3>
          </div>
          <div className="p-4 border rounded-lg bg-cyan-50">
            <h3 className="font-medium">Cajas: {statsQuery.data?.totalBoxes}</h3>
          </div>
          <div className="p-4 border rounded-lg bg-green-50">
            <h3 className="font-medium">Muestras: {statsQuery.data?.totalSamples}</h3>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border">
            <h3 className="font-semibold mb-4">Muestras por tipo</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={statsQuery.data?.byType || []}>
                <Bar dataKey="value">
                  {statsQuery.data?.byType.map((e) => <Cell key={e.name} fill={TYPE_COLORS[e.name] || '#6b7280'} />)}
                </Bar>
                <XAxis dataKey="name" />
                <Tooltip />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white p-6 rounded-xl border">
            <h3 className="font-semibold mb-4">Estado de muestras</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={statsQuery.data?.byStatus || []} dataKey="value" nameKey="name">
                  {statsQuery.data?.byStatus.map((e) => <Cell key={e.name} fill={STATUS_COLORS[e.name] || '#6b7280'} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}