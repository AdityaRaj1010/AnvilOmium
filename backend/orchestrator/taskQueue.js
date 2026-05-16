const EventEmitter = require("events");
const logger = require("../utils/logger");

class TaskQueue extends EventEmitter {
  constructor() {
    super();
    this._queues    = {};   // jobType → [{ id, data, attempts, runAt, status }]
    this._handlers  = {};   // jobType → async fn
    this._timers    = {};   // jobType → NodeJS.Timer
    this._running   = new Set();
    this._jobCounter = 0;
  }

  /**
   * Register a processor for a job type.
   *
   * @param {string} jobType
   * @param {function} handler - async (job: { id, data }) => result
   * @param {{ concurrency?: number, pollInterval?: number }} [opts]
   */
  process(jobType, handler, opts = {}) {
    const { concurrency = 1, pollInterval = 2000 } = opts;
    this._handlers[jobType]  = handler;
    this._queues[jobType]    = this._queues[jobType] || [];

    if (this._timers[jobType]) clearInterval(this._timers[jobType]);

    this._timers[jobType] = setInterval(() => {
      this._tick(jobType, concurrency);
    }, pollInterval);

    logger.debug(`[TaskQueue] Processing registered for "${jobType}" (concurrency=${concurrency})`);
    return this;
  }

  /**
   * Add a job to the queue.
   *
   * @param {string} jobType
   * @param {object} data
   * @param {{ delay?: number, maxAttempts?: number }} [opts]
   * @returns {{ id: string }}
   */
  enqueue(jobType, data, opts = {}) {
    const { delay = 0, maxAttempts = 3 } = opts;

    if (!this._queues[jobType]) this._queues[jobType] = [];

    const job = {
      id:          `job_${++this._jobCounter}_${Date.now()}`,
      type:        jobType,
      data,
      attempts:    0,
      maxAttempts,
      runAt:       Date.now() + delay,
      status:      "PENDING",
      createdAt:   new Date().toISOString(),
    };

    this._queues[jobType].push(job);
    logger.debug(`[TaskQueue] Enqueued "${jobType}" job ${job.id}`, { delay });
    this.emit("enqueued", job);
    return job;
  }

  /** Internal poll tick */
  async _tick(jobType, concurrency) {
    const handler = this._handlers[jobType];
    const queue   = this._queues[jobType] || [];

    const runningCount = [...this._running].filter((id) => id.startsWith(jobType)).length;
    if (runningCount >= concurrency) return;

    const now = Date.now();
    const job = queue.find((j) => j.status === "PENDING" && j.runAt <= now);
    if (!job) return;

    job.status = "RUNNING";
    this._running.add(`${jobType}_${job.id}`);

    try {
      logger.info(`[TaskQueue] Running "${jobType}" job ${job.id} (attempt ${job.attempts + 1})`);
      job.attempts++;
      const result = await handler(job);
      job.status = "COMPLETED";
      job.result = result;
      job.completedAt = new Date().toISOString();
      this.emit("completed", job);
      logger.info(`[TaskQueue] Completed "${jobType}" job ${job.id}`);
    } catch (err) {
      logger.error(`[TaskQueue] Failed "${jobType}" job ${job.id}: ${err.message}`);
      if (job.attempts < job.maxAttempts) {
        job.status = "PENDING";
        job.runAt  = Date.now() + Math.pow(2, job.attempts) * 5000; // Exponential backoff
        this.emit("retry", job);
      } else {
        job.status = "FAILED";
        job.error  = err.message;
        this.emit("failed", job);
      }
    } finally {
      this._running.delete(`${jobType}_${job.id}`);
    }
  }

  /** Return queue stats for a job type. */
  stats(jobType) {
    const jobs = this._queues[jobType] || [];
    return {
      total:     jobs.length,
      pending:   jobs.filter((j) => j.status === "PENDING").length,
      running:   jobs.filter((j) => j.status === "RUNNING").length,
      completed: jobs.filter((j) => j.status === "COMPLETED").length,
      failed:    jobs.filter((j) => j.status === "FAILED").length,
    };
  }

  /** Remove completed jobs older than `maxAge` ms. */
  gc(jobType, maxAgeMs = 3600000) {
    if (!this._queues[jobType]) return;
    const cutoff = Date.now() - maxAgeMs;
    this._queues[jobType] = this._queues[jobType].filter(
      (j) => j.status !== "COMPLETED" || new Date(j.completedAt).getTime() > cutoff
    );
  }

  /** Gracefully stop all processors. */
  shutdown() {
    for (const timer of Object.values(this._timers)) clearInterval(timer);
    logger.info("[TaskQueue] Shutdown complete");
  }
}

// Export a singleton instance
const queue = new TaskQueue();

// Run GC every hour
setInterval(() => {
  Object.keys(queue._queues).forEach((type) => queue.gc(type));
}, 3600000);

module.exports = queue;