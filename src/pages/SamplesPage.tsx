import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { exportToExcel } from '@/lib/export';
import { 
  Plus, Search, X, ChevronDown, CheckSquare, Square, Download, Trash2, Edit3 
} from 'lucide-react';
import type { Sample, SampleType, SampleStatus } from '@/types';

const STATUS_LABEL: Record<string, string> = {
  active: 'Activo', used: 'Usado', discarded: 'Descartado',
  archived: 'Archivado', contaminated: 'Contaminado',
};

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  used: 'bg-yellow-100 text-yellow-700',
  discarded: 'bg-red-100 text-red-700',
  archived: 'bg-gray-100 text-gray-600',
  contaminated: 'bg-red-900/20 text-red-800',
};

export function SamplesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [bulkActionType, setBulkActionType] = useState<'status' | 'project' | null>(null);
  const [bulkValue, setBulkValue] = useState('');

  const { data: samples = [] } = useQuery({
    queryKey: ['samples'],
    queryFn: async () => {
      const { data } = await supabase.from('samples').select('*').order('created_at', { ascending: false });
      return (data || []) as Sample[];
    },
    enabled: !!user,
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return samples.filter((s: any) => !q || s.sample_code.toLowerCase().includes(q));
  }, [samples, search]);

  const bulkMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: any }) => {
      const { error } = await supabase.from('samples').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['samples'] });
      setSelected(new Set());
      setShowBulkDialog(false);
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
          <h1 className="text-2xl font-bold">Inventario de Muestras</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportToExcel(filtered, 'muestras')}>
              <Download className="w-4 h-4 mr-2" /> Exportar
            </Button>
            <Button onClick={() => setShowDialog(true)}><Plus className="w-4 h-4 mr-2" /> Nueva</Button>
          </div>
        </div>

        <div className="mb-4 relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <Input className="pl-10" placeholder="Buscar por código..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 mb-4 rounded-lg flex items-center justify-between border border-blue-100">
            <span className="font-medium text-blue-900">{selected.size} muestras seleccionadas</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => { setBulkActionType('status'); setShowBulkDialog(true); }}>Cambiar Estado</Button>
              <Button size="sm" variant="outline" onClick={() => { setBulkActionType('project'); setShowBulkDialog(true); }}>Cambiar Proyecto</Button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 w-10"><button onClick={toggleAll}>{selected.size === filtered.length && filtered.length > 0 ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}</button></th>
                <th className="p-3 text-left">Código</th>
                <th className="p-3 text-left">Tipo</th>
                <th className="p-3 text-left">Estado</th>
                <th className="p-3 text-left">Proyecto</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b hover:bg-gray-50">
                  <td className="p-3"><button onClick={() => toggleSelect(s.id)}>{selected.has(s.id) ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}</button></td>
                  <td className="p-3 font-mono font-medium">{s.sample_code}</td>
                  <td className="p-3 capitalize">{s.sample_type}</td>
                  <td className="p-3"><span className={`px-2 py-1 rounded-full text-xs ${STATUS_BADGE[s.status]}`}>{STATUS_LABEL[s.status]}</span></td>
                  <td className="p-3">{s.project || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
          <DialogContent>
            <DialogHeader><DialogTitle>Acción masiva: {bulkActionType}</DialogTitle></DialogHeader>
            <Input value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} placeholder={`Nuevo valor de ${bulkActionType}...`} />
            <Button onClick={() => bulkMutation.mutate({ ids: Array.from(selected), updates: { [bulkActionType!]: bulkValue } })}>Confirmar</Button>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}