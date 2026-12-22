"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRoomState } from "./useEvents.js";
import QuestionVisual from "./question/index.jsx";
import TimerBar from "./TimerBar.jsx";
import AuthCard from "./AuthCard.jsx";

const LEVELS = { easy: "Facile", medium: "Moyen", hard: "Difficile" };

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

export default function PlayerPad() {
  const params = useSearchParams();
  const code = (params.get("code") || "").toUpperCase();
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [themes, setThemes] = useState([]);
  const [picked, setPicked] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [textAnswer, setTextAnswer] = useState("");
  const { state, error: roomError, connected } = useRoomState(code);
  const me = state?.players.find((p) => p.name === user);
  const joined = Boolean(me);
  const kicked = Boolean(state?.kicked?.includes(user));
  const phase = state?.phase;
  const mode = state?.mode;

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

  useEffect(() => {
    api("/api/me")
      .then((d) => setUser(d.player?.name ?? null))
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
    api("/api/themes").then((d) => setThemes(d.themes ?? [])).catch(() => setNotice("Impossible de charger les thèmes"));
  }, []);

  useEffect(() => {
    if (state) {
      const current = state.players.find((p) => p.name === user);
      if (current) setPicked(current.theme);
    }
  }, [state, user]);

  useEffect(() => {
    setTextAnswer("");
  }, [state?.qIndex, state?.question?.visual]);

  useEffect(() => {
    if (!user || phase !== "lobby" || mode !== "party" || joined || kicked) return;
    let cancelled = false;
    api("/api/party/join", { code }).catch((error) => {
      if (!cancelled) setNotice(`❌ ${error.message}`);
    });
    return () => {
      cancelled = true;
    };
  }, [user, phase, mode, code, joined, kicked]);

  if (!code) return <main><p>Code de salle manquant.</p></main>;
  if (authLoading) return <main><p className="tagline">Chargement…</p></main>;

  if (!user) {
    return (
      <main>
        <div style={{ maxWidth: 420, margin: "8vh auto" }}>
          <h1 style={{ fontSize: "1.6rem" }}>🎮 Rejoindre {code}</h1>
          <p className="tagline">Connecte-toi avec ton compte pour jouer dans cette salle.</p>
          <AuthCard onAuth={(p) => setUser(p.name)} />
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main>
        <p className={roomError ? "notice" : "tagline"} role={roomError ? "alert" : undefined}>
          {roomError || "Chargement…"}
        </p>
        {roomError && <a className="button ghost" href="/">Retour à l'accueil</a>}
      </main>
    );
  }

  if (kicked) {
    return (
      <main>
        <div className="card">
          <h1>🚫 Tu as été expulsé de {state.code}</h1>
          <p className="tagline">L’hôte t’a retiré de cette partie. Tu ne peux plus y répondre ni la rejoindre.</p>
          <a className="button ghost" href="/">Retour à l’accueil</a>
        </div>
      </main>
    );
  }

  const q = state.question;
  const myAnswered = Boolean(q && q.answered.includes(user));
  const result = state.results?.[user];
  const spectating = !me;
  const themeName = (id) => themes.find((t) => t.id === id)?.name ?? id;
  const themeIcon = (id) => themes.find((t) => t.id === id)?.icon ?? "";
  const answerLabel = q?.answerText ?? (q?.answer !== undefined ? q.options?.[q.answer] : "");

  const pickTheme = (theme) => run(`theme-${theme}`, async () => {
    await api("/api/party/pick-theme", { code, theme });
    setPicked(theme);
  });

  const submitAnswer = (answer) => run(`answer-${answer}`, async () => {
    await api("/api/answer", { code, answer });
  });

  const startDuel = () => {
    if (state.players.some((p) => !p.theme) && !window.confirm("Des thèmes n'ont pas été choisis. Les attribuer aléatoirement et lancer ?")) return;
    run("start-duel", () => api("/api/duel/start", { code }));
  };

  const leaveLobby = () => run("leave", async () => {
    await api(state.mode === "duel" ? "/api/duel/cancel" : "/api/party/leave", { code });
    window.location.href = "/";
  });

  const kickPlayer = (name) => {
    if (!window.confirm(`Expulser ${name} de la partie ?`)) return;
    run(`kick-${name}`, () => api("/api/party/kick", { code, username: name }));
  };

  const rematch = () => {
    const opponent = state.players.find((p) => p.name !== user);
    if (!opponent) return;
    run("rematch", async () => {
      await api("/api/duel/challenge", {
        to: opponent.name,
        numQuestions: state.numQuestions,
        level: state.level,
      });
      setNotice(`⚔️ Revanche proposée à ${opponent.name}`);
    });
  };

  const hostPlayerControls = state.mode === "party" && state.host === user && state.players.length > 1 ? (
    <details className="host-players">
      <summary>Gérer les joueurs</summary>
      {state.players.filter((p) => p.name !== user).map((p) => (
        <div className="host-player-row" key={p.name}>
          <span>{p.name}</span>
          <button className="ghost kick-button" onClick={() => kickPlayer(p.name)} disabled={Boolean(busy)}>Expulser</button>
        </div>
      ))}
    </details>
  ) : null;

  return (
    <main>
      <h1 style={{ fontSize: "1.6rem" }}>🎮 {state.code} · {user}</h1>
      {!connected && <p className="notice" role="status">Reconnexion au direct… les actions peuvent être refusées hors ligne.</p>}
      {roomError && state && <p className="notice" role="status">{roomError}</p>}
      <div className="notice" role="status" aria-live="polite">{notice}</div>

      {state.phase === "lobby" && (
        <div className="card">
          <h2>
            {state.mode === "duel"
              ? `⚔️ Duel${state.players.find((p) => p.name !== user) ? ` contre ${state.players.find((p) => p.name !== user).name}` : ""}`
              : spectating ? "Entrée dans le lobby…" : `Choisis ton thème ${me?.theme ? "" : "(ou aléatoire)"}`}
          </h2>
          {(state.mode === "duel" || state.mode === "party") && (
            <p className="tagline">
              {state.numQuestions} questions · Niveau : {LEVELS[state.level] ?? "Tous"}
            </p>
          )}
          {spectating && <p className="tagline">Si la salle ne te rejoint pas automatiquement, vérifie le code ou réessaie.</p>}
          {!spectating && (
            <div className="theme-grid">
              {themes.map((t) => (
                <button
                  key={t.id}
                  className={`theme-btn ${picked === t.id ? "picked" : ""}`}
                  onClick={() => pickTheme(t.id)}
                  disabled={Boolean(busy)}
                  aria-pressed={picked === t.id}
                >
                  <span className="icon">{t.icon}</span>
                  {t.name}
                </button>
              ))}
              <button
                className={`theme-btn ${picked === "random" ? "picked" : ""}`}
                onClick={() => pickTheme("random")}
                disabled={Boolean(busy)}
                aria-pressed={picked === "random"}
              >
                <span className="icon">🎲</span>
                Aléatoire
              </button>
            </div>
          )}
          {state.mode === "duel" && !spectating ? (
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={startDuel} disabled={Boolean(busy)}>⚔️ Lancer le duel</button>
              <button className="ghost" onClick={leaveLobby} disabled={Boolean(busy)}>Annuler le duel</button>
              <p className="tagline">Vous répondez à chaque question ; les thèmes alternent à chaque tour.</p>
            </div>
          ) : state.mode === "party" && !spectating ? (
            <div className="row">
              <p className="tagline">En attente du lancement par l'hôte…</p>
              <button className="ghost" onClick={leaveLobby} disabled={Boolean(busy)}>Quitter le lobby</button>
            </div>
          ) : null}
          {hostPlayerControls}
        </div>
      )}

      {(state.phase === "question" || state.phase === "reveal" || state.phase === "paused") && q && (
        <div className="card question-wrap">
          <div className="owner-tag">
            {q.owner ? `Question de ${q.owner}` : themeName(q.theme)} · {themeName(q.theme)} · {state.qIndex + 1}/{state.numQuestions}
          </div>
          {state.mode === "party" ? (
            <p className="notice">📺 La question s'affiche sur la TV</p>
          ) : (
            <>
              <QuestionVisual
                type={q.type}
                visual={q.visual}
                autoplay={state.mode === "duel"}
                stop={state.phase === "reveal" || state.paused}
                paused={state.paused}
              />
              <div className="prompt">{q.prompt}</div>
            </>
          )}
          <TimerBar deadline={q.deadline} total={q.total} paused={state.paused} remaining={q.remaining} />
          {hostPlayerControls}
          {state.paused && <p className="notice">⏸ Pause par l'hôte…</p>}
          {spectating && <p className="notice">👀 Mode spectateur — les réponses sont désactivées.</p>}
          {q.freeText ? (
            <form
              className="free-answer"
              onSubmit={(event) => {
                event.preventDefault();
                if (textAnswer.trim()) submitAnswer(textAnswer);
              }}
            >
              <label htmlFor="free-answer-input">Tape le titre ou l’artiste</label>
              <div className="free-answer-row">
                <input
                  id="free-answer-input"
                  value={textAnswer}
                  onChange={(event) => setTextAnswer(event.target.value)}
                  placeholder="Ex. Daft Punk ou One More Time"
                  maxLength={120}
                  autoComplete="off"
                  disabled={spectating || state.phase !== "question" || myAnswered || Boolean(busy)}
                />
                <button type="submit" disabled={spectating || state.phase !== "question" || myAnswered || Boolean(busy) || !textAnswer.trim()}>
                  Valider
                </button>
              </div>
              <p className="tagline">Les petites fautes de frappe sont tolérées.</p>
            </form>
          ) : (
            <div className="opts">
              {q.options.map((opt, i) => {
                let cls = `opt opt-${i % 4}`;
                if (q.answer !== undefined) {
                  if (i === q.answer) cls += " correct";
                  else if (result?.answer === i) cls += " wrong";
                  else cls += " dim";
                }
                return (
                  <button
                    key={i}
                    className={cls}
                    disabled={spectating || state.phase !== "question" || myAnswered || Boolean(busy)}
                    onClick={() => submitAnswer(i)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}
          {state.phase === "question" && myAnswered && <p className="notice">Réponse verrouillée ✅</p>}
          {state.phase === "reveal" && q.type === "image" && q.source && <p className="notice">📷 {q.source}</p>}
          {state.phase === "reveal" && state.results && me && (
            <p className="notice">
              {!result?.answered
                ? `Pas de réponse · La bonne réponse était ${answerLabel}`
                : result.correct
                  ? `Correct ! +${result.gained}`
                  : `Faux 😅 · ${q.freeText ? `Ta réponse : ${result.answer} · ` : ""}La bonne réponse était ${answerLabel}`}
            </p>
          )}
        </div>
      )}

      {state.phase === "ended" && state.final && (
        <div className="card">
          <h2>{state.mode === "duel" ? "⚔️ Résultat du duel" : "🏁 Scores finaux"}</h2>
          {state.final.draw ? (
            <p className="notice">🤝 Égalité : {state.final.winners.join(" et ")}</p>
          ) : state.final.winner ? (
            <p className="notice">🏆 {state.final.winner} gagne !</p>
          ) : null}
          {state.mode === "duel" && state.players.length === 2 && (
            <>
              <div className="duel-score">
                <span className="duel-score-name">{state.players[0].name}</span>
                <span className="duel-score-num">{state.players[0].score} – {state.players[1].score}</span>
                <span className="duel-score-name">{state.players[1].name}</span>
              </div>
              {state.final.rounds?.length > 0 && (
                <div className="rounds">
                  {state.final.rounds.map((r, i) => {
                    const [pa, pb] = state.players;
                    const ga = r.results?.[pa?.name]?.gained ?? 0;
                    const gb = r.results?.[pb?.name]?.gained ?? 0;
                    const draw = ga === gb;
                    return (
                      <div key={i} className="round">
                        <div
                          className={`round-bar left ${ga > gb ? "win" : draw && ga > 0 ? "draw" : "lose"}`}
                          data-label={ga > 0 ? `+${ga}` : "–"}
                        />
                        <div className="round-theme">
                          <span className="round-num">Tour {i + 1}</span>
                          {themeIcon(r.theme)} {themeName(r.theme)}
                        </div>
                        <div
                          className={`round-bar right ${gb > ga ? "win" : draw && gb > 0 ? "draw" : "lose"}`}
                          data-label={gb > 0 ? `+${gb}` : "–"}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
          {state.final.eloPending && <p className="tagline">Mise à jour du classement Elo…</p>}
          {state.final.eloError && <p className="notice">❌ Le score est terminé, mais le classement Elo n'a pas pu être enregistré.</p>}
          {state.final.elo && (
            <div className="chips">
              {Object.entries(state.final.elo).map(([name, e]) => (
                <span key={name} className="chip">{name}: {e.elo} ({e.delta >= 0 ? `+${e.delta}` : e.delta})</span>
              ))}
            </div>
          )}
          <div className="scoreboard">
            {state.final.ranking.map((r, i) => (
              <div key={r.name} className={`score-row ${r.name === user ? "me" : ""}`}>
                <span>{r.rank ?? i + 1}. {r.name}</span>
                <b>{r.score}</b>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <a className="button ghost" href="/">Retour à l'accueil</a>
            {state.mode === "duel" && !spectating && <button onClick={rematch} disabled={Boolean(busy)}>⚔️ Proposer une revanche</button>}
          </div>
        </div>
      )}
    </main>
  );
}
