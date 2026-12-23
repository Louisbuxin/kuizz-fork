import test from "node:test";
import assert from "node:assert/strict";
import { clearTimers, publicState, submitAnswer } from "../lib/game/engine.js";
import party from "../lib/game/modes/party.js";
import { rooms } from "../lib/game/rooms.js";

function removeRoom(room) {
  clearTimers(room);
  rooms.delete(room.code);
}

test("audio answers accept a title or an artist with fuzzy matching", (t) => {
  const room = {
    code: "P-AUDIO",
    mode: "party",
    phase: "question",
    host: "alice",
    players: new Map([
      ["alice", { name: "alice", theme: "blind_test", score: 0 }],
      ["bob", { name: "bob", theme: "blind_test", score: 0 }],
    ]),
    order: ["alice", "bob"],
    queue: [{}],
    numQuestions: 1,
    qIndex: 0,
    current: {
      theme: "blind_test",
      type: "audio",
      options: ["Daft Punk", "Justice"],
      answer: 0,
      freeText: true,
      acceptedAnswers: ["Daft Punk", "One More Time"],
      answerText: "Daft Punk — One More Time",
      deadline: Date.now() + 10_000,
    },
    answers: new Map(),
    answerRemaining: new Map(),
    timers: [],
    config: { questionMs: 10_000, revealMs: 5000 },
    rounds: [],
    meta: {},
  };
  t.after(() => removeRoom(room));
  const initial = publicState(room);
  assert.equal(initial.question.freeText, true);
  assert.equal(initial.question.acceptedAnswers, undefined);
  assert.equal(initial.question.answerText, undefined);
  assert.equal(submitAnswer(room, "alice", 0), false);
  assert.equal(submitAnswer(room, "alice", "One More Tim"), true);
  assert.equal(submitAnswer(room, "bob", "Daft Punk"), true);
  assert.equal(room.phase, "reveal");
  assert.equal(room.results.alice.correct, true);
  assert.equal(room.results.bob.correct, true);
  const revealed = publicState(room);
  assert.equal(revealed.question.answerText, "Daft Punk — One More Time");
  assert.deepEqual(revealed.question.acceptedAnswers, ["Daft Punk", "One More Time"]);
});

test("host can kick a player during a question without blocking the reveal", (t) => {
  const room = party.create({ username: "alice", numQuestions: 3, questionMs: 1000 });
  t.after(() => removeRoom(room));
  party.actions.join(room, { username: "bob" });
  party.actions.pickTheme(room, { username: "alice", theme: "arts" });
  party.actions.pickTheme(room, { username: "bob", theme: "arts" });
  assert.equal(party.actions.start(room, { username: "alice" }), true);
  assert.equal(submitAnswer(room, "alice", 0), true);
  assert.equal(party.actions.kick(room, { username: "bob", target: "alice" }), false);
  assert.equal(party.actions.kick(room, { username: "alice", target: "bob" }), true);
  assert.equal(room.players.has("bob"), false);
  assert.deepEqual(room.order, ["alice"]);
  assert.deepEqual(room.kicked, ["bob"]);
  assert.equal(room.phase, "reveal");
  assert.equal(room.results.bob, undefined);
  assert.equal(publicState(room).players.length, 1);
});

test("kicked players cannot rejoin and live ranking is sorted", (t) => {
  const room = party.create({ username: "alice", numQuestions: 3, questionMs: 1000 });
  t.after(() => removeRoom(room));
  party.actions.join(room, { username: "bob" });
  party.actions.join(room, { username: "carol" });
  assert.equal(party.actions.kick(room, { username: "alice", target: "bob" }), true);
  assert.equal(party.actions.join(room, { username: "bob" }), false);
  room.players.get("alice").score = 10;
  room.players.get("carol").score = 30;
  const state = publicState(room);
  assert.deepEqual(state.ranking.map((player) => player.name), ["carol", "alice"]);
  assert.deepEqual(state.ranking.map((player) => player.rank), [1, 2]);
});
