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

    npm run migrate

An empty database gets everything from `zenith_final.sql`. An existing one only
gets the files in `migrations/` that it does not have yet. Back it up first:

    pg_dump -U postgres -d Test -Fc -f backup.dump

To change the database later, add a new numbered file to `migrations/` without
`BEGIN` and `COMMIT`, and make the same change in `zenith_final.sql`.

Older database: if it has no `orders` table yet, run the files `000` to `006`
once, in order, before `npm run migrate`:

    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/000_add_missing_tables.sql

## Tests

`npm test` creates temporary databases on the server from `.env` and deletes
them again. It never uses the `Test` database.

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

## Search

`search.js` finds products by their name, by separate words and, when
`GEMINI_API_KEY` is set, by meaning. The server makes the vectors of new and
changed products by itself. `npm run embed` makes all missing ones at once.
Search texts are sent to Google. On the free plan Google may use them to improve
its products. The free plan allows
1000 texts a day, and every product and every new search text counts as one. When
it is used up, the search works without Gemini until the next day.

## Shopping assistant

`assistant.js` asks Gemini twice per question: to turn the conversation into a
search, and to choose from the products that `search.js` found. The page takes
names and prices from the database. When Gemini cannot answer, the words of the
question are searched.

## Notifications

Triggers write a row in `notification` for a new order status, a refund, and a
lower price or new stock of a product in `product_watch`. `remind_cart` adds the
cart reminder when the customer opens the website.

## Images

Uploaded images are stored in the table `upload` and served at
`/uploads/<name>`. The other images belong to the frontend.
