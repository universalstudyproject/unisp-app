import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const isBrowser = typeof window !== "undefined";

function createSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    const message =
      "ERREUR: NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY mancanti.";

    // Evita di bloccare il prerendering in build se le env non sono iniettate
    if (!isBrowser && process.env.NODE_ENV === "production") {
      console.warn(message);
      return createClient(
        "https://placeholder.supabase.co",
        "placeholder-anon-key",
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
    }

    throw new Error(message);
  }

  return createClient(supabaseUrl, supabaseAnonKey);
}

// Client Supabase condiviso per l'applicazione
export const supabase = createSupabaseClient();
