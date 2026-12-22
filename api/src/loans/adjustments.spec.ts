import assert from 'node:assert/strict';
import { test } from 'node:test';
import Decimal from 'decimal.js';
import { applyWaiver } from './adjustments.js';

const row = (base: number, penalty: number, penaltyPaid: number, paid: number) => ({
  baseAmountDue: new Decimal(base), penaltyAmount: new Decimal(penalty), penaltyPaid: new Decimal(penaltyPaid), amountPaid: new Decimal(paid),
});

test('waive the whole unpaid fee', () => {
  const r = applyWaiver(row(100, 10, 0, 0));
  assert.ok(r.ok);
  assert.deepEqual([r.waive, r.newPenalty, r.amountDue, r.left].map((x) => x.toFixed(2)), ['10.00', '0.00', '100.00', '100.00']);
  assert.equal(r.paidNow, false);
});

test('waive part of the fee', () => {
  const r = applyWaiver(row(100, 10, 0, 0), new Decimal(4));
  assert.ok(r.ok);
  assert.deepEqual([r.newPenalty, r.amountDue].map((x) => x.toFixed(2)), ['6.00', '106.00']);
});

test('waiving the last unpaid amount completes the installment', () => {
  // base 100 fully paid, fee 10 of which 4 paid: owes 6. Waiving 6 leaves nothing due.
  const r = applyWaiver(row(100, 10, 4, 104));
  assert.ok(r.ok);
  assert.equal(r.newPenalty.toFixed(2), '4.00');
  assert.equal(r.left.toFixed(2), '0.00');
  assert.equal(r.paidNow, true);
});

test('cannot waive more than is unpaid, nothing, or a fee that was already paid', () => {
  assert.equal(applyWaiver(row(100, 10, 4, 104), new Decimal(7)).ok, false); // only 6 unpaid
  assert.equal(applyWaiver(row(100, 0, 0, 0)).ok, false); // no fee at all
  assert.equal(applyWaiver(row(100, 10, 10, 110)).ok, false); // fee already paid
  assert.equal(applyWaiver(row(100, 10, 0, 0), new Decimal(0)).ok, false); // zero
});
