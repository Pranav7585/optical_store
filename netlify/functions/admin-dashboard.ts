import type { Config, Context } from '@netlify/functions';
import { desc, eq, ne } from 'drizzle-orm';
import { getDb, schema } from './lib/db';
import { HttpError, errorResponse, jsonResponse } from './lib/http';
import { loadOrderDetails } from './lib/orders';
import { requireStaff } from './lib/session';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    if (req.method.toUpperCase() !== 'GET') throw new HttpError(405, 'Method not allowed');
    await requireStaff(req);
    const db = getDb();

    const [orderRows, variants, products, enquiryRows] = await Promise.all([
      db.select().from(schema.orders).orderBy(desc(schema.orders.orderDate)).limit(100),
      db.select().from(schema.productVariants).where(eq(schema.productVariants.active, true)),
      db.select().from(schema.products).where(eq(schema.products.archived, false)),
      db
        .select()
        .from(schema.enquiries)
        .where(ne(schema.enquiries.status, 'archived'))
        .orderBy(desc(schema.enquiries.createdAt))
        .limit(20),
    ]);

    const detailedOrders = await loadOrderDetails(orderRows, {
      includeInternal: true,
      includeInvoices: false,
    });

    const recentOrders = detailedOrders.slice(0, 8);
    const needsAttention = detailedOrders
      .filter(
        (o) =>
          o.status !== 'Completed' &&
          o.status !== 'Cancelled' &&
          (!o.shopConfirmed || o.status === 'Received' || o.paymentStatus === 'pending'),
      )
      .slice(0, 10);

    // Exclude sample orders and cancelled orders from REAL sales summaries
    const realOrders = orderRows.filter((o) => !o.isSample && o.status !== 'Cancelled');
    const sampleOrdersCount = orderRows.filter((o) => o.isSample).length;
    const totalSalesPaise = realOrders.reduce((s, o) => s + o.totalPaise, 0);
    const totalCollectedPaise = realOrders.reduce((s, o) => s + o.paidPaise, 0);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayOrders = realOrders.filter((o) => o.orderDate.toISOString().slice(0, 10) === todayStr);
    const todaySalesPaise = todayOrders.reduce((s, o) => s + o.totalPaise, 0);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const lowStockItems = variants
      .filter((v) => {
        const prod = productMap.get(v.productId);
        if (!prod) return false;
        const available = Math.max(0, v.stockQty - v.reservedQty);
        return available <= v.lowStockThreshold;
      })
      .map((v) => {
        const prod = productMap.get(v.productId)!;
        return {
          variantId: v.id,
          productId: prod.id,
          productName: prod.name,
          brand: prod.brand,
          sku: v.sku,
          color: v.color,
          size: v.size,
          stockQty: v.stockQty,
          reservedQty: v.reservedQty,
          availableQty: Math.max(0, v.stockQty - v.reservedQty),
          lowStockThreshold: v.lowStockThreshold,
          isSample: prod.isSample || v.isSample,
        };
      })
      .slice(0, 15);

    const newEnquiriesCount = enquiryRows.filter((e) => e.status === 'new').length;

    return jsonResponse({
      summary: {
        realOrdersCount: realOrders.length,
        sampleOrdersCount,
        totalSalesPaise,
        totalCollectedPaise,
        todayOrdersCount: todayOrders.length,
        todaySalesPaise,
        pendingConfirmationCount: orderRows.filter(
          (o) => !o.shopConfirmed && o.status !== 'Cancelled' && o.status !== 'Completed',
        ).length,
        lowStockCount: lowStockItems.length,
        newEnquiriesCount,
        activeProductsCount: products.length,
      },
      recentOrders,
      needsAttention,
      lowStockItems,
      enquiries: enquiryRows.slice(0, 8).map((e) => ({
        id: e.id,
        name: e.name,
        phone: e.phone,
        topic: e.topic,
        message: e.message,
        status: e.status,
        isSample: e.isSample,
        createdAt: e.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/admin-dashboard'],
};
