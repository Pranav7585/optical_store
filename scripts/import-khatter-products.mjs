import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.SITE_URL || 'http://localhost:5173').replace(/\/+$/, '');
const PRODUCTS_PATH = path.resolve(process.cwd(), 'seed/products.json');

async function run() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD env vars before running.');
  }

  const products = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf8'));

  // 1. Login as owner/admin
  const loginRes = await fetch(`${BASE_URL}/api/auth/staff/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!loginRes.ok) {
    throw new Error(`Login failed on ${BASE_URL}: ${loginRes.status} ${await loginRes.text()}`);
  }
  const cookieHeader = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';
  console.log(`Logged in as ${email} on ${BASE_URL}`);

  // 2. Load existing products to keep import idempotent
  const existingRes = await fetch(`${BASE_URL}/api/admin-products?archived=true`, {
    headers: { Cookie: cookieHeader },
  });
  const existingJson = await existingRes.json();
  const existingBySku = new Map((existingJson.products || []).map((p) => [p.sku, p]));

  let createdCount = 0;
  let uploadedCount = 0;

  for (const item of products) {
    let prod = existingBySku.get(item.sku);
    if (!prod) {
      const payload = {
        sku: item.sku,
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
        lowStockThreshold: 2,
        availabilityOverride: 'auto',
        requiresConfirmation: true,
        archived: false,
        variants: item.variants.map((v) => ({
          sku: v.sku,
          color: v.color,
          size: v.size,
          stockQty: v.stockQty,
          lowStockThreshold: 2,
          availabilityOverride: 'auto',
          active: true,
        })),
      };
      const createRes = await fetch(`${BASE_URL}/api/admin-products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
        body: JSON.stringify(payload),
      });
      if (!createRes.ok) {
        console.error(`Failed creating ${item.sku}:`, createRes.status, await createRes.text());
        continue;
      }
      prod = (await createRes.json()).product;
      createdCount += 1;
      console.log(`Created ${item.sku} -> ${prod.name}`);
    } else {
      console.log(`Exists ${item.sku} (images: ${prod.images.length})`);
    }

    // Upload any missing images from seed/images/ directly into Netlify Blobs
    const expectedImages = item.images || [];
    if ((prod.images?.length ?? 0) < expectedImages.length) {
      for (const relPath of expectedImages.slice(prod.images?.length ?? 0)) {
        const absPath = path.resolve(process.cwd(), relPath);
        if (!fs.existsSync(absPath)) {
          console.warn(`Missing image file: ${absPath}`);
          continue;
        }
        const bytes = fs.readFileSync(absPath);
        const ext = path.extname(absPath).toLowerCase();
        const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

        const upRes = await fetch(`${BASE_URL}/api/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
          body: JSON.stringify({
            productId: prod.id,
            altText: item.name,
            contentType: mime,
            dataBase64: bytes.toString('base64'),
          }),
        });
        if (!upRes.ok) {
          console.error(`Failed uploading ${relPath} for ${item.sku}:`, upRes.status, await upRes.text());
        } else {
          uploadedCount += 1;
          const upJson = await upRes.json();
          console.log(`Uploaded ${relPath} -> ${upJson.image.url}`);
        }
      }
    }
  }

  console.log('DONE:', JSON.stringify({ createdCount, uploadedCount, totalProducts: products.length }));
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
