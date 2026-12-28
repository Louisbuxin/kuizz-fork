import { Card, Portrait } from "./Art.jsx";

const REASONS = {
  solved: (name) => `${name} a percé la brume !`,
  last: (name) => (name ? `${name} gagne : plus personne d’autre en lice !` : "Personne n’a trouvé…"),
  stopped: () => "L’enquête s’arrête là",
};

// End of the game, on the TV and on phones.
export function Solution({ final, me }) {
  const { suspect, tool, place } = final.solution;
  return (
    <div className="stack br-solution">
      <h1 className="br-title">{REASONS[final.reason](final.winner)}</h1>
      <p className="br-pitch">La vérité sur la lentille du phare :</p>
      <div className="br-trio">{[suspect, tool, place].map((id) => <Card key={id} id={id} />)}</div>
      <ul className="br-players">
        {final.ranking.map((player) => (
          <li key={player.name} className={player.rank === 1 ? "now" : ""}>
            <Portrait id={player.role} />
            <span>{player.rank === 1 ? "🏆 " : ""}{player.name}{player.name === me ? " (toi)" : ""}</span>
            <span className="small">{player.asked} hypothèse{player.asked > 1 ? "s" : ""} · {player.shown} carte{player.shown > 1 ? "s" : ""} montrée{player.shown > 1 ? "s" : ""}{player.out ? " · fausse accusation" : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
