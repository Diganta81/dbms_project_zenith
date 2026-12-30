# Put Zenith online

| Part     | Where                 | Address                               |
| -------- | --------------------- | ------------------------------------- |
| Database | [Neon](https://neon.com), free     | private                  |
| API      | [Render](https://render.com), free web service | https://zenith-shop-api.onrender.com |
| Website  | Render, free static site | https://zenith-shop.onrender.com   |

If a name is already taken, Render adds a few letters to the address. Use the
address that Render shows.

## First time

**1. Create the database**

This is done: the Neon project is `zenith_db` (Singapore, Postgres 18) and it
already has the tables and products. To get its address, open the project on
https://console.neon.tech, click **Connect** and copy the connection string. It
contains the password, so never put it in git.

To use Neon from your own computer (needs Node.js 20.19 or newer):

```
npm install -g neon
npm install
neon link --project-id flat-dew-03377089 --branch production
neon env pull
```

This writes the address to `.env.local`, which is not in git. `neon.ts`
describes the services of the project. Apply a change of it with `neon deploy`.

| In `Backend/`                          | Uses                        |
| -------------------------------------- | --------------------------- |
| `npm start`, `npm run migrate`         | the database on your computer |
| `npm run start:neon`, `npm run migrate:neon` | **the online database** |

**2. Create the API and the website**

1. Sign up at https://render.com with your GitHub account.
2. Choose **New > Blueprint** and select this repository. Render reads
   `render.yaml`.
3. Fill in the two values it asks for:
   - `DATABASE_URL`: the connection string from Neon
   - `VITE_API_URL`: `https://zenith-shop-api.onrender.com`
4. Click **Deploy Blueprint** and wait until both services are live.
5. Open the page of `zenith-shop-api` and look at its address. If it is not the
   one from point 3, open `zenith-shop` > **Environment**, correct
   `VITE_API_URL`, and choose **Manual Deploy** to build the website again.

**3. Create your admin**

On your own computer, in PowerShell:

```
cd Backend
npm run create-admin:neon -- admin
```

Use a password that you use nowhere else.

**4. Check it**

- `https://zenith-shop-api.onrender.com/health` shows `ok`.
- The website shows products. Sign up as a customer and place an order.
- Log in at `/admin` and find that order.

## Every change after that

1. Make a branch, commit, push it and open a pull request.
2. GitHub Actions runs `.github/workflows/ci.yml`: the backend tests with a
   temporary database, and the lint and build of the frontend.
3. Merge the pull request when the checks are green.
4. The same checks run on `main`. When they pass, Render updates the database
   (`npm run migrate`) and puts the new version online. When they fail, nothing
   changes online.

To make the checks compulsory: GitHub > **Settings > Rules > Rulesets**, add a
rule for `main` and require the checks `Backend tests` and
`Frontend lint and build`.

## If something goes wrong

- **The first page takes a minute.** The free API sleeps after 15 minutes
  without visitors.
- **The website opens but shows no products.** `VITE_API_URL` is wrong. Correct
  it and build the website again.
- **A deploy failed.** The old version is still online. Read **Logs** on Render.
- **A new version has a mistake.** Choose **Rollback** on Render, or revert the
  pull request on GitHub. The database is not rolled back.

## Good to know

- The accounts in `zenith_final.sql` are public, so it is
  impossible to log in with them online. New accounts work normally.
- Payments use the balance inside Zenith. No real money is involved.
- Make a backup now and then:
  `pg_dump "<connection string>" -Fc -f zenith.dump`
