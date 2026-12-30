# Zenith backend

Express API for the Zenith online shop, using PostgreSQL 16. The React
frontend is in `../frontend`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env`. Fill in your database password and a
   `JWT_SECRET` (the command to create one is in the file). Never commit `.env`.
3. Prepare the database (see below).
4. `npm start` (the API runs on http://localhost:3000)

## Database

New, empty database: import `zenith_final.sql`. It already contains every fix.

    psql -U postgres -d Test -f zenith_final.sql

Existing database: back it up, then run each file in `migrations/` once, in order.

    pg_dump -U postgres -d Test -f backup.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/000_add_missing_tables.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/001_fix_signup.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/002_generate_ids.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/003_fix_orders.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/004_add_profile_images.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/005_stock_photos.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/006_admin_dashboard.sql

To change the database later, add a new numbered file to `migrations/` and make
the same change in `zenith_final.sql`.

## Login

`/customerlogin` and `/shoplogin` return `{ token, user }`. Send the token with
every request that needs a login:

    Authorization: Bearer <token>

Protect a new route with `requireCustomer` or `requireShop` from `auth.js`, and
take the phone or license number from `req.user.id`, not from the request body.
Changing `JWT_SECRET` logs everyone out.

Admins log in at `/admin/login`. Create one, or change a password, with
`npm run create-admin -- <username>`. Every other route under `/admin` needs an
admin. They are in `admin/`.

## Orders and stock

The rules are in the database, so no route can go around them:

- A new row in `payment` turns the cart into an order (`after_payment`). If an
  item is sold out, the payment is undone too.
- Change stock only with `change_stock`. It never goes below zero and writes
  every change to `stock_movement`.
- Change orders only with `set_order_status`, `cancel_order` and
  `refund_order`.

`order_table` and `history` hold the orders from before this and are no longer
used.

## Images

Uploaded images are stored in `uploads/`, which is not in git. Back it up
together with the database.
