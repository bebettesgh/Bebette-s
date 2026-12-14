import { prisma } from "@/lib/prisma";
import type { AdminRole, AuthActor } from "@/lib/adminAuth";

export async function writeAuditLog(entry: {
  actor?: AuthActor;
  actorRole: AdminRole;
  actorLabel?: string;
  action: string;
  entityType: string;
  entityId?: string;
  entityName?: string;
  previousValue?: string | null;
  newValue?: string | null;
  reason?: string | null;
  approvalStatus?: "APPROVED" | "PENDING_REVIEW" | "REJECTED";
}) {
  try {
    const label =
      entry.actorLabel ||
      entry.actor?.fullName ||
      entry.actor?.username ||
      entry.actorRole;

    await prisma.auditLog.create({
      data: {
        actorId: entry.actor?.userId ?? null,
        actorRole: entry.actorRole,
        actorLabel: label,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId || null,
        entityName: entry.entityName || null,
        previousValue: entry.previousValue ?? null,
        newValue: entry.newValue ?? null,
        reason: entry.reason ?? null,
        approvalStatus: entry.approvalStatus || "APPROVED",
      },
    });
  } catch {
    // Do not crash primary operation if audit table write fails
  }
}
