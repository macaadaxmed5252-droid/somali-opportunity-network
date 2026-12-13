import { useEffect, useState } from "react";
import { Card, Spinner } from "../components/ui";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { importPublicModule } from "../lib/publicModule.js";

// Live view of the shared store and the official runtime, for the internal reference page.
// The browser tests (scripts/check-state.mjs) read these values.
export function IntegrationCheck() {
  const { snapshot, status, error } = useOpportunityStore();
  const [runtime, setRuntime] = useState({ status: "loading" });

  useEffect(() => {
    importPublicModule("/runtime/index.js")
      .then((module) => setRuntime({ status: "loaded", exports: Object.keys(module).sort().join(", ") }))
      .catch((err) => setRuntime({ status: "error", message: String(err) }));
  }, []);

  return (
    <section aria-labelledby="integration" className="border-t border-line py-10">
      <h2 id="integration" className="text-2xl">
        Integration check
      </h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="text-lg">Shared store</h3>
          {!snapshot && status !== "error" && <Spinner label="Loading store" />}
          {error && <p role="alert">{error}</p>}
          {snapshot && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-ink-muted">Version</dt>
              <dd data-testid="store-version" className="font-mono">
                {snapshot.version}
              </dd>
              <dt className="text-ink-muted">Records</dt>
              <dd data-testid="store-status" className="font-mono">
                {snapshot.records.status} ({snapshot.records.items.length})
              </dd>
              <dt className="text-ink-muted">Saved</dt>
              <dd data-testid="store-saved" className="font-mono">
                {snapshot.saved.ids.join(", ") || "none"}
              </dd>
            </dl>
          )}
        </Card>
        <Card>
          <h3 className="text-lg">Official runtime</h3>
          <p data-testid="runtime-status" className="mt-2 text-sm">
            {runtime.status}
          </p>
          {runtime.exports && <p className="text-xs text-ink-muted">Exports: {runtime.exports}</p>}
          {runtime.message && <p role="alert">{runtime.message}</p>}
        </Card>
      </div>
    </section>
  );
}
