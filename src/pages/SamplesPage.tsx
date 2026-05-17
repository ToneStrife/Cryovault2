import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { exportToExcel } from '@/lib/export';
import { Search, X, CheckSquare, Square, Download, Edit3, ShieldAlert } from 'lucide-react';
import type { Sample, SampleType, SampleStatus } from '@/types';

export function SamplesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [bulkUpdates, setBulkUpdates] = useState<Partial<Sample>>({});

  const { data: samples = [], isLoading } = useQuery({
    queryKey: ['samples'],
    queryFn: async () => {
      const { data } = await supabase.from('samples').select('*').order('created_at', { ascending: false });
      return (data || []) as Sample[];
    },
    enabled: !!user,
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return samples.filter((s) => !q || s.sample_code.toLowerCase().includes(q));
  }, [samples, search]);

  const bulkMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: Partial<Sample> }) => {
      const { error } = await supabase.from('samples').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['samples'] });
      setSelected(new Set());
      setShowBulkDialog(false);
      setBulkUpdates({});
    }
  });

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((s) => s.id)));
  };

  return (
    <AppLayout>
      <div className="p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Gestión de Muestras</h1>
          <Button variant="outline" onClick={() => exportToExcel(filtered, 'muestras')}>
            <Download className="w-4 h-4 mr-2" /> Exportar
          </Button>
        </div>

        <div className="mb-4 relative flex gap-2">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <Input className="pl-10" placeholder="Filtrar por código..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 mb-4 rounded-lg flex items-center justify-between border border-blue-100">
            <span className="font-medium text-blue-900">{selected.size} muestras seleccionadas</span>
            <Button size="sm" onClick={() => setShowBulkDialog(true)}><Edit3 className="w-4 h-4 mr-2" /> Editar masivo</Button>
          </div>
        )}

        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 w-10"><button onClick={toggleAll}>{selected.size === filtered.length && filtered.length > 0 ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}</button></th>
                <th className="p-3 text-left">Código</th>
                <th className="p-3 text-left">Proyecto</th>
                <th className="p-3 text-left">Tipo</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b hover:bg-gray-50">
                  <td className="p-3"><button onClick={() => toggleSelect(s.id)}>{selected.has(s.id) ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}</button></td>
                  <td className="p-3 font-mono font-medium">{s.sample_code}</td>
                  <td className="p-3">{s.project || '—'}</td>
                  <td className="p-3 capitalize">{s.sample_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Edición masiva de {selected.size} muestras</DialogTitle></DialogHeader>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3 mb-4 text-amber-800 text-sm">
                <ShieldAlert className="w-5 h-5 mt-0.5" />
                <p>Estás a punto de modificar registros reales. Esta acción no se puede deshacer fácilmente.</p>
            </div>
            <div className="space-y-3">
                <label className="text-sm font-medium">Estado</label>
                <select className="w-full p-2 border rounded" onChange={(e) => setBulkUpdates({...bulkUpdates, status: e.target.value as SampleStatus})}>
                    <option value="">No cambiar</option>
                    <option value="active">Activo</option>
                    <option value="used">Usado</option>
                    <option value="discarded">Descartado</option>
                </select>
                <label className="text-sm font-medium">Proyecto</label>
                <Input placeholder="Nuevo nombre de proyecto" onChange={(e) => setBulkUpdates({...bulkUpdates, project: e.target.value})} />
                <Button className="w-full mt-4" onClick={() => bulkMutation.mutate({ ids: Array.from(selected), updates: bulkUpdates })}>Confirmar Cambios</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}