import { useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DndContext, DragOverlay, closestCenter, MouseSensor, TouchSensor, useSensor, useSensors,
  useDraggable, useDroppable,
} from '@dnd-kit/core';
import type { DragStartEvent, DragEndEvent } from '@dnd-kit/core';
import {
  ChevronLeft, Plus, Snowflake, MapPin, Thermometer, Pencil, Layers, Package, Upload, X, ChevronDown, ChevronRight, LogOut,
} from 'lucide-react';
import type { Freezer, Box as BoxType, Rack } from '@/types';

interface BoxFormData {
  name: string; description: string; rows: string; columns: string;
  box_type: string; shelf_number: string; rack_id: string;
}

const emptyBoxForm: BoxFormData = { name: '', description: '', rows: '9', columns: '9', box_type: 'standard', shelf_number: '', rack_id: '' };

function DraggableBoxCard({ box, freezerId, onEdit, onUnassign }: { box: BoxType; freezerId: string; onEdit: (b: BoxType) => void; onUnassign: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: box.id });
  
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`bg-white border border-gray-200 rounded-lg p-3 shadow-sm cursor-grab select-none active:cursor-grabbing touch-none ${isDragging ? 'opacity-30' : 'opacity-100'}`}
      style={{ transform: isDragging ? 'scale(1.05)' : undefined }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-900 truncate">{box.name}</span>
        <div className="flex items-center">
           <button onClick={(e) => { e.stopPropagation(); onUnassign(box.id); }} className="p-1 hover:bg-gray-100 rounded"><LogOut className="w-3 h-3 text-gray-400" /></button>
           <button onClick={(e) => { e.stopPropagation(); onEdit(box); }} className="p-1 hover:bg-gray-100 rounded"><Pencil className="w-3 h-3 text-gray-400" /></button>
        </div>
      </div>
    </div>
  );
}

function DroppableZone({ id, children, label }: { id: string; children: React.ReactNode; label?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`p-3 rounded-xl transition-colors border-2 ${isOver ? 'bg-blue-50 border-blue-300' : 'border-dashed border-gray-200'}`}>
      {label && <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">{label}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">{children}</div>
    </div>
  );
}

export function FreezerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [editBox, setEditBox] = useState<BoxType | null>(null);
  const [form, setForm] = useState<BoxFormData>(emptyBoxForm);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 100, tolerance: 5 } })
  );

  const { data: boxes = [] } = useQuery({
    queryKey: ['boxes', id],
    queryFn: async () => {
      const { data } = await supabase.from('boxes').select('*').eq('freezer_id', id!);
      return data as BoxType[];
    },
    enabled: !!id,
  });

  const moveBox = useMutation({
    mutationFn: async ({ boxId, shelfNumber, rackId }: { boxId: string; shelfNumber: number | null; rackId: string | null }) => {
      await supabase.from('boxes').update({ shelf_number: shelfNumber, rack_id: rackId }).eq('id', boxId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['boxes', id] }),
  });

  const handleDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const boxId = String(active.id);
    const target = String(over.id);
    
    if (target.startsWith('shelf_')) moveBox.mutate({ boxId, shelfNumber: parseInt(target.replace('shelf_', '')), rackId: null });
    else if (target === 'unassigned') moveBox.mutate({ boxId, shelfNumber: null, rackId: null });
  };

  return (
    <AppLayout>
      <div className="p-8">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={handleDragEnd}>
          <div className="space-y-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <DroppableZone key={i + 1} id={`shelf_${i + 1}`} label={`Balda ${i + 1}`}>
                {boxes.filter(b => b.shelf_number === i + 1).map(b => (
                  <DraggableBoxCard key={b.id} box={b} freezerId={id!} onEdit={setEditBox} onUnassign={(bid) => moveBox.mutate({ boxId: bid, shelfNumber: null, rackId: null })} />
                ))}
              </DroppableZone>
            ))}
            <DroppableZone id="unassigned" label="Sin asignar">
              {boxes.filter(b => !b.shelf_number).map(b => (
                <DraggableBoxCard key={b.id} box={b} freezerId={id!} onEdit={setEditBox} onUnassign={() => {}} />
              ))}
            </DroppableZone>
          </div>
          <DragOverlay>{activeId ? <div className="bg-blue-600 text-white p-3 rounded-lg shadow-xl cursor-grabbing">Moviendo...</div> : null}</DragOverlay>
        </DndContext>
      </div>
    </AppLayout>
  );
}