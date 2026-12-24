import { describe, expect, it } from 'vitest';
import { createWorkerRuntime } from '../index.js';

describe('relay-worker graceful drain', () => {
  it('waits for in-flight jobs to finish before drain resolves', async () => {
    const runtime = createWorkerRuntime();
    let completed = false;

    const job = new Promise<void>((resolve) => {
      setTimeout(() => {
        completed = true;
        resolve();
      }, 30);
    });

    runtime.trackJob(job);
    expect(runtime.inFlightCount()).toBe(1);

    await runtime.drain(1000);
    expect(runtime.isShuttingDown()).toBe(true);
    expect(completed).toBe(true);
    expect(runtime.inFlightCount()).toBe(0);
  });
});
