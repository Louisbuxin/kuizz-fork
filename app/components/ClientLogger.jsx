"use client";

import { useEffect } from "react";

function post(entry) {
  try {
    const body = JSON.stringify({
      ...entry,
      href: window.location.href,
      ua: navigator.userAgent,
      at: Date.now(),
    });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/client-log", body);
    else fetch("/api/client-log", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch {
    /* ignore */
  }
}

export default function ClientLogger() {
  useEffect(() => {
    const onError = (e) => post({ kind: "error", message: e.message, stack: e.error?.stack ?? null });
    const onRejection = (e) =>
      post({ kind: "unhandledrejection", message: String(e.reason?.message ?? e.reason ?? "?"), stack: e.reason?.stack ?? null });
    const originalError = console.error;
    console.error = (...args) => {
      post({
        kind: "console.error",
        message: args.map((a) => (a?.stack ?? String(a))).join(" | ").slice(0, 2000),
      });
      originalError(...args);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      console.error = originalError;
    };
  }, []);
  return null;
}
