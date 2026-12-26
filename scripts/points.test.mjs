import test from "node:test";
import assert from "node:assert/strict";
import { namedParts } from "../lib/game/answer-matching.js";
import { clearTimers, publicState, reveal, submitAnswer } from "../lib/game/engine.js";
import { ALL_QUESTIONS } from "../lib/questions/loader.js";
import { isRevealing } from "../lib/questions/types.js";

const clip = (artist) => ALL_QUESTIONS.find((q) => q.type === "audio" && q.source.includes(artist));

function play(question, answers, used = 0) {
  const names = Object.keys(answers);
  const room = {
    code: "P-POINTS", mode: "party", phase: "question", host: names[0], order: names, queue: [{}], qIndex: 0, timers: [], rounds: [], meta: {},
    config: { questionMs: 10_000, revealMs: 5000 },
    players: new Map(names.map((name) => [name, { name, theme: null, score: 0 }])),
    answers: new Map(), answerRemaining: new Map(),
    current: { ...question, deadline: Date.now() + 10_000 - used },
  };
  try {
    assert.equal(publicState(room).question.parts, undefined);
    for (const [name, answer] of Object.entries(answers)) assert.equal(submitAnswer(room, name, answer), true);
    reveal(room);
    return room.results;
  } finally {
    clearTimers(room);
  }
}

test("artist and title are recognised in any order, with typos", () => {
  const { parts } = clip("Daft Punk — One More Time");
  for (const input of ["Daft Punk — One More Time", "one more tim — daft punk", "daft punk one more time", "One More Time de Daft Punk"]) {
    assert.deepEqual(namedParts(input, parts), { artist: true, title: true }, input);
  }
  assert.deepEqual(namedParts("Daft Punk — Around the World", parts), { artist: true, title: false });
  assert.deepEqual(namedParts("Justice — One More Time", parts), { artist: false, title: true });
  assert.deepEqual(namedParts("Daft Punk — Daft Punk", parts), { artist: true, title: false });
  assert.deepEqual(namedParts("Justice — D.A.N.C.E.", parts), { artist: false, title: false });
});

test("every clip can earn the bonus, and guests or films count", () => {
  for (const q of ALL_QUESTIONS.filter((question) => question.type === "audio")) {
    const [artist] = q.parts.artists;
    for (const title of q.parts.titles) assert.deepEqual(namedParts(`${artist} — ${title}`, q.parts), { artist: true, title: true }, `${artist} — ${title}`);
  }
  assert.equal(namedParts("Bruno Mars", clip("Uptown Funk").parts).artist, true);
  assert.deepEqual(namedParts("Hans Zimmer — Inception", clip("Inception").parts), { artist: true, title: true });
});

test("naming both the artist and the title pays 50 more points", () => {
  const results = play(clip("Daft Punk — One More Time"), { alice: "Daft Punk — One More Time", bob: "Daft Punk", carol: "Daft Punk — Thriller", dave: "Abba — Waterloo" });
  assert.equal(results.alice.both, true);
  assert.ok(Math.abs(results.alice.gained - 150) <= 1);
  assert.ok(Math.abs(results.bob.gained - 100) <= 1);
  assert.ok(Math.abs(results.carol.gained - 100) <= 1);
  assert.equal(results.bob.both, undefined);
  assert.equal(results.dave.correct, false);
});

test("pictures revealed little by little reward speed much more", () => {
  const photo = ALL_QUESTIONS.find((q) => q.visual?.includes("/videos/photo-"));
  const memory = ALL_QUESTIONS.find((q) => q.visual?.includes("/disparu-"));
  assert.equal(isRevealing(photo), true);
  assert.equal(isRevealing(memory), false);
  assert.ok(Math.abs(play(photo, { alice: photo.answer }).alice.gained - 200) <= 1);
  assert.ok(Math.abs(play(photo, { alice: photo.answer }, 5000).alice.gained - 125) <= 1);
  assert.ok(Math.abs(play(memory, { alice: memory.answer }).alice.gained - 100) <= 1);
});
