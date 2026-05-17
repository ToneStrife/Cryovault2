import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { exportToExcel } from '@/lib/export';
import { 
  Search, Download, Edit3, Filter, X, ChevronDown, ChevronUp, 
  FlaskConical, Thermometer, Package2, Calendar, User, Tag, Info,
  MapPin, History, ExternalLink, LogOut, CheckCircle2, ArrowUpFromLine, Trash2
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
  
  const [search, setSearch] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    project: '',
    freezer: '',
    boxName: '',
    patient: '',
    subject: '',
    subtype: '',
    location: '',
    dateFrom: '',
    dateTo: '',
    minThaws: '',
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [editingSample, setEditingSample] = useState<Sample | null>(null);
  const [formData, setFormData] = useState<Partial<Sample>>({});

  const { data: samples = [], isLoading } = useQuery({
    queryKey: ['samples'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('samples')
        .select('*, boxes(id, name, freezer_id, freezers(name, location, room, building))')
        .order('created_at', { ascending: false });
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
      const matchesSubject = !filters.subject || (s.subject_code?.toLowerCase() || '').includes(filters.subject.toLowerCase());
      const matchesSubtype = !filters.subtype || (s.subtype?.toLowerCase() || '').includes(filters.subtype.toLowerCase());
      
      const matchesFreezer = !filters.freezer || s.boxes?.freezer_id === filters.freezer;
      const matchesBox = !filters.boxName || (s.boxes?.name?.toLowerCase() || '').includes(filters.boxName.toLowerCase());
      
      const freezerLoc = `${s.boxes?.freezers?.location || ''} ${s.boxes?.freezers?.room || ''} ${s.boxes?.freezers?.building || ''}`.toLowerCase();
      const matchesLocation = !filters.location || freezerLoc.includes(filters.location.toLowerCase());

      const matchesDateFrom = !filters.dateFrom || (s.collection_date && s.collection_date >= filters.dateFrom);
      const matchesDateTo = !filters.dateTo || (s.collection_date && s.collection_date <= filters.dateTo);
      
      const matchesThaws = !filters.minThaws || (s.thaw_count >= parseInt(filters.minThaws));
      
      return matchesSearch && matchesType && matchesStatus && matchesProject && 
             matchesPatient && matchesSubject && matchesSubtype && matchesFreezer && 
             matchesBox && matchesLocation && matchesDateFrom && matchesDateTo && matchesThaws;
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

  const handleSacarBulk = () => {
    if (confirm(`¿Sacar ${selected.size} muestras de sus cajas? Se mantendrán en el inventario sin ubicación.`)) {
      updateMutation.mutate({ 
        ids: Array.from(selected), 
        updates: { box_id: null, position_row: null, position_column: null, position_label: null } 
      });
    }
  };

  const handleUsarBulk = () => {
    if (confirm(`¿Marcar ${selected.size} muestras como USADAS? Se retirarán de sus cajas y su estado cambiará a "usado".`)) {
      updateMutation.mutate({ 
        ids: Array.from(selected), 
        updates: { status: 'used', box_id: null, position_row: null, position_column: null, position_label: null } 
      });
    }
  };

  const handleEditClick = (sample: Sample) => {
    setEditingSample(sample);
    setFormData(sample);
  };

  const handleBulkEdit = () => {
    setFormData({});
    setShowBulkDialog(true);
  };

  const resetFilters = () => {
    setFilters({
      type: '', status: '', project: '', freezer: '', boxName: '',
      patient: '', subject: '', subtype: '', location: '',
      dateFrom: '', dateTo: '', minThaws: ''
    });
    setSearch('');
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
        <div className="bg-white p-5 rounded-xl border shadow-sm space-y-5">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input 
                placeholder="Búsqueda rápida (Código o Paciente)..." 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
                className="pl-10 bg-white"
              />
            </div>
            <Button 
              variant={showAdvanced ? "secondary" : "outline"} 
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="shrink-0"
            >
              <Filter className="w-4 h-4 mr-2" />
              {showAdvanced ? 'Ocultar filtros' : 'Filtros avanzados'}
            </Button>
            {Object.values(filters).some(v => v !== '') && (
              <Button variant="ghost" onClick={resetFilters} className="text-gray-400 hover:text-red-500">
                <X className="w-4 h-4 mr-1" /> Limpiar
              </Button>
            )}
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-5 pt-5 border-t border-gray-100 animate-in fade-in slide-in-from-top-2">
              {/* Identificación */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Paciente / Sujeto</label>
                <div className="flex gap-2">
                  <Input placeholder="Paciente" value={filters.patient} onChange={(e) => setFilters({...filters, patient: e.target.value})} className="text-sm h-9" />
                  <Input placeholder="Sujeto" value={filters.subject} onChange={(e) => setFilters({...filters, subject: e.target.value})} className="text-sm h-9" />
                </div>
              </div>

              {/* Tipo y Subtipo */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Tipo y Subtipo</label>
                <div className="flex gap-2">
                  <select 
                    className="flex-1 p-2 border rounded-lg text-sm bg-white text-gray-900 h-9"
                    value={filters.type}
                    onChange={(e) => setFilters({...filters, type: e.target.value})}
                  >
                    <option value="">Tipo...</option>
                    {SAMPLE_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
                  </select>
                  <Input placeholder="Subtipo" value={filters.subtype} onChange={(e) => setFilters({...filters, subtype: e.target.value})} className="text-sm h-9 flex-1" />
                </div>
              </div>

              {/* Estado y Proyecto */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Estado y Proyecto</label>
                <div className="flex gap-2">
                  <select 
                    className="flex-1 p-2 border rounded-lg text-sm bg-white text-gray-900 h-9"
                    value={filters.status}
                    onChange={(e) => setFilters({...filters, status: e.target.value})}
                  >
                    <option value="">Estado...</option>
                    {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                  <Input placeholder="Proyecto" value={filters.project} onChange={(e) => setFilters({...filters, project: e.target.value})} className="text-sm h-9 flex-1" />
                </div>
              </div>

              {/* Ubicación */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Congelador / Caja</label>
                <div className="flex gap-2">
                  <select 
                    className="flex-1 p-2 border rounded-lg text-sm bg-white text-gray-900 h-9"
                    value={filters.freezer}
                    onChange={(e) => setFilters({...filters, freezer: e.target.value})}
                  >
                    <option value="">Congelador...</option>
                    {freezers.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                  <Input placeholder="Nombre caja" value={filters.boxName} onChange={(e) => setFilters({...filters, boxName: e.target.value})} className="text-sm h-9 flex-1" />
                </div>
              </div>

              {/* Fechas */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Fecha Recolección (Rango)</label>
                <div className="flex items-center gap-2">
                  <Input type="date" value={filters.dateFrom} onChange={(e) => setFilters({...filters, dateFrom: e.target.value})} className="text-xs h-9" />
                  <span className="text-gray-300">-</span>
                  <Input type="date" value={filters.dateTo} onChange={(e) => setFilters({...filters, dateTo: e.target.value})} className="text-xs h-9" />
                </div>
              </div>

              {/* Otros */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Otros parámetros</label>
                <div className="flex gap-2">
                  <Input placeholder="Sala/Edificio" value={filters.location} onChange={(e) => setFilters({...filters, location: e.target.value})} className="text-sm h-9 flex-1" />
                  <div className="relative flex-1">
                    <History className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                    <Input type="number" placeholder="Min. Thaws" value={filters.minThaws} onChange={(e) => setFilters({...filters, minThaws: e.target.value})} className="text-sm h-9 pl-7" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Acciones masivas */}
        {selected.size > 0 && (
          <div className="bg-blue-50 p-4 rounded-xl border border-blue-200 flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 text-white px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm">{selected.size}</div>
              <span className="text-sm font-medium text-blue-900">muestras seleccionadas</span>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSacarBulk} className="bg-white text-amber-600 border-amber-200 hover:bg-amber-50 shadow-sm">
                <LogOut className="w-3.5 h-3.5 mr-1.5" /> Sacar de caja
              </Button>
              <Button size="sm" onClick={handleUsarBulk} className="bg-white text-green-600 border-green-200 hover:bg-green-50 shadow-sm">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Marcar como usada
              </Button>
              <Button size="sm" onClick={handleBulkEdit} className="bg-white text-blue-600 border-blue-200 hover:bg-blue-50 shadow-sm">
                <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Editar campos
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
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      checked={selected.size === filtered.length && filtered.length > 0}
                      onChange={(e) => e.target.checked ? setSelected(new Set(filtered.map(s => s.id))) : setSelected(new Set())} 
                    />
                  </th>
                  <th className="p-4 text-left font-semibold text-gray-600">Código</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Paciente / Sujeto</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Tipo / Subtipo</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Estado</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Ubicación</th>
                  <th className="p-4 text-left font-semibold text-gray-600">Proyecto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="animate-pulse"><td colSpan={7} className="p-8 bg-gray-50/50"></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-20 text-center">
                      <FlaskConical className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                      <p className="text-gray-500 font-medium">No se encontraron muestras</p>
                      <p className="text-sm text-gray-400 mt-1">Prueba a ajustar los filtros de búsqueda.</p>
                      <Button variant="link" onClick={resetFilters} className="mt-2 text-blue-600">Limpiar todos los filtros</Button>
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className={`hover:bg-blue-50/30 transition-colors group ${selected.has(s.id) ? 'bg-blue-50/50' : ''}`}>
                      <td className="p-4">
                        <input 
                          type="checkbox" 
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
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
                          className="font-mono font-bold text-blue-600 hover:text-blue-800 hover:underline text-left"
                        >
                          {s.sample_code}
                        </button>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="text-gray-900 font-medium">{s.patient_code || '—'}</span>
                          <span className="text-[10px] text-gray-400 uppercase">{s.subject_code || 'Sin sujeto'}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="capitalize text-gray-700">{s.sample_type}</span>
                          <span className="text-[10px] text-gray-400">{s.subtype || '—'}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${STATUS_BADGE[s.status] || 'bg-gray-100 text-gray-500'}`}>
                          {STATUS_LABEL[s.status] || s.status}
                        </span>
                      </td>
                      <td className="p-4">
                        {s.boxes ? (
                          <div className="flex flex-col">
                            <Link 
                              to={`/freezers/${s.boxes.freezer_id}/box/${s.boxes.id}`}
                              className="flex items-center gap-1 text-blue-600 font-medium hover:underline group/link"
                            >
                              <Package2 className="w-3 h-3 text-blue-400 group-hover/link:text-blue-600" />
                              {s.boxes.name}
                              <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                            </Link>
                            <div className="flex items-center gap-1 text-[10px] text-gray-400">
                              <MapPin className="w-2.5 h-2.5" />
                              {s.boxes.freezers?.name} · {s.position_label}
                            </div>
                          </div>
                        ) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="p-4 text-gray-500 font-medium">{s.project || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* DIÁLOGO DE EDICIÓN */}
      <Dialog 
        open={!!editingSample || showBulkDialog} 
        onOpenChange={(open) => { if (!open) { setEditingSample(null); setShowBulkDialog(false); } }}
      >
        <DialogContent className="max-w-2xl bg-white text-gray-900 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              {showBulkDialog ? (
                <><Edit3 className="w-6 h-6 text-blue-600" /> Edición Masiva ({selected.size} muestras)</>
              ) : (
                <><FlaskConical className="w-6 h-6 text-blue-600" /> Editar Muestra: {editingSample?.sample_code}</>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
            {!showBulkDialog && (
              <div className="space-y-1.5 col-span-2">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Código de muestra</label>
                <Input value={formData.sample_code || ''} onChange={(e) => f('sample_code', e.target.value)} className="bg-white font-mono font-bold text-blue-600" />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Paciente</label>
              <Input value={formData.patient_code || ''} onChange={(e) => f('patient_code', e.target.value)} placeholder="Código paciente" className="bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Sujeto</label>
              <Input value={(formData as any).subject_code || ''} onChange={(e) => f('subject_code', e.target.value)} placeholder="Código sujeto" className="bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Proyecto</label>
              <Input value={formData.project || ''} onChange={(e) => f('project', e.target.value)} placeholder="Nombre del proyecto" className="bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Estado</label>
              <select value={formData.status || ''} onChange={(e) => f('status', e.target.value)} className="w-full p-2 border rounded-lg text-sm bg-white text-gray-900 h-10">
                <option value="">{showBulkDialog ? 'Sin cambios' : 'Seleccionar estado...'}</option>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Tipo de muestra</label>
              <select value={formData.sample_type || ''} onChange={(e) => f('sample_type', e.target.value)} className="w-full p-2 border rounded-lg text-sm bg-white text-gray-900 h-10">
                <option value="">{showBulkDialog ? 'Sin cambios' : 'Seleccionar tipo...'}</option>
                {SAMPLE_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Subtipo</label>
              <Input value={formData.subtype || ''} onChange={(e) => f('subtype', e.target.value)} placeholder="Ej: Plasma EDTA" className="bg-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Volumen</label>
                <Input type="number" value={formData.volume || ''} onChange={(e) => f('volume', e.target.value)} placeholder="0.0" className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Unidad</label>
                <select value={formData.units || ''} onChange={(e) => f('units', e.target.value)} className="w-full p-2 border rounded-lg text-sm bg-white text-gray-900 h-10">
                  <option value="">Unidad</option>
                  {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Concentración</label>
              <Input value={(formData as any).concentration || ''} onChange={(e) => f('concentration', e.target.value)} placeholder="Ej: 50 ng/µL" className="bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Máx. Descongelaciones</label>
              <Input type="number" value={formData.max_thaws || ''} onChange={(e) => f('max_thaws', e.target.value)} className="bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Fecha Recolección</label>
              <Input type="date" value={formData.collection_date || ''} onChange={(e) => f('collection_date', e.target.value)} className="bg-white" />
            </div>
            <div className="space-y-1.5 col-span-2">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Notas</label>
              <Input value={formData.notes || ''} onChange={(e) => f('notes', e.target.value)} placeholder="Observaciones adicionales..." className="bg-white" />
            </div>
          </div>

          {!showBulkDialog && editingSample && (
            <div className="flex gap-2 mt-6 pt-5 border-t border-gray-100">
              <Button variant="outline" onClick={() => {
                if (confirm(`¿Sacar muestra ${editingSample.sample_code}? Se mantendrá en el inventario sin ubicación.`)) {
                  updateMutation.mutate({ ids: [editingSample.id], updates: { box_id: null, position_row: null, position_column: null, position_label: null } });
                }
              }} className="flex-1 border-amber-200 text-amber-600 hover:bg-amber-50">
                <ArrowUpFromLine className="w-4 h-4 mr-2" /> Sacar de caja
              </Button>
              <Button variant="outline" onClick={() => {
                if (confirm(`¿Marcar muestra ${editingSample.sample_code} como USADA? Se retirará de la caja.`)) {
                  updateMutation.mutate({ ids: [editingSample.id], updates: { status: 'used', box_id: null, position_row: null, position_column: null, position_label: null } });
                }
              }} className="flex-1 border-red-200 text-red-500 hover:bg-red-50">
                <Trash2 className="w-4 h-4 mr-2" /> Marcar usada
              </Button>
            </div>
          )}

          <div className="flex gap-3 mt-6 pt-5 border-t border-gray-100">
            <Button variant="outline" onClick={() => { setEditingSample(null); setShowBulkDialog(false); }} className="flex-1 h-11">
              Cancelar
            </Button>
            <Button 
              onClick={() => {
                const ids = showBulkDialog ? Array.from(selected) : [editingSample!.id];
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
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white h-11 shadow-sm"
            >
              {updateMutation.isPending ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}