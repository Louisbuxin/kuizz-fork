import { ANSWER_SEPARATOR } from "./points.js";

export function normalizeAnswer(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function levenshteinDistance(a, b) {
  const left = Array.from(String(a ?? ""));
  const right = Array.from(String(b ?? ""));
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[right.length];
}

export function fuzzyAnswerMatches(input, expected) {
  const actual = normalizeAnswer(input);
  const candidate = normalizeAnswer(expected);
  if (!actual || !candidate) return false;
  if (actual === candidate) return true;
  const length = Math.max(Array.from(actual).length, Array.from(candidate).length);
  if (length < 5) return false;
  const allowed = length >= 13 ? 3 : length >= 8 ? 2 : 1;
  const distance = levenshteinDistance(actual, candidate);
  return distance <= allowed && distance / length <= 0.25;
}

export function isAcceptedAnswer(input, acceptedAnswers) {
  return (acceptedAnswers ?? []).some((candidate) => fuzzyAnswerMatches(input, candidate));
}

// Which of the artist and the title a blind test answer names. The two can come
// in any order, joined by anything: « Daft Punk — One More Time », « One More
// Time de Daft Punk ». Two different parts of the answer must name them.
export function namedParts(input, parts) {
  const words = normalizeAnswer(input).split(" ").filter(Boolean);
  const found = { artist: isAcceptedAnswer(input, parts?.artists), title: isAcceptedAnswer(input, parts?.titles) };
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(" ");
    const right = words.slice(i).join(" ");
    for (const end of [right, right.replace(/^(?:de|par|by) /, "")]) {
      for (const [a, b] of [[left, end], [end, left]]) {
        if (isAcceptedAnswer(a, parts?.artists) && isAcceptedAnswer(b, parts?.titles)) return { artist: true, title: true };
      }
    }
  }
  if (found.artist && found.title) found.title = false;
  for (const half of String(input ?? "").split(ANSWER_SEPARATOR)) {
    if (found.artist || found.title) break;
    found.artist = isAcceptedAnswer(half, parts?.artists);
    found.title = !found.artist && isAcceptedAnswer(half, parts?.titles);
  }
  return found;
}
