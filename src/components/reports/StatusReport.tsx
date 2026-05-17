import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import type { Sample } from '@/types';

const STATUS_COLORS: Record<string, string> = {
  active: '#22c55e', used: '#f59e0b', discarded: '#ef4444',
  archived: '#9ca3af', contaminated: '#dc2626',
};

export function StatusReport({ samples }: { samples: Sample[] }) {
  const data = Object.entries(samples.reduce((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>)).map(([name, value]) => ({ name, value }));

  return (
    <div className="h-[300px] w-full bg-white p-4 rounded-xl border">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
            {data.map((entry) => <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#6b7280'} />)}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}