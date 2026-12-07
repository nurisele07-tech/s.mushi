# Hearth & Hand — test storefront

Responsive furniture and homewares storefront with a staff demo workspace.

## Preview

This project is currently a frontend prototype. Checkout, inventory, POS, orders, and reports use browser/demo data; no live payment or database service is connected yet. Do not use it for real customer orders.

## Run locally

Open index.html directly or serve this folder with any static HTTP server. The Vercel deployment is a static site; it needs no build step.

## Before using real orders

Connect a Supabase project and apply a database schema with row-level security, add authenticated staff access, validate checkout totals and stock on the server, and configure a hosted payment provider. Set WhatsApp notifications through the WhatsApp Business Platform if automatic delivery and image attachments are required. Keep service-role keys out of the browser and out of Git.

The catalogue imagery and sample order data are illustrative. Replace them with approved catalogue data and variant photography before public launch.


## Vercel deployment

Live preview: https://s-mushi.vercel.app/

This repository is connected to the Vercel project `s-mushi`. Commits pushed to the `main` branch trigger Vercel deployments.
