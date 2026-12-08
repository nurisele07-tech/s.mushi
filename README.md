# S.MUSHI FURNITURE.TZ — storefront

A static HTML/CSS/JavaScript furniture storefront hosted on Vercel. The storefront uses Supabase from browser-side JavaScript for the product catalogue, product images, and editable storefront copy.

## Current status

**Not yet approved for production orders.** The shopping cart is stored in the visitor's browser. The checkout currently creates demo-only orders in frontend memory; it does not write a verified order to a database or process payment. The staff workspace also contains demo/local sample data.

Do not treat the current checkout, inventory, point-of-sale, order, or reporting screens as a production commerce system.

## Store identity

- Business: S.MUSHI FURNITURE.TZ
- Market: Tanzania
- Display currency: Tanzanian shillings (TZS)
- Contact email: smushifurnituretz@gmail.com
- WhatsApp: +255 794 214 118
- Languages: Swahili and English

## Project files

- `index.html` — storefront, sample catalogue, cart, demo checkout, and staff workspace markup/logic.
- `catalog-manager.js` — browser-side Supabase product and variant management, CSV import/export, and product-image upload.
- `content-editor.js` — browser-side Supabase content editor and email-link staff sign-in.
- `assets/s-mushi-logo.jpg` — store logo.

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

The production deployment is associated with the `main` branch. Audit and repair work should be developed on a separate branch and reviewed before merging to `main`.
