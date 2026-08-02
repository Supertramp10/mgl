import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client for server components and route handlers.
 * Reads the signed-in user's session from cookies, so every query runs
 * as that user and RLS policies apply to them specifically.
 */
export async function getServerSupabase() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // Safe to ignore — middleware or a route handler refreshes them.
          }
        },
      },
    }
  );
}

/** The signed-in user's profile row, or null if signed out. */
export async function getCurrentProfile() {
  const supabase = await getServerSupabase();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id,handle,display_name,avatar_url,is_admin,province,city,main_role,mmr")
    .eq("id", user.id)
    .maybeSingle();

  return data ?? null;
}
