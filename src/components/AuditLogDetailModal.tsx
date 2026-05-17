import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function AuditLogDetailModal({ log, open, onClose }: { log: any; open: boolean; onClose: () => void }) {
  if (!log) return null;
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-white text-gray-900">
        <DialogHeader><DialogTitle>Detalle del cambio: {log.action} ({log.entity_type})</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-4 text-xs font-mono mt-4">
          <div className="bg-red-50 p-3 rounded">
            <h4 className="font-bold text-red-800 mb-2">Valores Anteriores</h4>
            <pre className="overflow-auto">{JSON.stringify(log.old_values, null, 2)}</pre>
          </div>
          <div className="bg-green-50 p-3 rounded">
            <h4 className="font-bold text-green-800 mb-2">Nuevos Valores</h4>
            <pre className="overflow-auto">{JSON.stringify(log.new_values, null, 2)}</pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}