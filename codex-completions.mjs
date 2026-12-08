// Read-only fallback for desktop chats that have not loaded the notify setting.
// Only newly appended task_complete records from human-facing local chats count.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MAX_LINE = 4 * 1024 * 1024;
export class CompletionTail {
  constructor(file, onEvent, {existing = false, since = Date.now(), onLifecycle = () => {}} = {}) {
    this.file = file; this.onEvent = onEvent; this.since = since;
    this.onLifecycle = onLifecycle;
    this.offset = 0; this.pending = Buffer.alloc(0); this.dropping = false; this.meta = null;
    if (existing) {
      const fd = fs.openSync(file, 'r');
      try {
        const size = fs.fstatSync(fd).size, first = Buffer.alloc(Math.min(size, MAX_LINE));
        const count = fs.readSync(fd, first, 0, first.length, 0), end = first.subarray(0, count).indexOf(10);
        if (end >= 0) this.line(first.subarray(0, end));
        this.offset = size;
        // Ignore an unfinished historical record as well.
        if (size) { const last = Buffer.alloc(1); fs.readSync(fd, last, 0, 1, size - 1); this.dropping = last[0] !== 10; }
      } finally { fs.closeSync(fd); }
    }
  }
  line(bytes) {
    let row; try { row = JSON.parse(bytes.toString('utf8')); } catch { return; }
    const p = row.payload;
    if (row.type === 'session_meta') { this.meta = p; return; }
    if (!this.meta || !['cli', 'vscode'].includes(this.meta.source) || typeof this.meta.id !== 'string') return;
    if (row.type !== 'event_msg' || !['task_started', 'task_complete', 'turn_aborted'].includes(p?.type) || typeof p.turn_id !== 'string') return;
    const time = Date.parse(row.timestamp);
    if (!Number.isFinite(time) || time < this.since || time > Date.now() + 60000) return;
    const id = crypto.createHash('sha256').update(JSON.stringify([this.meta.id, p.turn_id])).digest('hex');
    this.onLifecycle({type: p.type, id, at: time});
    if (p.type === 'task_complete') this.onEvent({id, createdAt: time, test: false});
  }
  read() {
    const fd = fs.openSync(this.file, 'r');
    try {
      const size = fs.fstatSync(fd).size;
      if (size < this.offset) { this.offset = 0; this.pending = Buffer.alloc(0); this.meta = null; this.dropping = false; }
      // Bound each scan so a large append cannot block dashboard monitoring.
      const end = Math.min(size, this.offset + MAX_LINE);
      while (this.offset < end) {
        const chunk = Buffer.alloc(Math.min(256 * 1024, end - this.offset));
        const n = fs.readSync(fd, chunk, 0, chunk.length, this.offset); if (!n) break;
        this.offset += n;
        const data = Buffer.concat([this.pending, chunk.subarray(0, n)]); let start = 0, nl;
        while ((nl = data.indexOf(10, start)) >= 0) {
          if (!this.dropping && nl - start <= MAX_LINE) this.line(data.subarray(start, nl));
          this.dropping = false; start = nl + 1;
        }
        this.pending = data.subarray(start);
        if (this.pending.length > MAX_LINE) { this.pending = Buffer.alloc(0); this.dropping = true; }
      }
      return this.offset < size;
    } finally { fs.closeSync(fd); }
  }
}

export function watchCodexCompletions(directory, inbox, onLifecycle = () => {}) {
  const since = Date.now(), tails = new Map();
  let error = null, lastDetectedAt = null, lastDiscovery = 0, closed = false;
  const emit = event => {
    const file = path.join(inbox, event.id + '.json'), tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(event), {mode: 0o600}); fs.renameSync(tmp, file);
    lastDetectedAt = Date.now();
  };
  function add(file, existing) {
    if (tails.has(file) || !file.endsWith('.jsonl') || !fs.lstatSync(file).isFile()) return;
    tails.set(file, new CompletionTail(file, emit, {existing, since, onLifecycle}));
  }
  function discover(dir, existing) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) discover(file, existing); else if (entry.isFile()) add(file, existing);
    }
  }
  try { discover(directory, true); lastDiscovery = Date.now(); }
  catch (e) { error = e.code || 'scan-unavailable'; }
  return {
    scan() {
      if (closed) return;
      error = null;
      // Native FSEvents is unavailable in some desktop environments. Checking
      // file sizes reads no history; a directory walk only discovers new chats.
      if (Date.now() - lastDiscovery >= 5000) {
        try { discover(directory, false); lastDiscovery = Date.now(); }
        catch (e) { error = e.code || 'scan-error'; }
      }
      for (const [file, tail] of tails) {
        try { if (fs.statSync(file).size !== tail.offset) tail.read(); }
        catch (e) { if (e.code === 'ENOENT') tails.delete(file); else error = e.code || 'read-error'; }
      }
    },
    status: () => ({available: !closed && !error, mode: 'incremental-poll', error, lastDetectedAt}),
    close: () => { closed = true; },
  };
}
