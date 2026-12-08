// Account quota changes are an estimate, never per-task billing.
export function estimateTaskUsage(before, after, {startedAt, endedAt, overlap = false}) {
  const unavailable = reason => ({available: false, reason});
  if (overlap) return unavailable('overlap');
  if (!before?.available || !after?.available) return unavailable('missing_snapshot');
  if (![startedAt, endedAt, before.checkedAt, after.checkedAt, before.usedPercent, after.usedPercent].every(Number.isFinite)) return unavailable('missing_snapshot');
  // A baseline collected after the task finished cannot measure that task.
  if (before.checkedAt < startedAt || before.checkedAt > startedAt + 10000 || before.checkedAt >= endedAt) return unavailable('late_baseline');
  if (after.checkedAt < endedAt || after.checkedAt > endedAt + 30000) return unavailable('late_snapshot');
  if (!Number.isFinite(before.resetsAt) || before.resetsAt !== after.resetsAt || after.usedPercent < before.usedPercent || after.checkedAt >= after.resetsAt * 1000) return unavailable('reset');
  const percentagePoints = Math.round((after.usedPercent - before.usedPercent) * 10) / 10;
  return {available: true, estimated: true, percentagePoints, reason: percentagePoints === 0 ? 'no_change' : 'measured'};
}

export class TaskUsageTracker {
  constructor(readUsage) { this.readUsage = readUsage; this.jobs = new Map(); }
  lifecycle(event) {
    if (event.type === 'task_started') {
      if (this.jobs.has(event.id)) return;
      // Bound memory if a log loses an end event. An unknown old job is not
      // silently forgotten for attribution: mark the new job as overlapping.
      const overlap = this.jobs.size > 0;
      for (const job of this.jobs.values()) job.overlap = true;
      if (this.jobs.size >= 100) this.jobs.delete(this.jobs.keys().next().value);
      const job = {startedAt: event.at, endedAt: null, overlap};
      job.before = Promise.resolve().then(() => this.readUsage()).catch(() => ({available: false}));
      this.jobs.set(event.id, job);
    } else if (event.type === 'turn_aborted') {
      this.jobs.delete(event.id);
    } else if (event.type === 'task_complete') {
      const job = this.jobs.get(event.id); if (job) job.endedAt = event.at;
    }
  }
  async finish(event, after) {
    if (event.test) return {available: false, reason: 'test'};
    const job = this.jobs.get(event.id);
    if (!job) return {available: false, reason: 'missing_start'};
    try {
      const before = await job.before;
      return estimateTaskUsage(before, after, {...job, endedAt: job.endedAt ?? event.createdAt});
    } finally { this.jobs.delete(event.id); }
  }
}
