"use client";

import { useEffect, useRef, useState } from "react";

const LABELS = {
  idle: "▶ Écouter l'extrait",
  playing: "⏸ Pause",
  error: "↻ Réessayer",
};

export default function AudioVisual({ visual, autoplay = false, silent = false, stop = false, paused = false }) {
  const audio = useRef(null);
  const resumeAfterStop = useRef(false);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const playing = () => setStatus("playing");
    const stopped = () => setStatus("idle");
    const failed = () => setStatus("error");
    el.addEventListener("play", playing);
    el.addEventListener("pause", stopped);
    el.addEventListener("ended", stopped);
    el.addEventListener("error", failed);
    return () => {
      el.removeEventListener("play", playing);
      el.removeEventListener("pause", stopped);
      el.removeEventListener("ended", stopped);
      el.removeEventListener("error", failed);
    };
  }, []);

  useEffect(() => {
    resumeAfterStop.current = false;
    setStatus("idle");
    const el = audio.current;
    if (!el || !autoplay || stop) return;
    el.currentTime = 0;
    el.play().catch(() => setStatus("error"));
  }, [visual, autoplay]);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    if (stop) {
      if (!el.paused) {
        resumeAfterStop.current = true;
        el.pause();
      }
    } else if (resumeAfterStop.current) {
      resumeAfterStop.current = false;
      el.play().catch(() => setStatus("error"));
    }
  }, [stop]);

  if (silent) return <div className="audio-hint">🔊 Écoute l'extrait sur l'écran TV</div>;

  const toggle = () => {
    const el = audio.current;
    if (!el || stop) return;
    if (status === "playing") {
      resumeAfterStop.current = false;
      el.pause();
      return;
    }
    el.play().catch(() => setStatus("error"));
  };

  return (
    <div className="audio">
      <audio ref={audio} src={`/api/clip/${visual}`} preload="auto" />
      <button className="audio-btn" onClick={toggle} aria-label="Lecteur de l'extrait" disabled={stop}>
        {paused ? "⏸ Extrait en pause" : LABELS[status]}
      </button>
    </div>
  );
}
