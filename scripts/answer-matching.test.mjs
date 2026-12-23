import test from "node:test";
import assert from "node:assert/strict";
import { fuzzyAnswerMatches, isAcceptedAnswer, levenshteinDistance, normalizeAnswer } from "../lib/game/answer-matching.js";
import { ALL_QUESTIONS } from "../lib/questions/loader.js";

test("answer normalization ignores case, accents and punctuation", () => {
  assert.equal(normalizeAnswer("  Édith Piaf — La Vie en rose! "), "edith piaf la vie en rose");
  assert.equal(normalizeAnswer("Cœur et cæcum"), "coeur et caecum");
  assert.equal(levenshteinDistance("kitten", "sitting"), 3);
  assert.equal(levenshteinDistance("Daft Punk", "Daft Punk"), 0);
});

test("every audio question accepts its canonical title and artist label", () => {
  for (const q of ALL_QUESTIONS.filter((question) => question.type === "audio")) {
    assert.equal(isAcceptedAnswer(q.answerText, q.acceptedAnswers), true, q.visual);
  }
});

test("fuzzy matching accepts small typos but rejects unrelated answers", () => {
  assert.equal(fuzzyAnswerMatches("One More Tim", "One More Time"), true);
  assert.equal(fuzzyAnswerMatches("Michael Jakson", "Michael Jackson"), true);
  assert.equal(fuzzyAnswerMatches("daft punk", "Daft Punk"), true);
  assert.equal(fuzzyAnswerMatches("Justice", "Daft Punk"), false);
  assert.equal(fuzzyAnswerMatches("A8", "A7"), false);
  assert.equal(isAcceptedAnswer("One More Tim", ["Daft Punk", "One More Time"]), true);
  assert.equal(isAcceptedAnswer("Daft Punk", ["Daft Punk", "One More Time"]), true);
});
