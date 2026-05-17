import { useState } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { useAuditLogs } from '@/hooks/useAuditLogs';
import { AuditLogDetailModal } from '@/components/AuditLogDetailModal';
import { useSamples } from '@/hooks/useSamples';
import { InventoryReport } from '@/components/reports/InventoryReport';
import { TypeReport } from '@/components/reports/TypeReport';
import { StatusReport } from '@/components/reports/StatusReport';

export function ReportsPage() {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const { data: logs = [] } = useAuditLogs();
  const { samples = [] } = useSamples();

  const TABS = ['Inventario', 'Por tipo', 'Por estado', 'Auditoría'];

  return (
    <AppLayout>
      <div className="p-8">
        <h1 className="text-2xl font-bold mb-6">Informes</h1>
        <div className="flex gap-4 mb-6">
          {TABS.map((tab, i) => (
            <button key={tab} onClick={() => setActiveTab(i)} className={`px-4 py-2 ${activeTab === i ? 'border-b-2 border-blue-600 font-bold' : 'text-gray-500'}`}>
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 0 && <InventoryReport samples={samples} />}
        {activeTab === 1 && <TypeReport samples={samples} />}
        {activeTab === 2 && <StatusReport samples={samples} />}
        {activeTab === 3 && (
          <div className="bg-white rounded-xl shadow p-4">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-2">Fecha</th>
                  <th className="p-2">Usuario</th>
                  <th className="p-2">Acción</th>
                  <th className="p-2">Entidad</th>
                  <th className="p-2">Detalle</th>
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
      </div>
    </AppLayout>
  );
}