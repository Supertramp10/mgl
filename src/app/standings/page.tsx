import { getSupabase, type StandingRow, type Team, type Group } from "@/lib/supabase";

// Standings change whenever a result is confirmed, so never cache the page.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Standings — Mzansi Gaming League",
  description: "Season One standings for the MGL Premier Division.",
};

export default async function StandingsPage() {
  const supabase = getSupabase();

  const [standingsRes, teamsRes, groupsRes] = await Promise.all([
    supabase.from("standings").select("*"),
    supabase.from("teams").select("id,name,tag,city,province,verified"),
    supabase.from("groups").select("id,name,division_id,advance_count"),
  ]);

  const error = standingsRes.error ?? teamsRes.error ?? groupsRes.error;
  if (error) {
    return (
      <main className="wrap">
        <h1 className="page-title">Standings</h1>
        <div className="notice notice-error">
          <strong>Could not load standings.</strong>
          <p>{error.message}</p>
        </div>
      </main>
    );
  }

  const standings = (standingsRes.data ?? []) as StandingRow[];
  const teams = (teamsRes.data ?? []) as Team[];
  const groups = (groupsRes.data ?? []) as Group[];

  // The standings view has no foreign keys for PostgREST to follow,
  // so the join happens here instead.
  const teamById = new Map(teams.map((t) => [t.id, t]));

  const groupsWithRows = groups
    .map((group) => ({
      group,
      rows: standings
        .filter((row) => row.group_id === group.id)
        .sort((a, b) => a.position - b.position),
    }))
    .filter((g) => g.rows.length > 0)
    .sort((a, b) => a.group.name.localeCompare(b.group.name));

  return (
    <main className="wrap">
      <header className="page-head">
        <div>
          <p className="eyebrow">Season One · Premier Division</p>
          <h1 className="page-title">Standings</h1>
        </div>
        <p className="muted sm">
          Updates the moment both captains confirm a result.
        </p>
      </header>

      {groupsWithRows.length === 0 && (
        <div className="notice">
          <strong>No confirmed results yet.</strong>
          <p>
            Standings appear here once matches have been played and confirmed by
            both captains.
          </p>
        </div>
      )}

      {groupsWithRows.map(({ group, rows }) => (
        <section key={group.id} className="panel">
          <h2 className="group-name">{group.name}</h2>

          <div className="table-scroll">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Team</th>
                  <th className="num">Played</th>
                  <th className="num">W</th>
                  <th className="num">L</th>
                  <th className="num">Maps</th>
                  <th className="num">Diff</th>
                  <th className="num">Points</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const team = teamById.get(row.team_id);
                  const qualifies = row.position <= group.advance_count;
                  const showCutLine =
                    index + 1 === group.advance_count &&
                    rows.length > group.advance_count;

                  return (
                    <tr key={row.team_id} className={qualifies ? "qual" : ""}>
                      <td className="num mono">{row.position}</td>
                      <td>
                        <span className="team-cell">
                          <span className="crest">
                            {team?.tag?.slice(0, 3) ?? "—"}
                          </span>
                          <span>
                            <span className="team-name">
                              {team?.name ?? "Unknown team"}
                            </span>
                            {team?.city && (
                              <span className="team-city">{team.city}</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="num mono">{row.played}</td>
                      <td className="num mono">{row.wins}</td>
                      <td className="num mono">{row.losses}</td>
                      <td className="num mono">
                        {row.maps_for} – {row.maps_against}
                      </td>
                      <td
                        className={
                          "num mono " +
                          (row.map_diff > 0
                            ? "pos"
                            : row.map_diff < 0
                              ? "neg"
                              : "muted")
                        }
                      >
                        {row.map_diff > 0 ? "+" : ""}
                        {row.map_diff}
                      </td>
                      <td className="num mono pts">{row.points}</td>
                      {showCutLine && <CutLine />}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="cut-note">
            Top {group.advance_count} advance to the playoffs. Tiebreakers: map
            difference, then maps won.
          </p>
        </section>
      ))}
    </main>
  );
}

// Rendered as a positioned element inside the last qualifying row so the
// line sits exactly on the playoff cut.
function CutLine() {
  return <td className="cut-line" aria-hidden="true" />;
}
