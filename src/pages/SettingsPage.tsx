import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';

export function SettingsPage() {
  const { user } = useAuth();
  
  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('*');
      return data || [];
    },
    enabled: !!user,
  });

  return (
    <AppLayout>
      <div className="p-8 max-w-4xl mx-auto space-y-8">
        <h1 className="text-2xl font-bold">Configuración y Usuarios</h1>
        
        <div className="bg-white p-6 rounded-xl border">
          <h2 className="font-semibold mb-4">Usuarios del Laboratorio</h2>
          <table className="w-full text-sm">
            <tbody>
              {users.map((u: any) => (
                <tr key={u.id} className="border-b">
                  <td className="py-2">{u.full_name}</td>
                  <td className="py-2">{u.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}