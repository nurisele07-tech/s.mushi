# S.MUSHI FURNITURE.TZ — storefront

A static HTML/CSS/JavaScript furniture storefront hosted on Vercel. The storefront uses Supabase from browser-side JavaScript for the product catalogue, product images, and editable storefront copy.

## Current status

**Stage 1 storefront cleanup is on a review branch. The website is not yet a complete production commerce system.**

- The public catalogue now starts empty and is populated only by published, active products returned from the Supabase catalogue loader. If products are unavailable, the page displays a bilingual contact message instead of sample furniture.
- Customer order requests are handed off to WhatsApp with the selected products, customer name, phone number, and delivery location. This is a request for confirmation, not a confirmed order or payment.
- The staff workspace still contains demo/local sample orders, inventory movements, POS activity, and reports.
- No server-side order record, payment processing, verified inventory reservation, or automated delivery workflow is implemented.

Do not treat the staff dashboard's sample data as real business records.

## Store identity

- Business: S.MUSHI FURNITURE.TZ
- Market: Tanzania
- Display currency: Tanzanian shillings (TZS)
- Contact email: smushifurnituretz@gmail.com
- WhatsApp: +255 794 214 118
- Customer-facing copy: Swahili and English

## Project files

- `index.html` — storefront, live catalogue renderer, browser cart, WhatsApp order-request handoff, and demo staff workspace.
- `catalog-manager.js` — browser-side Supabase product and variant management, CSV import/export, and product-image upload.
- `content-editor.js` — browser-side Supabase content editor and email-link staff sign-in.
- `assets/s-mushi-logo.jpg` — store logo.
- `AUDIT-REPORT.md` — production-readiness findings and next steps.

## Local development

Serve the repository over HTTP (rather than opening the HTML file directly), for example with the VS Code Live Server extension. The storefront imports the Supabase JavaScript client as an ES module from a CDN.

## Supabase configuration and security

The current browser client uses a Supabase publishable key. A publishable/anon key is expected to be visible in browser code; it is not a service-role secret. Never put a Supabase service-role key or other privileged secret in this repository or frontend.

The repository currently does not include database migration/schema files. Before production use, verify and document:
- Row Level Security (RLS) on every exposed table.
- Policies for public product reads and authenticated staff-only writes.
- Storage bucket policies for product images.
- Server-side validation for orders, stock, pricing, and customer input.
- Staff authorization enforced by database/server policies, not only by a client-side email check.

## Deployment

Live site: https://s-mushi.vercel.app/

The production deployment is associated with the `main` branch. Audit and repair work should be reviewed on a separate branch before merging to `main`.
