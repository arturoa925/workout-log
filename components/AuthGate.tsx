"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  hasPassword,
  isUnlocked,
  setPassword,
  unlockSession,
  verifyPassword,
} from "@/lib/auth";

type GateState = "loading" | "setup" | "locked" | "open";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>("loading");
  const [password, setPasswordValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    hasPassword()
      .then((exists) => {
        if (cancelled) return;
        if (exists) setState(isUnlocked() ? "open" : "locked");
        else setState("setup");
      })
      .catch(() => {
        if (!cancelled) setError("Could not open saved data on this device.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "open") return <>{children}</>;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (state === "setup") {
        if (password !== confirm) throw Error("Passwords do not match.");
        await setPassword(password);
        setState("open");
      } else {
        if (!(await verifyPassword(password))) throw Error("Wrong password.");
        unlockSession();
        setState("open");
      }
      setPasswordValue("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlock.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="lock-screen">
      <section className="card stack">
        <p className="eyebrow">Workout Log</p>
        <h1>{state === "setup" ? "Choose a password" : "Enter password"}</h1>
        <p className="muted">
          {state === "setup"
            ? "This is a simple lock for your personal log on this device."
            : "Unlock to see your workouts on this device."}
        </p>
        {state === "loading" ? <p className="muted">Loading…</p> : null}
        {state === "setup" || state === "locked" ? (
          <form className="stack" onSubmit={(event) => void onSubmit(event)}>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={state === "setup" ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPasswordValue(event.target.value)}
              />
            </label>
            {state === "setup" ? (
              <label className="field">
                <span>Confirm password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                />
              </label>
            ) : null}
            {error ? <p className="banner error">{error}</p> : null}
            <button
              type="submit"
              className="btn"
              disabled={busy || password.length === 0}
            >
              {state === "setup" ? "Save password" : "Unlock"}
            </button>
          </form>
        ) : null}
        {state === "loading" && error ? (
          <p className="banner error">{error}</p>
        ) : null}
      </section>
    </main>
  );
}
