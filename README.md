# Circuit Shop

Smart E-Commerce with AI Product Describer. A React storefront and admin panel backed by a Node.js/Express API and MongoDB. OpenAI drafts product descriptions from photos and ranks natural-language catalog searches. Stripe Checkout supports test payments.

## Run on Windows

Install Node.js 22+ and MongoDB Community Server. Start the MongoDB Windows service, or use a MongoDB Atlas connection string. In the project folder, open PowerShell and run:

```powershell
npm ci
Copy-Item .env.example .env
```

Open `.env` in VS Code and fill in `ADMIN_KEY` with a private key you choose. The local MongoDB URI and database name already have defaults. The first seed command adds six sample products.

```powershell
npm run seed
npm run server
```

In another terminal in the same project folder:

```powershell
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Leave both terminals running. When serving the built site through Express, set `APP_URL=http://localhost:3001`, run `npm run build` and `npm start`, then open port 3001. If the API port changes in development, update the Vite proxy too.

## Demonstration

1. Open **Admin**, enter the `ADMIN_KEY` and add a product with a JPG, PNG or WebP photo, up to 2 MB.
2. With `OPENAI_API_KEY` set, click **Generate description**. Review the draft, then save the product. Edit and delete products under **Manage catalog**.
3. In the shop, try **audio under ₹2,000** with **AI search**. Regular keyword search and category filters are also available. AI ranks up to 100 catalog items per search.
4. Add products to your cart and adjust quantities. The server calculates the total from MongoDB.
5. With a Stripe `sk_test_` key set in `STRIPE_SECRET_KEY`, use **Stripe test checkout** and Stripe's test card 4242 4242 4242 4242 with a future expiry and any three-digit CVC. The return page verifies the Checkout session with Stripe before marking the order paid. Without a Stripe key, **Place demo order** stores a simulated order.
6. Inspect the `products` and `orders` collections in MongoDB Compass. Cart quantities are kept in the browser.

Restart the server after changing `.env`. OpenAI calls require API access and usage quota. This is a classroom demo with a shared admin key and Stripe confirmation on browser return. Keep it local or in a controlled test environment. The `.env` file is ignored by Git.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/` | React storefront, cart, order confirmation and admin panel |
| `server/index.js` | API, admin access, product CRUD, OpenAI and Stripe |
| `server/db.js` | MongoDB connection and collections |
| `server/seed.js` | Sample catalog |
| `.env.example` | Configuration template |

[OpenAI image inputs](https://developers.openai.com/api/docs/guides/images-vision) · [Stripe test cards](https://docs.stripe.com/testing) · [MongoDB Community Server](https://www.mongodb.com/try/download/community)
