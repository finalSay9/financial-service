import assert from 'node:assert/strict';
import { test } from 'node:test';
import Decimal from 'decimal.js';
import { dueDateFor, installmentCount, quoteLoan, type LoanTerms } from './loan-calculator.js';
import { allocatePayment } from './payment-allocator.js';

const base: LoanTerms = {
  principal: 1200, interestRate: 10, interestType: 'FLAT', termValue: 12, termUnit: 'MONTHS',
  repaymentFrequency: 'MONTHLY', processingFeeType: 'FIXED', processingFeeAmount: 12, processingFeeRate: 0,
};
const start = new Date(Date.UTC(2027, 0, 15));
const sum = (xs: Decimal[]) => xs.reduce((a, b) => a.plus(b), new Decimal(0));

test('flat: 1200 @10% for 12 months + 12 fee', () => {
  const q = quoteLoan(base, start);
  assert.equal(q.numberOfInstallments, 12);
  assert.equal(q.totalInterest.toFixed(2), '120.00');
  assert.equal(q.totalFees.toFixed(2), '12.00');
  assert.equal(q.totalPayable.toFixed(2), '1332.00');
  assert.equal(q.installments[0].principal.toFixed(2), '100.00');
  assert.equal(q.installments[11].dueDate.toISOString().slice(0, 10), '2028-01-15');
});

test('reducing balance: 1000 @12% for 12 months', () => {
  const q = quoteLoan({ ...base, principal: 1000, interestRate: 12, interestType: 'REDUCING_BALANCE', processingFeeAmount: 0 }, start);
  assert.equal(q.installments[0].total.toFixed(2), '88.85'); // standard annuity payment
  assert.equal(sum(q.installments.map((r) => r.principal)).toFixed(2), '1000.00'); // principal fully repaid
  assert.ok(q.totalInterest.gt(66.1) && q.totalInterest.lt(66.3), `interest ${q.totalInterest}`);
  assert.ok(q.installments[0].interest.gt(q.installments[11].interest)); // interest shrinks as balance falls
});

test('reducing balance with 0% interest is just principal / n', () => {
  const q = quoteLoan({ ...base, principal: 1000, interestRate: 0, interestType: 'REDUCING_BALANCE', termValue: 3, processingFeeAmount: 0 }, start);
  assert.equal(q.totalInterest.toFixed(2), '0.00');
  assert.deepEqual(q.installments.map((r) => r.principal.toFixed(2)), ['333.33', '333.33', '333.34']);
});

test('cents never go missing: parts always sum to the total', () => {
  for (const [p, n] of [[1000, 3], [100, 7], [99.99, 6], [5000.5, 11]] as const) {
    const q = quoteLoan({ ...base, principal: p, interestRate: 0, termValue: n, processingFeeAmount: 0 }, start);
    assert.equal(sum(q.installments.map((r) => r.principal)).toFixed(2), new Decimal(p).toFixed(2));
  }
});

test('percentage processing fee', () => {
  const q = quoteLoan({ ...base, processingFeeType: 'PERCENTAGE', processingFeeRate: 2.5 }, start);
  assert.equal(q.processingFee.toFixed(2), '30.00');
  assert.equal(q.totalFees.toFixed(2), '30.00');
});

test('installment counts for each unit and frequency', () => {
  assert.equal(installmentCount(8, 'WEEKS', 'WEEKLY'), 8);
  assert.equal(installmentCount(8, 'WEEKS', 'BIWEEKLY'), 4);
  assert.equal(installmentCount(3, 'MONTHS', 'MONTHLY'), 3);
  assert.equal(installmentCount(3, 'MONTHS', 'WEEKLY'), 13);
  assert.equal(installmentCount(1, 'WEEKS', 'MONTHLY'), 1); // never zero
});

test('monthly dates clamp to month end', () => {
  const jan31 = new Date(Date.UTC(2027, 0, 31));
  assert.equal(dueDateFor(jan31, 'MONTHLY', 1).toISOString().slice(0, 10), '2027-02-28');
  assert.equal(dueDateFor(jan31, 'MONTHLY', 2).toISOString().slice(0, 10), '2027-03-31');
  assert.equal(dueDateFor(new Date(Date.UTC(2027, 0, 1)), 'WEEKLY', 2).toISOString().slice(0, 10), '2027-01-15');
});

const owed = (n: number, p: number, i: number, f = 0, pen = 0) => ({
  id: `i${n}`, installmentNumber: n, principal: new Decimal(p), interest: new Decimal(i), fee: new Decimal(f), penalty: new Decimal(pen),
});

test('allocation: penalty, fee, interest, then principal', () => {
  const { allocations } = allocatePayment(25, [owed(1, 100, 10, 5, 8)]);
  const a = allocations[0];
  assert.deepEqual([a.penalty, a.fee, a.interest, a.principal].map((x) => x.toFixed(2)), ['8.00', '5.00', '10.00', '2.00']);
  assert.equal(a.fullyPaid, false);
});

test('allocation: oldest installment first, spills into the next', () => {
  const { allocations, unallocated } = allocatePayment(150, [owed(2, 100, 10), owed(1, 100, 10)]);
  assert.deepEqual(allocations.map((a) => a.installmentNumber), [1, 2]);
  assert.equal(allocations[0].fullyPaid, true);
  assert.equal(allocations[1].total.toFixed(2), '40.00');
  assert.equal(unallocated.toFixed(2), '0.00');
});

test('allocation: reports overpayment instead of hiding it', () => {
  const { unallocated } = allocatePayment(500, [owed(1, 100, 10)]);
  assert.equal(unallocated.toFixed(2), '390.00');
});
