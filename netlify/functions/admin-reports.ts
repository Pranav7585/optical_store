import type { Config, Context } from '@netlify/functions';
import { desc } from 'drizzle-orm';
import { escapeCsvCell, paiseToRupeesString } from '../../shared/utils';
import { getDb, schema } from './lib/db';
import { HttpError, errorResponse, getApiSubpath, jsonResponse } from './lib/http';
import { requirePermission, requireStaff } from './lib/session';

function parseDateRange(url: URL): { from: Date | null; to: Date | null } {
  const fromRaw = url.searchParams.get('from');
  const toRaw = url.searchParams.get('to');
  const from = fromRaw ? new Date(`${fromRaw}T00:00:00.000Z`) : null;
  const to = toRaw ? new Date(`${toRaw}T23:59:59.999Z`) : null;
  return {
    from: from && !Number.isNaN(from.getTime()) ? from : null,
    to: to && !Number.isNaN(to.getTime()) ? to : null,
  };
}

function inRange(dt: Date, from: Date | null, to: Date | null): boolean {
  if (from && dt < from) return false;
  if (to && dt > to) return false;
  return true;
}

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    if (req.method.toUpperCase() !== 'GET') throw new HttpError(405, 'Method not allowed');
    const subpath = getApiSubpath(req, 'admin-reports');
    const url = new URL(req.url);
    const db = getDb();

    // Permanent audit log viewer
    if (subpath === '/audit' && req.method.toUpperCase() === 'GET') {
      await requireStaff(req);
      const limit = Math.min(300, Math.max(1, parseInt(url.searchParams.get('limit') ?? '150', 10) || 150));
      const rows = await db
        .select()
        .from(schema.auditEvents)
        .orderBy(desc(schema.auditEvents.createdAt))
        .limit(limit);
      return jsonResponse({
        events: rows.map((a) => ({
          id: a.id,
          entityType: a.entityType,
          entityId: a.entityId,
          action: a.action,
          summary: a.summary,
          previousValues: a.previousValues,
          newValues: a.newValues,
          actorType: a.actorType,
          actorId: a.actorId,
          actorName: a.actorName,
          createdAt: a.createdAt.toISOString(),
        })),
      });
    }

    // Reports & CSV export
    await requirePermission(req, 'canViewReports');
    const reportType = url.searchParams.get('type') ?? 'sales';
    const format = url.searchParams.get('format') ?? 'json';
    const includeSample = url.searchParams.get('includeSample') === 'true';
    const { from, to } = parseDateRange(url);

    let columns: string[] = [];
    let rows: Array<Record<string, unknown>> = [];

    if (reportType === 'sales' || reportType === 'orders') {
      const orderRows = await db.select().from(schema.orders).orderBy(desc(schema.orders.orderDate));
      columns = [
        'orderNumber',
        'orderDate',
        'billingDate',
        'source',
        'customerName',
        'customerPhone',
        'status',
        'paymentStatus',
        'paymentMethod',
        'subtotalINR',
        'discountINR',
        'deliveryFeeINR',
        'taxINR',
        'totalINR',
        'paidINR',
        'invoiceNumber',
        'isSample',
      ];
      rows = orderRows
        .filter((o) => inRange(o.orderDate, from, to))
        .filter((o) => (includeSample ? true : !o.isSample))
        .filter((o) => (reportType === 'sales' ? o.status !== 'Cancelled' : true))
        .map((o) => ({
          orderNumber: o.orderNumber,
          orderDate: o.orderDate.toISOString(),
          billingDate: o.billingDate ? o.billingDate.toISOString() : '',
          source: o.source,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          status: o.status,
          paymentStatus: o.paymentStatus,
          paymentMethod: o.paymentMethod ?? '',
          subtotalINR: paiseToRupeesString(o.subtotalPaise),
          discountINR: paiseToRupeesString(o.discountPaise),
          deliveryFeeINR: paiseToRupeesString(o.deliveryFeePaise),
          taxINR: paiseToRupeesString(o.taxPaise),
          totalINR: paiseToRupeesString(o.totalPaise),
          paidINR: paiseToRupeesString(o.paidPaise),
          invoiceNumber: o.currentInvoiceNumber ?? '',
          isSample: o.isSample ? 'SAMPLE' : 'REAL',
        }));
    } else if (reportType === 'products') {
      const [products, variants] = await Promise.all([
        db.select().from(schema.products),
        db.select().from(schema.productVariants),
      ]);
      const prodMap = new Map(products.map((p) => [p.id, p]));
      columns = ['productSku', 'variantSku', 'name', 'brand', 'category', 'color', 'size', 'priceINR', 'stockQty', 'reservedQty', 'availableQty', 'isSample'];
      rows = variants
        .filter((v) => {
          const p = prodMap.get(v.productId);
          return p && (includeSample ? true : !p.isSample && !v.isSample);
        })
        .map((v) => {
          const p = prodMap.get(v.productId)!;
          const price = Math.max(0, (v.priceOverridePaise ?? p.basePricePaise) - (v.discountOverridePaise ?? p.discountPaise));
          return {
            productSku: p.sku,
            variantSku: v.sku,
            name: p.name,
            brand: p.brand,
            category: p.category,
            color: v.color,
            size: v.size,
            priceINR: paiseToRupeesString(price),
            stockQty: v.stockQty,
            reservedQty: v.reservedQty,
            availableQty: Math.max(0, v.stockQty - v.reservedQty),
            isSample: p.isSample || v.isSample ? 'SAMPLE' : 'REAL',
          };
        });
    } else if (reportType === 'stock_movements') {
      const [moves, variants] = await Promise.all([
        db.select().from(schema.inventoryMovements).orderBy(desc(schema.inventoryMovements.createdAt)),
        db.select().from(schema.productVariants),
      ]);
      const vMap = new Map(variants.map((v) => [v.id, v]));
      columns = ['date', 'variantSku', 'movementType', 'qtyDelta', 'prevQty', 'newQty', 'reason', 'isSample'];
      rows = moves
        .filter((m) => inRange(m.createdAt, from, to))
        .filter((m) => (includeSample ? true : !m.isSample))
        .map((m) => ({
          date: m.createdAt.toISOString(),
          variantSku: vMap.get(m.variantId)?.sku ?? '',
          movementType: m.movementType,
          qtyDelta: m.qtyDelta,
          prevQty: m.prevQty,
          newQty: m.newQty,
          reason: m.reason,
          isSample: m.isSample ? 'SAMPLE' : 'REAL',
        }));
    } else if (reportType === 'payments') {
      const [payRows, orderRows] = await Promise.all([
        db.select().from(schema.payments).orderBy(desc(schema.payments.paidAt)),
        db.select({ id: schema.orders.id, orderNumber: schema.orders.orderNumber }).from(schema.orders),
      ]);
      const oMap = new Map(orderRows.map((o) => [o.id, o.orderNumber]));
      columns = ['paidAt', 'orderNumber', 'amountINR', 'method', 'status', 'reference', 'verifiedServerSide', 'isSample'];
      rows = payRows
        .filter((p) => inRange(p.paidAt, from, to))
        .filter((p) => (includeSample ? true : !p.isSample))
        .map((p) => ({
          paidAt: p.paidAt.toISOString(),
          orderNumber: oMap.get(p.orderId) ?? '',
          amountINR: paiseToRupeesString(p.amountPaise),
          method: p.method,
          status: p.status,
          reference: p.reference ?? '',
          verifiedServerSide: p.verifiedServerSide ? 'Yes' : 'No',
          isSample: p.isSample ? 'SAMPLE' : 'REAL',
        }));
    } else if (reportType === 'deliveries') {
      const [delRows, orderRows] = await Promise.all([
        db.select().from(schema.deliveries).orderBy(desc(schema.deliveries.createdAt)),
        db.select({ id: schema.orders.id, orderNumber: schema.orders.orderNumber, customerName: schema.orders.customerName, isSample: schema.orders.isSample }).from(schema.orders),
      ]);
      const oMap = new Map(orderRows.map((o) => [o.id, o]));
      columns = ['orderNumber', 'customerName', 'method', 'status', 'zoneName', 'feeINR', 'scheduledDate', 'deliveredAt', 'isSample'];
      rows = delRows
        .filter((d) => inRange(d.createdAt, from, to))
        .filter((d) => {
          const o = oMap.get(d.orderId);
          return includeSample ? true : !o?.isSample;
        })
        .map((d) => {
          const o = oMap.get(d.orderId);
          return {
            orderNumber: o?.orderNumber ?? '',
            customerName: o?.customerName ?? '',
            method: d.method,
            status: d.status,
            zoneName: d.zoneName ?? '',
            feeINR: paiseToRupeesString(d.feePaise),
            scheduledDate: d.scheduledDate ? d.scheduledDate.toISOString() : '',
            deliveredAt: d.deliveredAt ? d.deliveredAt.toISOString() : '',
            isSample: o?.isSample ? 'SAMPLE' : 'REAL',
          };
        });
    } else {
      throw new HttpError(400, 'Unknown report type.');
    }

    if (format === 'csv') {
      const header = columns.map(escapeCsvCell).join(',');
      const lines = rows.map((r) => columns.map((c) => escapeCsvCell(r[c])).join(','));
      const csv = [header, ...lines].join('\r\n');
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="khatter-optical-${reportType}-report.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    return jsonResponse({ reportType, columns, rows, rowCount: rows.length });
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/admin-reports', '/api/admin-reports/*'],
};
