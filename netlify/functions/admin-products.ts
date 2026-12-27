import crypto from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import { desc, eq } from 'drizzle-orm';
import { slugify } from '../../shared/utils';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import { loadProductsWithRelations, mapAdminProduct } from './lib/products';
import { requirePermission, requireStaff, writeAuditEvent } from './lib/session';
import { inventoryAdjustmentSchema, productInputSchema } from './lib/validation';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'admin-products');
    const method = req.method.toUpperCase();
    const url = new URL(req.url);
    const db = getDb();

    // Inventory movement history
    if (subpath === '/movements' && method === 'GET') {
      await requireStaff(req);
      const variantId = url.searchParams.get('variantId') || null;
      const limit = Math.min(300, Math.max(1, parseInt(url.searchParams.get('limit') ?? '100', 10) || 100));

      const movements = variantId
        ? await db
            .select()
            .from(schema.inventoryMovements)
            .where(eq(schema.inventoryMovements.variantId, variantId))
            .orderBy(desc(schema.inventoryMovements.createdAt))
            .limit(limit)
        : await db
            .select()
            .from(schema.inventoryMovements)
            .orderBy(desc(schema.inventoryMovements.createdAt))
            .limit(limit);

      const [products, variants, staffRows] = await Promise.all([
        db.select({ id: schema.products.id, name: schema.products.name }).from(schema.products),
        db
          .select({
            id: schema.productVariants.id,
            sku: schema.productVariants.sku,
            color: schema.productVariants.color,
            size: schema.productVariants.size,
          })
          .from(schema.productVariants),
        db.select({ id: schema.staffUsers.id, name: schema.staffUsers.name }).from(schema.staffUsers),
      ]);

      const prodMap = new Map(products.map((p) => [p.id, p.name]));
      const varMap = new Map(variants.map((v) => [v.id, v]));
      const staffMap = new Map(staffRows.map((s) => [s.id, s.name]));

      return jsonResponse({
        movements: movements.map((m) => {
          const v = varMap.get(m.variantId);
          return {
            id: m.id,
            productId: m.productId,
            productName: prodMap.get(m.productId) ?? 'Unknown',
            variantId: m.variantId,
            variantSku: v?.sku ?? '',
            variantLabel: v ? `${v.color} / ${v.size}` : '',
            movementType: m.movementType,
            qtyDelta: m.qtyDelta,
            prevQty: m.prevQty,
            newQty: m.newQty,
            reason: m.reason,
            orderId: m.orderId,
            staffUserName: m.staffUserId ? staffMap.get(m.staffUserId) ?? null : null,
            isSample: m.isSample,
            createdAt: m.createdAt.toISOString(),
          };
        }),
      });
    }

    // Adjust stock for a variant & log movement
    if (subpath === '/adjust-stock' && method === 'POST') {
      const staff = await requirePermission(req, 'canAdjustInventory');
      const body = inventoryAdjustmentSchema.parse(await readJson(req));

      const [variant] = await db
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.id, body.variantId))
        .limit(1);
      if (!variant) throw new HttpError(404, 'Variant not found.');

      let prevQty = variant.stockQty;
      let newQty = prevQty;
      let newReserved = variant.reservedQty;

      if (body.movementType === 'reservation') {
        newReserved = Math.max(0, variant.reservedQty + Math.abs(body.qtyDelta));
        prevQty = variant.reservedQty;
        newQty = newReserved;
        await db
          .update(schema.productVariants)
          .set({ reservedQty: newReserved, updatedAt: new Date() })
          .where(eq(schema.productVariants.id, variant.id));
      } else if (body.movementType === 'release_reservation') {
        newReserved = Math.max(0, variant.reservedQty - Math.abs(body.qtyDelta));
        prevQty = variant.reservedQty;
        newQty = newReserved;
        await db
          .update(schema.productVariants)
          .set({ reservedQty: newReserved, updatedAt: new Date() })
          .where(eq(schema.productVariants.id, variant.id));
      } else {
        const delta =
          body.movementType === 'sale'
            ? -Math.abs(body.qtyDelta)
            : body.movementType === 'arrival' || body.movementType === 'return'
              ? Math.abs(body.qtyDelta)
              : body.qtyDelta;
        newQty = Math.max(0, variant.stockQty + delta);
        await db
          .update(schema.productVariants)
          .set({ stockQty: newQty, updatedAt: new Date() })
          .where(eq(schema.productVariants.id, variant.id));
      }

      const [movement] = await db
        .insert(schema.inventoryMovements)
        .values({
          productId: variant.productId,
          variantId: variant.id,
          movementType: body.movementType,
          qtyDelta: newQty - prevQty,
          prevQty,
          newQty,
          reason: body.reason,
          orderId: body.orderId || null,
          staffUserId: staff.id,
          isSample: variant.isSample,
        })
        .returning();

      await writeAuditEvent({
        entityType: 'inventory',
        entityId: variant.id,
        action: body.movementType,
        summary: `Stock ${body.movementType} for ${variant.sku}: ${prevQty} → ${newQty} (${body.reason})`,
        previousValues: { stockQty: variant.stockQty, reservedQty: variant.reservedQty },
        newValues:
          body.movementType === 'reservation' || body.movementType === 'release_reservation'
            ? { reservedQty: newQty }
            : { stockQty: newQty },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ movement });
    }

    // List all products (admin view — includes archived and exact stock qty!)
    if ((subpath === '/' || subpath === '') && method === 'GET') {
      await requireStaff(req);
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const showArchived = url.searchParams.get('archived') === 'true';

      const { rows, variantsByProduct, imagesByProduct } = await loadProductsWithRelations({
        includeArchived: true,
      });

      const mapped = rows
        .filter((r) => (showArchived ? true : !r.archived))
        .map((r) =>
          mapAdminProduct(r, variantsByProduct.get(r.id) ?? [], imagesByProduct.get(r.id) ?? []),
        )
        .filter((p) => {
          if (!q) return true;
          const hay = [
            p.name,
            p.sku,
            p.brand,
            p.designModel ?? '',
            p.frameType ?? '',
            ...p.variants.map((v) => `${v.sku} ${v.color} ${v.size}`),
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });

      return jsonResponse({ products: mapped });
    }

    // Create product + variants
    if ((subpath === '/' || subpath === '') && method === 'POST') {
      const staff = await requirePermission(req, 'canManageProducts');
      const body = productInputSchema.parse(await readJson(req));
      const baseSlug = slugify(`${body.brand}-${body.name}-${body.sku}`) || slugify(body.sku) || crypto.randomUUID();

      const [created] = await db
        .insert(schema.products)
        .values({
          sku: body.sku.toUpperCase(),
          slug: baseSlug,
          name: body.name,
          category: body.category,
          brand: body.brand,
          description: body.description,
          frameType: body.frameType || null,
          designModel: body.designModel || null,
          featured: body.featured,
          isNewDesign: body.isNewDesign,
          basePricePaise: body.basePricePaise,
          discountPaise: body.discountPaise,
          discountLabel: body.discountLabel || null,
          lowStockThreshold: body.lowStockThreshold,
          availabilityOverride: body.availabilityOverride,
          requiresConfirmation: body.requiresConfirmation,
          archived: body.archived,
        })
        .returning();

      for (const v of body.variants) {
        const initialQty = v.stockQty ?? 0;
        const [varRow] = await db
          .insert(schema.productVariants)
          .values({
            productId: created.id,
            sku: v.sku.toUpperCase(),
            color: v.color,
            size: v.size,
            variantLabel: v.variantLabel || `${v.color} / ${v.size}`,
            priceOverridePaise: v.priceOverridePaise ?? null,
            discountOverridePaise: v.discountOverridePaise ?? null,
            stockQty: initialQty,
            reservedQty: 0,
            lowStockThreshold: v.lowStockThreshold,
            availabilityOverride: v.availabilityOverride,
            active: v.active,
          })
          .returning();

        if (initialQty > 0) {
          await db.insert(schema.inventoryMovements).values({
            productId: created.id,
            variantId: varRow.id,
            movementType: 'arrival',
            qtyDelta: initialQty,
            prevQty: 0,
            newQty: initialQty,
            reason: 'Initial stock on product creation',
            staffUserId: staff.id,
          });
        }
      }

      await writeAuditEvent({
        entityType: 'product',
        entityId: created.id,
        action: 'product_created',
        summary: `Created product ${created.name} (${created.sku}) with ${body.variants.length} variant(s)`,
        newValues: body,
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      const { rows, variantsByProduct, imagesByProduct } = await loadProductsWithRelations({
        productId: created.id,
      });
      return jsonResponse(
        {
          product: mapAdminProduct(
            rows[0],
            variantsByProduct.get(created.id) ?? [],
            imagesByProduct.get(created.id) ?? [],
          ),
        },
        201,
      );
    }

    // Single product operations: /api/admin-products/:id
    const productId = subpath.replace(/^\/+/, '').split('/')[0] ?? '';
    if (productId && method === 'PUT') {
      const staff = await requirePermission(req, 'canManageProducts');
      const body = productInputSchema.parse(await readJson(req));

      const [existing] = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, productId))
        .limit(1);
      if (!existing) throw new HttpError(404, 'Product not found.');

      await db
        .update(schema.products)
        .set({
          sku: body.sku.toUpperCase(),
          name: body.name,
          category: body.category,
          brand: body.brand,
          description: body.description,
          frameType: body.frameType || null,
          designModel: body.designModel || null,
          featured: body.featured,
          isNewDesign: body.isNewDesign,
          basePricePaise: body.basePricePaise,
          discountPaise: body.discountPaise,
          discountLabel: body.discountLabel || null,
          lowStockThreshold: body.lowStockThreshold,
          availabilityOverride: body.availabilityOverride,
          requiresConfirmation: body.requiresConfirmation,
          archived: body.archived,
          updatedAt: new Date(),
        })
        .where(eq(schema.products.id, productId));

      // Upsert variants without destroying inventory history
      for (const v of body.variants) {
        if (v.id) {
          const [exVar] = await db
            .select()
            .from(schema.productVariants)
            .where(eq(schema.productVariants.id, v.id))
            .limit(1);
          if (exVar && exVar.productId === productId) {
            await db
              .update(schema.productVariants)
              .set({
                sku: v.sku.toUpperCase(),
                color: v.color,
                size: v.size,
                variantLabel: v.variantLabel || `${v.color} / ${v.size}`,
                priceOverridePaise: v.priceOverridePaise ?? null,
                discountOverridePaise: v.discountOverridePaise ?? null,
                lowStockThreshold: v.lowStockThreshold,
                availabilityOverride: v.availabilityOverride,
                active: v.active,
                updatedAt: new Date(),
              })
              .where(eq(schema.productVariants.id, exVar.id));
            continue;
          }
        }
        const initialQty = v.stockQty ?? 0;
        const [newVar] = await db
          .insert(schema.productVariants)
          .values({
            productId,
            sku: v.sku.toUpperCase(),
            color: v.color,
            size: v.size,
            variantLabel: v.variantLabel || `${v.color} / ${v.size}`,
            priceOverridePaise: v.priceOverridePaise ?? null,
            discountOverridePaise: v.discountOverridePaise ?? null,
            stockQty: initialQty,
            reservedQty: 0,
            lowStockThreshold: v.lowStockThreshold,
            availabilityOverride: v.availabilityOverride,
            active: v.active,
          })
          .returning();

        if (initialQty > 0) {
          await db.insert(schema.inventoryMovements).values({
            productId,
            variantId: newVar.id,
            movementType: 'arrival',
            qtyDelta: initialQty,
            prevQty: 0,
            newQty: initialQty,
            reason: 'Initial stock on new variant',
            staffUserId: staff.id,
          });
        }
      }

      await writeAuditEvent({
        entityType: 'product',
        entityId: productId,
        action: 'product_updated',
        summary: `Updated product ${body.name} (${body.sku})`,
        previousValues: {
          name: existing.name,
          basePricePaise: existing.basePricePaise,
          discountPaise: existing.discountPaise,
          availabilityOverride: existing.availabilityOverride,
          archived: existing.archived,
        },
        newValues: {
          name: body.name,
          basePricePaise: body.basePricePaise,
          discountPaise: body.discountPaise,
          availabilityOverride: body.availabilityOverride,
          archived: body.archived,
        },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      const { rows, variantsByProduct, imagesByProduct } = await loadProductsWithRelations({
        productId,
      });
      return jsonResponse({
        product: mapAdminProduct(
          rows[0],
          variantsByProduct.get(productId) ?? [],
          imagesByProduct.get(productId) ?? [],
        ),
      });
    }

    // Archive / unarchive shortcut
    if (productId && subpath.endsWith('/archive') && method === 'PATCH') {
      const staff = await requirePermission(req, 'canManageProducts');
      const { archived } = (await readJson(req)) as { archived: boolean };
      const [updated] = await db
        .update(schema.products)
        .set({ archived: Boolean(archived), updatedAt: new Date() })
        .where(eq(schema.products.id, productId))
        .returning();
      if (!updated) throw new HttpError(404, 'Product not found.');

      await writeAuditEvent({
        entityType: 'product',
        entityId: productId,
        action: archived ? 'product_archived' : 'product_restored',
        summary: `${archived ? 'Archived' : 'Restored'} product ${updated.name}`,
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ ok: true, archived: updated.archived });
    }

    throw new HttpError(404, 'Admin products endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/admin-products', '/api/admin-products/*'],
};
