export const QUESTION_TYPES = {
  text: { label: "Texte", needsVisual: false },
  truefalse: { label: "Vrai / Faux", needsVisual: false, fixedOptions: ["Vrai", "Faux"] },
  emoji: { label: "Emoji", needsVisual: true },
  flag: { label: "Drapeau", needsVisual: true },
  map: { label: "Silhouette de carte", needsVisual: true },
  image: { label: "Image", needsVisual: true, needsSource: true },
  audio: { label: "Extrait audio", needsVisual: true, needsSource: true, freeText: true },
  spelling: { label: "Orthographe", needsVisual: false },
};

export const LEVELS = {
  easy: { label: "Facile" },
  medium: { label: "Moyen" },
  hard: { label: "Difficile" },
};

export function isQuestionType(id) {
  return Object.hasOwn(QUESTION_TYPES, id);
}

export const DEFAULT_LEVEL = "medium";

export function isLevel(id) {
  return Object.hasOwn(LEVELS, id);
}

export function optionsFor(type, q) {
  const t = QUESTION_TYPES[type];
  if (t.fixedOptions) return t.fixedOptions;
  return q.options;
}
