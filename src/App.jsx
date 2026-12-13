import { useEffect, useState } from "react";
import { useSpikeStore } from "./hooks/useSpikeStore.js";
import { importPublicModule } from "./lib/publicModule.js";

// T1 integration spike page. Replaced by the real layout and routes from T2 onward.
export default function App() {
  const { store, state, error } = useSpikeStore();
  const [runtime, setRuntime] = useState({ status: "loading" });

  useEffect(() => {
    importPublicModule("/runtime/index.js")
      .then((module) => setRuntime({ status: "loaded", exports: Object.keys(module).sort().join(", ") }))
      .catch((err) => setRuntime({ status: "error", message: String(err) }));
  }, []);

  return (
    <main className="mx-auto max-w-2xl p-8 font-sans text-gray-900">
      <h1 className="text-2xl font-semibold">Somali Opportunity Network</h1>
      <p className="mt-1 text-sm text-gray-600">T1 integration spike, not the product UI.</p>

      <section className="mt-6 rounded border border-gray-300 p-4" aria-labelledby="store-heading">
        <h2 id="store-heading" className="font-medium">
          Shared store (public/core/spike-store.js)
        </h2>
        {error && <p role="alert">Store failed to load: {String(error)}</p>}
        {!store && !error && <p>Loading store…</p>}
        {store && (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt>Instance id</dt>
            <dd data-testid="store-id">{store.id}</dd>
            <dt>Count</dt>
            <dd data-testid="store-count">{state?.count}</dd>
          </dl>
        )}
        <button
          type="button"
          className="mt-3 rounded border border-gray-400 px-3 py-1"
          disabled={!store}
          onClick={() => store.increment()}
        >
          + Add one
        </button>
      </section>

      <section className="mt-6 rounded border border-gray-300 p-4" aria-labelledby="runtime-heading">
        <h2 id="runtime-heading" className="font-medium">
          Official runtime (public/runtime/index.js)
        </h2>
        <p data-testid="runtime-status">{runtime.status}</p>
        {runtime.exports && <p className="text-sm">Exports: {runtime.exports}</p>}
        {runtime.message && <p role="alert">{runtime.message}</p>}
      </section>
    </main>
  );
}
