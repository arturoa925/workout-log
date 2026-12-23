"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { WorkoutEditor } from "@/components/WorkoutEditor";
import { deleteWorkout } from "@/lib/db";

function Detail({ id }: { id: string }) {
  const router = useRouter();
  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">
          <Link href="/history">History</Link>
        </p>
        <h1>Edit workout</h1>
      </header>
      <WorkoutEditor
        workoutId={id}
        onDeleted={async () => {
          await deleteWorkout(id);
          router.push("/history");
        }}
      />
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
