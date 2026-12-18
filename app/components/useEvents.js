"use client";

import { useEffect, useRef, useState } from "react";

export function useEvents({ code, onEvent, onStatus, enabled = true }) {
  const cb = useRef(onEvent);
  const statusCb = useRef(onStatus);
  cb.current = onEvent;
  statusCb.current = onStatus;
  useEffect(() => {
    if (!enabled) return;
    const params = new URLSearchParams();
    if (code) params.set("code", code);
    const es = new EventSource(`/api/events?${params}`);
    es.onopen = () => statusCb.current?.(true);
    es.onerror = () => statusCb.current?.(false);
    es.onmessage = (m) => {
      try {
        cb.current?.(JSON.parse(m.data));
      } catch {}
    };
    return () => es.close();
  }, [code, enabled]);
}

export function useRoomState(code) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!code) return;
    let alive = true;
    setState(null);
    setError("");
    const load = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/state?code=${encodeURIComponent(code)}`, { cache: "no-store" });
        const d = await r.json().catch(() => ({}));
        if (!alive) return;
        if (r.status === 404) {
          setState(null);
          setError("Salle introuvable, expirée ou terminée.");
          return;
        }
        if (!r.ok) throw new Error(d.error || "room unavailable");
        setState(d.state);
        setError("");
      } catch {
        if (alive) setError("Connexion perdue. Nouvelle tentative…");
      }
    };
    load();
    const t = setInterval(load, 5000);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
  }, [code]);

  useEvents({
    code,
    enabled: Boolean(code),
    onStatus: (open) => {
      setConnected(open);
      if (open) setError("");
    },
    onEvent: (ev) => {
      if (ev.type === "state") {
        setState(ev.state);
        setError("");
      }
      if (ev.type === "room-closed") {
        setState(null);
        setError("Salle fermée par l'hôte.");
      }
    },
  });
  return { state, error, connected };
}
