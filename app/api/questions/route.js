import { ALL_QUESTIONS, THEMES } from "../../../lib/questions/loader.js";
import { LEVELS } from "../../../lib/questions/types.js";
import { QUESTION_TYPES } from "../../../lib/questions/types.js";
import { currentPlayer, isAdmin } from "../../../lib/auth.js";
import { ok, err } from "../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  if (!isAdmin(player.name)) return err("admin access required", 403);
  const counts = {};
  const levelCounts = {};
  for (const q of ALL_QUESTIONS) {
    counts[q.type] = (counts[q.type] ?? 0) + 1;
    levelCounts[q.level] = (levelCounts[q.level] ?? 0) + 1;
  }
  return ok({
    themes: THEMES,
    levels: Object.entries(LEVELS).map(([id, l]) => ({ id, label: l.label, count: levelCounts[id] ?? 0 })),
    types: Object.entries(QUESTION_TYPES).map(([id, t]) => ({
      id,
      label: t.label,
      needsVisual: Boolean(t.needsVisual),
      count: counts[id] ?? 0,
    })),
    questions: ALL_QUESTIONS.map((q, idx) => ({ idx, ...q })),
  });
}
