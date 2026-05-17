import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/AppLayout';
import { QrScannerDialog } from '@/components/QrScannerDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Snowflake, Package2, FlaskConical, Search, QrCode, 
  ChevronRight, Thermometer, MapPin, ArrowRight 
} from 'lucide-react';
import type { Freezer } from '@/types';

const TYPE_COLORS: Record<string, string> = {
  blood: '#ef4444', serum: '#f97316', plasma: '#eab308', tissue: '#22c55e',
  dna: '#06b6d4', rna: '#3b82f6', urine: '#8b5cf6', csf: '#ec4899',
  saliva: '#14b8a6', protein: '#f59e0b', other: '#6b7280',
};

const STATUS_COLORS: Record<string, string> = {
  active: '#22c55e', used: '#f59e0b', discarded: '#ef4444',
  archived: '#9ca3af', contaminated: '#dc2626',
};

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  
  const statsQuery = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const [freezersRes, boxesRes, samplesRes] = await Promise.all([
        supabase.from('freezers').select('id, name, temperature, location, image_url, shelf_count').order('created_at', { ascending: false }),
        supabase.from('boxes').select('id', { count: 'exact', head: true }),
        supabase.from('samples').select('id, status, sample_type'),
      ]);
      
      const sampleData = (samplesRes.data || []) as Array<{ id: string; status: string; sample_type: string }>;
      const byType: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      sampleData.forEach((s) => {
        byType[s.sample_type] = (byType[s.sample_type] || 0) + 1;
        byStatus[s.status] = (byStatus[s.status] || 0) + 1;
      });

      return {
        freezers: (freezersRes.data || []) as Freezer[],
        totalBoxes: boxesRes.count || 0,
        totalSamples: sampleData.length,
        byType: Object.entries(byType).map(([name, value]) => ({ name, value })),
        byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      };
    },
    enabled: !!user,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/samples?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <AppLayout>
      <div className="p-8 space-y-8 max-w-7xl mx-auto">
        {/* Welcome & Quick Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Hola, {user?.full_name?.split(' ')[0] || 'Investigador'}</h1>
            <p className="text-gray-500 text-sm">Bienvenido al panel de control de CryoVault.</p>
          </div>
          
          <div className="flex items-center gap-3">
            <form onSubmit={handleSearch} className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input 
                placeholder="Buscar muestra..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white border-gray-200"
              />
            </form>
            <Button 
              onClick={() => setIsScannerOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            >
              <QrCode className="w-4 h-4 mr-2" /> Escanear
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
              <Snowflake className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Congeladores</p>
              <p className="text-2xl font-bold text-gray-900">{statsQuery.data?.freezers.length || 0}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-cyan-50 flex items-center justify-center text-cyan-600">
              <Package2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Cajas Activas</p>
              <p className="text-2xl font-bold text-gray-900">{statsQuery.data?.totalBoxes || 0}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-green-50 flex items-center justify-center text-green-600">
              <FlaskConical className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Total Muestras</p>
              <p className="text-2xl font-bold text-gray-900">{statsQuery.data?.totalSamples || 0}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Freezers List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Congeladores</h2>
              <Link to="/freezers" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                Ver todos <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {statsQuery.isLoading ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="h-32 bg-gray-100 animate-pulse rounded-xl" />
                ))
              ) : statsQuery.data?.freezers.slice(0, 4).map((f) => (
                <Link 
                  key={f.id} 
                  to={`/freezers/${f.id}`}
                  className="bg-white border border-gray-100 rounded-xl p-4 hover:shadow-md hover:border-blue-100 transition-all group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                        <Snowflake className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">{f.name}</h3>
                        <p className="text-xs text-gray-400 flex items-center gap-1"><MapPin className="w-3 h-3" /> {f.location || 'Sin ubicación'}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-400 transition-colors" />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 flex items-center gap-1">
                      <Thermometer className="w-3 h-3" /> {f.temperature}°C
                    </span>
                    <span className="text-[10px] font-medium text-gray-500">{f.shelf_count} baldas</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Charts Summary */}
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 mb-4">Distribución por Tipo</h3>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statsQuery.data?.byType || []}>
                    <XAxis dataKey="name" hide />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      cursor={{ fill: 'transparent' }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {statsQuery.data?.byType.map((e) => (
                        <Cell key={e.name} fill={TYPE_COLORS[e.name] || '#6b7280'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 mb-4">Estado de Muestras</h3>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie 
                      data={statsQuery.data?.byStatus || []} 
                      dataKey="value" 
                      nameKey="name" 
                      innerRadius={50} 
                      outerRadius={70}
                      paddingAngle={5}
                    >
                      {statsQuery.data?.byStatus.map((e) => (
                        <Cell key={e.name} fill={STATUS_COLORS[e.name] || '#6b7280'} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>

      <QrScannerDialog 
        open={isScannerOpen} 
        onClose={() => setIsScannerOpen(false)} 
      />
    </AppLayout>
  );
}