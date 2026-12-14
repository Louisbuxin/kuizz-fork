"use client";

import { useEffect, useState } from "react";
import { useEvents } from "./useEvents.js";
import AuthCard from "./AuthCard.jsx";
import NotifyToggle from "./NotifyToggle.jsx";

async function api(path, data) {
  const r = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  return r.json();
}

export default function Home() {
  const [user, setUser] = useState(null);
  const [numQ, setNumQ] = useState(10);
  const [qTimeout, setQTimeout] = useState(20);
  const [partyCode, setPartyCode] = useState(null);
  const [live, setLive] = useState([]);
  const [joinCode, setJoinCode] = useState("");
  const [opponent, setOpponent] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestActive, setSuggestActive] = useState(0);
  const [duelNum, setDuelNum] = useState(10);
  const [duelLevel, setDuelLevel] = useState("all");
  const [incoming, setIncoming] = useState(null);
  const [notice, setNotice] = useState("");
  const [board, setBoard] = useState([]);

  useEffect(() => {
    api("/api/me")
      .then((d) => setUser(d.player?.name ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    const load = () => {
      api("/api/leaderboard").then((d) => setBoard(d.players ?? []));
      api("/api/rooms").then((d) => setLive(d.rooms ?? []));
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [user]);

  useEffect(() => {
    const q = opponent.trim();
    if (!user || !q) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api(`/api/players?q=${encodeURIComponent(q)}`)
        .then((d) => {
          if (cancelled) return;
          setSuggestions(d.players ?? []);
          setSuggestActive(0);
        })
        .catch(() => {});
    }, 140);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [opponent, user]);

  useEvents({
    enabled: Boolean(user),
    onEvent: (ev) => {
      if (ev.type === "challenge") setIncoming(ev.from);
      if (ev.type === "declined") setNotice(`${ev.by} a refusé le duel`);
      if (ev.type === "duel-start") window.location.href = `/play?code=${ev.code}`;
    },
  });

  const logout = async () => {
    await api("/api/auth/logout", {});
    setUser(null);
  };

  const createParty = async () => {
    const d = await api("/api/party/create", { numQuestions: Number(numQ), questionMs: Number(qTimeout) * 1000 });
    if (d.code) setPartyCode(d.code);
    else setNotice(d.error || "error");
  };

  const joinParty = async () => {
    const d = await api("/api/party/join", { code: joinCode });
    if (d.code) window.location.href = `/play?code=${d.code}`;
    else setNotice(d.error || "error");
  };

  const typed = opponent.trim().toLowerCase();
  const chosen = suggestions.find((p) => p.name.toLowerCase() === typed) ?? null;

  const chooseOpponent = (name) => {
    setOpponent(name);
    setSuggestOpen(false);
  };

  const onOpponentKey = (ev) => {
    if (ev.key === "ArrowDown" && suggestions.length) {
      ev.preventDefault();
      setSuggestOpen(true);
      setSuggestActive((i) => (i + 1) % suggestions.length);
      return;
    }
    if (ev.key === "ArrowUp" && suggestions.length) {
      ev.preventDefault();
      setSuggestOpen(true);
      setSuggestActive((i) => (i - 1 + suggestions.length) % suggestions.length);
      return;
    }
    if (ev.key === "Escape") {
      setSuggestOpen(false);
      return;
    }
    if (ev.key === "Enter") {
      ev.preventDefault();
      if (suggestOpen && suggestions[suggestActive]) chooseOpponent(suggestions[suggestActive].name);
      else challenge();
    }
  };

  const challenge = async () => {
    if (!chosen) {
      setNotice("❌ Choisis un joueur qui existe dans la liste");
      return;
    }
    const d = await api("/api/duel/challenge", {
      to: chosen.name,
      numQuestions: Number(duelNum),
      level: duelLevel === "all" ? null : duelLevel,
    });
    if (d.error) {
      setNotice(d.error === "unknown player" ? "❌ Ce joueur n'existe pas" : `❌ ${d.error}`);
      return;
    }
    setNotice(`⚔️ Défi envoyé à ${chosen.name}`);
  };

  const respond = async (accept) => {
    const from = incoming;
    setIncoming(null);
    await api("/api/duel/respond", { from, accept });
  };

  if (!user) {
    return (
      <main>
        <div style={{ maxWidth: 460, margin: "10vh auto" }}>
          <h1>🎉 Kuizz</h1>
          <p className="tagline">Quiz soirée sur la TV. Duels avec classement Elo. Connecte-toi avec ton compte, ou crée-en un.</p>
          <AuthCard onAuth={(p) => setUser(p.name)} />
          <p className="tagline">
            <a href="/gallery">🧪 Galerie des questions</a> — tous les types de questions, pour tester.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <h1>🎉 Kuizz</h1>
      <p className="tagline">
        Connecté en tant que <b>{user}</b> ·{" "}
        <button className="ghost" onClick={logout}>se déconnecter</button> ·{" "}
        <NotifyToggle /> ·{" "}
        <a href="/gallery">🧪 Galerie des questions</a> ·{" "}
        <a href="/logs">🧾 Logs frontend</a>
      </p>

      {incoming && (
        <div className="card" style={{ borderColor: "var(--accent)", marginTop: 16 }}>
          ⚔️ <b>{incoming}</b> te défie en duel !
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={() => respond(true)}>Accepter</button>
            <button className="danger" onClick={() => respond(false)}>Refuser</button>
          </div>
        </div>
      )}

      <h2>Mode soirée — sur la TV</h2>
      <div className="card">
        <div className="row">
          <select value={numQ} onChange={(e) => setNumQ(e.target.value)}>
            {[5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n} questions</option>)}
          </select>
          <select value={qTimeout} onChange={(e) => setQTimeout(e.target.value)}>
            {[10, 15, 20, 30, 45, 60].map((s) => <option key={s} value={s}>{s}s par question</option>)}
          </select>
          <button onClick={createParty}>Créer une soirée</button>
          <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="CODE" maxLength={6} style={{ width: 110 }} />
          <button className="ghost" onClick={joinParty}>Rejoindre</button>
        </div>
        {partyCode && (
          <div className="row">
            Code de la salle : <span className="code-big">{partyCode}</span>
            <a href={`/tv?code=${partyCode}`} target="_blank" rel="noreferrer"><button className="ghost">📺 Ouvrir l'écran TV</button></a>
          </div>
        )}
      </div>

      <h2>Soirées en cours</h2>
      <div className="card">
        {live.length === 0 && <p className="tagline">Aucune soirée en cours — créez-en une !</p>}
        {live.map((r) => (
          <div key={r.code} className="room-item">
            <span className="code">{r.code}</span>
            <span className={`badge ${r.phase === "question" || r.phase === "paused" ? "live" : ""}`}>{r.phase}</span>
            <span>🎁 {r.host}</span>
            <span>👥 {r.players}</span>
            {r.phase !== "lobby" && <span className="tagline">Q{Math.max(1, r.qIndex + 1)}/{r.numQuestions}</span>}
            <span className="flex-spacer" />
            <button className="ghost" onClick={() => (window.location.href = `/play?code=${r.code}`)}>Rejoindre</button>
          </div>
        ))}
      </div>

      <h2>Mode duel — défie un ami</h2>
      <div className="card">
        <div className="row">
          <div className="combo">
            <input
              value={opponent}
              onChange={(e) => {
                setOpponent(e.target.value);
                setSuggestOpen(true);
              }}
              onFocus={() => setSuggestOpen(true)}
              onBlur={() => setSuggestOpen(false)}
              onKeyDown={onOpponentKey}
              placeholder="Pseudo de l'adversaire"
              maxLength={20}
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestOpen && Boolean(typed)}
              aria-autocomplete="list"
            />
            {suggestOpen && typed && (
              <ul className="combo-list" role="listbox">
                {suggestions.map((p, i) => (
                  <li key={p.name} role="option" aria-selected={i === suggestActive}>
                    <button
                      type="button"
                      className={`combo-opt ${i === suggestActive ? "active" : ""}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        chooseOpponent(p.name);
                      }}
                      onMouseEnter={() => setSuggestActive(i)}
                    >
                      <span>{p.name}</span>
                      <span className="elo">{p.elo} Elo</span>
                    </button>
                  </li>
                ))}
                {!suggestions.length && <li className="combo-empty">Aucun compte avec ce pseudo</li>}
              </ul>
            )}
          </div>
          <select value={duelNum} onChange={(e) => setDuelNum(e.target.value)}>
            {[4, 6, 10, 14, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}
          </select>
          <select value={duelLevel} onChange={(e) => setDuelLevel(e.target.value)}>
            <option value="all">Tous niveaux</option>
            <option value="easy">Facile</option>
            <option value="medium">Moyen</option>
            <option value="hard">Difficile</option>
          </select>
          <button onClick={challenge} disabled={!chosen}>⚔️ Défier</button>
        </div>
        {typed && !chosen && (
          <p className="tagline">Tape un pseudo puis choisis un compte existant dans la liste — les noms inventés sont refusés.</p>
        )}
        <p className="tagline">Chaque joueur choisit ensuite son thème dans le lobby (ou aléatoire). Le niveau choisi par le défeur s'applique à tout le duel.</p>
        <div className="notice">{notice}</div>
      </div>

      <h2>Classement (Elo)</h2>
      <div className="card">
        <table className="lb">
          <thead><tr><th>#</th><th>Joueur</th><th>Elo</th><th>V</th><th>D</th><th>N</th></tr></thead>
          <tbody>
            {board.map((p, i) => (
              <tr key={p.name}><td>{i + 1}</td><td>{p.name}{p.name === user ? " (toi)" : ""}</td><td>{p.elo}</td><td>{p.wins}</td><td>{p.losses}</td><td>{p.draws}</td></tr>
            ))}
            {!board.length && <tr><td colSpan={6}>Aucun joueur pour l'instant</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}
