import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { BlobsServer } from '@netlify/blobs/server';
import { NetlifyDB, applyMigrations } from '@netlify/database-dev';

const ROUTE_TO_FUNCTION: Array<{ match: (p: string) => boolean; file: string }> = [
  { match: (p) => p === '/api/auth' || p.startsWith('/api/auth/'), file: 'netlify/functions/auth.ts' },
  { match: (p) => p === '/api/store' || p.startsWith('/api/store/'), file: 'netlify/functions/store.ts' },
  { match: (p) => p === '/api/products' || p.startsWith('/api/products/'), file: 'netlify/functions/products.ts' },
  { match: (p) => p === '/api/orders' || p.startsWith('/api/orders/'), file: 'netlify/functions/orders.ts' },
  {
    match: (p) => p.startsWith('/media/') || p === '/api/media' || p.startsWith('/api/media/'),
    file: 'netlify/functions/media.ts',
  },
  { match: (p) => p === '/api/admin-dashboard', file: 'netlify/functions/admin-dashboard.ts' },
  {
    match: (p) => p === '/api/admin-products' || p.startsWith('/api/admin-products/'),
    file: 'netlify/functions/admin-products.ts',
  },
  {
    match: (p) => p === '/api/admin-orders' || p.startsWith('/api/admin-orders/'),
    file: 'netlify/functions/admin-orders.ts',
  },
  {
    match: (p) => p === '/api/admin-crm' || p.startsWith('/api/admin-crm/'),
    file: 'netlify/functions/admin-crm.ts',
  },
  {
    match: (p) => p === '/api/admin-reports' || p.startsWith('/api/admin-reports/'),
    file: 'netlify/functions/admin-reports.ts',
  },
  {
    match: (p) => p === '/api/admin-settings' || p.startsWith('/api/admin-settings/'),
    file: 'netlify/functions/admin-settings.ts',
  },
];

function readNodeBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function sendWebResponse(nodeRes: ServerResponse, webRes: Response): Promise<void> {
  nodeRes.statusCode = webRes.status;
  const setCookies =
    typeof (webRes.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === 'function'
      ? (webRes.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : [];
  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    nodeRes.setHeader(key, value);
  });
  if (setCookies.length > 0) {
    nodeRes.setHeader('set-cookie', setCookies);
  }
  const ab = await webRes.arrayBuffer();
  nodeRes.end(Buffer.from(ab));
}

export function fastNetlifyDevPlugin(): Plugin {
  return {
    name: 'khatter-fast-netlify-dev',
    apply: 'serve',
    async configureServer(server: ViteDevServer) {
      const projectRoot = server.config.root || process.cwd();
      const dbDir = path.join(projectRoot, '.netlify', 'db');
      const migrationsDir = path.join(projectRoot, 'netlify', 'database', 'migrations');
      const blobsDir = path.join(projectRoot, '.netlify', 'blobs-serve');

      // 1. Start single warm NetlifyDB (PGlite) and ensure migrations are applied
      const db = new NetlifyDB({ directory: dbDir });
      const connectionString = await db.start();
      await applyMigrations(db, migrationsDir);
      process.env.NETLIFY_DB_URL = connectionString;
      process.env.NETLIFY_DB_DRIVER = 'server';

      // 2. Start single warm BlobsServer pointing at the exact same .netlify/blobs-serve folder
      const blobsToken = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      const blobsServer = new BlobsServer({
        directory: blobsDir,
        token: blobsToken,
      });
      const blobsDetails = await blobsServer.start();
      const blobsCtx = {
        edgeURL: `http://localhost:${blobsDetails.port}`,
        uncachedEdgeURL: `http://localhost:${blobsDetails.port}`,
        siteID: '0',
        token: blobsToken,
      };
      (globalThis as unknown as { netlifyBlobsContext: string }).netlifyBlobsContext = Buffer.from(
        JSON.stringify(blobsCtx),
      ).toString('base64');

      // Graceful shutdown
      server.httpServer?.once('close', () => {
        void Promise.allSettled([db.stop(), blobsServer.stop()]);
      });

      // 3. Fast in-process middleware (executes the exact same netlify/functions/*.ts handlers!)
      const handlerCache = new Map<string, (r: Request, c: unknown) => Promise<Response>>();
      const mediaCache = new Map<string, { buf: Buffer; contentType: string }>();

      server.watcher.on('change', (changedPath) => {
        if (changedPath.includes('netlify') || changedPath.includes('shared')) {
          handlerCache.clear();
          mediaCache.clear();
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '/';
        const qIdx = rawUrl.indexOf('?');
        const pathname = qIdx === -1 ? rawUrl : rawUrl.slice(0, qIdx);

        const route = ROUTE_TO_FUNCTION.find((r) => r.match(pathname));
        if (!route) return next();

        try {
          const method = (req.method || 'GET').toUpperCase();

          // Instant in-memory cache hit for immutable /media/* images
          if (method === 'GET' && pathname.startsWith('/media/')) {
            const cached = mediaCache.get(pathname);
            if (cached) {
              res.statusCode = 200;
              res.setHeader('Content-Type', cached.contentType);
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
              res.setHeader('X-Content-Type-Options', 'nosniff');
              res.end(cached.buf);
              return;
            }
          }

          let handler = handlerCache.get(route.file);
          if (!handler) {
            const mod = await server.ssrLoadModule(`/${route.file}`);
            handler = mod.default as (r: Request, c: unknown) => Promise<Response>;
            handlerCache.set(route.file, handler);
          }

          const host = req.headers.host || 'localhost:5173';
          const fullUrl = `http://${host}${rawUrl}`;

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (v === undefined) continue;
            if (Array.isArray(v)) {
              for (const item of v) headers.append(k, item);
            } else {
              headers.set(k, v);
            }
          }

          const hasBody = method !== 'GET' && method !== 'HEAD';
          const bodyBuf = hasBody ? await readNodeBody(req) : undefined;
          const webReq = new Request(fullUrl, {
            method,
            headers,
            body: bodyBuf && bodyBuf.length > 0 ? new Uint8Array(bodyBuf) : undefined,
          });

          const webRes = await handler(webReq, { site: { id: '0' } });

          // Populate immutable image cache after first Blob read
          if (method === 'GET' && pathname.startsWith('/media/') && webRes.status === 200) {
            const ct = webRes.headers.get('content-type') || 'image/jpeg';
            const buf = Buffer.from(await webRes.arrayBuffer());
            mediaCache.set(pathname, { buf, contentType: ct });
            res.statusCode = 200;
            res.setHeader('Content-Type', ct);
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.end(buf);
            return;
          }

          if (method === 'DELETE' && pathname.startsWith('/api/media/')) {
            mediaCache.clear();
          }

          await sendWebResponse(res, webRes);
        } catch (err) {
          console.error('[FastDevAPI Error]', pathname, err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Local API handler error.' }));
          }
        }
      });

      server.config.logger.info(
        `⚡ Fast in-process Netlify DB & Blobs ready (zero cold-start per request).`,
      );
    },
  };
}
