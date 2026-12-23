"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { DEFAULT_EXERCISES } from "@/lib/exercises";
import {
  getExerciseCatalog,
  listWorkouts,
  requireWorkout,
  updateWorkout,
} from "@/lib/db";
import {
  formatBest,
  formatDateLong,
  formatSets,
  lastTimeLabel,
  parseReps,
  parseWeight,
  validSets,
} from "@/lib/format";
import { previousExercise } from "@/lib/progress";
import type { DraftWorkout, Workout } from "@/lib/types";

function toDraft(workout: Workout): DraftWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      sets: exercise.sets.map((set) => ({
        id: set.id,
        reps: String(set.reps),
        weightLbs: set.weightLbs == null ? "" : String(set.weightLbs),
      })),
    })),
  };
}

export type WorkoutEditorHandle = {
  saveNow: () => Promise<boolean>;
};

export const WorkoutEditor = forwardRef<
  WorkoutEditorHandle,
  {
    workoutId: string;
    onDeleted?: () => void | Promise<void>;
  }
>(function WorkoutEditor({ workoutId, onDeleted }, ref) {
  const [draft, setDraft] = useState<DraftWorkout | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [catalog, setCatalog] = useState<string[]>([...DEFAULT_EXERCISES]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Loading…");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const latest = useRef<DraftWorkout | null>(null);

  function hasInvalidSets(next: DraftWorkout) {
    return next.exercises.some(
      (exercise) =>
        exercise.sets.some(
          (set) => set.reps !== "" && parseReps(set.reps) == null,
        ) || exercise.sets.some((set) => parseWeight(set.weightLbs) === undefined),
    );
  }

  async function save(next: DraftWorkout) {
    setStatus("Saving…");
    try {
      const saved = await updateWorkout({
        id: next.id,
        date: next.date,
        title: next.title.trim(),
        createdAt: next.createdAt,
        updatedAt: next.updatedAt,
        exercises: next.exercises
          .filter((exercise) => exercise.name.trim() !== "")
          .map((exercise) => ({
            id: exercise.id,
            name: exercise.name.trim(),
            sets: validSets(exercise.sets),
          })),
      });
      setWorkouts((current) =>
        current.map((workout) => (workout.id === saved.id ? saved : workout)),
      );
      setStatus("Saved");
      setError("");
      return true;
    } catch (err) {
      setStatus("Not saved");
      setError(err instanceof Error ? err.message : "Could not save");
      return false;
    }
  }

  async function saveNow() {
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const next = latest.current;
    if (!next) return false;
    if (hasInvalidSets(next)) {
      setStatus("Not saved");
      setError("Fix reps and weight before ending this workout.");
      return false;
    }
    return save(next);
  }

  useImperativeHandle(ref, () => ({ saveNow }));

  function queueSave(next: DraftWorkout) {
    setDraft(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void save(next);
    }, 350);
  }

  useEffect(() => {
    latest.current = draft;
  }, [draft]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [workout, all, catalogResult] = await Promise.all([
          requireWorkout(workoutId),
          listWorkouts(),
          getExerciseCatalog(),
        ]);
        if (cancelled) return;
        setDraft(toDraft(workout));
        setWorkouts(all);
        setCatalog(catalogResult.exercises);
        setStatus("Saved");
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load workout");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workoutId]);

  useEffect(() => {
    function flush() {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (latest.current) void save(latest.current);
    }
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const suggestions = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const used = new Set(
      (draft?.exercises ?? []).map((exercise) => exercise.name.trim().toLowerCase()),
    );
    const available = catalog.filter((name) => !used.has(name.toLowerCase()));
    return needle
      ? available.filter((name) => name.toLowerCase().includes(needle)).slice(0, 8)
      : available.slice(0, 8);
  }, [catalog, draft?.exercises, query]);

  if (error && !draft) return <p className="banner error">{error}</p>;
  if (!draft) return <p className="muted">Loading workout…</p>;

  function patch(partial: Partial<DraftWorkout>) {
    queueSave({ ...draft!, ...partial });
  }

  function patchExercise(
    exerciseId: string,
    partial: Partial<DraftWorkout["exercises"][number]>,
  ) {
    queueSave({
      ...draft!,
      exercises: draft!.exercises.map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, ...partial } : exercise,
      ),
    });
  }

  function addExercise(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const previous = previousExercise(workouts, trimmed, draft!.id);
    const first = previous?.exercise.sets[0];
    const exercise = {
      id: crypto.randomUUID(),
      name: trimmed,
      sets: [
        {
          id: crypto.randomUUID(),
          reps: first ? String(first.reps) : "",
          weightLbs: first?.weightLbs == null ? "" : String(first.weightLbs),
        },
      ],
    };
    queueSave({ ...draft!, exercises: [...draft!.exercises, exercise] });
    setQuery("");
    if (!catalog.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setCatalog((current) => [trimmed, ...current]);
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <p className="eyebrow">{formatDateLong(draft.date)}</p>
        <p className={status === "Not saved" ? "save-status bad" : "save-status"}>
          {status}
        </p>
      </div>
      <label className="field">
        <span>Date</span>
        <input
          type="date"
          value={draft.date}
          onChange={(event) => patch({ date: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Title</span>
        <input
          type="text"
          value={draft.title}
          maxLength={80}
          placeholder="Chest & Arms, Push…"
          onChange={(event) => patch({ title: event.target.value })}
        />
      </label>
      {error ? <p className="banner error">{error}</p> : null}
      {draft.exercises.map((exercise) => {
        const previous = previousExercise(workouts, exercise.name, draft.id);
        return (
          <section className="card exercise-card" key={exercise.id}>
            <div className="row-between">
              <h2>{exercise.name}</h2>
              <button
                type="button"
                className="text-btn danger"
                onClick={() =>
                  queueSave({
                    ...draft,
                    exercises: draft.exercises.filter((item) => item.id !== exercise.id),
                  })
                }
              >
                Remove
              </button>
            </div>
            <p className="last-time">
              <span>
                Last time
                {previous ? ` · ${formatDateLong(previous.workout.date)}` : ""}
              </span>
              <span>{lastTimeLabel(previous?.exercise)}</span>
            </p>
            <div className="set-head">
              <span>Set</span>
              <span>Reps</span>
              <span>lb</span>
              <span />
            </div>
            {exercise.sets.map((set, index) => (
              <div className="set-row" key={set.id}>
                <span className="set-index">{index + 1}</span>
                <input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  aria-label={`${exercise.name} set ${index + 1} reps`}
                  value={set.reps}
                  onChange={(event) =>
                    patchExercise(exercise.id, {
                      sets: exercise.sets.map((item) =>
                        item.id === set.id
                          ? { ...item, reps: event.target.value }
                          : item,
                      ),
                    })
                  }
                />
                <input
                  inputMode="decimal"
                  aria-label={`${exercise.name} set ${index + 1} weight`}
                  placeholder="BW"
                  value={set.weightLbs}
                  onChange={(event) =>
                    patchExercise(exercise.id, {
                      sets: exercise.sets.map((item) =>
                        item.id === set.id
                          ? { ...item, weightLbs: event.target.value }
                          : item,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Delete set ${index + 1}`}
                  onClick={() =>
                    patchExercise(exercise.id, {
                      sets: exercise.sets.filter((item) => item.id !== set.id),
                    })
                  }
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                const last = exercise.sets.at(-1);
                patchExercise(exercise.id, {
                  sets: [
                    ...exercise.sets,
                    {
                      id: crypto.randomUUID(),
                      reps: last?.reps ?? "",
                      weightLbs: last?.weightLbs ?? "",
                    },
                  ],
                });
              }}
            >
              Add set
            </button>
            {exercise.sets.some((set) => set.reps !== "" && parseReps(set.reps) == null) ||
            exercise.sets.some((set) => parseWeight(set.weightLbs) === undefined) ? (
              <p className="hint">
                Reps must be a whole number. Weight can be blank for bodyweight.
              </p>
            ) : null}
          </section>
        );
      })}
      <section className="card">
        <label className="field">
          <span>Add exercise</span>
          <input
            type="text"
            value={query}
            placeholder="Start typing a lift"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addExercise(query);
              }
            }}
          />
        </label>
        <div className="chips">
          {suggestions.map((name) => (
            <button
              type="button"
              className="chip"
              key={name}
              onClick={() => addExercise(name)}
            >
              {name}
            </button>
          ))}
        </div>
        {query.trim() &&
        !suggestions.some(
          (name) => name.toLowerCase() === query.trim().toLowerCase(),
        ) ? (
          <button
            type="button"
            className="btn secondary"
            onClick={() => addExercise(query)}
          >
            Add “{query.trim()}”
          </button>
        ) : null}
      </section>
      {onDeleted ? (
        <button
          type="button"
          className={confirmDelete ? "btn danger" : "btn secondary"}
          onClick={async () => {
            if (confirmDelete) await onDeleted();
            else setConfirmDelete(true);
          }}
        >
          {confirmDelete ? "Tap again to delete workout" : "Delete workout"}
        </button>
      ) : null}
    </div>
  );
});
