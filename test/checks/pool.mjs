// Work spread over the processor: a list of jobs, each for the next worker that is free.

import { availableParallelism, freemem } from 'node:os';
import { Worker } from 'node:worker_threads';

const MEMORY = 400e6; // bytes: what a worker takes with the largest rings

/** How many workers this computer is served by, as it is now. Two threads share a core and add little to it, and whoever works here wants some too. */
export const workersHere = () => Math.max(1, Math.min(Math.floor(availableParallelism() / 2), Math.floor(freemem() / MEMORY)));

/**
 * Does every job and gives the answers in the order of the jobs.
 * @param {string} module the address of a module whose `prepare(data)` gives the function that does one job
 * @param {unknown} data what `prepare` gets, once in every worker
 * @param {unknown[]} jobs
 * @param {{ workers?: number, onAnswer?: (done: number) => void }} [options]
 */
export function inParallel(module, data, jobs, { workers = workersHere(), onAnswer = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const answers = new Array(jobs.length);
    let [next, done] = [0, 0];
    if (!jobs.length) return resolve(answers);
    const team = Array.from({ length: Math.min(workers, jobs.length) }, () => new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { module, data } }));
    const end = (settle, value) => { for (const worker of team) worker.terminate(); settle(value); };
    const give = (worker) => { if (next < jobs.length) { worker.postMessage({ at: next, job: jobs[next] }); next += 1; } };
    for (const worker of team) {
      worker.once('error', (error) => end(reject, error));
      worker.on('message', ({ ready, at, answer }) => {
        if (!ready) {
          answers[at] = answer;
          done += 1;
          onAnswer(done);
          if (done === jobs.length) return end(resolve, answers);
        }
        give(worker);
      });
    }
  });
}
