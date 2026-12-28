// One worker of pool.mjs. It has a file of its own, because the module with the work may start a pool itself.

import { parentPort, workerData } from 'node:worker_threads';

const { prepare } = await import(workerData.module);
const work = await prepare(workerData.data);
parentPort.on('message', async ({ at, job }) => parentPort.postMessage({ at, answer: await work(job, at) }));
parentPort.postMessage({ ready: true });
