import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { DndContext, DragOverlay, closestCorners, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, Layers, Package, GripVertical, Plus } from 'lucide-react';
import type { Freezer, Box as BoxType } from '@/types';

function SortableBox({ box }: { box: BoxType }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: box.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  
  return (
    <div ref={setNodeRef} style={style} className="bg-white border p-3 rounded-lg shadow-sm flex items-center gap-3 mb-2">
      <div {...attributes} {...listeners} className="cursor-grab text-gray-300"><GripVertical className="w-5 h-5" /></div>
      <div className="flex-1">
        <p className="font-medium text-sm">{box.name}</p>
        <p className="text-xs text-gray-500">{box.rows}x{box.columns} • {box.occupancy} muestras</p>
      </div>
    </div>
  );
}

export function FreezerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const { data: boxes = [] } = useQuery({
    queryKey: ['boxes', id],
    queryFn: async () => {
      const { data } = await supabase.from('boxes').select('*').eq('freezer_id', id!);
      return data as BoxType[];
    },
    enabled: !!id,
  });

  const moveBox = useMutation({
    mutationFn: async ({ boxId, shelfNumber }: { boxId: string; shelfNumber: number | null }) => {
      await supabase.from('boxes').update({ shelf_number: shelfNumber }).eq('id', boxId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['boxes', id] }),
  });

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (!over) return;
    const shelfNum = over.id === 'unassigned' ? null : parseInt(over.id.replace('shelf-', ''));
    moveBox.mutate({ boxId: active.id, shelfNumber: shelfNum });
  };

  return (
    <AppLayout>
      <div className="p-8">
        <Link to="/freezers" className="flex items-center text-gray-500 mb-6"><ChevronLeft /> Volver</Link>
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd} onDragStart={(e) => setActiveId(e.active.id)}>
          <div className="grid grid-cols-4 gap-6">
            {[1, 2, 3].map((num) => (
              <div key={num} id={`shelf-${num}`} className="bg-gray-100 p-4 rounded-xl">
                <h3 className="font-bold mb-4 flex items-center gap-2"><Layers /> Balda {num}</h3>
                <SortableContext items={boxes.filter(b => b.shelf_number === num).map(b => b.id)} strategy={verticalListSortingStrategy}>
                  {boxes.filter(b => b.shelf_number === num).map(b => <SortableBox key={b.id} box={b} />)}
                </SortableContext>
              </div>
            ))}
            <div id="unassigned" className="bg-gray-200 p-4 rounded-xl">
              <h3 className="font-bold mb-4">Sin asignar</h3>
              {boxes.filter(b => !b.shelf_number).map(b => <SortableBox key={b.id} box={b} />)}
            </div>
          </div>
          <DragOverlay>{activeId ? <div className="bg-blue-500 text-white p-4 rounded shadow-lg">Arrastrando...</div> : null}</DragOverlay>
        </DndContext>
      </div>
    </AppLayout>
  );
}