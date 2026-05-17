import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { exportToExcel } from '@/lib/export';
import { Search, Download, Edit3, ShieldAlert, Filter, CheckSquare, Square } from 'lucide-react';
import type { Sample, SampleStatus } from '@/types';

export function SamplesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  // Estados de búsqueda y filtros
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  // Estado para edición masiva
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
    return samples.filter((s) => {
      const matchesSearch = s.sample_code.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [samples, search, statusFilter]);

  const bulkMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: Partial<Sample> }) => {
      const { error } = await supabase.from('samples').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['samples'] });
      setSelected(new Set());
      setShowBulkDialog(false);
    }
  });

  return (
    <AppLayout>
      <div className="p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Gestión de Muestras</h1>
          <Button variant="outline" onClick={() => exportToExcel(filtered, 'muestras')}>
            <Download className="w-4 h-4 mr-2" /> Exportar
          </Button>
        </div>

        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
            <Input className="pl-10" placeholder="Buscar por código..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
            <Filter className="w-4 h-4 mr-2" /> Filtros
          </Button>
        </div>

        {showFilters && (
          <div className="bg-gray-50 p-4 rounded-lg mb-4 grid grid-cols-2 gap-4">
            <select className="p-2 border rounded" onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Todos los estados</option>
              <option value="active">Activo</option>
              <option value="used">Usado</option>
              <option value="discarded">Descartado</option>
            </select>
          </div>
        )}

        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 mb-4 rounded-lg flex items-center justify-between border border-blue-100">
            <span className="font-medium text-blue-900">{selected.size} seleccionadas</span>
            <Button size="sm" onClick={() => setShowBulkDialog(true)}><Edit3 className="w-4 h-4 mr-2" /> Editar masivo</Button>
          </div>
        )}

        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 w-10"><input type="checkbox" onChange={(e) => e.target.checked ? setSelected(new Set(filtered.map(s => s.id))) : setSelected(new Set())} /></th>
                <th className="p-3 text-left">Código</th>
                <th className="p-3 text-left">Estado</th>
                <th className="p-3 text-left">Proyecto</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b hover:bg-gray-50">
                  <td className="p-3"><input type="checkbox" checked={selected.has(s.id)} onChange={() => { const next = new Set(selected); next.has(s.id) ? next.delete(s.id) : next.add(s.id); setSelected(next); }} /></td>
                  <td className="p-3 font-mono font-medium">{s.sample_code}</td>
                  <td className="p-3 capitalize">{s.status}</td>
                  <td className="p-3">{s.project || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
          <DialogContent>
            <DialogHeader><DialogTitle>Editar {selected.size} muestras</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <label>Nuevo Estado</label>
              <select className="w-full p-2 border rounded" onChange={(e) => setBulkUpdates({...bulkUpdates, status: e.target.value as SampleStatus})}>
                <option value="active">Activo</option>
                <option value="used">Usado</option>
                <option value="discarded">Descartado</option>
              </select>
              <Button className="w-full" onClick={() => bulkMutation.mutate({ ids: Array.from(selected), updates: bulkUpdates })}>Confirmar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}