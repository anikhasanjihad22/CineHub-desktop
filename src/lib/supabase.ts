import {createClient} from '@supabase/supabase-js';

// Public (publishable) key only - safe to ship. Override with VITE_SUPABASE_URL / VITE_SUPABASE_KEY at build time.
// NEVER put the secret (sb_secret_...) key in this app.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://bqcttwgojanboncuqtqp.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_qeH3V60TyI5iMopQeWyKCw_XAONGpbr';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce'},
});

export interface ServerRow {
  id: string;
  label: string;
  source_url: string;
  manifest_url: string | null;
  provider_value: string | null;
  logo_url?: string | null;
  position: number;
  hidden_providers?: string[] | null;
}
