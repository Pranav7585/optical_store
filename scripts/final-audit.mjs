const BASE = 'http://localhost:5173';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const results = [];
function pass(name, detail = '') {
  results.push({ ok: true, name, detail });
  console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
}
function fail(name, detail) {
  results.push({ ok: false, name, detail });
  console.error(`FAIL  ${name} — ${detail}`);
}
function check(cond, name, detail = '') {
  if (cond) pass(name, detail);
  else fail(name, detail);
}

async function run() {
  // === A. SECURITY BOUNDARIES (Unauthenticated) ===
  const adminEndpoints = [
    '/api/admin-dashboard',
    '/api/admin-products',
    '/api/admin-orders',
    '/api/admin-crm/customers',
    '/api/admin-crm/promotions',
    '/api/admin-crm/enquiries',
    '/api/admin-reports?type=sales',
    '/api/admin-reports/audit',
    '/api/admin-settings',
    '/api/admin-settings/staff',
  ];
  let all401 = true;
  for (const ep of adminEndpoints) {
    const r = await fetch(BASE + ep);
    if (r.status !== 401) {
      fail(`Auth guard ${ep}`, `expected 401, got ${r.status}`);
      all401 = false;
    }
  }
  check(all401, 'All 10 admin API endpoints reject unauthenticated access (401)');

  const setupLocked = await fetch(BASE + '/api/auth/staff/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ setupKey: 'anything', name: 'X', email: 'x@x.com', password: 'Password123!' }),
  });
  check(setupLocked.status === 409, 'First-owner setup route is permanently locked (409)', `status=${setupLocked.status}`);

  // === B. PUBLIC STOREFRONT & BLOBS ===
  const storeRes = await fetch(BASE + '/api/store');
  const store = await storeRes.json();
  check(storeRes.ok && store.settings.businessName === 'Khatter Optical', 'GET /api/store', `currency=${store.settings.currency}, freeEyeCheckup=${store.settings.freeEyeCheckupEnabled}`);

  const prodsRes = await fetch(BASE + '/api/products?limit=50');
  const { products } = await prodsRes.json();
  check(prodsRes.ok && products.length === 15, 'GET /api/products', `count=${products.length}`);
  const stockLeak = products.some((p) => 'stockQty' in p || p.variants.some((v) => 'stockQty' in v || 'reservedQty' in v));
  check(!stockLeak, 'No exact staff stock leaked on public catalogue');

  const pdpRes = await fetch(BASE + `/api/products/${encodeURIComponent(products[0].slug)}`);
  check(pdpRes.ok, 'GET /api/products/:slug (product detail)');

  const allImages = products.flatMap((p) => p.images);
  let mediaOk = true;
  for (const img of allImages) {
    const r = await fetch(BASE + img.url);
    const ct = r.headers.get('content-type') || '';
    const buf = await r.arrayBuffer();
    if (!r.ok || !ct.startsWith('image/') || buf.byteLength < 1000) {
      mediaOk = false;
      fail(`Media ${img.url}`, `status=${r.status}, ct=${ct}, bytes=${buf.byteLength}`);
    }
  }
  check(mediaOk, `All ${allImages.length} product images serve cleanly from Netlify Blobs`);

  // === C. CUSTOMER ACCOUNT & ISOLATION ===
  const custEmail = `audit-${Date.now()}@khatteroptical.local`;
  const custReg = await fetch(BASE + '/api/auth/customer/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Audit Test Customer',
      phone: '9000000001',
      email: custEmail,
      password: 'AuditPassword123',
      promoOptIn: false,
      orderUpdatesOptIn: true,
    }),
  });
  check(custReg.status === 201, 'Customer register', `status=${custReg.status}`);
  const custCookie = custReg.headers.get('set-cookie')?.split(';')[0] ?? '';

  const custPref = await fetch(BASE + '/api/auth/customer/preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: custCookie },
    body: JSON.stringify({
      promoOptIn: true,
      orderUpdatesOptIn: true,
      eyeCheckupReminderOptIn: false,
      loyaltyOptIn: false,
    }),
  });
  check(custPref.ok, 'Customer consent preferences update (opt-in/out)');

  const custMine = await fetch(BASE + '/api/orders/mine', { headers: { Cookie: custCookie } });
  check(custMine.ok && (await custMine.json()).orders.length === 0, 'Customer sees only own orders (/mine)');

  const custToAdmin = await fetch(BASE + '/api/admin-dashboard', { headers: { Cookie: custCookie } });
  check(custToAdmin.status === 401, 'Customer session blocked from admin endpoints (401)');

  await fetch(BASE + '/api/auth/customer/logout', { method: 'POST', headers: { Cookie: custCookie } });

  // === D. PUBLIC ENQUIRY ===
  const enqRes = await fetch(BASE + '/api/store/enquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Audit Enquiry',
      phone: '9000000002',
      topic: 'eye_testing',
      message: 'Pre-deploy audit test enquiry message.',
      promoOptIn: false,
    }),
  });
  check(enqRes.status === 201, 'POST /api/store/enquiries');

  // === E. ADMIN AUTH & CREDENTIALS GUARD ===
  const badLogin = await fetch(BASE + '/api/auth/staff/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: 'wrong-password' }),
  });
  check(badLogin.status === 401, 'Staff login rejects wrong password (401)');

  const loginRes = await fetch(BASE + '/api/auth/staff/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  check(loginRes.ok, 'Admin login succeeds');
  const cookie = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';

  const badCreds = await fetch(BASE + '/api/auth/staff/credentials', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ currentPassword: 'wrong', newEmail: 'new@example.com' }),
  });
  check(badCreds.status === 401, 'Credentials change rejects wrong current password (401)');

  // === F. ALL ADMIN MODULES ===
  const dashRes = await fetch(BASE + '/api/admin-dashboard', { headers: { Cookie: cookie } });
  const dash = await dashRes.json();
  check(dashRes.ok && dash.summary.activeProductsCount >= 15, 'Admin dashboard summary', `products=${dash.summary.activeProductsCount}, orders=${dash.summary.realOrdersCount}`);

  const moveRes = await fetch(BASE + '/api/admin-products/movements?limit=50', { headers: { Cookie: cookie } });
  check(moveRes.ok, 'Inventory movements log', `count=${(await moveRes.json()).movements.length}`);

  const ordersRes = await fetch(BASE + '/api/admin-orders', { headers: { Cookie: cookie } });
  const ordersData = await ordersRes.json();
  check(ordersRes.ok && ordersData.orders.length >= 1, 'Admin orders list', `count=${ordersData.orders.length}`);

  // WhatsApp click-to-chat fallback check on first order
  const firstOrderId = ordersData.orders[0].id;
  const waRes = await fetch(BASE + `/api/admin-orders/${firstOrderId}/whatsapp-message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ type: 'orderUpdate' }),
  });
  const waData = await waRes.json();
  check(waRes.ok && waData.mode === 'click_to_chat_fallback' && waData.clickToChatUrl?.startsWith('https://wa.me/'), 'WhatsApp click-to-chat fallback honest mode');

  // Create unconfirmed promo -> confirm HIDDEN publicly -> delete promo
  const promoCreate = await fetch(BASE + '/api/admin-crm/promotions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      title: 'AUDIT UNCONFIRMED PROMO',
      description: 'Should never appear publicly.',
      active: true,
      ownerConfirmed: false,
    }),
  });
  const promo = (await promoCreate.json()).promotion;
  const pubPromos = (await (await fetch(BASE + '/api/store/promotions')).json()).promotions;
  check(!pubPromos.some((p) => p.id === promo.id), 'Unconfirmed promotion is hidden from public storefront');
  const promoDel = await fetch(BASE + `/api/admin-crm/promotions/${promo.id}`, { method: 'DELETE', headers: { Cookie: cookie } });
  check(promoDel.ok, 'Promotion delete cleanup');

  // Customers & Enquiries
  const crmCust = await fetch(BASE + '/api/admin-crm/customers', { headers: { Cookie: cookie } });
  check(crmCust.ok, 'Admin customers list', `count=${(await crmCust.json()).customers.length}`);

  const crmEnq = await fetch(BASE + '/api/admin-crm/enquiries', { headers: { Cookie: cookie } });
  check(crmEnq.ok, 'Admin enquiries list', `count=${(await crmEnq.json()).enquiries.length}`);

  // All 6 report types + CSV
  const reportTypes = ['sales', 'orders', 'products', 'stock_movements', 'payments', 'deliveries'];
  let reportsOk = true;
  for (const rt of reportTypes) {
    const [jr, cr] = await Promise.all([
      fetch(BASE + `/api/admin-reports?type=${rt}`, { headers: { Cookie: cookie } }),
      fetch(BASE + `/api/admin-reports?type=${rt}&format=csv`, { headers: { Cookie: cookie } }),
    ]);
    if (!jr.ok || !cr.ok || !(cr.headers.get('content-type') || '').includes('text/csv')) {
      reportsOk = false;
      fail(`Report ${rt}`, `json=${jr.status}, csv=${cr.status}`);
    }
  }
  check(reportsOk, 'All 6 reports (JSON + CSV export)');

  const auditRes = await fetch(BASE + '/api/admin-reports/audit?limit=20', { headers: { Cookie: cookie } });
  check(auditRes.ok, 'Admin audit trail viewer', `events=${(await auditRes.json()).events.length}`);

  const settingsRes = await fetch(BASE + '/api/admin-settings', { headers: { Cookie: cookie } });
  check(settingsRes.ok, 'Admin settings read');

  const staffRes = await fetch(BASE + '/api/admin-settings/staff', { headers: { Cookie: cookie } });
  check(staffRes.ok && (await staffRes.json()).staff.length >= 1, 'Admin staff list');

  // === G. SPA DIRECT ROUTES (HTML 200) ===
  const spaRoutes = ['/', '/catalogue', '/cart', '/checkout', '/track-order', '/account', '/eye-testing', '/contact', '/privacy', '/admin', '/admin/login', '/admin/orders', '/admin/products', '/admin/settings'];
  let spaOk = true;
  for (const sr of spaRoutes) {
    const r = await fetch(BASE + sr);
    const t = await r.text();
    if (!r.ok || !t.includes('<div id="root">')) {
      spaOk = false;
      fail(`SPA route ${sr}`, `status=${r.status}`);
    }
  }
  check(spaOk, `All ${spaRoutes.length} direct storefront & admin routes return SPA HTML (200)`);

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nFINAL AUDIT SUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
