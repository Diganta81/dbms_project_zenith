# Zenith

[![CI](https://github.com/Diganta81/dbms_project_zenith/actions/workflows/ci.yml/badge.svg)](https://github.com/Diganta81/dbms_project_zenith/actions/workflows/ci.yml)

Zenith is an online shop where many shops sell clothing, accessories, beauty
and home products. Customers browse, order and review products. Shops manage
their own products, discounts and orders. It was made as a database project, so
much of the work is done by PostgreSQL procedures and triggers.

## Features

**Customers**

- Sign up and log in with a phone number
- Shopping assistant that recommends products, in English or Bangla
- Search by meaning, with spelling mistakes and price limits: "cheap cotton
  shirt under 700"
- Browse by category, sort by price and filter by brand
- See the biggest discounts on the Deals page
- Compare 2 to 4 products side by side
- Notifications: order updates, refunds, lower prices, back in stock and a
  cart reminder
- Suggestions: similar products, bought together, recently viewed, and
  recommendations from earlier orders
- Cart, checkout and payment from the Zenith balance
- Order history, payment history and product reviews

**Shops**

- Sign up and log in with a license number
- Add products with a photo, change stock and discount, delete products
- Confirm the orders of customers

**Admins** (http://localhost:5173/admin)

- Overview: revenue, sales per day or month, best sellers, retention
- Products with several images and variants, CSV import and export
- Categories and brands
- Orders: status, courier, cancellations and refunds
- Inventory: stock, low-stock warnings and a history of every change
- Customers: purchase history, segments and suspension

## Built with

| Part     | Tools                                             |
| -------- | ------------------------------------------------- |
| Frontend | React 18, Vite, React Router, Ant Design, Tailwind |
| Backend  | Node.js, Express, pg-promise, JSON Web Tokens     |
| Database | PostgreSQL 16                                     |

## Folders

```
Backend/              API
  index.js            all routes
  admin/              routes of the admin dashboard
  search.js           product search
  assistant.js        shopping assistant
  gemini.js           calls to Google Gemini
  recommend.js        comparison and recommendations
  notifications.js    notifications of a customer
  auth.js             login tokens
  images.js           image uploads
  zenith_final.sql    the whole database, for a new installation
  migrations/         changes for a database that already exists
  migrate.js          creates or updates the database
  test/               tests, each with its own temporary database
frontend/             website
  src/components/     pages of the shop and their parts
  src/admin/          pages of the admin dashboard
  src/config/         API calls, colours and price formats
  src/styles/         styles (theme.css is shared by every page)
```

## Run it

You need [Node.js](https://nodejs.org) 20 or newer and
[PostgreSQL](https://www.postgresql.org/download/) 16.

**1. Create the database**

```
cd Backend
createdb -U postgres Test
npm install
cp .env.example .env
```

Open `.env` and fill in `DB_PASSWORD` and `JWT_SECRET`. The file shows the
command that creates a secret. Then create the tables and products:

```
npm run migrate
```

**2. Start the API**

```
npm start
```

The API runs on http://localhost:3000.

**3. Start the website**

In a second terminal, from the main folder:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

**4. Create an admin**

```
cd Backend
npm run create-admin -- <username>
```

It asks for a password. Then log in at http://localhost:5173/admin.

## Put it online

Follow [DEPLOY.md](DEPLOY.md).

## Working on the project

- Never commit `Backend/.env`. It holds the database password.
- For a database change, add a numbered file to `Backend/migrations/` and make
  the same change in `Backend/zenith_final.sql`. Then run `npm run migrate`.
- Run `npm test` in `Backend/` and `npm run lint` in `frontend/` before you push.
  GitHub Actions checks both again.
- Use the colours and classes in `frontend/src/styles/theme.css`, so all pages
  keep the same look.

More details: [backend](Backend/README.md) and [frontend](frontend/README.md).
Photo credits: [CREDITS.md](frontend/public/images/stock/CREDITS.md).
