# 04: View the history of a Product

**What to build:** A User sees the Stock Movements of one Product, newest first, with who recorded each one and when, split into pages.

**Blocked by:** 02: Record a Receipt

**Status:** ready-for-agent

- [ ] `GET /products/:id/movements` returns `{"items":[...],"page":n,"limit":n,"total":n}` with only the Stock Movements of that Product
- [ ] Newest first, with a stable order for Stock Movements created at the same instant
- [ ] `page` starts at 1, `limit` defaults to 50 and is at most 100; other values give `400`
- [ ] A Product without Stock Movements, or a page past the end, gives an empty `items`
- [ ] An unknown or malformed `:id` gives `404`, and no access token gives `401`
- [ ] The README describes the endpoint
