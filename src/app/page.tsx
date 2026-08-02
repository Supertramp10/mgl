import Link from "next/link";
import { getSupabase, type Team, type StandingRow } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type UpcomingMatch = {
  id: string;
  team_a: string;
  team_b: string;
  scheduled_at: string;
  best_of: number;
};

type Division = {
  id: string;
  name: string;
  tier: number;
  format: string;
  best_of: number;
  max_teams: number;
  registration_closes: string | null;
};

const SAST = "Africa/Johannesburg";
const dayFmt = new Intl.DateTimeFormat("en-ZA", {
  day: "2-digit",
  month: "short",
  timeZone: SAST,
});
const timeFmt = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: SAST,
});

export default async function HomePage() {
  const supabase = getSupabase();

  const [
    teamsRes,
    playersRes,
    playedRes,
    seasonRes,
    divisionsRes,
    upcomingRes,
    standingsRes,
  ] = await Promise.all([
    supabase.from("teams").select("id,name,tag,city,province,verified"),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("status", "confirmed"),
    supabase.from("seasons").select("name").eq("is_active", true).maybeSingle(),
    supabase
      .from("divisions")
      .select("id,name,tier,format,best_of,max_teams,registration_closes")
      .order("tier"),
    supabase
      .from("matches")
      .select("id,team_a,team_b,scheduled_at,best_of")
      .eq("status", "scheduled")
      .order("scheduled_at")
      .limit(3),
    supabase.from("standings").select("*"),
  ]);

  const teams = (teamsRes.data ?? []) as Team[];
  const divisions = (divisionsRes.data ?? []) as Division[];
  const upcoming = (upcomingRes.data ?? []) as UpcomingMatch[];
  const standings = ((standingsRes.data ?? []) as StandingRow[])
    .sort((a, b) => a.position - b.position)
    .slice(0, 3);

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const provinces = new Set(teams.map((t) => t.province).filter(Boolean));
  const seasonName = seasonRes.data?.name ?? "Season One";

  const stats = [
    { n: String(provinces.size), label: "Provinces represented" },
    { n: String(teams.length), label: "Teams registered" },
    { n: String(playersRes.count ?? 0), label: "Players registered" },
    { n: String(playedRes.count ?? 0), label: "Matches played" },
    { n: seasonName, label: "Current season" },
  ];

  return (
    <>
      <section className="hero">
        <div className="hero-sky" />
        <svg
          className="hero-skyline"
          viewBox="0 0 1200 260"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* City towers */}
          <path
            d="M0,260 L0,160 L70,160 L70,128 L150,128 L150,160 L210,160 L210,100 L224,100 L224,62 L233,62 L233,100 L252,100 L252,160 L310,160 L310,138 L352,138 L352,160 L410,160 L410,112 L452,112 L452,160 L486,160 L486,92 L498,92 L498,48 L506,48 L506,92 L526,92 L526,160 L580,160 L580,142 L632,142 L632,160 L690,160 L690,118 L732,118 L732,160 L800,160 L800,134 L852,134 L852,160 L1200,160 L1200,260 Z"
            fill="rgba(4,10,9,0.72)"
          />
          {/* Table Mountain — flat top, Devil's Peak to the right */}
          <path
            d="M0,260 L0,214 L120,214 L200,196 L300,186 L560,184 L760,186 L850,178 L900,150 L940,178 L1010,196 L1080,214 L1200,214 L1200,260 Z"
            fill="#050b0a"
          />
        </svg>

        <div className="hero-inner">
          <p className="eyebrow">
            Mzansi Gaming League · {seasonName} registrations open
          </p>
          <h1 className="hero-title">
            Where
            <br />
            <span className="pos">South Africa</span>
            <br />
            competes.
          </h1>
          <p className="hero-sub">
            The home of competitive gaming. Join structured leagues, compete
            against the best teams in Mzansi, and rise through the ranks.
          </p>
          <div className="hero-actions">
            <Link href="/leagues" className="btn btn-primary">
              Join the league
            </Link>
            <Link href="/standings" className="btn btn-ghost">
              View standings
            </Link>
          </div>
        </div>
      </section>

      <div className="stat-strip">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-n mono">{s.n}</div>
            <div className="stat-l">{s.label}</div>
          </div>
        ))}
      </div>

      <main className="wrap home-grid">
        <section>
          <h2 className="section-title">Next up</h2>
          <div className="panel">
            {upcoming.length === 0 ? (
              <p className="empty">No fixtures scheduled.</p>
            ) : (
              upcoming.map((m) => {
                const date = new Date(m.scheduled_at);
                return (
                  <Link href="/matches" className="next-row" key={m.id}>
                    <span className="mono next-when">
                      {dayFmt.format(date)} · {timeFmt.format(date)}
                    </span>
                    <span className="next-teams">
                      <span className="crest sm">
                        {teamById.get(m.team_a)?.tag ?? "—"}
                      </span>
                      <span>{teamById.get(m.team_a)?.name ?? "TBD"}</span>
                      <span className="muted xs">vs</span>
                      <span>{teamById.get(m.team_b)?.name ?? "TBD"}</span>
                      <span className="crest sm">
                        {teamById.get(m.team_b)?.tag ?? "—"}
                      </span>
                    </span>
                  </Link>
                );
              })
            )}
            <Link href="/matches" className="panel-foot">
              All matches →
            </Link>
          </div>

          <h2 className="section-title">Divisions</h2>
          {divisions.map((d) => (
            <div className={`division-card tier-${d.tier}`} key={d.id}>
              <div>
                <p className="muted xs upper">{seasonName}</p>
                <h3 className="division-name">{d.name}</h3>
                <p className="muted sm">
                  {d.max_teams} teams · {d.format} · Best of {d.best_of}
                </p>
              </div>
              <Link href="/leagues" className="btn btn-ghost small">
                Details
              </Link>
            </div>
          ))}
        </section>

        <aside>
          <h2 className="section-title">Top of the table</h2>
          <div className="panel">
            {standings.length === 0 ? (
              <p className="empty">No results yet.</p>
            ) : (
              standings.map((row) => (
                <div className="mini-row" key={row.team_id}>
                  <span className="mono mini-pos">{row.position}</span>
                  <span className="crest sm">
                    {teamById.get(row.team_id)?.tag ?? "—"}
                  </span>
                  <span className="mini-name">
                    {teamById.get(row.team_id)?.name ?? "Unknown"}
                  </span>
                  <span className="mono mini-pts">{row.points}</span>
                </div>
              ))
            )}
            <Link href="/standings" className="panel-foot">
              Full standings →
            </Link>
          </div>

          <h2 className="section-title">Represented</h2>
          <div className="panel pad">
            <p className="sm muted">
              Teams competing from {provinces.size} of South Africa&apos;s nine
              provinces.
            </p>
            <div className="province-tags">
              {[...provinces].sort().map((p) => (
                <span className="tag" key={p as string}>
                  {p}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </>
  );
}
