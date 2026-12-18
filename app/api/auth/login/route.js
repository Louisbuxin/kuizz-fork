import { getPlayerStore } from "../../../../lib/store/players.js";
import { cleanName } from "../../../../lib/shared.js";
import { signIn, verifyPassword } from "../../../../lib/auth.js";
import { rateLimit } from "../../../../lib/rate-limit.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const limited = rateLimit(req, "login", 15);
  if (!limited.ok) return err("too many requests", 429, { "Retry-After": String(limited.retryAfter) });
  const { username, password } = await jsonBody(req);
  const requestedName = cleanName(username);
  if (!requestedName || !password) return err("username and password required");
  const store = await getPlayerStore();
  const name = await store.canonicalName(requestedName);
  const credentials = await store.credentials(name);
  if (!(await verifyPassword(password, credentials))) return err("wrong username or password", 401);
  await signIn(name);
  return ok({ player: await store.get(name) });
}
