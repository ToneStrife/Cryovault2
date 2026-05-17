import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { exportToExcel } from '@/lib/export';
import { Search, Download, Edit3, Filter } from 'lucide-react';
import type { Sample, SampleStatus } from '@/types';

export function SamplesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  
  // Edición
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [editingSample, setEditingSample] = useState<Sample | null>(null);
  const [formData, setFormData] = useState<Partial<Sample>>({});

  const { data: samples = [] } = useQuery({
    queryKey: ['samples'],
    queryFn: async () => {
      const { data } = await supabase.from('samples').select('*').order('created_at', { ascending: false });
      return (data || []) as Sample[];
    },
    enabled: !!user,
  });

  const filtered = useMemo(() => {
    return samples.filter((s) => {
      const matchesSearch = s.sample_code.toLowerCase().includes(search.toLowerCase()) || 
                            s.patient_code?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = !statusFilter || s.status === statusFilter;
      const matchesProject = !projectFilter || s.project === projectFilter;
      return matchesSearch && matchesStatus && matchesProject;
    });
  }, [samples, search, statusFilter, projectFilter]);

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

  const updateSingleMutation = useMutation({
    mutationFn: async (s: Sample) => {
      const { error } = await supabase.from('samples').update(formData).eq('id', s.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['samples'] });
      setEditingSample(null);
    }
  });

  return (
    <AppLayout>
      <div className="p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Inventario de Muestras</h1>
          <Button variant="outline" onClick={() => exportToExcel(filtered, 'muestras')}>
            <Download className="w-4 h-4 mr-2" /> Exportar
          </Button>
        </div>

        <div className="flex gap-2 mb-6 bg-white p-4 rounded-xl border">
          <Input placeholder="Buscar por código o paciente..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full" />
          <select className="border rounded px-3" onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Cualquier estado</option>
            {['active', 'used', 'discarded', 'archived', 'contaminated'].map(s => <option key={s} value={s}>{s.toUpperCase()}</option>)}
          </select>
          <Input placeholder="Proyecto" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="w-40" />
        </div>

        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 mb-4 rounded-lg flex items-center justify-between border border-blue-100">
            <span className="font-medium text-blue-900">{selected.size} seleccionadas</span>
            <Button size="sm" onClick={() => setShowBulkDialog(true)}><Edit3 className="w-4 h-4 mr-2" /> Editar masivo (Todo)</Button>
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
                  <td className="p-3 font-mono font-medium cursor-pointer text-blue-600 hover:underline" onClick={() => { setEditingSample(s); setFormData(s); }}>{s.sample_code}</td>
                  <td className="p-3 capitalize">{s.status}</td>
                  <td className="p-3">{s.project || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Dialog Edición Masiva */}
        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Editar {selected.size} muestras</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <label className="text-sm">Estado</label>
              <select className="w-full p-2 border rounded" onChange={(e) => setFormData({...formData, status: e.target.value as SampleStatus})}>
                <option value="active">Activo</option>
                <option value="used">Usado</option>
                <option value="discarded">Descartado</option>
              </select>
              <label className="text-sm">Proyecto</label>
              <Input onChange={(e) => setFormData({...formData, project: e.target.value})} />
              <Button className="w-full mt-4" onClick={() => bulkMutation.mutate({ ids: Array.from(selected), updates: formData })}>Aplicar a todo</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Dialog Edición Única */}
        <Dialog open={!!editingSample} onOpenChange={() => setEditingSample(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Editar: {editingSample?.sample_code}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <label className="text-sm">Proyecto</label>
              <Input value={formData.project || ''} onChange={(e) => setFormData({...formData, project: e.target.value})} />
              <label className="text-sm">Volumen</label>
              <Input type="number" value={formData.volume || ''} onChange={(e) => setFormData({...formData, volume: parseFloat(e.target.value)})} />
              <Button className="w-full mt-4" onClick={() => editingSample && updateSingleMutation.mutate(editingSample)}>Guardar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}