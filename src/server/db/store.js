import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export const SCHEMA_VERSION = 1;

/**
 * Create an empty initial database structure.
 */
export function createEmptyState() {
  return {
    version: SCHEMA_VERSION,
    users: [],
    projects: [],
    sprints: [],
    tasks: [],
    comments: [],
    timeLogs: [],
    activities: []
  };
}

/**
 * Normalize and migrate persisted state to the current schema version.
 * @param {Record<string, unknown>} raw
 */
function normalizeState(raw) {
  const base = createEmptyState();
  return {
    version: SCHEMA_VERSION,
    users: Array.isArray(raw?.users) ? raw.users : base.users,
    projects: Array.isArray(raw?.projects) ? raw.projects : base.projects,
    sprints: Array.isArray(raw?.sprints) ? raw.sprints : base.sprints,
    tasks: Array.isArray(raw?.tasks) ? raw.tasks : base.tasks,
    comments: Array.isArray(raw?.comments) ? raw.comments : base.comments,
    timeLogs: Array.isArray(raw?.timeLogs) ? raw.timeLogs : base.timeLogs,
    activities: Array.isArray(raw?.activities) ? raw.activities : base.activities
  };
}

/**
 * File-backed JSON store with serialized mutations and atomic temp-file writes.
 */
export class JsonStore {
  /**
   * @param {string} filePath
   */
  constructor(filePath) {
    this.filePath = filePath;
    this.state = null;
    this.writeQueue = Promise.resolve();
  }

  /**
   * Load existing database from disk or initialize a fresh store.
   */
  async init() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const content = await fs.readFile(this.filePath, 'utf8');
      this.state = normalizeState(JSON.parse(content));
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        throw err;
      }
      this.state = createEmptyState();
      await this.#persist(this.state);
    }
    return this.state;
  }

  /**
   * Return the current in-memory state snapshot (initializing lazily if needed).
   */
  async getState() {
    if (!this.state) {
      await this.init();
    }
    return this.state;
  }

  /**
   * Serialize an atomic read-modify-write transaction.
   * @template T
   * @param {(draft: ReturnType<typeof createEmptyState>) => Promise<T> | T} mutator
   * @returns {Promise<T>}
   */
  async transaction(mutator) {
    const run = this.writeQueue.then(async () => {
      const current = await this.getState();
      const draft = structuredClone(current);
      const result = await mutator(draft);
      await this.#persist(draft);
      this.state = draft;
      return result;
    });

    // Keep queue alive even if a transaction rejects
    this.writeQueue = run.catch(() => {});
    return run;
  }

  /**
   * Reset store contents completely.
   * @param {ReturnType<typeof createEmptyState>} [nextState]
   */
  async reset(nextState = createEmptyState()) {
    return this.transaction((draft) => {
      const normalized = normalizeState(nextState);
      Object.assign(draft, normalized);
    });
  }

  async #persist(data) {
    const dir = path.dirname(this.filePath);
    const tmpPath = path.join(dir, `.${path.basename(this.filePath)}.${crypto.randomBytes(4).toString('hex')}.tmp`);
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, this.filePath);
  }
}
