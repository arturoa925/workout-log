"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import {
  WorkoutEditor,
  type WorkoutEditorHandle,
} from "@/components/WorkoutEditor";
import { deleteWorkout } from "@/lib/db";

function Detail({ id }: { id: string }) {
  const router = useRouter();
  const editorRef = useRef<WorkoutEditorHandle>(null);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState("");
  const [error, setError] = useState("");

  async function saveWorkout() {
    setSaving(true);
    setError("");
    setSavedNote("");
    try {
      const saved = await editorRef.current?.saveNow();
      if (!saved) {
        setError("Could not save this workout. Check the sets and try again.");
        return;
      }
      setSavedNote("Workout saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save workout");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page logging">
      <header className="page-header">
        <p className="eyebrow">
          <Link href="/history">History</Link>
        </p>
        <h1>Edit workout</h1>
      </header>
      {error ? <p className="banner error">{error}</p> : null}
      {savedNote ? <p className="banner ok">{savedNote}</p> : null}
      <WorkoutEditor
        ref={editorRef}
        workoutId={id}
        onDeleted={async () => {
          await deleteWorkout(id);
          router.push("/history");
        }}
      />
      <div className="session-actions">
        <button
          type="button"
          className="btn"
          disabled={saving}
          onClick={() => void saveWorkout()}
        >
          {saving ? "Saving…" : "Save workout"}
        </button>
      </div>
    </main>
  );
}

function DetailInner() {
  const id = useSearchParams().get("id") ?? "";
  return id ? (
    <Detail id={id} />
  ) : (
    <main className="page">
      <p className="muted">Workout not found.</p>
    </main>
  );
}

export default function HistoryDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="muted">Loading workout…</p>
        </main>
      }
    >
      <DetailInner />
    </Suspense>
  );
}
