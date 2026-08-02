"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { getBrowserSupabase } from "@/lib/supabase-browser";

export default function LoginPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const params = useSearchParams();
  const failed = params.get("error");

  async function signIn(provider: "discord" | "google") {
    setBusy(provider);
    const supabase = getBrowserSupabase();

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setBusy(null);
      alert(error.message);
    }
  }

  return (
    <main className="wrap login-wrap">
      <div className="panel login-card">
        <p className="eyebrow">Mzansi Gaming League</p>
        <h1 className="login-title">Sign in</h1>
        <p className="muted sm login-blurb">
          Create a team, register for a division, and submit your match results.
        </p>

        {failed && (
          <div className="notice notice-error login-error">
            <strong>Sign-in failed.</strong>
            <p>Something went wrong on the way back. Give it another go.</p>
          </div>
        )}

        <button
          className="oauth-btn discord"
          onClick={() => signIn("discord")}
          disabled={busy !== null}
        >
          {busy === "discord" ? "Redirecting…" : "Continue with Discord"}
        </button>

        <button
          className="oauth-btn google"
          onClick={() => signIn("google")}
          disabled={busy !== null}
        >
          {busy === "google" ? "Redirecting…" : "Continue with Google"}
        </button>

        <p className="muted xs login-foot">
          Most MGL players sign in with Discord — it&apos;s the same account you
          use for team comms and match coordination.
        </p>
      </div>
    </main>
  );
}
