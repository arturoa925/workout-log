export type WorkoutSet = {
  id: string;
  reps: number;
  weightLbs: number | null;
};

export type WorkoutExercise = {
  id: string;
  name: string;
  sets: WorkoutSet[];
};

export type Workout = {
  id: string;
  date: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  exercises: WorkoutExercise[];
};

export type DraftSet = {
  id: string;
  reps: string;
  weightLbs: string;
};

export type DraftExercise = {
  id: string;
  name: string;
  sets: DraftSet[];
};

export type DraftWorkout = {
  id: string;
  date: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  exercises: DraftExercise[];
};
