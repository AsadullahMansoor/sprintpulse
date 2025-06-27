import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/server/auth/crypto.js';
import { signSessionToken, verifySessionToken } from '../src/server/auth/session.js';

test('hashPassword and verifyPassword validate matching credentials', () => {
  const hash = hashPassword('super-secret-pass');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('super-secret-pass', hash), true);
  assert.equal(verifyPassword('wrong-pass', hash), false);
  assert.equal(verifyPassword('super-secret-pass', 'malformed'), false);
});

test('signSessionToken and verifySessionToken reject tampered or expired tokens', () => {
  const secret = 'test-secret-key';
  const valid = signSessionToken({ userId: 'usr_123', exp: Date.now() + 60_000 }, secret);
  const verified = verifySessionToken(valid, secret);
  assert.equal(verified?.userId, 'usr_123');

  const tampered = `${valid.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered, secret), null);

  const expired = signSessionToken({ userId: 'usr_123', exp: Date.now() - 1000 }, secret);
  assert.equal(verifySessionToken(expired, secret), null);
});
