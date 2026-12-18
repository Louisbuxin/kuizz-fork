import { bus, userKey, roomKey } from "../../../lib/game/bus.js";
import { roomState } from "../../../lib/game/index.js";
import { currentName } from "../../../lib/auth.js";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").toUpperCase();
  const username = await currentName();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      const send = (ev) => {
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
        } catch {}
      };
      const unsubs = [];
      if (username) unsubs.push(bus.subscribe(userKey(username), send));
      if (code) {
        unsubs.push(bus.subscribe(roomKey(code), send));
        const st = roomState(code);
        if (st) send({ type: "state", state: st });
      }
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(enc.encode(": keep-alive\n\n"));
        } catch {}
      }, 15_000);
      cleanup = () => {
        clearInterval(heartbeat);
        for (const unsubscribe of unsubs) unsubscribe();
        try {
          controller.close();
        } catch {}
      };
      req.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
