# inventory-api

Inventory API for a small shop. This is the project skeleton: it has no business logic yet.

## Requirements

- Node.js 26 or later
- A MongoDB database, for example a free MongoDB Atlas cluster (not needed for tests)

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Do not overwrite an existing `.env`. Set the variables in it:

| Variable      | Required | Default | Description               |
| ------------- | -------- | ------- | ------------------------- |
| `MONGODB_URI` | yes      |         | MongoDB connection string |
| `PORT`        | no       | `3000`  | HTTP port                 |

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

## API

`GET /health` pings the database.

- `200` `{"status":"ok","database":"up"}`
- `503` `{"status":"error","database":"down"}`

Errors have the format `{"error":{"message":"..."}}`.

The server exits at startup if it cannot connect to the database.
