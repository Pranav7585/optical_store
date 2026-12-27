import crypto from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import { eq } from 'drizzle-orm';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  extensionForMime,
  getProductImagesStore,
} from './lib/blobs';
import { getDb, schema } from './lib/db';
import { HttpError, assertSameOrigin, errorResponse, jsonResponse } from './lib/http';
import { requirePermission, writeAuditEvent } from './lib/session';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const url = new URL(req.url);
    const method = req.method.toUpperCase();
    const db = getDb();

    // Public read: GET /media/<blobKey> (served directly from Netlify Blobs — zero DB roundtrip!)
    if (method === 'GET' && url.pathname.startsWith('/media/')) {
      const blobKey = decodeURIComponent(url.pathname.slice('/media/'.length));
      if (!blobKey || blobKey.includes('..')) {
        throw new HttpError(400, 'Invalid media key.');
      }

      const store = getProductImagesStore();
      const entry = await store.getWithMetadata(blobKey, { type: 'arrayBuffer' });
      if (!entry || !entry.data) {
        return new Response('Image not found', { status: 404 });
      }

      const metaType =
        entry.metadata && typeof entry.metadata === 'object' && 'contentType' in entry.metadata
          ? String((entry.metadata as { contentType?: string }).contentType ?? '')
          : '';
      const ext = blobKey.split('.').pop()?.toLowerCase();
      const fallbackMime =
        ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';

      return new Response(entry.data, {
        status: 200,
        headers: {
          'Content-Type': metaType || fallbackMime,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    // Protected admin upload: POST /api/media (supports JSON base64 AND multipart/form-data)
    if (method === 'POST' && (url.pathname === '/api/media' || url.pathname === '/.netlify/functions/media')) {
      const staff = await requirePermission(req, 'canManageProducts');
      const reqContentType = (req.headers.get('content-type') ?? '').toLowerCase();

      let productId = '';
      let variantId: string | null = null;
      let altText = '';
      let fileType = '';
      let buffer: ArrayBuffer;
      let sizeBytes = 0;

      if (reqContentType.includes('application/json')) {
        const body = (await req.json()) as {
          productId?: string;
          variantId?: string | null;
          altText?: string;
          contentType?: string;
          dataBase64?: string;
        };
        productId = String(body.productId ?? '').trim();
        variantId = body.variantId ? String(body.variantId).trim() : null;
        altText = String(body.altText ?? '').trim().slice(0, 200);
        fileType = String(body.contentType ?? '').trim().toLowerCase();
        const rawB64 = String(body.dataBase64 ?? '').replace(/^data:[^;]+;base64,/, '').trim();
        if (!rawB64) throw new HttpError(400, 'Image data is required.');
        const nodeBuf = Buffer.from(rawB64, 'base64');
        sizeBytes = nodeBuf.byteLength;
        buffer = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
      } else {
        const form = await req.formData();
        productId = String(form.get('productId') ?? '').trim();
        variantId = String(form.get('variantId') ?? '').trim() || null;
        altText = String(form.get('altText') ?? '').trim().slice(0, 200);
        const file = form.get('file');
        if (!(file instanceof File)) {
          throw new HttpError(400, 'Image file is required.');
        }
        fileType = file.type;
        sizeBytes = file.size;
        buffer = await file.arrayBuffer();
      }

      if (!productId) {
        throw new HttpError(400, 'productId is required.');
      }
      if (!ALLOWED_IMAGE_TYPES.has(fileType)) {
        throw new HttpError(400, 'Only JPEG, PNG, WebP, or GIF images are allowed.');
      }
      if (sizeBytes <= 0 || sizeBytes > MAX_IMAGE_BYTES) {
        throw new HttpError(400, 'Image size must be between 1 byte and 5 MB.');
      }

      const [product] = await db
        .select({ id: schema.products.id, name: schema.products.name })
        .from(schema.products)
        .where(eq(schema.products.id, productId))
        .limit(1);
      if (!product) {
        throw new HttpError(404, 'Product not found.');
      }

      const ext = extensionForMime(fileType);
      const blobKey = `${productId}/${crypto.randomUUID()}.${ext}`;

      const store = getProductImagesStore();
      await store.set(blobKey, buffer, {
        metadata: { productId, contentType: fileType },
      });

      const [created] = await db
        .insert(schema.productImages)
        .values({
          productId,
          variantId,
          blobKey,
          contentType: fileType,
          sizeBytes,
          altText: altText || product.name,
          sortOrder: 0,
          uploadedByStaffId: staff.id,
        })
        .returning();

      await writeAuditEvent({
        entityType: 'product',
        entityId: productId,
        action: 'image_uploaded',
        summary: `Uploaded image (${Math.round(sizeBytes / 1024)} KB) for ${product.name}`,
        newValues: { imageId: created.id, blobKey },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse(
        {
          image: {
            id: created.id,
            url: `/media/${created.blobKey}`,
            altText: created.altText,
            variantId: created.variantId,
            sortOrder: created.sortOrder,
          },
        },
        201,
      );
    }

    // Protected admin delete: DELETE /api/media/:imageId
    if (method === 'DELETE' && url.pathname.startsWith('/api/media/')) {
      const staff = await requirePermission(req, 'canManageProducts');
      const imageId = url.pathname.slice('/api/media/'.length).trim();
      if (!imageId) throw new HttpError(400, 'Image ID is required.');

      const [existing] = await db
        .select()
        .from(schema.productImages)
        .where(eq(schema.productImages.id, imageId))
        .limit(1);
      if (!existing) throw new HttpError(404, 'Image not found.');

      const store = getProductImagesStore();
      await store.delete(existing.blobKey);
      await db.delete(schema.productImages).where(eq(schema.productImages.id, imageId));

      await writeAuditEvent({
        entityType: 'product',
        entityId: existing.productId,
        action: 'image_deleted',
        summary: `Deleted product image ${existing.id}`,
        previousValues: { blobKey: existing.blobKey },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ ok: true });
    }

    throw new HttpError(404, 'Media endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/media/*', '/api/media', '/api/media/*'],
};
