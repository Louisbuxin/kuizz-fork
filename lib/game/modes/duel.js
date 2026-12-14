import { makeCode, shuffle, cleanName } from "../../shared.js";
import { themeIds, questionsByTheme } from "../../questions/loader.js";
import { isLevel } from "../../questions/types.js";
import { rooms, roomExists } from "../rooms.js";
import { bus, userKey } from "../bus.js";
import { FAST, addPlayer, startQuestion, submitAnswer, publicState } from "../engine.js";
import { eloDelta } from "../elo.js";
import { getPlayerStore } from "../../store/players.js";
import { sendChallengePush } from "../../push.js";

const DUEL_QUESTION_MS = FAST ? 4000 : 15000;
const DUEL_REVEAL_MS = FAST ? 1500 : 5000;
export const DUEL_QUESTIONS = 10;

const pending = new Map();

export function duelConfig(input) {
  const cfg = input ?? {};
  let numQuestions = Number(cfg.numQuestions);
  if (!Number.isInteger(numQuestions) || numQuestions < 2) numQuestions = DUEL_QUESTIONS;
  if (numQuestions % 2 === 1) numQuestions += 1;
  if (numQuestions > 20) numQuestions = 20;
  const level = isLevel(cfg.level) ? cfg.level : null;
  return { numQuestions, level };
}

export function duelOnEnd(room) {
  const [a, b] = room.order;
  const sa = room.players.get(a).score;
  const sb = room.players.get(b).score;
  const scoreA = sa > sb ? 1 : sa < sb ? 0 : 0.5;
  const delta = eloDelta(room.meta.eloStart.a, room.meta.eloStart.b, scoreA);
  room.final.elo = {
    a: { elo: room.meta.eloStart.a + delta.a, delta: delta.a },
    b: { elo: room.meta.eloStart.b + delta.b, delta: delta.b },
  };
  getPlayerStore()
    .then((s) => s.applyResult(a, b, scoreA, delta))
    .catch(() => {});
}

function drawQuestion(themeId, level, used) {
  let bank = questionsByTheme(themeId);
  if (level) {
    const filtered = bank.filter((q) => q.level === level);
    if (filtered.length >= 2) bank = filtered;
  }
  const candidates = bank.map((q, i) => i).filter((i) => !used.has(`${themeId}:${i}`));
  const pool = candidates.length ? candidates : bank.map((_, i) => i);
  const idx = pool[Math.floor(Math.random() * pool.length)];
  used.add(`${themeId}:${idx}`);
  return { ...bank[idx], theme: themeId };
}

async function createDuelRoom(a, b, config) {
  const store = await getPlayerStore();
  const pa = await store.get(a);
  const pb = await store.get(b);
  const code = makeCode("D", roomExists);
  const room = {
    code,
    mode: "duel",
    phase: "lobby",
    host: a,
    players: new Map(),
    order: [a, b],
    queue: [],
    qIndex: -1,
    numQuestions: config.numQuestions,
    current: null,
    answers: new Map(),
    results: null,
    final: null,
    timers: [],
    createdAt: Date.now(),
    lastActivity: Date.now(),
    meta: { eloStart: { a: pa.elo, b: pb.elo }, level: config.level },
    config: { questionMs: DUEL_QUESTION_MS, revealMs: DUEL_REVEAL_MS },
    onEnd: duelOnEnd,
  };
  addPlayer(room, a);
  addPlayer(room, b);
  rooms.set(code, room);
  return room;
}

export default {
  id: "duel",
  async challenge({ from, to, config }) {
    const a = cleanName(from);
    const b = cleanName(to);
    if (!a || !b || a === b) throw new Error("invalid challenge");
    const store = await getPlayerStore();
    if (!(await store.exists(b))) {
      const e = new Error("unknown player");
      e.status = 404;
      throw e;
    }
    pending.set(`${a}>${b}`, duelConfig(config));
    bus.publish(userKey(b), { type: "challenge", from: a });
    // web push so the challenged player is notified even with the app closed
    void sendChallengePush(b, a);
  },
  async respond({ from, to, accept }) {
    const a = cleanName(from);
    const b = cleanName(to);
    const key = `${a}>${b}`;
    if (!pending.has(key)) return null;
    const config = pending.get(key);
    pending.delete(key);
    if (accept) {
      const room = await createDuelRoom(a, b, config);
      bus.publish(userKey(a), { type: "duel-start", code: room.code });
      bus.publish(userKey(b), { type: "duel-start", code: room.code });
      return room;
    }
    bus.publish(userKey(a), { type: "declined", by: b });
    return null;
  },
  actions: {
    pickTheme(room, { username, theme }) {
      const p = room.players.get(cleanName(username));
      if (!p || room.phase !== "lobby") return false;
      if (theme !== "random" && !themeIds().includes(theme)) return false;
      p.theme = theme;
      return true;
    },
    start(room, { username }) {
      if (room.phase !== "lobby" || !room.order.includes(cleanName(username))) return false;
      const ids = themeIds();
      for (const p of room.players.values()) {
        if (!p.theme || p.theme === "random") p.theme = shuffle(ids)[0];
      }
      const used = new Set();
      room.queue = [];
      for (let i = 0; i < room.numQuestions; i++) {
        const owner = room.order[i % room.order.length];
        const themeId = room.players.get(owner).theme;
        room.queue.push({ owner, ...drawQuestion(themeId, room.meta.level, used) });
      }
      room.qIndex = 0;
      startQuestion(room);
      return true;
    },
    answer(room, { username, answer: idx }) {
      return submitAnswer(room, cleanName(username), idx);
    },
  },
  state: publicState,
};
