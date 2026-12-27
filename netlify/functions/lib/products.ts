import { asc, desc, eq, inArray } from 'drizzle-orm';
import type {
  AdminProductDTO,
  AdminVariantDTO,
  AvailabilityOverride,
  ProductCategory,
  ProductImageDTO,
  PublicProductDTO,
  PublicVariantDTO,
} from '../../../shared/types';
import type { PublicAvailability } from '../../../shared/constants';
import { computePublicAvailability } from '../../../shared/utils';
import { getDb, schema } from './db';

function aggregateProductAvailability(
  productOverride: AvailabilityOverride,
  variantAvailabilities: PublicAvailability[],
): PublicAvailability {
  if (productOverride === 'contact_to_order') return 'Contact the shop to order';
  if (productOverride === 'out_of_stock') return 'Out of stock';
  if (variantAvailabilities.includes('Available')) return 'Available';
  if (variantAvailabilities.includes('Contact the shop to order')) return 'Contact the shop to order';
  return 'Out of stock';
}

export async function loadProductsWithRelations(options: {
  includeArchived?: boolean;
  productId?: string;
  slug?: string;
} = {}): Promise<{
  rows: typeof schema.products.$inferSelect[];
  variantsByProduct: Map<string, (typeof schema.productVariants.$inferSelect)[]>;
  imagesByProduct: Map<string, (typeof schema.productImages.$inferSelect)[]>;
}> {
  const db = getDb();
  let rows: (typeof schema.products.$inferSelect)[];

  if (options.productId) {
    rows = await db.select().from(schema.products).where(eq(schema.products.id, options.productId)).limit(1);
  } else if (options.slug) {
    rows = await db.select().from(schema.products).where(eq(schema.products.slug, options.slug)).limit(1);
  } else if (options.includeArchived) {
    rows = await db.select().from(schema.products).orderBy(desc(schema.products.createdAt));
  } else {
    rows = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.archived, false))
      .orderBy(desc(schema.products.featured), desc(schema.products.createdAt));
  }

  const variantsByProduct = new Map<string, (typeof schema.productVariants.$inferSelect)[]>();
  const imagesByProduct = new Map<string, (typeof schema.productImages.$inferSelect)[]>();

  if (rows.length === 0) {
    return { rows, variantsByProduct, imagesByProduct };
  }

  const productIds = rows.map((r) => r.id);
  const [variants, images] = await Promise.all([
    db
      .select()
      .from(schema.productVariants)
      .where(inArray(schema.productVariants.productId, productIds))
      .orderBy(asc(schema.productVariants.createdAt)),
    db
      .select()
      .from(schema.productImages)
      .where(inArray(schema.productImages.productId, productIds))
      .orderBy(asc(schema.productImages.sortOrder), asc(schema.productImages.createdAt)),
  ]);

  for (const v of variants) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }
  for (const img of images) {
    const list = imagesByProduct.get(img.productId) ?? [];
    list.push(img);
    imagesByProduct.set(img.productId, list);
  }

  return { rows, variantsByProduct, imagesByProduct };
}

function mapImage(img: typeof schema.productImages.$inferSelect): ProductImageDTO {
  return {
    id: img.id,
    url: `/media/${img.blobKey}`,
    altText: img.altText,
    variantId: img.variantId,
    sortOrder: img.sortOrder,
  };
}

export function mapPublicProduct(
  p: typeof schema.products.$inferSelect,
  variants: (typeof schema.productVariants.$inferSelect)[],
  images: (typeof schema.productImages.$inferSelect)[],
): PublicProductDTO {
  const activeVariants = variants.filter((v) => v.active);
  const publicVariants: PublicVariantDTO[] = activeVariants.map((v) => {
    const originalPricePaise = v.priceOverridePaise ?? p.basePricePaise;
    const discountPaise = v.discountOverridePaise ?? p.discountPaise;
    const pricePaise = Math.max(0, originalPricePaise - discountPaise);
    const availableQty = Math.max(0, v.stockQty - v.reservedQty);
    return {
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      variantLabel: v.variantLabel,
      pricePaise,
      originalPricePaise,
      discountPaise,
      availability: computePublicAvailability(availableQty, v.availabilityOverride),
      active: v.active,
    };
  });

  const effectivePricePaise = Math.max(0, p.basePricePaise - p.discountPaise);
  const availability = aggregateProductAvailability(
    p.availabilityOverride as AvailabilityOverride,
    publicVariants.map((v) => v.availability),
  );

  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    category: p.category as ProductCategory,
    brand: p.brand,
    description: p.description,
    frameType: p.frameType,
    designModel: p.designModel,
    featured: p.featured,
    isNewDesign: p.isNewDesign,
    basePricePaise: p.basePricePaise,
    discountPaise: p.discountPaise,
    effectivePricePaise,
    discountLabel: p.discountLabel,
    requiresConfirmation: p.requiresConfirmation,
    availability,
    isSample: p.isSample,
    images: images.map(mapImage),
    variants: publicVariants,
  };
}

export function mapAdminProduct(
  p: typeof schema.products.$inferSelect,
  variants: (typeof schema.productVariants.$inferSelect)[],
  images: (typeof schema.productImages.$inferSelect)[],
): AdminProductDTO {
  const adminVariants: AdminVariantDTO[] = variants.map((v) => {
    const originalPricePaise = v.priceOverridePaise ?? p.basePricePaise;
    const discountPaise = v.discountOverridePaise ?? p.discountPaise;
    const pricePaise = Math.max(0, originalPricePaise - discountPaise);
    const availableQty = Math.max(0, v.stockQty - v.reservedQty);
    return {
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      variantLabel: v.variantLabel,
      pricePaise,
      originalPricePaise,
      discountPaise,
      priceOverridePaise: v.priceOverridePaise,
      discountOverridePaise: v.discountOverridePaise,
      stockQty: v.stockQty,
      reservedQty: v.reservedQty,
      availableQty,
      lowStockThreshold: v.lowStockThreshold,
      availabilityOverride: v.availabilityOverride as AvailabilityOverride,
      availability: computePublicAvailability(availableQty, v.availabilityOverride),
      active: v.active,
      isSample: v.isSample,
    };
  });

  const activeVariantAvails = adminVariants.filter((v) => v.active).map((v) => v.availability);
  const availability = aggregateProductAvailability(
    p.availabilityOverride as AvailabilityOverride,
    activeVariantAvails,
  );
  const totalStockQty = adminVariants.reduce((s, v) => s + v.stockQty, 0);
  const totalReservedQty = adminVariants.reduce((s, v) => s + v.reservedQty, 0);

  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    category: p.category as ProductCategory,
    brand: p.brand,
    description: p.description,
    frameType: p.frameType,
    designModel: p.designModel,
    featured: p.featured,
    isNewDesign: p.isNewDesign,
    basePricePaise: p.basePricePaise,
    discountPaise: p.discountPaise,
    discountLabel: p.discountLabel,
    lowStockThreshold: p.lowStockThreshold,
    availabilityOverride: p.availabilityOverride as AvailabilityOverride,
    requiresConfirmation: p.requiresConfirmation,
    archived: p.archived,
    isSample: p.isSample,
    availability,
    totalStockQty,
    totalReservedQty,
    images: images.map(mapImage),
    variants: adminVariants,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}
