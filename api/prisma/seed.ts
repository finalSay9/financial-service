// prisma/seed.ts
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
// Adjust this import to match your generator output ("./generated/prisma").
import { ActorType, PrismaClient, StaffRole } from './generated/prisma/index.js';
import {
  PASSWORD_MESSAGE,
  PASSWORD_REGEX,
} from '../src/common/validation.helpers.js';

const BCRYPT_ROUNDS = 12;

// Prisma 7 needs a driver adapter. On Prisma 6, use `new PrismaClient()` instead.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function seedSuperAdmin(): Promise<void> {
  const email = requireEnv('SEED_SUPER_ADMIN_EMAIL').trim().toLowerCase();
  const password = requireEnv('SEED_SUPER_ADMIN_PASSWORD');
  const name = process.env.SEED_SUPER_ADMIN_NAME?.trim() || 'Super Admin';

  // Same rules the API enforces, so the seeded account is never weaker.
  if (
    password.length < 8 ||
    password.length > 64 ||
    !PASSWORD_REGEX.test(password)
  ) {
    throw new Error(`SEED_SUPER_ADMIN_PASSWORD is invalid. ${PASSWORD_MESSAGE}`);
  }

  // Idempotent: running the seed twice must never create a second
  // super admin or overwrite an existing password.
  const existing = await prisma.staff.findFirst({
    where: { role: StaffRole.SUPER_ADMIN, deletedAt: null },
    select: { id: true, email: true },
  });

  if (existing) {
    console.log(`Super admin already exists (${existing.email}). Skipping.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    const created = await tx.staff.create({
      data: {
        name,
        email,
        passwordHash,
        role: StaffRole.SUPER_ADMIN,
        // Force a password change on first login, since the seed
        // password lives in an env file.
        mustChangePassword: true,
        createdById: null, // the very first account has no creator
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorType: ActorType.SYSTEM,
        action: 'SUPER_ADMIN_SEEDED',
        entityType: 'Staff',
        entityId: created.id,
      },
    });
  });

  console.log(`Super admin created: ${email}`);
}

async function main(): Promise<void> {
  await seedSuperAdmin();
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });