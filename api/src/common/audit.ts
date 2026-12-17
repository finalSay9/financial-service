import { ActorType, Prisma } from '../../prisma/generated/prisma';

export interface AuditEntry {
  actorType: ActorType;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string;
}

// Dates aren't valid Prisma JSON input, so round-trip through JSON.
const toJson = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;

/** Works with the normal client or a transaction client, so it can join a transaction. */
export function writeAudit(db: Pick<Prisma.TransactionClient, 'auditLog'>, e: AuditEntry) {
  return db.auditLog.create({
    data: {
      actorType: e.actorType,
      actorId: e.actorId,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId,
      beforeState: e.before === undefined ? undefined : toJson(e.before),
      afterState: e.after === undefined ? undefined : toJson(e.after),
      ipAddress: e.ipAddress,
    },
  });
}
