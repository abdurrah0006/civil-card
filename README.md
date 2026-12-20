
# CivilCard

CivilCard is a superhero trading card store and interactive display for seventeen serialized issues.

## Run the store

Use Node.js 22.13 or later.

```sh
cd backend
npm ci
npm start
```

Open `http://localhost:5000`. Express serves the eight pages, the artwork, and the API from the same origin. The frontend uses native JavaScript modules and loads Google Fonts, Three.js, and GSAP from CDNs.

To preview with VS Code Live Server, open the repository root on port 5500 and visit `http://127.0.0.1:5500/frontend/index.html`. The preview reads the bundled catalog even when Express is off. Run Express on port 5000 to use sign-in, dispatch signup, and checkout from the preview. Checkout uses the server's current price and inventory.

The default SQLite database in `backend/.data` saves collectors, reserved stock, orders, and dispatch subscribers. Set `CIVILCARD_DB` to use a different database file, or `PORT` to change the listener.

## Use MongoDB

Set `MONGO_URI` and a stable `JWT_SECRET` in `backend/.env`. Use a replica set or sharded cluster so checkout can reserve stock and record the order in the same transaction. Existing MongoDB collector accounts and order history remain accessible. Product documents from the earlier catalog are resolved by artwork so old product links and order lines can use the new copy. The bundled archive stays browsable while MongoDB reconnects.

## Checkout and dispatch

The store records orders in a queued state. `CIVILCARD10` applies a 10% discount. Insured US delivery costs $9 or is included when the discounted subtotal reaches $150. Insured international delivery costs $22. Customers can choose the included Archive finish or add the $12 Prism seal. Both finishes draw from the same issue stock.

Checkout records orders without charging a payment method. The dispatch form stores subscriptions for future releases.
