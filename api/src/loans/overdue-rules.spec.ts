import assert from 'node:assert/strict';
import { test } from 'node:test';
import Decimal from 'decimal.js';
import { computeLateFee, daysOverdue, defaultCutoff, isPastDue, lateFeeApplies } from './overdue-rules.js';

const day = (n: number) => new Date(Date.UTC(2027, 0, n, 15, 30)); // time of day must not matter
const due = day(10);

test('due today is still on time; the next day is overdue', () => {
  assert.equal(isPastDue(due, day(10)), false);
  assert.equal(isPastDue(due, day(11)), true);
  assert.equal(daysOverdue(due, day(14)), 4);
  assert.equal(daysOverdue(due, day(5)), 0); // not due yet is never negative
});

test('grace period of 3 days: fee starts on day 4', () => {
  assert.equal(lateFeeApplies(due, 3, day(13)), false);
  assert.equal(lateFeeApplies(due, 3, day(14)), true);
  assert.equal(lateFeeApplies(due, 0, day(11)), true); // no grace: fee from day 1
});

test('late fee: fixed and percentage, rounded to cents', () => {
  assert.equal(computeLateFee('FIXED', 5, 0, new Decimal(100)).toFixed(2), '5.00');
  assert.equal(computeLateFee('PERCENTAGE', 0, 5, new Decimal(100)).toFixed(2), '5.00');
  assert.equal(computeLateFee('PERCENTAGE', 0, 2.5, new Decimal('33.33')).toFixed(2), '0.83');
});

test('default cutoff: 30 days, or off when 0', () => {
  assert.equal(defaultCutoff(day(31), 30)!.toISOString().slice(0, 10), '2027-01-01');
  assert.equal(defaultCutoff(day(31), 0), null);
});
