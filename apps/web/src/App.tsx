import { useCallback, useEffect, useState } from 'react';
import {
  API_PREFIX,
  healthResponseSchema,
  readyResponseSchema,
  type HealthResponse,
  type ReadyResponse,
} from '@relay/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface HealthProbeState {
  health: HealthResponse | null;
  ready: ReadyResponse | null;
  instanceHeader: string | null;
  edgeHeader: string | null;
  error: string | null;
  loading: boolean;
}

export function App() {
  const [state, setState] = useState<HealthProbeState>({
    health: null,
    ready: null,
    instanceHeader: null,
    edgeHeader: null,
    error: null,
    loading: true,
  });

  const checkApi = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const [healthRes, readyRes] = await Promise.all([
        fetch(`${API_URL}${API_PREFIX}/health`),
        fetch(`${API_URL}${API_PREFIX}/ready`),
      ]);

      if (!healthRes.ok) {
        throw new Error(`Health HTTP ${healthRes.status}`);
      }

      const healthData = healthResponseSchema.parse(await healthRes.json());
      const readyData = readyRes.ok ? readyResponseSchema.parse(await readyRes.json()) : null;

      setState({
        health: healthData,
        ready: readyData,
        instanceHeader: healthRes.headers.get('x-relay-instance') ?? healthData.instance,
        edgeHeader: healthRes.headers.get('x-relay-edge-node'),
        error: null,
        loading: false,
      });
    } catch (err: unknown) {
      setState({
        health: null,
        ready: null,
        instanceHeader: null,
        edgeHeader: null,
        error: err instanceof Error ? err.message : 'Unable to reach API',
        loading: false,
      });
    }
  }, []);

  useEffect(() => {
    void checkApi();
  }, [checkApi]);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
        Phase 1 · Walking Skeleton
      </span>
      <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">Relay</h1>
      <p className="mt-2 text-slate-600">
        Distributed File Storage &amp; Media Processing Platform
      </p>

      <div className="mt-8 w-full rounded-xl border border-slate-200 bg-white p-5 text-left text-sm shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-medium text-slate-800">API Health &amp; Readiness</span>
            <p className="font-mono text-xs text-slate-500">
              {API_URL}
              {API_PREFIX}/health
            </p>
          </div>
          <div className="flex items-center gap-2">
            {state.health ? (
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                {state.health.status.toUpperCase()}
              </span>
            ) : state.error ? (
              <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                OFFLINE
              </span>
            ) : (
              <span className="text-xs text-slate-500">Checking...</span>
            )}
            <button
              type="button"
              onClick={() => void checkApi()}
              disabled={state.loading}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {state.loading ? 'Pinging...' : 'Ping'}
            </button>
          </div>
        </div>

        {state.health && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 font-mono text-xs text-slate-600">
            <div className="flex justify-between">
              <span className="text-slate-500">X-Relay-Instance</span>
              <span className="font-semibold text-slate-900">{state.instanceHeader}</span>
            </div>
            {state.edgeHeader && (
              <div className="flex justify-between">
                <span className="text-slate-500">X-Relay-Edge-Node</span>
                <span className="font-semibold text-slate-900">{state.edgeHeader}</span>
              </div>
            )}
            {state.ready && (
              <div className="flex flex-wrap gap-2 pt-2">
                {Object.entries(state.ready.checks).map(([name, check]) => (
                  <span
                    key={name}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      check.status === 'ok'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {name}: {check.status} ({check.latencyMs}ms)
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {state.error && <p className="mt-3 font-mono text-xs text-rose-600">{state.error}</p>}
      </div>
    </main>
  );
}
