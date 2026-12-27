import type { Config, Context } from '@netlify/functions';
import { count, eq } from 'drizzle-orm';
import {
  CUSTOMER_COOKIE_NAME,
  STAFF_COOKIE_NAME,
  buildClearCookie,
  buildSetCookie,
  defaultPermissionsForRole,
  generateOpaqueToken,
  getSessionExpiry,
  hashPassword,
  hashToken,
  parseCookies,
  timingSafeEqualStrings,
  verifyPassword,
} from './lib/auth';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import {
  getCustomerSession,
  getStaffSession,
  requireCustomer,
  requireStaff,
  toCustomerDTO,
  toStaffDTO,
  writeAuditEvent,
} from './lib/session';
import {
  customerPreferencesSchema,
  customerRegisterSchema,
  firstOwnerSetupSchema,
  loginSchema,
  staffSelfCredentialsSchema,
} from './lib/validation';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'auth');
    const method = req.method.toUpperCase();
    const db = getDb();

    // ---- STAFF AUTH ----
    if (subpath === '/staff/me' && method === 'GET') {
      const [{ total }] = await db.select({ total: count() }).from(schema.staffUsers);
      const staff = await getStaffSession(req);
      return jsonResponse({ staff, needsSetup: Number(total) === 0 });
    }

    if (subpath === '/staff/setup' && method === 'POST') {
      const [{ total }] = await db.select({ total: count() }).from(schema.staffUsers);
      if (Number(total) > 0) {
        throw new HttpError(409, 'Initial owner account has already been configured. Setup is disabled.', 'SETUP_CLOSED');
      }

      const netlifyEnv = (globalThis as { Netlify?: { env?: { get?: (k: string) => string | undefined } } }).Netlify?.env;
      const configuredKey = (
        netlifyEnv?.get?.('INITIAL_OWNER_SETUP_KEY') ??
        process.env.INITIAL_OWNER_SETUP_KEY ??
        ''
      ).trim();
      if (!configuredKey || configuredKey.length < 16) {
        throw new HttpError(
          503,
          'INITIAL_OWNER_SETUP_KEY is not configured in the server environment (minimum 16 characters). Set it in Netlify Environment Variables (with Functions scope) and trigger a redeploy.',
          'SETUP_KEY_MISSING',
        );
      }

      const body = firstOwnerSetupSchema.parse(await readJson(req));
      if (!timingSafeEqualStrings(body.setupKey, configuredKey)) {
        throw new HttpError(403, 'Invalid owner setup key.', 'INVALID_SETUP_KEY');
      }

      const email = body.email.toLowerCase();
      const [owner] = await db
        .insert(schema.staffUsers)
        .values({
          name: body.name,
          email,
          phone: body.phone || null,
          role: 'owner',
          permissions: defaultPermissionsForRole('owner'),
          passwordHash: hashPassword(body.password),
          active: true,
          lastLoginAt: new Date(),
        })
        .returning();

      const rawToken = generateOpaqueToken();
      await db.insert(schema.staffSessions).values({
        staffUserId: owner.id,
        tokenHash: hashToken(rawToken),
        expiresAt: getSessionExpiry(),
        userAgent: req.headers.get('user-agent')?.slice(0, 200) ?? null,
      });

      await writeAuditEvent({
        entityType: 'staff',
        entityId: owner.id,
        action: 'initial_owner_setup',
        summary: `First owner account created for ${owner.email}`,
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse(
        { staff: toStaffDTO(owner) },
        201,
        { 'Set-Cookie': buildSetCookie(req, STAFF_COOKIE_NAME, rawToken) },
      );
    }

    if (subpath === '/staff/login' && method === 'POST') {
      const body = loginSchema.parse(await readJson(req));
      const email = body.email.toLowerCase();

      const [user] = await db
        .select()
        .from(schema.staffUsers)
        .where(eq(schema.staffUsers.email, email))
        .limit(1);

      if (!user || !user.active || !verifyPassword(body.password, user.passwordHash)) {
        throw new HttpError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      const rawToken = generateOpaqueToken();
      await Promise.all([
        db.insert(schema.staffSessions).values({
          staffUserId: user.id,
          tokenHash: hashToken(rawToken),
          expiresAt: getSessionExpiry(),
          userAgent: req.headers.get('user-agent')?.slice(0, 200) ?? null,
        }),
        db.update(schema.staffUsers).set({ lastLoginAt: new Date() }).where(eq(schema.staffUsers.id, user.id)),
      ]);

      await writeAuditEvent({
        entityType: 'auth',
        entityId: user.id,
        action: 'staff_login',
        summary: `${user.name} (${user.role}) signed in`,
        actorType: 'staff',
        actorId: user.id,
        actorName: user.name,
      });

      return jsonResponse(
        { staff: toStaffDTO(user) },
        200,
        { 'Set-Cookie': buildSetCookie(req, STAFF_COOKIE_NAME, rawToken) },
      );
    }

    if (subpath === '/staff/logout' && method === 'POST') {
      const cookies = parseCookies(req.headers.get('cookie'));
      const token = cookies[STAFF_COOKIE_NAME];
      if (token) {
        await db.delete(schema.staffSessions).where(eq(schema.staffSessions.tokenHash, hashToken(token)));
      }
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearCookie(req, STAFF_COOKIE_NAME) },
      );
    }

    if (subpath === '/staff/credentials' && method === 'PATCH') {
      const sessionStaff = await requireStaff(req);
      const body = staffSelfCredentialsSchema.parse(await readJson(req));

      const [user] = await db
        .select()
        .from(schema.staffUsers)
        .where(eq(schema.staffUsers.id, sessionStaff.id))
        .limit(1);

      if (!user || !verifyPassword(body.currentPassword, user.passwordHash)) {
        throw new HttpError(401, 'Current password is incorrect.');
      }

      const nextEmail = body.newEmail ? body.newEmail.toLowerCase() : user.email;
      if (nextEmail !== user.email) {
        const [conflict] = await db
          .select({ id: schema.staffUsers.id })
          .from(schema.staffUsers)
          .where(eq(schema.staffUsers.email, nextEmail))
          .limit(1);
        if (conflict && conflict.id !== user.id) {
          throw new HttpError(409, 'That email / user ID is already used by another staff account.');
        }
      }

      const nextPassword = body.newPassword && body.newPassword.length > 0 ? body.newPassword : null;
      const updateValues: Partial<typeof schema.staffUsers.$inferInsert> = {
        name: body.name ?? user.name,
        email: nextEmail,
        updatedAt: new Date(),
      };
      if (nextPassword) {
        updateValues.passwordHash = hashPassword(nextPassword);
      }

      const [updated] = await db
        .update(schema.staffUsers)
        .set(updateValues)
        .where(eq(schema.staffUsers.id, user.id))
        .returning();

      const changes: string[] = [];
      if (updated.name !== user.name) changes.push('name');
      if (updated.email !== user.email) changes.push(`user ID (${user.email} → ${updated.email})`);
      if (nextPassword) changes.push('password');

      await writeAuditEvent({
        entityType: 'staff',
        entityId: user.id,
        action: 'staff_credentials_updated',
        summary: `${updated.name} updated login credentials: ${changes.join(', ') || 'no changes'}`,
        previousValues: { name: user.name, email: user.email },
        newValues: { name: updated.name, email: updated.email, passwordChanged: Boolean(nextPassword) },
        actorType: 'staff',
        actorId: user.id,
        actorName: updated.name,
      });

      return jsonResponse({ staff: toStaffDTO(updated) });
    }

    // ---- CUSTOMER AUTH ----
    if (subpath === '/customer/me' && method === 'GET') {
      const customer = await getCustomerSession(req);
      return jsonResponse({ customer });
    }

    if (subpath === '/customer/register' && method === 'POST') {
      const body = customerRegisterSchema.parse(await readJson(req));
      const email = body.email.toLowerCase();

      const [existing] = await db
        .select()
        .from(schema.customers)
        .where(eq(schema.customers.email, email))
        .limit(1);

      let customerRow: typeof schema.customers.$inferSelect;
      if (existing && existing.passwordHash) {
        throw new HttpError(409, 'An account with this email already exists. Please sign in.');
      } else if (existing) {
        const [updated] = await db
          .update(schema.customers)
          .set({
            name: body.name,
            phone: body.phone,
            passwordHash: hashPassword(body.password),
            promoOptIn: body.promoOptIn,
            orderUpdatesOptIn: body.orderUpdatesOptIn,
            eyeCheckupReminderOptIn: body.eyeCheckupReminderOptIn,
            loyaltyOptIn: body.loyaltyOptIn,
            consentUpdatedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schema.customers.id, existing.id))
          .returning();
        customerRow = updated;
      } else {
        const [created] = await db
          .insert(schema.customers)
          .values({
            name: body.name,
            phone: body.phone,
            email,
            passwordHash: hashPassword(body.password),
            promoOptIn: body.promoOptIn,
            orderUpdatesOptIn: body.orderUpdatesOptIn,
            eyeCheckupReminderOptIn: body.eyeCheckupReminderOptIn,
            loyaltyOptIn: body.loyaltyOptIn,
            consentUpdatedAt: new Date(),
          })
          .returning();
        customerRow = created;
      }

      const rawToken = generateOpaqueToken();
      await db.insert(schema.customerSessions).values({
        customerId: customerRow.id,
        tokenHash: hashToken(rawToken),
        expiresAt: getSessionExpiry(),
      });

      return jsonResponse(
        { customer: toCustomerDTO(customerRow, false) },
        201,
        { 'Set-Cookie': buildSetCookie(req, CUSTOMER_COOKIE_NAME, rawToken) },
      );
    }

    if (subpath === '/customer/login' && method === 'POST') {
      const body = loginSchema.parse(await readJson(req));
      const email = body.email.toLowerCase();

      const [customerRow] = await db
        .select()
        .from(schema.customers)
        .where(eq(schema.customers.email, email))
        .limit(1);

      if (!customerRow || !customerRow.passwordHash || !verifyPassword(body.password, customerRow.passwordHash)) {
        throw new HttpError(401, 'Invalid email or password.');
      }

      const rawToken = generateOpaqueToken();
      await db.insert(schema.customerSessions).values({
        customerId: customerRow.id,
        tokenHash: hashToken(rawToken),
        expiresAt: getSessionExpiry(),
      });

      return jsonResponse(
        { customer: toCustomerDTO(customerRow, false) },
        200,
        { 'Set-Cookie': buildSetCookie(req, CUSTOMER_COOKIE_NAME, rawToken) },
      );
    }

    if (subpath === '/customer/logout' && method === 'POST') {
      const cookies = parseCookies(req.headers.get('cookie'));
      const token = cookies[CUSTOMER_COOKIE_NAME];
      if (token) {
        await db.delete(schema.customerSessions).where(eq(schema.customerSessions.tokenHash, hashToken(token)));
      }
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearCookie(req, CUSTOMER_COOKIE_NAME) },
      );
    }

    if (subpath === '/customer/preferences' && method === 'PATCH') {
      const sessionCustomer = await requireCustomer(req);
      const body = customerPreferencesSchema.parse(await readJson(req));
      const [updated] = await db
        .update(schema.customers)
        .set({
          name: body.name ?? sessionCustomer.name,
          phone: body.phone ?? sessionCustomer.phone,
          defaultAddress: body.defaultAddress !== undefined ? body.defaultAddress : sessionCustomer.defaultAddress,
          promoOptIn: body.promoOptIn,
          orderUpdatesOptIn: body.orderUpdatesOptIn,
          eyeCheckupReminderOptIn: body.eyeCheckupReminderOptIn,
          loyaltyOptIn: body.loyaltyOptIn,
          consentUpdatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.customers.id, sessionCustomer.id))
        .returning();

      return jsonResponse({ customer: toCustomerDTO(updated, false) });
    }

    throw new HttpError(404, 'Auth endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/auth', '/api/auth/*'],
};
