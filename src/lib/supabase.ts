import { createClient } from '@supabase/supabase-js';

const FALLBACK_URL = 'https://okskyqsaztlbhorenftn.supabase.co';
const FALLBACK_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rc2t5cXNhenRsYmhvcmVuZnRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMTE0MDksImV4cCI6MjExMTU4NzQwOX0.XNh6IEFebiTlcP3iR7ie1103K2Se_1Y8leUHD5IWQgI';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || FALLBACK_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
