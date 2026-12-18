import { createECDH } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataDir } from "./store/sqlite.js";
import { getPushStore } from "./store/push.js";

const g = globalThis;

// VAPID keys come from the environment when set (recommended on Railway, so they
// survive redeploys), otherwise they are generated once and persisted in the data
// dir next to kuizz.db.
function generateVapidKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return {
    publicKey: ecdh.getPublicKey(null, "uncompressed").toString("base64url"),
    privateKey: ecdh.getPrivateKey().toString("base64url"),
  };
}

export function getVapidKeys() {
  if (!g.__kuizzVapid) {
    if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
      g.__kuizzVapid = {
        publicKey: process.env.VAPID_PUBLIC_KEY,
        privateKey: process.env.VAPID_PRIVATE_KEY,
      };
    } else {
      const file = path.join(dataDir(), "vapid.json");
      if (existsSync(file)) {
        try {
          g.__kuizzVapid = JSON.parse(readFileSync(file, "utf8"));
        } catch {
          g.__kuizzVapid = null;
        }
      }
      if (!g.__kuizzVapid) {
        g.__kuizzVapid = generateVapidKeys();
        try {
          writeFileSync(file, JSON.stringify(g.__kuizzVapid));
        } catch {
          /* read-only fs: keys just won't survive a restart */
        }
      }
    }
  }
  return g.__kuizzVapid;
}

// Best-effort Web Push: a failure (offline, expired subscription, no network)
// must never break the game flow that triggered it.
export async function sendChallengePush(toName, fromName, config = null) {
  try {
    const webpush = (await import("web-push")).default;
    const keys = getVapidKeys();
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://github.com/saucissonlibre/kuizz", keys.publicKey, keys.privateKey);
    const store = await getPushStore();
    const subs = await store.all(toName);
    const payload = JSON.stringify({ type: "challenge", from: fromName, config, url: "/" });
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(JSON.parse(s.subscription), payload, { TTL: 60 * 60 });
        } catch (e) {
          if (e?.statusCode === 404 || e?.statusCode === 410) {
            await store.remove(toName, s.endpoint).catch(() => {});
          }
        }
      })
    );
  } catch {
    /* push unavailable — the SSE challenge event still reaches open tabs */
  }
}
