import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MockPaymentProvider } from './mock-payment.provider.js';
import { signPayload, verifySignature } from './webhook-signature.js';

const secret = 'test-secret-1234567890';
const body = Buffer.from(JSON.stringify({ reference: 'TXN-1' }));

test('a correct signature verifies; any tampering does not', () => {
  const sig = signPayload(body, secret);
  assert.equal(verifySignature(body, sig, secret), true);
  assert.equal(verifySignature(Buffer.from('{"reference":"TXN-2"}'), sig, secret), false); // body changed
  assert.equal(verifySignature(body, sig, 'another-secret-0987654321'), false); // wrong secret
  assert.equal(verifySignature(body, undefined, secret), false); // missing
  assert.equal(verifySignature(body, 'abc', secret), false); // wrong length: must not throw
});

test('mock provider: pending at first, then success; 0000 is declined', async () => {
  const p = new MockPaymentProvider(secret);
  const base = { reference: 'TXN-1', providerRef: 'mock_TXN-1', amount: '50.00' };
  assert.deepEqual(await p.verify({ ...base, createdAt: new Date(), metadata: { phone: '+265991234567' } }), { status: 'PENDING' });
  const old = new Date(Date.now() - 10_000);
  assert.deepEqual(await p.verify({ ...base, createdAt: old, metadata: { phone: '+265991234567' } }), { status: 'SUCCESS', amount: '50.00' });
  assert.equal((await p.verify({ ...base, createdAt: old, metadata: { phone: '+265990000000' } })).status, 'FAILED');
});

test('mock webhook: rejects a bad signature, accepts a good one', () => {
  const p = new MockPaymentProvider(secret);
  assert.throws(() => p.parseWebhook(body, { 'x-signature': 'nope' }));
  assert.deepEqual(p.parseWebhook(body, { 'x-signature': signPayload(body, secret) }), { reference: 'TXN-1' });
});
