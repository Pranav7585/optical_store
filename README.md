# Khatter Optical — E-Commerce Storefront & Secure Admin Panel

Complete full-stack web application for **Khatter Optical** (Chaheru Khusropur Link Road, Kapurthala, Punjab 144411, India), built with:

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Backend API:** Netlify Functions v2 (`netlify/functions/`)
- **Database:** **Netlify Database** (managed PostgreSQL) via `@netlify/database` + Drizzle ORM (`drizzle-orm/netlify-db`)
- **Migrations:** Version-controlled SQL migrations under `netlify/database/migrations/`
- **Product Photo Storage:** **Netlify Blobs** (`@netlify/blobs`, store `product-images`)

No external database (no Supabase, Firebase, etc.) is used.

---

## 1. Confirmed Business Defaults (Zero Invented Data)

Out of the box, only confirmed details are pre-populated:

- Business name: **Khatter Optical**
- Location: **Chaheru Khusropur Link Road, Kapurthala, Punjab 144411, India**
- Categories: Spectacle frames, sunglasses, contact lenses
- Brands: Local frames, Ray-Ban, John Jacobs, Fastrack, Titan
- Service: Computerized eye testing
- Currency: **INR**

Phone numbers, WhatsApp number, email, Instagram/Facebook URLs, opening hours, tax rates, delivery charges, promotions, and the "free eye check-up" offer are **blank/disabled** until the store owner enters and confirms them in **Admin → Settings & Staff**.

An optional one-click loader in **Admin → Settings & Staff** lets the owner insert clearly-labelled `[SAMPLE]` products for testing and remove them anytime. Sample records are excluded from real sales totals and reports by default.

---

## 2. Database Schema & Migrations

Schema source: [netlify/database/schema.ts](netlify/database/schema.ts)  
Generated SQL migration: `netlify/database/migrations/0000_tired_sharon_ventura.sql`

Includes 18 relational PostgreSQL tables:
- `store_settings`, `staff_users`, `staff_sessions`
- `customers`, `customer_sessions`, `loyalty_ledger`
- `products`, `product_variants`, `product_images`, `inventory_movements`
- `promotions`, `enquiries`
- `orders`, `order_items`, `invoice_versions`, `payments`, `deliveries`
- `audit_events`

### Generate a new migration after editing schema.ts
```bash
npm run db:generate
```

---

## 3. Local Development with Netlify Dev & Netlify Database

### Prerequisites
- Node.js 22+
- Netlify CLI (`npm install -g netlify-cli` or run via `npx netlify`)
- A Netlify account/site with **Netlify Database** enabled

### Steps
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set a strong random `INITIAL_OWNER_SETUP_KEY` (minimum 16 characters; 24+ recommended):
   ```bash
   cp .env.example .env
   ```
3. Initialize Netlify Database (links or provisions the managed Postgres database for this site):
   ```bash
   netlify login
   netlify init
   netlify database init
   ```
   *(If `netlify database init` reports that Netlify Database requires a specific account/plan or feature opt-in, enable Netlify Database in the Netlify dashboard for your team/site before proceeding.)*
4. Start the full local stack (Vite frontend + Netlify Functions + local Netlify Database + local Netlify Blobs):
   ```bash
   netlify dev
   ```
   Netlify Dev automatically applies migrations in `netlify/database/migrations/` and serves the app at `http://localhost:8888`.

---

## 4. First-Owner Admin Setup (No Default Password)

1. Open `/admin` (redirects to `/admin/setup` when zero staff accounts exist).
2. Enter the exact `INITIAL_OWNER_SETUP_KEY` value configured in `.env` (local) or **Netlify Site Settings → Environment variables** (production).
3. Create the owner account (name, email, phone, password ≥ 10 chars).
4. Once the first owner exists, `/api/auth/staff/setup` **permanently returns `409 Conflict`**.
5. From **Admin → Settings & Staff**, the owner can create accounts for the store's staff members and control their roles and active status.

---

## 5. Environment Variables

Configure secrets in **Netlify Dashboard → Site configuration → Environment variables** (never commit them to Git):

| Variable | Required | Purpose |
|---|---|---|
| `INITIAL_OWNER_SETUP_KEY` | **Yes** (bootstrap) | Secret key required once to create the first owner account on `/admin/setup` (min 16 chars). |
| `APP_ORIGIN` | Optional | Canonical origin (e.g. `https://khatter-optical.netlify.app`) for strict CSRF origin checks. |
| `WHATSAPP_ACCESS_TOKEN` | Optional | WhatsApp Business Cloud API token. Without it, click-to-chat (`wa.me`) fallback is used. |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional | WhatsApp Business Cloud API sender phone ID. |
| `WHATSAPP_API_VERSION` | Optional | Graph API version (default `v21.0`). |
| `ONLINE_PAYMENT_PROVIDER` | Optional | Merchant gateway name (e.g. `razorpay`). |
| `ONLINE_PAYMENT_KEY_ID` | Optional | Merchant gateway public key ID. |
| `ONLINE_PAYMENT_KEY_SECRET` | Optional | Merchant gateway secret key. |
| `ONLINE_PAYMENT_WEBHOOK_SECRET` | Optional | Webhook signature secret for server-side payment verification. |

Netlify Database connection bindings are automatically injected by Netlify in production, deploy previews, and `netlify dev`.

---

## 6. Netlify Build & Deploy Settings

Defined in [netlify.toml](netlify.toml):
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `netlify/functions`
- **Node version:** `22`
- **Migrations included:** `netlify/database/migrations/**`
- **SPA routing:** Direct links to storefront routes (`/catalogue`, `/product/:slug`, `/track-order`, `/account`, `/eye-testing`, `/contact`, `/privacy`) and admin routes (`/admin`, `/admin/orders`, `/admin/products`, etc.) fall back cleanly to `index.html`. API endpoints use explicit Netlify Functions v2 `config.path` declarations under `/api/*` and `/media/*`.

### Connect Git repository and deploy
1. Push this project to GitHub/GitLab/Bitbucket.
2. In Netlify: **Add new site → Import an existing project**.
3. Select the repository — Netlify reads `netlify.toml` automatically.
4. Set `INITIAL_OWNER_SETUP_KEY` in **Environment variables**.
5. Ensure **Netlify Database** is enabled on the site (migrations under `netlify/database/migrations/` apply automatically on deploy).
6. Trigger a deploy and visit `/admin/setup` to create the owner account.
7. *(Optional)* Import the 15 committed eyewear products and 17 images from [`seed/products.json`](seed/products.json) and [`seed/images/`](seed/images/) into your live Netlify Database & Netlify Blobs in one command:
   ```powershell
   $env:SITE_URL="https://your-site.netlify.app"
   $env:ADMIN_EMAIL="your-owner-email"
   $env:ADMIN_PASSWORD="your-owner-password"
   node scripts/import-khatter-products.mjs
   ```
   *(The script is idempotent — running it again skips existing SKUs.)*

---

## 7. Product Photos in Netlify Blobs

- Authorized staff upload JPEG, PNG, WebP, or GIF images (max 5 MB) from **Admin → Products & Variants → Edit / Photos**.
- `POST /api/media` validates session & permissions, writes the binary to the `product-images` Netlify Blobs store (`consistency: 'strong'`), and stores metadata in PostgreSQL (`product_images`).
- Images are served publicly via `GET /media/<blobKey>` with `Cache-Control: public, max-age=31536000, immutable` and `X-Content-Type-Options: nosniff`.
- Deleting an image removes both the blob and database record and writes an audit event.

---

## 8. Key Security & Business Controls

- **Public vs. staff stock:** Public APIs return only `Available`, `Out of stock`, or `Contact the shop to order`. Exact staff quantities (`stockQty`, `reservedQty`) are never serialized to public endpoints.
- **Server-side pricing & totals:** Checkout recalculates unit prices, discounts, delivery charges, and taxes exclusively on the server from database records.
- **Manual order editing + audit trail:** Authorized staff/owners can edit order date/time, billing date, item unit prices, discounts, delivery fees, taxes, status, and notes. Every change writes an immutable snapshot diff (`previousValues` / `newValues`, actor, timestamp) to `audit_events`.
- **Immutable invoice versioning:** Editing a finalized order automatically archives the previous invoice version (`is_current = false`) and issues the new version (`is_current = true`) in `invoice_versions`.
- **Online payments & WhatsApp:** Never falsely reports online payment success or automated WhatsApp delivery when credentials are not configured.
- **Privacy:** Promotional messaging requires explicit opt-in with easy opt-out in `/account`. Prescription/health collection is disabled by default (`prescriptionFeatureEnabled = false`).

---

## 9. Still Required from the Store Owner / Account Admin

1. **Netlify account setup:** Run `netlify login`, `netlify init`, and `netlify database init` (or enable Netlify Database in the Netlify dashboard) — check that your Netlify plan supports Netlify Database.
2. **Store details in Admin → Settings:** Phone number, WhatsApp number, email, Instagram/Facebook URLs, confirmed opening hours, delivery areas/charges, tax/GST settings, accepted payment instructions, and (if desired) free eye check-up offer terms.
3. **Optional integrations:** WhatsApp Business Cloud API credentials and/or online payment gateway merchant credentials + webhook endpoint.
