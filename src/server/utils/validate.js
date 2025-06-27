import { badRequest } from './errors.js';

/**
 * Require a non-empty trimmed string within length bounds.
 * @param {unknown} value
 * @param {string} field
 * @param {{ min?: number, max?: number }} [opts]
 */
export function requireString(value, field, { min = 1, max = 200 } = {}) {
  if (typeof value !== 'string') {
    throw badRequest(`${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw badRequest(`${field} must be between ${min} and ${max} characters`);
  }
  return trimmed;
}

/**
 * Validate an optional string with a max length.
 * @param {unknown} value
 * @param {string} field
 * @param {number} [max]
 */
export function optionalString(value, field, max = 2000) {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value !== 'string') {
    throw badRequest(`${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw badRequest(`${field} must not exceed ${max} characters`);
  }
  return trimmed;
}

/**
 * Validate an email address string.
 * @param {unknown} value
 */
export function requireEmail(value) {
  const email = requireString(value, 'email', { min: 5, max: 160 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw badRequest('Invalid email address');
  }
  return email;
}

/**
 * Validate that a value belongs to an allowed set.
 * @template T
 * @param {unknown} value
 * @param {string} field
 * @param {readonly T[]} allowed
 * @returns {T}
 */
export function requireEnum(value, field, allowed) {
  if (!allowed.includes(value)) {
    throw badRequest(`${field} must be one of: ${allowed.join(', ')}`);
  }
  return /** @type {T} */ (value);
}

/**
 * Validate a finite non-negative number within bounds.
 * @param {unknown} value
 * @param {string} field
 * @param {{ min?: number, max?: number }} [opts]
 */
export function requireNumber(value, field, { min = 0, max = 10000 } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw badRequest(`${field} must be a valid number`);
  }
  if (value < min || value > max) {
    throw badRequest(`${field} must be between ${min} and ${max}`);
  }
  return value;
}
