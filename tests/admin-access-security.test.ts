import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticatorUri,decryptSecret,encryptSecret,randomRecoveryCodes,randomSecret,recoveryHash,verifyTotp} from '../src/lib/admin-access-security.js';

test('authenticator setup follows compatible six-digit TOTP',()=>{
  const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(verifyTotp(secret,'287082',59_000),true);
  assert.equal(verifyTotp(secret,'287083',59_000),false);
  assert.match(authenticatorUri(secret,'owner@example.com'),/^otpauth:\/\/totp\//);
});

test('authenticator secrets are encrypted and recovery codes are one-way',()=>{
  process.env.MFA_ENCRYPTION_KEY='fixture-key-that-is-long-and-private';
  const secret=randomSecret(),encrypted=encryptSecret(secret),codes=randomRecoveryCodes();
  assert.notEqual(encrypted,secret);
  assert.equal(decryptSecret(encrypted),secret);
  assert.equal(codes.length,8);
  assert.equal(new Set(codes).size,8);
  assert.match(recoveryHash(codes[0]),/^[a-f0-9]{64}$/);
  assert.ok(!recoveryHash(codes[0]).includes(codes[0]));
});
