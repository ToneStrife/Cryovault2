import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Sample, SampleFormData } from '@/types';

export function SampleEditForm({ data, onChange, excludeName = false }: { data: any, onChange: (d: any) => void, excludeName?: boolean }) {
  return (
    <div className="space-y-4">
      {!excludeName && (
        <div className="space-y-1">
          <label className="text-sm font-medium">Código</label>
          <Input value={data.sample_code || ''} onChange={(e) => onChange({...data, sample_code: e.target.value})} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Proyecto</label>
          <Input value={data.project || ''} onChange={(e) => onChange({...data, project: e.target.value})} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Volumen</label>
          <Input type="number" value={data.volume || ''} onChange={(e) => onChange({...data, volume: e.target.value})} />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Notas</label>
        <Input value={data.notes || ''} onChange={(e) => onChange({...data, notes: e.target.value})} />
      </div>
    </div>
  );
}