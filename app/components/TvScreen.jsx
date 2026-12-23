"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRoomState } from "./useEvents.js";
import QuestionVisual from "./question/index.jsx";
import { unlockAudioElement } from "./question/AudioVisual.jsx";
import TimerBar from "./TimerBar.jsx";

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

function playerInitials(name, players) {
  const chars = Array.from(name.trim());
  const first = chars[0]?.toLocaleUpperCase() ?? "?";
  const collision = players.some((p) => p.name !== name && (Array.from(p.name.trim())[0]?.toLocaleUpperCase() ?? "") === first);
  return collision ? chars.slice(0, 2).join("").toLocaleUpperCase() : first;
}

function playerColor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return `hsl(${hash % 360} 65% 38%)`;
}

function answerLabel(question) {
  return question.answerText ?? question.options?.[question.answer] ?? "";
}

export default function TvScreen() {
  const params = useSearchParams();
  const code = (params.get("code") || "").toUpperCase();
  const tvAudio = useRef(null);
  const [me, setMe] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [origin, setOrigin] = useState("");
  const [themes, setThemes] = useState([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const { state, error: roomError, connected } = useRoomState(code);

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
    setOrigin(window.location.origin);
    api("/api/me")
      .then((d) => setMe(d.player?.name ?? null))
      .catch(() => setMe(null))
      .finally(() => setAuthLoading(false));
    api("/api/themes").then((d) => setThemes(d.themes ?? [])).catch(() => {});
  }, []);

  if (!code) return <main><p>Code de salle manquant.</p></main>;
  if (!state) {
    return (
      <main className="tv">
        <h1>Kuizz</h1>
        <p className={roomError ? "notice" : "tagline"} role={roomError ? "alert" : undefined}>
          {roomError || `Chargement de la salle ${code}…`}
        </p>
        {roomError && <a className="button ghost" href="/">Retour à l'accueil</a>}
      </main>
    );
  }

  const isHost = Boolean(me && state.host === me);
  const canControl = isHost && state.mode === "party";
  const themeName = (id) => themes.find((t) => t.id === id)?.name ?? id;
  const themeIcon = (id) => themes.find((t) => t.id === id)?.icon ?? "";
  const ready = state.players.filter((p) => p.theme).length;

  const startParty = () => {
    if (ready < state.players.length && !window.confirm("Tous les thèmes ne sont pas choisis. Attribuer les thèmes manquants aléatoirement ?")) return;
    run("start", async () => {
      const unlocked = await unlockAudioElement(tvAudio.current);
      if (!unlocked) setNotice("🔊 Lecture automatique bloquée : utilise « Réessayer » sur l’extrait.");
      await api("/api/party/start", { code: state.code });
    });
  };

  const cancelParty = () => {
    if (!window.confirm("Fermer cette soirée pour tous les joueurs ?")) return;
    run("cancel", () => api("/api/party/leave", { code: state.code }));
  };

  const kickPlayer = (name) => {
    if (!window.confirm(`Expulser ${name} de la partie ?`)) return;
    run(`kick-${name}`, () => api("/api/party/kick", { code: state.code, username: name }));
  };

  const hostPlayerControls = canControl && state.players.length > 1 ? (
    <details className="host-players">
      <summary>Gérer les joueurs</summary>
      {state.players.filter((p) => p.name !== me).map((p) => (
        <div className="host-player-row" key={p.name}>
          <span>{p.name} · {p.score} points</span>
          <button className="ghost kick-button" onClick={() => kickPlayer(p.name)} disabled={Boolean(busy)}>Expulser</button>
        </div>
      ))}
    </details>
  ) : null;

  return (
    <main className="tv">
      <audio ref={tvAudio} preload="auto" />
      {!connected && <p className="notice" role="status">Reconnexion au direct…</p>}
      {roomError && state && <p className="notice" role="status">{roomError}</p>}
      <div className="notice" role="status" aria-live="polite">{notice}</div>

      {state.phase === "lobby" && (
        <div className="question-wrap">
          <h1>{state.mode === "duel" ? "⚔️ Duel Kuizz" : "🎉 Soirée Kuizz"}</h1>
          {state.mode === "party" ? (
            <p>Rejoins sur ton téléphone via <b>{origin}/play</b> avec le code</p>
          ) : (
            <p>Les deux joueurs préparent leur duel sur leur téléphone.</p>
          )}
          <div className="code-big">{state.code}</div>
          <div className="chips" style={{ justifyContent: "center" }}>
            {state.players.map((p) => (
              <span key={p.name} className={`chip ${p.theme ? "picked" : ""}`}>
                {p.name} {p.theme && p.theme !== "random" ? `· ${themeIcon(p.theme)} ${themeName(p.theme)}` : p.theme === "random" ? "· 🎲" : "· …"}
              </span>
            ))}
          </div>
          {state.mode === "party" && <p className="tagline">{ready}/{state.players.length} thèmes choisis</p>}
          {hostPlayerControls}
          {canControl && state.phase === "lobby" && (
            <div className="row" style={{ justifyContent: "center" }}>
              <button onClick={startParty} disabled={Boolean(busy)} style={{ fontSize: "1.3rem", padding: "16px 28px" }}>
                ▶ Lancer ({state.numQuestions} questions)
              </button>
              <button className="ghost" onClick={cancelParty} disabled={Boolean(busy)}>Annuler la soirée</button>
            </div>
          )}
          {!canControl && (
            <p className="tagline">
              {authLoading
                ? "Vérification du compte hôte…"
                : me
                  ? "En attente du lancement par l'hôte…"
                  : "Connecte-toi sur cet appareil en tant qu'hôte pour piloter la soirée."}
            </p>
          )}
        </div>
      )}

      {(state.phase === "question" || state.phase === "reveal" || state.phase === "paused") && state.question && (
        <div className="question-wrap">
          <div className="owner-tag">
            Question {state.qIndex + 1}/{state.numQuestions}
            {state.question.owner
              ? ` · choix de ${state.question.owner} (${themeName(state.question.theme)})`
              : ` · ${themeName(state.question.theme)}`}
          </div>
          <QuestionVisual
            type={state.question.type}
            visual={state.question.visual}
            autoplay
            externalAudioRef={tvAudio}
            stop={state.phase === "reveal" || state.paused}
            paused={state.paused}
          />
          <div className="prompt">{state.question.prompt}</div>
          <TimerBar
            deadline={state.question.deadline}
            total={state.question.total}
            paused={state.paused}
            remaining={state.question.remaining}
          />
          {hostPlayerControls}
          {state.question.freeText ? (
            <div className="free-text-tv">
              {state.question.answer !== undefined ? (
                <>
                  <div className="correct-answer">
                    <span>Titre ou artiste attendu</span>
                    <strong>{answerLabel(state.question)}</strong>
                  </div>
                  <div className="text-responses">
                    {Object.entries(state.results ?? {})
                      .filter(([, result]) => result.answered)
                      .sort(([a], [b]) => a.localeCompare(b, "fr", { sensitivity: "base" }))
                      .map(([name, result]) => (
                        <div key={name} className={`text-response ${result.correct ? "correct" : "wrong"}`}>
                          <span>{name}</span>
                          <span>{String(result.answer)} {result.correct ? "✅" : "❌"}</span>
                        </div>
                      ))}
                  </div>
                </>
              ) : (
                <p className="tagline">Sur ton téléphone, tape le titre ou l’artiste. Les petites fautes de frappe sont tolérées.</p>
              )}
            </div>
          ) : (
            <div className="opts">
              {state.question.options.map((opt, i) => {
                let cls = `opt opt-${i % 4}`;
                if (state.question.answer !== undefined) {
                  if (i === state.question.answer) cls += " correct";
                  else cls += " dim";
                }
                const respondents = state.question.answer !== undefined && state.results
                  ? Object.entries(state.results).filter(([, r]) => r.answered && r.answer === i).map(([name]) => name)
                  : [];
                return (
                  <div key={i} className={cls}>
                    <span>{opt}</span>
                    {respondents.length > 0 && (
                      <span className="answer-players" role="group" aria-label={`Joueurs ayant choisi ${opt}`}>
                        {respondents.map((name) => (
                          <span key={name} className="answer-player-identity">
                            <span
                              className="answer-player"
                              style={{ backgroundColor: playerColor(name) }}
                              title={name}
                              role="img"
                              aria-label={name}
                            >
                              {playerInitials(name, state.players)}
                            </span>
                            {state.mode === "party" && (
                              <span className="answer-player-name" aria-hidden="true">{name}</span>
                            )}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {state.question.answer !== undefined && state.question.source && (
            <p className="notice">{state.question.type === "audio" ? "🎵" : "📷"} {state.question.source}</p>
          )}
          {state.paused && <div className="paused-banner">⏸ Pause</div>}
          <p className="tagline">{state.question.answered.length}/{state.players.length} ont répondu</p>
          {canControl && (
            <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
              {state.paused ? (
                <button onClick={() => run("resume", () => api("/api/party/resume", { code: state.code }))} disabled={Boolean(busy)} style={{ fontSize: "1.3rem", padding: "16px 28px" }}>
                  ▶ Reprendre
                </button>
              ) : (
                <button className="ghost" onClick={() => run("pause", () => api("/api/party/pause", { code: state.code }))} disabled={Boolean(busy)} style={{ fontSize: "1.1rem", padding: "12px 22px" }}>
                  ⏸ Pause
                </button>
              )}
              {state.phase === "reveal" && (
                <button onClick={() => run("next", () => api("/api/party/next", { code: state.code }))} disabled={Boolean(busy)} style={{ fontSize: "1.3rem", padding: "16px 28px" }}>
                  Suivant ▶
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {state.phase === "reveal" && state.results && (
        <div className="scoreboard">
          {(state.ranking ?? state.players).map((p, index) => {
            const r = state.results[p.name];
            return (
              <div key={p.name} className="score-row">
                <span>{p.rank ?? index + 1}. {p.name}</span>
                <span>
                  {r && r.correct ? <span className="gain">+{r.gained} ✅</span> : r && r.answered ? <span className="miss">✗</span> : <span className="miss">pas de réponse</span>}
                  {" · "}<b>{p.score}</b>
                </span>
              </div>
            );
          })}
        </div>
      )}

      {state.phase === "ended" && state.final && (
        <div className="podium">
          <h1>{state.mode === "duel" ? "⚔️ Fin du duel" : "🏁 Fin de partie"}</h1>
          <div className="winner">
            {state.final.draw ? `🤝 Égalité : ${state.final.winners.join(" et ")}` : `🏆 ${state.final.winner ?? "Partie terminée"}`}
          </div>
          {state.final.eloPending && <p className="tagline">Mise à jour du classement Elo…</p>}
          {state.final.eloError && <p className="notice">❌ Le classement Elo n'a pas pu être enregistré.</p>}
          {state.final.elo && (
            <div className="chips" style={{ justifyContent: "center" }}>
              {Object.entries(state.final.elo).map(([name, e]) => (
                <span key={name} className="chip">{name}: {e.elo} ({e.delta >= 0 ? `+${e.delta}` : e.delta})</span>
              ))}
            </div>
          )}
          <div className="scoreboard">
            {state.final.ranking.map((r, i) => (
              <div key={r.name} className="score-row">
                <span>{r.rank ?? i + 1}. {r.name}</span>
                <b>{r.score}</b>
              </div>
            ))}
          </div>
          <p><a className="button ghost" href="/">Retour à l'accueil</a></p>
        </div>
      )}
    </main>
  );
}
