import assert from 'node:assert/strict';
import { test } from 'node:test';
import Decimal from 'decimal.js';
import { ageLoans, bucketFor, summarize } from './arrears.js';
import { csvCell, num, toCsv } from './csv.js';

test('CSV: text that starts like a formula is neutralised', () => {
  for (const evil of ['=HYPERLINK("http://x","click")', '+1+1', '-2+3', '@SUM(A1)', '\tcmd', '\rcmd']) {
    assert.ok(csvCell(evil).replace(/^"/, '').startsWith("'"), `not neutralised: ${JSON.stringify(evil)}`);
  }
  assert.equal(csvCell('Peter Banda'), 'Peter Banda');
});

test('CSV: numbers and trusted numeric text are left alone (a negative amount is not an attack)', () => {
  assert.equal(csvCell(-5), '-5');
  assert.equal(csvCell(num('-5.00')), '-5.00');
  assert.equal(csvCell(num('1332.00')), '1332.00');
});

test('CSV: quotes, commas and newlines are escaped; null is empty; BOM is present', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(csvCell(null), '');
  const out = toCsv(['a', 'b'], [['x', num('1.50')], ['y', null]]);
  assert.equal(out, '\uFEFFa,b\r\nx,1.50\r\ny,\r\n');
});

test('arrears: buckets by days past due', () => {
  assert.deepEqual([1, 30, 31, 60, 61, 90, 91].map(bucketFor), ['1-30', '1-30', '31-60', '31-60', '61-90', '61-90', '90+']);
});

test('arrears: a loan is aged by its OLDEST overdue installment; PAR uses the whole balance', () => {
  const today = new Date(Date.UTC(2027, 2, 31));
  const day = (m: number, d: number) => new Date(Date.UTC(2027, m, d));
  const rows = [
    { loanId: 'A', dueDate: day(0, 31), unpaid: new Decimal(100) }, // 59 days late
    { loanId: 'A', dueDate: day(1, 28), unpaid: new Decimal(100) }, // 31 days late
    { loanId: 'B', dueDate: day(2, 25), unpaid: new Decimal(50) },  // 6 days late
  ];
  const outstanding = new Map([['A', new Decimal(600)], ['B', new Decimal(300)]]);
  const aging = ageLoans(rows, outstanding, today);

  assert.deepEqual(aging.map((l) => [l.loanId, l.daysPastDue, l.bucket]), [['A', 59, '31-60'], ['B', 6, '1-30']]);
  assert.equal(aging[0].overdueAmount.toFixed(2), '200.00');

  const s = summarize(aging, new Decimal(1800));      // whole portfolio: 1800, of which 900 is late
  assert.equal(s.par, 50);
  assert.equal(s.buckets.find((b) => b.bucket === '31-60')!.loans, 1);
  assert.equal(s.buckets.find((b) => b.bucket === '90+')!.loans, 0);
  assert.equal(summarize([], new Decimal(0)).par, null);
});
