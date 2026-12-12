import { ok } from "../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 300;
const g = globalThis;
if (!g.__kuizzClientLogs) g.__kuizzClientLogs = [];

export async function POST(req) {
  try {
    const entry = await req.json();
    g.__kuizzClientLogs.push({
      kind: String(entry.kind ?? "unknown").slice(0, 40),
      message: String(entry.message ?? "").slice(0, 2000),
      stack: entry.stack ? String(entry.stack).slice(0, 4000) : null,
      href: entry.href ? String(entry.href).slice(0, 500) : null,
      ua: entry.ua ? String(entry.ua).slice(0, 300) : null,
      at: Number(entry.at) || Date.now(),
    });
    if (g.__kuizzClientLogs.length > MAX) g.__kuizzClientLogs.splice(0, g.__kuizzClientLogs.length - MAX);
  } catch {
    /* ignore malformed payloads */
  }
  return ok({ ok: true });
}

export async function GET() {
  return ok({ logs: [...g.__kuizzClientLogs].reverse() });
}

export async function DELETE() {
  g.__kuizzClientLogs.length = 0;
  return ok({ ok: true });
}
