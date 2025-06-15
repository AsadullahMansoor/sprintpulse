import crypto from 'node:crypto';

/**
 * Generate a URL-safe prefixed unique ID.
 * @param {string} prefix
 */
export function createId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

/**
 * Return the current ISO-8601 timestamp.
 */
export function nowIso() {
  return new Date().toISOString();
}
