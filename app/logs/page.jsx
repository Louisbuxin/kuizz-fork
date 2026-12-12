"use client";

import { useEffect, useState } from "react";

export default function LogsPage() {
  const [logs, setLogs] = useState([]);

  const load = () => {
    fetch("/api/client-log")
      .then((r) => r.json())
      .then((d) => setLogs(d.logs ?? []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  const clear = () => {
    fetch("/api/client-log", { method: "DELETE" }).then(load).catch(() => {});
  };

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      <h1>🧾 Frontend logs</h1>
      <p className="tagline">
        Errors captured in players&apos; browsers (window errors, unhandled rejections, console.error). Newer first.
      </p>
      <button className="ghost" onClick={clear}>Clear</button>
      {!logs.length && <p className="tagline">No logs captured yet.</p>}
      {logs.map((l, i) => (
        <div key={i} className="card" style={{ marginTop: 10, wordBreak: "break-word" }}>
          <div>
            <span className="badge">{l.kind}</span>{" "}
            <span className="tagline">{new Date(l.at).toLocaleString()}</span>
          </div>
          <div><b>{l.message}</b></div>
          {l.stack && <pre style={{ whiteSpace: "pre-wrap", fontSize: "0.8rem" }}>{l.stack}</pre>}
          <div className="tagline">{l.href} · {l.ua}</div>
        </div>
      ))}
    </main>
  );
}
