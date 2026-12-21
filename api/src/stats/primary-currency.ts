import type { PrismaService } from '../prisma/prisma.service.js';

/** Reports are single-currency: the currency of the oldest active product. Mixing currencies in one total would be meaningless. */
export async function primaryCurrency(prisma: PrismaService): Promise<string> {
  const p = await prisma.loanProduct.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' }, select: { currency: true } });
  return p?.currency ?? 'USD';
}
