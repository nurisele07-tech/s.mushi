# S.MUSHI FURNITURE.TZ — Stage 1 technical audit

**Audit branch:** `fix/s-mushi-production-audit`  
**Baseline:** `main`  
**Status:** Findings confirmed from repository source. No production code has been deployed or changed on `main`.

## Confirmed architecture

- Static single-page storefront in `index.html`; repository has no package manifest or build configuration in the root.
- Browser-side Supabase client is initialized in `content-editor.js`.
- `catalog-manager.js` reads and writes `products` and `product_variants`, and uploads images to the `product-images` Storage bucket.
- `content-editor.js` reads/writes `storefront_content` and uses Supabase email OTP sign-in.
- No database schema/migration or server-side order endpoint is present in the repository tree.

## Findings and severity

### P0 — Checkout is demo-only
The checkout handler in `index.html` creates an `HH-DEMO-####` reference, mutates in-memory sample orders and stock reservations, clears the local cart, and displays a demo confirmation. It does not persist an order to Supabase, validate price/stock on a trusted server, or take payment. Do not accept real orders through this checkout.

### P0 — Staff workspace is not a production back office
The dashboard labels itself “DEMO WORKSPACE · LOCAL SAMPLE DATA”. Orders, inventory movements, POS activity, and reports are seeded and maintained in browser memory. These are not authoritative business records.

### P1 — Demo catalogue and currency remain in the storefront
The initial JavaScript product array contains unrelated sample items and USD prices. The storefront sets `window.hhCurrencyCode = 'USD'` until the Supabase catalogue loader replaces it. The HTML price filters also start with dollar thresholds. If the catalogue fails to load, the demo catalogue can remain visible.

### P1 — Wrong contact and brand references remain
The footer contains a Hearth & Hand WhatsApp greeting, placeholder email `hello@hearthandhand.example`, and a Hearth & Hand CSV export filename. The footer WhatsApp link uses the same phone digits as the confirmed S.MUSHI number, but its greeting is incorrect.

### P1 — Authorization depends partly on browser-side checks
`content-editor.js` checks whether the signed-in email matches a hard-coded admin email before showing the editor. This is only a UI gate. Security must be enforced by Supabase RLS and Storage policies. The current repository does not contain the SQL policies needed to verify that protection.

### P1 — Product management performs direct browser writes
The catalog manager performs direct upserts/updates from the browser. This can be acceptable only with carefully scoped RLS, constraints, and Storage policies. No server-side validation or schema migrations are included here.

### P2 — Documentation is stale
The previous README described the project as “Hearth & Hand” and said no live database service was connected, while the current JavaScript does initialize Supabase for catalogue/content functions. The checkout and operational dashboard remain demos.

## Confirmed store settings for the repair

- Brand: S.MUSHI FURNITURE.TZ
- Email: smushifurnituretz@gmail.com
- WhatsApp: +255 794 214 118
- Currency: TZS
- Languages: Swahili and English
- Primary market: Tanzania

## Safe implementation order

1. Correct the visible brand/contact details and remove the demo catalogue from public display when live catalogue loading fails.
2. Replace the demo seed catalogue with a clear empty/loading/error state; do not invent or publish product data.
3. Verify Supabase project schema, RLS policies, Storage policies, and staff account configuration before enabling staff operations.
4. Design a trusted order-creation path with server-side price/stock validation and durable order records.
5. Connect WhatsApp order handoff only after order details are accurate; add payment integration separately after the provider and workflow are chosen.
6. Replace demo admin/POS/reporting screens with database-backed features and test role permissions.
7. Test on a Vercel preview deployment and review the diff before any merge to `main`.

## Not verified yet

- Actual Supabase table definitions, constraints, RLS policies, and Storage policies.
- Whether the production Supabase project contains real S.MUSHI products.
- Vercel preview deployment settings and environment variables.
- Browser console/runtime errors on mobile devices.
- Real payment provider, delivery pricing, return policy, and order workflow.

**Safety note:** This audit intentionally does not enable checkout, modify database records, alter production settings, or merge into `main`.
