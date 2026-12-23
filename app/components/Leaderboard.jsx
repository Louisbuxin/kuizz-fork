"use client";

import { useEffect, useState } from "react";
import Header from "./Header.jsx";
import Podium from "./Podium.jsx";

export function sortByElo(players) {
  return [...players].sort((a, b) => b.elo - a.elo || a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
}

export default function Leaderboard() {
  const [board, setBoard] = useState(null);
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => setMe(d.player?.name ?? null))
      .catch(() => {});
    fetch("/api/leaderboard")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => setBoard(sortByElo(d.players ?? [])))
      .catch(() => setError("Impossible de charger le classement"));
  }, []);

  return (
    <main className="narrow stack">
      <Header />
      <h2 className="title-xl">Classement</h2>
      {!board && <p className="center" role="status">{error || "Chargement…"}</p>}
      {board && (
        <>
          <Podium me={me} entries={board.map((p) => ({ name: p.name, value: `${p.elo} PTS` }))} />
          <section className="card table-scroll">
            <table className="lb">
              <thead>
                <tr><th>#</th><th>Joueur</th><th>PTS</th><th>V</th><th>D</th><th>N</th></tr>
              </thead>
              <tbody>
                {board.map((p, i) => (
                  <tr key={p.name} className={p.name === me ? "me" : ""}>
                    <td>{i + 1}</td>
                    <td>{p.name}{p.name === me ? " (toi)" : ""}</td>
                    <td><b>{p.elo}</b></td>
                    <td>{p.wins}</td>
                    <td>{p.losses}</td>
                    <td>{p.draws}</td>
                  </tr>
                ))}
                {!board.length && <tr><td colSpan={6}>Aucun joueur pour l'instant</td></tr>}
              </tbody>
            </table>
            <p className="small">V : victoires · D : défaites · N : nuls</p>
          </section>
        </>
      )}
      <a className="button ghost self-center" href="/">Retour à l'accueil</a>
    </main>
  );
}
