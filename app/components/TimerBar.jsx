"use client";

import { useEffect, useState } from "react";

export default function TimerBar({ deadline, total, paused, remaining }) {
  const computeLeft = () => paused && Number.isFinite(remaining)
    ? Math.max(0, remaining)
    : Math.max(0, deadline - Date.now());
  const [left, setLeft] = useState(computeLeft);

  useEffect(() => {
    setLeft(computeLeft());
    if (paused) return;
    const t = setInterval(() => setLeft(Math.max(0, deadline - Date.now())), 100);
    return () => clearInterval(t);
  }, [deadline, paused, remaining]);

  const pct = total > 0 ? Math.min(100, Math.max(0, (left / total) * 100)) : 0;
  return (
    <div
      className="timer"
      role="timer"
      aria-label={paused ? `Pause, ${Math.ceil(left / 1000)} secondes restantes` : `${Math.ceil(left / 1000)} secondes restantes`}
    >
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}
