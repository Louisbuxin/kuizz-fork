"use client";

import { useCallback, useEffect, useState } from "react";

const OPT_OUT_KEY = "kuizz-push-opt-out";

function urlBase64ToUint8Array(base64) {
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function NotifyToggle() {
  const [state, setState] = useState("loading");
  const supported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  const subscribe = useCallback(async () => {
    const reg = await navigator.serviceWorker.ready;
    const d = await (await fetch("/api/push/vapid")).json();
    if (!d.publicKey) throw new Error("push unavailable");
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(d.publicKey),
    });
    const r = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    if (!r.ok) throw new Error("push subscription failed");
    return true;
  }, []);

  useEffect(() => {
    if (!supported) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "granted") {
      if (localStorage.getItem(OPT_OUT_KEY) === "1") {
        setState("prompt");
        return;
      }
      subscribe()
        .then(() => setState("granted"))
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
      localStorage.removeItem(OPT_OUT_KEY);
      await subscribe();
      setState("granted");
    } catch {
      setState("prompt");
    }
  };

  const disable = async () => {
    setState("busy");
    localStorage.setItem(OPT_OUT_KEY, "1");
    let sub = null;
    try {
      const reg = await navigator.serviceWorker.ready;
      sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
      }
    } catch {} finally {
      if (sub) await sub.unsubscribe().catch(() => {});
      setState("prompt");
    }
  };

  if (state === "loading") return null;
  if (state === "unsupported") return <span className="tagline">🔕 Notifications non disponibles sur ce navigateur</span>;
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
