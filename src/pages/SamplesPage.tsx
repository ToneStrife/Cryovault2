import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SampleEditForm } from '@/components/SampleEditForm';
import { Search, Download, Edit3 } from 'lucide-react';
import type { Sample } from '@/types';

export function SamplesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [filters, setFilters] = useState({ search: '', status: '', project: '', type: '' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [editingSample, setEditingSample] = useState<Sample | null>(null);
  const [formData, setFormData] = useState<any>({});

  const { data: samples = [] } = useQuery({
    queryKey: ['samples'],
    queryFn: async () => {
      const { data } = await supabase.from('samples').select('*').order('created_at', { ascending: false });
      return (data || []) as Sample[];
    },
    enabled: !!user,
  });

  const filtered = useMemo(() => samples.filter(s => 
    (filters.search === '' || s.sample_code.toLowerCase().includes(filters.search.toLowerCase())) &&
    (filters.status === '' || s.status === filters.status) &&
    (filters.project === '' || s.project === filters.project) &&
    (filters.type === '' || s.sample_type === filters.type)
  ), [samples, filters]);

  const bulkMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: any }) => {
      await supabase.from('samples').update(updates).in('id', ids);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['samples'] }); setShowBulkDialog(false); setSelected(new Set()); }
  });

  return (
    <AppLayout>
      <div className="p-8">
        <h1 className="text-2xl font-bold mb-6">Inventario de Muestras</h1>
        <div className="grid grid-cols-4 gap-4 mb-6">
          <Input placeholder="Buscar código..." onChange={(e) => setFilters({...filters, search: e.target.value})} />
          <select onChange={(e) => setFilters({...filters, status: e.target.value})} className="border rounded p-2 text-sm"><option value="">Estado</option><option value="active">Activo</option><option value="used">Usado</option></select>
          <Input placeholder="Proyecto" onChange={(e) => setFilters({...filters, project: e.target.value})} />
          <Input placeholder="Tipo" onChange={(e) => setFilters({...filters, type: e.target.value})} />
        </div>

        {selected.size > 0 && <Button className="mb-4" onClick={() => setShowBulkDialog(true)}>Editar masivo ({selected.size})</Button>}

        <table className="w-full bg-white border rounded">
          {filtered.map(s => (
            <tr key={s.id} className="border-b">
              <td className="p-3"><input type="checkbox" onChange={(e) => { const n = new Set(selected); e.target.checked ? n.add(s.id) : n.delete(s.id); setSelected(n); }} /></td>
              <td className="p-3 cursor-pointer text-blue-600 hover:underline" onClick={() => { setEditingSample(s); setFormData(s); }}>{s.sample_code}</td>
              <td className="p-3">{s.status}</td>
            </tr>
          ))}
        </table>

        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edición Masiva</DialogTitle></DialogHeader>
            <SampleEditForm data={formData} onChange={setFormData} excludeName />
            <Button onClick={() => bulkMutation.mutate({ ids: Array.from(selected), updates: formData })}>Guardar cambios</Button>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}