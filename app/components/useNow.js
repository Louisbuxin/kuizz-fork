"use client";

import { useEffect, useState } from "react";

// The current time, refreshed while something on the screen counts down.
// `frozen` is the moment the game was paused, if it is.
export default function useNow(frozen = null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (frozen) return undefined;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [frozen]);
  return frozen ?? now;
}

export function clock(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
