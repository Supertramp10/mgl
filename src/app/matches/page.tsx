import { getSupabase, type Team, type Group } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Matches — Mzansi Gaming League",
  description: "Upcoming fixtures and recent results from MGL Season One.",
};

type Match = {
  id: string;
  group_id: string | null;
  team_a: string;
  team_b: string;
  scheduled_at: string;
  best_of: number;
  status: string;
  score_a: number;
  score_b: number;
  winner_id: string | null;
};

// All MGL fixtures are scheduled in South African time regardless of
// where the page is being rendered or read.
const SAST = "Africa/Johannesburg";

const dayFmt = new Intl.DateTimeFormat("en-ZA", {
  day: "2-digit",
  timeZone: SAST,
});
const monthFmt = new Intl.DateTimeFormat("en-ZA", {
  month: "short",
  timeZone: SAST,
});
const timeFmt = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: SAST,
});

export default async function MatchesPage() {
  const supabase = getSupabase();

  const [matchesRes, teamsRes, groupsRes] = await Promise.all([
    supabase
      .from("matches")
      .select(
        "id,group_id,team_a,team_b,scheduled_at,best_of,status,score_a,score_b,winner_id"
      ),
    supabase.from("teams").select("id,name,tag,city,province,verified"),
    supabase.from("groups").select("id,name,division_id,advance_count"),
  ]);

  const error = matchesRes.error ?? teamsRes.error ?? groupsRes.error;
  if (error) {
    return (
      <main className="wrap">
        <h1 className="page-title">Matches</h1>
        <div className="notice notice-error">
          <strong>Could not load matches.</strong>
          <p>{error.message}</p>
        </div>
      </main>
    );
  }

  const matches = (matchesRes.data ?? []) as Match[];
  const teams = (teamsRes.data ?? []) as Team[];
  const groups = (groupsRes.data ?? []) as Group[];

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const groupById = new Map(groups.map((g) => [g.id, g]));

  const upcoming = matches
    .filter((m) => m.status === "scheduled" || m.status === "live")
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

  const results = matches
    .filter((m) => m.status === "confirmed")
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));

  return (
    <main className="wrap">
      <header className="page-head">
        <div>
          <p className="eyebrow">Season One · Premier Division</p>
          <h1 className="page-title">Matches</h1>
        </div>
        <p className="muted sm">All times shown in SAST.</p>
      </header>

      <h2 className="section-title">Upcoming</h2>
      <section className="panel">
        {upcoming.length === 0 ? (
          <p className="empty">No fixtures scheduled right now.</p>
        ) : (
          upcoming.map((match) => {
            const date = new Date(match.scheduled_at);
            return (
              <article key={match.id} className="match-row">
                <div className="match-when">
                  <span className="match-day mono">
                    {dayFmt.format(date)}
                    <em>{monthFmt.format(date)}</em>
                  </span>
                  <span>
                    <span className="mono match-time">
                      {timeFmt.format(date)} SAST
                    </span>
                    <span className="muted xs block">
                      {groupById.get(match.group_id ?? "")?.name ?? "Group stage"}
                    </span>
                  </span>
                </div>

                <div className="match-teams">
                  <span className="match-team right">
                    <span>{teamById.get(match.team_a)?.name ?? "TBD"}</span>
                    <TeamCrest team={teamById.get(match.team_a)} />
                  </span>
                  <span className="vs">Bo{match.best_of}</span>
                  <span className="match-team">
                    <TeamCrest team={teamById.get(match.team_b)} />
                    <span>{teamById.get(match.team_b)?.name ?? "TBD"}</span>
                  </span>
                </div>

                <span className="status-chip">
                  {match.status === "live" ? "Live" : "Scheduled"}
                </span>
              </article>
            );
          })
        )}
      </section>

      <h2 className="section-title">Recent results</h2>
      <section className="panel">
        {results.length === 0 ? (
          <p className="empty">No confirmed results yet.</p>
        ) : (
          results.map((match) => {
            const date = new Date(match.scheduled_at);
            const aWon = match.winner_id === match.team_a;

            return (
              <article key={match.id} className="match-row">
                <div className="match-when">
                  <span className="muted xs">
                    {dayFmt.format(date)} {monthFmt.format(date)}
                  </span>
                  <span className="muted xs">
                    {groupById.get(match.group_id ?? "")?.name ?? "Group stage"}
                  </span>
                </div>

                <div className="match-teams">
                  <span className={"match-team right" + (aWon ? " won" : "")}>
                    <span>{teamById.get(match.team_a)?.name ?? "TBD"}</span>
                    <TeamCrest team={teamById.get(match.team_a)} />
                  </span>
                  <span className="score mono">
                    <span className={aWon ? "pos" : "muted"}>
                      {match.score_a}
                    </span>
                    <span className="muted"> – </span>
                    <span className={!aWon ? "pos" : "muted"}>
                      {match.score_b}
                    </span>
                  </span>
                  <span className={"match-team" + (!aWon ? " won" : "")}>
                    <TeamCrest team={teamById.get(match.team_b)} />
                    <span>{teamById.get(match.team_b)?.name ?? "TBD"}</span>
                  </span>
                </div>

                <span className="status-chip done">Completed</span>
              </article>
            );
          })
        )}
      </section>
    </main>
  );
}

function TeamCrest({ team }: { team?: Team }) {
  return <span className="crest sm">{team?.tag ?? "—"}</span>;
}
