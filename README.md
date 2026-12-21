# CivilCard

CivilCard is a trading card storefront with a 17-card catalogue, an interactive viewer and a checkout demo.

Originally developed as part of my CodeAlpha internship.

[Live site](https://abdurrah0006.github.io/civil-card/) · [Render API health](https://civil-card-api.onrender.com/api/health) · [Case study](https://abdurrah0006.github.io/#/projects/civil-card)

![CivilCard preview](screenshots/cover.webp)

![Card artwork, finishes and prices in the CivilCard catalogue](screenshots/view-1.webp)

## What it does

The catalogue filters the collection and opens each card in a 3D display. The cart shows quantities and a server-calculated quote before an order is placed.

- Interactive card viewer
- Search and filtering
- Finish selection
- Cart quantities
- Order history

## Technology

`JavaScript` · `Three.js` · `GSAP` · `Node.js` · `Express` · `SQLite` · `MongoDB` · `JWT`

The browser reads the catalogue through JavaScript modules. Express handles sessions and order validation. SQLite supports offline development and MongoDB supports hosted order transactions.

## Run locally

From the repository root, serve the site with Python 3.

```sh
python -m http.server 5500 --directory "frontend"
```

Open [localhost:5500](http://localhost:5500/) in a browser.

## API setup

In a separate terminal, install the server with Node.js 24 and create a local configuration file.

```sh
cd "backend"
npm ci --legacy-peer-deps
cp .env.example .env
# Configure the values before starting the API
npm start
```

Leave MONGO_URI empty for a local SQLite store or use a MongoDB replica set for transactional stock updates. Never publish the .data folder. The local frontend expects the API on port 5000.

## Hosting

GitHub Actions builds the frontend with the public `API_ORIGIN` repository variable set to [https://civil-card-api.onrender.com](https://civil-card-api.onrender.com/api/health). Render serves the API from `backend`. The allowed Pages origin is `https://abdurrah0006.github.io`. Server credentials belong in Render environment settings.

Render’s free service sleeps after 15 minutes without traffic. Allow about a minute for the first request. The frontend shows a connection message with a retry option.

## Database storage

The API reports its storage mode at [the health endpoint](https://civil-card-api.onrender.com/api/health). A 503 means the database connection is unavailable. Use fictional data only. Local file uploads can be lost when Render restarts.

For the hosted Atlas setup, save these backend environment variables in Render. Keep credentials out of Git and the Pages build.

- Set `DEMO_DATABASE` to `atlas`.
- Set `MONGO_URI` to the Atlas SRV connection string with `/portfolio_civil_card` before the query string. Grant the service user `readWrite` on that database only.
- Set `JWT_SECRET` to a unique, stable random secret.

The existing Render command `npm run demo` connects directly to the configured database. With Atlas selected, missing or mismatched settings stop startup. In `persistent` mode, records survive service sleep and redeploys. Temporary mode requires `DEMO_DATABASE=temporary` with no URI and discards its records on restart. Switching modes starts with the contents of the destination database. It does not copy the temporary demo records.

## Implementation notes

Archive and Prism draw on the same inventory. Counting them separately would allow a shopper to reserve more copies than exist.

I learned to compute totals and check stock together on the server, including when a shopper retries checkout.

## Deployment

The Pages workflow publishes from `main`. [View the workflow](.github/workflows/pages.yml).
