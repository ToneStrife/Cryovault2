import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = "https://yyfthcebyqylhjkrzsph.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl5ZnRoY2VieXF5bGhqa3J6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4NjA3NzcsImV4cCI6MjA5NDQzNjc3N30.9n7aM1ZyUkuZBlIu_SZXgqJ-Oaocd6IcioRq3vXYC5Y";

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export default supabase;
