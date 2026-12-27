const BASE_URL = 'http://localhost:5173';

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  // 1. Public Store & Products Check
  const storeRes = await fetch(`${BASE_URL}/api/store`);
  assert(storeRes.ok, `/api/store failed: ${storeRes.status}`);
  const store = await storeRes.json();
  console.log('1. STORE OK:', store.settings.businessName, '| currency:', store.settings.currency);

  const prodsRes = await fetch(`${BASE_URL}/api/products?limit=50`);
  assert(prodsRes.ok, `/api/products failed: ${prodsRes.status}`);
  const { products } = await prodsRes.json();
  assert(products.length === 15, `Expected 15 products, got ${products.length}`);

  for (const p of products) {
    assert(p.images.length > 0, `Product ${p.sku} has no image`);
    assert(p.effectivePricePaise >= 50000 && p.effectivePricePaise <= 200000, `Price out of 500-2000 INR range for ${p.sku}: ${p.effectivePricePaise}`);
    assert(!('stockQty' in p) && !('reservedQty' in p), `Stock quantity leaked on public product ${p.sku}`);
    for (const v of p.variants) {
      assert(!('stockQty' in v) && !('reservedQty' in v), `Stock quantity leaked on public variant ${v.sku}`);
    }
  }
  console.log('2. CATALOGUE OK: 15 products, all ₹500–₹2,000, all have photos, zero stock leaks.');

  // 2. Verify Netlify Blobs image streaming on first & last product
  for (const p of [products[0], products[7], products[14]]) {
    const imgRes = await fetch(`${BASE_URL}${p.images[0].url}`);
    assert(imgRes.ok, `Media failed for ${p.sku}: ${imgRes.status}`);
    const ct = imgRes.headers.get('content-type') || '';
    const buf = await imgRes.arrayBuffer();
    assert(ct.startsWith('image/') && buf.byteLength > 5000, `Invalid blob for ${p.sku}: ${ct}, ${buf.byteLength} bytes`);
  }
  console.log('3. BLOBS MEDIA OK: Sampled product images return 200 image/jpeg with full bytes.');

  // 3. Place Test Order via Checkout API (trying to spoof a fake unitPricePaise — server MUST ignore it!)
  const p1 = products.find((p) => p.sku === 'KO-SG-001');
  const p2 = products.find((p) => p.sku === 'KO-FR-001');
  const checkoutRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'TEST CUSTOMER (Demo Verification)',
      customerPhone: '9876543210',
      customerEmail: 'test-order@khatteroptical.local',
      fulfilmentType: 'pickup',
      paymentMethod: 'cash',
      customerNotes: 'Automated E2E verification test order — safe to cancel or archive.',
      orderUpdatesOptIn: true,
      promoOptIn: false,
      items: [
        { productId: p1.id, variantId: p1.variants[0].id, quantity: 1, unitPricePaise: 100 }, // spoof attempt!
        { productId: p2.id, variantId: p2.variants[0].id, quantity: 1 },
      ],
    }),
  });
  const checkoutBodyText = await checkoutRes.text();
  assert(checkoutRes.status === 201, `Checkout failed: ${checkoutRes.status} ${checkoutBodyText}`);
  const checkout = JSON.parse(checkoutBodyText);
  const expectedSubtotal = p1.variants[0].pricePaise + p2.variants[0].pricePaise;
  assert(checkout.order.subtotalPaise === expectedSubtotal, `Server-side price check failed! Expected ${expectedSubtotal}, got ${checkout.order.subtotalPaise}`);
  assert(checkout.order.shopConfirmed === false, 'New website order should require shop confirmation');
  assert(checkout.order.paymentStatus === 'pending', 'New website order should be pending payment');
  console.log('4. CHECKOUT OK:', checkout.order.orderNumber, '| lookupCode:', checkout.lookupCode, '| server-verified total: ₹' + (checkout.order.totalPaise / 100));

  // 4. Secure Order Lookup check (valid + invalid)
  const badLookup = await fetch(`${BASE_URL}/api/orders/lookup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderNumber: checkout.order.orderNumber, verification: 'WRONG999' }),
  });
  assert(badLookup.status === 404, `Bad lookup should fail 404, got ${badLookup.status}`);

  const okLookup = await fetch(`${BASE_URL}/api/orders/lookup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderNumber: checkout.order.orderNumber, verification: checkout.lookupCode }),
  });
  assert(okLookup.ok, `Valid lookup failed: ${okLookup.status}`);
  console.log('5. ORDER LOOKUP OK: Rejects bad code (404), accepts secret lookup code (200).');

  // 5. Admin Flow Verification
  const loginRes = await fetch(`${BASE_URL}/api/auth/staff/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert(loginRes.ok, `Admin login failed: ${loginRes.status}`);
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];

  const orderId = checkout.order.id;

  // 5a. Finalize Invoice v1
  const inv1Res = await fetch(`${BASE_URL}/api/admin-orders/${orderId}/finalize-invoice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ reasonForChange: 'Initial test invoice v1' }),
  });
  const inv1Text = await inv1Res.text();
  assert(inv1Res.status === 201, `Invoice v1 failed: ${inv1Res.status} ${inv1Text}`);
  const inv1 = JSON.parse(inv1Text).invoice;
  assert(inv1.version === 1 && inv1.isCurrent === true, 'Expected invoice v1 current');

  // 5b. Manual edit of price + billing date + shop confirmation -> MUST preserve v1 & issue v2 + log audit diff!
  const editedItems = checkout.order.items.map((it, idx) => ({
    id: it.id,
    productId: it.productId,
    variantId: it.variantId,
    sku: it.sku,
    productName: it.productName,
    variantLabel: it.variantLabel,
    quantity: it.quantity,
    unitPricePaise: idx === 0 ? 119900 : it.unitPricePaise,
    lineDiscountPaise: 0,
  }));
  const patchRes = await fetch(`${BASE_URL}/api/admin-orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      status: 'Confirmed',
      shopConfirmed: true,
      billingDate: '2026-12-18T12:00:00.000Z',
      discountPaise: 5000,
      reasonForChange: 'E2E test: owner price adjustment',
      items: editedItems,
    }),
  });
  const patchText = await patchRes.text();
  assert(patchRes.ok, `Order PATCH failed: ${patchRes.status} ${patchText}`);
  const patched = JSON.parse(patchText);
  assert(patched.newInvoiceVersion && patched.newInvoiceVersion.version === 2, 'Expected auto invoice v2 on finalized order edit');
  assert(patched.order.invoiceVersions.length === 2, 'Expected 2 preserved invoice versions');
  const v1Archived = patched.order.invoiceVersions.find((v) => v.version === 1);
  assert(v1Archived && v1Archived.isCurrent === false, 'v1 must be archived (isCurrent=false)');
  console.log('6. MANUAL ORDER EDIT & INVOICE VERSIONING OK: v1 archived, v2 current, new total ₹' + (patched.order.totalPaise / 100));

  // 5c. Fake online confirmed payment MUST be blocked (400)
  const badPayRes = await fetch(`${BASE_URL}/api/admin-orders/${orderId}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ amountPaise: 10000, method: 'online', status: 'confirmed' }),
  });
  assert(badPayRes.status === 400, `Fake online confirmed payment should be blocked (400), got ${badPayRes.status}`);

  // 5d. Valid Cash payment
  const payRes = await fetch(`${BASE_URL}/api/admin-orders/${orderId}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ amountPaise: patched.order.totalPaise, method: 'cash', status: 'confirmed', reference: 'TEST-CASH-01' }),
  });
  assert(payRes.status === 201, `Cash payment failed: ${payRes.status}`);
  const paid = await payRes.json();
  assert(paid.paymentStatus === 'paid', `Expected paymentStatus=paid, got ${paid.paymentStatus}`);
  console.log('7. PAYMENTS OK: Blocked fake online confirmation (400), recorded Cash payment -> paid.');

  // 5e. Audit trail, Dashboard, Inventory Movements, Reports CSV
  const [detailRes, dashRes, moveRes, csvRes] = await Promise.all([
    fetch(`${BASE_URL}/api/admin-orders/${orderId}`, { headers: { Cookie: cookie } }),
    fetch(`${BASE_URL}/api/admin-dashboard`, { headers: { Cookie: cookie } }),
    fetch(`${BASE_URL}/api/admin-products/movements?limit=50`, { headers: { Cookie: cookie } }),
    fetch(`${BASE_URL}/api/admin-reports?type=orders&format=csv`, { headers: { Cookie: cookie } }),
  ]);
  const detail = await detailRes.json();
  const dash = await dashRes.json();
  const moves = await moveRes.json();
  const csvText = await csvRes.text();

  assert(detail.auditEvents.length >= 4, `Expected >=4 audit events on order, got ${detail.auditEvents.length}`);
  assert(dash.summary.activeProductsCount === 15, `Dashboard product count mismatch: ${dash.summary.activeProductsCount}`);
  assert(moves.movements.length >= 15, `Expected >=15 stock arrival movements, got ${moves.movements.length}`);
  assert(csvRes.ok && csvText.includes(checkout.order.orderNumber), 'CSV report missing test order');
  console.log('8. DASHBOARD / AUDIT / INVENTORY / CSV OK:', JSON.stringify({
    auditEventsOnOrder: detail.auditEvents.length,
    activeProducts: dash.summary.activeProductsCount,
    stockMovements: moves.movements.length,
    ordersCsvLines: csvText.trim().split('\n').length,
    sampleProductUrl: `${BASE_URL}/product/${p1.slug}`,
  }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
