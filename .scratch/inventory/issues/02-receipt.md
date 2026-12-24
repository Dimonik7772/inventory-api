# 02: Record a Receipt

**What to build:** A User records a Receipt for a Product, with a quantity and an optional comment. The Stock grows, and the response shows the Stock Movement with its author and the new Stock. The Stock and the Stock Movement change in one transaction (ADR 0002), so the test database becomes a one-node replica set.

**Blocked by:** 01: Create, view and rename Products

**Status:** ready-for-agent

- [ ] `POST /products/:id/receipts` returns `201` with `{"movement":...,"stock":n}`, and the Product shows the new Stock
- [ ] The Stock Movement has `type` `receipt`, the server's time, and `recordedBy` with the `id` and `email` of the current User; a client cannot set them
- [ ] A `quantity` that is not a JSON whole number from 1 to 1,000,000 gives `400`, as does a comment over 500 characters or an unknown field
- [ ] An empty comment is treated as none
- [ ] An unknown or malformed `:id` gives `404`, and no access token gives `401`; neither records anything
- [ ] The existing tests pass on the replica set
- [ ] The README describes the endpoint and states that the database must be a replica set
