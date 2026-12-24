# 01: Create, view and rename Products

**What to build:** A User with a Session creates a Product with a name, an SKU and a Unit of Measure, sees all Products and one Product with their Stock (zero for now), and renames a Product. The API contract and input rules are in the spec (`.scratch/inventory/spec.md`). Body validation and the User response shape, now inside the auth module, may first be moved where both modules can use them.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] `POST /products` creates a Product with zero Stock and returns it with `201`
- [x] The SKU is trimmed and stored in upper case; an SKU that is already taken in any letter case gives `409`, also for parallel requests
- [x] Bad input gives `400`: a missing or too long field, a unit outside `pcs`, `kg`, `l`, `m`, or an unknown field
- [x] `GET /products` returns `{"items":[...]}` sorted by name, and `GET /products/:id` returns one Product
- [x] `PATCH /products/:id` changes only the name; a body with `sku`, `unit` or `stock` gives `400`
- [x] An unknown or malformed `:id` gives `404`
- [x] Every endpoint gives `401` without a valid access token
- [x] The README describes these endpoints
