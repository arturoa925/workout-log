import { Suspense } from "react";
import { LogClient } from "@/components/LogClient";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="muted">Loading…</p>
        </main>
      }
    >
      <LogClient />
    </Suspense>
  );
}
