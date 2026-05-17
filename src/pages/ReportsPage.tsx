import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { useAuditLogs } from '@/hooks/useAuditLogs';
import { AuditLogDetailModal } from '@/components/AuditLogDetailModal';

// ... resto de imports existentes ...

export function ReportsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(0);
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const { data: logs = [] } = useAuditLogs();

  // ... (código existente de queries)

  const TABS = ['Inventario', 'Por tipo', 'Por estado', 'Auditoría'];

  return (
    <AppLayout>
      {/* ... (código existente del header y cards) ... */}
      
      {/* Tab content logic updated */}
      {activeTab === 3 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2">Fecha</th>
                <th className="p-2">Usuario</th>
                <th className="p-2">Acción</th>
                <th className="p-2">Entidad</th>
                <th className="p-2">Acción</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log: any) => (
                <tr key={log.id} className="border-b">
                  <td className="p-2">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="p-2">{log.profiles?.full_name || 'Desconocido'}</td>
                  <td className="p-2 capitalize">{log.action}</td>
                  <td className="p-2">{log.entity_type}</td>
                  <td className="p-2">
                    <button onClick={() => setSelectedLog(log)} className="text-blue-600 underline">Ver</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <AuditLogDetailModal log={selectedLog} open={!!selectedLog} onClose={() => setSelectedLog(null)} />
        </div>
      )}
    </AppLayout>
  );
}