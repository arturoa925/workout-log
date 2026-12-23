import type { Workout, WorkoutExercise } from "./types";

export function previousExercise(
  workouts: Workout[],
  name: string,
  currentWorkoutId: string,
): { workout: Workout; exercise: WorkoutExercise } | null {
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  const current = workouts.find((workout) => workout.id === currentWorkoutId);
  for (const workout of [...workouts].sort((a, b) =>
    a.date !== b.date
      ? a.date < b.date
        ? 1
        : -1
      : a.createdAt < b.createdAt
        ? 1
        : -1,
  )) {
    if (
      workout.id === currentWorkoutId ||
      (current &&
        (workout.date > current.date ||
          (workout.date === current.date &&
            workout.createdAt >= current.createdAt)))
    ) {
      continue;
    }
    const exercise = workout.exercises.find(
      (item) => item.name.trim().toLowerCase() === needle,
    );
    if (exercise && exercise.sets.length > 0) {
      return { workout, exercise };
    }
  }
  return null;
}

export function exerciseNames(workouts: Workout[], usedFallback: string[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const name of [
    ...workouts.flatMap((workout) => workout.exercises.map((exercise) => exercise.name)),
    ...usedFallback,
  ]) {
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(name.trim());
  }
  return names;
}

export function sessionsForExercise(
  workouts: Workout[],
  name: string,
): { workout: Workout; exercise: WorkoutExercise }[] {
  const needle = name.trim().toLowerCase();
  return workouts
    .map((workout) => {
      const exercise = workout.exercises.find(
        (item) => item.name.trim().toLowerCase() === needle,
      );
      return exercise && exercise.sets.length !== 0
        ? { workout, exercise }
        : null;
    })
    .filter((item): item is { workout: Workout; exercise: WorkoutExercise } => item != null);
}
