"use client";

import { useEffect, useRef, useState } from "react";

const LABELS = {
  idle: "▶ Écouter l'extrait",
  playing: "⏸ Pause",
  error: "↻ Réessayer",
};

const SILENT_WAV = "data:audio/wav;base64,UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

export async function unlockAudioElement(el) {
  if (!el) return false;
  el.pause();
  el.src = SILENT_WAV;
  try {
    await el.play();
    el.pause();
    return true;
  } catch {
    el.pause();
    return false;
  } finally {
    el.removeAttribute("src");
    el.load();
  }
}

export default function AudioVisual({ visual, autoplay = false, silent = false, stop = false, paused = false, externalAudioRef = null }) {
  const internalAudio = useRef(null);
  const audio = externalAudioRef ?? internalAudio;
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
      el.pause();
    };
  }, [audio]);

  useEffect(() => {
    resumeAfterStop.current = false;
    setStatus("idle");
    const el = audio.current;
    if (!el) return;
    if (externalAudioRef) el.src = `/api/clip/${visual}`;
    if (!autoplay || stop) return;
    el.play().catch(() => setStatus("error"));
  }, [visual, autoplay, audio, externalAudioRef]);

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
  }, [stop, audio]);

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
      {!externalAudioRef && <audio ref={internalAudio} src={`/api/clip/${visual}`} preload="auto" />}
      <button className="audio-btn ghost" onClick={toggle} aria-label="Lecteur de l'extrait" disabled={stop}>
        {paused ? "⏸ Extrait en pause" : LABELS[status]}
      </button>
    </div>
  );
}
