# StockFlow Pro

A responsive retail inventory and POS portfolio demo built with React, Vite, Node.js, Express and MongoDB.

## Features
- Retail dashboard, daily sales charts, gross profit before tax and overheads, low-stock alerts.
- Products, categories, suppliers and fictional customer labels; stock adjustments.
- POS cart with keyboard-wedge barcode scanner input (or manual SKU), server-calculated integer-paise billing and demo GST.
- Printable demo invoices, CSV sales export, sales history.
- Admin and cashier roles, bcrypt password hashes, expiring JWTs and server-side permissions.
- Atomic stock and sale updates using a single bounded MongoDB document with optimistic concurrency; idempotent checkout request IDs.
- Light/dark mode, responsive layout, optional fictional starter inventory.

## Run locally
Node.js 20+ and MongoDB required.

```sh
npm install
cp .env.example .env
```

Set a unique JWT_SECRET (32+ characters) and ADMIN_PASSWORD (12–72 bytes) in .env. Never commit this file.

```sh
npm run build
npm start
```

Open http://127.0.0.1:3004. Sign in as admin with the initial configured password. The first startup creates the account; changing .env later does not reset it.

Click Load sample on the empty dashboard, or add your own fictional products. Open POS, select items or enter DEMO-001, complete a demo sale, then print the invoice. Admin can create a cashier account to test restricted access in another browser profile.

For development run npm start and npm run dev in separate terminals (Vite port 5177).

## Tests
npm test checks arithmetic, stock limits, idempotency and CSV escaping. GitHub Actions runs unit tests, server syntax checking and the frontend build.

## Limitations
AI-assisted local portfolio MVP. No actual payments, GST compliance, camera barcode recognition, returns, purchase orders, stock audit trail, account revocation or production deployment. GST rates and sample products are illustrative, not tax advice. Gross profit excludes overheads and other expenses. The single-document demo store is limited to 300 products, 1,000 sales, 40 distinct products per sale and 100 entries per directory; a production system needs a scalable transactional design. Retry a failed checkout with the same cart while the page remains open; after a reload, check sales history before recreating the sale. Database integration, concurrent checkout and browser end-to-end testing are pending. Use fictional data only.
