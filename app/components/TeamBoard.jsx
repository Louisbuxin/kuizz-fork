// Ranking of the teams, with the points each one won or lost on this question.
export default function TeamBoard({ teams, results = null, me = null }) {
  return (
    <ol className="team-board" aria-label="Classement des équipes">
      {teams.map((team) => {
        const changes = team.players.map((name) => results?.[name]?.gained ?? 0);
        const won = changes.filter((n) => n > 0).reduce((a, b) => a + b, 0);
        const lost = changes.filter((n) => n < 0).reduce((a, b) => a + b, 0);
        return (
          <li key={team.id} className={`team team-${team.id} ${team.players.includes(me) ? "mine" : ""}`}>
            <div className="team-head">
              <span className="standings-rank">{team.rank}</span>
              <b>{team.icon} {team.name}</b>
              <span className="flex-spacer" />
              <span className="team-score">{team.score}</span>
            </div>
            <span className="small">
              {team.players.join(", ") || "Personne"}
              {won > 0 && <b> · +{won}</b>}
              {lost < 0 && <b> · {lost}</b>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
