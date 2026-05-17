import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { InventoryReport } from '@/components/reports/InventoryReport';
import { TypeReport } from '@/components/reports/TypeReport';
import { StatusReport } from '@/components/reports/StatusReport';
import { useAuditLogs } from '@/hooks/useAuditLogs';
import { AuditLogDetailModal } from '@/components/AuditLogDetailModal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { History, BarChart3, ClipboardList, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export function ReportsPage() {
  const { user } = useAuth();
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const [auditSearch, setAuditSearch] = useState('');

  const { data: samples = [] } = useQuery({
    queryKey: ['samples-report'],
    queryFn: async () => {
      const { data } = await supabase.from('samples').select('*');
      return data || [];
    },
    enabled: !!user,
  });

  const { data: auditLogs = [], isLoading: auditLoading } = useAuditLogs();

  const filteredLogs = auditLogs.filter(log => 
    log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
    log.entity_type.toLowerCase().includes(auditSearch.toLowerCase()) ||
    (log.profiles?.full_name || '').toLowerCase().includes(auditSearch.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="p-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Informes y Auditoría</h1>
          <p className="text-sm text-gray-500">Visualiza el estado del inventario y el historial de cambios.</p>
        </div>

        <Tabs defaultValue="inventory" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" /> Inventario
            </TabsTrigger>
            <TabsTrigger value="audit" className="flex items-center gap-2">
              <History className="w-4 h-4" /> Auditoría
            </TabsTrigger>
          </TabsList>

          <TabsContent value="inventory" className="space-y-6">
            <InventoryReport samples={samples} />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-sm font-medium">Distribución por Tipo</CardTitle></CardHeader>
                <CardContent><TypeReport samples={samples} /></CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm font-medium">Distribución por Estado</CardTitle></CardHeader>
                <CardContent><StatusReport samples={samples} /></CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="audit">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-blue-500" /> Historial de Actividad
                </CardTitle>
                <div className="relative w-64">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input 
                    placeholder="Buscar en logs..." 
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    className="pl-9 h-9 text-sm"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-gray-500">
                        <th className="text-left p-3 font-medium">Fecha</th>
                        <th className="text-left p-3 font-medium">Usuario</th>
                        <th className="text-left p-3 font-medium">Acción</th>
                        <th className="text-left p-3 font-medium">Entidad</th>
                        <th className="w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {auditLoading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                          <tr key={i} className="animate-pulse"><td colSpan={5} className="p-4 bg-gray-50/50"></td></tr>
                        ))
                      ) : filteredLogs.length === 0 ? (
                        <tr><td colSpan={5} className="p-8 text-center text-gray-400">No se encontraron registros</td></tr>
                      ) : (
                        filteredLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                            <td className="p-3 text-gray-600">
                              {format(new Date(log.created_at), "dd MMM yyyy, HH:mm", { locale: es })}
                            </td>
                            <td className="p-3 font-medium">{log.profiles?.full_name || 'Sistema'}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                log.action === 'create' ? 'bg-green-100 text-green-700' :
                                log.action === 'update' ? 'bg-blue-100 text-blue-700' :
                                'bg-red-100 text-red-700'
                              }`}>
                                {log.action}
                              </span>
                            </td>
                            <td className="p-3 text-gray-500 capitalize">{log.entity_type}</td>
                            <td className="p-3">
                              <button 
                                onClick={() => setSelectedLog(log)}
                                className="text-blue-600 hover:underline font-medium"
                              >
                                Ver
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <AuditLogDetailModal 
          log={selectedLog} 
          open={!!selectedLog} 
          onClose={() => setSelectedLog(null)} 
        />
      </div>
    </AppLayout>
  );
}