"use client";

import { useEffect, useState } from "react";
import { CARDS, KINDS, PLACES, SUSPECTS, TOOLS, cardOf, destinations, isPlace, placeOf } from "../../../lib/game/brume/board.js";
import Header from "../Header.jsx";
import TimerBar from "../TimerBar.jsx";
import { YOUR_TURN, buzz } from "../buzz.js";
import Board from "./Board.jsx";
import Dice from "./Dice.jsx";
import { Card, Portrait } from "./Art.jsx";
import { Solution } from "./Solution.jsx";

const MARKS = ["", "✗", "?", "★"];
const MARK_LABELS = ["à vérifier", "écarté", "douteux", "suspecté"];

// The player's own pencil marks stay on their phone.
function useMarks(code, user) {
  const key = `brume:${code}:${user}`;
  const [marks, setMarks] = useState({});
  useEffect(() => {
    try {
      setMarks(JSON.parse(localStorage.getItem(key)) ?? {});
    } catch {}
  }, [key]);
  const cycle = (id) => setMarks((current) => {
    const next = { ...current, [id]: ((current[id] ?? 0) + 1) % MARKS.length };
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    return next;
  });
  return [marks, cycle];
}

function useSecret(code, rev, enabled) {
  const [secret, setSecret] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    let retry;
    const load = () => fetch(`/api/party/brume?code=${encodeURIComponent(code)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("unavailable"))))
      .then((d) => alive && setSecret(d.secret))
      .catch(() => {
        if (alive) retry = setTimeout(load, 1500);
      });
    load();
    return () => {
      alive = false;
      clearTimeout(retry);
    };
  }, [code, rev, enabled]);
  return secret;
}

function Picker({ cards, value, onChange, facts, marks }) {
  return (
    <div className="br-picker">
      {cards.map(({ id }) => (
        <Card key={id} id={id} small picked={value === id} onClick={() => onChange(id)} note={facts[id] ? facts[id].short : MARKS[marks[id] ?? 0]} />
      ))}
    </div>
  );
}

// Face down until its owner turns it over: somebody may be looking.
function HiddenCard({ id, label }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="br-reveal"><Card id={id} /><button className="ghost small-button" onClick={() => setOpen(false)}>Cacher</button></div>
  ) : (
    <button className="br-back" onClick={() => setOpen(true)}><span aria-hidden="true">🌫️</span>{label}</button>
  );
}

function Notebook({ facts, marks, cycle }) {
  return (
    <div className="br-notebook">
      <p className="small">Tes cartes et celles qu’on t’a montrées sont rayées d’office. Touche une ligne pour la noter : ✗ écarté, ? douteux, ★ suspecté.</p>
      {KINDS.map(([kind, title]) => (
        <section key={kind}>
          <h3>{title}</h3>
          <ul>
            {CARDS.filter((card) => card.kind === kind).map((card) => {
              const fact = facts[card.id];
              const mark = marks[card.id] ?? 0;
              return (
                <li key={card.id}>
                  <button className={fact || mark === 1 ? "crossed" : mark === 3 ? "star" : ""} disabled={Boolean(fact)} onClick={() => cycle(card.id)} aria-label={`${card.name} : ${fact ? fact.long : MARK_LABELS[mark]}`}>
                    <span className="br-line">{card.name}</span>
                    <span className="br-mark">{fact ? fact.long : MARKS[mark]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Accuse({ facts, marks, busy, onSend, onClose }) {
  const [trio, setTrio] = useState({ suspect: null, tool: null, place: null });
  const complete = trio.suspect && trio.tool && trio.place;
  const set = (kind) => (id) => setTrio((current) => ({ ...current, [kind]: id }));
  const accuse = () => {
    const names = [trio.suspect, trio.tool, trio.place].map((id) => cardOf(id).name).join(", ");
    if (window.confirm(`Accuser pour de bon ? ${names}. Si c’est faux, tu ne pourras plus gagner.`)) onSend("accuse", trio);
  };
  return (
    <section className="br-panel br-accuse">
      <h2>Accusation finale</h2>
      <p>Une seule par partie. Juste, tu gagnes. Fausse, tu ne joues plus, mais tu montres encore tes cartes.</p>
      <h3>Qui ?</h3><Picker cards={SUSPECTS} value={trio.suspect} onChange={set("suspect")} facts={facts} marks={marks} />
      <h3>Avec quoi ?</h3><Picker cards={TOOLS} value={trio.tool} onChange={set("tool")} facts={facts} marks={marks} />
      <h3>Caché où ?</h3><Picker cards={PLACES} value={trio.place} onChange={set("place")} facts={facts} marks={marks} />
      <button className="br-danger" disabled={!complete || busy} onClick={accuse}>J’accuse !</button>
      <button className="ghost" onClick={onClose}>Pas encore</button>
    </section>
  );
}

function Ask({ here, facts, marks, busy, onSend }) {
  const [suspect, setSuspect] = useState(null);
  const [tool, setTool] = useState(null);
  return (
    <section className="br-panel">
      <h2>Ton hypothèse</h2>
      <p>La lentille serait cachée ici : <b>{placeOf(here).name}</b>.</p>
      <h3>Volée par qui ?</h3><Picker cards={SUSPECTS} value={suspect} onChange={setSuspect} facts={facts} marks={marks} />
      <h3>Avec quoi ?</h3><Picker cards={TOOLS} value={tool} onChange={setTool} facts={facts} marks={marks} />
      <button disabled={!suspect || !tool || busy} onClick={() => onSend("ask", { suspect, tool })}>Poser la question à tous</button>
    </section>
  );
}

export default function BrumePad({ state, user, connected, notice, busy, act, control, leave, quit, end, kick }) {
  const { brume, final } = state;
  const mine = brume?.players.find((player) => player.name === user);
  const secret = useSecret(state.code, brume?.rev, Boolean(mine) && state.phase !== "lobby");
  const [marks, cycle] = useMarks(state.code, user);
  const [tab, setTab] = useState("play");
  const [accusing, setAccusing] = useState(false);
  const [hosting, setHosting] = useState(false);
  const [handOpen, setHandOpen] = useState(false);
  const phase = brume?.phase;
  const myTurn = Boolean(mine) && brume.turn === user;
  const mustShow = Boolean(mine) && phase === "show" && brume.ask?.holder === user;
  const isHost = state.host === user;

  useEffect(() => {
    if (state.phase !== "lobby" && ((myTurn && phase === "roll") || mustShow)) {
      buzz(YOUR_TURN);
      setTab("play");
    }
  }, [myTurn, mustShow, phase === "roll", brume?.round]);
  useEffect(() => setAccusing(false), [brume?.round, phase]);

  if (final) {
    return (
      <main className="brume phone stack">
        <Header />
        <Solution final={final} me={user} />
        <a className="button ghost" href="/">Retour à l’accueil</a>
      </main>
    );
  }

  const hostPanel = isHost && (
    <>
      <button className="ghost host-toggle" onClick={() => setHosting((open) => !open)} aria-expanded={hosting}>{hosting ? "Fermer le mode animateur" : "Mode animateur"}</button>
      {hosting && (
        <section className="br-panel">
          {state.phase === "lobby" ? null : (
            <>
              <button className="ghost" onClick={() => control(state.paused ? "resume" : "pause")} disabled={busy}>{state.paused ? "▶ Reprendre" : "⏸ Pause"}</button>
              <button className="ghost" onClick={() => control("next")} disabled={busy || state.paused}>Passer cette étape ▶</button>
              <button className="ghost" onClick={end} disabled={busy}>Terminer la partie</button>
            </>
          )}
          {state.players.filter((p) => p.name !== user).map((p) => (
            <div className="host-player-row" key={p.name}><span>{p.name}</span><button className="ghost kick-button" onClick={() => kick(p.name)} disabled={busy}>Expulser</button></div>
          ))}
        </section>
      )}
    </>
  );
  const top = (
    <>
      {!connected && <p className="notice" role="status">Reconnexion au direct…</p>}
      <div className="notice" role="status" aria-live="polite">{notice}</div>
    </>
  );

  if (state.phase === "lobby") {
    return (
      <main className="brume phone stack">
        <Header />
        {top}
        <h1 className="br-title">Nuit de Brume</h1>
        {mine ? (
          <>
            <p>La lentille du phare a été volée. Choisis ton personnage : il enquête, mais il est suspect lui aussi.</p>
            <div className="br-roles">
              {SUSPECTS.map((suspect) => {
                const owner = brume.players.find((player) => player.role === suspect.id);
                return (
                  <button key={suspect.id} className={owner?.name === user ? "picked" : ""} style={{ "--role": suspect.color }} disabled={busy || Boolean(owner)} aria-pressed={owner?.name === user} onClick={() => act("role", { role: suspect.id })}>
                    <Portrait id={suspect.id} />
                    <b>{suspect.name}</b>
                    <span className="small">{owner ? (owner.name === user ? "C’est toi" : owner.name) : suspect.job}</span>
                  </button>
                );
              })}
            </div>
            <details className="br-panel">
              <summary>Comment on joue ?</summary>
              <ol className="br-rules">
                <li>Trois cartes sont secrètes : un voleur, un objet, une cachette. Les autres sont distribuées.</li>
                <li>Lance les dés et rejoins un lieu, ou prends le bac entre le Port, le Café et la Grotte.</li>
                <li>Dans un lieu, fais une hypothèse. Le premier joueur qui peut la contredire te montre une carte, sur ton téléphone seulement.</li>
                <li>Un double aux dés ? L’éclair te dévoile une carte de plus.</li>
                <li>Quand tu es sûr de toi, accuse. Tu n’as droit qu’à un essai !</li>
              </ol>
            </details>
            {isHost
              ? <button onClick={() => control("start")} disabled={busy || brume.players.length < 2}>{brume.players.length < 2 ? "Il faut au moins 2 joueurs" : "Lancer l’enquête"}</button>
              : <p className="center">En attente de l’hôte…</p>}
            <button className="ghost" onClick={leave} disabled={busy}>{isHost ? "Annuler la partie" : "Quitter la partie"}</button>
            {hostPanel}
          </>
        ) : (
          <>
            <p>{brume.players.length >= SUSPECTS.length ? "Les six personnages sont déjà pris. Tu peux suivre l’enquête sur la TV." : "Entrée dans la partie…"}</p>
            <a className="button ghost" href="/">Retour à l’accueil</a>
          </>
        )}
      </main>
    );
  }

  // What this player knows for sure: { [card]: { short, long } }.
  const facts = {};
  for (const id of brume.open) facts[id] = { short: "visible", long: "face visible" };
  for (const { card, from } of secret?.seen ?? []) facts[card] = { short: "vu", long: `chez ${from}` };
  for (const id of secret?.hand ?? []) facts[id] = { short: "à toi", long: "ta carte" };

  const here = mine ? brume.pos[mine.role] : null;
  const locked = busy || state.paused;
  const canAsk = myTurn && mine.canAsk && (phase === "ask" || phase === "roll");
  const flash = secret?.seen.findLast((seen) => seen.how === "flash");
  const flashed = myTurn && phase === "move" && brume.flash?.player === user && brume.dice?.values[0] === brume.dice?.values[1] && flash;
  const steps = brume.dice ? brume.dice.values[0] + brume.dice.values[1] : 0;
  const targets = myTurn && phase === "move" ? destinations(here, steps) : null;

  const play = !mine ? (
    <section className="br-panel"><h2>Mode spectateur</h2><p>C’est au tour de <b>{brume.turn}</b>. Tout se passe sur la TV.</p></section>
  ) : mustShow ? (
    <section className="br-panel br-urgent">
      <h2>{brume.ask.by} t’interroge</h2>
      <p>Choisis la carte à montrer. Elle restera entre {brume.ask.by} et toi.</p>
      <div className="br-trio">{(secret?.choices ?? []).map((id) => <Card key={id} id={id} disabled={locked} onClick={() => act("show", { card: id })} />)}</div>
    </section>
  ) : !myTurn ? (
    <section className="br-panel">
      <h2>{mine.out ? "Tu n’enquêtes plus" : `Au tour de ${brume.turn}`}</h2>
      <p>{mine.out ? "Ton accusation était fausse. Garde ton téléphone : on peut encore t’interroger." : "Regarde la TV et complète ton carnet. On peut t’interroger à tout moment."}</p>
    </section>
  ) : (
    <>
      {phase === "roll" && (
        <section className="br-panel br-urgent">
          <h2>À toi de jouer !</h2>
          <Dice dice={null} />
          <button className="br-roll" onClick={() => act("roll")} disabled={locked}>Lancer les dés</button>
          {placeOf(here)?.dock && (
            <div className="br-ferry">
              <span>ou prendre le bac vers</span>
              {PLACES.filter((place) => place.dock && place.id !== here).map((place) => (
                <button key={place.id} className="ghost" disabled={locked} onClick={() => act("ferry", { place: place.id })}>⛴️ {place.name}</button>
              ))}
            </div>
          )}
        </section>
      )}
      {phase === "move" && (
        <section className="br-panel">
          <div className="br-rolled"><Dice dice={brume.dice} /><h2>{steps} pas</h2></div>
          {flashed && <HiddenCard key={flash.card} id={flash.card} label={`Un éclair ! Vois une carte de ${flash.from}`} />}
          <Board brume={brume} compact targets={targets} onPlace={locked ? undefined : (place) => act("move", { place })} />
          <div className="br-targets">
            {targets.map((target) => (
              <button key={target.id} className={target.reached ? "" : "ghost"} disabled={locked} onClick={() => act("move", { place: target.id })}>
                <span>{placeOf(target.id).icon} {placeOf(target.id).name}</span>
                <small>{target.reached ? "tu y arrives" : `il restera ${target.left} pas`}</small>
              </button>
            ))}
          </div>
        </section>
      )}
      {phase === "show" && <section className="br-panel"><h2>Question posée</h2><p><b>{brume.ask.holder}</b> choisit une carte à te montrer…</p></section>}
      {phase === "wrap" && secret?.shown && brume.ask?.status === "shown" && (
        <section className="br-panel br-urgent">
          <h2>{secret.shown.from} te montre une carte</h2>
          <HiddenCard key={brume.ask.id} id={secret.shown.card} label="Touche pour la retourner, à l’abri des regards" />
        </section>
      )}
      {phase === "wrap" && brume.ask?.status === "nobody" && (
        <section className="br-panel br-urgent"><h2>Personne ne te contredit</h2><p>Si aucune de ces cartes n’est à toi, tu tiens peut-être la solution…</p></section>
      )}
      {phase === "wrap" && !brume.ask && <section className="br-panel"><h2>En chemin</h2><p>Tu continueras au prochain tour.</p></section>}
      {canAsk && isPlace(here) && !accusing && (
        <>
          {phase === "roll" && <p className="center">ou enquêter ici, puisqu’on t’y a fait venir :</p>}
          <Ask key={brume.round} here={here} facts={facts} marks={marks} busy={locked} onSend={act} />
        </>
      )}
      {(phase === "wrap" || phase === "ask") && !accusing && (
        <button className={phase === "wrap" ? "" : "ghost"} onClick={() => act("done")} disabled={locked}>Finir mon tour</button>
      )}
      {["roll", "ask", "wrap"].includes(phase) && (accusing
        ? <Accuse facts={facts} marks={marks} busy={locked} onSend={act} onClose={() => setAccusing(false)} />
        : <button className="ghost" onClick={() => setAccusing(true)}>Je connais la solution…</button>)}
    </>
  );

  return (
    <main className="brume phone stack br-pad">
      <div className="br-me">
        {mine && <Portrait id={mine.role} />}
        <p><b>{user}</b><span className="small">{mine ? cardOf(mine.role).name : "spectateur"}{here && isPlace(here) ? ` · ${placeOf(here).name}` : ""}</span></p>
        <button className="ghost small-button" onClick={quit} disabled={busy}>Quitter</button>
      </div>
      {top}
      {state.paused ? <p className="notice">⏸ Pause par l’hôte…</p> : null}
      <TimerBar deadline={brume.deadline} total={brume.total} paused={state.paused} remaining={brume.remaining} vibrate={myTurn || mustShow} questionId={`${brume.round}-${phase}`} />
      {mine && (
        <nav className="br-tabs" aria-label="Écrans">
          {[["play", "Enquête"], ["notes", "Carnet"], ["hand", "Mes cartes"]].map(([id, label]) => (
            <button key={id} aria-pressed={tab === id} className={tab === id ? "picked" : ""} onClick={() => setTab(id)}>{label}{id === "play" && tab !== "play" && (myTurn || mustShow) ? " •" : ""}</button>
          ))}
        </nav>
      )}
      {tab === "play" && (
        <>
          {play}
          <section className="br-panel br-log">
            <h3>Dernières nouvelles</h3>
            <ol>{[...brume.log].reverse().slice(0, 4).map((line) => <li key={line.id}><span aria-hidden="true">{line.icon}</span> {line.text}</li>)}</ol>
          </section>
        </>
      )}
      {tab === "notes" && <Notebook facts={facts} marks={marks} cycle={cycle} />}
      {tab === "hand" && (
        <section className="stack">
          <button className="ghost" onClick={() => setHandOpen((open) => !open)} aria-pressed={handOpen}>{handOpen ? "Cacher mes cartes" : "Montrer mes cartes (vérifie que personne ne regarde)"}</button>
          {handOpen && <div className="br-hand">{(secret?.hand ?? []).map((id) => <Card key={id} id={id} />)}</div>}
        </section>
      )}
      {hostPanel}
    </main>
  );
}
