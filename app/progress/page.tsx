"use client";

import { useEffect, useMemo, useState } from "react";
import { Chart } from "@/components/Chart";
import { getExerciseCatalog, listWorkouts } from "@/lib/db";
import {
  formatBest,
  formatDateLong,
  formatDateShort,
  formatSets,
} from "@/lib/format";
import { exerciseNames, sessionsForExercise } from "@/lib/progress";
import type { Workout, WorkoutExercise, WorkoutSet } from "@/lib/types";

type Metric = "weight" | "volume" | "reps";
type CompareMode = "exercise" | "workout";

function summarize(exercise: WorkoutExercise) {
  const best =
    exercise.sets.length === 0
      ? null
      : exercise.sets.reduce((current, set) => {
          const currentWeight = current.weightLbs ?? -1;
          const nextWeight = set.weightLbs ?? -1;
          return nextWeight > currentWeight ||
            (nextWeight === currentWeight && set.reps > current.reps)
            ? set
            : current;
        });
  const reps = exercise.sets.reduce((sum, set) => sum + set.reps, 0);
  const volume = exercise.sets.reduce(
    (sum, set) => sum + set.reps * (set.weightLbs ?? 0),
    0,
  );
  const weights = exercise.sets
    .map((set) => set.weightLbs)
    .filter((value): value is number => value != null);
  return {
    best,
    reps,
    volume,
    maxWeight: weights.length === 0 ? null : Math.max(...weights),
  };
}

function delta(next: number | null, prev: number | null, unit: string): string {
  if (next == null || prev == null) return `no ${unit} change`;
  const diff = next - prev;
  return diff === 0 ? `same ${unit}` : `${diff > 0 ? "+" : ""}${diff} ${unit}`;
}

function CompareNote({
  left,
  right,
}: {
  left: { workout: Workout; exercise: WorkoutExercise };
  right: { workout: Workout; exercise: WorkoutExercise };
}) {
  const leftIsNewer =
    left.workout.date > right.workout.date ||
    (left.workout.date === right.workout.date &&
      left.workout.createdAt >= right.workout.createdAt);
  const newer = leftIsNewer ? left : right;
  const older = leftIsNewer ? right : left;
  const newerStats = summarize(newer.exercise);
  const olderStats = summarize(older.exercise);
  const sameDay = newer.workout.date === older.workout.date;
  return (
    <p className="muted">
      {sameDay ? "Later" : "Newer"} ({formatDateShort(newer.workout.date)}) vs{" "}
      {sameDay ? "earlier" : "older"} ({formatDateShort(older.workout.date)}):{" "}
      {delta(newerStats.maxWeight, olderStats.maxWeight, "lb max")} ·{" "}
      {delta(newerStats.reps, olderStats.reps, "reps")} ·{" "}
      {delta(newerStats.volume, olderStats.volume, "lb volume")}
    </p>
  );
}

export default function ProgressPage() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [metric, setMetric] = useState<Metric>("weight");
  const [sessionA, setSessionA] = useState("");
  const [sessionB, setSessionB] = useState("");
  const [compareMode, setCompareMode] = useState<CompareMode>("exercise");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([listWorkouts(), getExerciseCatalog()])
      .then(([items, catalog]) => {
        setWorkouts(items);
        const nextNames = exerciseNames(items, catalog.used);
        setNames(nextNames);
        const counts = new Map<string, number>();
        for (const workout of items) {
          for (const exercise of workout.exercises) {
            if (exercise.sets.length === 0) continue;
            counts.set(exercise.name, (counts.get(exercise.name) ?? 0) + 1);
          }
        }
        const top = [...counts.entries()].sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
        )[0]?.[0];
        if (top) setSelected(top);
        else if (nextNames[0]) setSelected(nextNames[0]);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load progress"),
      );
  }, []);

  const sessions = useMemo(
    () => sessionsForExercise(workouts, selected),
    [workouts, selected],
  );
  const chronological = useMemo(() => [...sessions].reverse(), [sessions]);
  const activeMetric =
    sessions.length > 0 &&
    sessions.every((session) => summarize(session.exercise).maxWeight == null) &&
    metric === "weight"
      ? "reps"
      : metric;
  const points = chronological.map((session) => {
    const stats = summarize(session.exercise);
    const value =
      activeMetric === "weight"
        ? stats.maxWeight ?? 0
        : activeMetric === "volume"
          ? stats.volume
          : stats.reps;
    return { label: formatDateShort(session.workout.date), value };
  });
  const leftSession =
    sessions.find((session) => session.workout.id === sessionA) ?? sessions[0];
  const rightSession =
    sessions.find((session) => session.workout.id === sessionB) ?? sessions[1];
  const leftWorkout =
    workouts.find((workout) => workout.id === sessionA) ?? workouts[0];
  const rightWorkout =
    workouts.find((workout) => workout.id === sessionB) ?? workouts[1];

  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Over time</p>
        <h1>Progress</h1>
      </header>
      {error ? <p className="banner error">{error}</p> : null}
      <section className="card stack">
        <label className="field">
          <span>Exercise</span>
          <select
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            {names.length === 0 ? (
              <option value="">No exercises yet</option>
            ) : null}
            {names.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="chips">
          <button
            type="button"
            className={activeMetric === "weight" ? "chip active" : "chip"}
            onClick={() => setMetric("weight")}
          >
            Max weight
          </button>
          <button
            type="button"
            className={activeMetric === "volume" ? "chip active" : "chip"}
            onClick={() => setMetric("volume")}
          >
            Volume
          </button>
          <button
            type="button"
            className={activeMetric === "reps" ? "chip active" : "chip"}
            onClick={() => setMetric("reps")}
          >
            Reps
          </button>
        </div>
        {points.length > 0 ? (
          <Chart
            points={points}
            yLabel={
              activeMetric === "weight"
                ? "Max weight (lb)"
                : activeMetric === "volume"
                  ? "Total volume (lb)"
                  : "Total reps"
            }
          />
        ) : (
          <p className="muted">Log this exercise to see a trend.</p>
        )}
      </section>
      <section className="stack">
        <h2 className="section-title">Sessions</h2>
        {sessions.length === 0 ? (
          <p className="muted">No sessions for this exercise yet.</p>
        ) : null}
        {sessions.map((session) => {
          const stats = summarize(session.exercise);
          return (
            <article className="card stack tight" key={session.workout.id}>
              <div className="row-between">
                <strong>{formatDateLong(session.workout.date)}</strong>
                <span className="muted">{session.workout.title || "Workout"}</span>
              </div>
              <p>{formatSets(session.exercise.sets)}</p>
              <p className="muted">
                Best {formatBest(stats.best)} · {stats.reps} reps
                {stats.volume > 0 ? ` · ${stats.volume} lb volume` : ""}
              </p>
            </article>
          );
        })}
      </section>
      <section className="card stack">
        <h2>Compare</h2>
        <div className="chips">
          <button
            type="button"
            className={compareMode === "exercise" ? "chip active" : "chip"}
            onClick={() => setCompareMode("exercise")}
          >
            Same exercise
          </button>
          <button
            type="button"
            className={compareMode === "workout" ? "chip active" : "chip"}
            onClick={() => setCompareMode("workout")}
          >
            Two workouts
          </button>
        </div>
        {compareMode === "exercise" ? (
          <>
            <div className="compare-picks">
              <label className="field">
                <span>Session A</span>
                <select
                  value={leftSession?.workout.id ?? ""}
                  onChange={(event) => setSessionA(event.target.value)}
                >
                  {sessions.map((session) => (
                    <option key={session.workout.id} value={session.workout.id}>
                      {formatDateLong(session.workout.date)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Session B</span>
                <select
                  value={rightSession?.workout.id ?? ""}
                  onChange={(event) => setSessionB(event.target.value)}
                >
                  {sessions.map((session) => (
                    <option key={session.workout.id} value={session.workout.id}>
                      {formatDateLong(session.workout.date)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {leftSession && rightSession ? (
              <>
                <div className="compare-grid">
                  {[leftSession, rightSession].map((session, index) => {
                    const stats = summarize(session.exercise);
                    return (
                      <article
                        className="compare-col"
                        key={`${index}-${session.workout.id}`}
                      >
                        <strong>{formatDateLong(session.workout.date)}</strong>
                        <p>{formatSets(session.exercise.sets)}</p>
                        <p className="muted">Best {formatBest(stats.best)}</p>
                        <p className="muted">{stats.reps} reps</p>
                        <p className="muted">{stats.volume} lb volume</p>
                      </article>
                    );
                  })}
                </div>
                {leftSession.workout.id !== rightSession.workout.id ? (
                  <CompareNote left={leftSession} right={rightSession} />
                ) : null}
              </>
            ) : (
              <p className="muted">Need two sessions of this exercise to compare.</p>
            )}
          </>
        ) : (
          <>
            <div className="compare-picks">
              <label className="field">
                <span>Workout A</span>
                <select
                  value={leftWorkout?.id ?? ""}
                  onChange={(event) => setSessionA(event.target.value)}
                >
                  {workouts.map((workout) => (
                    <option key={workout.id} value={workout.id}>
                      {formatDateLong(workout.date)} {workout.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Workout B</span>
                <select
                  value={rightWorkout?.id ?? ""}
                  onChange={(event) => setSessionB(event.target.value)}
                >
                  {workouts.map((workout) => (
                    <option key={workout.id} value={workout.id}>
                      {formatDateLong(workout.date)} {workout.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {leftWorkout && rightWorkout ? (
              <div className="compare-grid">
                {[leftWorkout, rightWorkout].map((workout, index) => (
                  <article className="compare-col" key={`${index}-${workout.id}`}>
                    <strong>{formatDateLong(workout.date)}</strong>
                    <p className="muted">{workout.title || "Workout"}</p>
                    {workout.exercises.map((exercise) => (
                      <p key={exercise.id}>
                        <b>{exercise.name}</b>
                        <br />
                        {formatSets(exercise.sets)}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted">Need two workouts to compare.</p>
            )}
          </>
        )}
      </section>
    </main>
  );
}
