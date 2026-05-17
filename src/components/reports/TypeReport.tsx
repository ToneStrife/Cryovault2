import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import type { Sample } from '@/types';

const TYPE_COLORS: Record<string, string> = {
  blood: '#ef4444', serum: '#f97316', plasma: '#eab308', tissue: '#22c55e',
  dna: '#06b6d4', rna: '#3b82f6', urine: '#8b5cf6', csf: '#ec4899',
  saliva: '#14b8a6', protein: '#f59e0b', other: '#6b7280',
};

export function TypeReport({ samples }: { samples: Sample[] }) {
  const data = Object.entries(samples.reduce((acc, s) => {
    acc[s.sample_type] = (acc[s.sample_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>)).map(([name, value]) => ({ name, value }));

  return (
    <div className="h-[300px] w-full bg-white p-4 rounded-xl border">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <XAxis dataKey="name" fontSize={12} />
          <YAxis fontSize={12} />
          <Tooltip />
          <Bar dataKey="value">
            {data.map((entry) => <Cell key={entry.name} fill={TYPE_COLORS[entry.name] || '#6b7280'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}