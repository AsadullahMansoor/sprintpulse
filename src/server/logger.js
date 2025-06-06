const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100
};

/**
 * Create a structured JSON/console logger bounded by level.
 * @param {string} [level='info']
 */
export function createLogger(level = 'info') {
  const threshold = LEVELS[level] ?? LEVELS.info;

  function emit(lvl, message, meta = {}) {
    if ((LEVELS[lvl] ?? LEVELS.info) < threshold) {
      return;
    }
    const record = {
      ts: new Date().toISOString(),
      level: lvl,
      msg: message,
      ...meta
    };
    const stream = lvl === 'error' || lvl === 'warn' ? process.stderr : process.stdout;
    stream.write(`${JSON.stringify(record)}\n`);
  }

  return {
    debug: (msg, meta) => emit('debug', msg, meta),
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, meta) => emit('error', msg, meta)
  };
}
