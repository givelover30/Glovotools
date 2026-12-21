import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase env vars are missing — authentication features will not work.');
}

// createClient throws synchronously if given an empty/missing URL, which would crash the
// entire app before React even renders — including every guest-only tool that has nothing
// to do with auth. Falling back to a placeholder keeps the app running; auth calls will just
// fail gracefully (handled as errors in AuthContext) instead of taking the whole site down.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);
