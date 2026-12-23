"use client";

import { useState, useSyncExternalStore } from "react";
import { changePassword, lockApp } from "@/lib/auth";
import {
  clearWorkouts,
  listWorkouts,
  parseImportedWorkout,
  replaceWorkouts,
} from "@/lib/db";

const NOTE_KEY = "workout-log-home-note-dismissed";

function downloadFile(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function noteDismissed() {
  return localStorage.getItem(NOTE_KEY) === "1";
}

export default function SettingsPage() {
  const dismissed = useSyncExternalStore(subscribe, noteDismissed, () => false);
  const [hiddenNote, setHiddenNote] = useState(false);
  const [ok, setOk] = useState("");
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Backup</p>
        <h1>Data</h1>
      </header>
      {dismissed || hiddenNote ? null : (
        <section className="card stack">
          <p>
            Add this app to your Home Screen so iPhone Safari does not clear saved
            workouts after 7 days without opening it. Export a backup now and then.
          </p>
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              localStorage.setItem(NOTE_KEY, "1");
              setHiddenNote(true);
            }}
          >
            Dismiss
          </button>
        </section>
      )}
      <section className="card stack">
        <p>Workouts are saved in this browser on this device.</p>
        <p className="muted">
          Export a JSON backup so you can restore or move them later.
        </p>
        {ok ? <p className="banner ok">{ok}</p> : null}
        {error ? <p className="banner error">{error}</p> : null}
        <button
          type="button"
          className="btn"
          onClick={() => {
            void (async () => {
              const workouts = await listWorkouts();
              downloadFile(
                "workouts.json",
                JSON.stringify(
                  { exportedAt: new Date().toISOString(), workouts },
                  null,
                  2,
                ),
                "application/json",
              );
            })()
              .then(() => setOk("JSON backup downloaded."))
              .catch((err) =>
                setError(err instanceof Error ? err.message : "Could not export."),
              );
          }}
        >
          Export JSON
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            void (async () => {
              const workouts = await listWorkouts();
              const rows = ["date,title,exercise,set,reps,weight_lbs"];
              const csv = (value: string) => {
                const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
                return /[",\n]/.test(safe)
                  ? `"${safe.replaceAll('"', '""')}"`
                  : safe;
              };
              for (const workout of workouts) {
                if (workout.exercises.length === 0) {
                  rows.push(
                    [workout.date, workout.title, "", "", "", ""].map(csv).join(","),
                  );
                  continue;
                }
                for (const exercise of workout.exercises) {
                  if (exercise.sets.length === 0) {
                    rows.push(
                      [workout.date, workout.title, exercise.name, "", "", ""]
                        .map(csv)
                        .join(","),
                    );
                    continue;
                  }
                  exercise.sets.forEach((set, index) => {
                    rows.push(
                      [
                        workout.date,
                        workout.title,
                        exercise.name,
                        String(index + 1),
                        String(set.reps),
                        set.weightLbs == null ? "" : String(set.weightLbs),
                      ]
                        .map(csv)
                        .join(","),
                    );
                  });
                }
              }
              downloadFile("workouts.csv", `${rows.join("\n")}\n`, "text/csv");
            })()
              .then(() => setOk("CSV backup downloaded."))
              .catch((err) =>
                setError(err instanceof Error ? err.message : "Could not export."),
              );
          }}
        >
          Export CSV
        </button>
        <label className="btn secondary file-btn">
          Import JSON
          <input
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              setImportFile(event.target.files?.[0] ?? null);
              setConfirmImport(false);
              event.target.value = "";
            }}
          />
        </label>
        {importFile ? (
          <button
            type="button"
            className={confirmImport ? "btn danger" : "btn secondary"}
            onClick={() => {
              if (!confirmImport) {
                setConfirmImport(true);
                return;
              }
              void (async () => {
                const parsed = JSON.parse(await importFile.text());
                const list = Array.isArray(parsed)
                  ? parsed
                  : parsed &&
                      typeof parsed === "object" &&
                      Array.isArray(parsed.workouts)
                    ? parsed.workouts
                    : null;
                if (!list) throw Error("That file is not a workout backup.");
                const workouts = [];
                for (const item of list) {
                  const workout = parseImportedWorkout(item);
                  if (!workout) throw Error("The backup file has an invalid workout.");
                  workouts.push(workout);
                }
                await replaceWorkouts(workouts);
                return workouts.length;
              })()
                .then((count) => {
                  setImportFile(null);
                  setConfirmImport(false);
                  setOk(`Imported ${count} workout${count === 1 ? "" : "s"}.`);
                })
                .catch((err) =>
                  setError(err instanceof Error ? err.message : "Could not import."),
                );
            }}
          >
            {confirmImport
              ? "Tap again to replace saved workouts"
              : `Import ${importFile.name}`}
          </button>
        ) : null}
        <button
          type="button"
          className={confirmClear ? "btn danger" : "btn secondary"}
          onClick={() => {
            if (!confirmClear) {
              setConfirmClear(true);
              return;
            }
            clearWorkouts()
              .then(() => {
                setConfirmClear(false);
                setOk("All workouts removed from this device.");
              })
              .catch((err) =>
                setError(
                  err instanceof Error ? err.message : "Could not clear workouts.",
                ),
              );
          }}
        >
          {confirmClear ? "Tap again to delete all workouts" : "Delete all workouts"}
        </button>
      </section>
      <section className="card stack">
        <h2>Lock</h2>
        <p className="muted">
          This password is a simple lock for this device. It does not encrypt the
          saved workouts.
        </p>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            setOk("");
            void changePassword(currentPassword, nextPassword)
              .then(() => {
                setCurrentPassword("");
                setNextPassword("");
                setOk("Password updated.");
              })
              .catch((err) =>
                setError(
                  err instanceof Error ? err.message : "Could not change password.",
                ),
              );
          }}
        >
          <label className="field">
            <span>Current password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label className="field">
            <span>New password</span>
            <input
              type="password"
              autoComplete="new-password"
              value={nextPassword}
              onChange={(event) => setNextPassword(event.target.value)}
            />
          </label>
          <button type="submit" className="btn secondary">
            Change password
          </button>
        </form>
        <button
          type="button"
          className="btn"
          onClick={() => {
            lockApp();
            window.location.reload();
          }}
        >
          Lock
        </button>
      </section>
    </main>
  );
}
