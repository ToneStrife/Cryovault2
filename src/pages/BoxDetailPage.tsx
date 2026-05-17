import { useState, useMemo, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, X, Pencil, Download, Archive, Chrome as Home, UserPlus, LayoutGrid, ChevronRight, QrCode, Printer, Check, FileText, Table2, Save, Image, FlaskConical, ClipboardPaste, ArrowUpFromLine, Upload, Edit3, Trash2 } from 'lucide-react';
import type { Box, Sample, SampleType, SampleStatus, UnitType, Rack } from '@/types';

const SAMPLE_TYPES: SampleType[] = [
  'tissue', 'blood', 'serum', 'plasma', 'urine', 'csf', 'saliva', 'dna', 'rna', 'protein', 'other',
];
const UNITS: UnitType[] = ['mL', 'µL', 'mg', 'µg', 'ng', 'mol/L', '%', 'other'];
const STATUSES: SampleStatus[] = ['active', 'used', 'discarded', 'archived', 'contaminated'];

const CELL_BG: Record<string, string> = {
  empty: 'bg-white hover:bg-gray-50 border-gray-200',
  active: 'bg-green-500 hover:bg-green-600 border-green-500 cursor-pointer',
  used: 'bg-yellow-400 hover:bg-yellow-500 border-yellow-400 cursor-pointer',
  discarded: 'bg-red-500 hover:bg-red-600 border-red-500 cursor-pointer',
  archived: 'bg-gray-400 hover:bg-gray-500 border-gray-400 cursor-pointer',
  contaminated: 'bg-red-900 hover:bg-red-800 border-red-900 cursor-pointer',
};

const CELL_HEX: Record<string, { bg: string; text: string }> = {
  empty: { bg: '#f9fafb', text: '#d1d5db' },
  active: { bg: '#22c55e', text: '#ffffff' },
  used: { bg: '#facc15', text: '#78350f' },
  discarded: { bg: '#ef4444', text: '#ffffff' },
  archived: { bg: '#9ca3af', text: '#ffffff' },
  contaminated: { bg: '#7f1d1d', text: '#ffffff' },
};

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

interface SpreadsheetColumn {
  key: string;
  label: string;
  minW: number;
  type: 'text' | 'select' | 'number' | 'readonly';
  options?: string[];
  optionLabels?: Record<string, string>;
}

const SHEET_COLS: SpreadsheetColumn[] = [
  { key: 'position_label', label: 'Pos.', minW: 52, type: 'readonly' },
  { key: 'sample_code', label: 'Código *', minW: 128, type: 'text' },
  { key: 'patient_code', label: 'Paciente', minW: 112, type: 'text' },
  { key: 'project', label: 'Proyecto', minW: 112, type: 'text' },
  { key: 'sample_type', label: 'Tipo', minW: 110, type: 'select', options: SAMPLE_TYPES },
  { key: 'subtype', label: 'Subtipo', minW: 96, type: 'text' },
  { key: 'status', label: 'Estado', minW: 120, type: 'select', options: STATUSES, optionLabels: STATUS_LABEL },
  { key: 'volume', label: 'Vol.', minW: 72, type: 'number' },
  { key: 'units', label: 'Unidad', minW: 80, type: 'select', options: UNITS },
  { key: 'notes', label: 'Notas', minW: 192, type: 'text' },
];

interface SpreadsheetRow {
  _id: string | null;
  _dirty: boolean;
  _new: boolean;
  position_label: string;
  sample_code: string;
  patient_code: string;
  project: string;
  sample_type: string;
  subtype: string;
  status: string;
  volume: string;
  units: string;
  notes: string;
}

function positionLabel(row: number, col: number): string {
  return `${String.fromCharCode(64 + row)}${col}`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  triggerBlobDownload(new Blob([content], { type: mimeType }), filename);
}

function parseFileToRows(file: File): Promise<Record<string, string>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: '' });
        const normalized = raw.map((r) => {
          const out: Record<string, string> = {};
          Object.keys(r).forEach((k) => { out[k.trim().toLowerCase()] = String(r[k] ?? ''); });
          return out;
        });
        resolve(normalized);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

interface SampleFormData {
  sample_code: string;
  patient_code: string;
  subject_code: string;
  project: string;
  sample_type: SampleType;
  subtype: string;
  volume: string;
  concentration: string;
  units: UnitType;
  collection_date: string;
  freeze_date: string;
  status: SampleStatus;
  max_thaws: string;
  notes: string;
}

const emptyForm: SampleFormData = {
  sample_code: '',
  patient_code: '',
  subject_code: '',
  project: '',
  sample_type: 'blood',
  subtype: '',
  volume: '',
  concentration: '',
  units: 'mL',
  collection_date: '',
  freeze_date: '',
  status: 'active',
  max_thaws: '3',
  notes: '',
};

interface ImportResult {
  imported: number;
  errors: { row: number; message: string }[];
}

interface ImportPreview {
  rows: Record<string, string>[];
  file: File;
}

type ViewMode = 'grid' | 'spreadsheet';

export function BoxDetailPage() {
  const { freezerId, boxId } = useParams<{ freezerId: string; boxId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editBoxImageRef = useRef<HTMLInputElement>(null);
  const gridExportRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [selectedSample, setSelectedSample] = useState<Sample | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [showEditBoxDialog, setShowEditBoxDialog] = useState(false);
  const [showQrDialog, setShowQrDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showBulkEditDialog, setShowBulkEditDialog] = useState(false);
  
  const [isEditingSample, setIsEditingSample] = useState(false);
  const [importTab, setImportTab] = useState<'upload' | 'template'>('upload');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [form, setForm] = useState<SampleFormData>(emptyForm);
  const [formError, setFormError] = useState('');
  
  const [editBoxName, setEditBoxName] = useState('');
  const [editBoxDesc, setEditBoxDesc] = useState('');
  const [editBoxShelf, setEditBoxShelf] = useState('');
  const [editBoxRack, setEditBoxRack] = useState('');
  const [editBoxRows, setEditBoxRows] = useState('9');
  const [editBoxCols, setEditBoxCols] = useState('9');
  const [editBoxImageFile, setEditBoxImageFile] = useState<File | null>(null);
  const [editBoxImagePreview, setEditBoxImagePreview] = useState<string | null>(null);
  const [editBoxError, setEditBoxError] = useState('');

  const [sheetRows, setSheetRows] = useState<SpreadsheetRow[]>([]);
  const [savingRows, setSavingRows] = useState<Set<string>>(new Set());
  const [focusedCell, setFocusedCell] = useState<{ rowIdx: number; colIdx: number } | null>(null);
  const [pasteHighlight, setPasteHighlight] = useState<Set<string>>(new Set());
  const [pasteCount, setPasteCount] = useState<number | null>(null);

  const { data: box, isLoading: boxLoading } = useQuery({
    queryKey: ['box', boxId],
    queryFn: async () => {
      const { data, error } = await supabase.from('boxes').select('*').eq('id', boxId!).single();
      if (error) throw error;
      return data as Box;
    },
    enabled: !!boxId && !!user,
  });

  const { data: samples = [] } = useQuery({
    queryKey: ['box-samples', boxId],
    queryFn: async () => {
      const { data, error } = await supabase.from('samples').select('*').eq('box_id', boxId!);
      if (error) throw error;
      return data as Sample[];
    },
    enabled: !!boxId && !!user,
  });

  const { data: freezer } = useQuery({
    queryKey: ['freezer', freezerId],
    queryFn: async () => {
      const { data, error } = await supabase.from('freezers').select('id, name, shelf_count').eq('id', freezerId!).single();
      if (error) throw error;
      return data as { id: string; name: string; shelf_count: number };
    },
    enabled: !!freezerId && !!user,
  });

  const { data: freezerRacks = [] } = useQuery({
    queryKey: ['racks', freezerId],
    queryFn: async () => {
      const { data, error } = await (supabase.from('racks') as any).select('*').eq('freezer_id', freezerId!).order('shelf_number', { ascending: true });
      if (error) throw error;
      return data as Rack[];
    },
    enabled: !!freezerId && !!user,
  });

  const sampleMap = useMemo(() => {
    const m: Record<string, Sample> = {};
    samples.forEach((s) => {
      if (s.position_row !== null && s.position_column !== null) {
        m[`${s.position_row}_${s.position_column}`] = s;
      }
    });
    return m;
  }, [samples]);

  const buildSheetRows = useCallback((boxData: Box, sampleList: Sample[]): SpreadsheetRow[] => {
    const byLabel: Record<string, Sample> = {};
    sampleList.forEach((s) => { if (s.position_label) byLabel[s.position_label] = s; });

    const result: SpreadsheetRow[] = [];
    for (let r = 1; r <= boxData.rows; r++) {
      for (let c = 1; c <= boxData.columns; c++) {
        const lbl = positionLabel(r, c);
        const s = byLabel[lbl];
        if (s) {
          result.push({
            _id: s.id, _dirty: false, _new: false,
            position_label: lbl,
            sample_code: s.sample_code,
            patient_code: s.patient_code || '',
            project: s.project || '',
            sample_type: s.sample_type,
            subtype: s.subtype || '',
            status: s.status,
            volume: s.volume !== null ? String(s.volume) : '',
            units: s.units || 'mL',
            notes: s.notes || '',
          });
        } else {
          result.push({
            _id: null, _dirty: false, _new: true,
            position_label: lbl,
            sample_code: '', patient_code: '', project: '',
            sample_type: 'blood', subtype: '', status: 'active',
            volume: '', units: 'mL', notes: '',
          });
        }
      }
    }
    return result;
  }, []);

  const handleSetViewMode = (mode: ViewMode) => {
    if (mode === 'spreadsheet' && box) {
      setSheetRows(buildSheetRows(box, samples));
    }
    setViewMode(mode);
  };

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: Partial<Sample> }) => {
      const { error } = await supabase.from('samples').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['box-samples', boxId] });
      setSelectedIds(new Set());
      setShowBulkEditDialog(false);
    },
    onError: (e: any) => setFormError(e.message),
  });

  const bulkSacarMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      // We need to increment thaw_count for each, so we do it in a loop or RPC
      // For simplicity here, we'll do a batch update of status and increment thaw_count via SQL if possible
      // But since we are using the client, we'll do it one by one or use a clever update
      const selectedSamples = samples.filter(s => ids.includes(s.id));
      const promises = selectedSamples.map(s => 
        supabase.from('samples').update({ 
          status: 'used', 
          thaw_count: s.thaw_count + 1 
        }).eq('id', s.id)
      );
      await Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['box-samples', boxId] });
      setSelectedIds(new Set());
    }
  });

  const bulkRemoveMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from('samples')
        .update({ box_id: null, position_row: null, position_column: null, position_label: null })
        .in('id', ids);
      if (error) throw error;
      await (supabase.from('boxes') as any)
        .update({ occupancy: Math.max((box?.occupancy || 0) - ids.length, 0) })
        .eq('id', boxId!);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['box-samples', boxId] });
      queryClient.invalidateQueries({ queryKey: ['box', boxId] });
      setSelectedIds(new Set());
    }
  });

  const handleCellClick = (row: number, col: number) => {
    const existing = sampleMap[`${row}_${col}`];
    if (existing) {
      setSelectedSample(existing);
      setForm({
        sample_code: existing.sample_code,
        patient_code: existing.patient_code || '',
        subject_code: (existing as any).subject_code || '',
        project: existing.project || '',
        sample_type: existing.sample_type as SampleType,
        subtype: existing.subtype || '',
        volume: existing.volume !== null ? String(existing.volume) : '',
        concentration: (existing as any).concentration || '',
        units: existing.units as UnitType,
        collection_date: existing.collection_date || '',
        freeze_date: existing.freeze_date || '',
        status: existing.status as SampleStatus,
        max_thaws: String(existing.max_thaws),
        notes: existing.notes || '',
      });
      setShowDetailDialog(true);
    } else {
      setSelectedCell({ row, col });
      setForm({ ...emptyForm });
      setFormError('');
      setShowAddDialog(true);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === samples.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(samples.map(s => s.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBulkSacar = () => {
    if (confirm(`¿Sacar ${selectedIds.size} muestras? Se marcarán como "en uso" y se incrementará su contador de descongelaciones.`)) {
      bulkSacarMutation.mutate(Array.from(selectedIds));
    }
  };

  const handleBulkRemove = () => {
    if (confirm(`¿Quitar ${selectedIds.size} muestras de esta caja? Se mantendrán en el inventario sin posición.`)) {
      bulkRemoveMutation.mutate(Array.from(selectedIds));
    }
  };

  const openBulkEdit = () => {
    setFormData({});
    setShowBulkEditDialog(true);
  };

  const closeAddDialog = () => { setShowAddDialog(false); setSelectedCell(null); setForm(emptyForm); };
  const openEditBox = () => {
    if (!box) return;
    setEditBoxName(box.name); setEditBoxDesc(box.description || '');
    setEditBoxShelf(box.shelf_number ? String(box.shelf_number) : '');
    setEditBoxRack(box.rack_id || ''); setEditBoxRows(String(box.rows)); setEditBoxCols(String(box.columns));
    setEditBoxImageFile(null); setEditBoxImagePreview(box.image_url || null); setEditBoxError('');
    setShowEditBoxDialog(true);
  };

  const f = (key: keyof SampleFormData, val: string) => setForm((prev) => ({ ...prev, [key]: val }));
  const fb = (key: keyof Sample, val: any) => setFormData(prev => ({ ...prev, [key]: val }));

  const sortedSamples = [...samples]
    .filter((s) => s.position_label)
    .sort((a, b) => (a.position_label || '').localeCompare(b.position_label || ''));

  const rows = box.rows;
  const cols = box.columns;
  const total = rows * cols;
  const pct = total > 0 ? Math.round((box.occupancy / total) * 100) : 0;

  return (
    <AppLayout>
      <div className="min-h-full bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-8 py-5">
          <nav className="flex items-center gap-1.5 text-xs text-gray-500 mb-4">
            <Link to="/dashboard" className="hover:text-gray-700 flex items-center gap-1"><Home className="w-3 h-3" /> Inicio</Link>
            <ChevronRight className="w-3 h-3" />
            <Link to="/boxes" className="hover:text-gray-700">Cajas</Link>
            <ChevronRight className="w-3 h-3" />
            {freezer && (<><Link to={`/freezers/${freezerId}`} className="hover:text-gray-700">{freezer.name}</Link><ChevronRight className="w-3 h-3" /></>)}
            <span className="text-gray-800 font-medium truncate max-w-48">{box.name}</span>
          </nav>

          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-gray-900">{box.name}</h1>
                <button onClick={openEditBox} className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"><Pencil className="w-4 h-4" /></button>
                <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-700 font-medium">{STATUS_LABEL[box.status] || box.status}</span>
              </div>
              <p className="text-sm text-gray-500 mt-1">Cuadrícula {rows}×{cols} &middot; <span className="font-semibold text-gray-700">{box.occupancy}</span>/{total} muestras ({pct}%)</p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" onClick={() => setShowQrDialog(true)} className="border-gray-300 text-gray-700 hover:bg-gray-50 text-sm"><QrCode className="w-4 h-4" /> Ver QR</Button>
              <Button onClick={() => {
                if (!box) return;
                for (let r = 1; r <= box.rows; r++) {
                  for (let c = 1; c <= box.columns; c++) {
                    if (!sampleMap[`${r}_${c}`]) {
                      setSelectedCell({ row: r, col: c });
                      setForm({ ...emptyForm });
                      setFormError('');
                      setShowAddDialog(true);
                      return;
                    }
                  }
                }
              }} className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-sm">
                <UserPlus className="w-4 h-4" /> Asignar muestra
              </Button>
            </div>
          </div>
        </div>

        <div className="px-8 py-6 space-y-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1 w-fit">
              <button onClick={() => handleSetViewMode('grid')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === 'grid' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                <LayoutGrid className="w-4 h-4" /> Cuadrícula
              </button>
              <button onClick={() => handleSetViewMode('spreadsheet')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${viewMode === 'spreadsheet' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                <Table2 className="w-4 h-4" /> Hoja de datos
              </button>
            </div>
          </div>

          {viewMode === 'grid' && (
            <>
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                <div className="overflow-auto">
                  <div className="inline-block">
                    <div className="flex items-center gap-1 mb-1 pl-10">
                      {Array.from({ length: cols }, (_, c) => (
                        <div key={c} className="w-14 h-6 flex items-center justify-center text-xs text-gray-400 font-mono">{c + 1}</div>
                      ))}
                    </div>
                    {Array.from({ length: rows }, (_, r) => (
                      <div key={r} className="flex items-center gap-1 mb-1">
                        <div className="w-9 h-14 flex items-center justify-center text-xs text-gray-400 font-mono flex-shrink-0">{String.fromCharCode(65 + r)}</div>
                        {Array.from({ length: cols }, (_, c) => {
                          const sample = sampleMap[`${r + 1}_${c + 1}`];
                          const cellStatus = sample ? sample.status : 'empty';
                          return (
                            <button
                              key={c}
                              onClick={() => handleCellClick(r + 1, c + 1)}
                              className={`w-16 h-16 rounded border text-xs font-mono transition-all flex flex-col items-center justify-center gap-0.5 overflow-hidden ${CELL_BG[cellStatus] || CELL_BG.empty}`}
                            >
                              {sample ? (
                                <span className="text-white text-[9px] font-semibold leading-tight px-0.5 text-center break-all">{sample.sample_code}</span>
                              ) : (
                                <Plus className="w-4 h-4 text-gray-200" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* SAMPLES TABLE WITH MULTI-SELECT */}
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-semibold text-gray-700">Muestras en esta caja</span>
                    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{sortedSamples.length}</span>
                  </div>
                </div>

                {selectedIds.size > 0 && (
                  <div className="bg-blue-50 px-6 py-3 border-b border-blue-100 flex items-center justify-between animate-in fade-in slide-in-from-top-1">
                    <div className="flex items-center gap-3">
                      <div className="bg-blue-600 text-white px-2 py-0.5 rounded text-xs font-bold">{selectedIds.size}</div>
                      <span className="text-sm font-medium text-blue-900">muestras seleccionadas</span>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={openBulkEdit} className="bg-white text-blue-600 border-blue-200 hover:bg-blue-50">
                        <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Editar
                      </Button>
                      <Button size="sm" onClick={handleBulkSacar} className="bg-amber-500 hover:bg-amber-600 text-white">
                        <ArrowUpFromLine className="w-3.5 h-3.5 mr-1.5" /> Sacar
                      </Button>
                      <Button size="sm" onClick={handleBulkRemove} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50">
                        <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Quitar
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())} className="text-blue-600">
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50/60">
                        <th className="p-4 w-10">
                          <input 
                            type="checkbox" 
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            checked={selectedIds.size === samples.length && samples.length > 0}
                            onChange={toggleSelectAll}
                          />
                        </th>
                        {['Posición', 'Código', 'Paciente', 'Tipo', 'Estado', 'Volumen'].map((h) => (
                          <th key={h} className="text-left text-xs font-semibold text-gray-500 px-4 py-2.5 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedSamples.map((s) => (
                        <tr
                          key={s.id}
                          className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${selectedIds.has(s.id) ? 'bg-blue-50/50' : ''}`}
                        >
                          <td className="p-4">
                            <input 
                              type="checkbox" 
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              checked={selectedIds.has(s.id)}
                              onChange={() => toggleSelect(s.id)}
                            />
                          </td>
                          <td className="px-4 py-2.5" onClick={() => handleCellClick(s.position_row!, s.position_column!)}>
                            <span className="font-mono text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded cursor-pointer">{s.position_label}</span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-sm text-gray-900 font-medium cursor-pointer" onClick={() => handleCellClick(s.position_row!, s.position_column!)}>{s.sample_code}</td>
                          <td className="px-4 py-2.5 text-sm text-gray-600">{s.patient_code || '—'}</td>
                          <td className="px-4 py-2.5 text-sm text-gray-600 capitalize">{s.sample_type}</td>
                          <td className="px-4 py-2.5">
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[s.status] || 'bg-gray-100 text-gray-500'}`}>
                              {STATUS_LABEL[s.status] || s.status}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-sm text-gray-600">
                            {s.volume !== null ? `${s.volume} ${s.units}` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* BULK EDIT DIALOG */}
      <Dialog open={showBulkEditDialog} onOpenChange={setShowBulkEditDialog}>
        <DialogContent className="bg-white border-gray-200 text-gray-900 max-w-md">
          <DialogHeader><DialogTitle>Edición masiva ({selectedIds.size} muestras)</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Estado</label>
              <select value={formData.status || ''} onChange={(e) => fb('status', e.target.value)} className="w-full p-2 border rounded-lg text-sm bg-white text-gray-900">
                <option value="">Sin cambios</option>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Proyecto</label>
              <Input value={formData.project || ''} onChange={(e) => fb('project', e.target.value)} placeholder="Nombre del proyecto" className="bg-white" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Tipo de muestra</label>
              <select value={formData.sample_type || ''} onChange={(e) => fb('sample_type', e.target.value)} className="w-full p-2 border rounded-lg text-sm bg-white text-gray-900">
                <option value="">Sin cambios</option>
                {SAMPLE_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </select>
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowBulkEditDialog(false)} className="flex-1">Cancelar</Button>
              <Button 
                onClick={() => {
                  const updates = { ...formData };
                  Object.keys(updates).forEach(key => {
                    if (updates[key as keyof Sample] === '' || updates[key as keyof Sample] === undefined) {
                      delete updates[key as keyof Sample];
                    }
                  });
                  bulkUpdateMutation.mutate({ ids: Array.from(selectedIds), updates });
                }} 
                disabled={bulkUpdateMutation.isPending}
                className="flex-1 bg-blue-600 text-white"
              >
                {bulkUpdateMutation.isPending ? 'Guardando...' : 'Guardar cambios'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ADD SAMPLE DIALOG */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="bg-white border-gray-200 text-gray-900 max-w-md">
          <DialogHeader>
            <DialogTitle>Añadir muestra en <span className="text-blue-600 font-mono">{selectedCell ? positionLabel(selectedCell.row, selectedCell.col) : ''}</span></DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (!form.sample_code.trim()) return setFormError('El código es obligatorio');
            const label = positionLabel(selectedCell!.row, selectedCell!.col);
            const payload = {
              sample_code: form.sample_code.trim(),
              patient_code: form.patient_code.trim() || null,
              project: form.project.trim() || null,
              sample_type: form.sample_type,
              subtype: form.subtype.trim() || null,
              volume: form.volume ? parseFloat(form.volume) : null,
              units: form.units,
              status: form.status,
              thaw_count: 0,
              max_thaws: parseInt(form.max_thaws) || 3,
              notes: form.notes.trim() || null,
              box_id: boxId!,
              position_row: selectedCell!.row,
              position_column: selectedCell!.col,
              position_label: label,
              laboratory: user!.laboratory,
              created_by: user!.id,
            };
            supabase.from('samples').insert([payload]).then(({ error }) => {
              if (error) setFormError(error.message);
              else {
                supabase.from('boxes').update({ occupancy: (box?.occupancy || 0) + 1 }).eq('id', boxId!).then(() => {
                  queryClient.invalidateQueries({ queryKey: ['box-samples', boxId] });
                  queryClient.invalidateQueries({ queryKey: ['box', boxId] });
                  closeAddDialog();
                });
              }
            });
          }} className="space-y-3 mt-2">
            {formError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{formError}</p>}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Código *</label>
              <Input value={form.sample_code} onChange={(e) => f('sample_code', e.target.value)} placeholder="SMP-001" className="border-gray-300" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">Paciente</label>
                <Input value={form.patient_code} onChange={(e) => f('patient_code', e.target.value)} className="border-gray-300" />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">Proyecto</label>
                <Input value={form.project} onChange={(e) => f('project', e.target.value)} className="border-gray-300" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="outline" onClick={closeAddDialog} className="flex-1">Cancelar</Button>
              <Button type="submit" className="flex-1 bg-blue-600 text-white">Añadir</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* SAMPLE DETAIL DIALOG */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="bg-white border-gray-200 text-gray-900 max-w-md">
          <DialogHeader><DialogTitle>Detalle de muestra</DialogTitle></DialogHeader>
          {selectedSample && (
            <div className="space-y-4 mt-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-2xl font-mono font-bold text-gray-900">{selectedSample.sample_code}</p>
                  <p className="text-sm text-blue-600 font-mono font-semibold">{selectedSample.position_label}</p>
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[selectedSample.status] || 'bg-gray-100 text-gray-500'}`}>
                  {STATUS_LABEL[selectedSample.status] || selectedSample.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-gray-400">Paciente</p><p className="font-medium">{selectedSample.patient_code || '—'}</p></div>
                <div><p className="text-gray-400">Tipo</p><p className="font-medium capitalize">{selectedSample.sample_type}</p></div>
                <div><p className="text-gray-400">Descongelaciones</p><p className="font-medium">{selectedSample.thaw_count} / {selectedSample.max_thaws}</p></div>
                <div><p className="text-gray-400">Proyecto</p><p className="font-medium">{selectedSample.project || '—'}</p></div>
              </div>
              <div className="flex gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => {
                  if (confirm(`¿Sacar muestra ${selectedSample.sample_code}?`)) {
                    supabase.from('samples').update({ status: 'used', thaw_count: selectedSample.thaw_count + 1 }).eq('id', selectedSample.id).then(() => {
                      queryClient.invalidateQueries({ queryKey: ['box-samples', boxId] });
                      setShowDetailDialog(false);
                    });
                  }
                }} className="flex-1 border-amber-200 text-amber-600 hover:bg-amber-50">
                  <ArrowUpFromLine className="w-4 h-4 mr-2" /> Sacar
                </Button>
                <Button variant="outline" onClick={() => {
                  if (confirm('¿Quitar muestra de esta posición?')) {
                    supabase.from('samples').update({ box_id: null, position_row: null, position_column: null, position_label: null }).eq('id', selectedSample.id).then(() => {
                      supabase.from('boxes').update({ occupancy: Math.max((box?.occupancy || 0) - 1, 0) }).eq('id', boxId!).then(() => {
                        queryClient.invalidateQueries({ queryKey: ['box-samples', boxId] });
                        queryClient.invalidateQueries({ queryKey: ['box', boxId] });
                        setShowDetailDialog(false);
                      });
                    });
                  }
                }} className="flex-1 border-red-200 text-red-500 hover:bg-red-50">
                  <Trash2 className="w-4 h-4 mr-2" /> Quitar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* QR DIALOG */}
      <Dialog open={showQrDialog} onOpenChange={setShowQrDialog}>
        <DialogContent className="bg-white border-gray-200 text-gray-900 max-w-xs text-center">
          <DialogHeader><DialogTitle>Código QR — {box.name}</DialogTitle></DialogHeader>
          <div className="mt-4 space-y-4">
            <div className="flex justify-center">
              <div className="p-3 bg-white border border-gray-200 rounded-xl shadow-sm inline-block">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(boxId!)}&size=200x200&margin=10&format=png`} alt="QR" className="w-48 h-48" />
              </div>
            </div>
            <p className="text-xs text-gray-400 font-mono break-all">{boxId}</p>
            <Button variant="outline" onClick={() => setShowQrDialog(false)} className="w-full">Cerrar</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* EDIT BOX DIALOG */}
      <Dialog open={showEditBoxDialog} onOpenChange={setShowEditBoxDialog}>
        <DialogContent className="bg-white border-gray-200 text-gray-900 max-w-sm">
          <DialogHeader><DialogTitle>Editar caja</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Nombre *</label>
              <Input value={editBoxName} onChange={(e) => setEditBoxName(e.target.value)} className="border-gray-300" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Descripción</label>
              <Input value={editBoxDesc} onChange={(e) => setEditBoxDesc(e.target.value)} className="border-gray-300" />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setShowEditBoxDialog(false)} className="flex-1">Cancelar</Button>
              <Button onClick={() => {
                supabase.from('boxes').update({ name: editBoxName.trim(), description: editBoxDesc.trim() || null }).eq('id', boxId!).then(() => {
                  queryClient.invalidateQueries({ queryKey: ['box', boxId] });
                  setShowEditBoxDialog(false);
                });
              }} className="flex-1 bg-blue-600 text-white">Guardar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}