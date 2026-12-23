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
  const seconds = Math.ceil(left / 1000);
  return (
    <div className={`timer-row ${paused ? "paused" : ""}`}>
      <Hourglass />
      <div
        className="timer"
        role="timer"
        aria-label={paused ? `Pause, ${seconds} secondes restantes` : `${seconds} secondes restantes`}
      >
        <div style={{ width: `${pct}%` }} />
      </div>
      <span className="timer-seconds" aria-hidden="true">{seconds} s</span>
    </div>
  );
}

function Hourglass() {
  return (
    <svg className="hourglass" aria-hidden="true" viewBox="0 0 32 40">
      <path className="glass" d="M7 3C7 14 14 16 14 20C14 24 7 26 7 37H25C25 26 18 24 18 20C18 16 25 14 25 3Z" />
      <path className="sand-top" d="M10 6H22C22 13 17 16 16 19C15 16 10 13 10 6Z" />
      <path className="sand-bottom" d="M10 34H22C22 27 17 24 16 21C15 24 10 27 10 34Z" />
      <path className="sand-fall" d="M16 19V33" />
      <path className="caps" d="M4 3H28M4 37H28" />
    </svg>
  );
}
