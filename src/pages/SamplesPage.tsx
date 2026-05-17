import { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { exportToExcel } from '@/lib/export';
import { 
  Plus, Search, FlaskConical, Pencil, X, ChevronDown, Filter, Trash2, 
  RotateCcw, CheckSquare, Square, Beaker, Archive, Thermometer, Package2, Download, Edit3
} from 'lucide-react';
import type { Sample, SampleType, SampleStatus, UnitType, Freezer, Box } from '@/types';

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

const STATUS_DOT: Record<string, string> = {
  active: 'bg-green-500', used: 'bg-yellow-400', discarded: 'bg-red-500',
  archived: 'bg-gray-400', contaminated: 'bg-red-900',
};

const SAMPLE_TYPES: SampleType[] = ['tissue', 'blood', 'serum', 'plasma', 'urine', 'csf', 'saliva', 'dna', 'rna', 'protein', 'other'];
const STATUSES: SampleStatus[] = ['active', 'used', 'discarded', 'archived', 'contaminated'];

interface SampleFormData {
  sample_code: string; patient_code: string; project: string;
  sample_type: SampleType; subtype: string; volume: string; units: UnitType;
  concentration: string; status: SampleStatus; freeze_date: string;
  collection_date: string; max_thaws: string; notes: string;
}

const emptyForm: SampleFormData = {
  sample_code: '', patient_code: '', project: '', sample_type: 'blood',
  subtype: '', volume: '', units: 'mL', concentration: '', status: 'active',
  freeze_date: '', collection_date: '', max_thaws: '3', notes: '',
};

interface Filters {
  search: string; status: string; type: string; project: string; patient: string;
  freezer_id: string; box_id: string; date_from: string; date_to: string; show_deleted: boolean;
}

const emptyFilters: Filters = {
  search: '', status: '', type: '', project: '', patient: '',
  freezer_id: '', box_id: '', date_from: '', date_to: '', show_deleted: false,
};

export function SamplesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editTarget, setEditTarget] = useState<Sample | null>(null);
  const [form, setForm] = useState<SampleFormData>(emptyForm);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [bulkActionType, setBulkActionType] = useState<'status' | 'project' | 'volume' | 'thaw' | null>(null);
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
    const q = filters.search.toLowerCase();
    return samples.filter((s: any) => {
      if (!filters.show_deleted && s.deleted_at) return false;
      if (filters.show_deleted && !s.deleted_at) return false;
      return (!q || s.sample_code.toLowerCase().includes(q)) && 
             (!filters.status || s.status === filters.status) &&
             (!filters.type || s.sample_type === filters.type);
    });
  }, [samples, filters]);

  const bulkMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: any }) => {
      const { error } = await supabase.from('samples').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['samples'] });
      setSelected(new Set());
      setShowBulkDialog(false);
      setBulkValue('');
    }
  });

  const handleBulkSubmit = () => {
    const ids = Array.from(selected);
    let updates: any = {};
    if (bulkActionType === 'status') updates = { status: bulkValue };
    else if (bulkActionType === 'project') updates = { project: bulkValue };
    else if (bulkActionType === 'volume') updates = { volume: parseFloat(bulkValue) };
    else if (bulkActionType === 'thaw') updates = { thaw_count: supabase.rpc('increment_thaw', { ids }) }; // Needs SQL function
    
    bulkMutation.mutate({ ids, updates });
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
            <Button onClick={openCreate}><Plus className="w-4 h-4 mr-2" /> Nueva</Button>
          </div>
        </div>

        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 mb-4 rounded-lg flex items-center justify-between">
            <span>{selected.size} seleccionadas</span>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => { setBulkActionType('status'); setShowBulkDialog(true); }}>Estado</Button>
              <Button size="sm" onClick={() => { setBulkActionType('project'); setShowBulkDialog(true); }}>Proyecto</Button>
            </div>
          </div>
        )}

        {/* ... existing table code ... */}

        <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
            <DialogContent>
                <DialogHeader><DialogTitle>Acción masiva: {bulkActionType}</DialogTitle></DialogHeader>
                <Input value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} />
                <Button onClick={handleBulkSubmit}>Aplicar</Button>
            </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

// ... rest of the helper functions