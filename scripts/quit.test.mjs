import test from "node:test";
import assert from "node:assert/strict";
import { clearTimers, submitAnswer } from "../lib/game/engine.js";
import party from "../lib/game/modes/party.js";
import duel from "../lib/game/modes/duel.js";
import { rooms } from "../lib/game/rooms.js";

test("a guest can leave a running party without blocking the reveal", (t) => {
  const room = party.create({ username: "alice", numQuestions: 3, questionMs: 1000 });
  t.after(() => {
    clearTimers(room);
    rooms.delete(room.code);
  });
  party.actions.join(room, { username: "bob" });
  party.actions.start(room, { username: "alice" });
  submitAnswer(room, "alice", room.current.freeText ? "?" : 0);
  assert.equal(party.actions.leave(room, { username: "bob" }), true);
  assert.deepEqual(room.order, ["alice"]);
  assert.deepEqual(room.kicked, []);
  assert.equal(room.phase, "reveal");
  assert.ok(room.queue.every((q) => q.owner === "alice"));
});

test("leaving a running duel is a defeat, even when ahead", (t) => {
  const player = (name, score) => [name, { name, theme: "arts", score }];
  const room = {
    code: "D-QUIT",
    mode: "duel",
    phase: "question",
    order: ["alice", "bob"],
    queue: [],
    qIndex: 0,
    players: new Map([player("alice", 300), player("bob", 0)]),
    timers: [],
  };
  t.after(() => clearTimers(room));
  assert.equal(duel.actions.forfeit(room, { username: "carol" }), false);
  assert.equal(duel.actions.forfeit(room, { username: "alice" }), true);
  assert.equal(room.phase, "ended");
  assert.equal(room.final.winner, "bob");
  assert.equal(room.final.forfeit, "alice");
  assert.deepEqual(room.final.ranking.map((r) => [r.name, r.rank]), [["bob", 1], ["alice", 2]]);
});

test("only the host can end a running party", (t) => {
  const room = party.create({ username: "alice", numQuestions: 3, questionMs: 1000 });
  t.after(() => {
    clearTimers(room);
    rooms.delete(room.code);
  });
  party.actions.join(room, { username: "bob" });
  assert.equal(party.actions.end(room, { username: "alice" }), false);
  party.actions.start(room, { username: "alice" });
  assert.equal(party.actions.end(room, { username: "bob" }), false);
  assert.equal(party.actions.end(room, { username: "alice" }), true);
  assert.equal(room.phase, "ended");
  assert.equal(room.final.ranking.length, 2);
});
