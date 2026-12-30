# Storefront preview

This branch contains the new storefront. The production branch is unchanged until this branch is merged.

## Real products

The existing Supabase catalogue remains the main source. Manage products, variants, stock, rooms, images and optional Kiswahili copy in the existing admin panel.

For additional file-based products, edit **data/products.json**. It currently contains an empty array. Add one object per sellable colour or variant, with a unique id. File products appear alongside database products and do not sync stock to Supabase or the admin panel. WhatsApp requests remain manual.

Example shape (replace every value with real information):

    [
      {
        "id": "your-unique-sku",
        "title": "Your product name",
        "titleSw": "Jina la bidhaa",
        "category": "Furniture",
        "material": "Wood",
        "priceTzs": 25000,
        "compareAtPriceTzs": 30000,
        "availability": "in_stock",
        "stockQuantity": 5,
        "imageUrl": "/assets/products/your-photo.jpg",
        "alt": "Describe the product and colour",
        "colour": "Blue",
        "rooms": ["Living"],
        "description": "English description",
        "descriptionSw": "Maelezo ya Kiswahili",
        "createdAt": "2026-12-01T00:00:00Z",
        "featured": false
      }
    ]

Use whole TZS amounts. The optional comparison price is shown only when greater than the selling price. Availability is "in_stock" or "made_to_order". For file products, stockQuantity defaults to 1; made-to-order quantities are capped at 99 per bag. Room values are Living, Dining, Bedroom and Finishing touches. New arrivals are products created within the past 30 days. Database products use actual stock and reservations; a variant explicitly marked "made to order" in its lead time is treated as made to order.

Put image files in **assets/products/** and reference them as /assets/products/filename.jpg, or use an existing HTTPS image URL. The admin panel can also upload images to Supabase. Never add example items to the live catalogue unless they are real.

## Language and policies

UI translations live in **i18n.js**. The selected language is saved in localStorage as **smushi_lang**. Product names and descriptions use the optional Kiswahili fields in the catalogue and fall back to the original text. Supply translations for your own catalogue content.

Add approved privacy, terms, delivery and care wording to **data/policies.json**. Each value may be a string or an object with "en" and "sw" entries. Null values direct customers to contact the store. Copy approved delivery and return terms into the delivery entry before launch. No legal terms are invented.

## Checks

With Node 22 or newer, run:

    node scripts/check.mjs

The browser smoke test uses a locally installed Edge or Chrome. Set BROWSER_PATH to its executable if it is not at a standard Windows path, then run:

    node tests/browser-smoke.mjs

The smoke test uses local fixtures and checks browser errors, filtering, language, theme, product details, bag and checkout. It does not send WhatsApp messages or change store data.
