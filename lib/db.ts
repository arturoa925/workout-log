import { DEFAULT_EXERCISES } from "./exercises";
import type { Workout, WorkoutExercise, WorkoutSet } from "./types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;
const WORKOUTS = "workouts";
const META = "meta";

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function normalizeId(value: unknown): string {
  return typeof value === "string" && ID_RE.test(value)
    ? value
    : crypto.randomUUID();
}

function normalizeTitle(value: unknown): string | null {
  if (value == null) return "";
  if (typeof value !== "string") return null;
  const title = value.trim().replace(/\s+/g, " ");
  return title.length > 80 ? null : title;
}

function normalizeName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  return name.length < 1 || name.length > 80 ? null : name;
}

function normalizeSet(value: unknown): WorkoutSet | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const reps = typeof raw.reps === "number" ? raw.reps : Number(raw.reps);
  if (!Number.isInteger(reps) || reps < 1 || reps > 999) return null;
  let weightLbs: number | null = null;
  if (raw.weightLbs != null && raw.weightLbs !== "") {
    const weight =
      typeof raw.weightLbs === "number" ? raw.weightLbs : Number(raw.weightLbs);
    if (!Number.isFinite(weight) || weight < 0 || weight > 2000) return null;
    weightLbs = Math.round(weight * 100) / 100;
  }
  return { id: normalizeId(raw.id), reps, weightLbs };
}

function normalizeExercise(value: unknown): WorkoutExercise | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const name = normalizeName(raw.name);
  if (!name || !Array.isArray(raw.sets) || raw.sets.length > 30) return null;
  const sets: WorkoutSet[] = [];
  for (const set of raw.sets) {
    const next = normalizeSet(set);
    if (!next) return null;
    sets.push(next);
  }
  return { id: normalizeId(raw.id), name, sets };
}

function normalizeWorkoutBody(value: {
  date: unknown;
  title: unknown;
  exercises: unknown;
}): { date: string; title: string; exercises: WorkoutExercise[] } | null {
  if (!value || typeof value !== "object" || !isValidDate(value.date)) return null;
  const title = normalizeTitle(value.title);
  if (title == null || !Array.isArray(value.exercises) || value.exercises.length > 40) {
    return null;
  }
  const exercises: WorkoutExercise[] = [];
  for (const exercise of value.exercises) {
    const next = normalizeExercise(exercise);
    if (!next) return null;
    exercises.push(next);
  }
  return { date: value.date, title, exercises };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("workout-log", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(WORKOUTS)) {
        db.createObjectStore(WORKOUTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(META)) {
        db.createObjectStore(META, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? Error("Could not open local storage"));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest | Promise<T>,
): Promise<T> {
  const db = await openDb();
  try {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = run(store);
    const value =
      result instanceof Promise
        ? await result
        : await new Promise<T>((resolve, reject) => {
            result.onsuccess = () => resolve(result.result as T);
            result.onerror = () =>
              reject(result.error ?? Error("Storage request failed"));
          });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? Error("Storage transaction failed"));
      tx.onabort = () =>
        reject(tx.error ?? Error("Storage transaction aborted"));
    });
    return value;
  } finally {
    db.close();
  }
}

export async function listWorkouts(): Promise<Workout[]> {
  const workouts = await withStore<Workout[]>(WORKOUTS, "readonly", (store) =>
    store.getAll(),
  );
  return [...workouts].sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1,
  );
}

export async function getWorkout(id: string): Promise<Workout | null> {
  return (await withStore<Workout | undefined>(WORKOUTS, "readonly", (store) =>
    store.get(id),
  )) ?? null;
}

export async function getExerciseCatalog(): Promise<{
  exercises: string[];
  used: string[];
}> {
  const workouts = await listWorkouts();
  const used: string[] = [];
  const seen = new Set<string>();
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      const key = exercise.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      used.push(exercise.name.trim());
    }
  }
  const exercises = [...used];
  for (const name of DEFAULT_EXERCISES) {
    if (!seen.has(name.toLowerCase())) exercises.push(name);
  }
  return { exercises, used };
}

export function parseImportedWorkout(value: unknown): Workout | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const body = normalizeWorkoutBody({
    date: raw.date,
    title: raw.title ?? "",
    exercises: Array.isArray(raw.exercises) ? raw.exercises : [],
  });
  if (!body) return null;
  const id =
    typeof raw.id === "string" && raw.id.length >= 8
      ? raw.id
      : crypto.randomUUID();
  const createdAt =
    typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString();
  const updatedAt =
    typeof raw.updatedAt === "string" ? raw.updatedAt : createdAt;
  return {
    id,
    date: body.date,
    title: body.title,
    createdAt,
    updatedAt,
    exercises: body.exercises,
  };
}

export async function deleteWorkout(id: string): Promise<void> {
  if (!(await getWorkout(id))) throw Error("Workout not found.");
  await withStore(WORKOUTS, "readwrite", (store) => store.delete(id));
}

export async function putMeta(key: string, value: unknown): Promise<void> {
  await withStore(META, "readwrite", (store) => store.put({ key, value }));
}

export async function replaceWorkouts(workouts: Workout[]): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(WORKOUTS, "readwrite");
    const store = tx.objectStore(WORKOUTS);
    store.clear();
    for (const workout of workouts) store.put(workout);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? Error("Could not import workouts"));
    });
  } finally {
    db.close();
  }
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const row = await withStore<{ key: string; value: T } | undefined>(
    META,
    "readonly",
    (store) => store.get(key),
  );
  return row ? row.value : null;
}

export async function requireWorkout(id: string): Promise<Workout> {
  const workout = await getWorkout(id);
  if (!workout) throw Error("Workout not found.");
  return workout;
}

export async function updateWorkout(input: Workout): Promise<Workout> {
  const existing = await getWorkout(input.id);
  if (!existing) throw Error("Workout not found.");
  const body = normalizeWorkoutBody(input);
  if (!body) throw Error("Check the date, exercises, reps, and weight.");
  const next: Workout = {
    ...existing,
    date: body.date,
    title: body.title,
    exercises: body.exercises,
    updatedAt: new Date().toISOString(),
  };
  await withStore(WORKOUTS, "readwrite", (store) => store.put(next));
  return next;
}

export async function createWorkout(date: string, title: string): Promise<Workout> {
  if (!isValidDate(date)) throw Error("Enter a valid date and title.");
  const now = new Date().toISOString();
  const workout: Workout = {
    id: crypto.randomUUID(),
    date,
    title: title.trim(),
    createdAt: now,
    updatedAt: now,
    exercises: [],
  };
  await withStore(WORKOUTS, "readwrite", (store) => store.put(workout));
  return workout;
}

export async function clearWorkouts(): Promise<void> {
  await withStore(WORKOUTS, "readwrite", (store) => store.clear());
}
