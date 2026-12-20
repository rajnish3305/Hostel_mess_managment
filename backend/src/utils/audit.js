import { AuditLog } from '../models/AuditLog.js';

export const logAuditEvent = async ({
  req = null,
  actorId = null,
  actorRole = null,
  action,
  entityType,
  entityId = null,
  hostelId = null,
  messId = null,
  summary,
  metadata = {},
}) => {
  const resolvedActorId = actorId ?? req?.user?._id ?? null;
  const resolvedActorRole = actorRole ?? req?.user?.role ?? 'system';
  const resolvedIp = req?.ip || req?.socket?.remoteAddress || null;

  await AuditLog.create({
    actorId: resolvedActorId,
    actorRole: resolvedActorRole,
    action,
    entityType,
    entityId,
    hostelId: hostelId ?? req?.user?.hostelId ?? null,
    messId: messId ?? req?.user?.messId ?? null,
    summary,
    metadata,
    ipAddress: resolvedIp,
  });
};
