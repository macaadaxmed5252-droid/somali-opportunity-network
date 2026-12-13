import { useEffect, useState } from "react";
import { Card, NavBar, Spinner } from "./components/ui";
import { DesignSystemPreview } from "./design-system/DesignSystemPreview.jsx";
import { useSpikeStore } from "./hooks/useSpikeStore.js";
import { importPublicModule } from "./lib/publicModule.js";

// Until T6 adds the router and real pages, the app shows the design-system reference sheet
// (T2) and the T1 integration check, which stays until the real store replaces it in T5.

const previewLinks = [
  { href: "#logo", label: "Logo" },
  { href: "#colour", label: "Colour" },
  { href: "#type", label: "Type" },
  { href: "#components", label: "Components" },
  { href: "#integration", label: "Integration" },
];

function IntegrationCheck() {
  const { store, state, error } = useSpikeStore();
  const [runtime, setRuntime] = useState({ status: "loading" });

  useEffect(() => {
    importPublicModule("/runtime/index.js")
      .then((module) => setRuntime({ status: "loaded", exports: Object.keys(module).sort().join(", ") }))
      .catch((err) => setRuntime({ status: "error", message: String(err) }));
  }, []);

  return (
    <section aria-labelledby="integration" className="border-t border-line py-10">
      <h2 id="integration" className="text-2xl">
        Integration check (T1)
      </h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="text-lg">Shared store</h3>
          {error && <p role="alert">Store failed to load: {String(error)}</p>}
          {!store && !error && <Spinner label="Loading store" />}
          {store && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-ink-muted">Instance id</dt>
              <dd data-testid="store-id" className="font-mono">
                {store.id}
              </dd>
              <dt className="text-ink-muted">Count</dt>
              <dd data-testid="store-count" className="font-mono">
                {state?.count}
              </dd>
            </dl>
          )}
          <button
            type="button"
            className="mt-3 rounded-md border border-line-strong px-3 py-1 text-sm text-ink-strong hover:bg-sunken"
            disabled={!store}
            onClick={() => store.increment()}
          >
            + Add one
          </button>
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

export default function App() {
  return (
    <>
      <NavBar links={previewLinks} />
      <main id="main">
        <DesignSystemPreview />
        <div className="mx-auto max-w-content px-4 md:px-6">
          <IntegrationCheck />
        </div>
      </main>
    </>
  );
}
