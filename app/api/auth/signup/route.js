import { getPlayerStore } from "../../../../lib/store/players.js";
import { cleanName } from "../../../../lib/shared.js";
import { hashPassword, passwordProblem, signIn } from "../../../../lib/auth.js";
import { rateLimit } from "../../../../lib/rate-limit.js";
import { jsonBody, ok, err } from "../../_util.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const limited = rateLimit(req, "signup", 10);
  if (!limited.ok) return err("too many requests", 429, { "Retry-After": String(limited.retryAfter) });
  const { username, password } = await jsonBody(req);
  const requestedName = cleanName(username);
  if (!requestedName) return err("username required");
  const problem = passwordProblem(password);
  if (problem) return err(problem);
  const store = await getPlayerStore();
  const name = await store.canonicalName(requestedName);
  const existing = await store.credentials(name);
  if (existing?.hash) return err("username already taken", 409);
  if (existing && process.env.KUIZZ_ALLOW_LEGACY_CLAIMS === "0") return err("account claiming is disabled", 403);
  const { salt, hash } = await hashPassword(password);
  await store.setCredentials(name, salt, hash);
  await signIn(name);
  return ok({ player: await store.get(name) });
}
