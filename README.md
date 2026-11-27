# StockFlow: Warehouse Management System

A full-stack warehouse and inventory management system. It tracks products, stock per batch, expiry dates and every stock movement, with role-based access, barcode/QR scanning and an AI assistant that answers questions about the inventory.

**Live demo:** _add your link here after deployment_

## Features

- **Login and roles**: JWT authentication with three roles (admin, manager, staff). The server checks the role on every request.
- **Products**: add, edit, delete, search by name or SKU, filter by category, low-stock filter, pagination.
- **Categories and suppliers**: master data linked to products.
- **Stock in**: receive goods into a batch with an optional expiry date.
- **Stock out with FEFO**: First Expiry, First Out. The system picks the batch that expires soonest, and splits across batches when needed.
- **Batch and expiry tracking**: see what has expired and what expires in 30, 60 or 90 days.
- **Barcode / QR scanning**: scan a product code with the phone camera or a webcam to select it. Every product has a printable QR code.
- **Dashboard**: stock value, low-stock list, expiry counts and charts of stock movement.
- **Audit trail**: every stock change is saved with the user, batch, quantity and time.
- **Assistant**: ask questions such as "which products are low in stock?" in plain English. Works with no API key; can be upgraded to an AI model.
- **Login attempt limit**: repeated failed logins are blocked for 15 minutes.
- **Responsive**: works on desktop and mobile.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router, Vite, Recharts, plain CSS |
| Backend | Node.js, Express 5, REST API |
| Database | PostgreSQL (raw SQL with parameterised queries) |
| Auth | JSON Web Tokens, bcrypt password hashing |
| Assistant | Built-in question engine; optional Anthropic Claude API, called from the backend only |
| Tests | Node.js built-in test runner |

## Folder structure

```
warehouse-management/
├── server/
│   ├── src/
│   │   ├── index.js          starts the server
│   │   ├── app.js            Express app, routes, error handler
│   │   ├── db.js             database connection, query and transaction helpers
│   │   ├── schema.sql        tables and indexes
│   │   ├── seed.js           demo data
│   │   ├── middleware/auth.js   JWT check and role check
│   │   └── routes/           auth, products, masters, stock, dashboard, users, ai
│   └── test/api.test.js      API tests
└── client/
    └── src/
        ├── api.js            fetch helper that adds the token
        ├── auth.jsx          login state (React Context)
        ├── components/       Layout, Scanner, small UI parts
        └── pages/            Login, Dashboard, Products, Stock, Expiry, Masters, Assistant, Users
```

## Run it locally

You need Node.js 20 or newer. No database install is needed: without a `DATABASE_URL` the server uses an embedded PostgreSQL (PGlite) stored in `server/data/`.

Terminal 1, backend:

```
cd server
npm install
npm run dev
```

Terminal 2, frontend:

```
cd client
npm install
npm run dev
```

Open http://localhost:5173.

### Demo logins

Created automatically the first time the server starts. Password for all three: `Demo@123`

| Role | Email | Can do |
|---|---|---|
| Admin | admin@wms.test | Everything, including deleting records and managing users |
| Manager | manager@wms.test | Add and edit products, categories, suppliers; stock in/out |
| Staff | staff@wms.test | View everything; stock in/out |

Change or remove these accounts before using the app with real data.

### Environment variables

Copy `server/.env.example` to `server/.env`.

| Variable | Purpose |
|---|---|
| `PORT` | API port, default 5000 |
| `JWT_SECRET` | Secret used to sign login tokens. Required in production |
| `DATABASE_URL` | PostgreSQL connection string. Leave empty to use the embedded database |
| `CLIENT_URL` | Frontend address allowed to call the API (CORS) |
| `ANTHROPIC_API_KEY` | Optional. Lets an AI model answer free-form questions. The assistant works without it |
| `LOGIN_ATTEMPT_LIMIT` | Failed login attempts allowed per address in 15 minutes, default 20 |

The Assistant page works without any key, using the built-in assistant. An Anthropic API key is optional and paid per use; it only adds free-form question answering.

### Tests

```
cd server
npm test
```

The tests run against a throwaway in-memory database. They cover login, role permissions, pagination and search, FEFO picking, the not-enough-stock rule, input validation, the built-in assistant and the login attempt limit.

## API

All routes except login and register need the header `Authorization: Bearer <token>`.

| Method | Route | Who | What |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | Create a staff account |
| POST | `/api/auth/login` | anyone | Log in, returns a token |
| GET | `/api/auth/me` | logged in | Current user |
| GET | `/api/products` | logged in | List with `search`, `category_id`, `low_stock`, `page`, `limit` |
| GET | `/api/products/:id` | logged in | One product with its batches |
| GET | `/api/products/sku/:sku` | logged in | Find by SKU (used by the scanner) |
| POST | `/api/products` | manager, admin | Create |
| PUT | `/api/products/:id` | manager, admin | Update |
| DELETE | `/api/products/:id` | admin | Delete |
| GET/POST/PUT/DELETE | `/api/categories`, `/api/suppliers` | read: all, write: manager and admin, delete: admin | Master data |
| POST | `/api/stock/in` | logged in | Receive stock into a batch |
| POST | `/api/stock/out` | logged in | Issue stock (FEFO) |
| GET | `/api/stock/movements` | logged in | History with `product_id`, `type`, `page` |
| GET | `/api/stock/batches` | logged in | Batches in stock, optional `days` for expiry |
| GET | `/api/dashboard` | logged in | Dashboard numbers |
| GET | `/api/ai/status` | logged in | Which assistant mode is active |
| POST | `/api/ai/ask` | logged in | Ask the assistant |
| GET/PUT/DELETE | `/api/users` | admin | Manage users and roles |

Status codes used: 200, 201, 400 (bad input), 401 (not logged in), 403 (wrong role), 404, 409 (duplicate), 429 (too many login attempts).

## Database design

```
users            (id, name, email, password_hash, role)
categories       (id, name)
suppliers        (id, name, phone, email, address)
products         (id, sku, name, category_id -> categories, supplier_id -> suppliers,
                  unit, price, reorder_level, location)
batches          (id, product_id -> products, batch_no, expiry_date, quantity)
stock_movements  (id, product_id -> products, batch_id -> batches, type IN/OUT,
                  quantity, note, user_id -> users, created_at)
```

- Stock is stored per batch. A product's quantity is `SUM(batches.quantity)`, so there is one source of truth.
- `stock_movements` is never edited. It is the audit trail.
- `CHECK (quantity >= 0)` on batches means the database itself refuses negative stock.

## How it works (interview notes)

**Login.** The password is hashed with bcrypt before saving. On login the server compares the hash and returns a JWT containing the user id and role. The frontend stores the token and sends it in the `Authorization` header on every request. The `requireAuth` middleware verifies the token; `requireRole` checks the role.

**Why the role check is on the server.** The frontend hides buttons the user cannot use, but anyone can call the API directly, so the server is the real guard.

**Stock out and transactions.** Issuing stock does several things: read the batches, reduce quantities and write movement rows. They run inside one database transaction, so if any step fails, nothing is saved. `SELECT ... FOR UPDATE` locks the batch rows so two people issuing at the same time cannot take the same stock.

**FEFO.** Batches are ordered by `expiry_date ASC NULLS LAST`. The loop takes from the first batch, then the next, until the requested quantity is met.

**SQL injection.** Every query uses `$1, $2` placeholders. User input is never joined into the SQL string.

**Search with debounce.** The products page waits 300 ms after the user stops typing before calling the API, so it does not send a request for every key press.

**Assistant.** The browser sends the question to our backend, which reads a snapshot of the inventory from the database. Then one of two things happens:

- **No API key (the default):** the built-in assistant in `server/src/assistant/builtin.js` answers. It is ordinary code: it looks for keywords in the question (low, expire, reorder, value...) and builds the answer from the snapshot. It costs nothing, sends nothing outside the server and needs no key. It only understands the kinds of question it was written for.
- **`ANTHROPIC_API_KEY` set on the server:** the snapshot and the question go to the Claude API, which understands free-form questions. If that call fails, the built-in assistant answers instead, so the page always works.

Users of the app never need a key. A key, if used, is set once by the owner in the server `.env` file and never reaches the browser. In both modes the assistant only reads data. Every answer is labelled "Built-in assistant" or "AI model", so the user knows which one replied.

**Login attempt limit.** After 20 failed login or register attempts from one address in 15 minutes, further attempts get a 429 response. This slows down password guessing. Successful logins are not counted.

**Barcode scanning.** The `html5-qrcode` library reads the camera, decodes the code and returns the SKU text. The app then calls `/api/products/sku/:sku`. Browsers allow camera access only on `https://` pages or on `localhost`.

## Deploy with one click (Render Blueprint)

`render.yaml` in this repository describes the whole deployment: the API and the website. On [render.com](https://render.com), choose **New, Blueprint**, pick this repository and click **Apply**. Render builds both services from GitHub and generates `JWT_SECRET` itself. The website will be at `https://kunalsoni-stockflow.onrender.com`.

No database account is needed: without `DATABASE_URL` the API uses its embedded PostgreSQL and fills it with demo data. A free Render service has no permanent disk, so the data returns to the demo data whenever the service restarts. For permanent data, create a PostgreSQL database (for example on Neon) and set `DATABASE_URL` on the API service. The service names in `render.yaml` must be free on Render; if one is taken, change the name and the two addresses that use it.

## Deployment (manual steps)

1. **Database**: create a free PostgreSQL database (for example Neon or Render) and copy its connection string.
2. **Backend** (for example Render web service): root directory `server`, build command `npm install`, start command `npm start`. Set `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL` and `NODE_ENV=production`.
3. **Frontend** (for example Vercel or Netlify): root directory `client`, build command `npm run build`, output directory `dist`. Set `VITE_API_URL` to the backend address. Add a rewrite rule so every path serves `index.html` (needed for React Router).

## Screenshots

_Add screenshots of the dashboard, products page, stock in/out page and mobile view here._
