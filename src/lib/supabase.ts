import { createClient } from "@supabase/supabase-js";

/**
 * Read-only Supabase client using the publishable key.
 * Every query runs through the row-level security policies in the schema,
 * so this is safe to use anywhere — server or browser.
 */
export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase environment variables are missing. Check .dev.vars locally, " +
        "and Settings > Builds > Build variables in the Cloudflare dashboard."
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false },
  });
}

export type StandingRow = {
  division_id: string;
  group_id: string | null;
  team_id: string;
  played: number;
  wins: number;
  losses: number;
  maps_for: number;
  maps_against: number;
  map_diff: number;
  points: number;
  position: number;
};

export type Team = {
  id: string;
  name: string;
  tag: string;
  city: string | null;
  province: string | null;
  verified: boolean;
};

export type Group = {
  id: string;
  name: string;
  division_id: string;
  advance_count: number;
};
