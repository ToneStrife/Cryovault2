import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FlaskConical, Package2, AlertCircle } from 'lucide-react';
import type { Sample } from '@/types';

interface Props {
  samples: Sample[];
}

export function InventoryReport({ samples }: Props) {
  const total = samples.length;
  const inBox = samples.filter((s) => s.box_id !== null).length;
  const outBox = total - inBox;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Total muestras</CardTitle>
          <FlaskConical className="w-4 h-4 text-blue-500" />
        </CardHeader>
        <CardContent><div className="text-2xl font-bold">{total}</div></CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">En almacenamiento</CardTitle>
          <Package2 className="w-4 h-4 text-green-500" />
        </CardHeader>
        <CardContent><div className="text-2xl font-bold">{inBox}</div></CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Sin ubicación</CardTitle>
          <AlertCircle className="w-4 h-4 text-amber-500" />
        </CardHeader>
        <CardContent><div className="text-2xl font-bold">{outBox}</div></CardContent>
      </Card>
    </div>
  );
}