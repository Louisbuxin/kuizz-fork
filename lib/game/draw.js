import { ALL_QUESTIONS, questionsByTheme } from "../questions/loader.js";
import { lastPlayed, markPlayed, questionKey } from "./history.js";
import { shuffleQuestion } from "./questions.js";

// Never-played questions first; once they have all been served, pick among the
// quarter that was played the longest ago.
function freshest(candidates) {
  const unplayed = candidates.filter((q) => !lastPlayed(q));
  if (unplayed.length) return unplayed;
  return [...candidates]
    .sort((a, b) => lastPlayed(a) - lastPlayed(b))
    .slice(0, Math.ceil(candidates.length / 4));
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// A single level holds fewer questions per theme than a long party can ask for,
// so the other levels take over once it runs out.
function drawQuestion(themeId, level, used) {
  const bank = themeId === "random" ? ALL_QUESTIONS : questionsByTheme(themeId);
  const unused = bank.filter((q) => !used.has(questionKey(q)));
  const atLevel = unused.filter((q) => q.level === level);
  const candidates = freshest(atLevel.length ? atLevel : unused);
  if (!candidates.length) {
    const scope = themeId === "random" ? "tous les thèmes" : `le thème "${themeId}"`;
    throw new Error(`Plus de questions disponibles dans ${scope}`);
  }
  // Theme first, so that « Aléatoire » is not dominated by the largest themes.
  const theme = pick([...new Set(candidates.map((q) => q.theme))]);
  const question = pick(candidates.filter((q) => q.theme === theme));
  used.add(questionKey(question));
  return question;
}

// Questions alternate between players, each drawn from its owner's theme.
export function buildQueue(room) {
  const used = new Set();
  const drawn = [];
  for (let i = 0; i < room.numQuestions; i++) {
    const owner = room.order[i % room.order.length];
    drawn.push({ owner, question: drawQuestion(room.players.get(owner).theme, room.meta.level, used) });
  }
  markPlayed(drawn.map((d) => d.question));
  return drawn.map(({ owner, question }) => ({ owner, ...shuffleQuestion(question) }));
}
