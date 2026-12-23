"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listWorkouts } from "@/lib/db";
import { formatDateLong, formatSets } from "@/lib/format";
import type { Workout } from "@/lib/types";

export default function HistoryPage() {
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listWorkouts()
      .then(setWorkouts)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load history"),
      );
  }, []);

  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Past sessions</p>
        <h1>History</h1>
      </header>
      {error ? <p className="banner error">{error}</p> : null}
      {workouts ? null : <p className="muted">Loading…</p>}
      {workouts && workouts.length === 0 ? (
        <p className="muted">No workouts yet. Start one from Log.</p>
      ) : null}
      <div className="stack">
        {workouts?.map((workout) => (
          <Link
            key={workout.id}
            href={`/history/detail?id=${encodeURIComponent(workout.id)}`}
            className="card history-card"
          >
            <strong>{formatDateLong(workout.date)}</strong>
            <span>{workout.title || "Workout"}</span>
            {workout.exercises.length === 0 ? (
              <span className="muted">No exercises yet</span>
            ) : null}
            {workout.exercises.map((exercise) => (
              <span className="history-exercise" key={exercise.id}>
                <b>{exercise.name}</b>
                <span>{formatSets(exercise.sets)}</span>
              </span>
            ))}
          </Link>
        ))}
      </div>
    </main>
  );
}
