import Link from "next/link";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leagues" };

type Division = {
  id: string;
  name: string;
  tier: number;
  format: string;
  best_of: number;
  max_teams: number;
  points_per_win: number;
  registration_closes: string | null;
};

const dateFmt = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "long",
  timeZone: "Africa/Johannesburg",
});

function daysUntil(iso: string | null) {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  return Math.ceil(ms / 86_400_000);
}

export default async function LeaguesPage() {
  const supabase = getSupabase();

  const [seasonRes, divisionsRes, regsRes] = await Promise.all([
    supabase.from("seasons").select("name,starts_on").eq("is_active", true).maybeSingle(),
    supabase
      .from("divisions")
      .select("id,name,tier,format,best_of,max_teams,points_per_win,registration_closes")
      .order("tier"),
    supabase.from("registrations").select("division_id").eq("status", "approved"),
  ]);

  const error = divisionsRes.error ?? regsRes.error;
  if (error) {
    return (
      <main className="wrap">
        <h1 className="page-title">Leagues</h1>
        <div className="notice notice-error">
          <strong>Could not load leagues.</strong>
          <p>{error.message}</p>
        </div>
      </main>
    );
  }

  const divisions = (divisionsRes.data ?? []) as Division[];
  const regs = (regsRes.data ?? []) as { division_id: string }[];
  const seasonName = seasonRes.data?.name ?? "Season One";

  const countFor = (id: string) =>
    regs.filter((r) => r.division_id === id).length;

  return (
    <main className="wrap">
      <header className="page-head">
        <div>
          <p className="eyebrow">{seasonName}</p>
          <h1 className="page-title">Leagues</h1>
        </div>
        <p className="muted sm">
          Structured competition across South Africa. Dota 2.
        </p>
      </header>

      {divisions.map((d) => {
        const taken = countFor(d.id);
        const pct = Math.min(100, Math.round((taken / d.max_teams) * 100));
        const closing = daysUntil(d.registration_closes);
        const open = closing !== null && closing > 0;

        return (
          <section className={`league-card tier-${d.tier}`} key={d.id}>
            <div className="league-main">
              <p className="muted xs upper">{seasonName}</p>
              <h2 className="league-name">{d.name}</h2>
              <p className="muted sm league-blurb">{blurbFor(d.tier)}</p>

              <ul className="league-meta">
                <li>
                  <span className="mono">{d.max_teams}</span> team slots
                </li>
                <li>{d.format}</li>
                <li>Best of {d.best_of}</li>
                <li>
                  <span className="mono">{d.points_per_win}</span> pts per win
                </li>
              </ul>
            </div>

            <div className="league-side">
              {open ? (
                <p className="reg-open">
                  <span className="dot" />
                  Registration open
                  {closing !== null && (
                    <span className="muted"> · closes in {closing} days</span>
                  )}
                </p>
              ) : (
                <p className="reg-closed">Registration closed</p>
              )}

              <div className="capacity">
                <div className="capacity-bar">
                  <div className="capacity-fill" style={{ width: `${pct}%` }} />
                </div>
                <p className="muted xs">
                  <span className="mono">{taken}</span> of{" "}
                  <span className="mono">{d.max_teams}</span> slots filled
                </p>
              </div>

              {d.registration_closes && (
                <p className="muted xs">
                  Closes {dateFmt.format(new Date(d.registration_closes))}
                </p>
              )}

              <div className="league-actions">
                <Link href="/login" className="btn btn-primary small">
                  Register a team
                </Link>
                {d.tier === 1 && (
                  <Link href="/standings" className="btn btn-ghost small">
                    Standings
                  </Link>
                )}
              </div>
            </div>
          </section>
        );
      })}

      <div className="panel pad">
        <h2 className="section-title" style={{ marginTop: 0 }}>
          How promotion works
        </h2>
        <p className="sm muted">
          Every division runs a group stage followed by playoffs. Winners of
          Division 1 and Division 2 earn promotion for the following season, and
          the bottom teams in each division above are relegated. Start where
          your team fits and climb.
        </p>
      </div>
    </main>
  );
}

function blurbFor(tier: number) {
  if (tier === 1) return "The top division. For the best teams in Mzansi.";
  if (tier === 2) return "Competitive matches. Prove your strength.";
  return "For rising teams. Climb the ladder.";
}
