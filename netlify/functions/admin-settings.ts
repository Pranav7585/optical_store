import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Config, Context } from '@netlify/functions';
import { desc, eq } from 'drizzle-orm';
import { defaultPermissionsForRole, hashPassword } from './lib/auth';
import { getProductImagesStore } from './lib/blobs';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import { requireOwner, requirePermission, toStaffDTO, writeAuditEvent } from './lib/session';
import { ensureStoreSettings, toAdminSettings } from './lib/settings';
import { staffCreateSchema } from './lib/validation';
import { slugify } from '../../shared/utils';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'admin-settings');
    const method = req.method.toUpperCase();
    const db = getDb();

    // Get full settings
    if ((subpath === '/' || subpath === '') && method === 'GET') {
      await requirePermission(req, 'canManageSettings');
      const row = await ensureStoreSettings();
      return jsonResponse({ settings: toAdminSettings(row) });
    }

    // Update store settings (owner only)
    if ((subpath === '/' || subpath === '') && method === 'PUT') {
      const owner = await requireOwner(req);
      const current = await ensureStoreSettings();
      const body = (await readJson(req)) as Record<string, unknown>;

      const safeUrl = (val: unknown): string | null => {
        if (typeof val !== 'string' || !val.trim()) return null;
        try {
          const parsed = new URL(val.trim());
          if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
          return null;
        } catch {
          return null;
        }
      };

      const [updated] = await db
        .update(schema.storeSettings)
        .set({
          businessName: typeof body.businessName === 'string' && body.businessName.trim() ? body.businessName.trim() : current.businessName,
          location: typeof body.location === 'string' && body.location.trim() ? body.location.trim() : current.location,
          phone: typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim() : null,
          whatsappNumber: typeof body.whatsappNumber === 'string' && body.whatsappNumber.trim() ? body.whatsappNumber.trim() : null,
          email: typeof body.email === 'string' && body.email.trim() ? body.email.trim() : null,
          instagramUrl: body.instagramUrl !== undefined ? safeUrl(body.instagramUrl) : current.instagramUrl,
          facebookUrl: body.facebookUrl !== undefined ? safeUrl(body.facebookUrl) : current.facebookUrl,
          openingHours: Array.isArray(body.openingHours) ? (body.openingHours as typeof current.openingHours) : current.openingHours,
          openingHoursConfirmed: typeof body.openingHoursConfirmed === 'boolean' ? body.openingHoursConfirmed : current.openingHoursConfirmed,
          eyeTestingDescription: typeof body.eyeTestingDescription === 'string' ? body.eyeTestingDescription : current.eyeTestingDescription,
          freeEyeCheckupEnabled: typeof body.freeEyeCheckupEnabled === 'boolean' ? body.freeEyeCheckupEnabled : current.freeEyeCheckupEnabled,
          freeEyeCheckupTerms: typeof body.freeEyeCheckupTerms === 'string' && body.freeEyeCheckupTerms.trim() ? body.freeEyeCheckupTerms.trim() : null,
          confirmationNotice: typeof body.confirmationNotice === 'string' && body.confirmationNotice.trim() ? body.confirmationNotice.trim() : current.confirmationNotice,
          taxEnabled: typeof body.taxEnabled === 'boolean' ? body.taxEnabled : current.taxEnabled,
          taxLabel: typeof body.taxLabel === 'string' && body.taxLabel.trim() ? body.taxLabel.trim() : current.taxLabel,
          taxRateBps: typeof body.taxRateBps === 'number' && Number.isFinite(body.taxRateBps) ? Math.max(0, Math.min(5000, Math.round(body.taxRateBps))) : current.taxRateBps,
          taxInclusive: typeof body.taxInclusive === 'boolean' ? body.taxInclusive : current.taxInclusive,
          gstNumber: typeof body.gstNumber === 'string' && body.gstNumber.trim() ? body.gstNumber.trim() : null,
          invoicePrefix: typeof body.invoicePrefix === 'string' && body.invoicePrefix.trim() ? body.invoicePrefix.trim() : current.invoicePrefix,
          orderPrefix: typeof body.orderPrefix === 'string' && body.orderPrefix.trim() ? body.orderPrefix.trim() : current.orderPrefix,
          acceptedPaymentMethods: Array.isArray(body.acceptedPaymentMethods) ? (body.acceptedPaymentMethods as typeof current.acceptedPaymentMethods) : current.acceptedPaymentMethods,
          onlinePaymentsEnabled: typeof body.onlinePaymentsEnabled === 'boolean' ? body.onlinePaymentsEnabled : current.onlinePaymentsEnabled,
          deliveryRules: body.deliveryRules && typeof body.deliveryRules === 'object' ? (body.deliveryRules as typeof current.deliveryRules) : current.deliveryRules,
          loyaltyEnabled: typeof body.loyaltyEnabled === 'boolean' ? body.loyaltyEnabled : current.loyaltyEnabled,
          loyaltyEarnRatePaisePerPoint: typeof body.loyaltyEarnRatePaisePerPoint === 'number' ? Math.max(100, Math.round(body.loyaltyEarnRatePaisePerPoint)) : current.loyaltyEarnRatePaisePerPoint,
          loyaltyPointValuePaise: typeof body.loyaltyPointValuePaise === 'number' ? Math.max(1, Math.round(body.loyaltyPointValuePaise)) : current.loyaltyPointValuePaise,
          loyaltyTerms: typeof body.loyaltyTerms === 'string' && body.loyaltyTerms.trim() ? body.loyaltyTerms.trim() : null,
          prescriptionFeatureEnabled: typeof body.prescriptionFeatureEnabled === 'boolean' ? body.prescriptionFeatureEnabled : current.prescriptionFeatureEnabled,
          privacyNotice: typeof body.privacyNotice === 'string' && body.privacyNotice.trim() ? body.privacyNotice.trim() : current.privacyNotice,
          whatsappTemplates: body.whatsappTemplates && typeof body.whatsappTemplates === 'object' ? (body.whatsappTemplates as typeof current.whatsappTemplates) : current.whatsappTemplates,
          updatedByStaffId: owner.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.storeSettings.id, 1))
        .returning();

      await writeAuditEvent({
        entityType: 'settings',
        entityId: '1',
        action: 'settings_updated',
        summary: `Owner ${owner.name} updated store settings`,
        previousValues: { taxEnabled: current.taxEnabled, taxRateBps: current.taxRateBps, freeEyeCheckupEnabled: current.freeEyeCheckupEnabled },
        newValues: { taxEnabled: updated.taxEnabled, taxRateBps: updated.taxRateBps, freeEyeCheckupEnabled: updated.freeEyeCheckupEnabled },
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse({ settings: toAdminSettings(updated) });
    }

    // ---- STAFF MANAGEMENT (Owner only) ----
    if (subpath === '/staff' && method === 'GET') {
      await requireOwner(req);
      const rows = await db.select().from(schema.staffUsers).orderBy(desc(schema.staffUsers.createdAt));
      return jsonResponse({ staff: rows.map(toStaffDTO) });
    }

    if (subpath === '/staff' && method === 'POST') {
      const owner = await requireOwner(req);
      const body = staffCreateSchema.parse(await readJson(req));
      const [created] = await db
        .insert(schema.staffUsers)
        .values({
          name: body.name,
          email: body.email.toLowerCase(),
          phone: body.phone || null,
          role: body.role,
          permissions: body.permissions ?? defaultPermissionsForRole(body.role),
          passwordHash: hashPassword(body.password),
          active: true,
        })
        .returning();

      await writeAuditEvent({
        entityType: 'staff',
        entityId: created.id,
        action: 'staff_created',
        summary: `Created ${created.role} account for ${created.name} (${created.email})`,
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse({ staff: toStaffDTO(created) }, 201);
    }

    if (subpath.startsWith('/staff/') && method === 'PATCH') {
      const owner = await requireOwner(req);
      const targetId = subpath.split('/')[2];
      const body = (await readJson(req)) as {
        name?: string;
        email?: string;
        active?: boolean;
        role?: 'owner' | 'staff';
        permissions?: typeof schema.staffUsers.$inferSelect.permissions;
        password?: string;
      };
      if (targetId === owner.id && body.active === false) {
        throw new HttpError(400, 'You cannot deactivate your own owner account.');
      }

      const [existing] = await db.select().from(schema.staffUsers).where(eq(schema.staffUsers.id, targetId)).limit(1);
      if (!existing) throw new HttpError(404, 'Staff member not found.');

      const updateValues: Partial<typeof schema.staffUsers.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (typeof body.name === 'string' && body.name.trim().length >= 2) {
        updateValues.name = body.name.trim();
      }
      if (typeof body.email === 'string' && body.email.trim()) {
        const nextEmail = body.email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
          throw new HttpError(400, 'Please enter a valid email / user ID.');
        }
        if (nextEmail !== existing.email) {
          const [conflict] = await db
            .select({ id: schema.staffUsers.id })
            .from(schema.staffUsers)
            .where(eq(schema.staffUsers.email, nextEmail))
            .limit(1);
          if (conflict && conflict.id !== targetId) {
            throw new HttpError(409, 'Another staff account already uses that email / user ID.');
          }
          updateValues.email = nextEmail;
        }
      }
      if (typeof body.active === 'boolean') updateValues.active = body.active;
      if (body.role) updateValues.role = body.role;
      if (body.permissions) updateValues.permissions = body.permissions;
      if (typeof body.password === 'string' && body.password.trim().length > 0) {
        if (body.password.length < 10) {
          throw new HttpError(400, 'Password must be at least 10 characters.');
        }
        updateValues.passwordHash = hashPassword(body.password);
      }

      const [updated] = await db
        .update(schema.staffUsers)
        .set(updateValues)
        .where(eq(schema.staffUsers.id, targetId))
        .returning();

      await writeAuditEvent({
        entityType: 'staff',
        entityId: targetId,
        action: 'staff_updated',
        summary: `Updated staff account ${existing.email}${updated.email !== existing.email ? ` → ${updated.email}` : ''}`,
        previousValues: { name: existing.name, email: existing.email, role: existing.role, active: existing.active },
        newValues: { name: updated.name, email: updated.email, role: updated.role, active: updated.active, passwordReset: Boolean(updateValues.passwordHash) },
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse({ staff: toStaffDTO(updated) });
    }

    // ---- 1-CLICK KHATTER OPTICAL 15-PRODUCT CATALOGUE IMPORTER (Owner only, reads seed/ into DB + Netlify Blobs) ----
    if (subpath === '/import-catalog' && method === 'POST') {
      const owner = await requireOwner(req);
      const candidates = [
        path.resolve(process.cwd(), 'seed'),
        path.resolve('/var/task/seed'),
      ];
      const seedDir = candidates.find((d) => fs.existsSync(path.join(d, 'products.json')));
      if (!seedDir) {
        throw new HttpError(500, 'Seed catalog files were not bundled with this function deployment.');
      }

      const items = JSON.parse(fs.readFileSync(path.join(seedDir, 'products.json'), 'utf8')) as Array<{
        sku: string;
        name: string;
        category: string;
        brand: string;
        frameType?: string;
        designModel?: string;
        description: string;
        basePricePaise: number;
        discountPaise: number;
        discountLabel?: string;
        featured?: boolean;
        isNewDesign?: boolean;
        images?: string[];
        variants: Array<{ sku: string; color: string; size: string; stockQty: number }>;
      }>;

      const store = getProductImagesStore();
      let createdProducts = 0;
      let uploadedImages = 0;

      for (const item of items) {
        let [prod] = await db
          .select()
          .from(schema.products)
          .where(eq(schema.products.sku, item.sku))
          .limit(1);

        if (!prod) {
          const [inserted] = await db
            .insert(schema.products)
            .values({
              sku: item.sku,
              slug: slugify(`${item.brand}-${item.name}-${item.sku}`),
              name: item.name,
              category: item.category,
              brand: item.brand,
              description: item.description,
              frameType: item.frameType || null,
              designModel: item.designModel || null,
              featured: Boolean(item.featured),
              isNewDesign: Boolean(item.isNewDesign),
              basePricePaise: item.basePricePaise,
              discountPaise: item.discountPaise || 0,
              discountLabel: item.discountLabel || null,
              lowStockThreshold: 2,
              availabilityOverride: 'auto',
              requiresConfirmation: true,
              archived: false,
              isSample: false,
            })
            .returning();
          prod = inserted;
          createdProducts += 1;

          for (const v of item.variants) {
            const [vRow] = await db
              .insert(schema.productVariants)
              .values({
                productId: prod.id,
                sku: v.sku,
                color: v.color,
                size: v.size,
                variantLabel: `${v.color} / ${v.size}`,
                stockQty: v.stockQty,
                reservedQty: 0,
                lowStockThreshold: 2,
                availabilityOverride: 'auto',
                active: true,
                isSample: false,
              })
              .returning();

            if (v.stockQty > 0) {
              await db.insert(schema.inventoryMovements).values({
                productId: prod.id,
                variantId: vRow.id,
                movementType: 'arrival',
                qtyDelta: v.stockQty,
                prevQty: 0,
                newQty: v.stockQty,
                reason: 'Initial catalog import from seed/products.json',
                staffUserId: owner.id,
                isSample: false,
              });
            }
          }
        }

        // Upload any missing images directly from bundled seed/images/ into Netlify Blobs
        const existingImgs = await db
          .select({ id: schema.productImages.id })
          .from(schema.productImages)
          .where(eq(schema.productImages.productId, prod.id));
        const imgPaths = item.images ?? [];
        if (existingImgs.length < imgPaths.length) {
          for (const rel of imgPaths.slice(existingImgs.length)) {
            const filename = path.basename(rel);
            const imgPath = path.join(seedDir, 'images', filename);
            if (!fs.existsSync(imgPath)) continue;
            const nodeBuf = fs.readFileSync(imgPath);
            const ab = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
            const ext = path.extname(filename).toLowerCase();
            const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
            const blobKey = `${prod.id}/${crypto.randomUUID()}${ext || '.jpg'}`;

            await store.set(blobKey, ab, {
              metadata: { productId: prod.id, contentType },
            });
            await db.insert(schema.productImages).values({
              productId: prod.id,
              blobKey,
              contentType,
              sizeBytes: nodeBuf.byteLength,
              altText: item.name,
              sortOrder: uploadedImages,
              uploadedByStaffId: owner.id,
            });
            uploadedImages += 1;
          }
        }
      }

      await writeAuditEvent({
        entityType: 'product',
        entityId: 'catalog_import',
        action: 'catalog_imported',
        summary: `Imported ${createdProducts} product(s) and ${uploadedImages} photo(s) from bundled catalog into Netlify DB & Blobs`,
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse({ createdProducts, uploadedImages, totalInSeed: items.length });
    }

    // ---- OPTIONAL CLEARLY-LABELLED SAMPLE CATALOGUE LOADER (Owner only) ----
    if (subpath === '/sample-data' && method === 'POST') {
      const owner = await requireOwner(req);
      const sampleCatalog = [
        {
          sku: 'SAMPLE-RB-01',
          name: '[SAMPLE] Classic Metal Aviator Frame',
          category: 'sunglasses',
          brand: 'Ray-Ban',
          frameType: 'Aviator Full Rim',
          designModel: 'SAMPLE-AV-3025',
          description: 'Clearly labelled sample catalogue entry for testing storefront filters and cart workflows. Replace with verified Khatter Optical stock.',
          basePricePaise: 799000,
          discountPaise: 0,
          featured: true,
          isNewDesign: true,
          variants: [
            { sku: 'SAMPLE-RB-01-GLD-M', color: 'Gold', size: '58-14-135', stockQty: 3 },
            { sku: 'SAMPLE-RB-01-BLK-M', color: 'Matte Black', size: '58-14-135', stockQty: 0 },
          ],
        },
        {
          sku: 'SAMPLE-JJ-02',
          name: '[SAMPLE] Lightweight Acetate Round Frame',
          category: 'spectacle_frames',
          brand: 'John Jacobs',
          frameType: 'Full Rim',
          designModel: 'SAMPLE-JJ-RND',
          description: 'Sample spectacle frame entry for demonstration only.',
          basePricePaise: 320000,
          discountPaise: 20000,
          discountLabel: 'Sample Offer',
          featured: true,
          isNewDesign: true,
          variants: [
            { sku: 'SAMPLE-JJ-02-TRT-M', color: 'Tortoise', size: '49-20-142', stockQty: 5 },
          ],
        },
        {
          sku: 'SAMPLE-FT-03',
          name: '[SAMPLE] Everyday Rectangle Frame',
          category: 'spectacle_frames',
          brand: 'Fastrack',
          frameType: 'Half Rim',
          designModel: 'SAMPLE-FT-RECT',
          description: 'Sample frame entry for testing size and colour search.',
          basePricePaise: 149900,
          discountPaise: 0,
          featured: true,
          isNewDesign: false,
          variants: [
            { sku: 'SAMPLE-FT-03-NVY-L', color: 'Navy Blue', size: '54-17-140', stockQty: 4 },
          ],
        },
        {
          sku: 'SAMPLE-TT-04',
          name: '[SAMPLE] Titanium Rimless Optical Frame',
          category: 'spectacle_frames',
          brand: 'Titan',
          frameType: 'Rimless',
          designModel: 'SAMPLE-TT-RIM',
          description: 'Sample entry marked Contact the shop to order.',
          basePricePaise: 450000,
          discountPaise: 0,
          featured: false,
          isNewDesign: true,
          availabilityOverride: 'contact_to_order',
          variants: [
            { sku: 'SAMPLE-TT-04-SLV-M', color: 'Silver', size: '52-18-140', stockQty: 0 },
          ],
        },
        {
          sku: 'SAMPLE-LC-05',
          name: '[SAMPLE] Classic Daily Spectacle Frame',
          category: 'spectacle_frames',
          brand: 'Local frames',
          frameType: 'Full Rim',
          designModel: 'SAMPLE-LC-101',
          description: 'Sample local frame catalogue item.',
          basePricePaise: 75000,
          discountPaise: 0,
          featured: true,
          isNewDesign: false,
          variants: [
            { sku: 'SAMPLE-LC-05-BLK-M', color: 'Black', size: '51-17-138', stockQty: 6 },
          ],
        },
        {
          sku: 'SAMPLE-CL-06',
          name: '[SAMPLE] Monthly Clear Contact Lens Pack',
          category: 'contact_lenses',
          brand: 'Local frames',
          frameType: 'Box of 6',
          designModel: 'SAMPLE-CL-MON',
          description: 'Sample contact lens listing marked Contact the shop to order.',
          basePricePaise: 120000,
          discountPaise: 0,
          featured: false,
          isNewDesign: false,
          availabilityOverride: 'contact_to_order',
          variants: [
            { sku: 'SAMPLE-CL-06-CLR-STD', color: 'Clear', size: 'Box of 6', stockQty: 0 },
          ],
        },
      ];

      let inserted = 0;
      for (const item of sampleCatalog) {
        const [existing] = await db
          .select({ id: schema.products.id })
          .from(schema.products)
          .where(eq(schema.products.sku, item.sku))
          .limit(1);
        if (existing) continue;

        const [prod] = await db
          .insert(schema.products)
          .values({
            sku: item.sku,
            slug: slugify(`${item.brand}-${item.name}-${item.sku}`),
            name: item.name,
            category: item.category,
            brand: item.brand,
            description: item.description,
            frameType: item.frameType,
            designModel: item.designModel,
            featured: item.featured,
            isNewDesign: item.isNewDesign,
            basePricePaise: item.basePricePaise,
            discountPaise: item.discountPaise,
            discountLabel: item.discountLabel ?? null,
            availabilityOverride: item.availabilityOverride ?? 'auto',
            isSample: true,
          })
          .returning();

        for (const v of item.variants) {
          const [vRow] = await db
            .insert(schema.productVariants)
            .values({
              productId: prod.id,
              sku: v.sku,
              color: v.color,
              size: v.size,
              variantLabel: `${v.color} / ${v.size}`,
              stockQty: v.stockQty,
              isSample: true,
            })
            .returning();

          if (v.stockQty > 0) {
            await db.insert(schema.inventoryMovements).values({
              productId: prod.id,
              variantId: vRow.id,
              movementType: 'arrival',
              qtyDelta: v.stockQty,
              prevQty: 0,
              newQty: v.stockQty,
              reason: 'Sample data loaded for testing',
              staffUserId: owner.id,
              isSample: true,
            });
          }
        }
        inserted += 1;
      }

      await writeAuditEvent({
        entityType: 'sample_data',
        entityId: 'sample',
        action: 'sample_data_loaded',
        summary: `Owner loaded ${inserted} clearly-labelled sample products`,
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse({ inserted });
    }

    if (subpath === '/sample-data' && method === 'DELETE') {
      const owner = await requireOwner(req);
      await db.delete(schema.products).where(eq(schema.products.isSample, true));
      await db.delete(schema.orders).where(eq(schema.orders.isSample, true));
      await db.delete(schema.customers).where(eq(schema.customers.isSample, true));
      await db.delete(schema.promotions).where(eq(schema.promotions.isSample, true));
      await db.delete(schema.enquiries).where(eq(schema.enquiries.isSample, true));

      await writeAuditEvent({
        entityType: 'sample_data',
        entityId: 'sample',
        action: 'sample_data_cleared',
        summary: `Owner removed all clearly-labelled sample records`,
        actorType: 'staff',
        actorId: owner.id,
        actorName: owner.name,
      });

      return jsonResponse({ ok: true });
    }

    throw new HttpError(404, 'Admin settings endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/admin-settings', '/api/admin-settings/*'],
};
