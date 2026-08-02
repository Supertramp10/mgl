import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupabase, type StandingRow } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type TeamRow = {
  id: string;
  name: string;
  tag: string;
  slug: string;
  city: string | null;
  province: string | null;
  about: string | null;
  verified: boolean;
  founded_on: string | null;
  socials: Record<string, string>;
};

type Member = {
  profile_id: string;
  role: string;
  is_captain: boolean;
  profiles: {
    handle: string;
    display_name: string;
    avatar_url: string | null;
    mmr: number | null;
  } | null;
};

type Match = {
  id: string;
  team_a: string;
  team_b: string;
  scheduled_at: string;
  status: string;
  score_a: number;
  score_b: number;
  winner_id: string | null;
};

const SAST = "Africa/Johannesburg";
const dateFmt = new Intl.DateTimeFormat("en-ZA", {
  day: "2-digit",
  month: "short",
  timeZone: SAST,
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = getSupabase();
  const { data } = await supabase
    .from("teams")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();

  return { title: data?.name ?? "Team" };
}

export default async function TeamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = getSupabase();

  const { data: team } = await supabase
    .from("teams")
    .select("id,name,tag,slug,city,province,about,verified,founded_on,socials")
    .eq("slug", slug)
    .maybeSingle();

  if (!team) notFound();
  const t = team as TeamRow;

  const [membersRes, standingsRes, matchesRes, teamsRes] = await Promise.all([
    supabase
      .from("team_members")
      .select("profile_id,role,is_captain,profiles(handle,display_name,avatar_url,mmr)")
      .eq("team_id", t.id)
      .eq("status", "active"),
    supabase.from("standings").select("*").eq("team_id", t.id).maybeSingle(),
    supabase
      .from("matches")
      .select("id,team_a,team_b,scheduled_at,status,score_a,score_b,winner_id")
      .or(`team_a.eq.${t.id},team_b.eq.${t.id}`)
      .order("scheduled_at", { ascending: false }),
    supabase.from("teams").select("id,name,tag,slug"),
  ]);

  const members = (membersRes.data ?? []) as unknown as Member[];
  const record = standingsRes.data as StandingRow | null;
  const matches = (matchesRes.data ?? []) as Match[];
  const teamLookup = new Map(
    ((teamsRes.data ?? []) as { id: string; name: string; tag: string; slug: string }[]).map(
      (x) => [x.id, x]
    )
  );

  return (
    <main className="wrap">
      <p className="crumbs">
        <Link href="/teams">Teams</Link> <span className="muted">/</span> {t.name}
      </p>

      <section className="panel team-header">
        <div className="team-identity">
          <span className="crest xl">{t.tag}</span>
          <div>
            <h1 className="team-title">
              {t.name}
              {t.verified && <span className="verified pill">✓ Verified</span>}
            </h1>
            <p className="muted sm">
              {[t.city, t.province].filter(Boolean).join(", ")}
              {t.founded_on &&
                ` · Founded ${new Date(t.founded_on).getFullYear()}`}
            </p>
          </div>
        </div>

        {record && (
          <div className="team-record">
            <div>
              <p className="record-big mono">
                <span className="pos">{record.wins}</span>
                <span className="muted"> – </span>
                <span className="neg">{record.losses}</span>
              </p>
              <p className="muted xs">Win – Loss</p>
            </div>
            <div>
              <p className="record-big mono">{record.position}</p>
              <p className="muted xs">Group position</p>
            </div>
            <div>
              <p className="record-big mono">{record.points}</p>
              <p className="muted xs">Points</p>
            </div>
          </div>
        )}
      </section>

      <div className="team-body">
        <section>
          <h2 className="section-title">Roster</h2>
          <div className="panel">
            {members.length === 0 ? (
              <p className="empty">
                No players on the roster yet. Captains add players once the team
                is registered.
              </p>
            ) : (
              <div className="table-scroll">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Role</th>
                      <th className="num">MMR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members
                      .sort((a, b) => Number(b.is_captain) - Number(a.is_captain))
                      .map((m) => (
                        <tr key={m.profile_id}>
                          <td>
                            <span className="team-cell">
                              <span className="crest sm">
                                {(m.profiles?.display_name ?? "?").slice(0, 2)}
                              </span>
                              <span>
                                <span className="team-name">
                                  {m.profiles?.display_name ?? "Unknown"}
                                </span>
                                {m.is_captain && (
                                  <span className="tag captain">Captain</span>
                                )}
                              </span>
                            </span>
                          </td>
                          <td className="muted">{m.role}</td>
                          <td className="num mono">
                            {m.profiles?.mmr?.toLocaleString() ?? "—"}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <h2 className="section-title">Match history</h2>
          <div className="panel">
            {matches.length === 0 ? (
              <p className="empty">No matches yet.</p>
            ) : (
              matches.map((m) => {
                const isHome = m.team_a === t.id;
                const opponent = teamLookup.get(isHome ? m.team_b : m.team_a);
                const own = isHome ? m.score_a : m.score_b;
                const other = isHome ? m.score_b : m.score_a;
                const done = m.status === "confirmed";
                const won = m.winner_id === t.id;

                return (
                  <div className="history-row" key={m.id}>
                    <span className="muted xs">
                      {dateFmt.format(new Date(m.scheduled_at))}
                    </span>
                    <span className="history-opponent">
                      <span className="muted xs">
                        {isHome ? "vs" : "away to"}
                      </span>
                      <Link href={`/teams/${opponent?.slug ?? ""}`}>
                        {opponent?.name ?? "TBD"}
                      </Link>
                    </span>
                    {done ? (
                      <>
                        <span className="mono history-score">
                          {own} <span className="muted">–</span> {other}
                        </span>
                        <span className={won ? "result-chip win" : "result-chip loss"}>
                          {won ? "Win" : "Loss"}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="muted mono history-score">—</span>
                        <span className="result-chip">Scheduled</span>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        <aside>
          <h2 className="section-title">About</h2>
          <div className="panel pad">
            <p className="sm">{t.about ?? "No description yet."}</p>
          </div>

          {record && (
            <>
              <h2 className="section-title">Season One</h2>
              <div className="panel pad">
                <dl className="stat-list">
                  <div><dt>Played</dt><dd className="mono">{record.played}</dd></div>
                  <div><dt>Maps won</dt><dd className="mono">{record.maps_for}</dd></div>
                  <div><dt>Maps lost</dt><dd className="mono">{record.maps_against}</dd></div>
                  <div>
                    <dt>Map difference</dt>
                    <dd className={"mono " + (record.map_diff > 0 ? "pos" : record.map_diff < 0 ? "neg" : "")}>
                      {record.map_diff > 0 ? "+" : ""}{record.map_diff}
                    </dd>
                  </div>
                </dl>
                <Link href="/standings" className="btn btn-ghost small full">
                  View standings
                </Link>
              </div>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
