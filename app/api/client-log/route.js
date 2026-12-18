import { currentPlayer, isAdmin } from "../../../lib/auth.js";
import { rateLimit } from "../../../lib/rate-limit.js";
import { ok, err } from "../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 300;
const MAX_BODY = 8192;
const g = globalThis;
if (!g.__kuizzClientLogs) g.__kuizzClientLogs = [];

function safeHref(value) {
  try {
    const url = new URL(String(value));
    return `${url.origin}${url.pathname}`.slice(0, 500);
  } catch {
    return null;
  }
}

export async function POST(req) {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  const limited = rateLimit(req, "client-log", 120);
  if (!limited.ok) return err("too many requests", 429, { "Retry-After": String(limited.retryAfter) });
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return err("log entry too large", 413);
    const entry = JSON.parse(raw);
    g.__kuizzClientLogs.push({
      kind: String(entry.kind ?? "unknown").slice(0, 40),
      message: String(entry.message ?? "").slice(0, 2000),
      stack: entry.stack ? String(entry.stack).slice(0, 4000) : null,
      href: safeHref(entry.href),
      ua: String(entry.ua ?? "").slice(0, 300),
      at: Number(entry.at) || Date.now(),
      player: player.name,
    });
    if (g.__kuizzClientLogs.length > MAX) g.__kuizzClientLogs.splice(0, g.__kuizzClientLogs.length - MAX);
  } catch {
    return err("malformed log entry", 400);
  }
  return ok({ ok: true });
}

export async function GET() {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  if (!isAdmin(player.name)) return err("admin access required", 403);
  return ok({ logs: [...g.__kuizzClientLogs].reverse() });
}

export async function DELETE() {
  const player = await currentPlayer();
  if (!player) return err("sign in required", 401);
  if (!isAdmin(player.name)) return err("admin access required", 403);
  g.__kuizzClientLogs.length = 0;
  return ok({ ok: true });
}
