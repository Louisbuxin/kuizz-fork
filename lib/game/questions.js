import { shuffle } from "../shared.js";

export function shuffleQuestion(question) {
  if (!Array.isArray(question.options)) return { ...question };
  const order = shuffle(question.options.map((_, index) => index));
  return {
    ...question,
    options: order.map((index) => question.options[index]),
    answer: order.indexOf(question.answer),
  };
}
