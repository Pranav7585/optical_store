import { and, eq, gt } from 'drizzle-orm';
import type { CustomerDTO, StaffPermissions, StaffRole, StaffUserDTO } from '../../../shared/types';
import { getDb, schema } from './db';
import {
  CUSTOMER_COOKIE_NAME,
  STAFF_COOKIE_NAME,
  hashToken,
  parseCookies,
} from './auth';
import { HttpError } from './http';

export function toStaffDTO(row: typeof schema.staffUsers.$inferSelect): StaffUserDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role as StaffRole,
    permissions: row.permissions,
    active: row.active,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toCustomerDTO(
  row: typeof schema.customers.$inferSelect,
  includeStaffNotes = false,
): CustomerDTO {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    defaultAddress: row.defaultAddress ?? null,
    promoOptIn: row.promoOptIn,
    orderUpdatesOptIn: row.orderUpdatesOptIn,
    eyeCheckupReminderOptIn: row.eyeCheckupReminderOptIn,
    loyaltyOptIn: row.loyaltyOptIn,
    consentUpdatedAt: row.consentUpdatedAt ? row.consentUpdatedAt.toISOString() : null,
    loyaltyPointsBalance: row.loyaltyPointsBalance,
    hasAccount: Boolean(row.passwordHash),
    ...(includeStaffNotes
      ? {
          notes: row.notes,
          isSample: row.isSample,
          createdAt: row.createdAt.toISOString(),
        }
      : {}),
  };
}

export async function getStaffSession(req: Request): Promise<StaffUserDTO | null> {
  const cookies = parseCookies(req.headers.get('cookie'));
  const token = cookies[STAFF_COOKIE_NAME];
  if (!token) return null;

  const db = getDb();
  const tokenHash = hashToken(token);
  const now = new Date();

  const rows = await db
    .select({
      session: schema.staffSessions,
      user: schema.staffUsers,
    })
    .from(schema.staffSessions)
    .innerJoin(schema.staffUsers, eq(schema.staffSessions.staffUserId, schema.staffUsers.id))
    .where(and(eq(schema.staffSessions.tokenHash, tokenHash), gt(schema.staffSessions.expiresAt, now)))
    .limit(1);

  const match = rows[0];
  if (!match || !match.user.active) return null;
  return toStaffDTO(match.user);
}

export async function requireStaff(req: Request): Promise<StaffUserDTO> {
  const staff = await getStaffSession(req);
  if (!staff) {
    throw new HttpError(401, 'Staff authentication required.', 'UNAUTHORIZED');
  }
  return staff;
}

export async function requireOwner(req: Request): Promise<StaffUserDTO> {
  const staff = await requireStaff(req);
  if (staff.role !== 'owner') {
    throw new HttpError(403, 'Owner permission required for this action.', 'FORBIDDEN');
  }
  return staff;
}

export async function requirePermission(
  req: Request,
  permission: keyof StaffPermissions,
): Promise<StaffUserDTO> {
  const staff = await requireStaff(req);
  if (staff.role === 'owner') return staff;
  if (!staff.permissions[permission]) {
    throw new HttpError(403, `Missing required permission: ${permission}`, 'FORBIDDEN');
  }
  return staff;
}

export async function getCustomerSession(req: Request): Promise<CustomerDTO | null> {
  const cookies = parseCookies(req.headers.get('cookie'));
  const token = cookies[CUSTOMER_COOKIE_NAME];
  if (!token) return null;

  const db = getDb();
  const tokenHash = hashToken(token);
  const now = new Date();

  const rows = await db
    .select({
      session: schema.customerSessions,
      customer: schema.customers,
    })
    .from(schema.customerSessions)
    .innerJoin(schema.customers, eq(schema.customerSessions.customerId, schema.customers.id))
    .where(
      and(eq(schema.customerSessions.tokenHash, tokenHash), gt(schema.customerSessions.expiresAt, now)),
    )
    .limit(1);

  const match = rows[0];
  if (!match) return null;
  return toCustomerDTO(match.customer, false);
}

export async function requireCustomer(req: Request): Promise<CustomerDTO> {
  const customer = await getCustomerSession(req);
  if (!customer) {
    throw new HttpError(401, 'Please sign in to your customer account.', 'UNAUTHORIZED');
  }
  return customer;
}

export async function writeAuditEvent(input: {
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  previousValues?: unknown;
  newValues?: unknown;
  actorType?: 'staff' | 'customer' | 'system';
  actorId?: string | null;
  actorName?: string | null;
}) {
  const db = getDb();
  await db.insert(schema.auditEvents).values({
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    summary: input.summary,
    previousValues: input.previousValues ?? null,
    newValues: input.newValues ?? null,
    actorType: input.actorType ?? 'staff',
    actorId: input.actorId ?? null,
    actorName: input.actorName ?? null,
  });
}
