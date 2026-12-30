# Zenith backend

Express API for the Zenith online shop, using PostgreSQL 16. The React
frontend is on the `master` branch.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in your database password.
3. Prepare the database (see below).
4. `npm start` (the API runs on http://localhost:3000)

## Database

New, empty database: import `zenith_final.sql`. It already contains every fix.

    psql -U postgres -d Test -f zenith_final.sql

Existing database: back it up, then run each file in `migrations/` once, in order.

    pg_dump -U postgres -d Test -f backup.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/001_fix_signup.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/002_generate_ids.sql
    psql -U postgres -d Test -v ON_ERROR_STOP=1 -f migrations/003_fix_orders.sql

To change the database later, add a new numbered file to `migrations/` and make
the same change in `zenith_final.sql`.
