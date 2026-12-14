"use client";

import { useCallback, useEffect, useState } from "react";

function urlBase64ToUint8Array(base64) {
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function NotifyToggle() {
  const [state, setState] = useState("loading"); // loading | unsupported | prompt | granted | denied | busy
  const supported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  const subscribe = useCallback(async () => {
    const reg = await navigator.serviceWorker.ready;
    const d = await (await fetch("/api/push/vapid")).json();
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(d.publicKey),
    });
    const r = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    return r.ok;
  }, []);

  useEffect(() => {
    if (!supported) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "granted") {
      // re-subscribe on load: idempotent upsert, also covers a rotated SW
      subscribe()
        .then((ok) => setState(ok ? "granted" : "prompt"))
        .catch(() => setState("prompt"));
    } else {
      setState(Notification.permission);
    }
  }, [supported, subscribe]);

  const enable = async () => {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm);
        return;
      }
      const ok = await subscribe();
      setState(ok ? "granted" : "prompt");
    } catch {
      setState("prompt");
    }
  };

  const disable = async () => {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState("prompt");
    } catch {
      setState("granted");
    }
  };

  if (state === "unsupported" || state === "loading") return null;
  if (state === "granted") {
    return (
      <button className="ghost" onClick={disable} disabled={state === "busy"} title="Désactiver les notifications de défi">
        🔔 défis notifiés
      </button>
    );
  }
  if (state === "denied") {
    return <span className="tagline">🔕 notifications bloquées par le navigateur</span>;
  }
  return (
    <button className="ghost" onClick={enable} disabled={state === "busy"}>
      🔔 activer les notifications de défi
    </button>
  );
}
