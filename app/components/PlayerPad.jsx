"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRoomState } from "./useEvents.js";
import QuestionVisual from "./question/index.jsx";
import TimerBar from "./TimerBar.jsx";
import AuthCard from "./AuthCard.jsx";

async function api(path, data) {
  const r = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  return r.json();
}

export default function PlayerPad() {
  const params = useSearchParams();
  const code = (params.get("code") || "").toUpperCase();
  const [user, setUser] = useState(null);
  const [themes, setThemes] = useState([]);
  const [picked, setPicked] = useState(null);
  const state = useRoomState(code);

  useEffect(() => {
    api("/api/me")
      .then((d) => setUser(d.player?.name ?? null))
      .catch(() => {});
    api("/api/themes").then((d) => setThemes(d.themes ?? []));
  }, []);

  useEffect(() => {
    if (state) {
      const me = state.players.find((p) => p.name === user);
      if (me) setPicked(me.theme);
    }
  }, [state, user]);

  useEffect(() => {
    if (!user || !state || state.phase !== "lobby" || state.mode !== "party") return;
    if (state.players.some((p) => p.name === user)) return;
    api("/api/party/join", { code });
  }, [user, state, code]);

  if (!code) return <main><p>Code de salle manquant.</p></main>;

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

  if (!state) return <main><p>Chargement…</p></main>;

  const me = state.players.find((p) => p.name === user);
  const q = state.question;
  const myAnswered = q && q.answered.includes(user);

  return (
    <main>
      <h1 style={{ fontSize: "1.6rem" }}>🎮 {state.code} · {user}</h1>

      {state.phase === "lobby" && (
        <div className="card">
          <h2>
            {state.mode === "duel"
              ? `⚔️ Duel${state.players.find((p) => p.name !== user) ? ` contre ${state.players.find((p) => p.name !== user).name}` : ""}`
              : `Choisis ton thème ${me?.theme ? "" : "(ou aléatoire)"}`}
          </h2>
          {state.mode === "duel" && (
            <p className="tagline">
              {state.numQuestions} questions · Niveau : {state.level ? ({ easy: "Facile", medium: "Moyen", hard: "Difficile" })[state.level] : "Tous"}
            </p>
          )}
          {!me && <p className="tagline">Entrée dans la salle…</p>}
          <div className="theme-grid">
            {themes.map((t) => (
              <button
                key={t.id}
                className={`theme-btn ${picked === t.id ? "picked" : ""}`}
                onClick={async () => { await api("/api/party/pick-theme", { code, theme: t.id }); setPicked(t.id); }}
              >
                <span className="icon">{t.icon}</span>
                {t.name}
              </button>
            ))}
            <button
              className={`theme-btn ${picked === "random" ? "picked" : ""}`}
              onClick={async () => { await api("/api/party/pick-theme", { code, theme: "random" }); setPicked("random"); }}
            >
              <span className="icon">🎲</span>
              Aléatoire
            </button>
          </div>
          {state.mode === "duel" ? (
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={() => api("/api/duel/start", { code })}>⚔️ Lancer le duel</button>
              <span className="tagline">Chaque joueur répond à {Math.ceil(state.numQuestions / 2)} questions de son thème.</span>
            </div>
          ) : (
            <p className="tagline">En attente du lancement par l'hôte…</p>
          )}
        </div>
      )}

      {(state.phase === "question" || state.phase === "reveal" || state.phase === "paused") && q && (
        <div className="card question-wrap">
          <div className="owner-tag">{q.owner ? `Question de ${q.owner}` : q.theme} · {state.qIndex + 1}/{state.numQuestions}</div>
          <QuestionVisual
            type={q.type}
            visual={q.visual}
            silent={state.mode === "party"}
            autoplay={state.mode === "duel"}
            stop={state.phase === "reveal" || state.paused}
          />
          <div className="prompt">{q.prompt}</div>
          <TimerBar deadline={q.deadline} total={q.total} paused={state.paused} />
          {state.paused && <p className="notice">⏸ Pause par l'hôte…</p>}
          <div className="opts">
            {q.options.map((opt, i) => {
              let cls = `opt opt-${i % 4}`;
              if (q.answer !== undefined) {
                if (i === q.answer) cls += " correct";
                else if (myAnswered) cls += " dim";
              }
              return (
                <button
                  key={i}
                  className={cls}
                  disabled={state.phase !== "question" || myAnswered}
                  onClick={() => api("/api/answer", { code, answer: i })}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {state.phase === "question" && myAnswered && <p className="notice">Réponse verrouillée ✅</p>}
          {state.phase === "reveal" && state.results && (
            <p className="notice">
              {state.results[user]?.correct ? `Correct ! +${state.results[user].gained}` : "Faux 😅"}
            </p>
          )}
        </div>
      )}

      {state.phase === "ended" && state.final && (
        <div className="card">
          <h2>{state.mode === "duel" ? "⚔️ Résultat du duel" : "🏁 Scores finaux"}</h2>
          {state.final.elo && (
            <div className="chips">
              {Object.entries(state.final.elo).map(([n, e]) => (
                <span key={n} className="chip">{n}: {e.elo} ({e.delta >= 0 ? `+${e.delta}` : e.delta})</span>
              ))}
            </div>
          )}
          <div className="scoreboard">
            {state.final.ranking.map((r, i) => (
              <div key={r.name} className={`score-row ${r.name === user ? "me" : ""}`}>
                <span>{i + 1}. {r.name}</span>
                <b>{r.score}</b>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <a href="/"><button className="ghost">Retour à l'accueil</button></a>
          </div>
        </div>
      )}
    </main>
  );
}
