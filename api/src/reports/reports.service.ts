import { BadRequestException, Injectable } from '@nestjs/common';
import { ActorType, InstallmentStatus, LoanStatus, Prisma } from '../generated/prisma/client.js';
import { writeAudit } from '../common/audit.js';
import { d, money, UNPAID_INSTALLMENT } from '../loans/loan-helpers.js';
import { startOfUtcDay } from '../loans/overdue-rules.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { primaryCurrency } from '../stats/primary-currency.js';
import { ageLoans, summarize } from './arrears.js';
import { num, toCsv } from './csv.js';
import { Decimal } from '@prisma/client/runtime/index-browser';

const LIVE: LoanStatus[] = [LoanStatus.DISBURSED, LoanStatus.DEFAULTED];
const MAX_ROWS = 50_000;
const DAY = 86_400_000;

export interface Exporter { id: string; ip?: string }
export interface CsvFile { filename: string; content: string }

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Portfolio at risk: which loans are late, by how long, and how much is exposed. */
  async arrears() {
    const currency = await primaryCurrency(this.prisma);
    const today = startOfUtcDay(new Date());
    const live = { status: { in: LIVE }, currency, deletedAt: null };

    const [overdueRows, perLoan] = await Promise.all([
      this.prisma.repaymentSchedule.findMany({
        where: { status: InstallmentStatus.OVERDUE, loan: live },
        select: {
          loanId: true, dueDate: true, amountDue: true, amountPaid: true,
          loan: { select: { loanNumber: true, borrower: { select: { id: true, name: true, phone: true } } } },
        },
      }),
      this.prisma.repaymentSchedule.groupBy({
        by: ['loanId'], where: { status: { in: [...UNPAID_INSTALLMENT] }, loan: live }, _sum: { amountDue: true, amountPaid: true },
      }),
    ]);

    const outstandingByLoan = new Map(perLoan.map((p) => [p.loanId, d(p._sum.amountDue ?? 0).minus(d(p._sum.amountPaid ?? 0))]));
    const totalOutstanding = [...outstandingByLoan.values()].reduce((s, v) => s.plus(v), new Decimal(0));

    const aging = ageLoans(
      overdueRows.map((r) => ({ loanId: r.loanId, dueDate: r.dueDate, unpaid: d(r.amountDue).minus(d(r.amountPaid)) })),
      outstandingByLoan, today,
    );
    const info = new Map(overdueRows.map((r) => [r.loanId, r.loan]));
    const { par, buckets } = summarize(aging, totalOutstanding);

    return {
      currency, asOf: today.toISOString().slice(0, 10), par, totalOutstanding: money(totalOutstanding),
      buckets: buckets.map((b) => ({ bucket: b.bucket, loans: b.loans, overdueAmount: money(b.overdueAmount), outstanding: money(b.outstanding) })),
      loans: aging.slice(0, 200).map((l) => ({
        loanId: l.loanId, loanNumber: info.get(l.loanId)!.loanNumber, borrower: info.get(l.loanId)!.borrower,
        daysPastDue: l.daysPastDue, bucket: l.bucket, overdueAmount: money(l.overdueAmount), outstanding: money(l.outstanding),
      })),
    };
  }

  async exportArrears(by: Exporter): Promise<CsvFile> {
    const r = await this.arrears();
    const content = toCsv(
      ['Loan number', 'Borrower', 'Phone', 'Days past due', 'Bucket', `Overdue amount (${r.currency})`, `Outstanding (${r.currency})`],
      r.loans.map((l) => [l.loanNumber, l.borrower.name, l.borrower.phone, l.daysPastDue, l.bucket, num(l.overdueAmount), num(l.outstanding)]),
    );
    await this.audit(by, 'arrears', r.loans.length, { asOf: r.asOf });
    return { filename: `arrears-${r.asOf}.csv`, content };
  }

  async exportTransactions(q: { from: string; to: string }, by: Exporter): Promise<CsvFile> {
    const from = this.parseDay(q.from, 'from');
    const to = this.parseDay(q.to, 'to');
    if (to < from) throw new BadRequestException('"to" cannot be before "from"');
    if ((to.getTime() - from.getTime()) / DAY > 366) throw new BadRequestException('Choose a range of one year or less');

    const rows = await this.prisma.transaction.findMany({
      where: { createdAt: { gte: from, lt: new Date(to.getTime() + DAY) } },
      orderBy: { createdAt: 'asc' }, take: MAX_ROWS + 1,
      select: {
        createdAt: true, reference: true, type: true, status: true, amount: true, principalAmount: true, interestAmount: true,
        feeAmount: true, penaltyAmount: true, initiatedByType: true, providerRef: true,
        loan: { select: { loanNumber: true, currency: true, borrower: { select: { name: true } } } },
      },
    });
    this.assertSize(rows.length);

    const content = toCsv(
      ['Date', 'Reference', 'Loan number', 'Borrower', 'Type', 'Status', 'Currency', 'Amount', 'Principal', 'Interest', 'Fees', 'Late fees', 'Initiated by', 'Provider ref'],
      rows.map((t) => [
        t.createdAt, t.reference, t.loan.loanNumber, t.loan.borrower.name, t.type, t.status, t.loan.currency,
        num(t.amount.toString()), t.principalAmount && num(t.principalAmount.toString()), t.interestAmount && num(t.interestAmount.toString()),
        t.feeAmount && num(t.feeAmount.toString()), t.penaltyAmount && num(t.penaltyAmount.toString()), t.initiatedByType, t.providerRef,
      ]),
    );
    await this.audit(by, 'transactions', rows.length, { from: q.from, to: q.to });
    return { filename: `transactions-${q.from}-to-${q.to}.csv`, content };
  }

  async exportLoans(status: LoanStatus | undefined, by: Exporter): Promise<CsvFile> {
    const where: Prisma.LoanWhereInput = { deletedAt: null, ...(status && { status }) };
    const loans = await this.prisma.loan.findMany({
      where, orderBy: { createdAt: 'asc' }, take: MAX_ROWS + 1,
      select: {
        id: true, loanNumber: true, status: true, currency: true, amount: true, totalPayable: true, createdAt: true, disbursedAt: true, maturityDate: true,
        product: { select: { name: true } }, borrower: { select: { name: true, phone: true } },
      },
    });
    this.assertSize(loans.length);

    const sums = await this.prisma.repaymentSchedule.groupBy({ by: ['loanId'], where: { loan: where }, _sum: { amountDue: true, amountPaid: true } });
    const bySum = new Map(sums.map((s) => [s.loanId, s._sum]));

    const content = toCsv(
      ['Loan number', 'Borrower', 'Phone', 'Product', 'Status', 'Currency', 'Principal', 'Total payable', 'Paid', 'Outstanding', 'Applied', 'Disbursed', 'Maturity'],
      loans.map((l) => {
        const s = bySum.get(l.id);
        const paid = d(s?.amountPaid ?? 0);
        return [
          l.loanNumber, l.borrower.name, l.borrower.phone, l.product.name, l.status, l.currency, num(l.amount.toString()), num(l.totalPayable.toString()),
          s ? num(money(paid)) : null, s ? num(money(d(s.amountDue ?? 0).minus(paid))) : null, l.createdAt, l.disbursedAt, l.maturityDate,
        ];
      }),
    );
    await this.audit(by, 'loans', loans.length, { status: status ?? 'ALL' });
    return { filename: `loans-${status ?? 'all'}-${new Date().toISOString().slice(0, 10)}.csv`, content };
  }

  // ---- helpers ----
  private parseDay(v: string, name: string): Date {
    const t = new Date(`${v}T00:00:00.000Z`);
    if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== v) throw new BadRequestException(`${name} is not a real date`);
    return t;
  }
  private assertSize(n: number) {
    if (n > MAX_ROWS) throw new BadRequestException(`More than ${MAX_ROWS.toLocaleString('en')} rows. Narrow the filters and try again.`);
  }
  /** Exports contain personal data, so every one is recorded. */
  private audit(by: Exporter, report: string, rows: number, filters: Record<string, string>) {
    return writeAudit(this.prisma, { actorType: ActorType.STAFF, actorId: by.id, ipAddress: by.ip, action: 'REPORT_EXPORTED', entityType: 'Report', entityId: report, after: { rows, ...filters } });
  }
}
