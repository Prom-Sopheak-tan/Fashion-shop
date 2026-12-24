# Maison storefront

Responsive Vue 3 storefront and admin dashboard, with an Express API backed by MySQL.

## MySQL setup

1. Start MySQL or MariaDB, then import [`server/setup.sql`](./server/setup.sql) using phpMyAdmin or `mysql -u root -p < server/setup.sql`. The script creates `better-sopheak` and the `users`, `products`, `cart_items`, `orders`, `wishlist`, `promotions`, `delivery_settings`, and `delivery_rules` tables without dropping existing tables or rows. It also adds promo-total columns to existing `orders` tables and the product sale flag.
2. Copy `server/.env.example` to `server/.env`. Configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, and `DB_NAME`; the API reads the password from `DB_PASS` (not `DB_PASSWORD`). Set `JWT_SECRET` to a private, randomly generated value instead of keeping the example placeholder. Same-host Vite origins on ports 5173 and 5174 are allowed for development; add any other frontend origin to `CORS_ORIGINS`.
3. Install and start the API with `npm install --prefix server` and `npm --prefix server start`. Check that `http://localhost:3001/api/health` returns `{"status":"ok", ...}`.
4. Copy the root `.env.example` to `.env` and set `VITE_API_URL=http://localhost:3001/api`, then install and start the frontend with `npm install` and `npm run dev`.

On startup, the API inserts demo products only when their IDs do not already exist. It creates `admin@fashio.com` with password `admin123` only if that email is absent; it does not reset an existing admin password or overwrite edited products. Change demo credentials before using the store publicly.

Set `CORS_ORIGINS` to a comma-separated list of frontend origins when hosting outside localhost.

The Admin Payment & Delivery page stores payment-method toggles and editable quantity/fee tiers in MySQL. Defaults are $2.00 standard or $3.00 express for one item, and free for two or more. The API recalculates the fee and item subtotal from the signed-in user's MySQL cart when creating an order; it does not trust prices or quantities sent by the browser.

Bakong KHQR payments require `BAKONG_API_TOKEN`, `BAKONG_ACCOUNT_ID`, `BAKONG_CURRENCY=USD`, and `BAKONG_ACCOUNT_INFORMATION` in `server/.env`; optional merchant name, city, and API URL settings are also shown in `server/.env.example`. The token must never be added to the frontend `.env` or any `VITE_*` variable. The backend generates an order-specific KHQR, stores its MD5, and checks Bakong transaction status before confirming payment. Store totals are in USD, so KHR payments are not enabled. Keep `server/.env` backed up separately because it is intentionally not committed.

Promotions created in Admin are stored in MySQL. Admin can configure a badge, title and highlighted title, subtitle, image URL, primary/secondary button text and links, display mode, and schedule. All active, in-date promotions with a banner title and image appear in the storefront hero carousel; `GET /api/promotions/active` returns only public slide fields and never includes promo codes. When no eligible slide exists, the original storefront hero is shown. Popup, top-bar, and below-hero placements remain available through the separate public placement endpoint. The customer checkout currently has no promo-code entry or promotion discount UI. Existing browser-only `maison-promotions` entries are copied to the database the next time an admin opens the Promotions page; the local copy is removed only after the migration succeeds.

Promotion image URLs may be remote HTTP(S) URLs or paths such as `/uploads/promo-1.jpg`. The Express API serves files from `server/uploads`; copy that folder with the project when moving the backend to another machine.

Products support a selling price, an optional original `compare_at` price, and an `is_on_sale` toggle. Admin can set an optional discount percentage to calculate the selling price; storefront cards and product details show a crossed-out original price only when the sale is enabled and the original price exceeds the selling price.

## Frontend

```sh
npm install
npm run dev
npm run build
```

Set `VITE_API_URL` to the Express API URL when the API is hosted remotely. Product images are loaded from their configured URLs.
