import Link from "next/link";
import { getSupabase, type Team, type StandingRow } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teams" };

type TeamRow = Team & { slug: string; about: string | null };

export default async function TeamsPage() {
  const supabase = getSupabase();

  const [teamsRes, standingsRes] = await Promise.all([
    supabase
      .from("teams")
      .select("id,name,tag,slug,city,province,verified,about")
      .order("name"),
    supabase.from("standings").select("*"),
  ]);

  const error = teamsRes.error ?? standingsRes.error;
  if (error) {
    return (
      <main className="wrap">
        <h1 className="page-title">Teams</h1>
        <div className="notice notice-error">
          <strong>Could not load teams.</strong>
          <p>{error.message}</p>
        </div>
      </main>
    );
  }

  const teams = (teamsRes.data ?? []) as TeamRow[];
  const standings = (standingsRes.data ?? []) as StandingRow[];
  const recordFor = (id: string) => standings.find((s) => s.team_id === id);

  // Group by province so the page reads as a map of the country.
  const byProvince = new Map<string, TeamRow[]>();
  for (const team of teams) {
    const key = team.province ?? "Unassigned";
    byProvince.set(key, [...(byProvince.get(key) ?? []), team]);
  }
  const provinces = [...byProvince.keys()].sort();

  return (
    <main className="wrap">
      <header className="page-head">
        <div>
          <p className="eyebrow">Season One</p>
          <h1 className="page-title">Teams</h1>
        </div>
        <p className="muted sm">
          <span className="mono">{teams.length}</span> teams across{" "}
          <span className="mono">{provinces.length}</span> provinces.
        </p>
      </header>

      {teams.length === 0 && (
        <div className="notice">
          <strong>No teams yet.</strong>
          <p>Teams appear here once they have registered for a division.</p>
        </div>
      )}

      {provinces.map((province) => (
        <section key={province}>
          <h2 className="section-title">{province}</h2>
          <div className="team-grid">
            {byProvince.get(province)!.map((team) => {
              const rec = recordFor(team.id);
              return (
                <Link
                  href={`/teams/${team.slug}`}
                  className="team-card"
                  key={team.id}
                >
                  <span className="crest lg">{team.tag}</span>
                  <span className="team-card-body">
                    <span className="team-card-name">
                      {team.name}
                      {team.verified && <span className="verified">✓</span>}
                    </span>
                    <span className="muted xs block">{team.city}</span>
                    {rec ? (
                      <span className="team-card-rec mono">
                        <span className="pos">{rec.wins}</span>
                        <span className="muted">–</span>
                        <span className="neg">{rec.losses}</span>
                        <span className="muted xs"> · {rec.points} pts</span>
                      </span>
                    ) : (
                      <span className="muted xs team-card-rec">
                        No matches played
                      </span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
