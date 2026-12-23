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

export default function AuthCard({ onAuth }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  // The clicked button (or Enter, which picks the first one) chooses login or signup.
  const submit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const mode = ev.nativeEvent.submitter?.value === "signup" ? "signup" : "login";
    setError("");
    if (mode === "signup" && password.length < 8) {
      setError(ERRORS["password must be at least 8 characters"]);
      return;
    }
    setBusy(mode);
    try {
      const d = await post(`/api/auth/${mode}`, { username, password });
      if (d.player) onAuth(d.player);
      else setError(ERRORS[d.error] ?? d.error ?? "Connexion impossible");
    } catch {
      setError("Impossible de joindre le serveur");
    } finally {
      setBusy("");
    }
  };

  return (
    <form className="auth" onSubmit={submit}>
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
        aria-label="Mot de passe, 8 caractères minimum"
        autoComplete="current-password"
        required
      />
      <button type="submit" value="login" className="big" disabled={Boolean(busy)}>
        {busy === "login" ? "Patience…" : "Me connecter"}
      </button>
      <button type="submit" value="signup" className="big pink" disabled={Boolean(busy)}>
        {busy === "signup" ? "Patience…" : "Créer un compte"}
      </button>
      <div className="notice" role="alert">{error}</div>
    </form>
  );
}
