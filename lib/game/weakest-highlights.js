import { questionStats } from "./highlights.js";

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

function awardsFor(n, s, stats, { winner, pot, rate, names, totals }) {
  const awards = [];
  const add = (weight, icon, title, texts) => awards.push({ player: n, weight, icon, title, text: pick(texts) });
  const top = (key) => names.every((o) => o === n || (totals[o]?.[key] ?? 0) < (s[key] ?? 0)) && (s[key] ?? 0) > 0;

  if (n === winner) add(100, "👑", "Le maillon fort", [
    `${n} repart avec ${pot} €. Virtuels, mais ça fait toujours plaisir.`,
    `${pot} € pour ${n}. Le reste du groupe attend son virement.`,
  ]);
  if (s.robbed) add(97, "🔪", "Trahison !", [
    `${n} était le maillon fort de la manche, et s'est fait éliminer quand même. Belle ambiance.`,
    `Éliminé en étant le meilleur : ${n} a découvert la politique.`,
  ]);
  if (s.returns) add(92 + s.returns, "🧟", "Le revenant", [
    `Éliminé, puis revenu ${s.returns} fois. ${n} s'accroche comme un chewing-gum.`,
    `${plural(s.returns, "retour")} d'entre les éliminés. ${n} a le numéro du videur.`,
  ]);
  const failed = (s.attempts ?? 0) - (s.returns ?? 0);
  if (failed >= 2) add(80 + failed, "🚪", "Tambourine à la porte", [
    `${failed} tentatives de retour ratées. ${n} a fini par connaître la porte par cœur.`,
    `${n} a essayé de revenir ${failed} fois. On l'entendait gratter.`,
  ]);
  if (top("banked")) add(86, "🏦", "Le banquier", [
    `${s.banked} € mis à l'abri par ${n}. À la prochaine crise, on sait qui appeler.`,
    `${n} a sécurisé ${s.banked} €. Confiance dans l'équipe : zéro.`,
  ]);
  if (top("broken") && s.broken >= 100) add(88, "💥", "Briseur de chaîne", [
    `${s.broken} € partis en fumée grâce à ${n}. Merci qui ?`,
    `${n} a pulvérisé ${s.broken} € de chaîne. Un vrai travail de démolition.`,
  ]);
  if (top("votes") && s.votes >= 2) add(78 + s.votes, "🎯", "Cible préférée", [
    `${s.votes} votes contre ${n}. Ce n'est rien de personnel. Enfin, si.`,
    `${n} a reçu ${s.votes} votes. Une popularité certaine.`,
  ]);
  if ((s.blanks ?? 0) >= 2) add(66 + s.blanks, "🕊️", "Prix Nobel de la paix", [
    `${s.blanks} votes pour n'éliminer personne. ${n} aime tout le monde, ou a peur.`,
  ]);
  if ((s.strongest ?? 0) >= 2) add(84 + s.strongest, "🔗", "En acier trempé", [
    `Maillon fort de ${s.strongest} manches. ${n} porte l'équipe, et l'équipe pèse lourd.`,
  ]);
  if ((s.banks ?? 0) >= 3 && s.banked / s.banks <= 50) add(74, "🐿️", "Petit épargnant", [
    `${s.banks} passages à la banque pour ${s.banked} € au total. ${n} met aussi des sous dans des chaussettes.`,
  ]);
  if (stats && stats.asked >= 3) {
    if (rate === 1) add(90, "🎓", "Sans-faute", [`${stats.correct} sur ${stats.asked}. ${n} n'a rien laissé aux autres.`]);
    if (rate <= 0.25) add(82, "🍝", "Maillon en spaghetti", [
      `${Math.round(rate * 100)} % de réussite. ${n} tenait la chaîne avec beaucoup de souplesse.`,
      `${stats.correct} sur ${stats.asked} : ${n} a surtout participé à l'ambiance.`,
    ]);
    if (stats.streak >= 4) add(70 + stats.streak, "⚡", "Série en cours", [`${stats.streak} bonnes réponses d'affilée pour ${n}. Intouchable, un temps.`]);
  }
  add(10, "🙂", "Maillon discret", [
    `${n} n'a ni brillé ni coulé. Un maillon, quoi.`,
    `Personne n'a rien à dire sur ${n}. C'est peut-être la meilleure stratégie.`,
  ]);
  return awards.sort((a, b) => b.weight - a.weight);
}

// Same shape as computeHighlights: at least one award each, every title once
// among the extra ones.
export function weakestHighlights({ names, totals, rounds, winner, pot }) {
  const stats = names.map((name) => questionStats(name, rounds)).filter((s) => s.asked);
  const all = names.map((n) => {
    const mine = stats.find((s) => s.name === n);
    return awardsFor(n, totals[n] ?? {}, mine, { winner, pot, rate: mine ? mine.correct / mine.asked : 0, names, totals });
  });
  const kept = all.map((list) => list[0]);
  const given = new Set(kept.map((a) => a.title));
  const extra = all
    .flatMap((list) => list.slice(1))
    .filter((a) => a.weight >= 60)
    .sort((a, b) => b.weight - a.weight)
    .filter((a) => !given.has(a.title) && given.add(a.title))
    .slice(0, Math.max(0, Math.min(12, names.length * 3) - kept.length));
  return {
    awards: [...kept, ...extra].sort((a, b) => b.weight - a.weight).map(({ player, icon, title, text }) => ({ player, icon, title, text })),
    stats,
  };
}
