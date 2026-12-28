"use client";

import { useEffect, useRef, useState } from "react";
import { SUSPECTS, cardOf } from "../../../lib/game/brume/board.js";
import Header from "../Header.jsx";
import JoinQrCode from "../JoinQrCode.jsx";
import TimerBar from "../TimerBar.jsx";
import Board from "./Board.jsx";
import Dice from "./Dice.jsx";
import { Card, Portrait } from "./Art.jsx";
import { Solution } from "./Solution.jsx";

function sentence({ phase, turn, ask, dice }) {
  if (phase === "roll") return "à toi de jouer : lance les dés sur ton téléphone";
  if (phase === "move") return `${dice.values[0] + dice.values[1]} pas. Où vas-tu ?`;
  if (phase === "ask") return "prépare une hypothèse…";
  if (phase === "show") return `attend une carte de ${ask.holder}…`;
  if (ask?.by === turn && ask.status === "shown") return `a vu une carte de ${ask.shownBy}`;
  if (ask?.by === turn && ask.status === "nobody") return "n’a été contredit par personne !";
  return "termine son tour";
}

// Something everybody should see at once: a wrong accusation, a flash of lightning.
function useMoment(brume) {
  const seen = useRef({ accusation: brume?.accusation?.id, flash: brume?.flash?.id });
  const [moment, setMoment] = useState(null);
  useEffect(() => {
    if (!brume) return undefined;
    let next = null;
    if (brume.accusation && brume.accusation.id !== seen.current.accusation) next = { kind: "accusation", ...brume.accusation };
    else if (brume.flash && brume.flash.id !== seen.current.flash) next = { kind: "flash", ...brume.flash };
    seen.current = { accusation: brume.accusation?.id, flash: brume.flash?.id };
    if (next) setMoment(next);
    return undefined;
  }, [brume?.accusation?.id, brume?.flash?.id]);
  useEffect(() => {
    if (!moment) return undefined;
    const t = setTimeout(() => setMoment(null), moment.kind === "flash" ? 2600 : 6500);
    return () => clearTimeout(t);
  }, [moment]);
  return moment;
}

export default function BrumeTv({ state, me, origin, connected, notice, busy, control, cancel, end, kick }) {
  const { brume, final } = state;
  const moment = useMoment(brume);
  const isHost = Boolean(me && state.host === me);
  const current = brume?.players.find((player) => player.name === brume.turn);

  const kickList = isHost && state.players.length > 1 && (
    <details className="host-players">
      <summary>Gérer les joueurs</summary>
      {state.players.filter((p) => p.name !== me).map((p) => (
        <div className="host-player-row" key={p.name}>
          <span>{p.name}</span>
          <button className="ghost kick-button" onClick={() => kick(p.name)} disabled={busy}>Expulser</button>
        </div>
      ))}
    </details>
  );

  if (final) {
    return (
      <main className="brume br-tv stack">
        <Header />
        <Solution final={final} />
        <a className="button ghost self-center" href="/">Retour à l’accueil</a>
      </main>
    );
  }

  if (state.phase === "lobby") {
    return (
      <main className="brume br-tv stack">
        <Header><span className="pill">{brume.players.length} / {SUSPECTS.length} joueurs</span></Header>
        {!connected && <p className="notice" role="status">Reconnexion au direct…</p>}
        <div className="notice" role="status">{notice}</div>
        <div className="br-lobby">
          <div className="stack">
            <h1 className="br-title">Nuit de Brume</h1>
            <p className="br-pitch">Cette nuit, la lentille du phare a été volée. Qui l’a prise, avec quel objet, et où est-elle cachée ? Le bateau de la police n’arrive qu’à l’aube : à vous de trouver.</p>
            <div className="br-join">
              {origin && <JoinQrCode value={`${origin}/play?code=${state.code}`} />}
              <div>
                <b>Scanne pour rejoindre l’enquête</b>
                <p className="join-url small">{origin}/play?code={state.code}</p>
                <p className="small">De 2 à 6 joueurs. Garde ton téléphone pour toi : tes cartes y sont secrètes.</p>
              </div>
            </div>
            {isHost ? (
              <div className="row">
                <button onClick={() => control("start")} disabled={busy || brume.players.length < 2}>Lancer l’enquête</button>
                <button className="ghost" onClick={cancel} disabled={busy}>Annuler la soirée</button>
              </div>
            ) : <p>En attente du lancement par l’hôte ({state.host})…</p>}
            {kickList}
          </div>
          <ul className="br-cast">
            {SUSPECTS.map((suspect) => {
              const player = brume.players.find((p) => p.role === suspect.id);
              return (
                <li key={suspect.id} className={player ? "taken" : ""} style={{ "--role": suspect.color }}>
                  <Portrait id={suspect.id} />
                  <b>{suspect.name}</b>
                  <span className="small">{suspect.job}</span>
                  <span className="br-seat">{player ? player.name : "Libre"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    );
  }

  const { ask } = brume;
  return (
    <main className="brume br-tv br-game">
      <section className="br-table">
        <Board brume={brume} />
        {moment && (
          <div className={`br-moment ${moment.kind}`} role="status">
            {moment.kind === "flash" ? (
              <><span className="br-bolt" aria-hidden="true">⚡</span><b>Double ! {moment.player} aperçoit un indice secret</b></>
            ) : (
              <>
                <b>{moment.by} accuse… et se trompe !</b>
                <div className="br-trio">{moment.cards.map((id) => <Card key={id} id={id} />)}</div>
              </>
            )}
          </div>
        )}
        {state.paused && <div className="br-moment"><b>⏸ Pause</b></div>}
      </section>

      <aside className="br-side">
        {!connected && <p className="notice" role="status">Reconnexion au direct…</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        <section className="br-turn" style={{ "--role": cardOf(current.role).color }}>
          <Portrait id={current.role} />
          <div>
            <b className="br-name">{current.name}</b>
            <p>{sentence(brume)}</p>
          </div>
          <Dice dice={brume.dice} />
          <TimerBar deadline={brume.deadline} total={brume.total} paused={state.paused} remaining={brume.remaining} />
        </section>

        {ask && ask.by === brume.turn ? (
          <section className="br-panel">
            <h2>L’hypothèse de {ask.by}</h2>
            <div className="br-trio">{ask.cards.map((id) => <Card key={id} id={id} small />)}</div>
            <p>
              {ask.empty.length > 0 && <>Rien à montrer : <b>{ask.empty.join(", ")}</b>. </>}
              {ask.status === "asking" && <><b>{ask.holder}</b> choisit une carte…</>}
              {ask.status === "shown" && <><b>{ask.shownBy}</b> a montré une carte en secret.</>}
              {ask.status === "nobody" && "Personne ne peut la contredire."}
            </p>
          </section>
        ) : (
          <section className="br-panel br-log">
            <h2>Journal de l’enquête</h2>
            <ol>{[...brume.log].reverse().slice(0, 7).map((line) => <li key={line.id}><span aria-hidden="true">{line.icon}</span> {line.text}</li>)}</ol>
          </section>
        )}

        <ul className="br-players">
          {brume.players.map((player) => (
            <li key={player.name} className={`${player.name === brume.turn ? "now" : ""} ${player.out ? "out" : ""}`}>
              <Portrait id={player.role} />
              <span>{player.name}</span>
              <span className="small">{player.out ? "hors-jeu" : `${player.cards} cartes`}</span>
            </li>
          ))}
        </ul>
        {brume.open.length > 0 && <p className="small">Cartes face visible : {brume.open.map((id) => cardOf(id).name).join(", ")}</p>}
        {isHost && (
          <div className="br-host">
            {kickList}
            <button className="ghost small-button" onClick={() => control(state.paused ? "resume" : "pause")} disabled={busy}>{state.paused ? "▶ Reprendre" : "⏸ Pause"}</button>
            {!state.paused && <button className="ghost small-button" onClick={() => control("next")} disabled={busy}>Passer ▶</button>}
            <button className="ghost small-button" onClick={end} disabled={busy}>Terminer</button>
          </div>
        )}
      </aside>
    </main>
  );
}
