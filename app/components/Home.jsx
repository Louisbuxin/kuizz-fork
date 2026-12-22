"use client";

import { useEffect, useState } from "react";
import { useEvents } from "./useEvents.js";
import AuthCard from "./AuthCard.jsx";
import NotifyToggle from "./NotifyToggle.jsx";

const PHASES = {
  lobby: "Lobby",
  question: "Question",
  reveal: "Révélation",
  paused: "Pause",
};

const LEVELS = {
  easy: "Facile",
  medium: "Moyen",
  hard: "Difficile",
};

async function api(path, data) {
  const r = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d;
}

export default function Home() {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [numQ, setNumQ] = useState(10);
  const [qTimeout, setQTimeout] = useState(20);
  const [partyLevel, setPartyLevel] = useState("all");
  const [partyCode, setPartyCode] = useState(null);
  const [live, setLive] = useState([]);
  const [joinCode, setJoinCode] = useState("");
  const [opponent, setOpponent] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestActive, setSuggestActive] = useState(0);
  const [duelNum, setDuelNum] = useState(10);
  const [duelLevel, setDuelLevel] = useState("all");
  const [incoming, setIncoming] = useState([]);
  const [activeDuels, setActiveDuels] = useState([]);
  const [notice, setNotice] = useState("");
  const [board, setBoard] = useState([]);
  const [busy, setBusy] = useState("");

  const run = async (key, action) => {
    if (busy) return;
    setBusy(key);
    setNotice("");
    try {
      await action();
    } catch (error) {
      setNotice(`❌ ${error.message || "Impossible de joindre le serveur"}`);
    } finally {
      setBusy("");
    }
  };

  const handleAuth = async (player) => {
    setUser(player.name);
    try {
      const d = await api("/api/me");
      setAdmin(Boolean(d.admin));
    } catch {
      setAdmin(false);
    }
  };

  useEffect(() => {
    api("/api/me")
      .then((d) => {
        setUser(d.player?.name ?? null);
        setAdmin(Boolean(d.admin));
      })
      .catch(() => {
        setUser(null);
        setAdmin(false);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const [leaderboard, rooms, duels] = await Promise.all([
          api("/api/leaderboard"),
          api("/api/rooms"),
          api("/api/duel/challenges"),
        ]);
        if (cancelled) return;
        setBoard([...(leaderboard.players ?? [])].sort((a, b) => b.elo - a.elo || a.name.localeCompare(b.name, "fr", { sensitivity: "base" })));
        setLive(rooms.rooms ?? []);
        setIncoming(duels.challenges ?? []);
        setActiveDuels(duels.active ?? []);
      } catch {}
    };
    load();
    const t = setInterval(load, 5000);
    document.addEventListener("visibilitychange", load);
    return () => {
      cancelled = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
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
      if (ev.type === "challenge") {
        setIncoming((current) => [
          ...current.filter((challenge) => challenge.from !== ev.from),
          { from: ev.from, config: ev.config, expiresAt: ev.expiresAt },
        ]);
      }
      if (ev.type === "declined") setNotice(`${ev.by} a refusé le duel`);
      if (ev.type === "duel-cancelled") setNotice(`${ev.by} a annulé le duel`);
      if (ev.type === "duel-start") window.location.href = `/play?code=${ev.code}`;
    },
  });

  const logout = () => run("logout", async () => {
    await api("/api/auth/logout", {});
    setUser(null);
    setAdmin(false);
    setIncoming([]);
    setActiveDuels([]);
    setBoard([]);
    setLive([]);
    setPartyCode(null);
  });

  const createParty = () => run("create-party", async () => {
    const d = await api("/api/party/create", {
      numQuestions: Number(numQ),
      questionMs: Number(qTimeout) * 1000,
      level: partyLevel === "all" ? null : partyLevel,
    });
    setPartyCode(d.code);
  });

  const joinParty = () => run("join-party", async () => {
    const d = await api("/api/party/join", { code: joinCode.trim() });
    window.location.href = `/play?code=${d.code}`;
  });

  const typed = opponent.trim().toLowerCase();
  const chosen = suggestions.find((p) => p.name.toLowerCase() === typed) ?? null;

  const chooseOpponent = (name) => {
    setOpponent(name);
    setSuggestOpen(false);
  };

  const challenge = () => run("challenge", async () => {
    if (!chosen) throw new Error("Choisis un joueur qui existe dans la liste");
    await api("/api/duel/challenge", {
      to: chosen.name,
      numQuestions: Number(duelNum),
      level: duelLevel === "all" ? null : duelLevel,
    });
    setNotice(`⚔️ Défi envoyé à ${chosen.name}`);
  });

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

  const respond = (challenge, accept) => run(`respond-${challenge.from}`, async () => {
    const d = await api("/api/duel/respond", { from: challenge.from, accept });
    setIncoming((current) => current.filter((item) => item.from !== challenge.from));
    if (accept && d.code) {
      window.location.href = `/play?code=${d.code}`;
      return;
    }
    if (!accept) setNotice("Défi refusé");
  });

  if (authLoading) return <main><p className="tagline">Chargement…</p></main>;

  if (!user) {
    return (
      <main>
        <div style={{ maxWidth: 460, margin: "10vh auto" }}>
          <h1>🎉 Kuizz</h1>
          <p className="tagline">Quiz soirée sur la TV. Duels avec classement Elo. Connecte-toi avec ton compte, ou crée-en un.</p>
          <AuthCard onAuth={handleAuth} />
          <p className="tagline"><a href="/gallery">🧪 Voir la galerie des questions</a></p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <h1>🎉 Kuizz</h1>
      <p className="tagline">
        Connecté en tant que <b>{user}</b> ·{" "}
        <button className="ghost" onClick={logout} disabled={Boolean(busy)}>se déconnecter</button> ·{" "}
        <NotifyToggle />
        {" · "}<a href="/gallery">🧪 Galerie</a>
        {admin && (
          <>
            {" · "}<a href="/logs">🧾 Logs admin</a>
          </>
        )}
      </p>

      <div className="notice" role="status" aria-live="polite">{notice}</div>

      {incoming.map((challenge) => (
        <div key={challenge.from} className="card" style={{ borderColor: "var(--accent)", marginTop: 16 }}>
          ⚔️ <b>{challenge.from}</b> te défie en duel !
          <p className="tagline" style={{ margin: "8px 0 0" }}>
            {challenge.config?.numQuestions ?? 10} questions · Niveau : {LEVELS[challenge.config?.level] ?? "Tous"}
          </p>
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={() => respond(challenge, true)} disabled={Boolean(busy)}>Accepter</button>
            <button className="danger" onClick={() => respond(challenge, false)} disabled={Boolean(busy)}>Refuser</button>
          </div>
        </div>
      ))}

      {activeDuels.length > 0 && (
        <>
          <h2>Tes duels en cours</h2>
          <div className="card">
            {activeDuels.map((duel) => (
              <div key={duel.code} className="room-item">
                <span className="code">{duel.code}</span>
                <span>{duel.players.filter((name) => name !== user).join(", ")}</span>
                <span className="badge live">{PHASES[duel.phase] ?? duel.phase}</span>
                <span className="flex-spacer" />
                <a className="button ghost" href={`/play?code=${duel.code}`}>Reprendre</a>
              </div>
            ))}
          </div>
        </>
      )}

      <h2>Mode soirée — sur la TV</h2>
      <div className="card">
        <div className="row">
          <select aria-label="Nombre de questions" value={numQ} onChange={(e) => setNumQ(e.target.value)}>
            {[5, 10, 15, 20, 30, 40, 50].map((n) => <option key={n} value={n}>{n} questions</option>)}
          </select>
          <select aria-label="Temps par question" value={qTimeout} onChange={(e) => setQTimeout(e.target.value)}>
            {[10, 15, 20, 30, 45, 60].map((s) => <option key={s} value={s}>{s}s par question</option>)}
          </select>
          <select aria-label="Niveau de la soirée" value={partyLevel} onChange={(e) => setPartyLevel(e.target.value)}>
            <option value="all">Tous niveaux</option>
            <option value="easy">Facile</option>
            <option value="medium">Moyen</option>
            <option value="hard">Difficile</option>
          </select>
          <button onClick={createParty} disabled={Boolean(busy)}>{busy === "create-party" ? "Création…" : "Créer une soirée"}</button>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="CODE"
            aria-label="Code de la soirée"
            maxLength={6}
            style={{ width: 110 }}
          />
          <button className="ghost" onClick={joinParty} disabled={Boolean(busy) || joinCode.trim().length !== 6}>Rejoindre</button>
        </div>
        {partyCode && (
          <div className="card nested-card">
            <div className="row">
              Code de la salle : <span className="code-big">{partyCode}</span>
            </div>
            <div className="row">
              <a className="button" href={`/play?code=${partyCode}`}>🎮 Rejoindre sur ce téléphone</a>
              <a className="button ghost" href={`/tv?code=${partyCode}`} target="_blank" rel="noreferrer">📺 Ouvrir l'écran TV</a>
            </div>
            <p className="tagline">Sur les autres téléphones, ouvre la page /play et saisis ce code. L'hôte doit aussi rejoindre sur un téléphone pour répondre.</p>
          </div>
        )}
      </div>

      <h2>Soirées en cours</h2>
      <div className="card">
        {live.length === 0 && <p className="tagline">Aucune soirée en cours — créez-en une !</p>}
        {live.map((r) => (
          <div key={r.code} className="room-item">
            <span className="code">{r.code}</span>
            <span className={`badge ${r.phase === "question" || r.phase === "paused" ? "live" : ""}`}>{PHASES[r.phase] ?? r.phase}</span>
            <span>🎁 {r.host}</span>
            <span>👥 {r.players}</span>
            {r.phase !== "lobby" && <span className="tagline">Q{Math.max(1, r.qIndex + 1)}/{r.numQuestions}</span>}
            <span className="flex-spacer" />
            <a className="button ghost" href={`/play?code=${r.code}`}>{r.phase === "lobby" ? "Rejoindre" : "Regarder"}</a>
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
              aria-label="Pseudo de l'adversaire"
              maxLength={20}
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestOpen && Boolean(typed)}
              aria-autocomplete="list"
              aria-controls="opponent-suggestions"
            />
            {suggestOpen && typed && (
              <ul className="combo-list" role="listbox" id="opponent-suggestions">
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
          <select aria-label="Nombre de questions du duel" value={duelNum} onChange={(e) => setDuelNum(e.target.value)}>
            {[4, 6, 10, 14, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}
          </select>
          <select aria-label="Niveau du duel" value={duelLevel} onChange={(e) => setDuelLevel(e.target.value)}>
            <option value="all">Tous niveaux</option>
            <option value="easy">Facile</option>
            <option value="medium">Moyen</option>
            <option value="hard">Difficile</option>
          </select>
          <button onClick={challenge} disabled={!chosen || Boolean(busy)}>⚔️ Défier</button>
        </div>
        {typed && !chosen && (
          <p className="tagline">Tape un pseudo puis choisis un compte existant dans la liste — les noms inventés sont refusés.</p>
        )}
        <p className="tagline">Chaque joueur choisit ensuite son thème dans le lobby (ou aléatoire). Le niveau choisi par le défieur s'applique à tout le duel.</p>
      </div>

      <h2>Classement (Elo)</h2>
      <div className="card table-scroll">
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
