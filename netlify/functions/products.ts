import type { Config, Context } from '@netlify/functions';
import { HttpError, errorResponse, getApiSubpath, jsonResponse } from './lib/http';
import { loadProductsWithRelations, mapPublicProduct } from './lib/products';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    if (req.method.toUpperCase() !== 'GET') {
      throw new HttpError(405, 'Method not allowed');
    }

    const subpath = getApiSubpath(req, 'products');
    const url = new URL(req.url);

    // Single product by slug: /api/products/:slug
    if (subpath !== '/' && subpath !== '') {
      const slug = decodeURIComponent(subpath.replace(/^\/+/, '').split('/')[0] ?? '');
      const { rows, variantsByProduct, imagesByProduct } = await loadProductsWithRelations({ slug });
      const row = rows[0];
      if (!row || row.archived) {
        throw new HttpError(404, 'Product not found.');
      }
      const product = mapPublicProduct(
        row,
        variantsByProduct.get(row.id) ?? [],
        imagesByProduct.get(row.id) ?? [],
      );
      return jsonResponse({ product });
    }

    // List & filter public catalogue
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const category = (url.searchParams.get('category') ?? '').trim();
    const brand = (url.searchParams.get('brand') ?? '').trim().toLowerCase();
    const design = (url.searchParams.get('design') ?? '').trim().toLowerCase();
    const color = (url.searchParams.get('color') ?? '').trim().toLowerCase();
    const size = (url.searchParams.get('size') ?? '').trim().toLowerCase();
    const onlyNew = url.searchParams.get('new') === 'true';
    const minPriceRupees = parseFloat(url.searchParams.get('minPrice') ?? '');
    const maxPriceRupees = parseFloat(url.searchParams.get('maxPrice') ?? '');
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') ?? '100', 10) || 100));

    const { rows, variantsByProduct, imagesByProduct } = await loadProductsWithRelations({
      includeArchived: false,
    });

    const mapped = rows
      .map((row) =>
        mapPublicProduct(row, variantsByProduct.get(row.id) ?? [], imagesByProduct.get(row.id) ?? []),
      )
      .filter((p) => {
        if (category && p.category !== category) return false;
        if (brand && p.brand.toLowerCase() !== brand) return false;
        if (onlyNew && !p.isNewDesign) return false;
        if (design && !(p.designModel ?? '').toLowerCase().includes(design) && !(p.frameType ?? '').toLowerCase().includes(design)) {
          return false;
        }
        if (color && !p.variants.some((v) => v.color.toLowerCase().includes(color))) return false;
        if (size && !p.variants.some((v) => v.size.toLowerCase().includes(size))) return false;
        if (Number.isFinite(minPriceRupees) && p.effectivePricePaise < Math.round(minPriceRupees * 100)) return false;
        if (Number.isFinite(maxPriceRupees) && p.effectivePricePaise > Math.round(maxPriceRupees * 100)) return false;
        if (q) {
          const hay = [
            p.name,
            p.brand,
            p.sku,
            p.designModel ?? '',
            p.frameType ?? '',
            p.description,
            ...p.variants.map((v) => `${v.sku} ${v.color} ${v.size}`),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, limit);

    return jsonResponse({ products: mapped });
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/products', '/api/products/*'],
};
