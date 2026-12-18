"use client";

import { useState } from "react";

async function post(path, body) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

const ERRORS = {
  "wrong username or password": "Nom d'utilisateur ou mot de passe incorrect",
  "username already taken": "Ce nom d'utilisateur est déjà pris",
  "username required": "Choisis un nom d'utilisateur",
  "username and password required": "Saisis ton nom d'utilisateur et ton mot de passe",
  "password must be at least 8 characters": "Le mot de passe doit contenir au moins 8 caractères",
  "account claiming is disabled": "Ce compte historique doit être récupéré par un administrateur",
  "too many requests": "Trop de tentatives. Attends un peu avant de réessayer.",
};

export default function AuthCard({ subtitle, onAuth }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const d = await post(`/api/auth/${mode}`, { username, password });
      if (d.player) onAuth(d.player);
      else setError(ERRORS[d.error] ?? d.error ?? "Connexion impossible");
    } catch {
      setError("Impossible de joindre le serveur");
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError("");
  };

  return (
    <div className="card">
      <div className="chips" role="group" aria-label="Authentification">
        <button type="button" className={`chip ${mode === "login" ? "picked" : ""}`} onClick={() => switchMode("login")} disabled={busy}>
          Se connecter
        </button>
        <button type="button" className={`chip ${mode === "signup" ? "picked" : ""}`} onClick={() => switchMode("signup")} disabled={busy}>
          Créer un compte
        </button>
      </div>
      <form onSubmit={submit}>
        <div className="row">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Nom d'utilisateur"
            aria-label="Nom d'utilisateur"
            maxLength={20}
            autoComplete="username"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe (8 caractères min.)"
            aria-label="Mot de passe"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={mode === "signup" ? 8 : undefined}
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? "Patience…" : mode === "login" ? "Se connecter" : "Créer un compte"}
          </button>
        </div>
      </form>
      <div className="notice" role="alert">{error}</div>
      {subtitle && <p className="tagline">{subtitle}</p>}
    </div>
  );
}
