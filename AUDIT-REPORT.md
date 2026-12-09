# S.MUSHI FURNITURE.TZ — Stage 1 technical audit

**Audit branch:** `fix/s-mushi-production-audit`  
**Baseline:** `main`  
**Status:** Stage 1 frontend safety and identity changes committed to this branch only. No production deployment or merge to `main` has been performed.

## Confirmed architecture

- Static single-page storefront in `index.html`.
- Browser-side Supabase client is initialized in `content-editor.js`.
- `catalog-manager.js` reads and writes `products` and `product_variants`, and uploads images to the `product-images` Storage bucket.
- `content-editor.js` reads/writes `storefront_content` and uses Supabase email OTP sign-in.
- No database schema/migration or server-side order endpoint is present in the repository tree.

## Findings

### P0 — No production order backend
There is no server-side order creation endpoint, trusted price/stock validation, payment provider integration, or durable customer order record in this repository. The previous checkout generated fake demo order references and changed browser-only sample data.

### P0 — Staff workspace remains demo-only
The dashboard labels itself “DEMO WORKSPACE · LOCAL SAMPLE DATA”. Orders, inventory movements, POS activity, and reports are seeded and maintained in browser memory. These are not authoritative business records.

### P1 — Supabase policies are not version-controlled in this repository
The browser code performs direct catalogue/content operations. The repository does not include SQL migrations or policy definitions, so future changes to RLS and Storage policies are not captured alongside application code. A read-only inspection of the connected project found RLS enabled on the inspected public tables and admin-only write policies for catalogue data. The hard-coded staff email check in the browser is a UI gate, not a security boundary; the database-side allowlist function provides the actual authorization check.

### P1 — Product image provenance needs owner review
The old sample product catalogue used unrelated product records and stock image URLs. The store should publish only approved S.MUSHI product images and verified product data.

### P2 — Previous project documentation was inaccurate
The old README called the project “Hearth & Hand” and said no database service was connected, while current JavaScript does initialize Supabase for catalogue/content functions.

## Stage 1 changes committed on this branch

1. Replaced the sample product seed array with an empty catalogue. Public products now depend on the Supabase catalogue loader; when no products are available, the storefront shows a bilingual catalogue-update/contact message instead of invented products.
2. Set the storefront currency formatter and price filter defaults to TZS.
3. Updated footer contact details to `smushifurnituretz@gmail.com` and WhatsApp `+255 794 214 118`, including a S.MUSHI-specific greeting.
4. Reworked the cart checkout into a WhatsApp order-request handoff. It includes product names, quantities, prices, customer name, phone, and delivery location. It explicitly asks the store to confirm availability and delivery charges before payment.
5. Removed the fake `HH-DEMO-####` customer checkout path from the public storefront. The cart is not cleared by preparing the WhatsApp request.
6. Updated README documentation to reflect the actual architecture and current limitations.

## Confirmed store settings

- Brand: S.MUSHI FURNITURE.TZ
- Email: smushifurnituretz@gmail.com
- WhatsApp: +255 794 214 118
- Currency: TZS
- Languages: Swahili and English
- Primary market: Tanzania

## Remaining work before production commerce

1. Add the existing Supabase schema and policy definitions to version-controlled migrations after reviewing the current production schema; verify the staff allowlist and image access in the browser.
2. Confirm the live Supabase catalogue contains only real S.MUSHI products with approved photos, accurate TZS prices, and verified stock.
3. Build a trusted order-creation path with server-side price/stock validation and durable order records.
4. Choose and integrate a hosted payment provider, then validate payment status using verified server-side webhooks.
5. Replace demo admin/POS/reporting screens with database-backed features and test role permissions.
6. Confirm the full Swahili/English language experience, delivery policy, returns policy, and warranty wording.
7. Test on a Vercel preview deployment and review the diff before any merge to `main`.

## Supabase read-only verification

The connected Supabase project was inspected without changing its data:

- `store_settings` already contains the Tanzania configuration: country `TZ`, currency `TZS`, timezone `Africa/Dar_es_Salaam`, manual payment mode, and delivery confirmation after order. Its status remains `draft`.
- The `products` table currently contains **0 products**. Therefore the live catalogue will correctly show the bilingual update/contact message until real products are added and published.
- RLS is enabled on the inspected public tables. Public SELECT policies exist for published products and active variants; admin-only policies exist for catalogue writes. Orders and order items are restricted to authenticated customers/admins by the inspected policies.
- The `product-images` bucket is public, with a 5 MB limit and JPEG/PNG/WebP allowlist. Storage policies restrict upload, replacement, and object listing to store admins; public reads are served by the public bucket.
- The `private.is_store_admin()` helper checks an authenticated JWT email against the private admin allowlist. It is a SECURITY DEFINER function in the non-exposed `private` schema with an empty search path; this is consistent with the restricted lookup pattern, but the allowlist entry itself was not inspected.
- Supabase's security advisor reports one warning: leaked-password protection is disabled. This is an account security setting, not a storefront code change.
- No Supabase data, schema, or production settings were changed during this stage.

## Preview verification

- Vercel built the latest branch commit successfully; deployment state is `READY`.
- Preview URL: https://s-mushi-oyz6lvhap-nurisele07-4651.vercel.app/
- The preview HTML returned HTTP 200 and contains the S.MUSHI title, confirmed email, TZS price filter, WhatsApp order-request CTA, and bilingual empty-catalogue message.
- The deployed `content-editor.js` includes the public catalogue loader and filters for published products and active variants.
- This is a branch preview only; the production domain has not been changed.

## Not verified yet

- Actual public image retrieval from the `product-images` bucket in the deployed storefront.
- Whether the signed-in staff account is correctly present in the database-side admin allowlist.
- Vercel preview deployment settings and environment variables.
- Browser console/runtime errors on desktop and mobile.
- Payment provider, order fulfilment, return policy, and full language coverage.

**Safety note:** This branch does not modify production `main`, change database records, or enable online payment collection.
