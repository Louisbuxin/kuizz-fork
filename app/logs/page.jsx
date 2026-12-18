"use client";

import { useEffect, useState } from "react";

export default function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = async () => {
    try {
      const r = await fetch("/api/client-log");
      const d = await r.json();
      if (!r.ok) {
        setError(r.status === 403 ? "Logs réservés aux administrateurs." : d.error || "Connexion requise.");
        setLoaded(true);
        return;
      }
      setLogs(d.logs ?? []);
      setError("");
      setLoaded(true);
    } catch {
      setError("Impossible de charger les logs.");
      setLoaded(true);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (!document.hidden && !error) load();
    }, 3000);
    return () => clearInterval(t);
  }, [error]);

  const clear = async () => {
    const r = await fetch("/api/client-log", { method: "DELETE" });
    if (r.ok) load();
  };

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      <h1>🧾 Logs frontend</h1>
      {error && <p className="notice" role="alert">{error}</p>}
      {!error && (
        <>
          <p className="tagline">Erreurs capturées dans les navigateurs des joueurs connectés. Les paramètres d'URL sont masqués.</p>
          <button className="ghost" onClick={clear}>Effacer</button>
          {!logs.length && loaded && <p className="tagline">Aucun log pour l'instant.</p>}
          {logs.map((l, i) => (
            <div key={`${l.at}-${i}`} className="card" style={{ marginTop: 10, wordBreak: "break-word" }}>
              <div>
                <span className="badge">{l.kind}</span>{" "}
                <span className="tagline">{new Date(l.at).toLocaleString()} · {l.player}</span>
              </div>
              <div><b>{l.message}</b></div>
              {l.stack && <pre style={{ whiteSpace: "pre-wrap", fontSize: "0.8rem" }}>{l.stack}</pre>}
              <div className="tagline">{l.href} · {l.ua}</div>
            </div>
          ))}
        </>
      )}
      <p><a href="/">← Retour à l'accueil</a></p>
    </main>
  );
}
