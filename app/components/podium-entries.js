// What the podium shows: teams when there are some, players otherwise.
export function podiumEntries({ mode, final }) {
  if (final.teams) return final.teams.map((t) => ({ name: `${t.icon} ${t.name}`, rank: t.rank, value: `${t.score} PTS` }));
  if (mode === "weakest") {
    return final.ranking.map((r) => ({ name: r.name, rank: r.rank, value: r.name === final.winner ? `${final.pot} €` : "0 €" }));
  }
  return final.ranking.map((r) => ({ name: r.name, rank: r.rank, value: `${r.score} PTS` }));
}
