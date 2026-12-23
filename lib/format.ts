import type { DraftSet, WorkoutExercise, WorkoutSet } from "./types";

export function formatWeight(weightLbs: number | null): string {
  return weightLbs == null ? "BW" : String(weightLbs);
}

export function formatSet(set: WorkoutSet): string {
  return set.weightLbs == null
    ? `${set.reps} BW`
    : `${set.reps} × ${formatWeight(set.weightLbs)}`;
}

export function formatSets(sets: WorkoutSet[]): string {
  return sets.length === 0 ? "No sets" : sets.map(formatSet).join(", ");
}

export function parseReps(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const reps = Number(value);
  if (!Number.isInteger(reps) || reps < 1 || reps > 999) return null;
  return reps;
}

export function parseWeight(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return undefined;
  const weight = Number(trimmed);
  if (!Number.isFinite(weight) || weight < 0 || weight > 2000) return undefined;
  return weight;
}

export function validSets(sets: DraftSet[]): WorkoutSet[] {
  const next: WorkoutSet[] = [];
  for (const set of sets) {
    const reps = parseReps(set.reps);
    const weightLbs = parseWeight(set.weightLbs);
    if (reps != null && weightLbs !== undefined) {
      next.push({ id: set.id, reps, weightLbs });
    }
  }
  return next;
}

export function formatBest(set: WorkoutSet | null): string {
  if (!set) return "—";
  return set.weightLbs == null
    ? `${set.reps} reps BW`
    : `${formatWeight(set.weightLbs)} lb × ${set.reps}`;
}

export function todayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function lastTimeLabel(exercise: WorkoutExercise | null | undefined): string {
  return exercise && exercise.sets.length !== 0
    ? formatSets(exercise.sets)
    : "No previous sets";
}

export function formatDateShort(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return year && month && day
    ? new Date(year, month - 1, day).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : isoDate;
}

export function formatDateLong(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return year && month && day
    ? new Date(year, month - 1, day).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : isoDate;
}
