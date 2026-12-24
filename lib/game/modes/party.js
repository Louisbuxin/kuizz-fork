import { makeCode, shuffle, clamp, cleanName } from "../../shared.js";
import { themeIds, questionsByTheme, ALL_QUESTIONS } from "../../questions/loader.js";
import { DEFAULT_LEVEL, isLevel } from "../../questions/types.js";
import { rooms, roomExists } from "../rooms.js";
import { FAST, addPlayer, startQuestion, submitAnswer, reveal, advance, publicState, pauseRoom, resumeRoom, endRoom } from "../engine.js";
import { shuffleQuestion } from "../questions.js";

const PARTY_QUESTION_MS = FAST ? 4000 : 20000;
const PARTY_REVEAL_MS = FAST ? 1500 : 10000;
const MIN_QUESTION_MS = FAST ? 1000 : 5000;
const MAX_QUESTION_MS = 120000;
export const MAX_PARTY_QUESTIONS = 50;

// A single level holds fewer questions per theme than a long party can ask for,
// so the other levels take over once it runs out.
function drawQuestion(themeId, level, used) {
  const bank = themeId === "random" ? ALL_QUESTIONS : questionsByTheme(themeId);
  const unused = bank.filter((q) => !used.has(q));
  const atLevel = unused.filter((q) => q.level === level);
  const candidates = atLevel.length ? atLevel : unused;
  if (!candidates.length) {
    const scope = themeId === "random" ? "tous les thèmes" : `le thème "${themeId}"`;
    throw new Error(`Plus de questions disponibles dans ${scope}`);
  }
  const question = candidates[Math.floor(Math.random() * candidates.length)];
  used.add(question);
  return shuffleQuestion({ ...question, theme: question.theme });
}

function removePlayer(room, name) {
  room.players.delete(name);
  room.order = room.order.filter((player) => player !== name);
  room.answers.delete(name);
  room.answerRemaining?.delete(name);
  if (room.results) delete room.results[name];
  const replacement = room.order[0] ?? room.host;
  for (const question of room.queue) {
    if (question.owner === name) question.owner = replacement;
  }
  if (room.current?.owner === name) room.current.owner = replacement;
  if (room.phase === "question" && room.answers.size === room.order.length) reveal(room);
}

export default {
  id: "party",
  create({ username, numQuestions, questionMs, level, killer }) {
    const host = cleanName(username);
    if (!host) throw new Error("username required");
    const code = makeCode("P", roomExists);
    const room = {
      code,
      mode: "party",
      phase: "lobby",
      host,
      players: new Map(),
      order: [],
      queue: [],
      qIndex: -1,
      current: null,
      answers: new Map(),
      results: null,
      final: null,
      kicked: [],
      timers: [],
      meta: { level: isLevel(level) ? level : DEFAULT_LEVEL },
      config: { questionMs: clamp(questionMs, MIN_QUESTION_MS, MAX_QUESTION_MS, PARTY_QUESTION_MS), revealMs: PARTY_REVEAL_MS, killer: killer === true },
      onEnd: null,
    };
    room.numQuestions = clamp(numQuestions, 3, MAX_PARTY_QUESTIONS, 10);
    room.createdAt = Date.now();
    room.lastActivity = Date.now();
    addPlayer(room, host);
    rooms.set(code, room);
    return room;
  },
  actions: {
    join(room, { username }) {
      const name = cleanName(username);
      if (!name || room.phase !== "lobby" || (room.kicked ?? []).includes(name)) return false;
      addPlayer(room, name);
      return true;
    },
    leave(room, { username }) {
      const name = cleanName(username);
      if (room.phase === "ended" || room.host === name || !room.players.has(name)) return false;
      removePlayer(room, name);
      return true;
    },
    kick(room, { username, target }) {
      const host = cleanName(username);
      const name = cleanName(target);
      if (room.host !== host || room.phase === "ended" || !name || name === host || !room.players.has(name)) return false;
      room.kicked ??= [];
      if (!room.kicked.includes(name)) room.kicked.push(name);
      removePlayer(room, name);
      return true;
    },
    pickTheme(room, { username, theme }) {
      const p = room.players.get(cleanName(username));
      if (!p || room.phase !== "lobby") return false;
      if (theme !== "random" && !themeIds().includes(theme)) return false;
      p.theme = theme;
      return true;
    },
    start(room, { username }) {
      if (room.host !== cleanName(username) || room.phase !== "lobby" || room.order.length < 1) return false;
      const ids = themeIds();
      for (const p of room.players.values()) {
        if (!p.theme) p.theme = shuffle(ids)[0];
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
    next(room, { username }) {
      if (room.host !== cleanName(username)) return false;
      if (room.phase === "question") reveal(room);
      else if (room.phase === "reveal") advance(room);
      else return false;
      return true;
    },
    end(room, { username }) {
      if (room.host !== cleanName(username) || room.phase === "lobby" || room.phase === "ended") return false;
      endRoom(room);
      return true;
    },
    pause(room, { username }) {
      if (room.host !== cleanName(username)) return false;
      return pauseRoom(room);
    },
    resume(room, { username }) {
      if (room.host !== cleanName(username)) return false;
      return resumeRoom(room);
    },
  },
  state: publicState,
};
