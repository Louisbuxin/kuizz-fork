import { getVapidKeys } from "../../../../lib/push.js";
import { ok } from "../../_util.js";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({ publicKey: getVapidKeys().publicKey });
}
