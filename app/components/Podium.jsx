const MEDALS = ["🥇", "🥈", "🥉"];

// `entries` are sorted best first: { name, value, rank }. Displayed 2nd · 1st · 3rd.
export default function Podium({ entries, me }) {
  const top = entries.slice(0, 3);
  const order = [1, 0, 2].filter((i) => top[i]);
  return (
    <ol className="podium-steps">
      {order.map((i) => {
        const entry = top[i];
        const rank = entry.rank ?? i + 1;
        return (
          <li key={entry.name} className={`podium-step rank-${Math.min(rank, 3)}`}>
            <b>
              <span aria-hidden="true">{MEDALS[rank - 1] ?? ""}</span> {entry.name}
              {entry.name === me ? " (toi)" : ""}
            </b>
            <span>{entry.value}</span>
            <div className="podium-block">{rank}</div>
          </li>
        );
      })}
    </ol>
  );
}
