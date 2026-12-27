import type { Config, Context } from '@netlify/functions';
import { and, desc, eq } from 'drizzle-orm';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import { ensureStoreSettings, toPublicSettings } from './lib/settings';
import { enquirySchema } from './lib/validation';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'store');
    const method = req.method.toUpperCase();
    const db = getDb();

    if ((subpath === '/' || subpath === '') && method === 'GET') {
      const settingsRow = await ensureStoreSettings();
      return jsonResponse({ settings: toPublicSettings(settingsRow) });
    }

    if (subpath === '/promotions' && method === 'GET') {
      const now = new Date();
      const rows = await db
        .select()
        .from(schema.promotions)
        .where(and(eq(schema.promotions.active, true), eq(schema.promotions.ownerConfirmed, true)))
        .orderBy(desc(schema.promotions.createdAt));

      const livePromos = rows
        .filter((p) => (!p.startsAt || p.startsAt <= now) && (!p.endsAt || p.endsAt >= now))
        .map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          badgeText: p.badgeText,
          discountType: p.discountType,
          discountValue: p.discountValue,
          terms: p.terms,
          startsAt: p.startsAt ? p.startsAt.toISOString() : null,
          endsAt: p.endsAt ? p.endsAt.toISOString() : null,
          active: p.active,
          ownerConfirmed: p.ownerConfirmed,
          isSample: p.isSample,
        }));

      return jsonResponse({ promotions: livePromos });
    }

    if (subpath === '/enquiries' && method === 'POST') {
      const body = enquirySchema.parse(await readJson(req));
      const [created] = await db
        .insert(schema.enquiries)
        .values({
          name: body.name,
          phone: body.phone,
          email: body.email || null,
          topic: body.topic,
          productId: body.productId || null,
          message: body.message,
          promoOptIn: body.promoOptIn ?? false,
          status: 'new',
        })
        .returning({ id: schema.enquiries.id, createdAt: schema.enquiries.createdAt });

      return jsonResponse({ enquiry: created, message: 'Thank you. Khatter Optical has received your enquiry.' }, 201);
    }

    throw new HttpError(404, 'Store endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/store', '/api/store/*'],
};
