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
  Search, Download, Edit3, Filter, X, ChevronDown, ChevronUp, 
  FlaskConical, Thermometer, Package2, Calendar, User, Tag, Info
} from 'lucide-react';
import type { Sample, SampleType, SampleStatus, UnitType, Freezer, Box } from '@/types';

const SAMPLE_TYPES: SampleType[] = ['tissue', 'blood', 'serum', 'plasma', 'urine', 'csf', 'saliva', 'dna', 'rna', 'protein', 'other'];
const UNITS: UnitType[] = ['mL', 'µL', 'mg', 'µg', 'ng', 'mol/L', '%', 'other'];
const STATUSES: SampleStatus[] = ['active', 'used', 'discarded', 'archived', 'contaminated'];
const STATUS_LABEL: Record<string, string> = {
  active: 'Activo', used: 'Usado', discarded: 'Descartado', archived: 'Archivado', contaminated: 'Contaminado',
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
  
  // Filtros
  const [search, setSearch] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    project: '',
    freezer: '',
    box: '',
    patient: '',
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [editingSample, setEditingSample] = useState<Sample | null>(null);
  const [formData, setFormData] = useState<Partial<Sample>>({});

  // Data fetching
  const { data: samples = [], isLoading } = useQuery({
    queryKey: ['samples'],
    queryFn: async () => {
      const { data, error } = await supabase.from('samples').select('*, boxes(name, freezer_id, freezers(name))').order('created_at', { ascending: false });
      if (error) throw error;
      return data as any[];
    },
    enabled: !!user,
  });

  const { data: freezers = [] } = useQuery({
    queryKey: ['freezers'],
    queryFn: async () => {
      const { data } = await supabase.from('freezers').select('id, name');
      return data || [];
    },
  });

  const filtered = useMemo(() => {
    return samples.filter((s) => {
      const matchesSearch = s.sample_code.toLowerCase().includes(search.toLowerCase()) || 
                            (s.patient_code?.toLowerCase() || '').includes(search.toLowerCase());
      const matchesType = !filters.type || s.sample_type === filters.type;
      const matchesStatus = !filters.status || s.status === filters.status;
      const matchesProject = !filters.project || (s.project?.toLowerCase() || '').includes(filters.project.toLowerCase());
      const matchesPatient = !filters.patient || (s.patient_code?.toLowerCase() || '').includes(filters.patient.toLowerCase());
      const matchesFreezer = !filters.freezer || s.boxes?.freezer_id === filters.freezer;
      
      return matchesSearch && matchesType && matchesStatus && matchesProject && matchesPatient && matchesFreezer;
    });
  }, [samples, search, filters]);

  const updateMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: Partial<Sample> }) => {
      const { error } = await supabase.from('samples').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['samples'] });
      setSelected(new Set());
      setShowBulkDialog(false);
      setEditingSample(null);
    }
  });

  const handleEditClick = (sample: Sample) => {
    setEditingSample(sample);
    setFormData(sample);
  };

  const handleBulkEdit = () => {
    setFormData({}); // Empezar limpio para masivo
    setShowBulkDialog(true);
  };

  const f = (key: keyof Sample, val: any) => setFormData(prev => ({ ...prev, [key]: val }));

  return (
    <AppLayout>
      <div className="p-8 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Inventario de Muestras</h1>
            <p className="text-sm text-gray-500">{filtered.length} muestras encontradas</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportToExcel(filtered, 'inventario-muestras')}>
              <Download className="w-4 h-4 mr-2" /> Exportar Excel
            </Button>
          </div>
        </div>

        {/* Búsqueda y Filtros */}
        <div className="bg-white p-4 rounded-xl border shadow-sm space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input 
                placeholder="Buscar por código o paciente..." 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
                className="pl-10"
              />
            </div>
            <Button variant="outline" onClick={() => setShowAdvanced(!showAdvanced)}>
              <Filter className="w-4 h-4 mr-2" />
              {showAdvanced ? 'Ocultar filtros' : 'Filtros avanzados'}
            </Button>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 pt-4 border-t border-gray-100">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500">Tipo de muestra</label>
                <select 
                  className="w-full p-2 border rounded-lg text-sm"
                  value={filters.type}
                  onChange={(e) => setFilters({...filters, type: e.target.value})}
                >
                  <option value="">Todos los tipos</option>
                  {SAMPLE_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500">Estado</label>
                <select 
                  className="w-full p-2 border rounded-lg text-sm"
                  value={filters.status}
                  onChange={(e) => setFilters({...filters, status: e.target.value})}
                >
                  <option value="">Cualquier estado</option>
                  {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500">Proyecto</label>
                <Input 
                  placeholder="Filtrar por proyecto..." 
                  value={filters.project}
                  onChange={(e) => setFilters({...filters, project: e.target.value})}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-500">Congelador</label>
                <select 
                  className="w-full p-2 border rounded-lg text-sm"
                  value={filters.freezer}
                  onChange={(e) => setFilters({...filters, freezer: e.target.value})}
                >
                  <option value="">Todos los congeladores</option>
                  {freezers.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Acciones masivas */}
        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 rounded-xl border border-blue-200 flex items-center justify-between animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs font-bold">{selected.size}</div>
              <span className="text-sm font-medium text-blue-900">muestras seleccionadas</span>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleBulkEdit} className="bg-blue-600 hover:bg-blue-700">
                <Edit3 className="w-4 h-4 mr-2" /> Editar todo
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} className="text-blue-600">
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {/* Tabla */}
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="p-4 w-10">
                    <input 
                      type="checkbox" 
                      className="rounded border-gray-300"
                      checked={selected.size === filtered.length && filtered.length > 0}
                      onChange={(e) => e.target.checked ? setSelected(new Set(filtered.map(s => s.id))) : setSelected(new Set())} 
                    />
                  </th>
                  <th className="p-4 text-left font-semibold text-gray-600">Código</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Paciente</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Tipo</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Estado</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Ubicación</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Proyecto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse"><td colSpan={7} className="p-8 bg-gray-50/50"></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={7} className="p-12 text-center text-gray-400">No se encontraron muestras con estos filtros.</td></tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="p-4">
                        <input 
                          type="checkbox" 
                          className="rounded border-gray-300"
                          checked={selected.has(s.id)} 
                          onChange={() => { 
                            const next = new Set(selected); 
                            next.has(s.id) ? next.delete(s.id) : next.add(s.id); 
                            setSelected(next); 
                          }} 
                        />
                      </td>
                      <td className="p-4">
                        <button 
                          onClick={() => handleEditClick(s)}
                          className="font-mono font-bold text-blue-600 hover:underline text-left"
                        >
                          {s.sample_code}
                        </button>
                      </td>
                      <td className="p-4 text-gray-600">{s.patient_code || '—'}</td>
                      <td className="p-4 capitalize text-gray-600">{s.sample_type}</td>
                      <td className="p-4">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[s.status] || 'bg-gray-100 text-gray-500'}`}>
                          {STATUS_LABEL[s.status] || s.status}
                        </span>
                      </td>
                      <td className="p-4">
                        {s.boxes ? (
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-gray-900">{s.boxes.name}</span>
                            <span className="text-[10px] text-gray-400">{s.position_label}</span>
                          </div>
                        ) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="p-4 text-gray-500">{s.project || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* DIÁLOGO DE EDICIÓN (ÚNICA Y MASIVA) */}
      <Dialog 
        open={!!editingSample || showBulkDialog} 
        onOpenChange={(open) => { if (!open) { setEditingSample(null); setShowBulkDialog(false); } }}
      >
        <DialogContent className="max-w-2xl bg-white text-gray-900 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {showBulkDialog ? (
                <><Edit3 className="w-5 h-5 text-blue-600" /> Editar {selected.size} muestras</>
              ) : (
                <><FlaskConical className="w-5 h-5 text-blue-600" /> Editar muestra: {editingSample?.sample_code}</>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {/* Solo mostramos el código si es edición única */}
            {!showBulkDialog && (
              <div className="space-y-1 col-span-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Código de muestra (No editable)</label>
                <Input value={formData.sample_code} disabled className="bg-gray-50 font-mono" />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Paciente</label>
              <Input value={formData.patient_code || ''} onChange={(e) => f('patient_code', e.target.value)} placeholder="Código paciente" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Sujeto</label>
              <Input value={formData.subject_code || ''} onChange={(e) => f('subject_code', e.target.value)} placeholder="Código sujeto" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Proyecto</label>
              <Input value={formData.project || ''} onChange={(e) => f('project', e.target.value)} placeholder="Nombre del proyecto" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Estado</label>
              <select value={formData.status || ''} onChange={(e) => f('status', e.target.value)} className="w-full p-2 border rounded-lg text-sm">
                <option value="">Sin cambios</option>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Tipo de muestra</label>
              <select value={formData.sample_type || ''} onChange={(e) => f('sample_type', e.target.value)} className="w-full p-2 border rounded-lg text-sm">
                <option value="">Sin cambios</option>
                {SAMPLE_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Subtipo</label>
              <Input value={formData.subtype || ''} onChange={(e) => f('subtype', e.target.value)} placeholder="Ej: Plasma EDTA" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase">Volumen</label>
                <Input type="number" value={formData.volume || ''} onChange={(e) => f('volume', e.target.value)} placeholder="0.0" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase">Unidad</label>
                <select value={formData.units || ''} onChange={(e) => f('units', e.target.value)} className="w-full p-2 border rounded-lg text-sm">
                  <option value="">Unidad</option>
                  {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Concentración</label>
              <Input value={formData.concentration || ''} onChange={(e) => f('concentration', e.target.value)} placeholder="Ej: 50 ng/µL" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Máx. Descongelaciones</label>
              <Input type="number" value={formData.max_thaws || ''} onChange={(e) => f('max_thaws', e.target.value)} />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-bold text-gray-500 uppercase">Notas</label>
              <Input value={formData.notes || ''} onChange={(e) => f('notes', e.target.value)} placeholder="Observaciones adicionales..." />
            </div>
          </div>

          <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
            <Button variant="outline" onClick={() => { setEditingSample(null); setShowBulkDialog(false); }} className="flex-1">
              Cancelar
            </Button>
            <Button 
              onClick={() => {
                const ids = showBulkDialog ? Array.from(selected) : [editingSample!.id];
                // Limpiar campos vacíos en edición masiva para no sobreescribir con null
                const updates = { ...formData };
                if (showBulkDialog) {
                  Object.keys(updates).forEach(key => {
                    if (updates[key as keyof Sample] === '' || updates[key as keyof Sample] === undefined) {
                      delete updates[key as keyof Sample];
                    }
                  });
                }
                updateMutation.mutate({ ids, updates });
              }} 
              disabled={updateMutation.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
            >
              {updateMutation.isPending ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}