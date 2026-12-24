# inventory-api

Inventory API for a small shop. So far it has user registration, sessions, Products, Receipts, Write-offs and the history of a Product.

## Requirements

- Node.js 26 or later
- A MongoDB replica set, for example a free MongoDB Atlas cluster (not needed for tests). A plain local `mongod` is not enough, because Receipts and Write-offs use transactions.

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Do not overwrite an existing `.env`. Set the variables in it:

| Variable      | Required | Default | Description                         |
| ------------- | -------- | ------- | ----------------------------------- |
| `MONGODB_URI` | yes      |         | MongoDB connection string           |
| `PORT`        | no       | `3000`  | HTTP port                           |
| `NODE_ENV`    | no       |         | `production` marks cookies `Secure` |

## Scripts

| Command             | Description                             |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Start the server and restart on changes |
| `npm start`         | Start the server                        |
| `npm test`          | Run the tests                           |
| `npm run typecheck` | Check types                             |
| `npm run lint`      | Run ESLint                              |
| `npm run format`    | Format files with Prettier              |

The server runs TypeScript directly, without a build step. The first test run downloads a MongoDB binary.

The server exits at startup if it cannot connect to the database.

## API

`GET /health` pings the database.

- `200` `{"status":"ok","database":"up"}`
- `503` `{"status":"error","database":"down"}`

Errors have the format `{"error":{"message":"..."}}`.

### Auth

A User has an email and a password. A Session lasts 24 hours from its creation. The API keeps it in two `HttpOnly`, `SameSite=Lax` cookies, which are also `Secure` in production. No response body contains a token.

| Cookie          | Path    | Lifetime   |
| --------------- | ------- | ---------- |
| `access_token`  | `/`     | 15 minutes |
| `refresh_token` | `/auth` | 24 hours   |

`POST /auth/register` creates a User and a Session and sets both cookies. The JSON body has `email` (trimmed and lowercased) and `password` (8 to 128 characters). Other fields are rejected.

- `201` `{"id":"...","email":"anna@example.com"}`
- `400` invalid input
- `409` the email is already taken

`POST /auth/login` creates a Session and sets both cookies. It takes the same body as register.

- `200` `{"id":"...","email":"anna@example.com"}`
- `400` invalid input
- `401` wrong email or password

A successful register or login deletes the Session of the `refresh_token` cookie sent with the request. Sessions on other devices stay.

`POST /auth/refresh` replaces the token pair, using the refresh cookie. The old pair stops working at once, so a refresh token works only once. It does not extend the Session.

- `200` `{"id":"...","email":"anna@example.com"}` and both cookies are set
- `401` the refresh token is missing, unknown, already used or expired (cookies are not cleared)

`GET /auth/me` returns the current User. It needs a valid access token.

- `200` `{"id":"...","email":"anna@example.com"}`
- `401` no valid access token

`POST /auth/logout` deletes the Session of the refresh cookie and clears both cookies. It does not need a valid access token.

- `204` also when there is no Session or no cookie

### Products

A Product has a name, an SKU, a Unit of Measure and a Stock. There is one warehouse, shared by all Users. These endpoints need a valid access token and respond `401` without it.

A Product looks like `{"id":"...","name":"Flour","sku":"FL-1","unit":"kg","stock":0}`.

`POST /products` creates a Product with zero Stock. The JSON body has these fields, and other fields are rejected:

- `name`: 1 to 200 characters, trimmed. Names may repeat.
- `sku`: 1 to 64 characters, trimmed and stored in upper case, unique.
- `unit`: `pcs`, `kg`, `l` or `m`. It cannot be changed later, and neither can the SKU.

Responses:

- `201` the Product
- `400` invalid input
- `409` the SKU is already taken

`GET /products` returns all Products, sorted by name in Ukrainian order: Cyrillic before Latin, letter case ignored.

- `200` `{"items":[...]}`

`GET /products/:id` returns one Product.

- `200` the Product
- `404` there is no such Product

`PATCH /products/:id` renames a Product. The JSON body has only `name`.

- `200` the Product
- `400` invalid input
- `404` there is no such Product

### Receipts

A Receipt is a Stock Movement that adds to the Stock of a Product. This endpoint needs a valid access token.

`POST /products/:id/receipts` records a Receipt. The JSON body has these fields, and other fields are rejected:

- `quantity`: a JSON number, whole, from 1 to 1,000,000.
- `comment`: optional, at most 500 characters, trimmed. An empty comment counts as none.

Responses:

- `201` `{"movement":{...},"stock":5}`, where `stock` is the new Stock
- `400` invalid input
- `401` no valid access token
- `404` there is no such Product

A Stock Movement looks like `{"id":"...","type":"receipt","quantity":5,"comment":"First delivery","createdAt":"2026-12-24T10:00:00.000Z","recordedBy":{"id":"...","email":"anna@example.com"}}`. It has no `comment` when none was given. The server sets `type`, `createdAt` and `recordedBy`.

Repeating a request records a second Receipt.

### Write-offs

A Write-off is a Stock Movement that takes from the Stock of a Product for any reason, including a sale, damage or loss. This endpoint needs a valid access token.

`POST /products/:id/write-offs` records a Write-off. It takes the same body as a Receipt. The quantity cannot exceed the Stock, also when requests run in parallel.

- `201` `{"movement":{...},"stock":0}`, where the Stock Movement has `type` `write-off`
- `400` invalid input
- `401` no valid access token
- `404` there is no such Product
- `409` the quantity is above the Stock; the message has the current Stock, and nothing changes

Repeating a request records a second Write-off.

### History

`GET /products/:id/movements` returns the Stock Movements of one Product, newest first. Stock Movements created at the same instant always come in the same order. This endpoint needs a valid access token.

The query has these optional parameters, and other parameters are rejected:

- `page`: whole, from 1. Default 1.
- `limit`: the page size, whole, from 1 to 100. Default 50.

Responses:

- `200` `{"items":[...],"page":1,"limit":50,"total":2}`, where `total` counts all Stock Movements of the Product. `items` is empty when the Product has none or the page is past the end.
- `400` invalid `page` or `limit`
- `401` no valid access token
- `404` there is no such Product
