import { useEffect, useState } from 'react';
import { healthResponseSchema, type HealthResponse } from '@relay/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setHealth(healthResponseSchema.parse(data));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to reach API');
      });
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
        Phase 0 Ready
      </span>
      <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">Relay</h1>
      <p className="mt-2 text-slate-600">
        Distributed File Storage &amp; Media Processing Platform
      </p>

      <div className="mt-8 w-full rounded-xl border border-slate-200 bg-white p-5 text-left text-sm shadow-sm">
        <div className="flex items-center justify-between">
          <span className="font-medium text-slate-800">API Health Check</span>
          {health ? (
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
              {health.status.toUpperCase()}
            </span>
          ) : error ? (
            <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
              OFFLINE
            </span>
          ) : (
            <span className="text-xs text-slate-500">Checking...</span>
          )}
        </div>
        {health && (
          <p className="mt-2 font-mono text-xs text-slate-500">
            service={health.service} · {health.timestamp}
          </p>
        )}
        {error && <p className="mt-2 font-mono text-xs text-rose-600">{error}</p>}
      </div>
    </main>
  );
}
