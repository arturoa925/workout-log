"use client";

import { useEffect, useRef, useState } from "react";
import {
  WorkoutEditor,
  type WorkoutEditorHandle,
} from "@/components/WorkoutEditor";
import { createWorkout, listWorkouts } from "@/lib/db";
import { formatDateLong, todayIso } from "@/lib/format";
import type { Workout } from "@/lib/types";

export function LogClient() {
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso());
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [savedNote, setSavedNote] = useState("");
  const editorRef = useRef<WorkoutEditorHandle>(null);
  const active = workouts?.find((workout) => workout.id === activeId) ?? null;
  const sameDay =
    workouts && active
      ? workouts.filter((workout) => workout.date === active.date)
      : [];

  useEffect(() => {
    let cancelled = false;
    listWorkouts()
      .then((items) => {
        if (cancelled) return;
        setWorkouts(items);
        const today = todayIso();
        const match = items.find((workout) => workout.date === today);
        setActiveId(match?.id ?? null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load workouts");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function refresh(preferredId?: string) {
    const items = await listWorkouts();
    setWorkouts(items);
    if (preferredId && items.some((workout) => workout.id === preferredId)) {
      setActiveId(preferredId);
      return;
    }
    const today = todayIso();
    const match = items.find((workout) => workout.date === today);
    setActiveId(match?.id ?? null);
  }

  async function endWorkout() {
    setEnding(true);
    setError("");
    try {
      const saved = await editorRef.current?.saveNow();
      if (!saved) {
        setError("Could not save this workout. Check the sets and try again.");
        return;
      }
      const items = await listWorkouts();
      setWorkouts(items);
      setActiveId(null);
      setDate(todayIso());
      setSavedNote("Workout saved. You can find it in History.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not end workout");
    } finally {
      setEnding(false);
    }
  }

  return (
    <main className={activeId ? "page logging" : "page"}>
      <header className="page-header">
        <p className="eyebrow">Today</p>
        <h1>Workout Log</h1>
      </header>
      {error ? <p className="banner error">{error}</p> : null}
      {savedNote && !activeId ? <p className="banner ok">{savedNote}</p> : null}
      {activeId ? (
        <>
          {sameDay.length > 1 ? (
            <div className="chips">
              {sameDay.map((workout) => (
                <button
                  type="button"
                  key={workout.id}
                  className={workout.id === activeId ? "chip active" : "chip"}
                  onClick={() => setActiveId(workout.id)}
                >
                  {workout.title || "Workout"}
                </button>
              ))}
            </div>
          ) : null}
          <WorkoutEditor ref={editorRef} workoutId={activeId} />
          <div className="session-actions">
            <p className="hint">Logs save as you go. Tap End workout when you are done.</p>
            <button
              type="button"
              className="btn"
              disabled={ending}
              onClick={() => void endWorkout()}
            >
              {ending ? "Saving…" : "End workout"}
            </button>
          </div>
        </>
      ) : (
        <section className="card stack">
          <h2>Start a workout</h2>
          <p className="muted">
            Logs save on this device as you go, so a refresh will not wipe them.
          </p>
          <label className="field">
            <span>Date</span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Title</span>
            <input
              type="text"
              value={title}
              maxLength={80}
              placeholder="Chest & Arms, Push…"
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn"
            disabled={starting}
            onClick={() =>
              void (async () => {
                setStarting(true);
                setError("");
                try {
                  const created = await createWorkout(date, title);
                  setTitle("");
                  setSavedNote("");
                  await refresh(created.id);
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : "Could not start workout",
                  );
                } finally {
                  setStarting(false);
                }
              })()
            }
          >
            {starting ? "Starting…" : "Start workout"}
          </button>
        </section>
      )}
      {workouts && workouts.length > 0 && !activeId ? (
        <section className="stack">
          <h2 className="section-title">Recent</h2>
          {workouts.slice(0, 5).map((workout) => (
            <button
              type="button"
              className="card history-card"
              key={workout.id}
              onClick={() => {
                setSavedNote("");
                setActiveId(workout.id);
              }}
            >
              <strong>{formatDateLong(workout.date)}</strong>
              <span>{workout.title || "Workout"}</span>
              <span className="muted">
                {workout.exercises.map((exercise) => exercise.name).join(" · ") ||
                  "No exercises yet"}
              </span>
            </button>
          ))}
        </section>
      ) : null}
    </main>
  );
}
