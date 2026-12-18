export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { roomsReady } = await import("./lib/game/persist.js");
  await roomsReady;
}
